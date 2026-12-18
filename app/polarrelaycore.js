// Jumyō Stark Prinzip Mobil – Polar-Vermittler: reine Teile ohne Ansicht (1.355.0), getestet in polarrelay.test.mjs.

import * as D from "./pcdomain.js";

const V3 = () => D.polarV3Rows;

/** Adresse des Vermittlers prüfen: nur https, ohne Pfad, Abfrage oder Fragment. */
export function normRelayUrl(input) {
  const t = String(input ?? "").trim();
  if (!t) return null;
  let u;
  try {
    u = new URL(/^https?:\/\//i.test(t) ? t : `https://${t}`);
  } catch {
    return null;
  }
  if (u.protocol !== "https:" || u.username || u.password || (u.pathname !== "/" && u.pathname !== "") || u.search || u.hash) return null;
  return u.origin;
}

/** Zufällige Kopplungs-ID (32 Byte, Base64url), mit der die App ihren Geräteschlüssel beim Vermittler abholt. */
export function newPairId(rand = (n) => crypto.getRandomValues(new Uint8Array(n))) {
  let t = "";
  for (const b of rand(32)) t += String.fromCharCode(b);
  return btoa(t).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Ein Abruf. `get(path)` liefert { ok, status, body } (für Tests austauschbar). Rückgabe { parts, errors, stop }. */
export async function pullParts(from, to, get, progress = () => {}) {
  const parts = [];
  const errors = [];
  for (const req of V3().relayRequests(from, to)) {
    progress(req.label);
    let res;
    try {
      res = await get(`/v3/${req.path}`);
    } catch (e) {
      return { parts, errors: [...errors, `Vermittler nicht erreichbar (${e.message ?? e})`], stop: true };
    }
    if (!res.ok) {
      const msg = res.body?.message ?? `${req.label}: Fehler (HTTP ${res.status})`;
      if (res.status === 401 || res.status === 409 || res.status === 429 || res.status === 503) return { parts, errors: [...errors, msg], stop: true };
      errors.push(`${req.label}: ${msg}`);
      continue;
    }
    parts.push(V3().relayPart(req.kind, res.body, from, to));
  }
  return { parts, errors, stop: false };
}

