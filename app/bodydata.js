// Jumyō Stark Prinzip Mobil – Körperwerte (Body & Longevity → Verlauf), reine Logik ohne Oberfläche (1.3.0).
//
// Daten vom PC: Tabellen body_metric (Messgrößen) und body_measurement (Messwerte) aus der
// Exportdatei. Am Handy erfasste Werte liegen in `local.entries` (id → { row, sent }) und gehen als
// eigene Datei „JSP OS Körperwerte …“ an den PC. Am PC gilt je Messgröße und Tag ein Wert
// (natürlicher Schlüssel metric_id + date); der neuere (updated_at) gewinnt.

import { deletionYields, localYields, pcNewer } from "./syncrule.js";
import { builtToMove, functionTests, mobilityPrograms } from "./pcdomain.js";

/** Mitgelieferte Messgrößen jüngerer PC-Migrationen: Funktionstests (0102) und Mobility-Tests (0118, Handy 1.331.0). */
// Built-to-Move-Tests (1.340.0, wie PC 1.0.402, Migration 0119)
const BUILTIN_METRIC_ROWS = () => [...functionTests.FUNCTION_TEST_METRIC_ROWS, ...mobilityPrograms.MOBILITY_TEST_METRIC_ROWS, ...builtToMove.BTM_TEST_METRIC_ROWS];

const pad = (n) => String(n).padStart(2, "0");
const localDate = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** Feste ID einer mitgelieferten Messgröße (…001 bis …041), wie am PC. */
export const builtinMetricId = (n) => `00000000-0000-7000-8000-${String(n).padStart(12, "0")}`;

/**
 * Abschnitt einer Messgröße mit eigener Messmethode, Uhrzeit und Messbedingung (1.258.0, wie PC 1.0.322
 * `sectionKeyOf`): Blutdruck systolisch/diastolisch eigens („bp“), sonst die Kategorie.
 */
const BP_IDS = new Set([builtinMetricId(14), builtinMetricId(15)]);
export const sectionKeyOf = (m) => (BP_IDS.has(m.id) ? "bp" : m.category);
/** Thema der Messmethoden in Settings: Blutdruck „bloodPressure“, sonst die Kategorie. */
export const methodTopicOf = (key) => (key === "bp" ? "bloodPressure" : key);
export const WEIGHT_METRIC_ID = builtinMetricId(1);

/**
 * Ersatzwerte für Ruhepuls und HRV (Handy 1.252.0 / PC 1.0.313): Liefert Polar für eine Nacht kein
 * Nightly Recharge, berechnet der PC beide Werte aus den Herzdaten der Nacht und speichert sie mit
 * dieser Messmethode (wie `ESTIMATE_METHOD` in body.rs). Eine eigene Eingabe ersetzt den Ersatzwert;
 * ein unveränderter Wert bleibt Ersatzwert, damit Polar ihn später noch ersetzen kann.
 */
export const ESTIMATE_METHOD = "Ersatzwert (Polar)";
export const isEstimate = (method) => method === ESTIMATE_METHOD;
/** Messmethode einer Gurt-Messung (wie STRAP_METHOD in chestStrap.ts) */
const STRAP_METHOD = "Brustgurt";

export const CATEGORIES = [
  { value: "weight", label: "Gewicht" },
  { value: "composition", label: "Körperzusammensetzung" },
  { value: "circumference", label: "Umfänge" },
  { value: "vital", label: "Vitalwerte" },
  { value: "fitness", label: "Fitness & Longevity" },
  { value: "other", label: "Gesundheitsmarker & Sonstiges" },
];

/** Bereiche mit „… – letzte Werte“ (wie am PC, dazu das Gewicht). */
export const SUMMARY_CATEGORIES = ["weight", "composition", "circumference", "vital", "fitness"];

const ANS_IDS = [18, 19, 20, 21, 22].map(builtinMetricId);

/** Teilüberschriften wie am PC (domain/bodyLayout.ts). */
export const SUBSECTIONS = {
  composition: [
    { label: "Kennzahlen", ids: [23, 37, 42, 43].map(builtinMetricId) },
    { label: "Fett", ids: [2, 25, 26, 27, 28, 38, 40, 41].map(builtinMetricId) },
    { label: "Muskulatur & Magermasse", ids: [3, 24, 39, 29, 30, 36].map(builtinMetricId) },
    { label: "Körperwasser", ids: [32, 33, 34].map(builtinMetricId) },
    { label: "Knochen & Mineralien", ids: [31, 35].map(builtinMetricId) },
  ],
  vital: [
    { label: "ANS - Autonomes Nervensystem Status", ids: ANS_IDS },
    { label: "Blutdruck", ids: [14, 15].map(builtinMetricId) },
  ],
};

/** Erklärungen für mitgelieferte Messgrößen ohne eigene Beschreibung (wie am PC). */
export const METRIC_HINTS = {
  [builtinMetricId(14)]:
    "Oberer Blutdruckwert: Druck in den Arterien, während sich das Herz zusammenzieht und Blut in den Körper pumpt.",
  [builtinMetricId(15)]:
    "Unterer Blutdruckwert: Druck in den Arterien, während sich das Herz entspannt und wieder mit Blut füllt.",
  [builtinMetricId(16)]:
    "Maximale Sauerstoffaufnahme: wie viele Milliliter Sauerstoff der Körper je Kilogramm Körpergewicht und Minute bei voller Belastung höchstens aufnehmen und verwerten kann – ein Maß für die Ausdauerleistungsfähigkeit.",
};

export function metricHint(m) {
  const own = typeof m.description === "string" ? m.description.trim() : "";
  return own || METRIC_HINTS[m.id] || null;
}

const MEASUREMENT_COLUMNS = ["id", "metric_id", "date", "value", "notes", "method", "time", "created_at", "updated_at", "condition"];

/** Messbedingungen (1.171.0, wie PC Schema 83 / `domain/conditions.ts`); Bereiche mit Auswahl */
export const CONDITION_KEYS = ["waking", "morning", "day", "evening", "post_training", "night"];
export const WITH_CONDITION = new Set(["weight", "composition", "vital"]);
export const CONDITION_LABELS = {
  waking: "Nach dem Aufstehen (nüchtern)",
  morning: "Morgens (nach Frühstück oder Kaffee)",
  day: "Tagsüber",
  evening: "Abends",
  post_training: "Nach dem Training",
  night: "In der Nacht (Uhr bzw. Wearable)",
};
export const CONDITION_SHORT = { waking: "nach dem Aufstehen", morning: "morgens", day: "tagsüber", evening: "abends", post_training: "nach dem Training", night: "nachts" };
/** undefined = unverändert (Wert der Vorlage), "" bzw. null = keine Angabe */
function conditionOf(input, base) {
  if (input === undefined) return base?.condition ?? null;
  const c = String(input ?? "").trim();
  if (c === "") return null;
  if (!CONDITION_KEYS.includes(c)) throw new Error("Unbekannte Messbedingung.");
  return c;
}

/** Aus der Exportdatei: Messgrößen (ohne archivierte) und alle Messwerte. */
export function bodyFromRows(rows) {
  const all = rows("body_metric");
  // 1.260.0: Funktionstests (PC-Migration 0102) ergänzen, solange die Datei aus einem älteren Stand stammt
  const known = new Set(all.map((m) => m.id));
  const added = BUILTIN_METRIC_ROWS().filter((m) => !known.has(m.id)).map((m) => ({ ...m }));
  const metrics = [...all, ...added]
    .filter((m) => !m.archived)
    .sort((a, b) => (a.position ?? 0) - (b.position ?? 0) || String(a.name).localeCompare(String(b.name), "de"));
  return { metrics, measurements: rows("body_measurement") };
}

/**
 * Gespeicherte Daten vom PC bzw. Grunddaten aus einem älteren Stand (1.260.0): die Funktionstests der
 * PC-Migration 0102 ergänzen. Am PC archivierte Messgrößen (stehen in `pc.body_metric`) bleiben weg.
 */
export function withFunctionTestMetrics(catalog) {
  if (!catalog?.body) return catalog;
  const known = new Set([...(catalog.body.metrics ?? []), ...(catalog.pc?.body_metric ?? [])].map((m) => m.id));
  const added = BUILTIN_METRIC_ROWS().filter((m) => !known.has(m.id)).map((m) => ({ ...m }));
  if (!added.length) return catalog;
  const metrics = [...(catalog.body.metrics ?? []), ...added].sort(
    (a, b) => (a.position ?? 0) - (b.position ?? 0) || String(a.name).localeCompare(String(b.name), "de"),
  );
  return { ...catalog, body: { ...catalog.body, metrics } };
}

export function emptyBodyLocal() {
  return { entries: {}, deleted: {} };
}

/**
 * Wert löschen merken (1.193.0, „der letzte Stand zählt“): Werte vom PC oder schon gesendete verschwinden
 * am Handy sofort und gehen als Löschvermerk an den PC (`deleted_record`). `deleted`: id → { at, sent }.
 */
function markDeleted(local, id, now) {
  local.deleted ??= {};
  local.deleted[id] = { at: now.toISOString(), sent: false };
}
const isDeleted = (local, id) => Boolean(local?.deleted?.[id]);

const keyOf = (r) => `${r.metric_id}|${r.date}`;

/**
 * Alle Messwerte (PC und Handy) je Messgröße, neueste zuerst. Gleiche Messgröße und gleicher Tag:
 * der neuere Eintrag gewinnt. Rückgabe Map metric_id → [{ row, local, sent }].
 */
export function allValues(catalog, local) {
  const byKey = new Map();
  for (const row of catalog?.body?.measurements ?? []) if (!isDeleted(local, row.id)) byKey.set(keyOf(row), { row, local: false, sent: true });
  for (const e of Object.values(local.entries)) {
    if (isDeleted(local, e.row.id)) continue;
    const old = byKey.get(keyOf(e.row));
    // Grundsatz 12.12.2026: der Handy-Wert gilt, solange der PC nicht echt neuer ist
    if (!old || !pcNewer(old.row.updated_at, e.row.updated_at)) {
      byKey.set(keyOf(e.row), { row: e.row, local: true, sent: e.sent });
    }
  }
  const out = new Map();
  for (const v of byKey.values()) {
    if (!out.has(v.row.metric_id)) out.set(v.row.metric_id, []);
    out.get(v.row.metric_id).push(v);
  }
  for (const list of out.values()) {
    list.sort((a, b) => b.row.date.localeCompare(a.row.date) || String(b.row.time ?? "").localeCompare(String(a.row.time ?? "")));
  }
  return out;
}

/** Messgrößen nach Bereich und Teilüberschrift (nur `withData`: nur solche mit Werten). */
export function metricSections(metrics, { categories = CATEGORIES.map((c) => c.value) } = {}) {
  return CATEGORIES.filter((c) => categories.includes(c.value))
    .map((c) => {
      const inCat = metrics.filter((m) => m.category === c.value);
      const subs = SUBSECTIONS[c.value];
      if (!subs) return { category: c.value, label: c.label, groups: [{ label: null, metrics: inCat }] };
      const placed = new Set();
      const groups = subs.map((s) => {
        const list = s.ids.map((id) => inCat.find((m) => m.id === id)).filter(Boolean);
        for (const m of list) placed.add(m.id);
        return { label: s.label, metrics: list };
      });
      groups.push({ label: "Weitere", metrics: inCat.filter((m) => !placed.has(m.id)) });
      return { category: c.value, label: c.label, groups };
    })
    .map((s) => ({ ...s, groups: s.groups.filter((g) => g.metrics.length) }))
    .filter((s) => s.groups.length);
}

/** Letzter Wert, vorheriger Wert und Veränderung (gerundet auf die Nachkommastellen der Messgröße). */
export function latestOf(metric, values) {
  const [last, prev] = values ?? [];
  if (!last) return null;
  const f = 10 ** (metric.decimals ?? 1);
  return {
    value: last.row.value,
    date: last.row.date,
    change: prev ? { delta: Math.round((last.row.value - prev.row.value) * f) / f, since: prev.row.date } : null,
  };
}

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/**
 * Wert erfassen oder ändern. Gibt es für Messgröße und Tag schon einen Wert (Handy oder PC), wird
 * dieser ersetzt (gleiche ID) – wie am PC, wo je Tag ein Wert gilt.
 */
export function saveValue(catalog, local, input, { uuid, now = new Date() }) {
  const metric = (catalog?.body?.metrics ?? []).find((m) => m.id === input.metricId);
  if (!metric) throw new Error("Bitte eine Messgröße wählen.");
  const date = input.date;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || "") || Number.isNaN(new Date(`${date}T12:00:00`).getTime())) {
    throw new Error("Bitte ein gültiges Datum wählen.");
  }
  if (date > localDate(now)) throw new Error("Das Datum liegt in der Zukunft.");
  const value = input.value;
  if (value === null || !Number.isFinite(value)) throw new Error(`Bitte einen Wert für ${metric.name} eingeben.`);
  const min = metric.min_value ?? -Infinity;
  const max = metric.max_value ?? Infinity;
  if (value < min || value > max) {
    throw new Error(`${metric.name}: erlaubt sind ${fmt(min)} bis ${fmt(max)} ${metric.unit}.`);
  }
  const time = (input.time || "").trim() || null;
  if (time && !TIME.test(time)) throw new Error("Uhrzeit bitte als HH:MM.");
  const notes = (input.notes || "").trim() || null;
  if (notes && notes.length > 500) throw new Error("Die Notiz ist zu lang (höchstens 500 Zeichen).");
  let method = (input.method || "").trim() || null;
  if (method && method.length > 100) throw new Error("Die Messmethode ist zu lang (höchstens 100 Zeichen).");
  let notes2 = notes;

  const iso = now.toISOString();
  const f = 10 ** (metric.decimals ?? 1);
  const key = `${metric.id}|${date}`;
  const own = input.editId ? local.entries[input.editId] : Object.values(local.entries).find((e) => keyOf(e.row) === key);
  const pc = (catalog.body.measurements ?? []).find((r) => keyOf(r) === key);
  // PC-Wert auf einen anderen Tag bzw. eine andere Messgröße geändert (1.193.0): alter Wert gilt als gelöscht
  const editedPc = input.editId && !own ? (catalog.body.measurements ?? []).find((r) => r.id === input.editId) : null;
  if (editedPc && keyOf(editedPc) !== key) markDeleted(local, editedPc.id, now);
  // beim Ändern auf einen anderen Tag/eine andere Messgröße: alten Handy-Eintrag ersetzen
  if (own && keyOf(own.row) !== key) {
    // schon am PC: dort als gelöscht vermerken, am neuen Tag entsteht ein neuer Wert (1.193.0)
    if (own.sent || (catalog.body.measurements ?? []).some((r) => r.id === own.row.id)) markDeleted(local, own.row.id, now);
    delete local.entries[own.row.id];
  }
  const pcLive = pc && !isDeleted(local, pc.id) ? pc : null;
  const base = own && keyOf(own.row) === key ? own.row : pcLive;
  // ein gelöschter PC-Wert am selben Tag wird durch den neuen ersetzt (neue ID, Löschvermerk bleibt)
  const condition = conditionOf(input.condition, base);
  // Ersatzwert (1.252.0): Merker nur für einen unveränderten Ersatzwert; eine eigene Eingabe ersetzt ihn
  // (ohne die Notiz, die den Ersatzwert erklärt hat)
  const rounded = Math.round(value * f) / f;
  if (isEstimate(method) && !(base && isEstimate(base.method) && base.value === rounded)) method = null;
  if (base && isEstimate(base.method) && !(isEstimate(method) && base.value === rounded) && notes2 === (base.notes ?? null)) notes2 = null;
  const row = {
    id: base?.id ?? uuid(),
    metric_id: metric.id,
    date,
    value: rounded,
    notes: notes2,
    method,
    time,
    condition,
    created_at: base?.created_at ?? iso,
    updated_at: iso,
  };
  local.entries[row.id] = { row, sent: false };
  return { row, replaced: Boolean(base) };
}

/**
 * Wert löschen (seit 1.193.0 auch Werte vom PC und schon gesendete: Löschvermerk für den PC). Ein nur am
 * Handy erfasster, nie gesendeter Wert verschwindet einfach; ein Handy-Wert, der einen PC-Wert ersetzt,
 * löscht beide (gleiche ID).
 */
export function removeValue(local, id, now = new Date(), catalog = null) {
  const e = local.entries[id];
  const onPc = (catalog?.body?.measurements ?? []).some((r) => r.id === id);
  if (!e && !onPc) return;
  if (e?.sent || onPc) markDeleted(local, id, now);
  delete local.entries[id];
}

export const unsentBody = (local) =>
  Object.values(local?.entries ?? {}).filter((e) => !e.sent).length + Object.values(local?.deleted ?? {}).filter((d) => !d.sent).length;

/** Tabellen der Rückgabedatei „JSP OS Körperwerte …“ (nur bekannte Spalten). */
export function bodyTables(catalog, local, { all = false } = {}) {
  const entries = Object.values(local.entries).filter((e) => all || !e.sent);
  const del = Object.entries(local.deleted ?? {})
    .filter(([, d]) => all || !d.sent)
    .map(([id, d]) => ({ id: `body_measurement:${id}`, table_name: "body_measurement", record_id: id, deleted_at: d.at }));
  if (!entries.length && !del.length) return {};
  const cols = catalog.columns?.body_measurement ?? MEASUREMENT_COLUMNS;
  const pick = (row) => Object.fromEntries(cols.filter((c) => c in row).map((c) => [c, row[c]]));
  const metricIds = new Set(entries.map((e) => e.row.metric_id));
  return {
    body_metric: (catalog.body?.metrics ?? []).filter((m) => metricIds.has(m.id)),
    body_measurement: entries.map((e) => pick(e.row)),
    ...(del.length ? { deleted_record: del } : {}),
  };
}

export function markBodySent(local) {
  for (const e of Object.values(local.entries)) e.sent = true;
  for (const d of Object.values(local.deleted ?? {})) d.sent = true;
}

/** Nach dem Laden neuer PC-Daten: gesendete Werte, die der PC schon (gleich oder neuer) hat, entfallen. */
export function pruneBody(catalog, local) {
  const pc = new Map((catalog?.body?.measurements ?? []).map((r) => [keyOf(r), r]));
  for (const [id, e] of Object.entries(local.entries)) {
    const r = pc.get(keyOf(e.row));
    // Grundsatz 12.12.2026: der neuere Stand gewinnt, auch gegen nicht übertragene Änderungen
    if (localYields(e.sent, r, e.row.updated_at)) delete local.entries[id];
  }
  // gesendete Löschungen, die der PC übernommen hat (Wert fehlt in den PC-Daten); später am PC geändert: Änderung gewinnt
  const ids = new Map((catalog?.body?.measurements ?? []).map((r) => [r.id, r]));
  for (const [id, d] of Object.entries(local.deleted ?? {})) if (deletionYields(d, ids.get(id))) delete local.deleted[id];
}

/** Zuletzt verwendete Messmethoden einer Messgröße (für die Auswahl). */
export function methodsFor(values) {
  return [...new Set((values ?? []).map((v) => v.row.method).filter((x) => x && !isEstimate(x)))].slice(0, 8);
}

function fmt(v) {
  return Number.isFinite(v) ? String(v).replace(".", ",") : String(v);
}

/**
 * Tageserfassung (1.3.1, wie „Erfassen“ am PC): alle Werte eines Tages auf einmal speichern.
 * `values`: metricId → Text (leer = kein Wert), `methods`/`times`: je Bereich (category).
 * Erst wird alles geprüft (Fehler je Feld), dann gespeichert. Ein geleertes Feld entfernt einen
 * Wert dieses Tages (seit 1.193.0 auch einen vom PC: Löschvermerk).
 * Rückgabe { errors, saved, removed, kept }.
 */
export function saveDay(catalog, local, { date, values, methods = {}, times = {}, conditions = {} }, { uuid, now = new Date() }) {
  const errors = {};
  const metricsById = new Map((catalog?.body?.metrics ?? []).map((m) => [m.id, m]));
  const existing = allValues(catalog, local);
  const plan = [];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || "")) return { errors: { date: "Bitte ein gültiges Datum wählen." }, saved: 0, removed: 0, kept: 0 };
  if (date > localDate(now)) return { errors: { date: "Das Datum liegt in der Zukunft." }, saved: 0, removed: 0, kept: 0 };
  for (const [cat, t] of Object.entries(times)) {
    if (t && !TIME.test(t)) errors[`time-${cat}`] = "Uhrzeit bitte als HH:MM.";
  }
  for (const [id, text] of Object.entries(values)) {
    const m = metricsById.get(id);
    if (!m) continue;
    const today = (existing.get(id) ?? []).find((v) => v.row.date === date);
    const raw = String(text ?? "").trim().replace(/\s/g, "").replace(",", ".");
    if (raw === "") {
      if (today) plan.push({ kind: "clear", m, today });
      continue;
    }
    const value = Number(raw);
    if (!Number.isFinite(value)) {
      errors[id] = "Bitte eine Zahl eingeben.";
      continue;
    }
    if ((m.min_value != null && value < m.min_value) || (m.max_value != null && value > m.max_value)) {
      errors[id] = `Erlaubt: ${fmt(m.min_value)} bis ${fmt(m.max_value)} ${m.unit}`;
      continue;
    }
    const f = 10 ** (m.decimals ?? 1);
    const rounded = Math.round(value * f) / f;
    const key = sectionKeyOf(m);
    const method = (methods[key] || "").trim() || null;
    const time = (times[key] || "").trim() || null;
    // Messbedingung nur in Bereichen mit Auswahl (sonst bleibt die gespeicherte)
    const condition = WITH_CONDITION.has(m.category) ? (conditions[key] ?? "") : undefined;
    const sameCondition = condition === undefined || (today?.row.condition ?? null) === (condition || null);
    if (today && today.row.value === rounded && (today.row.method ?? null) === method && (today.row.time ?? null) === time && sameCondition) continue;
    // Ein unveränderter Ersatzwert bleibt Ersatzwert – außer bei einer Gurt-Messung mit gleichem Ergebnis
    if (today && isEstimate(today.row.method) && today.row.value === rounded && method !== STRAP_METHOD) continue;
    plan.push({ kind: "save", m, value: rounded, method, time, condition, notes: today?.row.notes ?? null });
  }
  if (Object.keys(errors).length) return { errors, saved: 0, removed: 0, kept: 0 };
  let saved = 0;
  let removed = 0;
  let kept = 0;
  for (const p of plan) {
    if (p.kind === "save") {
      saveValue(catalog, local, { metricId: p.m.id, date, value: p.value, method: p.method, time: p.time, condition: p.condition, notes: p.notes }, { uuid, now });
      saved++;
    } else {
      removeValue(local, p.today.row.id, now, catalog);
      removed++;
    }
  }
  return { errors, saved, removed, kept };
}

/** Vorbelegung der Tageserfassung: Werte, Messmethode und Uhrzeit (häufigste je Bereich) des Tages. */
export function dayForm(catalog, local, date) {
  const all = allValues(catalog, local);
  const values = {};
  const methodCount = {};
  const timeCount = {};
  const condCount = {};
  for (const m of catalog?.body?.metrics ?? []) {
    const v = (all.get(m.id) ?? []).find((x) => x.row.date === date);
    values[m.id] = v ? String(v.row.value).replace(".", ",") : "";
    // Ersatzwerte geben keine Messmethode vor (1.252.0)
    const k = sectionKeyOf(m);
    if (v?.row.method && !isEstimate(v.row.method)) (methodCount[k] ??= {})[v.row.method] = ((methodCount[k] ?? {})[v.row.method] ?? 0) + 1;
    if (v?.row.time) (timeCount[k] ??= {})[v.row.time] = ((timeCount[k] ?? {})[v.row.time] ?? 0) + 1;
    if (v?.row.condition) (condCount[k] ??= {})[v.row.condition] = ((condCount[k] ?? {})[v.row.condition] ?? 0) + 1;
  }
  const top = (c) => Object.fromEntries(Object.entries(c).map(([k, o]) => [k, Object.entries(o).sort((a, b) => b[1] - a[1])[0][0]]));
  return { date, values, methods: top(methodCount), times: top(timeCount), conditions: top(condCount), errors: {} };
}

/** Messmethoden, die in einem Bereich (Kategorie oder „bp“) schon verwendet wurden (für die Auswahl). */
export function methodsInCategory(catalog, local, category) {
  const ids = new Set((catalog?.body?.metrics ?? []).filter((m) => sectionKeyOf(m) === category).map((m) => m.id));
  const out = new Set();
  for (const [id, list] of allValues(catalog, local)) if (ids.has(id)) for (const v of list) if (v.row.method && !isEstimate(v.row.method)) out.add(v.row.method);
  return [...out].slice(0, 10);
}
