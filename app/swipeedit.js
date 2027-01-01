// Jumyō Stark Prinzip Mobil – Einträge wischen (1.271.0): nach rechts = bearbeiten, nach links = löschen (mit Rückfrage),
// genau wie die Mahlzeiten im Tagesverlauf (mealtimeline.js). Eine Zeile trägt `data-swipe-edit="aktion|arg"`
// und/oder `data-swipe-del="aktion|arg"`; die Aktionen kommen aus der allgemeinen Aktionsliste.
// Genutzt für geplante Trainings im Kalender (Tagesansicht) und für die Trainings der Uhr (Health → Heart).
// Waagrecht ab 70 px; senkrechtes Scrollen bleibt unberührt. Der Rand (18 px) bleibt der Geste „zurück“.

const START = 12; // px, bis die Richtung feststeht
const HIT = 70; // px, ab denen ausgelöst wird
const MAX = 120; // px, so weit folgt die Zeile dem Finger
const EDGE = 18;

/** Ziel aus "aktion|arg". */
export function parseSwipeTarget(v) {
  const s = String(v ?? "");
  if (!s) return null;
  const i = s.indexOf("|");
  return i < 0 ? { act: s, arg: "" } : { act: s.slice(0, i), arg: s.slice(i + 1) };
}

/** Was ein Wischen um `dx` px auslöst: "edit", "del" oder null. */
export function swipeOutcome(dx, row) {
  if (dx > HIT && row.edit) return "edit";
  if (dx < -HIT && row.del) return "del";
  return null;
}

/** @param {(act: string, arg: string) => void} run */
export function initSwipeEdit(run) {
  let w = null;
  const SEL = "[data-swipe-edit], [data-swipe-del]";
  document.addEventListener("pointerdown", (ev) => {
    w = null;
    const row = ev.target.closest?.(SEL);
    if (!row || ev.target.closest("input, textarea, select, label, .pcal-grip") || (ev.pointerType === "mouse" && ev.button !== 0)) return;
    if (ev.clientX < EDGE || ev.clientX > window.innerWidth - EDGE) return;
    w = { row, x: ev.clientX, y: ev.clientY, dx: 0, active: false, id: ev.pointerId };
  });
  document.addEventListener("pointermove", (ev) => {
    if (!w || ev.pointerId !== w.id) return;
    const dx = ev.clientX - w.x;
    const dy = ev.clientY - w.y;
    if (!w.active) {
      if (Math.abs(dy) > START && Math.abs(dy) > Math.abs(dx)) {
        w = null;
        return;
      }
      if (Math.abs(dx) < START) return;
      w.active = true;
      try {
        w.row.setPointerCapture?.(ev.pointerId);
      } catch {
        // Zeiger schon weg (z. B. simulierte Eingabe)
      }
      w.row.classList.add("is-swiping");
    }
    w.dx = dx;
    const edit = Boolean(w.row.dataset.swipeEdit);
    const del = Boolean(w.row.dataset.swipeDel);
    // über die Grenze hinaus zäh wie ein Gummiband (Paket B, 1.377.5)
    const lim = Math.max(del ? -MAX : 0, Math.min(edit ? MAX : 0, dx));
    const over = dx - lim;
    const shown = lim + (lim !== 0 ? Math.sign(over) * Math.abs(over) ** 0.6 : 0);
    w.row.style.transform = `translateX(${shown}px)`;
    w.row.classList.toggle("swipe-to-edit", edit && dx > HIT);
    w.row.classList.toggle("swipe-to-del", del && dx < -HIT);
    ev.preventDefault();
  });
  const end = () => {
    if (!w) return;
    const { row, dx, active } = w;
    w = null;
    if (!active) return;
    row.style.transform = "";
    row.classList.remove("is-swiping", "swipe-to-edit", "swipe-to-del");
    // der Klick nach dem Wischen öffnet nichts
    const stop = (e) => {
      e.stopPropagation();
      e.preventDefault();
    };
    document.addEventListener("click", stop, { capture: true, once: true });
    setTimeout(() => document.removeEventListener("click", stop, { capture: true }), 350);
    const out = swipeOutcome(dx, { edit: row.dataset.swipeEdit, del: row.dataset.swipeDel });
    const t = parseSwipeTarget(out === "edit" ? row.dataset.swipeEdit : out === "del" ? row.dataset.swipeDel : "");
    if (t) run(t.act, t.arg);
  };
  document.addEventListener("pointerup", end);
  document.addEventListener("pointercancel", end);
}
