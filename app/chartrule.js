/**
 * Regel für die Querformat-Grafiken (1.299.0, `chartfull.js`): was als Grafik zählt. Ohne Seitenbezug,
 * damit die Handy-Tests sie prüfen können.
 */

export const LANDSCAPE_QUERY = "(orientation: landscape) and (max-height: 600px)";

/** Grafiken aus HTML-Bausteinen (keine SVGs); Achse und Legende direkt dahinter kommen mit. */
export const HTML_CHARTS = [
  ".lw-gantt",
  ".lw-band",
  ".tl-chart",
  ".dt-chart",
  ".stage-timeline",
  ".stage-bars",
  ".rc-bars",
  ".rs-bars",
  ".neat-bars",
  ".review-bars",
  ".day-chart__bars",
].join(", ");

/** Nicht als Grafik behandeln: Bedienelemente, Kopf/Leiste, die Körperkarte (eigene Lupe) und offene Ansichten. */
const SKIP = ".mapzoom, nav, button, a, label, .tabbar, header.top, .muscle-map, .sheet, dialog";

const MIN_W = 200;
const MIN_H = 60;

/** Ist `el` eine Grafik im Sinne der Regel? (rein, für Tests: `rect` = Größe auf der Seite) */
export function isChart(el, rect) {
  if (!el || el.closest?.(SKIP)) return false;
  const tag = String(el.tagName || "").toLowerCase();
  if (tag === "svg") {
    if (el.parentElement?.closest?.("svg")) return false;
    if (el.parentElement?.closest?.(HTML_CHARTS)) return false;
    return rect.width >= MIN_W && rect.height >= MIN_H;
  }
  if (!el.matches?.(HTML_CHARTS)) return false;
  if (el.parentElement?.closest?.(HTML_CHARTS)) return false;
  return rect.width >= 120 && rect.height >= 16;
}
