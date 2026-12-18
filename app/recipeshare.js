// Jumyō Stark Prinzip Mobil – Gerichte und Rezepte teilen (1.244.0, wie PC `domain/recipeShare.ts`).
//
// Eine Datei (`.lsrezept`, inhaltlich JSON, Format „lifespan-rezepte“ Version 1) enthält die
// Rezepte und alle Lebensmittel darin mit ihren Nährwerten – ohne Kennungen aus der Datenbank,
// ohne Tagebuch, ohne Persönliches. Dieselbe Datei liest der PC und das Handy.
//
// Beim Übernehmen wird jede Zutat über Name und Marke gesucht; nur Fehlendes wird angelegt,
// vorhandene Lebensmittel bleiben unverändert. Ein gleichnamiges Rezept wird nie überschrieben,
// das neue bekommt eine Nummer. Supplemente des Gerichts werden nur verknüpft, wenn es sie gibt.
// Alles Übernommene geht wie selbst Angelegtes mit „An den PC senden“ an den PC.

import * as N from "./nutrition.js";
import { AMINO_KEYS, parseAminos } from "./aminos.js";

export const SHARE_FORMAT = "lifespan-rezepte";
export const SHARE_VERSION = 1;
export const SHARE_EXTENSION = ".lsrezept";

const norm = (s) =>
  String(s ?? "")
    .toLocaleLowerCase("de-DE")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .trim();

/** Schlüssel für den Abgleich: Name und Marke (wie `saveFood` beim Zusammenführen). */
export function foodKey(name, brand) {
  return `${norm(name)}|${norm(brand ?? "")}`;
}

const nn = (v) => (v === null || v === undefined || v === "" ? null : Number(v));

/** Lebensmittelzeile (Spalten wie am PC) → Eintrag der Datei (Werte je 100 g/ml). */
export function sharedFoodOf(f) {
  return {
    name: f.name,
    brand: f.brand ? f.brand : null,
    basisUnit: f.basis_unit === "ml" ? "ml" : "g",
    energyKcal: Number(f.energy_kcal) || 0,
    proteinG: Number(f.protein_g) || 0,
    carbsG: Number(f.carbs_g) || 0,
    fatG: Number(f.fat_g) || 0,
    fiberG: nn(f.fiber_g),
    sugarG: nn(f.sugar_g),
    saturatedFatG: nn(f.saturated_fat_g),
    saltG: nn(f.salt_g),
    caffeineMg: nn(f.caffeine_mg),
    monoFatG: nn(f.mono_fat_g),
    polyFatG: nn(f.poly_fat_g),
    transFatG: nn(f.trans_fat_g),
    starchG: nn(f.starch_g),
    waterG: nn(f.water_g),
    aminos: parseAminos(f.aminos) ?? null,
    portionName: f.portion_name ?? null,
    portionAmount: nn(f.portion_amount),
  };
}

/**
 * Datei-Inhalt für die gewählten Gerichte. `models` = recipeModels (recipes.js), `foods` = Map
 * id → Lebensmittelzeile. Fehlt ein Lebensmittel, werden die Werte aus dem Gericht auf 100 g/ml
 * zurückgerechnet (wie am PC), damit das Rezept vollständig bleibt.
 */
export function buildShare(models, foods, today) {
  const index = new Map();
  const out = [];
  const platzVon = (f) => {
    const key = foodKey(f.name, f.brand);
    if (index.has(key)) return index.get(key);
    index.set(key, out.length);
    out.push(f);
    return out.length - 1;
  };
  const recipes = models.map((r) => ({
    name: r.name,
    kind: r.kind,
    servings: r.servings,
    notes: r.notes ?? null,
    items: r.items.map((i) => {
      const food = foods.get(i.foodId);
      const anteil = i.amount > 0 ? 100 / i.amount : 0;
      const ersatz = {
        name: i.foodName,
        brand: i.foodBrand ?? null,
        basisUnit: i.basisUnit === "ml" ? "ml" : "g",
        energyKcal: (i.energyKcal ?? 0) * anteil,
        proteinG: (i.proteinG ?? 0) * anteil,
        carbsG: (i.carbsG ?? 0) * anteil,
        fatG: (i.fatG ?? 0) * anteil,
        fiberG: i.fiberG === null || i.fiberG === undefined ? null : i.fiberG * anteil,
        sugarG: null,
        saturatedFatG: null,
        saltG: null,
        portionName: null,
        portionAmount: null,
      };
      return { food: platzVon(food ? sharedFoodOf(food) : ersatz), amount: i.amount };
    }),
    supplements: (r.supplements ?? []).map((s) => ({ name: s.name, amount: s.amount })),
  }));
  return { format: SHARE_FORMAT, version: SHARE_VERSION, createdAt: today, foods: out, recipes };
}

/** Datei lesen und prüfen; wirft mit einem Satz für den Hinweis (Texte wie am PC). */
export function parseShare(text) {
  let p;
  try {
    p = JSON.parse(text);
  } catch {
    throw new Error("Die Datei ist keine JSP-OS-Rezeptdatei (kein lesbares JSON).");
  }
  if (!p || typeof p !== "object" || p.format !== SHARE_FORMAT) throw new Error("Die Datei enthält keine JSP-OS-Rezepte.");
  if (typeof p.version !== "number" || p.version > SHARE_VERSION) {
    throw new Error("Die Datei stammt aus einer neueren JSP-OS-Version. Bitte zuerst das Update einspielen.");
  }
  if (!Array.isArray(p.foods) || !Array.isArray(p.recipes) || p.recipes.length === 0) throw new Error("Die Datei enthält kein Rezept.");
  for (const r of p.recipes) {
    if (!r || typeof r.name !== "string" || !Array.isArray(r.items)) throw new Error("Die Datei ist beschädigt: ein Rezept hat keine Zutatenliste.");
    for (const i of r.items) {
      if (typeof i?.food !== "number" || !p.foods[i.food]) throw new Error("Die Datei ist beschädigt: eine Zutat fehlt in der Lebensmittelliste.");
    }
  }
  return p;
}

/** Was der Import tun würde (Vorschau, ändert nichts). */
export function planImport(payload, foodRows, recipeNames, supplementRows = []) {
  const daFood = new Set([...foodRows].map((f) => foodKey(f.name, f.brand)));
  const daRezept = new Set([...recipeNames].map(norm));
  const daSupp = new Set([...supplementRows].map((s) => norm(s.name)));
  const gebraucht = new Set();
  for (const r of payload.recipes) for (const i of r.items) gebraucht.add(i.food);
  const neue = [];
  let bekannt = 0;
  for (const platz of gebraucht) {
    const f = payload.foods[platz];
    if (!f) continue;
    if (daFood.has(foodKey(f.name, f.brand))) bekannt += 1;
    else neue.push(f);
  }
  const fehlend = new Set();
  for (const r of payload.recipes) for (const s of r.supplements ?? []) if (!daSupp.has(norm(s.name))) fehlend.add(s.name);
  return {
    neueLebensmittel: neue,
    bekannteLebensmittel: bekannt,
    rezepte: payload.recipes.map((r) => ({ name: r.name, nameVergeben: daRezept.has(norm(r.name)) })),
    fehlendeSupplemente: [...fehlend],
  };
}

/** Dateiname (wie am PC). */
export function shareFileName(recipes) {
  const roh = recipes.length === 1 ? (recipes[0]?.name ?? "Rezept") : `${recipes.length} Rezepte`;
  const sauber = roh.replace(/[^\p{L}\p{N} _-]/gu, "").trim() || "Rezepte";
  return `${sauber}${SHARE_EXTENSION}`;
}

const txt = (v, d = 3) => (v === null || v === undefined || !Number.isFinite(Number(v)) ? "" : String(Math.round(Number(v) * 10 ** d) / 10 ** d).replace(".", ","));

/** Eintrag der Datei → Formular für `N.checkForm`/`N.saveFood` (gleiche Prüfregeln wie selbst angelegt). */
export function foodForm(f) {
  const form = N.emptyForm();
  for (const k of Object.keys(form.values)) form.values[k] = txt(f[k]);
  form.name = String(f.name ?? "");
  form.brand = String(f.brand ?? "");
  form.basis = f.basisUnit === "ml" ? "ml" : "g";
  form.portionName = f.portionAmount ? String(f.portionName ?? "") : "";
  form.portionAmount = f.portionAmount ? txt(f.portionAmount, 1) : "";
  form.caffeineMg = txt(f.caffeineMg, 1);
  for (const k of Object.keys(form.details)) form.details[k] = txt(f[k], 2);
  form.aminos = Object.fromEntries(AMINO_KEYS.filter((k) => f.aminos?.[k] !== null && f.aminos?.[k] !== undefined).map((k) => [k, txt(f.aminos[k])]));
  return form;
}

/**
 * „Meal teilen“ (1.358.0, wie PC 1.0.421): angehakte Lebensmittel als eine Vorlage (`kind: "meal"`,
 * 1 Portion). `rows` = [{ food: Lebensmittelzeile, amount: g/ml }].
 */
export function buildMealShare(rows, name, today) {
  const index = new Map();
  const foods = [];
  const items = [];
  for (const r of rows) {
    if (!(r.amount > 0)) continue;
    const key = foodKey(r.food.name, r.food.brand);
    let platz = index.get(key);
    if (platz === undefined) {
      platz = foods.length;
      index.set(key, platz);
      foods.push(sharedFoodOf(r.food));
    }
    items.push({ food: platz, amount: r.amount });
  }
  return { format: SHARE_FORMAT, version: SHARE_VERSION, createdAt: today, foods, recipes: [{ name, kind: "meal", servings: 1, notes: null, items, supplements: [] }] };
}

/**
 * Nur die Lebensmittel der Datei übernehmen (fehlende anlegen, vorhandene verknüpfen) – für
 * „In diese Mahlzeit übernehmen“ (1.358.0). Rückgabe { idOf(platz), newFoods }.
 */
export function ensureFoods(catalog, local, payload, { uuid, now = new Date() }) {
  const foods = N.allFoods(catalog, local);
  const byKey = new Map();
  for (const f of foods.values()) if (!byKey.has(foodKey(f.name, f.brand))) byKey.set(foodKey(f.name, f.brand), f.id);
  const needed = new Set(payload.recipes.flatMap((r) => r.items.map((i) => i.food)));
  const create = [];
  for (const platz of needed) {
    const f = payload.foods[platz];
    if (byKey.has(foodKey(f.name, f.brand))) continue;
    const form = foodForm(f);
    const checked = N.checkForm(form);
    if (!checked.ok) throw new Error(`Lebensmittel „${f.name}“ hat ungültige Werte: ${Object.values(checked.errors)[0]}`);
    create.push({ f, form });
  }
  for (const { f, form } of create) {
    const res = N.saveFood(catalog, local, form, { uuid, now });
    byKey.set(foodKey(f.name, f.brand), res.food.id);
  }
  return { idOf: (platz) => byKey.get(foodKey(payload.foods[platz].name, payload.foods[platz].brand)), newFoods: create.length };
}

/** Gericht aus der Datei prüfen (Regeln wie `checkDraft` in recipes.js); wirft mit Text. */
function checkRecipe(r, foods) {
  const name = [...String(r.name ?? "").trim()].slice(0, 80).join("").trim();
  if (!name) throw new Error("Ein Rezept in der Datei hat keinen Namen.");
  const kind = r.kind === "recipe" ? "recipe" : "meal";
  const servings = kind === "recipe" ? Math.round(Number(r.servings) * 10) / 10 : 1;
  if (!(servings >= 0.5 && servings <= 100)) throw new Error(`„${name}“: Die Anzahl der Portionen muss zwischen 0,5 und 100 liegen.`);
  if (!r.items.length && !(r.supplements ?? []).length) throw new Error(`„${name}“ hat keine Zutaten.`);
  if (r.items.length > 60) throw new Error(`„${name}“ hat mehr als 60 Zutaten.`);
  for (const i of r.items) {
    const a = Number(i.amount);
    if (!(a >= 0.1 && a <= 20000)) throw new Error(`„${name}“: Die Menge von „${foods[i.food].name}“ muss zwischen 0,1 und 20.000 liegen.`);
  }
  const notes = r.notes ? String(r.notes).trim().slice(0, 2000) : null;
  return { name, kind, servings, notes: notes || null };
}

/**
 * Datei übernehmen: fehlende Lebensmittel anlegen, dann die Gerichte. Erst wird alles geprüft,
 * dann geschrieben – bei einem Fehler bleibt die Ablage unverändert. `supplements` = Map id →
 * Supplementzeile. Rückgabe { recipes, newFoods, missingSupplements, names }.
 */
export function importShare(catalog, local, payload, supplements, { uuid, now = new Date() }) {
  const foods = N.allFoods(catalog, local);
  const byKey = new Map();
  for (const f of foods.values()) if (!byKey.has(foodKey(f.name, f.brand))) byKey.set(foodKey(f.name, f.brand), f.id);
  // 1. prüfen
  const needed = new Set(payload.recipes.flatMap((r) => r.items.map((i) => i.food)));
  const create = [];
  for (const platz of needed) {
    const f = payload.foods[platz];
    if (byKey.has(foodKey(f.name, f.brand))) continue;
    const form = foodForm(f);
    const checked = N.checkForm(form);
    if (!checked.ok) {
      const first = Object.values(checked.errors)[0];
      throw new Error(`Lebensmittel „${f.name}“ hat ungültige Werte: ${first}`);
    }
    create.push({ f, form });
  }
  const checkedRecipes = payload.recipes.map((r) => ({ r, head: checkRecipe(r, payload.foods) }));
  // 2. schreiben
  for (const { f, form } of create) {
    const res = N.saveFood(catalog, local, form, { uuid, now });
    byKey.set(foodKey(f.name, f.brand), res.food.id);
  }
  const suppByName = new Map([...supplements.values()].map((s) => [norm(s.name), s.id]));
  const missing = new Set();
  const iso = now.toISOString();
  const names = [];
  for (const { r, head } of checkedRecipes) {
    const id = uuid();
    const name = N.freeRecipeName(catalog, local, head.name);
    names.push(name);
    const supps = [];
    for (const s of r.supplements ?? []) {
      const sid = suppByName.get(norm(s.name));
      const amount = Math.round(Number(s.amount) * 1000) / 1000;
      if (!sid) missing.add(s.name);
      else if (amount >= 0.001 && amount <= 100000) supps.push({ supplementId: sid, amount });
    }
    local.recipes[id] = {
      row: { id, name, kind: head.kind, servings: head.servings, notes: head.notes, archived: 0, created_at: iso, updated_at: iso },
      items: r.items.map((i, position) => ({
        id: uuid(),
        recipe_id: id,
        food_id: byKey.get(foodKey(payload.foods[i.food].name, payload.foods[i.food].brand)),
        amount: Math.round(Number(i.amount) * 10) / 10,
        position,
        created_at: iso,
        updated_at: iso,
      })),
      supplements: supps.map((x, position) => ({ id: uuid(), recipe_id: id, supplement_id: x.supplementId, amount: x.amount, position, created_at: iso, updated_at: iso })),
      sent: false,
    };
    if (local.recipesDeleted?.[id]) delete local.recipesDeleted[id];
  }
  return { recipes: checkedRecipes.length, newFoods: create.length, missingSupplements: [...missing], names };
}

// ------------------------------------------------------------------ Teilen als Text (1.305.0, wie PC 1.0.367)

const zahl = (v, stellen = 0) =>
  v.toLocaleString("de-DE", { minimumFractionDigits: stellen, maximumFractionDigits: stellen });
const gramm = (v) => `${zahl(v, Math.abs(v) < 10 ? 1 : 0)} g`;

/** Lesbarer Text für WhatsApp, E-Mail und die Zwischenablage – gleicher Text wie am PC (`shareText`). */
export function shareText(payload) {
  const teile = payload.recipes.map((r) => {
    const portionen = r.kind === "recipe" && r.servings > 0 ? r.servings : 1;
    let kcal = 0;
    let protein = 0;
    let kh = 0;
    let fett = 0;
    const zeilen = r.items.map((i) => {
      const f = payload.foods[i.food];
      if (!f) return `• ${zahl(i.amount)} g`;
      const anteil = i.amount / 100;
      kcal += f.energyKcal * anteil;
      protein += f.proteinG * anteil;
      kh += f.carbsG * anteil;
      fett += f.fatG * anteil;
      const marke = f.brand ? ` (${f.brand})` : "";
      return `• ${f.name}${marke} – ${zahl(i.amount, Number.isInteger(i.amount) ? 0 : 1)} ${f.basisUnit}`;
    });
    const kopf =
      r.kind === "recipe"
        ? `${r.name} (Rezept · ${zahl(portionen, Number.isInteger(portionen) ? 0 : 1)} Portionen)`
        : `${r.name} (Vorlage)`;
    const werte =
      `${r.kind === "recipe" ? "Je Portion: " : ""}${zahl(Math.round(kcal / portionen))} kcal · ` +
      `Protein ${gramm(protein / portionen)} · KH ${gramm(kh / portionen)} · Fett ${gramm(fett / portionen)}`;
    const supps = (r.supplements ?? []).map((s) => s.name);
    return [
      kopf,
      werte,
      "",
      "Zutaten:",
      ...zeilen,
      ...(supps.length ? ["", `Supplemente: ${supps.join(", ")}`] : []),
      ...(r.notes?.trim() ? ["", r.notes.trim()] : []),
    ].join("\n");
  });
  return `${teile.join("\n\n———\n\n")}\n\nGeteilt mit Jumyō Stark Prinzip`;
}

export function shareSubject(payload) {
  const n = payload.recipes.length;
  return n === 1 ? `Rezept: ${payload.recipes[0]?.name ?? ""}` : `${n} Rezepte`;
}

export const SHARE_LINK_MAX = 1800;

export function kurzText(text, max = SHARE_LINK_MAX) {
  if (text.length <= max) return text;
  return `${text.slice(0, max - 40).trimEnd()}\n… (gekürzt – ganzes Rezept als Datei)`;
}

export const whatsappUrl = (text) => `https://wa.me/?text=${encodeURIComponent(kurzText(text))}`;
export const mailtoUrl = (subject, text) =>
  `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(kurzText(text))}`;
