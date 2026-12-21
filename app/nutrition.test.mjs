// Tests Etikett-Scanner und Ernährung am Handy: node --test nutrition.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import * as L from "./label.js";
import * as N from "./nutrition.js";
import * as C from "./core.js";

const SKYR = [
  "NÖM Skyr Drink Heidelbeere",
  "Durchschnittliche Nährwerte pro 100 ml",
  "Brennwert 228 kJ / 54 kcal",
  "Fett <0,5 g",
  "davon gesättigte Fettsäuren 0,2 g",
  "Kohlenhydrate 4,O g",
  "davon Zucker 3,6 g",
  "Ballaststoffe 0,4g",
  "Eiweiß",
  "8,4 g",
  "Salz 0,11 g",
  "Magnesium 38 mg (10%*)",
  "350 g e (330 ml)",
  "4 069366 486145",
];
const SKYR_VALUES = { energyKcal: 54, fatG: 0.5, saturatedFatG: 0.2, carbsG: 4, sugarG: 3.6, fiberG: 0.4, proteinG: 8.4, saltG: 0.11 };

test("Etikett: Nährwerttabelle je 100 ml, Packung, Strichcode, Magnesium", () => {
  const scan = L.parseLabel(SKYR.join("\n"));
  assert.equal(scan.basis, "ml");
  assert.deepEqual(scan.values, SKYR_VALUES);
  assert.deepEqual(scan.lessThan, ["fatG"]);
  assert.equal(scan.packageAmount, 330);
  assert.equal(scan.barcode, "4069366486145");
  assert.equal(L.extrasNote(scan, "ml"), "Je 100 ml: Magnesium 38 mg");
  assert.equal(L.guessName(SKYR), "NÖM Skyr Drink Heidelbeere");
});

test("Etikett: spaltenweise gelesen (iPhone „Text scannen“)", () => {
  const text = [
    "Nährwerte je 100 ml",
    "Brennwert",
    "Fett",
    "davon gesättigte Fettsäuren",
    "Kohlenhydrate",
    "davon Zucker",
    "Ballaststoffe",
    "Eiweiß",
    "Salz",
    "228 kJ / 54 kcal",
    "<0,5 g",
    "0,2 g",
    "4,0 g",
    "3,6 g",
    "0,4 g",
    "8,4 g",
    "0,11 g",
  ].join("\n");
  const scan = L.parseLabel(text);
  assert.deepEqual(scan.values, SKYR_VALUES);
  assert.equal(scan.packageAmount, null);
});

test("Etikett: kJ → kcal, Natrium → Salz, Prüfziffer", () => {
  const scan = L.parseLabel(["je 100 g", "Energie 1046 kJ", "Fett 12 g", "Kohlenhydrate 30 g", "Eiweiß 5 g", "Natrium 400 mg", "Inhalt 1 kg"]);
  assert.equal(scan.values.energyKcal, 250);
  assert.equal(scan.values.saltG, 1);
  assert.equal(scan.packageAmount, 1000);
  assert.equal(L.validBarcode("40170725"), true);
  assert.equal(L.validBarcode("4069366486146"), false);
  assert.equal(L.normalizeRow("Kohlenhydrate 4 , O g"), "Kohlenhydrate 4,0 g");
});

const T0 = "2026-11-12T08:00:00.000Z";
const pcFood = { id: "f-pc", name: "Haferflocken", brand: "", basis_unit: "g", energy_kcal: 372, protein_g: 13.5, carbs_g: 58.7, fat_g: 7, fiber_g: 10, sugar_g: 0.7, saturated_fat_g: 1.3, salt_g: 0.01, portion_name: null, portion_amount: null, notes: null, archived: 0, created_at: T0, updated_at: T0 };
const exportText = (extra = {}) =>
  JSON.stringify({
    format: "performance-os-export", formatVersion: 2, schemaVersion: 54, appVersion: "1.0.120", exportedAt: "2026-11-12T09:00:00.000Z",
    tables: {
      food: [pcFood, { ...pcFood, id: "f-arch", name: "Alt", archived: 1 }],
      settings: [{ key: "strichcode.40170725", value: "f-pc", updated_at: T0 }, { key: "water_glass_ml", value: "500", updated_at: T0 }],
      meal: [
        { id: "m-pc", date: "2026-11-12", meal_type: "breakfast", time: "07:30", notes: null, created_at: T0, updated_at: T0, name: null },
        { id: "m-old", date: "2026-10-01", meal_type: "lunch", time: null, notes: null, created_at: T0, updated_at: T0, name: null },
      ],
      recipe: [{ id: "r1", name: "Bowl", kind: "meal", servings: 1, notes: null, archived: 0, created_at: T0, updated_at: T0 }],
      ...extra,
    },
  });

let n = 0;
const uuid = () => `00000000-0000-7000-8000-${String(++n).padStart(12, "0")}`;
const now = new Date("2026-11-12T10:00:00.000Z");

test("Export: Lebensmittel, Strichcodes, letzte Mahlzeiten, Rezeptnamen", () => {
  const cat = C.parseExport(exportText());
  assert.deepEqual(cat.nutrition.foods.map((f) => f.id), ["f-pc"]);
  assert.deepEqual(cat.nutrition.barcodes, { "40170725": "f-pc" });
  assert.deepEqual(cat.nutrition.meals.map((m) => m.id), ["m-pc"]);
  assert.deepEqual(cat.nutrition.recipeNames, ["Bowl"]);
  const local = N.emptyLocal();
  assert.equal(N.foodByBarcode(cat, local, "40170725").name, "Haferflocken");
  assert.equal(N.searchFoods(cat, local, "hafer")[0].id, "f-pc");
});

test("Scan speichern, tracken, an vorhandene PC-Mahlzeit anhängen, Rückgabedatei", () => {
  const cat = C.parseExport(exportText());
  const local = N.emptyLocal();
  const form = N.scanToForm(L.parseLabel(SKYR), SKYR);
  assert.equal(form.portionAmount, "330");
  const saved = N.saveFood(cat, local, form, { uuid, now });
  assert.equal(saved.ok, true);
  assert.equal(saved.food.basis_unit, "ml");
  assert.equal(saved.food.brand, "");
  assert.equal(N.foodByBarcode(cat, local, "4069366486145").id, saved.food.id);

  // 1 Packung zum Frühstück: PC-Mahlzeit des Tages wird weiterverwendet
  const amount = N.amountOf(saved.food, "1", "portion");
  assert.equal(amount, 330);
  const meal = N.addToMeal(cat, local, { date: "2026-11-12", mealType: "breakfast", items: [{ foodId: saved.food.id, amount }] }, { uuid, now });
  assert.equal(meal.row.id, "m-pc");
  // Abendessen: neue Mahlzeit
  const dinner = N.addToMeal(cat, local, { date: "2026-11-12", mealType: "dinner", items: [{ foodId: "f-pc", amount: 80 }] }, { uuid, now });
  assert.notEqual(dinner.row.id, "m-pc");
  const day = N.dayOverview(cat, local, "2026-11-12");
  assert.equal(day.length, 2);
  assert.equal(Math.round(day[0].total.kcal), 178);

  assert.equal(N.unsentCount(local), 4); // Lebensmittel, Strichcode, 2 Einträge
  const doc = C.buildReturnFile(cat, [], [], now, N.nutritionTables(cat, local));
  const t = doc.tables;
  assert.deepEqual(t.food.map((f) => f.id).sort(), [saved.food.id, "f-pc"].sort());
  assert.deepEqual(t.settings, [{ key: "strichcode.4069366486145", value: saved.food.id, updated_at: now.toISOString() }]);
  assert.equal(t.meal.find((m) => m.id === "m-pc").updated_at, T0, "PC-Mahlzeit unverändert");
  assert.equal(t.meal_item.length, 2);
  assert.ok(t.meal_item.every((i) => !("sent" in i) && i.position >= 1000));
  assert.deepEqual(Object.keys(t.food[0]), Object.keys(pcFood), "Spalten wie die Datenbank");

  N.markNutritionSent(local);
  assert.equal(N.unsentCount(local), 0);
  assert.throws(() => C.buildReturnFile(cat, [], [], now, N.nutritionTables(cat, local)), /nichts zu senden/);
  assert.equal(N.nutritionTables(cat, local, { all: true }).meal_item.length, 2);
});

test("Gleicher Name + Marke: vorhandenes Lebensmittel wird aktualisiert, kein zweites", () => {
  const cat = C.parseExport(exportText());
  const local = N.emptyLocal();
  const form = { ...N.foodToForm(pcFood), id: null };
  form.values.energyKcal = "370";
  const r = N.saveFood(cat, local, form, { uuid, now });
  assert.equal(r.food.id, "f-pc");
  assert.equal(r.merged, true);
  assert.equal(r.food.energy_kcal, 370);
  assert.equal(r.food.created_at, T0);
});

test("Formular: Grenzen wie die Datenbank", () => {
  const f = N.emptyForm();
  f.name = "X";
  f.values = { energyKcal: "950", fatG: "1", saturatedFatG: "2", carbsG: "60", sugarG: "70", fiberG: "", proteinG: "50", saltG: "abc" };
  f.portionName = "Riegel";
  f.barcode = "123";
  const r = N.checkForm(f);
  assert.equal(r.ok, false);
  assert.deepEqual(Object.keys(r.errors).sort(), ["barcode", "energyKcal", "portionAmount", "proteinG", "saltG", "saturatedFatG", "sugarG"].sort());
});

test("Gericht: Rezept mit freiem Namen, Portionen anteilig eintragen", () => {
  const cat = C.parseExport(exportText());
  const local = N.emptyLocal();
  const dish = { name: "Bowl", servings: "2", items: [{ foodId: "f-pc", amount: "100", unit: "base" }] };
  assert.equal(Math.round(N.dishTotal(cat, local, dish).kcal), 372);
  const recipe = N.saveDishAsRecipe(cat, local, dish, { uuid, now });
  assert.equal(recipe.name, "Bowl (2)");
  assert.equal(recipe.kind, "recipe");
  const items = N.dishPortionItems(cat, local, dish, "1");
  assert.deepEqual(items, [{ foodId: "f-pc", amount: 50 }]);
  const t = N.nutritionTables(cat, local);
  assert.equal(t.recipe_item[0].amount, 100);
  assert.equal(t.food[0].id, "f-pc");
  assert.throws(() => N.saveDishAsRecipe(cat, local, { ...dish, items: [{ foodId: "f-pc", amount: "", unit: "base" }] }, { uuid, now }), /Menge/);
});

test("Gericht mit Supplementen (1.125.0): Zeilen recipe_supplement, auch ohne Lebensmittel", () => {
  const cat = C.parseExport(exportText());
  const local = N.emptyLocal();
  const dish = { name: "D3 morgens", servings: "1", items: [], supplements: [{ supplementId: "s-d3", amount: 2 }] };
  const recipe = N.saveDishAsRecipe(cat, local, dish, { uuid, now });
  assert.equal(recipe.kind, "meal");
  const t = N.nutritionTables(cat, local);
  assert.equal(t.recipe_supplement.length, 1);
  assert.equal(t.recipe_supplement[0].supplement_id, "s-d3");
  assert.equal(t.recipe_supplement[0].recipe_id, recipe.id);
  assert.equal(t.recipe_supplement[0].amount, 2);
  assert.throws(() => N.saveDishAsRecipe(cat, local, { name: "Leer", servings: "1", items: [], supplements: [] }, { uuid, now }), /keine Zutaten/);
});

test("Aufräumen: alte übertragene Mahlzeiten und vom PC übernommene Lebensmittel", () => {
  const cat = C.parseExport(exportText());
  const local = N.emptyLocal();
  N.addToMeal(cat, local, { date: "2026-10-20", mealType: "lunch", items: [{ foodId: "f-pc", amount: 50 }] }, { uuid, now });
  N.addToMeal(cat, local, { date: "2026-11-11", mealType: "lunch", items: [{ foodId: "f-pc", amount: 50 }] }, { uuid, now });
  N.markNutritionSent(local);
  N.pruneLocal(cat, local, "2026-11-12");
  assert.deepEqual(Object.values(local.meals).map((m) => m.row.date), ["2026-11-11"]);
});

// ------------------------------------------------------------------ 1.2.1: Lesefehler, Plausibilität

test("Lesefehler in Zahlen werden korrigiert, Vitamin B12 bleibt", () => {
  assert.equal(L.normalizeRow("Fett l2,S g"), "Fett 12,5 g");
  assert.equal(L.normalizeRow("Eiweiß 1O,2 g"), "Eiweiß 10,2 g");
  assert.equal(L.normalizeRow("Eiweiß 8,2 9"), "Eiweiß 8,2 g");
  assert.equal(L.normalizeRow("Ballaststoffe 3,1 q"), "Ballaststoffe 3,1 g");
  assert.equal(L.normalizeRow("Brennwert 1S20 kJ"), "Brennwert 1520 kJ");
  assert.equal(L.normalizeRow("Vitamin B12 2,5 µg"), "Vitamin B12 2,5 µg");
  assert.equal(L.normalizeRow("Inhalt 1l"), "Inhalt 1l");
});

test("unscharf gelesene Bezeichnungen werden erkannt", () => {
  const scan = L.parseLabel([
    "Nährwerte je 100 g",
    "Brennwert 1520 kJ / 363 kcal",
    "Fet 12,5 g",
    "davon gesattigte Fettsauren 3,1 g",
    "Kohlenhyd rate 45,0 g",
    "davon Zuckor 4,0 g",
    "Ba1laststoffe 3,1",
    "Eiwelß 8,2 g",
    "Saiz 0,9 g",
  ]);
  assert.deepEqual(scan.values, {
    energyKcal: 363, fatG: 12.5, saturatedFatG: 3.1, carbsG: 45, sugarG: 4, fiberG: 3.1, proteinG: 8.2, saltG: 0.9,
  });
});

test("fehlendes Komma und falscher Brennwert werden repariert", () => {
  const scan = L.repairScan(L.parseLabel(["Brennwert 1520 kJ / 860 kcal", "Fett 125 g", "Kohlenhydrate 45 g", "Eiweiß 8,2 g"]));
  assert.equal(scan.values.fatG, 12.5);
  assert.equal(scan.values.energyKcal, 363);
  assert.deepEqual(scan.corrected, ["fatG", "energyKcal"]);
  assert.deepEqual(L.checkValues(scan.values, scan.energyKj), {});
});

test("Plausibilität: Hinweise je Feld", () => {
  const w = L.checkValues({ energyKcal: 500, fatG: 2, saturatedFatG: 3, carbsG: 10, sugarG: 12, proteinG: 5 });
  assert.ok(w.saturatedFatG && w.sugarG && w.energyKcal);
  assert.deepEqual(L.checkValues({ energyKcal: 54, fatG: 0.5, carbsG: 4, sugarG: 3.6, proteinG: 8.4, saltG: 0.11 }, 228), {});
});

test("Bewertung bevorzugt vollständige, stimmige Scans", () => {
  const good = L.repairScan(L.parseLabel(["Nährwerte je 100 g", "Brennwert 363 kcal", "Fett 12,5 g", "Kohlenhydrate 45 g", "Eiweiß 8,2 g"]));
  const bad = L.repairScan(L.parseLabel(["Brennwert 363 kcal", "Fett 2 g"]));
  assert.ok(L.scanScore(good) > L.scanScore(bad));
});

// ------------------------------------------------------------------ 1.2.2: vor dem Senden bearbeiten

test("offene Einträge ändern, verschieben und verwerfen", () => {
  let n = 0;
  const uuid = () => `id-${++n}`;
  const now = new Date("2026-11-12T12:00:00");
  const food = { id: "f1", name: "Skyr", brand: null, basis_unit: "g", energy_kcal: 60, protein_g: 11, carbs_g: 4, fat_g: 0.2, portion_amount: null };
  const catalog = { nutrition: { foods: [food], barcodes: {}, meals: [], recipeNames: [] } };
  const local = N.emptyLocal();
  const meal = N.addToMeal(catalog, local, { date: "2026-11-12", mealType: "breakfast", items: [{ foodId: "f1", amount: 150 }, { foodId: "f1", amount: 50 }] }, { uuid, now });
  const [a, b] = meal.items;
  // Menge
  N.updateItem(catalog, local, meal.row.id, a.id, { amount: 200 }, { uuid, now });
  assert.equal(local.meals[meal.row.id].items[0].amount, 200);
  // andere Mahlzeit und anderer Tag: gleiche ID, neue Mahlzeit
  const target = N.updateItem(catalog, local, meal.row.id, b.id, { mealType: "dinner", date: "2026-11-11" }, { uuid, now });
  assert.equal(target.row.meal_type, "dinner");
  assert.equal(target.row.date, "2026-11-11");
  assert.equal(target.items[0].id, b.id);
  assert.equal(target.items[0].meal_id, target.row.id);
  const days = N.unsentDays(catalog, local);
  assert.deepEqual(days.map((d) => d.date), ["2026-11-12", "2026-11-11"]);
  // letzter Eintrag weg → leere Mahlzeit entfällt
  N.updateItem(catalog, local, meal.row.id, a.id, { mealType: "dinner", date: "2026-11-11" }, { uuid, now });
  assert.equal(local.meals[meal.row.id], undefined);
  assert.equal(target.items.length, 2);
  assert.throws(() => N.updateItem(catalog, local, target.row.id, a.id, { amount: 0 }, { uuid, now }), /Menge/);
  assert.throws(() => N.updateItem(catalog, local, target.row.id, a.id, { date: "12.11.2026" }, { uuid, now }), /Datum/);
  // seit 1.193.0: gesendete Einträge lassen sich ändern und gehen wieder an den PC
  N.markNutritionSent(local);
  assert.equal(N.unsentDays(catalog, local).length, 0);
  N.updateItem(catalog, local, target.row.id, a.id, { amount: 10 }, { uuid, now });
  assert.equal(target.items.find((i) => i.id === a.id).amount, 10);
  assert.equal(N.unsentDays(catalog, local).length, 1);
});

test("Lebensmittel verwerfen nur, wenn nicht in Gebrauch", () => {
  const local = N.emptyLocal();
  local.foods.f2 = { row: { id: "f2", name: "Neu" }, sent: false };
  local.barcodes["4006381333931"] = { foodId: "f2", updatedAt: "x", sent: false };
  local.dish.items.push({ foodId: "f2", amount: "100", unit: "base" });
  assert.throws(() => N.discardFood(local, "f2"), /verwendet/);
  local.dish.items = [];
  N.discardFood(local, "f2");
  assert.equal(local.foods.f2, undefined);
  assert.deepEqual(local.barcodes, {});
});

test("Auswahl einer Mahlzeit: als Gericht speichern und in einen anderen Tag kopieren (1.19.0)", () => {
  let k = 0;
  const id = () => `id-${++k}`;
  const now = new Date("2026-11-14T18:00:00Z");
  const food = { id: "f1", name: "Skyr", brand: "Billa", basis_unit: "g", energy_kcal: 58, protein_g: 9.5, carbs_g: 4, fat_g: 0.5 };
  const chia = { id: "f2", name: "Chia-Samen", brand: null, basis_unit: "g", energy_kcal: 480, protein_g: 20, carbs_g: 5, fat_g: 33 };
  const catalog = { nutrition: { foods: [food, chia], barcodes: {}, meals: [], recipeNames: ["Skyr-Bowl"] } };
  const local = N.emptyLocal();
  const row = N.saveItemsAsDish(catalog, local, "Skyr-Bowl", [{ foodId: "f1", amount: 500 }, { foodId: "f2", amount: 2 }], { uuid: id, now });
  assert.equal(row.kind, "meal", "1 Portion = Vorlage wie am PC");
  assert.equal(row.name, "Skyr-Bowl (2)", "Name wird eindeutig");
  assert.deepEqual(local.recipes[row.id].items.map((i) => [i.food_id, i.amount]), [["f1", 500], ["f2", 2]]);
  assert.throws(() => N.saveItemsAsDish(catalog, local, "", [{ foodId: "f1", amount: 5 }], { uuid: id, now }), /Namen/);
  assert.throws(() => N.saveItemsAsDish(catalog, local, "X", [], { uuid: id, now }), /mindestens ein/);
  const meal = N.copyItemsTo(catalog, local, { date: "2026-11-20", mealType: "dinner", items: [{ foodId: "f2", amount: 2 }] }, { uuid: id, now });
  assert.equal(meal.row.date, "2026-11-20");
  assert.equal(meal.row.meal_type, "dinner");
  assert.equal(meal.items.length, 1);
  assert.equal(meal.items[0].amount, 2);
  assert.throws(() => N.copyItemsTo(catalog, local, { date: "20.11.", mealType: "dinner", items: [{ foodId: "f2", amount: 2 }] }, { uuid: id, now }), /Datum/);
  assert.throws(() => N.copyItemsTo(catalog, local, { date: "2026-11-20", mealType: "x", items: [{ foodId: "f2", amount: 2 }] }, { uuid: id, now }), /Mahlzeit/);
});

// ------------------------------------------------------------------ 1.47.0: Mahlzeitenliste und Uhrzeit

test("Mahlzeitenliste vom PC: eigene Mahlzeiten, abgewählte Standardmahlzeit, Uhrzeit ohne Vorgabe", () => {
  let n = 0;
  const uuid = () => `m-${++n}`;
  const now = new Date("2026-11-16T09:30:00");
  const food = { id: "f1", name: "Skyr", brand: null, basis_unit: "g", energy_kcal: 60, protein_g: 11, carbs_g: 4, fat_g: 0.2, portion_amount: null };
  const pcMeal = { id: "pc-1", date: "2026-11-16", meal_type: "other", name: "Pre-Workout", time: "17:00", notes: null, created_at: "x", updated_at: "x" };
  const catalog = { nutrition: { foods: [food], barcodes: {}, meals: [pcMeal], recipeNames: [] } };
  const settings = new Map([
    ["meal_name.breakfast", "Mahlzeit 1"],
    ["meal_hidden", '["snack"]'],
    ["meal_extra", '["Pre-Workout","Spät"]'],
  ]);
  N.setMealConfig(settings);
  try {
    assert.deepEqual(
      N.mealChoices("breakfast").map((c) => c.label),
      // Workout-Mahlzeiten stehen seit 1.0.181 / Handy 1.104.0 immer zur Wahl (nach den eigenen)
      ["Mahlzeit 1", "Mittagessen", "Abendessen", "Spät", "Pre-Workout", "Intra-Workout", "Post-Workout", "Sonstiges"],
    );
    assert.ok(N.mealChoices("snack").some((c) => c.value === "snack"), "vorhandene Wahl bleibt");
    assert.equal(N.suggestMealType(15), "breakfast", "abgewählter Snack → erste Mahlzeit");
    const local = N.emptyLocal();
    // Eigene Mahlzeit vom PC wird weiterverwendet (mit ihrer Uhrzeit)
    const pre = N.addToMeal(catalog, local, { date: "2026-11-16", mealType: N.extraKey("Pre-Workout"), items: [{ foodId: "f1", amount: 100 }], time: null }, { uuid, now });
    assert.equal(pre.row.id, "pc-1");
    assert.equal(pre.row.time, "17:00");
    assert.equal(N.mealKeyOf(pre.row), "x:Pre-Workout");
    // Neue eigene Mahlzeit ohne Uhrzeit bleibt ohne Uhrzeit; später eingetragene Uhrzeit wird ergänzt
    const late = N.addToMeal(catalog, local, { date: "2026-11-16", mealType: "x:Spät", items: [{ foodId: "f1", amount: 50 }], time: null }, { uuid, now });
    assert.deepEqual([late.row.meal_type, late.row.name, late.row.time], ["other", "Spät", null]);
    assert.equal(N.mealTimeFor(catalog, local, "2026-11-16", "x:Spät"), null);
    N.addToMeal(catalog, local, { date: "2026-11-16", mealType: "x:Spät", items: [{ foodId: "f1", amount: 50 }], time: "21:15" }, { uuid, now });
    assert.equal(late.row.time, "21:15");
    assert.equal(N.mealTimeFor(catalog, local, "2026-11-16", "x:Pre-Workout"), "17:00");
    assert.throws(() => N.addToMeal(catalog, local, { date: "2026-11-16", mealType: "lunch", items: [{ foodId: "f1", amount: 5 }], time: "25:00" }, { uuid, now }), /Uhrzeit/);
    assert.equal(N.mealLabel("x:Spät"), "Spät");
    assert.equal(N.mealLabel("breakfast"), "Mahlzeit 1");
  } finally {
    N.setMealConfig(new Map());
  }
});

test("Mahlzeit im Tagesverlauf verschieben (1.130.0): Uhrzeit wird gesendet, auch ohne neue Lebensmittel", () => {
  const pcMeal = { id: "m1", date: "2026-11-24", meal_type: "lunch", name: null, time: "12:00", notes: null, created_at: "2026-11-24T10:00:00.000Z", updated_at: "2026-11-24T10:00:00.000Z" };
  const cat = { nutrition: { foods: [], meals: [pcMeal] } };
  const local = N.emptyLocal();
  assert.equal(N.unsentCount(local), 0);
  N.setMealTime(cat, local, "m1", "13:15", new Date("2026-11-24T12:30:00Z"));
  assert.equal(local.meals.m1.row.time, "13:15");
  assert.equal(N.unsentCount(local), 1);
  const tables = N.nutritionTables(cat, local);
  assert.equal(tables.meal.length, 1);
  assert.equal(tables.meal[0].time, "13:15");
  assert.equal(tables.meal[0].updated_at, "2026-11-24T12:30:00.000Z");
  assert.equal(tables.meal_item, undefined);
  assert.throws(() => N.setMealTime(cat, local, "m1", "25:00"), /gültige Uhrzeit/);
  assert.throws(() => N.setMealTime(cat, local, "fehlt", "10:00"), /nicht mehr/);
  // nach dem Senden und neuen PC-Daten gilt wieder die Zeile vom PC
  N.markNutritionSent(local);
  assert.equal(N.unsentCount(local), 0);
  N.pruneLocal({ nutrition: { foods: [], meals: [{ ...pcMeal, time: "13:15", updated_at: "2026-11-24T12:30:00.000Z" }] } }, local, "2026-11-24");
  assert.equal(local.meals.m1, undefined);
});

test("Lebensmittel: Fettsäuren, Stärke und Wasser (1.163.0, wie PC 1.0.228)", () => {
  const f = N.emptyForm();
  Object.assign(f, { name: "Olivenöl", basis: "ml" });
  Object.assign(f.values, { energyKcal: "820", proteinG: "0", carbsG: "0", fatG: "91" });
  Object.assign(f.details, { monoFatG: "67,4", polyFatG: "9,5", waterG: "" });
  const ok = N.checkForm(f);
  assert.equal(ok.ok, true);
  assert.equal(ok.values.mono_fat_g, 67.4);
  assert.equal(ok.values.poly_fat_g, 9.5);
  assert.equal(ok.values.water_g, null);
  assert.equal(ok.values.trans_fat_g, null);
  const back = N.foodToForm({ ...ok.values, id: "x", basis_unit: "ml" });
  assert.equal(back.details.monoFatG, "67,4");
  assert.equal(back.details.waterG, "");
  f.details.waterG = "120";
  const bad = N.checkForm(f);
  assert.equal(bad.ok, false);
  assert.ok(bad.errors["d.waterG"]);
});

// ------------------------------------------------------------------ Löschen auch am PC (1.190.0)
const pcItem = (id, meal_id = "m-pc") => ({ id, meal_id, food_id: "f-pc", amount: 50, position: 0, created_at: T0, updated_at: T0 });

test("PC-Mahlzeit am Handy löschen: Löschvermerk, ausblenden, senden, Rückgängig, aufräumen", () => {
  const cat = C.parseExport(exportText({ meal_item: [pcItem("i1"), pcItem("i2")] }));
  assert.equal(cat.pc.meal_item.length, 2);
  const local = N.emptyLocal();
  const t = new Date("2026-11-12T11:00:00.000Z");

  // ein Eintrag: nur dieser ist weg, die Mahlzeit bleibt
  assert.equal(N.deleteMealItems(cat, local, ["i1"], t), 1);
  assert.deepEqual(N.deletedMealIds(local), ["i1"]);
  assert.equal(N.unsentCount(local), 1);
  // der zweite: jetzt ist die Mahlzeit leer und wird mit gelöscht
  assert.equal(N.deleteMealItems(cat, local, ["i2"], t), 1);
  assert.deepEqual(N.deletedMealIds(local).sort(), ["i1", "i2", "m-pc"]);
  // doppelt löschen zählt nicht
  assert.equal(N.deleteMealItems(cat, local, ["i2"], t), 0);

  const tables = N.nutritionTables(cat, local);
  assert.deepEqual(
    tables.deleted_record.map((d) => d.id).sort(),
    ["meal:m-pc", "meal_item:i1", "meal_item:i2"],
  );
  assert.ok(tables.deleted_record.every((d) => d.deleted_at === t.toISOString() && d.record_id && d.table_name));
  const doc = C.buildReturnFile(cat, [], [], now, tables);
  assert.equal(doc.tables.deleted_record.length, 3);

  // Rückgängig nimmt die Vermerke zurück
  N.undoDeleted(local, ["i2", "m-pc"]);
  assert.deepEqual(N.deletedMealIds(local), ["i1"]);

  // gesendet + der PC hat die Zeile nicht mehr → Vermerk entfällt; solange der PC sie noch hat, bleibt er
  N.markNutritionSent(local);
  assert.equal(N.unsentCount(local), 0);
  N.pruneLocal(cat, local, "2026-11-12");
  assert.deepEqual(N.deletedMealIds(local), ["i1"], "PC hat i1 noch");
  const after = C.parseExport(exportText({ meal_item: [pcItem("i2")] }));
  N.pruneLocal(after, local, "2026-11-12");
  assert.deepEqual(N.deletedMealIds(local), []);
});

test("Schon gesendeter Handy-Eintrag lässt sich löschen, der PC bekommt den Vermerk", () => {
  const cat = C.parseExport(exportText());
  const local = N.emptyLocal();
  const meal = N.addToMeal(cat, local, { date: "2026-11-12", mealType: "dinner", items: [{ foodId: "f-pc", amount: 80 }] }, { uuid, now });
  N.markNutritionSent(local);
  const itemId = meal.items[0].id;
  assert.equal(N.deleteMealItems(cat, local, [itemId], now), 1);
  assert.equal(local.meals[meal.row.id], undefined, "leere Mahlzeit ist weg");
  const ids = N.nutritionTables(cat, local).deleted_record.map((d) => d.id).sort();
  assert.deepEqual(ids, [`meal:${meal.row.id}`, `meal_item:${itemId}`]);
});

test("Noch nicht gesendeter Handy-Eintrag: einfach weg, kein Vermerk für den PC", () => {
  const cat = C.parseExport(exportText());
  const local = N.emptyLocal();
  const meal = N.addToMeal(cat, local, { date: "2026-11-12", mealType: "dinner", items: [{ foodId: "f-pc", amount: 80 }] }, { uuid, now });
  assert.equal(N.deleteMealItems(cat, local, [meal.items[0].id], now), 1);
  assert.deepEqual(N.deletedMealIds(local), []);
  assert.equal(N.nutritionTables(cat, local).deleted_record, undefined);
});

test("Ganze Mahlzeit über ihre ID löschen – auch ohne Einträge (nur Fasttracking-Werte) und am PC (1.192.1)", async () => {
  const FT = await import("./fastdata.js");
  const t = new Date("2026-11-29T20:00:00.000Z");
  // PC-Mahlzeit ohne Einträge (nur Werte): Löschvermerk, sofort ausgeblendet
  const cat = C.parseExport(exportText());
  const local = N.emptyLocal();
  assert.equal(N.deleteMeal(cat, local, "m-pc", t), true);
  assert.deepEqual(N.deletedMealIds(local), ["m-pc"]);
  assert.equal(N.deleteMeal(cat, local, "m-pc", t), false, "doppelt zählt nicht");
  assert.equal(N.deleteMeal(cat, local, "gibt-es-nicht", t), false);
  // PC-Mahlzeit mit Einträgen: alle Einträge und die Mahlzeit
  const cat2 = C.parseExport(exportText({ meal_item: [pcItem("i1"), pcItem("i2")] }));
  const l2 = N.emptyLocal();
  assert.equal(N.deleteMeal(cat2, l2, "m-pc", t), true);
  assert.deepEqual(N.deletedMealIds(l2).sort(), ["i1", "i2", "m-pc"]);
  // Handy-Mahlzeit ohne Einträge, nie gesendet: einfach weg, kein Löschvermerk
  const l3 = N.emptyLocal();
  l3.meals.mx = { row: { id: "mx", date: "2026-11-29", meal_type: "breakfast" }, items: [] };
  assert.equal(N.deleteMeal(cat, l3, "mx", t), true);
  assert.equal(l3.meals.mx, undefined);
  assert.deepEqual(N.deletedMealIds(l3), []);
  // Fasttracking-Werte der Mahlzeit am Handy verwerfen, andere bleiben
  const fast = FT.normFast({ values: { v1: { table: "meal_value", row: { id: "v1", meal_id: "mx" } }, v2: { table: "meal_value", row: { id: "v2", meal_id: "my" } }, v3: { table: "nutrition_day_value", row: { id: "v3" } } } });
  assert.equal(FT.dropMealValues(fast, "mx"), 1);
  assert.deepEqual(Object.keys(fast.values).sort(), ["v2", "v3"]);
});

// ------------------------------------------------------------------ 1.209.0: Menge in der Liste ändern

test("Menge in der Liste: Handy-Eintrag direkt, PC-Eintrag als neuerer Stand", () => {
  let n = 0;
  const uuid = () => `id-${++n}`;
  const now = new Date("2026-12-01T15:00:00");
  const food = { id: "f1", name: "Skyr", brand: null, basis_unit: "g", energy_kcal: 60, protein_g: 11, carbs_g: 4, fat_g: 0.2, portion_amount: null };
  const pcMeal = { id: "pm", date: "2026-12-01", meal_type: "lunch", time: "12:00", notes: null, name: null, created_at: "x", updated_at: "2026-12-01T11:00:00Z" };
  const pcItem = { id: "pi", meal_id: "pm", food_id: "f1", amount: 100, position: 0, created_at: "x", updated_at: "2026-12-01T11:00:00Z" };
  const catalog = { nutrition: { foods: [food], barcodes: {}, meals: [pcMeal], recipeNames: [] }, pc: { meal: [pcMeal], meal_item: [pcItem] } };
  const local = N.emptyLocal();
  const own = N.addToMeal(catalog, local, { date: "2026-12-01", mealType: "dinner", items: [{ foodId: "f1", amount: 150 }] }, { uuid, now });
  N.markNutritionSent(local);
  N.setItemAmount(catalog, local, own.items[0].id, 175.44, now);
  assert.equal(own.items[0].amount, 175.4);
  assert.equal(own.items[0].sent, false);
  // Eintrag vom PC: Kopie mit gleicher ID und neuerem Stand in der Handy-Mahlzeit
  const m = N.setItemAmount(catalog, local, "pi", 80, now);
  assert.equal(m.row.id, "pm");
  assert.equal(m.fromPc, true);
  assert.equal(m.items[0].id, "pi");
  assert.equal(m.items[0].amount, 80);
  assert.ok(m.items[0].updated_at > pcItem.updated_at);
  assert.equal(pcItem.amount, 100);
  // zweite Änderung trifft die Kopie
  N.setItemAmount(catalog, local, "pi", 90, now);
  assert.equal(local.meals.pm.items.length, 1);
  assert.equal(local.meals.pm.items[0].amount, 90);
  assert.throws(() => N.setItemAmount(catalog, local, "pi", 0, now), /Menge/);
  assert.throws(() => N.setItemAmount(catalog, local, "weg", 10, now), /nicht mehr/);
});

test("Neues Lebensmittel aus der Suche: ohne Werte unvollständig, volles Formular vervollständigt (1.347.0)", async () => {
  const QF = (await import("./pcdomain.js")).quickFood;
  const cat = C.parseExport(exportText());
  const local = N.emptyLocal();
  const d = QF.emptyQuickFood("Bio Protein Snack");
  d.ingredients = "Erdnüsse, Salz";
  d.ean = "4005009101709";
  const q = N.quickFoodForm(d, QF);
  assert.equal(q.ok, true);
  assert.equal(q.incomplete, true);
  const saved = N.saveFood(cat, local, q.form, { uuid, now });
  assert.equal(saved.ok, true);
  assert.equal(saved.food.incomplete, 1);
  assert.equal(saved.food.notes, "Zutaten: Erdnüsse, Salz.");
  assert.equal(N.foodByBarcode(cat, local, "4005009101709").id, saved.food.id);
  assert.deepEqual(N.incompleteFoodRows(cat, local).map((f) => f.id), [saved.food.id]);
  // Bearbeitung: Grundwerte leer, nach dem Ausfüllen vollständig
  const form = N.foodToForm(saved.food);
  assert.equal(form.values.energyKcal, "");
  Object.assign(form.values, { energyKcal: "407", proteinG: "25", carbsG: "30", fatG: "18" });
  const done = N.saveFood(cat, local, form, { uuid, now });
  assert.equal(done.ok, true);
  assert.equal(done.food.incomplete, 0);
  assert.deepEqual(N.incompleteFoodRows(cat, local), []);
});

test("Suche vorbereiten (1.372.0): Hintergrund, einmal je Katalog, geänderte Namen werden gefunden", async () => {
  const cat = C.parseExport(exportText());
  const local = N.emptyLocal();
  N.warmFoodSearch(cat);
  N.warmFoodSearch(cat); // zweiter Aufruf mit demselben Katalog: nichts Neues
  await new Promise((r) => setTimeout(r, 5));
  assert.equal(N.searchFoods(cat, local, "hafer")[0].id, "f-pc");
  cat.nutrition.foods[0].name = "Dinkelflocken";
  assert.deepEqual(N.searchFoods(cat, local, "hafer"), []);
  assert.equal(N.searchFoods(cat, local, "dinkel")[0].id, "f-pc");
  N.warmFoodSearch(null); // ohne Katalog: kein Fehler
});
