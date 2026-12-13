// Jumyō Stark Prinzip Mobil – Schritt-Äquivalent aus Cardio (1.292.0, wie PC 1.0.351 `StepEquivalent.tsx`).
// Overview: zwei Ringe „Schritte“ und „Bewegung gesamt“ (Vorschlag B); Training → NEAT → „Alltagsbewegung
// am …“: geteilter Balken (Vorschlag A) und darunter die Aufstellung zum Nachrechnen (Vorschlag C).
// Rechnung in src/domain/stepEquivalent.ts (über pcdomain.js).

import * as D from "./pcdomain.js";

const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const F = (v) => Math.round(v ?? 0).toLocaleString("de-DE");
const SE = () => D.stepEquivalent;
const BLUE = "#2B59C3";
const ORANGE = "#F39A22";

export const EQUIV_INFO =
  "Cardio ohne echte Schritte (z. B. Radfahren, Rudern, Crosstrainer, Schwimmen) wird in Schritte umgerechnet: Minuten × (MET − 1) ÷ 2 × 100 – zügiges Gehen mit etwa 100 Schritten je Minute entspricht etwa 3 MET, 1 MET Ruheumsatz zählt nicht mit. Die Intensität kommt aus dem Mehrverbrauch des Blocks (Leistung, Tempo oder Puls), sonst aus dem MET-Wert der Art. Gehen, Laufen, Laufband und Treppe zählt die Uhr schon als Schritte. Die Kalorien zählen nur einmal unter Cardio. Radfahren ersetzt die Wirkung auf Herz und Kreislauf gut, nicht aber die Stoßbelastung für die Knochen.";

/** Einstellung „Schrittziel zählt“ (Settings → Tagesziele), Voreinstellung Bewegung gesamt */
export function goalModeOf(db) {
  return SE().parseStepsGoalMode(db?.settings?.get?.(SE().STEPS_GOAL_MODE_KEY) ?? null);
}

/** Äquivalent eines Tages aus dem Energie-Tag (`P.energyFor`) */
export function equivOfEnergy(energy) {
  if (!energy) return { items: [], total: 0 };
  return SE().stepEquivalents(
    (energy.trainings ?? []).flatMap((t) => t.cardio ?? []),
    energy.step?.weightKg ?? null,
  );
}

/** Vorschlag A: geteilter Balken */
export function splitBarHtml(s) {
  const scale = Math.max(s.goal ?? 0, s.total, 1);
  const pct = s.mode === "steps" ? s.stepsPercent : s.totalPercent;
  const done = s.mode === "steps" ? s.steps : s.total;
  const status = s.goal === null ? "" : s.reached ? `Ziel erreicht (${Math.round(pct ?? 0)} %)` : `${Math.round(pct ?? 0)} % · noch ${F(Math.max(0, s.goal - done))}`;
  return `<div class="neat-steps step-split"><div class="macro-goal__head"><span class="macro-goal__label">${F(s.total)} Schritte gesamt</span>${s.goal !== null ? `<span class="muted">von ${F(s.goal)}</span>` : ""}
      ${status ? `<span class="macro-goal__status ${s.reached ? "is-reached" : ""}">${status}</span>` : ""}</div>
    <div class="step-split__bar" role="img" aria-label="${esc(`${F(s.steps)} gegangen und ${F(s.equiv)} aus Cardio`)}"><span style="width:${(s.steps / scale) * 100}%;background:${BLUE}"></span><span style="width:${(s.equiv / scale) * 100}%;background:${ORANGE}"></span>${
      s.goal !== null && s.total > s.goal ? `<i style="left:${(s.goal / scale) * 100}%"></i>` : ""
    }</div>
    <p class="step-split__legend muted small"><span><i style="background:${BLUE}"></i>${F(s.steps)} gegangen</span><span><i style="background:${ORANGE}"></i>${F(s.equiv)} aus Cardio</span><span>Ziel zählt: ${esc(SE().STEPS_GOAL_MODE_LABELS[s.mode])}</span></p></div>`;
}

/** Vorschlag C: Aufstellung zum Nachrechnen */
export function equivListHtml(s, items) {
  const L = SE().KIND_LABEL;
  return `<details class="step-equiv"><summary>So wird gerechnet</summary><table class="step-equiv__table"><tbody>
    <tr><td>Gegangen (Uhr bzw. eingetragen)</td><td class="num">${F(s.steps)}</td></tr>
    ${items
      .map(
        (i) =>
          `<tr><td>${esc(i.name)}${i.name !== L[i.kind] ? ` (${esc(L[i.kind])})` : ""} · ${i.minutes} min · <span class="muted">${String(i.met).replace(".", ",")} MET aus ${esc(i.basis)}</span></td><td class="num step-equiv__plus">+ ${F(i.steps)}</td></tr>`,
      )
      .join("")}
    <tr class="step-equiv__sum"><td>Gesamt${s.goal !== null ? ` · Ziel ${F(s.goal)}` : ""}</td><td class="num">${F(s.total)}</td></tr>
  </tbody></table><p class="muted small">${esc(EQUIV_INFO)}</p></details>`;
}

function ringHtml(percent, color, label, sub) {
  const r = 40;
  const c = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(100, percent ?? 0));
  return `<div class="step-ring"><svg viewBox="0 0 96 96" width="88" height="88" role="img" aria-label="${esc(`${label}: ${sub}`)}">
    <circle cx="48" cy="48" r="${r}" fill="none" stroke="var(--line)" stroke-width="8"/>
    <circle cx="48" cy="48" r="${r}" fill="none" stroke="${color}" stroke-width="8" stroke-linecap="round" stroke-dasharray="${((p / 100) * c).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 48 48)"/>
    <text x="48" y="53" text-anchor="middle" class="step-ring__pct">${percent === null ? "–" : `${Math.round(percent)} %`}</text></svg>
    <b>${esc(label)}</b><span class="muted small">${esc(sub)}</span></div>`;
}

/** Vorschlag B: zwei Ringe (Overview) */
export function ringsHtml(s) {
  return `<div class="step-rings" title="${esc(EQUIV_INFO)}">${ringHtml(s.stepsPercent, BLUE, "Schritte", s.goal !== null ? `${F(s.steps)} / ${F(s.goal)}` : F(s.steps))}${ringHtml(
    s.totalPercent,
    ORANGE,
    "Bewegung gesamt",
    `${F(s.total)} inkl. ${F(s.equiv)} aus Cardio`,
  )}</div>`;
}
