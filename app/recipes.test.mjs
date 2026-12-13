// Tests für recipes.js (Vorlagen & Rezepte am Handy) – node --test recipes.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import * as RC from "./recipes.js";
import * as N from "./nutrition.js";
import { makeDb } from "./pcdb.js";

const ts = "2026-11-20T08:00:00.000Z";
const oats = { id: "f-oats", name: "Haferflocken", brand: "", basis_unit: "g", energy_kcal: 370, protein_g: 13, carbs_g: 59, fat_g: 7, fiber_g: 10, portion_name: null, portion_amount: null, archived: 0, created_at: ts, updated_at: ts };
const milk = { id: "f-milk", name: "Milch", brand: "", basis_unit: "ml", energy_kcal: 47, protein_g: 3.4, carbs_g: 4.9, fat_g: 1.5, fiber_g: null, portion_name: "Glas", portion_amount: 200, archived: 0, created_at: ts, updated_at: ts };
const vitD = { id: "s-d3", name: "Vitamin D3", unit: "Kapsel(n)", serving_amount: 1, daily_dose: 0, archived: 0, notes: null, created_at: ts, updated_at: ts };

const catalog = () => ({
  nutrition: { foods: [oats, milk], barcodes: {}, meals: [], recipeNames: ["Porridge"] },
  pc: {
    recipe: [{ id: "r-1", name: "Porridge", kind: "recipe", servings: 2, notes: null, archived: 0, created_at: ts, updated_at: ts }],
    recipe_item: [
      { id: "ri-1", recipe_id: "r-1", food_id: "f-oats", amount: 100, position: 0, created_at: ts, updated_at: ts },
      { id: "ri-2", recipe_id: "r-1", food_id: "f-milk", amount: 400, position: 1, created_at: ts, updated_at: ts },
    ],
    recipe_supplement: [{ id: "rs-1", recipe_id: "r-1", supplement_id: "s-d3", amount: 2, position: 0, created_at: ts, updated_at: ts }],
    supplement: [vitD],
    supplement_value: [],
    meal_plan_entry: [{ id: "mp-1", date: "2026-11-24", slot: "breakfast", recipe_id: "r-1", servings: 1, created_at: ts, updated_at: ts }],
  },
});

let n = 0;
const uuid = () => `00000000-0000-7000-8000-${String(++n).padStart(12, "0")}`;
const now = new Date("2026-11-25T10:00:00.000Z");

function setup() {
  const cat = catalog();
  const local = N.emptyLocal();
  const db = () => makeDb(cat, { foods: Object.values(local.foods).map((f) => [f.row.id, f.row]), recipes: RC.phoneRecipes(local) });
  const foods = () => new Map(db().foods);
  const sups = () => db().supplements;
  const list = () => RC.recipeModels(db(), foods(), sups(), local);
  return { cat, local, db, foods, sups, list };
}

test("Liste wie recipe::list: Summen, je Portion, Ballaststoffe mit Anzahl", () => {
  const { list } = setup();
  const [r] = list();
  assert.equal(r.name, "Porridge");
  assert.equal(Math.round(r.energyKcal), 558); // 370 + 188
  const each = RC.perServing(r);
  assert.equal(Math.round(each.energyKcal), 279);
  assert.deepEqual(r.fiber, { value: 10, known: 1, total: 2 });
  assert.equal(r.supplements[0].name, "Vitamin D3");
  assert.equal(r.onPhone, false);
});

test("Prüfregeln wie recipe::save", () => {
  const { list, foods, sups } = setup();
  const names = list().map((r) => ({ id: r.id, name: r.name, kind: r.kind }));
  const d = RC.emptyDraft("recipe");
  d.name = "porridge";
  d.servings = "0,2";
  d.items = [RC.draftItem("f-oats", "0")];
  const bad = RC.checkDraft(d, { foods: foods(), supplements: sups(), names });
  assert.equal(bad.ok, false);
  assert.match(bad.errors.name, /bereits ein Rezept/);
  assert.match(bad.errors.servings, /0,5 und 100/);
  assert.match(bad.errors["items.0.amount"], /0,1 und 20.000/);
  const empty = RC.checkDraft({ ...RC.emptyDraft("meal"), name: "Leer" }, { foods: foods(), names });
  assert.equal(empty.errors.items, "Bitte mindestens ein Lebensmittel hinzufügen.");
  // Portion als Einheit wird in ml umgerechnet; Vorlage hat immer 1 Portion
  const ok = RC.checkDraft({ ...RC.emptyDraft("meal"), name: "Glas Milch", items: [{ ...RC.draftItem("f-milk", "1,5"), unit: "portion" }] }, { foods: foods(), names });
  assert.equal(ok.ok, true);
  assert.equal(ok.value.items[0].amount, 300);
  assert.equal(ok.value.servings, 1);
});

test("Gericht vom PC ändern: IDs bleiben, entfernte Zutat als Löschvermerk, Stand vom Handy gilt", () => {
  const { local, list, foods, sups, cat } = setup();
  const r = list()[0];
  const d = RC.draftFromModel(r);
  d.items = d.items.filter((i) => i.foodId === "f-oats");
  d.items[0].amount = "120";
  d.supplements = [];
  d.name = "Porridge klein";
  const c = RC.checkDraft(d, { foods: foods(), supplements: sups(), names: [] });
  assert.equal(c.ok, true);
  const row = RC.saveRecipe(local, c.value, r, { uuid, now, onPc: true });
  assert.equal(row.id, "r-1");
  assert.equal(row.created_at, ts);
  assert.equal(local.recipes["r-1"].items[0].id, "ri-1");
  const after = list()[0];
  assert.equal(after.name, "Porridge klein");
  assert.equal(after.items.length, 1);
  assert.equal(after.items[0].amount, 120);
  assert.equal(after.supplements.length, 0);
  assert.equal(after.onPhone, true);
  const tables = N.nutritionTables(cat, local);
  assert.equal(tables.recipe[0].name, "Porridge klein");
  assert.deepEqual(
    tables.deleted_record.map((d) => d.id).sort(),
    ["recipe_item:ri-2", "recipe_supplement:rs-1"],
  );
  assert.equal(N.unsentCount(local), 1);
  N.markNutritionSent(local);
  assert.equal(N.unsentCount(local), 0);
  // PC bringt den Stand (gleich neu) mit → Eintrag am Handy entfällt
  cat.pc.recipe = [{ ...cat.pc.recipe[0], name: "Porridge klein", updated_at: now.toISOString() }];
  N.pruneLocal(cat, local, "2026-11-25");
  assert.equal(local.recipes["r-1"], undefined);
});

test("Löschen: Löschvermerk, blendet Gericht und Wochenplan aus, zurücknehmen geht", () => {
  const { local, db, cat } = setup();
  RC.deleteRecipe(local, "r-1", { onPc: true, now });
  const d = db();
  assert.equal(d.pc.recipe.length, 0);
  assert.equal(d.pc.recipe_item.length, 0);
  assert.equal(d.pc.meal_plan_entry.length, 0);
  const tables = N.nutritionTables(cat, local);
  assert.deepEqual(tables.deleted_record, [{ id: "recipe:r-1", table_name: "recipe", record_id: "r-1", deleted_at: now.toISOString() }]);
  N.discardRecipe(local, "r-1");
  assert.equal(db().pc.recipe.length, 1);
  // neu am Handy und noch nicht gesendet: einfach weg, ohne Löschvermerk
  const row = RC.saveRecipe(local, { id: null, name: "Neu", kind: "meal", servings: 1, notes: null, archived: false, items: [{ id: null, foodId: "f-oats", amount: 50 }], supplements: [] }, null, { uuid, now });
  RC.deleteRecipe(local, row.id, { onPc: false, now });
  assert.equal(local.recipes[row.id], undefined);
  assert.equal(local.recipesDeleted[row.id], undefined);
  // neu am Handy, Zutat wieder entfernt: kein Löschvermerk (der PC kennt sie nicht)
  const r2 = RC.saveRecipe(local, { id: null, name: "Zwei", kind: "meal", servings: 1, notes: null, archived: false, items: [{ id: null, foodId: "f-oats", amount: 50 }, { id: null, foodId: "f-milk", amount: 100 }], supplements: [] }, null, { uuid, now });
  const m2 = RC.recipeModels(db(), new Map(db().foods), db().supplements, local).find((x) => x.id === r2.id);
  RC.saveRecipe(local, { ...m2, items: [{ id: m2.items[0].id, foodId: "f-oats", amount: 50 }], supplements: [] }, m2, { uuid, now });
  assert.deepEqual(local.recipes[r2.id].removed, {});
  // nach dem Senden schon: Löschvermerk
  N.markNutritionSent(local);
  const m3 = RC.recipeModels(db(), new Map(db().foods), db().supplements, local).find((x) => x.id === r2.id);
  RC.saveRecipe(local, { ...m3, items: [], supplements: [], name: "Zwei" , items: [{ id: null, foodId: "f-milk", amount: 10 }] }, m3, { uuid, now });
  assert.deepEqual(Object.keys(local.recipes[r2.id].removed), [`recipe_item:${m2.items[0].id}`]);
});

test("Eintragen: Portionen anteilig, Supplemente mit demselben Faktor", () => {
  const { list } = setup();
  const r = list()[0];
  const p = RC.portionItems(r, "1");
  assert.deepEqual(p.items, [
    { foodId: "f-oats", amount: 50 },
    { foodId: "f-milk", amount: 200 },
  ]);
  assert.deepEqual(p.supplements, [{ supplementId: "s-d3", amount: 1 }]);
  assert.throws(() => RC.portionItems(r, "0"), /größer als 0/);
});

test("Archivieren: Liste blendet aus, auf Wunsch am Ende", () => {
  const { local, list } = setup();
  const r = list()[0];
  RC.setArchived(local, r, true, { uuid, now });
  assert.equal(RC.sortedRecipes(list()).length, 0);
  assert.equal(RC.sortedRecipes(list(), { archived: true })[0].archived, true);
});
