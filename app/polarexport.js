// Jumyō Stark Prinzip Mobil – Polar-Datenexport direkt am Handy (1.229.0, Auftrag des Nutzers 04.12.2026 „Handy ganz ohne PC“).
//
// Die ZIP aus account.polar.com („Daten herunterladen“) wird am Handy gelesen. Die Dateien liest der geteilte
// Rechenkern (`polarExportRows` aus src/domain, dieselben Regeln wie `core/src/polar/export.rs`). Hier die Übernahme
// mit der Regel des PCs „Vorhandenes behalten, nur Fehlendes ergänzen“:
//   - Herzfrequenz je Minute (heart_rate_day, Herkunft „Polar“): nur fehlende Minuten;
//   - Schlaf, Erholung, Trainings, Tageswerte (wearable_sleep, wearable_recovery, wearable_exercise, wearable_day):
//     neue Nächte/Tage/Trainings; am Handy schon übernommene werden um leere Felder ergänzt. Einträge, die schon vom
//     PC kommen, bleiben unverändert (der PC hat dazu die Rohdaten – das Handy kennt sie nicht und darf sie beim
//     Abgleich nicht leeren);
//   - daraus wie am PC (`sync::store_inner` → `wearable::run`): neue Nächte im Schlafprotokoll (mit Polars
//     Wachphasen), Ruhepuls, HRV, Nachtwerte, Schritte, Gewicht und VO2max – vorhandene Einträge bleiben.
// Nicht am Handy: Rohdaten und Herzschlag-Intervalle (nur der Import am PC speichert sie).
// Alles liegt in den Speichern des Handys und geht mit „An den PC senden“ an den PC.

import * as D from "./pcdomain.js";
import * as PR from "./paritydata.js";
import * as BD from "./bodydata.js";
import * as WI from "./wearableimport.js";

export const POLAR = "Polar";
export const VO2MAX_METRIC_ID = BD.builtinMetricId(16);
const PX = () => D.polarExportRows;

/** Alle Teile einer ZIP zusammenführen (Reihenfolge wie `kind_order`; gleiche Nacht/gleicher Tag: leere Felder ergänzen). */
export function collectParts(parts) {
  const out = { heart: new Map(), days: new Map(), sleep: new Map(), recovery: new Map(), exercises: [], weights: [], vo2max: [], warnings: [], files: 0, pcOnly: 0 };
  const merge = (map, row) => {
    const old = map.get(row.date);
    if (!old) map.set(row.date, { ...row });
    else for (const [k, v] of Object.entries(row)) if (old[k] == null && v != null) old[k] = v;
  };
  for (const p of parts) {
    if (!p.kind) continue;
    out.files += 1;
    if (p.pcOnly) out.pcOnly += 1;
    for (const h of p.heart) {
      const m = out.heart.get(h.date) ?? new Map();
      for (const [min, bpm] of h.points) if (!m.has(min)) m.set(min, bpm);
      out.heart.set(h.date, m);
    }
    for (const r of p.days) merge(out.days, r);
    for (const r of p.sleep) merge(out.sleep, r);
    for (const r of p.recovery) merge(out.recovery, r);
    out.exercises.push(...p.exercises);
    out.weights.push(...p.weights);
    out.vo2max.push(...p.vo2max);
    out.warnings.push(...p.warnings);
  }
  return out;
}

const count = () => ({ new: 0, filled: 0, existing: 0 });

/** Leerer Bericht */
export function emptyPolarReport() {
  return { files: 0, pcOnly: 0, heart: count(), days: count(), sleep: count(), recovery: count(), exercises: count(), weights: count(), vo2max: count(), vendor: null, warnings: [], newExerciseIds: [] };
}

/** Spalten mit festem Anfangswert (NOT NULL DEFAULT am PC), sonst leer. Schema 108: Trainings der Uhr bearbeitet/gelöscht. */
const COLUMN_DEFAULTS = { wearable_exercise: { duration_edited: 0, hidden: 0 } };

function withColumns(raw, table, row) {
  const cols = raw?.columns?.[table];
  if (!cols) return row;
  const def = COLUMN_DEFAULTS[table] ?? {};
  return { ...Object.fromEntries(cols.map((c) => [c, def[c] ?? null])), ...row };
}

function parseList(v) {
  try {
    const x = typeof v === "string" ? JSON.parse(v) : v;
    return Array.isArray(x) ? x : [];
  } catch {
    return [];
  }
}

/**
 * Übernahme. `ctx` = { db (makeDb), catalog, raw (catalogRaw), parity, body, logs, train, glucose } – die Speicher
 * des Handys werden direkt geändert. `parts` = Ergebnisse von `polarExportRows.parsePolarExportEntry`.
 */
export function applyPolarExport(ctx, parts, { uuid, now = new Date() }) {
  const rep = emptyPolarReport();
  const all = collectParts(parts);
  rep.files = all.files;
  rep.pcOnly = all.pcOnly;
  rep.warnings.push(...all.warnings);
  const parity = ctx.parity;
  const base = (table) => ctx.raw?.pc?.[table] ?? ctx.catalog?.pc?.[table] ?? [];
  const current = (table) => PR.mergeRows(base(table), parity, table).filter((r) => r.source === POLAR);
  const isOwn = (table, id) => !!parity.rows[`${table}:${id}`];
  const fillRow = (old, add) => {
    const row = { ...old };
    let changed = false;
    for (const [k, v] of Object.entries(add)) {
      if (row[k] == null && v != null) {
        row[k] = v;
        changed = true;
      }
    }
    return changed ? row : null;
  };
  /** neue Zeile anlegen, eigene ergänzen, vom PC behalten */
  const upsert = (table, old, add, counter) => {
    if (!old) {
      const row = PR.putRow(parity, table, withColumns(ctx.raw, table, { ...add, id: uuid() }), now);
      counter.new += 1;
      return row;
    }
    if (!isOwn(table, old.id)) {
      counter.existing += 1;
      return old;
    }
    const filled = fillRow(old, add);
    if (!filled) {
      counter.existing += 1;
      return old;
    }
    counter.filled += 1;
    return PR.putRow(parity, table, filled, now);
  };

  // 1. Herzfrequenz je Minute: nur fehlende Minuten
  const heartRows = new Map(current("heart_rate_day").map((h) => [h.date, h]));
  for (const [date, minutes] of [...all.heart.entries()].sort()) {
    const old = heartRows.get(date) ?? null;
    const merged = new Map(parseList(old?.samples));
    let added = 0;
    for (const [m, b] of minutes) {
      if (!merged.has(m)) {
        merged.set(m, b);
        added += 1;
      }
    }
    if (!added) {
      rep.heart.existing += 1;
      continue;
    }
    const points = [...merged.entries()].sort((a, b) => a[0] - b[0]);
    const bpm = points.map((p) => p[1]);
    const row = withColumns(ctx.raw, "heart_rate_day", {
      ...(old ?? {}),
      id: old?.id ?? uuid(),
      date,
      source: POLAR,
      samples: JSON.stringify(points),
      sample_count: points.length,
      min_bpm: Math.min(...bpm),
      max_bpm: Math.max(...bpm),
      avg_bpm: Math.round((bpm.reduce((a, b) => a + b, 0) / bpm.length) * 10) / 10,
    });
    heartRows.set(date, PR.putRow(parity, "heart_rate_day", row, now));
    if (old) rep.heart.filled += 1;
    else rep.heart.new += 1;
  }
  const heartList = [...heartRows.values()].map((h) => ({ date: h.date, points: parseList(h.samples) }));

  // 2. Tageswerte
  const dayRows = new Map(current("wearable_day").map((d) => [d.date, d]));
  const days = [];
  for (const [date, add] of [...all.days.entries()].sort()) {
    days.push(upsert("wearable_day", dayRows.get(date) ?? null, add, rep.days));
  }

  // 3. Nächte (Herzfrequenz der Nacht aus den Minutenwerten)
  const sleepRows = new Map(current("wearable_sleep").map((s) => [s.date, s]));
  const nights = [];
  for (const [date, add0] of [...all.sleep.entries()].sort()) {
    const add = { ...add0 };
    if (add.sleep_start && add.sleep_end) add.hr_samples = PX().nightHr(heartList, add.sleep_start, add.sleep_end);
    nights.push(upsert("wearable_sleep", sleepRows.get(date) ?? null, add, rep.sleep));
  }

  // 4. Erholung
  const recRows = new Map(current("wearable_recovery").map((r) => [r.date, r]));
  const recoveries = [];
  for (const [date, add] of [...all.recovery.entries()].sort()) {
    recoveries.push(upsert("wearable_recovery", recRows.get(date) ?? null, add, rep.recovery));
  }

  // 5. Trainings: gleiche ID oder gleiche Startminute = dasselbe Training
  const exRows = current("wearable_exercise");
  const minute = (s) => (typeof s === "string" ? s.slice(0, 16) : null);
  for (const add of all.exercises) {
    const old = exRows.find((e) => e.date === add.date && (e.external_id === add.external_id || (minute(e.start_time) !== null && minute(e.start_time) === minute(add.start_time)))) ?? null;
    const row = upsert("wearable_exercise", old, add, rep.exercises);
    if (!old) {
      exRows.push(row);
      // neue Trainings bekommen danach eine Einheit unter Training (watchlink.js, 1.257.0)
      rep.newExerciseIds.push(row.id);
    }
  }

  // 6. Schlafprotokoll, Ruhepuls, HRV, Nachtwerte, Schritte, Gewicht über den Geräte-Import (überschreibt nichts)
  const byDate = new Map();
  const day = (date) => {
    if (!byDate.has(date)) byDate.set(date, { date });
    return byDate.get(date);
  };
  const entries = new Map();
  for (const s of nights) {
    const e = PX().sleepLogEntry(s);
    if (!e) continue;
    entries.set(s.date, e);
    day(s.date).sleep = e;
  }
  for (const r of recoveries) {
    if (r.hrv_ms != null) day(r.date).hrvMs = r.hrv_ms;
    if (r.hr_avg != null) day(r.date).restingHr = r.hr_avg;
    if (r.breathing_avg != null) day(r.date).breathingRate = r.breathing_avg;
    if (r.rr_avg_ms != null) day(r.date).rrAvgMs = r.rr_avg_ms;
    if (r.ans_charge != null) day(r.date).ansStatus = r.ans_charge;
  }
  for (const d of days) if (d.steps != null) day(d.date).steps = d.steps;
  for (const w of all.weights) if (!byDate.get(w.date)?.weightKg) day(w.date).weightKg = w.kg;
  const vendor = { vendor: "polar", days: [...byDate.values()].sort((a, b) => (a.date < b.date ? -1 : 1)) };
  if (vendor.days.length) {
    const before = new Set(Object.keys(ctx.logs?.sleep ?? {}));
    rep.vendor = WI.applyVendor(ctx, vendor, POLAR, { uuid, now });
    rep.weights.new = rep.vendor.weight.new;
    rep.weights.existing = rep.vendor.weight.existing;
    // Wachphasen mit Polars Zählung bzw. aus dem Hypnogramm (Herkunft wie am PC)
    for (const [id, e] of Object.entries(ctx.logs?.sleep ?? {})) {
      if (before.has(id)) continue;
      const x = entries.get(e.row.date);
      if (!x || x.awakenings === null || x.awakenings > D.quickFill.MAX_AWAKENINGS || x.awakeningsLong > x.awakenings) continue;
      e.row.awakenings = x.awakenings;
      e.row.awakenings_long = x.awakeningsLong;
      e.row.awakenings_origin = x.awakeningsOrigin;
      e.row.awakenings_long_origin = x.awakeningsOrigin;
    }
  }

  // 7. VO2max aus dem Fitnesstest (nur Tage ohne Wert)
  const values = BD.allValues(ctx.catalog, ctx.body);
  const has = (date) => (values.get(VO2MAX_METRIC_ID) ?? []).some((v) => v.row.date === date);
  const metric = (ctx.catalog?.body?.metrics ?? []).find((m) => m.id === VO2MAX_METRIC_ID);
  for (const v of all.vo2max) {
    if (has(v.date)) {
      rep.vo2max.existing += 1;
      continue;
    }
    if (!metric) continue;
    try {
      BD.saveValue(ctx.catalog, ctx.body, { metricId: VO2MAX_METRIC_ID, date: v.date, value: v.value, method: POLAR, notes: "Aus dem Polar-Datenexport" }, { uuid, now });
      const list = values.get(VO2MAX_METRIC_ID) ?? [];
      list.push({ row: { date: v.date } });
      values.set(VO2MAX_METRIC_ID, list);
      rep.vo2max.new += 1;
    } catch {
      // außerhalb des erlaubten Bereichs: nicht übernehmen (wie am PC)
    }
  }
  return rep;
}

/** Kurztext des Berichts */
export function polarReportText(rep) {
  const parts = [];
  const add = (one, many, c) => {
    const n = c.new + c.filled;
    if (n) parts.push(`${n} ${n === 1 ? one : many}`);
  };
  add("Tag Puls je Minute", "Tage Puls je Minute", rep.heart);
  add("Nacht", "Nächte", rep.sleep);
  add("× nächtliche Erholung", "× nächtliche Erholung", rep.recovery);
  add("Training", "Trainings", rep.exercises);
  add("Tag Aktivität", "Tage Aktivität", rep.days);
  add("× VO2max", "× VO2max", rep.vo2max);
  let t = parts.length ? `Übernommen: ${parts.join(", ")}.` : "Keine neuen Polar-Werte.";
  if (rep.vendor) t += ` ${WI.reportText(rep.vendor)}`;
  const kept = rep.sleep.existing + rep.recovery.existing + rep.exercises.existing + rep.days.existing;
  if (kept) t += ` ${kept} ${kept === 1 ? "Eintrag war" : "Einträge waren"} schon da und ${kept === 1 ? "bleibt" : "bleiben"} unverändert.`;
  if (rep.pcOnly) t += ` ${rep.pcOnly === 1 ? "Eine Datei" : `${rep.pcOnly} Dateien`} mit Herzschlag-Intervallen bzw. Rohdaten übernimmt nur der Import am PC.`;
  return t;
}
