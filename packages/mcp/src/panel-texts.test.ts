// The package's texts in the panel (F167-11): the changelog in the page's language, an agent's instructions in the one of
// its project. On a temporary home: no test touches the real ~/.aigentrica.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { loadCatalog } from "./catalog.ts";
import { agentView, changelogView, releases, type AgentView, type Release } from "./panel-texts.ts";
import { setProjectLang, addProject, readRegistry } from "./projects.ts";
import { agentText, VERSION } from "./prompt.ts";
import { setLang } from "./texts/index.ts";

const temp = realpathSync.native(mkdtempSync(join(tmpdir(), "aigentrica-panel-texts-")));
after(() => {
  setLang("it");
  rmSync(temp, { recursive: true, force: true });
});

test("the changelog: every version with its date, the installed one first, in the language asked or the panel's", () => {
  setLang("en");
  const read = (wanted: string | null) => changelogView(wanted).result as Release[];
  const [it, en] = [read("it"), read("en")];
  assert.equal(it[0]!.version, VERSION);
  assert.deepEqual(it.map((r) => [r.version, r.date]), en.map((r) => [r.version, r.date]));
  assert.equal(it.length, readFileSync(join(import.meta.dirname, "..", "CHANGELOG.it.md"), "utf8").match(/^## /gm)!.length, "no version is lost");
  assert.match(it[0]!.text, /^### (Nuovo|Cambiato|Corretto|Incompatibile)\n/);
  for (const wanted of [null, "fr", "../it"]) assert.deepEqual(read(wanted), en, `${wanted}: the panel's language`);
  assert.equal(changelogView("it", [join(temp, "nowhere")]).status, 404, "a package without the file says so");
  assert.deepEqual(releases("# Title\n\nintro\n\n## 1.0.0 — 2026-01-02\n\n### Added\n- a\n\n## not a version\n\n- b\n"), [{ version: "1.0.0", date: "2026-01-02", text: "### Added\n- a" }]);
});

test("an agent's instructions are those of the installed catalogue: role and rules word for word in the text the model receives, with its cards", () => {
  for (const lang of ["it", "en"] as const) {
    setLang(lang);
    for (const department of loadCatalog(lang)) {
      for (const agent of department.agents) {
        const { status, result } = agentView(temp, agent.id, null);
        assert.equal(status, 200);
        const shown = result as AgentView;
        const text = agentText({ department, agent });
        assert.equal(shown.lang, lang);
        assert.ok(shown.role.length > 200 && text.includes(shown.role), `${agent.id} ${lang}: role`);
        assert.ok(shown.rules.length > 200 && text.includes(shown.rules), `${agent.id} ${lang}: rules`);
        for (const card of shown.cards) {
          assert.ok(text.includes(`- ${card.id}`) && text.includes(card.title), `${agent.id} ${lang}: ${card.id}`);
          assert.match(card.verified, /^\d{4}-\d{2}-\d{2}$/);
          assert.ok(card.source !== "" && (card.url === null || card.url.startsWith("https://")), `${card.id}: source`);
        }
      }
    }
  }
});

test("an agent that is not in the catalogue is not found, and the language is the project's", () => {
  setLang("it");
  for (const id of [null, "", "AISA-99", "../AISA-02", "AISA-02/..", "agents/ai_software_agency/it/02.md", "__proto__"]) assert.equal(agentView(temp, id, null).status, 404, String(id));
  assert.equal(agentView(temp, "AISA-02", "0123456789ab").status, 404, "an unknown project");
  const home = join(temp, "home");
  const root = join(temp, "shop");
  mkdirSync(home);
  mkdirSync(join(home, ".aigentrica"), { mode: 0o700 });
  mkdirSync(root);
  writeFileSync(join(home, ".aigentrica", "config.json"), `${JSON.stringify({ version: 1, lang: "it" })}\n`);
  addProject(root, "shop", home);
  const read = readRegistry(home);
  const { id } = ("projects" in read ? read.projects : [])[0]!;
  assert.equal((agentView(home, "AISA-02", id).result as AgentView).lang, "it", "the common one");
  setProjectLang(home, id, "en");
  const shown = agentView(home, "aisa-02", id).result as AgentView;
  assert.equal(shown.lang, "en", "the project's own, with the panel in Italian");
  assert.ok(agentText({ department: loadCatalog("en").find((d) => d.code === "AISA")!, agent: loadCatalog("en").find((d) => d.code === "AISA")!.agents[1]! }).includes(shown.role));
});
