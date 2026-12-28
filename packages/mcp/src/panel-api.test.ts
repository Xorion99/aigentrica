// The single panel's API (F140-06): state for every project of the registry, routes of one project resolved only through
// the registry, «Add to the registry» from a session file that is not trusted. On a temporary home: no test touches the
// real ~/.aigentrica.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { ServerResponse } from "node:http";
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, parse } from "node:path";
import { after, test } from "node:test";
import { clientWriter, STITCH_URL } from "./client-config.ts";
import { newSessionId, openHistory, projectKey } from "./history.ts";
import { cachedState, checkFolder, clientWrite, panelState, projectAnswers, projectRoute, registerFolder, registerSession, writtenPath, resolveProject, signature, stateWritten, workspace, type ApiContext } from "./panel-api.ts";
import { readState, type State } from "./project.ts";
import { addProject, readRegistry, updateRegistry } from "./projects.ts";
import { askThroughFile } from "./questions.ts";
import { sessionsDir, startSession } from "./sessions.ts";
import { T } from "./texts/index.ts";

// F140-09: the native call, as realRoot: on Windows the temporary folder can have an 8.3 name.
const temp = realpathSync.native(mkdtempSync(join(tmpdir(), "aigentrica-panel-api-")));
after(() => rmSync(temp, { recursive: true, force: true }));
let n = 0;
function place() {
  const home = join(temp, `home${++n}`);
  mkdirSync(home);
  const folder = (name: string) => {
    const root = join(temp, `${name}${n}`);
    mkdirSync(root);
    return root;
  };
  return { home, folder };
}
const context = (home: string, historyOn = true): ApiContext => ({
  home,
  catalog: [],
  historyOn: () => historyOn,
  latest: () => undefined,
  update: () => undefined,
  kind: "source",
  writer: () => clientWriter(async () => ({ status: 0, stdout: "", stderr: "" })),
  claude: () => async () => ({ status: 0, stdout: "", stderr: "" }),
});
const agent = { id: "AISA-04", codeName: "ANTARES", role: "Backend", department: "AISA · Software", director: false };

/** A response that records status and body, enough for projectRoute. */
function response() {
  const out = { status: 0, body: "" };
  const res = {
    writeHead(status: number) {
      out.status = status;
      return res;
    },
    end(body = "") {
      out.body = String(body);
    },
  };
  return { res: res as unknown as ServerResponse, out };
}

test("panelState: projects in name order with their signals, the project's questions, unregistered sessions and the chosen project's live sessions", async () => {
  const { home, folder } = place();
  const shop = folder("shop");
  const blog = folder("blog");
  const loose = folder("loose");
  addProject(shop, "shop", home);
  addProject(blog, "blog", home);
  rmSync(blog, { recursive: true });
  const session = newSessionId();
  const history = openHistory(shop, home, new Date(), session);
  history.append({ type: "call", agent, task: "Build the API", taskId: "F1-01" });
  await history.flush();
  const stops = [startSession(shop, session, home)!, startSession(loose, newSessionId(), home)!];
  const controller = new AbortController();
  const qid = randomUUID();
  const asked = askThroughFile({ home, project: projectKey(shop), session, kind: "ask_user", expiresAt: new Date(Date.now() + 60_000) }, { id: qid, askedAt: new Date().toISOString(), header: "", question: "?", options: [{ label: "A", description: "" }, { label: "B", description: "" }], multiple: false }, controller.signal, 10);
  try {
    const state = await panelState(context(home), projectKey(shop));
    assert.deepEqual(state.projects.map((p) => [p.name, p.missing, p.questions, p.sessions]), [["blog", true, 0, 0], ["shop", false, 1, 1]]);
    assert.deepEqual(state.questions.map((q) => [q.id, q.project, q.session]), [[qid, projectKey(shop), session]]);
    assert.deepEqual(state.unregistered.map((u) => [u.project, u.root]), [[projectKey(loose), loose]]);
    assert.equal(state.unknown, false);
    assert.equal(state.current?.sessions.length, 1);
    assert.deepEqual(state.current?.sessions[0]?.activity.map((a) => a.taskId), ["F1-01"]);
    assert.equal(state.current?.project?.root, shop);
    // History off (§2.9): sessions and questions, no agents.
    const off = await panelState(context(home, false), projectKey(shop));
    assert.deepEqual(off.current?.sessions[0]?.activity, []);
    // A folder that is gone: no project files, the rest from the history.
    const gone = await panelState(context(home), projectKey(blog));
    assert.equal(gone.current?.missing, true);
    assert.equal(gone.current?.project, null);
    // An id not in the registry (F140-IA-05), and no project chosen.
    assert.equal((await panelState(context(home), projectKey(loose))).unknown, true);
    assert.equal((await panelState(context(home), null)).current, null);
    assert.equal(resolveProject(home, "../../etc"), null);
  } finally {
    controller.abort();
    await asked.catch(() => {});
    for (const stop of stops) stop();
  }
});

test("F168 (R66): /api/state carries the questions of the project asked for, the oldest first; of the others only the number", async () => {
  const { home, folder } = place();
  const roots = { shop: folder("shop"), blog: folder("blog"), loose: folder("loose"), left: folder("left") };
  const key = (name: keyof typeof roots) => projectKey(roots[name]);
  addProject(roots.shop, "shop", home);
  addProject(roots.blog, "blog", home);
  addProject(roots.left, "left", home);
  const controller = new AbortController();
  const stops: (() => void)[] = [];
  const waits: Promise<unknown>[] = [];
  const ask = (name: keyof typeof roots, question: string, askedAt: string) => {
    const session = newSessionId();
    stops.push(startSession(roots[name], session, home)!);
    const q = { id: randomUUID(), askedAt, header: "", question, options: [{ label: `${question} A`, description: "" }, { label: "B", description: "" }], multiple: false };
    waits.push(askThroughFile({ home, project: key(name), session, kind: "ask_user", expiresAt: new Date(Date.now() + 60_000) }, q, controller.signal, 10).catch(() => {}));
  };
  try {
    // The session that asked last started first: the order is that of the questions, not of the sessions.
    ask("shop", "shop-late", "2026-12-27T11:00:00.000Z");
    ask("shop", "shop-early", "2026-12-27T10:00:00.000Z");
    ask("blog", "blog-one", "2026-12-27T09:00:00.000Z");
    ask("loose", "loose-one", "2026-12-27T08:00:00.000Z");
    // Taken out of the registry while its session is on: no path in the session's file.
    ask("left", "left-one", "2026-12-27T07:00:00.000Z");
    updateRegistry((list) => list.filter((p) => p.id !== key("left")), home);
    const texts = async (id: string | null, preparing: string | null = null) => {
      const state = await panelState(context(home), id, false, preparing);
      const body = JSON.stringify(state);
      const seen = state.questions.map((q) => q.question);
      for (const other of ["shop-early", "shop-late", "blog-one", "loose-one", "left-one"]) if (!seen.includes(other)) assert.ok(!body.includes(other), `${other} in the answer for ${id ?? preparing ?? "the Workspace"}`);
      return seen;
    };
    assert.deepEqual(await texts(key("shop")), ["shop-early", "shop-late"]);
    assert.deepEqual(await texts(key("blog")), ["blog-one"]);
    assert.deepEqual(await texts(null), ["left-one", "loose-one"], "the Workspace answers the folders not registered");
    assert.deepEqual(await texts(""), ["left-one", "loose-one"]);
    assert.deepEqual(await texts(null, key("loose")), ["loose-one"], "«New project», before the registry");
    assert.deepEqual(await texts(null, key("blog")), ["blog-one"], "and after it");
    assert.deepEqual(await texts(key("loose")), [], "an id not in the registry");
    const state = await panelState(context(home), key("shop"));
    assert.deepEqual(state.projects.map((p) => [p.name, p.questions]), [["blog", 1], ["shop", 2]]);
    assert.deepEqual(state.unregistered.map((u) => [u.project, u.root, u.questions, u.sessions]).sort(), [[key("loose"), roots.loose, 1, 1], [key("left"), null, 1, 1]].sort());
  } finally {
    controller.abort();
    await Promise.all(waits);
    for (const stop of stops) stop();
  }
});

test("projectRoute: only registered ids; a missing folder answers from the history and refuses the project's files", async () => {
  const { home, folder } = place();
  const shop = folder("shop");
  addProject(shop, undefined, home);
  const ctx = context(home);
  const route = async (path: string, query: Record<string, string>) => {
    const { res, out } = response();
    const handled = await projectRoute(ctx, path, new URLSearchParams(query), res);
    return { handled, ...out };
  };
  assert.equal((await route("/api/state", {})).handled, false);
  assert.equal((await route("/api/plan", { project: "0".repeat(32) })).status, 404);
  assert.equal((await route("/api/plan", {})).status, 404);
  assert.equal((await route("/api/plan", { project: projectKey(shop) })).status, 200);
  rmSync(shop, { recursive: true });
  assert.equal((await route("/api/plan", { project: projectKey(shop) })).status, 409);
  const history = await route("/api/history", { project: projectKey(shop) });
  assert.equal(history.status, 200);
  assert.deepEqual(JSON.parse(history.body), []);
  assert.equal((await route("/api/task", { project: projectKey(shop), id: "../x" })).status, 404);
});

test("projectAnswers and workspace: answers of every session with their session; one card per project", async () => {
  const { home, folder } = place();
  const shop = folder("shop");
  addProject(shop, undefined, home);
  mkdirSync(join(shop, "plan"));
  writeFileSync(join(shop, "plan", "README.md"), "# Plan\n\n## Phases\n\n| Phase | File | Content | Status |\n|---|---|---|---|\n");
  const first = newSessionId(new Date(Date.now() - 60_000));
  const history = openHistory(shop, home, new Date(), first);
  const q1 = randomUUID();
  history.append({ type: "question", qid: q1, header: "", question: "?", options: [{ label: "A", description: "" }, { label: "B", description: "" }], multiple: false });
  history.append({ type: "answer", qid: q1, choices: ["A"], note: "" });
  await history.flush();
  assert.deepEqual(projectAnswers(home, projectKey(shop)).map((q) => [q.id, q.session, q.answer?.choices]), [[q1, first, ["A"]]]);
  const cards = workspace(home);
  assert.deepEqual(cards.map((c) => [c.id, c.missing, c.questions, c.sessions, c.phase]), [[projectKey(shop), false, 0, 0, null]]);

  // F170 (R46): its code registered too, as another project.
  const code = folder("shop-code");
  addProject(code, undefined, home);
  assert.deepEqual(workspace(home).map((c) => c.double), [null, null]);
  writeFileSync(join(shop, "aigentrica.json"), JSON.stringify({ code }));
  assert.deepEqual(workspace(home).find((c) => c.id === projectKey(shop))?.double, { plan: shop, code, id: projectKey(code) });
});

test("F141-06: /api/state says the source; the state is read once per plan/ change, GitHub at most every 15 s and again after 5 minutes", async () => {
  const { home, folder } = place();
  const local = folder("local");
  addProject(local, undefined, home);
  mkdirSync(join(local, "plan"));
  writeFileSync(join(local, "plan", "README.md"), "# Plan\n\n## Phases\n\n| Phase | File | Content | Status |\n|---|---|---|---|\n");
  const current = (await panelState(context(home), projectKey(local))).current;
  assert.deepEqual(current?.source && [current.source.kind, current.source.repo, current.source.notice, current.source.run], ["plan", null, null, null]);
  // F155-05: without GitHub there is no keychain notice and no git read for freshness.
  assert.deepEqual(current?.source && [current.source.noKeychain, current.source.fresh], [false, null]);

  let reads = 0;
  const read = async (root: string): Promise<State> => (reads++, readState(root));
  const now = Date.now();
  cachedState(home, local, false, now, read);
  cachedState(home, local, true, now + 60_000, read);
  assert.equal(reads, 0, "plan/ only: the read of /api/state is kept until plan/ changes, «Refresh» or not");
  writeFileSync(join(local, "plan", "README.md"), "# Plan\n");
  cachedState(home, local, false, now + 61_000, read);
  assert.equal(reads, 1);

  // SEC-170-04: another repository in the registry is read at once, and the state of the one before is never served.
  const moved = folder("moved");
  const link = (state: string) => updateRegistry(() => [{ id: projectKey(moved), name: "moved", root: moved, addedAt: "2026-12-20T10:00:00Z", github: { state, code: "owner/code" } }], home);
  link("owner/one");
  const old = cachedState(home, moved, false, now, read);
  await old.state;
  link("owner/two");
  const renewed = cachedState(home, moved, false, now + 1_000, () => new Promise<State>(() => {}));
  assert.notEqual(renewed, old);
  assert.equal(renewed.previous, undefined);

  const remote = folder("remote");
  mkdirSync(join(remote, "plan"));
  updateRegistry(() => [{ id: projectKey(remote), name: "remote", root: remote, addedAt: "2026-12-20T10:00:00Z", github: { state: "owner/state", code: "owner/code" } }], home);
  reads = 0;
  const first = cachedState(home, remote, false, now, read);
  assert.equal(cachedState(home, remote, true, now + 5_000, read), first, "«Refresh» within 15 s keeps the read");
  writeFileSync(join(remote, "plan", "README.md"), "# Plan\n");
  assert.equal(cachedState(home, remote, false, now + 10_000, read), first, "a plan/ change within 15 s too");
  assert.notEqual(cachedState(home, remote, false, now + 16_000, read), first, "then the plan/ change reads GitHub again");
  const second = cachedState(home, remote, false, now + 17_000, read);
  await second.state;
  assert.equal(cachedState(home, remote, false, now + 16_000 + 299_000, read), second);
  // After 5 minutes GitHub is read again, and the previous state is served until the new one arrives (AISA-09).
  let arrive = () => {};
  const slow = (root: string) => new Promise<State>((resolve) => (arrive = () => resolve(readState(root))));
  assert.equal(cachedState(home, remote, false, now + 16_000 + 300_000, slow), second, "after 5 minutes, served while reading");
  assert.equal(cachedState(home, remote, false, now + 16_000 + 301_000, read), second);
  arrive();
  await new Promise((resolve) => setImmediate(resolve));
  const third = cachedState(home, remote, false, now + 16_000 + 302_000, read);
  assert.notEqual(third, second, "then the new read");
  assert.equal(reads, 2);
  // A read that throws is not kept.
  const failing = cachedState(home, remote, true, now + 400_000, () => Promise.reject(new Error("x")));
  await failing.state.catch(() => {});
  assert.notEqual(cachedState(home, remote, false, now + 400_001, read), failing);
  assert.equal(reads, 3);
  // GitHub taken out of the registry: plan/ at once, without waiting for the TTL.
  const before = cachedState(home, remote, false, now + 400_002, read);
  updateRegistry(() => [{ id: projectKey(remote), name: "remote", root: remote, addedAt: "2026-12-20T10:00:00Z" }], home);
  const after = cachedState(home, remote, false, now + 400_003, read);
  assert.notEqual(after, before);
  assert.equal(after.github, false);
});

test("F172-07: after an approved write «Refresh» reads GitHub again, also within 15 seconds of the last read", async () => {
  const { home, folder } = place();
  const root = folder("written");
  const id = projectKey(root);
  updateRegistry(() => [{ id, name: "written", root, addedAt: "2026-12-20T10:00:00Z", github: { state: "owner/state", code: "owner/code" } }], home);
  let reads = 0;
  const read = async (at: string): Promise<State> => (reads++, { ...readState(at), github: true });
  const now = Date.now();
  const first = cachedState(home, root, false, now, read);
  await first.state;
  assert.equal(cachedState(home, root, true, now + 1_000, read), first);
  for (const other of [undefined, 3, "unknown"]) stateWritten(home, other);
  assert.equal(cachedState(home, root, true, now + 1_000, read), first, "an id that is not a project marks nothing");
  stateWritten(home, id);
  assert.equal(cachedState(home, root, false, now + 2_000, read), first, "only when the page asks");
  const second = cachedState(home, root, true, now + 2_000, read);
  await second.state;
  assert.notEqual(second, first);
  assert.equal(cachedState(home, root, true, now + 3_000, read), second, "one read for one write");
  assert.equal(reads, 2);
});

test("F172 (contract §5): the Workspace counts the open findings after GitHub, from the last read of the project, and calls no network itself", async () => {
  const { home, folder } = place();
  const root = folder("counted");
  mkdirSync(join(root, "audit", "a"), { recursive: true });
  const finding = (id: string) => ({ id, title: id, priority: "P1", status: "open", evidence: "x" });
  writeFileSync(join(root, "audit", "a", "sec.json"), JSON.stringify({ agent: "AICA-02", findings: [finding("S-1"), finding("S-2")] }));
  const link = (state: string) => updateRegistry(() => [{ id: projectKey(root), name: "counted", root, addedAt: "2026-12-20T10:00:00Z", github: { state, code: "owner/code" } }], home);
  link("owner/state");
  assert.deepEqual(workspace(home)[0]!.findings, { P1: 2 }, "never open in this panel: the files");
  const issues = [{ number: 1, title: "S-1 — S-1", url: "", state: "completed" as const }];
  await cachedState(home, root, false, Date.now(), async (at) => ({ ...readState(at), github: true, findings: { repository: "owner/state", own: false, issues } })).state;
  assert.deepEqual(workspace(home)[0]!.findings, { P1: 1 });
  link("owner/other");
  assert.deepEqual(workspace(home)[0]!.findings, { P1: 2 }, "SEC-170-04: never those of another repository");
});

test("registerSession: the folder of a live unregistered session, through the command's refusals; a session file naming another folder writes nothing", () => {
  const { home, folder } = place();
  const loose = folder("loose");
  const other = folder("other");
  const session = newSessionId();
  const stop = startSession(loose, session, home)!;
  try {
    assert.equal(registerSession(home, projectKey(loose), "20250101T000000Z-00000000").status, 404);
    // A session file rewritten by hand: same project key, another folder. Nothing goes into the registry.
    const path = join(sessionsDir(home), `${projectKey(loose)}-${session}.json`);
    const real = readFileSync(path, "utf8");
    writeFileSync(path, real.replace(JSON.stringify(loose), JSON.stringify(other)));
    assert.equal(registerSession(home, projectKey(loose), session).status, 422);
    writeFileSync(path, real.replace(JSON.stringify(loose), JSON.stringify(home)));
    assert.equal(registerSession(home, projectKey(loose), session).status, 422);
    assert.deepEqual(readRegistry(home), { projects: [] });
    writeFileSync(path, real);
    assert.deepEqual(registerSession(home, projectKey(loose), session), { status: 200, id: projectKey(loose) });
    const read = readRegistry(home);
    assert.deepEqual("projects" in read && read.projects.map((p) => p.root), [loose]);
  } finally {
    stop();
  }
});

test("signature moves with a new live session and with its history", async () => {
  const { home, folder } = place();
  const shop = folder("shop");
  const before = signature(home);
  const session = newSessionId();
  const stop = startSession(shop, session, home)!;
  try {
    const started = signature(home);
    assert.notEqual(started, before);
    const history = openHistory(shop, home, new Date(), session);
    history.append({ type: "call", agent, task: "x" });
    await history.flush();
    assert.notEqual(signature(home), started);
  } finally {
    stop();
  }
});

test("F151-06 (S151-02..04): the written path is cleaned and refused before the disk, on Windows and macOS", () => {
  const mac = (written: unknown) => writtenPath(written, "/Users/anna", "darwin");
  const win = (written: unknown) => writtenPath(written, "C:\\Users\\anna", "win32");
  // Explorer's «Copy as path» and the Finder's, spaces around, ~ as the home.
  assert.deepEqual(win('  "D:\\progetti\\sito vetrina"  '), { path: "D:\\progetti\\sito vetrina" });
  assert.deepEqual(win("d:/progetti/sito"), { path: "d:/progetti/sito" });
  assert.deepEqual(mac("'/Users/anna/sito vetrina' "), { path: "/Users/anna/sito vetrina" });
  assert.deepEqual(mac("~"), { path: "/Users/anna" });
  assert.deepEqual(mac("~/sito"), { path: "/Users/anna/sito" });
  assert.deepEqual(win("~\\sito"), { path: "C:\\Users\\anna\\sito" });
  // F151-UX-01: what the process's folder would complete (percorsi.txt) is not complete.
  for (const written of ['"Uno due"', ".", "D:", "D:sito", "\\Temp", "/Users/anna", "~anna/sito", "sito/"]) assert.deepEqual(win(written), { problem: "relative" }, written);
  for (const written of ["sito", ".", "D:\\sito", "~anna", "~anna/sito"]) assert.deepEqual(mac(written), { problem: "relative" }, written);
  // S151-03: network paths, in every form, before touching the disk.
  for (const written of ["\\\\server\\cartella", "//server/cartella", "\\\\?\\C:\\x", "\\\\.\\C:\\x", '"\\\\server\\x"']) {
    assert.deepEqual(win(written), { problem: "network" }, written);
    assert.deepEqual(mac(written), { problem: "network" }, written);
  }
  for (const written of ["", "   ", '""', 5, undefined, null]) assert.deepEqual(mac(written), { problem: "empty" }, String(written));
  // S151-04: control characters and overlong paths get the one text of a missing folder.
  for (const written of ["/Users/anna/a\nb", "/Users/anna/a\u0000b", `/${"a".repeat(4096)}`]) assert.deepEqual(mac(written), { problem: "notDir" });
});

test("F151-06: the check gives name and real path, one text for missing, file and unreadable, refusals of projects add", () => {
  const home = join(temp, "add-home");
  const root = join(temp, "add-sito");
  mkdirSync(join(home, ".aigentrica"), { recursive: true, mode: 0o700 });
  mkdirSync(root);
  writeFileSync(join(temp, "add-file"), "x");
  const result = { id: projectKey(root), name: "add-sito", root, exists: false };
  assert.deepEqual(checkFolder(home, `"${root}"`), { status: 200, result });
  const notDir = { status: 422, text: T.panel.addPath.notDir };
  assert.deepEqual(checkFolder(home, join(temp, "missing")), notDir);
  assert.deepEqual(checkFolder(home, join(temp, "add-file")), notDir);
  assert.deepEqual(checkFolder(home, home), { status: 422, text: T.projects.refused.home });
  assert.deepEqual(checkFolder(home, temp), { status: 422, text: T.projects.refused.home }, "a folder that contains the home");
  assert.deepEqual(checkFolder(home, join(home, ".aigentrica")), { status: 422, text: T.projects.refused.data });
  assert.deepEqual(checkFolder(home, parse(temp).root), { status: 422, text: T.projects.refused.system }, "/ or the drive, D:\\");
  assert.deepEqual(checkFolder(home, "add-sito"), { status: 422, text: T.panel.addPath.relative });
  assert.deepEqual(readRegistry(home), { projects: [] }, "the check writes nothing");
  // Second step: only the real path shown; already registered is not an error.
  assert.deepEqual(registerFolder(home, root), { status: 200, id: result.id });
  assert.deepEqual(checkFolder(home, root), { status: 200, result: { ...result, exists: true } });
  assert.deepEqual(registerFolder(home, root), { status: 200, id: result.id });
  assert.deepEqual(registerFolder(home, 5), { status: 400, text: T.panel.addPath.empty });
});

test("F151-06 (S151-05): a folder that changes between the two steps is not registered", { skip: process.platform === "win32" }, () => {
  const home = join(temp, "swap-home");
  mkdirSync(join(home, ".aigentrica"), { recursive: true, mode: 0o700 });
  const [a, b, link] = ["swap-a", "swap-b", "swap-link"].map((name) => join(temp, name)) as [string, string, string];
  mkdirSync(a);
  mkdirSync(b);
  symlinkSync(a, link);
  const shown = checkFolder(home, link).result!;
  assert.equal(shown.root, a, "the real path, not the link");
  // The page sends back the link instead of the real path it showed: the real path differs, nothing is written.
  assert.deepEqual(registerFolder(home, link), { status: 409, text: T.panel.addPath.changed });
  rmSync(a, { recursive: true });
  assert.deepEqual(registerFolder(home, shown.root), { status: 422, text: T.panel.addPath.notDir }, "gone since the check");
  assert.equal((readRegistry(home) as { projects: unknown[] }).projects.length, 0);
});

test("F166-06: the page adds, changes and removes the project's Stitch key; its value is in no answer", async () => {
  const { home, folder } = place();
  const root = folder("stitch");
  const added = addProject(root, "stitch", home);
  assert.ok("added" in added);
  const project = projectKey(root);
  const KEY = "SENTINEL-KEY-0123456789";
  const entry = { type: "http", url: STITCH_URL, headers: { "X-Goog-Api-Key": KEY } };
  const config = (user: object, local: object) => writeFileSync(join(home, ".claude.json"), JSON.stringify({ mcpServers: user, projects: { [root]: { mcpServers: local } } }));
  const calls: string[][] = [];
  const ctx = { ...context(home), writer: () => clientWriter(async (_command, args) => (calls.push(args), { status: 0, stdout: KEY, stderr: "" })) };
  const answers: unknown[] = [];
  const write = async (body: object) => {
    const answer = await clientWrite(ctx, { project, ...body });
    answers.push(answer);
    return [answer.status, answer.result && "scope" in answer.result ? answer.result.scope : undefined];
  };
  const shown = async () => {
    const { res, out } = response();
    await projectRoute(ctx, "/api/client", new URLSearchParams({ project }), res);
    answers.push(out.body);
    const { stitch, common, repository } = JSON.parse(out.body) as Record<string, unknown>;
    return { stitch, common, repository };
  };

  config({ stitch: entry }, {});
  assert.deepEqual(await shown(), { stitch: "user", common: "user", repository: null });
  assert.deepEqual(await write({ key: KEY }), [409, undefined], "without scope the common key, already there");
  assert.deepEqual(await write({ scope: "local", remove: true }), [404, undefined]);
  assert.deepEqual(await write({ scope: "local", key: KEY }), [200, "local"]);
  config({ stitch: entry }, { stitch: entry });
  mkdirSync(join(root, ".git"));
  assert.deepEqual(await shown(), { stitch: "local", common: "user", repository: root });
  assert.deepEqual(await write({ scope: "local", key: KEY }), [409, undefined], "changed only with replace");
  assert.deepEqual(await write({ scope: "local", key: KEY, replace: true }), [200, "local"]);
  assert.deepEqual(await write({ scope: "local", remove: true }), [200, "user"]);
  const before = calls.length;
  for (const body of [{ scope: "project", key: KEY }, { remove: true }, { scope: "user", remove: true }]) assert.deepEqual(await write(body), [400, undefined], JSON.stringify(body));
  assert.equal(calls.length, before);
  assert.deepEqual(calls.map((c) => [c[1], c.at(-1)]), [["add-json", "local"], ["remove", "local"], ["add-json", "local"], ["remove", "local"]]);
  assert.ok(!JSON.stringify(answers).includes("SENTINEL"));
});
