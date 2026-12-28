// GitHub reader of the state (F141-04) against a fake GitHub: no network, no real keychain, no real registry. Made-up
// repositories and titles only.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import type { Keychain } from "./credentials.ts";
import { checkProject, checkText } from "./check.ts";
import { configured, GRAPHQL, localState, MAX_CALLS, MAX_FINDING_CALLS, readGitHubState, remember, resolveState, Unavailable } from "./github.ts";
import { projectKey } from "./history.ts";
import { readCodeLink, readFindings } from "./project.ts";
import { updateRegistry } from "./projects.ts";
import { T } from "./texts/index.ts";

const temp = realpathSync.native(mkdtempSync(join(tmpdir(), "aigentrica-github-")));
after(() => rmSync(temp, { recursive: true, force: true }));
const SECRET = "github_pat_test" + "x".repeat(40);
const REPOS = { state: "owner/state", code: "owner/code" };
const BODY_SECRET = "a body that must never be kept";

/** A project folder whose plan/ holds the phase documents (no backlog), F1 open and F2 completed. */
function project(name: string) {
  const root = join(temp, name);
  mkdirSync(join(root, "plan"), { recursive: true });
  writeFileSync(
    join(root, "plan", "README.md"),
    "# Plan\n\n## Fasi\n\n| Fase | File | Contenuto | Stato |\n|---|---|---|---|\n| F1 | [01-uno.md](01-uno.md) | Uno | in corso |\n| F2 | [02-due.md](02-due.md) | Due | completata |\n",
  );
  writeFileSync(join(root, "plan", "01-uno.md"), "# F1 — Uno\n\n**Obiettivo**: the goal of F1.\n\n## Criteri di accettazione\n\n- first criterion\n");
  writeFileSync(join(root, "plan", "02-due.md"), "# F2 — Due\n\n**Obiettivo**: the goal of F2.\n");
  return root;
}

const issue = (number: number, title: string, milestone: number | null, extra: Record<string, unknown> = {}) => ({
  number,
  title,
  state: "open",
  state_reason: null,
  labels: [],
  html_url: `https://github.com/owner/state/issues/${number}`,
  milestone: milestone === null ? null : { number: milestone, title: "ignored", creator: { login: "someone" } },
  author_association: "OWNER",
  user: { login: "someone", id: 1 },
  assignees: [{ login: "someone" }],
  body: BODY_SECRET,
  ...extra,
});
const labels = (...names: string[]) => names.map((name) => ({ name, color: "fff" }));

/** An open issue's answer to the dependencies query (F171): its number and the issues blocking it. */
const blocked = (number: number, ...by: [title: string, association?: string][]) => ({
  number,
  blockedBy: { nodes: by.map(([title, authorAssociation = "OWNER"]) => ({ title, authorAssociation })) },
});
const dependencies = (nodes: unknown[], next: string | null = null) => ({ data: { repository: { issues: { pageInfo: { hasNextPage: next !== null, endCursor: next }, nodes } } } });

/** The fake API: path (without the host) → JSON, or a status; «graphql» and «graphql <cursor>» for the query; every URL called is recorded. */
function fakeGitHub(routes: Record<string, unknown>, statuses: Record<string, number> = {}, headers: Record<string, string> = {}) {
  const urls: string[] = [];
  const get = (async (url: string, init?: RequestInit) => {
    urls.push(url);
    assert.equal((init?.headers as Record<string, string>).Authorization, `Bearer ${SECRET}`);
    assert.equal(init?.redirect, "error");
    let path = url.replace("https://api.github.com/repos/", "");
    if (url === GRAPHQL) {
      // SEC-171-02: a query, never a mutation, with the registry's repository only as variables.
      const { query, variables } = JSON.parse(String(init?.body)) as { query: string; variables: Record<string, string | null> };
      assert.equal(init?.method, "POST");
      assert.match(query, /^query\(/);
      assert.ok(!query.includes("owner/") && Object.keys(variables).join() === "owner,name,after");
      // F172: the findings' issues are the second query.
      const name = query.includes("filterBy:{milestone:null}") ? "findings" : "graphql";
      path = variables.after ? `${name} ${variables.after}` : name;
      if (!(path in routes) && !(path in statuses)) return new Response(JSON.stringify(dependencies([])), { status: 200 });
    } else assert.equal(init?.method, undefined, "everything else is a GET");
    const status = Object.entries(statuses).find(([prefix]) => path.startsWith(prefix))?.[1];
    if (status) return new Response("{}", { status, headers });
    if (!(path in routes)) return new Response("[]", { status: 200 });
    return new Response(JSON.stringify(routes[path]), { status: 200 });
  }) as unknown as typeof fetch;
  return { get, urls };
}

const ROUTES: Record<string, unknown> = {
  "owner/state": { private: true, full_name: "owner/state" },
  "owner/state/milestones?state=all&per_page=100&page=1": [
    { number: 2, title: "F2 — Due", state: "closed", description: "not read", creator: { login: "someone" } },
    { number: 1, title: "F1 — Uno", state: "open" },
  ],
  // Newest first, as GitHub lists them (F141-10): the state gives the tasks by id.
  "owner/state/issues?state=all&milestone=*&per_page=100&page=1": [
    issue(10, "F1-01 — Started", 1, { labels: labels("prio:P1", "rep:AISA-04", "stato:in corso") }),
    issue(11, "F1-02 — Waits for F1-01", 1, { labels: labels("prio:P2", "rep:AISA") }),
    issue(12, "F1-03 — Waits for F2-01", 1, { labels: labels("prio:P3") }),
    issue(13, "F1-04 — Odd\u202e state\u0007", 1, { labels: labels("stato:sometime"), html_url: "javascript:alert(1)" }),
    issue(20, "F2-01 — Done", 2, { state: "closed", state_reason: "completed", body: `${BODY_SECRET}\n\nEvidence: https://github.com/owner/code/commit/32d94f0` }),
    issue(21, "F2-02 — Cancelled", 2, { state: "closed", state_reason: "not_planned" }),
    issue(23, "F2-04 — Duplicate", 2, { state: "closed", state_reason: "duplicate" }),
    issue(22, "F2-03 — Done without evidence", 2, { state: "closed", state_reason: "completed" }),
    issue(30, "F1-09 — From a stranger", 1, { author_association: "NONE" }),
    issue(31, "F1-08 — A pull request", 1, { pull_request: { url: "x" } }),
    issue(32, "F1-07 — No milestone", null),
  ].reverse(),
  graphql: dependencies([blocked(11, ["F1-01 — Started"]), blocked(12, ["F2-01 — Done", "MEMBER"], ["F1-09 — From a stranger", "NONE"])]),
  "owner/code/actions/runs?per_page=1": {
    total_count: 7,
    workflow_runs: [
      { name: "CI", status: "completed", conclusion: "success", head_branch: "main", created_at: "2026-12-20T10:00:00Z", html_url: "https://github.com/owner/code/actions/runs/1", actor: { login: "someone" }, head_commit: { author: { name: "Someone", email: "someone@example.com" } } },
    ],
  },
};

test("F141-04: phases from milestones, tasks from issues, dependencies from «blocked by», minimal fields only", async () => {
  const root = project("full");
  const { get, urls } = fakeGitHub(ROUTES);
  const state = await readGitHubState(root, REPOS, SECRET, get);
  assert.equal(state.source, "github");
  assert.equal(state.notice, null);
  assert.deepEqual(state.phases.map((p) => [p.id, p.status, p.file]), [["F1", T.github.phaseStatus.inProgress, "01-uno.md"], ["F2", T.github.phaseStatus.completed, "02-due.md"]]);
  const [f1, f2] = state.phases.map((p) => p.detail!);
  assert.equal(f1!.goal, "the goal of F1.");
  assert.deepEqual(f1!.criteria, ["first criterion"]);
  assert.deepEqual(f1!.tasks.map((t) => t.id), ["F1-01", "F1-02", "F1-03", "F1-04"], "strangers, pull requests and issues without a milestone are left out");
  const [started, waits, ready, odd] = f1!.tasks;
  assert.deepEqual([started!.state, started!.priority, started!.agents, started!.departments, started!.task], ["inProgress", "P1", ["AISA-04"], ["AISA"], "Started"]);
  assert.deepEqual([waits!.dependsOn, waits!.blockedBy], [["F1-01"], ["F1-01"]]);
  assert.deepEqual([ready!.dependsOn, ready!.blockedBy], [["F2-01"], []], "a dependency of a stranger is left out");
  assert.deepEqual([odd!.state, odd!.unknownState, odd!.task, odd!.at.file], ["todo", "sometime", "Odd state", ""], "no format characters, no link outside github.com");
  assert.deepEqual(f2!.tasks.map((t) => [t.id, t.state, t.evidence]), [["F2-01", "done", true], ["F2-02", "cancelled", false], ["F2-03", "done", false], ["F2-04", "cancelled", false]], "F172: closed as a duplicate is never done");
  assert.equal(started!.at.file, "https://github.com/owner/state/issues/10");
  assert.deepEqual(state.run, { name: "CI", status: "completed", conclusion: "success", branch: "main", createdAt: "2026-12-20T10:00:00Z", url: "https://github.com/owner/code/actions/runs/1" });
  // F138-P2, P3, P4: no body, user, assignee, actor or commit author in the state.
  const kept = JSON.stringify(state);
  for (const absent of [BODY_SECRET, "someone", "example.com", "not read"]) assert.ok(!kept.includes(absent), absent);
  // One call each for repo, milestones, issues, runs, the dependencies of every open task and the findings' issues.
  assert.equal(urls.filter((u) => u === GRAPHQL).length, 2);
  assert.ok(urls.every((u) => u === GRAPHQL || u.startsWith("https://api.github.com/repos/owner/")));
  assert.equal(urls.length, 6);
});

test("F141-04: a public state repository is refused before any other call", async () => {
  const { get, urls } = fakeGitHub({ ...ROUTES, "owner/state": { private: false } });
  await assert.rejects(readGitHubState(project("public"), REPOS, SECRET, get), (e) => e instanceof Unavailable && e.reason === "public");
  assert.equal(urls.length, 1);
});

test("F170 (R44): in a single repository the code's milestones and issues are ignored; a task written badly in a phase is still said", async () => {
  const milestones = [
    { number: 1, title: "F1 — Uno", state: "open", html_url: "https://github.com/owner/app/milestone/1" },
    { number: 9, title: "v1.0", state: "open", html_url: "https://github.com/owner/app/milestone/9" },
  ];
  const issues = [issue(10, "F1-01 — Task", 1, { labels: labels("prio:P1") }), issue(90, "Login crashes", 9), issue(91, "Typo", 1)];
  const routes = (state: string) => ({
    [state]: { private: true },
    [`${state}/milestones?state=all&per_page=100&page=1`]: milestones,
    [`${state}/issues?state=all&milestone=*&per_page=100&page=1`]: issues,
  });
  const single = await readGitHubState(project("single"), { state: "Owner/app", code: "owner/App" }, SECRET, fakeGitHub(routes("Owner/app")).get);
  assert.deepEqual(single.phases.find((p) => p.id === "F1")!.detail!.tasks.map((t) => t.id), ["F1-01"]);
  assert.deepEqual(single.problems!.map((p) => p.message), [T.github.problems.taskNoId("Typo")]);
  const separate = await readGitHubState(project("separate"), REPOS, SECRET, fakeGitHub(routes("owner/state")).get);
  assert.deepEqual(separate.problems!.map((p) => p.message), [T.github.problems.milestoneNoId("v1.0"), T.github.problems.taskNoId("Typo")]);
});

test("F141-04: rate limit, refusal, network error and the call budget are Unavailable with their reason", async () => {
  const root = project("errors");
  const cases: [ReturnType<typeof fakeGitHub>["get"], string][] = [
    [fakeGitHub(ROUTES, { "owner/state/issues": 403 }, { "x-ratelimit-remaining": "0" }).get, "rate"],
    [fakeGitHub(ROUTES, { "owner/state/issues": 429 }).get, "rate"],
    [fakeGitHub(ROUTES, { "owner/code/actions": 403 }).get, "denied"],
    [fakeGitHub(ROUTES, { "owner/state": 401 }).get, "invalid"],
    [fakeGitHub(ROUTES, { "owner/state": 404 }).get, "denied"],
    [fakeGitHub(ROUTES, { "owner/state/milestones": 502 }).get, "network"],
    [(async () => Promise.reject(new TypeError("fetch failed"))) as unknown as typeof fetch, "network"],
  ];
  for (const [get, reason] of cases) await assert.rejects(readGitHubState(root, REPOS, SECRET, get), (e) => e instanceof Unavailable && e.reason === reason, reason);
  // More pages of issues than calls.
  const many = Array.from({ length: 100 }, (_, i) => issue(100 + i, `F1-${i + 1} — Task`, 1));
  const routes = { ...ROUTES, ...Object.fromEntries(Array.from({ length: MAX_CALLS }, (_, i) => [`owner/state/issues?state=all&milestone=*&per_page=100&page=${i + 1}`, many])) };
  const { get, urls } = fakeGitHub(routes);
  await assert.rejects(readGitHubState(root, REPOS, SECRET, get), (e) => e instanceof Unavailable && e.reason === "budget");
  assert.ok(urls.length <= MAX_CALLS + 4, "stops at the budget");
});

test("F141-04: resolveState reads plan/ unless the registry and the keychain give GitHub, and says why when it falls back", async () => {
  const root = project("resolve");
  const home = join(temp, "home");
  const chain = (secret?: string): Keychain => ({ save: async () => true, remove: async () => true, read: async (account) => (account === "github" ? secret : undefined), has: async (account) => account === "github" && secret !== undefined, missing: async (account) => account !== "github" || secret === undefined, asks: true });
  const { get } = fakeGitHub(ROUTES);
  const unregistered = await resolveState(root, { home, chain: chain(SECRET), get });
  assert.deepEqual([unregistered.source, unregistered.notice], ["plan", null]);
  updateRegistry(() => [{ id: projectKey(root), name: "resolve", root, addedAt: "2026-12-20T10:00:00Z", github: REPOS }], home);
  const noToken = await resolveState(root, { home, chain: chain(), get });
  assert.equal(noToken.source, "plan");
  assert.match(noToken.notice!, /token set github --owner owner /);
  assert.equal(noToken.keychain, undefined);
  // F155-05 (#69): no keychain is told apart and asks for no token.
  const noKeychain = await resolveState(root, { home, chain: undefined, get });
  assert.deepEqual([noKeychain.source, noKeychain.notice, noKeychain.keychain, noKeychain.github], ["plan", T.token.noKeychain, false, true]);
  assert.doesNotMatch(noKeychain.notice!, /token set|Salva|Save token/);
  const fromGitHub = await resolveState(root, { home, chain: chain(SECRET), get });
  assert.deepEqual([fromGitHub.source, fromGitHub.notice], ["github", null]);
  const offline = await resolveState(root, { home, chain: chain(SECRET), get: fakeGitHub(ROUTES, { owner: 503 }).get });
  assert.equal(offline.source, "plan");
  assert.match(offline.notice!, /plan\//);
  assert.deepEqual(offline.phases.map((p) => p.id), ["F1", "F2"]);
  const open = await resolveState(root, { home, chain: chain(SECRET), get: fakeGitHub({ ...ROUTES, "owner/state": { private: false } }).get });
  assert.match(open.notice!, /owner\/state/);
});

test("F141-04: a full page of issues reads the next one; a phase «on hold» in its document keeps that state", async () => {
  const root = project("pages");
  writeFileSync(join(root, "plan", "README.md"), "# Plan\n\n## Fasi\n\n| Fase | File | Contenuto | Stato |\n|---|---|---|---|\n| F1 | [01-uno.md](01-uno.md) | Uno | in attesa |\n");
  const closed = (n: number) => issue(n, `F1-${n} — Task`, 1, { state: "closed", state_reason: "completed" });
  const routes = {
    ...ROUTES,
    "owner/state/milestones?state=all&per_page=100&page=1": [{ number: 1, title: "F1 — Uno", state: "open" }],
    "owner/state/issues?state=all&milestone=*&per_page=100&page=1": Array.from({ length: 100 }, (_, i) => closed(i + 1)),
    "owner/state/issues?state=all&milestone=*&per_page=100&page=2": [closed(101)],
  };
  const { get, urls } = fakeGitHub(routes);
  const state = await readGitHubState(root, REPOS, SECRET, get);
  assert.equal(state.phases[0]!.detail!.tasks.length, 101);
  assert.equal(state.phases[0]!.status, "in attesa");
  assert.ok(!urls.some((u) => u.includes("page=3")), "a short page ends the list");
});

test("F142-10: a phase of plan/ without its milestone stays, so O6–O9 are offered on a new state repository", async () => {
  const root = project("new-state");
  // The real test of 2026-12-20: a state repository just created, no milestones and no issues.
  const empty = await readGitHubState(root, REPOS, SECRET, fakeGitHub({ "owner/state": ROUTES["owner/state"] }).get);
  assert.equal(empty.source, "github");
  assert.deepEqual(
    empty.phases.map((p) => [p.id, p.status, p.file, p.detail?.goal, p.detail?.tasks.length]),
    [["F1", "in corso", "01-uno.md", "the goal of F1.", 0], ["F2", "completata", "02-due.md", "the goal of F2.", 0]],
  );
  assert.equal(empty.phases[0]!.detail!.issue, null);
  // Only F1 has its milestone: F2 comes from plan/, still without tasks, and the order follows the phase number.
  const routes = { ...ROUTES, "owner/state/milestones?state=all&per_page=100&page=1": [{ number: 1, title: "F1 — Uno", state: "open" }] };
  const mixed = await readGitHubState(root, REPOS, SECRET, fakeGitHub(routes).get);
  assert.deepEqual(mixed.phases.map((p) => [p.id, p.detail?.tasks.length]), [["F1", 4], ["F2", 0]]);
  // F147-03 (#42, #43): only the phase without its milestone says so, for the inspector.
  assert.deepEqual(mixed.phases.map((p) => p.milestone), [undefined, false]);
  // F0 first: phaseNumber took 0 as falsy and put it last.
  writeFileSync(join(root, "plan", "README.md"), "# Plan\n\n## Fasi\n\n| Fase | File | Contenuto | Stato |\n|---|---|---|---|\n| F1 | [01-uno.md](01-uno.md) | Uno | in corso |\n| F0 | [00-zero.md](00-zero.md) | Zero | completata |\n");
  writeFileSync(join(root, "plan", "00-zero.md"), "# F0 — Zero\n\n**Obiettivo**: the goal of F0.\n");
  const withZero = await readGitHubState(root, REPOS, SECRET, fakeGitHub(routes).get);
  assert.deepEqual(withZero.phases.map((p) => p.id), ["F0", "F1"]);
});

test("F141-05: the rules GitHub does not enforce (#143) and the format of titles and labels are the state's problems", async () => {
  const milestone = (number: number, title: string, state = "open") => ({ number, title, state, html_url: `https://github.com/owner/state/milestone/${number}` });
  const routes = {
    ...ROUTES,
    "owner/state/milestones?state=all&per_page=100&page=1": [milestone(1, "F1 — Uno"), milestone(2, "Senza id"), milestone(3, "F1 — Doppia"), milestone(4, "F2 — Due", "closed")],
    "owner/state/issues?state=all&milestone=*&per_page=100&page=1": [
      issue(1, "F1-01 — Good", 1, { labels: labels("prio:P1", "rep:AISA-04", "stato:in corso") }),
      issue(2, "F1-02 — Two priorities", 1, { labels: labels("prio:P1", "prio:P2") }),
      issue(3, "F1-03 — Bad values", 1, { labels: labels("prio:alta", "rep:AISA-99", "rep:XYZ", "stato:boh") }),
      issue(4, "F1-04 — Closed with a state", 1, { state: "closed", state_reason: "completed", labels: labels("prio:P2", "stato:in corso"), body: "Evidence: https://github.com/owner/code/commit/32d94f0" }),
      issue(5, "F1-05 — Done without evidence", 1, { state: "closed", state_reason: "completed", labels: labels("prio:P2") }),
      issue(6, "Without an id", 1, { labels: labels("prio:P2") }),
      issue(7, "F2-01 — In the wrong milestone", 1, { labels: labels("prio:P2") }),
      issue(8, "F1-06 — Two states", 1, { labels: labels("prio:P3", "stato:in corso", "stato:bloc\u202ecata\u0007") }),
      issue(9, "F2-02 — Done without evidence in a closed phase", 4, { state: "closed", state_reason: "completed", labels: labels("prio:P2") }),
      issue(10, "F9-01 — In a milestone without id", 2, { labels: labels("prio:P2") }),
    ],
  };
  const state = await readGitHubState(project("rules"), REPOS, SECRET, fakeGitHub(routes).get);
  assert.deepEqual(state.phases.map((p) => [p.id, p.detail!.tasks.map((t) => t.id)]), [["F1", ["F1-01", "F1-02", "F1-03", "F1-04", "F1-05", "F1-06", "F2-01"]], ["F2", ["F2-02"]]]);
  const issueAt = (n: number) => `https://github.com/owner/state/issues/${n}`;
  assert.deepEqual(state.problems!.map((p) => [p.file, p.kind, p.message]), [
    ["https://github.com/owner/state/milestone/2", "error", "la milestone «Senza id» non ha l'id della fase all'inizio del titolo (F1 — …): lasciata fuori dallo stato."],
    ["https://github.com/owner/state/milestone/3", "error", "la fase F1 ha già un'altra milestone: questa è lasciata fuori dallo stato."],
    [issueAt(6), "error", "la issue «Without an id» non ha l'id dell'attività all'inizio del titolo (F1-01 — …): lasciata fuori dallo stato."],
    [issueAt(7), "error", "l'attività F2-01 è nella milestone della fase F1, ma il suo id è di un'altra fase."],
    [issueAt(2), "error", "l'attività F1-02 deve avere una sola etichetta prio: da P0 a P3 (ha: P1, P2)."],
    [issueAt(3), "error", "l'attività F1-03 deve avere una sola etichetta prio: da P0 a P3 (ha: alta)."],
    [issueAt(3), "error", "attività F1-03: «AISA-99» non è una sigla di reparto né un id di agente del catalogo (AISA, AISA-02)."],
    [issueAt(3), "error", "attività F1-03: «XYZ» non è una sigla di reparto né un id di agente del catalogo (AISA, AISA-02)."],
    [issueAt(3), "error", "attività F1-03: «boh» non è uno stato (da fare, in corso, bloccata, in revisione, fatta, annullata)."],
    [issueAt(4), "error", "l'attività F1-04 è chiusa, ma ha ancora l'etichetta stato:in corso: toglila, lo stato lo dà la issue chiusa."],
    [issueAt(5), "contradiction", "l'attività F1-05 è chiusa come fatta, ma la descrizione della issue non finisce con il link all'evidenza (un commit o un file di audit/<id>/evidenze/; il link al file di fase non vale)."],
    [issueAt(8), "error", "l'attività F1-06 ha più di un'etichetta stato: (in corso, bloccata)."],
  ]);
});

test("F142-02 T5 (F138-S4): an aigentrica.json that names a repository is refused and does not move the registry's", () => {
  const home = join(temp, "home-link");
  const root = project("link");
  mkdirSync(join(root, "code"));
  const hostile = { state: "attacker/state", code: "attacker/code" };
  writeFileSync(join(root, "aigentrica.json"), JSON.stringify({ code: "code", github: hostile }));
  assert.ok("error" in (readCodeLink(root) ?? {}));
  assert.equal(configured(root, home), undefined);
  updateRegistry(() => [{ id: projectKey(root), name: "link", root, addedAt: "2026-12-20T10:00:00Z", github: REPOS }], home);
  assert.deepEqual(configured(root, home), REPOS);
});

test("F141-05: configured and localState read the registry only, for the Stop hook without network", async () => {
  const home = join(temp, "home-local");
  const root = project("local");
  assert.equal(configured(root, home), undefined);
  assert.equal(localState(root, home).github, false);
  updateRegistry(() => [{ id: projectKey(root), name: "local", root, addedAt: "2026-12-20T10:00:00Z", github: REPOS }], home);
  assert.deepEqual(configured(root, home), REPOS);
  const local = localState(root, home);
  assert.deepEqual([local.source, local.github, local.notice], ["plan", true, null]);
  // resolveState without a token: plan/ with the reason, and the project still counts as configured.
  const fallback = await resolveState(root, { home, chain: undefined });
  assert.deepEqual([fallback.source, fallback.github], ["plan", true]);
});

// ---- F171: the phases on GitHub -----------------------------------------------------------------------------------------

const ISSUES = "owner/state/issues?state=all&milestone=*&per_page=100&page=1";
const MILESTONES = "owner/state/milestones?state=all&per_page=100&page=1";

test("F171 (C9, SEC-171-01): GraphQL that answers 200 with an error is a failed read, never tasks without dependencies", async () => {
  const root = project("graphql-errors");
  const cases: [unknown, string][] = [
    [{ data: { repository: null }, errors: [{ type: "NOT_FOUND" }] }, "denied"],
    [{ data: null, errors: [{ type: "FORBIDDEN" }] }, "denied"],
    [{ errors: [{ type: "RATE_LIMITED" }] }, "rate"],
    [{ ...dependencies([]), errors: [{ message: "something" }] }, "network"],
    [{ data: { repository: null } }, "network"],
    [dependencies([], ""), "network"],
  ];
  for (const [graphql, reason] of cases)
    await assert.rejects(readGitHubState(root, REPOS, SECRET, fakeGitHub({ ...ROUTES, graphql }).get), (e) => e instanceof Unavailable && e.reason === reason, JSON.stringify(graphql));
});

test("F171 (R74): 150 open tasks, each with a dependency, are read from GitHub with two calls for the dependencies", async () => {
  const all = Array.from({ length: 150 }, (_, i) => issue(1000 + i, `F1-${i + 1} — Task`, 1, { labels: labels("prio:P2") }));
  const nodes = all.map((x, i) => (i === 0 ? blocked(x.number) : blocked(x.number, [`F1-${i} — Task`])));
  const { get, urls } = fakeGitHub({
    ...ROUTES,
    [ISSUES]: all.slice(0, 100),
    [ISSUES.replace("&page=1", "&page=2")]: all.slice(100),
    graphql: dependencies(nodes.slice(0, 100), "next"),
    "graphql next": dependencies(nodes.slice(100)),
  });
  const tasks = (await readGitHubState(project("many"), REPOS, SECRET, get)).phases.find((p) => p.id === "F1")!.detail!.tasks;
  assert.equal(tasks.length, 150);
  assert.deepEqual([tasks[0]!.dependsOn, tasks[149]!.dependsOn, tasks[149]!.blockedBy], [[], ["F1-149"], ["F1-149"]]);
  assert.equal(urls.filter((u) => u === GRAPHQL).length, 3, "two for the dependencies, one for the findings");
});

/** A plan written before GitHub: F1 in progress, F2 completed, F3 new, all with their backlog. */
function planned(name: string) {
  const root = join(temp, name);
  mkdirSync(join(root, "plan"), { recursive: true });
  const row = (id: string, state: string, depends = "") => `| ${id} | Task ${id} | P1 | AISA | ${depends} | ${state} |`;
  const file = (id: string, rows: string[], done: string[] = []) =>
    `# ${id} — Phase\n\n**Obiettivo**: goal of ${id}.\n\n## Backlog\n\n| # | Attività | Priorità | Reparto | Dipende da | Stato |\n|---|---|---|---|---|---|\n${rows.join("\n")}\n\n## Criteri di accettazione\n\n- it works\n\n## Fatto\n\n${done.map((d) => `- **${d}**: commit \`32d94f0\`.`).join("\n")}\n`;
  writeFileSync(join(root, "plan", "README.md"), "# Plan\n\n## Fasi\n\n| Fase | File | Contenuto | Stato |\n|---|---|---|---|\n| F1 | [1.md](1.md) | One | in corso |\n| F2 | [2.md](2.md) | Two | completata |\n| F3 | [3.md](3.md) | Three | da fare |\n");
  writeFileSync(join(root, "plan", "1.md"), file("F1", [row("F1-01", "fatta"), row("F1-02", "da fare", "F1-01"), row("F1-03", "da fare", "F1-02, F2-01"), row("F1-04", "da fare", "F1-03")], ["F1-01"]));
  writeFileSync(join(root, "plan", "2.md"), file("F2", [row("F2-01", "fatta"), row("F2-02", "annullata")], ["F2-01"]));
  writeFileSync(join(root, "plan", "3.md"), file("F3", [row("F3-01", "da fare", "F1-04"), row("F3-02", "da fare", "F3-01")]));
  return root;
}
const seen = (state: Awaited<ReturnType<typeof readGitHubState>>) =>
  state.phases.map((p) => [p.id, p.status, p.milestone, p.missing, p.detail!.tasks.map((t) => `${t.id} ${t.state}${t.onlyInFile ? " file" : ""}`)]);

test("F171 (R72): linking a project that already has a plan hides no phase and no task", async () => {
  const root = planned("linked");
  const state = await readGitHubState(root, REPOS, SECRET, fakeGitHub({ "owner/state": { private: true } }).get);
  assert.deepEqual(seen(state), [
    ["F1", "in corso", false, { tasks: 3, dependencies: 2 }, ["F1-01 done file", "F1-02 todo file", "F1-03 todo file", "F1-04 todo file"]],
    ["F2", "completata", false, undefined, ["F2-01 done file", "F2-02 cancelled file"]],
    ["F3", "da fare", false, { tasks: 2, dependencies: 1 }, ["F3-01 todo file", "F3-02 todo file"]],
  ]);
  assert.deepEqual(state.phases[2]!.detail!.tasks.map((t) => t.blockedBy), [["F1-04"], ["F3-01"]], "ready and blocked after the union");
  assert.deepEqual(state.problems, []);
});

test("F171 (C7, C8): with its issue a task is GitHub's, without it is the file's; the two copies are compared by check", async () => {
  const root = planned("mixed");
  const state = await readGitHubState(
    root,
    REPOS,
    SECRET,
    fakeGitHub({
      "owner/state": { private: true },
      [MILESTONES]: [{ number: 1, title: "F1 — One", state: "open" }],
      [ISSUES]: [
        // C2: the link to the phase file under the evidence does not hide it, and alone it is not evidence.
        issue(2, "F1-02 — Renamed on GitHub", 1, { state: "closed", state_reason: "completed", labels: labels("prio:P1"), body: "https://github.com/owner/code/commit/32d94f0\n\nFase F1: https://github.com/owner/code/blob/HEAD/plan/1.md" }),
        issue(3, "F1-03 — Task", 1, { labels: labels("prio:P1") }),
      ],
      graphql: dependencies([blocked(3)]),
    }).get,
  );
  assert.deepEqual(seen(state)[0], ["F1", T.github.phaseStatus.inProgress, undefined, { tasks: 1, dependencies: 2 }, ["F1-01 done file", "F1-02 done", "F1-03 todo", "F1-04 todo file"]]);
  const [, second, third] = state.phases[0]!.detail!.tasks;
  assert.deepEqual([second!.task, second!.evidence, third!.dependsOn], ["Renamed on GitHub", true, []], "the whole row is GitHub's");
  assert.deepEqual(state.problems!.map((p) => [p.file, p.line === undefined, p.kind, p.message]), [
    ["plan/1.md", false, "warning", T.github.copies.state("F1-02", "da fare", "fatta")],
    ["plan/1.md", true, "warning", T.github.copies.removable("F1", 2, "F1-02, F1-03")],
  ]);
  const alone = fakeGitHub({
    "owner/state": { private: true },
    [MILESTONES]: [{ number: 1, title: "F1 — One", state: "open" }],
    [ISSUES]: [issue(2, "F1-02 — Task", 1, { state: "closed", state_reason: "completed", labels: labels("prio:P1"), body: "Fase F1: https://github.com/owner/code/blob/HEAD/plan/1.md" })],
  });
  assert.equal((await readGitHubState(root, REPOS, SECRET, alone.get)).phases[0]!.detail!.tasks[1]!.evidence, false);
});

// ---- F172: the findings from their issues ---------------------------------------------------------------------------------

/** An issue without a milestone as the findings' query answers it. */
const bare = (number: number, title: string, state = "OPEN", stateReason: string | null = null, authorAssociation = "OWNER") =>
  ({ number, title, state, stateReason, url: `https://github.com/owner/state/issues/${number}`, authorAssociation });

/** F1 with its findings and one audit. */
function withFindings(name: string) {
  const root = project(name);
  writeFileSync(
    join(root, "plan", "01-uno.md"),
    [
      "# F1 — Uno\n\n**Obiettivo**: the goal of F1.\n\n## Rilievi aperti\n",
      "- **F1-R1** (P2, AISA): by title.",
      "- **F1-R2** (P2, AISA): cited, `Owner/State#8`.",
      "- **F1-R3** (P2, AISA): two of them, owner/state#8 and https://github.com/owner/state/issues/9.",
      "- **F1-R4** (P2, AISA): of the code, owner/code#8, and a bare #9.",
      "- **F1-R5** (P2, AISA): a task, owner/state#10.",
      "- **S-1** (P1, AICA): of the audit too.",
      "",
    ].join("\n"),
  );
  mkdirSync(join(root, "audit", "a"), { recursive: true });
  const finding = (id: string, status: string, extra = {}) => ({ id, title: `Finding ${id}`, priority: "P1", status, evidence: "a.ts:1", note: "why", ...extra });
  writeFileSync(join(root, "audit", "a", "sec.json"), JSON.stringify({ agent: "AICA-02", findings: [finding("S-1", "open"), finding("S-2", "open"), finding("S-3", "open", { issue: "owner/state#9" }), finding("S-4", "completed"), finding("S-5", "open")] }));
  writeFileSync(join(root, "audit", "a", "two.json"), JSON.stringify({ agent: "AICA-03", findings: [finding("S-5", "open")] }));
  return root;
}
const rowsOf = (root: string, state: Parameters<typeof readFindings>[1]) => readFindings(root, state).findings.map((f) => `${f.id} ${f.state}${f.onGitHub ? ` #${f.onGitHub.number}` : ""}${f.fileState ? ` file:${f.fileState}` : ""}`);

test("F172 (R24, R25, R29): a finding takes the state of its issue, by title or cited; check says what the files have different", async () => {
  const root = withFindings("findings");
  const nodes = [
    bare(20, "S-5 — Finding S-5", "CLOSED", "COMPLETED"),
    bare(15, "S-1 — From a stranger", "CLOSED", "COMPLETED", "NONE"),
    bare(14, "S-2 — Opened twice", "OPEN"),
    bare(13, "S-2 — Finding S-2", "CLOSED", "DUPLICATE"),
    bare(12, "S-4 — Finding S-4", "OPEN", "REOPENED"),
    bare(11, "F1-R1 — by title", "CLOSED", "NOT_PLANNED"),
    bare(9, "Something else", "CLOSED", null),
    bare(8, "Cited by hand", "CLOSED", "COMPLETED"),
    bare(7, "F1-R10 — Another id that starts the same", "CLOSED", "COMPLETED"),
  ];
  const { get } = fakeGitHub({ ...ROUTES, findings: dependencies(nodes) });
  const state = await readGitHubState(root, REPOS, SECRET, get);
  assert.deepEqual(rowsOf(root, state), [
    "F1-R1 not_planned #11 file:open",
    "F1-R2 completed #8 file:open",
    "F1-R3 open",
    "F1-R4 open",
    "F1-R5 open",
    "S-1 open",
    "S-2 duplicate #13 file:open",
    "S-3 completed #9 file:open",
    "S-4 open #12 file:completed",
    "S-5 open",
    "S-5 open",
  ]);
  const { findings } = readFindings(root, state);
  assert.deepEqual([findings[6]!.title, findings[6]!.priority, findings[6]!.onGitHub!.url], ["Finding S-2", "P1", "https://github.com/owner/state/issues/13"], "all but the state and the link is the file's");
  const said = T.check.findingGitHub;
  assert.deepEqual(checkProject(root, state).filter((i) => /rilievo (F1-R|S-)|1 id è/.test(i.message)).map((i) => [i.file, i.kind, i.message]), [
    ["plan/01-uno.md", "warning", said.differs("F1-R1", "open", "not_planned")],
    ["plan/01-uno.md", "warning", said.differs("F1-R2", "open", "completed")],
    ["plan/01-uno.md", "warning", said.manyCited("F1-R3", "owner/state")],
    ["audit/a/sec.json", "warning", said.manyIssues("S-2", "#13, #14", "#13")],
    ["audit/a/sec.json", "warning", said.differs("S-2", "open", "duplicate")],
    ["audit/a/sec.json", "warning", said.differs("S-3", "open", "completed")],
    ["audit/a/sec.json", "warning", said.differs("S-4", "completed", "open")],
    ["audit", "warning", said.repeated(1, "S-5")],
  ]);
  // Unlinked, or in the hook, the files' states, without a word on GitHub.
  assert.ok(rowsOf(root, localState(root, join(temp, "no-home"))).every((row) => !row.includes("#")));
  // «#9» is of the state repository only when the files are in it.
  const issues = { repository: "owner/state", own: true, issues: [{ number: 9, title: "x", url: "u", state: "completed" as const }] };
  writeFileSync(join(root, "audit", "a", "two.json"), JSON.stringify({ agent: "AICA-03", findings: [{ id: "S-6", title: "t", priority: "P1", status: "open", issue: "#9" }] }));
  assert.ok(rowsOf(root, { phases: [], findings: issues }).includes("S-6 completed #9 file:open"));
  assert.ok(rowsOf(root, { phases: [], findings: { ...issues, own: false } }).includes("S-6 open"));
});

test("F172 (contract §4): findings' issues not read whole are not used at all; the tasks are still GitHub's", async () => {
  const root = withFindings("findings-errors");
  const reasons = T.github.findings.unavailable;
  const closed = dependencies([bare(11, "F1-R1 — by title", "CLOSED", "COMPLETED")], "next");
  const endless = Object.fromEntries(Array.from({ length: MAX_FINDING_CALLS }, (_, i) => [i === 0 ? "findings" : `findings c${i}`, dependencies([bare(11, "F1-R1 — by title", "CLOSED", "COMPLETED")], `c${i + 1}`)]));
  const cases: [Record<string, unknown>, Record<string, number>, string][] = [
    [{ findings: closed }, { "findings next": 502 }, reasons.network],
    [{ findings: { data: null, errors: [{ type: "FORBIDDEN" }] } }, {}, reasons.denied],
    [{ findings: { errors: [{ type: "RATE_LIMITED" }] } }, {}, reasons.rate],
    [endless, {}, reasons.budget(2000)],
  ];
  for (const [routes, statuses, reason] of cases) {
    const { get, urls } = fakeGitHub({ ...ROUTES, ...routes }, statuses);
    const state = await readGitHubState(root, REPOS, SECRET, get);
    assert.deepEqual([state.source, state.notice, state.findings], ["github", null, { notice: T.github.findings.notice(reason) }]);
    assert.equal(state.phases[0]!.detail!.tasks[0]!.state, "inProgress");
    assert.ok(rowsOf(root, state).every((row) => !row.includes("#")), "never half a list");
    assert.ok(checkText(checkProject(root, state), state).startsWith(T.github.findings.notice(reason)));
    assert.ok(urls.length <= 6 + MAX_FINDING_CALLS);
  }
});

test("F172: a finding's issue just created is there before GitHub lists it; one with a milestone is not", async () => {
  const root = withFindings("findings-recent");
  remember(root, REPOS.state, { kind: "issues", item: issue(40, "F1-R1 — by title", null) });
  remember(root, REPOS.state, { kind: "issues", item: issue(41, "S-1 — A task", 1) });
  const state = await readGitHubState(root, REPOS, SECRET, fakeGitHub(ROUTES).get);
  assert.deepEqual(rowsOf(root, state).filter((row) => row.includes("#")), ["F1-R1 open #40"]);
});
