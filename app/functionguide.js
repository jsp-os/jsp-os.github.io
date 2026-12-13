// Jumyō Stark Prinzip Mobil – Erklärgrafiken der Funktionstests (1.263.0, wie am PC 1.0.326 `functionTestGuides.ts`).
// Je Test eine Grafik (Ausführung, Messung, Wertung) – vom Nutzer, auf 1600 px WebP verkleinert (je ~80 KB).
// Zu sehen an der Kachel im Longevity-Überblick („So wird getestet“) und oben im Verlauf der Messgröße;
// Antippen öffnet die Grafik groß mit Zoom.

import * as D from "./pcdomain.js";
import { openImageZoom } from "./mapzoom.js";

const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/** Grafik je Messgröße (IDs aus `D.functionTests.FUNCTION_TEST_METRICS`). */
export function functionGuides() {
  const M = D.functionTests.FUNCTION_TEST_METRICS;
  return {
    [M.srt]: {
      src: "icons/funktionstest-sitting-rising-test.webp",
      title: "Sitting-Rising-Test",
      alt: "Sitting-Rising-Test: ohne Hilfe hinsetzen und aufstehen, je 5 Punkte, Abzüge für jede Stütze und für Gleichgewichtsverlust, Einstufung von 0 bis 10 Punkten",
    },
    [M.stance]: {
      src: "icons/funktionstest-einbeinstand.webp",
      title: "Einbeinstand",
      alt: "Einbeinstand: barfuß, freier Fuß an der Wade, Augen offen, Zielwert mindestens 10 Sekunden, bester von drei Versuchen",
    },
    [M.sitReach]: {
      src: "icons/funktionstest-sit-and-reach.webp",
      title: "Sit-and-Reach",
      alt: "Sit-and-Reach: im Langsitz an der Messbox nach vorn reichen, abgelesen am Kasten mit den Fußsohlen bei 26 cm, bester von zwei Versuchen",
    },
  };
}

export const functionGuideOf = (metricId) => (metricId ? (functionGuides()[metricId] ?? null) : null);

/** Kleiner Knopf „So wird getestet“ (Kachel). */
export function guideButtonHtml(metricId) {
  const g = functionGuideOf(metricId);
  return g ? `<button type="button" class="linkbtn small ft-guide-btn" data-act="ft-guide" data-arg="${esc(metricId)}" aria-label="${esc(g.title)}: Erklärgrafik öffnen">🖼 So wird getestet</button>` : "";
}

/** Vorschau der Grafik über die ganze Breite (Verlauf der Messgröße). */
export function guideFigureHtml(metricId) {
  const g = functionGuideOf(metricId);
  return g
    ? `<section class="card ft-guide"><button type="button" class="ft-guide__open" data-act="ft-guide" data-arg="${esc(metricId)}" aria-label="${esc(g.title)}: Erklärgrafik groß öffnen">
        <img src="${esc(g.src)}" loading="lazy" width="1600" height="1075" alt="${esc(g.alt)}"></button>
        <p class="muted small">So wird getestet – antippen zum Vergrößern.</p></section>`
    : "";
}

export const functionGuideActions = {
  "ft-guide": (el) => {
    const g = functionGuideOf(el.dataset.arg);
    if (g) openImageZoom(g.src, g.title);
  },
};
