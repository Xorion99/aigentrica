// F172-13: the files «Agents as subagents» needs in a project, one for each specialist of the squad in use: which are
// missing from its .claude/agents/, and the copy the user confirms in the panel. The directors work in the conversation
// and need none. Only new files are written, only from the package's own list, never through a link: with one, the user
// runs the command. Contract: aigentrica-state docs/f172-subagent-contratto.md §3.
import { closeSync, lstatSync, mkdirSync, openSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { loadCatalog } from "./catalog.ts";
import { subagentFiles, type SubagentFile } from "./init.ts";
import { effective } from "./project-settings.ts";
import { readRegistry, shellArg } from "./projects.ts";
import { projectKey } from "./history.ts";
import { selectSquad, squadProblem } from "./prompt.ts";
import { fixedIn } from "./setup.ts";
import { chooseLang, lang, T } from "./texts/index.ts";

const AGENTS = [".claude", "agents"] as const;
// Far beyond a real .claude/agents/: the reading stops there, whatever a link leads to.
const MAX_DEPTH = 5;
const MAX_ENTRIES = 2000;
const MAX_BYTES = 200_000;

export interface SubagentState {
  /** The specialists of the squad in use whose file is not there: agent id, and path under `folder`. */
  missing: { id: string; file: string }[];
  /** Where they go, as a full path. */
  folder: string;
  /** Part of the path is a link, or not a folder: nothing is written there, `command` does it. */
  linked: boolean;
  command: string;
}

/** The `name:` of every subagent in the project, links followed as Claude Code does; what cannot be read is skipped. */
function presentNames(folder: string): Set<string> {
  const names = new Set<string>();
  let left = MAX_ENTRIES;
  const walk = (dir: string, depth: number): void => {
    let entries: string[];
    try {
      entries = readdirSync(dir);
    } catch {
      return;
    }
    for (const entry of entries) {
      if (left-- <= 0) return;
      const path = join(dir, entry);
      try {
        const stat = statSync(path);
        if (stat.isDirectory()) {
          if (depth < MAX_DEPTH) walk(path, depth + 1);
        } else if (stat.isFile() && entry.endsWith(".md") && stat.size <= MAX_BYTES) {
          const head = /^\uFEFF?---\r?\n([^]*?)\r?\n---/.exec(readFileSync(path, "utf8"))?.[1];
          const name = head && /^name:[ \t]*["']?([\w-]+)/m.exec(head)?.[1];
          if (name) names.add(name);
        }
      } catch {
        // A broken link, or a file this user cannot read.
      }
    }
  };
  walk(folder, 1);
  return names;
}

const statOf = (path: string) => {
  try {
    return lstatSync(path);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw error;
  }
};

/** Is each folder from the project to `file` a real one, or still to be created? */
function realFolders(root: string, file: string): boolean {
  const parts = [...AGENTS, ...dirname(file).split("/").filter((part) => part !== ".")];
  try {
    return parts.every((_, i) => statOf(join(root, ...parts.slice(0, i + 1)))?.isDirectory() ?? true);
  } catch {
    return false;
  }
}

function look(home: string, root: string): { state: SubagentState; files: SubagentFile[] } {
  const catalog = loadCatalog(lang);
  const now = effective(home, fixedIn(home, root), root, (agents) => agents === "" || squadProblem(catalog, agents) === undefined);
  // A squad in the registered command is not checked by `effective`: one that is wrong stops the server, so it needs nothing.
  const squad = now.agents.value && squadProblem(catalog, now.agents.value) ? [] : selectSquad(catalog, now.agents.value || undefined);
  const specialists = new Set(squad.flatMap((d) => d.agents.filter((a) => a.number !== 1).map((a) => a.id)));
  const registry = readRegistry(home);
  const name = ("projects" in registry ? registry.projects.find((p) => p.id === projectKey(root))?.name : undefined) ?? basename(root);
  const language = chooseLang(undefined, now.lang.value);
  const folder = join(root, ...AGENTS);
  const expected = subagentFiles(language, name).filter(({ id }) => specialists.has(id));
  const present = presentNames(folder);
  const files = expected.filter((file) => !present.has(file.name)).sort((a, b) => a.id.localeCompare(b.id));
  return {
    files,
    state: {
      missing: files.map(({ id, file }) => ({ id, file })),
      folder,
      linked: files.some(({ file }) => !realFolders(root, file)),
      command: `aigentrica-mcp init ${shellArg(root)} --name ${shellArg(name)} --lang ${language} --existing --subagents`,
    },
  };
}

/** What a session in `root` would miss, with «Agents as subagents» on. Nothing is written. */
export const subagentState = (home: string, root: string): SubagentState => look(home, root).state;

/** Writes a new file; false if something is already there. A half-written one goes, or it would count as present. */
function writeNew(path: string, text: string): boolean {
  let fd: number;
  try {
    fd = openSync(path, "wx");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "EEXIST") return false;
    throw error;
  }
  try {
    writeFileSync(fd, text);
  } catch (error) {
    rmSync(path, { force: true });
    throw error;
  } finally {
    closeSync(fd);
  }
  return true;
}

/**
 * Copies the missing files, worked out now and not when the page showed them. It stops at the first that cannot be
 * written; what was copied stays, and another attempt adds the rest.
 */
export function addSubagents(home: string, root: string): { added: number; total: number; problem: string | null } {
  const { state, files } = look(home, root);
  const total = files.length;
  if (state.linked) return { added: 0, total, problem: T.settings.subagentsLinked };
  let added = 0;
  let taken: string | null = null;
  for (const { file, text } of files) {
    const path = join(state.folder, file);
    const shown = [...AGENTS, file].join("/");
    try {
      // Looked at again for each file, and after the folder is made: a link could have taken its place meanwhile.
      if (realFolders(root, file)) mkdirSync(dirname(path), { recursive: true });
      if (realpathSync(dirname(path)) !== join(realpathSync(root), ...AGENTS, dirname(file))) return { added, total, problem: T.settings.subagentsLinked };
      if (writeNew(path, text)) added++;
      else taken ??= T.settings.subagentTaken(shown);
    } catch (error) {
      const { code } = error as NodeJS.ErrnoException;
      return { added, total, problem: code === "ENOSPC" ? T.settings.diskFull : T.settings.subagentFailed(shown, code ?? "?") };
    }
  }
  return { added, total, problem: taken };
}
