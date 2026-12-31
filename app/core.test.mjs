// Tests der reinen Logik: node --test core.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import * as C from "./core.js";
import { readdirSync, readFileSync } from "node:fs";

const T0 = "2026-11-01T10:00:00.000Z";
const machine = (id, name, own = null, gym = null, man = "gym80") => ({
  id, manufacturer: man, folder: man, article_number: null, category: "Kraft", series: "S", name, display_name: name,
  machine_type: "Plate", muscle_groups: '["Brust","Trizeps"]', features: "[]", images: "[]", product_url: null,
  own_number: own, gym_number: gym, notes: null, archived: 0, created_at: T0, updated_at: T0, origin: "import",
});
const exportDoc = (extra = {}) => ({
  format: "performance-os-export", formatVersion: 2, schemaVersion: 54, appVersion: "1.0.117", exportedAt: T0,
  tables: {
    machine: [machine("m1", "Brustpresse", "47", "12"), machine("m2", "Beinstrecker", null, "21", "PRIME"), machine("m3", "Rudern")],
    exercise: [
      { id: "e1", name: "Bankdrücken", category: "strength", muscle_group: "Brust", equipment: null, notes: null, archived: 0, created_at: T0, updated_at: T0, resistance_profiles: null, machine_id: null, discipline: null, sport_id: null, cardio_kind: null },
      { id: "e2", name: "Beinstrecker", category: "strength", muscle_group: null, equipment: null, notes: null, archived: 0, created_at: T0, updated_at: T0, resistance_profiles: null, machine_id: null, discipline: null, sport_id: null, cardio_kind: null },
    ],
    training_plan: [{ id: "p1", name: "Plan", description: null, archived: 0, created_at: T0, updated_at: T0 }],
    training_plan_day: [{ id: "d1", plan_id: "p1", name: "Push", position: 0, notes: null, created_at: T0, updated_at: T0 }],
    training_plan_exercise: [{ id: "pe1", plan_day_id: "d1", exercise_id: "e1", position: 0, target_sets: 3, target_reps_min: 6, target_reps_max: 8, target_weight_kg: 80, rest_seconds: 120, notes: null, created_at: T0, updated_at: T0, seat_height: "4" }],
    training_plan_set: [],
    workout: [{ id: "w1", date: "2026-11-05", start_time: "18:00", duration_min: 60, title: "Push", plan_day_id: "d1", perceived_exertion: null, notes: null, created_at: T0, updated_at: T0, status: "done", started_at: null, finished_at: null }],
    workout_exercise: [{ id: "we1", workout_id: "w1", exercise_id: "e1", position: 0, notes: null, created_at: T0, updated_at: T0, seat_height: "5", seat_depth: null, chest_pad_height: null, chest_pad_angle: null, grip_width: null, backrest: null, footrest: null, rest_seconds: 90, grip_position: null }],
    workout_set: [{ id: "s1", workout_exercise_id: "we1", position: 0, reps: 8, weight_kg: 82.5, duration_seconds: null, distance_m: null, rpe: null, is_warmup: 0, notes: null, created_at: T0, updated_at: T0, rp_mid_kg: null, rp_end_kg: null, rp_begin_kg: null, rp_mid_end_kg: null, rp_mid_begin_kg: null, rp_isokinetic_kg: null, rp_eccentric_kg: null, rp_concentric_kg: null, rp_isometric_kg: null, is_unilateral: 0, is_done: 1, is_failure: 0 }],
    ...extra,
  },
});

test("uuidv7: Format und Version", () => {
  const id = C.uuidv7(Date.UTC(2026, 10, 12));
  assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.equal(id.length, 36);
  assert.ok(C.uuidv7(1000) < C.uuidv7(2000));
});

test("parseNum: Komma, leer, ungültig", () => {
  assert.equal(C.parseNum("62,5"), 62.5);
  assert.equal(C.parseNum(" 10 "), 10);
  assert.equal(C.parseNum(""), null);
  assert.ok(Number.isNaN(C.parseNum("12kg")));
});

test("parseExport: lehnt fremde und zu alte Dateien ab", () => {
  assert.throws(() => C.parseExport("{"), /keine gültige JSON/);
  assert.throws(() => C.parseExport('{"format":"x"}'), /keine Exportdatei/);
  assert.throws(() => C.parseExport(JSON.stringify({ ...exportDoc(), schemaVersion: 30 })), /zu alt/);
});

test("parseExport: Pläne, letzte Einheit, Spalten", () => {
  const cat = C.parseExport(JSON.stringify(exportDoc()));
  assert.equal(cat.plans[0].days[0].exercises[0].targetSets, 3);
  assert.equal(cat.last.e1.sets[0].weightKg, 82.5);
  assert.equal(cat.last.e1.settings.seatHeight, "5");
  assert.ok(cat.columns.exercise.includes("cardio_kind"));
});

test("Plan-Übung: Zielsätze werden vorbelegt, Einstellungen aus dem Plan", () => {
  const cat = C.parseExport(JSON.stringify(exportDoc()));
  const pe = cat.plans[0].days[0].exercises[0];
  const we = C.workoutExercise({ exerciseId: "e1", planExercise: pe, last: cat.last.e1 });
  assert.equal(we.sets.length, 3);
  assert.deepEqual([we.sets[0].reps, we.sets[0].weightKg], [8, 80]);
  assert.equal(we.settings.seatHeight, "4");
  assert.equal(we.restSeconds, 120);
});

test("Freie Übung: Sätze aus der letzten Einheit", () => {
  const cat = C.parseExport(JSON.stringify(exportDoc()));
  const we = C.workoutExercise({ exerciseId: "e1", last: cat.last.e1 });
  assert.equal(we.sets[0].weightKg, 82.5);
  assert.equal(we.sets[0].isDone, false);
  assert.equal(we.settings.seatHeight, "5");
});

test("exerciseForMachine: freier Name wie in der Desktop-App", () => {
  const cat = C.parseExport(JSON.stringify(exportDoc()));
  const r = C.exerciseForMachine(cat, [], "m2");
  assert.equal(r.created, true);
  assert.equal(r.exercise.name, "PRIME Beinstrecker"); // „Beinstrecker“ ist schon vergeben
  assert.equal(r.exercise.equipment, "21");
  assert.equal(r.exercise.muscle_group, "Brust, Trizeps");
  const again = C.exerciseForMachine(cat, [r.exercise], "m2");
  assert.equal(again.created, false);
  assert.equal(again.exercise.id, r.exercise.id);
});

test("Suche: eigene Nummer zuerst, nur Maschinen mit Nummer", () => {
  const cat = C.parseExport(JSON.stringify(exportDoc()));
  assert.equal(C.search(cat, [], "47")[0].machine.id, "m1");
  assert.equal(C.search(cat, [], "21")[0].machine.id, "m2");
  const numbered = C.search(cat, [], "", { onlyNumbered: true }).filter((h) => h.kind === "machine");
  assert.deepEqual(numbered.map((h) => h.machine.id).sort(), ["m1", "m2"]);
  assert.ok(C.search(cat, [], "bank").some((h) => h.kind === "exercise"));
});

test("Suche (1.366.0): Nummern mit „/“ finden mit jedem Teil", () => {
  const cat = C.parseExport(JSON.stringify(exportDoc()));
  const legcurl = machine("m9", "Gym80 3003 Beinbeuger Sitzend", null, "40 / 147");
  const many = { ...cat, machines: [...cat.machines, legcurl, machine("m10", "Gerät 1470", null, "1470")] };
  assert.equal(C.search(many, [], "147")[0].machine.id, "m9");
  assert.equal(C.search(many, [], "40")[0].machine.id, "m9");
  assert.equal(C.search(many, [], "40 / 147")[0].machine.id, "m9");
  assert.equal(C.search(many, [], "40/147")[0].machine.id, "m9");
  assert.ok(C.search(many, [], "14").some((h) => h.machine?.id === "m9"), "Anfang eines Teils");
  assert.deepEqual(C.numberParts(" 40 / 147 "), ["40 / 147", "40/147", "40", "147"]);
  assert.deepEqual(C.numberParts(null), []);
});

test("Übungsauswahl (1.243.0): Maschinen vor Übungen, Arten ausblendbar, Obergrenze einstellbar", () => {
  const cat = C.parseExport(JSON.stringify(exportDoc()));
  const machinesFirst = C.search(cat, [], "", { machinesFirst: true });
  const firstEx = machinesFirst.findIndex((h) => h.kind === "exercise");
  assert.ok(firstEx > 0, "es gibt Maschinen und Übungen");
  assert.ok(machinesFirst.slice(firstEx).every((h) => h.kind === "exercise"), "keine Maschine nach einer Übung");
  assert.ok(C.search(cat, [], "", { machines: false }).every((h) => h.kind === "exercise"));
  assert.ok(C.search(cat, [], "", { exercises: false }).every((h) => h.kind === "machine"));
  assert.equal(C.search(cat, [], "", { machines: false, exercises: false }).length, 0);
  const many = { ...cat, machines: Array.from({ length: 150 }, (_, i) => machine(`x${i}`, `Gerät ${i}`, null, String(i + 1))) };
  assert.equal(C.search(many, [], "", { exercises: false }).length, 60);
  assert.equal(C.search(many, [], "", { exercises: false, limit: 500 }).length, 150);
  // Ähnliche Treffer: je Trefferart Maschinen vor Übungen
  const smart = () => [
    { option: { id: "e:x", ref: { id: "x", name: "Ü" } }, kind: "synonym" },
    { option: { id: "m:m1", ref: cat.machines[0] }, kind: "synonym" },
    { option: { id: "e:y", ref: { id: "y", name: "Ü2" } }, kind: "related" },
    { option: { id: "m:m2", ref: cat.machines[1] }, kind: "related" },
  ];
  const ex = C.search({ ...cat, machines: [] }, [], "zzzz", { smart, machinesFirst: true });
  assert.deepEqual(ex.map((h) => `${h.kind[0]}:${h.match}`), ["m:synonym", "e:synonym", "m:related", "e:related"]);
});

test("Abschließen: nicht abgehakte und leere Sätze entfallen, Dauer mindestens 1 min", () => {
  const w = C.newWorkout({ title: "Test", now: new Date("2026-11-12T17:00:00Z") });
  const we = C.workoutExercise({ exerciseId: "e1" });
  we.sets = [{ ...C.newSet({ reps: 10, weightKg: 50 }), isDone: true }, C.newSet({ reps: 8, weightKg: 50 }), C.newSet()];
  w.exercises.push(we);
  assert.equal(C.untickedCount(w), 1);
  const f = C.finishWorkout(w, new Date("2026-11-12T17:00:10Z"));
  assert.equal(f.exercises[0].sets.length, 1);
  assert.equal(f.durationMin, 1);
  const k = C.finishWorkout(w, new Date("2026-11-12T18:05:00Z"), { keepUnticked: true });
  assert.equal(k.exercises[0].sets.length, 2);
  assert.equal(k.durationMin, 65);
});

test("checkWorkout: Grenzen wie in der Datenbank", () => {
  const w = C.newWorkout({ title: "Test" });
  assert.equal(C.checkWorkout(w).length, 1);
  const we = C.workoutExercise({ exerciseId: "e1" });
  we.sets = [{ ...C.newSet({ reps: 10, weightKg: 1200 }), isDone: true, rpe: 11 }];
  w.exercises.push(we);
  const errs = C.checkWorkout(w);
  assert.ok(errs.some((e) => e.startsWith("Gewicht")));
  assert.ok(errs.some((e) => e.startsWith("RPE")));
});

test("Volumen: Aufwärmen zählt nicht, Fail mit 50 % der letzten Wiederholung", () => {
  const w = { exercises: [{ sets: [
    { reps: 10, weightKg: 100, isWarmup: false, isFailure: false },
    { reps: 10, weightKg: 40, isWarmup: true },
    { reps: 4, weightKg: 100, isWarmup: false, isFailure: true },
  ] }] };
  assert.equal(C.volumeKg(w), 1000 + 350);
});

test("Rückgabedatei: Format, Verweise, nur bekannte Spalten", () => {
  const cat = C.parseExport(JSON.stringify(exportDoc()));
  const { exercise } = C.exerciseForMachine(cat, [], "m1");
  let w = C.newWorkout({ title: "Push", planDayId: "d1" });
  const we = C.workoutExercise({ exerciseId: exercise.id });
  we.sets = [{ ...C.newSet({ reps: 10, weightKg: 60 }), isDone: true }];
  w.exercises.push(we);
  w = C.finishWorkout(w);
  const doc = C.buildReturnFile(cat, [exercise], [w]);
  assert.equal(doc.format, "performance-os-export");
  assert.equal(doc.schemaVersion, 54);
  assert.deepEqual(Object.keys(doc.tables).sort(), ["exercise", "machine", "training_plan", "training_plan_day", "workout", "workout_exercise", "workout_set"]);
  assert.equal(doc.tables.workout[0].plan_day_id, "d1");
  assert.equal(doc.tables.workout_set[0].is_done, 1);
  for (const row of doc.tables.workout) for (const k of Object.keys(row)) assert.ok(cat.columns.workout.includes(k), k);
});

test("Satz-Zeitpunkt (1.169.0, PC Schema 82): in der Rückgabedatei, nicht abgehakt leer, alte PC-Stände ohne Spalte", () => {
  const base = exportDoc();
  const at = "2026-11-27T08:15:02.123Z";
  const doc = exportDoc({ workout_set: [{ ...base.tables.workout_set[0], done_at: at }] });
  const cat = C.parseExport(JSON.stringify(doc));
  const { exercise } = C.exerciseForMachine(cat, [], "m1");
  let w = C.newWorkout({ title: "Push" });
  const we = C.workoutExercise({ exerciseId: exercise.id });
  we.sets = [{ ...C.newSet({ reps: 10, weightKg: 60 }), isDone: true, doneAt: at }, { ...C.newSet({ reps: 8, weightKg: 60 }), isDone: true }];
  assert.equal(C.newSet().doneAt, null);
  w.exercises.push(we);
  w = C.finishWorkout(w);
  const out = C.buildReturnFile(cat, [exercise], [w]);
  assert.deepEqual(out.tables.workout_set.map((s) => s.done_at), [at, null]);
  const old = C.parseExport(JSON.stringify(base));
  assert.equal("done_at" in C.buildReturnFile(old, [exercise], [w]).tables.workout_set[0], false);
});

test("Rückgabedatei: unbekannter Plantag wird nicht verknüpft", () => {
  const cat = C.parseExport(JSON.stringify(exportDoc()));
  let w = C.newWorkout({ title: "Alt", planDayId: "weg" });
  const we = C.workoutExercise({ exerciseId: "e1" });
  we.sets = [{ ...C.newSet({ reps: 5, weightKg: 100 }), isDone: true }];
  w.exercises.push(we);
  const doc = C.buildReturnFile(cat, [], [C.finishWorkout(w)]);
  assert.equal(doc.tables.workout[0].plan_day_id, null);
  assert.equal(doc.tables.training_plan_day, undefined);
});

test("Rückgabedatei (1.187.1): Ziel mit Übung schickt die Übung mit", () => {
  const cat = C.parseExport(JSON.stringify({ ...exportDoc(), schemaVersion: 86 }));
  const goal = { id: "g1", title: "Bankdrücken 1RM", kind: "exercise_e1rm", exercise_id: "e1", metric_id: null, start_date: "2026-11-27", start_value: 100, target_value: 110, target_date: "2027-02-19", milestones: "[]", archived: 0, notes: null, created_at: T0, updated_at: T0 };
  const doc = C.buildReturnFile(cat, [], [], new Date(), { goal: [goal] });
  assert.deepEqual(doc.tables.goal.map((g) => g.id), ["g1"]);
  assert.deepEqual(doc.tables.exercise.map((e) => e.id), ["e1"]);
  // unbekannte Übung (nicht im Katalog): nichts erfunden
  const other = C.buildReturnFile(cat, [], [], new Date(), { goal: [{ ...goal, exercise_id: "weg" }] });
  assert.equal(other.tables.exercise, undefined);
});

test("keepLocalExercises: nur gebrauchte, nicht schon am PC vorhandene", () => {
  const cat = C.parseExport(JSON.stringify(exportDoc()));
  const a = { id: "x1", name: "A" };
  const b = { id: "x2", name: "B" };
  const e1copy = { id: "e1", name: "Bankdrücken" };
  const kept = C.keepLocalExercises(cat, [a, b, e1copy], [{ status: "done", exercises: [{ exerciseId: "x1" }, { exerciseId: "e1" }] }]);
  assert.deepEqual(kept.map((e) => e.id), ["x1"]);
});

test("Widerstandsprofil: Summe, Sonderregel Konzentrisch/Exzentrisch, Standardprofile", () => {
  assert.equal(C.profileTotal({ ...C.emptyProfiles() }), null);
  assert.equal(C.profileTotal({ ...C.emptyProfiles(), mid: 40, end: 22.5 }), 62.5);
  assert.equal(C.profileTotal({ ...C.emptyProfiles(), conc: 50, ecc: 70, isom: 5 }), 55);
  assert.equal(C.profileTotal({ ...C.emptyProfiles(), ecc: 70 }), 70);
  assert.deepEqual(C.defaultProfiles({ resistance_profiles: "end,mid,quatsch" }), ["mid", "end"]);
  const we = { profiles: null, sets: [{ rp: { ...C.emptyProfiles(), isom: 5 } }] };
  assert.deepEqual(C.visibleProfiles(we, { resistance_profiles: "mid" }), ["mid", "isom"]);
  assert.equal(C.describeProfiles({ ...C.emptyProfiles(), mid: 40, end: 22.5 }), "Middle 40 + End 22,5");
});

test("Rückgabedatei: Profilgewichte als Spalten, Gewicht = Summe", () => {
  const cat = C.parseExport(JSON.stringify(exportDoc()));
  let w = C.newWorkout({ title: "Test" });
  const we = C.workoutExercise({ exerciseId: "e1" });
  we.sets = [{ ...C.newSet({ reps: 10, weightKg: 99 }), isDone: true, rp: { ...C.emptyProfiles(), mid: 40, end: 20 } }];
  w.exercises.push(we);
  assert.deepEqual(C.checkWorkout(w), []);
  const doc = C.buildReturnFile(cat, [], [C.finishWorkout(w)]);
  const s = doc.tables.workout_set[0];
  assert.equal(s.weight_kg, 60);
  assert.equal(s.rp_mid_kg, 40);
  assert.equal(s.rp_end_kg, 20);
  assert.equal(s.rp_isometric_kg, null);
});

test("Dieselbe Übung an einer weiteren Maschine (PC Schema 88): erlaubt, übernimmt Angaben; vorher Hinweis", () => {
  const ex = (id, name, machine, extra = {}) => ({ id, name, category: "strength", muscle_group: "Schulter", equipment: null, notes: null, archived: 0, created_at: T0, updated_at: T0, resistance_profiles: '["end"]', machine_id: machine, discipline: "Bodybuilding", sport_id: null, cardio_kind: null, ...extra });
  const doc = { ...exportDoc(), schemaVersion: 88 };
  doc.tables.exercise.push(ex("e3", "Rear Delt Pull", "m3"), ex("e4", "Rear Delt Pull", "m2", { archived: 1, muscle_group: "Alt" }));
  doc.tables.exercise_muscle_focus = [{ id: "f1", exercise_id: "e3", muscle: "rear_delts", percent: 80, created_at: T0, updated_at: T0 }];
  const cat = C.parseExport(JSON.stringify(doc));
  const r = C.newMachineExercise(cat, [], "m1", "rear delt pull");
  assert.equal(r.created, true);
  assert.equal(r.exercise.machine_id, "m1");
  assert.equal(r.exercise.name, "rear delt pull");
  assert.equal(r.source.id, "e3", "Vorlage mit Muskelfokus");
  assert.equal(r.exercise.muscle_group, "Schulter");
  assert.equal(r.exercise.resistance_profiles, '["end"]');
  assert.equal(r.exercise.discipline, "Bodybuilding");
  // an derselben Maschine: vorhandene Übung; archiviert an dieser Maschine: Hinweis
  assert.equal(C.newMachineExercise(cat, [], "m3", "Rear Delt Pull").exercise.id, "e3");
  assert.throws(() => C.newMachineExercise(cat, [], "m2", "Rear Delt Pull"), /archiviert/);
  // ohne Vorlage: keine Herkunft
  assert.equal(C.newMachineExercise(cat, [], "m1", "Face Pull").source, null);
  // ältere PC-Daten: Name bleibt überall eindeutig
  const old = C.parseExport(JSON.stringify({ ...doc, schemaVersion: 87 }));
  assert.throws(() => C.newMachineExercise(old, [], "m1", "Rear Delt Pull"), /1\.0\.259/);
});

test("Mehrere Übungen an einer Maschine: alle wählbar, weitere anlegen, Suche nach Übungsname", () => {
  const ex = (id, name, created) => ({ id, name, category: "strength", muscle_group: null, equipment: "118", notes: null, archived: 0, created_at: created, updated_at: created, resistance_profiles: null, machine_id: "m3", discipline: null, sport_id: null, cardio_kind: null });
  const doc = exportDoc();
  doc.tables.exercise.push(ex("e3", "Rear Delt", "2026-10-02T10:00:00.000Z"), ex("e4", "Butterfly", "2026-10-01T10:00:00.000Z"));
  const cat = C.parseExport(JSON.stringify(doc));
  assert.deepEqual(C.machineExercises(cat, [], "m3").map((e) => e.name), ["Butterfly", "Rear Delt"]);
  // Suche nach dem Übungsnamen findet die Maschine samt ihren Übungen
  const hit = C.search(cat, [], "rear delt").find((h) => h.kind === "machine");
  assert.equal(hit.machine.id, "m3");
  assert.deepEqual(hit.exercises.map((e) => e.id).sort(), ["e3", "e4"]);
  // weitere Übung mit eigenem Namen
  const r = C.newMachineExercise(cat, [], "m3", "  Reverse   Fly ");
  assert.equal(r.created, true);
  assert.equal(r.exercise.name, "Reverse Fly");
  assert.equal(r.exercise.machine_id, "m3");
  assert.deepEqual(C.machineExercises(cat, [r.exercise], "m3").map((e) => e.name), ["Butterfly", "Rear Delt", "Reverse Fly"]);
  // gleicher Name an derselben Maschine → vorhandene Übung, an anderer Übung → Fehler
  assert.equal(C.newMachineExercise(cat, [], "m3", "butterfly").exercise.id, "e4");
  assert.throws(() => C.newMachineExercise(cat, [], "m3", "Bankdrücken"), /anderen/);
  assert.throws(() => C.newMachineExercise(cat, [], "m3", "   "), /Namen/);
  // archivierte Übungen zählen nicht
  doc.tables.exercise.find((e) => e.id === "e3").archived = 1;
  const cat2 = C.parseExport(JSON.stringify(doc));
  assert.deepEqual(C.machineExercises(cat2, [], "m3").map((e) => e.id), ["e4"]);
});

test("Training bearbeiten: Änderungen, entfernte Sätze/Übungen als Löschvermerk, wieder offen", () => {
  const cat = C.parseExport(JSON.stringify(exportDoc()));
  let w = C.newWorkout({ title: "Push", now: new Date("2026-11-12T17:00:00Z") });
  const a = C.workoutExercise({ exerciseId: "e1" });
  a.sets = [{ ...C.newSet({ reps: 10, weightKg: 60 }), isDone: true }, { ...C.newSet({ reps: 8, weightKg: 60 }), isDone: true }];
  const b = C.workoutExercise({ exerciseId: "e2" });
  b.sets = [{ ...C.newSet({ reps: 12, weightKg: 40 }), isDone: true }];
  w.exercises.push(a, b);
  w = C.finishWorkout(w, new Date("2026-11-12T18:00:00Z"));
  w.exported = true;

  const e = C.startEdit(w);
  assert.equal(e.editOf, w.id);
  assert.equal(e.status, "active");
  assert.equal(e.exported, undefined);
  e.exercises[0].sets[0].weightKg = 62.5; // Gewicht korrigiert
  e.exercises[0].sets.splice(1, 1); // zweiten Satz entfernt
  e.exercises.splice(1, 1); // zweite Übung entfernt
  e.durationMin = 75;
  const saved = C.saveEdit(w, e, new Date("2026-11-13T08:00:00Z"));
  assert.equal(saved.status, "done");
  assert.equal(saved.exported, false);
  assert.equal(saved.editOf, undefined);
  assert.equal(saved.durationMin, 75);
  assert.equal(saved.startedAt, w.startedAt);
  assert.equal(saved.updatedAt, "2026-11-13T08:00:00.000Z");
  assert.equal(saved.exercises.length, 1);
  assert.deepEqual(saved.tombstones.map((t) => t.table).sort(), ["workout_exercise", "workout_set", "workout_set"]);
  assert.ok(saved.tombstones.every((t) => t.at === "2026-11-13T08:00:00.000Z"));

  const doc = C.buildReturnFile(cat, [], [saved]);
  assert.equal(doc.tables.workout_set.length, 1);
  assert.equal(doc.tables.workout_set[0].weight_kg, 62.5);
  assert.equal(doc.tables.workout_set[0].updated_at, "2026-11-13T08:00:00.000Z");
  assert.equal(doc.tables.deleted_record.length, 3);
  const del = doc.tables.deleted_record.find((d) => d.table_name === "workout_exercise");
  assert.equal(del.id, `workout_exercise:${b.id}`);
  assert.equal(del.record_id, b.id);
  assert.equal(del.deleted_at.length, 24);

  // zweite Bearbeitung behält frühere Löschvermerke, ohne Doppelte
  const again = C.saveEdit(saved, C.startEdit(saved), new Date("2026-11-13T09:00:00Z"));
  assert.equal(again.tombstones.length, 3);
  // ohne Angabe bleibt die Dauer
  const e2 = C.startEdit(saved);
  e2.durationMin = null;
  assert.equal(C.saveEdit(saved, e2).durationMin, 75);
});

test("Konto am Handy (1.25.0): Startpaket mit Profil wird wie ein PC-Export gelesen", async () => {
  const { readFileSync } = await import("node:fs");
  const start = JSON.parse(readFileSync(new URL("./startpaket.json", import.meta.url), "utf8"));
  assert.equal(start.compact, true);
  assert.throws(() => C.accountDoc(start, { name: "", sex: "male", birthDate: "1990-01-01", heightCm: "180" }), /Namen/);
  assert.throws(() => C.accountDoc(start, { name: "Anna", sex: "x", birthDate: "1990-01-01", heightCm: "180" }), /Geschlecht/);
  assert.throws(() => C.accountDoc(start, { name: "Anna", sex: "female", birthDate: "90", heightCm: "180" }), /Geburtsdatum/);
  assert.throws(() => C.accountDoc(start, { name: "Anna", sex: "female", birthDate: "1990-01-01", heightCm: "18" }), /Größe/);
  const doc = C.accountDoc(start, { name: "Anna", sex: "female", birthDate: "1990-05-17", heightCm: "168,5" }, new Date("2026-11-14T20:00:00Z"));
  const cat = C.parseExport(doc);
  assert.equal(cat.machines.length, start.startpaket.maschinen);
  assert.ok(cat.machines.every((m) => m.images === "[]"), "ohne Bilder");
  assert.ok(cat.machines.some((m) => JSON.parse(m.muscle_groups).length > 0), "mit Muskelgruppen");
  assert.equal(cat.nutrition.foods.length, start.startpaket.lebensmittel);
  assert.ok(cat.exercises.length >= 60 && cat.sports.length >= 80, "Bibliothek");
  assert.ok(cat.startpaket, "als Konto am Handy erkennbar");
  assert.deepEqual(cat.pc.profile?.[0] ?? null, cat.pc.profile ? { id: 1, name: "Anna", height_cm: 168.5, birth_year: 1990, updated_at: "2026-11-14T20:00:00.000Z", birth_date: "1990-05-17", sex: "female", life_phase: null } : null);
  assert.ok(cat.columns.body_measurement.includes("metric_id"), "Spalten auch leerer Tabellen");
  assert.ok(cat.body.metrics.length > 20, "Messgrößen wie bei einem neuen PC-Benutzer");
});

test("Importieren mit einem Tipp (1.56.0): Stand der neuen Handy-Datei prüfen", () => {
  const now = new Date("2026-11-19T12:00:00Z");
  const pc = (at) => ({ exportedAt: at, startpaket: null });
  assert.deepEqual(C.importCheck(pc("2026-11-19T08:00:00Z"), pc("2026-11-19T11:00:00Z"), now), { action: "apply", hours: 1, stale: false });
  assert.equal(C.importCheck(pc("2026-11-19T11:00:00Z"), pc("2026-11-19T08:00:00Z"), now).action, "older");
  assert.equal(C.importCheck(pc("2026-11-19T11:00:00Z"), pc("2026-11-19T11:00:00.000Z"), now).action, "same");
  const old = C.importCheck(pc("2026-11-18T08:00:00Z"), pc("2026-11-19T06:00:00Z"), now);
  assert.deepEqual([old.action, old.stale, old.hours], ["apply", true, 6]);
  // vorher Konto am Handy oder nichts geladen: immer übernehmen
  assert.equal(C.importCheck({ exportedAt: "2026-11-19T11:00:00Z", startpaket: { v: 1 } }, pc("2026-11-01T08:00:00Z"), now).action, "apply");
  assert.equal(C.importCheck(null, pc(null), now).action, "apply");
});

test("Gerät einer Cardio-Übung (1.96.0): vom letzten Mal, in der Rückgabedatei, alte Schemastände ohne Spalte", () => {
  const cardioEx = { id: "e9", name: "Rudern", category: "cardio", muscle_group: null, equipment: null, notes: null, archived: 0, created_at: T0, updated_at: T0, resistance_profiles: null, machine_id: null, discipline: null, sport_id: null, cardio_kind: "row" };
  const cardioWe = { id: "we9", workout_id: "w1", exercise_id: "e9", position: 1, notes: null, created_at: T0, updated_at: T0, seat_height: null, seat_depth: null, chest_pad_height: null, chest_pad_angle: null, grip_width: null, backrest: null, footrest: null, rest_seconds: null, grip_position: null, machine_id: "m3" };
  const base = exportDoc();
  const doc = exportDoc({ exercise: [...base.tables.exercise, cardioEx], workout_exercise: [{ ...base.tables.workout_exercise[0], machine_id: null }, cardioWe] });
  const cat = C.parseExport(JSON.stringify(doc));
  assert.equal(cat.last.e9.machineId, "m3");
  const we = C.workoutExercise({ exerciseId: "e9", last: cat.last.e9 });
  assert.equal(we.machineId, "m3");
  we.sets = [{ ...C.newSet({ durationSeconds: 600 }), isDone: true }];
  let w = C.newWorkout({ title: "Cardio" });
  w.exercises.push(we);
  w = C.finishWorkout(w);
  const out = C.buildReturnFile(cat, [], [w]);
  assert.equal(out.tables.workout_exercise[0].machine_id, "m3");
  assert.ok(out.tables.machine.some((m) => m.id === "m3"));
  // PC ohne Spalte (älterer Export): Gerät entfällt, Rest bleibt
  const old = C.parseExport(JSON.stringify(exportDoc({ exercise: [...base.tables.exercise, cardioEx] })));
  const out2 = C.buildReturnFile(old, [], [w]);
  assert.equal("machine_id" in out2.tables.workout_exercise[0], false);
});

test("Suche (1.97.0): eigene Schlagworte, Merkmale und Notiz der Maschine", () => {
  const doc = exportDoc();
  doc.tables.machine[2] = { ...doc.tables.machine[2], tags: '["Lieblingsgerät","OG"]', notes: "hinten links" };
  const cat = C.parseExport(JSON.stringify(doc));
  assert.equal(C.search(cat, [], "lieblingsgerät")[0]?.machine?.id, "m3");
  assert.equal(C.search(cat, [], "hinten links")[0]?.machine?.id, "m3");
  assert.equal(C.machineKeywordText({ tags: '["A"]', features: '["B"]', category: "C" }), "A B C  ");
});

test("Rückgabedatei: zu alte PC-Daten für neuere Tabellen werden vorher gemeldet (1.153.0)", () => {
  const cat = C.parseExport(JSON.stringify(exportDoc()));
  const w = C.finishWorkout(C.newWorkout({ title: "T", now: new Date(T0) }));
  const gym = [{ id: "g1", name: "Studio", created_at: T0, updated_at: T0 }];
  const old = { ...cat, schemaVersion: 55 };
  assert.throws(() => C.buildReturnFile(old, [], [w], new Date(T0), { gym }), /zu alt \(Schemastand 55, nötig ist mindestens 65\)/);
  const fresh = { ...cat, schemaVersion: 77 };
  const doc = C.buildReturnFile(fresh, [], [w], new Date(T0), { gym });
  assert.equal(doc.schemaVersion, 77);
  assert.equal(doc.tables.gym.length, 1);
  assert.equal(C.staleSchemaMessage(55, ["workout", "deleted_record"]), null);
});

test("TABLE_SINCE passt zu den Migrationen der Desktop-App", () => {
  const dir = new URL("../src-tauri/core/migrations/", import.meta.url);
  let files;
  try {
    files = readdirSync(dir).filter((f) => /^\d{4}_.*\.sql$/.test(f)).sort();
  } catch {
    return; // Ordner fehlt (z. B. Testkopie ohne Desktop-Teil)
  }
  const seen = {};
  for (const f of files) {
    const n = Number(f.slice(0, 4));
    const sql = readFileSync(new URL(f, dir), "utf8");
    for (const m of sql.matchAll(/create\s+table\s+(?:if\s+not\s+exists\s+)?([a-z_]+)/gi)) {
      // Umbau-Tabellen heißen „…_neu“ bzw. seit Migration 86 „…_new“
      const t = m[1].toLowerCase().replace(/_(neu|new)$/, "");
      if (!(t in seen)) seen[t] = n;
    }
  }
  for (const [t, n] of Object.entries(seen)) {
    if (n > 38) assert.equal(C.TABLE_SINCE[t], n, `Tabelle ${t} (Migration ${n}) fehlt in TABLE_SINCE`);
  }
});

test("Startpaket trägt den Schemastand der neuesten Migration (1.273.0)", () => {
  // Die Kontodatei eines Kontos am Handy trägt den Schemastand des Startpakets. Ist es älter als die neueste
  // Migration, lehnt der PC neue Tabellen und Spalten ab (z. B. den Zeitraum der Tätigkeiten, Schema 109).
  // Nach jeder Migration: scripts/tools/handy/startpaket-erzeugen.py.
  const dir = new URL("../src-tauri/core/migrations/", import.meta.url);
  let files;
  try {
    files = readdirSync(dir).filter((f) => /^\d{4}_.*\.sql$/.test(f)).sort();
  } catch {
    return; // Ordner fehlt (z. B. Testkopie ohne Desktop-Teil)
  }
  const start = JSON.parse(readFileSync(new URL("./startpaket.json", import.meta.url), "utf8"));
  assert.equal(start.schemaVersion, Number(files[files.length - 1].slice(0, 4)));
  assert.ok(start.tables.neat_activity.c.includes("start_time"));
});

test("Version der App und des Service Workers stimmen überein (1.273.0)", () => {
  // `MOBILE_VERSION` steht unter Settings → Hilfe und auf dem Startbildschirm; `sw.js` entscheidet über das Update
  const sw = readFileSync(new URL("./sw.js", import.meta.url), "utf8");
  assert.equal(/lifespan-mobil-([\d.]+)/.exec(sw)?.[1], C.MOBILE_VERSION);
});

test("Geräteeinstellungen (1.154.0): Fußstütze Winkel, Drehachsen, Resistanceband, Reihenfolge und alte Schemastände", () => {
  assert.deepEqual(Object.values(C.SETTING_LABELS), [
    "Sitzhöhe", "Sitzweite", "Brustpolster", "Brustpolster Winkel", "Griffbreite", "Rückenlehne",
    "Fußstütze", "Fußstütze Winkel", "Drehachse 1", "Drehachse 2",
    "Resistanceband Anzahl", "Resistanceband Widerstand/Farbe",
  ]);
  assert.equal(C.BAND_RESISTANCE_OPTIONS[0], "Beige");
  assert.ok(C.BAND_RESISTANCE_OPTIONS.includes("Lila"));
  // Farben kombinierbar wie am PC
  let v = C.toggleBandColor("", "Blau");
  v = C.toggleBandColor(v, "Rot");
  assert.equal(v, "Rot + Blau");
  v = C.toggleBandColor(v, "Lila");
  assert.equal(v, "Rot + Blau + Lila");
  assert.equal(C.toggleBandColor(v, "Blau"), "Rot + Lila");
  assert.equal(C.toggleBandColor("15 kg + Gelb", "Rot"), "Gelb + Rot + 15 kg");
  assert.equal(C.hasBandColor("Rot + Blau", "blau"), true);
  const base = exportDoc();
  const we1 = { ...base.tables.workout_exercise[0], footrest_angle: "30°", pivot_axis_1: "3", pivot_axis_2: null, band_count: null, band_resistance: null };
  const cat = C.parseExport(JSON.stringify(exportDoc({ workout_exercise: [we1] })));
  assert.equal(cat.last.e1.settings.footrestAngle, "30°");
  assert.equal(cat.last.e1.settings.pivotAxis1, "3");
  const we = C.workoutExercise({ exerciseId: "e1", last: cat.last.e1 });
  we.settings = { ...we.settings, pivotAxis2: " 5 ", bandCount: "2", bandResistance: "Rot" };
  we.sets = [{ ...C.newSet({ reps: 8, weightKg: 80 }), isDone: true }];
  let w = C.newWorkout({ title: "Push" });
  w.exercises.push(we);
  w = C.finishWorkout(w);
  const row = C.buildReturnFile(cat, [], [w]).tables.workout_exercise[0];
  assert.equal(row.pivot_axis_2, "5");
  assert.equal(row.band_count, "2");
  assert.equal(row.band_resistance, "Rot");
  // PC vor Schema 78: neue Spalten entfallen, der Rest bleibt
  const old = C.buildReturnFile(C.parseExport(JSON.stringify(exportDoc())), [], [w]).tables.workout_exercise[0];
  assert.equal("pivot_axis_2" in old, false);
  assert.equal(old.seat_height, "5");
});

test("eine Datei mit allem (1.342.0): Name und Zusammenführen gleicher Einträge", () => {
  assert.match(C.returnFileName(new Date("2026-12-17T10:05:00"), "all"), /^JSP OS Handy-Daten 2026-12-17 1005\.json$/);
  const t = C.dedupeTables({
    training_plan: [{ id: "p1", name: "alt", notes: "x" }, { id: "p1", name: "neu" }],
    settings: [{ key: "ui.a", value: "1" }, { key: "ui.a", value: "2" }],
    gym: [{ id: "g1" }],
  });
  assert.deepEqual(t.training_plan, [{ id: "p1", name: "neu", notes: "x" }]);
  assert.deepEqual(t.settings, [{ key: "ui.a", value: "2" }]);
  assert.equal(t.gym.length, 1);
});

test("Beenden: eingetragene Startzeit und Dauer haben Vorrang (Umsetzungsliste 29.12.2026)", () => {
  const start = new Date("2026-12-29T17:00:00Z");
  const ende = new Date("2026-12-29T17:06:00Z");
  const w = C.newWorkout({ title: "T", now: start });
  assert.equal(C.finishWorkout(w, ende).durationMin, 6);
  const f = C.finishWorkout({ ...w, startTime: "16:15", durationMin: 75 }, ende);
  assert.equal(f.durationMin, 75);
  assert.equal(f.startTime, "16:15");
  assert.equal(C.finishWorkout({ ...w, startTime: null }, ende).startTime, C.localTime(start));
  assert.equal(C.durationError(null), null);
  assert.equal(C.durationError(75), null);
  for (const falsch of [0, 1441, NaN]) assert.match(C.durationError(falsch), /1 bis 1440/);
});

// ---- Einheit vom Handy und vom PC zusammenführen (1.400.2, Befund 31.12.2026: Liste 5 Übungen, geöffnet 4)
const T1 = "2026-12-31T12:00:00.000Z";
const T2 = "2026-12-31T13:00:00.000Z";
const T3 = "2026-12-31T14:00:00.000Z";
const pcTabellen = (ids, at, extra = {}) => ({
  workout: [{ id: "w1", date: "2026-12-31", title: "UK", status: "done", created_at: T1, updated_at: at, started_at: T1, finished_at: T1, duration_min: 62, ...extra }],
  workout_exercise: ids.map((id, i) => ({ id, workout_id: "w1", exercise_id: `ex-${id}`, position: i, created_at: T1, updated_at: at })),
  workout_set: ids.map((id) => ({ id: `s-${id}`, workout_exercise_id: id, position: 0, reps: 10, weight_kg: 50, is_done: 1, created_at: T1, updated_at: at })),
});
const vomHandy = (ids, at, mehr = {}) => {
  const p = pcTabellen(ids, at);
  const sets = new Map(ids.map((id) => [id, p.workout_set.filter((s) => s.workout_exercise_id === id)]));
  const w = C.workoutFromPc(p.workout[0], p.workout_exercise, sets);
  delete w.fromPc;
  return { ...w, exported: false, ...mehr };
};
const kennungen = (w) => w.exercises.map((e) => e.id);

test("Einheit: am PC ergänzte Übung kommt auch in die Kopie vom Handy", () => {
  for (const at of [T1, T3]) {
    const [w] = C.mergePcWorkouts([vomHandy(["a", "b", "d"], T2)], pcTabellen(["a", "b", "c", "d"], at));
    assert.deepEqual(kennungen(w), ["a", "b", "c", "d"]);
    assert.equal(w.exported, false);
    assert.equal(w.updatedAt, T2);
  }
  // zweiter Durchgang ändert nichts mehr (gleiches Objekt)
  const pc = pcTabellen(["a", "b", "c"], T3, { title: "Unterkörper" });
  const einmal = C.mergePcWorkouts([vomHandy(["a"], T2)], pc);
  assert.equal(einmal[0].title, "Unterkörper");
  assert.equal(C.mergePcWorkouts(einmal, pc), einmal);
});

test("Einheit: neuere Werte gelten, am Handy Entferntes und Ergänztes bleibt", () => {
  const pc = pcTabellen(["a", "b"], T1);
  const tomb = (at) => ({ tombstones: [{ table: "workout_exercise", id: "b", at }, { table: "workout_set", id: "s-b", at }] });
  // am Handy danach entfernt: bleibt weg, lässt sich zurückholen
  const own = vomHandy(["a", "neu"], T2, tomb(T2));
  const liste = [own];
  assert.equal(C.mergePcWorkouts(liste, pc), liste);
  const sets = new Map(pc.workout_exercise.map((e) => [e.id, pc.workout_set.filter((s) => s.workout_exercise_id === e.id)]));
  const [b] = C.removedHereExercises(own, pc.workout[0], pc.workout_exercise, sets);
  assert.equal(b.id, "b");
  const zurueck = C.restoreExercise(own, b, new Date(T3));
  assert.deepEqual([kennungen(zurueck), zurueck.tombstones, zurueck.exported, zurueck.updatedAt], [["a", "b", "neu"], [], false, T3]);
  // am PC danach wieder geändert: kommt zurück (wie beim Abgleich am PC)
  assert.deepEqual(kennungen(C.mergePcWorkouts([own], pcTabellen(["a", "b"], T3))[0]), ["a", "neu", "b"]);
  // Satzwerte: der neuere Stand gewinnt
  const wert = (at) => {
    const p = pcTabellen(["a"], at);
    p.workout_set[0].reps = 12;
    return C.mergePcWorkouts([vomHandy(["a"], T2)], p)[0].exercises[0].sets[0].reps;
  };
  assert.deepEqual([wert(T1), wert(T3)], [10, 12]);
});

test("Einheit: am PC gelöschte Übung verschwindet, laufende Bearbeitung bleibt unberührt", () => {
  const pc = { ...pcTabellen(["a"], T3), deleted_record: [{ table_name: "workout_exercise", record_id: "b", deleted_at: T3 }] };
  const liste = [vomHandy(["a", "b"], T2)];
  assert.deepEqual(kennungen(C.mergePcWorkouts(liste, pc)[0]), ["a"]);
  assert.equal(C.mergePcWorkouts(liste, pc, "w1"), liste);
});
