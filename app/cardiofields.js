// Jumyō Stark Prinzip Mobil – Felder eines Cardio-Blocks wie am PC (1.253.0, Wunsch des Nutzers vom 07.12.2026:
// „Die Eingabemaske ist auf dem Handy stark reduziert. Hier sollen die gleichen Felder einzutragen
// sein“). Reihenfolge und Beschriftung wie `CardioSets.tsx`: Felder der Cardio-Art (ohne Strecke, die
// steht neben den Minuten), dann Ø Puls, Max. Puls, kcal brutto, kcal netto, Ø MET (1.398.0) und MET-min (1.346.0).
// Gespeichert werden die Werte in den Spalten von `workout_set` (im Satz unter `extra`), so gehen sie
// unverändert an den PC und zählen in der Körperkarte.

/** Feld der Desktop-App → Spalte in `workout_set` */
export const CARDIO_COLUMNS = {
  inclinePct: "incline_pct",
  elevationM: "elevation_m",
  powerW: "power_w",
  powerMaxW: "power_max_w",
  cadence: "cadence",
  cadenceMax: "cadence_max",
  level: "level",
  hrAvg: "hr_avg",
  hrMax: "hr_max",
  deviceKcal: "device_kcal",
  deviceKcalNet: "device_kcal_net",
  deviceMetMin: "device_met_min",
  speedMaxKmh: "speed_max_kmh",
  // Ø MET (1.398.0): keine Spalte, gerechnet mit der Dauer aus bzw. in MET-min (`syncMet`)
  avgMet: "avg_met",
};

/** Ganzzahlige Felder (Tastatur ohne Komma) */
const WHOLE = new Set(["cadence", "cadenceMax", "hrAvg", "hrMax", "deviceKcal", "deviceKcalNet"]);

/**
 * Zusatzfelder eines Blocks: `[{ key, col, label, info, mode }]`. `cardio` = `pcdomain.cardio`
 * (cardioFields, cardioFieldLabel, CARDIO_FIELD_INFO), `kind` = Cardio-Art.
 */
export function cardioExtraFields(cardio, kind) {
  const own = (cardio?.cardioFields?.(kind ?? "other") ?? []).filter((f) => f !== "distance");
  const label = (f) => cardio?.cardioFieldLabel?.(f, kind ?? "other") ?? f;
  const fixed = [
    ["hrAvg", "Ø Puls"],
    ["hrMax", "Max. Puls"],
    ["deviceKcal", "kcal brutto"],
    ["deviceKcalNet", "kcal netto"],
    ["avgMet", "Ø MET"],
    ["deviceMetMin", "MET-min"],
  ];
  return [...own.map((f) => [f, label(f)]), ...fixed]
    .filter(([f]) => CARDIO_COLUMNS[f])
    .map(([key, text]) => ({
      key,
      col: CARDIO_COLUMNS[key],
      label: text,
      info: cardio?.CARDIO_FIELD_INFO?.[key] ?? "",
      mode: WHOLE.has(key) ? "numeric" : "decimal",
    }));
}

/**
 * Dauer und Beginn beim Nachtragen bzw. Bearbeiten einer Cardio-Einheit (1.254.0, wie PC 1.0.315
 * `workoutAutoTime.ts`): Dauer = Summe der Blöcke, Beginn = jetzt − Dauer (nur heute). Gilt, solange
 * die Felder nicht von Hand geändert wurden (`autoDur`/`autoStart` im Training) und nur, wenn alle
 * Übungen mit Blöcken Cardio sind. Laufende Trainings bleiben unberührt (Start = echter Beginn).
 * Ändert `w` und gibt true zurück, wenn sich etwas geändert hat.
 */
export function applyAutoTimes(w, isCardio, { now = new Date(), today, startBefore }) {
  if (!w || !(w.backfill || w.editOf)) return false;
  if (w.autoDur === undefined) w.autoDur = w.durationMin === null || w.durationMin === undefined;
  if (w.autoStart === undefined) w.autoStart = w.autoDur;
  if (!w.autoDur) return false;
  const used = (w.exercises ?? []).filter((e) => (e.sets ?? []).length > 0);
  if (!used.length || !used.every((e) => isCardio(e.exerciseId))) return false;
  let seconds = 0;
  for (const e of used) for (const s of e.sets) if (Number.isFinite(s.durationSeconds) && s.durationSeconds > 0) seconds += s.durationSeconds;
  if (seconds <= 0) return false;
  const minutes = Math.max(1, Math.round(seconds / 60));
  let changed = w.durationMin !== minutes;
  w.durationMin = minutes;
  if (w.autoStart && w.date === today && typeof startBefore === "function") {
    const start = startBefore(now, minutes);
    changed = changed || w.startTime !== start;
    w.startTime = start;
  }
  return changed;
}

/**
 * Ø MET und MET-min eines Satzes (1.398.0, wie PC 1.0.498): Der getippte Wert gilt, der andere wird
 * mit der Dauer gerechnet. Getippter Ø MET steht in `s.avgMet`, gespeichert wird MET-min in `extra`.
 * `met` = `pcdomain.metMinutes`. Liefert { avg, minutes } (null = leer).
 */
export function syncMet(s, met) {
  const seconds = Number.isFinite(s.durationSeconds) ? s.durationSeconds : null;
  if (Number.isFinite(s.avgMet)) {
    const minutes = met?.metMinutesFrom?.(s.avgMet, seconds) ?? null;
    s.extra = { ...(s.extra ?? {}), device_met_min: minutes };
    return { avg: s.avgMet, minutes };
  }
  const minutes = s.extra?.device_met_min ?? null;
  return { avg: met?.avgMetFrom?.(minutes, seconds) ?? null, minutes };
}
