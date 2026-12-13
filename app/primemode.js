// Jumyō Stark Prinzip Mobil – Prime | Charged (Handy 1.219.0, wie PC 1.0.285). Regeln in src/domain/appMode.ts
// (über pcdomain.js). Die Wahl gilt nur für dieses Handy (`S.prefs.appMode`, geht nicht an den PC).
import * as D from "./pcdomain.js";

// Quelle der Wahl: app.js meldet sie an (so bleiben die Module ohne Abhängigkeit von der Oberfläche,
// Tests mit node)
let source = () => null;
export function setModeSource(fn) {
  source = fn;
}

/** Aktuelle Ansicht dieses Handys */
export const appMode = () => D.appMode.parseAppMode(source());

export const isPrime = () => appMode() === "prime";

/** Reiter als Paare [id, Beschriftung, …] für die Ansicht filtern (der offene bleibt). */
export function primeTabList(area, list, active) {
  const objs = list.map((t) => ({ id: t[0], t }));
  return D.appMode.primeTabs(appMode(), area, objs, active).map((o) => o.t);
}

/** Unterreiter als Paare [id, Beschriftung] filtern (mindestens einer, der offene immer). */
export function primeSubList(area, subs, active) {
  const ids = D.appMode.primeSubs(appMode(), area, subs.map(([v]) => v), active);
  return subs.filter(([v]) => ids.includes(v));
}

/** Erster sichtbarer Unterreiter einer Gruppe, wenn der gewünschte in Prime fehlt. */
export function primeSubFor(area, subs, wanted) {
  return D.appMode.primeSubFor(appMode(), area, subs.map(([v]) => v), wanted);
}

/** Karten einer Seite (Objekte mit `id`) für die Ansicht. */
export const primeCardList = (page, cards) => D.appMode.primeCards(appMode(), page, cards);

/** Schalter „Prime | Charged“ (Hauptmenü oben und Settings → Darstellung). */
export function modeSwitchHtml(cls = "") {
  const m = appMode();
  return `<div class="segmented mode-switch ${cls}" role="radiogroup" aria-label="Ansicht: Prime oder Charged">${["prime", "charged"]
    .map(
      (v) =>
        `<button type="button" role="radio" aria-checked="${v === m}" class="${[v === m ? "is-active" : "", v === "charged" ? "mode-switch__charged" : ""].filter(Boolean).join(" ")}" data-act="app-mode" data-arg="${v}" title="${D.appMode.APP_MODE_LABELS[v]}: ${D.appMode.APP_MODE_HINTS[v]}">${D.appMode.APP_MODE_LABELS[v]}</button>`,
    )
    .join("")}</div>`;
}
