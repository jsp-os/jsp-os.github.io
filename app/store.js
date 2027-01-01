// Speicher auf dem Gerät (IndexedDB). Nichts verlässt das Handy.

const DB_NAME = "lifespan-mobil";
const STORE = "kv";
let dbPromise = null;

// Konten (1.25.0): Jedes Konto hat eigene Schlüssel mit Vorsatz „<id>:“. Das Hauptkonto (vom PC,
// id "") nutzt die Schlüssel ohne Vorsatz wie bisher. Liste und aktives Konto liegen global.
let ns = "";
export const GLOBAL = "global:";
export function useAccount(id) {
  ns = id ? `${id}:` : "";
}
export const accountPrefix = () => ns;

/**
 * Verbindung zum Gerätespeicher. Das iPhone schließt sie manchmal, während die App im Hintergrund liegt
 * (WebKit-Fehler 197050, 273827). Bis 1.408.0 blieb die tote Verbindung gemerkt: Alles danach Eingetragene stand
 * nur auf dem Bildschirm. Seit 1.409.0 wird sie vergessen und neu geöffnet, sobald sie schließt oder scheitert.
 */
function open() {
  if (!dbPromise) {
    const p = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => {
        const db = req.result;
        db.onclose = () => forget(p);
        db.onversionchange = () => {
          db.close();
          forget(p);
        };
        resolve(db);
      };
      req.onerror = () => reject(req.error);
    });
    dbPromise = p;
    p.catch(() => forget(p));
  }
  return dbPromise;
}

function forget(p) {
  if (dbPromise === p) dbPromise = null;
}

/** Fehler, bei denen ein neuer Versuch hilft: Verbindung weg, nicht „Speicher voll“ oder falsche Daten. */
export function isConnectionError(e) {
  if (!e) return true; // Abbruch ohne Grund: Die Verbindung wurde mitten im Vorgang geschlossen
  if (["QuotaExceededError", "DataCloneError", "DataError"].includes(e.name)) return false;
  return ["InvalidStateError", "UnknownError", "AbortError", "TransactionInactiveError"].includes(e.name) || /connection|closing|closed|lost/i.test(e.message ?? "");
}

const RETRY_MS = [0, 120, 600];

/** Ein Vorgang; `work(os)` stellt die Anfragen und gibt eine Funktion zurück, die das Ergebnis liest. */
async function run(mode, work, skip = null) {
  let error = null;
  for (const ms of RETRY_MS) {
    if (ms) await new Promise((r) => setTimeout(r, ms));
    if (skip?.()) return undefined;
    const p = open();
    try {
      const db = await p;
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, mode);
        const read = work(tx.objectStore(STORE));
        tx.oncomplete = () => resolve(read?.());
        tx.onerror = () => reject(tx.error);
        // ohne onabort wartete das Speichern bei vollem Speicher für immer, ohne Meldung
        tx.onabort = () => reject(tx.error);
      });
    } catch (e) {
      error = e;
      if (!isConnectionError(e)) break;
      forget(p);
    }
  }
  throw error ?? new Error("Verbindung zum Gerätespeicher verloren");
}

export async function get(key) {
  return getRaw(ns + key);
}

export async function set(key, value) {
  // Nutrition mit Speichern-Knopf (1.368.0): offene Nutrition-Ansicht → nur in den Entwurf
  if (draftHook && draftHook(key, value)) return undefined;
  if (watch) await watch(key);
  return setRaw(ns + key, value);
}

let draftHook = null;
/** Entwurf (nutridraft.js): `fn(key, value)` → true = gemerkt, nicht schreiben; null = aus. */
export function setDraftHook(fn) {
  draftHook = fn;
}

/** Schreiben ohne Entwurf (Speichern des Entwurfs selbst). */
export async function setDirect(key, value) {
  if (watch) await watch(key);
  return setRaw(ns + key, value);
}

let watch = null;
/** Sofort speichern (1.131.0): vor jedem Schreiben `fn(key)` aufrufen (für „Rückgängig“); null = aus. */
export function watchWrites(fn) {
  watch = fn;
}

/** Globale Werte (Kontenliste, aktives Konto) – unabhängig vom Konto. */
export const getGlobal = (key) => getRaw(GLOBAL + key);
export const setGlobal = (key, value) => setRaw(GLOBAL + key, value);

/** Alle Daten eines Kontos löschen (nur Konten am Handy, nie das Hauptkonto). */
export async function clearAccount(id) {
  if (!id) throw new Error("Das Hauptkonto wird nicht gelöscht.");
  const prefix = `${id}:`;
  await run("readwrite", (os) => {
    const req = os.getAllKeys();
    req.onsuccess = () => {
      for (const k of req.result) if (typeof k === "string" && k.startsWith(prefix)) os.delete(k);
    };
  });
  for (const k of [...failed.keys()]) if (k.startsWith(prefix)) failed.delete(k);
  tell();
}

/** Gehört der Schlüssel zum aktuellen Konto? Hauptkonto: Schlüssel ohne Konto-Vorsatz. */
function ownKey(k) {
  if (typeof k !== "string" || k.startsWith(GLOBAL)) return false;
  if (ns) return k.startsWith(ns);
  return !/^[^:]+:/.test(k);
}

/** Alle Werte des aktuellen Kontos (Datensicherung, 1.99.0): { Schlüssel ohne Vorsatz: Wert }. */
export async function exportAccount() {
  return run("readonly", (os) => {
    const keysReq = os.getAllKeys();
    const valsReq = os.getAll();
    return () => {
      const out = {};
      // aufgehobene PC-Dateien (1.395.0) gehören nicht in die Sicherung, die Daten stehen im Katalog
      const take = (k, v) => {
        if (ownKey(k) && k !== `${ns}pcbase`) out[ns ? k.slice(ns.length) : k] = v;
      };
      keysReq.result.forEach((k, i) => take(k, valsReq.result[i]));
      // noch nicht gespeicherte Werte gehören in die Sicherung
      for (const [k, v] of failed) take(k, v);
      return out;
    };
  });
}

/** Alle Werte des aktuellen Kontos durch `values` ersetzen (Wiederherstellung, in einem Schritt). */
export async function replaceAccount(values) {
  await run("readwrite", (os) => {
    const req = os.getAllKeys();
    req.onsuccess = () => {
      for (const k of req.result) if (ownKey(k)) os.delete(k);
      for (const [k, v] of Object.entries(values)) {
        // ohne die aufgehobenen PC-Dateien braucht das Handy vom PC wieder eine vollständige
        os.put(k === "catalog" && v?.fileId ? { ...v, fileId: null } : v, ns + k);
      }
    };
  });
  for (const k of [...failed.keys()]) if (ownKey(k)) failed.delete(k);
  tell();
}

/**
 * Mehrere Werte in einem Lesevorgang (1.158.0, schnellerer Start): `{ Schlüssel: Wert|null }`.
 * `keys` ohne Konto-Vorsatz; Schlüssel mit „global:“ werden unverändert gelesen.
 */
export async function getMany(keys) {
  const full = keys.map((k) => (k.startsWith(GLOBAL) ? k : ns + k));
  return run("readonly", (os) => {
    const reqs = full.map((fk) => os.get(fk));
    return () => Object.fromEntries(keys.map((k, i) => [k, reqs[i].result ?? null]));
  });
}

async function getRaw(key) {
  return run("readonly", (os) => {
    const req = os.get(key);
    return () => req.result ?? null;
  });
}

// ------------------------------------------------------------------ Nicht gespeicherte Werte (1.409.0)

/** Schlüssel → letzter Wert, der sich nicht speichern ließ */
const failed = new Map();
/** Schlüssel → Nummer des jüngsten Schreibens: Ein Wiederholen darf nie einen neueren Wert überschreiben */
const latest = new Map();
let seq = 0;
let lastError = null;
let listener = null;

/** `fn({ count, full })` bei jeder Änderung: Zahl der nicht gespeicherten Bereiche, `full` = Speicher voll. */
export function onUnsaved(fn) {
  listener = fn;
}
export const unsavedState = () => ({ count: failed.size, full: lastError?.name === "QuotaExceededError" });
/** Nicht gespeicherte Werte mit vollem Schlüssel (für die Notkopie) */
export const unsavedEntries = () => [...failed];
const tell = () => listener?.(unsavedState());

async function setRaw(key, value) {
  const nr = ++seq;
  latest.set(key, nr);
  try {
    await run("readwrite", (os) => void os.put(value, key), () => latest.get(key) !== nr);
  } catch (e) {
    // ein neueres Schreiben desselben Bereichs trägt den Wert schon mit
    if (latest.get(key) !== nr) return;
    lastError = e;
    failed.set(key, value);
    tell();
    throw e;
  }
  if (latest.get(key) === nr && failed.delete(key)) tell();
}

/** Alles noch einmal speichern; true, wenn nichts mehr offen ist. */
export async function retryUnsaved() {
  for (const [k, v] of [...failed]) await setRaw(k, v).catch(() => {});
  return failed.size === 0;
}

/** Wert mit vollem Schlüssel schreiben (Notkopie beim Start zurückholen). */
export const setFull = (key, value) => setRaw(key, value);

/** Bittet den Browser, die Daten nicht automatisch zu löschen. */
export async function persist() {
  try {
    if (navigator.storage?.persist) return await navigator.storage.persist();
  } catch {
    /* nicht unterstützt */
  }
  return false;
}
