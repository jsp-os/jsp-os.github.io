import { test } from "node:test";
import assert from "node:assert/strict";
import * as D from "./pcdomain.js";
import { cardioExtraFields } from "./cardiofields.js";

test("Cardio-Block am Handy mit den Feldern des PCs (1.253.0)", () => {
  const bike = cardioExtraFields(D.cardio, "cycle");
  const pc = D.cardio.cardioFields("cycle").filter((f) => f !== "distance");
  assert.deepEqual(bike.slice(0, pc.length).map((f) => f.key), pc);
  assert.deepEqual(bike.slice(pc.length).map((f) => f.label), ["Ø Puls", "Max. Puls", "kcal brutto", "kcal netto", "MET-min"]);
  assert.ok(bike.find((f) => f.key === "powerW")?.col === "power_w");
  assert.ok(bike.every((f) => f.label && f.col));
  // jede Cardio-Art hat mindestens Puls und kcal
  assert.equal(cardioExtraFields(D.cardio, "other").length >= 4, true);
  assert.equal(cardioExtraFields(null, "run").length, 5);
});

test("Zonen je Disziplin am Handy wie am PC (1.254.0)", () => {
  const HD = D.heartDiscipline;
  const run = [119, 131, 144, 156, 169].map((from, i, a) => ({ from, to: a[i + 1] ?? 181 }));
  const bike = HD.zonesForKind("cycle", run, HD.parseHeartDiscipline(null));
  assert.deepEqual(bike[0], { from: 106.5, to: 118.5 });
  assert.equal(D.cardioMuscles.zoneOfPulse(110, bike), 1);
  assert.equal(D.cardioMuscles.zoneOfPulse(110, run), 0);
  assert.equal(HD.HEART_DISCIPLINE_KEY, "ui.heart_discipline");
});

test("Dauer und Beginn beim Nachtragen einer Cardio-Einheit (1.254.0)", async () => {
  const { applyAutoTimes } = await import("./cardiofields.js");
  const cardio = (id) => id === "rad";
  const w = { backfill: true, date: "2026-12-07", startTime: null, durationMin: null, exercises: [{ exerciseId: "rad", sets: [{ durationSeconds: 1800 }] }] };
  const opts = { now: new Date(2026, 11, 7, 12, 5), today: "2026-12-07", startBefore: D.workoutAutoTime.startBefore };
  assert.equal(applyAutoTimes(w, cardio, opts), true);
  assert.deepEqual([w.durationMin, w.startTime], [30, "11:35"]);
  // von Hand geändert: bleibt
  w.autoDur = false;
  w.exercises[0].sets.push({ durationSeconds: 600 });
  assert.equal(applyAutoTimes(w, cardio, opts), false);
  assert.equal(w.durationMin, 30);
  // Krafttraining in der Einheit oder laufendes Training: nichts
  const mixed = { backfill: true, date: "2026-12-07", durationMin: null, exercises: [{ exerciseId: "rad", sets: [{ durationSeconds: 600 }] }, { exerciseId: "bank", sets: [{}] }] };
  assert.equal(applyAutoTimes(mixed, cardio, opts), false);
  assert.equal(applyAutoTimes({ ...w, backfill: false, editOf: undefined, autoDur: undefined }, cardio, opts), false);
});
