// Jumyō Stark Prinzip Mobil – Maschinendatenbank ohne PC (1.99.0, Wunsch 22.11.2026)
//  1. „Maschinen aktualisieren“: die aktuelle Liste aus dem Startpaket der Website übernehmen
//     (bei jedem Release neu erzeugt), für Konten am Handy ohne PC.
//  2. „maschinen_master.json importieren“: dieselbe Datei wie am PC (Regeln wie `machine::import_master`).
// Eigene Nummer, Notiz, Schlagworte und eigenes Foto am Handy bleiben dabei erhalten; Maschinen,
// die in der Quelle fehlen, werden nur beim Master-Import archiviert (wie am PC).

/** Spalten einer Maschine wie in der PC-Tabelle `machine` (Schema 73) */
export const MACHINE_COLUMNS = [
  "id", "manufacturer", "folder", "article_number", "category", "series", "name", "display_name",
  "machine_type", "muscle_groups", "features", "images", "product_url", "own_number", "gym_number",
  "notes", "archived", "created_at", "updated_at", "origin", "own_photo", "tags",
];
/** Felder, die am Handy gepflegt werden und beim Aktualisieren erhalten bleiben */
const KEEP = ["own_number", "notes", "tags", "own_photo"];
/** Felder, die beim Vergleich „geändert?“ zählen */
const COMPARE = ["manufacturer", "folder", "article_number", "category", "series", "name", "display_name", "machine_type", "muscle_groups", "features", "images", "product_url", "gym_number", "archived", "kind"];

const KINDS = { strength: "strength", kraft: "strength", cardio: "cardio", ausdauer: "cardio", mobility: "mobility", mobilität: "mobility", beweglichkeit: "mobility", dehnen: "mobility", functional: "functional", funktionell: "functional" };
/** Art einer Maschine wie am PC (`parse_kind` / `derive_kind` in `repo/machine.rs`): Feld „art“, sonst aus Kategorie bzw. Typ */
export function kindFrom(art, category, machineType) {
  const own = KINDS[String(art ?? "").trim().toLowerCase()];
  if (own) return own;
  const t = `${category ?? ""} ${machineType ?? ""}`.toLowerCase();
  if (t.includes("cardio")) return "cardio";
  if (t.includes("mobil") || t.includes("stretch")) return "mobility";
  return t.includes("functional") ? "functional" : "strength";
}

/**
 * Doppelte Maschinen (1.402.0): frühere ID → bleibende ID (DHZ FUSION PRO = PRESTIGE PRO, Teca EasyTone = Legs & Glutes).
 * Gleiche Liste wie am PC (`src-tauri/core/data/maschinen-vereint.json`, geprüft in machinesync.test.mjs).
 */
export const MERGED_MACHINES = {
  "dhz-e7036-prestige": "dhz-e7036-fusion",
  "dhz-e7037-prestige": "dhz-e7037-fusion",
  "dhz-e7038-prestige": "dhz-e7038-fusion",
  "dhz-e7039-prestige": "dhz-e7039-fusion",
  "dhz-e7041-prestige": "dhz-e7041-fusion",
  "dhz-e7042-prestige": "dhz-e7042-fusion",
  "dhz-e7043-prestige": "dhz-e7043-fusion",
  "dhz-e7044-prestige": "dhz-e7044-fusion",
  "dhz-e7045-prestige": "dhz-e7045-fusion",
  "dhz-e7047-prestige": "dhz-e7047-fusion",
  "dhz-e7050-prestige": "dhz-e7050-fusion",
  "dhz-e7051-prestige": "dhz-e7051-fusion",
  "dhz-e7054-prestige": "dhz-e7054-fusion",
  "dhz-e7055-prestige": "dhz-e7055-fusion",
  "dhz-e7056-prestige": "dhz-e7056-fusion",
  "dhz-e7057-prestige": "dhz-e7057-fusion",
  "dhz-e7061-prestige": "dhz-e7061-fusion",
  "dhz-e7062-prestige": "dhz-e7062-fusion",
  "dhz-e7063-prestige": "dhz-e7063-fusion",
  "dhz-e7065-prestige": "dhz-e7065-fusion",
  "dhz-e7067-prestige": "dhz-e7067-fusion",
  "dhz-e7077-prestige": "dhz-e7077-fusion",
  "dhz-e7077s-prestige": "dhz-e7077s-fusion",
  "teca-ete160-lg": "teca-ete160",
  "teca-ete170-lg": "teca-ete170",
  "teca-ete180-lg": "teca-ete180",
  "teca-ete230-lg": "teca-ete230",
  "teca-ete300-lg": "teca-ete300",
  "teca-ete310-lg": "teca-ete310",
  "teca-ete320-lg": "teca-ete320",
};

const blank = (v) => v === null || v === undefined || String(v).trim() === "" || v === "[]";

/**
 * Neue Liste aus `current` und `incoming` (Zeilen wie `machine`). Ergebnis
 * { machines, added, updated, unchanged, archived }.
 */
export function mergeMachines(current, incoming, { archiveMissing = false, now = new Date() } = {}) {
  const iso = now.toISOString();
  const byId = new Map(current.map((m) => [m.id, m]));
  const seen = new Set();
  const out = [];
  // Steht die bleibende Maschine in der Quelle, zählt die frühere nicht mehr (auch nicht aus einer älteren Liste)
  const ids = new Set(incoming.map((m) => m?.id));
  const isDouble = (id) => ids.has(MERGED_MACHINES[id]);
  let added = 0;
  let updated = 0;
  let unchanged = 0;
  for (const m of incoming) {
    if (!m?.id || seen.has(m.id) || isDouble(m.id)) continue;
    seen.add(m.id);
    const old = byId.get(m.id);
    if (!old) {
      out.push({ ...m, tags: m.tags ?? "[]", created_at: m.created_at ?? iso, updated_at: m.updated_at ?? iso });
      added += 1;
      continue;
    }
    const next = { ...old, ...m };
    for (const k of KEEP) if (!blank(old[k])) next[k] = old[k];
    // Gewählte Art bleibt; „strength“ war bis 24.12.2026 im Startpaket bei allen Maschinen falsch vorbelegt
    if (!blank(old.kind) && (old.kind !== "strength" || blank(m.kind))) next.kind = old.kind;
    if (COMPARE.some((k) => String(next[k] ?? "") !== String(old[k] ?? ""))) {
      next.updated_at = iso;
      updated += 1;
    } else {
      next.updated_at = old.updated_at;
      unchanged += 1;
    }
    out.push(next);
  }
  let archived = 0;
  for (const old of current) {
    if (seen.has(old.id)) continue;
    // eigene (am Handy bzw. in der App angelegte) Maschinen bleiben immer
    if ((archiveMissing || isDouble(old.id)) && old.origin !== "app" && !old.archived) {
      out.push({ ...old, archived: 1, updated_at: iso });
      archived += 1;
    } else out.push(old);
  }
  return { machines: out, added, updated, unchanged, archived };
}

/** Text der Muskelgruppe, den eine Übung beim Anlegen von der Maschine bekommt (wie `buildMachineExercise`) */
const muscleText = (m) => {
  try {
    const l = JSON.parse(m?.muscle_groups ?? "[]");
    return Array.isArray(l) && l.length ? [...l.join(", ")].slice(0, 60).join("") : null;
  } catch {
    return null;
  }
};

/**
 * Muskelangaben berichtigt (1.399.0, wie `follow_muscles` am PC): Übungen, die ihren Text beim Anlegen unverändert
 * von der Maschine übernommen haben, gehen mit; von Hand geänderte Angaben bleiben. Liefert die neue Liste.
 */
export function followMuscles(before, after, exercises, now = new Date()) {
  const alt = new Map(before.map((m) => [m.id, muscleText(m)]));
  const neu = new Map();
  for (const m of after) {
    const a = alt.get(m.id);
    const b = muscleText(m);
    if (a && b && a !== b) neu.set(m.id, [a, b]);
  }
  return exercises.map((e) => {
    const x = e.machine_id ? neu.get(e.machine_id) : null;
    return x && e.muscle_group === x[0] ? { ...e, muscle_group: x[1], updated_at: now.toISOString() } : e;
  });
}

/** Maschinen aus dem Startpaket (kompaktes Format: Spalten + Zeilen). */
export function machinesFromStartpaket(doc) {
  const t = doc?.tables?.machine;
  if (!t) return [];
  if (Array.isArray(t)) return t;
  return t.r.map((row) => Object.fromEntries(t.c.map((c, i) => [c, row[i]])));
}

const clean = (v) => {
  const s = v === null || v === undefined ? "" : String(v).trim();
  return s === "" ? null : s;
};
const list = (v) => [...new Set((Array.isArray(v) ? v : []).map((x) => String(x).trim()).filter(Boolean))];
/** Bildpfade wie am PC: relativ, ohne „..“, mit Bild-Endung */
const IMAGE_EXT = /\.(jpe?g|png|webp|gif|avif)$/i;
const imagePath = (p) => {
  const s = String(p ?? "").trim().replace(/\\/g, "/");
  return s && !s.startsWith("/") && !/^[a-z]:/i.test(s) && !s.split("/").includes("..") && IMAGE_EXT.test(s) ? s : null;
};

/**
 * `maschinen_master.json` lesen (wie `MasterMachine` in `repo/machine.rs`). Ergebnis
 * { machines, skipped } oder { error }.
 */
export function parseMaster(text) {
  let d;
  try {
    d = JSON.parse(text);
  } catch {
    return { error: "Die Datei ist keine gültige maschinen_master.json (kein JSON)." };
  }
  if (!Array.isArray(d?.maschinen)) return { error: "Die Datei ist keine gültige maschinen_master.json (Liste „maschinen“ fehlt)." };
  const machines = [];
  const skipped = [];
  const ids = new Set();
  for (const m of d.maschinen) {
    const id = clean(m?.id);
    const name = clean(m?.name);
    if (!id || id.length > 120) {
      skipped.push(`${name ?? "?"}: ohne gültige ID`);
      continue;
    }
    if (ids.has(id)) {
      skipped.push(`${name ?? id}: doppelte ID`);
      continue;
    }
    if (!name || !clean(m.hersteller) || !clean(m.kategorie)) {
      skipped.push(`${name ?? id}: Name, Hersteller oder Kategorie fehlt`);
      continue;
    }
    ids.add(id);
    const series = clean(m.serie) ?? "";
    machines.push({
      id,
      manufacturer: clean(m.hersteller),
      folder: clean(m.ordner) ?? clean(m.hersteller),
      article_number: clean(m.artikelnummer),
      category: clean(m.kategorie),
      series,
      name,
      display_name: clean(m.anzeigename) ?? name,
      machine_type: clean(m.typ) ?? "",
      muscle_groups: JSON.stringify(list(m.muskelgruppen)),
      features: JSON.stringify(list(m.besonderheiten)),
      images: JSON.stringify(list(m.bilder).map(imagePath).filter(Boolean)),
      product_url: clean(m.produkt_url),
      own_number: clean(m.eigene_nummer),
      gym_number: clean(m.dasgym_nummer),
      notes: clean(m.notiz),
      archived: 0,
      origin: "import",
      kind: kindFrom(m.art, m.kategorie, m.typ),
    });
  }
  return { machines, skipped };
}

/** „12 neu, 3 geändert, 2 archiviert“ */
export function describeMerge(r, skipped = []) {
  const parts = [`${r.added} neu`, `${r.updated} geändert`, `${r.unchanged} unverändert`];
  if (r.archived) parts.push(`${r.archived} archiviert`);
  return `Maschinen: ${parts.join(", ")}${skipped.length ? ` · ${skipped.length} übersprungen` : ""}.`;
}
