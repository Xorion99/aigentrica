// F176-07: «Update now» in the panel. The outcome comes from update.json and the installed versions, never from what the
// process says; the route asks for a paired page; «Restart» goes to the newest verified version. Fake processes on
// temporary homes: nothing is downloaded.
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { request } from "node:http";
import { createServer, type AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PassThrough } from "node:stream";
import { setTimeout as sleep } from "node:timers/promises";
import { after, test } from "node:test";
import { UPDATE_STEPS } from "./launcher/contract.ts";
import { launcherPaths, packageDir, readState, serverScript, updateState, versionDir, type UpdateState } from "./launcher/files.ts";
import { servePanel, type Handover } from "./panel-process.ts";
import { VERSION } from "./prompt.ts";
import { canUpdate, launcherInstalled, updateCommand, updateNow } from "./update-now.ts";

const temp = realpathSync.native(mkdtempSync(join(tmpdir(), "aigentrica-update-now-")));
after(() => rmSync(temp, { recursive: true, force: true }));
let n = 0;
const home = () => {
  const dir = join(temp, `home${++n}`);
  mkdirSync(join(dir, ".aigentrica", "versions"), { recursive: true, mode: 0o700 });
  return dir;
};
const INTEGRITY = `sha512-${"A".repeat(86)}==`;
const NEW = "99.0.0";

/** A version as the launcher leaves it, with its record in update.json. */
function install(h: string, version: string): void {
  const paths = launcherPaths(h);
  const dir = versionDir(paths, version);
  mkdirSync(join(packageDir(dir), "dist", "mcp", "src"), { recursive: true, mode: 0o700 });
  writeFileSync(join(packageDir(dir), "package.json"), JSON.stringify({ name: "@aigentrica/mcp", version }));
  writeFileSync(serverScript(dir), "", { mode: 0o644 });
  writeFileSync(join(dir, "node_modules", ".package-lock.json"), JSON.stringify({ packages: { "node_modules/@aigentrica/mcp": { integrity: INTEGRITY } } }));
  updateState(paths, (s) => (s.installed[version] = { integrity: INTEGRITY, commit: "a".repeat(40), logIndex: "1", installedAt: new Date().toISOString(), requires: 1 }));
}
const change = (h: string, edit: (state: UpdateState) => void) => updateState(launcherPaths(h), edit);
/** What a finished check leaves in update.json. */
const checked = (h: string, at: string, edit: (state: UpdateState) => void = () => {}) =>
  change(h, (s) => {
    s.lastCheck = s.lastCheckOk = at;
    edit(s);
  });

class FakeProcess extends EventEmitter {
  stdout = new PassThrough();
  killed = 0;
  kill() {
    this.killed++;
    this.emit("exit");
  }
}
function fake(h: string, maxMs?: number) {
  const started: FakeProcess[] = [];
  const options = { can: () => true, launch: () => started[started.push(new FakeProcess()) - 1]!, ...(maxMs ? { maxMs } : {}) };
  return { started, options, now: updateNow(h, "launcher", options) };
}
const T1 = "2026-12-29T10:00:00.000Z";
const T2 = "2026-12-29T11:00:00.000Z";

test("SEC-176-09: the version to restart with is the newest verified one, also when no session switched to it; never an invalid, altered or older one, and nothing is written", () => {
  const h = home();
  assert.equal(launcherInstalled(h), undefined);
  install(h, "1.0.0");
  assert.equal(launcherInstalled(h), undefined, "older than this panel");
  install(h, NEW);
  change(h, (s) => (s.current = VERSION));
  assert.equal(launcherInstalled(h), NEW);
  install(h, "99.1.0");
  change(h, (s) => (s.invalid["99.1.0"] = "does not start"));
  install(h, "99.2.0");
  writeFileSync(join(versionDir(launcherPaths(h), "99.2.0"), "node_modules", ".package-lock.json"), "{}");
  const file = readFileSync(launcherPaths(h).state, "utf8");
  assert.equal(launcherInstalled(h), NEW);
  assert.equal(readFileSync(launcherPaths(h).state, "utf8"), file, "read only");
  change(h, (s) => (s.invalid[NEW] = "does not start"));
  assert.equal(launcherInstalled(h), undefined, "never a last resort");
});

test("SEC-176-07: this Node, the fixed launcher file and «update»; without the launcher's mark nor NODE_OPTIONS", () => {
  const h = home();
  const command = updateCommand(h, { PATH: "/usr/bin", AIGENTRICA_LAUNCHER: "3", NODE_OPTIONS: "--require /x.js" });
  assert.deepEqual(command, { file: process.execPath, args: [join(h, ".aigentrica", "launcher", "start.mjs"), "update"], env: { PATH: "/usr/bin" } });
  const source = readFileSync(join(import.meta.dirname, "update-now.ts"), "utf8");
  assert.match(source, /shell: false/);
  assert.doesNotMatch(source, /updateState|writeState|writeFile/, "the panel never writes update.json");
});

test("F176-RQ8: nothing to start without the launcher, with another kind of installation or with the check off", () => {
  const h = home();
  assert.equal(canUpdate(h, "launcher"), false, "no launcher file");
  mkdirSync(join(h, ".aigentrica", "launcher"), { mode: 0o700 });
  writeFileSync(join(h, ".aigentrica", "launcher", "start.mjs"), "");
  for (const kind of ["global", "npx", "source"] as const) assert.equal(canUpdate(h, kind), false, kind);
  writeFileSync(join(h, ".aigentrica", "config.json"), JSON.stringify({ version: 1, updateCheck: false }));
  assert.equal(canUpdate(h, "launcher"), false);
});

test("the steps come only from the fixed lines; two clicks start one process (SEC-176-08)", async () => {
  const h = home();
  const { now, started } = fake(h);
  assert.equal(now.view(), null);
  assert.deepEqual(now.start(), { state: "running", step: null });
  for (const step of ["download", "verify", "start"] as const) {
    started[0]!.stdout.write(`${UPDATE_STEPS[step]}\n${NEW} installed\nDownloading the package <b>\n`);
    await sleep(10);
    assert.deepEqual(now.view(), { state: "running", step });
  }
  assert.deepEqual(now.start(), { state: "running", step: "start" });
  assert.equal(started.length, 1);
  assert.equal(now.running(), true);
  now.stop();
  assert.equal(started[0]!.killed, 1);
  assert.equal(now.running(), false);
});

test("the outcome is what update.json and the versions say", () => {
  const cases: [string, (h: string) => void, object][] = [
    ["installed", (h) => (install(h, NEW), checked(h, T2, (s) => (s.latestSeen = NEW))), { state: "installed", version: NEW }],
    ["up to date", (h) => checked(h, T2, (s) => (s.latestSeen = VERSION)), { state: "current" }],
    ["refused", (h) => checked(h, T2, (s) => ((s.latestSeen = NEW), (s.invalid[NEW] = "provenance missing"))), { state: "refused", version: NEW }],
    ["npm failed", (h) => checked(h, T2, (s) => (s.latestSeen = NEW)), { state: "failed" }],
    ["registry not reached", (h) => change(h, (s) => (s.lastCheck = T2)), { state: "offline" }],
    ["nothing checked", () => {}, { state: "failed" }],
  ];
  for (const [name, leave, expected] of cases) {
    const h = home();
    checked(h, T1);
    const { now, started } = fake(h);
    now.start();
    started[0]!.stdout.write("999.0.0 installed\n");
    leave(h);
    started[0]!.emit("exit");
    assert.deepEqual(now.view(), expected, name);
  }
});

test("a later check of a launcher makes the outcome old; another try starts again; a process over the time is stopped", async () => {
  const h = home();
  checked(h, T1);
  const { now, started } = fake(h, 30);
  now.start();
  await sleep(80);
  assert.equal(started[0]!.killed, 1);
  assert.deepEqual(now.view(), { state: "failed" });
  assert.deepEqual(now.start(), { state: "running", step: null });
  started[1]!.emit("error");
  started[1]!.emit("exit");
  assert.deepEqual(now.view(), { state: "failed" });
  checked(h, T2);
  assert.equal(now.view(), null);
});

test("SEC-176-08: while another session holds the lock it is «busy», then the outcome of that session", () => {
  const h = home();
  checked(h, T1);
  const { lock } = launcherPaths(h);
  writeFileSync(lock, String(process.pid));
  const { now, started } = fake(h);
  now.start();
  started[0]!.emit("exit");
  assert.deepEqual(now.view(), { state: "busy" });
  install(h, NEW);
  checked(h, T2);
  assert.deepEqual(now.view(), { state: "busy" });
  rmSync(lock);
  assert.deepEqual(now.view(), { state: "installed", version: NEW });
});

async function freePort(): Promise<number> {
  const server = createServer();
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  await new Promise((resolve) => server.close(resolve));
  return port;
}

/** A panel under the launcher, with a fake update process and a terminal that can be paired. */
async function panel(h: string, shells = true) {
  const { started, options } = fake(h);
  const codes: string[] = [];
  const respawned: Handover[] = [];
  const pty = { onData: () => ({ dispose() {} }), write() {}, resize() {}, pid: 1 };
  const served = (await servePanel(h, {
    kind: "launcher",
    updateCheck: false,
    catalog: [],
    firstPort: await freePort(),
    updateOptions: options,
    respawn: (handover) => void respawned.push(handover),
    terminalOptions: {
      platform: "darwin",
      shells: shells ? [{ id: "zsh", name: "zsh", path: "/bin/zsh", args: [] }] : [],
      showCode: (code) => void codes.push(code),
      loadPty: async () => ({
        spawn: () => {
          let exit = () => {};
          return { ...pty, onExit: (l: (e: { exitCode: number }) => void) => ((exit = () => l({ exitCode: 0 })), { dispose() {} }), kill: () => exit() };
        },
      }) as never,
      killMs: 50,
    },
  }))!;
  const { port, url } = served.info;
  const cookies = [`aigentrica_panel_${port}=${url.slice(-64)}`];
  const extra: Record<string, string> = {};
  const call = (method: string, path: string, body?: string, paired = true) =>
    new Promise<{ status: number; body: string; cookie: string }>((resolve, reject) => {
      const headers = { host: `127.0.0.1:${port}`, cookie: (paired ? cookies : cookies.slice(0, 1)).join("; "), ...(paired ? extra : {}), ...(method === "POST" ? { origin: `http://127.0.0.1:${port}`, "content-type": "application/json" } : {}) };
      const req = request({ host: "127.0.0.1", port, path, method, headers, agent: false }, (res) => {
        let text = "";
        res.on("data", (chunk) => (text += chunk));
        res.on("end", () => resolve({ status: res.statusCode!, body: text, cookie: String(res.headers["set-cookie"]).split(";")[0]! }));
      });
      req.on("error", reject);
      req.end(body);
    });
  const pair = async () => {
    await call("POST", "/api/terminal/pair", "{}");
    const done = await call("POST", "/api/terminal/pair/confirm", JSON.stringify({ code: codes.at(-1) }));
    cookies.push(done.cookie);
    extra["x-aigentrica-terminal"] = (JSON.parse(done.body) as { key: string }).key;
  };
  const view = async () => JSON.parse((await call("GET", "/api/update")).body) as { canUpdate: boolean; run: unknown; restart: string | null; terminals: number };
  return { served, started, respawned, call, pair, view, cookies, extra, port };
}

test("SEC-176-06: only a paired page starts the update, with an empty body; without a terminal the panel's defences remain", async () => {
  const p = await panel(home());
  try {
    assert.equal((await p.view()).canUpdate, true);
    assert.equal((await p.call("POST", "/api/update/now", "{}")).status, 403, "not paired");
    await p.pair();
    assert.equal((await p.call("POST", "/api/update/now", "{}", false)).status, 403, "the panel's cookie alone");
    for (const body of ['{"version":"1.0.0"}', '{"project":"x"}', "null", "[]", "5"]) assert.equal((await p.call("POST", "/api/update/now", body)).status, 400, body);
    assert.equal(p.started.length, 0);
    const [one, two] = await Promise.all([p.call("POST", "/api/update/now", "{}"), p.call("POST", "/api/update/now", "{}")]);
    assert.deepEqual([one!.status, two!.status], [202, 202]);
    assert.equal(p.started.length, 1);
    assert.deepEqual((await p.view()).run, { state: "running", step: null });
  } finally {
    await p.served.close();
  }
  assert.equal(p.started[0]!.killed, 1, "the panel's close stops it");
  const bare = await panel(home(), false);
  try {
    assert.equal((await bare.call("POST", "/api/update/now", "{}")).status, 202);
  } finally {
    await bare.served.close();
  }
});

test("F176-RQ7: with no session open the update installs and the panel restarts there; never during the update", async () => {
  const h = home();
  const p = await panel(h);
  try {
    await p.pair();
    assert.equal((await p.call("POST", "/api/panel/restart", "{}")).status, 409, "nothing to restart with");
    await p.call("POST", "/api/update/now", "{}");
    install(h, NEW);
    assert.equal((await p.call("POST", "/api/panel/restart", "{}")).status, 409, "the update is still running");
    checked(h, T2);
    p.started[0]!.emit("exit");
    const view = await p.view();
    assert.deepEqual([view.run, view.restart, readState(launcherPaths(h)).current], [{ state: "installed", version: NEW }, NEW, undefined]);
    const answer = await p.call("POST", "/api/panel/restart", "{}");
    assert.deepEqual([answer.status, JSON.parse(answer.body)], [202, { version: NEW }]);
    assert.equal(p.respawned.length, 1);
    await p.served.closed;
  } finally {
    await p.served.close();
  }
});
