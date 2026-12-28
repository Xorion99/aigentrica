# Plan format

This page describes how the files of `plan/` and `audit/` are written, and what `check` controls. It is for people who edit them by hand or want to understand an error.

[Italiano](../../it/reference/plan-format.md)

The panel and `check` read the plan format created by `init`, in English or in Italian (shown here in English, with the Italian names in brackets), the same as the [`plan/`](https://github.com/flgisimone/aigentrica/tree/main/starter/en/plan) and [`audit/`](https://github.com/flgisimone/aigentrica/tree/main/starter/en/audit) of the `init` template; if something is missing, the panel says what. If the plan is missing or has no phases yet, the panel says so as information, with the ways to create it ([existing project](projects.md#existing-project)).

## The list of phases

`plan/README.md` has a `## Phases` (`## Fasi`) section and a `| Phase | File | Content | Status |` table, the file as a link (`[00-base.md](00-base.md)`). Status: `to do`, `in progress`, `on hold` or `completed` (`da fare`, `in corso`, `sospesa`, `completata`); `on hold` is for a phase that is open but waiting for someone else, and `suspended` is accepted too. The start of the status counts, so `completed (0.10.0)` is completed. The open phase is the one of the last `task_id` given to `agent` in the session, if it is not completed or on hold; else the first in progress, else the first not completed or on hold. More phases in progress are allowed: `check` gives a warning that names the one shown, not an error.

Optional, also in `plan/README.md`, a `## Decisions` (`## Decisioni`) table with a `Status` (`Stato`) column, where a replaced decision says `superseded by «Topic»` (`sostituita da «Tema»`) and keeps its row.

## The file of a phase

It contains: `# Title`, a `**Goal**: …` (`**Obiettivo**`) line, `## Backlog` with the `| # | Task | Priority |` table, `## Acceptance criteria` (`## Criteri di accettazione`) and `## Done` (`## Fatto`) as lists; a task is done when its id appears in bold under «Done» (`- **F0-01** …`).

`## Open findings` (`## Rilievi aperti`) is a list, with the priority (`P0`–`P3`) in the text; an item starts with its id in bold and has its state in the brackets when it is no longer open: `- **F4-R1** (P2, AISA): text`, `- **F4-R2** (P3, AISA, not_planned): text`. Without a state, an item that says «resolved» or «closed» («risolto», «chiuso») is completed. A completed, not planned or duplicate item stays in the plan; the panel shows it only if you choose its status in the filter.

Optional, under the goal, an `**Issue**: #12` line or one with the full address of the GitHub issue: the panel shows it as a link, built from the `origin` remote of the code repository without calling GitHub; `check` reports a value in another form.

`## Retrospective` (`## Retrospettiva`), in the template, says what to change in the way of working: «no change», a row in «Decisions» or a task of a future phase.

### Optional backlog columns

The `Status` (`Stato`) and `Department` (`Reparto`) columns are found by their header, in any position: the state is one of `to do`, `in progress`, `blocked`, `in review`, `done`, `cancelled` (`da fare`, `in corso`, `bloccata`, `in revisione`, `fatta`, `annullata`), the department one or more acronyms or agent ids separated by commas (`AISA, AIWDA-03`). With the column the panel shows its state; without it, «done» or «to do» from «Done». A backlog without them reads as before. Example: `| # | Task | Status | Department | Priority |`.

The `Depends on` (`Dipende da`) column contains task ids `FN-NN` separated by commas, also of other phases; `—` or an empty cell is none. A task in «Done» is the line that names it in bold (`**F3-02**`) or starts with `- F3-02:`; in a phase not completed with the `Status` column, a task done has evidence in its entry: a commit between backticks (`` `a1b2c3d` ``), a command between backticks with its outcome, or a file in `audit/<id>/evidence/`.

## State on GitHub

For a project registered with [`projects github`](github.md) the tasks are read from the private repository chosen for them (also the code's own, where milestones without a phase id and their issues are ignored), `plan/` keeps `README.md` and the phase files with goal and criteria. A task with its issue is read only from GitHub, and one without it from the backlog of the phase file, marked «Only in the file» in the panel. `check` reports the rows whose state differs from the issue's, and those already on GitHub that can be removed: no file is changed until you decide.

How milestones and issues are read:

- a milestone `FN — …` is a phase. Closed, it counts as `completed`; `on hold` comes from `plan/README.md`;
- an issue `FN-NN — …` with that milestone is a task. Closed, it counts as `done`; closed as not planned, as `cancelled`;
- the labels are `prio:` (exactly one of `P0`–`P3`), `rep:` (acronyms or agent ids) and `stato:` (only on open issues);
- the dependencies are the «blocked by» relations;
- a task done ends its description with the link to the evidence: a commit or a file of `audit/<id>/evidence/`.

Only issues of owners, members and collaborators are read. `check` reports a milestone or an issue without its id or in another phase's milestone (left out of the state), a missing or repeated `prio:`, an unknown `rep:` or `stato:`, a `stato:` on a closed issue and a task done without evidence while its milestone is open.

Without the token or the network, `plan/` is read with a notice. The issues without a milestone are read too, up to 2,000, for the state of the findings: a finding with its issue (its id at the start of the title, as `F4-R1 — …`, or cited in the finding) has the state of the issue, one without it that of its file.

## The audit files

An `audit/<folder>/<file>.json` file has `agent` (`agente`, e.g. `"AICA-02 · …"`, which gives the department) and a `findings` (`rilievi`, or `observations` in the design department's format) list of objects with `id`, `title`, `priority` and optional `status` and `note` (`titolo`, `priorita`, `stato`, `nota`). The status is one of four, the same as a GitHub issue and in English in both languages; date, phase, reason and who decided go in `note`:

| `status` | When |
|---|---|
| `open`, or no status | to do, to confirm, or fixed and not verified yet |
| `completed` | fixed and verified, with the evidence |
| `not_planned` | risk accepted, excluded or not applicable |
| `duplicate` | same problem as another finding; a copy with the same id in another file is history |

«Resolved» and «closed» («risolto», «chiuso») as written before count as `completed`; any other text counts as `open`. The panel opens on the open findings; the others are in the status filter.

## Format check

`check` checks, without models, the shape of the `plan/` and `audit/` files. It looks at the structure, not the content, and changes nothing.

```sh
aigentrica-mcp check [project folder]
```

It works in three ways: the `check` tool, which the model calls after writing in `plan/` or `audit/`; the panel, which shows errors and contradictions among the notices; the command, which prints `file:line: cause` and exits with 1 if it finds something, suited to automatic checks (CI). `check --hook` is the [check at the end of the answer](projects.md#check-at-the-end-of-the-answer), which blocks only on contradictions.

**Format errors**

- missing tables, sections or required fields; repeated ids; phase files that do not exist;
- a priority outside `P0`–`P3`, a state not in the list or an unknown department in the backlog;
- in `Depends on`, an id that is not a task of the plan, a task that depends on itself or a cycle;
- a decision `superseded by` a topic that is not in the «Decisions» table;
- a challenge without evidence, or decided without `decided_by`.

**Contradictions**, reported with both locations and without choosing which one holds:

- the same finding id in two files, with a different title, priority or status;
- a finding closed without evidence (the `evidence` field, `evidenza`), or with a challenge still open;
- a task whose `Status` says done but is not in «Done», or the other way round;
- a task in progress, in review or done whose dependencies are not done;
- in a phase not completed with the `Status` column, a task done without evidence;
- a `completed` phase with `P0` tasks that do not appear in «Done»;
- a `completed` phase without checks. `## Checks` (`## Verifiche`) needs at least one command between backticks with its outcome on the same line, for example `` - `npm run verify`: 120/120 ``. The headings `## Outcome`, `## Esito` and `## Verifica` count too;
- a `completed` phase whose «Retrospective» is there but empty.

**Warnings**, which do not change the exit code: more phases in progress; findings with a status not in the list; «Open findings» with items without an id; a cancelled dependency of a task not begun.

A completed phase keeps the outcome it had. The evidence is *declared*: `check` reads its form and cannot know whether the command really ran.

**Ready or waiting.** A task to do is *ready* when its dependencies are done, otherwise it is *waiting*. `check` lists them and the panel shows them in Plan, Backlog and Kanban.

**Challenges.** They live in the challenged finding: `challenges` (`contestazioni`) is a list of `{ by, evidence, status, decided_by, reason }`, with status `open`, `accepted` or `rejected` (`aperta`, `accolta`, `respinta`).

## What blocks and what advises

Each control says who enforces it and whether it is a technical block (also in the panel's System view):

| Control | Who enforces it | Kind |
|---|---|---|
| `check` in CI, when the `main` ruleset requires it | GitHub, through exit code 1 | technical block: it blocks the merge |
| Confirmation of push, merge, releases and deploys (`permissions.ask` written by `init`) | Claude Code; the user can change `.claude/settings.json` | revocable block: the client asks |
| Stop hook `check --hook` | Claude Code; it stops once, and does not block if it fails | strong advice: a reminder at the end of the answer |
| `check` by hand, the panel, the dependency and evidence rules outside CI | nobody: they report | advice |
| A question with `ask_user` | nobody: the model writes the text, which does not bind the operation | advice: not an approval |

---

The other reference pages are listed in the [README](../../../README.md#documentation).
