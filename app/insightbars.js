// Grafik-Bausteine der Auswertungen am Handy (1.377.4, wie PC 1.0.465 `DiffBars.tsx`/`RecoveryBands`):
// Unterschied-Skala nach Stärke (Antippen klappt Einzelheiten auf) und Zeilen mit Band für die
// gemessene Erholung. Rechnung in `src/domain/insightBars.ts` (D.insightBars).
import * as D from "./pcdomain.js";
import { esc } from "./pcview.js";

// Aufbau-Animation nur beim ersten Anzeigen je Grafik (nicht bei jedem Neuzeichnen)
const shown = new Set();
function animClass(key) {
  if (shown.has(key)) return "";
  shown.add(key);
  return " is-anim";
}

const CHEV = `<svg class="dbar__chev" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

/** Stärke einer Korrelation in Worten. */
export const strengthWord = (r) => (Math.abs(r) >= 0.5 ? "deutlich" : Math.abs(r) >= 0.3 ? "mäßig" : "leicht");

/**
 * items: { key, label, value, pct, tone, valueText, hint?, detail (HTML) }, nach Stärke sortiert.
 */
export function diffBarsHtml(key, items, { aria, left = "", right = "" }) {
  if (!items.length) return "";
  return `<div class="dbars${animClass(key)}" role="list" aria-label="${esc(aria)}">${items
    .map(
      (it, i) => `<details class="dbar" role="listitem"><summary class="dbar__row"><span class="dbar__label">${esc(it.label)}${it.hint ? `<span class="dbar__hint">${esc(it.hint)}</span>` : ""}</span><span class="dbar__track" aria-hidden="true"><span class="dbar__fill dbar__fill--${it.tone} dbar__fill--${it.value < 0 ? "neg" : "pos"}" style="width:${it.pct / 2}%;animation-delay:${Math.min(i, 8) * 60}ms"></span></span><span class="dbar__value dbar__value--${it.tone}">${esc(it.valueText)}</span>${CHEV}</summary><div class="dbar__detail">${it.detail}</div></details>`,
    )
    .join("")}${left || right ? `<div class="dbar__scale" aria-hidden="true"><span>${esc(left)}</span><span>${esc(right)}</span></div>` : ""}</div>`;
}

/** Mit/ohne-Balken für die aufgeklappte Zeile. rows: { label, pct, text, muted? } */
export function pairBarsHtml(rows) {
  return `<div class="pairbars">${rows
    .map((r) => `<div class="pairbars__row"><span class="pairbars__label">${esc(r.label)}</span><span class="pairbars__track" aria-hidden="true"><span class="pairbars__fill${r.muted ? " pairbars__fill--muted" : ""}" style="width:${r.pct}%"></span></span><span class="pairbars__value">${esc(r.text)}</span></div>`)
    .join("")}</div>`;
}

/** Korrelationen (InsightItem mit r) als Balken nach Stärke; Antippen zeigt den Satz. */
export function correlationBarsHtml(key, items, aria = "Zusammenhänge nach Stärke") {
  const bars = D.insightBars.correlationBars(items);
  return diffBarsHtml(
    key,
    bars.map((b) => ({ ...b, valueText: strengthWord(b.value), detail: `<p class="small dbar__text">${esc(b.text)}</p>` })),
    { aria, left: "gegenläufig", right: "gleichläufig" },
  );
}

/**
 * Gemessene Erholung als Zeilen mit Band (wie PC `RecoveryBands`). rows mit Wert; fmt(v, digits),
 * signed(v, digits), range(row) liefert den Polar-Bereich als Text.
 */
export function recoveryBandsHtml(rows, { anyPolar, fmt, signed, range }) {
  if (!rows.length) return "";
  const head = `<div class="rband__row rband__row--head" role="row"><span role="columnheader">Messung</span><span role="columnheader" class="tnum">Wert</span><span role="columnheader">${anyPolar ? "Lage im Bereich" : "Lage zum Ø"}</span><span role="columnheader" class="tnum">Δ Ø</span></div>`;
  const body = rows
    .map((r) => {
      const b = D.insightBars.recoveryBand(r);
      const tone = b?.tone ?? "neutral";
      const title = [`Ø 28 Tage davor: ${r.baseline !== null ? `${fmt(r.baseline, r.digits)} ${r.unit}` : "–"}`, anyPolar ? `Normalbereich (Polar): ${range(r)}` : null].filter(Boolean).join(" · ");
      const track = b
        ? `${b.bandFrom !== null && b.bandTo !== null ? `<span class="rband__band" style="left:${b.bandFrom}%;width:${b.bandTo - b.bandFrom}%"></span>` : ""}${b.baseline !== null ? `<span class="rband__base" style="left:${b.baseline}%"></span>` : ""}<span class="rband__dot rband__dot--${tone}" style="left:${b.marker}%"></span>`
        : "";
      const diff =
        r.difference !== null
          ? `${tone === "better" ? "▲ " : tone === "worse" ? "▼ " : ""}${esc(signed(r.difference, r.digits))}${r.againstPolar ? ' <span class="muted small">Polar</span>' : ""}`
          : `<span class="muted small">${r.baselineCount < 5 ? "ab 5 Tagen" : "–"}</span>`;
      return `<div class="rband__row" role="row"><span role="cell" class="rband__label">${esc(r.label)}</span><span role="cell" class="tnum rband__value">${esc(fmt(r.today, r.digits))} <span class="muted small">${esc(r.unit)}</span></span><span role="cell" class="rband__track" aria-label="${esc(title)}">${track}</span><span role="cell" class="tnum rband__diff rband__diff--${tone}">${diff}</span></div>`;
    })
    .join("");
  return `<div class="rband${animClass(`rband-${rows.map((r) => r.key).join(",")}`)}" role="table" aria-label="Messungen der Nacht">${head}${body}</div>`;
}
