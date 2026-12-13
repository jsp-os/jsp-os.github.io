// Jumyō Stark Prinzip Mobil – Alkohol-Einnahmen (1.266.0, wie PC 1.0.329), reine Logik.
//
// Daten vom PC: Tabelle `alcohol_intake` aus der Exportdatei (catalog.pc). Am Handy eingetragene Getränke liegen
// in `local.rows` (id → { row, sent }), Löschungen als Löschvermerk. Sie gehen mit „Körperwerte … senden“ an den
// PC. Regeln wie im Rust-Kern (repo/alcohol.rs `save`): Uhrzeit HH:MM, Getränk und Bezeichnung, Menge 1–3000 ml,
// Vol-% 0,1–80 (eine Stelle), Gramm = ml × Vol-% × 0,789 / 100 (eine Stelle).
import { deletionYields, localYields } from "./syncrule.js";

export const ALCOHOL_COLUMNS = ["id", "date", "time", "drink_id", "label", "ml", "abv", "grams", "with_food", "created_at", "updated_at"];
const TABLE = "alcohol_intake";

export function emptyAlcoholLocal() {
  return { rows: {}, deleted: {} };
}

export function alcoholState(saved) {
  return { ...emptyAlcoholLocal(), ...(saved ?? {}) };
}

function merged(catalog, local) {
  const l = alcoholState(local);
  const m = new Map();
  for (const r of catalog?.pc?.[TABLE] ?? []) if (!l.deleted[r.id]) m.set(r.id, r);
  for (const e of Object.values(l.rows)) m.set(e.row.id, e.row);
  return [...m.values()];
}

const round = (v, d) => Math.round(v * 10 ** d) / 10 ** d;

export const gramsOf = (ml, abv) => round((ml * abv * 0.789) / 100, 1);

/** Getränke eines Tages (nach Uhrzeit, dann Anlegezeit) im Format der App (`AlcoholIntake`). */
export function alcoholOn(catalog, local, date) {
  return merged(catalog, local)
    .filter((r) => r.date === date)
    .sort((a, b) => String(a.time).localeCompare(String(b.time)) || String(a.created_at).localeCompare(String(b.created_at)))
    .map((r) => ({
      id: r.id,
      date: r.date,
      time: r.time,
      drinkId: r.drink_id,
      label: r.label,
      ml: Number(r.ml),
      abv: Number(r.abv),
      grams: Number(r.grams),
      withFood: Number(r.with_food) === 1 || r.with_food === true,
    }));
}

/** Gramm Alkohol eines Tages */
export const gramsOn = (catalog, local, date) => alcoholOn(catalog, local, date).reduce((s, i) => s + i.grams, 0);

function check(input) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date ?? "")) throw new Error("Bitte ein gültiges Datum angeben.");
  const time = String(input.time ?? "").trim();
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw new Error("Uhrzeit als HH:MM eingeben.");
  const drink = String(input.drinkId ?? "").trim();
  if (drink === "" || [...drink].length > 40) throw new Error("Bitte ein Getränk wählen.");
  const label = String(input.label ?? "").trim();
  if (label === "" || [...label].length > 80) throw new Error("Bitte eine Bezeichnung eingeben.");
  const ml = round(Number(input.ml), 1);
  if (!Number.isFinite(ml) || ml < 1 || ml > 3000) throw new Error("Die Menge muss zwischen 1 und 3000 ml liegen.");
  const abv = round(Number(input.abv), 1);
  if (!Number.isFinite(abv) || abv < 0.1 || abv > 80) throw new Error("Der Alkoholgehalt muss zwischen 0,1 und 80 Vol-% liegen.");
  return { date: input.date, time, drink_id: drink, label, ml, abv, grams: gramsOf(ml, abv), with_food: input.withFood ? 1 : 0 };
}

/** Neues Getränk wie `alcohol::save`. */
export function addAlcohol(local, input, { uuid, now = new Date() }) {
  const v = check(input);
  const iso = now.toISOString();
  const row = { id: uuid(), ...v, created_at: iso, updated_at: iso };
  local.rows[row.id] = { row, sent: false };
  return row.id;
}

/** Getränk ändern. */
export function updateAlcohol(catalog, local, id, input, now = new Date()) {
  const old = merged(catalog, local).find((x) => x.id === id);
  if (!old) throw new Error("Den Eintrag gibt es nicht mehr.");
  const v = check({ ...input, date: input.date ?? old.date });
  local.rows[id] = { row: { ...old, ...v, updated_at: now.toISOString() }, sent: false };
  return id;
}

/** Getränk löschen; vom PC oder schon gesendet → Löschvermerk. */
export function deleteAlcohol(catalog, local, id, now = new Date()) {
  const own = local.rows[id];
  delete local.rows[id];
  const onPc = (catalog?.pc?.[TABLE] ?? []).some((x) => x.id === id);
  if (onPc || own?.sent) local.deleted[id] = { at: now.toISOString(), sent: false };
}

export function unsentAlcohol(local) {
  if (!local) return 0;
  const l = alcoholState(local);
  return Object.values(l.rows).filter((e) => !e.sent).length + Object.values(l.deleted).filter((d) => !d.sent).length;
}

/** Tabellen für die Rückgabedatei: `alcohol_intake` und Löschvermerke. */
export function alcoholTables(local, { all = false } = {}) {
  if (!local) return {};
  const l = alcoholState(local);
  const out = {};
  const rows = Object.values(l.rows)
    .filter((e) => all || !e.sent)
    .map((e) => Object.fromEntries(ALCOHOL_COLUMNS.map((c) => [c, e.row[c] ?? null])));
  if (rows.length) out[TABLE] = rows;
  const del = Object.entries(l.deleted)
    .filter(([, d]) => all || !d.sent)
    .map(([id, d]) => ({ id: `${TABLE}:${id}`, table_name: TABLE, record_id: id, deleted_at: d.at }));
  if (del.length) out.deleted_record = del;
  return out;
}

export function markAlcoholSent(local) {
  if (!local) return;
  for (const e of Object.values(local.rows ?? {})) e.sent = true;
  for (const d of Object.values(local.deleted ?? {})) d.sent = true;
}

/** Nach neuen Daten vom PC: Übertragenes, das der PC (mindestens so neu) hat, entfällt. */
export function pruneAlcohol(catalog, local) {
  const l = alcoholState(local);
  const pc = new Map((catalog?.pc?.[TABLE] ?? []).map((r) => [r.id, r]));
  for (const [id, e] of Object.entries(l.rows)) {
    const r = pc.get(id);
    // Grundsatz 12.12.2026: der neuere Stand gewinnt, auch gegen nicht übertragene Änderungen
    if (localYields(e.sent, r, e.row.updated_at)) delete l.rows[id];
  }
  for (const [id, d] of Object.entries(l.deleted)) if (deletionYields(d, pc.get(id))) delete l.deleted[id];
  return l;
}
