// Jumyō Stark Prinzip Mobil – Muskelverteilung einer Übung (1.4.1, Stand 1.5.2), gleiche Regeln wie am PC
// (src/domain/focusInfo.ts): 1. eigener Muskelfokus der Übung, 2. Muskelfokus der Maschine,
// 3. Standardverteilung des Bewegungsmusters der Maschine, 4. Muskelgruppe als Text (erste
// Angabe 100 %, weitere 50 %), 5. nichts hinterlegt.

import { FOCUS_DATA as D } from "./focusdata.js";
import { muscleMapAll as MM, gripPatternOf } from "./pcdomain.js";

const MUSCLE_ORDER = D.muscleGroups.flatMap((g) => g.parts);

/** Übungsname ohne die Namen der Maschine (wie `nameHint` am PC, 1.5.4). */
export function nameHint(exerciseName, machineNames = []) {
  let name = (exerciseName ?? "").toLowerCase();
  const names = machineNames
    .map((n) => String(n ?? "").trim().toLowerCase())
    .filter((n) => n.length > 0)
    .sort((a, b) => b.length - a.length);
  for (const n of names) name = name.split(n).join(" ");
  return name.trim();
}

/** Namen einer Maschine aus der Exportdatei (wie `machineNamesOf` am PC). */
export function machineNamesOf(m) {
  if (!m) return [];
  const out = [];
  if (m.display_name) {
    out.push(m.display_name);
    if (m.manufacturer) out.push(`${m.manufacturer} ${m.display_name}`);
  }
  if (m.name) out.push(m.name);
  return out;
}

/**
 * Bewegungsmuster: dieselbe Rechnung wie am PC (`gripPatternOf` aus `src/domain/gripFocus.ts`, über pcdomain.js,
 * seit 1.223.0): bestätigte Listen und Kombigeräte, eigener Übungsname an der Maschine, Muster aus dem Gerätenamen
 * für Maschinen auf keiner Liste; null = keins.
 */
export function patternOf(machineId, exerciseName, machineNames = []) {
  return gripPatternOf(machineId ?? null, exerciseName ?? null, machineNames);
}

/**
 * Zeilen je Muskelgruppe mit `percent` (eingetragener Anteil) und `relative` (Hauptmuskel = 100 %,
 * seit 1.70.0 – gleiche Regel wie am PC: `focusReference` in src/domain/muscleMap.ts).
 */
function grouped(entries) {
  const reference = MM.focusReference(entries.map(([muscle, percent]) => ({ muscle, percent })));
  return D.muscleGroups
    .map((g) => {
      const rows = entries
        .filter(([m, pct]) => g.parts.includes(m) && pct > 0)
        .map(([m, pct]) => ({ muscle: m, label: D.muscleLabels[m] ?? m, percent: pct, relative: Math.round(MM.relativeFocus(pct, reference) * 100) }))
        .sort((a, b) => b.percent - a.percent || MUSCLE_ORDER.indexOf(a.muscle) - MUSCLE_ORDER.indexOf(b.muscle));
      return { label: g.label, total: rows.reduce((s, r) => s + r.percent, 0), rows };
    })
    .filter((g) => g.rows.length);
}

const splitText = (t) =>
  (t ?? "")
    .split(/[,;/+]|\s+und\s+/i)
    .map((x) => x.trim())
    .filter(Boolean);

/**
 * Verteilung für eine Übung. `focus`: { machines: {id: [[muskel, %]]}, exercises: {...} } aus der
 * Exportdatei. Rückgabe { source, title, note, groups, terms } – `terms` bei der Text-Variante.
 */
export function focusInfo({ exerciseId, exerciseName, muscleGroup, machineId, machineMuscleGroups = [], machineNames = [] }, focus) {
  const pattern = patternOf(machineId, exerciseName, machineNames);
  const gripNote = pattern
    ? `Mit Griffbreite/Fußstellung „eng“ oder „weit“ gilt im Training das passende Profil „${D.labels[pattern]}“.`
    : null;
  const own = focus?.exercises?.[exerciseId];
  if (own?.length) return { source: "exercise", title: "Eigener Muskelfokus der Übung", note: gripNote, groups: grouped(own), terms: [] };
  const mach = machineId ? focus?.machines?.[machineId] : null;
  if (mach?.length) return { source: "machine", title: "Muskelfokus der Maschine", note: gripNote, groups: grouped(mach), terms: [] };
  // Maschine mit eigener Griffbreite ohne Angabe (z. B. Rudern mit hohen Ellbogen, 1.5.2)
  const machineStd = machineId && D.patternOf[machineId] === pattern ? D.machineStandard?.[machineId] : null;
  if (pattern && (machineStd || D.standard[pattern])) {
    return {
      source: "pattern",
      title: `Standardverteilung „${D.labels[pattern]}“${machineStd ? " mit hohen Ellbogen" : ""}`,
      note: `Kein eigener Muskelfokus hinterlegt – diese Standardverteilung des Bewegungsmusters wird genommen. ${gripNote}`,
      groups: grouped(machineStd ?? D.standard[pattern]),
      terms: [],
    };
  }
  const own2 = splitText(muscleGroup);
  const terms = own2.length ? own2 : machineMuscleGroups.flatMap(splitText);
  if (terms.length) {
    return {
      source: "text",
      title: "Standardverteilung aus der Muskelgruppe",
      note: "Kein Muskelfokus hinterlegt – die erste Muskelgruppe zählt 100 %, jede weitere 50 %.",
      groups: [],
      terms: terms.map((t, i) => ({ label: t, percent: i === 0 ? 100 : 50 })),
    };
  }
  return { source: "none", title: "Keine Verteilung hinterlegt", note: "Weder Muskelfokus noch Muskelgruppe – am PC unter Training → Datenbank eintragen.", groups: [], terms: [] };
}

/** Muskelfokus aus der Exportdatei: { machines: {id: [[muskel, %]]}, exercises: {...} }. */
export function focusFromRows(rows) {
  const out = { machines: {}, exercises: {} };
  for (const r of rows("machine_muscle_focus")) (out.machines[r.machine_id] ??= []).push([r.muscle, r.percent]);
  for (const r of rows("exercise_muscle_focus")) (out.exercises[r.exercise_id] ??= []).push([r.muscle, r.percent]);
  return out;
}
