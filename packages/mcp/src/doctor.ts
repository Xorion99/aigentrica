// `doctor` and `status` (F83): two read-only commands for the terminal, without models; `panel` (F122-04) at the end.
// - doctor says what is missing or wrong in the installation and, for each item, the command that fixes it; it writes
//   nothing and fixes nothing (the user's choice, 2026-12-06). Problems (exit 1, for CI): Node too old, server not
//   registered, unreadable configuration or settings, a broken aigentrica.json, `check` errors or contradictions.
//   Warnings (exit 0): what `init` writes by default but a project may leave out on purpose (reminder, Stop hook,
//   permissions.ask), an older pinned version, a newer version on the registry, a configuration others can read.
//   Its network requests: the version check (update.ts), off with --no-update-check or in the configuration, and since
//   F143-03, only for a project registered with `projects github` and with a token saved, read-only calls to GitHub's
//   API on its two repositories (githubChecks): visibility, the token's permissions, labels and open milestones.
// - status summarises the project: version, language, squad, panel and history in use, each with where it comes from
//   (F165, F166: inUse, whose lines doctor shows too), open phase, `check`, last saved sessions.
//   It writes nothing (the history is read without pruning) and makes no request.
import { existsSync, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { parseArgs } from "node:util";
import { loadCatalog } from "./catalog.ts";
import { checkProject, type Issue } from "./check.ts";
import { stitchScope } from "./client-config.ts";
import { daysLeft, EXPIRY_WARN_DAYS, expiryOf, keychain, slotFor, tokenFor, verifyPermissions, type Keychain, type Permission } from "./credentials.ts";
import { PRIORITIES, readSetup, Unavailable, type Sources } from "./github.ts";
import { commonPath, readCommon, shownCommonPath } from "./common-settings.ts";
import { configPath, DEFAULTS, MAX_AGENTS, readConfig, shownPath, type Config, type ConfigKey } from "./config.ts";
import { lastTaskId, projectKey, realRoot, savedSessions } from "./history.ts";
import { openBrowser, openOn } from "./panel.ts";
import { alertWindow, iconCheck, makeIcon, removeIcon, windowOpener } from "./panel-icon.ts";
import { renewPanel } from "./panel-open.ts";
import { ensurePanel, HandoverSchema, otherPanel, readLivePanel, servePanel, type Handover, type PanelInfo } from "./panel-process.ts";
import { CONFIRM_RULES, isReminder, isStopCheck, STOP_COMMAND } from "./init.ts";
import { isInProgress, LINK_FILE, readCodeLink, readPlan } from "./project.ts";
import { doubles, oneRepo, ownerOf, readRegistry, repoOptions } from "./projects.ts";
import { squadProblem, VERSION } from "./prompt.ts";
import { installCommand } from "./auto-update.ts";
import { OLD_NPM } from "./launcher/contract.ts";
import { launcherPaths, readState } from "./launcher/files.ts";
import { oldNpm } from "./launcher/npm.ts";
import { pickVersion } from "./launcher/updater.ts";
import { probeNode } from "./launcher-install.ts";
import { findItems, pinnedVersion, type Item } from "./migrate.ts";
import { effective, readProjectSettings, SettingsError, settingsProblem, type Effective } from "./project-settings.ts";
import { subagentState } from "./subagents.ts";
import { nodeWarning } from "./safe-node.ts";
import { clientServers, registeredScopes, registrationIn, type Scope } from "./setup.ts";
import { choices, historyLine, switchPanel } from "./switches.ts";
import { connectCommand, localState, type TokensaveState } from "./tokensave.ts";
import { startScript } from "./via-launcher.ts";
import { chooseLang, lang, T } from "./texts/index.ts";
import { fetchLatest, installKind, isNewer, launcherLatest, updateHow } from "./update.ts";

/** A command of this package at this exact version, as the messages show it. */
export const npxCommand = (args: string) => `npx -y @aigentrica/mcp@${VERSION} ${args}`;

export interface Check {
  level: "ok" | "warn" | "fail";
  text: string;
  /** What to run or do, for warn and fail. */
  fix?: string;
  /** F166-07: GitHub does not accept the read token (401), for the page's row of that token. */
  refused?: true;
}

export interface DoctorDeps {
  home: string;
  /** The project folder, resolved with realpath. */
  root: string;
  nodeVersion: string;
  platform: NodeJS.Platform;
  /** The registry's version; null when the check is off, undefined when the registry did not answer. */
  latest: string | null | undefined;
  /** Where this server runs from, for the update command. */
  serverPath: string;
  /** The folder as given to doctor, added to the suggested commands; empty for the current folder. */
  folder?: string | undefined;
  /** F122-04: the port of the running panel (one for every project since F140-06), null if off; undefined leaves the line out. */
  panel?: number | null | undefined;
  /** F140-07: the version of a running panel this package cannot use (otherPanel). */
  otherPanel?: string | null | undefined;
  /** F150-08, for the tests: the launcher's Node version and whether git tracks a file. */
  probe?: (node: string) => string | undefined;
  tracked?: (root: string, file: string) => boolean;
  /** This Node's npm if too old for the automatic update (SEC-150-13), for the tests. */
  old?: string | undefined;
  /** F159: tokensave on this computer; undefined leaves the line out. */
  tokensave?: TokensaveState | undefined;
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const counts = (issues: readonly Issue[]) => ({ errors: issues.filter((i) => i.kind === "error").length, contradictions: issues.filter((i) => i.kind === "contradiction").length });

/** The saved configuration, or the defaults when it is missing or invalid. */
function savedConfig(home: string): Config {
  const read = readConfig(configPath(home));
  return "config" in read ? read.config : DEFAULTS;
}

/** The hooks of a settings group (`hooks.Stop`, `hooks.UserPromptSubmit`), flattened; a wrong shape gives none. */
function hooksOf(settings: Record<string, unknown>, event: string): Record<string, unknown>[] {
  const groups = isObject(settings.hooks) ? settings.hooks[event] : undefined;
  if (!Array.isArray(groups)) return [];
  return groups.flatMap((group) => (isObject(group) && Array.isArray(group.hooks) ? group.hooks.filter(isObject) : []));
}

/**
 * F150-08: the per-project installations left by versions before F150 (migrate.ts), one warning each, all fixed by
 * `migrate`; doctor itself changes nothing.
 */
function installChecks(items: readonly Item[], at: string, command: Command, out: Check[]): void {
  const d = T.doctor;
  const fix = command(`migrate${at}`) + (items.some((i) => i.kind !== "local" && i.tracked) ? d.fixMigrateTracked : "");
  for (const item of items) {
    const text = item.kind === "project" ? d.itemProject(item.version) : item.kind === "local" ? d.itemLocal(item.version) : d.itemHook(item.file);
    out.push({ level: "warn", text, fix });
  }
}

/** The project checks: only in a folder with plan/README.md or aigentrica.json. */
function projectChecks(root: string, folder: string, out: Check[], command: Command): void {
  const d = T.doctor;
  const at = folder ? ` "${folder}"` : "";
  const link = readCodeLink(root);
  if (link && "error" in link) out.push({ level: "fail", text: link.error, fix: d.fixLink(LINK_FILE) });

  const file = join(root, ".claude", "settings.json");
  let settings: Record<string, unknown> | undefined;
  let raw: string | undefined;
  try {
    raw = readFileSync(file, "utf8");
  } catch {
    // Missing: every item below is reported as missing.
  }
  if (raw !== undefined) {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (!isObject(parsed)) throw new Error();
      settings = parsed;
    } catch {
      out.push({ level: "fail", text: d.badSettings(".claude/settings.json"), fix: d.fixSettings });
      return;
    }
  }
  const existing = command(`init${at} --existing`);
  const reminder = settings ? hooksOf(settings, "UserPromptSubmit").some((h) => isReminder(h.command)) : false;
  out.push(reminder ? { level: "ok", text: d.reminderOk } : { level: "warn", text: d.reminderMissing, fix: command(`reminder${at}`) });

  // An old Stop hook is one of the items above, fixed by migrate.
  const stop = settings ? hooksOf(settings, "Stop").find(isStopCheck) : undefined;
  if (!stop) out.push({ level: "warn", text: d.stopMissing, fix: existing });
  else if (stop.command === STOP_COMMAND) out.push({ level: "ok", text: d.stopOk });

  const permissions = settings && isObject(settings.permissions) ? settings.permissions : undefined;
  const ask = Array.isArray(permissions?.ask) ? permissions.ask : [];
  const missing = CONFIRM_RULES.filter((rule) => !ask.includes(rule));
  out.push(missing.length === 0 ? { level: "ok", text: d.confirmOk } : { level: "warn", text: d.confirmMissing(missing.join(", ")), fix: existing });

  const { errors, contradictions } = counts(checkProject(root));
  out.push(errors + contradictions === 0
    ? { level: "ok", text: d.checkOk }
    : { level: "fail", text: d.checkIssues(errors, contradictions), fix: command(`check${at}`) });
}

type Command = (args: string) => string;

/**
 * F150-08: the commands doctor suggests. With the launcher or npm's global folder the `aigentrica-mcp` of the terminal
 * runs the version in use; otherwise this version through npx.
 */
export const commandFor = (serverPath: string): Command => {
  const kind = installKind(serverPath);
  return kind === "launcher" || kind === "global" ? (args) => `aigentrica-mcp ${args}` : npxCommand;
};

/** How the user-scope entry starts AIgentrica (F150-07 ADR D8, D10). */
export type EntryKind = "launcher" | "npx" | "global" | "source" | "other";

export function entryKind(entry: unknown, home: string): EntryKind {
  const args = isObject(entry) && Array.isArray(entry.args) ? entry.args.filter((a): a is string => typeof a === "string") : [];
  if (args.includes(startScript(launcherPaths(home)))) return "launcher";
  if (pinnedVersion(entry)) return "npx";
  const script = args.find((arg) => /server\.[jt]s$/.test(arg));
  if (!script) return "other";
  const kind = installKind(script);
  return kind === "global" ? "global" : kind === "source" ? "source" : "other";
}

export interface LauncherDeps {
  home: string;
  /** The Node the launcher entry starts with: its version, undefined if it does not answer. */
  probe?: (node: string) => string | undefined;
  /** This Node's npm if too old for the automatic update (SEC-150-13), and the time; for the tests. */
  old?: string | undefined;
  now?: number;
}

/** SEC-150-03: without a check that reached the registry for this long, new versions may be hidden. */
const STALE_CHECK_MS = 14 * 24 * 3_600_000;

/** SEC-161-23: a Node with known vulnerabilities is a warning; how to update it depends on whose it is. */
function unsafeNode(home: string, version: string, path?: string): Check | undefined {
  const d = T.doctor;
  const found = nodeWarning(home, version, path);
  if (!found) return undefined;
  return { level: "warn", ...(found.own ? { text: d.ownNodeUnsafe(version, found.minimum), fix: d.fixOwnNode } : { text: d.nodeUnsafe(version, found.minimum), fix: d.fixNodeUnsafe }) };
}

/** The Node registered with the launcher: it answers, is 22 or newer and has no known vulnerability. */
function launcherNode(home: string, node: string, version: string | undefined, install: string): Check {
  if (!version || Number(version.split(".")[0]) < 22) return { level: "fail", text: T.doctor.launcherNodeBad(node), fix: install };
  return unsafeNode(home, version, node) ?? { level: "ok", text: T.doctor.launcherNodeOk(node, version) };
}

/**
 * F150-08 (ADR D4, D8, SEC-150-07): the user-scope entry and, with the launcher, its Node, the version in use with the
 * commit and Rekor logIndex of its provenance, the last error, why the automatic update is off and the refused versions.
 */
export function launcherChecks(entry: unknown, { home, probe = (node) => probeNode(node)?.version, old = oldNpm(), now = Date.now() }: LauncherDeps, command: Command): Check[] {
  const d = T.doctor;
  const install = command("install");
  const kind = entryKind(entry, home);
  if (kind === "npx") return [{ level: "warn", text: d.userPinned(pinnedVersion(entry)!), fix: install }];
  // Node 22 is supported without the automatic update (the user's choice, F150-11): said, not a problem to fix.
  if (kind === "global" && old) return [{ level: "ok", text: d.userGlobalOldNpm(old, installCommand()) }];
  if (kind === "global") return [{ level: "warn", text: d.userGlobal, fix: install }];
  if (kind === "source") return [{ level: "ok", text: d.userSource }];
  if (kind !== "launcher") return [];
  const out: Check[] = [{ level: "ok", text: d.userLauncher }];
  const node = isObject(entry) && typeof entry.command === "string" ? entry.command : "";
  out.push(launcherNode(home, node, node ? probe(node) : undefined, install));
  const state = readState(launcherPaths(home));
  // Just installed, no session has started it yet: it is the version the next one starts.
  const current = state.current ?? pickVersion(state);
  const info = current ? state.installed[current] : undefined;
  if (!current || !info) out.push({ level: "fail", text: d.launcherNone, fix: install });
  else out.push({ level: "ok", text: d.launcherVersion(current, info.commit, info.logIndex, info.installedAt.slice(0, 10)) });
  if (state.lastError) out.push({ level: "warn", text: d.launcherError(state.lastError.at.slice(0, 16).replace("T", " "), state.lastError.message), fix: d.fixLauncherLog });
  if (state.inactive) out.push({ level: "warn", text: d.launcherInactive(state.inactive), ...(OLD_NPM.test(state.inactive) ? { fix: installCommand() } : {}) });
  const reached = state.lastCheckOk ?? info?.installedAt;
  if (!state.inactive && reached && now - Date.parse(reached) > STALE_CHECK_MS) out.push({ level: "warn", text: d.launcherStale(reached.slice(0, 10)), fix: command("update") });
  const invalid = Object.keys(state.invalid);
  if (invalid.length > 0) out.push({ level: "warn", text: d.launcherInvalid(invalid.join(", ")), fix: d.fixLauncherLog });
  return out;
}

/** F159: tokensave is optional, so its line is always ok, with the command to run in the text. */
function tokensaveText(state: TokensaveState): string {
  const d = T.doctor;
  if (state.kind === "connected") return d.tokensaveOk(state.version);
  if (state.kind === "unconnected") return d.tokensaveUnconnected(state.version, connectCommand);
  return state.kind === "silent" ? d.tokensaveSilent : d.tokensaveAbsent;
}

function readableByOthers(path: string, platform: NodeJS.Platform): boolean {
  try {
    return platform !== "win32" && (statSync(path).mode & 0o077) !== 0;
  } catch {
    // Read a moment ago: a failure here leaves the permissions unchecked.
    return false;
  }
}

/** F161-21: new-projects.json, with every reason it is refused; no line without it, because it is optional. */
function commonChecks(home: string, platform: NodeJS.Platform): Check[] {
  const d = T.doctor;
  const { read } = readCommon(home);
  if ("missing" in read) return [];
  if ("newer" in read) return [{ level: "warn", text: d.commonNewer(shownCommonPath), fix: d.fixCommonNewer }];
  if ("unsafe" in read) return [{ level: "warn", text: d.dataOpen, fix: "chmod 700 ~/.aigentrica" }];
  if ("invalid" in read) return [{ level: "fail", text: d.commonBad(shownCommonPath, read.invalid), fix: d.fixCommon(shownCommonPath) }];
  return [readableByOthers(commonPath(home), platform) ? { level: "warn", text: d.configOpen(shownCommonPath), fix: `chmod 600 ${shownCommonPath}` } : { level: "ok", text: d.commonOk(shownCommonPath) }];
}

/** The option of a registered command that fixes an entry. */
const optionOf = (key: ConfigKey, value: unknown): string => {
  if (key === "panel") return value ? "--panel" : "--no-panel";
  return key === "lang" || key === "agents" ? `--${key}` : `--no-${key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`;
};

/** The entries a project can have of its own (R2). */
const OWN = ["lang", "agents", "panel"] as const;

interface InUse {
  now: Effective;
  scope: Scope;
  /** The project's id, if it is registered: only then `projects` can give it settings of its own. */
  id: string | undefined;
  lines: Record<(typeof OWN)[number] | "history", string>;
  /** F172-13: null when off for everyone, which is today's behaviour and says nothing. */
  subagents: string | null;
}

/**
 * R4, K11: what the next session in `root` uses, a line for each entry with where it comes from, from the registration
 * the panel reads too (registrationIn). The same lines for `status` and `doctor`.
 */
function inUse(home: string, root: string): InUse {
  const s = T.status;
  const w = T.switches;
  const { scope, fixed } = registrationIn(home, root);
  const catalog = loadCatalog(lang);
  const now = effective(home, fixed, root, (agents) => agents === "" || squadProblem(catalog, agents) === undefined);
  const registry = readRegistry(home);
  const projects = "projects" in registry ? registry.projects : [];
  const id = projects.find((p) => p.id === projectKey(root))?.id;
  const from = (key: (typeof OWN)[number] | "subagents"): string => {
    const at = now[key];
    if (at.from === "command") return s.from.command(optionOf(key, at.value), w.where[scope]);
    if (at.from !== "project") return s.from[at.from];
    return at.project === id ? s.from.project(key, id) : s.from.above(projects.find((p) => p.id === at.project)?.name ?? at.project);
  };
  const chosen = choices(home, undefined, root);
  const panel = () => {
    if (chosen.panel === "file" && !chosen.project) return w.panel.file;
    if (chosen.panel === "flag") return scope === "user" ? w.panel.flag : w.panel.flagHere(w.where[scope], id ?? T.status.nameOrId);
    return s.panel(chosen.panel === "on", from("panel"));
  };
  // The squad of a .mcp.json is text of the repository: no control characters to the terminal.
  const squad = now.agents.value.replace(/[\p{Cc}\p{Cf}]/gu, "").slice(0, MAX_AGENTS);
  const language = chooseLang(undefined, now.lang.value);
  return {
    now,
    scope,
    id,
    lines: {
      lang: now.lang.from === "default" ? s.langSystem(language) : s.lang(language, from("lang")),
      agents: s.agents(squad, from("agents")),
      panel: panel(),
      history: historyLine(chosen),
    },
    subagents: now.subagents.value || now.subagents.from === "project" ? s.subagents(now.subagents.value, from("subagents")) : null,
  };
}

/** K11: what the repository's .mcp.json decides here in place of the user's settings; Claude Code asks before using it. */
function repositoryChecks(home: string, root: string, { now, scope, id }: InUse): Check[] {
  const d = T.doctor;
  const out: Check[] = [];
  if (scope === "project") {
    const keys = (Object.keys(now) as ConfigKey[]).filter((key) => now[key].from === "command" && !(key === "autoUpdate" && now.updateCheck.from === "command"));
    const names = (of: ConfigKey[]) => of.map((key) => optionOf(key, now[key].value)).join(", ");
    const own = OWN.filter((key) => keys.includes(key));
    const rest = keys.filter((key) => !(OWN as readonly ConfigKey[]).includes(key));
    const fix = [...(own.length > 0 ? [d.fixOwnSettings(own, id)] : []), ...(rest.length > 0 ? [d.fixRepositoryOptions(names(rest))] : [])].join("; ");
    if (keys.length > 0) out.push({ level: "warn", text: d.repositoryOptions(names(keys)), fix });
  }
  if (stitchScope(clientServers(home, root)) === "project") out.push({ level: "warn", text: d.repositoryStitch, fix: d.fixRepositoryStitch });
  return out;
}

/** The settings in use, the panel and the history as they really are. F165 (R9): off by choice is information, never a problem. */
function settingsChecks({ home, root, panel, otherPanel: other }: DoctorDeps, isProject: boolean): Check[] {
  const used = inUse(home, root);
  const { now, lines } = used;
  const out: Check[] = [];
  // F87-03: in a project, a language nobody chose lets the model switch.
  if (isProject && now.lang.from === "default") out.push({ level: "warn", text: T.doctor.langSystem, fix: T.doctor.fixLang });
  else out.push({ level: "ok", text: lines.lang });
  out.push({ level: "ok", text: lines.agents });
  if (other) out.push({ level: "warn", text: T.cli.panelOther(other, VERSION) });
  if (!now.panel.value || now.panel.from === "project" || now.panel.from === "command") out.push({ level: "ok", text: lines.panel });
  if (used.subagents) out.push({ level: "ok", text: used.subagents });
  if (now.subagents.value && isProject) {
    const { missing, command } = subagentState(home, root);
    if (missing.length > 0) out.push({ level: "warn", text: T.doctor.subagentsMissing(missing.length), fix: command });
  }
  // Off by choice, it can still have been opened by hand.
  if (!other && typeof panel === "number") out.push({ level: "ok", text: T.doctor.panelOn(panel) });
  else if (!other && panel === null && now.panel.value) out.push({ level: "ok", text: T.doctor.panelOff });
  return [...out, { level: "ok", text: lines.history }, ...repositoryChecks(home, root, used)];
}

/** Every check, in order; nothing is written. */
export function diagnose(deps: DoctorDeps): Check[] {
  const d = T.doctor;
  const out: Check[] = [];
  const major = Number(deps.nodeVersion.split(".")[0]);
  const entry = clientServers(deps.home, deps.root).user.aigentrica;
  // With the launcher the Node that matters is the registered one, below: this one only runs doctor.
  const unsafe = entryKind(entry, deps.home) === "launcher" ? undefined : unsafeNode(deps.home, deps.nodeVersion);
  if (major < 22) out.push({ level: "fail", text: d.nodeOld(deps.nodeVersion), fix: d.fixNode });
  else out.push(unsafe ?? { level: "ok", text: d.nodeOk(deps.nodeVersion) });

  // F150-08: under the launcher the registry is the launcher's alone (ADR D4): null unless it saw a version it does not install.
  if (deps.latest === null && installKind(deps.serverPath) === "launcher") out.push({ level: "ok", text: d.updateLauncher(VERSION) });
  else if (deps.latest === null) out.push({ level: "ok", text: d.updateOff(VERSION) });
  else if (deps.latest === undefined) out.push({ level: "ok", text: d.updateUnknown(VERSION) });
  else if (isNewer(deps.latest, VERSION)) out.push({ level: "warn", text: d.updateNew(deps.latest, VERSION), fix: updateHow(deps.latest, installKind(deps.serverPath), deps.old) });
  else out.push({ level: "ok", text: d.updateOk(VERSION) });

  const command = commandFor(deps.serverPath);
  const scopes = registeredScopes(deps.home, deps.root);
  const legacy = registeredScopes(deps.home, deps.root, undefined, "agentrica");
  if (scopes.length === 0) out.push({ level: "fail", text: d.notRegistered, fix: command("install") });
  else out.push({ level: "ok", text: d.registered(scopes.map((s) => T.setup.scope[s]).join("; ")) });
  out.push(...launcherChecks(entry, { home: deps.home, old: deps.old, ...(deps.probe ? { probe: deps.probe } : {}) }, command));
  // F151-08: only with an icon made by `panel --icon`.
  const icon = iconCheck(deps.home);
  if (icon) out.push(icon.ok ? { level: "ok", text: icon.text } : { level: "fail", text: icon.text, fix: d.fixIcon });
  // F150-08: the per-project installations, in any folder (a project or not).
  const items = findItems(deps.root, { home: deps.home, ...(deps.tracked ? { tracked: deps.tracked } : {}) });
  installChecks(items, deps.folder ? ` "${deps.folder}"` : "", command, out);
  for (const scope of legacy) out.push({ level: "warn", text: d.legacy(T.setup.scope[scope]), fix: `claude mcp remove agentrica --scope ${scope}` });

  if (deps.tokensave) out.push({ level: "ok", text: tokensaveText(deps.tokensave) });

  const path = configPath(deps.home);
  const read = readConfig(path);
  if ("invalid" in read) out.push({ level: "fail", text: d.configBad(shownPath, read.invalid), fix: d.fixConfig(shownPath) });
  else if ("missing" in read) out.push({ level: "ok", text: d.configMissing(shownPath) });
  else out.push(readableByOthers(path, deps.platform) ? { level: "warn", text: d.configOpen(shownPath), fix: `chmod 600 ${shownPath}` } : { level: "ok", text: d.configOk(shownPath) });
  out.push(...commonChecks(deps.home, deps.platform));
  // F166-04: the text says what to do.
  const ownSettings = settingsProblem(deps.home);
  if (ownSettings) out.push({ level: "warn", text: ownSettings });

  const isProject = existsSync(join(deps.root, "plan", "README.md")) || existsSync(join(deps.root, LINK_FILE));
  out.push(...settingsChecks(deps, isProject));
  if (isProject) projectChecks(deps.root, deps.folder ?? "", out, command);
  else out.push({ level: "warn", text: d.noProject, fix: command(`init${deps.folder ? ` "${deps.folder}"` : ""} --existing`) });
  return out;
}

/**
 * F166-05 (K2): the read token of the project's owner with the expiry of the same slot, and no secret when plan/ is read.
 * The fix renews the token in use, and saves a missing one for the owner.
 */
async function readTokenCheck(chain: Keychain, owner: string, state: string, again: string): Promise<{ check: Check; secret?: string; fix: string }> {
  const g = T.doctor.github;
  const { slot, own } = await slotFor(chain, "github", owner);
  const found = await tokenFor(chain, owner);
  const fix = g.fixToken(again, own || found === "none" ? owner : undefined);
  const warn = (text: string) => ({ check: { level: "warn" as const, text, fix }, fix });
  if (found === "none") return warn(g.noToken(state));
  const date = await expiryOf(chain, slot);
  const days = date ? daysLeft(date) : undefined;
  if (days !== undefined && days < 0) return warn(g.expired(date!));
  if (found === "unusable") return warn(T.github.ownUnusable(owner));
  if (days !== undefined && days <= EXPIRY_WARN_DAYS) return { ...warn(g.expiring(date!, days)), secret: found.secret };
  return { check: { level: "ok", text: g.tokenOk(date) }, secret: found.secret, fix };
}

/** F142-03 W5, W6: the write token by presence and expiry only, never its secret, whose read opens macOS's dialog. */
async function writeTokenCheck(chain: Keychain, owner: string): Promise<Check[]> {
  const g = T.doctor.github;
  const { slot, own } = await slotFor(chain, "github.write", owner);
  if (!(await chain.has(slot))) return [];
  const until = await expiryOf(chain, slot);
  const left = until ? daysLeft(until) : undefined;
  if (left === undefined || left > EXPIRY_WARN_DAYS) return [{ level: "ok", text: g.writeOk(until) }];
  return [{ level: "warn", text: left < 0 ? g.writeExpired(until!) : g.writeExpiring(until!, left), fix: g.fixWrite(own ? owner : undefined) }];
}

/**
 * F143-03: the GitHub setup of the project in `root`, if `projects github` registered it; none otherwise, and then no
 * request. Read only: where tasks and findings go (F170, R43), the token, its expiry and permissions, a private state repository, the `prio:`, `rep:` and `stato:`
 * labels and the milestone of the phase open in plan/, each with its fix.
 */
export async function githubChecks(root: string, home: string, sources: Pick<Sources, "chain" | "get"> = {}): Promise<Check[]> {
  const read = readRegistry(home);
  const project = "projects" in read ? read.projects.find((p) => p.id === projectKey(root)) : undefined;
  if (!project?.github) return [];
  const { state, code } = project.github;
  const g = T.doctor.github;
  // AISA-09: a name with spaces or quotes would break the command once copied; the id always works.
  const command = `aigentrica-mcp projects github ${/^[\w.-]+$/.test(project.name) ? project.name : project.id}`;
  const again = `${command} ${repoOptions(project.github)}`;
  const one = oneRepo(project.github);
  const destination: Check = { level: "ok", text: one ? g.together(code) : g.apart(state, code) };
  const chain = "chain" in sources ? sources.chain : keychain();
  if (!chain) return [destination, { level: "warn", text: T.token.noKeychain }];
  const owner = ownerOf(project.github);
  if (!owner) return [{ level: "warn", text: T.github.twoOwners(state, code), fix: `aigentrica-mcp projects github ${project.id} --state <owner/repo> --code <owner/repo>` }];
  const reader = await readTokenCheck(chain, owner, state, again);
  if (!reader.secret) return [destination, reader.check];
  const { secret, fix } = reader;
  const out: Check[] = [reader.check, ...(await writeTokenCheck(chain, owner))];

  const get = sources.get; // undefined: the readers' own default
  // A refusal is a permission to fix; no network or the rate limit leave the rest unchecked.
  let setup: Awaited<ReturnType<typeof readSetup>> | undefined;
  try {
    setup = await readSetup(state, secret, get);
  } catch (error) {
    if (!(error instanceof Unavailable)) throw error;
    if (error.reason !== "denied") return [destination, ...skipped(error.reason === "invalid", out, fix)];
  }
  // SEC-170-03: a public repository is asked nothing more. With a single one that is a choice, not a fault (R45).
  if (setup && !setup.private) return [...out, one ? { level: "warn", text: g.publicOne(code), fix: g.fixPublicOne(command, code) } : { level: "fail", text: g.public(state), fix: g.fixPublic(state) }];
  out.unshift(destination);
  const permissions = await verifyPermissions(secret, { state, code }, get);
  const missing = (Object.keys(permissions) as Permission[]).filter((k) => !permissions[k]);
  if (missing.length > 0) out.push({ level: "warn", text: g.permissionsMissing(missing.map((k) => g.permission[k]).join(", ")), fix: g.fixPermissions(one ? [code] : [state, code]) });
  else out.push({ level: "ok", text: g.permissionsOk(one) });
  if (!setup) return out;
  out.push({ level: "ok", text: g.private(state) });
  const labels = [...PRIORITIES.filter((l) => !setup.labels.includes(l)), ...["rep:", "stato:"].filter((prefix) => !setup.labels.some((l) => l.startsWith(prefix)))];
  out.push(labels.length > 0 ? { level: "warn", text: g.labelsMissing(labels.join(", ")), fix: g.fixLabels(state) } : { level: "ok", text: g.labelsOk });
  const open = readPlan(root).openPhase;
  if (open) {
    const has = setup.milestones.some((m) => /^(F\d{1,4})\b/.exec(m)?.[1] === open.id);
    out.push(has ? { level: "ok", text: g.milestoneOk(open.id) } : { level: "warn", text: g.milestoneMissing(open.id), fix: g.fixMilestone(state, open.id) });
  }
  return out;
}

/** F170: this folder and the other one its project is registered with, if it is there twice (init --for, then the code). */
export function doubleChecks(root: string, home: string, command: Command): Check[] {
  const read = readRegistry(home);
  const id = projectKey(root);
  return doubles("projects" in read ? read.projects : [])
    .filter(({ plan, code }) => plan.id === id || code.id === id)
    .map(({ plan, code }) => ({ level: "warn", text: T.doctor.double(plan.name, plan.root, code.root), fix: command(`projects remove ${code.id}`) }));
}

/**
 * The GitHub checks cut short: F147-02 (#38) a token GitHub does not accept (401) replaces the «token present» line and its
 * permissions are not checked; no network or the rate limit leave the rest unchecked.
 */
function skipped(invalid: boolean, out: Check[], fix: string): Check[] {
  const g = T.doctor.github;
  return invalid ? [{ level: "warn", text: g.invalid, fix, refused: true }, ...out.slice(1)] : [...out, { level: "warn", text: g.unreachable }];
}

const MARK = { ok: "✓", warn: "!", fail: "✗" } as const;

/** The report: one line per check, the fix indented below it, then the totals. */
export function doctorText(checks: readonly Check[]): string {
  const lines = [T.doctor.title(VERSION)];
  for (const c of checks) {
    lines.push(`${MARK[c.level]} ${c.text}`);
    if (c.fix) lines.push(`    → ${c.fix}`);
  }
  const fails = checks.filter((c) => c.level === "fail").length;
  const warns = checks.filter((c) => c.level === "warn").length;
  lines.push("", T.doctor.summary(fails, warns));
  return lines.join("\n");
}

/** `doctor [folder] [--no-update-check]`: prints the report; 1 with at least one problem, 0 otherwise, 2 wrong usage. */
export async function runDoctor(args: string[], home = homedir(), latest: (on: boolean) => Promise<string | null | undefined> = async (on) => (on ? fetchLatest() : null)): Promise<number> {
  let root: string;
  let folder: string | undefined;
  let noUpdate: boolean;
  try {
    const { values, positionals } = parseArgs({ args, options: { lang: { type: "string" }, "no-update-check": { type: "boolean" } }, allowPositionals: true });
    if (positionals.length > 1) throw new Error();
    folder = positionals[0];
    root = realRoot(folder ?? ".");
    noUpdate = values["no-update-check"] ?? false;
  } catch {
    process.stderr.write(`${T.doctor.usage}\n`);
    return 2;
  }
  const serverPath = process.argv[1] ?? "";
  const checks = diagnose({
    home,
    root,
    nodeVersion: process.versions.node,
    platform: process.platform,
    latest: installKind(serverPath) === "launcher" ? (launcherLatest(home) ?? null) : await latest(!noUpdate && savedConfig(home).updateCheck),
    serverPath,
    folder,
    panel: (await readLivePanel(home))?.port ?? null,
    otherPanel: otherPanel(home),
    tokensave: localState(home, root),
  });
  checks.push(...doubleChecks(root, home, commandFor(serverPath)), ...(await githubChecks(root, home)));
  process.stdout.write(`${doctorText(checks)}\n`);
  return checks.some((c) => c.level === "fail") ? 1 : 0;
}

/** `status [folder]`: the project summary; 0, or 2 for wrong usage. */
export function runStatus(args: string[], home = homedir()): number {
  let root: string;
  try {
    const { positionals } = parseArgs({ args, options: { lang: { type: "string" } }, allowPositionals: true });
    if (positionals.length > 1) throw new Error();
    root = realRoot(positionals[0] ?? ".");
  } catch {
    process.stderr.write(`${T.status.usage}\n`);
    return 2;
  }
  const s = T.status;
  const chosen = choices(home, undefined, root);
  // F87-01: as the panel, the phase of the last backlog task, here from the saved sessions.
  const plan = readPlan(root, chosen.history === "on" ? lastTaskId(root, home) : undefined);
  const link = readCodeLink(root);
  const { lines: used, subagents } = inUse(home, root);
  const lines = [s.head(VERSION), used.lang, used.agents, used.panel, ...(subagents ? [subagents] : []), used.history, s.project(plan.name, root)];
  if (link) lines.push("path" in link ? s.code(link.path) : link.error);
  const open = plan.openPhase;
  if (open) lines.push(s.phase(open.title, open.status, open.tasks.filter((t) => t.done).length, open.tasks.length));
  else lines.push(plan.notice ?? s.noOpenPhase);
  const others = plan.phases.filter((p) => isInProgress(p.status) && p.id !== open?.id).map((p) => p.id);
  if (others.length > 0) lines.push(s.alsoInProgress(others.join(", ")));
  const { errors, contradictions } = counts(checkProject(root));
  lines.push(errors + contradictions === 0 ? s.checkOk : s.checkIssues(errors, contradictions, npxCommand("check")));
  const sessions = savedSessions(root, home);
  const last = sessions[0];
  if (last) lines.push(s.sessions(sessions.length, last.startedAt.slice(0, 16).replace("T", " "), last.calls, last.questions));
  else if (chosen.history === "on") lines.push(s.noSessions);
  process.stdout.write(`${lines.join("\n")}\n`);
  return 0;
}

/**
 * F140-04: `panel --serve`, the single panel's process, started detached by an MCP server (panel-process.ts). It exits 0
 * without writing anything if another panel holds the lock, and closes cleanly on the signals.
 */
async function serve(home: string, print: (line: string, error?: boolean) => unknown, handover = false): Promise<number> {
  // F147-05: with --handover, port and token of the panel that restarted into this one, on stdin. A bad input is never
  // echoed: JSON.parse's message quotes it, and it holds the token.
  let given: Handover | undefined;
  if (handover) {
    try {
      given = HandoverSchema.parse(JSON.parse(readFileSync(0, "utf8")));
    } catch {
      print(T.cli.panelUsage, true);
      return 2;
    }
  }
  let served;
  try {
    served = await servePanel(home, given ? { handover: given } : {});
  } catch (error) {
    // All ten ports taken or panel.json not written: one line, which the detached start discards and a person sees.
    print(`aigentrica: ${(error instanceof Error ? error.message : String(error)).replace(/\p{Cc}/gu, " ")}`, true);
    return 1;
  }
  if (!served) return 0;
  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"] as const) process.once(signal, () => void served.close());
  await served.closed;
  return 0;
}

/**
 * The id of the registered project of `root` or of the nearest folder above it; else `root`'s own (an unregistered folder).
 * Empty, the page's first view, from the home folder, where the icon and the installer open the panel (F161-QA-06).
 */
function nearestProject(root: string, home: string): string {
  const registry = readRegistry(home);
  const projects = "projects" in registry ? registry.projects : [];
  for (let dir = root; ; dir = dirname(dir)) {
    const found = projects.find((p) => p.root === dir);
    if (found) return found.id;
    if (dirname(dir) === dir) return root === realRoot(home) ? "" : projectKey(root);
  }
}

/** `panel --off` and `--on`; F166-08: then the projects whose own panel stays as it is (an unusable settings file has none). */
function turnPanel(on: boolean, home: string, print: (line: string, error?: boolean) => unknown): number {
  const code = switchPanel(on, home, print);
  if (code !== 0) return code;
  const registry = readRegistry(home);
  let own: ReturnType<typeof readProjectSettings>;
  try {
    own = readProjectSettings(home);
  } catch (error) {
    if (error instanceof SettingsError) return code;
    throw error;
  }
  const others = "projects" in registry ? registry.projects.filter((p) => own[p.id]?.panel === !on) : [];
  if (others.length > 0) print(T.switches.exceptions(others.map((p) => p.name), !on, others.length === 1 ? others[0]!.id : undefined));
  return code;
}

/**
 * F122-04: `panel` reopens the panel in the browser on this folder's project, without the model (`!npx @aigentrica/mcp
 * panel` in Claude Code too); since F140-06 it starts the single panel if it is not running. The URL is printed only if
 * the browser does not open (SEC-122-07). 0 opened, 1 not started, 2 wrong usage.
 */
/** F151-08: `panel --icon` makes the icon (again), `panel --no-icon` removes it. */
function runIcon(make: boolean, home: string, print: (line: string, error?: boolean) => unknown): number {
  if (!make) {
    const removed = removeIcon(home);
    print(removed ? T.cli.iconRemoved(removed) : T.cli.iconNone);
    return 0;
  }
  const made = makeIcon(home);
  if ("problem" in made) {
    print(made.problem, true);
    return 1;
  }
  print(T.cli.iconMade(made.made));
  if (process.platform === "darwin") print(T.cli.iconMac);
  if (made.unstable) print(T.cli.iconUnstable(made.unstable));
  return 0;
}

export async function runPanel(
  args: string[],
  home = homedir(),
  open: (url: string) => Promise<boolean> = openBrowser,
  print = (line: string, error = false): unknown => (error ? process.stderr : process.stdout).write(`${line}\n`),
  ensure: (home: string) => Promise<PanelInfo | null> = (home) => ensurePanel(process.argv[1] ?? "", home),
  renew: (home: string, info: PanelInfo) => Promise<PanelInfo> = renewPanel,
): Promise<number> {
  let root: string;
  let serving: boolean | undefined;
  let handover = false;
  let icon: boolean | undefined;
  let window = false;
  let turn: boolean | undefined;
  try {
    const { positionals, values } = parseArgs({
      args,
      options: { lang: { type: "string" }, serve: { type: "boolean" }, handover: { type: "boolean" }, icon: { type: "boolean" }, "no-icon": { type: "boolean" }, window: { type: "boolean" }, on: { type: "boolean" }, off: { type: "boolean" } },
      allowPositionals: true,
    });
    if (positionals.length > 0 || (values.icon && values["no-icon"])) throw new Error();
    serving = values.serve;
    handover = values.handover === true;
    icon = values.icon ? true : values["no-icon"] ? false : undefined;
    window = values.window === true;
    turn = values.on ? true : values.off ? false : undefined;
    if (turn !== undefined && Object.keys(values).some((key) => key !== "lang" && key !== (turn ? "on" : "off"))) throw new Error();
    root = realRoot(".");
  } catch {
    print(T.cli.panelUsage, true);
    return 2;
  }
  if (turn !== undefined) return turnPanel(turn, home, print);
  if (serving) return serve(home, print, handover);
  if (icon !== undefined) return runIcon(icon, home, print);
  // F151-08: the icon's click (`--window`) has no terminal: a window of its own, and its errors shown (F151-ARC-02).
  if (window) {
    open = windowOpener(home, open);
    const said = print;
    print = (line, error = false) => (error && alertWindow(line.replaceAll("`", "")), said(line, error));
  }
  // F151-05 (S151-07): a panel older than this package, even one this session cannot read, restarts into the installed one.
  const live = (await ensure(home)) ?? (otherPanel(home) ? await readLivePanel(home) : null);
  const panel = live && (await renew(home, live));
  if (!panel || otherPanel(home)) {
    const other = otherPanel(home);
    print(other ? T.cli.panelOther(other, VERSION) : T.cli.panelNotStarted, true);
    return 1;
  }
  // F151-11: a one-time code in the address; printed only if the browser did not start.
  const opened = await openOn(panel, nearestProject(root, home), open);
  if (!opened) {
    print(T.cli.panelNotStarted, true);
    return 1;
  }
  print(opened === true ? T.cli.panelOpened : T.cli.panelUrl(opened));
  return 0;
}
