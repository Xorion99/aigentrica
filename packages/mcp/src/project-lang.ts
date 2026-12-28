// F150-08: the language of the project a server starts in (F87-03), from the registry of projects. Before F150 it was
// --lang in the project's .mcp.json; now the server is registered once for the user, so a project's language lives in
// ~/.aigentrica/projects.json («lang», set by `projects lang` and `migrate`). Small on purpose, without zod: server.ts
// reads it at every start, the Stop hook's check included. Only what projects.ts would accept counts: a private folder,
// a regular file of this user under the size limit, a known version, an entry whose id is the key of its root.
// F166-04: the same search serves the project's squad and panel (project-settings.ts).
import { createHash } from "node:crypto";
import { lstatSync, readFileSync, realpathSync } from "node:fs";
import { homedir } from "node:os";
import { isAbsolute, join, relative } from "node:path";
import { safeDir } from "./launcher/files.ts";
import { isLang, type Lang } from "./texts/index.ts";

const MAX_BYTES = 200_000;
export const MAX_PROJECTS = 100;
const key = (root: string) => createHash("sha256").update(root).digest("hex").slice(0, 32);
/** `child` is `parent` or inside it. */
export const within = (child: string, parent: string) => {
  const rel = relative(parent, child);
  return rel === "" || (!rel.startsWith("..") && !isAbsolute(rel));
};

interface Registered {
  id: string;
  root: string;
  lang: Lang | undefined;
}

/** The registered projects that are `cwd` or contain it, the closest first; none for any doubt. */
export function registeredAbove(home = homedir(), cwd = process.cwd()): Registered[] {
  try {
    const dir = join(home, ".aigentrica");
    const path = join(dir, "projects.json");
    if (!safeDir(dir)) return [];
    const stat = lstatSync(path);
    if (!stat.isFile() || stat.size > MAX_BYTES || (process.platform !== "win32" && stat.uid !== process.getuid?.())) return [];
    const data = JSON.parse(readFileSync(path, "utf8")) as { version?: unknown; projects?: unknown };
    if (![1, 2, 3].includes(data.version as number) || !Array.isArray(data.projects)) return [];
    const real = realpathSync.native(cwd);
    return (data.projects as Array<{ id?: unknown; root?: unknown; lang?: unknown }>)
      .flatMap(({ id, root, lang }) => (typeof root === "string" && id === key(root) && within(real, root) ? [{ id, root, lang: isLang(lang) ? lang : undefined }] : []))
      .sort((a, b) => b.root.length - a.root.length);
  } catch {
    return [];
  }
}

/** The language of the closest of them that has one. */
export const registeredLang = (home = homedir(), cwd = process.cwd()): Lang | undefined => registeredAbove(home, cwd).find((p) => p.lang)?.lang;
