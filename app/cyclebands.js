// Jumyō Stark Prinzip Mobil – zweite Zyklushälfte als Band in Verläufen (1.313.0, wie PC 1.0.375,
// `cycleBandsStore.ts`). Leer, wenn der Zyklus-Reiter nicht sichtbar ist oder keine Tage erfasst sind.
// Bewusst ohne Import von cycle.js (zieht Bildschirm-Module nach, die in Node-Tests fehlen).
import * as D from "./pcdomain.js";
import * as PS from "./pcsettings.js";
import { cycleDaysOf } from "./superdata.js";
import { buildDb, X } from "./diary.js";

/** Bänder des letzten Jahres bis `today` (Geschlecht aus dem Profil). */
export function cycleBands(today) {
  try {
    const S = X.S;
    const sex = buildDb().profile?.sex ?? null;
    const C = D.cycle;
    const prof = C.parseCycleProfile(PS.effective(S.catalog, S.pcsettings, C.CYCLE_PROFILE_KEY));
    if (!C.cycleTabVisible(sex ?? null, prof)) return [];
    const days = cycleDaysOf(S.catalog, S.super);
    if (!days.length) return [];
    return C.phaseBands(C.phaseByDate(days, prof, D.trends.shiftDays(today, -365), today));
  } catch {
    return [];
  }
}
