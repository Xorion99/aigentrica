// #90: the launcher's bridge moves an open session to another server process (a new version, or the same one after a
// fall). Real bridge, real servers: what the first one knew about the session must not be lost for the client.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { projectHistory, projectKey } from "./history.ts";
import { Bridge, processSpawner, type Message } from "./launcher/bridge.ts";

const SERVER = join(import.meta.dirname, "server.ts");

/** A session of the client through the bridge, on version 1; `next` moves it to version 2 as the launcher does. */
async function session(home: string, cwd: string) {
  const env = { PATH: home, HOME: home, USERPROFILE: home };
  const got: Message[] = [];
  let wake = () => {};
  const until = async <T>(find: () => T | undefined): Promise<T> => {
    for (;;) {
      const found = find();
      if (found !== undefined) return found;
      await new Promise<void>((resolve) => (wake = resolve));
    }
  };
  let version = "1";
  const here = process.cwd();
  process.chdir(cwd);
  const bridge = new Bridge({
    spawn: processSpawner(() => SERVER, ["--lang", "en", "--no-panel", "--no-update-check"], env),
    toClient: (message) => (got.push(message), wake()),
    failed: (v, reason) => got.push({ failed: `${v}: ${reason}` }),
    switched: (_, to) => ((version = to), wake()),
    restored: () => {},
    previous: () => undefined,
    gone: (reason) => assert.fail(reason),
    prepareMs: 60_000,
  });
  bridge.start("1");
  let seq = 0;
  const request = async (method: string, params: object) => {
    const id = ++seq;
    bridge.fromClient({ jsonrpc: "2.0", id, method, params });
    return (await until(() => got.find((m) => m.id === id))).result as { isError?: boolean; content: { text: string }[] };
  };
  await request("initialize", { protocolVersion: "2025-11-25", capabilities: {}, clientInfo: { name: "test", version: "0" } });
  bridge.fromClient({ jsonrpc: "2.0", method: "notifications/initialized" });
  return {
    call: (name: string, args: object) => request("tools/call", { name, arguments: args }),
    next: async () => {
      bridge.offer("2");
      await until(() => (version === "2" ? true : undefined));
    },
    [Symbol.dispose]: () => (bridge.close(), process.chdir(here)),
  };
}

const HANDOVER = "Outcome: done. Findings: none. Open questions: none.";

test("#90: after the switch to a new version, report keeps the report of an agent loaded before it, and only of one loaded", async () => {
  const home = realpathSync.native(mkdtempSync(join(tmpdir(), "aigentrica-switch-")));
  const project = join(home, "project");
  mkdirSync(project);
  try {
    const on = spawnSync(process.execPath, [SERVER, "history", "--on"], { cwd: project, env: { PATH: home, HOME: home, USERPROFILE: home }, encoding: "utf8" });
    assert.equal(on.status, 0, on.stderr);
    {
      using s = await session(home, project);
      assert.ok(!(await s.call("agent", { id: "AISA-04", task: "Fix it", task_id: "F9-01" })).isError);
      await s.next();
      const kept = await s.call("report", { id: "AISA-04", summary: HANDOVER });
      assert.ok(!kept.isError, kept.content[0]!.text);
      const unknown = await s.call("report", { id: "AISA-05", summary: HANDOVER });
      assert.equal(unknown.isError, true, "never loaded");
    }
    const { sessions, session: read } = projectHistory(projectKey(project), home);
    const calls = sessions().flatMap((item) => read(item.id)!.activity);
    calls.sort((a, b) => Number(b.report !== undefined) - Number(a.report !== undefined));
    assert.deepEqual(calls.map((c) => [c.id, c.task, c.taskId, c.report]), [["AISA-04", "Fix it", "F9-01", HANDOVER], ["AISA-04", "Fix it", "F9-01", undefined]]);
    {
      using s = await session(home, project);
      assert.equal((await s.call("report", { id: "AISA-04", summary: HANDOVER })).isError, true, "a new session: loaded only in another one");
    }
  } finally {
    rmSync(home, { recursive: true, force: true, maxRetries: 5 });
  }
});
