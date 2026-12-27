// F118-04: the panel changes Claude Code's configuration, only after a confirmation in the page: the Stitch server with
// its API key (until F150-09 also the pinned version of the «aigentrica» entry, now the launcher's job). Threat model SEC-CFG-01..09 and privacy
// requirements PRIV-STITCH-01..06 in plan/118 of the website repository.
// Since F166-06 also the key of one project, at local scope, over the common one at user scope (K9): Claude Code keeps it for
// the whole git repository (K10).
// - The server never writes ~/.claude.json or .mcp.json: the client does, with `claude mcp`, without a shell.
// - The answers are a closed set (`ConfigResult`): neither the key nor the output of `claude` ever goes back to the page.
// - ponytail: the entry goes to `claude mcp add-json` as an argument, so for the length of the command the key is in the
//   process arguments, visible to other users of the same computer (risk accepted by the user, SEC-CFG-04). From stdin
//   (`add-json <name> -`) Claude Code refuses inside a session on purpose. On a shared computer: an environment variable
//   (`${STITCH_API_KEY}` in the header) instead of the key.
// - ponytail: no event in the panel activity or in the history (closed schema, F82): the write is the user's click.
import { spawn } from "node:child_process";
import { cmdLine, missingOnWindows, shimTarget, type RunResult, type Scope } from "./setup.ts";

export const STITCH_URL = "https://stitch.googleapis.com/mcp";
/** F131-04: ten minutes, the per-server `timeout` field of Claude Code (code.claude.com/docs/en/mcp, checked 2026-12-16). */
export const STITCH_TIMEOUT_MS = 600_000;
/** A key: printable ASCII without spaces, so no CR/LF or other header injection (SEC-CFG-03). */
export const KEY = /^[\x21-\x7E]{10,512}$/;
const TIMEOUT_MS = 20_000;
/** The scope Claude Code uses when a name is in more than one: the closest to the project. */
const NEAREST: readonly Scope[] = ["local", "project", "user"];

export type Run = (command: string, args: string[]) => Promise<RunResult>;
/** `ambiguous`: more than one Stitch entry where one is expected, or a name not to be passed to `claude`; `half`: see ConfigResult. */
export type ConfigFailure = "bad-key" | "exists" | "no-claude" | "failed" | "busy" | "ambiguous" | "not-there";
/** `scope`: where the key in effect is now, null without Stitch. `half` (K9): the old key is gone, the new one is not written. */
export type ConfigResult = { ok: true; scope: Scope | null } | { ok: false; reason: ConfigFailure } | { ok: false; reason: "half"; scope: Scope | null };
type Servers = Record<Scope, Record<string, unknown>>;
/** The names of Claude Code's servers, none that starts as an option. */
const SERVER_NAME = /^\w[\w-]{0,63}$/;

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

/** An http entry with Stitch's host, never its headers (PRIV-STITCH-04). */
const isStitch = (entry: unknown) => isRecord(entry) && typeof entry.url === "string" && URL.canParse(entry.url) && new URL(entry.url).host === "stitch.googleapis.com";
const stitchNames = (entries: Record<string, unknown>) => Object.keys(entries).filter((name) => isStitch(entries[name]));

/** The scope of a Stitch server, under any name. */
export const stitchScope = (servers: Servers): Scope | null => NEAREST.find((scope) => stitchNames(servers[scope]).length > 0) ?? null;
/** The scope of the Stitch server a project has without its own key. */
export const commonStitch = (servers: Servers): Scope | null => stitchScope({ ...servers, local: {} });

/** `claude` without a shell, with a time limit (SEC-CFG-09); on Windows the npm shim's program, else the cmd.exe fallback of `install`. */
/** `cwd`: the project folder for the local and project scopes (F140-06: the single panel serves every project). */
export function runAsync(platform: NodeJS.Platform = process.platform, cwd?: string): Run {
  const once = (command: string, args: string[], verbatim = false) =>
    new Promise<RunResult>((resolve) => {
      let stdout = "";
      let stderr = "";
      const child = spawn(command, args, { cwd, timeout: TIMEOUT_MS, windowsVerbatimArguments: verbatim, windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
      child.stdout.on("data", (chunk: Buffer) => (stdout += chunk.toString("utf8")));
      child.stderr.on("data", (chunk: Buffer) => (stderr += chunk.toString("utf8")));
      // The error is not passed on: its `spawnargs` holds the arguments, the key among them (SEC-CFG-06).
      child.on("error", (error: NodeJS.ErrnoException) => resolve({ status: null, stdout, stderr, missing: error.code === "ENOENT" }));
      child.on("close", (status) => resolve({ status, stdout, stderr }));
    });
  return async (command, args) => {
    const direct = await once(command, args);
    if (!(direct.missing && platform === "win32")) return direct;
    const shim = shimTarget(command, args);
    if (shim) return once(shim.command, shim.args);
    // cmdLine refuses " and %, which every JSON entry has: with a .cmd that is not npm's shim the page shows the command.
    const line = cmdLine(command, args);
    if (!line) return { status: null, stdout: "", stderr: "", missing: true };
    const viaCmd = await once("cmd.exe", ["/d", "/s", "/c", line], true);
    return { ...viaCmd, missing: missingOnWindows(command, viaCmd.status) };
  };
}

/** Writes Claude Code's configuration: one write at a time (SEC-CFG-08). */
export function clientWriter(run: Run) {
  let busy = false;
  const addJson = (name: string, entry: Record<string, unknown>, scope: Scope) => run("claude", ["mcp", "add-json", name, JSON.stringify(entry), "--scope", scope]);
  const once = async (write: () => Promise<ConfigResult>): Promise<ConfigResult> => {
    if (busy) return { ok: false, reason: "busy" };
    busy = true;
    try {
      return await write();
    } finally {
      busy = false;
    }
  };
  const outcome = ({ missing, status }: RunResult): ConfigFailure | null => (missing ? "no-claude" : status === 0 ? null : "failed");
  // F131-04: Claude Code waits 60 s per request on an HTTP server; a Stitch generation can last minutes (timeout in ms).
  const add = async (name: string, key: string, scope: Scope) =>
    outcome(await addJson(name, { type: "http", url: STITCH_URL, headers: { "X-Goog-Api-Key": key }, timeout: STITCH_TIMEOUT_MS }, scope));
  /** Only an entry read as Stitch, by its name and at local scope: nothing else is ever removed (K9). */
  const removeOwn = async (name: string) => outcome(await run("claude", ["mcp", "remove", name, "--scope", "local"]));
  const no = (reason: ConfigFailure): ConfigResult => ({ ok: false, reason });
  return {
    /** The common key: Stitch at user scope, never replacing an entry already there; a project's own key stays over it. */
    stitch: (servers: Servers, key: unknown) =>
      once(async () => {
        if (typeof key !== "string" || !KEY.test(key)) return no("bad-key");
        // An own entry under another name would not cover the common one: two Stitch servers in the project (K9).
        if (commonStitch(servers) !== null || Object.hasOwn(servers.user, "stitch") || stitchNames(servers.local).some((name) => name !== "stitch")) return no("exists");
        const failed = await add("stitch", key, "user");
        return failed ? no(failed) : { ok: true, scope: stitchScope(servers) ?? "user" };
      }),
    /**
     * F166-06 (K9): this project's key, at local scope under the name of the common entry, which it then covers. One already
     * there is changed only with `replace`: `claude` does not overwrite, so the old one is removed first.
     */
    ownStitch: (servers: Servers, key: unknown, replace: boolean) =>
      once(async () => {
        if (typeof key !== "string" || !KEY.test(key)) return no("bad-key");
        const own = stitchNames(servers.local);
        const names = new Set([...stitchNames(servers.project), ...stitchNames(servers.user)]);
        const [name = "stitch"] = names;
        if (own.length > 1 || names.size > 1 || ![name, ...own].every((n) => SERVER_NAME.test(n))) return no("ambiguous");
        if (NEAREST.some((scope) => Object.hasOwn(servers[scope], name) && !isStitch(servers[scope][name])) || (own.length > 0 && !replace)) return no("exists");
        const kept = own[0] === undefined ? null : await removeOwn(own[0]);
        if (kept) return no(kept);
        const failed = await add(name, key, "local");
        if (!failed) return { ok: true, scope: "local" };
        return own.length > 0 ? { ok: false, reason: "half", scope: commonStitch(servers) } : no(failed);
      }),
    /** F166-06: back to the common key, or to no Stitch without one. */
    dropStitch: (servers: Servers) =>
      once(async () => {
        const [name, ...others] = stitchNames(servers.local);
        if (name === undefined) return no("not-there");
        if (others.length > 0 || !SERVER_NAME.test(name)) return no("ambiguous");
        const failed = await removeOwn(name);
        return failed ? no(failed) : { ok: true, scope: commonStitch(servers) };
      }),
  };
}
