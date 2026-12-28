// F166-05: one GitHub token per owner, requirements K1–K8 and PRIV-166-02..04 of the phase. A fake keychain and a fake
// GitHub that records which token reached which repository: no test touches the real keychain or the network.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { keychain, runToken, saveToken, slotOf, tokenFor, type Account, type Exec, type Keychain } from "./credentials.ts";
import { githubChecks } from "./doctor.ts";
import { resolveState } from "./github.ts";
import { projectKey } from "./history.ts";
import { resolveProject } from "./panel-api.ts";
import { linkGitHub, runProjects, updateRegistry } from "./projects.ts";
import { T } from "./texts/index.ts";
import { approve, prepare, tokenRemove, tokenSave, tokenStatus, type WriteContext } from "./writes.ts";

const temp = realpathSync.native(mkdtempSync(join(tmpdir(), "aigentrica-owner-tokens-")));
after(() => rmSync(temp, { recursive: true, force: true }));
const secret = (name: string) => `github_pat_sentinel_${name}_${"x".repeat(40)}`;
const COMMON = secret("common");
const ACME = secret("acme");
const BETA = secret("beta");
const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

/** A home with one project per entry of `repos`, each with F1 open in plan/. */
function place(name: string, repos: Record<string, { state: string; code: string }>) {
  const home = join(temp, name);
  const projects = Object.entries(repos).map(([id, github]) => {
    const root = join(home, "projects", id);
    mkdirSync(join(root, "plan"), { recursive: true });
    writeFileSync(join(root, "plan", "README.md"), "# Plan\n\n## Fasi\n\n| Fase | File | Contenuto | Stato |\n|---|---|---|---|\n| F1 | [01-uno.md](01-uno.md) | Uno | in corso |\n");
    writeFileSync(join(root, "plan", "01-uno.md"), "# F1 — Uno\n\n**Obiettivo**: the goal.\n");
    return { id: projectKey(root), name: id, root, addedAt: "2026-12-26T10:00:00Z", github };
  });
  updateRegistry(() => projects, home);
  const by = (id: string) => projects.find((p) => p.name === id)!;
  return { home, root: (id: string) => by(id).root, id: (id: string) => by(id).id };
}
const TWO = { a: { state: "Acme/a-state", code: "acme/a" }, b: { state: "beta/b-state", code: "beta/b" } };

/** A keychain in memory; `broken` items are there but cannot be read. */
function fakeChain(values: Partial<Record<Account, string>>, broken: Account[] = []) {
  const items = new Map(Object.entries(values) as [Account, string][]);
  const reads: Account[] = [];
  const chain: Keychain = {
    asks: true,
    save: async (account, value) => (items.set(account, value), true),
    remove: async (account) => items.delete(account),
    has: async (account) => items.has(account),
    missing: async (account) => !items.has(account),
    read: async (account) => (reads.push(account), broken.includes(account) ? undefined : items.get(account)),
  };
  return { chain, items, reads };
}

/** Answers as a private empty repository, or with `status`; records «owner token» and every method. */
function fakeGitHub(status = 200) {
  const sent: { owner: string; token: string; method: string }[] = [];
  const get = (async (url: string, init?: RequestInit) => {
    const path = String(url).replace("https://api.github.com/repos/", "");
    // GraphQL has one address: whose repository it asks for is in the variables (F172).
    const asked = path.endsWith("/graphql") ? String((JSON.parse(String(init?.body)) as { variables: { owner: string } }).variables.owner) : path.split("/")[0]!;
    sent.push({ owner: asked.toLowerCase(), token: String((init?.headers as Record<string, string>).Authorization).replace("Bearer ", ""), method: init?.method ?? "GET" });
    return new Response(JSON.stringify(/^[^/]+\/[^/?]+$/.test(path) ? { private: true } : path.includes("/actions/") ? { workflow_runs: [] } : []), { status });
  }) as unknown as typeof fetch;
  return { get, sent };
}
const pairs = (sent: { owner: string; token: string }[]) => [...new Set(sent.map((s) => `${s.owner} ${s.token}`))].sort();

async function capture(args: string[], deps: Omit<NonNullable<Parameters<typeof runToken>[1]>, "out" | "err">) {
  let out = "";
  let err = "";
  const code = await runToken(args, { ...deps, out: (t) => (out += `${t}\n`), err: (t) => (err += `${t}\n`) });
  return { code, out, err };
}

test("K1, S2: the owner makes the item only in the shape of a GitHub name, in lower case; anything else never reaches the keychain", async () => {
  assert.deepEqual(["write", "expires", "Acme-Co"].map((o) => [slotOf("github", o), slotOf("github.write", o)]), [
    ["github:write", "github.write:write"],
    ["github:expires", "github.write:expires"],
    ["github:acme-co", "github.write:acme-co"],
  ]);
  assert.equal(slotOf("github"), "github");
  const { home } = place("k1", TWO);
  let calls = 0;
  const run: Exec = async () => (calls++, { code: 44, stdout: "" });
  for (const owner of ["", " ", "a b", "acme\n", "acme\ndelete-generic-password", "-acme", "a/b", "a.expires", 'a"', "é", "a".repeat(40)]) {
    assert.throws(() => slotOf("github", owner), TypeError, JSON.stringify(owner));
    for (const args of [["set", "github", `--owner=${owner}`, "--expires", inDays(30)], ["remove", "github", `--owner=${owner}`]]) {
      const r = await capture(args, { chain: keychain("darwin", run), home, input: async () => assert.fail("the token is never asked for") });
      assert.deepEqual([r.code, r.err.trim()], [2, T.token.ownerInvalid], JSON.stringify(args));
    }
  }
  assert.equal(calls, 0);
});

test("K6 on macOS: an owner's write token has no trusted application, its expiry and the read token are saved as before", async () => {
  const items = new Map<string, string>();
  const inputs: string[] = [];
  const run: Exec = async (_file, args, input) => {
    if (args[0] === "-i") {
      inputs.push(input);
      const [, account, hex] = /-a (\S+) (?:-T "" )?-X ([0-9a-f]+)\n$/.exec(input)!;
      return (items.set(account!, Buffer.from(hex!, "hex").toString()), { code: 0, stdout: "" });
    }
    const account = args[args.indexOf("-a") + 1]!;
    assert.ok(!(args.includes("-w") && account === "github.write:acme"), "the write token is never read back");
    return items.has(account) ? { code: 0, stdout: `${items.get(account)}\n` } : { code: 44, stdout: "" };
  };
  const chain = keychain("darwin", run)!;
  assert.equal(await chain.missing("github:acme"), true);
  assert.equal(await saveToken(chain, slotOf("github.write", "acme"), ACME, inDays(30)), "saved");
  assert.equal(await saveToken(chain, slotOf("github", "acme"), ACME, inDays(30)), "saved");
  assert.deepEqual(inputs.map((i) => [/-a (\S+)/.exec(i)![1], i.includes('-T ""')]), [
    ["github.write:acme", true],
    ["github.write:acme.expires", false],
    ["github:acme", false],
    ["github:acme.expires", false],
  ]);
  assert.equal(await chain.missing("github:acme"), false);
  // A keychain that fails does not say the item is missing: the common token must not take its place (K3).
  assert.equal(await keychain("darwin", async () => ({ code: -1, stdout: "" }))!.missing("github:acme"), false);
  assert.equal(await keychain("linux", async () => ({ code: 1, stdout: "" }), () => true)!.missing("github:acme"), true);
  assert.equal(await keychain("linux", async () => ({ code: -1, stdout: "" }), () => true)!.missing("github:acme"), false);
});

test("Two projects of two owners each read with their own token; without their own, the common one (K2, K8)", async () => {
  const p = place("two", TWO);
  const { chain } = fakeChain({ github: COMMON, "github:acme": ACME, "github:beta": BETA });
  for (const [id, expected] of [["a", `acme ${ACME}`], ["b", `beta ${BETA}`]] as const) {
    const github = fakeGitHub();
    assert.equal((await resolveState(p.root(id), { home: p.home, chain, get: github.get })).source, "github");
    assert.deepEqual(pairs(github.sent), [expected]);
  }
  const github = fakeGitHub();
  const common = fakeChain({ github: COMMON, "github.expires": inDays(30), "github:acme": ACME }).chain;
  assert.equal((await resolveState(p.root("b"), { home: p.home, chain: common, get: github.get })).source, "github");
  assert.deepEqual(pairs(github.sent), [`beta ${COMMON}`]);
});

test("K3, S3: an owner's token missing, expired, unreadable or not a token: plan/, no request and no other token; refused by GitHub: no second try", async () => {
  const p = place("k3", TWO);
  const cases: [string, ReturnType<typeof fakeChain>, string][] = [
    ["missing, with another owner's", fakeChain({ "github:beta": BETA }), T.github.noToken("acme")],
    ["expired", fakeChain({ github: COMMON, "github:acme": ACME, "github:acme.expires": inDays(-1), "github:beta": BETA }), T.github.ownUnusable("acme")],
    ["unreadable", fakeChain({ github: COMMON, "github:acme": ACME }, ["github:acme"]), T.github.ownUnusable("acme")],
    ["not a token", fakeChain({ github: COMMON, "github:acme": "something else" }), T.github.ownUnusable("acme")],
  ];
  for (const [name, { chain, reads }, notice] of cases) {
    const github = fakeGitHub();
    const state = await resolveState(p.root("a"), { home: p.home, chain, get: github.get });
    assert.deepEqual([state.source, state.notice, github.sent], ["plan", notice, []], name);
    const checks = await githubChecks(p.root("a"), p.home, { chain, get: github.get });
    assert.deepEqual([checks.map((c) => c.level), github.sent], [["ok", "warn"], []], name);
    assert.match(checks[1]!.fix!, /token set github --owner acme /, name);
    assert.ok(!reads.includes("github:beta"), name);
    if (name !== "missing, with another owner's") assert.ok(!reads.includes("github"), name);
    // PRIV-166-02: what the model reads names no other owner.
    assert.doesNotMatch(`${state.notice} ${JSON.stringify(checks)}`, /beta/i, name);
  }
  const refused = fakeGitHub(401);
  const state = await resolveState(p.root("a"), { home: p.home, chain: fakeChain({ github: COMMON, "github:acme": ACME }).chain, get: refused.get });
  assert.deepEqual([state.source, state.notice, pairs(refused.sent)], ["plan", T.github.unavailable.invalid, [`acme ${ACME}`]]);
});

test("K2: doctor and the page take the expiry from the item of the token they use", async () => {
  const p = place("k2", TWO);
  const { chain } = fakeChain({ github: COMMON, "github.expires": inDays(2), "github:acme": ACME, "github:acme.expires": inDays(60), "github.write": COMMON, "github.write.expires": inDays(3) });
  const g = T.doctor.github;
  const own = await githubChecks(p.root("a"), p.home, { chain, get: fakeGitHub().get });
  assert.ok(own.some((c) => c.text === g.tokenOk(inDays(60))), JSON.stringify(own));
  assert.ok(own.some((c) => c.text === g.writeExpiring(inDays(3), 3) && c.fix === g.fixWrite()), "the common write token, renewed without --owner");
  const common = await githubChecks(p.root("b"), p.home, { chain, get: fakeGitHub().get });
  assert.ok(common.some((c) => c.level === "warn" && c.text === g.expiring(inDays(2), 2) && !c.fix!.includes("--owner")), JSON.stringify(common));
  const ctx: WriteContext = { home: p.home, chain, resolve: (id) => resolveProject(p.home, id) };
  const a = await tokenStatus(ctx, p.id("a"));
  assert.deepEqual([a.owner, a.tools.github, a.tools["github.write"]], ["acme", { present: true, expires: inDays(60), expired: false, own: true }, { present: true, expires: inDays(3), expired: false, own: false }]);
  assert.deepEqual((await tokenStatus(ctx, p.id("b"))).tools.github, { present: true, expires: inDays(2), expired: false, own: false });
});

test("F166-07: the page gets each owner's projects and tokens, the common ones apart, and which have expired", async () => {
  const p = place("list", { ...TWO, c: { state: "acme/c-state", code: "acme/c" } });
  const { chain } = fakeChain({ github: COMMON, "github.expires": inDays(9), "github:acme": ACME, "github:acme.expires": inDays(-1), "github.write:beta": BETA, "github.write:beta.expires": inDays(5) });
  const status = await tokenStatus({ home: p.home, chain, resolve: (id) => resolveProject(p.home, id) }, p.id("a"));
  const none = { present: false, expires: null, expired: false, own: false };
  const common = { github: { present: true, expires: inDays(9), expired: false, own: false }, "github.write": none };
  assert.deepEqual(status.common, common);
  assert.deepEqual(status.owners, [
    { owner: "acme", projects: [{ id: p.id("a"), name: "a", ...TWO.a }, { id: p.id("c"), name: "c", state: "acme/c-state", code: "acme/c" }], tools: { github: { present: true, expires: inDays(-1), expired: true, own: true }, "github.write": none } },
    { owner: "beta", projects: [{ id: p.id("b"), name: "b", ...TWO.b }], tools: { github: common.github, "github.write": { present: true, expires: inDays(5), expired: false, own: true } } },
  ]);
  assert.deepEqual(status.tools, status.owners[0]!.tools);
});

test("F166-07: a read token GitHub does not accept is marked for the page's row; one merely without permission is not", async () => {
  const p = place("refused", TWO);
  const { chain } = fakeChain({ "github:acme": ACME, "github:acme.expires": inDays(30) });
  const refused = async (status: number) => (await githubChecks(p.root("a"), p.home, { chain, get: fakeGitHub(status).get })).some((c) => c.refused);
  assert.deepEqual([await refused(401), await refused(403)], [true, false]);
});

test("K4: a registry with the two repositories of different owners: no request anywhere, and the project is to be linked again", async () => {
  const p = place("k4", { a: { state: "acme/state", code: "beta/code" } });
  const { chain, items, reads } = fakeChain({ github: COMMON, "github:acme": ACME, "github:beta": BETA, "github.write": COMMON, "github.write.expires": inDays(30) });
  const github = fakeGitHub();
  const said = T.github.twoOwners("acme/state", "beta/code");
  const ctx: WriteContext = { home: p.home, chain, get: github.get, resolve: (id) => resolveProject(p.home, id) };
  assert.equal((await resolveState(p.root("a"), { home: p.home, chain, get: github.get })).notice, said);
  assert.deepEqual((await githubChecks(p.root("a"), p.home, { chain, get: github.get })).map((c) => c.text), [said]);
  assert.deepEqual(await prepare(ctx, p.id("a"), { op: "O6" }), { status: 409, text: said });
  assert.deepEqual((await tokenSave(ctx, { project: p.id("a"), tool: "github", token: ACME, expires: inDays(30), replace: true })).result, { ok: false, reason: "otherOwner" });
  assert.equal(items.get("github"), COMMON);
  assert.equal((await capture(["set", "github", "--expires", inDays(30)], { chain, home: p.home, get: github.get, input: async () => COMMON })).code, 0);
  assert.deepEqual(github.sent, []);
  assert.deepEqual(reads.filter((r) => r === "github:acme" || r === "github:beta"), []);
});

test("K5: a token is checked only on its owner's repositories, the common one only where no owner's token is", async () => {
  const p = place("k5", TWO);
  const { chain, items } = fakeChain({});
  const set = async (token: string, ...owner: string[]) => {
    const github = fakeGitHub();
    const r = await capture(["set", "github", ...owner, "--expires", inDays(30)], { chain, home: p.home, get: github.get, input: async () => token });
    assert.equal(r.code, 0, r.err);
    return { sent: pairs(github.sent), out: r.out };
  };
  assert.deepEqual((await set(COMMON)).sent, [`acme ${COMMON}`, `beta ${COMMON}`], "K8: one token, as before F166");
  assert.deepEqual((await set(ACME, "--owner", "ACME")).sent, [`acme ${ACME}`]);
  assert.equal(items.get("github:acme"), ACME);
  assert.equal(items.get("github"), COMMON, "S5: the common token stays as it is");
  assert.deepEqual((await set(COMMON)).sent, [`beta ${COMMON}`]);
  await set(BETA, "--owner", "beta");
  const unused = await set(COMMON);
  assert.deepEqual(unused.sent, []);
  assert.ok(unused.out.includes(T.token.unused));
  // The page saves for the project's owner and checks only there.
  const github = fakeGitHub();
  const ctx: WriteContext = { home: p.home, chain, get: github.get, resolve: (id) => resolveProject(p.home, id) };
  assert.equal((await tokenSave(ctx, { project: p.id("a"), owner: "acme", tool: "github", token: ACME, expires: inDays(40), replace: true })).status, 200);
  assert.deepEqual([pairs(github.sent), items.get("github:acme.expires"), items.get("github:beta.expires")], [[`acme ${ACME}`], inDays(40), inDays(30)]);
});

test("VEGA-166-01: the page saves a token only for the owner it showed; a registry changed meanwhile saves nothing and asks GitHub nothing", async () => {
  const p = place("owner-changed", TWO);
  const { chain, items } = fakeChain({});
  const github = fakeGitHub();
  const ctx: WriteContext = { home: p.home, chain, get: github.get, resolve: (id) => resolveProject(p.home, id) };
  const save = (owner?: unknown) => tokenSave(ctx, { project: p.id("a"), owner, tool: "github", token: ACME, expires: inDays(30), replace: true });
  const refused = { status: 409, result: { ok: false, reason: "ownerChanged" } };
  linkGitHub(p.home, "a", { state: "gamma/state", code: "gamma/code" });
  assert.deepEqual(await save("acme"), refused, "linked to another owner");
  linkGitHub(p.home, "a", undefined);
  assert.deepEqual(await save("acme"), refused, "unlinked: not the common token");
  linkGitHub(p.home, "a", TWO.a);
  for (const owner of [null, undefined, "beta"]) assert.deepEqual(await save(owner), refused, String(owner));
  assert.deepEqual([[...items.keys()], github.sent], [[], []]);
  assert.equal((await save("acme")).status, 200);
  assert.deepEqual([[...items.keys()], pairs(github.sent)], [["github:acme", "github:acme.expires"], [`acme ${ACME}`]]);
});

test("K7, K8: token --owner saves only for an owner in the registry, asked before the token; removes and lists by owner", async () => {
  const p = place("k7", TWO);
  const { chain, items } = fakeChain({ github: COMMON, "github.expires": inDays(30), "github:gone": BETA, "github:gone.expires": inDays(30), "github:acme": ACME, "github:acme.expires": inDays(3) });
  const deps = { chain, home: p.home, get: fakeGitHub().get, input: async () => assert.fail("the token is never asked for") };
  const unknown = await capture(["set", "github", "--owner", "gone", "--expires", inDays(30)], deps);
  assert.deepEqual([unknown.code, unknown.err.trim()], [1, T.token.ownerUnknown("gone")]);
  assert.equal((await capture(["status", "--owner", "acme"], deps)).code, 2);

  const status = await capture(["status"], deps);
  assert.ok(status.out.includes(`github: ${T.token.present}`) && status.out.includes(`github.write: ${T.token.absent}`));
  assert.ok(status.out.includes(`github --owner acme: ${T.token.present}`) && /token set github --owner acme --expires/.test(status.out));
  assert.doesNotMatch(status.out, /beta|gone|github\.write --owner/, "only the owners' tokens that are there, of the registry's owners");
  const unreadable = await capture(["status"], { ...deps, chain: fakeChain({ "github:acme": "not a token", "github:beta": BETA }, ["github:beta"]).chain });
  for (const owner of ["acme", "beta"]) assert.ok(unreadable.out.includes(`github --owner ${owner}: ${T.token.unreadable}`), owner);

  assert.equal((await capture(["remove", "github", "--owner", "Gone"], deps)).code, 0);
  assert.equal((await capture(["remove", "github", "--owner", "beta"], deps)).code, 1, "not there: the common one is not touched");
  assert.deepEqual([...items.keys()].sort(), ["github", "github.expires", "github:acme", "github:acme.expires"]);
  const ctx: WriteContext = { home: p.home, chain, resolve: () => null };
  assert.equal((await tokenRemove(ctx, { tool: "github", owner: "a b" })).status, 400);
  assert.equal((await tokenRemove(ctx, { tool: "github", owner: "acme" })).status, 200);
  assert.deepEqual([...items.keys()].sort(), ["github", "github.expires"]);
});

test("K6: an approval shows owner and token, reads that one item once, and lapses if the token changes", async () => {
  const p = place("k6", TWO);
  const { chain, items, reads } = fakeChain({ github: COMMON, "github.write": COMMON, "github.write.expires": inDays(30) });
  const github = fakeGitHub();
  const ctx: WriteContext = { home: p.home, chain, get: github.get, resolve: (id) => resolveProject(p.home, id) };
  const ready = async () => (await prepare(ctx, p.id("a"), { op: "O6" })).result!;
  const secrets = () => reads.filter((r) => r === "github.write" || r === "github.write:acme");
  const written = () => github.sent.filter((s) => s.method !== "GET");

  const common = await ready();
  assert.deepEqual([common.owner, common.ownToken], ["acme", false]);
  items.set("github.write:acme", ACME);
  items.set("github.write:acme.expires", inDays(20));
  assert.deepEqual(await approve(ctx, p.id("a"), common.approval, common.fingerprint), { status: 409, text: T.writes.tokenChanged });
  const own = await ready();
  assert.equal(own.ownToken, true);
  assert.notEqual(own.fingerprint, common.fingerprint);
  items.set("github.write:acme.expires", inDays(25));
  assert.deepEqual(await approve(ctx, p.id("a"), own.approval, own.fingerprint), { status: 409, text: T.writes.tokenChanged });
  assert.deepEqual([secrets(), written()], [[], []]);

  const good = await ready();
  assert.equal((await approve(ctx, p.id("a"), good.approval, good.fingerprint)).status, 200);
  assert.deepEqual(secrets(), ["github.write:acme"], "one read, of the approved item");
  assert.ok(written().length > 0 && written().every((s) => s.token === ACME && s.owner === "acme"));

  // K3 for the writes: the owner's expired, the common one good: nothing is written.
  items.set("github.write:acme.expires", inDays(-1));
  assert.deepEqual(await prepare(ctx, p.id("a"), { op: "O6" }), { status: 422, text: T.writes.writeExpired(inDays(-1), "acme") });
  items.delete("github.write");
  assert.deepEqual(await prepare(ctx, p.id("b"), { op: "O6" }), { status: 422, text: T.writes.noWriteToken("beta") });
});

test("S8: the last project of an owner says which of its tokens stay, and deletes none", async () => {
  const p = place("s8", { ...TWO, a2: { state: "acme/a2-state", code: "acme/a2" } });
  const { chain, items } = fakeChain({ github: COMMON, "github:acme": ACME, "github:beta": BETA, "github.write:beta": BETA });
  const run = async (...args: string[]) => {
    const write = process.stdout.write.bind(process.stdout);
    let out = "";
    process.stdout.write = ((chunk: string) => ((out += chunk), true)) as typeof process.stdout.write;
    try {
      assert.equal(await runProjects(args, p.home, temp, chain), 0);
    } finally {
      process.stdout.write = write;
    }
    return out;
  };
  const READ = "aigentrica-mcp token remove github --owner";
  assert.doesNotMatch(await run("github", "a", "--remove"), /token remove/, "a2 still uses them");
  assert.ok((await run("remove", "a2")).includes(T.projects.tokensLeft("acme", `${READ} acme`)));
  // Changing owner is the same as leaving the one before.
  assert.ok((await run("github", "b", "--state", "acme/b-state", "--code", "acme/b")).includes(T.projects.tokensLeft("beta", `${READ} beta; aigentrica-mcp token remove github.write --owner beta`)));
  assert.equal(items.size, 4);
});

test("PRIV-166-03, 04: no token and no list of the owners with one is written on disk, or comes back in an answer", async () => {
  const p = place("priv", TWO);
  const { chain } = fakeChain({ github: COMMON });
  const ctx: WriteContext = { home: p.home, chain, get: fakeGitHub().get, resolve: (id) => resolveProject(p.home, id) };
  const files = () => readdirSync(p.home, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => [e.name, readFileSync(join(e.parentPath, e.name), "utf8")]);
  const before = files();
  const answers = [
    await capture(["set", "github", "--owner", "acme", "--expires", inDays(30)], { ...ctx, input: async () => ACME }),
    await capture(["status"], ctx),
    await tokenSave(ctx, { project: p.id("b"), owner: "beta", tool: "github", token: BETA, expires: inDays(30) }),
    await tokenStatus(ctx, p.id("b")),
    await resolveState(p.root("a"), ctx),
    await githubChecks(p.root("a"), p.home, ctx),
  ];
  assert.deepEqual(files(), before);
  assert.doesNotMatch(JSON.stringify(answers), /sentinel/);
});

test("K2 in the sources: only credentials.ts reads a token, but for the one read of an approved write", async () => {
  const sources = readdirSync(import.meta.dirname).filter((name) => name.endsWith(".ts") && !name.endsWith(".test.ts"));
  const reading = sources.flatMap((name) => [...readFileSync(join(import.meta.dirname, name), "utf8").matchAll(/chain!?\??\.read\([^)]*\)/g)].map((m) => `${name}: ${m[0]}`)).filter((line) => !line.startsWith("credentials.ts"));
  assert.deepEqual(reading, ["writes.ts: chain!.read(writer.slot, WRITE_READ_MS)"]);
  // The common token by name, without asking whose project it is, only inside credentials.ts.
  assert.deepEqual(sources.filter((name) => name !== "credentials.ts" && /import \{[^}]*\btoken\b[^}]*\} from "\.\/credentials\.ts"/.test(readFileSync(join(import.meta.dirname, name), "utf8"))), []);
  assert.equal(await tokenFor(fakeChain({}).chain, "acme"), "none");
});
