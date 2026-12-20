import { test } from "node:test";
import assert from "node:assert/strict";
import * as CF from "./caffeinedata.js";

let n = 0;
const uuid = () => `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`;
const now = new Date("2026-11-14T10:00:00Z");
const catalog = () => ({
  pc: {
    caffeine_intake: [
      { id: "c-pc", date: "2026-11-14", time: "07:30", drink_id: "espresso", label: "Espresso", ml: 30, mg: 63, in_water: 0, supplement_intake_id: null, created_at: "2026-11-14T07:30:00Z", updated_at: "2026-11-14T07:30:00Z" },
      { id: "c-link", date: "2026-11-14", time: "09:00", drink_id: "monster", label: "Monster Energy", ml: 500, mg: 160, in_water: 1, supplement_intake_id: "s1", created_at: "2026-11-14T09:00:00Z", updated_at: "2026-11-14T09:00:00Z" },
    ],
  },
});

test("Koffein: eintragen, Prüfungen wie caffeine.rs, löschen und senden", () => {
  const c = catalog();
  const l = CF.emptyCaffeineLocal();
  CF.addIntake(c, l, { date: "2026-11-14", time: "08:15", drinkId: "filter", label: "Filterkaffee", ml: 200, mg: 90 }, { uuid, now });
  assert.deepEqual(CF.intakesOn(c, l, "2026-11-14").map((i) => i.time), ["07:30", "08:15", "09:00"]);
  assert.throws(() => CF.addIntake(c, l, { date: "2026-11-14", time: "8 Uhr", drinkId: "filter", label: "x", ml: 200, mg: 90 }, { uuid, now }), /HH:MM/);
  assert.throws(() => CF.addIntake(c, l, { date: "2026-11-14", time: "08:00", drinkId: "pre", label: "Pre", ml: null, mg: 1200 }, { uuid, now }), /1000 mg/);
  assert.throws(() => CF.deleteIntake(c, l, "c-link"), /Supplemente/);
  // seit 1.193.0: mit dropLinked löschbar, der verknüpfte Supplement-Eintrag entfällt mit
  const dropped = [];
  const l0 = CF.emptyCaffeineLocal();
  CF.deleteIntake(c, l0, "c-link", now, { dropLinked: (id) => dropped.push(id) });
  assert.equal(dropped.length, 1);
  assert.equal(CF.intakesOn(c, l0, "2026-11-14").some((i) => i.id === "c-link"), false);
  CF.deleteIntake(c, l, "c-pc", now);
  const t = CF.caffeineTables(l);
  assert.equal(t.caffeine_intake.length, 1);
  assert.deepEqual(Object.keys(t.caffeine_intake[0]), CF.CAFFEINE_COLUMNS);
  assert.equal(t.deleted_record[0].id, "caffeine_intake:c-pc");
  assert.equal(CF.unsentCaffeine(l), 2);
  CF.markCaffeineSent(l);
  assert.equal(CF.unsentCaffeine(l), 0);
});

test("Koffein aus Nutrition wie caffeine::list_with_nutrition", () => {
  const stored = CF.intakesOn(catalog(), CF.emptyCaffeineLocal(), "2026-11-14");
  const day = {
    date: "2026-11-14",
    intakes: [
      // Pre-Workout nüchtern ohne Uhrzeit: 200 mg → 07:30 angenommen
      { id: "pre", name: "Meta X 2.0", timing: "fasted", time: null, mealId: null, nutrients: { caffeine: 200, vit_c: 5 }, createdAt: "2026-11-14T08:00:00Z" },
      // Supplement-Eintrag der Schnellerfassung am PC: zählt nur einmal (über caffeine_intake)
      { id: "s1", name: "Koffein · Monster Energy", timing: "independent", time: "09:00", mealId: null, nutrients: { caffeine: 160 } },
      // zur Mahlzeit ohne eigene Uhrzeit → Uhrzeit der Mahlzeit
      { id: "mit-essen", name: "Mittags", timing: "meal", time: null, mealId: "m1", nutrients: { caffeine: 50.04 } },
      // ohne Koffein: fehlt
      { id: "vitd", name: "Vitamin D", timing: "independent", time: "10:00", mealId: null, nutrients: { vit_d: 25 } },
    ],
    meals: [
      { id: "m1", mealType: "lunch", name: null, time: "12:10", values: { caffeine: 30 } },
      { id: "m2", mealType: "dinner", name: null, time: null, values: { caffeine: 0 } },
      // Kaffee mit Milch als Lebensmittel (1.126.0): 250 ml mit 40 mg je 100 ml
      { id: "m3", mealType: "snack", name: null, time: "15:30", values: {}, items: [{ caffeineMg: 100 }, { caffeineMg: null }] },
    ],
    fast: { id: "f1", values: { caffeine: 40 } },
  };
  const all = CF.dayIntakes(stored, day);
  const brief = all.map((i) => [i.time, i.label, i.mg, i.source, i.timeEstimated]);
  assert.deepEqual(brief, [
    ["07:30", "Espresso", 63, "calculator", false],
    ["07:30", "Meta X 2.0", 200, "supplement", true],
    ["08:00", "Fasttracking (Tag)", 40, "fasttracking", true],
    ["09:00", "Monster Energy", 160, "calculator", false],
    ["12:10", "Mittags", 50, "supplement", false],
    ["12:10", "Mittagessen", 30, "meal", false],
    ["15:30", "Snack", 100, "meal", false],
  ]);
  assert.equal(CF.mealCaffeineMg({ values: { caffeine: 20 }, items: [{ caffeineMg: 12.34 }] }), 32.3);
  assert.equal(CF.mealCaffeineMg({ values: {}, items: [] }), null);
  assert.equal(CF.assumedTime("unbekannt"), "08:00");
  assert.equal(CF.caffeineMg({ caffeine: -1 }), null);
});

test("Einschlafzeit aus dem Schlafeintrag wie fallAsleepClock am PC", () => {
  assert.equal(CF.fallAsleepClock("22:40", 20), "23:00");
  assert.equal(CF.fallAsleepClock("23:50", 25), "00:15");
  assert.equal(CF.fallAsleepClock("22:40", 0), "22:40");
  assert.equal(CF.fallAsleepClock("", 10), null);
});

test("Einnahme ändern (1.100.0): eigene und vom PC, nicht die der PC-Schnellerfassung", () => {
  const catalog = { pc: { caffeine_intake: [
    { id: "pc-1", date: "2026-11-22", time: "08:00", drink_id: "espresso", label: "Espresso", ml: 30, mg: 63, in_water: 0, supplement_intake_id: null, created_at: "a", updated_at: "a" },
    { id: "pc-2", date: "2026-11-22", time: "09:00", drink_id: "espresso", label: "Espresso", ml: 30, mg: 63, in_water: 1, supplement_intake_id: "si-1", created_at: "a", updated_at: "a" },
  ] } };
  const local = CF.emptyCaffeineLocal();
  CF.updateIntake(catalog, local, "pc-1", { time: "08:30", drinkId: "filter", label: "Filterkaffee", ml: 200, mg: 90 }, new Date("2026-11-22T10:00:00Z"));
  const row = CF.intakesOn(catalog, local, "2026-11-22").find((x) => x.id === "pc-1");
  assert.equal(row.time, "08:30");
  assert.equal(row.mg, 90);
  assert.equal(CF.unsentCaffeine(local), 1);
  assert.throws(() => CF.updateIntake(catalog, local, "pc-2", { time: "09:30", drinkId: "espresso", label: "Espresso", ml: 30, mg: 63 }), /Supplemente/);
  // seit 1.193.0: ändern geht, Verknüpfung entfällt wie am PC
  const drop = [];
  CF.updateIntake(catalog, local, "pc-2", { time: "09:30", drinkId: "espresso", label: "Espresso", ml: 30, mg: 63 }, new Date("2026-11-22T10:00:00Z"), { dropLinked: (id) => drop.push(id) });
  assert.deepEqual(drop, ["si-1"]);
  const r2 = CF.intakesOn(catalog, local, "2026-11-22").find((x) => x.id === "pc-2");
  assert.equal(r2.time, "09:30");
  assert.throws(() => CF.updateIntake(catalog, local, "pc-1", { time: "8 Uhr", drinkId: "espresso", label: "Espresso", ml: 30, mg: 63 }), /HH:MM/);
});

test("Koffein zählt mit seiner Menge zum Wasserhaushalt (02.12.2026, wie PC Schnellerfassung)", () => {
  const c = catalog();
  const l = CF.emptyCaffeineLocal();
  const mit = CF.addIntake(c, l, { date: "2026-11-14", time: "11:55", drinkId: "monster", label: "Monster Energy", ml: 500, mg: 160 }, { uuid, now });
  const ohne = CF.addIntake(c, l, { date: "2026-11-14", time: "12:00", drinkId: "pre", label: "Pre-Workout", ml: null, mg: 200 }, { uuid, now });
  const aus = CF.addIntake(c, l, { date: "2026-11-14", time: "12:05", drinkId: "filter", label: "Filterkaffee", ml: 200, mg: 90, inWater: false }, { uuid, now });
  assert.equal(l.rows[mit].row.in_water, 1);
  assert.equal(l.rows[ohne].row.in_water, 0);
  assert.equal(l.rows[aus].row.in_water, 0);
  // Ändern behält die Zuordnung
  CF.updateIntake(c, l, mit, { time: "11:58", drinkId: "monster", label: "Monster Energy", ml: 500, mg: 160 }, now);
  assert.equal(l.rows[mit].row.in_water, 1);
});

test("Tee als Zusatz zum Wasser zählt mit der Uhrzeit seines Glases (1.364.0, wie PC 1.0.439)", () => {
  const day = {
    date: "2026-12-20",
    intakes: [],
    fast: null,
    meals: [
      {
        id: "box",
        mealType: "other",
        name: "Zusätze (Tee, Sirups)",
        time: null,
        values: {},
        waterAddons: true,
        createdAt: "x",
        items: [
          { id: "t1", foodName: "Schwarztee", caffeineMg: 56.75 },
          { id: "t2", foodName: "Pfefferminztee", caffeineMg: null },
        ],
      },
    ],
    glasses: [
      { id: "g1", time: "08:10", addon: { itemId: "t1" } },
      { id: "g2", time: "09:00", addon: null },
    ],
  };
  const out = CF.nutritionIntakes(day);
  assert.equal(out.length, 1);
  assert.equal(out[0].label, "Schwarztee");
  assert.equal(out[0].time, "08:10");
  assert.equal(out[0].timeEstimated, false);
  assert.equal(out[0].mg, 56.8);
});
