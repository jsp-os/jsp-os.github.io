// Nutrition mit Speichern-Knopf (1.368.0, Wunsch des Nutzers 20.12.2026, wie PC 1.0.443):
// Alle Eintragungen im Menü Nutrition (Mahlzeiten, Mengen, Uhrzeit, „Wie gestern“, Schnell erfassen,
// Fasttracking, Wasser, Koffein, Alkohol) landen zuerst in einem Entwurf. Erst „Speichern“ schreibt
// sie in den Gerätespeicher (und damit in die Übertragung zum PC); „Verwerfen“ lädt den gespeicherten
// Stand neu. Verlässt man Nutrition mit offenen Änderungen, fragt die App nach.
//
// Umsetzung: `store.set` fragt vor dem Schreiben `intercept(key, value)`. Solange eine Nutrition-
// Ansicht offen ist, merkt sich der Entwurf den neuesten Wert je Schlüssel statt zu schreiben. Der
// Zustand im Speicher der App (S.food, S.fast …) ist bereits geändert – die Anzeige stimmt also.
// Damit beim Schließen der App nichts verloren geht, liegt der Entwurf zusätzlich unter DRAFT_KEY.

// Seit 1.376.3 (Wunsch des Nutzers 22.12.2026): auch Supplements („supp“) und die Schnellerfassung
// (Schnell-erfassen-Blatt mit „Eingabe für alles“) – Wasser, Koffein und Supplements speichert der
// Nutzer selbst; wer das Blatt oder die Seite mit offenen Änderungen verlässt, wird gefragt.

/** Speicherschlüssel, die zum Menü Nutrition gehören (dazu Supplements) */
export const DRAFT_KEYS = new Set(["nutrition", "fast", "water", "caffeine", "alcohol", "supp"]);
/** Ablage des offenen Entwurfs (nicht Teil von DRAFT_KEYS, wird also direkt geschrieben) */
export const DRAFT_KEY = "nutritionDraft";

let pending = new Map();
let changes = 0;
let lastField = null;
let lastKey = "";
let ctx = null; // { isActive(), isView(view), write(key, value), reload(keys), apply(key, value), rerender() }
let saving = false;
let persistTimer = null;

/** Einrichten (app.js). */
export function initDraft(c) {
  ctx = c;
}

/**
 * Würde `view` den Bereich mit offenem Entwurf verlassen? Offene Änderungen gibt es nur aus Nutrition
 * oder der Schnellerfassung; jedes Ziel außerhalb von Nutrition fragt deshalb nach (1.376.3).
 */
export function leavesDraftArea(view) {
  return Boolean(ctx && draftCount() && !ctx.isView(view));
}

/** Anzahl der offenen Änderungen (0 = nichts offen) */
export const draftCount = () => (pending.size ? changes : 0);

/** Offene Schlüssel (für Tests und die Anzeige) */
export const draftKeys = () => [...pending.keys()];

/**
 * Von `store.set` vor jedem Schreiben gefragt: true = im Entwurf gemerkt (nicht schreiben).
 * Nur für Nutrition-Schlüssel und nur, solange eine Nutrition-Ansicht offen ist.
 */
export function intercept(key, value) {
  if (saving || !ctx || !DRAFT_KEYS.has(key) || !ctx.isActive()) return false;
  const first = pending.size === 0;
  pending.set(key, clone(value));
  // Buchstabe für Buchstabe im selben Feld ist eine Änderung, nicht zehn (1.384.0)
  const field = typeof document !== "undefined" && document.activeElement?.matches?.("input, textarea") ? document.activeElement : null;
  if (first || !field || field !== lastField || key !== lastKey) changes += 1;
  lastField = field;
  lastKey = key;
  schedulePersist();
  // Die Leiste erscheint beim nächsten Zeichnen; beim ersten Mal sofort nachzeichnen
  if (first) queueMicrotask(() => ctx?.rerender());
  return true;
}

/** Alles Offene schreiben. */
export async function saveDraft() {
  if (!ctx || pending.size === 0) return 0;
  const n = changes;
  saving = true;
  try {
    for (const [key, value] of pending) await ctx.write(key, value);
    pending = new Map();
    changes = 0;
    await clearPersisted();
  } finally {
    saving = false;
  }
  return n;
}

/** Alles Offene verwerfen und den gespeicherten Stand neu laden. */
export async function discardDraft() {
  if (!ctx || pending.size === 0) return 0;
  const n = changes;
  const keys = [...pending.keys()];
  pending = new Map();
  changes = 0;
  await clearPersisted();
  await ctx.reload(keys);
  return n;
}

/**
 * Der Zustand wurde gerade vollständig direkt geschrieben (z. B. neue Grunddaten vom PC): der
 * Entwurf ist damit gespeichert und wird vergessen.
 */
export async function forgetDraft() {
  if (pending.size === 0) return;
  pending = new Map();
  changes = 0;
  if (ctx) await clearPersisted();
}

/** Beim Start: einen beim Schließen offenen Entwurf wiederherstellen (Werte in den Zustand). */
export function restoreDraft(saved) {
  if (!saved || typeof saved !== "object" || !saved.values || typeof saved.values !== "object") return 0;
  pending = new Map();
  for (const [key, value] of Object.entries(saved.values)) {
    if (!DRAFT_KEYS.has(key)) continue;
    pending.set(key, value);
    ctx?.apply(key, value);
  }
  changes = pending.size ? Math.max(1, Number(saved.changes) || pending.size) : 0;
  return draftCount();
}

/** Text der Leiste: „1 Änderung“ / „3 Änderungen“ */
export const changesText = (n) => `${n} ${n === 1 ? "Änderung" : "Änderungen"}`;

/** Feste Leiste über der unteren Navigation (nur mit offenen Änderungen); `inSheet`: im Schnellblatt. */
export function draftBarHtml(inSheet = false) {
  const n = draftCount();
  if (!n) return "";
  return `<div class="nd-bar${inSheet ? " nd-bar--sheet" : ""}" role="region" aria-label="Nicht gespeicherte Änderungen">
    <span class="nd-bar__text">${changesText(n)} nicht gespeichert</span>
    <button class="btn sm ghost" data-act="nd-discard">Verwerfen</button>
    <button class="btn sm primary" data-act="nd-save">Speichern</button></div>`;
}

/**
 * Nutrition verlassen: mit offenen Änderungen nachfragen. `ask(text)` → true/false (z. B. confirm).
 * Ergebnis: "saved" | "discarded" | "stay" | "none".
 */
export async function leaveDraft(ask, where = "in Nutrition") {
  if (!draftCount()) return "none";
  const n = draftCount();
  if (ask(`${changesText(n)} ${where} ${n === 1 ? "ist" : "sind"} nicht gespeichert.\n\nJetzt speichern?`)) {
    await saveDraft();
    return "saved";
  }
  if (ask("Änderungen verwerfen?\n\n„Abbrechen“ bleibt auf der Seite.")) {
    await discardDraft();
    return "discarded";
  }
  return "stay";
}

function clone(v) {
  try {
    return typeof structuredClone === "function" ? structuredClone(v) : JSON.parse(JSON.stringify(v));
  } catch {
    return JSON.parse(JSON.stringify(v));
  }
}

function schedulePersist() {
  if (persistTimer) clearTimeout(persistTimer);
  persistTimer = setTimeout(() => {
    persistTimer = null;
    void persistNow();
  }, 300);
}

/** Entwurf sofort ablegen (auch beim Verlassen der App). */
export async function persistNow() {
  if (!ctx || pending.size === 0) return;
  if (persistTimer) {
    clearTimeout(persistTimer);
    persistTimer = null;
  }
  try {
    await ctx.write(DRAFT_KEY, { changes, values: Object.fromEntries(pending) });
  } catch {
    // ohne Ablage bleibt der Entwurf bis zum Schließen im Speicher der App
  }
}

async function clearPersisted() {
  if (persistTimer) {
    clearTimeout(persistTimer);
    persistTimer = null;
  }
  try {
    await ctx.write(DRAFT_KEY, null);
  } catch {
    // nichts zu tun
  }
}

/** Nur für Tests: Zustand zurücksetzen */
export function resetDraftForTests() {
  pending = new Map();
  changes = 0;
  saving = false;
  ctx = null;
}
