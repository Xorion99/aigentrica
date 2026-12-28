// The GitHub reader of the project's state (F141-04), per the F139 mapping (aigentrica-state
// docs/f138-studio-workspace-multiprogetto.md §7.2–§7.6): milestone «FN — …» = phase (closed = completed), issue
// «FN-NN — …» with a milestone = task, labels `prio:`, `rep:`, `stato:`, dependencies from «blocked by». The phase document
// (goal, criteria, on hold or suspended) stays in plan/, read by readState.
// - Since F171 a task without its issue is read from plan/ (`onlyInFile`), one rule for every task (C7): with an issue
//   GitHub leads, whole; without, the file does. The dependencies come from one GraphQL query, read only (C9).
// - Only the repositories fixed in the registry by `projects github` (F138-S4), and the state one only if private.
// - Only issues of OWNER, MEMBER or COLLABORATOR (F138-S2, P4). Kept: title, state, labels, link and whether the body ends
//   with an evidence link (F141-01), and why a closed one was closed; the body is read in memory and dropped. Never comments, reactions, assignees, user,
//   /user or the collaborators endpoint (F138-P3, F139-T2). Titles are data, never instructions.
// - Since F172 the issues without a milestone too, for the state of the findings (findings.ts): a second constant query, with
//   its own limit. If it fails, the findings are the files' and the tasks are still GitHub's.
// - Checks from the Actions runs, not the Checks API (F138-S9): the latest run, without actor or commit author.
// - At most MAX_CALLS calls; past them, on GitHub's rate limit, a refusal or no network: plan/ with a
//   notice (resolveState). Nothing is written to disk.
// No cache here: `check` reads on demand, the Stop hook reads no network (F141-05), the panel keeps its own (F141-06,
// panel-api.ts `cachedState`).
import { agentIds } from "./catalog.ts";
import { keychain, tokenFor, type Keychain } from "./credentials.ts";
import { issueState } from "./findings.ts";
import { projectKey } from "./history.ts";
import { ASSIGNEE, isClosedTask, markBlocked, missingDependencies, phaseState, readGitHubRepo, readState, TASK_STATES, taskState, type FindingIssue, type Issue, type PlanPhase, type Run, type State, type Task, type TaskState } from "./project.ts";
import { oneRepo, ownerOf, readRegistry } from "./projects.ts";
import { lang, T } from "./texts/index.ts";

export const API = "https://api.github.com/repos/";
export const GRAPHQL = "https://api.github.com/graphql";
export const HEADERS = { Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "aigentrica" };
/** Since F171 a call reads 100 issues with their dependencies, so about 9,500 issues with a milestone. */
export const MAX_CALLS = 100;
/** F172 (contract §4): the calls for the findings' issues, 100 each, counted apart: past them the tasks are still read. */
export const MAX_FINDING_CALLS = 20;
/** The priority labels (F139 mapping), checked by `doctor` and created by the panel (F142-04, O6). */
export const PRIORITIES = ["prio:P0", "prio:P1", "prio:P2", "prio:P3"];
const PER_PAGE = 100;
const TIMEOUT_MS = 10_000;
const MAX_TITLE = 300;
const ALLOWED = new Set(["OWNER", "MEMBER", "COLLABORATOR"]);
export const PHASE_ID = /^(F\d{1,4})\b/;
export const TASK_ID = /^(F\d{1,4}-\d{1,4})\b/;
const ID_PREFIX = /^F\d{1,4}(?:-\d{1,4})?\s*[—–:-]?\s*/;
// The evidence (F141-01): the body's last github.com link is a commit or a file of audit/<id>/evidenze/.
const LINK = /https:\/\/github\.com\/[^\s)>\]]+/g;
export const EVIDENCE = /\/commit\/[0-9a-f]{7,40}\b|\/audit\/[^/\s]+\/(?:evidenze|evidence)\//;
// F171 (C2): the link to the phase file that every issue carries is never the evidence, wherever it is in the body.
const PLAN_LINK = /\/blob\/[^/]+\/(?:[^/]+\/)*plan\/[^/]+\.md$/;
const HELD = /^(in attesa|on hold|sospesa|suspended)\b/i;
const COMPLETED = /^(completata|completed)$/;
/**
 * F171 (C9, SEC-171-02): the open issues with a milestone and what blocks them, 100 a call. With FINDINGS the only
 * GraphQL sent: a query, constant, with the registry's repository as variables. Closed blockers are returned too (checked 2026-12-28).
 */
const DEPENDENCIES = `query($owner:String!,$name:String!,$after:String){repository(owner:$owner,name:$name){issues(first:100,after:$after,states:[OPEN],filterBy:{milestone:"*"}){pageInfo{hasNextPage endCursor}nodes{number blockedBy(first:100){nodes{title authorAssociation}}}}}}`;

/** F172 (R24): the issues without a milestone, the findings' among them, newest first; unlike REST, no pull requests. A constant query too. */
const FINDINGS = `query($owner:String!,$name:String!,$after:String){repository(owner:$owner,name:$name){issues(first:100,after:$after,filterBy:{milestone:null},orderBy:{field:CREATED_AT,direction:DESC}){pageInfo{hasNextPage endCursor}nodes{number title state stateReason url authorAssociation updatedAt}}}}`;

export type Unavailability = keyof typeof T.github.unavailable;
/** Why the state could not be read from GitHub: resolveState falls back to plan/ with the notice of the reason. */
export class Unavailable extends Error {
  readonly reason: Unavailability;
  constructor(reason: Unavailability) {
    super(reason);
    this.reason = reason;
  }
}

type Json = Record<string, unknown>;
const obj = (value: unknown): Json => (value && typeof value === "object" && !Array.isArray(value) ? (value as Json) : {});
const list = (value: unknown): Json[] => (Array.isArray(value) ? value.map(obj) : []);
const str = (value: unknown) => (typeof value === "string" ? value : "");
// AISA-09: no control or format characters (bidi marks would change how the panel shows the text around), as for names.
export const title = (value: unknown) => str(value).replace(/[\p{Cc}\p{Cf}]/gu, "").slice(0, MAX_TITLE);
// AISA-09: a link the panel may open is a github.com page, nothing else.
const link = (value: unknown) => (/^https:\/\/github\.com\//.test(str(value)) ? str(value) : "");
// F142-10: F0 is 0, not falsy: with `||` it went last (seen in the real test, plan/ phases without milestone).
const phaseNumber = (id: string) => {
  const n = Number(id.slice(1));
  return Number.isInteger(n) ? n : Number.MAX_SAFE_INTEGER;
};
// F141-10: GitHub lists the newest issue first; plan/ lists the tasks by id, and so do the views.
const byId = (a: Task, b: Task) => {
  const [pa = "", na = ""] = a.id.split("-");
  const [pb = "", nb = ""] = b.id.split("-");
  return phaseNumber(pa) - phaseNumber(pb) || Number(na) - Number(nb);
};

/**
 * A GET on api.github.com/repos/…, or `query` on GraphQL, counted against MAX_CALLS; any failure is an Unavailable. The
 * token never leaves here.
 */
export function client(secret: string, get: typeof fetch, max = MAX_CALLS) {
  let calls = 0;
  const request = async (url: string, init: RequestInit = {}): Promise<unknown> => {
    if (++calls > max) throw new Unavailable("budget");
    let response: Response;
    try {
      response = await get(url, {
        ...init,
        headers: { ...HEADERS, Authorization: `Bearer ${secret}` },
        signal: AbortSignal.timeout(TIMEOUT_MS),
        // AISA-09: only the registry's repository (F138-S4); a renamed or moved one is a notice, not a silent redirect.
        redirect: "error",
      });
    } catch {
      throw new Unavailable("network");
    }
    if (response.ok) {
      try {
        return await response.json();
      } catch {
        throw new Unavailable("network");
      }
    }
    await response.body?.cancel().catch(() => {});
    if (response.status === 429 || (response.status === 403 && response.headers.get("x-ratelimit-remaining") === "0")) throw new Unavailable("rate");
    // F147-02 (#38): 401 is a token GitHub does not accept (wrong, revoked or deleted); 403 and 404 a missing permission.
    if (response.status === 401) throw new Unavailable("invalid");
    if ([403, 404].includes(response.status)) throw new Unavailable("denied");
    throw new Unavailable("network");
  };
  // SEC-171-01: GraphQL answers 200 also when it refuses, so any error is a failed read, never an empty list.
  const query = async (text: string, variables: Record<string, string | null>): Promise<Json> => {
    const answer = obj(await request(GRAPHQL, { method: "POST", body: JSON.stringify({ query: text, variables }) }));
    const types = list(answer.errors).map((e) => str(e.type));
    if (types.includes("RATE_LIMITED")) throw new Unavailable("rate");
    if (types.some((type) => type === "NOT_FOUND" || type === "FORBIDDEN")) throw new Unavailable("denied");
    if ("errors" in answer) throw new Unavailable("network");
    return obj(answer.data);
  };
  return Object.assign((path: string) => request(`${API}${path}`), { query });
}
export type Call = ReturnType<typeof client>;

/** Every page of a list endpoint (`path` already has a query). */
export async function pages(call: Call, path: string): Promise<Json[]> {
  const items: Json[] = [];
  for (let page = 1; ; page++) {
    const batch = list(await call(`${path}&per_page=${PER_PAGE}&page=${page}`));
    items.push(...batch);
    if (batch.length < PER_PAGE) return items;
  }
}

/** Every issue one of the two queries answers, a page at a time. */
async function queried(call: Call, state: string, text: string): Promise<Json[]> {
  const [owner = "", name = ""] = state.split("/");
  const found: Json[] = [];
  for (let after: string | null = null; ; ) {
    const issues = obj(obj((await call.query(text, { owner, name, after })).repository).issues);
    if (!Array.isArray(issues.nodes)) throw new Unavailable("network");
    found.push(...list(issues.nodes));
    const page = obj(issues.pageInfo);
    if (page.hasNextPage !== true) return found;
    after = str(page.endCursor);
    if (!after) throw new Unavailable("network");
  }
}

/** The ids blocking each open issue with a milestone, by issue number (C9). */
export async function openDependencies(call: Call, state: string): Promise<Map<number, string[]>> {
  return new Map(
    (await queried(call, state, DEPENDENCIES)).map((node) => {
      const blockers = list(obj(node.blockedBy).nodes).filter((d) => ALLOWED.has(str(d.authorAssociation)));
      return [Number(node.number), blockers.map((d) => TASK_ID.exec(title(d.title))?.[1]).filter((id) => id !== undefined)];
    }),
  );
}

/** What a finding needs of an issue as REST gives it. */
export const findingIssue = (issue: Json): FindingIssue => ({ number: Number(issue.number), title: title(issue.title), url: link(issue.html_url), state: issueState(issue.state !== "closed", str(issue.state_reason)) });

/**
 * F172 (contract §4): the issues a finding may have, of allowed authors, with those just created. All of them or a
 * notice: from half a list a finding would look without its issue, and a second one would be opened.
 */
async function findingIssues(root: string, state: string, secret: string, get: typeof fetch): Promise<NonNullable<State["findings"]>> {
  let nodes: Json[];
  try {
    nodes = await queried(client(secret, get, MAX_FINDING_CALLS), state, FINDINGS);
  } catch (error) {
    if (!(error instanceof Unavailable)) throw error;
    const reasons = T.github.findings.unavailable;
    return { notice: T.github.findings.notice(error.reason === "budget" ? reasons.budget(MAX_FINDING_CALLS * PER_PAGE) : reasons[error.reason === "public" ? "denied" : error.reason]) };
  }
  // In REST's names, as what this process just wrote.
  const listed = nodes.map((i): Json => ({ number: i.number, title: i.title, state: str(i.state).toLowerCase(), state_reason: i.stateReason, html_url: i.url, author_association: i.authorAssociation, updated_at: i.updatedAt }));
  const issues = withRecent(root, state, "issues", listed).filter((i) => !i.milestone && allowed(i)).map(findingIssue);
  return { repository: state, own: await isOwn(root, state), issues };
}

/** The project's folder is in the state repository, so «#12» in its files is one of its issues. */
export const isOwn = async (root: string, state: string) => (await readGitHubRepo(root))?.toLowerCase().endsWith(`/${state.toLowerCase()}`) === true;

/**
 * F171-07: GitHub's lists show what was just created seconds late (2.4–7.1 s measured on 2026-12-28), so a phase resumed
 * at once would open the same issues again, and a dependency written twice is refused (422). What GitHub confirmed to
 * this process is kept for a minute, by project folder and state repository, and joined to every read.
 * ponytail: another process (check, a second computer) still reads late; it only reads.
 */
const RECENT_MS = 60_000;
type Made = { kind: "issues" | "milestones"; item: Json } | { kind: "dependency"; issue: number; blocker: number };
const recent = new Map<string, (Made & { at: number })[]>();
const recentOf = (root: string, state: string) => (recent.get(`${root}\n${state}`) ?? []).filter((m) => Date.now() - m.at < RECENT_MS);
export function remember(root: string, state: string, made: Made): void {
  recent.set(`${root}\n${state}`, [...recentOf(root, state), { ...made, at: Date.now() }]);
}
/**
 * The list as GitHub gives it, plus what was just created and is not in it yet, and with what was just closed or
 * reopened (F172) while the list still shows it as before.
 */
export function withRecent(root: string, state: string, kind: "issues" | "milestones", items: Json[]): Json[] {
  // The last one of a number counts: an issue can be opened and closed within the minute.
  const made = new Map(recentOf(root, state).flatMap((m) => (m.kind === kind ? [[m.item.number, m.item] as const] : [])));
  const known = new Set(items.map((i) => i.number));
  const newer = (item: Json) => {
    const own = made.get(item.number);
    return own && str(item.updated_at) && str(own.updated_at) > str(item.updated_at) ? own : item;
  };
  return [...items.map(newer), ...[...made.values()].filter((item) => !known.has(item.number))];
}
/** `issues` are the raw ones, for the task id of each blocker. */
export function withRecentDependencies(root: string, state: string, found: Map<number, string[]>, issues: readonly Json[]): Map<number, string[]> {
  for (const made of recentOf(root, state)) {
    // An issue not in the query yet has no known dependencies, and O8 would leave its own out: it is new, so it had none.
    if (made.kind === "issues" && !found.has(Number(made.item.number))) found.set(Number(made.item.number), []);
    if (made.kind !== "dependency") continue;
    const id = TASK_ID.exec(title(issues.find((i) => i.id === made.blocker)?.title))?.[1];
    const own = found.get(made.issue) ?? [];
    if (id && !own.includes(id)) found.set(made.issue, [...own, id]);
  }
  return found;
}

export const allowed = (issue: Json) => ALLOWED.has(str(issue.author_association));
const evidenceIn = (body: string) => EVIDENCE.test(body.match(LINK)?.filter((l) => !PLAN_LINK.test(l)).at(-1) ?? "");

/** A task from an issue (F139 mapping); `dependsOn` are the ids of its «blocked by» issues. */
function toTask(issue: Json, dependsOn: string[], labels: string[]): Task {
  const values = (prefix: string) => labels.filter((l) => l.startsWith(prefix)).map((l) => l.slice(prefix.length).trim());
  const name = title(issue.title);
  const closed = issue.state === "closed";
  const written = values("stato:")[0];
  const known = written === undefined ? null : taskState(written);
  const state: TaskState = closed ? (["not_planned", "duplicate"].includes(str(issue.state_reason)) ? "cancelled" : "done") : (known ?? "todo");
  const named = values("rep:").map((a) => ASSIGNEE.exec(a)).filter((m) => m !== null);
  return {
    id: TASK_ID.exec(name)?.[1] ?? "",
    task: name.replace(ID_PREFIX, ""),
    priority: values("prio:")[0] ?? "",
    done: state === "done",
    state,
    departments: [...new Set(named.map((m) => m[1]!))],
    agents: named.filter((m) => m[2]).map((m) => m[0]),
    dependsOn,
    blockedBy: [],
    evidence: state === "done" && evidenceIn(str(issue.body)),
    at: { file: link(issue.html_url) },
    ...(!closed && written !== undefined && known === null ? { unknownState: written } : {}),
  };
}

/**
 * The rules GitHub does not enforce (F139-C5, #143), on what an issue writes: exactly one `prio:` from P0 to P3, `rep:`
 * an acronym or an agent of the catalogue, one known `stato:` and none on a closed issue, the evidence of a task done
 * while its milestone is open (GOV-06, as `check` asks of plan/). A unique id is a rule of the model (checkState).
 */
function taskProblems(task: Task, labels: string[], closed: boolean, phaseOpen: boolean): Issue[] {
  const problems: Issue[] = [];
  const error = (message: string) => problems.push({ file: task.at.file, message, kind: "error" });
  const values = (prefix: string) => labels.filter((l) => l.startsWith(prefix)).map((l) => l.slice(prefix.length).trim());
  const priorities = values("prio:");
  if (priorities.length !== 1 || !/^P[0-3]$/.test(priorities[0]!)) error(T.github.problems.priority(task.id, priorities.join(", ")));
  for (const value of values("rep:")) {
    const match = ASSIGNEE.exec(value);
    if (!match || (match[2] && !agentIds().has(value))) error(T.check.taskAssignee(task.id, value));
  }
  const states = values("stato:");
  if (closed && states.length > 0) error(T.github.problems.stateOnClosed(task.id, states.join(", ")));
  else if (states.length > 1) error(T.github.problems.manyStates(task.id, states.join(", ")));
  else if (task.unknownState !== undefined) error(T.check.taskState(task.id, task.unknownState));
  if (phaseOpen && task.state === "done" && !task.evidence) problems.push({ file: task.at.file, message: T.github.problems.noEvidence(task.id), kind: "contradiction" });
  return problems;
}

/** The state in the words of plan/, in the server's language. */
const word = (state: TaskState) => TASK_STATES[state][lang === "it" ? 0 : 1];

/**
 * F171 (C8): the rows of a phase that also have an issue. GitHub leads, so a different state in the file is a warning
 * with both values, and the rows are listed as ones that can be removed; the server never rewrites the file.
 */
function copies(phase: string, rows: readonly Task[], issues: ReadonlyMap<string, Task>): Issue[] {
  const both = rows.filter((row) => issues.has(row.id));
  if (both.length === 0) return [];
  const { file } = both[0]!.at;
  const texts = T.github.copies;
  return [
    ...both
      .filter((row) => row.unknownState === undefined && row.state !== issues.get(row.id)!.state)
      .map((row): Issue => ({ ...row.at, message: texts.state(row.id, word(row.state), word(issues.get(row.id)!.state)), kind: "warning" })),
    { file, message: texts.removable(phase, both.length, both.map((row) => row.id).join(", ")), kind: "warning" },
  ];
}

/** F171 (C6): the open rows of a phase without an issue, and the dependencies its issues lack, as O8 would write them. */
function missingOf(rows: readonly Task[], issues: ReadonlyMap<string, Task>): PlanPhase["missing"] {
  const fresh = new Set(rows.filter((row) => !issues.has(row.id) && !isClosedTask(row)).map((row) => row.id));
  const dependencies = rows.reduce((n, row) => {
    const own = issues.get(row.id);
    if (own ? isClosedTask(own) : !fresh.has(row.id)) return n;
    return n + missingDependencies(row, own?.dependsOn ?? [], (id) => issues.has(id) || fresh.has(id)).length;
  }, 0);
  return fresh.size + dependencies > 0 ? { tasks: fresh.size, dependencies } : undefined;
}

/** The state from GitHub; throws Unavailable when it cannot be read whole. `root` gives the phase documents in plan/. */
export async function readGitHubState(root: string, repos: { state: string; code: string }, secret: string, get: typeof fetch = fetch): Promise<State> {
  const call = client(secret, get);
  if (obj(await call(repos.state)).private !== true) throw new Unavailable("public");
  const [listed, listedIssues, runs, findings] = await Promise.all([
    pages(call, `${repos.state}/milestones?state=all`),
    pages(call, `${repos.state}/issues?state=all&milestone=*`),
    call(`${repos.code}/actions/runs?per_page=1`),
    findingIssues(root, repos.state, secret, get),
  ]);
  const milestones = withRecent(root, repos.state, "milestones", listed);
  const issues = withRecent(root, repos.state, "issues", listedIssues);
  const problems: Issue[] = [];
  // F141-05: a milestone or an issue without its id is reported and left out of the model, as a backlog row without id.
  const phaseOf = new Map<unknown, { id: string; open: boolean }>();
  // F170 (R44): in a single repository the milestones without a phase id are the code's own (v1.0), not a mistake.
  const shared = oneRepo(repos);
  for (const m of milestones) {
    const id = PHASE_ID.exec(title(m.title))?.[1];
    if (!id && shared) continue;
    if (!id) problems.push({ file: link(m.html_url), message: T.github.problems.milestoneNoId(title(m.title)), kind: "error" });
    else if ([...phaseOf.values()].some((p) => p.id === id)) problems.push({ file: link(m.html_url), message: T.github.problems.duplicatePhase(id), kind: "error" });
    else phaseOf.set(m.number, { id, open: m.state !== "closed" });
  }
  const tasks = issues.filter((i) => {
    if ("pull_request" in i || !allowed(i) || !phaseOf.has(obj(i.milestone).number)) return false;
    const id = TASK_ID.exec(title(i.title))?.[1];
    const phase = phaseOf.get(obj(i.milestone).number)!.id;
    if (!id) problems.push({ file: link(i.html_url), message: T.github.problems.taskNoId(title(i.title)), kind: "error" });
    else if (!id.startsWith(`${phase}-`)) problems.push({ file: link(i.html_url), message: T.github.problems.otherPhase(id, phase), kind: "error" });
    return id !== undefined;
  });
  // Dependencies only for open tasks: a closed one is neither ready nor blocked (F139 §7.4).
  const dependencies = tasks.some((issue) => issue.state !== "closed") ? withRecentDependencies(root, repos.state, await openDependencies(call, repos.state), issues) : new Map<number, string[]>();
  const byMilestone = new Map<unknown, Task[]>();
  for (const issue of tasks) {
    const key = obj(issue.milestone).number;
    // AISA-09 (F141-05): label names reach the model and check's messages, so they are cleaned as titles are.
    const labels = list(issue.labels).map((label) => title(label.name));
    const task = toTask(issue, dependencies.get(Number(issue.number)) ?? [], labels);
    problems.push(...taskProblems(task, labels, issue.state === "closed", phaseOf.get(key)!.open));
    byMilestone.set(key, [...(byMilestone.get(key) ?? []), task]);
  }

  const documents = new Map(readState(root).phases.map((p) => [p.id, p]));
  // C7: by task id, whatever the milestone; the first issue of an id counts, as for checkState.
  const withIssue = new Map<string, Task>();
  for (const task of [...byMilestone.values()].flat()) if (!withIssue.has(task.id)) withIssue.set(task.id, task);
  const rowsOf = (document: PlanPhase | undefined) => document?.detail?.tasks ?? [];
  const onlyInFile = (document: PlanPhase | undefined) => rowsOf(document).filter((row) => !withIssue.has(row.id)).map((row): Task => ({ ...row, onlyInFile: true }));
  const missing = (document: PlanPhase | undefined, completed: boolean) => {
    const found = completed ? undefined : missingOf(rowsOf(document), withIssue);
    return found ? { missing: found } : {};
  };
  const phases = milestones
    .filter((m) => phaseOf.has(m.number))
    .map((m): PlanPhase => {
      const name = title(m.title);
      const id = phaseOf.get(m.number)!.id;
      const document = documents.get(id);
      const own = [...(byMilestone.get(m.number) ?? []), ...onlyInFile(document)].sort(byId);
      // F141-06: in the server's language, as plan/ writes it; check and the panel read both languages.
      const words = T.github.phaseStatus;
      const status = document && HELD.test(document.status.trim()) ? document.status : m.state === "closed" ? words.completed : own.some((t) => t.state !== "todo") ? words.inProgress : words.todo;
      const summary = name.replace(ID_PREFIX, "");
      return {
        id,
        file: document?.file ?? null,
        summary,
        status,
        ...missing(document, m.state === "closed"),
        detail: { id, title: name, goal: document?.detail?.goal ?? "", issue: null, status, tasks: own, criteria: document?.detail?.criteria ?? [] },
      };
    });
  // F142-10: a phase of plan/ without its milestone yet stays, as its document says; since F171 with its tasks too, so
  // no phase looks empty and the closed ones keep their history (C7).
  const linked = new Set(phases.map((p) => p.id));
  for (const [id, document] of documents) {
    if (linked.has(id)) continue;
    const completed = COMPLETED.test(phaseState(document.status));
    phases.push({ ...document, milestone: false, ...missing(document, completed), detail: document.detail && { ...document.detail, issue: null, tasks: onlyInFile(document) } });
  }
  for (const [id, document] of documents) problems.push(...copies(id, rowsOf(document), withIssue));
  phases.sort((a, b) => phaseNumber(a.id) - phaseNumber(b.id));
  const all = phases.flatMap((p) => p.detail?.tasks ?? []);
  markBlocked(all, all);

  const latest = list(obj(runs).workflow_runs)[0];
  const run: Run | null = latest
    ? { name: title(latest.name), status: str(latest.status), conclusion: typeof latest.conclusion === "string" ? latest.conclusion : null, branch: title(latest.head_branch), createdAt: str(latest.created_at), url: link(latest.html_url) }
    : null;
  return { source: "github", phases, notice: null, run, problems, github: true, findings };
}

/**
 * F143-03: what `doctor` checks on the state repository, read only: whether it is private, the label names and the
 * titles of the open milestones. Of a public one nothing else is read (F170, SEC-170-03). Throws Unavailable, as
 * readGitHubState.
 */
export async function readSetup(state: string, secret: string, get: typeof fetch = fetch): Promise<{ private: boolean; labels: string[]; milestones: string[] }> {
  const call = client(secret, get);
  if (obj(await call(state)).private !== true) return { private: false, labels: [], milestones: [] };
  const [labels, milestones] = await Promise.all([pages(call, `${state}/labels?`), pages(call, `${state}/milestones?state=open`)]);
  return { private: true, labels: labels.map((l) => title(l.name)), milestones: milestones.map((m) => title(m.title)) };
}

export interface Sources {
  home?: string;
  /** undefined on purpose: no keychain. */
  chain?: Keychain | undefined;
  get?: typeof fetch;
}

/** The repositories the registry gives the project (F138-S4), or undefined: no network, no keychain. */
export function configured(root: string, home?: string): { state: string; code: string } | undefined {
  const read = readRegistry(home);
  return "projects" in read ? read.projects.find((p) => p.id === projectKey(root))?.github : undefined;
}

/**
 * The state from plan/ only, knowing whether GitHub is configured (F141-05): for the Stop hook, which runs at every
 * answer and reads no network (the user's choice, 2026-12-20).
 */
export const localState = (root: string, home?: string): State => ({ ...readState(root), github: configured(root, home) !== undefined });

/**
 * The project's state from its source (F141-04): GitHub when the registry gives the project repositories and the keychain
 * a token for their owner (F166-05), else plan/. A configured GitHub that cannot be read gives plan/ with a notice saying why. `root` is the real
 * path of the project folder, as for the registry's id.
 */
export async function resolveState(root: string, sources: Sources = {}): Promise<State> {
  const repos = configured(root, sources.home);
  if (!repos) return readState(root);
  const fallback = (notice: string): State => ({ ...readState(root), notice, github: true });
  const chain = "chain" in sources ? sources.chain : keychain();
  // F155-05 (#69): no keychain is not «no token»: nothing to save here, so the notice does not ask for it.
  if (!chain) return { ...fallback(T.token.noKeychain), keychain: false };
  const owner = ownerOf(repos);
  if (!owner) return fallback(T.github.twoOwners(repos.state, repos.code)); // K4: no request
  const found = await tokenFor(chain, owner);
  if (typeof found === "string") return fallback(found === "none" ? T.github.noToken(owner) : T.github.ownUnusable(owner));
  try {
    return await readGitHubState(root, repos, found.secret, sources.get);
  } catch (error) {
    if (!(error instanceof Unavailable)) throw error;
    const texts = T.github.unavailable;
    return fallback(error.reason === "public" ? texts.public(repos.state) : error.reason === "budget" ? texts.budget(MAX_CALLS) : texts[error.reason]);
  }
}
