/**
 * Grafiken im Querformat (1.299.0, Wunsch des Nutzers 12.12.2026): Wird das Handy quer gehalten, verschwinden
 * Kopf und untere Leiste (CSS in app.css), und die Grafik, die gerade im Blick ist, erscheint bildschirmfüllend
 * und lässt sich mit zwei Fingern, Doppeltippen oder − / + zoomen. Mit ‹ › geht es zur vorigen/nächsten Grafik
 * der Seite; quer angetippte Grafiken öffnen sich ebenso. Dreht man das Handy zurück, schließt die Ansicht.
 * Gilt für alle Grafiken: jedes größere SVG (ab 200 × 60 px auf der Seite) und die HTML-Grafiken aus `HTML_CHARTS`.
 */
import { closeZoom, openChartView, openZoomRoot } from "./mapzoom.js";
import { HTML_CHARTS, LANDSCAPE_QUERY, isChart } from "./chartrule.js";

/** Alle sichtbaren Grafiken der Seite in Lesereihenfolge. */
export function chartsOnPage(root = document.getElementById("app")) {
  if (!root) return [];
  return [...root.querySelectorAll(`svg, ${HTML_CHARTS}`)].filter((el) => isChart(el, el.getBoundingClientRect()));
}

const HEADINGS = "h1, h2, h3, h4, h5, .card-title, .sec-title";

/** Überschrift zur Grafik: vorige Überschrift im selben Block, sonst die des Abschnitts, sonst die Beschreibung. */
export function chartTitle(el) {
  let n = el;
  for (let up = 0; n && up < 4; up++, n = n.parentElement) {
    for (let p = n.previousElementSibling, k = 0; p && k < 6; p = p.previousElementSibling, k++) {
      const h = p.matches(HEADINGS) ? p : p.querySelector?.(HEADINGS);
      if (h?.textContent.trim()) return clean(h.textContent);
    }
  }
  const sec = el.closest("section, .card, details");
  const h = sec?.querySelector(HEADINGS) ?? sec?.querySelector("summary");
  if (h?.textContent.trim()) return clean(h.textContent);
  return clean(el.getAttribute?.("aria-label") || "Grafik");
}

const clean = (t) => t.replace(/\s+/g, " ").replace(/^\s*\/\s*/, "").trim().slice(0, 90);

/** Kopie der Grafik als HTML; bei HTML-Grafiken mit Achse und Legende direkt dahinter. */
function chartHtml(el) {
  if (String(el.tagName).toLowerCase() === "svg") return el.outerHTML;
  let html = el.outerHTML;
  for (let s = el.nextElementSibling, k = 0; s && k < 2; s = s.nextElementSibling, k++) {
    if (!/axis|legend/.test(String(s.className))) break;
    html += s.outerHTML;
  }
  return html;
}

function heightWithExtras(el) {
  let h = el.getBoundingClientRect().height;
  if (String(el.tagName).toLowerCase() === "svg") return h;
  for (let s = el.nextElementSibling, k = 0; s && k < 2; s = s.nextElementSibling, k++) {
    if (!/axis|legend/.test(String(s.className))) break;
    h += s.getBoundingClientRect().height + 6;
  }
  return h;
}

const landscape = () => window.matchMedia?.(LANDSCAPE_QUERY).matches ?? false;

let lastSeen = null;
let list = [];

/** Die Grafik im Blick: von den mindestens zur Hälfte (bzw. 120 px) sichtbaren die, deren Mitte der Bildmitte am nächsten ist. */
function mostVisible() {
  const vh = window.innerHeight;
  let best = null;
  let bestDist = Infinity;
  for (const el of chartsOnPage()) {
    const r = el.getBoundingClientRect();
    const vis = Math.min(r.bottom, vh) - Math.max(r.top, 0);
    if (vis <= 0 || vis < Math.min(r.height / 2, 120)) continue;
    const dist = Math.abs((r.top + r.bottom) / 2 - vh / 2);
    if (dist < bestDist) {
      bestDist = dist;
      best = el;
    }
  }
  return best;
}

function open(el) {
  list = chartsOnPage();
  const idx = list.indexOf(el);
  const r = el.getBoundingClientRect();
  const svg = String(el.tagName).toLowerCase() === "svg";
  const vb = svg ? el.viewBox?.baseVal : null;
  const w0 = r.width;
  const h0 = svg && vb && vb.width > 0 && vb.height > 0 ? (r.width * vb.height) / vb.width : heightWithExtras(el);
  const root = openChartView({ html: chartHtml(el), title: chartTitle(el), w0, h0, svg });
  root.dataset.landscape = "1";
  if (list.length > 1 && idx >= 0) {
    const nav = document.createElement("span");
    nav.className = "chartfull__nav";
    nav.innerHTML = `<button type="button" class="mapzoom__btn" aria-label="Vorige Grafik"${idx === 0 ? " disabled" : ""}>‹</button><span class="mapzoom__level">${idx + 1}/${list.length}</span><button type="button" class="mapzoom__btn" aria-label="Nächste Grafik"${idx === list.length - 1 ? " disabled" : ""}>›</button>`;
    const [prev, next] = nav.querySelectorAll("button");
    const go = (d) => (e) => {
      e.stopPropagation();
      const target = list[idx + d];
      if (target?.isConnected) {
        target.scrollIntoView({ block: "center" });
        open(target);
      }
    };
    prev.addEventListener("click", go(-1));
    next.addEventListener("click", go(1));
    root.querySelector(".mapzoom__btns").prepend(nav);
  }
  lastSeen = el;
}

function onOrientation() {
  if (landscape()) {
    if (openZoomRoot()) return;
    if (document.activeElement?.matches?.("input, textarea, select, [contenteditable]")) return;
    const el = lastSeen?.isConnected && isChart(lastSeen, lastSeen.getBoundingClientRect()) ? lastSeen : mostVisible();
    if (el) open(el);
  } else if (openZoomRoot()?.dataset.landscape) {
    closeZoom();
  }
}

let ticking = false;
function onScroll() {
  if (ticking || landscape() || openZoomRoot()) return;
  ticking = true;
  requestAnimationFrame(() => {
    ticking = false;
    lastSeen = mostVisible();
  });
}

/** Quer: Grafik antippen öffnet sie groß (Bedienelemente in der Grafik behalten ihre Wirkung). */
function onClick(e) {
  if (e.defaultPrevented || !landscape() || openZoomRoot()) return;
  if (e.target.closest?.("[data-act], a, button, input, select, textarea, summary, label")) return;
  const el = e.target.closest?.(`svg, ${HTML_CHARTS}`);
  if (!el) return;
  const chart = chartsOnPage().find((c) => c === el || c.contains(el));
  if (!chart) return;
  e.preventDefault();
  open(chart);
}

export function initChartFull() {
  if (typeof window === "undefined" || !window.matchMedia) return;
  const mq = window.matchMedia(LANDSCAPE_QUERY);
  // Kurz warten: erst nach dem Drehen stehen Breite und Lage der Seite fest
  const later = () => setTimeout(onOrientation, 280);
  if (mq.addEventListener) mq.addEventListener("change", later);
  else mq.addListener?.(later);
  window.addEventListener("scroll", onScroll, { passive: true });
  document.addEventListener("click", onClick, true);
}
