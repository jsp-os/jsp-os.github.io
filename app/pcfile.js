// Jumyō Stark Prinzip Mobil – kleinere Austauschdateien (1.395.0, Wunsch des Nutzers 27.12.2026).
//
// Drei Dinge machen die Dateien klein:
// - gepackt (gzip) in beide Richtungen, erkannt am Inhalt; ungepackte Dateien bleiben lesbar,
// - PC → Handy: nur was sich seit der zuletzt geladenen Datei geändert hat (`phone_delta.rs` am PC),
// - Handy → PC: ohne Zeilen, die der PC laut seiner letzten Datei schon gleich oder neuer hat.
//
// Damit das Handy eine Änderungsdatei anwenden kann, hebt es die geladenen Dateien auf (`pcbase`): die letzte
// vollständige und darauf die Änderungen. Der Katalog kennt die Kennung (`fileId`) nur, wenn das gelungen ist;
// die Rückgabedatei nennt sie dem PC. Ohne Kennung schickt der PC wieder alles.
import * as store from "./store.js";
import { pcAtLeast } from "./syncrule.js";

export const FULL_FORMAT = "performance-os-export";
export const DELTA_FORMAT = "performance-os-delta";
export const BASE_KEY = "pcbase";
const NEED_FULL = "Bitte am PC unter Import/Export „Vollständige Handy-Datei ablegen“ antippen und diese Datei laden.";

export const canPack = () => typeof DecompressionStream !== "undefined" && typeof CompressionStream !== "undefined";
const isGzip = (bytes) => bytes[0] === 0x1f && bytes[1] === 0x8b;

/** Text einer Austauschdatei, gepackt oder nicht. `buf` = ArrayBuffer */
export async function textOf(buf) {
  if (!isGzip(new Uint8Array(buf, 0, Math.min(2, buf.byteLength)))) return new TextDecoder("utf-8").decode(buf);
  if (typeof DecompressionStream === "undefined") throw new Error("Dieses Gerät kann die gepackte Datei nicht entpacken (iOS 16.4 oder neuer nötig).");
  try {
    return await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"))).text();
  } catch {
    throw new Error("Die Datei ist beschädigt oder unvollständig. Bitte noch einmal aus Google Drive sichern.");
  }
}

/** Text packen; ohne Unterstützung im Browser unverändert. */
export async function pack(text) {
  const blob = new Blob([text], { type: "application/json" });
  if (!canPack()) return blob;
  const buf = await new Response(blob.stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer();
  return new Blob([buf], { type: "application/json" });
}

const parse = (text) => {
  try {
    return JSON.parse(text);
  } catch {
    throw new Error("Die Datei ist keine gültige JSON-Datei.");
  }
};

/** Änderungsdatei auf den Stand der Grundlage anwenden (beide im Kompaktformat). Prüft die Zeilenzahlen. */
export function applyDelta(base, delta) {
  const bad = () => new Error(`Die Änderungen passen nicht zum Stand am Handy. ${NEED_FULL}`);
  const tables = { ...base.tables };
  const names = new Set([...Object.keys(delta.tables ?? {}), ...Object.keys(delta.delta?.removed ?? {})]);
  for (const name of names) {
    const old = tables[name];
    const add = delta.tables?.[name];
    if (!old?.k || (add && (String(add.c) !== String(old.c) || String(add.k) !== String(old.k)))) throw bad();
    const at = old.k.map((c) => old.c.indexOf(c));
    const keyOf = (row) => JSON.stringify(at.map((i) => row[i]));
    const rows = new Map(old.r.map((r) => [keyOf(r), r]));
    for (const k of delta.delta?.removed?.[name] ?? []) rows.delete(JSON.stringify(k));
    for (const r of add?.r ?? []) rows.set(keyOf(r), r);
    tables[name] = { ...old, r: [...rows.values()] };
  }
  const counts = delta.delta?.counts ?? {};
  if (Object.keys(counts).length !== Object.keys(tables).length || Object.entries(counts).some(([n, c]) => tables[n]?.r.length !== c)) throw bad();
  const { delta: _, ...head } = delta;
  return { ...head, format: FULL_FORMAT, tables };
}

/**
 * Gewählte Datei lesen. Liefert { doc, parts, deltaRows }: `doc` = vollständiger Stand wie bisher, `parts` =
 * aufzuhebende Dateien (null = nichts aufheben), `deltaRows` = Zahl der geänderten Zeilen (null = vollständig).
 */
export async function readPcFile(file, saved) {
  const buf = await file.arrayBuffer();
  const doc = parse(await textOf(buf));
  if (doc?.format !== DELTA_FORMAT) return { doc, deltaRows: null, parts: doc?.id && doc.compact && canPack() ? [{ id: doc.id, buf }] : null };
  const bases = new Set(doc.delta?.bases ?? []);
  const have = saved?.parts ?? [];
  // die früheste passende Datei nehmen: dann bleiben nur wenige Teile aufgehoben
  const i = have.findIndex((p) => bases.has(p.id));
  if (i < 0) {
    if (have.at(-1)?.id === doc.id) return { doc, deltaRows: 0, parts: null, same: true };
    throw new Error(`Diese Datei enthält nur Änderungen, und der passende Stand fehlt am Handy. ${NEED_FULL}`);
  }
  const keep = have.slice(0, i + 1);
  const full = applyDelta(await replay(keep), doc);
  const deltaRows = Object.values(doc.tables ?? {}).reduce((n, t) => n + t.r.length, 0) + Object.values(doc.delta.removed ?? {}).reduce((n, l) => n + l.length, 0);
  return { doc: full, deltaRows, parts: [...keep, { id: doc.id, buf }] };
}

/** Aufgehobene Dateien der Reihe nach anwenden */
async function replay(parts) {
  let doc = null;
  for (const p of parts) {
    const next = parse(await textOf(p.buf));
    doc = doc ? applyDelta(doc, next) : next;
  }
  return doc;
}

export const savedBase = () => store.get(BASE_KEY).catch(() => null);

/** Geladene Dateien aufheben. Liefert, ob das Handy damit Änderungsdateien annehmen kann. */
export async function saveBase(parts) {
  try {
    await store.setDirect(BASE_KEY, parts ? { parts } : null);
    return Boolean(parts);
  } catch {
    // z. B. Speicher voll: dann eben weiter mit vollständigen Dateien
    await store.setDirect(BASE_KEY, null).catch(() => undefined);
    return false;
  }
}

/** Kennung dieses Handys für den PC (zufällig, je Installation) */
export async function deviceId(uuid) {
  const old = await store.getGlobal("phoneDevice").catch(() => null);
  if (typeof old === "string" && old) return old;
  const id = uuid();
  await store.setGlobal("phoneDevice", id);
  return id;
}

/** Angaben für die Rückgabedatei; null, solange der PC keine Dateien mit Kennung schreibt. */
export const receipt = (catalog) => (catalog?.phoneDevice ? { device: catalog.phoneDevice, base: catalog.fileId ?? null } : null);

// ------------------------------------------------------------------ Handy → PC

/** Zeilen einer Tabelle laut letzter Datei vom PC (ohne Handy-Änderungen) */
function pcRows(catalog, name) {
  if (name === "food") return [...(catalog?.nutrition?.foods ?? []), ...(catalog?.pc?.archived_food ?? [])];
  if (name === "machine") return catalog?.machines ?? [];
  if (name === "exercise") return catalog?.exercises ?? [];
  if (name === "sport") return catalog?.sports ?? [];
  return catalog?.pc?.[name] ?? [];
}

/** Der PC würde diese Zeile ohnehin nicht übernehmen: er hat sie gleich alt oder neuer, ohne Zeitstempel gleich. */
function pcHas(pc, row) {
  if (!pc) return false;
  if (row.updated_at) return pcAtLeast(pc.updated_at, row.updated_at);
  return Object.entries(row).every(([k, v]) => k in pc && (pc[k] ?? null) === (v ?? null));
}

/**
 * Weglassen, was der PC laut seiner letzten Datei schon hat. Eine weggelassene Zeile bleibt, wenn eine gesendete
 * auf sie verweist (der PC prüft die Verweise) – außer dem Gym eines Trainings: Das ergänzt der PC selbst, und
 * seine Fotos wären sonst jedes Mal dabei. `catalog` = Stand vom PC ohne Handy-Änderungen.
 */
export function withoutKnown(tables, catalog) {
  if (!catalog?.fileId) return tables;
  const packs = new Map((catalog.pc?.vendor_package ?? []).map((p) => [p.package_key, p.version]));
  const knownPacks = new Set((tables.vendor_package ?? []).filter((p) => packs.get(p.package_key) === p.version).map((p) => p.id));
  const kept = {};
  const left = new Map();
  for (const [name, rows] of Object.entries(tables)) {
    const key = name === "settings" ? "key" : "id";
    const pc = new Map(pcRows(catalog, name).map((r) => [r[key], r]));
    kept[name] = rows.filter((r) => {
      const known =
        name === "vendor_package" ? knownPacks.has(r.id) : name === "vendor_package_item" ? knownPacks.has(r.package_id) : name !== "deleted_record" && pcHas(pc.get(r[key]), r);
      if (known && key === "id") left.set(r.id, { name, row: r });
      return !known;
    });
  }
  const need = (name, rows) => {
    for (const r of rows)
      for (const [col, v] of Object.entries(r)) {
        if (!col.endsWith("_id") || typeof v !== "string" || (name === "workout" && col === "gym_id")) continue;
        const l = left.get(v);
        if (!l || l.row === r) continue;
        left.delete(v);
        kept[l.name].push(l.row);
        need(l.name, [l.row]);
      }
  };
  for (const name of Object.keys(kept)) if (name !== "deleted_record") need(name, [...kept[name]]);
  return Object.fromEntries(Object.entries(kept).filter(([, rows]) => rows.length));
}

/** „32,3 MB“ bzw. „84 KB“ */
export const sizeText = (bytes) => (bytes >= 1e6 ? `${(bytes / 1e6).toLocaleString("de-DE", { maximumFractionDigits: 1 })} MB` : `${Math.max(1, Math.round(bytes / 1000)).toLocaleString("de-DE")} KB`);
