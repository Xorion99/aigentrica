// F176-07: «Update now» in the panel. It starts the same `update` as the terminal, from the fixed launcher file, and never
// downloads, verifies or writes update.json itself (SEC-176-07). How it went is read from update.json and the installed
// versions; from the process's output only the fixed lines of the steps are recognised.
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { createInterface } from "node:readline";
import type { Readable } from "node:stream";
import { savedConfig } from "./auto-update.ts";
import { LAUNCHER_ENV, UPDATE_STEPS, type UpdateStep } from "./launcher/contract.ts";
import { launcherPaths, lockHeld, readState } from "./launcher/files.ts";
import { newestUsable } from "./launcher/main.ts";
import { npmCli, oldNpm } from "./launcher/npm.ts";
import { VERSION } from "./prompt.ts";
import { isNewer, type InstallKind } from "./update.ts";
import { startScript } from "./via-launcher.ts";

/** Each of the two npm calls may take 5 minutes (npm.ts). */
const MAX_MS = 12 * 60_000;

export type UpdateRun =
  /** `step`: null until the launcher says one; one older than contract 3 never does. */
  | { state: "running"; step: UpdateStep | null }
  /** Another session holds update.lock. */
  | { state: "busy" }
  | { state: "installed" | "refused"; version: string }
  | { state: "current" | "offline" | "failed" };

/**
 * SEC-176-09: the version «Restart» goes to, the newest installed, verified and not marked invalid, if newer than this
 * panel. Also when no session has switched to it yet: `current` of update.json stays the sessions'.
 */
export function launcherInstalled(home: string, current = VERSION): string | undefined {
  const paths = launcherPaths(home);
  const version = newestUsable(paths, readState(paths));
  return version && isNewer(version, current) ? version : undefined;
}

/** Whether `update` could install something here: otherwise the page keeps the command and says why (F176-RQ8). */
export function canUpdate(home: string, kind: InstallKind): boolean {
  return kind === "launcher" && existsSync(startScript(launcherPaths(home))) && savedConfig(home).config.updateCheck && process.getuid?.() !== 0 && npmCli(process.execPath) !== undefined && oldNpm() === undefined;
}

/** The part of a child process used here; the tests give their own. */
export interface UpdateProcess {
  stdout: Readable;
  on(event: "exit" | "error", listener: () => void): unknown;
  kill(): unknown;
}

/**
 * SEC-176-07: this Node with the fixed launcher file and the one argument, no shell and no PATH. Without the launcher's
 * mark, which the panel inherits, and without NODE_OPTIONS.
 */
export function updateCommand(home: string, env: NodeJS.ProcessEnv = process.env): { file: string; args: string[]; env: NodeJS.ProcessEnv } {
  const rest = Object.fromEntries(Object.entries(env).filter(([key]) => ![LAUNCHER_ENV, "NODE_OPTIONS"].includes(key.toUpperCase())));
  return { file: process.execPath, args: [startScript(launcherPaths(home)), "update"], env: rest };
}

function launch(home: string): UpdateProcess {
  const { file, args, env } = updateCommand(home);
  return spawn(file, args, { cwd: tmpdir(), env, shell: false, stdio: ["ignore", "pipe", "ignore"], windowsHide: true });
}

export interface UpdateNowOptions {
  launch?: (home: string) => UpdateProcess;
  can?: (home: string, kind: InstallKind) => boolean;
  maxMs?: number;
}

export function updateNow(home: string, kind: InstallKind, options: UpdateNowOptions = {}) {
  const paths = launcherPaths(home);
  let child: UpdateProcess | undefined;
  let run: UpdateRun | undefined;
  /** lastCheck before the run, and when its outcome was read: a later check of a launcher makes that outcome old. */
  let before: string | undefined;
  let read: string | undefined;

  function outcome(): UpdateRun {
    const state = readState(paths);
    read = state.lastCheck;
    const version = launcherInstalled(home);
    if (version) return { state: "installed", version };
    if (state.lastCheck === before) return { state: lockHeld(paths.lock) ? "busy" : "failed" };
    if (state.lastCheckOk !== state.lastCheck) return { state: "offline" };
    const latest = state.latestSeen;
    if (!latest || !isNewer(latest, VERSION)) return { state: "current" };
    return state.invalid[latest] ? { state: "refused", version: latest } : { state: "failed" };
  }

  return {
    can: () => (options.can ?? canUpdate)(home, kind),
    running: () => child !== undefined,
    /** SEC-176-08: one process per panel; a second request finds the first one's state. */
    start(): UpdateRun {
      if (child) return run!;
      before = readState(paths).lastCheck;
      run = { state: "running", step: null };
      const started = (child = (options.launch ?? launch)(home));
      const timer = setTimeout(() => started.kill(), options.maxMs ?? MAX_MS);
      const done = () => {
        if (child !== started) return;
        clearTimeout(timer);
        child = undefined;
        run = outcome();
      };
      createInterface({ input: started.stdout }).on("line", (line) => {
        const step = (Object.keys(UPDATE_STEPS) as UpdateStep[]).find((key) => UPDATE_STEPS[key] === line);
        if (step && child === started) run = { state: "running", step };
      });
      started.on("exit", done);
      started.on("error", done);
      return run;
    },
    view(): UpdateRun | null {
      if (!run || child) return run ?? null;
      if (run.state === "busy") return lockHeld(paths.lock) ? run : (run = outcome());
      return readState(paths).lastCheck === read ? run : null;
    },
    /** The panel closes: an update left without it would stop at its next line on a closed pipe. */
    stop: () => void child?.kill(),
  };
}
export type UpdateNow = ReturnType<typeof updateNow>;
