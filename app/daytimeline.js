// Jumyō Stark Prinzip Mobil – Overview → „Tag im Überblick“ (1.269.0, wie PC 1.0.333): alle Einträge des
// Tages als Liste oder – per Schalter – als Zeitleiste wie der Tagesverlauf bei Nutrition. Reine
// Darstellung: die Ereignisse kommen aus `dayTimeline` (src/domain), die Lage aus `layoutDay`.

import * as D from "./pcdomain.js";

/** Zeitleiste in Pixeln je Minute und Kartenhöhe (wie am PC) */
export const PX_PER_MIN = 0.8;
export const CARD_H = 44;

const esc = (v) =>
  String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const ic = (paths) => `<svg class="dtl-ic" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;

/** Symbole je Art (wie die Lucide-Symbole am PC) */
export const ICONS = {
  sleep: ic('<path d="M2 20v-8a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v8"/><path d="M4 10V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v4"/><path d="M12 4v6"/><path d="M2 18h20"/>'),
  meal: ic('<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>'),
  workout: ic('<path d="M6 5v14M18 5v14M3 9v6M21 9v6M6 12h12"/>'),
  caffeine: ic('<path d="M10 2v2M14 2v2M6 2v2"/><path d="M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1"/>'),
  supplement: ic('<path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z"/><path d="m8.5 8.5 7 7"/>'),
  measurement: ic('<path d="M21.3 15.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6a2.4 2.4 0 0 1-3.4 0L2.7 8.7a2.41 2.41 0 0 1 0-3.4l2.6-2.6a2.41 2.41 0 0 1 3.4 0Z"/><path d="m14.5 12.5 2-2M11.5 9.5l2-2M8.5 6.5l2-2M17.5 15.5l2-2"/>'),
  glucose: ic('<path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z"/>'),
  hrt: ic('<path d="m18 2 4 4M17 7l3-3M19 9 8.7 19.3c-1 1-2.5 1-3.4 0l-.6-.6c-1-1-1-2.5 0-3.4L15 5M9 11l4 4M5 19l-3 3M14 4l6 6"/>'),
  protocol: ic('<path d="M10 2v7.527a2 2 0 0 1-.211.896L4.72 20.55a1 1 0 0 0 .9 1.45h12.76a1 1 0 0 0 .9-1.45l-5.069-10.127A2 2 0 0 1 14 9.527V2M8.5 2h7M7 16h10"/>'),
  // Tätigkeit der Alltagsbewegung mit Zeitraum (1.273.0): Fußspuren wie am PC
  activity: ic('<path d="M4 16v-2.38C4 11.5 2.97 10.5 3 8c.03-2.72 1.49-6 4.5-6C9.37 2 10 3.8 10 5.5c0 3.11-2 5.66-2 8.68V16a2 2 0 1 1-4 0Z"/><path d="M20 20v-2.38c0-2.12 1.03-3.12 1-5.62-.03-2.72-1.49-6-4.5-6C14.63 6 14 7.8 14 9.5c0 3.11 2 5.66 2 8.68V20a2 2 0 1 0 4 0Z"/><path d="M16 17h4M4 13h4"/>'),
};

/** Schalter Liste ↔ Zeitleiste (oben im Kartenkörper; der Kopf klappt die Karte) */
export function switchHtml(chart) {
  return `<div class="dtl-bar"><button type="button" class="sw${chart ? " is-on" : ""}" role="switch" aria-checked="${chart}" data-act="ov-day-view" data-arg="${chart ? "list" : "chart"}"><span class="sw__track" aria-hidden="true"><span class="sw__thumb"></span></span><span>Zeitleiste</span></button></div>`;
}

function listHtml(events) {
  return `<ol class="dtl-list">${events
    .map((e) => {
      const head = `<span class="dtl-list__time">${esc(e.time ?? "–")}</span><span class="dtl-list__ic dtl--${esc(e.kind)}">${ICONS[e.kind] ?? ""}</span><span class="dtl-list__text"><strong>${esc(e.title)}</strong>${e.detail ? `<span class="muted small">${esc(e.detail)}</span>` : ""}</span>`;
      if (e.items?.length)
        return `<li class="dtl-list__item"><details class="dtl-list__group"><summary>${head}</summary><ul class="dtl-list__values">${e.items
          .map((i) => `<li><span>${esc(i.label)}</span><span class="num">${esc(i.value)}</span></li>`)
          .join("")}</ul></details></li>`;
      return `<li class="dtl-list__item">${head}</li>`;
    })
    .join("")}</ol>`;
}

function chartHtml(events) {
  const l = D.dayTimelineView.layoutDay(events, { pxPerMin: PX_PER_MIN, cardH: CARD_H, gap: 4 });
  const hours = l.hours.map((h) => `<div class="dt-chart__hour" style="top:${h.y}px"><span>${esc(h.label)}</span></div>`).join("");
  const bars = l.placed
    .filter((p) => p.bar)
    .map((p) => `<div class="dt-chart__bar dtl--${esc(p.event.kind)}" style="top:${p.bar.top}px;height:${p.bar.height}px" aria-hidden="true"></div>`)
    .join("");
  const cards = l.placed
    .map(
      (p) =>
        `<span class="dt-chart__dot dtl--${esc(p.event.kind)}" style="top:${p.y}px" aria-hidden="true"></span><div class="dt-chart__card dtl-card--${esc(p.event.kind)}" style="top:${p.y}px;height:${CARD_H}px"><span class="dt-chart__time">${esc(p.event.time)}</span>${ICONS[p.event.kind] ?? ""}<span class="dt-chart__text"><strong>${esc(p.event.title)}</strong>${p.event.detail ? `<span class="muted small">${esc(p.event.detail)}</span>` : ""}</span></div>`,
    )
    .join("");
  const untimed = l.untimed.length ? `<p class="muted small">Ohne Uhrzeit: ${esc(l.untimed.map((e) => e.title).join(" · "))}</p>` : "";
  return `<div class="dt-chart"><div class="dt-chart__axis" style="height:${l.height + 8}px">${hours}${bars}${cards}</div>${untimed}</div>`;
}

/** Körper der Karte: Schalter plus Liste bzw. Zeitleiste. */
export function dayTimelineBody(events, chart) {
  if (!events.length) return `<p class="muted">An diesem Tag ist noch nichts erfasst.</p>`;
  return `${switchHtml(chart)}${chart ? chartHtml(events) : listHtml(events)}`;
}
