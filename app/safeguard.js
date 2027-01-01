// Jumyō Stark Prinzip Mobil – Auffangnetz (1.409.0, Wunsch 01.01.2027: „keine Fehler mehr“).
// 1. Lässt sich etwas nicht speichern, steht das deutlich unten, wird von selbst wiederholt und zusätzlich als
//    Notkopie abgelegt (localStorage, eigener Speicher), die der nächste Start zurückholt.
// 2. Unerwartete Programmfehler bleiben nicht stumm: kurze Meldung und Eintrag im Fehlerprotokoll (nur auf dem Gerät).
// 3. Scheitert das Zeichnen einer Ansicht, erscheint eine Seite mit Ausweg statt einer leeren oder alten Ansicht.

import * as store from "./store.js";
import { decode, encode } from "./backup.js";

const RESCUE_KEY = "jsp-notkopie";
const LOG_KEY = "jsp-fehlerprotokoll";
const LOG_MAX = 20;
/** große Bestände, die sich jederzeit neu laden lassen, passen nicht in die Notkopie */
const NO_RESCUE = /(^|:)(catalog|pcbase)$/;

let X = null; // { toast, view, version }
let timer = null;
let busy = false;

const read = (key) => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
};
const write = (key, value) => {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
};

// ------------------------------------------------------------------ Fehlerprotokoll

/** Meldungen des Browsers ohne Bedeutung für die App bzw. bewusst abgebrochene Vorgänge (Teilen, Kamera) */
export const isHarmless = (e) => /ResizeObserver loop/.test(String(e?.message ?? e)) || ["AbortError", "NotAllowedError"].includes(e?.name);

export const errorLog = () => read(LOG_KEY) ?? [];
export const clearErrorLog = () => write(LOG_KEY, null);

export function logError(e, where = "") {
  const entry = {
    at: new Date().toISOString(),
    version: X?.version ?? "",
    view: X?.view?.() ?? "",
    where,
    message: String(e?.message ?? e).slice(0, 300),
    stack: String(e?.stack ?? "").split("\n").slice(0, 4).join("\n").slice(0, 600),
  };
  write(LOG_KEY, [entry, ...errorLog()].slice(0, LOG_MAX));
  return entry;
}

export const errorLogText = () =>
  errorLog()
    .map((e) => [`${e.at} · ${e.version} · ${e.view}${e.where ? ` · ${e.where}` : ""}`, e.message, e.stack].filter(Boolean).join("\n"))
    .join("\n\n");

function unexpected(e, where) {
  if (isHarmless(e)) return;
  logError(e, where);
  // Speicherfehler meldet die Leiste, nicht zusätzlich die Kurzmeldung
  if (store.unsavedState().count) return;
  X.toast("Das hat nicht geklappt. Bitte noch einmal versuchen.", true);
}

// ------------------------------------------------------------------ Nicht gespeichert

let stashNr = 0;
let restoring = false;
async function stash() {
  if (restoring) return; // die Notkopie bleibt, bis alles zurückgeholt ist
  const nr = ++stashNr;
  const entries = {};
  for (const [k, v] of store.unsavedEntries()) if (!NO_RESCUE.test(k)) entries[k] = await encode(v);
  if (nr !== stashNr) return; // inzwischen gibt es einen neueren Stand
  write(RESCUE_KEY, Object.keys(entries).length ? { at: new Date().toISOString(), entries } : null);
}

/** Notkopie beim Start zurückholen (vor dem Lesen der Daten); gibt die Zahl der geretteten Bereiche zurück. */
export async function restoreRescue() {
  const r = read(RESCUE_KEY);
  if (!r?.entries) return 0;
  restoring = true;
  try {
    for (const [k, v] of Object.entries(r.entries)) await store.setFull(k, decode(v));
    write(RESCUE_KEY, null);
  } finally {
    restoring = false;
  }
  return Object.keys(r.entries).length;
}

function bar() {
  let el = document.getElementById("unsaved");
  if (!el) {
    el = document.createElement("div");
    el.id = "unsaved";
    el.className = "unsaved-bar";
    el.setAttribute("role", "alert");
    el.hidden = true;
    el.addEventListener("click", (ev) => {
      if (ev.target.closest("button")) void again(true);
    });
    document.body.appendChild(el);
  }
  return el;
}

function show({ count, full }) {
  const el = bar();
  el.hidden = count === 0;
  if (count)
    el.innerHTML = `<div><strong>Noch nicht gespeichert</strong><span>${
      full ? "Auf dem Gerät ist kein Platz mehr. Gib Speicher frei und tippe dann auf „Erneut speichern“." : "Der Gerätespeicher antwortet nicht. Die App versucht es weiter, bitte lass sie offen."
    }</span></div><button type="button" class="btn sm">Erneut speichern</button>`;
  clearTimeout(timer);
  if (count && !full) timer = setTimeout(() => void again(), 5000);
}

async function again(byHand = false) {
  if (busy) return;
  busy = true;
  try {
    if (await store.retryUnsaved()) X.toast("Alles gespeichert.");
    else if (byHand) X.toast("Speichern geht noch nicht. Deine Eingaben bleiben in der App stehen.", true);
  } finally {
    busy = false;
    show(store.unsavedState());
  }
}

// ------------------------------------------------------------------ Ansicht lässt sich nicht zeichnen

/** Seite mit Ausweg; `header(title)` zeichnet den üblichen Kopf. */
export function brokenViewHtml(header) {
  let head = "";
  try {
    head = header("Störung");
  } catch {
    /* auch ohne Kopf bedienbar */
  }
  return `${head}<main class="wrap"><section class="card broken-view">
    <h3>Diese Seite lässt sich gerade nicht anzeigen</h3>
    <p>Gespeicherte Daten sind davon nicht betroffen.</p>
    <button class="btn primary block" data-act="broken-retry">Noch einmal versuchen</button>
    <button class="btn block" data-go="home">Zur Overview</button>
    <p class="muted small">Passiert es wieder: Settings → Weiteres → Fehlerprotokoll kopieren und melden.</p>
  </section></main>`;
}

/** Karte in den Settings */
export function errorLogCard(esc) {
  const list = errorLog();
  const n = list.length;
  return `<section class="card" id="set-errors"><h3>Fehlerprotokoll</h3>
    <p class="small">${n ? `${n} ${n === 1 ? "Eintrag" : "Einträge"}, zuletzt ${esc(new Date(list[0].at).toLocaleString("de-DE", { dateStyle: "short", timeStyle: "short" }))}: ${esc(list[0].message)}` : "Keine Fehler aufgezeichnet."}</p>
    ${n ? `<div class="row-actions"><button class="btn sm" data-act="errors-copy">Kopieren</button><button class="btn sm" data-act="errors-clear">Leeren</button></div>` : ""}
    <p class="muted small card__note">Unerwartete Fehler der App, höchstens ${LOG_MAX}. Das Protokoll bleibt auf diesem Gerät, bis du es selbst kopierst und verschickst.</p>
  </section>`;
}

export const safeguardActions = (rerender) => ({
  "broken-retry": () => rerender(),
  "errors-copy": async () => {
    try {
      await navigator.clipboard.writeText(errorLogText());
      X.toast("Fehlerprotokoll kopiert.");
    } catch {
      X.toast("Kopieren ging nicht.", true);
    }
  },
  "errors-clear": () => {
    clearErrorLog();
    rerender();
  },
});

export function initSafeguard(ctx) {
  X = ctx;
  store.onUnsaved((s) => {
    show(s);
    void stash();
  });
  window.addEventListener("error", (ev) => {
    if (ev.error) unexpected(ev.error, "Ablauf");
  });
  window.addEventListener("unhandledrejection", (ev) => unexpected(ev.reason, "Hintergrund"));
  // zurück aus dem Hintergrund: sofort noch einmal speichern
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && store.unsavedState().count) void again();
  });
}
