// Tests für pcdb.js (Rechnung wie der Rust-Kern) – node --test pcdb.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import * as P from "./pcdb.js";

const W = P.WEIGHT_METRIC_ID;
const ts = "2026-11-01T08:00:00.000Z";
const rows = (t) => (name) => t[name] ?? [];

function catalog(extra = {}) {
  const t = {
    profile: [{ id: 1, name: "Max", height_cm: 180, birth_year: 1986, birth_date: "1986-01-15", sex: "male", life_phase: null }],
    daily_goal: [
      { id: "g1", valid_from: "2026-10-01", energy_kcal: 2500, protein_g: 150, carbs_g: null, fat_g: null, energy_mode: "fixed", calibrate: 1, water_l: 3, created_at: ts, updated_at: ts },
    ],
    neat_day: [{ id: "n1", date: "2026-11-10", steps: 10000, standing_min: 60, office_min: 300 }],
    meal: [{ id: "m1", date: "2026-11-10", meal_type: "lunch", name: null, time: "12:00", created_at: ts, updated_at: ts }],
    meal_item: [{ id: "i1", meal_id: "m1", food_id: "f1", amount: 200, position: 0, created_at: ts, updated_at: ts }],
    meal_value: [{ id: "v1", meal_id: "m1", nutrient: "protein", amount: 10 }],
    water_intake: [
      { id: "w1", date: "2026-11-10", amount_ml: 500, time: "08:00", created_at: "2026-11-10T07:00:00.000Z", updated_at: ts },
      { id: "w2", date: "2026-11-10", amount_ml: 330, time: "09:00", created_at: "2026-11-10T08:00:00.000Z", updated_at: ts },
    ],
    caffeine_intake: [{ id: "c1", date: "2026-11-10", label: "Tee", ml: 250, in_water: 1, time: "10:00", created_at: ts }],
    settings: [{ key: "water_glass_ml", value: "500", updated_at: ts }],
    workout: [{ id: "wo1", date: "2026-11-10", title: "Kraft", duration_min: 60, perceived_exertion: 8, status: "done", start_time: "17:00", created_at: ts }],
    workout_exercise: [{ id: "we1", workout_id: "wo1", exercise_id: "e1", position: 0 }],
    workout_set: [{ id: "s1", workout_exercise_id: "we1", position: 0, reps: 10, weight_kg: 50 }],
    ...extra,
  };
  return {
    pc: P.pcFromRows(rows(t)),
    nutrition: { foods: [{ id: "f1", name: "Reis", basis_unit: "g", energy_kcal: 130, protein_g: 2.5, carbs_g: 28, fat_g: 0.3, archived: 0 }] },
    exercises: [{ id: "e1", name: "Brustpresse", category: "strength" }],
    sports: [],
    body: { measurements: [{ id: "b1", metric_id: W, date: "2026-11-09", value: 80, updated_at: ts }] },
  };
}

test("Tagesziel, Mahlzeit und Tagessumme wie am PC", () => {
  const db = P.makeDb(catalog());
  const g = P.goalFor(db, "2026-11-10");
  assert.equal(g.energyKcal, 2500);
  assert.equal(g.waterL, 3);
  assert.equal(P.goalFor(db, "2026-09-30"), null);
  const day = P.mealDay(db, "2026-11-10");
  assert.equal(day.meals.length, 1);
  assert.equal(day.meals[0].energyKcal, 260);
  assert.equal(day.meals[0].proteinG, 15);
  const [t] = P.dailyTotals(db, "2026-11-01", "2026-11-30");
  assert.deepEqual([t.date, t.energyKcal, t.proteinG, t.mealCount], ["2026-11-10", 260, 15, 1]);
});

test("Energieverbrauch: Mifflin, Schritte, Tätigkeiten, Kraft mit 40 %", () => {
  const db = P.makeDb(catalog());
  const e = P.energyFor(db, "2026-11-10");
  // Mifflin: 10×80 + 6,25×180 − 5×40 + 5 = 1730; Grundbedarf × 1,2 = 2076
  assert.equal(e.bmrKcal, 1730);
  assert.equal(e.baselineKcal, 2076);
  assert.equal(e.step.kcal, 320); // 10.000 × 80 × 0,0004
  assert.equal(e.activityKcal, 40); // Stehen 0,5 × 80 × 1 h; Büro zählt nicht
  assert.equal(e.trainingKcal, 160); // (6 − 1) × 80 × 1 h × 0,4
  assert.equal(e.totalKcal, 2076 + 320 + 40 + 160);
  assert.match(e.calibrationNote, /mindestens 14/);
});

test("Cardio-Block: Laufen aus Tempo, Rad aus Watt", () => {
  const person = { weightKg: 70, sex: "male", age: 40 };
  const run = P.blockEnergy("run", { duration_seconds: 1800, distance_m: 6000 }, null, person);
  assert.equal(run.method, "pace");
  assert.ok(Math.abs(run.kcal - (((0.2 * 200 + 3.5) / 3.5 - 1) * 70 * 30) / 60) < 1e-9);
  const bike = P.blockEnergy("cycle", { duration_seconds: 3600, power_w: 150 }, null, person);
  assert.equal(bike.method, "power");
  assert.equal(P.inferKind("Laufband Gehen"), "walk");
});

test("Wasser: Glas mit eigener Menge aus dem Tagesverlauf, Glasgröße bleibt", () => {
  const cat = catalog();
  const local = P.emptyWaterLocal();
  const db = () => P.makeDb(cat, P.phoneWater(local));
  const before = P.waterDay(db(), "2026-11-10");
  P.addWaterGlass(db(), local, "2026-11-10", 330, "11:16", { uuid: () => "00000000-0000-7000-8000-0000000000a1" });
  const day = P.waterDay(db(), "2026-11-10");
  assert.equal(day.totalMl, before.totalMl + 330);
  assert.equal(day.glassMl, before.glassMl);
  assert.equal(day.glasses.at(-1).time, "11:16");
  assert.throws(() => P.addWaterGlass(db(), local, "2026-11-10", 300, null, { uuid: () => "x" }));
});

test("Wasser: Gläser vom PC, Koffein-Getränke, am Handy ändern und senden", () => {
  const cat = catalog();
  const local = P.emptyWaterLocal();
  let n = 0;
  const uuid = () => `00000000-0000-7000-8000-00000000000${++n}`;
  const db = () => P.makeDb(cat, P.phoneWater(local));
  let day = P.waterDay(db(), "2026-11-10");
  assert.deepEqual([day.glasses.length, day.totalMl, day.glassMl], [2, 1080, 500]);
  P.setWaterCount(db(), local, "2026-11-10", 3, "11:00", { uuid });
  day = P.waterDay(db(), "2026-11-10");
  assert.equal(day.totalMl, 1580);
  // zwei herausnehmen: das neue Glas verschwindet, das Glas vom PC bekommt einen Löschvermerk
  P.setWaterCount(db(), local, "2026-11-10", 1, null, { uuid });
  assert.deepEqual(Object.keys(local.rows), []);
  assert.deepEqual(Object.keys(local.deleted), ["w2"]);
  P.setGlassMl(local, 330);
  assert.throws(() => P.setGlassMl(local, 300));
  P.setGlassMl(local, 250); // 0,25 l seit 1.316.0 bzw. 1.0.378
  P.setGlassMl(local, 330);
  const t = P.waterTables(local);
  assert.equal(t.deleted_record[0].id, "water_intake:w2");
  assert.equal(t.settings[0].value, "330");
  assert.equal(P.unsentWater(local), 2);
  P.markWaterSent(local);
  assert.equal(P.unsentWater(local), 0);
  // neuer Export ohne w2: Löschvermerk ist erledigt
  const later = catalog({ water_intake: [] });
  P.pruneWater(later, local);
  assert.deepEqual(local.deleted, {});
});

test("Wasser des Tages mit Koffein-Getränken vom Handy (02.12.2026)", () => {
  const phone = {
    caffeine: {
      rows: [
        { id: "c-handy", date: "2026-11-10", label: "Monster Energy", ml: 500, in_water: 1, time: "11:55", created_at: ts },
        { id: "c-ohne", date: "2026-11-10", label: "Espresso", ml: 30, in_water: 0, time: "12:00", created_at: ts },
      ],
      deleted: ["c1"],
    },
  };
  const day = P.waterDay(P.makeDb(catalog(), phone), "2026-11-10");
  // c1 (Tee vom PC) ist am Handy gelöscht, der Espresso zählt nicht zum Wasser
  assert.deepEqual(day.drinks.map((d) => d.id), ["c-handy"]);
  assert.equal(day.totalMl, 500 + 330 + 500);
  // ohne Handy-Einträge wie bisher nur der PC
  assert.deepEqual(P.waterDay(P.makeDb(catalog()), "2026-11-10").drinks.map((d) => d.id), ["c1"]);
});

test("Wasser mit Zusatz (1.360.0, wie PC 1.0.431): Tee zählt einmal, Schnellwahl, Löschen", () => {
  const tee = { id: "f2", name: "Pfefferminztee", basis_unit: "ml", energy_kcal: 1, protein_g: 0, carbs_g: 0.2, fat_g: 0, archived: 0 };
  const cat = catalog({
    meal: [
      { id: "m1", date: "2026-11-10", meal_type: "lunch", name: null, time: "12:00", created_at: ts, updated_at: ts },
      { id: "m2", date: "2026-11-09", meal_type: "snack", name: null, time: "15:00", created_at: ts, updated_at: ts },
    ],
    meal_item: [
      { id: "i1", meal_id: "m1", food_id: "f1", amount: 200, position: 0, created_at: ts, updated_at: ts },
      { id: "i2", meal_id: "m1", food_id: "f2", amount: 500, position: 1, created_at: ts, updated_at: ts },
      { id: "i3", meal_id: "m2", food_id: "f2", amount: 250, position: 0, created_at: ts, updated_at: ts },
    ],
    water_intake: [
      { id: "w1", date: "2026-11-10", amount_ml: 500, time: "12:00", addon_item_id: "i2", created_at: "2026-11-10T07:00:00.000Z", updated_at: ts },
      { id: "w9", date: "2026-11-09", amount_ml: 250, time: "15:00", addon_item_id: "i3", created_at: "2026-11-09T07:00:00.000Z", updated_at: ts },
    ],
    caffeine_intake: [],
  });
  cat.nutrition.foods.push(tee);
  const local = P.emptyWaterLocal();
  const db = () => P.makeDb(cat, P.phoneWater(local));
  let day = P.waterDay(db(), "2026-11-10");
  assert.deepEqual(day.glasses[0].addon, { itemId: "i2", mealId: "m1", foodId: "f2", label: "Pfefferminztee", amount: 500, basisUnit: "ml" });
  assert.equal(day.foodDrinks.length, 0, "Tee am Glas zählt nicht noch einmal");
  assert.equal(day.totalMl, 500);
  assert.deepEqual(day.recentAddons, [{ foodId: "f2", amount: 500, glassMl: 500 }], "je Lebensmittel einmal, neueste zuerst");
  assert.equal(P.glassAddonItem(db(), local, "w1"), "i2");
  // neues Glas mit Zusatz vom Handy: Spalte addon_item_id geht mit
  P.addWaterGlass(db(), local, "2026-11-10", 250, "16:00", { uuid: () => "00000000-0000-7000-8000-0000000000b1", addonItemId: "i1" });
  assert.equal(P.waterTables(local).water_intake[0].addon_item_id, "i1");
  day = P.waterDay(db(), "2026-11-10");
  assert.equal(day.glasses.at(-1).addon.itemId, "i1");
  // ohne Zusatz keine Spalte (ältere PC-Stände)
  P.addWaterGlass(db(), local, "2026-11-10", 250, "17:00", { uuid: () => "00000000-0000-7000-8000-0000000000b2" });
  assert.equal("addon_item_id" in P.waterTables(local).water_intake[1], false);
});

test("Liste und geöffnete Einheit zählen dieselben Übungen (1.400.2)", () => {
  const w = { id: "w1", date: "2026-12-31", title: "UK", status: "done" };
  const ex = (id) => ({ id, workout_id: "w1", exercise_id: "e1", position: 0 });
  const s = (id, we) => ({ id, workout_exercise_id: we, position: 0, reps: 10, weight_kg: 50 });
  const cat = { pc: { workout: [w], workout_exercise: [ex("a"), ex("b")], workout_set: [s("s1", "a"), s("s2", "a"), s("s3", "b")] } };
  const db = P.makeDb(cat, { workouts: { workout: [w], workout_exercise: [ex("a")], workout_set: [s("s1", "a")] } });
  assert.deepEqual(db.wexByWorkout.get("w1").map((r) => r.id), ["a"]);
  assert.deepEqual(db.setsByWex.get("a").map((r) => r.id), ["s1"]);
  assert.equal(db.setsByWex.has("b"), false);
  assert.equal(P.makeDb(cat).wexByWorkout.get("w1").length, 2);
});
