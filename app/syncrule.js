// Jumyō Stark Prinzip Mobil – Grundsatz für jeden Abgleich (Wunsch des Nutzers 12.12.2026 12:14):
// „Egal von welchem Gerät, der letzte aktuellere Zeitstempel gewinnt.“
//
// Am Handy liegen eigene Änderungen über dem Stand vom PC (`local.rows`, `local.deleted` …). Nach dem Laden
// einer neuen PC-Datei räumen die `prune…`-Funktionen auf. Bisher entfiel eine Handy-Zeile nur, wenn sie schon
// übertragen war; eine nicht übertragene ältere Handy-Änderung verdeckte so eine neuere vom PC, und ein
// Löschvermerk vom Handy verdeckte eine spätere Änderung am PC. Diese Regeln gelten jetzt überall gleich.
//
// Zeitstempel werden als Zeitpunkt verglichen (nicht als Text): Der PC schreibt manche Stände ohne
// Millisekunden („…:41Z“), das Handy mit („…:41.500Z“) – als Text wäre „…:41Z“ fälschlich neuer.

/** Zeitpunkt in ms oder null */
export function tsMs(s) {
  if (s === null || s === undefined || s === "") return null;
  const t = Date.parse(String(s));
  return Number.isFinite(t) ? t : null;
}

/** Vergleich zweier Stände: > 0 = a neuer, 0 = gleich, < 0 = b neuer, null = nicht vergleichbar */
export function compareStamps(a, b) {
  const x = tsMs(a);
  const y = tsMs(b);
  if (x !== null && y !== null) return x === y ? 0 : x > y ? 1 : -1;
  if (a && b) return String(a) === String(b) ? 0 : String(a) > String(b) ? 1 : -1;
  return null;
}

/** Stand vom PC ist mindestens so neu wie der vom Handy */
export function pcAtLeast(pcAt, localAt) {
  const c = compareStamps(pcAt, localAt);
  return c !== null && c >= 0;
}

/** Stand vom PC ist echt neuer als der vom Handy */
export function pcNewer(pcAt, localAt) {
  const c = compareStamps(pcAt, localAt);
  return c !== null && c > 0;
}

/**
 * Entfällt eine Handy-Zeile zugunsten der Zeile vom PC? Übertragen: sobald der PC mindestens so neu ist.
 * Nicht übertragen: wenn der PC echt neuer ist (dann ist die Handy-Änderung die ältere).
 * `localAt` ist der Stand der Handy-Zeile (meist `e.row.updated_at`).
 */
export function localYields(sent, pcRow, localAt) {
  if (!pcRow) return false;
  return sent ? pcAtLeast(pcRow.updated_at, localAt) : pcNewer(pcRow.updated_at, localAt);
}

/**
 * Entfällt ein Löschvermerk vom Handy? Übertragen und der PC hat die Zeile nicht mehr: erledigt.
 * Der PC hat die Zeile nach dem Löschen geändert (übertragen oder nicht): die Änderung gewinnt.
 */
export function deletionYields(d, pcRow) {
  if (!pcRow) return !!d?.sent;
  return pcNewer(pcRow.updated_at, d?.at);
}

/**
 * Fachliche Schlüssel wie beim Abgleich am PC (`NATURAL_KEYS` in `import.rs`): Gleicher Schlüssel, andere
 * Kennung gilt als derselbe Eintrag – der PC übernimmt eine Zeile vom Handy dann unter seiner Kennung.
 * Ohne diesen Abgleich fand das Handy seine übertragene Zeile am PC nie wieder (wie beim Termin 12.12.2026).
 */
export const NATURAL_KEYS = {
  exercise: ["name", "machine_id"],
  training_plan: ["name"],
  food: ["name", "brand"],
  recipe: ["name"],
  body_metric: ["name"],
  sleep_log: ["date"],
  recovery_log: ["date"],
  body_measurement: ["metric_id", "date"],
  daily_goal: ["valid_from"],
  nutrition_day_entry: ["date"],
  nutrition_day_value: ["entry_id", "nutrient"],
  meal_day: ["date"],
  meal_value: ["meal_id", "nutrient"],
  neat_day: ["date"],
  supplement_stack: ["name"],
  nutrient_field: ["key"],
  supplement: ["name"],
  supplement_value: ["supplement_id", "nutrient"],
  checklist: ["name"],
  todo_list: ["name"],
  protocol_substance: ["name"],
  training_day_status: ["date"],
  grip_strength_measurement: ["date"],
  machine_muscle_focus: ["machine_id", "muscle"],
  exercise_muscle_focus: ["exercise_id", "muscle"],
  lab_analyte: ["name"],
  lab_draw: ["date", "time"],
  lab_result: ["draw_id", "analyte_id"],
  lifetime_record: ["category", "name"],
  glucose_reading: ["source", "measured_at", "kind"],
  cycle_day: ["date"],
  // Termine an derselben Stelle (`remap_plan_slots`, 1.0.347)
  training_plan_slot: ["plan_day_id", "position"],
};

/** Suche nach der PC-Zeile zu einer Handy-Zeile: erst über die Kennung, dann über den fachlichen Schlüssel. */
export function pcLookup(table, pcRows) {
  const list = pcRows ?? [];
  const byId = new Map(list.map((r) => [r.id, r]));
  const keys = NATURAL_KEYS[table];
  const keyOf = (r) => keys.map((k) => String(r?.[k] ?? "")).join("\u0001");
  const byKey = keys ? new Map(list.map((r) => [keyOf(r), r])) : null;
  return (row) => byId.get(row?.id) ?? (byKey && row ? byKey.get(keyOf(row)) : undefined);
}
