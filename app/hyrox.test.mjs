// Tests: node --test hyrox.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import * as HX from "./hyrox.js";
import { buildReturnFile, checkWorkout, workoutFromPc } from "./core.js";

test("Ablauf: 16 Abschnitte, Laufen vor jeder Station, Gewichte der Klasse", () => {
  const segs = HX.hyroxSegments("women_open");
  assert.equal(segs.length, 16);
  assert.deepEqual(segs.filter((s, i) => i % 2 === 0).map((s) => s.station.key), Array(8).fill("run"));
  assert.equal(segs[0].notes, "Lauf 1 von 8");
  const push = segs.find((s) => s.station.key === "sledPush");
  assert.equal(push.weightKg, 102);
  assert.equal(push.distanceM, 50);
  const wb = segs.find((s) => s.station.key === "wallBalls");
  assert.deepEqual([wb.reps, wb.weightKg, wb.notes], [100, 4, "Ziel 2,70 m"]);
  assert.equal(HX.hyroxSegments(null).find((s) => s.station.key === "sledPush").weightKg, null);
});

test("Vorlagen, Klassen und Gewichte", () => {
  assert.equal(HX.hyroxTemplate(HX.HYROX_SIMULATION_ID), "simulation");
  assert.equal(HX.hyroxTemplate(HX.HYROX_RACE_MEN_ID), "men");
  assert.equal(HX.hyroxTemplate("x"), null);
  assert.equal(HX.defaultDivision("women"), "women_open");
  assert.ok(HX.divisionsFor("men").every((d) => d.sex !== "women"));
  assert.ok(HX.divisionsFor("men").some((d) => d.value === "doubles_mixed"));
  assert.equal(HX.divisionSex("men_pro"), "men");
  assert.equal(HX.weightsForDivision("relay_mixed"), null);
  assert.deepEqual(HX.loadFor(HX.HYROX_STATIONS.farmersCarry.exerciseId, "men_pro"), { weightKg: 32, notes: "2 × 32 kg (je Hand)" });
});

test("Stationen zuordnen: ID, sonst Name; fehlende werden genannt", () => {
  const { found, missing } = HX.matchStations([
    { id: HX.HYROX_STATIONS.run.exerciseId, name: "egal" },
    { id: "eigen", name: "skierg" },
  ]);
  assert.equal(found.get("run").name, "egal");
  assert.equal(found.get("ski").id, "eigen");
  assert.equal(missing.length, 7);
  const ex = HX.stationExercise(missing[0], "id-1", "2026-11-16T10:00:00.000Z");
  assert.equal(ex.discipline, "Hyrox");
  assert.equal(ex.machine_id, null);
});

test("Endzeit und Platzierung", () => {
  assert.equal(HX.parseFinishTime("1:28:12"), 5292);
  assert.equal(HX.parseFinishTime("58:03"), 3483);
  assert.equal(HX.parseFinishTime(""), null);
  assert.ok(Number.isNaN(HX.parseFinishTime("1:75")));
  assert.equal(HX.formatFinishTime(5292), "1:28:12");
  assert.equal(HX.placementText(120, 1500), "120. von 1.500");
});

test("Prüfung wie am PC", () => {
  assert.deepEqual(HX.checkCompetition(null), []);
  const ok = { ...HX.emptyCompetition("men_open"), rank: 5, field: 10 };
  assert.deepEqual(HX.checkCompetition(ok), []);
  assert.equal(HX.checkCompetition({ ...ok, rank: 11 }).length, 1);
  assert.equal(HX.checkCompetition({ ...ok, division: "foo" }).length, 1);
  assert.equal(HX.checkCompetition({ ...ok, finishSeconds: NaN }).length, 1);
  assert.equal(HX.checkCompetition({ ...ok, rankAge: 1.5 }).length, 1);
});

test("Wettkampf: Rückgabedatei und Einheit vom PC", () => {
  const catalog = {
    exercises: [{ id: "ex-1", name: "Wall Balls", category: "strength", archived: 0, machine_id: null, sport_id: null }],
    machines: [],
    sports: [],
    plans: [],
    columns: {},
  };
  const c = { ...HX.emptyCompetition("men_pro"), sex: "men", finishText: "1:10:00", location: " Wien ", ageGroup: "30-34", rank: 3, field: 40, rankAge: 1, fieldAge: 8, finishSeconds: 4200 };
  const w = {
    id: "w-1", date: "2026-11-16", startTime: "10:00", title: "HYROX-Wettkampf", planDayId: null, perceivedExertion: null, notes: null,
    status: "done", startedAt: "2026-11-16T09:00:00Z", finishedAt: "2026-11-16T10:10:00Z", durationMin: 70, createdAt: "a", updatedAt: "b",
    competition: c,
    exercises: [{ id: "we-1", exerciseId: "ex-1", notes: null, settings: {}, restSeconds: null, sets: [{ id: "s-1", reps: 100, weightKg: 9, durationSeconds: null, distanceM: null, rpe: null, isWarmup: false, isUnilateral: false, isDone: true, isFailure: false, notes: "Ziel 3,00 m", rp: {} }] }],
  };
  assert.deepEqual(checkWorkout(w), []);
  const row = buildReturnFile(catalog, [], [w]).tables.workout[0];
  assert.equal(row.competition, "hyrox");
  assert.equal(row.comp_division, "men_pro");
  assert.equal(row.comp_location, "Wien");
  assert.equal(row.comp_finish_s, 4200);
  assert.equal(row.comp_rank_age, 1);
  assert.equal(row.sex, undefined);
  const back = workoutFromPc(row, [], new Map());
  assert.deepEqual(back.competition, { kind: "hyrox", division: "men_pro", location: "Wien", ageGroup: "30-34", rank: 3, field: 40, rankAge: 1, fieldAge: 8, finishSeconds: 4200 });
  // Ohne Wettkampf: alle Spalten leer (überschreibt alte Werte vom PC)
  const plain = buildReturnFile(catalog, [], [{ ...w, competition: null, extra: row }]).tables.workout[0];
  assert.equal(plain.competition, null);
  assert.equal(plain.comp_rank, null);
  assert.equal(workoutFromPc(plain, [], new Map()).competition, null);
});

test("Wettkampf in Trainingslisten (1.47.0, wie describeCompetition am PC)", () => {
  const c = HX.competitionFromRow({ competition: "hyrox", comp_division: "men_open", comp_location: "Wien", comp_finish_s: 5292, comp_rank: 120, comp_field: 1500 });
  assert.equal(HX.describeCompetition(c), `HYROX · ${HX.divisionLabel("men_open")} · Wien · 1:28:12 · Platz 120. von 1.500`);
  assert.equal(HX.describeCompetition(null), null);
  assert.equal(HX.competitionFromRow({ competition: null }), null);
});
