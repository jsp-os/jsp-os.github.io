// Tests: node --test plannedmeals.test.mjs (1.100.0, geplante Mahlzeiten wie repo/planned_meal.rs)
import { test } from "node:test";
import assert from "node:assert/strict";
import * as N from "./nutrition.js";

let n = 0;
const uuid = () => `00000000-0000-7000-8000-${String(++n).padStart(12, "0")}`;
const now = new Date("2026-11-22T17:00:00Z");
const oats = { id: "f-1", name: "Haferflocken", basis_unit: "g", energy_kcal: 372, protein_g: 13.5, carbs_g: 58.7, fat_g: 7, archived: 0 };
const catalog = () => ({
  nutrition: { foods: [oats], barcodes: {}, meals: [], recipeNames: [] },
  pc: {
    planned_meal: [{ id: "pc-p", date: "2026-11-22", meal_type: "dinner", name: null, time: "19:30", notes: null, created_at: "a", updated_at: "2026-11-22T10:00:00Z" }],
    planned_meal_item: [{ id: "pc-i", planned_meal_id: "pc-p", food_id: "f-1", amount: 100, position: 0, created_at: "a", updated_at: "a" }],
  },
});

test("Planen, verschieben, bestätigen und senden", () => {
  const c = catalog();
  const l = N.emptyLocal();
  const pcPlan = N.plannedOn(c, l, "2026-11-22");
  assert.equal(pcPlan.length, 1);
  assert.ok(Math.abs(pcPlan[0].energyKcal - 372) < 1e-9);
  assert.throws(() => N.savePlanned(c, l, { date: "2026-11-22", mealKey: "snack", time: "", items: [{ foodId: "f-1", amount: 50 }] }, { uuid, now }), /Uhrzeit/);
  assert.throws(() => N.savePlanned(c, l, { date: "2026-11-22", mealKey: "snack", time: "16:00", items: [] }, { uuid, now }), /mindestens ein/);
  const p = N.savePlanned(c, l, { date: "2026-11-22", mealKey: "snack", time: "16:00", items: [{ foodId: "f-1", amount: 50 }] }, { uuid, now });
  N.savePlanned(c, l, { id: p.row.id, date: "2026-11-22", mealKey: "snack", time: "16:00", items: [{ foodId: "f-1", amount: 30 }] }, { uuid, now });
  assert.equal(N.plannedOn(c, l, "2026-11-22").find((x) => x.id === p.row.id).items.length, 2);
  // geplant zählt nicht als gegessen
  assert.equal(Object.keys(l.meals).length, 0);
  N.movePlanned(c, l, "pc-p", "20:15", now);
  assert.equal(N.plannedOn(c, l, "2026-11-22").find((x) => x.id === "pc-p").time, "20:15");
  const meal = N.confirmPlanned(c, l, "pc-p", { uuid, now });
  assert.equal(meal.row.time, "20:15");
  assert.equal(meal.items.length, 1);
  assert.ok(l.plannedDeleted["pc-p"]);
  const t = N.nutritionTables(c, l);
  assert.equal(t.planned_meal.length, 1);
  assert.equal(t.planned_meal_item.length, 2);
  assert.deepEqual(t.deleted_record.map((d) => d.id), ["planned_meal:pc-p"]);
  assert.equal(N.unsentCount(l), 3);
  N.markNutritionSent(l);
  // PC hat den Plan gelöscht bzw. noch nicht: Übertragenes entfällt nach dem Laden
  N.pruneLocal({ ...c, pc: { planned_meal: [], planned_meal_item: [] } }, l, "2026-11-22");
  assert.equal(Object.keys(l.planned).length, 0);
  assert.equal(Object.keys(l.plannedDeleted).length, 0);
});

test("Lebensmittel aus einer geplanten Mahlzeit entfernen", () => {
  const c = catalog();
  const l = N.emptyLocal();
  const p = N.savePlanned(c, l, { date: "2026-11-23", mealKey: "lunch", time: "12:30", items: [{ foodId: "f-1", amount: 50 }, { foodId: "f-1", amount: 20 }] }, { uuid, now });
  N.removePlannedItem(c, l, p.row.id, p.items[0].id, now);
  assert.equal(N.plannedOn(c, l, "2026-11-23")[0].items.length, 1);
  N.removePlannedItem(c, l, p.row.id, p.items[0].id, now);
  assert.equal(N.plannedOn(c, l, "2026-11-23").length, 0);
});
