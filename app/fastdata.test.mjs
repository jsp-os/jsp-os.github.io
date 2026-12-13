// Tests Fasttracking am Handy: node --test fastdata.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import * as P from "./pcdb.js";
import * as FT from "./fastdata.js";

const KEYS = new Set(["energy", "protein", "carbs", "fat", "vit_d"]);
let n = 0;
const uuid = () => `00000000-0000-7000-8000-${String(++n).padStart(12, "0")}`;
const now = new Date("2026-11-18T12:00:00Z");
const T0 = "2026-11-17T08:00:00.000Z";

const catalog = {
  pc: {
    nutrition_day_entry: [{ id: "e-pc", date: "2026-11-17", notes: null, created_at: T0, updated_at: T0 }],
    nutrition_day_value: [
      { id: "v-energy", entry_id: "e-pc", nutrient: "energy", amount: 800, created_at: T0, updated_at: T0 },
      { id: "v-fat", entry_id: "e-pc", nutrient: "fat", amount: 30, created_at: T0, updated_at: T0 },
    ],
    meal_value: [],
  },
};
const db = (local) => P.makeDb(catalog, { fast: FT.phoneFast(local) });

test("Fasttracking: neuer Tag am Handy", () => {
  const l = FT.emptyFast();
  FT.saveFast(db(l), l, { kind: "day", date: "2026-11-18" }, { energy: 500, protein: 40 }, " Restaurant ", { uuid, now, knownKeys: KEYS });
  const d = P.fastDay(db(l), "2026-11-18");
  assert.deepEqual(d.values, { energy: 500, protein: 40 });
  assert.equal(d.notes, "Restaurant");
  const t = FT.fastTables(l);
  assert.equal(t.nutrition_day_entry.length, 1);
  assert.equal(t.nutrition_day_value.length, 2);
  assert.equal(t.deleted_record, undefined);
  assert.equal(FT.unsentFast(l), 3);
});

test("Fasttracking: Tag vom PC ändern – gleiche IDs, entfernter Wert mit Löschvermerk", () => {
  const l = FT.emptyFast();
  const pcIds = FT.pcFastIds(catalog);
  FT.saveFast(db(l), l, { kind: "day", date: "2026-11-17" }, { energy: 900, vit_d: 20 }, "", { uuid, now, knownKeys: KEYS, pcIds });
  const d = P.fastDay(db(l), "2026-11-17");
  assert.deepEqual(d.values, { energy: 900, vit_d: 20 });
  const t = FT.fastTables(l);
  assert.deepEqual(t.nutrition_day_entry.map((r) => r.id), ["e-pc"]);
  assert.ok(t.nutrition_day_value.some((r) => r.id === "v-energy" && r.amount === 900));
  assert.deepEqual(t.deleted_record.map((r) => r.id), ["nutrition_day_value:v-fat"]);
});

test("Fasttracking: alles leeren löscht den Tag", () => {
  const l = FT.emptyFast();
  const pcIds = FT.pcFastIds(catalog);
  FT.saveFast(db(l), l, { kind: "day", date: "2026-11-17" }, {}, "", { uuid, now, knownKeys: KEYS, pcIds });
  assert.equal(P.fastDay(db(l), "2026-11-17"), null);
  assert.deepEqual(FT.fastTables(l).deleted_record.map((r) => r.record_id).sort(), ["e-pc", "v-energy", "v-fat"]);
});

test("Fasttracking: Werte an einer Mahlzeit nehmen die Mahlzeit mit", () => {
  const l = FT.emptyFast();
  FT.saveFast(db(l), l, { kind: "meal", mealId: "m1" }, { energy: 300 }, "", { uuid, now, knownKeys: KEYS });
  const t = FT.fastTables(l, { mealOf: (id) => ({ id, date: "2026-11-18", meal_type: "lunch" }) });
  assert.equal(t.meal_value[0].meal_id, "m1");
  assert.deepEqual(t.meal.map((m) => m.id), ["m1"]);
  assert.equal(FT.fastTables(l, { mealOf: () => null, have: new Set(["m1"]) }).meal, undefined);
});

test("Fasttracking: ungesendet neu und wieder entfernt – kein Löschvermerk", () => {
  const l = FT.emptyFast();
  FT.saveFast(db(l), l, { kind: "day", date: "2026-11-19" }, { energy: 100 }, "", { uuid, now, knownKeys: KEYS });
  FT.saveFast(db(l), l, { kind: "day", date: "2026-11-19" }, {}, "", { uuid, now, knownKeys: KEYS });
  assert.equal(FT.unsentFast(l), 0);
});

test("Fasttracking: Prüfregeln", () => {
  const l = FT.emptyFast();
  assert.throws(() => FT.saveFast(db(l), l, { kind: "day", date: "2026-11-18" }, { foo: 1 }, "", { uuid, now, knownKeys: KEYS }), /Unbekannter/);
  assert.throws(() => FT.saveFast(db(l), l, { kind: "day", date: "2026-11-18" }, { energy: -1 }, "", { uuid, now, knownKeys: KEYS }), /zwischen/);
  assert.throws(() => FT.saveFast(db(l), l, { kind: "day", date: "2026-11-18" }, { energy: 1 }, "x".repeat(501), { uuid, now, knownKeys: KEYS }), /500/);
});

test("Fasttracking: nach dem Senden und neuem Export aufräumen", () => {
  const l = FT.emptyFast();
  FT.saveFast(db(l), l, { kind: "day", date: "2026-11-18" }, { energy: 500 }, "", { uuid, now, knownKeys: KEYS });
  FT.markFastSent(l);
  const rows = FT.fastTables(l, { all: true });
  const after = { pc: { nutrition_day_entry: rows.nutrition_day_entry, nutrition_day_value: rows.nutrition_day_value, meal_value: [] } };
  FT.pruneFast(after, l);
  assert.deepEqual(l, FT.emptyFast());
});
