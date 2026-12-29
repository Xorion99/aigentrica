import assert from "node:assert/strict";
import { test } from "node:test";
import { updateBox, updating, type AutoUpdate } from "./update.ts";

const NOW = Date.parse("2026-12-29T15:00:00.000Z");
const launcher = (over: Partial<NonNullable<AutoUpdate["launcher"]>> = {}): AutoUpdate["launcher"] => ({
  autoUpdate: true, updateCheck: true, configLocked: false, waitHours: 24, current: "2.29.0", previous: null, lastCheck: null, lastCheckOk: null,
  latestSeen: "2.30.0", latestPublishedAt: "2026-12-29T09:30:00.000Z", lastUpdate: null, lastError: null, inactive: null, deprecated: false, refused: [], ...over,
});
const view = (over: Partial<AutoUpdate> = {}): AutoUpdate => ({ kind: "launcher", version: "2.29.0", latest: null, install: null, oldNpm: null, problem: false, node: null, launcher: launcher(), canUpdate: true, run: null, restart: null, terminals: 0, ...over });

test("a newer version: how long it has been out, and whether updating skips the wait", () => {
  assert.deepEqual(updateBox(view(), NOW), { kind: "out", version: "2.30.0", hours: 5, waits: true });
  assert.deepEqual(updateBox(view({ launcher: launcher({ latestPublishedAt: null }) }), NOW), { kind: "out", version: "2.30.0", hours: null, waits: true });
  assert.deepEqual(updateBox(view({ launcher: launcher({ latestPublishedAt: "2026-12-28T15:00:00.000Z" }) }), NOW), { kind: "out", version: "2.30.0", hours: 24, waits: false });
  assert.deepEqual(updateBox(view({ launcher: launcher({ latestPublishedAt: "2026-12-29T15:10:00.000Z" }) }), NOW), { kind: "out", version: "2.30.0", hours: 0, waits: true }, "a clock behind the registry's");
  for (const latestSeen of [null, "2.29.0", "2.28.0"]) assert.deepEqual(updateBox(view({ launcher: launcher({ latestSeen }) }), NOW), { kind: "none" });
});

test("the update's states: running first, then the version waiting for the restart, then how it went", () => {
  assert.deepEqual(updateBox(view({ run: { state: "running", step: "verify" } })), { kind: "running", step: "verify", version: "2.30.0" });
  assert.deepEqual(updateBox(view({ run: { state: "running", step: null }, launcher: launcher({ latestSeen: null }) })), { kind: "running", step: null, version: null });
  // Installed by a session, without «Update now» (F176-07).
  assert.deepEqual(updateBox(view({ restart: "2.30.0" })), { kind: "installed", version: "2.30.0" });
  assert.deepEqual(updateBox(view({ restart: "2.30.0", run: { state: "offline" } })), { kind: "installed", version: "2.30.0" });
  assert.deepEqual(updateBox(view({ run: { state: "refused", version: "2.30.0" } })), { kind: "refused", version: "2.30.0" });
  assert.deepEqual(updateBox(view({ launcher: launcher({ refused: [{ version: "2.30.0", reason: "x" }] }) })), { kind: "refused", version: "2.30.0" });
  for (const state of ["busy", "offline", "failed", "current"] as const) assert.deepEqual(updateBox(view({ run: { state } })), { kind: state });
});

test("only an update in progress, here or in another session, is asked about again", () => {
  assert.ok(updating(view({ run: { state: "running", step: null } })) && updating(view({ run: { state: "busy" } })));
  assert.ok(!updating(null) && !updating(view()) && !updating(view({ run: { state: "failed" } })));
});
