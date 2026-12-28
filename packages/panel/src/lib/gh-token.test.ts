// F147-03: the texts of «Save token» that depend on what the server answered (#39, #41).
import assert from "node:assert/strict";
import { test } from "node:test";
import { en } from "../texts/en.ts";
import { it } from "../texts/it.ts";

test("#41: state and code in the same repository are named once", () => {
  for (const { ghToken: g } of [en, it]) {
    assert.equal(g.pick(["o/r", "o/r"]), g.pick(["o/r"]));
    assert.ok(!g.pick(["o/r", "o/r"]).includes("o/r and o/r") && !g.pick(["o/r", "o/r"]).includes("o/r e o/r"));
    assert.match(g.pick(["o/s", "o/c"]), /o\/s (and|e) o\/c/);
    assert.equal(g.on("o/r", "o/r").split("o/r").length, 2);
  }
});

test("#39: «Token saved» introduces only the lists that follow", () => {
  for (const { ghToken: g } of [en, it]) {
    const bare = g.savedText("1 Jan", false, false);
    assert.ok(bare.endsWith("1 Jan."), bare);
    assert.notEqual(g.savedText("1 Jan", true, false), g.savedText("1 Jan", false, true));
    assert.ok(g.savedText("1 Jan", true, true).length > g.savedText("1 Jan", true, false).length);
  }
});

test("F166-07: a token names its owner or is the common one; the repositories to select are all those of the owner's projects", () => {
  assert.deepEqual([it.ghToken.name("github", "acme"), it.ghToken.inText(it.ghToken.name("github.write", null))], ["Token di lettura di acme", "il token di scrittura comune"]);
  assert.deepEqual([en.ghToken.inText(en.ghToken.name("github", "acme")), en.ghToken.inText(en.ghToken.name("github.write", null))], ["acme's read token", "the common write token"]);
  for (const { ghToken: g } of [en, it]) assert.match(g.pick(["o/a", "o/b", "o/a", "o/c"]), /: o\/a, o\/b (and|e) o\/c\.$/);
});

test("F170: one repository is named once, whatever its case; two, the destination first; one issue left reads in the singular", () => {
  for (const { ghToken: g } of [en, it]) {
    for (const text of [g.repos("o/r", "O/R"), g.linked("o/r", "O/R")]) assert.equal(text.toLowerCase().split("o/r").length, 2, text);
    assert.ok(g.repos("o/state", "o/code").indexOf("o/state") < g.repos("o/state", "o/code").indexOf("o/code"));
    assert.match(g.linkConfirm("shop", "o/r"), /shop.*`o\/r`/);
    assert.notEqual(g.left(1, "o/r").replace(/^\S+/, ""), g.left(2, "o/r").replace(/^\S+/, ""));
  }
});
