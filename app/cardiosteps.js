// Jumyō Stark Prinzip Mobil – Cardio in Schritten je Tag für die Bewertung am Schrittziel (1.417.0, wie PC
// `cardioSteps.ts`): nur, wenn Settings → Tagesziele „Bewegung gesamt“ zählt, sonst undefined – dann gelten
// allein die echten Schritte. Je Einheit dieselbe Rechnung wie in der Overview („Bewegung gesamt“); Regeln in
// src/domain/stepEquivalent.ts und src/domain/stepsGoal.ts.

import * as D from "./pcdomain.js";
import * as P from "./pcdb.js";
import { goalModeOf } from "./stepequiv.js";

/** Äquivalent je Tag ab `from` (Tage ohne Cardio fehlen in der Map). */
export function cardioStepsOf(db, from) {
  if (goalModeOf(db) === "steps") return undefined;
  const profile = db.profile ?? null;
  const byDay = new Map();
  for (const row of db.workouts) {
    if ((row.status ?? "done") !== "done" || row.date < from) continue;
    const weightKg = P.stepEnergy(db, row.date).weightKg;
    if (weightKg === null) continue;
    const w = P.workoutOf(db, row);
    if (!w.exercises.some((e) => e.cardioKind)) continue;
    const t = P.trainingEnergy(w, { weightKg, sex: profile?.sex ?? null, age: profile ? P.ageOn(profile, row.date) : null });
    const n = D.stepEquivalent.stepEquivalents(t?.cardio ?? [], weightKg).total;
    if (n > 0) byDay.set(row.date, (byDay.get(row.date) ?? 0) + n);
  }
  return byDay;
}
