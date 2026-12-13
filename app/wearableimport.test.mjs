import { test } from "node:test";
import assert from "node:assert/strict";
import * as WI from "./wearableimport.js";
import * as BD from "./bodydata.js";
import * as LG from "./logsdata.js";
import * as TR from "./trainingdata.js";
import * as GLD from "./glucosedata.js";
import { makeDb } from "./pcdb.js";

const metric = (n, name, unit, decimals = 0) => ({ id: BD.builtinMetricId(n), name, unit, category: "vital", min_value: 0, max_value: 500, decimals, position: n, archived: 0 });
const catalog = () => ({
  body: {
    metrics: [metric(1, "Körpergewicht", "kg", 1), metric(2, "Körperfettanteil", "%", 1), metric(14, "Blutdruck systolisch", "mmHg"), metric(15, "Blutdruck diastolisch", "mmHg"), metric(18, "Ruhepuls", "/min"), metric(19, "HRV", "ms")],
    measurements: [{ id: "m-pc", metric_id: BD.builtinMetricId(18), date: "2026-11-27", value: 50, created_at: "a", updated_at: "a" }],
  },
  pc: { sleep_log: [{ id: "s-pc", date: "2026-11-27", bed_time: "23:00", wake_time: "07:00", created_at: "a", updated_at: "a" }] },
});
let n = 0;
const uuid = () => `00000000-0000-7000-8000-${String(++n).padStart(12, "0")}`;
const now = new Date("2026-11-30T10:00:00Z");

test("Uhr-Werte am Handy übernehmen wie wearable::run (vorhandene bleiben)", () => {
  const cat = catalog();
  const raw = { pc: { neat_day: [{ id: "n-pc", date: "2026-11-28", steps: 8000, created_at: "a", updated_at: "a" }] }, columns: {} };
  const ctx = { db: makeDb(cat, {}), catalog: cat, raw, body: BD.emptyBodyLocal(), logs: LG.emptyLogsLocal(), train: TR.emptyTrainLocal(), glucose: GLD.emptyGlucoseLocal() };
  const vendor = {
    vendor: "garmin",
    days: [
      { date: "2026-11-27", sleep: { bedTime: "23:10", wakeTime: "06:40" }, restingHr: 49, hrvMs: 62.4 },
      { date: "2026-11-28", sleep: { bedTime: "22:50", wakeTime: "06:30", awakeMin: 20, lightMin: 240, deepMin: 80, remMin: 100, efficiencyPct: 93 }, restingHr: 48, steps: 9500, weightKg: 81.26 },
      { date: "2026-11-29", sleep: { bedTime: "23:00", wakeTime: "23:00" }, steps: 12000 },
    ],
    body: [{ date: "2026-11-29", time: "07:30", metric: "systolic", value: 121 }],
    glucose: [],
  };
  const rep = WI.applyVendor(ctx, vendor, "Garmin", { uuid, now });
  assert.deepEqual([rep.sleep.new, rep.sleep.existing, rep.sleep.skipped], [1, 1, 1], "27. vom PC bleibt, 29. ungültig");
  assert.deepEqual([rep.restingHr.new, rep.restingHr.existing], [1, 1]);
  assert.equal(rep.hrv.new, 1);
  assert.deepEqual([rep.steps.new, rep.steps.existing], [1, 1], "28. hat schon Schritte vom PC");
  assert.equal(rep.weight.new, 1);
  assert.equal(rep.body.new, 1);
  assert.match(rep.problems[0], /2026-11-29 Schlaf/);
  // Ablage: Werte gerundet, Herkunft als Messmethode, HRV/Ruhepuls „nachts“
  const vals = BD.allValues(cat, ctx.body);
  const hrv = vals.get(BD.builtinMetricId(19))[0].row;
  assert.deepEqual([hrv.value, hrv.method, hrv.condition], [62, "Garmin", "night"]);
  assert.equal(vals.get(BD.builtinMetricId(1))[0].row.value, 81.3);
  assert.equal(vals.get(BD.builtinMetricId(14))[0].row.time, "07:30");
  const night = Object.values(ctx.logs.sleep)[0].row;
  assert.deepEqual([night.date, night.bed_time, night.deep_min, night.method], ["2026-11-28", "22:50", 80, "Garmin"]);
  const neat = TR.rowsOf(raw, ctx.train, "neat_day").find((d) => d.date === "2026-11-29");
  assert.equal(neat.steps, 12000);
  assert.match(WI.reportText(rep), /Neu: 1 Nacht,/);
  // zweiter Durchlauf: alles schon vorhanden
  const ctx2 = { ...ctx, db: makeDb(cat, { logs: { sleep: Object.values(ctx.logs.sleep).map((e) => e.row) } }) };
  const rep2 = WI.applyVendor(ctx2, vendor, "Garmin", { uuid, now });
  assert.equal(rep2.sleep.new + rep2.restingHr.new + rep2.hrv.new + rep2.steps.new + rep2.weight.new + rep2.body.new, 0);
});

test("Apple Health: Puls je Minute und Schritte über den Tag gehen in die Ablage fürs Senden", async () => {
  const PR = await import("./paritydata.js");
  const cat = catalog();
  cat.pc.heart_rate_day = [
    { id: "h-pc", date: "2026-11-28", source: "Apple Health", samples: "[[600,70],[601,72]]", sample_count: 2, min_bpm: 70, max_bpm: 72, avg_bpm: 71, created_at: "a", updated_at: "a" },
  ];
  const raw = { pc: {}, columns: { heart_rate_day: ["id", "date", "source", "samples", "sample_count", "min_bpm", "max_bpm", "avg_bpm", "created_at", "updated_at"] } };
  const parity = PR.emptyParity();
  const ctx = { db: makeDb(cat, {}), catalog: cat, raw, body: BD.emptyBodyLocal(), logs: LG.emptyLogsLocal(), train: TR.emptyTrainLocal(), glucose: GLD.emptyGlucoseLocal(), parity };
  const vendor = {
    vendor: "apple",
    days: [],
    series: [
      { date: "2026-11-28", heart: [[601, 80], [602, 90], [700, 300]], steps: [] },
      { date: "2026-11-29", heart: [[480, 60]], steps: [[480, 120], [485, 300]] },
      { date: "2026-11-30", heart: [[0, 20]], steps: [] },
    ],
  };
  const rep = WI.applyVendor(ctx, vendor, "Apple Health", { uuid, now, seriesSource: "Apple Health" });
  assert.equal(rep.heartDays.new, 2);
  assert.equal(rep.stepDays.new, 1);
  const out = PR.parityTables(parity);
  const h28 = out.heart_rate_day.find((r) => r.date === "2026-11-28");
  // vorhandene Zeile vom PC (gleiche ID), gleiche Minute: neuer Wert; ungültige Werte fallen weg
  assert.equal(h28.id, "h-pc");
  assert.deepEqual(JSON.parse(h28.samples), [[600, 70], [601, 80], [602, 90]]);
  assert.deepEqual([h28.sample_count, h28.min_bpm, h28.max_bpm, h28.avg_bpm], [3, 70, 90, 80]);
  const d29 = out.wearable_day.find((r) => r.date === "2026-11-29");
  assert.equal(d29.source, "Apple Health");
  assert.equal(d29.step_samples, "[[480,120],[485,300]]");
  assert.match(WI.reportText(rep), /2 Tage Puls je Minute, 1 Tag Schritte über den Tag/);
  // Katalog zeigt die Werte sofort (Heart liest catalog.pc.heart_rate_day)
  const shown = PR.overlayCatalog(cat, parity).pc.heart_rate_day;
  assert.equal(shown.length, 2);
  // zweiter Import derselben Datei: nichts Neues
  const cat2 = PR.overlayCatalog(cat, parity);
  const rep2 = WI.applyVendor({ ...ctx, catalog: { ...cat, pc: { ...cat.pc, heart_rate_day: [] } } }, vendor, "Apple Health", { uuid, now, seriesSource: "Apple Health" });
  assert.equal(rep2.heartDays.new, 0);
  assert.equal(rep2.stepDays.new, 0);
  assert.ok(cat2);
});
