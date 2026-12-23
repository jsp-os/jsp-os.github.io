// Pull to refresh (Paket B, 1.377.5, Wunsch des Nutzers 22.12.2026): ganz oben nach unten ziehen – das
// Logo dehnt sich wie ein Gummiband; beim Loslassen über der Schwelle wird gespeichert und die App neu
// geladen (Daten neu aus dem Gerätespeicher, neue Version wird dabei übernommen). Kein PC-Abgleich.

const THRESHOLD = 80;

export function initPullRefresh({ save, remember = () => {} }) {
  const el = document.createElement("div");
  el.className = "ptr";
  el.setAttribute("aria-hidden", "true");
  el.innerHTML = `<img class="ptr__logo" src="icons/icon-192.png" alt=""><span class="ptr__text">Ziehen zum Aktualisieren</span>`;
  document.body.appendChild(el);
  const text = el.querySelector(".ptr__text");
  const logo = el.querySelector(".ptr__logo");
  let y0 = null;
  let dy = 0;
  const se = () => document.scrollingElement ?? document.documentElement;
  const blocked = (t) =>
    t?.closest?.("input, textarea, select, [data-swipe], [data-mswipe], .swipe-row, .sheet, dialog, .drawer, .rest, .table-scroll") ||
    document.body.classList.contains("sheet-open");

  window.addEventListener(
    "touchstart",
    (ev) => {
      if (document.documentElement.dataset.motion === "off" || ev.touches.length !== 1 || se().scrollTop > 0 || blocked(ev.target)) return;
      y0 = ev.touches[0].clientY;
      dy = 0;
    },
    { passive: true },
  );
  window.addEventListener(
    "touchmove",
    (ev) => {
      if (y0 === null) return;
      dy = ev.touches[0].clientY - y0;
      if (dy <= 0 || se().scrollTop > 0) {
        el.classList.remove("is-pulling", "is-ready");
        el.style.transform = "";
        return;
      }
      const d = Math.min(130, dy ** 0.85);
      el.classList.add("is-pulling");
      el.classList.toggle("is-ready", dy >= THRESHOLD);
      el.style.transform = `translate(-50%, ${d - 60}px)`;
      // Gummiband: das Logo dehnt sich mit dem Zug
      logo.style.transform = `scale(${1 - Math.min(0.15, d / 900)}, ${1 + Math.min(0.45, d / 260)})`;
      text.textContent = dy >= THRESHOLD ? "Loslassen zum Aktualisieren" : "Ziehen zum Aktualisieren";
    },
    { passive: true },
  );
  const end = async () => {
    if (y0 === null) return;
    y0 = null;
    const go = dy >= THRESHOLD && el.classList.contains("is-pulling");
    logo.style.transform = "";
    if (!go) {
      el.classList.remove("is-pulling", "is-ready");
      el.style.transform = "";
      return;
    }
    el.classList.add("is-loading");
    text.textContent = "Wird aktualisiert …";
    try {
      await save();
    } catch {
      // trotzdem neu laden: gespeichert wird ohnehin laufend
    }
    // Ort merken (1.378.1): nach dem Neuladen bleibt die Seite offen statt der Overview
    try {
      remember();
    } catch {
      // ohne gemerkten Ort startet die App wie bisher
    }
    setTimeout(() => location.reload(), 250);
  };
  window.addEventListener("touchend", end, { passive: true });
  window.addEventListener("touchcancel", () => {
    y0 = null;
    el.classList.remove("is-pulling", "is-ready");
    el.style.transform = "";
  }, { passive: true });
}
