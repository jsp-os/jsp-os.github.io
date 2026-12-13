/**
 * Sprung zum nächsten offenen Punkt (1.231.0, wie PC 1.0.300, Wunsch 04.12.2026): Tipp auf den
 * orangen Punkt eines Reiters (`tab__dot`, nicht die Hauptnavigation mit `nav__dot`) öffnet den
 * Reiter wie gewohnt und holt danach die nächste Stelle mit orangem Punkt (`open-mark`) unter die
 * Kopfleiste. Der erste Tipp führt zur ersten offenen Stelle, jeder weitere eine Stelle weiter, nach der
 * letzten wieder zur ersten.
 */

export const JUMP_TITLE = "Offen – Tippen springt zum nächsten offenen Eintrag";

/** Index der nächsten Stelle nach der zuletzt angesprungenen (`last`, -1 = keine); ohne Stellen -1 */
export function pickNextMark(count, last) {
  if (count <= 0) return -1;
  return last < 0 || last >= count - 1 ? 0 : last + 1;
}

let lastTarget = null;
const flashTimers = new WeakMap();

function headBottom() {
  return document.querySelector(".top")?.getBoundingClientRect().bottom ?? 0;
}

/** Stellen mit Punkt im Inhalt, je Karte nur die erste */
function targets() {
  const root = document.getElementById("app") ?? document.body;
  const seen = new Set();
  const out = [];
  root.querySelectorAll(".open-mark").forEach((el) => {
    if (el.closest(".tabs, .segmented, nav, .bnav, .top")) return;
    if (!el.getClientRects().length) return;
    const card = el.closest(".card, section") ?? el;
    if (seen.has(card)) return;
    seen.add(card);
    out.push(card);
  });
  return out;
}

function jump(card) {
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  const y = window.scrollY + card.getBoundingClientRect().top - headBottom() - 8;
  window.scrollTo({ top: Math.max(0, y), behavior: reduce ? "auto" : "smooth" });
  card.classList.remove("open-jump");
  void card.offsetWidth;
  card.classList.add("open-jump");
  clearTimeout(flashTimers.get(card));
  flashTimers.set(card, setTimeout(() => card.classList.remove("open-jump"), 1600));
}

/** Nach dem Neuzeichnen (höchstens 1,5 s warten) zur nächsten Stelle springen */
export function jumpToNextOpen() {
  const start = Date.now();
  let frames = 0;
  const tick = () => {
    frames += 1;
    const list = frames >= 2 ? targets() : [];
    if (list.length) {
      const card = list[pickNextMark(list.length, lastTarget ? list.indexOf(lastTarget) : -1)];
      if (card) {
        lastTarget = card;
        jump(card);
      }
      return;
    }
    if (Date.now() - start < 1500) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

let started = false;
/** Einmal beim Start: Tipps auf Reiterpunkte abfangen (auch im Fach von unten) */
export function startOpenJump() {
  if (started) return;
  started = true;
  document.addEventListener(
    "click",
    (ev) => {
      if (ev.target?.closest?.(".tab__dot")) jumpToNextOpen();
    },
    true,
  );
}
