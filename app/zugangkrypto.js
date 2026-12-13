// Jumyō Stark Prinzip – persönliche Zugangscodes (1.284.0, Wunsch 11.12.2026 12:59–13:07).
// Gemeinsame Rechenregeln für die Startseite der Website, die Handy-App (zugang-laden.js), das
// Verschlüsseln beim Hochladen (scripts/tools/zugang/app-verschluesseln.mjs) und das Verwaltungsprogramm
// privat/Zugaenge/Zugaenge.html. Nur Web Crypto (Browser und Node ≥ 20), keine Abhängigkeiten.
//
// Aufbau (öffentlich: zugang.json im Wurzelordner der Website):
// - Website-Schlüssel K_site: wie bisher aus dem gemeinsamen Website-Code (PBKDF2-SHA256, Salz und Runden
//   aus der Startseite). Er entschlüsselt die Hauptseite.
// - App-Schlüssel K_app (zufällig): entschlüsselt das Programm der Handy-App (app.bundle.enc);
//   in zugang.json mit K_site verschlossen („app“).
// - Je Nutzer ein Eintrag: Kennung = Prüfwert der E-Mail (nicht die Adresse), darin K_site, verschlossen
//   mit einem Schlüssel aus E-Mail + persönlichem Code (PBKDF2, 310.000 Runden, eigenes Salz).
// - Der persönliche Code (8 Zeichen) entsteht am PC aus der E-Mail und einem geheimen Schlüssel (HMAC),
//   der nur im Tresor des Verwaltungsprogramms liegt. Die App kann damit nichts fälschen: Sie prüft nur,
//   ob sich der Eintrag öffnen lässt.

/** Zeichen der Codes: ohne Verwechsler (0/O, 1/I) – 32 Zeichen, 8 Stellen ≈ 1,1 Billionen Möglichkeiten */
export const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const CODE_LENGTH = 8;
export const USER_ROUNDS = 310000;
const ID_PREFIX = "lifespan-zugang:";
const enc = new TextEncoder();
const dec = new TextDecoder();
const subtle = () => globalThis.crypto.subtle;

export function b64(bytes) {
  let s = "";
  const a = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode(...a.subarray(i, i + 0x8000));
  return btoa(s);
}
export function unb64(text) {
  const r = atob(text);
  const a = new Uint8Array(r.length);
  for (let i = 0; i < r.length; i++) a[i] = r.charCodeAt(i);
  return a;
}
export const randomBytes = (n) => globalThis.crypto.getRandomValues(new Uint8Array(n));

/** E-Mail vereinheitlichen: ohne Leerzeichen, klein geschrieben */
export const normEmail = (email) => String(email ?? "").trim().toLowerCase();
/** Code vereinheitlichen: Großbuchstaben, nur Zeichen des Alphabets (Bindestrich und Leerzeichen fallen weg) */
export const cleanCode = (code) =>
  String(code ?? "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
/** „K7QMXPA4“ → „K7QM-XPA4“ */
export const formatCode = (code) => {
  const c = cleanCode(code);
  return c.length === CODE_LENGTH ? `${c.slice(0, 4)}-${c.slice(4)}` : c;
};
export const looksLikeEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normEmail(email));

/** Kennung eines Eintrags: die ersten 16 Hex-Zeichen von SHA-256 – die E-Mail selbst steht nirgends */
export async function emailId(email) {
  const h = new Uint8Array(await subtle().digest("SHA-256", enc.encode(ID_PREFIX + normEmail(email))));
  return [...h.slice(0, 8)].map((x) => x.toString(16).padStart(2, "0")).join("");
}

/** Persönlicher Code aus geheimem HMAC-Schlüssel und E-Mail (immer derselbe für dieselbe E-Mail) */
export async function codeFor(hmacRaw, email) {
  const k = await subtle().importKey("raw", hmacRaw, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await subtle().sign("HMAC", k, enc.encode(normEmail(email))));
  // 256 ist durch 32 teilbar: jedes Zeichen gleich wahrscheinlich
  return [...mac.slice(0, CODE_LENGTH)].map((x) => ALPHABET[x % 32]).join("");
}

async function pbkdf2Key(secret, salt, rounds, usages) {
  const m = await subtle().importKey("raw", enc.encode(secret), "PBKDF2", false, ["deriveKey"]);
  return subtle().deriveKey(
    { name: "PBKDF2", salt, iterations: rounds, hash: "SHA-256" },
    m,
    { name: "AES-GCM", length: 256 },
    true,
    usages,
  );
}
const aesKey = (raw, usages) => subtle().importKey("raw", raw, "AES-GCM", true, usages);

async function seal(key, plain) {
  const iv = randomBytes(12);
  const ct = new Uint8Array(await subtle().encrypt({ name: "AES-GCM", iv }, key, plain));
  return { i: b64(iv), w: b64(ct) };
}
async function open(key, box) {
  return new Uint8Array(await subtle().decrypt({ name: "AES-GCM", iv: unb64(box.i) }, key, unb64(box.w)));
}

/** Website-Schlüssel aus dem gemeinsamen Website-Code (wie die Startseite) */
export async function siteKeyFromShared(password, saltB64, rounds) {
  const k = await pbkdf2Key(String(password ?? ""), unb64(saltB64), rounds, ["decrypt"]);
  return new Uint8Array(await subtle().exportKey("raw", k));
}

/** Eintrag eines Nutzers: K_site, verschlossen mit E-Mail + Code */
export async function makeEntry(siteRaw, email, code, rounds = USER_ROUNDS) {
  const salt = randomBytes(16);
  const k = await pbkdf2Key(`${normEmail(email)}|${cleanCode(code)}`, salt, rounds, ["encrypt"]);
  const box = await seal(k, siteRaw);
  return { id: await emailId(email), s: b64(salt), i: box.i, w: box.w };
}

/** App-Schlüssel mit dem Website-Schlüssel verschließen (zugang.json „app“) */
export async function wrapApp(siteRaw, appRaw) {
  return seal(await aesKey(siteRaw, ["encrypt"]), appRaw);
}
/** App-Schlüssel mit dem Website-Schlüssel öffnen; wirft bei falschem Schlüssel */
export async function appFromSite(Z, siteRaw) {
  return open(await aesKey(siteRaw, ["decrypt"]), Z.app);
}

/** Website-Schlüssel mit E-Mail + Code aus zugang.json; wirft „unbekannt“ bzw. bei falschem Code */
export async function siteFromPersonal(Z, email, code) {
  const id = await emailId(email);
  const u = (Z.users ?? []).find((x) => x.id === id);
  if (!u) throw new Error("unbekannt");
  const k = await pbkdf2Key(`${normEmail(email)}|${cleanCode(code)}`, unb64(u.s), Z.n ?? USER_ROUNDS, [
    "decrypt",
  ]);
  return open(k, u);
}

/** Programm der Handy-App verschlüsseln: 12 Byte IV + Geheimtext */
export async function sealBundle(appRaw, text) {
  const iv = randomBytes(12);
  const ct = new Uint8Array(
    await subtle().encrypt({ name: "AES-GCM", iv }, await aesKey(appRaw, ["encrypt"]), enc.encode(text)),
  );
  const out = new Uint8Array(12 + ct.length);
  out.set(iv);
  out.set(ct, 12);
  return out;
}
export async function openBundle(appRaw, bytes) {
  const pt = await subtle().decrypt(
    { name: "AES-GCM", iv: bytes.subarray(0, 12) },
    await aesKey(appRaw, ["decrypt"]),
    bytes.subarray(12),
  );
  return dec.decode(pt);
}

/** Öffentliche Datei zugang.json aus dem Tresor */
export async function buildPublic(vault) {
  const siteRaw = unb64(vault.siteKey);
  const users = [];
  for (const u of vault.users) users.push(await makeEntry(siteRaw, u.email, await codeFor(unb64(vault.hmac), u.email)));
  users.sort((a, b) => a.id.localeCompare(b.id));
  return {
    v: 1,
    erstellt: new Date().toISOString().slice(0, 10),
    n: USER_ROUNDS,
    site: vault.site,
    app: await wrapApp(siteRaw, unb64(vault.appKey)),
    users,
  };
}
