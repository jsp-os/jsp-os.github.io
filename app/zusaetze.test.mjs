// Zusätze zum Wasser ohne Mahlzeit (1.362.0, wie PC 1.0.436): Behälter „Zusätze (Tee, Sirups)“ statt eigener
// Mahlzeit, Zeile unter „Koffein“, Hinweis am Tropfen. node --test zusaetze.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as N from "./nutrition.js";
import * as P from "./pcdb.js";
import * as D from "./pcdomain.js";

const ts = "2026-12-20T08:00:00.000Z";
const local = () => ({ meals: {}, foods: {}, barcodes: {}, recipes: {}, mealDeletions: {} });
let n = 0;
const uuid = () => `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`;

test("Zusatz kommt in den Behälter des Tages, nicht in eine Mahlzeit", () => {
  const cat = { schemaVersion: 124, nutrition: { meals: [] }, pc: {} };
  const l = local();
  const a = N.addToAddonBox(cat, l, { date: "2026-12-20", foodId: "tee", amount: 500 }, { uuid, now: new Date(ts) });
  const b = N.addToAddonBox(cat, l, { date: "2026-12-20", foodId: "sirup", amount: 20 }, { uuid, now: new Date(ts) });
  assert.equal(a, b, "derselbe Behälter");
  assert.equal(Object.keys(l.meals).length, 1);
  assert.deepEqual(
    { type: a.row.meal_type, name: a.row.name, time: a.row.time, flag: a.row.water_addons },
    { type: "other", name: N.ADDON_BOX_NAME, time: null, flag: 1 },
  );
  assert.deepEqual(
    a.items.map((i) => [i.food_id, i.amount]),
    [
      ["tee", 500],
      ["sirup", 20],
    ],
  );
  assert.throws(() => N.addToAddonBox(cat, l, { date: "2026-12-20", foodId: "x", amount: 0 }, { uuid }));
});

test("Behälter vom PC wird weiterbenutzt; PC-Daten vor Schema 124 ohne Kennzeichen", () => {
  const pcBox = { id: "box-pc", date: "2026-12-20", meal_type: "other", name: N.ADDON_BOX_NAME, time: null, water_addons: 1, created_at: ts, updated_at: ts };
  const l = local();
  const m = N.addToAddonBox({ schemaVersion: 124, nutrition: { meals: [pcBox] }, pc: {} }, l, { date: "2026-12-20", foodId: "tee", amount: 250 }, { uuid, now: new Date(ts) });
  assert.equal(m.row.id, "box-pc");
  assert.equal(m.fromPc, true);
  const old = N.addToAddonBox({ schemaVersion: 123, nutrition: { meals: [] }, pc: {} }, local(), { date: "2026-12-21", foodId: "tee", amount: 250 }, { uuid, now: new Date(ts) });
  assert.equal(old.row.water_addons, undefined, "älterer PC kennt die Spalte nicht");
  assert.equal(old.row.name, N.ADDON_BOX_NAME);
});

test("Behälter erscheint nicht unter den Mahlzeiten, zählt aber zur Tagessumme", () => {
  const t = {
    meal: [
      { id: "m1", date: "2026-12-20", meal_type: "lunch", name: null, time: "12:00", created_at: ts, updated_at: ts },
      { id: "box", date: "2026-12-20", meal_type: "other", name: N.ADDON_BOX_NAME, time: null, water_addons: 1, created_at: ts, updated_at: ts },
    ],
    meal_item: [
      { id: "i1", meal_id: "m1", food_id: "reis", amount: 100, position: 0, created_at: ts, updated_at: ts },
      { id: "i2", meal_id: "box", food_id: "sirup", amount: 100, position: 0, created_at: ts, updated_at: ts },
    ],
    water_intake: [{ id: "w1", date: "2026-12-20", amount_ml: 500, time: "10:21", created_at: ts, updated_at: ts, addon_item_id: "i2" }],
  };
  const catalog = {
    pc: P.pcFromRows((name) => t[name] ?? []),
    nutrition: {
      foods: [
        { id: "reis", name: "Reis", basis_unit: "g", energy_kcal: 130, protein_g: 2.5, carbs_g: 28, fat_g: 0.3, archived: 0 },
        { id: "sirup", name: "Himbeer-Sirup", basis_unit: "ml", energy_kcal: 70, protein_g: 0, carbs_g: 17, fat_g: 0, sugar_g: 10, archived: 0 },
      ],
    },
    exercises: [],
    sports: [],
    body: { measurements: [] },
  };
  const db = P.makeDb(catalog);
  const day = P.mealDay(db, "2026-12-20");
  assert.deepEqual(
    day.meals.map((m) => [m.id, m.waterAddons]),
    [
      ["m1", false],
      ["box", true],
    ],
  );
  const slots = D.daySlots(day);
  assert.ok(!slots.some((s) => s.meal?.id === "box"), "keine Mahlzeit „Zusätze“");
  assert.ok(D.daySlots(day, true).some((s) => s.meal?.id === "box"), "im Export dabei");
  const rows = D.waterAddon.addonRows(day.meals, P.waterDay(db, "2026-12-20").glasses);
  assert.deepEqual(rows.map((r) => [r.time, r.name, r.glassMl, Math.round(r.kcal)]), [["10:21", "Himbeer-Sirup", 500, 70]]);
  assert.equal(D.waterAddon.addonSummary(rows), "1 Zusatz · 70 kcal · 10 g Zucker");
  const [tot] = P.dailyTotals(db, "2026-12-20", "2026-12-20");
  assert.equal(Math.round(tot.energyKcal), 200, "Reis 130 + Sirup 70");
});

test("Zeitleiste, Tagebuch und Auswertung sind angebunden", () => {
  const tl = readFileSync(new URL("mealtimeline.js", import.meta.url), "utf8");
  assert.match(tl, /N\.addToAddonBox\(/);
  assert.doesNotMatch(tl, /Bitte eine Mahlzeit wählen\./);
  assert.match(tl, /"mtl-addon-new": \(\) =>/);
  assert.match(tl, /addonKcalMap\(/);
  const cf = readFileSync(new URL("diarycaffeine.js", import.meta.url), "utf8");
  assert.match(cf, /export function addonSlotHtml\(/);
  assert.match(cf, /"dad-del": async/);
  assert.match(cf, /\$\{BEAN_ICON\}<b>Koffein<\/b>/);
  const di = readFileSync(new URL("diary.js", import.meta.url), "utf8");
  assert.match(di, /\$\{addonSlotHtml\(date\)\}/);
  const wr = readFileSync(new URL("waterreview.js", import.meta.url), "utf8");
  assert.match(wr, /Hy\.addonStats\(days\)/);
});
