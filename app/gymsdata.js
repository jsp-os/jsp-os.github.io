// Jumyō Stark Prinzip Mobil – Meine Gyms (1.60.0), reine Logik ohne Oberfläche.
//
// Daten vom PC: Tabellen `gym` und `gym_machine` aus der Exportdatei (catalog.pc), aktives Gym aus
// den Einstellungen (`training.active_gym`). Am Handy angelegte oder geänderte Einträge liegen in
// `local` (id → { row, sent }), Löschungen als Löschvermerk; sie gehen mit der Rückgabedatei an den
// PC. Prüfregeln wie im Rust-Kern (`repo/gym.rs`). Das gewählte Gym am Handy bleibt am Handy
// (`local.active`). Referenz-Studio „dasGym Wien“ (Paket-ID `dasgym-wien`) lässt sich nicht löschen.
import { deletionYields, localYields } from "./syncrule.js";

/** Tag in Ortszeit „JJJJ-MM-TT“ (1.396.1, vorher UTC: kurz nach Mitternacht der Vortag) */
const localDay = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export const GYM_COLUMNS = ["id", "name", "address", "contact", "member_number", "website", "photo", "package_id", "sort_order", "archived", "created_at", "updated_at", "phone", "email", "social", "access_code", "access_code_back", "amenities", "amenities_note"];
export const ENTRY_COLUMNS = ["id", "gym_id", "machine_id", "number", "note", "created_at", "updated_at"];
export const REFERENCE_PACKAGE = "dasgym-wien";
export const MAX_PHOTO_CHARS = 600000;
/** Zutrittscode (1.78.0, wie `gym::MAX_ACCESS_CODE_CHARS` am PC, Migration 0070): Bild als data-URL */
export const MAX_ACCESS_CODE_CHARS = 800000;
/** Längste Seite des gespeicherten Zutrittscodes in Pixeln (wie `ACCESS_CODE_MAX_SIDE` am PC) */
export const ACCESS_CODE_MAX_SIDE = 1600;
/** Rahmen (1.80.0) beim Hinterlegen des Zutrittscodes (wie `ACCESS_CODE_FRAMES` am PC 1.0.166). */
export const ACCESS_CODE_FRAMES = [
  { id: "whole", label: "Ganzes Bild", aspect: 0 },
  { id: "barcode", label: "Barcode", aspect: 3 },
  { id: "card", label: "Karte", aspect: 85.6 / 54 },
  { id: "qr", label: "QR-Code", aspect: 1 },
];


/** Zielgröße für das Bild des Zutrittscodes wie `accessCodeSize` am PC (nie vergrößern). */
export function accessCodeSize(width, height, max = ACCESS_CODE_MAX_SIDE) {
  if (!(width > 0) || !(height > 0)) return { width: 0, height: 0 };
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}
export const REFERENCE_NAME = "dasGym Wien";
/** Zeitstempel des Referenz-Studios, solange es nur am Handy besteht (der PC legt es selbst an). */
const REFERENCE_TS = "2026-11-20T00:00:00.000Z";

export function emptyGymsLocal() {
  // aliases (1.138.0): gemerkte Entscheidungen für fremde Maschinen aus geteilten Gyms (ID → eigene ID bzw. „-“)
  return { gyms: {}, entries: {}, deleted: {}, active: null, aliases: {} };
}

export function gymsState(saved) {
  return { ...emptyGymsLocal(), ...(saved ?? {}) };
}

const isGone = (local, table, id) => Boolean(local.deleted[`${table}:${id}`]);

// ------------------------------------------------------------------ Feste IDs (wie `gym::stable_id` am PC)

const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

/** SHA-256 (synchron, für feste IDs) – Ergebnis als Bytes. */
export function sha256(text) {
  const msg = new TextEncoder().encode(text);
  const len = msg.length;
  const total = Math.ceil((len + 9) / 64) * 64;
  const buf = new Uint8Array(total);
  buf.set(msg);
  buf[len] = 0x80;
  const bits = len * 8;
  const dv = new DataView(buf.buffer);
  dv.setUint32(total - 8, Math.floor(bits / 0x100000000));
  dv.setUint32(total - 4, bits >>> 0);
  const h = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
  const w = new Uint32Array(64);
  const rotr = (x, n) => (x >>> n) | (x << (32 - n));
  for (let off = 0; off < total; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i++) {
      const t1 = (hh + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) >>> 0;
      const t2 = ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
      hh = g;
      g = f;
      f = e;
      e = (d + t1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (t1 + t2) >>> 0;
    }
    h[0] += a;
    h[1] += b;
    h[2] += c;
    h[3] += d;
    h[4] += e;
    h[5] += f;
    h[6] += g;
    h[7] += hh;
  }
  const out = new Uint8Array(32);
  const ov = new DataView(out.buffer);
  for (let i = 0; i < 8; i++) ov.setUint32(i * 4, h[i]);
  return out;
}

/** UUID v8 aus einem Text (wie `stable_id` im Rust-Kern). */
export function stableId(seed) {
  const b = sha256(seed).slice(0, 16);
  b[6] = (b[6] & 0x0f) | 0x80;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`;
}

export const entryId = (gymId, machineId) => stableId(`gym_machine:${gymId}:${machineId}`);

export const REFERENCE_ID = stableId(`gym:${REFERENCE_PACKAGE}`);

/** Liefert der PC das Referenz-Studio schon? Sonst entsteht es am Handy aus den dasGym-Nummern. */
const pcHasReference = (catalog) => (catalog?.pc?.gym ?? []).some((r) => r.id === REFERENCE_ID || r.package_id === REFERENCE_PACKAGE);

function virtualReference(catalog) {
  if (pcHasReference(catalog)) return null;
  return { id: REFERENCE_ID, name: REFERENCE_NAME, address: null, contact: null, member_number: null, website: null, photo: null, package_id: REFERENCE_PACKAGE, sort_order: -1, archived: 0, created_at: REFERENCE_TS, updated_at: REFERENCE_TS };
}

function virtualEntries(catalog) {
  if (pcHasReference(catalog)) return [];
  return virtualEntriesAll(catalog);
}

/** Einträge des Referenz-Studios aus den dasGym-Nummern der Maschinen. */
function virtualEntriesAll(catalog, gymId = REFERENCE_ID) {
  return (catalog?.machines ?? [])
    .filter((m) => !m.archived && String(m.gym_number ?? "").trim())
    .map((m) => ({ id: entryId(gymId, m.id), gym_id: gymId, machine_id: m.id, number: String(m.gym_number).trim(), note: null, created_at: REFERENCE_TS, updated_at: REFERENCE_TS }));
}

/** Das Referenz-Studio, das bisher nur am Handy besteht, für eine Änderung in die eigene Ablage übernehmen. */
function materialize(catalog, local, gymId) {
  if (gymId !== REFERENCE_ID || local.gyms[gymId]) return;
  const v = virtualReference(catalog);
  if (v) local.gyms[gymId] = { row: v, sent: false };
}

// ------------------------------------------------------------------ Mitgelieferte Studios (1.97.0)

/** Wie `gym::BUILTIN_PACKAGES` am PC (1.0.174): stehen in jeder Installation zur Auswahl. */
export const BUILTIN_PACKAGES = [
  {"format":"lifespan-studio","version":1,"id":"gruenblick-private-gym-01a1f8bc","name":"Grünblick Private Gym","address":"Meiereistraße 14 1020 Wien, Austria","website":"https://www.value-one.com/de/Projekte/Gruenblick-im-Viertel-Zwei_project_1651","created":"2026-11-22","machines":[{"machine":"technogym-dbh0","number":"1","name":"Artis Synchro"},{"machine":"technogym-dfc-dge","number":"2","name":"Excite+ Bike"},{"machine":"technogym-djr0ndt","number":"3","name":"Skillrow"},{"machine":"technogym-mnbc","number":"4","name":"Selection 700 Abdominal Crunch"},{"machine":"technogym-mnfc","number":"5","name":"Selection 700 Chest Press"},{"machine":"technogym-mnoc","number":"6","name":"Selection 700 Dual Abductor / Adductor"},{"machine":"technogym-mnmc","number":"7","name":"Selection 700 Dual Leg Curl / Extension"},{"machine":"technogym-mnnc","number":"8","name":"Selection 700 Dual Pectoral / Reverse Fly"},{"machine":"technogym-mnlc","number":"9","name":"Selection 700 Lat Machine"}]},
];

/**
 * Mitgelieferte Studios einmal anlegen (wie `gym::ensure_builtin` am PC; gleiche ID `gym:<paket-id>`,
 * deshalb nie doppelt). Übersprungen, wenn der PC es schon liefert, es gelöscht wurde oder ein Studio
 * gleichen Namens besteht; ohne eine seiner Maschinen im Katalog erst später. Liefert true bei Änderung.
 */
export function ensureBuiltin(catalog, local, now = new Date()) {
  const l = local;
  l.builtin = Array.isArray(l.builtin) ? l.builtin : [];
  let changed = false;
  const machines = new Set((catalog?.machines ?? []).map((m) => m.id));
  for (const pkg of BUILTIN_PACKAGES) {
    if (l.builtin.includes(pkg.id)) continue;
    const gymId = stableId(`gym:${pkg.id}`);
    const all = [...(catalog?.pc?.gym ?? []), ...Object.values(l.gyms ?? {}).map((e) => e.row)];
    const name = String(pkg.name).trim().toLowerCase();
    const known = all.some((g) => g.id === gymId || String(g.name ?? "").trim().toLowerCase() === name);
    if (known || isGone(gymsState(l), "gym", gymId)) {
      l.builtin.push(pkg.id);
      changed = true;
      continue;
    }
    if (!pkg.machines.some((m) => machines.has(m.machine))) continue;
    installPackage(catalog, l, pkg, now);
    l.builtin.push(pkg.id);
    changed = true;
  }
  return changed;
}

/** Alle Gyms (PC + Handy, Handy gewinnt), Referenz zuerst, dann nach Name. */
export function gymList(catalog, local) {
  const l = gymsState(local);
  const map = new Map((catalog?.pc?.gym ?? []).map((r) => [r.id, r]));
  const ref = virtualReference(catalog);
  if (ref) map.set(ref.id, ref);
  for (const e of Object.values(l.gyms)) map.set(e.row.id, e.row);
  return [...map.values()]
    .filter((g) => !isGone(l, "gym", g.id) && !g.archived)
    .sort((a, b) => Number(b.package_id === REFERENCE_PACKAGE) - Number(a.package_id === REFERENCE_PACKAGE) || String(a.name).localeCompare(String(b.name), "de"));
}

/**
 * Zeilen der Gyms mit diesen IDs (auch archivierte und das Referenz-Studio) für die Rückgabedatei
 * der Trainings (Handy 1.65.0): Der PC braucht das Gym, auf das eine Einheit verweist.
 */
export function gymRowsFor(catalog, local, ids) {
  const want = new Set([...ids].filter(Boolean));
  if (!want.size) return [];
  const l = gymsState(local);
  const map = new Map((catalog?.pc?.gym ?? []).map((r) => [r.id, r]));
  const ref = virtualReference(catalog);
  if (ref) map.set(ref.id, ref);
  for (const e of Object.values(l.gyms)) map.set(e.row.id, e.row);
  return [...want].map((id) => map.get(id)).filter(Boolean).map((r) => pick(r, GYM_COLUMNS));
}

/** Alle Gyms mit Namen (auch archivierte) – für die Anzeige in der Einheitenliste. */
export function gymNames(catalog, local) {
  const l = gymsState(local);
  const map = new Map((catalog?.pc?.gym ?? []).map((r) => [r.id, r.name]));
  const ref = virtualReference(catalog);
  if (ref) map.set(ref.id, ref.name);
  for (const e of Object.values(l.gyms)) map.set(e.row.id, e.row.name);
  return map;
}

/** Maschinenliste eines Gyms (PC + Handy). */
export function gymEntries(catalog, local, gymId) {
  const l = gymsState(local);
  const map = new Map();
  if (gymId === REFERENCE_ID) for (const r of virtualEntries(catalog)) map.set(`${r.gym_id}|${r.machine_id}`, r);
  for (const r of catalog?.pc?.gym_machine ?? []) if (r.gym_id === gymId) map.set(`${r.gym_id}|${r.machine_id}`, r);
  for (const e of Object.values(l.entries)) if (e.row.gym_id === gymId) map.set(`${e.row.gym_id}|${e.row.machine_id}`, e.row);
  for (const r of missingReferenceEntries(catalog, gymId, map)) map.set(`${r.gym_id}|${r.machine_id}`, r);
  return [...map.values()].filter((r) => !isGone(l, "gym_machine", r.id));
}

/**
 * Maschinen mit dasGym-Nummer, die in der Liste des Referenz-Studios vom PC noch fehlen (Handy 1.134.0,
 * wie `gym::ensure_reference` am PC): z. B. eine neue Maschine, wenn der PC die Liste seit dem Anlegen
 * noch nicht ergänzt hat. Vom Benutzer am PC entfernte Einträge (Löschvermerk) bleiben weg.
 */
function missingReferenceEntries(catalog, gymId, map) {
  const pcRef = (catalog?.pc?.gym ?? []).find((r) => r.id === gymId && (r.id === REFERENCE_ID || r.package_id === REFERENCE_PACKAGE));
  if (!pcRef) return [];
  const removed = new Set((catalog?.pc?.deleted_record ?? []).filter((d) => d.table_name === "gym_machine").map((d) => d.record_id));
  return virtualEntriesAll(catalog, gymId).filter((r) => !map.has(`${r.gym_id}|${r.machine_id}`) && !removed.has(r.id));
}

/** Aktives Gym: Wahl am Handy, sonst die vom PC, sonst das Referenz-Studio, sonst das erste. */
export function activeGymId(catalog, local, pcActive = null) {
  const list = gymList(catalog, local);
  const l = gymsState(local);
  for (const id of [l.active, pcActive]) if (id && list.some((g) => g.id === id)) return id;
  return (list.find((g) => g.package_id === REFERENCE_PACKAGE) ?? list[0])?.id ?? null;
}

export const numberCompare = (a, b) => {
  if (a && !b) return -1;
  if (!a && b) return 1;
  if (!a || !b) return 0;
  return String(a).localeCompare(String(b), "de", { numeric: true, sensitivity: "base" });
};

/**
 * Katalog für die Maschinenauswahl im Training: nur die Maschinen des Gyms (bzw. mit `all` alle),
 * die Studionummer steht als `gym_number` (so zeigen Suche und Liste sie wie gewohnt), die eigene
 * Nummer bleibt. Ohne Einträge: Katalog unverändert.
 */
export function gymCatalog(catalog, entries, { all = false } = {}) {
  if (!entries?.length) return catalog;
  const nr = new Map(entries.map((e) => [e.machine_id, e.number?.trim() || null]));
  const machines = catalog.machines
    .filter((m) => all || nr.has(m.id))
    // im Gym: nur dessen Nummer (die eigene Nummer gilt fürs eigene Studio); sonst die eigene Nummer
    .map((m) => (nr.has(m.id) ? { ...m, own_number: null, gym_number: nr.get(m.id) } : { ...m, gym_number: null }));
  return { ...catalog, machines };
}

// ------------------------------------------------------------------ Ausstattung (1.189.0, wie PC 1.0.257 Migration 0087)

/** Höchstens so viele Punkte (wie `gym::MAX_AMENITIES`). */
export const MAX_AMENITIES = 80;

/** Ausstattung eines Gyms als Liste von Schlüsseln (in der Tabelle als JSON-Text gespeichert). */
export function amenitiesOf(g) {
  const v = g?.amenities;
  if (Array.isArray(v)) return v.map(String);
  try {
    const list = JSON.parse(String(v ?? "[]"));
    return Array.isArray(list) ? list.map(String) : [];
  } catch {
    return [];
  }
}

/** Ausstattung prüfen wie `gym::check_amenities`: Schlüssel a–z, 0–9, _, ohne Doppelte. Ergebnis JSON-Text oder null bei Fehler. */
export function checkAmenities(list) {
  const out = [];
  for (const raw of list ?? []) {
    const key = String(raw ?? "").trim();
    if (!/^[a-z0-9_]{1,40}$/.test(key)) return null;
    if (!out.includes(key)) out.push(key);
  }
  return out.length > MAX_AMENITIES ? null : JSON.stringify(out);
}

function text(errors, field, value, max) {
  const t = String(value ?? "").trim();
  if (t === "") return null;
  if ([...t].length > max) {
    errors[field] = `Höchstens ${max} Zeichen erlaubt.`;
    return null;
  }
  return t;
}

/** Website als Link (wie `websiteHref` am PC). */
export function websiteHref(website) {
  const w = String(website ?? "").trim();
  if (!w) return null;
  const url = /^[a-z][a-z0-9+.-]*:/i.test(w) ? w : `https://${w}`;
  return /^https?:\/\/[^\s/]+\.[^\s]+/i.test(url) ? url : null;
}

/** Telefon als Link (wie `phoneHref` am PC). */
export function phoneHref(phone) {
  const p = String(phone ?? "").trim();
  if (!p) return null;
  const digits = p.replace(/[^\d+]/g, "").replace(/(?!^)\+/g, "");
  return /\d{3,}/.test(digits) ? `tel:${digits}` : null;
}

/** E-Mail als Link (wie `emailHref` am PC). */
export function emailHref(email) {
  const e = String(email ?? "").trim();
  return e && /^[^\s@]+@[^\s@]+\.[^\s@.]+$/.test(e) ? `mailto:${e}` : null;
}

/** Social Media als Link, wenn es eine Adresse ist; „@name“ bleibt Text (wie `socialHref` am PC). */
export function socialHref(social) {
  const s = String(social ?? "").trim();
  if (!s || s.startsWith("@")) return null;
  return websiteHref(s);
}

/** Gym speichern (neu oder ändern) wie `gym::save`. Ergebnis `{ row }` oder `{ errors }`. */
export function saveGym(catalog, local, input, uuid, now = new Date()) {
  const errors = {};
  const name = String(input.name ?? "").trim();
  if (!name || [...name].length > 120) errors.name = "Bitte einen Namen mit höchstens 120 Zeichen eingeben.";
  const address = text(errors, "address", input.address, 300);
  const contact = text(errors, "contact", input.contact, 300);
  const phone = text(errors, "phone", input.phone, 40);
  if (phone && !/^[\d +\-/()]+$/.test(phone)) errors.phone = "Bitte nur Ziffern, Leerzeichen und + - / ( ) eingeben.";
  const email = text(errors, "email", input.email, 200);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@.]+$/.test(email)) errors.email = "Bitte eine gültige E-Mail-Adresse eingeben (name@beispiel.at).";
  const social = text(errors, "social", input.social, 300);
  const member = text(errors, "member_number", input.member_number, 60);
  const website = text(errors, "website", input.website, 300);
  const photo = input.photo ? String(input.photo) : null;
  if (photo && !photo.startsWith("data:image/")) errors.photo = "Das Foto muss ein Bild sein.";
  if (photo && photo.length > MAX_PHOTO_CHARS) errors.photo = "Das Foto ist zu groß – bitte ein kleineres Bild wählen.";
  const accessCode = input.access_code ? String(input.access_code).trim() || null : null;
  if (accessCode && !accessCode.startsWith("data:image/")) errors.access_code = "Der Zutrittscode muss ein Bild sein.";
  if (accessCode && accessCode.length > MAX_ACCESS_CODE_CHARS) errors.access_code = "Das Bild des Zutrittscodes ist zu groß – bitte ein kleineres Bild wählen.";
  // Rückseite (1.82.0, PC 1.0.168 Migration 0071): gleiche Regeln
  const accessBack = input.access_code_back ? String(input.access_code_back).trim() || null : null;
  if (accessBack && !accessBack.startsWith("data:image/")) errors.access_code_back = "Die Rückseite muss ein Bild sein.";
  if (accessBack && accessBack.length > MAX_ACCESS_CODE_CHARS) errors.access_code_back = "Das Bild der Rückseite ist zu groß – bitte ein kleineres Bild wählen.";
  // Ausstattung (1.189.0): ohne Angabe bleibt die bisherige
  const amenities = input.amenities === undefined ? null : checkAmenities(amenitiesOf(input));
  if (input.amenities !== undefined && amenities === null) errors.amenities = "Die Ausstattung enthält einen ungültigen Eintrag.";
  const amenitiesNote = text(errors, "amenities_note", input.amenities_note, 500);
  if (Object.keys(errors).length) return { errors };
  const iso = now.toISOString();
  const prev = input.id ? gymList(catalog, local).find((g) => g.id === input.id) : null;
  if (input.id && !prev) return { errors: { name: "Das Gym gibt es nicht mehr." } };
  const row = {
    id: prev?.id ?? uuid(),
    name,
    address,
    contact,
    phone,
    email,
    social,
    member_number: member,
    website,
    photo,
    access_code: accessCode,
    access_code_back: accessBack,
    amenities: amenities ?? prev?.amenities ?? "[]",
    amenities_note: input.amenities === undefined ? (prev?.amenities_note ?? null) : amenitiesNote,
    package_id: prev?.package_id ?? null,
    sort_order: prev?.sort_order ?? 0,
    archived: 0,
    created_at: prev?.created_at ?? iso,
    updated_at: iso,
  };
  local.gyms[row.id] = { row, sent: false };
  delete local.deleted[`gym:${row.id}`];
  return { row };
}

/**
 * Nur den Zutrittscode eines Gyms setzen bzw. entfernen (`null`); alle anderen Angaben bleiben.
 * Ergebnis wie `saveGym`.
 */
export function setAccessCode(catalog, local, id, dataUrl, uuid, now = new Date(), side = "front") {
  const g = gymList(catalog, local).find((x) => x.id === id);
  if (!g) return { errors: { access_code: "Das Gym gibt es nicht mehr." } };
  const key = side === "back" ? "access_code_back" : "access_code";
  return saveGym(catalog, local, { ...g, id: g.id, [key]: dataUrl }, uuid, now);
}

/** Anzeige (1.82.0, wie `accessCodeImages` am PC): ohne Vorderseite gilt die Rückseite als einziges Bild. */
export function accessCodeImages(g) {
  const front = g?.access_code ?? null;
  const back = g?.access_code_back ?? null;
  return front ? { front, back } : { front: back, back: null };
}

/** Gym löschen (mit Maschinenliste); das Referenz-Studio bleibt. */
export function removeGym(catalog, local, id, now = new Date()) {
  const g = gymList(catalog, local).find((x) => x.id === id);
  if (!g) return { error: "Das Gym gibt es nicht mehr." };
  if (g.package_id === REFERENCE_PACKAGE) return { error: "dasGym Wien ist das Referenz-Studio und bleibt immer angelegt." };
  const at = now.toISOString();
  for (const e of gymEntries(catalog, local, id)) removeEntryRow(catalog, local, e, at);
  const own = local.gyms[id];
  delete local.gyms[id];
  const onPc = (catalog?.pc?.gym ?? []).some((r) => r.id === id);
  if (onPc || own?.sent) local.deleted[`gym:${id}`] = { table: "gym", id, at, sent: false };
  if (local.active === id) local.active = null;
  return {};
}

function removeEntryRow(catalog, local, row, at) {
  const own = local.entries[row.id];
  delete local.entries[row.id];
  const onPc = (catalog?.pc?.gym_machine ?? []).some((r) => r.id === row.id) || (row.gym_id === REFERENCE_ID && virtualEntries(catalog).some((r) => r.id === row.id));
  // ohne eigene Zeile stammt der Eintrag vom PC oder aus der Referenzliste (auch, wenn er am PC noch fehlt, 1.384.0)
  if (onPc || !own || own.sent) local.deleted[`gym_machine:${row.id}`] = { table: "gym_machine", id: row.id, at, sent: false };
}

/**
 * Maschine aufnehmen bzw. Nummer und Notiz setzen (wie `gym::set_machine`). Die Nummer ist je Gym
 * eindeutig. Ergebnis `{ row }` oder `{ error }`.
 */
export function setEntry(catalog, local, gymId, machineId, number, note, uuid, now = new Date()) {
  if (!gymList(catalog, local).some((g) => g.id === gymId)) return { error: "Das Gym gibt es nicht mehr." };
  const m = catalog.machines.find((x) => x.id === machineId);
  if (!m) return { error: "Die Maschine gibt es nicht." };
  const errors = {};
  const nr = text(errors, "number", number, 40);
  const nt = text(errors, "note", note, 500);
  if (errors.number || errors.note) return { error: errors.number ?? errors.note };
  const entries = gymEntries(catalog, local, gymId);
  if (nr) {
    const other = entries.find((e) => e.machine_id !== machineId && String(e.number ?? "").trim().toLowerCase() === nr.toLowerCase());
    const om = other ? catalog.machines.find((x) => x.id === other.machine_id) : null;
    if (other && om && !om.archived) return { error: `Die Nummer ${nr} hat in diesem Gym schon „${om.display_name ?? om.name}“.` };
  }
  const prev = entries.find((e) => e.machine_id === machineId);
  const iso = now.toISOString();
  materialize(catalog, local, gymId);
  const row = {
    id: prev?.id ?? entryId(gymId, machineId),
    gym_id: gymId,
    machine_id: machineId,
    number: nr,
    note: nt,
    created_at: prev?.created_at ?? iso,
    updated_at: iso,
  };
  local.entries[row.id] = { row, sent: false };
  delete local.deleted[`gym_machine:${row.id}`];
  return { row };
}

/** Mehrere Maschinen aufnehmen (vorhandene bleiben). Ergebnis: Anzahl neu. */
export function addMachines(catalog, local, gymId, machineIds, uuid, now = new Date()) {
  const have = new Set(gymEntries(catalog, local, gymId).map((e) => e.machine_id));
  let n = 0;
  for (const id of machineIds) {
    if (have.has(id)) continue;
    const r = setEntry(catalog, local, gymId, id, null, null, uuid, now);
    if (r.row) {
      have.add(id);
      n++;
    }
  }
  return n;
}

export function removeMachine(catalog, local, gymId, machineId, now = new Date()) {
  const e = gymEntries(catalog, local, gymId).find((x) => x.machine_id === machineId);
  if (e) removeEntryRow(catalog, local, e, now.toISOString());
}

export function unsentGyms(local) {
  if (!local) return 0;
  const l = gymsState(local);
  return [...Object.values(l.gyms), ...Object.values(l.entries), ...Object.values(l.deleted)].filter((e) => !e.sent).length;
}

const pick = (row, cols) => Object.fromEntries(cols.map((c) => [c, row[c] ?? null]));

/** Tabellen für die Rückgabedatei. */
export function gymTables(local, { all = false } = {}) {
  if (!local) return {};
  const l = gymsState(local);
  const out = {};
  const gyms = Object.values(l.gyms).filter((e) => all || !e.sent).map((e) => pick(e.row, GYM_COLUMNS));
  const entries = Object.values(l.entries).filter((e) => all || !e.sent).map((e) => pick(e.row, ENTRY_COLUMNS));
  if (gyms.length) out.gym = gyms;
  if (entries.length) out.gym_machine = entries;
  const del = Object.entries(l.deleted)
    .filter(([, d]) => all || !d.sent)
    .map(([key, d]) => ({ id: key, table_name: d.table, record_id: d.id, deleted_at: d.at }));
  if (del.length) out.deleted_record = del;
  return out;
}

export function markGymsSent(local) {
  if (!local) return;
  for (const part of ["gyms", "entries", "deleted"]) for (const e of Object.values(local[part] ?? {})) e.sent = true;
}

/** Nach neuen Daten vom PC: Gesendetes, das der PC mindestens so neu hat, entfällt. */
export function pruneGyms(catalog, local) {
  const l = gymsState(local);
  const parts = [
    ["gyms", "gym", (r) => r.id],
    ["entries", "gym_machine", (r) => `${r.gym_id}|${r.machine_id}`],
  ];
  for (const [part, table, key] of parts) {
    const pc = new Map((catalog?.pc?.[table] ?? []).map((r) => [key(r), r]));
    for (const [id, e] of Object.entries(l[part])) {
      // Grundsatz 12.12.2026: der neuere Stand gewinnt, auch gegen nicht übertragene Änderungen
      const r = pc.get(key(e.row));
      if (localYields(e.sent, r, e.row.updated_at)) delete l[part][id];
    }
  }
  for (const [k, d] of Object.entries(l.deleted)) {
    if (deletionYields(d, (catalog?.pc?.[d.table] ?? []).find((r) => r.id === d.id))) delete l.deleted[k];
  }
  return l;
}

// ------------------------------------------------------------------ Studio-Pakete (1.61.0, wie `gym::install_package` am PC)

export const PACKAGE_FORMAT = "lifespan-studio";
export const MAX_PACKAGE_CHARS = 2_000_000;
/** Datei mit mehreren Gyms zum Teilen (1.137.0, wie `gym::BUNDLE_FORMAT` am PC 1.0.208) */
export const BUNDLE_FORMAT = "lifespan-studios";
export const MAX_BUNDLE_CHARS = 20_000_000;

/** Paketdatei prüfen. Liefert { pkg } oder { error }. */
export function parsePackage(textValue) {
  if (String(textValue ?? "").length > MAX_PACKAGE_CHARS) return { error: "Die Paketdatei ist zu groß." };
  let pkg;
  try {
    pkg = JSON.parse(textValue);
  } catch {
    return { error: "Das ist kein gültiges Studio-Paket (keine JSON-Datei)." };
  }
  return checkPackage(pkg);
}

/**
 * Studio-Paket oder Gym-Datei mit mehreren Studios prüfen (1.137.0, wie `gym::install_file` am PC).
 * Liefert { pkgs } oder { error }.
 */
export function parseGymFile(textValue) {
  const t = String(textValue ?? "");
  if (t.length > MAX_BUNDLE_CHARS) return { error: "Die Datei ist zu groß." };
  let doc;
  try {
    doc = JSON.parse(t);
  } catch {
    return { error: "Das ist kein gültiges Studio-Paket (keine JSON-Datei)." };
  }
  if (doc?.format !== BUNDLE_FORMAT) {
    if (t.length > MAX_PACKAGE_CHARS) return { error: "Die Paketdatei ist zu groß." };
    const one = checkPackage(doc);
    return one.error ? one : { pkgs: [one.pkg] };
  }
  if (Number(doc.version) > 1) return { error: "Die Gym-Datei ist neuer als diese Version – bitte die App neu laden." };
  if (!Array.isArray(doc.studios) || !doc.studios.length) return { error: "Die Datei enthält kein Gym." };
  const pkgs = [];
  for (const p of doc.studios) {
    const one = checkPackage(p);
    if (one.error) return one;
    pkgs.push(one.pkg);
  }
  // Angaben der Maschinen (1.138.0, wie PC 1.0.209)
  const machines = (Array.isArray(doc.machines) ? doc.machines : []).filter((m) => m && typeof m.id === "string" && typeof m.name === "string");
  return { pkgs, machines };
}

function checkPackage(pkg) {
  if (!pkg || pkg.format !== PACKAGE_FORMAT) return { error: "Das ist kein Studio-Paket von Jumyō Stark Prinzip." };
  if (Number(pkg.version) > 1) return { error: "Das Studio-Paket ist neuer als diese Version – bitte die App neu laden." };
  const id = String(pkg.id ?? "");
  if (!id || id.length > 80 || !/^[a-z0-9-]+$/.test(id)) return { error: `Ungültige Paket-ID „${id}“ (nur Kleinbuchstaben, Ziffern, Bindestriche).` };
  const name = String(pkg.name ?? "").trim();
  if (!name || [...name].length > 120) return { error: "Das Paket hat keinen gültigen Namen." };
  if (!Array.isArray(pkg.machines)) return { error: "Das Paket enthält keine Maschinenliste." };
  return { pkg: { ...pkg, id, name } };
}

const short = (v, max) => {
  const t = String(v ?? "").trim();
  return t ? [...t].slice(0, max).join("") : null;
};

const sharedPhone = (v) => {
  const t = short(v, 40);
  return t && /^[\d +\-/()]+$/.test(t) ? t : null;
};
const sharedEmail = (v) => {
  const t = short(v, 200);
  return t && /^[^\s@]+@[^\s@]+\.[^\s@.]+$/.test(t) ? t : null;
};
const sharedPhoto = (v) => {
  const t = String(v ?? "").trim();
  return t.startsWith("data:image/") && t.length <= MAX_PHOTO_CHARS ? t : null;
};

/**
 * Paket installieren: Gym mit fester ID (`gym:<paket-id>`, wie am PC; „dasgym-wien“ ist das Referenz-Studio), Maschinen
 * ergänzen bzw. Nummern aktualisieren. Eigene Angaben (Mitgliedsnummer, Kontakt, Foto, Notizen) bleiben erhalten;
 * geteilte Angaben (Kontakt, Telefon, E-Mail, Social Media, Foto, Notizen, 1.137.0) füllen nur leere Felder.
 * Liefert { gymId, name, added, updated, unchanged, missing: [Namen] }.
 */
export function installPackage(catalog, local, pkg, now = new Date(), aliases = local?.aliases ?? {}) {
  const iso = now.toISOString();
  const gymId = stableId(`gym:${pkg.id}`);
  const prev = gymList(catalog, local).find((g) => g.id === gymId);
  const row = {
    ...(prev ?? { contact: null, member_number: null, photo: null, sort_order: 0, created_at: iso }),
    id: gymId,
    name: pkg.name,
    address: short(pkg.address, 300) ?? prev?.address ?? null,
    website: short(pkg.website, 300) ?? prev?.website ?? null,
    contact: prev?.contact ?? short(pkg.contact, 300),
    phone: prev?.phone ?? sharedPhone(pkg.phone),
    email: prev?.email ?? sharedEmail(pkg.email),
    social: prev?.social ?? short(pkg.social, 300),
    photo: prev?.photo ?? sharedPhoto(pkg.photo),
    // Ausstattung (1.189.0): ergänzt nur, wenn hier noch nichts abgehakt bzw. eingetragen ist
    amenities: amenitiesOf(prev).length ? prev.amenities : (checkAmenities(Array.isArray(pkg.amenities) ? pkg.amenities : []) ?? "[]"),
    amenities_note: prev?.amenities_note ?? short(pkg.amenities_note, 500),
    package_id: pkg.id,
    archived: 0,
    updated_at: iso,
  };
  if (gymId === REFERENCE_ID && prev && !prev.package_id) row.package_id = REFERENCE_PACKAGE;
  delete row.machine_count;
  local.gyms[gymId] = { row, sent: false };
  delete local.deleted[`gym:${gymId}`];
  const report = { gymId, name: pkg.name, added: 0, updated: 0, unchanged: 0, missing: [], skipped: 0 };
  const have = new Map(gymEntries(catalog, local, gymId).map((e) => [e.machine_id, e]));
  const machines = new Set((catalog?.machines ?? []).map((m) => m.id));
  const seen = new Set();
  for (const m of pkg.machines) {
    const raw = String(m?.machine ?? "").trim();
    // gemerkte Entscheidung (1.138.0, wie PC 1.0.209): zusammengeführt bzw. weggelassen
    const alias = aliases?.[raw];
    if (alias === ALIAS_SKIP) {
      report.skipped += 1;
      continue;
    }
    const mid = alias && !machines.has(raw) && machines.has(alias) ? alias : raw;
    if (!mid || seen.has(mid)) continue;
    seen.add(mid);
    if (!machines.has(mid)) {
      report.missing.push(String(m?.name ?? "").trim() || mid);
      continue;
    }
    const number = short(m?.number, 40);
    const note = short(m?.note, 500);
    const cur = have.get(mid);
    const newNote = cur && !cur.note && note;
    if (cur && (cur.number === number || number === null) && !newNote) {
      report.unchanged += 1;
      continue;
    }
    const entry = {
      id: cur?.id ?? entryId(gymId, mid),
      gym_id: gymId,
      machine_id: mid,
      number: number ?? cur?.number ?? null,
      note: cur?.note ?? note,
      created_at: cur?.created_at ?? iso,
      updated_at: iso,
    };
    local.entries[entry.id] = { row: entry, sent: false };
    delete local.deleted[`gym_machine:${entry.id}`];
    if (cur) report.updated += 1;
    else report.added += 1;
  }
  return report;
}

/** Paket-ID wie `gym::slug` am PC. */
export function slug(name) {
  const map = { ä: "ae", ö: "oe", ü: "ue", ß: "ss" };
  const out = [...String(name ?? "").toLowerCase()].map((c) => map[c] ?? (/^[a-z0-9]$/.test(c) ? c : "-")).join("");
  return out.split("-").filter(Boolean).join("-").slice(0, 60).replace(/-+$/, "");
}

/** Paket-ID eines Gyms (wie `package_of` am PC): vorhandene Paket-ID, sonst Name + Anfang der ID. */
export function packageIdOf(g) {
  if (g.package_id) return g.package_id;
  return `${slug(g.name) || "studio"}-${String(g.id).slice(0, 8).toLowerCase()}`;
}

/**
 * Gyms zum Teilen (1.137.0, wie `gym::export_share` am PC 1.0.208): alle Angaben und Maschinen mit Nummer und
 * Notiz – ohne Mitgliedsnummer und Zutrittscode. Liefert { bundle } oder { error }.
 */
export function shareBundle(catalog, local, gymIds, now = new Date()) {
  const ids = [...new Set(gymIds ?? [])];
  if (!ids.length) return { error: "Bitte mindestens ein Gym auswählen." };
  const gyms = new Map(gymList(catalog, local).map((g) => [g.id, g]));
  const byId = new Map((catalog?.machines ?? []).map((m) => [m.id, m]));
  const day = localDay(now);
  const studios = [];
  for (const id of ids) {
    const g = gyms.get(id);
    if (!g) return { error: "Ein gewähltes Gym gibt es nicht mehr." };
    const machines = gymEntries(catalog, local, id)
      .map((e) => ({ e, m: byId.get(e.machine_id) }))
      .filter((r) => r.m && !r.m.archived)
      .sort((a, b) => numberCompare(a.e.number, b.e.number) || String(a.m.display_name).localeCompare(String(b.m.display_name), "de"))
      .map(({ e, m }) => {
        const out = { machine: m.id, number: e.number ?? null, name: m.display_name };
        if (e.note) out.note = e.note;
        return out;
      });
    const pkg = { format: PACKAGE_FORMAT, version: 1, id: packageIdOf(g), name: g.name, address: g.address ?? null, website: g.website ?? null, created: day };
    for (const k of ["contact", "phone", "email", "social", "photo", "amenities_note"]) if (g[k]) pkg[k] = g[k];
    const amenities = amenitiesOf(g);
    if (amenities.length) pkg.amenities = amenities;
    pkg.machines = machines;
    studios.push(pkg);
  }
  // Angaben der Maschinen (1.138.0, wie PC 1.0.209); Fotos eigener Maschinen ergänzt die Oberfläche
  const shared = [];
  const seen = new Set();
  for (const st of studios)
    for (const e of st.machines) {
      if (seen.has(e.machine) || !byId.has(e.machine)) continue;
      seen.add(e.machine);
      shared.push(sharedMachineOf(catalog, byId.get(e.machine)));
    }
  return { bundle: { format: BUNDLE_FORMAT, version: 1, created: day, studios, machines: shared } };
}

/** Dateiname wie am PC: „Gyms teilen 2026-11-24.json“. */
export const shareFileName = (now = new Date()) => `Gyms teilen ${localDay(now)}.json`;

/** Wert für „weglassen“ in `aliases` (wie `gym::ALIAS_SKIP` am PC). */
export const ALIAS_SKIP = "-";

const jsonList = (v) => {
  if (Array.isArray(v)) return v.map(String);
  try {
    const a = JSON.parse(v ?? "[]");
    return Array.isArray(a) ? a.map(String) : [];
  } catch {
    return [];
  }
};

/** Maschine für die Gym-Datei (wie `SharedMachine` am PC): Stammdaten, Muskelfokus, eigenes Foto. */
export function sharedMachineOf(catalog, m) {
  const focus = (catalog?.focus?.machines?.[m.id] ?? []).map(([muscle, percent]) => ({ muscle, percent }));
  const out = {
    id: m.id,
    manufacturer: m.manufacturer ?? "",
    series: m.series ?? "",
    name: m.name ?? m.display_name ?? "",
    displayName: m.display_name ?? "",
    category: m.category ?? "",
    machineType: m.machine_type ?? "",
    muscleGroups: jsonList(m.muscle_groups),
    tags: jsonList(m.tags),
    focus,
  };
  if (m.article_number) out.articleNumber = m.article_number;
  if (m.own_photo) out.photo = m.own_photo;
  return out;
}

/** Entscheidungen merken (wie `install_file` am PC): map → eigene ID, skip → „-“, new → keine Zuordnung. */
export function rememberDecisions(local, decisions) {
  local.aliases = { ...(local.aliases ?? {}) };
  for (const d of decisions ?? []) {
    if (d.action === "map" && d.target) local.aliases[d.machine] = d.target;
    else if (d.action === "skip") local.aliases[d.machine] = ALIAS_SKIP;
    else if (d.action === "new") delete local.aliases[d.machine];
  }
  return local.aliases;
}

/** Kurzer Bericht nach der Installation (gleicher Text wie `describeInstall` am PC). */
export function describeInstall(r) {
  const parts = [`${r.added} Maschinen aufgenommen`];
  if (r.updated) parts.push(`${r.updated} Nummern aktualisiert`);
  if (r.unchanged) parts.push(`${r.unchanged} unverändert`);
  if (r.skipped) parts.push(`${r.skipped} weggelassen`);
  let s = `„${r.name}“: ${parts.join(", ")}.`;
  if (r.missing.length) {
    const shown = r.missing.slice(0, 3).join(", ");
    const more = r.missing.length > 3 ? ` und ${r.missing.length - 3} weitere` : "";
    s += ` ${r.missing.length} Maschinen fehlen in deiner Maschinendatenbank (${shown}${more}) – nach dem nächsten Import der Maschinendatenbank das Paket erneut installieren.`;
  }
  return s;
}
