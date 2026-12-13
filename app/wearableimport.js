// Jumyō Stark Prinzip Mobil – Werte von Uhr, Ring oder Waage aus Exportdateien übernehmen (1.194.0, APP eigenständig).
//
// Wunsch des Nutzers 30.11.2026: Uhr-Daten ohne PC. Die Leser der Herstellerdateien sind dieselben wie am PC
// (`src/domain/wearables`, im geteilten Rechenkern pcdomain.js). Die Übernahme folgt `repo/wearable.rs::run` und
// `ui/wearableApply.ts`: je Tag Schlaf (Nacht = Tag des Aufwachens), Ruhepuls, HRV, Gewicht und Schritte;
// dazu Blutdruck und Körperfettanteil (Withings) und Blutzucker. Vorhandene Einträge bleiben unverändert
// (wie am PC ohne „Überschreiben“). Ungültige Werte werden mit Grund übersprungen, der Rest wird übernommen.
// Alles landet in den Speichern des Handys und geht wie gewohnt mit „An den PC senden“ an den PC.

import * as BD from "./bodydata.js";
import * as LG from "./logsdata.js";
import * as TR from "./trainingdata.js";
import * as GLD from "./glucosedata.js";
import * as PR from "./paritydata.js";

export const MAX_DAYS = 4000;
const MAX_PROBLEMS = 20;

export const RESTING_HR_METRIC_ID = BD.builtinMetricId(18);
export const HRV_METRIC_ID = BD.builtinMetricId(19);
const BODY_METRIC = { systolic: 14, diastolic: 15, fatPct: 2 };

const count = () => ({ new: 0, existing: 0, skipped: 0 });

/** Leerer Bericht (Zählung je Bereich wie `WearableReport`). */
export function emptyReport() {
  return { sleep: count(), restingHr: count(), hrv: count(), weight: count(), steps: count(), body: count(), glucose: count(), heartDays: count(), stepDays: count(), nightValues: count(), problems: [] };
}

function problem(rep, text) {
  if (rep.problems.length < MAX_PROBLEMS) rep.problems.push(text);
}

const str = (v) => (v === null || v === undefined ? "" : String(v));

/**
 * Tageswerte eines Herstellers übernehmen. `ctx` = { db (makeDb), catalog, raw (catalogRaw), body, logs,
 * train, glucose, parity } – die Speicher des Handys werden direkt geändert. `vendor` = Ergebnis von
 * `parseWearableFiles` (ein Eintrag aus `vendors`), `source` = Herkunft (z. B. „Garmin“).
 */
export function applyVendor(ctx, vendor, source, { uuid, now = new Date(), seriesSource = null }) {
  const rep = emptyReport();
  const days = vendor.days.length > MAX_DAYS ? vendor.days.slice(vendor.days.length - MAX_DAYS) : vendor.days;
  const sleepDates = new Set((ctx.db?.sleep ?? []).map((s) => s.date));
  const values = BD.allValues(ctx.catalog, ctx.body);
  const hasValue = (metricId, date) => (values.get(metricId) ?? []).some((v) => v.row.date === date);
  const saveMetric = (metricId, date, value, extra, counter, label) => {
    if (hasValue(metricId, date)) {
      counter.existing += 1;
      return;
    }
    try {
      const metric = (ctx.catalog?.body?.metrics ?? []).find((m) => m.id === metricId);
      if (!metric) throw new Error("Messgröße nicht vorhanden.");
      const f = 10 ** (metric.decimals ?? 1);
      BD.saveValue(ctx.catalog, ctx.body, { metricId, date, value: Math.round(value * f) / f, method: source, ...extra }, { uuid, now });
      const list = values.get(metricId) ?? [];
      list.push({ row: { date } });
      values.set(metricId, list);
      counter.new += 1;
    } catch (e) {
      counter.skipped += 1;
      problem(rep, `${date} ${label}: ${e.message}`);
    }
  };
  for (const d of days) {
    if (d.sleep) {
      if (sleepDates.has(d.date)) rep.sleep.existing += 1;
      else {
        const s = d.sleep;
        const res = LG.saveSleep(
          ctx.db,
          ctx.logs,
          {
            date: d.date,
            bedTime: s.bedTime,
            wakeTime: s.wakeTime,
            awakeMin: str(s.awakeMin),
            lightMin: str(s.lightMin),
            deepMin: str(s.deepMin),
            remMin: str(s.remMin),
            efficiencyPct: str(s.efficiencyPct),
            quality: str(s.quality),
            method: source,
          },
          { uuid, now },
        );
        if (res.errors) {
          rep.sleep.skipped += 1;
          problem(rep, `${d.date} Schlaf: ${Object.values(res.errors)[0]}`);
        } else {
          sleepDates.add(d.date);
          rep.sleep.new += 1;
        }
      }
    }
    if (d.restingHr != null) saveMetric(RESTING_HR_METRIC_ID, d.date, d.restingHr, { condition: "night" }, rep.restingHr, "Ruhepuls");
    if (d.hrvMs != null) saveMetric(HRV_METRIC_ID, d.date, d.hrvMs, { condition: "night" }, rep.hrv, "HRV");
    if (d.weightKg != null) saveMetric(BD.WEIGHT_METRIC_ID, d.date, d.weightKg, {}, rep.weight, "Gewicht");
    // Nachtwerte (Polar-Datenexport, wie `wearable::run`): Atemfrequenz, Schlag-zu-Schlag-Intervall, ANS-Status
    if (d.breathingRate != null) saveMetric(BD.builtinMetricId(20), d.date, d.breathingRate, { condition: "night" }, rep.nightValues, "Atemfrequenz");
    if (d.rrAvgMs != null) saveMetric(BD.builtinMetricId(21), d.date, d.rrAvgMs, { condition: "night" }, rep.nightValues, "Schlag-zu-Schlag-Intervall");
    if (d.ansStatus != null) saveMetric(BD.builtinMetricId(22), d.date, d.ansStatus, { condition: "night" }, rep.nightValues, "ANS-Status");
    if (d.steps != null) {
      const old = TR.rowsOf(ctx.raw, ctx.train, "neat_day").find((x) => x.date === d.date) ?? null;
      if (old?.steps != null) rep.steps.existing += 1;
      else {
        try {
          const day = old ? TR.neatDayOf(old) : {};
          TR.saveNeat(ctx.raw, ctx.train, { ...day, date: d.date, steps: d.steps }, { uuid, now });
          rep.steps.new += 1;
        } catch (e) {
          rep.steps.skipped += 1;
          problem(rep, `${d.date} Schritte: ${e.message}`);
        }
      }
    }
  }
  // Körperwerte (Withings: Blutdruck, Körperfettanteil)
  for (const b of vendor.body ?? []) {
    const n = BODY_METRIC[b.metric];
    if (!n) continue;
    saveMetric(BD.builtinMetricId(n), b.date, b.value, b.time ? { time: b.time } : {}, rep.body, "Körperwert");
  }
  // Blutzucker (z. B. Apple Health)
  if ((vendor.glucose ?? []).length && ctx.glucose) {
    const g = GLD.importReadings(ctx.catalog, ctx.glucose, vendor.glucose, { uuid, now });
    rep.glucose.new += g.new + (g.updated ?? 0);
    rep.glucose.skipped += g.skipped;
    for (const p of g.problems ?? []) problem(rep, `Blutzucker ${p}`);
  }
  // Puls je Minute und Schritte je 5 Minuten (1.229.0, wie `wearable_data::import_series` am PC)
  if ((vendor.series ?? []).length && ctx.parity) applySeries(ctx, vendor.series, seriesSource ?? source, rep, { uuid, now });
  return rep;
}

const validPoint = (m, bpm) => Number.isInteger(m) && m >= 0 && m < 1440 && Number.isFinite(bpm) && bpm >= 25 && bpm <= 250;

/** Spalten einer PC-Tabelle mit `null` vorbelegen (die Rückgabedatei kennt nur vollständige Zeilen). */
function withColumns(raw, table, row) {
  const cols = raw?.columns?.[table];
  if (!cols) return row;
  return { ...Object.fromEntries(cols.map((c) => [c, null])), ...row };
}

function parseList(v) {
  if (Array.isArray(v)) return v;
  try {
    const x = JSON.parse(v ?? "[]");
    return Array.isArray(x) ? x : [];
  } catch {
    return [];
  }
}

/**
 * Tagesverläufe übernehmen (`heart_rate_day`, `wearable_day.step_samples`) – Ablage `parity`, geht mit „An den PC
 * senden“ an den PC (Abgleich über Datum + Herkunft). Puls: gleiche Minute = neuer Wert, Anzahl/Min/Max/Mittel neu
 * (wie `upsert_heart_day`). Schritte: Liste des Tages ersetzt (wie `upsert_day`).
 */
export function applySeries(ctx, series, source, rep, { uuid, now = new Date() }) {
  const pc = ctx.catalog?.pc ?? {};
  const heartRows = PR.mergeRows(pc.heart_rate_day ?? [], ctx.parity, "heart_rate_day");
  const dayRows = PR.mergeRows(pc.wearable_day ?? [], ctx.parity, "wearable_day");
  const src = String(source).trim().slice(0, 40);
  for (const d of series) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d.date ?? "")) continue;
    const heart = (d.heart ?? []).filter(([m, b]) => validPoint(m, b));
    if (heart.length) {
      const old = heartRows.find((h) => h.date === d.date && h.source === src) ?? null;
      const merged = new Map(parseList(old?.samples).filter(([m, b]) => validPoint(m, b)));
      const before = JSON.stringify([...merged.entries()].sort((a, b) => a[0] - b[0]));
      for (const [m, b] of heart) merged.set(m, Math.round(b));
      const points = [...merged.entries()].sort((a, b) => a[0] - b[0]);
      if (JSON.stringify(points) === before) rep.heartDays.existing += 1;
      else {
        const bpm = points.map((p) => p[1]);
        const avg = Math.round((bpm.reduce((a, b) => a + b, 0) / bpm.length) * 10) / 10;
        const row = withColumns(ctx.raw, "heart_rate_day", {
          ...(old ?? {}),
          id: old?.id ?? uuid(),
          date: d.date,
          source: src,
          samples: JSON.stringify(points),
          sample_count: points.length,
          min_bpm: Math.min(...bpm),
          max_bpm: Math.max(...bpm),
          avg_bpm: avg,
        });
        PR.putRow(ctx.parity, "heart_rate_day", row, now);
        rep.heartDays.new += 1;
      }
    }
    const steps = (d.steps ?? []).filter(([m, n]) => Number.isInteger(m) && m >= 0 && m < 1440 && Number.isFinite(n) && n >= 0 && n <= 10000);
    if (steps.length) {
      const old = dayRows.find((x) => x.date === d.date && x.source === src) ?? null;
      const json = JSON.stringify(steps.map(([m, n]) => [m, Math.round(n)]));
      if (old?.step_samples === json) rep.stepDays.existing += 1;
      else {
        const row = withColumns(ctx.raw, "wearable_day", { ...(old ?? {}), id: old?.id ?? uuid(), date: d.date, source: src, step_samples: json });
        PR.putRow(ctx.parity, "wearable_day", row, now);
        rep.stepDays.new += 1;
      }
    }
  }
}

/** Kurztext des Berichts (wie `applyVendorAll` am PC). */
export function reportText(rep) {
  const parts = [];
  const add = (label, c, one = label) => {
    if (c.new) parts.push(`${c.new} ${c.new === 1 ? one : label}`);
  };
  add("Nächte", rep.sleep, "Nacht");
  add("× Ruhepuls", rep.restingHr);
  add("× HRV", rep.hrv);
  add("× Gewicht", rep.weight);
  add("Tage Schritte", rep.steps, "Tag Schritte");
  add("Körperwerte", rep.body, "Körperwert");
  add("Blutzuckerwerte", rep.glucose, "Blutzuckerwert");
  add("Nachtwerte", rep.nightValues ?? count(), "Nachtwert");
  add("Tage Puls je Minute", rep.heartDays ?? count(), "Tag Puls je Minute");
  add("Tage Schritte über den Tag", rep.stepDays ?? count(), "Tag Schritte über den Tag");
  const existing = rep.sleep.existing + rep.restingHr.existing + rep.hrv.existing + rep.weight.existing + rep.steps.existing + rep.body.existing;
  const skipped = rep.sleep.skipped + rep.restingHr.skipped + rep.hrv.skipped + rep.weight.skipped + rep.steps.skipped + rep.body.skipped + rep.glucose.skipped;
  let t = parts.length ? `Neu: ${parts.join(", ")}.` : "Keine neuen Werte.";
  if (existing) t += ` ${existing} schon vorhanden (bleiben unverändert).`;
  if (skipped) t += ` ${skipped} übersprungen.`;
  return t;
}
