/**
 * „Zurück“ an die Stelle, an der man zuletzt war (1.353.0, wie PC 1.0.415 `src/ui/navBack.ts`; Wunsch
 * des Nutzers vom 18.12.2026). Gemerkt werden die **letzten zwei Orte**: Ansicht, gewählte Reiter
 * (alle `S.*Tab`-Felder und Erfassen/Auswerten), die Karte oben im Bild (nach ihrem Titel) samt Abstand
 * und als Rückfall die Scroll-Position. Ein neuer Ort entsteht bei jedem Wechsel der Ansicht (`go`) und
 * bei jedem Klick auf einen anderen Reiter. Ohne eigene Importe (kein Modulkreis): `appbase.js` und
 * `app.js` geben Zustand und `go` mit.
 */

export const BACK_MAX = 2;
let stack = [];
let restoring = false;
/** Arbeitsstelle der aktuellen Seite (Karte bei der letzten Scroll-Pause oder dem letzten Klick) */
let memo = null;

const tabKeys = (S) => Object.keys(S).filter((k) => /Tab$/.test(k) && (typeof S[k] === "string" || S[k] === null));

/** Reiter-Zustand der Ansicht (Kopie) */
function tabsOf(S) {
  const out = { pageView: S.pageView ?? null };
  for (const k of tabKeys(S)) out[k] = S[k];
  return out;
}

const cardTitle = (c) => (c.querySelector("h2, h3")?.textContent ?? "").replace(/\s+/g, " ").trim();

function topCard() {
  for (const c of document.querySelectorAll("#app section.card")) {
    const r = c.getBoundingClientRect();
    if (r.height === 0 || r.bottom <= 120) continue;
    const title = cardTitle(c);
    if (title) return { title, offset: Math.round(r.top) };
  }
  return null;
}

const keyOf = (S) => `${S.view}|${S.arg ?? ""}|${JSON.stringify(tabsOf(S))}`;

/** Der Ort, an dem man gerade ist */
export function snapshot(S) {
  const key = keyOf(S);
  const base = { view: S.view, arg: S.arg ?? null, tabs: tabsOf(S), key };
  if (window.scrollY < 150 && memo && memo.key === key) return { ...base, scrollY: memo.scrollY, card: memo.card };
  return { ...base, scrollY: window.scrollY, card: topCard() };
}

/** Ort merken; gleicher Ort ersetzt den letzten, mehr als zwei fallen vorne weg */
export function pushPlace(place) {
  if (restoring || !place?.view) return;
  const top = stack.at(-1);
  if (top && top.key === place.key) stack = [...stack.slice(0, -1), place];
  else stack = [...stack, place].slice(-BACK_MAX);
}

export const peekPlace = () => stack.at(-1) ?? null;
export const clearPlaces = () => {
  stack = [];
};
export function popPlace() {
  const p = stack.at(-1) ?? null;
  if (p) stack = stack.slice(0, -1);
  return p;
}

/** Klick auf einen anderen Reiter (Klasse „tab“ oder Unterreiter) – vor dem Wechsel merken */
export function isTabSwitch(el) {
  if (!el?.classList) return false;
  if (el.classList.contains("tab")) return !el.classList.contains("active");
  if (el.closest?.(".subtabs") || el.getAttribute?.("role") === "tab") return !(el.classList.contains("is-active") || el.classList.contains("on") || el.getAttribute("aria-selected") === "true" || el.getAttribute("aria-checked") === "true");
  return false;
}

let started = false;
/** Scroll-Pausen und Klicks in Karten mitschreiben (einmal beim Start) */
export function startNavBack(S) {
  if (started || typeof document === "undefined") return;
  started = true;
  let t = 0;
  window.addEventListener(
    "scroll",
    () => {
      clearTimeout(t);
      t = setTimeout(() => {
        if (restoring || window.scrollY < 150) return;
        const card = topCard();
        if (card) memo = { key: keyOf(S), scrollY: window.scrollY, card };
      }, 150);
    },
    { passive: true },
  );
  document.addEventListener(
    "click",
    (ev) => {
      if (restoring) return;
      const card = ev.target?.closest?.("#app section.card");
      if (!card || ev.target.closest?.(".tab, .subtabs, [role=tab]")) return;
      const title = cardTitle(card);
      if (title) memo = { key: keyOf(S), scrollY: window.scrollY, card: { title, offset: Math.round(card.getBoundingClientRect().top) } };
    },
    true,
  );
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** Zurückgehen: Ansicht und Reiter setzen, dann die Karte wieder an dieselbe Stelle bringen */
export async function goBackPlace(S, go) {
  const p = popPlace();
  if (!p) return false;
  restoring = true;
  try {
    for (const [k, v] of Object.entries(p.tabs ?? {})) S[k] = v;
    go(p.view, p.arg);
    for (const ms of [30, 150, 300, 500]) {
      await wait(ms);
      const el = p.card ? [...document.querySelectorAll("#app section.card")].find((c) => cardTitle(c) === p.card.title) : null;
      if (el) window.scrollBy(0, el.getBoundingClientRect().top - p.card.offset);
      else window.scrollTo(0, p.scrollY);
    }
  } finally {
    restoring = false;
  }
  return true;
}
