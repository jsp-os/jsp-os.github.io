// Tests: node --test polarexport.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import * as D from "./pcdomain.js";
import * as PX from "./polarexport.js";
import * as PR from "./paritydata.js";
import * as BD from "./bodydata.js";
import * as LG from "./logsdata.js";
import * as TR from "./trainingdata.js";
import * as GLD from "./glucosedata.js";
import { makeDb } from "./pcdb.js";

let n = 0;
const uuid = () => `00000000-0000-7000-8000-${String(++n).padStart(12, "0")}`;
const now = new Date("2026-12-04T10:00:00Z");
const metric = (k, name, unit, decimals = 0, max = 500) => ({ id: BD.builtinMetricId(k), name, unit, category: "vital", min_value: 0, max_value: max, decimals, position: k, archived: 0 });

const HR = `{"deviceDays":[{"deviceId":"A","date":"2026-11-15","samples":[
  {"heartRate":60,"secondsFromDayStart":1800},{"heartRate":62,"secondsFromDayStart":1805},{"heartRate":55,"secondsFromDayStart":3600}]}]}`;
const SLEEP = `[{"night":"2026-11-15","evaluation":{"phaseDurations":{"light":"PT5H2M","deep":"PT38M","rem":"PT1H44M30S","unknown":"PT0S"},
  "interruptions":{"totalDuration":"PT46M30S","shortDuration":"PT26M","longDuration":"PT20M30S","totalCount":21,"longCount":5,"shortCount":16},
  "analysis":{"continuityIndex":1.6,"continuityClass":1}},"sleepResult":{"hypnogram":{"sleepStart":"2026-11-15T00:20:19+01:00",
  "sleepEnd":"2026-11-15T08:31:19+01:00","sleepStateChanges":[{"offsetFromStart":"PT0S","state":"WAKE"},{"offsetFromStart":"PT1M","state":"NONREM3"}],
  "rating":"SLEPT_QUITE_WELL","sleepGoal":"PT7H","deviceId":"A"}}}]`;
const SCORE = `[{"night":"2026-11-15","sleepScoreResult":{"sleepScore":66.7}},{"night":"2026-11-14","sleepScoreResult":{"sleepScore":70}}]`;
const REC = `[{"night":"2026-11-15","meanNightlyRecoveryRri":1000,"meanNightlyRecoveryRMSSD":56,"meanNightlyRecoveryRespirationInterval":5000,"ansStatus":-2.6}]`;
const TRAINING = `{"identifier":{"id":"T1"},"startTime":"2026-11-15T09:00:09","durationMillis":3600000,"calories":500,"hrAvg":125,"sport":{"id":"83"}}`;
const CAL = `{"weights":[{"weight":80.04,"date":"2026-11-15"}]}`;
const FIT = `{"startTime":"2026-11-15T08:00:00","fitnessTestResult":{"ownIndex":52}}`;
const ACT = `{"date":"2026-11-15","summary":{"stepCount":9000},"samples":{"steps":[{"localTime":"07:00:00","value":30}]}}`;

function setup(pc = {}) {
  const catalog = {
    body: { metrics: [metric(1, "Körpergewicht", "kg", 1), metric(16, "VO2max", "ml/kg/min", 1), metric(18, "Ruhepuls", "/min"), metric(19, "HRV", "ms"), metric(20, "Atemfrequenz", "/min", 1), metric(21, "RR", "ms", 0, 3000), metric(22, "ANS", "", 1, 1000)], measurements: [] },
    pc,
  };
  catalog.body.metrics.find((m) => m.id === BD.builtinMetricId(22)).min_value = -1000;
  const raw = { pc, columns: {} };
  return { db: makeDb(catalog, {}), catalog, raw, parity: PR.emptyParity(), body: BD.emptyBodyLocal(), logs: LG.emptyLogsLocal(), train: TR.emptyTrainLocal(), glucose: GLD.emptyGlucoseLocal() };
}

const parts = (files) => files.map(([name, text]) => D.polarExportRows.parsePolarExportEntry(name, text)).sort((a, b) => D.polarExportRows.exportKindOrder(a.kind ?? "") - D.polarExportRows.exportKindOrder(b.kind ?? ""));

test("Polar-Datenexport am Handy: Mess-Tabellen und Tageswerte wie am PC", () => {
  const ctx = setup();
  const p = parts([
    ["sleep_score_1.json", SCORE],
    ["247ohr_2026_11-1.json", HR],
    ["sleep_result_1.json", SLEEP],
    ["nightly_recovery_1.json", REC],
    ["training-session_1.json", TRAINING],
    ["calendar-items-1.json", CAL],
    ["fitness-test-results-1.json", FIT],
    ["activity-2026-11-15.json", ACT],
    ["ppi_samples_1.json", "[]"],
    ["profile.jpg", ""],
  ]);
  const rep = PX.applyPolarExport(ctx, p, { uuid, now });
  const t = PR.parityTables(ctx.parity);
  // Herzfrequenz, Nacht mit Ergebnis und Wert, Herzfrequenz der Nacht
  assert.deepEqual(JSON.parse(t.heart_rate_day[0].samples), [[30, 61], [60, 55]]);
  const n15 = t.wearable_sleep.find((s) => s.date === "2026-11-15");
  assert.equal(n15.sleep_score, 66.7);
  assert.equal(n15.deep_s, 38 * 60);
  assert.equal(n15.hr_samples, '{"00:30":61,"01:00":55}');
  assert.equal(t.wearable_sleep.length, 2, "Nacht 14.11. nur mit Schlafwert");
  assert.equal(t.wearable_recovery[0].hr_avg, 60);
  assert.equal(t.wearable_exercise[0].external_id, "T1");
  assert.equal(t.wearable_day[0].steps, 9000);
  // Schlafprotokoll mit Polars Wachphasen, Ruhepuls, HRV, Nachtwerte, Gewicht, VO2max, Schritte
  const log = Object.values(ctx.logs.sleep).map((e) => e.row);
  assert.equal(log.length, 1);
  assert.deepEqual([log[0].bed_time, log[0].wake_time, log[0].deep_min, log[0].quality, log[0].method], ["00:20", "08:31", 38, 8, "Polar"]);
  assert.deepEqual([log[0].awakenings, log[0].awakenings_long, log[0].awakenings_origin], [21, 5, "polar"]);
  assert.equal(rep.vendor.restingHr.new, 1);
  assert.equal(rep.vendor.hrv.new, 1);
  assert.equal(rep.vendor.nightValues.new, 3);
  assert.equal(rep.weights.new, 1);
  assert.equal(rep.vo2max.new, 1);
  assert.equal(rep.vendor.steps.new, 1);
  assert.equal(rep.pcOnly, 1);
  assert.match(PX.polarReportText(rep), /1 Tag Puls je Minute, 2 Nächte/);
  assert.match(PX.polarReportText(rep), /Herzschlag-Intervallen/);

  // Zweiter Import derselben Dateien: nichts doppelt
  const ctx2 = { ...ctx, catalog: PR.overlayCatalog(ctx.catalog, ctx.parity), db: makeDb(ctx.catalog, {}) };
  const rep2 = PX.applyPolarExport(ctx2, p, { uuid, now });
  assert.equal(rep2.heart.new + rep2.heart.filled, 0);
  assert.equal(rep2.sleep.new + rep2.exercises.new + rep2.recovery.new + rep2.days.new, 0);
  assert.equal(rep2.vo2max.existing, 1);
});

test("Einträge vom PC bleiben unverändert, fehlende Minuten werden ergänzt", () => {
  const pcSleep = { id: "s-pc", date: "2026-11-15", source: "Polar", sleep_start: "2026-11-15T00:20:19+01:00", sleep_end: "2026-11-15T08:31:19+01:00", deep_s: 100, sleep_score: null, created_at: "a", updated_at: "a" };
  const pcHeart = { id: "h-pc", date: "2026-11-15", source: "Polar", samples: "[[30,70]]", sample_count: 1, min_bpm: 70, max_bpm: 70, avg_bpm: 70, created_at: "a", updated_at: "a" };
  const pcEx = { id: "e-pc", date: "2026-11-15", source: "Polar", external_id: "ANDERS", start_time: "2026-11-15T09:00:00", created_at: "a", updated_at: "a" };
  const ctx = setup({ wearable_sleep: [pcSleep], heart_rate_day: [pcHeart], wearable_exercise: [pcEx] });
  const rep = PX.applyPolarExport(ctx, parts([["247ohr_1.json", HR], ["sleep_result_1.json", SLEEP], ["sleep_score_1.json", SCORE], ["training-session_1.json", TRAINING]]), { uuid, now });
  const t = PR.parityTables(ctx.parity);
  // Minute 30 bleibt 70, Minute 60 kommt dazu; gleiche Zeile (ID vom PC)
  assert.equal(t.heart_rate_day[0].id, "h-pc");
  assert.deepEqual(JSON.parse(t.heart_rate_day[0].samples), [[30, 70], [60, 55]]);
  // Nacht 15.11. vom PC unverändert (keine Zeile zum Senden), 14.11. neu
  assert.deepEqual(t.wearable_sleep.map((s) => s.date), ["2026-11-14"]);
  assert.equal(rep.sleep.existing, 1);
  // gleiche Startminute = dasselbe Training
  assert.equal(t.wearable_exercise, undefined);
  assert.equal(rep.exercises.existing, 1);
});
