// F145-11: the end of a write on GitHub in words; the shapes of the operations are checked in mcp/src/writes.test.ts.
import assert from "node:assert/strict";
import { test } from "node:test";
import { it as texts } from "../texts/it.ts";
import type { Finding } from "../../../mcp/src/project.ts";
import { findingGap, findingOps, firstFree, gapOf, isFindingInFile, outcome, phaseOps, refusal, taskOps } from "./operation.ts";

test("a refused write gives the server's reason, or says that the session does not answer", () => {
  assert.deepEqual(refusal({ status: 409, json: null, text: "Token scaduto" }, texts), { text: "Token scaduto", detail: "", failed: true, server: true });
  assert.deepEqual(refusal({ status: 500, json: null, text: "" }, texts), { text: texts.noResponse, detail: "", failed: true, server: true });
  assert.deepEqual(refusal({ status: 0, json: null, text: "" }, texts), { text: texts.noResponse, detail: "", failed: true, server: false });
});

test("an approved write says how much was written and why it stopped", () => {
  const end = (failed?: { status: number; permissions: string | null; public?: true }) => outcome({ done: 2, total: 5, ...(failed ? { failed } : {}) }, texts);
  assert.deepEqual(outcome({ done: 5, total: 5 }, texts), { text: texts.gh.written(5, 5), detail: "", failed: false, server: false });
  assert.deepEqual(end({ status: 403, permissions: "issues=write" }), { text: texts.gh.failed(2, 5, 403), detail: texts.gh.permissions("issues=write"), failed: true, server: false });
  assert.deepEqual(end({ status: 422, permissions: null }), { text: texts.gh.failed(2, 5, 422), detail: "", failed: true, server: false });
  assert.equal(end({ status: 0, permissions: null }).text, texts.gh.noAnswer);
  assert.equal(end({ status: 0, permissions: null, public: true }).text, texts.gh.public, "a repository made public comes first");
});

test("F171: a phase brought to GitHub ends with its name and its file, and stops in a way that can be resumed", () => {
  const bring = { phase: "F4", file: "04-cart.md", left: 0 };
  const done = outcome({ done: 7, total: 7 }, texts, bring);
  assert.deepEqual(done, { text: texts.gh.phaseDone("F4", 7), note: texts.gh.rowsStay("plan/04-cart.md"), detail: "", failed: false, server: false });
  assert.equal(outcome({ done: 7, total: 7 }, texts, { ...bring, left: 30 }).text, texts.gh.written(7, 7), "with rows left the phase is not all on GitHub");
  const stopped = outcome({ done: 4, total: 7, failed: { status: 403, permissions: null, retryAfter: 60 } }, texts, bring);
  assert.deepEqual(stopped, { title: texts.gh.stoppedTitle, text: texts.gh.stopped(4, 7, 403), note: texts.gh.wait(60), detail: "", failed: true, server: false });
  assert.equal(outcome({ done: 4, total: 7, failed: { status: 0, permissions: null } }, texts, bring).text, texts.gh.noAnswerResume);
  assert.equal(outcome({ done: 0, total: 7, failed: { status: 0, permissions: null, public: true } }, texts, bring).title, undefined, "a public repository cannot be resumed");
});

test("F171: what is still to bring decides the note and the operations offered", () => {
  const missing = { tasks: 1, dependencies: 2 };
  assert.equal(gapOf({}, []), null);
  assert.deepEqual(gapOf({ missing }, [{ onlyInFile: true }, { onlyInFile: true }]), { whole: true, tasks: 1, dependencies: 2, total: 2 });
  assert.equal(gapOf({ missing }, [{ onlyInFile: true }, {}])!.whole, false);

  assert.deepEqual(phaseOps("github", { milestone: false, missing }, 1), ["O8", "O6"]);
  assert.deepEqual(phaseOps("github", { missing }, 1), ["O8", "O9", "O6"]);
  assert.deepEqual(phaseOps("github", { milestone: false }, 0), ["O7", "O6"], "nothing to bring: only its milestone");
  assert.deepEqual(phaseOps("github", {}, 3), ["O9", "O6"], "all on GitHub");
  assert.deepEqual(phaseOps("plan", {}, 3), ["O8", "O9", "O6"], "GitHub not read: the server says what is there");

  const row = { state: "todo", onlyInFile: true } as const;
  assert.deepEqual(taskOps("github", { state: "todo" }, {}), ["O2", "O3", "O4", "O5"]);
  assert.deepEqual(taskOps("github", { state: "done" }, {}), ["O5"]);
  assert.deepEqual(taskOps("github", row, { missing }), ["O1"]);
  assert.deepEqual(taskOps("github", row, { milestone: false, missing }), ["O8"], "no milestone to put the issue in");
  assert.deepEqual(taskOps("github", { ...row, state: "done" }, { missing }), []);
  assert.deepEqual(taskOps("github", row, {}), [], "a completed phase is not offered");
  assert.deepEqual(taskOps("plan", { state: "todo" }, {}), ["O1"]);
});

test("F172: a write on findings ends with their words, and only bringing them can be resumed", () => {
  const { findings } = texts.gh;
  const failed = { status: 403, permissions: null };
  const closed = { text: findings.closed("F1-R1", texts.findingStates.not_planned), note: findings.fileSays(texts.findingStates.open) };
  assert.deepEqual(outcome({ done: 1, total: 1 }, texts, closed), { ...closed, detail: "", failed: false, server: false });
  assert.deepEqual(outcome({ done: 0, total: 1, failed }, texts, closed), { text: texts.gh.failed(0, 1, 403), detail: "", failed: true, server: false });
  const brought = { text: findings.done(3, "F1"), note: findings.stay, resume: true as const };
  assert.deepEqual(outcome({ done: 5, total: 5 }, texts, brought), { text: brought.text, note: brought.note, detail: "", failed: false, server: false });
  const stopped = outcome({ done: 2, total: 5, failed }, texts, brought);
  assert.deepEqual([stopped.title, stopped.text], [texts.gh.stoppedTitle, texts.gh.stopped(2, 5, 403)]);
});

test("F172: a finding has one action, by its issue; without GitHub read whole, an id or one issue of its own, none", () => {
  const github = { kind: "github", findingsNotice: null } as const;
  const onGitHub = { number: 7, url: "https://github.com/owner/state/issues/7" };
  const open = { id: "F1-R1", state: "open", priority: "P1" } as const;
  assert.deepEqual(findingOps(github, open), ["O10"]);
  assert.deepEqual(findingOps(github, { ...open, onGitHub }), ["O11"]);
  assert.deepEqual(findingOps(github, { ...open, state: "duplicate", onGitHub }), ["O12"]);
  assert.deepEqual(findingOps(github, { ...open, state: "completed" }), [], "closed in the file, no issue: nothing to do");
  assert.deepEqual(findingOps(github, { ...open, id: "" }), []);
  assert.deepEqual(findingOps(github, { ...open, priority: "" }), [], "the server refuses it: the inspector says why");
  assert.deepEqual(findingOps(github, { ...open, priority: "", onGitHub }), ["O11"]);
  assert.deepEqual(findingOps(github, { ...open, unmatched: "repeated" }), []);
  for (const source of [null, undefined, { kind: "plan", findingsNotice: null } as const, { kind: "github", findingsNotice: "why" } as const]) {
    assert.deepEqual(findingOps(source, { ...open, onGitHub }), []);
    assert.equal(isFindingInFile(source, open), false);
  }
});

test("F172: the note counts the open findings only in the file, and apart those an approval can bring", () => {
  const github = { kind: "github", findingsNotice: null } as const;
  const make = (over: Partial<Finding>) => ({ id: "F1-R1", title: "x", priority: "P1", state: "open", source: "F1", ...over }) as Finding;
  const onGitHub = { number: 7, url: "" };
  const list = [make({}), make({ id: "" }), make({ priority: null as never }), make({ unmatched: "cites" }), make({ onGitHub }), make({ state: "completed" })];
  assert.deepEqual(findingGap(github, list), { inFile: 4, bring: 1 });
  assert.deepEqual(findingGap({ kind: "plan", findingsNotice: null }, list), { inFile: 0, bring: 0 });
});

test("F172: the first free id of a phase comes after the highest, and never from another phase", () => {
  const ids = (...all: string[]) => all.map((id) => ({ id }));
  assert.equal(firstFree("F1", []), "F1-R1");
  assert.equal(firstFree("F1", ids("F1-R1", "F1-R4", "F12-R9", "F1-UX-07", "")), "F1-R5");
});
