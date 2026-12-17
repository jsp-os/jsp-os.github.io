// Jumyō Stark Prinzip Mobil – Bundeslebensmittelschlüssel (BLS) 4.0 als optionaler Download (1.30.0).
//
// Quelle: Max Rubner-Institut (2025), Bundeslebensmittelschlüssel (BLS), Version 4.0, Karlsruhe,
// DOI: 10.25826/Data20251217-134202-0 – Lizenz CC BY 4.0.
//
// Gleiche Datei wie am PC (`src-tauri/core/data/bls_4_0.json`, bls.rs): Referenz, nicht Teil der
// persönlichen Daten. Wird ein BLS-Lebensmittel übernommen, entsteht ein normales eigenes
// Lebensmittel (Marke „BLS 4.0“, Werte je 100 g) wie `blsFoodInput` in src/domain/bls.ts:
// keine Angabe bleibt leer, Kennzeichen (Spuren, < Nachweis-/Bestimmungsgrenze) werden 0 und stehen
// in der Notiz; fehlen Energie, Protein, Kohlenhydrate oder Fett, ist keine Übernahme möglich.

import { foodRow } from "./vendor.js";
import { AMINOS } from "./aminos.js";
import { foldSearch, isEmptyQuery, makeHay, parseQuery, searchPrepared, vocabularyOf } from "./textsearch.js";

export const BLS_FILE = "bls/bls_4_0.json";
export const BLS_BRAND = "BLS 4.0";
export const CITATION_SHORT = "BLS 4.0, Max Rubner-Institut (2025)";

export const FOOD_FIELDS = {
  energyKcal: { code: "ENERCC", label: "Brennwert" },
  proteinG: { code: "PROT625", label: "Protein" },
  carbsG: { code: "CHO", label: "Kohlenhydrate" },
  fatG: { code: "FAT", label: "Fett" },
  fiberG: { code: "FIBT", label: "Ballaststoffe" },
  sugarG: { code: "SUGAR", label: "Zucker" },
  saturatedFatG: { code: "FASAT", label: "gesättigte Fettsäuren" },
  saltG: { code: "NACL", label: "Salz" },
};
const REQUIRED = ["energyKcal", "proteinG", "carbsG", "fatG"];

const FLAG_LABELS = {
  TR: "Spuren",
  "<LOD": "unter Nachweisgrenze",
  "<LOQ": "unter Bestimmungsgrenze",
  "<LOD or <LOQ": "unter Nachweis-/Bestimmungsgrenze",
};
export const flagLabel = (f) => FLAG_LABELS[f] ?? f;

const norm = (s) =>
  String(s ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/ß/g, "ss");

/** Datei prüfen und für die Suche vorbereiten. */
export function prepare(data) {
  if (!data || !Array.isArray(data.nutrients) || !Array.isArray(data.foods) || !data.citation) throw new Error("Die BLS-Datei ist unvollständig.");
  const pos = Object.fromEntries(data.nutrients.map((n, i) => [n.code, i]));
  // Suchregeln wie am PC (1.304.0): ohne Leerzeichen/Bindestrich („haferflocken“ = „Hafer-Flocken“), ß/ss, ae/ä
  const search = data.foods.map((f) => makeHay(foldSearch(f[1]), foldSearch(`${f[1]} ${f[2] ?? ""}`)));
  return { data, pos, search };
}

const num = (v) => (typeof v === "number" ? v : null);

/** Kurzwerte eines Lebensmittels (für Trefferlisten). */
export function short(b, f) {
  const v = f[4];
  return {
    code: f[0],
    name: f[1],
    nameEn: f[2],
    energyKcal: num(v[b.pos.ENERCC]),
    proteinG: num(v[b.pos.PROT625]),
    carbsG: num(v[b.pos.CHO]),
    fatG: num(v[b.pos.FAT]),
  };
}

/**
 * Kurznamen wie am PC (`domain/blsAliases.ts`, 1.305.0): „Salz“ stellt Speisesalz ganz nach oben,
 * statt es zwischen gesalzenen Lebensmitteln zu verstecken.
 */
const ALIASES = [
  { start: "speisesalz/", words: ["salz", "kochsalz", "tafelsalz", "speisesalz"] },
  { start: "speisesalz jodiert", words: ["jodsalz", "salz jodiert"] },
  { start: "meersalz", words: ["meersalz", "salz"] },
  // Wasser als Zutat (1.351.0, wie PC 1.0.413): schon ab „was“ steht Trinkwasser ganz oben
  { start: "trinkwasser", words: ["was", "wass", "wasse", "wasser", "trinkwasser", "leitungswasser", "water"] },
];

/** Sucht jemand Wasser? (Trinkwasser steht dann vor allen anderen Treffern) */
export function isWaterQuery(query) {
  const w = String(query ?? "").trim().toLocaleLowerCase("de-DE");
  return exactWords("Trinkwasser").includes(w);
}
export function exactWords(name) {
  const n = String(name ?? "").trim().toLocaleLowerCase("de-DE");
  return ALIASES.filter((a) => n.startsWith(a.start)).flatMap((a) => a.words);
}

/** Suche wie am PC: alle Wörter in deutschem oder englischem Namen; Namensanfang zuerst. */
export function searchBls(b, query, limit = 25) {
  // Suche wie am PC (1.304.0): Tippfehler, andere Wörter, Einzahl/Mehrzahl, Nährwert-Filter
  const q = parseQuery(query);
  if (!b || isEmptyQuery(q)) return [];
  const hits = searchPrepared(b.data.foods.length, q, (i) => b.search[i], {
    valuesAt: (i) => {
      const s = short(b, b.data.foods[i]);
      return { energyKcal: s.energyKcal, proteinG: s.proteinG, carbsG: s.carbsG, fatG: s.fatG };
    },
    vocab: () => (b._vocab ??= vocabularyOf(b.search.map((h) => h.full))),
  }).map((h) => ({ ...h, len: String(b.data.foods[h.i][1]).length }));
  // Kurzname genau getroffen („Salz“ → Speisesalz) steht vor allem anderen (1.305.0)
  const words = String(query ?? "").trim().toLocaleLowerCase("de-DE").split(/\s+/).filter(Boolean);
  const exact = (h) => (words.some((w) => exactWords(b.data.foods[h.i][1]).includes(w)) ? 0 : 1);
  // „was“ trifft Trinkwasser nicht als Wortanfang – bei einer Wasser-Suche immer mit dabei (1.351.0)
  if (isWaterQuery(query)) {
    const i = b.data.foods.findIndex((f) => String(f[1]).toLocaleLowerCase("de-DE") === "trinkwasser");
    if (i >= 0 && !hits.some((h) => h.i === i)) hits.unshift({ i, tier: 0, len: 11 });
  }
  return hits
    .sort((a, b2) => exact(a) - exact(b2) || a.tier - b2.tier || a.len - b2.len)
    .slice(0, limit)
    .map((h) => short(b, b.data.foods[h.i]));
}

export function foodByCode(b, code) {
  return b?.data.foods.find((f) => f[0] === code) ?? null;
}

/** Alle Werte eines Lebensmittels nach BLS-Gruppen (nur mit Angabe, außer `all`). */
export function groups(b, f, all = false) {
  const out = [];
  b.data.nutrients.forEach((n, i) => {
    const raw = f[4][i];
    if (!all && (raw === null || raw === undefined)) return;
    let g = out.find((x) => x.group === n.group);
    if (!g) out.push((g = { group: n.group, items: [] }));
    g.items.push({
      nutrient: n,
      amount: typeof raw === "number" ? raw : null,
      flag: typeof raw === "string" ? raw : null,
      origin: b.data.origins[f[5]?.[i]] ?? null,
    });
  });
  return out;
}

/** Anzeige eines Werts: „13,22 g“, „Spuren“ oder „keine Angabe“. */
export function describe(item) {
  if (item.amount !== null) return `${(Math.round(item.amount * 1000) / 1000).toLocaleString("de-DE", { maximumFractionDigits: 3 })} ${item.nutrient.unit}`;
  if (item.flag) return flagLabel(item.flag);
  return "keine Angabe";
}

/**
 * Als eigenes Lebensmittel übernehmen (wie `blsFoodInput`). Ergebnis { ok, row, zeroed } bzw.
 * { ok: false, message } (Pflichtangabe fehlt oder Werte passen nicht zu den Prüfregeln).
 */
const DETAIL_FIELDS = [
  { code: "FAMS", label: "einfach ungesättigte Fettsäuren" },
  { code: "FAPU", label: "mehrfach ungesättigte Fettsäuren" },
  { code: "STARCH", label: "Stärke" },
  { code: "WATER", label: "Wasser" },
];

export function takeover(b, f, { id, now = new Date() }) {
  const v = (field) => {
    const raw = f[4][b.pos[FOOD_FIELDS[field].code]];
    if (typeof raw === "number") return Math.round(raw * 100) / 100;
    return typeof raw === "string" ? 0 : null;
  };
  // Weitere Angaben (1.163.0, wie `BLS_DETAIL_FIELDS` am PC); Werte über 100 g auf 100 begrenzt
  const d = (code) => {
    const raw = b.pos[code] === undefined ? undefined : f[4][b.pos[code]];
    if (typeof raw === "number") return Math.min(100, Math.round(raw * 100) / 100);
    return typeof raw === "string" ? 0 : null;
  };
  const zeroed = [...Object.values(FOOD_FIELDS), ...DETAIL_FIELDS]
    .filter((x) => b.pos[x.code] !== undefined && typeof f[4][b.pos[x.code]] === "string")
    .map((x) => `${x.label} (${flagLabel(f[4][b.pos[x.code]])})`);
  const missing = REQUIRED.filter((k) => v(k) === null).map((k) => FOOD_FIELDS[k].label);
  if (missing.length) return { ok: false, message: `Im BLS fehlt: ${missing.join(", ")}. Bitte das Lebensmittel selbst anlegen.` };
  const parts = [`Quelle: ${CITATION_SHORT}, Code ${f[0]}. Werte je 100 g essbarer Anteil.`];
  if (zeroed.length) parts.push(`Als 0 übernommen: ${zeroed.join(", ")}.`);
  if (f[3]) parts.push(f[3]);
  try {
    const row = foodRow(
      {
        name: f[1].slice(0, 100),
        brand: BLS_BRAND,
        basisUnit: "g",
        energyKcal: v("energyKcal"),
        proteinG: v("proteinG"),
        carbsG: v("carbsG"),
        fatG: v("fatG"),
        fiberG: v("fiberG"),
        sugarG: v("sugarG"),
        saturatedFatG: v("saturatedFatG"),
        saltG: v("saltG"),
        monoFatG: d("FAMS"),
        polyFatG: d("FAPU"),
        transFatG: null,
        starchG: d("STARCH"),
        waterG: d("WATER"),
        // Aminosäuren (1.165.0, wie `blsAminos` am PC): nur Zahlen, Kennzeichen bleiben leer
        aminos: Object.fromEntries(
          AMINOS.map((a) => [a.key, b.pos[a.bls] === undefined ? undefined : f[4][b.pos[a.bls]]])
            .filter(([, x]) => typeof x === "number")
            .map(([k, x]) => [k, Math.min(100, Math.round(x * 1000) / 1000)]),
        ),
        portionName: null,
        portionAmount: null,
        notes: parts.join(" ").slice(0, 1000),
      },
      id,
      now.toISOString(),
    );
    return { ok: true, row, zeroed };
  } catch (e) {
    return { ok: false, message: `Übernahme nicht möglich: ${e.message}.` };
  }
}

/** Lebensmittel in der Form des PCs (`BlsFood`), für `D.blsMatch.blsFill` (1.170.0). */
export function asBlsFood(b, f) {
  return {
    code: f[0],
    name: f[1],
    nameEn: f[2],
    hint: f[3] ?? null,
    values: b.data.nutrients.map((n, i) => {
      const raw = f[4][i];
      return { code: n.code, amount: typeof raw === "number" ? raw : null, flag: typeof raw === "string" ? raw : null, origin: null };
    }),
  };
}

let indexOf = null;
let indexList = [];
/** Kurzwerte aller Lebensmittel (wie `bls_index` am PC), einmal je geladener Datei. */
export function indexEntries(b) {
  if (indexOf !== b) {
    indexList = b.data.foods.map((f) => short(b, f));
    indexOf = b;
  }
  return indexList;
}
