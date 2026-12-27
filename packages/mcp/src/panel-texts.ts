// What the panel shows of the installed package's own texts (F167-11), read only and without the network: the versions
// with what changed in each, and an agent's instructions as the model receives them.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { isExpired, loadSources } from "../../catalog/src/index.ts";
import { AGENTS_DIR, DEPARTMENTS, loadCatalog, type Department } from "./catalog.ts";
import { agentParts, findAgent, libraryOf, today, type Found } from "./prompt.ts";
import { effective } from "./project-settings.ts";
import { fixedIn } from "./setup.ts";
import { resolveProject } from "./panel-api.ts";
import { chooseLang, isLang, lang, T, type Lang } from "./texts/index.ts";

type Reply = { status: number; result?: unknown; text?: string };

/** One version of the changelog: its text is Markdown, without the heading. */
export interface Release {
  version: string;
  /** YYYY-MM-DD. */
  date: string;
  text: string;
}

// Beside src/ in a clone, at the package's root three levels up when compiled (dist/mcp/src): as AGENTS_DIR, never the user's folder.
const CHANGELOG_DIRS = [join(import.meta.dirname, ".."), join(import.meta.dirname, "..", "..", "..")];

/** The versions of a changelog, the most recent first, as the file has them. */
export const releases = (text: string): Release[] =>
  text
    .split(/^## /m)
    .slice(1)
    .flatMap((part) => {
      const head = /^(\d+\.\d+\.\d+) — (\d{4}-\d{2}-\d{2})\n/.exec(part);
      return head ? [{ version: head[1]!, date: head[2]!, text: part.slice(head[0].length).trim() }] : [];
    });

/** GET /api/changelog: the installed version's changelog in the page's language. */
export function changelogView(wanted: string | null, dirs: readonly string[] = CHANGELOG_DIRS): Reply {
  const name = (isLang(wanted) ? wanted : lang) === "it" ? "CHANGELOG.it.md" : "CHANGELOG.md";
  for (const dir of dirs) {
    try {
      return { status: 200, result: releases(readFileSync(join(dir, name), "utf8").replaceAll("\r\n", "\n")) };
    } catch {
      // Not in this place: the next one.
    }
  }
  return { status: 404, text: T.panel.notFound };
}

export interface AgentView {
  /** The language of the texts, the one of the agents in the project: it can differ from the page's. */
  lang: Lang;
  /** Markdown, as in the text the model receives (agentParts). */
  role: string;
  rules: string;
  /** The cards of the role, listed in the text too; `expired`: to be rechecked on the source. */
  cards: { id: string; title: string; source: string; url: string | null; version: string; verified: string; expired: boolean }[];
}

// The package does not change while the panel runs: each language is read once, at the first agent opened in it.
const catalogs = new Map<Lang, Department[]>();
const catalogIn = (value: Lang): Department[] => {
  const read = catalogs.get(value) ?? loadCatalog(value);
  catalogs.set(value, read);
  return read;
};

function view(found: Found, language: Lang): AgentView {
  const parts = new Map(agentParts(found));
  // Without the first heading, which is the frame's and in the panel's language.
  const body = (name: "role" | "rules") => (parts.get(name) ?? []).slice(1).join("\n\n");
  const date = today();
  return {
    lang: language,
    role: body("role"),
    rules: body("rules"),
    cards: libraryOf(found.department)
      .filter((card) => card.roles.includes(found.agent.id))
      .map((card) => ({
        id: card.id,
        title: card.title,
        source: card.source.name,
        url: urlOf(card.source.id),
        version: card.version,
        verified: card.verified,
        expired: isExpired(card, date),
      })),
  };
}

// A card may cite the source of another department, so all of them; the URLs are checked by the catalogue (https, known domains).
let urls: Map<string, string | null> | undefined;
const urlOf = (id: string): string | null => {
  urls ??= new Map(DEPARTMENTS.flatMap((d) => loadSources(AGENTS_DIR, d).map((s) => [s.id, s.url ?? null] as const)));
  return urls.get(id) ?? null;
};

/**
 * GET /api/agent: an agent's instructions in the language its project gives the model; without a project, the panel's.
 * The id is only looked for in the catalogue, it never becomes a path.
 */
export function agentView(home: string, id: string | null, project: string | null): Reply {
  const at = project ? resolveProject(home, project) : null;
  if (project && !at) return { status: 404, text: T.panel.unknownProject };
  const language = at && !at.missing ? chooseLang(undefined, effective(home, fixedIn(home, at.root), at.root).lang.value) : lang;
  const found = findAgent(catalogIn(language), id ?? "");
  return found ? { status: 200, result: view(found, language) } : { status: 404, text: T.panel.notFound };
}
