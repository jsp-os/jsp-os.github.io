// Regel (Wunsch des Nutzers 09.12.2026, wie PC 1.0.328): Ein Tipp auf einen Reiter führt immer direkt auf
// diesen Reiter zurück – auch wenn er schon offen ist. Alles Aktuelle (offene Bearbeitung, Detailansicht,
// Auswahl, aufgeklappte Formulare) wird abgebrochen. Gilt für Reiter, Unterreiter und den Bereich im Menü.
// Sitzungszustand ohne Bearbeitung bleibt (Menü, Fächer, offene Settings-Gruppen).

const KEEP = new Set([
  "menuOpen",
  "quickOpen",
  "tabsOpen",
  "setGroupsOpen",
  "pendingOpen",
  "accountForm",
]);
const TRANSIENT = /(Edit|Editing|Draft|Open|Pick|Form|Sel|Detail|More)$/;

/** Offene Bearbeitungen und Detailansichten verwerfen. Gibt die Anzahl der verworfenen Zustände zurück. */
export function resetTransientState(S) {
  let n = 0;
  for (const k of Object.keys(S)) {
    if (!TRANSIENT.test(k) || KEEP.has(k) || S[k] === undefined) continue;
    delete S[k];
    n += 1;
  }
  return n;
}

/** Ist der Knopf der schon offene Reiter oder Unterreiter? */
export function isActiveTab(el) {
  if (!el?.classList) return false;
  if (el.classList.contains("tab") && el.classList.contains("active")) return true;
  return (
    Boolean(el.closest?.(".subtabs")) &&
    (el.classList.contains("is-active") || el.getAttribute("aria-checked") === "true")
  );
}
