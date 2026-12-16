// Schritte der Uhr bestätigen (1.326.0, wie PC 1.0.388; Wunsch des Nutzers vom 16.12.2026): Meldet Polar
// (vom PC) für einen Tag andere Schritte als die eigene Eingabe, fragt die App unter Overview und
// Training → Cardio & NEAT „Übernehmen“ oder „Meine behalten“. Regeln: pcdomain `stepsConfirm`
// (src/domain/stepsConfirm.ts). Abgelehnte Uhr-Werte merkt sich das Handy in `S.prefs.stepsKept`.

import * as D from "./pcdomain.js";
import { esc, S } from "./appbase.js";

/** Schritte der Uhr eines Tages aus den PC-Daten (Polar zuerst), sonst null. */
export function watchStepsOn(date) {
  const list = (S.catalog?.pc?.wearable_day ?? []).filter((r) => r.date === date && r.steps != null);
  return (list.find((r) => r.source === "polar") ?? list[0])?.steps ?? null;
}

/** Zu bestätigender Uhr-Wert des Tages oder null. */
export function stepsProposal(date, own) {
  const SC = D.stepsConfirm;
  if (!SC) return null;
  return SC.stepsToConfirm(date, own ?? null, watchStepsOn(date), SC.parseKeptSteps(JSON.stringify(S.prefs?.stepsKept ?? {})));
}

/** Frage „Übernehmen / Meine behalten“ (leer, wenn nichts zu bestätigen ist). */
export function stepsConfirmHtml(date, own) {
  const n = stepsProposal(date, own);
  if (n === null) return "";
  const f = (v) => D.formatNumber(v, 0);
  return `<div class="steps-confirm" role="group" aria-label="Schritte der Uhr übernehmen?">
    <p class="steps-confirm__text">Polar hat <strong>${f(n)}</strong> Schritte gemessen, eingetragen sind <strong>${f(own)}</strong>. Übernehmen?</p>
    <div class="row-actions"><button class="btn sm primary" data-act="steps-adopt" data-arg="${esc(date)}" data-steps="${n}">${f(n)} übernehmen</button><button class="btn sm" data-act="steps-keep" data-arg="${esc(date)}" data-steps="${n}">Meine behalten</button></div>
  </div>`;
}

/** „Meine behalten“: abgelehnten Uhr-Wert merken. */
export function keepWatchSteps(date, steps) {
  S.prefs.stepsKept = D.stepsConfirm.keepSteps(S.prefs.stepsKept ?? {}, date, steps);
}
