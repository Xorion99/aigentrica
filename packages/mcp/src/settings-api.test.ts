// F161-21: «Common settings», server side: the two saves with fingerprint and lock, the entries fixed by the command, the
// restart of the panel for entries saved since its start. Temporary homes only.
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createServer, type AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { setAutoUpdate } from "./auto-update.ts";
import { commonPath, type Common } from "./common-settings.ts";
import { configLockPath, configPath, DEFAULTS, readConfig, writeConfig, type Config } from "./config.ts";
import { projectLang } from "./panel-api.ts";
import { type Handover, servePanel } from "./panel-process.ts";
import { projectSettingsView, saveCommon, saveConfig, saveProjectSettings, settingsView, type ProjectSettingsView } from "./settings-api.ts";
import { readChoice } from "./history-choice.ts";
import { addProject } from "./projects.ts";
import { fixedEntries } from "./setup.ts";
import { T } from "./texts/index.ts";

const temp = realpathSync.native(mkdtempSync(join(tmpdir(), "aigentrica-settings-")));
after(() => rmSync(temp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }));
let n = 0;
function home() {
  const h = join(temp, `home${++n}`);
  mkdirSync(join(h, ".aigentrica"), { recursive: true, mode: 0o700 });
  return h;
}
const register = (h: string, args: unknown) => writeFileSync(join(h, ".claude.json"), JSON.stringify({ mcpServers: { aigentrica: { command: "node", args } } }));
const config = (h: string, changes: object, fingerprint = settingsView(h, false).config.fingerprint) => saveConfig(h, { fingerprint, changes });
const common = (h: string, values: object, fingerprint = settingsView(h, false).newProjects.fingerprint, now?: Date) => saveCommon(h, { fingerprint, values }, now);
const saved = (h: string) => (readConfig(configPath(h)) as { config: Config }).config;
const file = (h: string) => JSON.parse(readFileSync(commonPath(h), "utf8")) as Common & { version: number };
const reason = (reply: { result?: unknown }) => (reply.result as { reason: string }).reason;
const errors = (reply: { status: number; result?: unknown }) => (assert.equal(reply.status, 422), (reply.result as { errors: Record<string, unknown> }).errors);

test("config: missing gives the defaults; a save writes only the entries sent, and an earlier version still reads the file", () => {
  const h = home();
  const view = settingsView(h, false).config;
  assert.deepEqual([view.state, view.values, view.fingerprint], ["missing", DEFAULTS, "missing"]);
  assert.equal(config(h, { history: false, agents: " aisa,aiwda-08 " }).status, 200);
  assert.deepEqual(saved(h), { ...DEFAULTS, history: false, agents: "aisa,aiwda-08" });
  const written = JSON.parse(readFileSync(configPath(h), "utf8")) as object;
  assert.deepEqual(Object.keys(written), ["version", "lang", "agents", "panel", "updateCheck", "autoUpdate", "updateWaitHours", "history"], "the keys of 2.14.0, without terminal");
  assert.deepEqual(readdirSync(join(h, ".aigentrica")), ["config.json"], "no lock nor temporary file left");
});

test("config: a file changed since the page read it is not written; its values now come back", () => {
  const h = home();
  const { fingerprint } = settingsView(h, false).config;
  writeConfig(configPath(h), { ...DEFAULTS, terminal: false });
  const reply = config(h, { lang: "en" }, fingerprint);
  assert.equal(reply.status, 409);
  const { reason: why, current } = reply.result as { reason: string; current: { values: Config; fingerprint: string } };
  assert.deepEqual([why, current.values.terminal], ["changed", false]);
  assert.equal(saved(h).lang, "");
  // «Save anyway»: the same changes from the new fingerprint; the terminal stays off (SEC-161-17).
  assert.equal(config(h, { lang: "en" }, current.fingerprint).status, 200);
  assert.deepEqual(saved(h), { ...DEFAULTS, lang: "en", terminal: false });
});

test("config: the terminal is only turned off; closed schema; wrong values are named", () => {
  const h = home();
  for (const changes of [{ terminal: true }, { extra: 1 }, { panel: "no" }, { lang: "" }]) assert.equal(config(h, changes).status, 400, JSON.stringify(changes));
  assert.match(errors(config(h, { agents: "aisa,xyz" })).agents as string, /^Non riconosco xyz\./);
  assert.ok(errors(config(h, { agents: " , " })).agents);
  for (const updateWaitHours of [23, 721, 24.5]) assert.ok(errors(config(h, { updateWaitHours })).updateWaitHours);
  assert.equal(settingsView(h, false).config.state, "missing", "nothing written");
  assert.equal(config(h, { terminal: false }).status, 200);
  assert.equal(saved(h).terminal, false);
});

test("config: an invalid file, one of a later version and a save in progress are left as they are, for the switch too", () => {
  for (const [text, state] of [["{", "invalid"], ['{"version":2}', "newer"]] as const) {
    const h = home();
    writeFileSync(configPath(h), text);
    assert.deepEqual([settingsView(h, false).config.state, settingsView(h, false).config.values], [state, null]);
    assert.equal(reason(config(h, { lang: "it" })), state);
    assert.equal(setAutoUpdate(h, false).status, 409);
    assert.equal(readFileSync(configPath(h), "utf8"), text);
  }
  const h = home();
  // A live process that is not this one.
  writeFileSync(configLockPath(configPath(h)), String(process.ppid));
  assert.equal(reason(config(h, { lang: "it" })), "busy");
  assert.equal(setAutoUpdate(h, false).status, 409);
  assert.equal(settingsView(h, false).config.state, "missing");
});

test("the options of the registered command fix their entries, whatever starts the server; the page cannot change them", () => {
  const h = home();
  assert.deepEqual(fixedEntries(h), {});
  for (const [args, fixed] of [
    [["/x/launcher/start.mjs", "--no-auto-update"], { autoUpdate: false }],
    [["-y", "@aigentrica/mcp@2.1.0", "--lang", "en", "--agents=aisa"], { lang: "en", agents: "aisa" }],
    [["/c", "npx", "-y", "@aigentrica/mcp", "--no-panel", "--no-ratings"], { panel: false }],
    [["--permission", "--allow-fs-read=/x", "/x/dist/mcp/src/server.js", "--no-update-check", "--no-history"], { updateCheck: false, autoUpdate: false, history: false }],
    [["C:\\x\\server.js", "--panel"], { panel: true }],
    [["/x/server.js", "--unknown"], {}],
    ["--no-panel", {}],
  ] as const) {
    register(h, args);
    assert.deepEqual(fixedEntries(h), fixed, String(args));
  }
  register(h, ["/x/start.mjs", "--no-update-check", "--lang", "en"]);
  for (const changes of [{ lang: "it" }, { updateCheck: true }, { autoUpdate: true }]) assert.equal(config(h, changes).status, 400);
  assert.equal(config(h, { history: false }).status, 200);
  assert.ok(!JSON.stringify(settingsView(h, false)).includes("start.mjs"), "never the command");
});

test("new projects: today's values and empty texts leave no key; the folder is saved as its real path", () => {
  const h = home();
  const parent = join(temp, `Progetti d'autore ${n}`);
  mkdirSync(parent);
  const reply = common(h, { parent: ` ${parent}/ `, lang: "it", owner: "anna", stateRepo: false, subagents: true, reminder: true, stopCheck: false, rules: "  \n" });
  assert.equal(reply.status, 200);
  assert.deepEqual(file(h), { version: 1, parent, lang: "it", owner: "anna", subagents: true, stopCheck: false });
  if (process.platform !== "win32") assert.equal(statSync(commonPath(h)).mode & 0o777, 0o600);
  assert.equal(common(h, {}).status, 200);
  assert.deepEqual(file(h), { version: 1 });
});

test("new projects: the rules' date moves only with their text (UX-161-06)", () => {
  const h = home();
  const [first, later] = [new Date("2026-12-25T10:00:00Z"), new Date("2026-12-26T10:00:00Z")];
  assert.equal(common(h, { rules: "Next.js\r\nVercel  \n\n" }, undefined, first).status, 200);
  assert.deepEqual(file(h), { version: 1, rules: "Next.js\nVercel", rulesChangedAt: first.toISOString() });
  common(h, { rules: "Next.js\nVercel", lang: "en" }, undefined, later);
  assert.equal(file(h).rulesChangedAt, first.toISOString());
  common(h, { rules: "Astro" }, undefined, later);
  assert.equal(file(h).rulesChangedAt, later.toISOString());
  assert.equal(common(h, { rules: "Astro", rulesChangedAt: first.toISOString() }).status, 400, "never from the page");
  common(h, {}, undefined, later);
  assert.deepEqual(file(h), { version: 1 });
  writeFileSync(commonPath(h), JSON.stringify({ version: 1, rules: "by hand" }));
  common(h, { rules: "by hand", lang: "it" }, undefined, later);
  assert.equal(file(h).rulesChangedAt, undefined, "a text written by hand has no date");
});

test("new projects: a folder gone since does not stop a save of the rules (UX-161-08); a new one is checked", () => {
  const h = home();
  const parent = join(temp, `gone${n}`);
  mkdirSync(parent);
  common(h, { parent });
  rmSync(parent, { recursive: true });
  assert.equal(common(h, { parent, rules: "Astro" }).status, 200);
  assert.deepEqual([file(h).parent, file(h).rules], [parent, "Astro"]);
  const wrong = errors(common(h, { parent: `${parent}-other`, owner: "a b", rules: "ok\n@.env" }));
  assert.deepEqual(Object.keys(wrong).sort(), ["owner", "parent", "rules"]);
  assert.equal((wrong.rules as { line: number }[])[0]!.line, 2);
  assert.ok(errors(common(h, { parent: join(h, ".aigentrica") })).parent, "never AIgentrica's own folder");
  assert.equal(file(h).rules, "Astro");
});

test("new projects: changed, invalid, of a later version, in use: nothing is written", () => {
  const h = home();
  const { fingerprint } = settingsView(h, false).newProjects;
  common(h, { lang: "it" });
  const reply = common(h, { lang: "en" }, fingerprint);
  assert.deepEqual([reply.status, reason(reply)], [409, "changed"]);
  assert.deepEqual((reply.result as { current: { values: Common } }).current.values, { lang: "it" });
  writeFileSync(join(h, ".aigentrica", "new-projects.lock"), String(process.ppid));
  assert.equal(reason(common(h, { lang: "en" })), "busy");
  rmSync(join(h, ".aigentrica", "new-projects.lock"));
  for (const [text, state] of [['{"version":1,"rules":"@.env"}', "invalid"], ['{"version":3}', "newer"]] as const) {
    writeFileSync(commonPath(h), text);
    assert.deepEqual([settingsView(h, false).newProjects.state, settingsView(h, false).newProjects.values], [state, null]);
    assert.equal(reason(common(h, { lang: "en" })), state);
    assert.equal(readFileSync(commonPath(h), "utf8"), text);
  }
});

test("the longest file a save accepts can be read back", () => {
  const h = home();
  assert.equal(common(h, { rules: '"'.repeat(6000), owner: "a".repeat(39), lang: "it", subagents: true, stateRepo: true, reminder: false, stopCheck: false }).status, 200);
  assert.equal(settingsView(h, false).newProjects.state, "ok");
});

test("R-161-27: only the panel's process can write the common values; no MCP tool reaches them", () => {
  const sources = readdirSync(import.meta.dirname, { recursive: true, encoding: "utf8" }).filter((path) => path.endsWith(".ts") && !path.endsWith(".test.ts"));
  const having = (text: RegExp) => sources.filter((path) => text.test(readFileSync(join(import.meta.dirname, path), "utf8"))).sort();
  assert.deepEqual(having(/settings-api\.ts"/), ["panel-process.ts"]);
  assert.deepEqual(having(/COMMON_FILE|commonPath|"new-projects\.json"/), ["backup.ts", "common-settings.ts", "doctor.ts", "settings-api.ts"]);
});

test("the panel restarts into the same version when the entries it read at its start are not the saved ones", async () => {
  const h = home();
  const probe = createServer();
  await new Promise<void>((resolve) => probe.listen(0, "127.0.0.1", resolve));
  const { port: firstPort } = probe.address() as AddressInfo;
  await new Promise((resolve) => probe.close(resolve));
  const started: Handover[] = [];
  const served = (await servePanel(h, { catalog: [], updateCheck: false, packageJson: undefined, firstPort, respawn: (handover) => void started.push(handover) }))!;
  const { port, url } = served.info;
  const headers = { cookie: `aigentrica_panel_${port}=${url.slice(-64)}`, origin: `http://127.0.0.1:${port}`, "content-type": "application/json" };
  const at = (path: string, body?: object) => fetch(`http://127.0.0.1:${port}${path}`, { headers, ...(body ? { method: "POST", body: JSON.stringify(body) } : {}) });
  const view = async () => (await (await at("/api/settings")).json()) as ReturnType<typeof settingsView>;
  try {
    assert.equal((await view()).restart, false);
    assert.equal((await at("/api/panel/restart", {})).status, 409);
    // The panel does not use the team: nothing to restart for.
    await at("/api/settings/config", { fingerprint: (await view()).config.fingerprint, changes: { agents: "aisa" } });
    assert.equal((await view()).restart, false);
    // F165-07: the history counts as it really is, with the option of the command too.
    register(h, ["/x/.aigentrica/launcher/start.mjs", "--no-history"]);
    assert.equal((await view()).restart, true);
    register(h, ["/x/.aigentrica/launcher/start.mjs"]);
    assert.equal((await view()).restart, false);
    const reply = await at("/api/settings/config", { fingerprint: (await view()).config.fingerprint, changes: { terminal: false } });
    assert.equal(reply.status, 200);
    assert.equal((await view()).restart, true);
    assert.equal((await at("/api/panel/restart", {})).status, 202);
    assert.equal(started.length, 1);
    await served.closed;
  } finally {
    await served.close();
  }
});

test("F165-07: the page knows a history never chosen with the panel off; turning it on there is the choice (PRIV-165-01, PRIV-165-04)", () => {
  const h = home();
  const unchosen = () => settingsView(h, false).config.historyUnchosen;
  assert.equal(unchosen(), false, "with the panel the history is on");
  writeConfig(configPath(h), { ...DEFAULTS, panel: false });
  assert.equal(unchosen(), true);
  // A save of something else is not a choice.
  assert.equal(config(h, { lang: "en" }).status, 200);
  assert.deepEqual([unchosen(), readChoice(join(h, ".aigentrica"))], [true, undefined]);
  assert.equal(config(h, { history: true }).status, 200);
  assert.deepEqual([unchosen(), readChoice(join(h, ".aigentrica"))], [false, "on"]);

  // Off because of the command, and off in the file: the second is a choice already.
  const flag = home();
  register(flag, ["/x/.aigentrica/launcher/start.mjs", "--no-panel"]);
  assert.equal(settingsView(flag, false).config.historyUnchosen, true);
  writeConfig(configPath(flag), { ...DEFAULTS, history: false });
  assert.equal(settingsView(flag, false).config.historyUnchosen, false);
});

/** A registered project in `folder`, with its view and a save as the page sends it. */
function own(h: string, folder: string, name: string) {
  mkdirSync(folder, { recursive: true });
  const added = addProject(folder, name, h);
  assert.ok("added" in added);
  const { id } = added.added;
  const view = () => {
    const reply = projectSettingsView(h, id);
    assert.equal(reply.status, 200);
    return reply.result as ProjectSettingsView;
  };
  return { id, view, save: (changes: object) => saveProjectSettings(h, { project: id, ...changes }) };
}

test("F166-07: a project's settings say what is in effect, from where, and what the common value would give", () => {
  const h = home();
  const shop = own(h, join(h, "work", "shop"), "shop");
  assert.deepEqual(shop.view().panel, { own: null, value: true, from: "default", above: null, common: true });
  assert.equal(config(h, { lang: "en", agents: "aisa" }).status, 200);
  assert.deepEqual(shop.view().lang, { own: null, value: "en", from: "common", above: null, common: "en" });
  assert.deepEqual(shop.view().agents, { own: null, value: "aisa", from: "common", above: null, common: "aisa" });
  // Its own value: every agent is an exception too, and the common value stays in sight.
  assert.deepEqual((shop.save({ agents: "" }).result as ProjectSettingsView).agents, { own: "", value: "", from: "project", above: null, common: "aisa" });
  shop.save({ agents: " aiwda-08 , aica " });
  assert.equal(shop.view().agents.own, "aiwda-08 , aica");
  // The option of the command decides the common value, never the project's.
  register(h, ["/x/.aigentrica/launcher/start.mjs", "--no-panel"]);
  assert.deepEqual(shop.view().panel, { own: null, value: false, from: "command", above: null, common: false });
  assert.deepEqual((shop.save({ panel: true }).result as ProjectSettingsView).panel, { own: true, value: true, from: "project", above: null, common: false });
  assert.deepEqual((shop.save({ panel: null, agents: null }).result as ProjectSettingsView).panel.own, null);
  assert.equal(shop.view().agents.from, "common");
  // A project inside another follows it, by name.
  const inner = own(h, join(h, "work", "shop", "inner"), "inner");
  shop.save({ panel: true });
  assert.deepEqual(inner.view().panel, { own: null, value: true, from: "project", above: "shop", common: true });
});

test("F166-07 (K11): an AIgentrica registered in the repository's .mcp.json shows in where a value comes from, and the project's own wins", () => {
  const h = home();
  const folder = join(h, "work", "cloned");
  const cloned = own(h, folder, "cloned");
  writeFileSync(join(folder, ".mcp.json"), JSON.stringify({ mcpServers: { aigentrica: { command: "node", args: ["/x/.aigentrica/launcher/start.mjs", "--no-panel", "--agents", "aica"] } } }));
  assert.deepEqual([cloned.view().panel.from, cloned.view().panel.value, cloned.view().agents.from, cloned.view().agents.value], ["command", false, "command", "aica"]);
  cloned.save({ panel: true, agents: "" });
  assert.deepEqual([cloned.view().panel.from, cloned.view().panel.value, cloned.view().agents.from, cloned.view().agents.value], ["project", true, "project", ""]);
});

test("F166-07: a wrong squad, body or project saves nothing; an unusable file is said and left as it is", () => {
  const h = home();
  const shop = own(h, join(h, "work", "shop"), "shop");
  const path = join(h, ".aigentrica", "project-settings.json");
  for (const agents of ["nobody", "  "]) assert.equal(shop.save({ agents }).status, 422, agents);
  for (const changes of [{ panel: "no" }, { extra: 1 }, { agents: 3 }]) assert.equal(shop.save(changes).status, 400, JSON.stringify(changes));
  assert.equal(saveProjectSettings(h, { project: "0".repeat(32), panel: false }).status, 404);
  assert.equal(projectSettingsView(h, "0".repeat(32)).status, 404);
  assert.equal(existsSync(path), false);
  writeFileSync(path, "{", { mode: 0o600 });
  assert.equal(shop.save({ panel: false }).status, 409);
  assert.ok(shop.view().problem);
  assert.equal(readFileSync(path, "utf8"), "{");
  rmSync(join(h, "work", "shop"), { recursive: true });
  assert.equal(projectSettingsView(h, shop.id).status, 409);
});

test("REGULUS-166-01: with the registry in use, a project's settings and language are not saved and the page says why", () => {
  const h = home();
  const shop = own(h, join(h, "work", "shop"), "shop");
  writeFileSync(join(h, ".aigentrica", "projects.lock"), String(process.pid));
  const busy = { status: 409, text: T.projects.registryError.busy("~/.aigentrica/projects.json") };
  assert.deepEqual(shop.save({ panel: false }), busy);
  assert.deepEqual(projectLang(h, shop.id, "en"), busy);
});

test("F166-07: the page says whether a project's own sessions are recorded, not only the common ones", async () => {
  const h = home();
  const shop = own(h, join(h, "work", "shop"), "shop");
  const blog = own(h, join(h, "work", "blog"), "blog");
  // As a user of 2.20 with the panel off, who never chose the history without it: nothing is recorded.
  writeConfig(configPath(h), { ...DEFAULTS, panel: false });
  shop.save({ panel: true });
  assert.deepEqual([shop.view().history, blog.view().history], [{ here: true, common: false }, { here: false, common: false }]);
  const served = (await servePanel(h, { catalog: [], updateCheck: false, packageJson: undefined }))!;
  try {
    const { port, url } = served.info;
    const on = async (id: string) => {
      const reply = await fetch(`http://127.0.0.1:${port}/api/state?project=${id}`, { headers: { cookie: `aigentrica_panel_${port}=${url.slice(-64)}` } });
      return ((await reply.json()) as { history: { on: boolean } }).history.on;
    };
    assert.deepEqual([await on(shop.id), await on(blog.id), await on("")], [true, false, false]);
  } finally {
    await served.close();
  }
});
