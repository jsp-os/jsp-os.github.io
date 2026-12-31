// Jumyō Stark Prinzip Mobil – Herstellerpakete installieren (1.27.0). Reine Logik ohne Oberfläche.
//
// Gleiche Paketdatei wie am PC (`vendor_package.rs`): JSON mit `format = "lifespan-os-paket"`,
// `version`, `package` (Schlüssel, Hersteller, Titel, Paketversion, Quelle), Nährstofffeldern,
// Lebensmitteln und Supplements. Ablauf wie am PC:
// - fehlende Einträge anlegen; vorhandene (gleiche ID, Lebensmittel: gleicher Name und gleiche Marke,
//   Supplements: gleicher Name) bleiben unverändert; eine neuere Paketversion ergänzt nur Neues,
// - Nährstofffelder abgleichen: gleiche Einheit → übernehmen, eigenes Feld mit gleichem Namen →
//   umschlüsseln, unbekanntes eigenes Feld → anlegen, andere Einheit → Werte dieses Felds auslassen,
// - fehlerhafte Einträge werden übersprungen und genannt.
// Am Handy landen Lebensmittel in `S.food.local.foods` (mit `pkg`), Supplements, eigene Felder und das
// Paket selbst in `S.supp` (`supplements`, `fields`, `packages`). Alles geht mit „Lebensmittel
// senden“ an den PC (dort `vendor_package` + `vendor_package_item`, Abgleich über den Paketschlüssel).

import { CATALOG, EDITABLE_GROUPS } from "./nutrientcatalog.js";
import { remapLocal, sameFood, sameSupplement } from "./itemmerge.js";
import { checkedAminosText, parseAminos, aminosText } from "./aminos.js";

export const FORMAT = "lifespan-os-paket";
export const VERSION = 1;
export const MAX_ITEMS = 60000; // seit 1.360.2 (Supermarkt-Pakete im Gesamtpaket), seit 1.303.2 20000, vorher 5000
export const MAX_BYTES = 64 * 1024 * 1024; // seit 1.360.2, vorher 20 MB
export const SUPPLEMENT_UNITS = ["Kapsel(n)", "Tablette(n)", "Messlöffel", "Tropfen", "Portion(en)", "g", "mg", "µg", "IE", "ml"];
export const FIELD_UNITS = ["g", "mg", "µg", "IE", "KBE", "FCC", "ml"];
const CUSTOM_PREFIX = "custom_";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const norm = (s) => String(s ?? "").trim().toLowerCase();
const txt = (v) => (typeof v === "string" ? v.trim() : "");
const optTxt = (v, max) => {
  const t = txt(v);
  if (!t) return null;
  if ([...t].length > max) throw new Error(`höchstens ${max} Zeichen`);
  return t;
};
const reqTxt = (v, what, max) => {
  const t = txt(v);
  if (!t) throw new Error(`${what} fehlt`);
  if ([...t].length > max) throw new Error(`${what}: höchstens ${max} Zeichen`);
  return t;
};

// ------------------------------------------------------------------ Datei lesen

/** Dateiinhalt (Text oder Objekt) lesen und prüfen wie `vendor_package::parse`. */
export function parsePackage(content) {
  if (typeof content === "string" && content.length > MAX_BYTES) throw new Error("Die Datei ist zu groß.");
  const notOurs = new Error("Die Datei ist kein Hersteller-Paket für Jumyō Stark Prinzip. Bitte eine Paketdatei (.json) wählen.");
  let v = content;
  if (typeof content === "string") {
    try {
      v = JSON.parse(content);
    } catch {
      throw notOurs;
    }
  }
  if (!v || typeof v !== "object" || v.format !== FORMAT) throw notOurs;
  if (Number(v.version ?? 0) > VERSION) throw new Error("Das Paket ist für eine neuere Version von Jumyō Stark Prinzip. Bitte zuerst die App aktualisieren.");
  const p = v.package ?? {};
  const key = txt(p.key);
  if (!key || key.length > 80 || !/^[a-z0-9-]+$/.test(key)) throw new Error("Das Paket hat keinen gültigen Schlüssel.");
  let meta;
  try {
    meta = {
      key,
      manufacturer: reqTxt(p.manufacturer, "Hersteller", 80),
      title: reqTxt(p.title, "Titel", 120),
      version: reqTxt(p.version, "Version", 40),
      source: optTxt(p.source, 300),
      description: optTxt(p.description, 1000),
    };
  } catch {
    throw new Error("Die Angaben zum Paket (Hersteller, Titel, Version) fehlen.");
  }
  const foods = Array.isArray(v.foods) ? v.foods : [];
  const supplements = Array.isArray(v.supplements) ? v.supplements : [];
  const count = foods.length + supplements.length;
  if (!count) throw new Error("Das Paket enthält keine Einträge.");
  if (count > MAX_ITEMS) throw new Error(`Das Paket enthält mehr als ${MAX_ITEMS} Einträge.`);
  // Zusammengeführte Einträge (1.402.0): frühere ID → bleibende ID
  const merged = (Array.isArray(v.merged) ? v.merged : []).filter((m) => (m?.kind === "food" || m?.kind === "supplement") && UUID.test(String(m.from)) && UUID.test(String(m.into)));
  return { package: meta, fields: Array.isArray(v.fields) ? v.fields : [], foods, supplements, merged };
}

// ------------------------------------------------------------------ Prüfregeln (wie die Datenbank)

const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : null);
const round = (v, d) => Math.round(v * 10 ** d) / 10 ** d;

function between(v, lo, hi, label, { optional = false } = {}) {
  const n = num(v);
  if (n === null) {
    if (optional && (v === null || v === undefined)) return null;
    throw new Error(`${label} fehlt`);
  }
  if (n < lo || n > hi) throw new Error(`${label} muss zwischen ${lo} und ${hi} liegen`);
  return round(n, 2);
}

const caffeineOf = (v) => {
  if (v === null || v === undefined) return null;
  const n = num(v);
  if (n === null || n < 0 || n > 100000) throw new Error("Koffein muss zwischen 0 und 100.000 mg je 100 liegen");
  return round(n, 1);
};

/** Lebensmittel aus dem Paket → Zeile `food` (Prüfregeln der Migrationen). */
export function foodRow(r, id, iso) {
  const name = reqTxt(r.name, "Name", 100);
  const brand = txt(r.brand);
  if ([...brand].length > 60) throw new Error("Marke: höchstens 60 Zeichen");
  const basis = r.basisUnit === "ml" ? "ml" : r.basisUnit === "g" ? "g" : null;
  if (!basis) throw new Error("Bezugsgröße muss g oder ml sein");
  const row = {
    id,
    name,
    brand,
    basis_unit: basis,
    energy_kcal: between(r.energyKcal, 0, 900, "Energie"),
    protein_g: between(r.proteinG, 0, 100, "Protein"),
    carbs_g: between(r.carbsG, 0, 100, "Kohlenhydrate"),
    fat_g: between(r.fatG, 0, 100, "Fett"),
    fiber_g: between(r.fiberG, 0, 100, "Ballaststoffe", { optional: true }),
    sugar_g: between(r.sugarG, 0, 100, "Zucker", { optional: true }),
    saturated_fat_g: between(r.saturatedFatG, 0, 100, "Gesättigte Fettsäuren", { optional: true }),
    salt_g: between(r.saltG, 0, 100, "Salz", { optional: true }),
    // Koffein in mg je 100 g/ml (1.127.0, wie PC 1.0.202: Schema 77)
    caffeine_mg: caffeineOf(r.caffeineMg),
    // Fettsäuren, Stärke, Wasser in g je 100 g/ml (1.163.0, wie PC 1.0.228: Schema 80)
    mono_fat_g: between(r.monoFatG, 0, 100, "Einfach ungesättigte Fettsäuren", { optional: true }),
    poly_fat_g: between(r.polyFatG, 0, 100, "Mehrfach ungesättigte Fettsäuren", { optional: true }),
    trans_fat_g: between(r.transFatG, 0, 100, "Trans-Fettsäuren", { optional: true }),
    starch_g: between(r.starchG, 0, 100, "Stärke", { optional: true }),
    water_g: between(r.waterG, 0, 100, "Wasser", { optional: true }),
    // Aminosäuren in g je 100 g/ml (1.165.0, wie PC 1.0.230: Schema 81)
    aminos: checkedAminosText(r.aminos),
    portion_name: optTxt(r.portionName, 40),
    portion_amount: r.portionAmount === null || r.portionAmount === undefined ? null : between(r.portionAmount, 0.01, 5000, "Portionsmenge"),
    notes: optTxt(r.notes, 1000),
    archived: 0,
    created_at: iso,
    updated_at: iso,
  };
  // Rubrik, z. B. „Gewürze“ (1.266.1, wie PC 1.0.330: Schema 106) – nur wenn gesetzt
  const category = optTxt(String(r.category ?? "").replace(/\s+/g, " "), 40);
  if (category) row.category = category;
  if ((row.portion_name === null) !== (row.portion_amount === null)) throw new Error("Portion braucht Name und Menge");
  if (row.sugar_g !== null && row.sugar_g > row.carbs_g) throw new Error("Zucker kann nicht mehr sein als Kohlenhydrate");
  if (row.saturated_fat_g !== null && row.saturated_fat_g > row.fat_g) throw new Error("Gesättigte Fettsäuren können nicht mehr sein als Fett");
  if (basis === "g" && row.protein_g + row.carbs_g + row.fat_g > 100.5) throw new Error("Protein, Kohlenhydrate und Fett zusammen über 100 g je 100 g");
  return row;
}

const maxFor = (unit) => (unit === "kcal" ? 20000 : unit === "g" ? 5000 : unit === "mg" || unit === "ml" ? 1000000 : 10000000);

/** Supplement aus dem Paket → Zeile `supplement` und Nährwerte (nur bekannte Felder). */
export function supplementRow(r, id, iso, nutrients) {
  const name = reqTxt(r.name, "Name", 80);
  if (!SUPPLEMENT_UNITS.includes(r.unit)) throw new Error("Bitte eine Einheit wählen");
  const serving = num(r.servingAmount ?? 1);
  if (serving === null || serving < 0.001 || serving > 100000) throw new Error("Die Menge muss zwischen 0,001 und 100.000 liegen");
  const values = {};
  for (const [key, value] of Object.entries(r.values ?? {})) {
    const def = nutrients.get(key);
    if (!def) throw new Error(`Unbekannter Nährstoff „${key}“`);
    const n = num(value);
    if (n === null || n < 0 || n > maxFor(def.unit)) throw new Error(`${def.label}: Wert außerhalb des erlaubten Bereichs`);
    values[key] = round(n, def.unit === "kcal" ? 1 : 3);
  }
  return {
    row: {
      id,
      name,
      unit: r.unit,
      notes: optTxt(r.notes, 1000),
      archived: 0,
      created_at: iso,
      updated_at: iso,
      manufacturer: optTxt(r.manufacturer, 80),
      serving_amount: round(serving, 3),
      daily_dose: r.dailyDose ? 1 : 0,
    },
    values,
  };
}

// ------------------------------------------------------------------ Installieren

/**
 * Nährstoffkatalog am Handy: eingebaute Felder (mit Änderungen vom PC) und eigene Felder (vom PC und
 * am Handy angelegt). `stored` = Zeilen `nutrient_field` (zusammengeführt).
 */
export function nutrientMap(stored) {
  const m = new Map();
  for (const d of CATALOG) {
    const over = stored.find((s) => s.builtin && s.key === d.key);
    m.set(d.key, { key: d.key, label: over?.label ?? d.label, unit: over?.unit ?? d.unit, custom: false });
  }
  for (const s of stored) if (!s.builtin) m.set(s.key, { key: s.key, label: s.label, unit: s.unit, custom: true });
  return m;
}

// Seit 1.398.0 auch „_“ (wie PC 1.0.498), höchstens 40 Zeichen wie die Tabelle; vorher fielen solche Felder und ihre Werte weg
const isCustomKey = (k) => typeof k === "string" && k.length <= 40 && k.startsWith(CUSTOM_PREFIX) && /^[a-z0-9_]+$/i.test(k.slice(CUSTOM_PREFIX.length));

/**
 * Installation berechnen (ändert nichts). `ctx` = { foods: Map id → Zeile (alle bekannten),
 * supplements: Map id → Zeile, fields: Zeilen `nutrient_field`, installed: { version } | null, uuid, now }.
 * Ergebnis: Bericht wie am PC plus die neuen Zeilen.
 */
/** Werte, die eine neue Paketversion bei vorhandenen Lebensmitteln ergänzt (1.165.0, wie PC 1.0.230). */
const FILL_COLS = ["fiber_g", "sugar_g", "saturated_fat_g", "salt_g", "caffeine_mg", "mono_fat_g", "poly_fat_g", "trans_fat_g", "starch_g", "water_g", "category"];

/** Wie `completing_notes` am PC: Quelle (Link) und Herkunft der Aminosäuren anhängen, wenn sie fehlen. */
export function completingNotes(current, fromFile) {
  if (!fromFile) return null;
  const cur = current ?? "";
  const add = [];
  // seit 1.270.0 auch „Zutaten (typische Zusammensetzung …): …“ der Küchengewürz-Mischungen (wie PC 1.0.334)
  // seit 1.303.1 auch „Ergänzt aus Open Food Facts (Code …: …).“ (wie PC 1.0.364)
  // seit 1.402.0 auch weitere Allergene zusammengeführter Packungen (wie PC 1.0.508)
  for (const marker of ["Quelle: http", "Aminosäuren laut Produktseite", "Zutaten (typische Zusammensetzung", "Ergänzt aus Open Food Facts", "Allergene laut anderer Packung"]) {
    const start = fromFile.indexOf(marker);
    if (start < 0) continue;
    const rest = fromFile.slice(start);
    const zut = marker.startsWith("Zutaten") || marker.startsWith("Allergene");
    const i = zut ? rest.indexOf(". ") : rest.indexOf(").");
    const sentence = (i >= 0 ? rest.slice(0, i + (zut ? 1 : 2)) : rest).trim();
    const key = marker.startsWith("Quelle") ? (sentence.split(/\s+/)[1] ?? sentence) : marker;
    if (!cur.includes(key)) add.push(sentence);
  }
  if (!add.length) return null;
  const text = [cur.trim(), ...add].filter(Boolean).join(" ");
  return [...text].length > 1000 ? null : text;
}

/** Fehlende Werte eines vorhandenen Lebensmittels aus der Paketzeile ergänzen; null = nichts zu tun. */
function completeFood(old, fresh, iso) {
  const row = { ...old };
  let changed = false;
  for (const c of FILL_COLS) {
    if ((old[c] === null || old[c] === undefined) && fresh[c] !== null && fresh[c] !== undefined) {
      row[c] = fresh[c];
      changed = true;
    }
  }
  const have = parseAminos(old.aminos) ?? {};
  const more = parseAminos(fresh.aminos) ?? {};
  let aminoAdded = false;
  for (const [k, v] of Object.entries(more)) {
    if (!(k in have)) {
      have[k] = v;
      aminoAdded = true;
    }
  }
  if (aminoAdded) {
    row.aminos = aminosText(have);
    changed = true;
  }
  const notes = completingNotes(old.notes, fresh.notes);
  if (notes) {
    row.notes = notes;
    changed = true;
  }
  if (!changed) return null;
  row.updated_at = iso;
  return row;
}

/** Strichcode mit gültiger Prüfziffer (EAN-8, UPC-A, EAN-13, GTIN-14) – wie PC `food_barcode::valid_code`. */
function validCode(code) {
  const c = String(code ?? "");
  if (!/^(\d{8}|\d{12,14})$/.test(c)) return false;
  let sum = 0;
  for (let i = c.length - 2, k = 0; i >= 0; i--, k++) sum += Number(c[i]) * (k % 2 === 0 ? 3 : 1);
  return (10 - (sum % 10)) % 10 === Number(c[c.length - 1]);
}

export function planInstall(pkg, ctx) {
  const iso = (ctx.now ?? new Date()).toISOString();
  const skipped = [];
  const fieldsSkipped = [];
  const fieldsAdded = [];
  const newFields = [];
  const nutrients = nutrientMap(ctx.fields);

  // Doppelte Einträge (1.402.0, wie PC 1.0.508). Nur was allein am Handy steht, wird hier zusammengeführt; Einträge vom
  // PC führt der PC beim Installieren zusammen – bis dahin legt das Handy den gemeinsamen nicht zusätzlich an.
  const merges = { food: {}, supplement: {} };
  const waiting = { food: new Set(), supplement: new Set() };
  const mergeKept = [];
  const fresh = { food: new Map(pkg.foods.map((r) => [String(r.id).toLowerCase(), r])), supplement: new Map(pkg.supplements.map((r) => [String(r.id).toLowerCase(), r])) };
  const valuesOf = (id) => Object.fromEntries(((ctx.supValues ?? new Map()).get(id) ?? []).map((v) => [v.nutrient, v.amount]));
  for (const m of pkg.merged ?? []) {
    const [from, into] = [String(m.from).toLowerCase(), String(m.into).toLowerCase()];
    const have = m.kind === "food" ? ctx.foods : ctx.supplements;
    const old = have.get(from);
    if (!old || from === into) continue;
    const stay = have.get(into);
    if (!ctx.localOnly?.(m.kind, from)) {
      if (!stay) waiting[m.kind].add(into);
      continue;
    }
    let same = false;
    try {
      const raw = fresh[m.kind].get(into);
      if (!stay && !raw) continue;
      if (m.kind === "food") {
        const target = stay ?? foodRow(raw, into, iso);
        same = sameFood(old, target) && (old.basis_unit === target.basis_unit || !ctx.used?.("food", from));
      } else {
        const target = stay ?? { unit: raw.unit, serving_amount: raw.servingAmount ?? 1 };
        same = sameSupplement(old, valuesOf(from), target, stay ? valuesOf(into) : (raw.values ?? {}));
      }
    } catch {
      same = false;
    }
    if (same) merges[m.kind][from] = into;
    else {
      mergeKept.push(old.name);
      if (!stay) waiting[m.kind].add(into);
    }
  }
  /** Eintrag nicht anlegen: hier schon in einem anderen aufgegangen (ältere Paketdatei) oder wartet auf den PC */
  const skipItem = (kind, id) => Boolean(id) && (waiting[kind].has(id) || (ctx.merged?.[kind]?.[id] && (kind === "food" ? ctx.foods : ctx.supplements).has(ctx.merged[kind][id])));

  // Lebensmittel
  const foodKey = (name, brand) => `${norm(name)}|${norm(brand)}`;
  const foodIndex = new Map([...ctx.foods.values()].filter((f) => !merges.food[f.id]).map((f) => [foodKey(f.name, f.brand), f.id]));
  const foods = { inFile: pkg.foods.length, added: 0, kept: 0, completed: 0 };
  const newFoods = [];
  const keptFoods = [];
  const completedFoods = [];
  // Strichcodes aus dem Paket (1.303.1, wie PC 1.0.364): nur gültige, die noch keinem Lebensmittel gehören
  const knownCodes = new Set(Object.keys(ctx.barcodes ?? {}));
  const barcodes = [];
  const takeCodes = (r, foodId) => {
    for (const code of Array.isArray(r.barcodes) ? r.barcodes : []) {
      const c = String(code);
      if (!validCode(c) || knownCodes.has(c)) continue;
      knownCodes.add(c);
      barcodes.push({ code: c, foodId });
    }
  };
  for (const r of pkg.foods) {
    const ownId = UUID.test(String(r.id ?? "")) ? String(r.id).toLowerCase() : null;
    if (skipItem("food", ownId)) {
      foods.kept += 1;
      continue;
    }
    const existing = (ownId && ctx.foods.has(ownId) ? ownId : null) ?? foodIndex.get(foodKey(r.name, r.brand));
    if (existing === ownId && ownId) takeCodes(r, ownId);
    if (existing) {
      if (existing === ownId && ctx.complete) {
        keptFoods.push(ownId);
        // Eintrag dieses Pakets: fehlende Werte ergänzen (eigene Angaben bleiben)
        let done = null;
        try {
          done = completeFood(ctx.foods.get(ownId), foodRow(r, ownId, iso), iso);
        } catch {
          done = null;
        }
        if (done) {
          completedFoods.push(done);
          foods.completed += 1;
          continue;
        }
      }
      if (existing === ownId && !ctx.complete) keptFoods.push(ownId);
      foods.kept += 1;
      continue;
    }
    try {
      const row = foodRow(r, ownId ?? ctx.uuid(), iso);
      newFoods.push(row);
      takeCodes(r, row.id);
      foodIndex.set(foodKey(row.name, row.brand), row.id);
      foods.added += 1;
    } catch (e) {
      skipped.push(`„${txt(r.name) || "Ohne Namen"}“: ${e.message}`);
    }
  }

  // Nährstofffelder (nur wenn Supplements dabei sind)
  const remap = new Map();
  if (pkg.supplements.length) {
    for (const f of pkg.fields) {
      const label = txt(f.label);
      if (!label || [...label].length > 80) {
        remap.set(f.key, null);
        continue;
      }
      const here = nutrients.get(f.key);
      let target;
      if (here) target = here.unit === f.unit ? { ok: f.key } : { err: here.unit };
      else if (!isCustomKey(f.key)) target = { err: "unbekannt" };
      else {
        const same = [...nutrients.values()].find((n) => n.label.toLowerCase() === label.toLowerCase());
        if (same) target = same.unit === f.unit ? { ok: same.key } : { err: same.unit };
        else if (FIELD_UNITS.includes(f.unit) && EDITABLE_GROUPS.includes(f.group)) {
          const row = { id: ctx.uuid(), key: f.key, group_key: f.group, label, unit: f.unit, builtin: 0, created_at: iso, updated_at: iso };
          newFields.push(row);
          nutrients.set(f.key, { key: f.key, label, unit: f.unit, custom: true });
          fieldsAdded.push(label);
          target = { ok: f.key };
        } else target = { err: "unbekannt" };
      }
      if (target.err) {
        fieldsSkipped.push(`${label} (hier ${target.err}, im Paket ${f.unit})`);
        remap.set(f.key, null);
      } else if (target.ok !== f.key) remap.set(f.key, target.ok);
    }
  }

  // Supplements
  const suppIndex = new Map([...ctx.supplements.values()].filter((s) => !merges.supplement[s.id]).map((s) => [norm(s.name), s.id]));
  const supplements = { inFile: pkg.supplements.length, added: 0, kept: 0, completed: 0 };
  const newSupps = [];
  const keptSupps = [];
  const completedSupps = [];
  for (const r of pkg.supplements) {
    const ownId = UUID.test(String(r.id ?? "")) ? String(r.id).toLowerCase() : null;
    if (skipItem("supplement", ownId)) {
      supplements.kept += 1;
      continue;
    }
    const existing = (ownId && ctx.supplements.has(ownId) ? ownId : null) ?? suppIndex.get(norm(r.name));
    if (existing) {
      if (existing === ownId && ctx.complete) {
        keptSupps.push(ownId);
        // Fehlende Werte (bekannte Felder gleicher Einheit) und Notizen ergänzen
        const old = ctx.supplements.get(ownId);
        const before = Object.fromEntries(((ctx.supValues ?? new Map()).get(ownId) ?? []).map((v) => [v.nutrient, v.amount]));
        const values = { ...before };
        let changed = false;
        for (const [k, v] of Object.entries(r.values ?? {})) {
          const target = remap.has(k) ? remap.get(k) : k;
          if (!target || !nutrients.has(target) || target in values) continue;
          const n = Number(v);
          if (!Number.isFinite(n) || n < 0) continue;
          values[target] = n;
          changed = true;
        }
        const notes = completingNotes(old?.notes, r.notes);
        if (old && (changed || notes)) {
          completedSupps.push({ row: { ...old, notes: notes ?? old.notes, updated_at: iso }, values });
          supplements.completed += 1;
          continue;
        }
      }
      if (existing === ownId && !ctx.complete) keptSupps.push(ownId);
      supplements.kept += 1;
      continue;
    }
    const values = {};
    for (const [k, v] of Object.entries(r.values ?? {})) {
      if (!remap.has(k)) values[k] = v;
      else if (remap.get(k)) values[remap.get(k)] = v;
    }
    try {
      const s = supplementRow({ ...r, values }, ownId ?? ctx.uuid(), iso, nutrients);
      newSupps.push(s);
      suppIndex.set(norm(s.row.name), s.row.id);
      supplements.added += 1;
    } catch (e) {
      skipped.push(`„${txt(r.name) || "Ohne Namen"}“: ${e.message}`);
    }
  }

  return {
    package: pkg.package,
    installedVersion: ctx.installed?.version ?? null,
    foods,
    supplements,
    fieldsAdded,
    fieldsSkipped,
    skipped,
    newFoods,
    newSupps,
    newFields,
    keptFoods,
    keptSupps,
    completedFoods,
    completedSupps,
    barcodes,
    merges,
    merged: Object.keys(merges.food).length + Object.keys(merges.supplement).length,
    mergeKept,
  };
}

/**
 * Berechnete Installation übernehmen: Lebensmittel in `food` (Ablage der Ernährung), Supplements,
 * Felder und Paket in `supp`. `pcPackage` = Zeile `vendor_package` vom PC (falls dort installiert).
 */
export function applyInstall(plan, food, supp, { uuid, now = new Date(), pcPackage = null }) {
  const iso = now.toISOString();
  const key = plan.package.key;
  supp.supplements ??= {};
  supp.fields ??= {};
  supp.packages ??= {};
  for (const row of plan.newFoods) food.foods[row.id] = { row, sent: false, pkg: key };
  // Strichcodes des Pakets (1.303.1): nur für die Suche am Handy, der PC merkt sie beim Installieren selbst
  food.barcodes ??= {};
  for (const b of plan.barcodes ?? []) food.barcodes[b.code] ??= { foodId: b.foodId, updatedAt: iso, sent: true, pkg: key };
  for (const s of plan.newSupps) supp.supplements[s.row.id] = { row: s.row, values: s.values, sent: false, pkg: key };
  for (const row of plan.newFields) supp.fields[row.key] = { row, sent: false, pkg: key };
  // Ergänzte Einträge (1.165.0): als geänderte Zeilen, gehen mit der Rückgabedatei an den PC
  for (const row of plan.completedFoods ?? []) food.foods[row.id] = { ...(food.foods[row.id] ?? {}), row, sent: false };
  for (const s of plan.completedSupps ?? [])
    supp.supplements[s.row.id] = { ...(supp.supplements[s.row.id] ?? {}), row: s.row, values: s.values, sent: false };
  // Doppelte (1.402.0): Einträge am Handy umhängen, die früheren entfernen und merken
  if (plan.merged) {
    remapLocal(food, supp, plan.merges);
    food.merged = { food: { ...(food.merged?.food ?? {}), ...plan.merges.food }, supplement: { ...(food.merged?.supplement ?? {}), ...plan.merges.supplement } };
  }
  const old = supp.packages[key];
  const pkgId = old?.row.id ?? pcPackage?.id ?? uuid();
  const items = [...(old?.items ?? [])];
  const have = new Set(items.map((i) => `${i.kind}|${i.item_id}`));
  const link = (kind, id) => {
    if (have.has(`${kind}|${id}`)) return;
    have.add(`${kind}|${id}`);
    items.push({ id: uuid(), package_id: pkgId, kind, item_id: id, created_at: iso, updated_at: iso });
  };
  for (const row of plan.newFoods) link("food", row.id);
  for (const id of plan.keptFoods) link("food", id);
  for (const s of plan.newSupps) link("supplement", s.row.id);
  for (const id of plan.keptSupps) link("supplement", id);
  const p = plan.package;
  supp.packages[key] = {
    row: {
      id: pkgId,
      package_key: key,
      manufacturer: p.manufacturer,
      title: p.title,
      version: p.version,
      source: p.source,
      installed_at: old?.row.installed_at ?? pcPackage?.installed_at ?? iso,
      created_at: old?.row.created_at ?? pcPackage?.created_at ?? iso,
      updated_at: iso,
    },
    items,
    description: p.description,
    added: { foods: plan.foods.added, supplements: plan.supplements.added },
    sent: false,
  };
  return supp.packages[key];
}

/**
 * Am Handy installiertes, noch nicht gesendetes Paket zurücknehmen: seine neuen Lebensmittel,
 * Supplements und Felder entfernen – außer sie werden schon verwendet (`used(kind, id)`), dann
 * bleiben sie. Rückgabe: { removed, kept }.
 */
export function removeLocalPackage(key, food, supp, used) {
  let removed = 0;
  let kept = 0;
  for (const [id, f] of Object.entries(food.foods)) {
    if (f.pkg !== key || f.sent) continue;
    if (used("food", id)) {
      kept += 1;
      continue;
    }
    delete food.foods[id];
    removed += 1;
  }
  for (const [id, s] of Object.entries(supp.supplements ?? {})) {
    if (s.pkg !== key || s.sent) continue;
    if (used("supplement", id)) {
      kept += 1;
      continue;
    }
    delete supp.supplements[id];
    removed += 1;
  }
  const stillUsed = new Set(Object.values(supp.supplements ?? {}).flatMap((s) => Object.keys(s.values ?? {})));
  for (const [k, f] of Object.entries(supp.fields ?? {})) if (f.pkg === key && !f.sent && !stillUsed.has(k)) delete supp.fields[k];
  if (supp.packages?.[key] && !supp.packages[key].sent) delete supp.packages[key];
  return { removed, kept };
}

/** Installierte Pakete (PC und Handy) für die Anzeige, nach Hersteller sortiert. */
export function installedPackages(pcRows, supp) {
  const m = new Map();
  for (const r of pcRows ?? []) m.set(r.package_key, { key: r.package_key, manufacturer: r.manufacturer, title: r.title, version: r.version, where: "PC", sent: true });
  for (const [key, p] of Object.entries(supp?.packages ?? {})) {
    m.set(key, { key, manufacturer: p.row.manufacturer, title: p.row.title, version: p.row.version, where: "Handy", sent: p.sent, added: p.added });
  }
  return [...m.values()].sort((a, b) => a.manufacturer.localeCompare(b.manufacturer, "de") || a.title.localeCompare(b.title, "de"));
}
