// Jumyō Stark Prinzip Mobil – Schlaf und Regeneration am Handy (1.7.0), reine Logik ohne Oberfläche.
//
// Daten vom PC: Tabellen sleep_log, sleep_nap und recovery_log aus der Exportdatei (catalog.pc).
// Am Handy erfasste oder geänderte Einträge liegen in `local` (id → { row, sent }), Löschungen
// als Löschvermerk. Sie gehen mit „Körperwerte senden“ an den PC; beim Abgleich am PC gilt je
// Nacht bzw. Tag ein Eintrag (natürlicher Schlüssel: Datum), der neuere Stand gewinnt.
// Prüfregeln wie im Rust-Kern (sleep.rs, nap.rs, recovery.rs).
// Seit 1.56.0 auch die Griffkraft aus Quick Fill (grip_strength_measurement, je Tag eine Messung,
// grip.rs).
// Seit 1.197.0 Muskelkater je Region (Spalte soreness_regions, JSON-Text wie PC Schema 89).
// Seit 1.220.0 Wachphasen über 90 Sekunden (Spalte awakenings_long, wie PC Schema 96).
// Seit 1.221.0 Herkunft automatisch eingetragener Wachphasen (awakenings_origin, awakenings_long_origin wie PC
// Schema 97): bleibt nur, solange der Wert unverändert ist; selbst geänderte Werte sind eigene Angaben (leer).

import { deletionYields, localYields } from "./syncrule.js";
import * as D from "./pcdomain.js";
const SR = D.soreness;

export const SLEEP_COLUMNS = [
  "id",
  "date",
  "bed_time",
  "wake_time",
  "sleep_latency_min",
  "awake_min",
  "quality",
  "notes",
  "created_at",
  "updated_at",
  "awakenings",
  "efficiency_pct",
  "light_min",
  "deep_min",
  "rem_min",
  "method",
];
export const NAP_COLUMNS = ["id", "date", "start_time", "end_time", "notes", "created_at", "updated_at"];
/** Powernap-Felder (PC-Schema 122): [Feld im Entwurf, Spalte, min, max, ganzzahlig] – nur mitschicken, wenn gesetzt */
export const NAP_EXTRA = [
  ["plannedMin", "planned_min", 5, 180, true],
  ["feel", "feel", 1, 5, true],
  ["rmssdBefore", "rmssd_before", 1, 500, false],
  ["rmssdAfter", "rmssd_after", 1, 500, false],
  ["pnn50Before", "pnn50_before", 0, 100, false],
  ["pnn50After", "pnn50_after", 0, 100, false],
  ["hrBefore", "hr_before", 25, 220, false],
  ["hrAfter", "hr_after", 25, 220, false],
];
export const RECOVERY_COLUMNS = ["id", "date", "readiness", "fatigue", "soreness", "stress", "notes", "created_at", "updated_at"];
/** Recovery → Anwendungen (1.276.0, PC-Schema 110) */
export const SESSION_COLUMNS = ["id", "date", "category", "kind", "start_time", "end_time", "duration_seconds", "temperature_c", "rounds", "minutes_per_round", "cooldown_kind", "cooldown_seconds", "feeling", "gym_id", "notes", "created_at", "updated_at"];
export const GRIP_COLUMNS = ["id", "date", "time", "left_kg", "right_kg", "dominant_hand", "sex", "age_years", "height_cm", "notes", "created_at", "updated_at", "method", "condition"];
/** Messbedingungen (1.171.0, wie PC Schema 83) */
const GRIP_CONDITIONS = ["waking", "morning", "day", "evening", "post_training", "night"];
export const MAX_NAP_MIN = 360;
/** Grenzen je Hand wie `repo::grip` (1–150 kg, eine Nachkommastelle) */
export const GRIP_MIN_KG = 1;
export const GRIP_MAX_KG = 150;

const TABLES = { sleep: "sleep_log", naps: "sleep_nap", recovery: "recovery_log", grip: "grip_strength_measurement", sessions: "recovery_session" };
const KINDS = Object.keys(TABLES);

export function emptyLogsLocal() {
  return { sleep: {}, naps: {}, recovery: {}, grip: {}, sessions: {}, deleted: {} };
}

/** Ablage aus dem Gerätespeicher (fehlende Teile ergänzt). */
export function logsState(saved) {
  return { ...emptyLogsLocal(), ...(saved ?? {}) };
}

/** Teil für `makeDb`: Einträge und Löschvermerke vom Handy. */
export function phoneLogs(local) {
  const l = logsState(local);
  return {
    sleep: Object.values(l.sleep).map((e) => e.row),
    naps: Object.values(l.naps).map((e) => e.row),
    recovery: Object.values(l.recovery).map((e) => e.row),
    grip: Object.values(l.grip).map((e) => e.row),
    sessions: Object.values(l.sessions).map((e) => e.row),
    deleted: Object.values(l.deleted).map((d) => ({ table: d.table, id: d.id })),
  };
}

// ------------------------------------------------------------------ Prüfen wie im Rust-Kern

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^(\d{1,2}):(\d{2})$/;

function time(errors, field, value, message) {
  const m = TIME.exec(String(value ?? "").trim());
  if (!m || +m[1] > 23 || +m[2] > 59) {
    errors[field] = message ?? "Bitte eine Uhrzeit wie 22:30 angeben.";
    return null;
  }
  return `${m[1].padStart(2, "0")}:${m[2]}`;
}

/** Minuten zwischen zwei Uhrzeiten über Mitternacht (gleiche Zeiten → 0). */
export function minutesBetween(start, end) {
  const [sh, sm] = start.split(":").map(Number);
  const [eh, em] = end.split(":").map(Number);
  const d = eh * 60 + em - (sh * 60 + sm);
  return d < 0 ? d + 1440 : d;
}

/** Ganze Zahl aus einem Feld (leer → null); Fehler mit Bereich wie `opt_int`. */
function int(errors, field, label, text, min, max) {
  const t = String(text ?? "")
    .trim()
    .replace("%", "")
    .trim();
  if (t === "") return null;
  if (!/^-?\d+$/.test(t)) {
    errors[field] = "Bitte eine ganze Zahl eingeben.";
    return null;
  }
  const v = Number(t);
  if (v < min || v > max) {
    errors[field] = `${label} muss zwischen ${min} und ${max} liegen.`;
    return null;
  }
  return v;
}

function text(errors, field, value, max) {
  const t = String(value ?? "").trim();
  if (t === "") return null;
  if ([...t].length > max) {
    errors[field] = `Höchstens ${max} Zeichen.`;
    return null;
  }
  return t;
}

/** Dauer „95“, „1:35“ oder „1 h 35“ in Minuten (wie `parseDurationInput`); leer → null, sonst NaN. */
export function parseDuration(textValue) {
  const t = String(textValue ?? "")
    .trim()
    .toLowerCase();
  if (t === "") return null;
  if (/^\d+$/.test(t)) return Number(t);
  const colon = /^(\d+):([0-5]\d)$/.exec(t);
  if (colon) return Number(colon[1]) * 60 + Number(colon[2]);
  const hm = /^(\d+)\s*h(?:\s*(\d+)\s*(?:m|min)?)?$/.exec(t);
  if (hm) return Number(hm[1]) * 60 + Number(hm[2] ?? 0);
  return Number.NaN;
}

/** Alle Einträge einer Art (PC und Handy zusammengeführt, Löschungen ausgeblendet). */
function listOf(db, kind) {
  return kind === "sleep" ? db.sleep : kind === "naps" ? db.naps : kind === "grip" ? db.grip : db.recovery;
}

/**
 * Nacht prüfen und speichern wie `sleep::save`. `draft` mit Textfeldern (wie im Formular).
 * Rückgabe { errors } oder { row }.
 */
export function saveSleep(db, local, draft, { uuid, now = new Date() }) {
  const errors = {};
  const date = DATE.test(draft.date ?? "") ? draft.date : ((errors.date = "Bitte ein Datum angeben."), null);
  const bed = time(errors, "bedTime", draft.bedTime, draft.bedTime ? undefined : "Bitte die Zubettgehzeit angeben.");
  const wake = time(errors, "wakeTime", draft.wakeTime, draft.wakeTime ? undefined : "Bitte die Aufstehzeit angeben.");
  if (bed && wake && bed === wake) errors.wakeTime = "Aufstehzeit und Zubettgehzeit dürfen nicht gleich sein.";
  const latency = int(errors, "sleepLatencyMin", "Die Einschlafdauer", draft.sleepLatencyMin, 0, 300);
  const awake = int(errors, "awakeMin", "Die Wachzeit", draft.awakeMin, 0, 600);
  const inBed = bed && wake ? minutesBetween(bed, wake) : 0;
  if (bed && wake && !errors.wakeTime && (latency ?? 0) + (awake ?? 0) >= inBed) {
    errors.awakeMin = "Einschlafdauer und Wachzeit sind zusammen länger als die Zeit im Bett.";
  }
  const awakenings = int(errors, "awakenings", "Die Anzahl der Wachphasen", draft.awakenings, 0, D.quickFill.MAX_AWAKENINGS);
  const old = draft.id ? listOf(db, "sleep").find((s) => s.id === draft.id) : null;
  // Ohne Feld im Entwurf (ältere Aufrufer) bleibt der bisherige Wert
  const awakeningsLong =
    draft.awakeningsLong === undefined
      ? (old?.awakenings_long ?? null)
      : int(errors, "awakeningsLong", "Die Anzahl der Wachphasen über 90 Sekunden", draft.awakeningsLong, 0, D.quickFill.MAX_AWAKENINGS);
  if (awakenings !== null && awakeningsLong !== null && awakeningsLong > awakenings && !errors.awakeningsLong) {
    errors.awakeningsLong = "Es kann nicht mehr Wachphasen über 90 Sekunden als Wachphasen insgesamt geben.";
  }
  const keepOrigin = (value, oldValue, origin) => (value !== null && value === (oldValue ?? null) ? (origin ?? null) : null);
  const awakeningsOrigin = keepOrigin(awakenings, old?.awakenings, old?.awakenings_origin);
  const awakeningsLongOrigin = keepOrigin(awakeningsLong, old?.awakenings_long, old?.awakenings_long_origin);
  const quality = int(errors, "quality", "Die Schlafqualität", draft.quality, 1, 10);
  const notes = text(errors, "notes", draft.notes, 1000);
  const method = text(errors, "method", draft.method, 40);
  const efficiency = int(errors, "efficiencyPct", "Die Schlafeffizienz", draft.efficiencyPct, 1, 100);
  const phases = {};
  for (const [field, label] of [
    ["lightMin", "Der Leichtschlaf"],
    ["deepMin", "Der Tiefschlaf"],
    ["remMin", "Der REM-Schlaf"],
  ]) {
    const v = parseDuration(draft[field]);
    if (v !== null && Number.isNaN(v)) errors[field] = "Bitte Minuten (z. B. 95) oder Stunden:Minuten (z. B. 1:35) eingeben.";
    else if (v !== null && (v < 0 || v > 1440)) errors[field] = `${label} muss zwischen 0 und 1440 liegen.`;
    else phases[field] = v;
  }
  if (inBed && !errors.lightMin && (phases.lightMin ?? 0) + (phases.deepMin ?? 0) + (phases.remMin ?? 0) > inBed) {
    errors.lightMin = "Die Schlafphasen sind zusammen länger als die Zeit im Bett.";
  }
  if (date && listOf(db, "sleep").some((s) => s.date === date && s.id !== draft.id)) {
    errors.date = "Für diese Nacht gibt es bereits einen Eintrag. Bitte diesen bearbeiten.";
  }
  if (Object.keys(errors).length) return { errors };
  const iso = now.toISOString();
  const id = draft.id ?? uuid();
  const row = {
    id,
    date,
    bed_time: bed,
    wake_time: wake,
    sleep_latency_min: latency,
    awake_min: awake,
    quality,
    notes,
    created_at: old?.created_at ?? iso,
    updated_at: iso,
    awakenings,
    efficiency_pct: efficiency,
    light_min: phases.lightMin ?? null,
    deep_min: phases.deepMin ?? null,
    rem_min: phases.remMin ?? null,
    method,
    awakenings_long: awakeningsLong,
    awakenings_origin: awakeningsOrigin,
    awakenings_long_origin: awakeningsLongOrigin,
  };
  local.sleep[id] = { row, sent: false };
  delete local.deleted[`sleep_log:${id}`];
  return { row };
}

/** Nickerchen prüfen und speichern wie `nap::save`. */
export function saveNap(db, local, draft, { uuid, now = new Date() }) {
  const errors = {};
  const date = DATE.test(draft.date ?? "") ? draft.date : ((errors.date = "Bitte ein Datum angeben."), null);
  const start = time(errors, "startTime", draft.startTime, draft.startTime ? undefined : "Bitte den Beginn angeben.");
  const end = time(errors, "endTime", draft.endTime, draft.endTime ? undefined : "Bitte das Ende angeben.");
  if (start && end) {
    const d = minutesBetween(start, end);
    if (d === 0) errors.endTime = "Beginn und Ende dürfen nicht gleich sein.";
    else if (d > MAX_NAP_MIN) errors.endTime = "Ein Nickerchen darf höchstens 6 Stunden dauern. Längeren Schlaf bitte als Nacht erfassen.";
  }
  const notes = text(errors, "notes", draft.notes, 500);
  // Powernap (1.359.0, wie PC 1.0.424 / Schema 122): optional, Bereiche wie im Rust-Kern
  const extra = {};
  for (const [key, col, min, max, int] of NAP_EXTRA) {
    const v = draft[key];
    if (v === null || v === undefined || v === "") continue;
    const x = Number(v);
    if (!Number.isFinite(x) || x < min || x > max || (int && !Number.isInteger(x))) errors[key] = `Wert muss zwischen ${min} und ${max} liegen.`;
    else extra[col] = int ? x : Math.round(x * 10) / 10;
  }
  if (Object.keys(errors).length) return { errors };
  const iso = now.toISOString();
  const old = draft.id ? listOf(db, "naps").find((s) => s.id === draft.id) : null;
  const id = draft.id ?? uuid();
  const row = { id, date, start_time: start, end_time: end, notes, ...extra, created_at: old?.created_at ?? iso, updated_at: iso };
  local.naps[id] = { row, sent: false };
  delete local.deleted[`sleep_nap:${id}`];
  return { row };
}

/**
 * Anwendung speichern (1.276.0, wie `recovery_session::save`): `input` aus `recoverySessions.draftToInput`,
 * `durationSeconds` schon ausgerechnet (`durationOf`).
 */
export function saveSession(db, local, input, durationSeconds, { uuid, now = new Date() }) {
  const iso = now.toISOString();
  const old = input.id ? (db.sessions ?? []).find((s) => s.id === input.id) : null;
  const id = input.id ?? uuid();
  const row = {
    id,
    date: input.date,
    category: input.category,
    kind: input.kind,
    start_time: input.startTime,
    end_time: input.endTime,
    duration_seconds: durationSeconds,
    temperature_c: input.temperatureC,
    rounds: input.rounds,
    minutes_per_round: input.minutesPerRound,
    cooldown_kind: input.cooldownKind,
    cooldown_seconds: input.cooldownSeconds,
    feeling: input.feeling,
    gym_id: input.gymId,
    notes: input.notes,
    created_at: old?.created_at ?? iso,
    updated_at: iso,
  };
  local.sessions[id] = { row, sent: false };
  delete local.deleted[`recovery_session:${id}`];
  return row;
}

/** Selbsteinschätzung prüfen und speichern wie `recovery::save`. */
export function saveRecovery(db, local, draft, { uuid, now = new Date() }) {
  const errors = {};
  const date = DATE.test(draft.date ?? "") ? draft.date : ((errors.date = "Bitte ein Datum angeben."), null);
  const readiness = int(errors, "readiness", "Die Erholung", draft.readiness, 1, 10);
  const fatigue = int(errors, "fatigue", "Die Müdigkeit", draft.fatigue, 0, 10);
  const soreness = int(errors, "soreness", "Der Muskelkater", draft.soreness, 0, 10);
  const stress = int(errors, "stress", "Der Stress", draft.stress, 0, 10);
  const notes = text(errors, "notes", draft.notes, 1000);
  // Muskelkater je Region (1.197.0, wie PC 1.0.264 / Schema 89): Liste { region, value, kind, side }
  const regions = Array.isArray(draft.regions) ? draft.regions.map((r) => ({ region: r.region, value: r.value, kind: r.kind ?? "doms", side: r.side ?? null })) : [];
  const regionsErr = SR.regionsError(regions);
  if (regionsErr) errors.sorenessRegions = regionsErr;
  if (!Object.keys(errors).length && readiness === null && fatigue === null && soreness === null && stress === null) {
    if (regions.length) errors.soreness = "Bitte zu den Regionen auch den Gesamtwert für Muskelkater angeben.";
    else errors.readiness = "Bitte mindestens eine Einschätzung wählen.";
  }
  if (date && listOf(db, "recovery").some((r) => r.date === date && r.id !== draft.id)) {
    errors.date = "Für diesen Tag gibt es bereits einen Eintrag. Bitte diesen bearbeiten.";
  }
  if (Object.keys(errors).length) return { errors };
  const iso = now.toISOString();
  const old = draft.id ? listOf(db, "recovery").find((s) => s.id === draft.id) : null;
  const id = draft.id ?? uuid();
  const soreness_regions = regions.length ? JSON.stringify(SR.sortRegions(regions)) : null;
  const row = { id, date, readiness, fatigue, soreness, stress, notes, soreness_regions, created_at: old?.created_at ?? iso, updated_at: iso };
  local.recovery[id] = { row, sent: false };
  delete local.deleted[`recovery_log:${id}`];
  return { row };
}

/** Alter in vollen Jahren am Messtag (wie `grip::age_on`: Geburtsdatum, sonst Geburtsjahr). */
function ageOn(profile, date) {
  if (profile.birth_date && DATE.test(profile.birth_date)) {
    let years = +date.slice(0, 4) - +profile.birth_date.slice(0, 4);
    if (date.slice(5) < profile.birth_date.slice(5)) years -= 1;
    return Math.max(0, years);
  }
  return Math.max(0, +date.slice(0, 4) - +profile.birth_year);
}

/**
 * Griffkraft speichern wie `grip::save` (Quick Fill, 1.56.0): `draft` = { date, leftKg, rightKg }
 * als Zahlen. Gibt es für den Tag schon eine Messung, wird sie ersetzt (gleiche ID). Geschlecht,
 * Alter und Körpergröße kommen aus dem Profil, Messhand und Methode aus der letzten Messung.
 * Seit 1.145.0 (Body & Longevity → Erfassen wie GripPanel.tsx am PC) optional auch
 * `dominantHand` ("left"/"right"/null), `method`, `notes` und `sex` (nur ohne Geschlecht im Profil);
 * fehlt ein Feld (undefined), bleibt der bisherige Stand.
 * Rückgabe { errors } oder { row }.
 */
export function saveGrip(db, local, draft, { uuid, now = new Date() }) {
  const errors = {};
  const date = DATE.test(draft.date ?? "") ? draft.date : ((errors.date = "Bitte ein Datum angeben."), null);
  const hand = (field, label, v) => {
    if (typeof v !== "number" || !Number.isFinite(v)) errors[field] = `${label}: bitte eine Zahl eingeben.`;
    else if (v < GRIP_MIN_KG || v > GRIP_MAX_KG) errors[field] = `${label} muss zwischen ${GRIP_MIN_KG} und ${GRIP_MAX_KG} kg liegen.`;
    else return Math.round(v * 10) / 10;
    return null;
  };
  // Uhrzeit (1.126.0): Pflicht beim Erfassen, sonst bleibt die bisherige
  const time = draft.time === undefined ? null : String(draft.time).trim();
  if (time !== null && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) errors.time = "Bitte eine gültige Uhrzeit angeben (hh:mm).";
  const left = hand("leftKg", "Die linke Hand", draft.leftKg);
  const right = hand("rightKg", "Die rechte Hand", draft.rightKg);
  const profile = db.profile;
  const draftSex = draft.sex === "male" || draft.sex === "female" ? draft.sex : null;
  if (draft.dominantHand !== undefined && draft.dominantHand !== null && draft.dominantHand !== "left" && draft.dominantHand !== "right") errors.dominantHand = "Bitte links oder rechts wählen.";
  if (typeof draft.method === "string" && draft.method.trim().length > 40) errors.method = "Die Messmethode darf höchstens 40 Zeichen lang sein.";
  if (typeof draft.condition === "string" && draft.condition.trim() !== "" && !GRIP_CONDITIONS.includes(draft.condition.trim())) errors.condition = "Unbekannte Messbedingung.";
  if (typeof draft.notes === "string" && draft.notes.length > 2000) errors.notes = "Die Notiz darf höchstens 2000 Zeichen lang sein.";
  if (!profile) errors.date = "Bitte zuerst unter Settings ein Profil mit Körpergröße und Geburtsdatum anlegen.";
  else if (profile.sex !== "male" && profile.sex !== "female" && !draftSex) errors.date = "Bitte das Geschlecht wählen – die Normwerte unterscheiden Männer und Frauen.";
  if (Object.keys(errors).length) return { errors };
  const list = listOf(db, "grip") ?? [];
  const same = list.find((g) => g.date === date);
  const last = list.filter((g) => g.date <= date).sort((a, b) => (a.date < b.date ? 1 : -1))[0] ?? null;
  const iso = now.toISOString();
  const id = same?.id ?? uuid();
  const row = {
    id,
    date,
    time: time ?? same?.time ?? null,
    left_kg: left,
    right_kg: right,
    dominant_hand: draft.dominantHand !== undefined ? draft.dominantHand || null : (same?.dominant_hand ?? last?.dominant_hand ?? null),
    sex: profile.sex === "male" || profile.sex === "female" ? profile.sex : draftSex,
    age_years: ageOn(profile, date),
    height_cm: profile.height_cm ?? null,
    notes: draft.notes !== undefined ? (String(draft.notes ?? "").trim() === "" ? null : String(draft.notes)) : (same?.notes ?? null),
    created_at: same?.created_at ?? iso,
    updated_at: iso,
    method: draft.method !== undefined ? (String(draft.method ?? "").trim() || null) : (same?.method ?? last?.method ?? null),
    // Messbedingung: fehlt = unverändert, leer = keine Angabe
    condition: draft.condition !== undefined ? (String(draft.condition ?? "").trim() || null) : (same?.condition ?? null),
  };
  local.grip[id] = { row, sent: false };
  delete local.deleted[`grip_strength_measurement:${id}`];
  return { row };
}

/**
 * Eintrag löschen. Nur am Handy und noch nicht gesendet: einfach weg. Vom PC oder schon gesendet:
 * Löschvermerk für den Abgleich am PC.
 */
export function removeEntry(catalog, local, kind, id, now = new Date()) {
  const table = TABLES[kind];
  const own = local[kind][id];
  delete local[kind][id];
  const onPc = (catalog?.pc?.[table] ?? []).some((r) => r.id === id);
  if (onPc || (own && own.sent)) local.deleted[`${table}:${id}`] = { table, id, at: now.toISOString(), sent: false };
  return local;
}

export function unsentLogs(local) {
  if (!local) return 0;
  const l = logsState(local);
  return KINDS.reduce((a, k) => a + Object.values(l[k]).filter((e) => !e.sent).length, 0) + Object.values(l.deleted).filter((d) => !d.sent).length;
}

const pick = (row, cols) => Object.fromEntries(cols.map((c) => [c, row[c] ?? null]));

/** Tabellen für die Rückgabedatei (zusammen mit den Körperwerten). */
export function logTables(local, { all = false } = {}) {
  if (!local) return {};
  const l = logsState(local);
  const out = {};
  const rows = (kind, cols) =>
    Object.values(l[kind])
      .filter((e) => all || !e.sent)
      .map((e) => pick(e.row, cols));
  // Neuere Felder nur mitschicken, wenn gesetzt: ältere PCs kennen sie nicht (awakenings_long vor Schema 96,
  // Herkunft der Wachphasen vor Schema 97).
  const OPTIONAL = ["awakenings_long", "awakenings_origin", "awakenings_long_origin"];
  const sleep = Object.values(l.sleep)
    .filter((e) => all || !e.sent)
    .map((e) => {
      const row = pick(e.row, SLEEP_COLUMNS);
      for (const k of OPTIONAL) if (e.row[k] !== null && e.row[k] !== undefined) row[k] = e.row[k];
      return row;
    });
  // Powernap-Felder nur mitschicken, wenn gesetzt: ältere PCs (vor Schema 122) kennen sie nicht
  const naps = Object.values(l.naps)
    .filter((e) => all || !e.sent)
    .map((e) => {
      const row = pick(e.row, NAP_COLUMNS);
      for (const [, col] of NAP_EXTRA) if (e.row[col] !== null && e.row[col] !== undefined) row[col] = e.row[col];
      return row;
    });
  // soreness_regions nur mitschicken, wenn gesetzt: ältere PCs (vor Schema 89) kennen das Feld nicht.
  const recovery = Object.values(l.recovery)
    .filter((e) => all || !e.sent)
    .map((e) => (e.row.soreness_regions ? { ...pick(e.row, RECOVERY_COLUMNS), soreness_regions: e.row.soreness_regions } : pick(e.row, RECOVERY_COLUMNS)));
  const grip = rows("grip", GRIP_COLUMNS);
  const sessions = rows("sessions", SESSION_COLUMNS);
  if (sessions.length) out.recovery_session = sessions;
  if (sleep.length) out.sleep_log = sleep;
  if (naps.length) out.sleep_nap = naps;
  if (recovery.length) out.recovery_log = recovery;
  if (grip.length) out.grip_strength_measurement = grip;
  const del = Object.entries(l.deleted)
    .filter(([, d]) => all || !d.sent)
    .map(([key, d]) => ({ id: key, table_name: d.table, record_id: d.id, deleted_at: d.at }));
  if (del.length) out.deleted_record = del;
  return out;
}

export function markLogsSent(local) {
  if (!local) return;
  for (const k of KINDS) for (const e of Object.values(local[k] ?? {})) e.sent = true;
  for (const d of Object.values(local.deleted ?? {})) d.sent = true;
}

/**
 * Nach neuen Daten vom PC: Gesendetes, das der PC jetzt selbst hat (gleiche ID oder – bei Nacht
 * und Tageseinschätzung – gleiches Datum, mindestens so neu), entfällt; ebenso erledigte
 * Löschvermerke.
 */
export function pruneLogs(catalog, local) {
  const l = logsState(local);
  for (const kind of KINDS) {
    const pc = catalog?.pc?.[TABLES[kind]] ?? [];
    const byId = new Map(pc.map((r) => [r.id, r]));
    const byDate = kind === "naps" || kind === "sessions" ? new Map() : new Map(pc.map((r) => [r.date, r]));
    for (const [id, e] of Object.entries(l[kind] ?? {})) {
      // Grundsatz 12.12.2026: der neuere Stand gewinnt, auch gegen nicht übertragene Änderungen
      const r = byId.get(id) ?? byDate.get(e.row.date);
      if (localYields(e.sent, r, e.row.updated_at)) delete l[kind][id];
    }
  }
  for (const [key, d] of Object.entries(l.deleted)) {
    const still = (catalog?.pc?.[d.table] ?? []).find((r) => r.id === d.id);
    if (deletionYields(d, still)) delete l.deleted[key];
  }
  return l;
}

/** Messmethoden aus Settings (`measurement_methods`) eines Themas, z. B. „sleep“ oder „vital“. */
export function methodsOf(db, topic) {
  try {
    const v = JSON.parse(db.settings.get("measurement_methods") ?? "{}");
    return Array.isArray(v[topic]) ? v[topic].filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}
