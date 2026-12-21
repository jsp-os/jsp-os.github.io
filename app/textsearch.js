/**
 * Suchregeln wie am PC (`src/domain/searchFold.ts` und `foodSearch.ts`, seit PC 1.0.366 / Handy 1.304.0):
 *   - Groß/klein, Akzente und Umlautpunkte egal, „ß“ = „ss“, „ae/oe/ue“ = „ä/ö/ü“,
 *   - Bindestrich, Punkt, Komma, Klammern … zählen wie ein Leerzeichen, ohne Leerzeichen geht auch,
 *   - Zahlen tolerant („500g“ = „500 g“, „1,5 %“ = „1.5%“),
 *   - Tippfehler (nur ohne andere Treffer), gleichbedeutende Wörter (Topfen = Quark), Einzahl/Mehrzahl,
 *   - Merkmale („vegan“, „bio“) auch in den Notizen, Nährwert-Filter („protein>30“, „kcal<100“),
 *   - Reihenfolge genau → Anfang → Nutzung → eigene, gefundene Stelle fett.
 * Die Rechnung kommt aus pcdomain.js (`D.foodSearch`); hier nur die Anbindung an die Handy-Daten.
 */
import * as D from "./pcdomain.js";

export const foldSearch = (s) =>
  String(s ?? "")
    .toLocaleLowerCase("de-DE")
    .replace(/ß/g, "ss")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/(\d)([a-z])/g, "$1 $2")
    .replace(/([a-z])(\d)/g, "$1 $2")
    .trim();

export const squashSearch = (s) =>
  foldSearch(s).replace(/ /g, "").replace(/ae/g, "a").replace(/oe/g, "o").replace(/ue/g, "u");

/** Text einmal für viele Suchen vorbereiten. */
export const searchText = (s) => ({ full: foldSearch(s), squashed: squashSearch(s) });

/** Suchwörter einer Eingabe. */
export const searchTerms = (query) =>
  foldSearch(query)
    .split(" ")
    .filter(Boolean)
    .map((w) => ({ full: w, squashed: squashSearch(w) }));

/** Kommt jedes Suchwort vor? Leere Suche → ja. */
export const matchesTerms = (hay, terms) =>
  terms.every((w) => hay.full.includes(w.full) || (w.squashed !== "" && hay.squashed.includes(w.squashed)));

export const matchesSearch = (text, query) => matchesTerms(searchText(text), searchTerms(query));

const FS = () => D.foodSearch;

/** Eingabe zerlegen (Suchwörter, Merkmale, Filter). */
export const parseQuery = (query) => FS().parseFoodQuery(String(query ?? ""));
export const isEmptyQuery = (q) => FS().isEmptyQuery(q);
export const describeQuery = (q) => FS().describeQuery(q);

/** Nährwerte eines Handy-Lebensmittels (Spaltennamen der Datenbank) für die Filter. */
export const foodValues = (f) => ({
  energyKcal: f.energy_kcal,
  proteinG: f.protein_g,
  carbsG: f.carbs_g,
  fatG: f.fat_g,
  sugarG: f.sugar_g,
  fiberG: f.fiber_g,
  saltG: f.salt_g,
  saturatedFatG: f.saturated_fat_g,
});

/** Suche über Einträge; `get` liefert {name, brand, category, notes, values, usage, own}. */
export const rankedSearch = (items, query, get, limit = Infinity) => FS().searchFoods(items, query, get, limit);

/**
 * Suchtexte einer großen Liste im Hintergrund vorbereiten (1.372.0, „Suche hakt“): in kleinen Schritten,
 * damit schon der erste Buchstabe flott ist. `get` wie bei `rankedSearch`; gibt „Abbrechen“ zurück.
 */
export const warmSearch = (items, get) => FS().warmSearch(items, get);

/** Passt ein Eintrag? (ohne Tippfehler-Durchgang) */
export const matches = (like, q) => FS().matchTier(like, q) !== null;

/** Name als HTML mit fett gesetzten Treffern; `esc` maskiert den Text. */
export function highlightHtml(text, query, esc) {
  const parts = FS().highlightParts(String(text ?? ""), query);
  return parts.map((p) => (p.hit ? `<strong>${esc(p.text)}</strong>` : esc(p.text))).join("");
}

/** Stammt der Eintrag aus einem Herstellerpaket oder Open Food Facts? */
export const fromVendor = (notes) => FS().fromVendor(notes);

export const makeHay = (name, full, squashed) => FS().makeHay(name, full, squashed);
export const matchHay = (h, q, typo, notes, values) => FS().matchHay(h, q, typo, notes, values);
export const typoMap = (terms, vocab) => FS().typoMap(terms, vocab);
export const vocabularyOf = (texts) => FS().vocabularyOf(texts);

/**
 * Suche über große, vorbereitete Listen (BLS, Open Food Facts): `hayAt(i)` liefert den Suchtext
 * (`makeHay`), `valuesAt(i)` die Nährwerte (nur bei Filtern abgefragt), `vocab()` die Wörter für den
 * Tippfehler-Durchgang. Ergebnis: [{ i, tier }] ohne Sortierung.
 */
export function searchPrepared(count, q, hayAt, { valuesAt = null, vocab = null } = {}) {
  const run = (typo) => {
    const out = [];
    for (let i = 0; i < count; i++) {
      const values = q.filters.length && valuesAt ? valuesAt(i) : undefined;
      const tier = matchHay(hayAt(i), q, typo, null, values);
      if (tier !== null) out.push({ i, tier });
    }
    return out;
  };
  let hits = run(undefined);
  if (!hits.length && q.terms.length && vocab) {
    const typo = typoMap(q.terms, vocab());
    if (typo.size) hits = run(typo);
  }
  return hits;
}
