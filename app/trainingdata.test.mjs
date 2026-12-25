// Tests: node --test trainingdata.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import * as TR from "./trainingdata.js";
import { lastSessionsFromRows, plansFromRows, usageFromRows } from "./core.js";

let n = 0;
const uuid = () => `00000000-0000-7000-8000-${String(++n).padStart(12, "0")}`;
const now = new Date("2026-11-14T10:00:00Z");

function raw() {
  return {
    columns: { neat_day: ["id", "date", "steps", "standing_min", "cleaning_min", "gardening_min", "fidgeting_min", "office_min", "physical_min", "other_min", "other_label", "notes", "created_at", "updated_at"] },
    exercises: [
      { id: "ex-1", name: "Bankdrücken", category: "strength", muscle_group: "Brust", archived: 0, machine_id: null, sport_id: null, created_at: "a", updated_at: "2026-01-01" },
      { id: "ex-2", name: "Laufband", category: "cardio", muscle_group: null, archived: 0, machine_id: null, sport_id: null, created_at: "a", updated_at: "2026-01-01" },
    ],
    sports: [{ id: "sp-1", name: "Fußball", category: "Mannschaftssport", archived: 0, created_at: "a", updated_at: "a" }],
    plans: [],
    pc: {
      neat_day: [{ id: "n-1", date: "2026-11-13", steps: 5000, created_at: "a", updated_at: "2026-11-13T10:00:00Z" }],
      training_plan: [{ id: "p-1", name: "Push", description: null, archived: 0, created_at: "a", updated_at: "a" }],
      training_plan_day: [{ id: "d-1", plan_id: "p-1", name: "Tag A", position: 0, notes: null, created_at: "a", updated_at: "a" }],
      training_plan_exercise: [{ id: "pe-1", plan_day_id: "d-1", exercise_id: "ex-1", position: 0, target_sets: 2, rest_seconds: 90, created_at: "a", updated_at: "a" }],
      training_plan_set: [
        { id: "ps-1", plan_exercise_id: "pe-1", position: 0, reps: 10, weight_kg: 60, is_warmup: 0, created_at: "a", updated_at: "a" },
        { id: "ps-2", plan_exercise_id: "pe-1", position: 1, reps: 8, weight_kg: 70, is_warmup: 0, created_at: "a", updated_at: "a" },
      ],
      training_plan_slot: [],
      checkin_photo: [],
    },
  };
}

test("NEAT: Regeln wie neat::save, Eintrag je Tag", () => {
  const r = raw();
  const l = TR.emptyTrainLocal();
  assert.throws(() => TR.saveNeat(r, l, { date: "2026-11-14", steps: null }, { uuid, now }), /Bitte Schritte/);
  assert.throws(() => TR.saveNeat(r, l, { date: "2026-11-14", standingMin: 1000, officeMin: 600 }, { uuid, now }), /1.440 Minuten/);
  const row = TR.saveNeat(r, l, { date: "2026-11-13", steps: 8000, standingMin: 30 }, { uuid, now });
  assert.equal(row.id, "n-1", "vorhandener Tag behält seine ID");
  assert.equal(row.standing_min, 30);
  assert.ok("office_min" in row, "alle bekannten Spalten");
  assert.equal(TR.rowsOf(r, l, "neat_day").length, 1);
  TR.deleteNeat(r, l, "2026-11-13", now);
  assert.equal(TR.rowsOf(r, l, "neat_day").length, 0);
  assert.equal(TR.trainTables(l).deleted_record[0].record_id, "n-1");
});

test("NEAT: Tätigkeit mit Zeitraum (PC 1.0.337, Schema 109)", () => {
  const d = "2026-12-10";
  const item = { id: null, label: "Staubsaugen", met: 3.3, metEstimated: false, inSteps: false, minutes: 30, startTime: "08:15" };
  // PC-Daten ab 1.0.337 (Schemastand 109)
  const r = { ...raw(), schemaVersion: 109 };
  assert.equal(TR.neatPeriodKnown(r), true);
  const l = TR.emptyTrainLocal();
  const saved = TR.saveNeatActivities(r, l, d, [item, { ...item, label: "Bügeln", startTime: null }], { uuid, now });
  assert.equal(saved[0].start_time, "08:15");
  assert.equal(saved[1].start_time, null);
  assert.deepEqual(
    TR.neatActivitiesOf(r, l, d).map((a) => a.startTime),
    ["08:15", null],
  );
  // Zeitraum wieder leeren: der Beginn fällt weg
  const cleared = TR.saveNeatActivities(r, l, d, [{ ...item, id: saved[0].id, startTime: "" }], { uuid, now });
  assert.equal(cleared[0].start_time, null);
  assert.throws(() => TR.saveNeatActivities(r, l, d, [{ ...item, startTime: "25:00" }], { uuid, now }), /Uhrzeit/);
  // ältere PC-Daten (Schemastand 108): ohne Zeitraum geht alles wie bisher, mit Zeitraum kommt ein Hinweis
  const old = { ...raw(), schemaVersion: 108 };
  assert.equal(TR.neatPeriodKnown(old), false);
  const l2 = TR.emptyTrainLocal();
  const plain = TR.saveNeatActivities(old, l2, d, [{ ...item, startTime: null }], { uuid, now });
  assert.equal("start_time" in plain[0], false);
  assert.throws(() => TR.saveNeatActivities(old, l2, d, [item], { uuid, now }), /1\.0\.337/);
  // Konto am Handy (Startpaket, auch ein älteres): immer möglich
  const phone = { ...raw(), schemaVersion: 102, startpaket: { erzeugt: "2026-12-08T21:02:27Z" } };
  assert.equal(TR.neatPeriodKnown(phone), true);
  assert.equal(TR.saveNeatActivities(phone, TR.emptyTrainLocal(), d, [item], { uuid, now })[0].start_time, "08:15");
});

test("NEAT: mehrere Tätigkeiten je Tag wie neat::save_activities", () => {
  const r = raw();
  const l = TR.emptyTrainLocal();
  const d = "2026-11-13";
  const saved = TR.saveNeatActivities(
    r,
    l,
    d,
    [
      { id: null, label: "Staubsaugen", met: 3.3, metEstimated: false, inSteps: false, minutes: 30 },
      { id: null, label: "Spaziergang", met: 2.8, metEstimated: true, inSteps: true, minutes: 45 },
    ],
    { uuid, now },
  );
  assert.equal(saved.length, 2);
  assert.deepEqual(
    saved.map((a) => a.position),
    [0, 1],
  );
  assert.equal(saved[1].in_steps, 1);
  assert.equal(saved[1].met_estimated, 1);
  const list = TR.neatActivitiesOf(r, l, d);
  assert.deepEqual(
    list.map((a) => a.label),
    ["Staubsaugen", "Spaziergang"],
  );
  assert.equal(list[1].inSteps, true);

  // Zweites Speichern: einer bleibt (neue Reihenfolge), einer fällt weg, einer kommt dazu
  const again = TR.saveNeatActivities(
    r,
    l,
    d,
    [
      { id: null, label: "Treppensteigen", met: 8, metEstimated: false, inSteps: true, minutes: 10 },
      { id: saved[0].id, label: "Staubsaugen", met: 3.3, metEstimated: false, inSteps: false, minutes: 40 },
    ],
    { uuid, now },
  );
  assert.deepEqual(
    again.map((a) => a.label),
    ["Treppensteigen", "Staubsaugen"],
  );
  assert.equal(again[1].minutes, 40);
  assert.equal(TR.neatActivitiesOf(r, l, d).length, 2);

  // Prüfregeln
  assert.throws(() => TR.saveNeatActivities(r, l, d, [{ id: null, label: " ", met: 3, minutes: 10 }], { uuid, now }), /Tätigkeit/);
  assert.throws(() => TR.saveNeatActivities(r, l, d, [{ id: null, label: "Gehen", met: 25, minutes: 10 }], { uuid, now }), /MET/);
  assert.throws(() => TR.saveNeatActivities(r, l, d, [{ id: null, label: "Gehen", met: 3, minutes: 0 }], { uuid, now }), /Minuten/);
  assert.throws(
    () =>
      TR.saveNeatActivities(
        r,
        l,
        d,
        [
          { id: null, label: "Gehen", met: 3, minutes: 800 },
          { id: null, label: "Putzen", met: 3.3, minutes: 700 },
        ],
        { uuid, now },
      ),
    /1.440 Minuten/,
  );

  // Der Tag löschen nimmt die Tätigkeiten mit
  TR.deleteNeat(r, l, d, now);
  assert.equal(TR.neatActivitiesOf(r, l, d).length, 0);
});

test("Plan: speichern wie plan::save mit Löschvermerken für ersetzte Sätze", () => {
  const r = raw();
  const l = TR.emptyTrainLocal();
  const [plan] = TR.plansOf(r, l, r.exercises);
  assert.equal(plan.days[0].exercises[0].sets.length, 2);
  const input = {
    id: plan.id,
    name: "Push neu",
    description: null,
    archived: false,
    days: [{ id: "d-1", name: "Tag A", notes: null, slots: [{ weekday: 1, date: null, time: "18:00" }], exercises: [{ ...plan.days[0].exercises[0], sets: [plan.days[0].exercises[0].sets[0]] }] }],
  };
  TR.savePlan(r, l, input, { uuid, now, exercises: r.exercises });
  const [after] = TR.plansOf(r, l, r.exercises);
  assert.equal(after.name, "Push neu");
  assert.equal(after.days[0].exercises[0].id, "pe-1", "Übung behält ihre ID");
  assert.equal(after.days[0].exercises[0].sets.length, 1);
  assert.deepEqual(after.days[0].slots, [{ weekday: 1, date: null, time: "18:00" }]);
  const del = TR.trainTables(l).deleted_record.map((d) => d.id).sort();
  // 1.276.0: der erste Satz bleibt gleich und behält seine Zeile, nur der zweite fällt weg
  assert.deepEqual(del, ["training_plan_set:ps-2"]);
  // Katalog zum Starten am Handy
  const cat = TR.overlayCatalog(r, l, plansFromRows);
  assert.equal(cat.plans[0].row.name, "Push neu");
  assert.equal(cat.plans[0].days[0].exercises[0].sets.length, 1);
});

test("Plan: Name eindeutig, Kopie und Löschen mit allen Teilen", () => {
  const r = raw();
  const l = TR.emptyTrainLocal();
  const [plan] = TR.plansOf(r, l, r.exercises);
  assert.throws(() => TR.savePlan(r, l, { ...plan, id: null, days: [] }, { uuid, now, exercises: r.exercises }), /gibt es bereits/);
  const id = TR.copyPlan(r, l, plan, { uuid, now, exercises: r.exercises });
  const copy = TR.plansOf(r, l, r.exercises).find((p) => p.id === id);
  assert.equal(copy.name, "Push (Kopie)");
  assert.equal(copy.days[0].exercises[0].sets.length, 2);
  TR.deletePlan(r, l, id, now);
  assert.equal(TR.plansOf(r, l, r.exercises).length, 1);
  assert.equal(TR.unsentTrain(l), 0, "nie gesendete Kopie hinterlässt nichts");
  TR.deletePlan(r, l, "p-1", now);
  const del = TR.trainTables(l).deleted_record.map((d) => d.table_name);
  assert.deepEqual([...new Set(del)].sort(), ["training_plan", "training_plan_day", "training_plan_exercise", "training_plan_set"]);
});

test("Übung und Sportart: Regeln wie exercise.rs und sport.rs", () => {
  const r = raw();
  const l = TR.emptyTrainLocal();
  assert.throws(() => TR.saveExercise(r, l, { id: null, name: "Bankdrücken", category: "strength" }, { uuid, now, all: r.exercises }), /gibt es bereits/);
  const row = TR.saveExercise(r, l, { id: "ex-2", name: "Laufband", category: "cardio", cardioKind: "run", muscleGroup: "" }, { uuid, now, all: r.exercises });
  assert.equal(row.cardio_kind, "run");
  assert.throws(() => TR.saveExercise(r, l, { id: "ex-2", name: "Laufband", category: "cardio", cardioKind: "bike" }, { uuid, now, all: r.exercises }), /Cardio-Art/);
  assert.throws(() => TR.deleteExercise(r, l, "ex-1", { usedInWorkouts: 0, now }), /1× in Plänen/);
  assert.throws(() => TR.saveSport(r, l, { name: "Fußball", category: "X" }, { uuid, now }), /gibt es bereits/);
  assert.throws(() => TR.saveSport(r, l, { name: "Tennis", category: "Rückschlag", image: "http://x" }, { uuid, now }), /JPEG/);
  const s = TR.saveSport(r, l, { name: "Tennis", category: "Rückschlag" }, { uuid, now });
  assert.equal(TR.overlayCatalog(r, l, plansFromRows).sports.find((x) => x.id === s.id).name, "Tennis");
});

test("Check-In: Pflichtbild, Pose, Abgleich nach neuem Export", () => {
  const r = raw();
  const l = TR.emptyTrainLocal();
  assert.throws(() => TR.saveCheckin(r, l, { date: "2026-11-14", pose: "front_relaxed" }, { uuid, now }), /Bild/);
  assert.throws(() => TR.saveCheckin(r, l, { date: "2026-11-14", pose: "x", mime: "image/jpeg", imageData: "QUJD", thumbData: "QUJD", width: 10, height: 10 }, { uuid, now }), /Pose/);
  const row = TR.saveCheckin(r, l, { date: "2026-11-14", time: "07:30", pose: "front_relaxed", mime: "image/jpeg", imageData: "QUJD", thumbData: "QUJD", width: 10, height: 10 }, { uuid, now });
  assert.equal(TR.checkinsOf(r, l).length, 1);
  TR.markTrainSent(l);
  const r2 = raw();
  r2.pc.checkin_photo = [{ ...row }];
  const pruned = TR.pruneTrain(r2, l);
  assert.equal(TR.unsentTrain(pruned), 0);
  assert.equal(Object.keys(pruned.rows).length, 0, "der PC hat das Foto – am Handy nichts mehr offen");
});

test("Körperwerte-Datei nimmt verwiesene Zeilen mit (Maschine, Sportart, Gym, Plan über mehrere Stufen)", () => {
  const db = {
    machine: { m1: { id: "m1", name: "Pushdown" }, m2: { id: "m2", name: "Rudern" } },
    sport: {},
    gym: { g1: { id: "g1", name: "Studio" } },
    training_plan: { p1: { id: "p1", gym_id: "g1" } },
    training_plan_day: { d1: { id: "d1", plan_id: "p1" } },
    exercise: { e2: { id: "e2", machine_id: "m2" } },
  };
  const lookup = (t, id) => db[t]?.[id] ?? null;
  const tables = {
    exercise: [{ id: "e1", machine_id: "m1", sport_id: null }],
    training_plan_exercise: [{ id: "x1", plan_day_id: "d1", exercise_id: "e2" }],
    sleep_log: [{ id: "s1" }],
  };
  const out = TR.withReferences(tables, lookup);
  assert.deepEqual(out.machine.map((r) => r.id).sort(), ["m1", "m2"]);
  assert.deepEqual(out.exercise.map((r) => r.id).sort(), ["e1", "e2"]);
  assert.deepEqual(out.training_plan_day.map((r) => r.id), ["d1"]);
  assert.deepEqual(out.training_plan.map((r) => r.id), ["p1"]);
  assert.deepEqual(out.gym.map((r) => r.id), ["g1"]);
  assert.equal(out.sleep_log.length, 1);
  assert.equal(tables.machine, undefined, "Eingabe bleibt unverändert");
  // unbekannte Verweise bleiben, wie sie sind
  const miss = TR.withReferences({ exercise: [{ id: "e9", machine_id: "fehlt" }] }, lookup);
  assert.equal(miss.machine, undefined);
});

test("Maschinen am Handy (1.99.0): eigene anlegen/löschen, importierte nur Nummer, Notiz, Schlagworte", () => {
  const r = raw();
  r.machines = [{ id: "m-1", manufacturer: "gym80", folder: "gym80", category: "Plate Loaded", series: "Pure Kraft", name: "Chest Press", display_name: "Pure Kraft | Chest Press", muscle_groups: '["Brust"]', tags: "[]", archived: 0, origin: "import", created_at: "a", updated_at: "a" }];
  const l = TR.emptyTrainLocal();
  assert.throws(() => TR.saveMachine(r, l, { name: "", category: "X" }, { uuid, now }), /Namen/);
  const own = TR.saveMachine(r, l, { name: "Hip Thrust", category: "Plate Loaded", series: "Eigenbau", muscleGroups: "Gesäß, Beinbeuger", tags: "Hip Thrust, OG" }, { uuid, now });
  assert.equal(own.origin, "app");
  assert.equal(own.manufacturer, "Eigene");
  assert.equal(own.display_name, "Eigenbau | Hip Thrust");
  assert.deepEqual(JSON.parse(own.muscle_groups), ["Gesäß", "Beinbeuger"]);
  const imp = TR.saveMachine(r, l, { id: "m-1", name: "Anders", category: "Y", ownNumber: "12", tags: "blau", notes: "Sitz 4" }, { uuid, now });
  assert.equal(imp.name, "Chest Press");
  assert.equal(imp.own_number, "12");
  assert.deepEqual(TR.machineTags(imp), ["blau"]);
  const cat = TR.overlayCatalog(r, l, plansFromRows);
  assert.equal(cat.machines.length, 2);
  assert.throws(() => TR.deleteMachine(r, l, "m-1", { now }), /nicht gelöscht/);
  TR.deleteMachine(r, l, own.id, { now });
  assert.equal(TR.overlayCatalog(r, l, plansFromRows).machines.length, 1);
});

test("Einheit als Plan anlegen (1.148.0): ein Trainingstag, Sätze als Richtwerte, freier Name", () => {
  const r = raw();
  const local = TR.emptyTrainLocal();
  const w = {
    id: "w-1",
    title: "push",
    notes: "gut",
    gymId: null,
    exercises: [{ exerciseId: "ex-1", restSeconds: 120, notes: null, settings: { seatHeight: "3" }, sets: [{ reps: 10, weightKg: 80, isDone: true, isFailure: true, isWarmup: false, rp: {} }] }],
  };
  const input = TR.planInputFromWorkout(r, local, w, { fallbackName: "Training vom 25.11.2026" });
  assert.equal(input.name, "push (2)");
  assert.equal(input.days.length, 1);
  assert.equal(input.days[0].name, "push");
  assert.deepEqual(input.days[0].exercises[0].sets[0].reps, 10);
  const id = TR.savePlan(r, local, input, { uuid, now, exercises: r.exercises });
  const plan = TR.plansOf(r, local, r.exercises).find((p) => p.id === id);
  assert.equal(plan.name, "push (2)");
  assert.equal(plan.days[0].exercises[0].sets[0].weightKg, 80);
  assert.equal(plan.days[0].exercises[0].settings.seatHeight, "3");
  assert.throws(() => TR.planInputFromWorkout(r, local, { ...w, exercises: [] }, { fallbackName: "x" }), /keine Übungen/);
  assert.equal(TR.planInputFromWorkout(r, local, { ...w, title: "" }, { fallbackName: "Training vom 25.11.2026" }).name, "Training vom 25.11.2026");
});

test("Muskelfokus auf dieselbe Übung an einer weiteren Maschine übertragen (1.192.0)", () => {
  let n = 0;
  const uuid = () => `u${++n}`;
  const now = new Date("2026-11-29T10:00:00Z");
  const raw = { schemaVersion: 88, machines: [], exercises: [{ id: "a", name: "Rear Delt Pull", machine_id: "t1" }], sports: [], pc: {}, focus: { machines: { t1: [["lats", 100]] }, exercises: { a: [["rear_delts", 70], ["traps_middle", 30]] } } };
  const local = TR.emptyTrainLocal();
  assert.equal(TR.copyExerciseFocus(raw, local, "a", "b", { uuid, now }), 2);
  const rows = TR.trainTables(local).exercise_muscle_focus;
  assert.deepEqual(rows.map((r) => [r.exercise_id, r.muscle, r.percent]), [["b", "rear_delts", 70], ["b", "traps_middle", 30]]);
  // schon vorhanden: nichts doppelt
  assert.equal(TR.copyExerciseFocus(raw, local, "a", "b", { uuid, now }), 0);
  // Katalog: Fokus der neuen Übung sichtbar, der vom PC bleibt
  const cat = TR.overlayCatalog(raw, local, () => []);
  assert.deepEqual(cat.focus.exercises.b, [["rear_delts", 70], ["traps_middle", 30]]);
  assert.deepEqual(cat.focus.exercises.a, [["rear_delts", 70], ["traps_middle", 30]]);
  assert.deepEqual(cat.focus.machines.t1, [["lats", 100]]);
  // Verweis auf die Übung geht mit
  const withRefs = TR.withReferences(TR.trainTables(local), (t, id) => (t === "exercise" && id === "b" ? { id: "b", name: "Rear Delt Pull", machine_id: "t2" } : null));
  assert.equal(withRefs.exercise[0].id, "b");
});

test("Übungsname: ab Schema 88 je Maschine eindeutig, vorher überall", () => {
  const now = new Date("2026-11-29T10:00:00Z");
  const pcEx = [{ id: "a", name: "Rear Delt Pull", machine_id: "t1", category: "strength" }, { id: "b", name: "Curl", machine_id: "t2", category: "strength" }];
  const raw = { schemaVersion: 88, machines: [], exercises: pcEx, sports: [], pc: {} };
  const all = pcEx;
  // Übung an Turm 2 in „Rear Delt Pull“ umbenennen: erlaubt (andere Maschine)
  const row = TR.saveExercise(raw, TR.emptyTrainLocal(), { id: "b", name: "Rear Delt Pull", category: "strength" }, { uuid: () => "x", now, all });
  assert.equal(row.name, "Rear Delt Pull");
  // freie Übung mit dem Namen einer freien Übung: abgelehnt
  const free = [...pcEx, { id: "c", name: "Dips", machine_id: null, category: "strength" }];
  assert.throws(() => TR.saveExercise(raw, TR.emptyTrainLocal(), { name: "dips", category: "strength" }, { uuid: () => "y", now, all: free }), /gibt es bereits/);
  // Schema 87: überall eindeutig
  const old = { ...raw, schemaVersion: 87 };
  assert.throws(() => TR.saveExercise(old, TR.emptyTrainLocal(), { id: "b", name: "Rear Delt Pull", category: "strength" }, { uuid: () => "z", now, all }), /gibt es bereits/);
});

test("Einheit vom PC löschen (1.193.0): Löschvermerk, in makeDb ausgeblendet", async () => {
  const { makeDb } = await import("./pcdb.js");
  const local = TR.emptyTrainLocal();
  TR.markWorkoutDeleted(local, "w-pc", new Date("2026-11-30T08:00:00Z"));
  assert.deepEqual(TR.deletedWorkoutIds(local), ["w-pc"]);
  assert.deepEqual(TR.trainTables(local).deleted_record, [{ id: "workout:w-pc", table_name: "workout", record_id: "w-pc", deleted_at: "2026-11-30T08:00:00.000Z" }]);
  assert.equal(TR.unsentTrain(local), 1);
  const w = (id) => ({ id, started_at: "2026-11-29T10:00:00Z", finished_at: "2026-11-29T11:00:00Z", title: id, created_at: "a", updated_at: "a" });
  const db = makeDb({ pc: { workout: [w("w-pc"), w("w-2")] } }, { deletedWorkouts: TR.deletedWorkoutIds(local) });
  assert.deepEqual(db.workouts.map((x) => x.id), ["w-2"]);
});

test("gelöschte Einheit vom PC verschwindet sofort aus „Letztes Mal“ und der Nutzung", () => {
  const r = raw();
  const wo = (id, date) => ({ id, date, start_time: "10:00", status: "done", created_at: date });
  r.pc.workout = [wo("w-alt", "2026-11-20"), wo("w-neu", "2026-11-27")];
  r.pc.workout_exercise = [
    { id: "we-alt", workout_id: "w-alt", exercise_id: "ex-1", position: 0 },
    { id: "we-neu", workout_id: "w-neu", exercise_id: "ex-1", position: 0 },
  ];
  r.pc.workout_set = [
    { id: "s-alt", workout_exercise_id: "we-alt", position: 0, reps: 10, weight_kg: 60 },
    { id: "s-neu", workout_exercise_id: "we-neu", position: 0, reps: 8, weight_kg: 80 },
  ];
  r.last = lastSessionsFromRows(r.pc.workout, r.pc.workout_exercise, r.pc.workout_set);
  r.usage = usageFromRows(r.pc.workout, r.pc.workout_exercise);
  assert.equal(r.last["ex-1"].date, "2026-11-27");
  const l = TR.emptyTrainLocal();
  TR.markWorkoutDeleted(l, "w-neu", now);
  const cat = TR.overlayCatalog(r, l, plansFromRows);
  assert.equal(cat.last["ex-1"].date, "2026-11-20");
  assert.equal(cat.last["ex-1"].sets[0].weightKg, 60);
  assert.deepEqual(cat.usage["ex-1"], { workouts: ["w-alt"], last: "2026-11-20" });
  // die letzte Einheit gelöscht: kein „Letztes Mal“ mehr
  TR.markWorkoutDeleted(l, "w-alt", now);
  assert.equal(TR.overlayCatalog(r, l, plansFromRows).last["ex-1"], undefined);
  // Katalog vom PC bleibt unverändert
  assert.equal(r.last["ex-1"].date, "2026-11-27");
});

// 07.12.2026: Plan am Handy gespeichert, danach am PC geändert – der neuere Stand vom PC muss gelten
function planRaw(planAt, exercises) {
  const r = raw();
  r.exercises.push({ id: "ex-3", name: "Seitheben", category: "strength", muscle_group: "Schulter", archived: 0, machine_id: null, sport_id: null, created_at: "a", updated_at: "2026-01-01" });
  r.pc.training_plan = [{ id: "p-1", name: "Push", description: null, archived: 0, created_at: "2026-11-01T00:00:00.000Z", updated_at: planAt }];
  r.pc.training_plan_day = [{ id: "d-1", plan_id: "p-1", name: "Tag A", position: 0, notes: null, created_at: "2026-11-01T00:00:00.000Z", updated_at: planAt }];
  r.pc.training_plan_exercise = exercises.map(([id, exId], i) => ({ id, plan_day_id: "d-1", exercise_id: exId, position: i, target_sets: 1, rest_seconds: 90, created_at: "2026-11-01T00:00:00.000Z", updated_at: planAt }));
  r.pc.training_plan_set = exercises.map(([id], i) => ({ id: `s-${id}`, plan_exercise_id: id, position: 0, reps: 10 + i, weight_kg: 50, is_warmup: 0, created_at: "2026-11-01T00:00:00.000Z", updated_at: planAt }));
  return r;
}
const dayExercises = (r, l) => TR.plansOf(r, l, r.exercises)[0].days[0].exercises.map((e) => e.exerciseId);

test("Plan: neuerer Stand vom PC ersetzt die am Handy gespeicherte Kopie ganz", () => {
  // Stand vom PC um 08:00: Bankdrücken, Laufband
  const vorher = planRaw("2026-11-14T08:00:00.000Z", [["pe-1", "ex-1"], ["pe-2", "ex-2"]]);
  const l = TR.emptyTrainLocal();
  // Am Handy um 10:00 gespeichert (z. B. Termin gesetzt): ganzer Plan liegt jetzt am Handy
  const [plan] = TR.plansOf(vorher, l, vorher.exercises);
  TR.savePlan(vorher, l, { ...plan, archived: false, days: plan.days.map((d) => ({ ...d, slots: [{ weekday: 2, date: null, time: null }] })) }, { uuid, now, exercises: vorher.exercises });
  assert.deepEqual(dayExercises(vorher, l), ["ex-1", "ex-2"]);

  // Um 11:00 am PC Laufband durch Seitheben ersetzt, neue Exportdatei
  const nachher = planRaw("2026-11-14T11:00:00.000Z", [["pe-1", "ex-1"], ["pe-3", "ex-3"]]);
  assert.deepEqual([...TR.stalePlanIds(nachher, l)], ["p-1"]);
  assert.ok(TR.pruneStalePlans(nachher, l) > 0, "alte Handy-Kopie wird verworfen");
  assert.deepEqual(dayExercises(nachher, l), ["ex-1", "ex-3"], "genau der Stand vom PC, ohne die entfernte Übung");
  assert.equal(TR.unsentTrain(l), 0, "nichts Veraltetes mehr zum Senden");
  assert.equal(TR.pruneStalePlans(nachher, l), 0, "zweiter Aufruf ändert nichts");

  // Danach am Handy erneut gespeichert: die alte Übung darf nicht zurückkommen
  const [p2] = TR.plansOf(nachher, l, nachher.exercises);
  TR.savePlan(nachher, l, { ...p2, name: "Push neu", archived: false, days: p2.days.map((d) => ({ ...d, slots: [] })) }, { uuid, now: new Date("2026-11-14T12:00:00Z"), exercises: nachher.exercises });
  assert.deepEqual(dayExercises(nachher, l), ["ex-1", "ex-3"]);
  assert.equal(TR.plansOf(nachher, l, nachher.exercises)[0].name, "Push neu");
  const cat = TR.overlayCatalog(nachher, l, plansFromRows);
  assert.deepEqual(cat.plans[0].days[0].exercises.map((e) => e.exerciseId), ["ex-1", "ex-3"]);
});

test("Plan: neuere Änderung am Handy bleibt, auch wenn der PC eine ältere Datei schickt", () => {
  const r = planRaw("2026-11-14T08:00:00.000Z", [["pe-1", "ex-1"], ["pe-2", "ex-2"]]);
  const l = TR.emptyTrainLocal();
  const [plan] = TR.plansOf(r, l, r.exercises);
  // Am Handy um 10:00 Laufband entfernt
  TR.savePlan(r, l, { ...plan, archived: false, days: plan.days.map((d) => ({ ...d, slots: [], exercises: d.exercises.slice(0, 1) })) }, { uuid, now, exercises: r.exercises });
  assert.equal(TR.stalePlanIds(r, l).size, 0);
  assert.equal(TR.pruneStalePlans(r, l), 0);
  assert.deepEqual(dayExercises(r, l), ["ex-1"]);
});

test("Plan: am Handy gelöscht, danach am PC geändert – der Plan kommt vom PC zurück", () => {
  const r = planRaw("2026-11-14T08:00:00.000Z", [["pe-1", "ex-1"]]);
  const l = TR.emptyTrainLocal();
  TR.deletePlan(r, l, "p-1", now);
  assert.equal(TR.plansOf(r, l, r.exercises).length, 0);
  const spaeter = planRaw("2026-11-14T11:00:00.000Z", [["pe-1", "ex-1"]]);
  assert.ok(TR.pruneStalePlans(spaeter, l) > 0);
  assert.equal(TR.plansOf(spaeter, l, spaeter.exercises).length, 1);
  assert.deepEqual(dayExercises(spaeter, l), ["ex-1"]);
});

test("Plan speichern ohne Änderung schreibt nichts, ein geänderter Termin nur eine Zeile (1.276.0)", () => {
  const r = raw();
  const l = TR.emptyTrainLocal();
  const [plan] = TR.plansOf(r, l, r.exercises);
  const input = { ...plan, archived: false, days: plan.days.map((d) => ({ ...d, slots: d.slots ?? [] })) };
  TR.savePlan(r, l, input, { uuid, now, exercises: r.exercises });
  const t = TR.trainTables(l);
  const rows = Object.entries(t).filter(([k]) => k !== "deleted_record").reduce((n, [, v]) => n + v.length, 0);
  assert.equal(rows, 0, "unverändert: keine Zeile zum Senden");
  assert.equal((t.deleted_record ?? []).length, 0, "unverändert: keine Löschvermerke");
  // ein Termin dazu: genau eine neue Zeile
  const [p2] = TR.plansOf(r, l, r.exercises);
  const withSlot = { ...p2, archived: false, days: p2.days.map((d, i) => ({ ...d, slots: i === 0 ? [...(d.slots ?? []), { weekday: null, date: "2026-12-11", time: "11:00" }] : d.slots ?? [] })) };
  TR.savePlan(r, l, withSlot, { uuid, now, exercises: r.exercises });
  const t2 = TR.trainTables(l);
  assert.equal(t2.training_plan_slot.length, 1);
  assert.equal((t2.training_plan_set ?? []).length, 0);
  assert.equal((t2.training_plan_exercise ?? []).length, 0);
  assert.equal((t2.deleted_record ?? []).length, 0);
  assert.equal(t2.training_plan.length, 1, "der Plan selbst bekommt einen neuen Stand");
});

test("Termin: Änderung am PC kommt am Handy an, auch wenn dort ein übertragener Termin an derselben Stelle liegt (12.12.2026)", () => {
  const slot = (id, time, at) => ({ id, plan_day_id: "d-1", position: 0, weekday: null, date: "2026-12-12", time, created_at: "2026-11-01T00:00:00.000Z", updated_at: at });
  // Am Handy gesetzter Termin (eigene Kennung), schon an den PC übertragen; die Plan-Zeile am Handy ist entfallen
  const l = TR.emptyTrainLocal();
  l.rows.training_plan_slot = { "sl-handy": { row: slot("sl-handy", "11:00", "2026-11-14T10:00:00.000Z"), sent: true } };
  // Der PC hat den Termin an seiner Stelle mit eigener Kennung übernommen und später auf 12:00 geändert
  const r = planRaw("2026-11-14T11:00:00.000Z", [["pe-1", "ex-1"]]);
  r.pc.training_plan_slot = [slot("sl-pc", "12:00", "2026-11-14T11:00:00.000Z")];
  assert.equal(TR.rowsOf(r, l, "training_plan_slot")[0].time, "11:00", "vorher verdeckte der Handy-Termin den PC");
  TR.pruneTrain(r, l);
  const after = TR.rowsOf(r, l, "training_plan_slot");
  assert.equal(after.length, 1);
  assert.equal(after[0].time, "12:00");
});

test("Termin: nicht übertragene Handy-Zeile ohne Plan-Zeile weicht einem neueren Plan vom PC (12.12.2026)", () => {
  const l = TR.emptyTrainLocal();
  l.rows.training_plan_slot = {
    "sl-handy": { row: { id: "sl-handy", plan_day_id: "d-1", position: 0, weekday: 2, date: null, time: "11:00", created_at: "2026-11-14T10:00:00.000Z", updated_at: "2026-11-14T10:00:00.000Z" }, sent: false },
  };
  const r = planRaw("2026-11-14T11:00:00.000Z", [["pe-1", "ex-1"]]);
  assert.deepEqual([...TR.stalePlanIds(r, l)], ["p-1"]);
  assert.ok(TR.pruneStalePlans(r, l) > 0);
  assert.equal(Object.keys(l.rows.training_plan_slot ?? {}).length, 0);
  // Ein neuerer Handy-Stand bleibt dagegen
  const l2 = TR.emptyTrainLocal();
  l2.rows.training_plan_slot = {
    "sl-handy": { row: { id: "sl-handy", plan_day_id: "d-1", position: 0, weekday: 2, date: null, time: "11:00", created_at: "2026-11-14T12:00:00.000Z", updated_at: "2026-11-14T12:00:00.000Z" }, sent: false },
  };
  assert.equal(TR.stalePlanIds(r, l2).size, 0);
});

test("withReferences: To-do einer eigenen Liste nimmt die Liste mit (Meldung 19.12.2026)", () => {
  const list = { id: "l1", name: "Einkaufsliste", position: 0 };
  const out = TR.withReferences(
    { todo: [{ id: "t1", text: "Mandeldrink", list_id: "l1" }, { id: "t2", text: "Ohne Liste", list_id: null }] },
    (t, id) => (t === "todo_list" && id === "l1" ? list : null),
  );
  assert.deepEqual(out.todo_list, [list]);
  assert.equal(out.todo.length, 2);
});

test("Neue Tätigkeit: begonnene Angaben bleiben beim automatischen Speichern stehen (1.384.0)", () => {
  const a = (o) => ({ label: "", minutes: "", met: "", metEstimated: false, start: "", end: "", ...o });
  assert.equal(TR.holdNewActivity(a({}), true), false);
  assert.equal(TR.holdNewActivity(null, true), false);
  // nur MET oder nur „von“ eingetragen: ging vorher verloren
  assert.equal(TR.holdNewActivity(a({ met: "12" }), false), true);
  assert.equal(TR.holdNewActivity(a({ start: "09:00" }), false), true);
  assert.equal(TR.holdNewActivity(a({ met: "3,3", metEstimated: true }), false), false);
  // vollständig: erst übernehmen, wenn kein Feld der neuen Tätigkeit mehr aktiv ist
  assert.equal(TR.holdNewActivity(a({ label: "Staubsaugen", minutes: "30" }), true), true);
  assert.equal(TR.holdNewActivity(a({ label: "Staubsaugen", minutes: "30" }), false), false);
});
