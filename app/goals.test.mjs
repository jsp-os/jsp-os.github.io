import { test } from "node:test";
import assert from "node:assert/strict";
import * as GL from "./goals.js";
import * as P from "./pcdb.js";

let n = 0;
const uuid = () => `0199bbbb-0000-7000-8000-${String(++n).padStart(12, "0")}`;
const T = "2026-11-14T10:00:00.000Z";
const pcGoal = { id: "pc-g1", valid_from: "2026-10-01", energy_kcal: 2400, protein_g: 180, carbs_g: null, fat_g: null, sleep_min: 450, weight_kg: null, steps: 10000, notes: "vom PC", created_at: T, updated_at: T, energy_mode: "fixed", energy_adjust_kcal: null, energy_adjust_percent: null, calibrate: 1, protein_g_per_kg: null, protein_pct: null, carbs_pct: null, fat_pct: null, water_l: 3 };
const draft = (over) => ({ ...GL.toDraft(null, "2026-11-14"), ...over });

test("Tagesziele (1.28.0): Prüfregeln wie goals::save", () => {
  const l = GL.emptyGoals();
  const save = (d) => GL.saveGoal(l, [pcGoal], d, { uuid, now: new Date(T) });
  assert.throws(() => save(draft({})), /mindestens ein Ziel/);
  assert.throws(() => save(draft({ energyKcal: "300" })), /zwischen 500/);
  assert.throws(() => save(draft({ energyKcal: "2000,5" })), /ganze Zahl/);
  assert.throws(() => save(draft({ proteinUnit: "pct", proteinG: "30" })), /festen Wert im Feld Energie/);
  assert.throws(() => save(draft({ energyKcal: "2000", proteinUnit: "pct", proteinG: "60", fatUnit: "pct", fatG: "50" })), /höchstens 100 %/);
  assert.throws(() => save(draft({ validFrom: "2026-10-01", steps: "8000" })), /bereits Ziele/);
  assert.throws(() => save(draft({ energyMode: "dynamic", direction: "deficit", adjustAmount: "" })), /Höhe des Defizits/);
  assert.throws(() => save(draft({ energyMode: "dynamic", direction: "deficit", adjustUnit: "percent", adjustAmount: "60" })), /zwischen -50 und 50/);
  const e = (() => {
    try {
      save(draft({ waterL: "20" }));
    } catch (err) {
      return err;
    }
  })();
  assert.equal(e.field, "waterL");
});

test("Tagesziele (1.28.0): fest mit Prozent, dynamisch, Zusammenführen, Löschen, Senden", () => {
  const l = GL.emptyGoals();
  const r1 = GL.saveGoal(l, [pcGoal], draft({ energyKcal: "2000", proteinUnit: "pct", proteinG: "30", fatUnit: "pct", fatG: "25", sleepHours: "7,5", waterL: "2,5" }), { uuid, now: new Date(T) });
  assert.equal(r1.protein_g, 150);
  assert.equal(r1.fat_g, 56);
  assert.equal(r1.protein_pct, 30);
  assert.equal(r1.sleep_min, 450);
  assert.equal(r1.water_l, 2.5);
  const r2 = GL.saveGoal(l, [pcGoal, r1], draft({ validFrom: "2026-11-20", energyMode: "dynamic", direction: "deficit", adjustAmount: "400", proteinUnit: "perKg", proteinG: "2" }), { uuid, now: new Date(T) });
  assert.equal(r2.energy_adjust_kcal, -400);
  assert.equal(r2.energy_kcal, null);
  assert.equal(r2.protein_g_per_kg, 2);

  const cat = { pc: { daily_goal: [pcGoal] } };
  let db = P.makeDb(cat, { goals: GL.phoneGoals(l) });
  assert.deepEqual(db.goals.map((g) => g.valid_from), ["2026-11-20", "2026-11-14", "2026-10-01"]);
  assert.equal(P.goalFor(db, "2026-11-15").energyKcal, 2000);
  assert.equal(P.goalFor(db, "2026-11-21").energyMode, "dynamic");

  // Zielstand vom PC bearbeiten: Notiz bleibt, gleiche ID
  const ed = GL.editDraft(P.goalFor(db, "2026-10-05"));
  assert.equal(ed.id, "pc-g1");
  assert.equal(ed.sleepHours, "7,5");
  const r3 = GL.saveGoal(l, db.goals, { ...ed, steps: "12000" }, { uuid, now: new Date(T) });
  assert.equal(r3.notes, "vom PC");
  assert.equal(r3.steps, 12000);

  GL.deleteGoal(l, r2.id, new Set(["pc-g1"]));
  GL.deleteGoal(l, "pc-g1", new Set(["pc-g1"]), new Date(T));
  db = P.makeDb(cat, { goals: GL.phoneGoals(l) });
  assert.deepEqual(db.goals.map((g) => g.id), [r1.id]);
  const t = GL.goalTables(l);
  assert.equal(t.daily_goal.length, 1);
  assert.deepEqual(t.deleted_record.map((d) => d.id), ["daily_goal:pc-g1"]);
  assert.equal(GL.unsentGoals(l), 2);
  GL.markGoalsSent(l);
  assert.equal(GL.unsentGoals(l), 0);
  GL.pruneGoals({ pc: { daily_goal: [{ ...r1, updated_at: T }] } }, l);
  assert.deepEqual(l, { rows: {}, deleted: {} });
});

test("Tagesziele (Handy 1.278.0): Kohlenhydrate als Rest", () => {
  const l = GL.emptyGoals();
  const r = GL.saveGoal(l, [pcGoal], draft({ energyMode: "dynamic", direction: "deficit", adjustAmount: "150", proteinG: "161", fatG: "66" }), { uuid, now: new Date(T) });
  // neuer Zielstand: Kohlenhydrate stehen standardmäßig auf „Rest der Kalorien“
  assert.equal(r.carbs_rest, 1);
  assert.equal(r.carbs_g, null);
  const db = { goals: [r] };
  assert.equal(P.goalFor(db, "2026-11-20").carbsRest, true);
  assert.equal(GL.toDraft(P.goalFor(db, "2026-11-20"), "2026-11-20").carbsUnit, "rest");
  // PC-Zeile ohne die Spalte: Gramm bleibt Gramm, die Spalte wird nicht mitgeschickt
  const old = GL.saveGoal(GL.emptyGoals(), [pcGoal], draft({ validFrom: "2026-11-15", proteinG: "150", carbsUnit: "g", carbsG: "200" }), { uuid, now: new Date(T) });
  assert.equal("carbs_rest" in old, false);
  assert.equal(old.carbs_g, 200);
});
