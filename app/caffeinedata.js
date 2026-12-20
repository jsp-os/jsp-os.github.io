// Jumyō Stark Prinzip Mobil – Koffein-Einnahmen (iCoach.me → Widgets) am Handy (1.16.0), reine Logik.
//
// Daten vom PC: Tabelle `caffeine_intake` aus der Exportdatei (catalog.pc). Am Handy eingetragene
// Portionen liegen in `local.rows` (id → { row, sent }), Löschungen als Löschvermerk. Sie gehen mit
// „Körperwerte … senden“ an den PC. Regeln wie im Rust-Kern (repo/caffeine.rs `save`): Uhrzeit
// HH:MM, Getränk und Bezeichnung, Menge 1–3000 ml (ganz), Koffein 1–1000 mg (eine Stelle).
// Einträge der PC-Schnellerfassung mit Supplement-Eintrag (Nutrition) werden am PC gelöscht, damit
// der verknüpfte Supplement-Eintrag mitgeht.
import { deletionYields, localYields } from "./syncrule.js";

export const CAFFEINE_COLUMNS = ["id", "date", "time", "drink_id", "label", "ml", "mg", "in_water", "supplement_intake_id", "created_at", "updated_at"];
const TABLE = "caffeine_intake";

export function emptyCaffeineLocal() {
  return { rows: {}, deleted: {} };
}

export function caffeineState(saved) {
  return { ...emptyCaffeineLocal(), ...(saved ?? {}) };
}

function merged(catalog, local) {
  const l = caffeineState(local);
  const m = new Map();
  for (const r of catalog?.pc?.[TABLE] ?? []) if (!l.deleted[r.id]) m.set(r.id, r);
  for (const e of Object.values(l.rows)) m.set(e.row.id, e.row);
  return [...m.values()];
}

/** Einnahmen eines Tages wie `caffeine::list` (nach Uhrzeit, dann Anlegezeit). */
export function intakesOn(catalog, local, date) {
  return merged(catalog, local)
    .filter((r) => r.date === date)
    .sort((a, b) => String(a.time).localeCompare(String(b.time)) || String(a.created_at).localeCompare(String(b.created_at)))
    .map((r) => ({
      id: r.id,
      date: r.date,
      time: r.time,
      drinkId: r.drink_id,
      label: r.label,
      ml: r.ml === null || r.ml === undefined ? null : Number(r.ml),
      mg: Number(r.mg),
      linked: !!r.supplement_intake_id,
      supplementIntakeId: r.supplement_intake_id ?? null,
      source: "calculator",
      timeEstimated: false,
      createdAt: r.created_at ?? "",
    }));
}

// ------------------------------------------------------------------ Koffein aus Nutrition (1.45.3)

/** Nährstoff-Schlüssel wie `caffeine::NUTRIENT` */
export const CAFFEINE_NUTRIENT = "caffeine";

/** Angenommene Uhrzeit ohne Eintrag wie `caffeine::assumed_time`. */
export function assumedTime(kind) {
  return { fasted: "07:30", breakfast: "08:00", lunch: "12:30", snack: "15:30", dinner: "19:00", other: "12:00" }[kind] ?? "08:00";
}

const MEAL_LABELS = { breakfast: "Frühstück", lunch: "Mittagessen", dinner: "Abendessen", snack: "Snack" };

/** Koffein (mg) in Nährwerten wie `caffeine::caffeine_mg`: nur Werte über 0, eine Nachkommastelle. */
export function caffeineMg(values) {
  const mg = Number(values?.[CAFFEINE_NUTRIENT]);
  return Number.isFinite(mg) && mg > 0 ? round(mg, 1) : null;
}

/**
 * Koffein aus Nutrition eines Tages wie `caffeine::list_with_nutrition` (nur lesen):
 * Supplement-Einnahmen mit dem Nährstoff „Koffein“, Koffein einer Mahlzeit (Nährwerte und Lebensmittel),
 * Fasttracking des Tages. Einträge der Schnellerfassung am PC (`supplement_intake_id`) zählen nur
 * einmal. `day` = { intakes, meals, fast, glasses } aus pcdb.js (`intakesOn`, `mealDay(...).meals`, `fastDay`,
 * `waterDay(...).glasses`).
 */
/**
 * Koffein einer Mahlzeit wie `meal_caffeine` am PC (1.126.0 / PC 1.0.201): direkt eingetragene
 * Nährwerte plus Koffein der Lebensmittel (z. B. „Kaffee mit Milch“ als Zutat); null ohne Koffein.
 */
export function mealCaffeineMg(m) {
  const direct = caffeineMg(m.values) ?? 0;
  const items = (m.items ?? []).reduce((sum, i) => {
    const mg = Number(i.caffeineMg);
    return Number.isFinite(mg) && mg > 0 ? sum + mg : sum;
  }, 0);
  const mg = Math.round((direct + items) * 10) / 10;
  return mg > 0 ? mg : null;
}

export function nutritionIntakes(day, linkedIds = new Set()) {
  const out = [];
  const meals = day.meals ?? [];
  const derived = (id, time, fallback, label, mg, source, createdAt) => ({
    id,
    date: day.date,
    time: time ?? fallback,
    timeEstimated: !time,
    drinkId: source,
    label,
    ml: null,
    mg,
    linked: false,
    supplementIntakeId: null,
    source,
    createdAt: createdAt ?? "",
  });
  for (const i of day.intakes ?? []) {
    if (linkedIds.has(i.id)) continue;
    const mg = caffeineMg(i.nutrients);
    if (mg === null) continue;
    const meal = i.mealId ? meals.find((m) => m.id === i.mealId) : null;
    const time = i.time ?? meal?.time ?? null;
    const fallback = i.timing === "meal" && meal ? assumedTime(meal.mealType) : assumedTime(i.timing);
    out.push(derived(i.id, time, fallback, i.name, mg, "supplement", i.createdAt));
  }
  // Uhrzeit des Glases je Zusatz-Eintrag (Tee, Sirup …), wie `addon_glass_times` am PC (1.364.0 / PC 1.0.439)
  const glassTime = new Map();
  for (const g of day.glasses ?? []) if (g.addon?.itemId && !glassTime.has(g.addon.itemId)) glassTime.set(g.addon.itemId, g.time ?? null);
  for (const m of meals) {
    if (m.waterAddons) {
      // Zusätze zum Wasser: Koffein je Tee mit der Uhrzeit seines Glases, nicht gesammelt als Mahlzeit
      for (const i of m.items ?? []) {
        const mg = Number(i.caffeineMg);
        if (!Number.isFinite(mg) || mg <= 0) continue;
        out.push(derived(i.id, glassTime.get(i.id) ?? null, assumedTime(m.mealType), i.foodName, round(mg, 1), "meal", m.createdAt));
      }
      continue;
    }
    const mg = mealCaffeineMg(m);
    if (mg === null) continue;
    out.push(derived(m.id, m.time ?? null, assumedTime(m.mealType), m.name ?? MEAL_LABELS[m.mealType] ?? "Mahlzeit", mg, "meal", m.createdAt));
  }
  if (day.fast) {
    const mg = caffeineMg(day.fast.values);
    if (mg !== null) out.push(derived(day.fast.id, null, assumedTime("day"), "Fasttracking (Tag)", mg, "fasttracking", ""));
  }
  return out;
}

/** Einschlafzeit wie `fallAsleepClock` am PC (caffeine.ts): Zubettgehen plus Einschlafdauer, „HH:MM“. */
export function fallAsleepClock(bedTime, latencyMin) {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(bedTime ?? "").trim());
  if (!m) return null;
  const lat = Number.isFinite(latencyMin) && latencyMin > 0 ? latencyMin : 0;
  const t = (Number(m[1]) * 60 + Number(m[2]) + Math.round(lat)) % 1440;
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
}

/** Gespeicherte Einnahmen plus Koffein aus Nutrition, nach Uhrzeit wie am PC. */
export function dayIntakes(stored, day) {
  const linked = new Set(stored.map((i) => i.supplementIntakeId).filter(Boolean));
  return [...stored, ...nutritionIntakes(day, linked)].sort(
    (a, b) => String(a.time).localeCompare(String(b.time)) || String(a.createdAt).localeCompare(String(b.createdAt)),
  );
}

const round = (v, d) => Math.round(v * 10 ** d) / 10 ** d;

/**
 * Neue Einnahme speichern wie `caffeine::save`. Die Menge (ml) zählt zum Wasserhaushalt (`in_water`, Wunsch des
 * Nutzers 02.12.2026, wie am PC Schnellerfassung und Tagebuch; ohne ml nicht; `inWater: false` schaltet es ab).
 * Ohne Supplement-Eintrag.
 */
export function addIntake(catalog, local, input, { uuid, now = new Date() }) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date ?? "")) throw new Error("Bitte ein gültiges Datum angeben.");
  const time = String(input.time ?? "").trim();
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw new Error("Uhrzeit als HH:MM eingeben.");
  const drink = String(input.drinkId ?? "").trim();
  if (drink === "" || [...drink].length > 40) throw new Error("Bitte ein Getränk wählen.");
  const label = String(input.label ?? "").trim();
  if (label === "" || [...label].length > 80) throw new Error("Bitte eine Bezeichnung eingeben.");
  let ml = input.ml === null || input.ml === undefined ? null : round(Number(input.ml), 0);
  if (ml !== null && (!Number.isFinite(ml) || ml < 1 || ml > 3000)) throw new Error("Die Menge muss zwischen 1 und 3000 ml liegen.");
  const mg = round(Number(input.mg), 1);
  if (!Number.isFinite(mg) || mg < 1 || mg > 1000) throw new Error("Das Koffein muss zwischen 1 und 1000 mg liegen.");
  const iso = now.toISOString();
  const inWater = ml !== null && input.inWater !== false ? 1 : 0;
  const row = { id: uuid(), date: input.date, time, drink_id: drink, label, ml, mg, in_water: inWater, supplement_intake_id: null, created_at: iso, updated_at: iso };
  local.rows[row.id] = { row, sent: false };
  return row.id;
}

/**
 * Einnahme ändern (1.100.0, Tagebuch → Mahlzeiten → „Koffein“): Getränk, Uhrzeit, Menge. Einträge der
 * PC-Schnellerfassung mit Supplement-Eintrag (nur Koffein, `caffeine::save` am PC) gehen seit 1.193.0 auch am
 * Handy: wie am PC wird der verknüpfte Supplement-Eintrag entfernt (`dropLinked(intakeId)`), die Koffein-
 * Einnahme zählt dann allein. Ohne `dropLinked` bleibt es beim Hinweis.
 */
export function updateIntake(catalog, local, id, input, now = new Date(), { dropLinked = null } = {}) {
  const old = merged(catalog, local).find((x) => x.id === id);
  if (!old) throw new Error("Den Eintrag gibt es nicht mehr.");
  if (old.supplement_intake_id && !dropLinked) {
    throw new Error("Dieser Eintrag steht auch unter Nutrition → Supplemente – bitte die App neu laden und erneut versuchen.");
  }
  const time = String(input.time ?? "").trim();
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw new Error("Uhrzeit als HH:MM eingeben.");
  const drink = String(input.drinkId ?? "").trim();
  if (drink === "" || [...drink].length > 40) throw new Error("Bitte ein Getränk wählen.");
  const label = String(input.label ?? "").trim();
  if (label === "" || [...label].length > 80) throw new Error("Bitte eine Bezeichnung eingeben.");
  const ml = input.ml === null || input.ml === undefined ? null : round(Number(input.ml), 0);
  if (ml !== null && (!Number.isFinite(ml) || ml < 1 || ml > 3000)) throw new Error("Die Menge muss zwischen 1 und 3000 ml liegen.");
  const mg = round(Number(input.mg), 1);
  if (!Number.isFinite(mg) || mg < 1 || mg > 1000) throw new Error("Das Koffein muss zwischen 1 und 1000 mg liegen.");
  if (old.supplement_intake_id) dropLinked(old.supplement_intake_id);
  const row = { ...old, time, drink_id: drink, label, ml, mg, supplement_intake_id: null, updated_at: now.toISOString() };
  local.rows[id] = { row, sent: false };
  return id;
}

/**
 * Einnahme löschen; vom PC oder schon gesendet → Löschvermerk. Wie am PC entfällt ein verknüpfter
 * Supplement-Eintrag mit (`dropLinked`, seit 1.193.0).
 */
export function deleteIntake(catalog, local, id, now = new Date(), { dropLinked = null } = {}) {
  const r = merged(catalog, local).find((x) => x.id === id);
  if (!r) return;
  if (r.supplement_intake_id) {
    if (!dropLinked) throw new Error("Dieser Eintrag steht auch unter Nutrition → Supplemente – bitte die App neu laden und erneut versuchen.");
    dropLinked(r.supplement_intake_id);
  }
  const own = local.rows[id];
  delete local.rows[id];
  const onPc = (catalog?.pc?.[TABLE] ?? []).some((x) => x.id === id);
  if (onPc || own?.sent) local.deleted[id] = { at: now.toISOString(), sent: false };
}

export function unsentCaffeine(local) {
  if (!local) return 0;
  const l = caffeineState(local);
  return Object.values(l.rows).filter((e) => !e.sent).length + Object.values(l.deleted).filter((d) => !d.sent).length;
}

/** Tabellen für die Rückgabedatei: `caffeine_intake` und Löschvermerke. */
export function caffeineTables(local, { all = false } = {}) {
  if (!local) return {};
  const l = caffeineState(local);
  const out = {};
  const rows = Object.values(l.rows)
    .filter((e) => all || !e.sent)
    .map((e) => Object.fromEntries(CAFFEINE_COLUMNS.map((c) => [c, e.row[c] ?? null])));
  if (rows.length) out[TABLE] = rows;
  const del = Object.entries(l.deleted)
    .filter(([, d]) => all || !d.sent)
    .map(([id, d]) => ({ id: `${TABLE}:${id}`, table_name: TABLE, record_id: id, deleted_at: d.at }));
  if (del.length) out.deleted_record = del;
  return out;
}

export function markCaffeineSent(local) {
  if (!local) return;
  for (const e of Object.values(local.rows ?? {})) e.sent = true;
  for (const d of Object.values(local.deleted ?? {})) d.sent = true;
}

/** Nach neuen Daten vom PC: Übertragenes, das der PC (mindestens so neu) hat, entfällt. */
export function pruneCaffeine(catalog, local) {
  const l = caffeineState(local);
  const pc = new Map((catalog?.pc?.[TABLE] ?? []).map((r) => [r.id, r]));
  for (const [id, e] of Object.entries(l.rows)) {
    const r = pc.get(id);
    // Grundsatz 12.12.2026: der neuere Stand gewinnt, auch gegen nicht übertragene Änderungen
    if (localYields(e.sent, r, e.row.updated_at)) delete l.rows[id];
  }
  for (const [id, d] of Object.entries(l.deleted)) if (deletionYields(d, pc.get(id))) delete l.deleted[id];
  return l;
}
