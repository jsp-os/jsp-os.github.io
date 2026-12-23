// Seite nach dem Neuladen behalten (1.378.1, Meldung des Nutzers 23.12.2026): Pull to refresh lud die App
// neu und landete immer in der Overview. Vor dem Neuladen merkt sich die App den Ort (Ansicht, Reiter,
// Erfassen/Auswerten, Karte oben im Bild) im Sitzungsspeicher des Browsers und öffnet ihn beim Start
// wieder – nur kurz danach, nur im selben Konto und nur für Ansichten, die ohne offene Bearbeitung
// gezeichnet werden können. Ohne eigene Importe: `app.js` gibt die erlaubten Ansichten mit.

export const RELOAD_KEY = "jsp-reload-place";
/** Wie lange der gemerkte Ort gilt (ms) */
export const RELOAD_MAX_AGE = 2 * 60 * 1000;

/** Ansichten außerhalb des Menüs, die ohne weiteren Zustand gezeichnet werden können */
export const RELOAD_EXTRA_VIEWS = [
  "body-entry",
  "diary",
  "food-history",
  "water-review",
  "food-totals",
  "food-fiber",
  "food-micros",
  "send",
  "pending",
  "transfer",
  "settings",
  "goals",
  "recipes",
  "food-db",
  "bls-db",
  "off-db",
  "supp-db",
  "plans",
  "help",
];

const storage = (st) => {
  if (st) return st;
  try {
    return globalThis.sessionStorage ?? null;
  } catch {
    return null;
  }
};

/** Ort vor dem Neuladen merken (`place` wie `navback.snapshot`). */
export function saveReloadPlace(place, accountId, { st = null, now = Date.now() } = {}) {
  const s = storage(st);
  if (!s || !place?.view) return false;
  try {
    const { view, arg = null, tabs = {}, scrollY = 0, card = null } = place;
    s.setItem(RELOAD_KEY, JSON.stringify({ at: now, account: accountId ?? "", view, arg, tabs, scrollY, card }));
    return true;
  } catch {
    return false;
  }
}

/**
 * Gemerkten Ort einmal abholen (danach gelöscht). `null`, wenn keiner da, zu alt, aus einem anderen Konto
 * oder die Ansicht nicht in `allowed` steht.
 */
export function takeReloadPlace(accountId, allowed, { st = null, now = Date.now() } = {}) {
  const s = storage(st);
  if (!s) return null;
  let raw = null;
  try {
    raw = s.getItem(RELOAD_KEY);
    s.removeItem(RELOAD_KEY);
  } catch {
    return null;
  }
  if (!raw) return null;
  let p = null;
  try {
    p = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!p || typeof p.view !== "string" || typeof p.at !== "number") return null;
  if (now - p.at > RELOAD_MAX_AGE || now < p.at) return null;
  if ((p.account ?? "") !== (accountId ?? "")) return null;
  if (!allowed.has(p.view)) return null;
  const tabs = {};
  for (const [k, v] of Object.entries(p.tabs && typeof p.tabs === "object" ? p.tabs : {})) {
    if ((k === "pageView" || /Tab$/.test(k)) && (typeof v === "string" || v === null)) tabs[k] = v;
  }
  const card = p.card && typeof p.card.title === "string" ? { title: p.card.title, offset: Number(p.card.offset) || 0 } : null;
  return { view: p.view, arg: typeof p.arg === "string" ? p.arg : null, tabs, scrollY: Number(p.scrollY) || 0, card };
}

const cardTitle = (c) => (c.querySelector("h2, h3")?.textContent ?? "").replace(/\s+/g, " ").trim();

/** Nach dem Zeichnen die Karte wieder an dieselbe Stelle bringen (wie „Zurück“). */
export async function scrollToPlace(p) {
  if (typeof document === "undefined") return;
  for (const ms of [30, 150, 300, 500]) {
    await new Promise((r) => setTimeout(r, ms));
    const el = p.card ? [...document.querySelectorAll("#app section.card")].find((c) => cardTitle(c) === p.card.title) : null;
    if (el) window.scrollBy(0, el.getBoundingClientRect().top - p.card.offset);
    else window.scrollTo(0, p.scrollY);
  }
}
