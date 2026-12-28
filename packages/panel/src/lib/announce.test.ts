import assert from "node:assert/strict";
import { test } from "node:test";
import { announcement, type Announced } from "./announce.ts";

const none: Announced = { ids: [], text: "" };
const q = (id: string) => ({ id, text: `Question: ${id}` });

test("#115: a question said by its notice is not said again by the Dev Room", () => {
  const said = new Set(["a", "b"]);
  const first = announcement(none, [q("a")], said);
  assert.equal(first.text, "");
  assert.equal(announcement(first, [q("a"), q("b")], said).text, "", "nor when another one arrives behind it");
});

test("#115: the Dev Room says the question already there at the load, once, and the next one after an answer", () => {
  const said = new Set(["b"]);
  const loaded = announcement(none, [q("a")], said);
  assert.equal(loaded.text, "Question: a");
  const two = announcement(loaded, [q("a"), q("b")], said);
  assert.equal(two.text, "Question: a", "unchanged, so not said again");
  const next = announcement(two, [q("b")], said);
  assert.equal(next.text, "Question: b", "the next one, even if its notice said it when it arrived");
  assert.equal(announcement(next, [], said).text, "");
});

test("#115: an answer and a new question in the same read: only the notice says it", () => {
  assert.equal(announcement({ ids: ["a"], text: "Question: a" }, [q("c")], new Set(["c"])).text, "");
});
