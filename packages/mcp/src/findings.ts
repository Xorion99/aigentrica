// The findings of a project as one list (F172-06, aigentrica-state docs/f172-contratto.md §3–§5): an id is one row, also
// when a phase and an audit both have it, and its state is that of its issue on the state repository when it has one.
// Pure: the entries come from the files (project.ts, `readFindings`), the issues from GitHub (github.ts); no files, no
// network here. Title, priority, department, evidence and note are always the file's.
import type { Finding, FindingState } from "./project.ts";
import type { FindingIssue, FindingIssues, Issue } from "./state.ts";
import { T } from "./texts/index.ts";

/** An issue a finding names; `repository` is null for «#12», of the repository the files are in. */
export interface Cited {
  repository: string | null;
  number: number;
}

/** A finding as one file writes it. */
export interface Entry {
  finding: Finding;
  /** The file, relative to the project, for the warnings. */
  file: string;
  audit: boolean;
  cites: Cited[];
}

/** The title of an issue starts with this id and the separator, as O1 and O10 write it. */
export const titleHasId = (title: string, id: string) => id !== "" && title.startsWith(id) && /^(?:$|\s*[—–:-]\s)/.test(title.slice(id.length));

/** The state of a finding from its issue (contract §4): any other reason for closing, or none, is `completed`. */
export function issueState(open: boolean, reason: string): FindingState {
  if (open) return "open";
  const written = reason.toLowerCase();
  return written === "not_planned" || written === "duplicate" ? written : "completed";
}

// «owner/repo#3» and the full address; a bare «#3» in a text is not a citation (contract §4).
const CITATION = /https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/issues\/(\d+)\b|(?<![\w./-])([\w.-]+\/[\w.-]+)#(\d+)\b/g;
/** The issues a phase finding names in its text. */
export const citedIn = (text: string): Cited[] => [...text.matchAll(CITATION)].map((m) => ({ repository: (m[1] ?? m[3])!, number: Number(m[2] ?? m[4]) }));

const numbers = (cites: readonly Cited[], github: FindingIssues) => [
  ...new Set(cites.filter((c) => (c.repository === null ? github.own : c.repository.toLowerCase() === github.repository.toLowerCase())).map((c) => c.number)),
];

/** The issue of a finding: by title, the first created, else the one it cites; with the warnings when it is not one. */
function issueFor(id: string, cites: readonly Cited[], github: FindingIssues, file: string, problems: Issue[]): FindingIssue | "cites" | undefined {
  const warn = (message: string) => problems.push({ file, message, kind: "warning" });
  const titled = github.issues.filter((issue) => titleHasId(issue.title, id)).sort((a, b) => a.number - b.number);
  if (titled.length > 1) warn(T.check.findingGitHub.manyIssues(id, titled.map((i) => `#${i.number}`).join(", "), `#${titled[0]!.number}`));
  if (titled[0]) return titled[0];
  const cited = numbers(cites, github);
  if (cited.length > 1) {
    warn(T.check.findingGitHub.manyCited(id, github.repository));
    return "cites";
  }
  return github.issues.find((issue) => issue.number === cited[0]);
}

/**
 * One row for each id, in the order of the files, with what `check` says of them. An audit leads over a phase; a copy
 * marked `duplicate` is history; an id with more than one finding that is not a copy keeps them all, each with the
 * state of its file and never that of GitHub.
 */
export function reconcile(entries: readonly Entry[], github?: FindingIssues): { findings: Finding[]; problems: Issue[] } {
  const problems: Issue[] = [];
  const byId = new Map<string, Entry[]>();
  for (const entry of entries) if (entry.finding.id) byId.set(entry.finding.id, [...(byId.get(entry.finding.id) ?? []), entry]);
  const rows = new Map<Entry, Finding>();
  const repeated: string[] = [];
  for (const [id, same] of byId) {
    const audits = same.filter((entry) => entry.audit);
    const phases = audits.length > 0 ? same.filter((entry) => !entry.audit) : [];
    const leading = audits.length > 0 ? audits : same;
    const live = leading.filter((entry) => entry.finding.state !== "duplicate");
    const shown = live.length > 0 ? live : leading.slice(0, 1);
    const inPhases = phases.length > 0 ? { phases: [...new Set(phases.map((entry) => entry.finding.source))] } : {};
    if (shown.length > 1) {
      repeated.push(id);
      for (const entry of shown) rows.set(entry, { ...entry.finding, ...inPhases, unmatched: "repeated" });
      continue;
    }
    const [row] = shown as [Entry];
    const { state } = row.finding;
    for (const phase of phases) if (phase.finding.state !== state) problems.push({ file: phase.file, message: T.check.findingPhaseDiffers(id, phase.finding.state, state, row.file), kind: "warning" });
    const own = github && numbers(row.cites, github).length > 0 ? row.cites : phases.flatMap((phase) => phase.cites);
    const found = github && issueFor(id, own, github, row.file, problems);
    const issue = found === "cites" ? undefined : found;
    if (issue && issue.state !== state) problems.push({ file: row.file, message: T.check.findingGitHub.differs(id, state, issue.state), kind: "warning" });
    rows.set(row, {
      ...row.finding,
      ...inPhases,
      ...(found === "cites" ? { unmatched: found } : {}),
      ...(issue ? { state: issue.state, onGitHub: { number: issue.number, url: issue.url }, ...(issue.state !== state ? { fileState: state } : {}) } : {}),
    });
  }
  if (github && repeated.length > 0) problems.push({ file: "audit", message: T.check.findingGitHub.repeated(repeated.length, repeated.slice(0, 5).join(", ") + (repeated.length > 5 ? "…" : "")), kind: "warning" });
  return { findings: entries.flatMap((entry) => (entry.finding.id ? (rows.get(entry) ?? []) : entry.finding)), problems };
}
