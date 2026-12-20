// Tests für pcoverview.js (Overview wie der Rust-Kern) – node --test pcoverview.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import * as P from "./pcdb.js";
import * as O from "./pcoverview.js";
import * as D from "./pcdomain.js";

const ts = "2026-11-01T08:00:00.000Z";
const rows = (t) => (name) => t[name] ?? [];
const W = P.WEIGHT_METRIC_ID;

function catalog() {
  const t = {
    profile: [{ id: 1, name: "Max", height_cm: 180, birth_date: "1986-01-15", sex: "male" }],
    daily_goal: [{ id: "g1", valid_from: "2026-10-01", energy_kcal: 2500, protein_g: 150, sleep_min: 420, steps: 8000, energy_mode: "fixed", calibrate: 0, created_at: ts, updated_at: ts }],
    sleep_log: [
      { id: "s1", date: "2026-11-09", bed_time: "23:30", wake_time: "07:00", sleep_latency_min: 10, awake_min: 20, created_at: ts, updated_at: ts },
      { id: "s2", date: "2026-11-10", bed_time: "23:00", wake_time: "06:30", created_at: ts, updated_at: ts },
    ],
    sleep_nap: [{ id: "n1", date: "2026-11-10", start_time: "13:00", end_time: "13:25", created_at: ts, updated_at: ts }],
    recovery_log: [{ id: "r1", date: "2026-11-10", readiness: 7, stress: 3, created_at: ts, updated_at: ts }],
    neat_day: [{ id: "nd", date: "2026-11-10", steps: 9000, standing_min: 30, office_min: 240 }],
    body_metric: [
      { id: W, name: "Gewicht", unit: "kg", decimals: 1, category: "composition", position: 0 },
      { id: "00000000-0000-7000-8000-000000000005", name: "Bauch", unit: "cm", decimals: 1, category: "circumference", position: 5 },
    ],
    training_plan: [{ id: "p1", name: "Ganzkörper", archived: 0 }],
    training_plan_day: [
      { id: "d1", plan_id: "p1", name: "Tag A", position: 0 },
      { id: "d2", plan_id: "p1", name: "Tag B", position: 1 },
    ],
    training_plan_exercise: [{ id: "pe1", plan_day_id: "d2", exercise_id: "e1", position: 0 }],
    workout: [
      { id: "wo1", date: "2026-11-08", title: "Tag A", duration_min: 60, perceived_exertion: 8, status: "done", start_time: "17:00", plan_day_id: "d1", created_at: ts },
      { id: "wo2", date: "2026-11-10", title: "Laufen", duration_min: 30, status: "done", start_time: "07:00", created_at: ts },
    ],
    workout_exercise: [
      { id: "we1", workout_id: "wo1", exercise_id: "e1", position: 0 },
      { id: "we2", workout_id: "wo2", exercise_id: "e2", position: 0, machine_id: "m-band" },
    ],
    workout_set: [
      { id: "x1", workout_exercise_id: "we1", position: 0, reps: 10, weight_kg: 50, is_warmup: 0 },
      { id: "x2", workout_exercise_id: "we1", position: 1, reps: 8, weight_kg: 60, is_warmup: 0, is_failure: 1 },
      { id: "x3", workout_exercise_id: "we1", position: 2, reps: 12, weight_kg: 20, is_warmup: 1 },
      { id: "x4", workout_exercise_id: "we2", position: 0, duration_seconds: 1800, distance_m: 5000 },
    ],
    meal: [{ id: "m1", date: "2026-11-10", meal_type: "lunch", created_at: ts, updated_at: ts }],
    meal_item: [{ id: "i1", meal_id: "m1", food_id: "f1", amount: 200, position: 0 }],
    supplement_intake: [{ id: "si", date: "2026-11-09" }],
    supplement_intake_item: [{ id: "sii", intake_id: "si", supplement_id: "sp", amount: 1 }],
    checkin_photo: [{ id: "c1", date: "2026-10-20", data: "…" }],
  };
  return {
    pc: P.pcFromRows(rows(t)),
    plans: [
      {
        row: t.training_plan[0],
        days: t.training_plan_day.map((d) => ({ row: d, exercises: t.training_plan_exercise.filter((e) => e.plan_day_id === d.id).map((e) => ({ exerciseId: e.exercise_id })) })),
      },
    ],
    nutrition: { foods: [{ id: "f1", name: "Quark", basis_unit: "g", energy_kcal: 70, protein_g: 12, carbs_g: 4, fat_g: 0.2, fiber_g: null, sugar_g: 4, saturated_fat_g: 0.1, salt_g: 0.1, archived: 0 }] },
    exercises: [
      { id: "e1", name: "Brustpresse", category: "strength", muscle_group: "Brust" },
      { id: "e2", name: "Laufen", category: "cardio" },
    ],
    sports: [],
    body: { measurements: [{ id: "b1", metric_id: W, date: "2026-11-09", value: 80, updated_at: ts }] },
  };
}

test("Overview eines Tages wie overview::for_date", () => {
  const db = P.makeDb(catalog());
  const o = O.overviewFor(db, "2026-11-10");
  assert.equal(o.hasAnyData, true);
  assert.deepEqual(o.workoutsToday.map((w) => w.title), ["Laufen"]);
  assert.equal(o.lastWorkout.title, "Laufen");
  // Schlaf: Zeit im Bett minus Einschlafen und Wachzeit; Nickerchen getrennt
  assert.deepEqual(o.sleepLast7Days.map((s) => s.sleepMin), [420, 450]);
  assert.equal(o.napsLast7Days[0].durationMin, 25);
  assert.equal(o.recoveryToday.readiness, 7);
  assert.equal(o.neatToday.totalMin, 270);
  assert.equal(o.weightLast30Days[0].unit, "kg");
  assert.equal(o.nutritionToday.proteinG, 24);
  assert.equal(o.goal.sleepMin, 420);
  // Volumen: Fail-Satz mit halber letzter Wiederholung, Aufwärmsätze zählen nicht
  const s = O.workoutSummary(db, db.workouts.find((w) => w.id === "wo1"));
  assert.deepEqual([s.setCount, s.volumeKg], [2, 10 * 50 + 7.5 * 60]);
});

test("Dashboard: Wasser, Supplements, letzte Messungen, nächster Plantag, Extras", () => {
  const db = P.makeDb(catalog());
  const d = O.dashboardFor(db, "2026-11-10", catalog().plans);
  assert.deepEqual(d.supplementDays, ["2026-11-09"]);
  assert.equal(d.lastDates.find((l) => l.key === "weight").date, "2026-11-09");
  assert.equal(d.lastDates.find((l) => l.key === "checkin").date, "2026-10-20");
  assert.equal(d.lastDates.find((l) => l.key === "circumference").date, null);
  // nach Tag A folgt Tag B (ohne Termin)
  assert.equal(d.nextPlanDay.dayName, "Tag B");
  assert.equal(d.nextPlanDay.previousDayName, "Tag A");
  assert.deepEqual(d.nextPlanDay.exercises, ["Brustpresse"]);
  assert.equal(d.nextPlanDay.planDayCount, 2);
  assert.equal(d.nextPlanDay.lastDate, null);
  const [e] = d.extras;
  assert.deepEqual([e.items, e.fiberMissing, e.sugarG], [1, 1, 8]);
});

test("Dashboard: Trinkziel zählt alles Getrunkene wie der Wasserhaushalt (1.371.0)", () => {
  const cat = catalog();
  const ts = "2026-11-10T08:00:00.000Z";
  cat.pc.water_intake = [
    { id: "w1", date: "2026-11-10", amount_ml: 500, time: "08:00", created_at: ts, updated_at: ts },
    { id: "w2", date: "2026-11-09", amount_ml: 250, time: null, created_at: ts, updated_at: ts },
  ];
  cat.pc.caffeine_intake = [
    { id: "c1", date: "2026-11-10", time: "09:00", drink_id: "kaffee", label: "Kaffee", ml: 200, mg: 80, in_water: 1, supplement_intake_id: null, created_at: ts, updated_at: ts },
    { id: "c2", date: "2026-11-08", time: "09:00", drink_id: "espresso", label: "Espresso", ml: 30, mg: 60, in_water: 0, supplement_intake_id: null, created_at: ts, updated_at: ts },
  ];
  const db = P.makeDb(cat);
  const d = O.dashboardFor(db, "2026-11-10", cat.plans);
  const day = (date) => d.water.find((w) => w.date === date)?.value ?? null;
  assert.equal(day("2026-11-10"), P.waterDay(db, "2026-11-10").totalMl);
  assert.equal(day("2026-11-10") >= 700, true, "Glas + Kaffee zählen");
  assert.equal(day("2026-11-09"), P.waterDay(db, "2026-11-09").totalMl);
  assert.equal(day("2026-11-08"), null, "Espresso ohne „zählt zum Wasser“ zählt nicht");
});

test("Termin am Wochentag geht vor der Reihenfolge des Plans", () => {
  const cat = catalog();
  // 2026-11-10 ist ein Dienstag (2); Termin Donnerstag (4) für Tag A um 18:00
  cat.pc.training_plan_slot = [{ id: "sl", plan_day_id: "d1", weekday: 4, date: null, time: "18:00" }];
  const n = O.nextPlanDay(P.makeDb(cat), cat.plans, "2026-11-10");
  assert.deepEqual([n.dayName, n.scheduledDate, n.scheduledTime], ["Tag A", "2026-11-12", "18:00"]);
  assert.equal(n.lastDate, "2026-11-08");
  assert.match(D.describeScheduled(n.scheduledDate, n.scheduledTime, "2026-11-10"), /12\.11\.\d* um 18:00 Uhr$/);
});

test("Cardio, Satzprotokoll, Lebensmittel und Rechenregeln vom PC", () => {
  const db = P.makeDb(catalog());
  const cardio = O.cardioSessions(db);
  assert.deepEqual(cardio.map((c) => [c.date, c.durationSeconds]), [["2026-11-10", 1800]]);
  const log = O.setLog(db);
  assert.equal(log.length, 4);
  assert.equal(log[1].isFailure, true);
  // Gerät der Cardio-Übung (1.96.0) im Satzprotokoll, sonst null
  assert.equal(log.at(-1).machineId, "m-band");
  assert.equal(log[0].machineId, null);
  const foods = O.foodsWithUsage(db);
  assert.equal(foods[0].usageCount, 1);
  const ins = O.insightsFor(db, "2026-10-01", "2026-11-10");
  const goals = D.dashboard.weeklyGoals({ today: "2026-11-10", data: ins, cardio, weightKg: 80, planDays: 2, planName: "Ganzkörper", settings: D.dashboard.parseWeekGoals(null) });
  assert.equal(goals.find((g) => g.key === "cardio").value, "120 von 600 MET-min");
  const muscles = D.weeklyMuscleSets(log, O.exercisesOf(db), "2026-11-10", 2);
  assert.deepEqual(muscles.rows.map((r) => [r.group, r.sets]), [["Brust", [2, 0]]]);
});
