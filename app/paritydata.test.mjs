// Tests für die Ablage der am Handy bearbeiteten Tabellen (1.90.0/1.91.0)
import { test } from "node:test";
import assert from "node:assert/strict";
import * as PR from "./paritydata.js";

const now = new Date("2026-11-22T10:00:00Z");

test("Zeile anlegen, ändern und senden", () => {
  const l = PR.emptyParity();
  PR.putRow(l, "goal", { id: "g1", title: "Kniebeuge 140 kg" }, now);
  assert.equal(PR.unsentParity(l), 1);
  const t = PR.parityTables(l);
  assert.equal(t.goal.length, 1);
  assert.equal(t.goal[0].created_at, now.toISOString());
  PR.markParitySent(l);
  assert.equal(PR.unsentParity(l), 0);
  assert.deepEqual(PR.parityTables(l), {});
  assert.equal(PR.parityTables(l, { all: true }).goal.length, 1);
});

test("Löschen ergibt einen Löschvermerk und blendet die PC-Zeile aus", () => {
  const l = PR.emptyParity();
  PR.deleteRow(l, "goal", "g2", now);
  const cat = { pc: { goal: [{ id: "g2" }, { id: "g3" }] } };
  assert.deepEqual(PR.overlayCatalog(cat, l).pc.goal.map((g) => g.id), ["g3"]);
  assert.deepEqual(PR.parityTables(l).deleted_record, [{ id: "goal:g2", table_name: "goal", record_id: "g2", deleted_at: now.toISOString() }]);
});

test("Nach dem PC-Export räumt pruneParity Gesendetes auf", () => {
  const l = PR.emptyParity();
  const row = PR.putRow(l, "lifestyle_note", { id: "n1", text: "x" }, now);
  PR.markParitySent(l);
  PR.pruneParity({ pc: { lifestyle_note: [{ ...row }] } }, l);
  assert.equal(Object.keys(l.rows).length, 0);
});

test("Fremde Tabellen werden abgelehnt", () => {
  assert.throws(() => PR.putRow(PR.emptyParity(), "workout", { id: "w" }));
});
