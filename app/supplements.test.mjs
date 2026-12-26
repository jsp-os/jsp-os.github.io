import { test } from "node:test";
import assert from "node:assert/strict";
import * as SP from "./supplements.js";
import * as P from "./pcdb.js";
import * as N from "./nutrition.js";
import * as D from "./pcdomain.js";

let n = 0;
const uuid = () => `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`;
const T = "2026-11-10T08:00:00.000Z";

function catalog() {
  const supplement = [
    { id: "s-vitd", name: "Vitamin D3", manufacturer: "Muster", unit: "IE", serving_amount: 2000, daily_dose: 1, archived: 0, created_at: T, updated_at: T },
    { id: "s-mag", name: "Magnesium", manufacturer: null, unit: "mg", serving_amount: 100, daily_dose: 0, archived: 0, created_at: T, updated_at: T },
    { id: "s-alt", name: "Altes Zeug", manufacturer: null, unit: "g", serving_amount: 1, daily_dose: 0, archived: 1, created_at: T, updated_at: T },
  ];
  return {
    nutrition: { foods: [], meals: [] },
    pc: {
      supplement,
      supplement_value: [
        { supplement_id: "s-vitd", nutrient: "vitamin_d_ug", amount: 50 },
        { supplement_id: "s-mag", nutrient: "magnesium_mg", amount: 100 },
      ],
      supplement_intake: [{ id: "pc-in", date: "2026-11-12", stack_id: null, name: "Nüchtern", time: "07:00", notes: null, created_at: T, updated_at: T, timing: "fasted", meal_id: null }],
      supplement_intake_item: [
        { id: "pc-it1", intake_id: "pc-in", supplement_id: "s-vitd", amount: 2000, position: 0, created_at: T, updated_at: T },
        { id: "pc-it2", intake_id: "pc-in", supplement_id: "s-mag", amount: 200, position: 1, created_at: T, updated_at: T },
      ],
      supplement_stack: [{ id: "st-1", name: "Morgens", archived: 0, position: 0 }],
      supplement_stack_item: [{ id: "sti-1", stack_id: "st-1", supplement_id: "s-mag", amount: 300, position: 0 }],
      meal: [],
      meal_item: [],
    },
  };
}

const dbOf = (cat, supp) => P.makeDb(cat, { supp: SP.phoneSupp(supp) });

test("Supplements (1.26.0): Auswahl, Suche, Startmenge, Stacks", () => {
  const db = dbOf(catalog(), SP.emptySupp());
  assert.deepEqual(SP.supplementChoices(db).map((s) => s.id), ["s-mag", "s-vitd"]);
  assert.deepEqual(SP.searchSupplements(db, "vit muster").map((s) => s.id), ["s-vitd"]);
  assert.equal(SP.searchSupplements(db, "zeug").length, 0, "archivierte nicht");
  assert.equal(SP.startAmount(db.supplements.get("s-vitd")), 2000);
  assert.equal(SP.startAmount(db.supplements.get("s-mag")), 1);
  const [stack] = SP.stackChoices(catalog().pc);
  const d = SP.applyStack(SP.emptyDraft("2026-11-13"), stack);
  assert.equal(d.name, "Morgens");
  assert.equal(d.stackId, "st-1");
  assert.deepEqual(d.items, [{ id: null, supplementId: "s-mag", amount: "300" }]);
});

test("Supplements (1.26.0): neue Einnahme, Prüfregeln, leere Mahlzeit anlegen, Senden", () => {
  const cat = catalog();
  const supp = SP.emptySupp();
  const food = N.emptyLocal();
  const db = dbOf(cat, supp);
  const ensureMeal = (date, type) => N.ensureMeal(cat, food, date, type, { uuid, now: new Date(T) });
  const base = { ...SP.emptyDraft("2026-11-13", "slot:breakfast", "07:30"), items: [{ id: null, supplementId: "s-vitd", amount: "2000" }] };
  assert.throws(() => SP.saveIntake(db, supp, { ...base, items: [] }, { timingLabel: "Frühstück", ensureMeal, uuid }), /mindestens ein Supplement/);
  assert.throws(() => SP.saveIntake(db, supp, { ...base, items: [{ id: null, supplementId: "s-vitd", amount: "0" }] }, { timingLabel: "Frühstück", ensureMeal, uuid }), /Menge größer 0/);
  assert.throws(() => SP.saveIntake(db, supp, { ...base, time: "25:00" }, { timingLabel: "Frühstück", ensureMeal, uuid }), /Uhrzeit/);
  const row = SP.saveIntake(db, supp, base, { timingLabel: "Frühstück", ensureMeal, uuid, now: new Date(T) });
  assert.equal(row.name, "Frühstück");
  assert.equal(row.timing, "meal");
  assert.ok(food.meals[row.meal_id], "Frühstück am Handy angelegt");
  assert.equal(SP.unsentSupp(supp), 1);

  const db2 = dbOf(cat, supp);
  const day = P.intakesOn(db2, "2026-11-13");
  assert.equal(day.length, 1);
  assert.equal(day[0].items[0].nutrients.vitamin_d_ug, 50);

  const tables = SP.suppTables(supp, db2, { withSupplements: true, now: new Date(T) });
  assert.equal(tables.supplement_intake.length, 1);
  assert.equal(tables.supplement_intake_item[0].supplement_id, "s-vitd");
  assert.equal(tables.supplement[0].id, "s-vitd");
  assert.equal(tables.supplement_value[0].id.length, 36);
  assert.equal(SP.valueId("s-vitd", "vitamin_d_ug"), tables.supplement_value[0].id, "feste ID");
  // Konto vom PC (1.45.2): das verwendete Supplement geht mit (Fremdschlüssel am PC), ohne Nährwerte
  const fromPc = SP.suppTables(supp, db2);
  assert.deepEqual(fromPc.supplement.map((r) => r.id), ["s-vitd"]);
  assert.equal(fromPc.supplement_value, undefined, "Nährwerte bleiben am PC");
  SP.markSuppSent(supp);
  assert.equal(SP.unsentSupp(supp), 0);
  assert.deepEqual(SP.suppTables(supp, db2), {});
});

test("Supplements (1.26.0): Einnahme vom PC bearbeiten und entfernen", () => {
  const cat = catalog();
  const supp = SP.emptySupp();
  let db = dbOf(cat, supp);
  const [pcIntake] = P.intakesOn(db, "2026-11-12");
  const d = SP.draftFromIntake(pcIntake);
  assert.equal(d.timing, "fasted");
  // zweiten Eintrag entfernen, Menge ändern
  d.items = [{ ...d.items[0], amount: "4000" }];
  SP.saveIntake(db, supp, d, { timingLabel: "Nüchtern", ensureMeal: () => null, uuid, now: new Date(T) });
  db = dbOf(cat, supp);
  const [after] = P.intakesOn(db, "2026-11-12");
  assert.equal(after.items.length, 1);
  assert.equal(after.items[0].amount, 4000);
  assert.equal(after.items[0].id, "pc-it1", "ID bleibt");
  const t = SP.suppTables(supp, db);
  assert.deepEqual(t.deleted_record.map((r) => r.id), ["supplement_intake_item:pc-it2"]);

  SP.deleteIntake(db, supp, "pc-in", new Date(T));
  db = dbOf(cat, supp);
  assert.equal(P.intakesOn(db, "2026-11-12").length, 0);
  const t2 = SP.suppTables(supp, db);
  assert.ok(t2.deleted_record.some((r) => r.id === "supplement_intake:pc-in"));
  assert.equal(t2.supplement_intake, undefined);
  assert.equal(SP.unsentSupp(supp), 1);

  // Neue Daten vom PC ohne diese Einnahme: Löschvermerk erledigt
  SP.markSuppSent(supp);
  const later = catalog();
  later.pc.supplement_intake = [];
  later.pc.supplement_intake_item = [];
  SP.pruneSupp(later, supp);
  assert.deepEqual(supp.deleted, {});
});

test("Einnahme nimmt fehlenden Stack und Mahlzeit vom PC mit", () => {
  const stack = { id: "s".repeat(36), name: "Morgens", notes: null, archived: 0, created_at: "2026-11-01T00:00:00Z", updated_at: "2026-11-01T00:00:00Z", position: 0 };
  const meal = { id: "m".repeat(36), date: "2026-11-16", meal_type: "breakfast", time: "08:30", notes: null, created_at: "x", updated_at: "x", name: null };
  const tables = {
    supplement_intake: [
      { id: "a".repeat(36), stack_id: stack.id, meal_id: meal.id },
      { id: "b".repeat(36), stack_id: stack.id, meal_id: null },
      { id: "c".repeat(36), stack_id: "fehlt".padEnd(36, "x"), meal_id: null },
    ],
  };
  const out = SP.withIntakeParents(tables, { stacks: [stack], mealOf: (id) => (id === meal.id ? meal : null) });
  assert.deepEqual(out.supplement_stack, [stack]);
  assert.deepEqual(out.meal, [meal]);
  assert.notEqual(out.supplement_stack[0], stack, "Kopie, nicht dieselbe Zeile");
  // schon vorhanden → nicht doppelt
  const again = SP.withIntakeParents(out, { stacks: [stack], mealOf: () => meal });
  assert.equal(again.supplement_stack.length, 1);
  assert.equal(again.meal.length, 1);
  // ohne Einnahmen unverändert
  assert.equal(SP.withIntakeParents({ meal: [] }, { stacks: [stack] }).supplement_stack, undefined);
});

test("Zuordnen zu einer Mahlzeit übernimmt deren Uhrzeit (1.96.0)", () => {
  const slots = [{ meal: { id: "m-fr", time: "07:30" } }, { meal: { id: "m-mi", time: null } }];
  assert.equal(SP.mealTimeForTiming("meal:m-fr", slots), "07:30");
  assert.equal(SP.mealTimeForTiming("meal:m-mi", slots), null);
  assert.equal(SP.mealTimeForTiming("meal:fehlt", slots), null);
  assert.equal(SP.mealTimeForTiming("fasted", slots), null);
});

test("Omega-3 zählt als Fett, wenn kein Fett eingetragen ist (1.162.0, wie PC 1.0.227)", () => {
  const cat = catalog();
  cat.pc.supplement.push(
    { id: "s-fish", name: "Omega-3", manufacturer: null, unit: "Kapsel(n)", serving_amount: 1, daily_dose: 0, archived: 0, created_at: T, updated_at: T },
    { id: "s-krill", name: "Krillöl", manufacturer: null, unit: "Kapsel(n)", serving_amount: 1, daily_dose: 0, archived: 0, created_at: T, updated_at: T },
  );
  cat.pc.supplement_value.push(
    { supplement_id: "s-fish", nutrient: "epa", amount: 400 },
    { supplement_id: "s-fish", nutrient: "dha", amount: 200 },
    { supplement_id: "s-krill", nutrient: "fat", amount: 0.5 },
    { supplement_id: "s-krill", nutrient: "omega3_total", amount: 250 },
  );
  cat.pc.supplement_intake.push({ id: "pc-om", date: "2026-11-26", stack_id: null, name: "Mittag", time: "13:38", notes: null, created_at: T, updated_at: T, timing: "independent", meal_id: null });
  cat.pc.supplement_intake_item.push(
    { id: "pc-om1", intake_id: "pc-om", supplement_id: "s-fish", amount: 3, position: 0, created_at: T, updated_at: T },
    { id: "pc-om2", intake_id: "pc-om", supplement_id: "s-krill", amount: 1, position: 1, created_at: T, updated_at: T },
  );
  const db = dbOf(cat, SP.emptySupp());
  const [day] = P.intakesOn(db, "2026-11-26");
  const near = (a, b) => Math.abs(a - b) < 1e-9;
  assert.ok(near(day.items[0].nutrients.fat, 1.8));
  assert.ok(near(day.items[0].nutrients.energy, 16.2));
  assert.equal(day.items[1].nutrients.fat, 0.5);
  assert.ok(near(day.nutrients.fat, 2.3));
  const [t] = P.dailyTotals(db, "2026-11-26", "2026-11-26");
  assert.ok(near(t.fatG, 2.3) && near(t.energyKcal, 16.2) && t.supplements);
  assert.deepEqual(P.withOmega3Fat({ vit_d: 20 }), { vit_d: 20 });
  assert.equal(P.withOmega3Fat({ omega3_total: 1000, dha: 500, energy: 10 }).fat, 1);
});

test("Stack in einer Mahlzeit ohne Verknüpfung gilt als genommen (1.387.0, wie PC 1.0.483)", () => {
  const db = P.makeDb(catalog());
  const stacks = [{ id: "st-1", name: "Morgens 1", items: [{ supplementId: "s-vitd", amount: 2000 }, { supplementId: "s-mag", amount: 200 }] }];
  const intakes = P.intakesOn(db, "2026-11-12");
  assert.equal(D.stacksTakenOn(intakes).size, 0);
  assert.equal(D.stackPickLabel("Morgens 1", D.stacksTakenOn(intakes, stacks), "st-1"), "Morgens 1 – genommen (07:00)");
});
