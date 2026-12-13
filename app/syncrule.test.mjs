import { test } from "node:test";
import assert from "node:assert/strict";
import { compareStamps, deletionYields, localYields, pcAtLeast, pcNewer } from "./syncrule.js";

test("Zeitstempel als Zeitpunkt, nicht als Text", () => {
  // als Text wäre „…41Z“ größer als „…41.500Z“
  assert.equal(compareStamps("2026-12-12T10:00:41Z", "2026-12-12T10:00:41.500Z"), -1);
  assert.equal(compareStamps("2026-12-12T10:00:41.000Z", "2026-12-12T10:00:41Z"), 0);
  assert.equal(compareStamps(null, "2026-12-12T10:00:41Z"), null);
  assert.ok(pcAtLeast("2026-12-12T10:00:42Z", "2026-12-12T10:00:41.900Z"));
  assert.ok(!pcNewer("2026-12-12T10:00:41Z", "2026-12-12T10:00:41.000Z"));
});

test("Handy-Zeile: übertragen weicht bei gleich alt, nicht übertragen nur bei echt neuerem PC", () => {
  const pc = { updated_at: "2026-12-12T11:00:00.000Z" };
  assert.ok(localYields(true, pc, "2026-12-12T11:00:00.000Z"));
  assert.ok(!localYields(false, pc, "2026-12-12T11:00:00.000Z"));
  assert.ok(localYields(false, pc, "2026-12-12T10:00:00.000Z"), "ältere Handy-Änderung weicht dem neueren PC");
  assert.ok(!localYields(false, pc, "2026-12-12T12:00:00.000Z"), "neuere Handy-Änderung bleibt");
  assert.ok(!localYields(true, null, "2026-12-12T10:00:00.000Z"));
  assert.ok(!localYields(false, pc, undefined), "ohne eigenen Stand bleibt die Handy-Zeile");
});

test("Löschvermerk: spätere Änderung am PC gewinnt", () => {
  assert.ok(deletionYields({ at: "2026-12-12T10:00:00.000Z", sent: false }, { updated_at: "2026-12-12T11:00:00.000Z" }));
  assert.ok(!deletionYields({ at: "2026-12-12T12:00:00.000Z", sent: true }, { updated_at: "2026-12-12T11:00:00.000Z" }));
  assert.ok(deletionYields({ at: "2026-12-12T12:00:00.000Z", sent: true }, null), "übertragen und am PC weg: erledigt");
  assert.ok(!deletionYields({ at: "2026-12-12T12:00:00.000Z", sent: false }, null));
});

test("PC-Zeile über Kennung oder fachlichen Schlüssel finden", async () => {
  const { pcLookup } = await import("./syncrule.js");
  const find = pcLookup("sleep_log", [{ id: "pc-1", date: "2026-12-12", updated_at: "x" }]);
  assert.equal(find({ id: "pc-1" })?.id, "pc-1");
  assert.equal(find({ id: "handy-9", date: "2026-12-12" })?.id, "pc-1");
  assert.equal(find({ id: "handy-9", date: "2026-12-13" }), undefined);
  const none = pcLookup("alcohol_entry", [{ id: "a" }]);
  assert.equal(none({ id: "b" }), undefined);
});
