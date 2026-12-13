import { test } from "node:test";
import assert from "node:assert/strict";
import * as AX from "./accountexport.js";
import { valueId } from "./supplements.js";

const T = "2026-11-01T00:00:00.000Z";
const start = {
  format: "performance-os-export",
  formatVersion: 2,
  schemaVersion: 55,
  compact: true,
  tables: {
    profile: { c: ["id", "name"], r: [] },
    settings: { c: ["key", "value", "updated_at"], r: [["library.version", "3", T]] },
    supplement: { c: ["id", "name", "unit", "created_at", "updated_at"], r: [["s1", "Zink", "mg", T, T]] },
    supplement_value: { c: ["supplement_id", "nutrient", "amount"], a: ["id", "supplement_id", "nutrient", "amount", "created_at", "updated_at"], r: [["s1", "zinc", 10], ["s1", "energy", 0]] },
    meal: { c: ["id", "date"], r: [] },
    meal_item: { c: ["id", "meal_id"], r: [] },
    app_meta: { c: ["key", "value"], r: [["created_at", T]] },
  },
};

test("Ganzes Konto (1.29.0): Startpaket + Profil + Handy-Daten, Löschvermerke angewendet", () => {
  const doc = AX.fullAccountDoc(
    start,
    { id: 1, name: "Anna" },
    [
      { meal: [{ id: "m1", date: "2026-11-02" }, { id: "m2", date: "2026-11-03" }], meal_item: [{ id: "i1", meal_id: "m1" }, { id: "i2", meal_id: "m2" }], settings: [{ key: "water_glass_ml", value: "330", updated_at: T }] },
      { deleted_record: [{ id: "meal:m2", table_name: "meal", record_id: "m2", deleted_at: T }], settings: [{ key: "library.version", value: "4", updated_at: T }] },
    ],
    { now: new Date(T) },
  );
  assert.equal(doc.format, "performance-os-export");
  assert.equal(doc.schemaVersion, 55);
  assert.deepEqual(doc.tables.profile, [{ id: 1, name: "Anna" }]);
  assert.equal(doc.tables.app_meta, undefined, "nur Tabellen, die der PC importiert");
  assert.equal(doc.tables.deleted_record, undefined);
  assert.deepEqual(doc.tables.meal.map((m) => m.id), ["m1"]);
  assert.deepEqual(doc.tables.meal_item.map((m) => m.id), ["i1"], "Einträge der gelöschten Mahlzeit entfallen");
  assert.equal(doc.tables.settings.find((s) => s.key === "library.version").value, "4");
  assert.equal(doc.tables.supplement_value.length, 2);
  assert.equal(doc.tables.supplement_value[0].id, valueId("s1", "zinc"));
  assert.equal(doc.tables.supplement_value[0].created_at, T);
  assert.match(AX.accountFileName("Anna/Test", new Date(2026, 10, 14, 23, 5)), /^JSP OS Konto AnnaTest 2026-11-14 2305\.json$/);
});

test("Kontodatei kennt alle Tabellen des PC-Imports (1.229.0: u. a. Blutzucker, Ziele, Uhr-Daten)", async () => {
  const { readFileSync } = await import("node:fs");
  const rs = readFileSync(new URL("../src-tauri/core/src/import.rs", import.meta.url), "utf8");
  const list = rs.match(/pub const DATA_TABLES[^=]*=\s*&?\[([\s\S]*?)\];/)[1];
  const pc = [...list.matchAll(/"(\w+)"/g)].map((m) => m[1]);
  assert.deepEqual(AX.DATA_TABLES.filter((t) => t !== "deleted_record"), pc.filter((t) => t !== "deleted_record"));
  const doc = AX.fullAccountDoc(
    start,
    { id: 1, name: "Anna" },
    [
      {
        glucose_reading: [{ id: "g1", measured_at: T, mg_dl: 90 }],
        goal: [{ id: "z1" }],
        heart_rate_day: [{ id: "h1", date: "2026-11-15", source: "Apple Health" }],
        wearable_sleep: [{ id: "w1", date: "2026-11-15", source: "Polar" }],
        planned_meal: [{ id: "p1" }],
        planned_meal_item: [{ id: "pi1", planned_meal_id: "p1" }, { id: "pi2", planned_meal_id: "weg" }],
        // 07.12.2026: Tätigkeiten der Alltagsbewegung (Migration 101) fehlten in der Kontodatei
        neat_activity: [{ id: "n1", date: "2026-11-15", position: 0, label: "Gartenarbeit", met: 3.5, met_estimated: 0, in_steps: 0, minutes: 30, created_at: T, updated_at: T }],
      },
    ],
    { now: new Date(T) },
  );
  for (const t of ["glucose_reading", "goal", "heart_rate_day", "wearable_sleep", "planned_meal", "neat_activity"]) assert.equal(doc.tables[t]?.length, 1, t);
  assert.deepEqual(doc.tables.planned_meal_item.map((r) => r.id), ["pi1"], "ohne Eltern entfällt");
});
