// F150-07 (ADR D9): the `aigentrica-mcp` of npm's global folder hands its commands to the launcher, so the terminal and
// the Stop hook run the version in use, not the one npm installed. Small on purpose: server.ts loads it for every command.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { LAUNCHER_ENV, OLD_NPM } from "./launcher/contract.ts";
import { launcherPaths, readState, type LauncherPaths } from "./launcher/files.ts";
import { installKind } from "./update.ts";

/** The path of the fixed launcher file Claude Code starts. */
export const startScript = (paths: LauncherPaths) => join(paths.launcher, "start.mjs");

/**
 * The launcher's start.mjs when it has a version to run and can update it; undefined before the first version, or when npm
 * is too old: then the version in use is the global one (SEC-150-13).
 */
export function launcherStart(home = homedir()): string | undefined {
  const paths = launcherPaths(home);
  const start = startScript(paths);
  if (!existsSync(start)) return undefined;
  const { installed, inactive } = readState(paths);
  return Object.keys(installed).length === 0 || OLD_NPM.test(inactive ?? "") ? undefined : start;
}

/**
 * #123: the package is a dependency of a project (or of another package), which chose its version: next to one of the
 * node_modules folders on the way there is a package.json. npm's global folder has none; those of pnpm, yarn and bun do,
 * and are known by their path.
 */
export function insideProject(script: string, exists = existsSync): boolean {
  if (/[\\/](pnpm|yarn([\\/]data)?|\.bun[\\/]install)[\\/]global[\\/]/i.test(script)) return false;
  for (let dir = dirname(script), up = dirname(dir); up !== dir; dir = up, up = dirname(dir)) {
    if (/[\\/]node_modules$/.test(dir) && exists(join(up, "package.json"))) return true;
  }
  return false;
}

/**
 * A command of the `aigentrica-mcp` in npm's global folder (`check --hook`, `doctor`, …) runs through the
 * launcher, so it is the version in use, not the one npm installed. Undefined (the command runs here) for any other
 * kind of installation, for a project's own package (but `update`, which is always about the version in use), inside the
 * launcher's child, before the launcher has a version, or when it cannot update because npm is too old: then the version
 * in use is the global one (SEC-150-13).
 */
export function viaLauncher(script: string, args: readonly string[], home = homedir(), env = process.env): number | undefined {
  if (env[LAUNCHER_ENV] !== undefined || installKind(script) !== "global") return undefined;
  if (args[0] !== "update" && insideProject(script)) return undefined;
  const start = launcherStart(home);
  if (!start) return undefined;
  const run = spawnSync(process.execPath, [start, ...args], { stdio: "inherit", windowsHide: true });
  return run.status ?? 1;
}
