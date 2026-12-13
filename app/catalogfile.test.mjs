// Tests: Lebensmittel- und Supplementdatenbank als Datei (catalogfile.js) – Koffein und „Überschreiben“ (1.127.0).
import { test } from "node:test";
import assert from "node:assert/strict";
import * as K from "./catalogfile.js";

const iso = "2026-11-20T10:00:00.000Z";
const kaffeeId = "0190aaaa-0000-7000-8000-000000000001";
const pcFood = { id: kaffeeId, name: "Protein Iced Coffee", brand: "Inlead", basis_unit: "g", energy_kcal: 370, protein_g: 70, carbs_g: 10, fat_g: 5, fiber_g: null, sugar_g: 3, saturated_fat_g: 2, salt_g: 0.5, caffeine_mg: null, portion_name: "Portion", portion_amount: 25, notes: "Laut Hersteller", archived: 0, created_at: iso, updated_at: iso };
const rec = (over) => ({ id: kaffeeId, name: "Protein Iced Coffee", brand: "Inlead", basisUnit: "g", energyKcal: 370, proteinG: 70, carbsG: 10, fatG: 5, fiberG: null, sugarG: 3, saturatedFatG: 2, saltG: 0.5, portionName: "Portion", portionAmount: 25, notes: "Laut Hersteller", archived: false, ...over });
const file = (foods) => K.parseCatalogFile(JSON.stringify({ format: K.FORMAT, version: 1, kind: "foods", exportedAt: iso, foods }), "foods");
let n = 0;
const ctx = () => ({ foods: new Map([[kaffeeId, pcFood]]), supplements: new Map(), supValues: new Map(), fields: [], uuid: () => `0190bbbb-0000-7000-8000-00000000000${++n}`, now: new Date("2026-11-24T14:00:00Z") });

test("Katalog: Koffein wird übernommen, vorhandene nur im Modus „update“ überschrieben", () => {
  const f = file([rec({ caffeineMg: 260 }), rec({ id: "0190cccc-0000-7000-8000-000000000009", name: "Espresso", brand: null, basisUnit: "ml", energyKcal: 9, proteinG: 0.1, carbsG: 1.7, fatG: 0.2, sugarG: null, saturatedFatG: null, saltG: null, portionName: "Tasse", portionAmount: 30, notes: null, caffeineMg: 210 })]);
  const add = K.planCatalogImport(f, ctx());
  assert.equal(add.foods.added, 1);
  assert.equal(add.foods.kept, 1);
  assert.equal(add.newFoods[0].caffeine_mg, 210);
  assert.equal(add.updatedFoods.length, 0);

  const up = K.planCatalogImport(f, ctx(), "update");
  assert.equal(up.updatedFoods.length, 1);
  const row = up.updatedFoods[0];
  assert.equal(row.id, kaffeeId);
  assert.equal(row.caffeine_mg, 260);
  assert.equal(row.created_at, iso, "Erstellt-Zeitpunkt bleibt");
  assert.equal(row.updated_at, "2026-11-24T14:00:00.000Z");

  const food = { foods: {} };
  const supp = {};
  const r = K.applyCatalogImport(up, food, supp);
  assert.deepEqual([r.foods, r.updatedFoods], [1, 1]);
  assert.equal(food.foods[kaffeeId].row.caffeine_mg, 260);
  assert.equal(food.foods[kaffeeId].sent, false, "geht an den PC");
});

test("Katalog: unveränderte Einträge werden nicht überschrieben, Grenzen wie Schema 77", () => {
  const same = K.planCatalogImport(file([rec({})]), ctx(), "update");
  assert.equal(same.updatedFoods.length, 0);
  const guarana = K.planCatalogImport(file([rec({ id: "0190dddd-0000-7000-8000-000000000001", name: "Guaranapulver", caffeineMg: 4000 })]), ctx());
  assert.equal(guarana.newFoods[0].caffeine_mg, 4000);
  const zuViel = K.planCatalogImport(file([rec({ id: "0190dddd-0000-7000-8000-000000000002", name: "Falsch", caffeineMg: 100001 })]), ctx());
  assert.equal(zuViel.newFoods.length, 0);
  assert.match(zuViel.skipped[0], /Koffein/);
});

test("Katalog-Export enthält Koffein nur mit Wert", () => {
  const db = { foods: new Map([[kaffeeId, { ...pcFood, caffeine_mg: 260 }], ["x", { ...pcFood, id: "x", name: "Ohne", caffeine_mg: null }]]) };
  const out = K.buildCatalogFile("foods", db, [], new Date(iso));
  const byName = Object.fromEntries(out.foods.map((f) => [f.name, f]));
  assert.equal(byName["Protein Iced Coffee"].caffeineMg, 260);
  assert.equal("caffeineMg" in byName.Ohne, false);
});
