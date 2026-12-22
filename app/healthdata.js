// Jumyō Stark Prinzip Mobil – Health am Handy (1.10.0; ab 1.14.0 mit Parametern und Import), reine Logik.
//
// Daten vom PC: `lab_analyte`, `lab_draw`, `lab_result` und `lifetime_record` aus der Exportdatei
// (catalog.pc). Am Handy angelegte oder geänderte Einträge liegen in `local` (id → { row, sent }),
// Löschungen als Löschvermerk („tabelle:id“). Sie gehen mit „Körperwerte … senden“ an den PC
// (Abgleich: neuerer Stand gewinnt; Blutabnahmen über Datum + Uhrzeit, Werte über Abnahme +
// Parameter, Lifetime über Bereich + Bezeichnung).
// Prüfregeln wie im Rust-Kern (repo/lab.rs, repo/lifetime.rs). Ab 1.14.0 lassen sich auch die
// Parameter (Name, Einheit, Gruppe, eigener Bereich, Wirkstoffspiegel, archiviert) am Handy
// pflegen; der PC gleicht sie über die ID bzw. den Namen ab.

import { deletionYields, localYields, pcLookup } from "./syncrule.js";
import * as D from "./pcdomain.js";

export const DRAW_COLUMNS = ["id", "date", "time", "lab", "fasting", "notes", "created_at", "updated_at"];
/** Ab Schema 127 (PC 1.0.461): Versand, Befund, erwartete Parameter – nur senden, wenn der PC sie kennt */
export const DRAW_COLUMNS_127 = [...DRAW_COLUMNS, "sent_date", "result_date", "expected"];
const drawColumns = (catalog) => (Number(catalog?.schemaVersion) >= 127 ? DRAW_COLUMNS_127 : DRAW_COLUMNS);

function parseExpected(v) {
  if (Array.isArray(v)) return v.filter((x) => typeof x === "string");
  try {
    const list = JSON.parse(v ?? "null");
    return Array.isArray(list) ? list.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}
export const RESULT_COLUMNS = [
  "id",
  "draw_id",
  "analyte_id",
  "value",
  "comparator",
  "unit",
  "ref_low",
  "ref_high",
  "notes",
  "created_at",
  "updated_at",
];
export const LIFETIME_COLUMNS = ["id", "category", "name", "value", "date", "source", "notes", "created_at", "updated_at"];
export const ANALYTE_COLUMNS = ["id", "name", "unit", "category", "ref_low", "ref_high", "measurand", "position", "builtin", "archived", "created_at", "updated_at"];
/** Spiroergometrie (1.262.0, wie PC 1.0.325, Schema 104) */
export const SPIRO_COLUMNS = [
  "id", "date", "lab", "device", "protocol", "weight_kg", "vo2max_ml_kg", "vo2max_l", "hr_max", "hr_rest",
  "vt1_hr", "vt1_load", "vt1_pct", "vt2_hr", "vt2_load", "vt2_pct", "rer_max", "lactate_max", "fatmax_hr",
  "fatmax_g_min", "crossover_hr", "stages", "notes", "file_name", "created_at", "updated_at",
];

const LIMIT = 1e9;
/** Verdauungstagebuch und Stuhltests (1.270.0, wie PC 1.0.334, Schema 107) */
export const GUT_COLUMNS = [
  "id", "date", "time", "kind", "bristol", "bloating", "pain", "urgency", "incomplete", "antibiotics", "lab",
  "notes", "file_name", "created_at", "updated_at",
];

const TABLES = { analytes: "lab_analyte", draws: "lab_draw", results: "lab_result", lifetime: "lifetime_record", spiro: "spiro_test", gut: "gut_log" };
const COLUMNS = { analytes: ANALYTE_COLUMNS, draws: DRAW_COLUMNS, results: RESULT_COLUMNS, lifetime: LIFETIME_COLUMNS, spiro: SPIRO_COLUMNS, gut: GUT_COLUMNS };

export const CATEGORIES = ["hormone", "blood", "lipid", "glucose", "liver", "kidney", "thyroid", "inflammation", "vitamin", "electrolyte", "other"];
export const MEASURANDS = ["testosterone", "estradiol", "progesterone", "hcg", "dheaS", "gh", "ft4", "ft3"];

export function emptyHealthLocal() {
  return { analytes: {}, draws: {}, results: {}, lifetime: {}, spiro: {}, gut: {}, deleted: {} };
}

export function healthState(saved) {
  return { ...emptyHealthLocal(), ...(saved ?? {}) };
}

const pcRows = (catalog, table) => catalog?.pc?.[table] ?? [];

/** Zeilen einer Tabelle: PC und Handy zusammengeführt, Löschungen ausgeblendet. */
function merged(catalog, local, key) {
  const l = healthState(local);
  const table = TABLES[key];
  const m = new Map();
  for (const r of pcRows(catalog, table)) if (!l.deleted[`${table}:${r.id}`]) m.set(r.id, r);
  for (const e of Object.values(l[key] ?? {})) m.set(e.row.id, e.row);
  return [...m.values()];
}

const analyteRows = (catalog, local) => merged(catalog, local, "analytes");

// ------------------------------------------------------------------ Person und Parameter

/** Geschlecht und Alter laut Profil (für die Vorgabebereiche wie am PC). */
export function personOf(catalog, today) {
  const p = pcRows(catalog, "profile")[0];
  if (!p) return { sex: null, age: null };
  let age = null;
  if (p.birth_date) {
    const [y, m, d] = p.birth_date.split("-").map(Number);
    const [ty, tm, td] = today.split("-").map(Number);
    age = ty - y - (tm < m || (tm === m && td < d) ? 1 : 0);
  } else if (p.birth_year) age = Number(today.slice(0, 4)) - p.birth_year;
  return { sex: p.sex === "male" || p.sex === "female" ? p.sex : null, age };
}

/** Parameter wie `list_lab_analytes(true)` mit Vorgabebereichen nach Profil. */
export function analytesOf(catalog, local, today) {
  const results = merged(catalog, local, "results");
  const count = new Map();
  for (const r of results) count.set(r.analyte_id, (count.get(r.analyte_id) ?? 0) + 1);
  const list = analyteRows(catalog, local)
    .map((a) => ({
      id: a.id,
      name: a.name,
      unit: a.unit ?? "",
      category: a.category,
      refLow: a.ref_low ?? null,
      refHigh: a.ref_high ?? null,
      measurand: a.measurand ?? null,
      position: a.position ?? 0,
      builtin: !!a.builtin,
      archived: !!a.archived,
      resultCount: count.get(a.id) ?? 0,
      createdAt: a.created_at,
      updatedAt: a.updated_at,
    }))
    .sort((a, b) => a.position - b.position || a.name.localeCompare(b.name, "de"));
  return D.withDefaultRanges(list, personOf(catalog, today));
}

// ------------------------------------------------------------------ Blutabnahmen

/** Blutabnahmen mit Werten wie `list_lab_draws` (neueste zuerst). */
export function drawsOf(catalog, local) {
  const analytes = new Map(analyteRows(catalog, local).map((a) => [a.id, a]));
  const byDraw = new Map();
  for (const r of merged(catalog, local, "results")) {
    const a = analytes.get(r.analyte_id);
    if (!a) continue;
    const list = byDraw.get(r.draw_id) ?? [];
    list.push({
      id: r.id,
      drawId: r.draw_id,
      analyteId: r.analyte_id,
      analyteName: a.name,
      category: a.category,
      measurand: a.measurand ?? null,
      position: a.position ?? 0,
      value: Number(r.value),
      comparator: r.comparator ?? null,
      unit: r.unit ?? "",
      refLow: r.ref_low ?? null,
      refHigh: r.ref_high ?? null,
      notes: r.notes ?? null,
    });
    byDraw.set(r.draw_id, list);
  }
  return merged(catalog, local, "draws")
    .map((d) => ({
      id: d.id,
      date: d.date,
      time: d.time ?? null,
      lab: d.lab ?? null,
      fasting: d.fasting === null || d.fasting === undefined ? null : !!d.fasting,
      notes: d.notes ?? null,
      sentDate: d.sent_date ?? null,
      resultDate: d.result_date ?? null,
      expected: parseExpected(d.expected),
      results: (byDraw.get(d.id) ?? []).sort((a, b) => a.position - b.position || a.analyteName.localeCompare(b.analyteName, "de")),
      createdAt: d.created_at,
      updatedAt: d.updated_at,
    }))
    .sort((a, b) => (b.date + (b.time ?? "")).localeCompare(a.date + (a.time ?? "")) || String(b.createdAt).localeCompare(String(a.createdAt)));
}

function fieldError(field, message) {
  const e = new Error(message);
  e.field = field;
  return e;
}

function optText(field, value, max) {
  const t = String(value ?? "").trim();
  if (t === "") return null;
  if ([...t].length > max) throw fieldError(field, `Höchstens ${max} Zeichen.`);
  return t;
}

function checkNumber(field, label, v) {
  if (v === null || v === undefined) return null;
  if (!Number.isFinite(v) || v <= -LIMIT || v >= LIMIT) throw fieldError(field, `${label} liegt außerhalb des erlaubten Bereichs.`);
  return Math.round(v * 1e4) / 1e4;
}

function put(local, key, row) {
  local[key] ??= {};
  local[key][row.id] = { row, sent: false };
  delete local.deleted[`${TABLES[key]}:${row.id}`];
}

/** Löschen: vom PC oder schon gesendet → Löschvermerk; sonst einfach weg. */
function remove(catalog, local, key, id, iso) {
  local[key] ??= {};
  const own = local[key][id];
  delete local[key][id];
  const table = TABLES[key];
  const onPc = pcRows(catalog, table).some((r) => r.id === id);
  if (onPc || own?.sent) local.deleted[`${table}:${id}`] = { table, id, at: iso, sent: false };
}

/**
 * Speichert eine Blutabnahme mit allen Werten wie `save_draw` (Eingabe wie `draftToInput` am PC).
 * Werte der Abnahme, die in der Eingabe fehlen, werden entfernt. Rückgabe: ID der Abnahme.
 */
export function saveDraw(catalog, local, input, { uuid, now = new Date() }) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date ?? "")) throw fieldError("date", "Bitte ein Datum wählen.");
  const time = input.time ? String(input.time).trim() : null;
  if (time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw fieldError("time", "Bitte eine Uhrzeit wie 07:30 eingeben.");
  const lab = optText("lab", input.lab, 80);
  const notes = optText("notes", input.notes, 1000);
  // Ohne Werte anlegen (1.377.0, wie PC 1.0.461): Versand, Befund, erwartete Parameter
  const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v ?? "");
  const sentDate = input.sentDate ? String(input.sentDate) : null;
  const resultDate = input.resultDate ? String(input.resultDate) : null;
  if (sentDate && !isDate(sentDate)) throw fieldError("sentDate", "Bitte ein Datum wählen.");
  if (resultDate && !isDate(resultDate)) throw fieldError("resultDate", "Bitte ein Datum wählen.");
  if (sentDate && sentDate < input.date) throw fieldError("sentDate", "Der Versand kann nicht vor der Blutabnahme liegen.");
  if (resultDate && resultDate < input.date) throw fieldError("resultDate", "Der Befund kann nicht vor der Blutabnahme kommen.");
  const analytes = new Map(analyteRows(catalog, local).map((a) => [a.id, a]));
  const seen = new Set();
  const checked = input.results.map((r) => {
    const a = analytes.get(r.analyteId);
    if (!a) throw fieldError("analyteId", "Bitte einen Parameter aus der Liste wählen.");
    if (seen.has(a.id)) throw new Error(`„${a.name}“ ist in dieser Blutabnahme doppelt eingetragen.`);
    seen.add(a.id);
    const value = checkNumber("value", "Der Wert", r.value);
    if (value === null) throw fieldError("value", "Bitte einen Wert eintragen.");
    if (r.comparator !== null && r.comparator !== undefined && r.comparator !== "<" && r.comparator !== ">") {
      throw fieldError("comparator", "Bitte „<“ oder „>“ wählen.");
    }
    const unit = String(r.unit ?? "").trim();
    if ([...unit].length > 20) throw fieldError("unit", "Die Einheit darf höchstens 20 Zeichen lang sein.");
    const low = checkNumber("refLow", "Der untere Referenzwert", r.refLow);
    const high = checkNumber("refHigh", "Der obere Referenzwert", r.refHigh);
    if (low !== null && high !== null && low >= high) throw fieldError("refHigh", "Der obere Referenzwert muss größer als der untere sein.");
    return { ...r, value, unit, refLow: low, refHigh: high, notes: optText("notes", r.notes, 500), comparator: r.comparator ?? null };
  });
  const expectedIds = [...new Set((input.expected ?? []).filter((id) => analytes.has(id)))];
  const expected = expectedIds.length ? JSON.stringify(expectedIds) : null;

  const iso = now.toISOString();
  const draws = merged(catalog, local, "draws");
  let draw;
  if (input.id) {
    const old = draws.find((d) => d.id === input.id);
    if (!old) throw new Error("Diese Blutabnahme gibt es nicht mehr.");
    draw = { ...old, date: input.date, time, lab, fasting: input.fasting === null || input.fasting === undefined ? null : input.fasting ? 1 : 0, notes, sent_date: sentDate, result_date: resultDate, expected, updated_at: iso };
  } else {
    draw = { id: uuid(), date: input.date, time, lab, fasting: input.fasting === null || input.fasting === undefined ? null : input.fasting ? 1 : 0, notes, sent_date: sentDate, result_date: resultDate, expected, created_at: iso, updated_at: iso };
  }
  put(local, "draws", Object.fromEntries(drawColumns(catalog).map((c) => [c, draw[c] ?? null])));

  const existing = merged(catalog, local, "results").filter((r) => r.draw_id === draw.id);
  const byId = new Map(existing.map((r) => [r.id, r]));
  const keep = new Set();
  for (const r of checked) {
    const old = r.id ? byId.get(r.id) : null;
    const row = {
      id: old ? old.id : uuid(),
      draw_id: draw.id,
      analyte_id: r.analyteId,
      value: r.value,
      comparator: r.comparator,
      unit: r.unit,
      ref_low: r.refLow,
      ref_high: r.refHigh,
      notes: r.notes,
      created_at: old ? old.created_at : iso,
      updated_at: iso,
    };
    keep.add(row.id);
    const same = old && RESULT_COLUMNS.every((c) => c === "updated_at" || (old[c] ?? null) === (row[c] ?? null));
    if (!same) put(local, "results", row);
  }
  for (const r of existing) if (!keep.has(r.id)) remove(catalog, local, "results", r.id, iso);
  return draw.id;
}

/** Blutabnahme mit allen Werten löschen. */
export function deleteDraw(catalog, local, id, now = new Date()) {
  const iso = now.toISOString();
  for (const r of merged(catalog, local, "results")) if (r.draw_id === id) remove(catalog, local, "results", r.id, iso);
  remove(catalog, local, "draws", id, iso);
}

// ------------------------------------------------------------------ Once in a Lifetime

/** Einträge wie `list_lifetime_records` (nach Bereich, dann Bezeichnung). */
export function lifetimeOf(catalog, local) {
  const order = new Map(D.lifetime.LIFETIME_CATEGORIES.map((c, i) => [c, i]));
  return merged(catalog, local, "lifetime")
    .map((r) => ({
      id: r.id,
      category: r.category,
      name: r.name,
      value: r.value,
      date: r.date ?? null,
      source: r.source ?? null,
      notes: r.notes ?? null,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }))
    .sort((a, b) => (order.get(a.category) ?? 99) - (order.get(b.category) ?? 99) || a.name.localeCompare(b.name, "de"));
}

/** Speichern wie `lifetime::save` (Eingabe wie `lifetimeDraftToInput`). */
export function saveLifetime(catalog, local, input, { uuid, now = new Date() }) {
  if (!D.lifetime.LIFETIME_CATEGORIES.includes(input.category)) throw fieldError("category", "Bitte einen Bereich wählen.");
  const all = lifetimeOf(catalog, local);
  const draft = {
    id: input.id ?? null,
    category: input.category,
    name: input.name ?? "",
    value: input.value ?? "",
    date: input.date ?? "",
    source: input.source ?? "",
    notes: input.notes ?? "",
  };
  const res = D.lifetime.lifetimeDraftToInput(draft, all);
  if (!res.ok) {
    const [field, message] = Object.entries(res.errors)[0];
    throw fieldError(field, message);
  }
  const v = res.input;
  const iso = now.toISOString();
  const old = v.id ? merged(catalog, local, "lifetime").find((r) => r.id === v.id) : null;
  if (v.id && !old) throw new Error("Diesen Eintrag gibt es nicht mehr.");
  const row = {
    id: old ? old.id : uuid(),
    category: v.category,
    name: v.name,
    value: v.value,
    date: v.date,
    source: v.source,
    notes: v.notes,
    created_at: old ? old.created_at : iso,
    updated_at: iso,
  };
  put(local, "lifetime", row);
  return row.id;
}

/** Fester Eintrag der Blutgruppe (AB0, Rhesus, Kell): leerer Wert = löschen. */
export function setBloodGroupField(catalog, local, name, value, opts) {
  const rec = D.lifetime.findRecord(lifetimeOf(catalog, local), "blood_group", name);
  if (!value) {
    if (rec) deleteLifetime(catalog, local, rec.id, opts.now);
    return;
  }
  saveLifetime(catalog, local, { ...(rec ?? {}), id: rec?.id ?? null, category: "blood_group", name, value }, opts);
}

export function deleteLifetime(catalog, local, id, now = new Date()) {
  remove(catalog, local, "lifetime", id, now.toISOString());
}

// ------------------------------------------------------------------ Spiroergometrie (wie repo/spiro.rs)

const SNAKE = {
  weightKg: "weight_kg", vo2maxMlKg: "vo2max_ml_kg", vo2maxL: "vo2max_l", hrMax: "hr_max", hrRest: "hr_rest",
  vt1Hr: "vt1_hr", vt1Load: "vt1_load", vt1Pct: "vt1_pct", vt2Hr: "vt2_hr", vt2Load: "vt2_load", vt2Pct: "vt2_pct",
  rerMax: "rer_max", lactateMax: "lactate_max", fatmaxHr: "fatmax_hr", fatmaxGMin: "fatmax_g_min", crossoverHr: "crossover_hr",
};

/** Tests wie `spiro_list` (neueste zuerst), Felder wie am PC (camelCase, Stufen als Liste). */
export function spiroOf(catalog, local) {
  return merged(catalog, local, "spiro")
    .map((r) => {
      const t = {
        id: r.id,
        date: r.date,
        lab: r.lab ?? null,
        device: r.device ?? null,
        protocol: r.protocol ?? "bike",
        stages: D.spiro.parseStages(typeof r.stages === "string" ? r.stages : JSON.stringify(r.stages ?? [])),
        notes: r.notes ?? null,
        fileName: r.file_name ?? null,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      };
      for (const [k, col] of Object.entries(SNAKE)) t[k] = r[col] ?? null;
      return t;
    })
    .sort((a, b) => b.date.localeCompare(a.date) || a.protocol.localeCompare(b.protocol));
}

/**
 * Speichern wie `spiro::save` (Eingabe aus `spiroDraftToInput`, schon geprüft). Ein Test je Tag und
 * Protokoll. Rückgabe: ID. Den VO2max-Körperwert setzt die Oberfläche (bodydata.saveValue).
 */
export function saveSpiro(catalog, local, input, { uuid, now = new Date() }) {
  const all = spiroOf(catalog, local);
  if (all.some((t) => t.date === input.date && t.protocol === input.protocol && t.id !== input.id)) {
    throw fieldError("date", "Für diesen Tag gibt es schon einen Test mit diesem Protokoll – bitte dort bearbeiten.");
  }
  const old = input.id ? merged(catalog, local, "spiro").find((r) => r.id === input.id) : null;
  if (input.id && !old) throw new Error("Diesen Test gibt es nicht mehr.");
  const iso = now.toISOString();
  const row = {
    id: old ? old.id : uuid(),
    date: input.date,
    lab: input.lab,
    device: input.device,
    protocol: input.protocol,
    stages: JSON.stringify(input.stages ?? []),
    notes: input.notes,
    file_name: old?.file_name ?? null,
    created_at: old ? old.created_at : iso,
    updated_at: iso,
  };
  for (const [k, col] of Object.entries(SNAKE)) row[col] = input[k] ?? null;
  put(local, "spiro", row);
  return { id: row.id, oldDate: old?.date ?? null };
}

/** Dateiname des Befunds (die Datei selbst liegt am Handy im Gerätespeicher bzw. am PC im Befund-Ordner). */
export function setSpiroFile(catalog, local, id, name, now = new Date()) {
  const old = merged(catalog, local, "spiro").find((r) => r.id === id);
  if (!old) throw new Error("Diesen Test gibt es nicht mehr.");
  put(local, "spiro", { ...old, file_name: name, updated_at: now.toISOString() });
}

export function deleteSpiro(catalog, local, id, now = new Date()) {
  remove(catalog, local, "spiro", id, now.toISOString());
}

// ------------------------------------------------------------------ Mikrobiom: Verdauungstagebuch (wie repo/gut.rs)

const flag01 = (v) => v === true || v === 1 || v === "1";

/** Einträge wie `gut_list` (neueste zuerst), Felder wie am PC (camelCase). */
export function gutOf(catalog, local) {
  return merged(catalog, local, "gut")
    .map((r) => ({
      id: r.id,
      date: r.date,
      time: r.time,
      kind: r.kind === "stool_test" ? "stool_test" : "digestion",
      bristol: r.bristol ?? null,
      bloating: r.bloating ?? null,
      pain: flag01(r.pain),
      urgency: flag01(r.urgency),
      incomplete: flag01(r.incomplete),
      antibiotics: flag01(r.antibiotics),
      lab: r.lab ?? null,
      notes: r.notes ?? null,
      fileName: r.file_name ?? null,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }))
    .sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time) || String(b.createdAt).localeCompare(String(a.createdAt)));
}

/** Speichern wie `gut::save` (Eingabe wie GutEntryInput, Prüfung wie gutInputErrors). Rückgabe: ID. */
export function saveGut(catalog, local, input, { uuid, now = new Date() }) {
  const errors = D.microbiome.gutInputErrors(input);
  const first = Object.entries(errors)[0];
  if (first) throw fieldError(first[0], first[1]);
  const old = input.id ? merged(catalog, local, "gut").find((r) => r.id === input.id) : null;
  if (input.id && !old) throw new Error("Diesen Eintrag gibt es nicht mehr.");
  const iso = now.toISOString();
  const text = (v) => (v === null || v === undefined || String(v).trim() === "" ? null : String(v).trim());
  const row = {
    id: old ? old.id : uuid(),
    date: input.date,
    time: input.time,
    kind: input.kind,
    bristol: input.bristol,
    bloating: input.bloating,
    pain: input.pain ? 1 : 0,
    urgency: input.urgency ? 1 : 0,
    incomplete: input.incomplete ? 1 : 0,
    antibiotics: input.antibiotics ? 1 : 0,
    lab: text(input.lab),
    notes: text(input.notes),
    file_name: old?.file_name ?? null,
    created_at: old ? old.created_at : iso,
    updated_at: iso,
  };
  put(local, "gut", row);
  return row.id;
}

/** Dateiname des Stuhltest-Befunds (die Datei liegt am Handy im Gerätespeicher bzw. am PC unter Befunde\Darm). */
export function setGutFile(catalog, local, id, name, now = new Date()) {
  const old = merged(catalog, local, "gut").find((r) => r.id === id);
  if (!old) throw new Error("Diesen Eintrag gibt es nicht mehr.");
  put(local, "gut", { ...old, file_name: name, updated_at: now.toISOString() });
}

export function deleteGut(catalog, local, id, now = new Date()) {
  remove(catalog, local, "gut", id, now.toISOString());
}

// ------------------------------------------------------------------ Parameter pflegen (wie lab.rs)

const sameName = (a, b) => String(a).toLocaleLowerCase("de") === String(b).toLocaleLowerCase("de");

function checkUnit(field, value) {
  const unit = String(value ?? "").trim();
  if ([...unit].length > 20) throw fieldError(field, "Die Einheit darf höchstens 20 Zeichen lang sein.");
  return unit;
}

function checkRange(low, high) {
  const l = checkNumber("refLow", "Der untere Referenzwert", low);
  const h = checkNumber("refHigh", "Der obere Referenzwert", high);
  if (l !== null && h !== null && l >= h) throw fieldError("refHigh", "Der obere Referenzwert muss größer als der untere sein.");
  return [l, h];
}

function nextPosition(catalog, local) {
  return analyteRows(catalog, local).reduce((m, a) => Math.max(m, Number(a.position) || 0), 0) + 10;
}

/** Parameter speichern wie `save_analyte` (Name eindeutig ohne Groß-/Kleinschreibung). Rückgabe: ID. */
export function saveAnalyte(catalog, local, input, { uuid, now = new Date() }) {
  const name = String(input.name ?? "").trim();
  if (name === "") throw fieldError("name", "Bitte den Namen eingeben.");
  if ([...name].length > 80) throw fieldError("name", "Höchstens 80 Zeichen.");
  const unit = checkUnit("unit", input.unit);
  if (!CATEGORIES.includes(input.category)) throw fieldError("category", "Bitte eine Gruppe wählen.");
  const measurand = input.measurand ? String(input.measurand) : null;
  if (measurand && !MEASURANDS.includes(measurand)) throw fieldError("measurand", "Bitte eine Messgröße aus der Liste wählen.");
  const [refLow, refHigh] = checkRange(input.refLow, input.refHigh);
  const all = analyteRows(catalog, local);
  const other = all.find((a) => sameName(a.name, name));
  if (other && other.id !== input.id) throw fieldError("name", "Diesen Parameter gibt es schon.");
  const iso = now.toISOString();
  const old = input.id ? all.find((a) => a.id === input.id) : null;
  if (input.id && !old) throw new Error("Diesen Parameter gibt es nicht mehr.");
  const row = old
    ? { ...old, name, unit, category: input.category, ref_low: refLow, ref_high: refHigh, measurand, archived: input.archived ? 1 : 0, updated_at: iso }
    : { id: uuid(), name, unit, category: input.category, ref_low: refLow, ref_high: refHigh, measurand, position: nextPosition(catalog, local), builtin: 0, archived: input.archived ? 1 : 0, created_at: iso, updated_at: iso };
  put(local, "analytes", Object.fromEntries(ANALYTE_COLUMNS.map((c) => [c, row[c] ?? null])));
  return row.id;
}

/** Eigenen Parameter ohne Werte löschen wie `delete_analyte`. */
export function deleteAnalyte(catalog, local, id, now = new Date()) {
  const a = analyteRows(catalog, local).find((x) => x.id === id);
  if (!a) throw new Error("Diesen Parameter gibt es nicht mehr.");
  if (a.builtin) throw new Error("Mitgelieferte Parameter können nicht gelöscht, aber archiviert werden.");
  if (merged(catalog, local, "results").some((r) => r.analyte_id === id)) {
    throw new Error(`„${a.name}“ hat noch gespeicherte Werte. Statt zu löschen kannst du den Parameter archivieren.`);
  }
  remove(catalog, local, "analytes", id, now.toISOString());
}

// ------------------------------------------------------------------ Import (wie lab.rs import_rows)

/**
 * Übernimmt Zeilen aus `toImportRows` – alles oder nichts. Je Datum (und Uhrzeit) eine Blutabnahme:
 * gibt es sie schon, kommen die Werte dazu; ein vorhandener Wert desselben Parameters wird ersetzt.
 * Rückgabe: Zählung wie `LabImportReport`.
 */
export function importLabRows(catalog, local, rows, { uuid, now = new Date() }) {
  if (!rows?.length) throw new Error("Die Datei enthält keine Werte.");
  // Auf einer Kopie arbeiten, damit bei einem Fehler nichts übernommen wird
  const work = structuredClone(healthState(local));
  const iso = now.toISOString();
  const report = { drawsCreated: 0, drawsExtended: 0, resultsAdded: 0, resultsUpdated: 0, analytesCreated: 0 };
  const draws = new Map();
  const touched = new Set();
  rows.forEach((row, i) => {
    const line = i + 1;
    const fail = (e) => {
      throw new Error(`Zeile ${line}: ${e.message}`);
    };
    try {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(row.date ?? "")) throw new Error("Bitte ein gültiges Datum angeben.");
      const time = row.time ? String(row.time).trim() : null;
      if (time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw new Error("Bitte eine gültige Uhrzeit angeben.");
      const lab = optText("lab", row.lab, 80);
      const unit = checkUnit("unit", row.unit);
      // Parameter: per ID, per Name oder neu
      let analyteId;
      const list = analyteRows(catalog, work);
      if (row.analyteId) {
        if (!list.some((a) => a.id === row.analyteId)) throw new Error("Der Parameter wurde nicht gefunden.");
        analyteId = row.analyteId;
      } else {
        const name = String(row.analyteName ?? "").trim();
        if (name === "") throw new Error("Bitte den Parameter eingeben.");
        if ([...name].length > 80) throw new Error("Höchstens 80 Zeichen.");
        const found = list.find((a) => sameName(a.name, name));
        if (found) analyteId = found.id;
        else {
          const category = row.category ?? "other";
          if (!CATEGORIES.includes(category)) throw new Error("Bitte eine Gruppe wählen.");
          analyteId = uuid();
          put(work, "analytes", { id: analyteId, name, unit, category, ref_low: null, ref_high: null, measurand: null, position: nextPosition(catalog, work), builtin: 0, archived: 0, created_at: iso, updated_at: iso });
          report.analytesCreated += 1;
        }
      }
      // Blutabnahme: gleiche Datei-Zeilen mit gleichem Datum und gleicher Uhrzeit gehören zusammen
      const key = `${row.date}|${time ?? ""}`;
      let drawId = draws.get(key);
      if (!drawId) {
        const existing = merged(catalog, work, "draws")
          .filter((d) => d.date === row.date && (d.time ?? "") === (time ?? ""))
          .sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)))[0];
        if (existing) {
          drawId = existing.id;
          report.drawsExtended += 1;
        } else {
          drawId = uuid();
          put(work, "draws", { id: drawId, date: row.date, time, lab, fasting: null, notes: null, created_at: iso, updated_at: iso });
          report.drawsCreated += 1;
        }
        draws.set(key, drawId);
      }
      const value = checkNumber("value", "Der Wert", row.value);
      if (value === null) throw new Error("Bitte einen Wert eintragen.");
      const comparator = row.comparator ?? null;
      if (comparator !== null && comparator !== "<" && comparator !== ">") throw new Error("Bitte „<“ oder „>“ wählen.");
      const [refLow, refHigh] = checkRange(row.refLow ?? null, row.refHigh ?? null);
      if (touched.has(`${drawId}|${analyteId}`)) throw new Error("Derselbe Parameter steht für diese Blutabnahme mehrfach in der Datei.");
      touched.add(`${drawId}|${analyteId}`);
      const old = merged(catalog, work, "results").find((r) => r.draw_id === drawId && r.analyte_id === analyteId);
      const result = { id: old ? old.id : uuid(), draw_id: drawId, analyte_id: analyteId, value, comparator, unit, ref_low: refLow, ref_high: refHigh, notes: old ? (old.notes ?? null) : null, created_at: old ? old.created_at : iso, updated_at: iso };
      put(work, "results", result);
      if (old) report.resultsUpdated += 1;
      else report.resultsAdded += 1;
    } catch (e) {
      fail(e);
    }
  });
  Object.assign(local, work);
  return report;
}

// ------------------------------------------------------------------ Übertragung an den PC

export function unsentHealth(local) {
  if (!local) return 0;
  const l = healthState(local);
  let n = 0;
  for (const key of Object.keys(TABLES)) n += Object.values(l[key] ?? {}).filter((e) => !e.sent).length;
  return n + Object.values(l.deleted).filter((d) => !d.sent).length;
}

/** Tabellen für die Rückgabedatei: Parameter, Abnahmen, Werte, Lifetime und Löschvermerke. */
export function healthTables(local, { all = false } = {}) {
  if (!local) return {};
  const l = healthState(local);
  const out = {};
  for (const [key, table] of Object.entries(TABLES)) {
    const rows = Object.values(l[key] ?? {})
      .filter((e) => all || !e.sent)
      // Blutabnahmen: neue Spalten (Schema 127) nur, wenn sie beim Speichern dabei waren
      .map((e) => {
        const cols = key === "draws" ? DRAW_COLUMNS_127.filter((c) => DRAW_COLUMNS.includes(c) || c in e.row) : COLUMNS[key];
        return Object.fromEntries(cols.map((c) => [c, e.row[c] ?? null]));
      });
    if (rows.length) out[table] = rows;
  }
  const del = Object.values(l.deleted)
    .filter((d) => all || !d.sent)
    .map((d) => ({ id: `${d.table}:${d.id}`, table_name: d.table, record_id: d.id, deleted_at: d.at }));
  if (del.length) out.deleted_record = del;
  return out;
}

export function markHealthSent(local) {
  if (!local) return;
  for (const key of Object.keys(TABLES)) for (const e of Object.values(local[key] ?? {})) e.sent = true;
  for (const d of Object.values(local.deleted ?? {})) d.sent = true;
}

/** Nach neuen Daten vom PC: Übertragenes, das der PC (mindestens so neu) hat, entfällt. */
export function pruneHealth(catalog, local) {
  const l = healthState(local);
  for (const [key, table] of Object.entries(TABLES)) {
    // auch über den fachlichen Schlüssel (der PC übernimmt solche Zeilen unter seiner Kennung)
    const find = pcLookup(table, pcRows(catalog, table));
    for (const [id, e] of Object.entries(l[key] ?? {})) {
      const r = find(e.row);
      // Grundsatz 12.12.2026: der neuere Stand gewinnt, auch gegen nicht übertragene Änderungen
      if (localYields(e.sent, r, e.row.updated_at)) delete l[key][id];
    }
  }
  for (const [k, d] of Object.entries(l.deleted)) {
    if (deletionYields(d, pcRows(catalog, d.table).find((r) => r.id === d.id))) delete l.deleted[k];
  }
  return l;
}
