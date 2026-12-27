// Jumyō Stark Prinzip Mobil – Ernährung: Lebensmittel scannen, tracken, Gerichte. Reine Logik.
// Zeilen haben genau die Spalten der Desktop-Datenbank (Tabellen food, meal, meal_item, recipe,
// recipe_item, settings), Prüfregeln wie die CHECK-Regeln der Migrationen.

import { deletionYields, localYields } from "./syncrule.js";
import { LABEL_KEYS, extrasNote, guessName, validBarcode } from "./label.js";
import { appDay } from "./appday.js";
import * as RC from "./recipes.js";
import { foodValues, fromVendor, isEmptyQuery, parseQuery, rankedSearch, warmSearch } from "./textsearch.js";

const pad = (n) => String(n).padStart(2, "0");
const localDate = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const localTime = (d = new Date()) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

/** Spalte je Formularwert */
export const COLUMN = {
  energyKcal: "energy_kcal",
  fatG: "fat_g",
  saturatedFatG: "saturated_fat_g",
  carbsG: "carbs_g",
  sugarG: "sugar_g",
  fiberG: "fiber_g",
  proteinG: "protein_g",
  saltG: "salt_g",
};

export const MEAL_TYPES = [
  { value: "breakfast", label: "Frühstück" },
  { value: "lunch", label: "Mittagessen" },
  { value: "snack", label: "Snack" },
  { value: "dinner", label: "Abendessen" },
  { value: "other", label: "Sonstiges" },
];

// Mahlzeitenliste wie am PC (Settings → Mahlzeiten, 1.47.0): eigene Namen der Standardmahlzeiten,
// abgewählte Standardmahlzeiten und eigene Mahlzeiten. Eine eigene Mahlzeit hat den Schlüssel
// „x:<Name>“ (Mahlzeit `other` mit diesem Namen).
let mealConfig = { names: {}, hidden: [], extras: [], extraHidden: [], workout: [] };

// Workout-Mahlzeiten (1.107.0, wie PC 1.0.181): stehen immer zur Wahl; `meal_workout` nennt die,
// die jeden Tag als Platz erscheinen. Eigene Mahlzeiten in `meal_extra_hidden` stehen nur zur Wahl.
export const WORKOUT_MEALS = ["Pre-Workout", "Intra-Workout", "Post-Workout"];
const wnorm = (s) => String(s ?? "").toLowerCase().replace(/[\s_-]+/g, "");
/** Workout-Mahlzeit zu einem Namen („preworkout“ → „Pre-Workout“), sonst null. */
export const workoutMealName = (n) => WORKOUT_MEALS.find((w) => wnorm(w) === wnorm(n)) ?? null;

/** Aus den Einstellungen vom PC (`meal_name.*`, `meal_hidden`, `meal_extra`, `meal_extra_hidden`, `meal_workout`). */
export function setMealConfig(settings) {
  const list = (key) => {
    try {
      const v = JSON.parse(settings.get(key) ?? "[]");
      return Array.isArray(v) ? v.filter((x) => typeof x === "string" && x.trim()) : [];
    } catch {
      return [];
    }
  };
  const names = {};
  for (const t of ["breakfast", "lunch", "snack", "dinner"]) {
    const n = settings.get(`meal_name.${t}`);
    if (n) names[t] = n;
  }
  // ältere Listen: eigene Mahlzeit „Pre-Workout“ o. Ä. ist eine Workout-Mahlzeit (wie am PC)
  const shown = new Set(list("meal_workout").map(workoutMealName).filter(Boolean));
  const extras = [];
  for (const e of list("meal_extra")) {
    const w = workoutMealName(e);
    if (w) shown.add(w);
    else if (!extras.includes(e)) extras.push(e);
  }
  const extraHidden = list("meal_extra_hidden").filter((h) => extras.includes(h));
  mealConfig = { names, hidden: list("meal_hidden"), extras, extraHidden, workout: WORKOUT_MEALS.filter((w) => shown.has(w)) };
  return mealConfig;
}

export const getMealConfig = () => mealConfig;
const EXTRA = "x:";
export const extraKey = (name) => EXTRA + name;

/** Schlüssel → Mahlzeitart und Name (`null` = Standardmahlzeit ohne eigenen Namen). */
export function parseMealKey(key) {
  const k = String(key ?? "");
  if (k.startsWith(EXTRA) && k.length > EXTRA.length) return { type: "other", name: k.slice(EXTRA.length) };
  return { type: k, name: null };
}

/** Schlüssel einer gespeicherten Mahlzeit (eigene Mahlzeit der Liste → „x:<Name>“). */
export const mealKeyOf = (row) =>
  row.meal_type === "other" && row.name && (mealConfig.extras.includes(row.name) || WORKOUT_MEALS.includes(row.name)) ? extraKey(row.name) : row.meal_type;

export const mealLabel = (t) => {
  const { type, name } = parseMealKey(t);
  if (name) return name;
  return mealConfig.names[type] ?? MEAL_TYPES.find((m) => m.value === type)?.label ?? type;
};

/**
 * Auswahl der Mahlzeiten wie am PC: Standardmahlzeiten (ohne abgewählte), eigene Mahlzeiten der
 * Liste, „Sonstiges“. `current` bleibt immer wählbar.
 */
export function mealChoices(current) {
  const out = MEAL_TYPES.filter((m) => m.value !== "other" && (!mealConfig.hidden.includes(m.value) || m.value === current)).map((m) => m.value);
  for (const n of mealConfig.extras) out.push(extraKey(n));
  for (const n of WORKOUT_MEALS) out.push(extraKey(n));
  out.push("other");
  if (current && !out.includes(current)) out.push(current);
  return out.map((value) => ({ value, label: mealLabel(value) }));
}

const validKey = (key) => {
  const { type, name } = parseMealKey(key);
  return name !== null || MEAL_TYPES.some((m) => m.value === type);
};

/** Vorschlag nach Uhrzeit (wie die Desktop-App). */
export function suggestMealType(hour) {
  const t = hour < 10 ? "breakfast" : hour < 14 ? "lunch" : hour >= 17 && hour < 22 ? "dinner" : "snack";
  // Abgewählte Standardmahlzeit (Settings → Mahlzeiten): erste Mahlzeit der Liste
  return mealConfig.hidden.includes(t) ? mealChoices()[0].value : t;
}

export const BARCODE_PREFIX = "strichcode.";

// ------------------------------------------------------------------ Daten vom PC

/**
 * Ernährungsdaten aus den Tabellen einer Exportdatei: Lebensmittel (nicht archiviert),
 * Strichcodes, Mahlzeiten der letzten Tage (für das Anhängen an vorhandene Mahlzeiten) und
 * Rezeptnamen (eindeutige Namen).
 */
export function nutritionFromRows(rows, exportedAt = null) {
  const foods = rows("food").filter((f) => !f.archived);
  const barcodes = {};
  for (const s of rows("settings")) {
    if (typeof s.key === "string" && s.key.startsWith(BARCODE_PREFIX)) barcodes[s.key.slice(BARCODE_PREFIX.length)] = s.value;
  }
  const ref = exportedAt ? new Date(exportedAt) : new Date();
  const from = localDate(new Date(ref.getTime() - 3 * 86400000));
  const meals = rows("meal").filter((m) => m.date >= from);
  const recipeNames = rows("recipe").map((r) => String(r.name));
  return { foods, barcodes, meals, recipeNames };
}

export function emptyLocal() {
  return { foods: {}, barcodes: {}, meals: {}, recipes: {}, recipesDeleted: {}, dish: emptyDish(), planned: {}, plannedDeleted: {}, mealDeletions: {} };
}

export function emptyDish() {
  return { name: "", servings: "1", items: [] };
}

/** Alle Lebensmittel: am Handy angelegte/geänderte ersetzen die vom PC. */
export function allFoods(catalog, local) {
  const map = new Map((catalog.nutrition?.foods ?? []).map((f) => [f.id, f]));
  for (const f of Object.values(local.foods)) map.set(f.row.id, f.row);
  return map;
}

/**
 * Lebensmittel vom PC für die Suche vorbereiten (1.372.0): einmal je Katalog, im Hintergrund. Die Suche
 * merkt sich den gefalteten Text je Eintrag, darum hakt danach auch der erste Buchstabe nicht mehr.
 */
let warmedFoods = null;
let stopWarm = null;
export function warmFoodSearch(catalog) {
  const foods = catalog?.nutrition?.foods;
  if (!Array.isArray(foods) || !foods.length || foods === warmedFoods) return;
  warmedFoods = foods;
  stopWarm?.();
  stopWarm = warmSearch(foods, (f) => ({ name: f.name, brand: f.brand, category: f.category, notes: f.notes }));
}

export function foodByBarcode(catalog, local, code) {
  const id = local.barcodes[code]?.foodId ?? catalog.nutrition?.barcodes?.[code];
  return id ? (allFoods(catalog, local).get(id) ?? null) : null;
}

const norm = (s) => String(s ?? "").toLocaleLowerCase("de-DE").normalize("NFKD").replace(/[̀-ͯ]/g, "");

/** Suche nach Name, Marke oder Strichcode; zuletzt am Handy verwendete zuerst. */
export function searchFoods(catalog, local, query, limit = 30) {
  const q = norm(query).trim();
  // archivierte Lebensmittel (1.147.0 auch am Handy archivierbar) erscheinen nicht bei der Auswahl
  const foods = [...allFoods(catalog, local).values()].filter((f) => !f.archived);
  if (/^\d{8,14}$/.test(q)) {
    const f = foodByBarcode(catalog, local, q);
    return f ? [f] : [];
  }
  if (!q) {
    const recent = new Set();
    for (const m of Object.values(local.meals).sort((a, b) => b.row.updated_at.localeCompare(a.row.updated_at))) {
      for (const it of m.items) recent.add(it.food_id);
    }
    const byId = allFoods(catalog, local);
    return [...recent].map((id) => byId.get(id)).filter((f) => f && !f.archived).slice(0, limit);
  }
  // Suche wie am PC (1.304.0): Tippfehler, andere Wörter, Einzahl/Mehrzahl, Merkmale, Nährwert-Filter;
  // Reihenfolge genau → Anfang → am Handy verwendet → eigene → Name
  const used = new Map();
  for (const m of Object.values(local.meals)) for (const it of m.items) used.set(it.food_id, (used.get(it.food_id) ?? 0) + 1);
  return rankedSearch(
    foods,
    query,
    (f) => ({
      name: f.name,
      brand: f.brand,
      category: f.category,
      notes: f.notes,
      values: foodValues(f),
      usage: used.get(f.id) ?? 0,
      own: Boolean(local.foods[f.id]) || !fromVendor(f.notes),
    }),
    limit,
  ).map((h) => h.item);
}

export const foodLabel = (f) => (f.brand ? `${f.name} (${f.brand})` : f.name);

// ------------------------------------------------------------------ Formular

const num = (v, digits = 2) => {
  if (v === null || v === undefined || Number.isNaN(v)) return "";
  const r = Math.round(v * 10 ** digits) / 10 ** digits;
  return String(r).replace(".", ",");
};

export function parseNum(text) {
  const t = String(text ?? "").trim().replace(",", ".");
  if (t === "") return null;
  if (!/^\d+(\.\d+)?$/.test(t)) return NaN;
  return Number(t);
}

export function emptyForm() {
  return {
    id: null,
    name: "",
    brand: "",
    basis: "g",
    values: Object.fromEntries(LABEL_KEYS.map((k) => [k, ""])),
    portionName: "",
    portionAmount: "",
    caffeineMg: "",
    details: Object.fromEntries(DETAIL_KEYS.map((k) => [k, ""])),
    aminos: {},
    barcode: "",
    notes: "",
    category: "",
    // Schalter „zählt als Getränk“ (1.330.0, wie PC 1.0.392): auto | yes | no
    drink: "auto",
    addon: "auto",
  };
}

// Aminosäuren (1.165.0): Liste und Hilfen in aminos.js
export { AMINOS, AMINO_KEYS, parseAminos, aminosText } from "./aminos.js";
import { AMINO_KEYS, parseAminos, aminosText } from "./aminos.js";

/**
 * Weitere Angaben in g je 100 g/ml (1.163.0, wie PC 1.0.228, Schema 80): Formularfeld → Spalte.
 * Alle optional; für die Details der Tagessumme und das Wasser aus Lebensmitteln.
 */
export const DETAIL_KEYS = ["monoFatG", "polyFatG", "transFatG", "starchG", "waterG"];
export const DETAIL_COLUMN = { monoFatG: "mono_fat_g", polyFatG: "poly_fat_g", transFatG: "trans_fat_g", starchG: "starch_g", waterG: "water_g" };
export const DETAIL_NAMES = {
  monoFatG: "davon einfach ungesättigte Fettsäuren",
  polyFatG: "davon mehrfach ungesättigte Fettsäuren",
  transFatG: "davon Trans-Fettsäuren",
  starchG: "davon Stärke",
  waterG: "Wasser",
};

/** Formular aus einem Scan vorbelegen. */
export function scanToForm(scan, text) {
  const basis = scan.basis ?? "g";
  const f = emptyForm();
  for (const k of LABEL_KEYS) f.values[k] = num(scan.values[k]);
  return {
    ...f,
    name: guessName(text),
    basis,
    portionName: scan.packageAmount !== null ? "Packung" : "",
    portionAmount: num(scan.packageAmount, 1),
    barcode: scan.barcode ?? "",
    notes: extrasNote(scan, basis),
  };
}

/** Formular eines gespeicherten Lebensmittels (Zeile der Datenbank). */
export function foodToForm(food, barcode = "") {
  const f = emptyForm();
  for (const k of LABEL_KEYS) f.values[k] = num(food[COLUMN[k]]);
  // unvollständig (1.347.0, wie PC 1.0.409): fehlende Grundwerte (als 0 gespeichert) leer zeigen
  if (food.incomplete === 1 || food.incomplete === true) {
    for (const k of ["energyKcal", "proteinG", "carbsG", "fatG"]) if (Number(food[COLUMN[k]]) === 0) f.values[k] = "";
  }
  return {
    ...f,
    id: food.id,
    name: food.name,
    brand: food.brand ?? "",
    basis: food.basis_unit,
    portionName: food.portion_name ?? "",
    portionAmount: num(food.portion_amount, 1),
    caffeineMg: num(food.caffeine_mg ?? null, 1),
    details: Object.fromEntries(DETAIL_KEYS.map((k) => [k, num(food[DETAIL_COLUMN[k]] ?? null)])),
    aminos: Object.fromEntries(
      Object.entries(parseAminos(food.aminos) ?? {}).map(([k, v]) => [k, num(v, 3)]),
    ),
    barcode,
    notes: food.notes ?? "",
    category: food.category ?? "",
    drink: food.is_drink === 1 || food.is_drink === true ? "yes" : food.is_drink === 0 || food.is_drink === false ? "no" : "auto",
    addon: food.water_addon === 1 || food.water_addon === true ? "yes" : food.water_addon === 0 || food.water_addon === false ? "no" : "auto",
  };
}

/** Schalter „zählt als Getränk“ → Spalte `is_drink` (1 / 0 / null = automatisch). */
export const drinkColumn = (choice) => (choice === "yes" ? 1 : choice === "no" ? 0 : null);

/**
 * Formular prüfen (Regeln wie die Datenbank) → Werte für eine food-Zeile.
 * Rückgabe { ok, values, barcode } oder { ok: false, errors }.
 */
export function checkForm(f) {
  const errors = {};
  const name = f.name.trim();
  const brand = f.brand.trim();
  if (!name) errors.name = "Bitte einen Namen angeben.";
  else if (name.length > 100) errors.name = "Höchstens 100 Zeichen.";
  if (brand.length > 60) errors.brand = "Höchstens 60 Zeichen.";
  const v = {};
  for (const k of LABEL_KEYS) {
    const n = parseNum(f.values[k]);
    const required = ["energyKcal", "proteinG", "carbsG", "fatG"].includes(k);
    if (Number.isNaN(n)) errors[k] = "Bitte eine Zahl eingeben, z. B. 4,5.";
    else if (n === null && required) errors[k] = "Bitte angeben (0, wenn nicht enthalten).";
    else if (n !== null && k === "energyKcal" && n > 900) errors[k] = "Höchstens 900 kcal je 100.";
    else if (n !== null && k !== "energyKcal" && n > 100) errors[k] = "Höchstens 100 g je 100.";
    v[k] = Number.isNaN(n) ? null : n;
  }
  if (v.sugarG !== null && v.carbsG !== null && v.sugarG > v.carbsG) errors.sugarG = "Zucker kann nicht mehr sein als die Kohlenhydrate.";
  if (v.saturatedFatG !== null && v.fatG !== null && v.saturatedFatG > v.fatG) errors.saturatedFatG = "Kann nicht mehr sein als das Fett.";
  if (f.basis === "g" && (v.proteinG ?? 0) + (v.carbsG ?? 0) + (v.fatG ?? 0) > 100.5) {
    errors.proteinG = "Eiweiß, Kohlenhydrate und Fett zusammen höchstens 100 g je 100 g.";
  }
  const pName = f.portionName.trim();
  const pAmount = parseNum(f.portionAmount);
  if (Number.isNaN(pAmount) || (pAmount !== null && (pAmount <= 0 || pAmount > 5000))) {
    errors.portionAmount = "Bitte eine Menge zwischen 0 und 5000 angeben.";
  } else if (pAmount !== null && !pName) errors.portionName = "Bitte die Portion benennen, z. B. Packung.";
  else if (pAmount === null && pName) errors.portionAmount = "Bitte die Menge der Portion angeben.";
  if (pName.length > 40) errors.portionName = "Höchstens 40 Zeichen.";
  // Koffein in mg je 100 g/ml (1.126.0, wie PC 1.0.201)
  const caffeine = parseNum(f.caffeineMg ?? "");
  if (Number.isNaN(caffeine)) errors.caffeineMg = "Bitte eine Zahl eingeben, z. B. 40.";
  else if (caffeine !== null && (caffeine < 0 || caffeine > 100000)) errors.caffeineMg = "Bitte 0 bis 100.000 mg je 100 angeben.";
  const details = {};
  for (const k of DETAIL_KEYS) {
    const n = parseNum(f.details?.[k] ?? "");
    if (Number.isNaN(n)) errors[`d.${k}`] = "Bitte eine Zahl eingeben, z. B. 4,5.";
    else if (n !== null && n > 100) errors[`d.${k}`] = "Höchstens 100 g je 100.";
    details[DETAIL_COLUMN[k]] = n === null || Number.isNaN(n) ? null : Math.round(n * 100) / 100;
  }
  // Aminosäuren (1.165.0): je 0–100 g, zusammen höchstens 100 g je 100
  const aminos = {};
  for (const k of AMINO_KEYS) {
    const n = parseNum(f.aminos?.[k] ?? "");
    if (Number.isNaN(n)) errors[`a.${k}`] = "Bitte eine Zahl eingeben, z. B. 4,5.";
    else if (n !== null && n > 100) errors[`a.${k}`] = "Höchstens 100 g je 100.";
    else if (n !== null) aminos[k] = Math.round(n * 1000) / 1000;
  }
  if (Object.values(aminos).reduce((a, b) => a + b, 0) > 100.5) {
    errors.aminos = "Die Aminosäuren ergeben zusammen mehr als 100 g je 100 g.";
  }
  const notes = f.notes.trim();
  if (notes.length > 1000) errors.notes = "Höchstens 1000 Zeichen.";
  // Rubrik (1.266.1, wie PC 1.0.330): höchstens 40 Zeichen
  const category = String(f.category ?? "").replace(/\s+/g, " ").trim();
  if ([...category].length > 40) errors.category = "Höchstens 40 Zeichen.";
  const code = f.barcode.replace(/[\s-]/g, "");
  if (code && !validBarcode(code)) errors.barcode = "Ungültiger Strichcode (8, 12, 13 oder 14 Ziffern mit Prüfziffer).";
  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    barcode: code || null,
    values: {
      name,
      brand,
      basis_unit: f.basis === "ml" ? "ml" : "g",
      energy_kcal: v.energyKcal,
      protein_g: v.proteinG,
      carbs_g: v.carbsG,
      fat_g: v.fatG,
      fiber_g: v.fiberG,
      sugar_g: v.sugarG,
      saturated_fat_g: v.saturatedFatG,
      salt_g: v.saltG,
      portion_name: pAmount !== null ? pName : null,
      portion_amount: pAmount,
      caffeine_mg: caffeine === null || Number.isNaN(caffeine) ? null : Math.round(caffeine * 10) / 10,
      ...details,
      aminos: aminosText(aminos),
      notes: notes || null,
      ...(category ? { category } : {}),
      // nur mit Wahl: ältere PC-Stände kennen die Spalte nicht (fit)
      ...(drinkColumn(f.drink) !== null ? { is_drink: drinkColumn(f.drink) } : {}),
      // Schalter „Passt zum Wasser“ (1.360.0, PC 1.0.431, Schema 123): nur mit Wahl
      ...(drinkColumn(f.addon) !== null ? { water_addon: drinkColumn(f.addon) } : {}),
    },
  };
}

/**
 * Lebensmittel speichern (neu oder geändert). Gibt es Name + Marke schon (am PC oder am Handy),
 * wird dieses Lebensmittel aktualisiert – so entsteht am PC kein zweites.
 */
export function saveFood(catalog, local, form, { uuid, now = new Date() }) {
  const checked = checkForm(form);
  if (!checked.ok) return checked;
  const foods = allFoods(catalog, local);
  const key = (f) => `${norm(f.name)}|${norm(f.brand ?? "")}`;
  const want = key(checked.values);
  const same = [...foods.values()].find((f) => key(f) === want && f.id !== form.id);
  const existing = form.id ? foods.get(form.id) : same;
  const iso = now.toISOString();
  const row = {
    id: existing?.id ?? uuid(),
    ...checked.values,
    // Rubrik gelöscht: leer machen (sonst bleibt die Spalte weg, für ältere PC-Stände)
    ...(!checked.values.category && existing?.category ? { category: null } : {}),
    // „zählt als Getränk“ wieder automatisch: Wahl zurücknehmen
    ...(checked.values.is_drink === undefined && existing?.is_drink !== null && existing?.is_drink !== undefined ? { is_drink: null } : {}),
    ...(checked.values.water_addon === undefined && existing?.water_addon !== null && existing?.water_addon !== undefined ? { water_addon: null } : {}),
    // beim Bearbeiten bleibt „archiviert“ erhalten (1.147.0)
    archived: form.id && existing?.archived ? 1 : 0,
    // Kurzmaske ohne Werte (1.347.0, wie PC 1.0.409): unvollständig; volles Formular: vollständig
    ...(form.incomplete ? { incomplete: 1 } : existing?.incomplete ? { incomplete: 0 } : {}),
    created_at: existing?.created_at ?? iso,
    updated_at: iso,
  };
  local.foods[row.id] = { row, sent: false };
  if (checked.barcode) local.barcodes[checked.barcode] = { foodId: row.id, updatedAt: iso, sent: false };
  return { ok: true, food: row, merged: !form.id && Boolean(same) };
}

/**
 * Lebensmittel archivieren bzw. zurückholen (1.147.0, Datenbanken → Lebensmitteldatenbank wie am
 * PC). `food` = Zeile (vom PC oder Handy). Archivierte erscheinen nicht mehr bei der Auswahl.
 */
export function setFoodArchived(local, food, archived, now = new Date()) {
  const row = { ...food, archived: archived ? 1 : 0, updated_at: now.toISOString() };
  local.foods[row.id] = { row, sent: false };
  return row;
}

/** Sortierungen der Lebensmitteldatenbank (1.147.0). */
export const FOOD_SORTS = [
  ["name", "Name"],
  ["kcal", "kcal (absteigend)"],
  ["protein", "Protein (absteigend)"],
  ["carbs", "Kohlenhydrate (absteigend)"],
  ["fat", "Fett (absteigend)"],
  ["used", "Am häufigsten benutzt"],
];

/** Alle bekannten Lebensmittel mit Verwendung, gefiltert und sortiert (rein, getestet). */
export function foodRows(foods, { query = "", archived = false, sort = "name", usedBy = new Map(), unsent = new Set() } = {}) {
  const q = parseQuery(query);
  const ranked = rankedSearch(
    [...foods.values()].filter((f) => archived || !f.archived),
    q,
    (f) => ({ name: f.name, brand: f.brand, category: f.category, notes: f.notes, values: foodValues(f), usage: usedBy.get(f.id) ?? 0, own: !fromVendor(f.notes) }),
  );
  const list = ranked.map(({ item: f }) => ({ f, used: usedBy.get(f.id) ?? 0, unsent: unsent.has(f.id) }));
  // Bei Sortierung nach Name und einer Suche: beste Treffer zuerst (1.304.0)
  if (sort === "name" && !isEmptyQuery(q)) return list;
  const by = {
    kcal: (r) => r.f.energy_kcal ?? -1,
    protein: (r) => r.f.protein_g ?? -1,
    carbs: (r) => r.f.carbs_g ?? -1,
    fat: (r) => r.f.fat_g ?? -1,
    used: (r) => r.used,
  }[sort];
  const byName = (a, b) => Number(Boolean(a.f.archived)) - Number(Boolean(b.f.archived)) || String(a.f.name).localeCompare(String(b.f.name), "de", { sensitivity: "base" });
  return list.sort(by ? (a, b) => by(b) - by(a) || byName(a, b) : byName);
}

// ------------------------------------------------------------------ Mengen und Nährwerte

/** Menge in g/ml aus Eingabe und Einheit ("base" oder "portion"). */
export function amountOf(food, text, unit) {
  const v = parseNum(text);
  if (v === null || Number.isNaN(v) || v <= 0) return null;
  if (unit === "portion") return food.portion_amount ? Math.round(v * food.portion_amount * 10) / 10 : null;
  return v;
}

export function nutrientsFor(food, amount) {
  const f = amount / 100;
  return {
    kcal: food.energy_kcal * f,
    protein: food.protein_g * f,
    carbs: food.carbs_g * f,
    fat: food.fat_g * f,
  };
}

export function sumNutrients(list) {
  return list.reduce(
    (s, n) => ({ kcal: s.kcal + n.kcal, protein: s.protein + n.protein, carbs: s.carbs + n.carbs, fat: s.fat + n.fat }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0 },
  );
}

export const describeNutrients = (n) =>
  `${Math.round(n.kcal)} kcal · E ${num(n.protein, 1)} g · KH ${num(n.carbs, 1)} g · F ${num(n.fat, 1)} g`;

// ------------------------------------------------------------------ Tagebuch

/**
 * Einträge in eine Mahlzeit eintragen. Gibt es am Handy schon eine Mahlzeit dieses Platzes am
 * Tag, kommen sie dazu; sonst wird eine Mahlzeit vom PC (aus dem Export) weiterverwendet oder eine
 * neue angelegt. `items` = [{ foodId, amount }] in g/ml.
 */
export function addToMeal(catalog, local, { date, mealType, items, time }, { uuid, now = new Date() }) {
  if (!items.length) throw new Error("Keine Lebensmittel zum Eintragen.");
  if (!validKey(mealType)) throw new Error("Unbekannte Mahlzeit.");
  for (const it of items) {
    if (!(it.amount > 0 && it.amount <= 10000)) throw new Error("Menge muss zwischen 0 und 10.000 g/ml liegen.");
  }
  if (time !== undefined && time !== null && time !== "" && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw new Error("Bitte eine gültige Uhrzeit eingeben (HH:MM).");
  const iso = now.toISOString();
  const meal = mealFor(catalog, local, date, mealType, { uuid, now, time });
  // Uhrzeit nur ergänzen, wenn die Mahlzeit noch keine hat (gespeicherte Uhrzeit bleibt)
  if (time && !meal.row.time) {
    meal.row.time = time;
    meal.row.updated_at = iso;
  }
  for (const it of items) {
    meal.items.push({
      id: uuid(),
      meal_id: meal.row.id,
      food_id: it.foodId,
      amount: Math.round(it.amount * 10) / 10,
      position: 1000 + meal.items.length,
      created_at: iso,
      updated_at: iso,
      ...dishColumns(it.dish),
      sent: false,
    });
  }
  meal.sent = false;
  return meal;
}

/**
 * Gericht eines Eintrags als Spalten (1.266.1, wie PC 1.0.330, Schema 106): `dish_key`, `dish_name`,
 * `dish_portions` – nur wenn gesetzt (ältere PC-Stände kennen die Spalten nicht).
 */
export function dishColumns(dish) {
  if (!dish || !dish.key || !String(dish.name ?? "").trim() || !(dish.portions > 0)) return {};
  return { dish_key: String(dish.key).slice(0, 40), dish_name: [...String(dish.name).trim()].slice(0, 80).join(""), dish_portions: Math.round(dish.portions * 1000) / 1000 };
}

/**
 * Mahlzeit am Handy für Tag und Platz (Schlüssel, siehe `parseMealKey`) finden oder anlegen.
 * `time`: Uhrzeit einer neuen Mahlzeit (`undefined` = jetzt, leer = ohne Uhrzeit).
 */
function mealFor(catalog, local, date, mealKey, { uuid, now, time }) {
  const { type, name } = parseMealKey(mealKey);
  const same = (t, n) => t === type && (n ?? null) === name;
  let meal = Object.values(local.meals).find((m) => m.row.date === date && same(m.row.meal_type, m.row.name));
  if (meal) return meal;
  const iso = now.toISOString();
  const pc = (catalog.nutrition?.meals ?? []).find((m) => m.date === date && same(m.meal_type, m.name));
  const row = pc
    ? { ...pc }
    : { id: uuid(), date, meal_type: type, time: time === undefined ? localTime(now) : time || null, notes: null, created_at: iso, updated_at: iso, name };
  // am Handy gelöschte PC-Mahlzeit (1.190.0): neu eingetragen gilt wieder – neuerer Stand als der Löschvermerk
  if (pc && local.mealDeletions?.[`meal:${pc.id}`]) {
    undoDeleted(local, [pc.id]);
    row.updated_at = iso;
    meal = { row, items: [], fromPc: true, rowChanged: true };
    local.meals[row.id] = meal;
    return meal;
  }
  meal = { row, items: [], fromPc: Boolean(pc) };
  local.meals[row.id] = meal;
  return meal;
}

/** Name des Behälters für die Zusätze zum Wasser (1.362.0, wie PC 1.0.436, Schema 124). */
export const ADDON_BOX_NAME = "Zusätze (Tee, Sirups)";
const isBox = (row) => Number(row?.water_addons ?? 0) === 1;

/**
 * Zusatz zum Wasser (Tee, Sirup …) in den Behälter des Tages schreiben – keine Mahlzeit mehr (1.362.0, wie PC
 * 1.0.436). Gibt es am Handy oder vom PC noch keinen Behälter, wird einer angelegt. Mit PC-Daten vor Schema 124
 * (der PC kennt das Kennzeichen noch nicht) entsteht stattdessen eine eigene Mahlzeit mit diesem Namen.
 * Ergebnis: der Behälter mit dem neuen Eintrag am Ende.
 */
export function addToAddonBox(catalog, local, { date, foodId, amount }, { uuid, now = new Date() }) {
  if (!(amount > 0 && amount <= 10000)) throw new Error("Menge muss zwischen 0 und 10.000 g/ml liegen.");
  const iso = now.toISOString();
  const flag = Number(catalog?.schemaVersion ?? 0) >= 124;
  const gone = new Set(deletedMealIds(local));
  let meal = Object.values(local.meals).find((m) => m.row.date === date && (isBox(m.row) || (!flag && m.row.meal_type === "other" && m.row.name === ADDON_BOX_NAME)));
  if (!meal) {
    const pc = (catalog?.nutrition?.meals ?? []).find((m) => m.date === date && isBox(m) && !gone.has(m.id));
    const row = pc
      ? { ...pc }
      : { id: uuid(), date, meal_type: "other", name: ADDON_BOX_NAME, time: null, notes: null, created_at: iso, updated_at: iso, ...(flag ? { water_addons: 1 } : {}) };
    meal = { row, items: [], fromPc: Boolean(pc) };
    local.meals[row.id] = meal;
  }
  meal.items.push({
    id: uuid(),
    meal_id: meal.row.id,
    food_id: foodId,
    amount: Math.round(amount * 10) / 10,
    position: 1000 + meal.items.length,
    created_at: iso,
    updated_at: iso,
    sent: false,
  });
  meal.sent = false;
  return meal;
}

/** Uhrzeit der vorhandenen Mahlzeit eines Platzes (am Handy oder vom PC), sonst null (1.47.0). */
export function mealTimeFor(catalog, local, date, mealKey) {
  const { type, name } = parseMealKey(mealKey);
  const same = (t, n) => t === type && (n ?? null) === name;
  const own = Object.values(local.meals).find((m) => m.row.date === date && same(m.row.meal_type, m.row.name));
  if (own) return own.row.time || null;
  const pc = (catalog.nutrition?.meals ?? []).find((m) => m.date === date && same(m.meal_type, m.name));
  return pc?.time || null;
}

/** Mahlzeit eines Tages (Standardart, ohne eigenen Namen) holen oder leer anlegen; gibt ihre ID zurück (1.26.0). */
export function ensureMeal(catalog, local, date, mealType, opts) {
  if (!validKey(mealType)) throw new Error("Unbekannte Mahlzeit.");
  return mealFor(catalog, local, date, mealType, { uuid: opts.uuid, now: opts.now ?? new Date() }).row.id;
}

/**
 * Noch nicht gesendete Einträge (1.2.2): alle Tage, neueste zuerst, je Mahlzeit in der Reihenfolge
 * des Tages. Rückgabe [{ date, meals: [{ meal, items: [{ ...item, food, n }], total }] }].
 */
export function unsentDays(catalog, local) {
  const foods = allFoods(catalog, local);
  const order = MEAL_TYPES.map((m) => m.value);
  const byDate = new Map();
  for (const m of Object.values(local.meals)) {
    const items = m.items
      .filter((i) => !i.sent)
      .map((it) => {
        const food = foods.get(it.food_id);
        return { ...it, food, n: food ? nutrientsFor(food, it.amount) : null };
      });
    if (!items.length) continue;
    if (!byDate.has(m.row.date)) byDate.set(m.row.date, []);
    byDate.get(m.row.date).push({ meal: m, items, total: sumNutrients(items.filter((i) => i.n).map((i) => i.n)) });
  }
  return [...byDate.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([date, meals]) => ({ date, meals: meals.sort((a, b) => order.indexOf(a.meal.row.meal_type) - order.indexOf(b.meal.row.meal_type)) }));
}

/**
 * Eintrag ändern (1.2.2, seit 1.193.0 auch gesendete): Menge in g/ml, Tag und Mahlzeit. Bei anderem Tag
 * oder anderer Mahlzeit wandert der Eintrag (gleiche ID) in die passende Mahlzeit; eine leer
 * gewordene, nie gesendete Mahlzeit entfällt.
 */
export function updateItem(catalog, local, mealId, itemId, { amount, date, mealType }, { uuid, now = new Date() }) {
  const meal = local.meals[mealId];
  const item = meal?.items.find((i) => i.id === itemId);
  if (!item) throw new Error("Der Eintrag ist nicht mehr vorhanden.");
  // seit 1.193.0 auch schon gesendete Einträge: neuer Stand geht wieder an den PC (der neuere gewinnt)
  item.sent = false;
  const a = amount === undefined ? item.amount : amount;
  if (!(a > 0 && a <= 10000)) throw new Error("Menge muss zwischen 0 und 10.000 g/ml liegen.");
  const d = date ?? meal.row.date;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || Number.isNaN(new Date(`${d}T12:00:00`).getTime())) throw new Error("Bitte ein gültiges Datum wählen.");
  const t = mealType ?? mealKeyOf(meal.row);
  if (!validKey(t)) throw new Error("Unbekannte Mahlzeit.");
  const iso = now.toISOString();
  item.amount = Math.round(a * 10) / 10;
  item.updated_at = iso;
  if (d === meal.row.date && t === mealKeyOf(meal.row)) {
    meal.sent = false;
    return meal;
  }
  meal.items = meal.items.filter((i) => i.id !== itemId);
  if (!meal.items.length && !meal.rowChanged) delete local.meals[mealId];
  const target = mealFor(catalog, local, d, t, { uuid, now });
  item.meal_id = target.row.id;
  item.position = 1000 + target.items.length;
  target.items.push(item);
  target.sent = false;
  return target;
}

/**
 * Menge eines Eintrags direkt in der Liste ändern (1.209.0, Wunsch „Meals am Handy bearbeiten“):
 * am Handy eingetragene wie schon gesendete; ein Eintrag vom PC wird als neuerer Stand übernommen
 * (Kopie mit gleicher ID in der Handy-Mahlzeit) und geht beim nächsten Senden an den PC – der neuere
 * Stand gewinnt dort.
 */
export function setItemAmount(catalog, local, itemId, amount, now = new Date()) {
  if (!(amount > 0 && amount <= 10000)) throw new Error("Menge muss zwischen 0 und 10.000 g/ml liegen.");
  const iso = now.toISOString();
  const a = Math.round(amount * 10) / 10;
  const own = Object.values(local.meals).find((m) => m.items.some((i) => i.id === itemId));
  if (own) {
    const item = own.items.find((i) => i.id === itemId);
    item.amount = a;
    item.updated_at = iso;
    item.sent = false;
    own.sent = false;
    return own;
  }
  const pcItem = (catalog?.pc?.meal_item ?? []).find((i) => i.id === itemId);
  if (!pcItem) throw new Error("Der Eintrag ist nicht mehr vorhanden.");
  let meal = local.meals[pcItem.meal_id];
  if (!meal) {
    const pcMeal = [...(catalog?.pc?.meal ?? []), ...(catalog?.nutrition?.meals ?? [])].find((m) => m.id === pcItem.meal_id);
    if (!pcMeal) throw new Error("Die Mahlzeit gibt es nicht mehr.");
    meal = { row: { ...pcMeal }, items: [], fromPc: true };
    local.meals[pcMeal.id] = meal;
  }
  meal.items.push({ ...pcItem, amount: a, updated_at: iso, sent: false });
  meal.sent = false;
  return meal;
}

/** Am Handy angelegtes oder geändertes Lebensmittel verwerfen (nur ungesendet, nicht in Gebrauch). */
export function discardFood(local, foodId) {
  const f = local.foods[foodId];
  if (!f) return;
  if (f.sent) throw new Error("Das Lebensmittel ist schon am PC – dort bearbeiten.");
  const used =
    Object.values(local.meals).some((m) => m.items.some((i) => i.food_id === foodId)) ||
    Object.values(local.recipes).some((r) => r.items.some((i) => i.food_id === foodId)) ||
    local.dish.items.some((i) => i.foodId === foodId);
  if (used) throw new Error("Das Lebensmittel wird noch in Einträgen, Rezepten oder im Gericht verwendet.");
  delete local.foods[foodId];
  for (const [code, b] of Object.entries(local.barcodes)) if (b.foodId === foodId && !b.sent) delete local.barcodes[code];
}

/**
 * Noch nicht gesendetes Rezept bzw. Strichcode verwerfen. Bei einem geänderten Gericht vom PC gilt
 * danach wieder der Stand vom PC; eine Löschung am Handy wird zurückgenommen (1.147.0).
 */
export function discardRecipe(local, id) {
  if (local.recipes[id] && !local.recipes[id].sent) delete local.recipes[id];
  if (local.recipesDeleted?.[id] && !local.recipesDeleted[id].sent) delete local.recipesDeleted[id];
}
export function discardBarcode(local, code) {
  if (local.barcodes[code] && !local.barcodes[code].sent) delete local.barcodes[code];
}

/**
 * Alles noch nicht Gesendete der Ernährung verwerfen (1.94.0, Offene Daten → Rubrik wischen):
 * Einträge, Rezepte, Strichcodes und eigene Lebensmittel, soweit sie nicht mehr verwendet werden.
 * Rückgabe: Zahl der verworfenen Teile.
 */
export function discardUnsentFood(local) {
  let n = 0;
  for (const [id, m] of Object.entries(local.meals)) {
    const before = m.items.length;
    m.items = m.items.filter((i) => i.sent);
    n += before - m.items.length;
    if (!m.items.length) delete local.meals[id];
  }
  for (const [id, r] of Object.entries(local.recipes)) if (!r.sent) (delete local.recipes[id], n++);
  for (const [id, d] of Object.entries(local.recipesDeleted ?? {})) if (!d.sent) (delete local.recipesDeleted[id], n++);
  for (const [code, c] of Object.entries(local.barcodes)) if (!c.sent) (delete local.barcodes[code], n++);
  for (const [id, f] of Object.entries(local.foods)) {
    if (f.sent || f.pkg) continue;
    try {
      discardFood(local, id);
      n++;
    } catch {
      // noch im Gericht verwendet – bleibt
    }
  }
  return n;
}

/**
 * Eintrag entfernen (seit 1.190.0 auch, wenn er schon am PC ist – Wunsch des Nutzers 29.11.2026:
 * „immer zu löschen, der letzte Stand zählt“). Noch nicht gesendet: verschwindet einfach. Schon
 * gesendet: verschwindet am Handy und geht als Löschvermerk an den PC; der PC löscht ihn, wenn er
 * ihn seitdem nicht geändert hat (`import::sync`, neuerer Stand gewinnt).
 */
export function removeItem(local, mealId, itemId, now = new Date()) {
  const meal = local.meals[mealId];
  if (!meal) return;
  const item = meal.items.find((i) => i.id === itemId);
  if (!item) return;
  if (item.sent || meal.fromPc) markDeleted(local, "meal_item", itemId, now);
  meal.items = meal.items.filter((i) => i.id !== itemId);
  // eine am Handy verschobene Mahlzeit bleibt (ihre Uhrzeit)
  if (!meal.items.length && !meal.rowChanged) delete local.meals[mealId];
}

// ------------------------------------------------------------------ Löschen vom PC (1.190.0)

/** Löschvermerk merken: `local.mealDeletions["meal_item:<id>"] = { table, id, at, sent }`. */
function markDeleted(local, table, id, now = new Date()) {
  if (!local.mealDeletions) local.mealDeletions = {};
  local.mealDeletions[`${table}:${id}`] = { table, id, at: now.toISOString(), sent: false };
}

/** IDs gelöschter Mahlzeiten und Einträge (für die Ansichten: am Handy sofort ausgeblendet). */
export function deletedMealIds(local) {
  return Object.values(local?.mealDeletions ?? {}).map((d) => d.id);
}

/** Löschvermerk zurücknehmen („Rückgängig“ oder neu eingetragen). */
export function undoDeleted(local, ids) {
  for (const id of ids) {
    delete local.mealDeletions?.[`meal_item:${id}`];
    delete local.mealDeletions?.[`meal:${id}`];
  }
}

/**
 * Mahlzeit bzw. einzelne Einträge löschen, egal ob am Handy, schon gesendet oder vom PC.
 * `itemIds`: Einträge (meal_item) des Tages; eine Mahlzeit ohne verbliebene Einträge wird ebenfalls
 * gelöscht (Löschvermerk, wenn der PC sie kennt). Ergebnis: Anzahl gelöschter Einträge.
 */
export function deleteMealItems(catalog, local, itemIds, now = new Date()) {
  const pcItems = new Map((catalog?.pc?.meal_item ?? []).map((i) => [i.id, i]));
  const pcMeals = new Set([...(catalog?.pc?.meal ?? []), ...(catalog?.nutrition?.meals ?? [])].map((m) => m.id));
  const gone = new Set(deletedMealIds(local));
  const touched = new Set();
  // vorher merken: removeItem entfernt eine leer gewordene Handy-Mahlzeit sofort
  const sentMeals = new Set(Object.values(local.meals).filter((m) => m.sent || m.fromPc).map((m) => m.row.id));
  let n = 0;
  for (const id of itemIds) {
    if (gone.has(id)) continue;
    const own = Object.values(local.meals).find((m) => m.items.some((i) => i.id === id));
    const pc = pcItems.get(id);
    if (!own && !pc) continue;
    if (own) {
      touched.add(own.row.id);
      removeItem(local, own.row.id, id, now);
    }
    if (pc) {
      touched.add(pc.meal_id);
      markDeleted(local, "meal_item", id, now);
    }
    n++;
  }
  // leer gewordene Mahlzeiten: am PC ebenfalls löschen (die verbliebenen Einträge zählen am Handy und am PC)
  const nowGone = new Set(deletedMealIds(local));
  for (const mealId of touched) {
    const left = [...pcItems.values()].some((i) => i.meal_id === mealId && !nowGone.has(i.id)) || (local.meals[mealId]?.items.length ?? 0) > 0;
    if (left) continue;
    if (pcMeals.has(mealId) || sentMeals.has(mealId)) markDeleted(local, "meal", mealId, now);
    delete local.meals[mealId];
  }
  return n;
}

/**
 * Ganze Mahlzeit löschen (Handy 1.192.1) – über ihre ID, mit allen Einträgen (auch solchen, deren Lebensmittel
 * am Handy unbekannt ist) und auch ohne Einträge (nur Fasttracking-Werte). Ist sie am PC oder schon gesendet,
 * merkt sich das Handy die Löschung (der PC löscht ihre Einträge und Werte mit). Liefert true, wenn etwas weg ist.
 */
export function deleteMeal(catalog, local, mealId, now = new Date()) {
  if (!mealId) return false;
  const pcMeals = new Set([...(catalog?.pc?.meal ?? []), ...(catalog?.nutrition?.meals ?? [])].map((m) => m.id));
  const own = local.meals[mealId];
  const sent = Boolean(own && (own.sent || own.fromPc));
  if (deletedMealIds(local).includes(mealId) || (!own && !pcMeals.has(mealId))) return false;
  const itemIds = [...(catalog?.pc?.meal_item ?? []).filter((i) => i.meal_id === mealId).map((i) => i.id), ...(own?.items ?? []).map((i) => i.id)];
  deleteMealItems(catalog, local, [...new Set(itemIds)], now);
  if (pcMeals.has(mealId) || sent) markDeleted(local, "meal", mealId, now);
  delete local.meals[mealId];
  return true;
}

/** Mahlzeiten eines Tages am Handy mit Einträgen und Summen. */
export function dayOverview(catalog, local, date) {
  const foods = allFoods(catalog, local);
  const order = MEAL_TYPES.map((m) => m.value);
  return Object.values(local.meals)
    .filter((m) => m.row.date === date)
    .sort((a, b) => order.indexOf(a.row.meal_type) - order.indexOf(b.row.meal_type))
    .map((m) => {
      const items = m.items.map((it) => {
        const food = foods.get(it.food_id);
        return { ...it, food, n: food ? nutrientsFor(food, it.amount) : null };
      });
      return { meal: m, items, total: sumNutrients(items.filter((i) => i.n).map((i) => i.n)) };
    });
}

// ------------------------------------------------------------------ Gerichte

/** Freier Rezeptname wie am PC: „Name“, sonst „Name (2)“ … */
export function freeRecipeName(catalog, local, name, ownId = null) {
  const taken = new Set([
    ...(catalog.nutrition?.recipeNames ?? []).map(norm),
    ...Object.values(local.recipes).filter((r) => r.row.id !== ownId).map((r) => norm(r.row.name)),
  ]);
  if (!taken.has(norm(name))) return name;
  for (let i = 2; ; i++) {
    const candidate = `${name} (${i})`;
    if (!taken.has(norm(candidate))) return candidate;
  }
}

/** Gericht → Mengen in g/ml je Zutat; Fehler je Zeile. */
export function dishAmounts(catalog, local, dish) {
  const foods = allFoods(catalog, local);
  const errors = {};
  const items = dish.items.map((it, i) => {
    const food = foods.get(it.foodId);
    const amount = food ? amountOf(food, it.amount, it.unit) : null;
    if (!food) errors[i] = "Lebensmittel fehlt.";
    else if (amount === null) errors[i] = "Bitte eine Menge eingeben.";
    return { food, amount };
  });
  return { items, errors };
}

export function dishTotal(catalog, local, dish) {
  const { items } = dishAmounts(catalog, local, dish);
  return sumNutrients(items.filter((i) => i.food && i.amount).map((i) => nutrientsFor(i.food, i.amount)));
}

/** Gericht als Vorlage (1 Portion) oder Rezept (mehrere Portionen) speichern. */
export function saveDishAsRecipe(catalog, local, dish, { uuid, now = new Date() }) {
  const name = dish.name.trim();
  if (!name) throw new Error("Bitte dem Gericht einen Namen geben.");
  if (name.length > 80) throw new Error("Der Name darf höchstens 80 Zeichen haben.");
  const servings = parseNum(dish.servings);
  if (!(servings > 0 && servings <= 100)) throw new Error("Portionen: bitte eine Zahl von 0 bis 100.");
  const { items, errors } = dishAmounts(catalog, local, dish);
  // Supplemente im Gericht (1.125.0, PC-Schema 75): [{ supplementId, amount }]
  const supps = (dish.supplements ?? []).filter((x) => x.supplementId);
  if (!items.length && !supps.length) throw new Error("Das Gericht hat noch keine Zutaten.");
  if (Object.keys(errors).length) throw new Error("Bitte bei allen Zutaten eine Menge eingeben.");
  if (items.some((i) => i.amount > 20000)) throw new Error("Eine Zutat hat mehr als 20 kg.");
  if (supps.some((x) => !(x.amount > 0 && x.amount <= 100000))) throw new Error("Bitte bei allen Supplementen eine Menge eingeben.");
  const iso = now.toISOString();
  const id = uuid();
  const row = {
    id,
    name: freeRecipeName(catalog, local, name),
    kind: servings === 1 ? "meal" : "recipe",
    servings,
    notes: null,
    archived: 0,
    created_at: iso,
    updated_at: iso,
  };
  local.recipes[id] = {
    row,
    items: items.map((it, position) => ({
      id: uuid(),
      recipe_id: id,
      food_id: it.food.id,
      amount: Math.round(it.amount * 10) / 10,
      position,
      created_at: iso,
      updated_at: iso,
    })),
    supplements: supps.map((x, position) => ({
      id: uuid(),
      recipe_id: id,
      supplement_id: x.supplementId,
      amount: Math.round(x.amount * 1000) / 1000,
      position,
      created_at: iso,
      updated_at: iso,
    })),
    sent: false,
  };
  return row;
}

/**
 * Ausgewählte Lebensmittel einer Mahlzeit als Gericht speichern (1.19.0): Vorlage mit genau diesen
 * Mengen (1 Portion), wie „Als Vorlage speichern“ am PC. `items` = [{ foodId, amount }] in g/ml.
 */
export function saveItemsAsDish(catalog, local, name, items, opts) {
  if (!items.length) throw new Error("Bitte mindestens ein Lebensmittel auswählen.");
  const dish = { name: String(name ?? ""), servings: "1", items: items.map((i) => ({ foodId: i.foodId, amount: String(Math.round(i.amount * 10) / 10), unit: "base" })) };
  return saveDishAsRecipe(catalog, local, dish, opts);
}

/**
 * Ausgewählte Lebensmittel in eine Mahlzeit eines frei wählbaren Tages kopieren (1.19.0) – neue
 * Einträge mit denselben Mengen; vorhandene Einträge der Zielmahlzeit bleiben.
 */
export function copyItemsTo(catalog, local, { date, mealType, items }, opts) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date ?? "")) || Number.isNaN(new Date(`${date}T12:00:00`).getTime())) throw new Error("Bitte ein gültiges Datum wählen.");
  if (!MEAL_TYPES.some((m) => m.value === mealType)) throw new Error("Bitte eine Mahlzeit wählen.");
  if (!items.length) throw new Error("Bitte mindestens ein Lebensmittel auswählen.");
  return addToMeal(catalog, local, { date, mealType, items: items.map((i) => ({ foodId: i.foodId, amount: i.amount })) }, opts);
}

/** Gegessene Portionen eines Gerichts als Einträge (Mengen anteilig). */
export function dishPortionItems(catalog, local, dish, eatenText) {
  const servings = parseNum(dish.servings);
  const eaten = parseNum(eatenText);
  if (!(servings > 0)) throw new Error("Portionen: bitte eine Zahl größer als 0.");
  if (!(eaten > 0)) throw new Error("Gegessene Portionen: bitte eine Zahl größer als 0.");
  const { items, errors } = dishAmounts(catalog, local, dish);
  if (!items.length) throw new Error("Das Gericht hat noch keine Zutaten.");
  if (Object.keys(errors).length) throw new Error("Bitte bei allen Zutaten eine Menge eingeben.");
  return items.map((it) => ({ foodId: it.food.id, amount: (it.amount * eaten) / servings }));
}

// ------------------------------------------------------------------ An den PC

/** Anzahl noch nicht gesendeter Einträge (Lebensmittel, Strichcodes, Mahlzeiten, Rezepte). */
export function unsentCount(local) {
  return (
    Object.values(local.planned ?? {}).filter((p) => !p.sent).length +
    Object.values(local.plannedDeleted ?? {}).filter((d) => !d.sent).length +
    Object.values(local.foods).filter((f) => !f.sent && !f.pkg).length +
    Object.values(local.barcodes).filter((b) => !b.sent).length +
    Object.values(local.meals).reduce((n, m) => n + m.items.filter((i) => !i.sent).length, 0) +
    Object.values(local.meals).filter((m) => m.rowChanged && !m.sent && m.items.every((i) => i.sent)).length +
    Object.values(local.recipes).filter((r) => !r.sent).length +
    Object.values(local.recipesDeleted ?? {}).filter((d) => !d.sent).length +
    Object.values(local.mealDeletions ?? {}).filter((d) => !d.sent).length
  );
}

const clean = ({ sent: _sent, ...row }) => row;

/**
 * Tabellen für die Rückgabedatei. `all` = auch schon gesendete. Mitgeschickt wird jedes
 * Lebensmittel, auf das ein Eintrag verweist, damit die Desktop-App die Datei vollständig prüfen
 * kann (unverändert aus dem Export ändert es am PC nichts).
 */
export function nutritionTables(catalog, local, { all = false } = {}) {
  const foods = allFoods(catalog, local);
  const out = { food: new Map(), meal: [], meal_item: [], recipe: [], recipe_item: [], recipe_supplement: [], settings: [], planned_meal: [], planned_meal_item: [], deleted_record: [] };
  // archivierte Lebensmittel vom PC (in Mahlzeiten und Gerichten, 1.147.0) gehen mit, damit die Datei vollständig ist
  const archived = new Map((catalog.pc?.archived_food ?? []).map((f) => [f.id, f]));
  const needFood = (id) => {
    const f = foods.get(id) ?? archived.get(id);
    if (!f) throw new Error("Ein Lebensmittel fehlt. Bitte neue Daten vom PC laden.");
    out.food.set(id, f);
  };
  for (const f of Object.values(local.foods)) if (all || !f.sent) out.food.set(f.row.id, f.row);
  for (const [code, b] of Object.entries(local.barcodes)) {
    if (!all && b.sent) continue;
    needFood(b.foodId);
    out.settings.push({ key: BARCODE_PREFIX + code, value: b.foodId, updated_at: b.updatedAt });
  }
  for (const m of Object.values(local.meals)) {
    const items = m.items.filter((i) => all || !i.sent);
    // geänderte Uhrzeit (1.130.0): die Mahlzeit auch ohne neue Lebensmittel senden
    const rowOnly = Boolean(m.rowChanged) && (all || !m.sent);
    if (!items.length && !rowOnly) continue;
    out.meal.push({ ...m.row });
    for (const it of items) {
      needFood(it.food_id);
      out.meal_item.push(clean(it));
    }
  }
  for (const r of Object.values(local.recipes)) {
    if (!all && r.sent) continue;
    out.recipe.push({ ...r.row });
    for (const it of r.items) {
      needFood(it.food_id);
      out.recipe_item.push({ ...it });
    }
    for (const it of r.supplements ?? []) out.recipe_supplement.push({ ...it });
  }
  // Vorlagen & Rezepte am Handy bearbeitet bzw. gelöscht (1.147.0): Löschvermerke für entfernte
  // Zutaten/Supplemente und gelöschte Gerichte
  out.deleted_record.push(...RC.recipeDeletions(local, { all }));
  // Geplante Mahlzeiten (1.100.0, Schema 74): die ganze Mahlzeit mit allen Lebensmitteln; am PC
  // entfallene Lebensmittel löscht der Abgleich über die Löschvermerke der Einträge
  for (const p of Object.values(local.planned ?? {})) {
    if (!all && p.sent) continue;
    out.planned_meal.push({ ...p.row });
    for (const it of p.items) {
      needFood(it.food_id);
      out.planned_meal_item.push({ ...it });
    }
    for (const [id, at] of Object.entries(p.removedItems ?? {})) {
      out.deleted_record.push({ id: `planned_meal_item:${id}`, table_name: "planned_meal_item", record_id: id, deleted_at: at });
    }
  }
  for (const [id, d] of Object.entries(local.plannedDeleted ?? {})) {
    if (!all && d.sent) continue;
    out.deleted_record.push({ id: `planned_meal:${id}`, table_name: "planned_meal", record_id: id, deleted_at: d.at });
  }
  // Gelöschte Mahlzeiten und Einträge (1.190.0): auch solche, die schon am PC sind
  for (const d of Object.values(local.mealDeletions ?? {})) {
    if (!all && d.sent) continue;
    out.deleted_record.push({ id: `${d.table}:${d.id}`, table_name: d.table, record_id: d.id, deleted_at: d.at });
  }
  const tables = {};
  for (const [name, val] of Object.entries(out)) {
    const list = Array.isArray(val) ? val : [...val.values()];
    if (list.length) tables[name] = list;
  }
  return tables;
}

/** Nach dem Senden: alles als übertragen markieren. */
export function markNutritionSent(local) {
  for (const f of Object.values(local.foods)) f.sent = true;
  for (const b of Object.values(local.barcodes)) b.sent = true;
  for (const m of Object.values(local.meals)) {
    m.sent = true;
    for (const i of m.items) i.sent = true;
  }
  for (const r of Object.values(local.recipes)) r.sent = true;
  for (const d of Object.values(local.recipesDeleted ?? {})) d.sent = true;
  for (const p of Object.values(local.planned ?? {})) p.sent = true;
  for (const d of Object.values(local.plannedDeleted ?? {})) d.sent = true;
  for (const d of Object.values(local.mealDeletions ?? {})) d.sent = true;
}

/**
 * Aufräumen nach dem Laden neuer Daten vom PC: übertragene Mahlzeiten älter als 14 Tage und
 * übertragene Lebensmittel/Strichcodes, die der PC jetzt selbst mitbringt, entfernen.
 */
const sameRow = (row, pc) => Boolean(pc) && Object.entries(row).every(([k, v]) => k in pc && (pc[k] ?? null) === (v ?? null));

export function pruneLocal(catalog, local, today = localDate()) {
  const pcFoods = new Map((catalog.nutrition?.foods ?? []).map((f) => [f.id, f]));
  const pcCodes = catalog.nutrition?.barcodes ?? {};
  const limit = localDate(new Date(new Date(`${today}T12:00:00`).getTime() - 14 * 86400000));
  const pcMeals = new Map((catalog.nutrition?.meals ?? []).map((m) => [m.id, m]));
  for (const [id, m] of Object.entries(local.meals)) {
    const unsentTime = m.rowChanged && !m.sent;
    if (m.row.date < limit && m.items.every((i) => i.sent) && !unsentTime) {
      delete local.meals[id];
      continue;
    }
    // verschobene Uhrzeit (1.130.0): sobald der PC sie (oder Neueres) mitbringt, gilt seine Zeile
    const pc = pcMeals.get(id);
    // Grundsatz 12.12.2026: auch eine nicht übertragene Änderung weicht einem echt neueren PC-Stand
    if (m.rowChanged && pc && localYields(m.sent, pc, m.row.updated_at)) {
      if (!m.items.length) delete local.meals[id];
      else {
        m.row = { ...pc };
        delete m.rowChanged;
      }
    }
  }
  for (const [id, f] of Object.entries(local.foods)) {
    const pc = pcFoods.get(id);
    // 1.395.0: auch nicht übertragene, wenn der PC genau dieselbe Zeile hat (Herstellerpakete, die beide Seiten
    // installiert haben) – sonst gingen fast 20.000 Lebensmittel mit jeder Datei an den PC
    if (localYields(f.sent, pc, f.row.updated_at) || sameRow(f.row, pc)) delete local.foods[id];
  }
  for (const [code, b] of Object.entries(local.barcodes)) {
    if (b.sent && pcCodes[code] === b.foodId) delete local.barcodes[code];
  }
  // Gerichte (1.147.0): gleiche ID mindestens so neu am PC, sonst wie bisher über den Namen
  RC.pruneRecipes(catalog, local);
  // Geplante Mahlzeiten: Übertragenes, das der PC (mindestens so neu) hat bzw. gelöscht hat, entfällt
  const pcPlanned = new Map((catalog.pc?.planned_meal ?? []).map((r) => [r.id, r]));
  for (const [id, p] of Object.entries(local.planned ?? {})) {
    const pc = pcPlanned.get(id);
    if ((p.sent && !pc) || localYields(p.sent, pc, p.row.updated_at)) delete local.planned[id];
  }
  for (const [id, d] of Object.entries(local.plannedDeleted ?? {})) if (deletionYields(d, pcPlanned.get(id))) delete local.plannedDeleted[id];
  // Löschvermerke (1.190.0): erledigt, sobald der PC den Eintrag nicht mehr mitbringt
  const pcHas = { meal: new Map((catalog.pc?.meal ?? []).map((r) => [r.id, r])), meal_item: new Map((catalog.pc?.meal_item ?? []).map((r) => [r.id, r])) };
  // Grundsatz 12.12.2026: am PC später geändert → die Änderung gewinnt gegen den Löschvermerk
  for (const [key, d] of Object.entries(local.mealDeletions ?? {})) if (deletionYields(d, pcHas[d.table]?.get(d.id))) delete local.mealDeletions[key];
  return local;
}

// ------------------------------------------------------------------ Geplante Mahlzeiten (1.100.0)
// Wie `repo/planned_meal.rs` am PC: im Tagesverlauf zu einer späteren Uhrzeit geplant, zählt nicht
// zu den gegessenen Nährwerten. „Gegessen“ trägt die Lebensmittel in die Mahlzeit ein.

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Geplante Mahlzeiten eines Tages (vom PC und vom Handy), nach Uhrzeit, mit Nährwerten. */
export function plannedOn(catalog, local, date) {
  const foods = allFoods(catalog, local);
  for (const f of catalog.pc?.archived_food ?? []) if (!foods.has(f.id)) foods.set(f.id, f);
  const gone = local.plannedDeleted ?? {};
  const mine = local.planned ?? {};
  const pcItems = new Map();
  for (const it of catalog.pc?.planned_meal_item ?? []) {
    if (!pcItems.has(it.planned_meal_id)) pcItems.set(it.planned_meal_id, []);
    pcItems.get(it.planned_meal_id).push(it);
  }
  const list = [];
  for (const r of catalog.pc?.planned_meal ?? []) {
    if (r.date !== date || gone[r.id] || mine[r.id]) continue;
    list.push({ row: r, items: pcItems.get(r.id) ?? [], phone: false });
  }
  for (const p of Object.values(mine)) if (p.row.date === date) list.push({ row: p.row, items: p.items, phone: true });
  return list
    .map(({ row, items, phone }) => {
      const its = [...items]
        .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
        .flatMap((it) => {
          const f = foods.get(it.food_id);
          if (!f) return [];
          const n = nutrientsFor(f, it.amount);
          return [{ id: it.id, foodId: it.food_id, foodName: f.name, basisUnit: f.basis_unit ?? "g", amount: it.amount, energyKcal: n.kcal, proteinG: n.protein, carbsG: n.carbs, fatG: n.fat, dish: it.dish_key ? { key: it.dish_key, name: it.dish_name, portions: Number(it.dish_portions) } : null }];
        });
      const sum = (k) => its.reduce((s, i) => s + i[k], 0);
      return {
        id: row.id,
        date: row.date,
        mealType: row.meal_type,
        name: row.name ?? null,
        key: mealKeyOf(row),
        time: row.time,
        notes: row.notes ?? null,
        items: its,
        energyKcal: sum("energyKcal"),
        proteinG: sum("proteinG"),
        carbsG: sum("carbsG"),
        fatG: sum("fatG"),
        phone,
      };
    })
    .sort((a, b) => String(a.time).localeCompare(String(b.time)));
}

/** Aktuellen Stand einer geplanten Mahlzeit als Handy-Eintrag holen (vom PC übernehmen). */
function plannedEntry(catalog, local, id) {
  local.planned ??= {};
  if (local.planned[id]) return local.planned[id];
  const row = (catalog.pc?.planned_meal ?? []).find((r) => r.id === id);
  if (!row || local.plannedDeleted?.[id]) return null;
  const items = (catalog.pc?.planned_meal_item ?? []).filter((it) => it.planned_meal_id === id).map((it) => ({ ...it }));
  local.planned[id] = { row: { ...row }, items, sent: false, removedItems: {} };
  return local.planned[id];
}

/**
 * Speichern: neue geplante Mahlzeit oder Lebensmittel ergänzen. `input` = { id?, date, mealKey,
 * time, items: [{ foodId, amount }] } (Mengen in g/ml).
 */
export function savePlanned(catalog, local, input, { uuid, now = new Date() }) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date ?? "")) throw new Error("Bitte einen gültigen Tag angeben.");
  if (!validKey(input.mealKey)) throw new Error("Unbekannte Mahlzeit.");
  const time = String(input.time ?? "").trim();
  if (!TIME_RE.test(time)) throw new Error("Bitte eine Uhrzeit für die geplante Mahlzeit angeben (HH:MM).");
  const items = input.items ?? [];
  for (const it of items) {
    if (!(it.amount >= 0.1 && it.amount <= 10000)) throw new Error("Menge muss zwischen 0,1 und 10.000 g/ml liegen.");
  }
  const iso = now.toISOString();
  const { type, name } = parseMealKey(input.mealKey);
  let p = input.id ? plannedEntry(catalog, local, input.id) : null;
  if (!p) {
    if (!items.length) throw new Error("Bitte mindestens ein Lebensmittel für die geplante Mahlzeit wählen.");
    const id = input.id ?? uuid();
    p = { row: { id, date: input.date, meal_type: type, name, time, notes: null, created_at: iso, updated_at: iso }, items: [], sent: false, removedItems: {} };
    local.planned ??= {};
    local.planned[id] = p;
  }
  p.row = { ...p.row, date: input.date, meal_type: type, name, time, updated_at: iso };
  for (const it of items) {
    p.items.push({ id: uuid(), planned_meal_id: p.row.id, food_id: it.foodId, amount: Math.round(it.amount * 10) / 10, position: p.items.length, created_at: iso, updated_at: iso, ...dishColumns(it.dish) });
  }
  p.sent = false;
  return p;
}

/** Ein Lebensmittel aus einer geplanten Mahlzeit entfernen (die letzte bleibt; dann ganz löschen). */
export function removePlannedItem(catalog, local, id, itemId, now = new Date()) {
  const p = plannedEntry(catalog, local, id);
  if (!p) return;
  if (p.items.length <= 1) return deletePlanned(catalog, local, id, now);
  p.items = p.items.filter((it) => it.id !== itemId);
  p.removedItems = { ...(p.removedItems ?? {}), [itemId]: now.toISOString() };
  p.row = { ...p.row, updated_at: now.toISOString() };
  p.sent = false;
}

/**
 * Uhrzeit einer gegessenen Mahlzeit ändern (Tagesverlauf: gedrückt halten und ziehen, 1.130.0).
 * Mahlzeiten vom PC bekommen dafür einen eigenen Eintrag am Handy; gesendet wird die Mahlzeit
 * selbst (neuere Änderung gewinnt am PC), auch ohne neue Lebensmittel.
 */
export function setMealTime(catalog, local, mealId, time, now = new Date()) {
  if (!TIME_RE.test(String(time ?? ""))) throw new Error("Bitte eine gültige Uhrzeit eingeben (HH:MM).");
  let meal = local.meals[mealId];
  if (!meal) {
    const pc = (catalog.nutrition?.meals ?? []).find((m) => m.id === mealId);
    if (!pc) throw new Error("Die Mahlzeit gibt es nicht mehr.");
    meal = { row: { ...pc }, items: [], fromPc: true };
    local.meals[mealId] = meal;
  }
  meal.row = { ...meal.row, time, updated_at: now.toISOString() };
  meal.rowChanged = true;
  meal.sent = false;
  return meal;
}

/** Verschieben im Tagesverlauf. */
export function movePlanned(catalog, local, id, time, now = new Date()) {
  if (!TIME_RE.test(String(time ?? ""))) throw new Error("Bitte eine gültige Uhrzeit eingeben (HH:MM).");
  const p = plannedEntry(catalog, local, id);
  if (!p) throw new Error("Die geplante Mahlzeit gibt es nicht mehr.");
  p.row = { ...p.row, time, updated_at: now.toISOString() };
  p.sent = false;
}

/** Löschen; vom PC oder schon gesendet → Löschvermerk. */
export function deletePlanned(catalog, local, id, now = new Date()) {
  const own = local.planned?.[id];
  if (own) delete local.planned[id];
  const onPc = (catalog.pc?.planned_meal ?? []).some((r) => r.id === id);
  if (onPc || own?.sent) {
    local.plannedDeleted ??= {};
    local.plannedDeleted[id] = { at: now.toISOString(), sent: false };
  }
}

/** Als gegessen bestätigen: Lebensmittel in die Mahlzeit eintragen, Plan löschen. */
export function confirmPlanned(catalog, local, id, { time = null, uuid, now = new Date() }) {
  const plan = plannedOn(catalog, local, plannedEntry(catalog, local, id)?.row.date ?? "").find((p) => p.id === id);
  if (!plan) throw new Error("Die geplante Mahlzeit gibt es nicht mehr.");
  const meal = addToMeal(catalog, local, { date: plan.date, mealType: plan.key, items: plan.items.map((i) => ({ foodId: i.foodId, amount: i.amount, dish: i.dish ?? null })), time: time || plan.time }, { uuid, now });
  deletePlanned(catalog, local, id, now);
  return meal;
}

/** „Heute“ für die Ernährung: mit dem Tageswechsel wie am PC (1.48.0). */
export const nutritionDate = () => appDay();

/** Lebensmittel mit fehlenden Nährwerten (Kurzmaske, 1.347.0 wie PC 1.0.409), neueste zuerst. */
export function incompleteFoodRows(catalog, local) {
  return [...allFoods(catalog, local).values()]
    .filter((f) => (f.incomplete === 1 || f.incomplete === true) && !f.archived)
    .sort((a, b) => String(b.created_at ?? "").localeCompare(String(a.created_at ?? "")));
}

/**
 * Kurzmaske „Neues Lebensmittel“ → Formular für `saveFood` (1.347.0, wie PC 1.0.409). `draft` wie
 * `quickFood.emptyQuickFood`, `QF` = `pcdomain.quickFood`; Rückgabe { ok, form } oder { ok: false, errors }.
 */
export function quickFoodForm(draft, QF) {
  const r = QF.quickFoodInput(draft);
  if (!r.ok) return r;
  const i = r.input;
  const f = emptyForm();
  const s = (v) => (v === null || v === undefined ? "" : String(v).replace(".", ","));
  f.name = i.name;
  f.brand = i.brand ?? "";
  f.basis = i.basisUnit;
  f.values = { energyKcal: s(i.energyKcal), fatG: s(i.fatG), saturatedFatG: s(i.saturatedFatG), carbsG: s(i.carbsG), sugarG: s(i.sugarG), fiberG: s(i.fiberG), proteinG: s(i.proteinG), saltG: s(i.saltG) };
  f.portionName = i.portionName ?? "";
  f.portionAmount = s(i.portionAmount);
  f.barcode = r.ean ?? "";
  f.notes = i.notes ?? "";
  f.incomplete = r.incomplete;
  return { ok: true, form: f, incomplete: r.incomplete };
}
