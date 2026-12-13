import { test } from "node:test";
import assert from "node:assert/strict";
import * as N from "./nutrition.js";
import * as V from "./vendor.js";

// 1.266.1 (wie PC 1.0.330): Gericht als eine Zeile, Rubrik der Lebensmittel

test("Gericht als Spalten nur, wenn vollständig", () => {
  assert.deepEqual(N.dishColumns({ key: "d1", name: " Knoblauchcreme ", portions: 1.5 }), { dish_key: "d1", dish_name: "Knoblauchcreme", dish_portions: 1.5 });
  assert.deepEqual(N.dishColumns(null), {});
  assert.deepEqual(N.dishColumns({ key: "d1", name: " ", portions: 1 }), {});
  assert.deepEqual(N.dishColumns({ key: "d1", name: "X", portions: 0 }), {});
});

test("Mahlzeit am Handy: Zutaten eines Gerichts tragen die Spalten", () => {
  const local = { meals: {}, foods: {}, barcodes: {}, recipes: {}, mealDeletions: {} };
  let n = 0;
  const uuid = () => `00000000-0000-4000-8000-00000000000${++n}`;
  const meal = N.addToMeal({ nutrition: { meals: [] }, pc: {} }, local, { date: "2026-12-09", mealType: "snack", items: [{ foodId: "f1", amount: 100, dish: { key: "d1", name: "Knoblauchcreme", portions: 1 } }, { foodId: "f2", amount: 20 }], time: "14:19" }, { uuid, now: new Date("2026-12-09T13:19:00Z") });
  assert.equal(meal.items[0].dish_key, "d1");
  assert.equal(meal.items[0].dish_name, "Knoblauchcreme");
  assert.equal(meal.items[1].dish_key, undefined, "ohne Gericht keine Spalten");
});

test("Herstellerpaket: Rubrik wird übernommen und geprüft", () => {
  const base = { name: "Zimt", basisUnit: "g", energyKcal: 247, proteinG: 4, carbsG: 50, fatG: 1.2 };
  assert.equal(V.foodRow({ ...base, category: "  Gewürze " }, "id", "2026-12-09T00:00:00.000Z").category, "Gewürze");
  assert.equal("category" in V.foodRow(base, "id", "2026-12-09T00:00:00.000Z"), false);
  assert.throws(() => V.foodRow({ ...base, category: "x".repeat(41) }, "id", "2026-12-09T00:00:00.000Z"), /40/);
});

test("Formular: Rubrik geht in die Zeile, Suche findet sie", () => {
  const f = { ...N.emptyForm(), name: "Kurkuma", values: { energyKcal: "312", proteinG: "9,7", carbsG: "44", fatG: "3,3", fiberG: "", sugarG: "", saturatedFatG: "", saltG: "" }, category: "Gewürze" };
  const c = N.checkForm(f);
  assert.equal(c.ok, true);
  assert.equal(c.values.category, "Gewürze");
  const none = N.checkForm({ ...f, category: "" });
  assert.equal("category" in none.values, false);
  const rows = N.foodRows(new Map([["a", { id: "a", name: "Kurkuma", category: "Gewürze" }], ["b", { id: "b", name: "Apfel" }]]), { query: "gewürze" });
  assert.deepEqual(rows.map((r) => r.f.id), ["a"]);
});
