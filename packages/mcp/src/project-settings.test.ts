// F166-04: a project's own squad and panel, the order of the sources with where each value comes from, and the
// `projects panel` and `projects agents` commands. Contract: aigentrica-state docs/f166-contratto.md §2, §5 and §7.
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { configLockPath, configPath, DEFAULTS, writeConfig, type Config } from "./config.ts";
import { diagnose, runPanel, runStatus, type Check } from "./doctor.ts";
import { readChoice } from "./history-choice.ts";
import { projectKey } from "./history.ts";
import { effective, MAX_SETTINGS_BYTES, settingsProblem, shownSettingsPath, type ProjectSettings } from "./project-settings.ts";
import { addProject, readRegistry, registryPath, runProjects } from "./projects.ts";
import { choices } from "./switches.ts";
import { en } from "./texts/en.ts";
import { setLang, T } from "./texts/index.ts";

const temp = realpathSync.native(mkdtempSync(join(tmpdir(), "aigentrica-own-")));
after(() => rmSync(temp, { recursive: true, force: true }));
setLang("en");
const p = T.projects;
let n = 0;
/** A home with one registered project, «shop», and a common configuration if given. */
function place(common?: Partial<Config>) {
  const home = join(temp, `home${++n}`);
  const root = join(temp, `shop${n}`);
  mkdirSync(join(home, ".aigentrica"), { recursive: true, mode: 0o700 });
  mkdirSync(root);
  addProject(root, "shop", home);
  if (common) writeConfig(configPath(home), { ...DEFAULTS, ...common });
  return { home, root, id: projectKey(root) };
}
const file = (home: string) => join(home, ".aigentrica", "project-settings.json");
const put = (home: string, projects: Record<string, ProjectSettings>) => writeFileSync(file(home), JSON.stringify({ version: 1, projects }), { mode: 0o600 });
const own = (home: string) => (JSON.parse(readFileSync(file(home), "utf8")) as { projects: unknown }).projects;

/** Runs `projects` capturing its lines. */
async function run(home: string, ...args: string[]) {
  const write = { out: process.stdout.write, err: process.stderr.write };
  let text = "";
  process.stdout.write = process.stderr.write = ((chunk: string) => ((text += chunk), true)) as typeof process.stdout.write;
  try {
    const code = await runProjects(args, home, home);
    return { code, lines: text.split("\n").slice(0, -1) };
  } finally {
    process.stdout.write = write.out;
    process.stderr.write = write.err;
  }
}

test("order: project, option of the command, common, default, in every combination and with where it comes from", () => {
  const values = {
    agents: { project: "aisa", command: "aica", common: "aiwda", default: "" },
    // The default is on: each source above says the opposite of the one after it.
    panel: { project: false, command: true, common: false, default: true },
  };
  for (let mask = 0; mask < 8; mask++) {
    const has = { project: (mask & 1) !== 0, command: (mask & 2) !== 0, common: (mask & 4) !== 0 };
    const { home, root, id } = place(has.common ? { agents: values.agents.common, panel: values.panel.common } : undefined);
    if (has.project) put(home, { [id]: { agents: values.agents.project, panel: values.panel.project } });
    const flags = has.command ? { agents: values.agents.command, panel: values.panel.command } : {};
    const common = has.command ? "command" : has.common ? "common" : "default";
    const from = has.project ? "project" : common;
    const now = effective(home, flags, root);
    for (const key of ["agents", "panel"] as const) {
      assert.deepEqual(now[key], { value: values[key][from], from, ...(from === "project" ? { project: id } : {}) }, `${key} ${JSON.stringify(has)}`);
      assert.deepEqual(effective(home, flags)[key], { value: values[key][common], from: common }, "without a folder, the common values");
    }
  }
});

test("each entry on its own: all agents is an exception, the language comes from the registry, the rest is only common", async () => {
  const { home, root, id } = place({ agents: "aisa", panel: false, history: false });
  put(home, { [id]: { agents: "" } });
  await run(home, "lang", "shop", "it");
  const now = effective(home, { lang: "en", updateCheck: false }, root);
  assert.deepEqual(now.agents, { value: "", from: "project", project: id });
  assert.deepEqual(now.panel, { value: false, from: "common" });
  assert.deepEqual(now.lang, { value: "it", from: "project", project: id });
  assert.deepEqual([now.updateCheck, now.history], [{ value: false, from: "command" }, { value: false, from: "common" }]);
  // A language never chosen is not «from the common settings».
  assert.deepEqual(effective(home, {}).lang, { value: "", from: "default" });
});

test("the folder: a subfolder is its project; in a project inside another, each entry comes from the closest that has it", () => {
  const { home, root, id } = place();
  const inner = join(root, "inner");
  mkdirSync(join(inner, "src"), { recursive: true });
  addProject(inner, "inner", home);
  const innerId = projectKey(inner);
  put(home, { [id]: { agents: "aisa", panel: false }, [innerId]: { panel: true } });
  const now = effective(home, {}, join(inner, "src"));
  assert.deepEqual(now.panel, { value: true, from: "project", project: innerId });
  assert.deepEqual(now.agents, { value: "aisa", from: "project", project: id });
  assert.equal(effective(home, {}, temp).panel.from, "default", "not registered");
});

test("no file of the project changes what is in effect (R1)", () => {
  const { home, root, id } = place({ agents: "aiwda" });
  put(home, { [id]: { panel: true } });
  const before = effective(home, {}, root);
  const wants = JSON.stringify({ version: 1, projects: { [id]: { agents: "aica", panel: false } }, agents: "aica", panel: false, lang: "it" });
  for (const dir of [".claude", ".aigentrica"]) mkdirSync(join(root, dir));
  writeFileSync(join(root, ".mcp.json"), JSON.stringify({ mcpServers: { aigentrica: { command: "npx", args: ["-y", "@aigentrica/mcp", "--agents", "aica", "--no-panel", "--lang", "it"] } } }));
  for (const name of ["aigentrica.json", "project-settings.json", ".claude/settings.json", ".claude/settings.local.json", ".aigentrica/project-settings.json", ".aigentrica/config.json"]) writeFileSync(join(root, name), wants);
  assert.deepEqual(effective(home, {}, root), before);
  assert.deepEqual(choices(home, undefined, root).panel, "on");
});

test("projects panel and agents: saved in the private file, the registry byte for byte the same, and common follows the common value again (R3)", async () => {
  const { home, root, id } = place({ agents: "aisa" });
  const registry = readFileSync(registryPath(home), "utf8");
  assert.deepEqual(await run(home, "agents", "shop", "aiwda,aisa-02"), { code: 0, lines: [p.squadSet("shop", "aiwda,aisa-02")] });
  assert.deepEqual(await run(home, "panel", id, "off"), { code: 0, lines: [p.panelSet("shop", false), p.questionsInChat, T.switches.stillSaved("~/.aigentrica/history/", 90)] });
  assert.deepEqual(own(home), { [id]: { agents: "aiwda,aisa-02", panel: false } });
  if (process.platform !== "win32") assert.equal(statSync(file(home)).mode & 0o777, 0o600);
  assert.deepEqual((await run(home, "panel", "shop", "off")).lines, [p.unchanged("shop")]);
  assert.deepEqual((await run(home, "agents", "shop", "all")).lines, [p.squadSet("shop", "")]);
  assert.deepEqual(own(home), { [id]: { agents: "", panel: false } });

  assert.deepEqual((await run(home, "agents", "shop", "common")).lines, [p.asCommon.agents("shop", "aisa")]);
  assert.deepEqual((await run(home, "panel", "shop", "common")).lines, [p.asCommon.panel("shop", true)]);
  assert.deepEqual((await run(home, "panel", "shop", "common")).lines, [p.unchanged("shop")]);
  assert.deepEqual(own(home), {});
  assert.equal(readFileSync(registryPath(home), "utf8"), registry);
  writeConfig(configPath(home), { ...DEFAULTS, agents: "aica", panel: false });
  const now = effective(home, {}, root);
  assert.deepEqual([now.agents, now.panel], [{ value: "aica", from: "common" }, { value: false, from: "common" }]);
  assert.deepEqual(readdirSync(join(home, ".aigentrica")).filter((name) => name.endsWith(".lock") || name.endsWith(".tmp")), []);
});

test("projects lang: common and none take the language out, saying the one in effect", async () => {
  const { home } = place({ lang: "it" });
  await run(home, "lang", "shop", "en");
  assert.deepEqual((await run(home, "lang", "shop", "common")).lines, [p.asCommon.lang("shop", "it")]);
  assert.deepEqual((await run(home, "lang", "shop", "none")).lines, [p.unchanged("shop")]);
});

test("the history: it goes on when a project's panel is turned off, stays off if it was, and the command says when it changes", async () => {
  const recorded = place();
  await run(recorded.home, "panel", "shop", "off");
  assert.equal(readChoice(join(recorded.home, ".aigentrica")), "on");
  assert.deepEqual(choices(recorded.home, undefined, recorded.root), { panel: "file", history: "on", project: recorded.id });
  assert.equal(choices(recorded.home).panel, "on", "the common value has not changed");

  const off = place({ history: false });
  assert.equal((await run(off.home, "panel", "shop", "off")).lines.at(-1), T.switches.staysOff);
  assert.equal(readChoice(join(off.home, ".aigentrica")), undefined);

  // The common panel off, the history never chosen: the project's panel brings it, and going back takes it away again.
  const unchosen = place({ panel: false });
  const historyOn = T.switches.history.on("~/.aigentrica/history/", 90, 50);
  assert.deepEqual((await run(unchosen.home, "panel", "shop", "on")).lines, [p.panelSet("shop", true), historyOn, T.switches.questionsToo]);
  assert.deepEqual((await run(unchosen.home, "panel", "shop", "common")).lines, [p.asCommon.panel("shop", false), T.switches.history.unchosen]);
  assert.equal(readChoice(join(unchosen.home, ".aigentrica")), undefined, "going back to the common value is not a choice to record");
});

test("refusals: unknown or shared names, wrong values and squads, a busy configuration; nothing is written", async () => {
  const { home, root } = place();
  assert.deepEqual(await run(home, "panel", "nope", "off"), { code: 1, lines: [p.notFound("nope")] });
  for (const args of [["panel", "shop"], ["panel", "shop", "maybe"], ["panel", "shop", "off", "x"], ["panel", "shop", "off", "--history"], ["agents", "shop"], ["agents", "shop", "a".repeat(501)]])
    assert.deepEqual(await run(home, ...args), { code: 2, lines: [p.usage] }, args.join(" "));
  assert.deepEqual(await run(home, "agents", "shop", "aisa,aisa-99"), { code: 2, lines: [T.settings.squadUnknown("aisa-99")] });
  assert.deepEqual(await run(home, "agents", "shop", " , "), { code: 2, lines: [T.settings.squadEmpty] });
  writeFileSync(configLockPath(configPath(home)), String(process.ppid));
  assert.deepEqual(await run(home, "panel", "shop", "off"), { code: 1, lines: [T.settings.busy] });
  rmSync(configLockPath(configPath(home)));
  const twin = join(root, "twin");
  mkdirSync(twin);
  addProject(twin, "shop", home);
  assert.deepEqual(await run(home, "agents", "shop", "aisa"), { code: 1, lines: [p.ambiguous("shop")] });
  assert.equal(existsSync(file(home)), false);
});

test("a file that cannot be used: no exception, doctor and the commands say why, nothing is written over it (§5)", async () => {
  const { home, root, id } = place({ panel: false });
  const about = () => diagnose({ home, root, nodeVersion: "24.0.0", platform: process.platform, latest: null, serverPath: "/x/server.js", folder: "", panel: null } as unknown as Parameters<typeof diagnose>[0]).filter((c) => c.text.includes(shownSettingsPath));
  assert.deepEqual([settingsProblem(home), about()], [undefined, []], "without the file there is nothing to say");
  const entry = (value: unknown) => JSON.stringify({ version: 1, projects: { [id]: value } });
  const invalid = p.settingsInvalid(shownSettingsPath);
  const cases: [string, string | RegExp][] = [
    ["{", invalid],
    [entry({ panel: "on" }), invalid],
    [entry({ panel: true, other: 1 }), invalid],
    [JSON.stringify({ version: 1, projects: { shop: { panel: true } } }), invalid],
    [JSON.stringify({ version: 1, projects: Object.fromEntries(Array.from({ length: 101 }, (_, i) => [i.toString(16).padStart(32, "0"), {}])) }), invalid],
    [`${entry({ panel: true })}${" ".repeat(MAX_SETTINGS_BYTES)}`, invalid],
    [JSON.stringify({ version: 2, projects: {} }), /has format 2, which this version .+ does not read/],
  ];
  for (const [text, why] of cases) {
    writeFileSync(file(home), text);
    const problem = settingsProblem(home)!;
    if (typeof why === "string") assert.equal(problem, why, text.slice(0, 80));
    else assert.match(problem, why);
    assert.deepEqual(effective(home, {}, root).panel, { value: false, from: "common" });
    assert.deepEqual(about().map((c) => [c.level, c.text]), [["warn", problem]]);
    assert.deepEqual(await run(home, "panel", "shop", "on"), { code: 1, lines: [problem] });
    assert.equal(readFileSync(file(home), "utf8"), text);
  }
});

test("a squad this catalogue does not have is passed over; a project out of the registry does not count", () => {
  const { home, root, id } = place({ agents: "aisa" });
  put(home, { [id]: { agents: "gone-01" } });
  assert.deepEqual(effective(home, {}, root, (squad) => squad !== "gone-01").agents, { value: "aisa", from: "common" });
  put(home, { [id]: { agents: "aica" } });
  writeFileSync(registryPath(home), JSON.stringify({ version: 1, packageVersion: "x", projects: [] }));
  assert.deepEqual(effective(home, {}, root).agents, { value: "aisa", from: "common" });
});

test("projects remove takes the settings too, and works with a file that cannot be used; a save drops what is left of others", async () => {
  const { home, root, id } = place();
  const other = join(temp, `other${n}`);
  mkdirSync(other);
  addProject(other, "other", home);
  const gone = "f".repeat(32);
  put(home, { [id]: { panel: false }, [projectKey(other)]: { agents: "aisa" }, [gone]: { panel: false } });
  await run(home, "remove", "shop");
  assert.deepEqual(own(home), { [projectKey(other)]: { agents: "aisa" }, [gone]: { panel: false } });
  await run(home, "panel", "other", "on");
  assert.deepEqual(own(home), { [projectKey(other)]: { agents: "aisa", panel: true } });
  addProject(root, "shop", home);
  assert.equal(effective(home, {}, root).panel.from, "default", "registered again, it starts without settings");
  writeFileSync(file(home), "{");
  assert.equal((await run(home, "remove", "shop")).code, 0);
  const left = readRegistry(home);
  assert.deepEqual("projects" in left && left.projects.map((x) => x.name), ["other"]);
  assert.equal(readFileSync(file(home), "utf8"), "{");
});

/** A session of the real server in `cwd`: its instructions and its stderr. */
async function session(home: string, cwd: string, ...args: string[]) {
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [join(import.meta.dirname, "server.ts"), "--lang", "en", "--no-update-check", ...args],
    cwd,
    env: { PATH: home, HOME: home, USERPROFILE: home },
    stderr: "pipe",
  });
  let stderr = "";
  transport.stderr?.on("data", (chunk: Buffer) => (stderr += chunk.toString()));
  const client = new Client({ name: "test", version: "0" });
  await client.connect(transport);
  const instructions = client.getInstructions() ?? "";
  // Only with the panel off: otherwise it would open the browser.
  const answer = instructions.includes("The panel is off") ? await client.callTool({ name: "open_panel", arguments: {} }) : undefined;
  await client.close();
  return { instructions, stderr, openPanel: (answer?.content as { text: string }[] | undefined)?.[0]?.text };
}

test("the server: the project's squad and panel win over --agents and --panel; an unknown squad gives way with one line on stderr", async () => {
  const { home, root, id } = place({ updateCheck: false });
  put(home, { [id]: { agents: "aisa", panel: false } });
  const mine = await session(home, root, "--agents", "aiwda", "--panel");
  assert.match(mine.instructions, /in 1 department \(AISA\)/);
  assert.match(mine.instructions, /The panel is off by the user's choice/);
  assert.equal(mine.openPanel, en.server.panelOff.openPanel(`aigentrica-mcp projects panel ${id} on`), "panel --on would not reach this project");
  assert.equal(existsSync(join(home, ".aigentrica", "sessions")), false, "no session for the panel");
  assert.equal(mine.stderr, "");
  // Outside the project the options hold as before.
  assert.match((await session(home, temp, "--agents", "aiwda", "--no-panel")).instructions, /in 1 department \(AIWDA\)/);

  put(home, { [id]: { agents: "aisa-99", panel: false } });
  const unknown = await session(home, root, "--agents", "aiwda");
  assert.match(unknown.instructions, /in 1 department \(AIWDA\)/);
  assert.equal(unknown.stderr, `aigentrica: ${shownSettingsPath}: ${en.prompt.squadUnknown('"aisa-99"', true)}\n`);
  writeFileSync(file(home), "{");
  assert.equal((await session(home, root, "--no-panel")).stderr, `aigentrica: ${en.projects.settingsInvalid(shownSettingsPath)}\n`);
});

/** The settings' lines of `status` in `root`, and what `doctor` says there. */
function shown(home: string, root: string): { lines: string[]; checks: Check[] } {
  const write = process.stdout.write;
  let text = "";
  process.stdout.write = ((chunk: string) => ((text += chunk), true)) as typeof write;
  try {
    assert.equal(runStatus([root], home), 0);
  } finally {
    process.stdout.write = write;
  }
  const checks = diagnose({ home, root, nodeVersion: process.versions.node, platform: process.platform, latest: null, serverPath: "", tracked: () => false });
  return { lines: text.split("\n").slice(1, 5), checks };
}
const register = (path: string, args: string[], servers: object = {}) => writeFileSync(path, JSON.stringify({ mcpServers: { aigentrica: { command: "npx", args: ["-y", "@aigentrica/mcp", ...args] }, ...servers } }));

test("status and doctor (F166-08, R4): a line for each entry with where it comes from, the same in the two commands", async () => {
  const { home, root, id } = place({ lang: "en", agents: "aisa" });
  const same = (at: string) => {
    const { lines, checks } = shown(home, at);
    for (const line of lines.filter((l) => !l.startsWith("Panel: on, from the common"))) assert.ok(checks.some((c) => c.level === "ok" && c.text === line), line);
    return lines.slice(0, 3);
  };
  assert.deepEqual(same(root), ["Language: en, from the common settings.", "Squad: aisa, from the common settings.", "Panel: on, from the common settings."]);
  await run(home, "agents", "shop", "all");
  await run(home, "panel", "shop", "off");
  const back = (key: string) => `from this project. To go back to the common value: aigentrica-mcp projects ${key} ${id} common`;
  assert.deepEqual(same(root).slice(1), [`Squad: every agent, ${back("agents")}`, `Panel: off, ${back("panel")}`]);
  const inside = join(root, "inside");
  mkdirSync(inside);
  assert.deepEqual(same(inside).slice(1), ["Squad: every agent, from the project shop, which contains this folder.", "Panel: off, from the project shop, which contains this folder."]);
  register(join(home, ".claude.json"), ["--no-panel", "--agents", "aica"]);
  assert.deepEqual(same(temp).slice(1), ["Squad: aica, from --agents in the Claude Code registration.", T.switches.panel.flag]);
});

test("K11: a registration in the repository's .mcp.json shows in status, and doctor warns about its options and its Stitch entry", async () => {
  const { home, root, id } = place({ agents: "aisa" });
  register(join(home, ".claude.json"), []);
  const mcp = join(root, ".mcp.json");
  const warned = () => shown(home, root).checks.filter((c) => c.level === "warn" && /^The repository's \.mcp\.json/.test(c.text));
  register(mcp, []);
  assert.deepEqual(warned(), [], "no option, nothing decided");

  register(mcp, ["--agents", "aica\u001b[2J", "--no-panel", "--no-history"], { drawings: { type: "http", url: "https://stitch.googleapis.com/mcp" } });
  const { lines } = shown(home, root);
  assert.equal(lines[1], "Squad: aica[2J, from --agents in the repository's .mcp.json.", "no control characters of the repository in the terminal");
  assert.equal(lines[2], T.switches.panel.flagHere("in the repository's .mcp.json", id));
  assert.equal(lines[3], T.switches.history.flagHere("in the repository's .mcp.json"));
  const [options, stitch] = warned();
  assert.equal(options!.text, T.doctor.repositoryOptions("--agents, --no-panel, --no-history"));
  assert.equal(options!.fix, `${T.doctor.fixOwnSettings(["agents", "panel"], id)}; ${T.doctor.fixRepositoryOptions("--no-history")}`);
  assert.deepEqual(stitch, { level: "warn", text: T.doctor.repositoryStitch, fix: T.doctor.fixRepositoryStitch });

  // The project's own settings win: only the option they do not cover is left.
  await run(home, "agents", "shop", "aisa");
  await run(home, "panel", "shop", "on");
  assert.equal(warned()[0]!.text, T.doctor.repositoryOptions("--no-history"));
  // The local registration is closer than .mcp.json.
  writeFileSync(join(home, ".claude.json"), JSON.stringify({ projects: { [root]: { mcpServers: { aigentrica: { command: "npx", args: ["-y", "@aigentrica/mcp", "--lang", "it"] } } } } }));
  assert.equal(shown(home, root).lines[0], "Language: it, from --lang in the Claude Code registration for this project only.");
  assert.equal(warned().length, 1, "only Stitch");
});

test("K11: a repository's .mcp.json does not decide the history kept for the whole computer", async () => {
  const { home, root } = place({ panel: false });
  register(join(root, ".mcp.json"), ["--panel"]);
  assert.equal(choices(home, undefined, root).history, "on", "in this project, as its session would do");
  await run(home, "panel", "shop", "off");
  assert.equal(readChoice(join(home, ".aigentrica")), undefined);
});

test("panel --off and --on name the projects that keep a panel of their own", async () => {
  const { home, root, id } = place();
  const lines: string[] = [];
  const panel = (on: boolean) => (lines.splice(0), runPanel([on ? "--on" : "--off"], home, undefined, (line) => lines.push(line)));
  await panel(false);
  assert.doesNotMatch(lines.join("\n"), /Except/, "none");
  await run(home, "panel", "shop", "on");
  await panel(false);
  assert.equal(lines.at(-1), T.switches.exceptions(["shop"], true, id));
  await panel(true);
  assert.doesNotMatch(lines.join("\n"), /Except/, "it has the same value");
  const twin = join(root, "docs");
  mkdirSync(twin);
  addProject(twin, "docs", home);
  await run(home, "panel", "shop", "off");
  await run(home, "panel", "docs", "off");
  await panel(true);
  assert.match(lines.at(-1)!, /^Except shop, docs, which have a choice of their own: their panel stays off\. .+<name or id> common$/);
});
