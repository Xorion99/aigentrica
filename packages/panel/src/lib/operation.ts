// The body of an approved write as the page sends it to /api/github/prepare (F142-05): one place for every dialog, so
// the shapes stay those of the server's closed list (writes.ts `Operation`, strict objects). writes.test.ts parses
// what this returns for every operation the panel offers. Then the end of a write, in words.
import type { Finding, Phase, Task } from "../../../mcp/src/project.ts";
import type { Texts } from "../texts/en.ts";

export type WriteOp = keyof Texts["gh"]["ops"];

/** The ids an operation names (writes.ts, `Operation`): a task, a phase, a finding, where the findings are (O13) or nothing (O6). */
export type WriteArgs = { task: string } | { phase: string } | { source: string; finding?: string } | Record<string, never>;

/**
 * F142-10: O6 takes no argument; the phase inspector offers it next to O7–O9 with the phase, and the server refused it
 * as an unknown operation (real test, 2026-12-20). `extra` are the fields O2, O3 and O11 ask for.
 */
export function operation(op: string, args: WriteArgs, extra: Record<string, string> = {}) {
  return { op, ...(op === "O6" ? {} : args), ...extra };
}

/** The answer of a POST (api.ts): status 0 when the session does not answer. */
interface Reply {
  status: number;
  json: unknown;
  text: string;
}
/** What approve returns (writes.ts): how many calls were made and, if one failed, GitHub's answer. */
export interface Executed {
  done: number;
  total: number;
  failed?: { status: number; permissions: string | null; public?: true; retryAfter?: number };
}
/** The end of a write in words; `server` when the text is the server's, in the server's language. */
export interface Outcome {
  title?: string;
  text: string;
  /** A second line: how long GitHub asks to wait, or that the backlog rows stay in the file. */
  note?: string;
  detail: string;
  failed: boolean;
  server: boolean;
}
/** F171: the phase O8 brings, for the words of its end; `left` are the open rows this approval did not take. */
export interface Bring {
  phase: string;
  file: string | null;
  left: number;
}

/** F172: the words for the end of a write on findings; `resume` when what is missing can be brought with another approval (O13). */
export interface End {
  text: string;
  note?: string;
  resume?: true;
}

/** Refused before anything was written: the server's reason, or no answer. */
export const refusal = (reply: Reply, texts: Texts): Outcome => ({ text: (reply.status !== 0 && reply.text) || texts.noResponse, detail: "", failed: true, server: reply.status !== 0 });

/** An approved write that ran, whole or in part; `end` with a phase for O8, which can be resumed (F171, C10). */
export function outcome({ done, total, failed }: Executed, texts: Texts, end?: Bring | End): Outcome {
  const { gh } = texts;
  const bring = end && "phase" in end ? end : undefined;
  if (!failed) {
    if (end && "text" in end) return { text: end.text, ...(end.note ? { note: end.note } : {}), detail: "", failed: false, server: false };
    const note = bring?.file ? { note: gh.rowsStay(`plan/${bring.file}`) } : {};
    return { text: bring && bring.left === 0 ? gh.phaseDone(bring.phase, done) : gh.written(done, total), ...note, detail: "", failed: false, server: false };
  }
  const resume = end && ("phase" in end || end.resume);
  const answer = resume ? gh.stopped(done, total, failed.status) : gh.failed(done, total, failed.status);
  const text = failed.public ? gh.public : failed.status === 0 ? (resume ? gh.noAnswerResume : gh.noAnswer) : answer;
  return {
    ...(resume && !failed.public ? { title: gh.stoppedTitle } : {}),
    text,
    ...(failed.retryAfter ? { note: gh.wait(failed.retryAfter) } : {}),
    detail: failed.permissions ? gh.permissions(failed.permissions) : "",
    failed: true,
    server: false,
  };
}

type Source = "plan" | "github" | undefined;
type OnGitHub = Pick<Phase, "milestone" | "missing">;

/** F171 (C6): what of a phase is still to bring to GitHub; `whole` when none of its tasks is there yet. Null: nothing. */
export interface Gap {
  whole: boolean;
  tasks: number;
  dependencies: number;
  total: number;
}
export const gapOf = (phase: OnGitHub | undefined, tasks: readonly Pick<Task, "onlyInFile">[]): Gap | null =>
  phase?.missing ? { whole: tasks.every((x) => x.onlyInFile), ...phase.missing, total: tasks.length } : null;

/**
 * F142-05: the writes a task can ask for. From plan/ it opens its issue; from GitHub it changes the state, closes it or
 * puts it in the milestone. A task already done or cancelled only gets its milestone; the server checks the rest.
 * F171: a task only in the file opens its issue, or brings its phase when there is no milestone yet.
 */
export function taskOps(source: Source, task: Pick<Task, "state" | "onlyInFile">, phase: OnGitHub | undefined): WriteOp[] {
  const closed = task.state === "done" || task.state === "cancelled";
  if (source === "github" && !task.onlyInFile) return closed ? ["O5"] : ["O2", "O3", "O4", "O5"];
  if (closed || (source === "github" && !phase?.missing)) return [];
  return [phase?.milestone === false ? "O8" : "O1"];
}

/**
 * The writes of a phase, O8 first when there is something to bring (F171). O7 only for a phase without tasks to bring;
 * O9 once there is a milestone (F147-03, #43). From plan/ (GitHub not read) what is there is unknown: the server says it.
 */
export function phaseOps(source: Source, phase: OnGitHub, openTasks: number): WriteOp[] {
  const bring = source === "github" ? phase.missing !== undefined : openTasks > 0;
  const milestone = phase.milestone === false ? [] : (["O9"] as const);
  return [...(bring ? (["O8"] as const) : phase.milestone === false || source !== "github" ? (["O7"] as const) : []), ...milestone, "O6"];
}

/** Where the state comes from, for the findings: their issues are known only when GitHub was read whole (F172, contract §4). */
type Read = { kind: "plan" | "github"; findingsNotice: string | null } | null | undefined;
const known = (source: Read) => source?.kind === "github" && source.findingsNotice === null;

/** F172: an open finding without an issue, in a project whose findings are read from GitHub: «Only in the file». */
export const isFindingInFile = (source: Read, f: Pick<Finding, "state" | "onGitHub">) => known(source) && f.state === "open" && !f.onGitHub;

/** F172 (docs/f172-design.md §3): the one write a finding can ask for: open its issue, close it or open it again. */
export function findingOps(source: Read, f: Pick<Finding, "id" | "state" | "priority" | "onGitHub" | "unmatched">): WriteOp[] {
  if (!known(source) || !f.id || f.unmatched) return [];
  if (f.onGitHub) return [f.state === "open" ? "O11" : "O12"];
  return f.state === "open" && f.priority ? ["O10"] : [];
}

/** F172 (design §2): of these findings, how many open ones are only in the file and how many of them an approval can bring. */
export function findingGap(source: Read, findings: readonly Finding[]): { inFile: number; bring: number } {
  const inFile = findings.filter((f) => isFindingInFile(source, f));
  return { inFile: inFile.length, bring: inFile.filter((f) => f.id && f.priority && !f.unmatched).length };
}

/** The first free id for the findings of a phase, as `check` counts it: after the highest there is, closed ones too. */
export function firstFree(phase: string, all: readonly Pick<Finding, "id">[]): string {
  const numbers = all.map((f) => (f.id.startsWith(`${phase}-R`) ? Number(f.id.slice(phase.length + 2)) : NaN)).filter(Number.isInteger);
  return `${phase}-R${Math.max(0, ...numbers) + 1}`;
}
