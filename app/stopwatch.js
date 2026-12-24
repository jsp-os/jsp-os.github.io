// Stoppuhr an Zeitfeldern (1.380.1, wie PC 1.0.476 `Stopwatch.tsx`, Variante A „direkt im Feld“): Knopf im Feld,
// 3-2-1, läuft, anhalten, weiter, verwerfen oder übernehmen. Es läuft höchstens eine; der Zustand liegt hier im
// Modul, damit er ein Neuzeichnen der Seite übersteht. Übernehmen verhält sich wie Eintippen und Verlassen.
import * as D from "./pcdomain.js";

const W = D.stopwatch;
const GUARD_MS = 400;
let cur = { key: null, watch: W.IDLE, last: "", stoppedAt: 0 };
let timer = null;
/** Ton und wacher Bildschirm kommen aus resttimer.js (app.js) */
let ctx = { tone: () => {}, wake: () => {} };
export const initStopwatch = (c) => (ctx = c);

const ic = (paths) => `<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
const ICONS = {
  idle: ic('<path d="M10 2h4M12 14l3-3"/><circle cx="12" cy="14" r="8"/>'),
  lead: ic('<path d="M18 6 6 18M6 6l12 12"/>'),
  run: ic('<rect x="5" y="5" width="14" height="14" rx="2"/>'),
  stop: ic('<path d="M20 6 9 17l-5-5"/>'),
  play: ic('<path d="m6 3 14 9-14 9z"/>'),
};
const attr = (v) => String(v).replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");

/** Stoppuhr zum Feld im selben Kasten (Klasse `sw-box`); leer, wenn die Einheit keine Sekunden sind. */
export function stopwatchHtml(unit, key, name) {
  if (!W.isSecondsUnit(unit)) return "";
  return `<span class="sw-slot" data-sw="${attr(key)}" data-sw-name="${attr(name)}">${inner(key, name)}</span>`;
}

function inner(key, name) {
  const v = W.watchView(cur.key === key ? cur.watch : W.IDLE, Date.now());
  const label = { idle: `Stoppuhr für ${name} starten`, lead: "Abbrechen", run: "Anhalten", stop: `${v.text} übernehmen` }[v.phase];
  const btn = (act, icon, text, cls = "") => `<button type="button" class="sw__button${cls}" data-act="${act}" data-arg="${attr(key)}" aria-label="${attr(text)}">${icon}</button>`;
  return `<span class="sw sw--${v.phase}">${v.phase === "idle" ? "" : `<b class="sw__time">${v.text}</b>`}${v.phase === "stop" ? btn("sw-drop", ICONS.lead, "Verwerfen") + btn("sw-resume", ICONS.play, "Weiterlaufen lassen") : ""}${btn("sw-main", ICONS[v.phase], label, " sw__button--main")}</span>`;
}

const slotOf = (key) => document.querySelector(`[data-sw="${CSS.escape(key)}"]`);

function draw(key) {
  const slot = slotOf(key);
  if (slot) slot.innerHTML = inner(key, slot.dataset.swName);
}

function set(watch) {
  const key = cur.key;
  cur.watch = watch;
  cur.last = "";
  clearInterval(timer);
  timer = null;
  if (watch.phase === "run") {
    timer = setInterval(tick, 100);
    ctx.wake(true);
    tick();
  } else {
    ctx.wake(false);
    draw(key);
  }
}

function tick() {
  const slot = slotOf(cur.key);
  // Seite verlassen: Uhr verwerfen
  if (!slot) return set(W.IDLE);
  const now = Date.now();
  if (now - cur.watch.startAt >= W.MAX_MS) return set(W.stopWatch(cur.watch, now));
  const v = W.watchView(cur.watch, now);
  const state = `${v.phase}${v.lead ?? ""}`;
  if (state !== cur.last) {
    cur.last = state;
    if (v.phase === "lead") ctx.tone(660, 0.12);
    else ctx.tone(1320, 0.35);
    draw(cur.key);
  }
  const el = slot.querySelector(".sw__time");
  if (el) el.textContent = v.text;
}

export const stopwatchActions = {
  "sw-main": (el) => {
    const key = el.dataset.arg;
    const now = Date.now();
    if (cur.key !== key || cur.watch.phase === "idle") {
      const before = cur.key;
      if (before !== null && before !== key) set(W.IDLE);
      cur.key = key;
      return set(W.startWatch(now));
    }
    if (cur.watch.phase === "run") {
      cur.stoppedAt = now;
      return set(W.stopWatch(cur.watch, now));
    }
    if (now - cur.stoppedAt <= GUARD_MS) return;
    const { value } = W.watchView(cur.watch, now);
    const input = slotOf(key)?.closest(".sw-box")?.querySelector("input");
    set(W.IDLE);
    if (!input) return;
    input.value = value;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  },
  "sw-resume": () => set(W.resumeWatch(cur.watch, Date.now())),
  "sw-drop": () => set(W.IDLE),
};
