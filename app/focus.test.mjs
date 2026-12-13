import { test } from "node:test";
import assert from "node:assert/strict";
import { focusInfo, machineNamesOf, nameHint, patternOf } from "./focusinfo.js";
import { FOCUS_DATA } from "./focusdata.js";
import { usageOf, usageFromRows } from "./core.js";

test("Muskelverteilung: Übung vor Maschine vor Standardprofil vor Text", () => {
  const rowMachine = Object.entries(FOCUS_DATA.patternOf).find(([, p]) => p === "row")[0];
  const focus = { machines: { [rowMachine]: [["lats", 70], ["biceps", 30]] }, exercises: { e1: [["chest_lower", 100]] } };
  assert.equal(focusInfo({ exerciseId: "e1", exerciseName: "X", machineId: rowMachine }, focus).source, "exercise");
  const m = focusInfo({ exerciseId: "e2", exerciseName: "X", machineId: rowMachine }, focus);
  assert.equal(m.source, "machine");
  assert.deepEqual(m.groups.map((g) => [g.label, g.total]), [["Oberarme", 30], ["Nacken und Rücken", 70]]);
  // Hauptmuskel = 100 % (1.70.0): Latissimus 70 → 100, Bizeps 30 → 43
  assert.deepEqual(m.groups.flatMap((g) => g.rows.map((r) => [r.muscle, r.percent, r.relative])), [["biceps", 30, 43], ["lats", 70, 100]]);
  const std = focusInfo({ exerciseId: "e2", exerciseName: "Rudern", machineId: rowMachine }, { machines: {}, exercises: {} });
  assert.equal(std.source, "pattern");
  assert.equal(std.groups.reduce((s, g) => s + g.total, 0), 100);
  assert.equal(patternOf(rowMachine, "egal"), "row");
  const txt = focusInfo({ exerciseId: "e3", exerciseName: "Freie Übung", muscleGroup: "Bizeps, Unterarme" }, null);
  assert.deepEqual(txt.terms, [{ label: "Bizeps", percent: 100 }, { label: "Unterarme", percent: 50 }]);
  assert.equal(focusInfo({ exerciseId: "e4", exerciseName: "Freie Übung" }, null).source, "none");
});

test("Nutzung: jedes Training einmal, PC und Handy zusammen", () => {
  const usage = usageFromRows(
    [{ id: "w1", status: "done", date: "2026-11-01" }, { id: "w2", status: "done", date: "2026-11-08" }, { id: "w3", status: "active", date: "2026-11-13" }],
    [{ workout_id: "w1", exercise_id: "a" }, { workout_id: "w1", exercise_id: "a" }, { workout_id: "w2", exercise_id: "b" }, { workout_id: "w3", exercise_id: "a" }],
  );
  const catalog = { usage };
  assert.deepEqual(usageOf(catalog, [], ["a"]), { count: 1, last: "2026-11-01" });
  assert.deepEqual(usageOf(catalog, [], ["a", "b"]), { count: 2, last: "2026-11-08" });
  const local = [{ id: "h1", status: "done", date: "2026-11-12", exercises: [{ exerciseId: "a" }] }];
  assert.deepEqual(usageOf(catalog, local, ["a"]), { count: 2, last: "2026-11-12" });
  assert.deepEqual(usageOf({}, [], ["x"]), { count: 0, last: null });
});

test("Zuordnung vom 13.11.2026: Einzweckgeräte, Kombigeräte, Rudern mit hohen Ellbogen", () => {
  assert.equal(patternOf("eigen-mw4v4fyj-baelv", null), "fly");
  assert.equal(patternOf("granite-glutinator", null), "abduction");
  assert.equal(patternOf("gymleco-314-chins-dips", "Dips"), "dip");
  assert.equal(patternOf("gymleco-314-chins-dips", "Klimmzug"), "pulldown");
  const upper = focusInfo({ exerciseId: "x", exerciseName: "Upper Back", machineId: "technogym-mn1p" }, null);
  assert.equal(upper.title, "Standardverteilung „Rudern“ mit hohen Ellbogen");
  assert.equal(upper.groups.reduce((s, g) => s + g.total, 0), 100);
});

test("Neue Muster vom 13.11.2026", () => {
  assert.equal(patternOf("gym80-4401", null), "deadlift");
  assert.equal(patternOf("gymleco-032-upright-row", null), "upright_row");
  assert.equal(patternOf("bootybuilder-booty-builder-split-squat-deadlift", "Split Squat"), "step_up");
  const neck = focusInfo({ exerciseId: "x", exerciseName: "Nacken", machineId: "lifefitness-4-way-neck" }, null);
  assert.equal(neck.title, "Standardverteilung „Nacken“");
  assert.equal(neck.groups.reduce((s, g) => s + g.total, 0), 100);
});

test("Muster über den Übungsnamen, Maschinenname zählt nicht (1.5.4)", () => {
  assert.equal(patternOf(null, "Rumänisches Kreuzheben"), "deadlift");
  assert.equal(patternOf(null, "Face Pull"), "reverse_fly");
  const names = machineNamesOf({ name: "Cable crossover", display_name: "Cable crossover", manufacturer: "Panatta" });
  assert.equal(patternOf("panatta-x", "Cable crossover", names), null);
  assert.equal(patternOf("panatta-x", "Kabel-Rudern", names), "row");
  assert.equal(nameHint("Squat Rack Kniebeuge", ["Squat Rack"]), "kniebeuge");
});

test("Hauptmuskel = 100 %: Gruppe als Bezug, wenn sie stärker ist (Beinpresse)", () => {
  const legPress = [["glutes", 24], ["vastus_lateralis", 22], ["vastus_medialis", 20], ["adductors", 12], ["rectus_femoris", 10]];
  const info = focusInfo({ exerciseId: "e1", exerciseName: "X" }, { machines: {}, exercises: { e1: legPress } });
  const rel = Object.fromEntries(info.groups.flatMap((g) => g.rows.map((r) => [r.muscle, r.relative])));
  assert.deepEqual(rel, { glutes: 46, adductors: 23, vastus_lateralis: 42, vastus_medialis: 38, rectus_femoris: 19 });
});
