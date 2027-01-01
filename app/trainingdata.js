// Jumyō Stark Prinzip Mobil – Training am Handy wie am PC (1.17.0), reine Logik.
//
// Am Handy bearbeitbar wie im Bereich Training der Desktop-App: Alltagsbewegung (NEAT, wie
// repo/neat.rs), Trainingspläne mit Tagen, Übungen, Sätzen und Terminen (repo/plan.rs), Übungen
// (repo/exercise.rs), Sportarten (repo/sport.rs) und Check-In-Fotos (repo/checkin.rs).
//
// Daten vom PC: die Tabellen der Exportdatei (catalog.exercises, catalog.sports, catalog.pc.*).
// Am Handy Geändertes liegt in `local.rows[table][id] = { row, sent }`, Gelöschtes als Löschvermerk
// `local.deleted["table:id"] = { at, sent }`. `overlayCatalog` legt beides über den Stand vom PC –
// so sehen alle Ansichten (auch Overview, Plan starten, Übungssuche) die Änderungen. Alles geht mit
// „Körperwerte … senden“ an den PC (Import „Abgleichen“: neuerer `updated_at` gewinnt).

import { deletionYields, localYields, pcLookup } from "./syncrule.js";
import { lastSessionsFromRows, usageFromRows } from "./core.js";

export const TRAIN_TABLES = [
  // Maschinen (1.99.0): eigene Maschinen anlegen, eigene Nummer, Notiz und Schlagworte
  "machine",
  // Muskelfokus von Maschinen aus geteilten Gyms (1.138.0)
  "machine_muscle_focus",
  "exercise",
  // Muskelfokus einer Übung, übernommen beim Anlegen an einer weiteren Maschine (1.192.0, PC Schema 88)
  "exercise_muscle_focus",
  "sport",
  "neat_day",
  // Tätigkeiten der Alltagsbewegung (05.12.2026): beliebig viele je Tag statt des Feldes „Sonstiges“
  "neat_activity",
  "training_plan",
  "training_plan_day",
  "training_plan_exercise",
  "training_plan_set",
  "training_plan_slot",
  "checkin_photo",
];

/** Reihenfolge in der Rückgabedatei (Verweise zuerst). */
const ORDER = ["machine", "machine_muscle_focus", "sport", "exercise", "exercise_muscle_focus", "training_plan", "training_plan_day", "training_plan_exercise", "training_plan_set", "training_plan_slot", "neat_day", "neat_activity", "checkin_photo"];

export function emptyTrainLocal() {
  return { rows: {}, deleted: {} };
}

export function trainState(saved) {
  const s = { ...emptyTrainLocal(), ...(saved ?? {}) };
  if (!s.rows || typeof s.rows !== "object") s.rows = {};
  if (!s.deleted || typeof s.deleted !== "object") s.deleted = {};
  return s;
}

const iso = (now) => now.toISOString();
const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const chars = (s) => [...String(s ?? "")].length;

class FieldError extends Error {
  constructor(field, message) {
    super(message);
    this.field = field;
  }
}

function rawRows(raw, table) {
  if (table === "machine") return raw?.machines ?? [];
  if (table === "exercise") return raw?.exercises ?? [];
  if (table === "sport") return raw?.sports ?? [];
  return raw?.pc?.[table] ?? [];
}

/** Hat die Exportdatei die Tabelle überhaupt (ältere Exporte: Pläne und Check-Ins fehlen)? */
export function hasTable(raw, table) {
  if (table === "machine") return Array.isArray(raw?.machines);
  if (table === "exercise" || table === "sport") return Array.isArray(raw?.[table === "exercise" ? "exercises" : "sports"]);
  return Array.isArray(raw?.pc?.[table]);
}

/** Zeilen einer Tabelle: Stand vom PC, darüber die Änderungen vom Handy. */
export function rowsOf(raw, local, table) {
  const l = trainState(local);
  const m = new Map();
  for (const r of rawRows(raw, table)) if (!l.deleted[`${table}:${r.id}`]) m.set(r.id, r);
  for (const e of Object.values(l.rows[table] ?? {})) {
    // Termine (1.286.0, wie PC 1.0.347): ein am Handy gespeicherter Termin ersetzt den vom PC an derselben
    // Stelle (Trainingstag + Position), auch mit anderer Kennung – sonst stand er doppelt da
    if (table === "training_plan_slot") {
      for (const [id, r] of m) if (id !== e.row.id && r.plan_day_id === e.row.plan_day_id && (r.position ?? 0) === (e.row.position ?? 0) && !l.rows[table]?.[id]) m.delete(id);
    }
    m.set(e.row.id, e.row);
  }
  return [...m.values()];
}

// ------------------------------------------------------------------ Pläne: neuerer Stand vom PC

const PLAN_TABLES = ["training_plan", "training_plan_day", "training_plan_exercise", "training_plan_set", "training_plan_slot"];

const ms = (s) => {
  const t = Date.parse(s ?? "");
  return Number.isFinite(t) ? t : null;
};

/**
 * Pläne, deren Fassung vom PC neuer ist als die am Handy gespeicherte (07.12.2026). Das Handy legt
 * beim Speichern immer den ganzen Plan ab (`savePlan` – auch beim Termin im Kalender oder wenn eine
 * Einheit in den Plan übernommen wird). Ohne diese Prüfung blieb diese Kopie für immer über dem
 * Stand vom PC: am PC entfernte Übungen standen am Handy weiter im Plan, die Reihenfolge mischte sich.
 * Wie beim Abgleich am PC zählt der neuere `updated_at` – `plan::save` setzt ihn bei jeder Änderung
 * am Plan, auch an Tagen, Übungen und Sätzen. Gilt auch für Pläne, die am Handy gelöscht wurden.
 */
export function stalePlanIds(raw, local) {
  const l = trainState(local);
  const pcPlans = new Map(rawRows(raw, "training_plan").map((p) => [p.id, p]));
  // 12.12.2026 (1.296.0): auch Handy-Zeilen ohne eigene Plan-Zeile zählen (z. B. ein Termin, dessen
  // Plan-Zeile nach dem Übertragen schon entfallen war). Maßgeblich ist der neueste Handy-Stand je Plan.
  const planOf = planResolver(raw, l);
  const newest = new Map();
  const note = (planId, at) => {
    const t = ms(at);
    if (!planId || t === null) return;
    newest.set(planId, Math.max(newest.get(planId) ?? -Infinity, t));
  };
  for (const table of PLAN_TABLES) for (const e of Object.values(l.rows[table] ?? {})) note(planOf(table, e.row.id), e.row.updated_at);
  for (const [key, d] of Object.entries(l.deleted)) {
    const i = key.indexOf(":");
    const table = key.slice(0, i);
    if (PLAN_TABLES.includes(table)) note(planOf(table, key.slice(i + 1)) ?? d?.plan, d?.at);
  }
  const out = new Set();
  for (const [id, localAt] of newest) {
    const pc = pcPlans.get(id);
    const a = pc ? ms(pc.updated_at) : null;
    if (a !== null && a > localAt) out.add(id);
  }
  return out;
}

/** Zuordnung Zeile → Plan über den Stand vom PC und vom Handy */
function planResolver(raw, l) {
  const rowsBoth = (table) => [...rawRows(raw, table), ...Object.values(l.rows?.[table] ?? {}).map((e) => e.row)];
  const dayPlan = new Map(rowsBoth("training_plan_day").map((d) => [d.id, d.plan_id]));
  const pexDay = new Map(rowsBoth("training_plan_exercise").map((e) => [e.id, e.plan_day_id]));
  const slotDay = new Map(rowsBoth("training_plan_slot").map((s) => [s.id, s.plan_day_id]));
  const setPex = new Map(rowsBoth("training_plan_set").map((s) => [s.id, s.plan_exercise_id]));
  return (table, id) => {
    if (table === "training_plan") return id;
    if (table === "training_plan_day") return dayPlan.get(id);
    if (table === "training_plan_exercise") return dayPlan.get(pexDay.get(id));
    if (table === "training_plan_slot") return dayPlan.get(slotDay.get(id));
    if (table === "training_plan_set") return dayPlan.get(pexDay.get(setPex.get(id)));
    return undefined;
  };
}

/**
 * Am Handy gespeicherte Zeilen und Löschvermerke der Pläne aus `stalePlanIds` entfernen – dann gilt
 * dort wieder genau der Stand vom PC. Ändert `local`; Rückgabe: Anzahl entfernter Einträge (0 = nichts zu tun).
 */
export function pruneStalePlans(raw, local) {
  const stale = stalePlanIds(raw, local);
  if (!stale.size) return 0;
  const l = local;
  const planOf = planResolver(raw, l);
  let n = 0;
  for (const table of PLAN_TABLES) {
    const rows = l.rows?.[table];
    if (!rows) continue;
    for (const id of Object.keys(rows)) {
      if (stale.has(planOf(table, id))) {
        delete rows[id];
        n++;
      }
    }
    if (!Object.keys(rows).length) delete l.rows[table];
  }
  for (const [key, d] of Object.entries(l.deleted ?? {})) {
    const i = key.indexOf(":");
    const table = key.slice(0, i);
    // Zeilen, die es nirgends mehr gibt (z. B. beim Speichern ersetzte Sätze), über den vermerkten Plan
    if (PLAN_TABLES.includes(table) && stale.has(planOf(table, key.slice(i + 1)) ?? d?.plan)) {
      delete l.deleted[key];
      n++;
    }
  }
  return n;
}

/** Löschvermerke der Pläne, die seit `before` entstanden sind, mit ihrem Plan versehen (für `pruneStalePlans`). */
function tagPlanMarks(local, before, planId) {
  for (const [key, d] of Object.entries(local.deleted ?? {})) {
    if (before.has(key) || d.plan) continue;
    if (PLAN_TABLES.includes(key.slice(0, key.indexOf(":")))) d.plan = planId;
  }
}

function put(local, table, row) {
  if (!local.rows[table]) local.rows[table] = {};
  local.rows[table][row.id] = { row, sent: false };
  delete local.deleted[`${table}:${row.id}`];
}

/** Nur schreiben, wenn sich außer `updated_at` etwas geändert hat (1.276.0: Plan-Speichern ohne Hunderte Zeilen). */
function sameRow(oldRow, row) {
  // Spalte fehlt in der alten Zeile (älterer Stand): 0/leer gilt als unverändert
  const was = (k) => (k in oldRow ? oldRow[k] ?? null : row[k] === 0 ? 0 : null);
  return !!oldRow && Object.keys(row).every((k) => k === "updated_at" || was(k) === (row[k] ?? null));
}

function putChanged(local, table, row, oldRow) {
  if (sameRow(oldRow, row)) return false;
  put(local, table, row);
  return true;
}

function remove(raw, local, table, id, now) {
  const own = local.rows[table]?.[id];
  if (local.rows[table]) delete local.rows[table][id];
  const onPc = rawRows(raw, table).some((r) => r.id === id);
  if (onPc || own?.sent) local.deleted[`${table}:${id}`] = { at: iso(now), sent: false };
}

/**
 * Abgeschlossene Einheit löschen, die schon am PC ist bzw. gesendet wurde (1.193.0, „der letzte Stand zählt“):
 * Löschvermerk `workout:<id>`; am PC entfallen Übungen und Sätze mit (ON DELETE CASCADE).
 */
export function markWorkoutDeleted(local, id, now = new Date()) {
  const l = trainState(local);
  l.deleted[`workout:${id}`] = { at: iso(now), sent: false };
}

/** IDs der am Handy gelöschten Einheiten (für makeDb). */
export const deletedWorkoutIds = (local) =>
  Object.keys(trainState(local).deleted)
    .filter((k) => k.startsWith("workout:"))
    .map((k) => k.slice(8));

/** Zeile mit allen Spalten, die der PC für die Tabelle kennt (fehlende = null). */
function withColumns(raw, table, row) {
  const cols = raw?.columns?.[table];
  if (!cols) return row;
  const out = Object.fromEntries(cols.map((c) => [c, null]));
  return { ...out, ...row };
}

// ------------------------------------------------------------------ Katalog mit Änderungen

const byPosition = (a, b) => (a.position ?? 0) - (b.position ?? 0);

/**
 * Katalog wie vom PC, darüber die Änderungen vom Handy: Übungen, Sportarten, Pläne (auch die
 * aufbereitete Liste `plans` zum Starten), NEAT und Check-Ins. `plansFromRows` kommt aus core.js.
 */
export function overlayCatalog(raw, local, plansFromRows) {
  if (!raw) return raw;
  const l = trainState(local);
  if (!Object.keys(l.rows).length && !Object.keys(l.deleted).length) return raw;
  const pc = { ...(raw.pc ?? {}) };
  for (const t of TRAIN_TABLES) {
    if (t === "exercise" || t === "sport" || t === "machine") continue;
    if (hasTable(raw, t) || l.rows[t]) pc[t] = rowsOf(raw, l, t);
  }
  if (pc.checkin_photo) pc.checkin_date = [...new Set(pc.checkin_photo.map((c) => c.date))].map((date) => ({ date }));
  const out = { ...raw, machines: rowsOf(raw, l, "machine"), exercises: rowsOf(raw, l, "exercise"), sports: rowsOf(raw, l, "sport"), pc };
  // Muskelfokus vom Handy (1.138.0 Maschinen, 1.192.0 Übungen): Verteilung vom PC, für Maschinen bzw. Übungen
  // mit Einträgen am Handy deren Verteilung (die Fokuszeilen vom PC liegen nur als `raw.focus` vor)
  const localFocus = (table, key) => {
    const by = {};
    for (const e of Object.values(l.rows[table] ?? {})) (by[e.row[key]] ??= []).push([e.row.muscle, e.row.percent]);
    return by;
  };
  const mf = localFocus("machine_muscle_focus", "machine_id");
  const ef = localFocus("exercise_muscle_focus", "exercise_id");
  if (Object.keys(mf).length || Object.keys(ef).length) {
    const base = raw.focus ?? { machines: {}, exercises: {} };
    out.focus = { ...base, machines: { ...(base.machines ?? {}), ...mf }, exercises: { ...(base.exercises ?? {}), ...ef } };
  }
  if (hasTable(raw, "training_plan")) out.plans = plansFromRows((name) => pc[name] ?? []);
  // am Handy gelöschte Einheiten vom PC (1.229.0): sofort nicht mehr unter „Letztes Mal“ und in der Nutzung
  const gone = new Set(deletedWorkoutIds(local));
  if (gone.size && Array.isArray(raw.pc?.workout) && raw.pc.workout.some((w) => gone.has(w.id))) {
    const workouts = raw.pc.workout.filter((w) => !gone.has(w.id));
    const wex = raw.pc.workout_exercise ?? [];
    out.last = lastSessionsFromRows(workouts, wex, raw.pc.workout_set ?? []);
    out.usage = usageFromRows(workouts, wex);
  }
  return out;
}

// ------------------------------------------------------------------ Pläne (wie plan::get)

const settingsOf = (r) => ({
  seatHeight: r.seat_height ?? null,
  seatDepth: r.seat_depth ?? null,
  chestPadHeight: r.chest_pad_height ?? null,
  chestPadAngle: r.chest_pad_angle ?? null,
  gripWidth: r.grip_width ?? null,
  backrest: r.backrest ?? null,
  footrest: r.footrest ?? null,
  gripPosition: r.grip_position ?? null,
  footrestAngle: r.footrest_angle ?? null,
  pivotAxis1: r.pivot_axis_1 ?? null,
  pivotAxis2: r.pivot_axis_2 ?? null,
  bandCount: r.band_count ?? null,
  bandResistance: r.band_resistance ?? null,
});

const RP = [
  ["rpMidKg", "rp_mid_kg"],
  ["rpEndKg", "rp_end_kg"],
  ["rpBeginKg", "rp_begin_kg"],
  ["rpMidEndKg", "rp_mid_end_kg"],
  ["rpMidBeginKg", "rp_mid_begin_kg"],
  ["rpIsokineticKg", "rp_isokinetic_kg"],
  ["rpEccentricKg", "rp_eccentric_kg"],
  ["rpConcentricKg", "rp_concentric_kg"],
  ["rpIsometricKg", "rp_isometric_kg"],
];
const CARDIO = [
  ["hrAvg", "hr_avg"],
  ["hrMax", "hr_max"],
  ["powerW", "power_w"],
  ["inclinePct", "incline_pct"],
  ["elevationM", "elevation_m"],
  ["cadence", "cadence"],
  ["level", "level"],
  ["deviceKcal", "device_kcal"],
  ["powerMaxW", "power_max_w"],
  ["cadenceMax", "cadence_max"],
  ["deviceKcalNet", "device_kcal_net"],
  ["deviceMetMin", "device_met_min"],
  ["speedMaxKmh", "speed_max_kmh"],
];
const rpOf = (r) => Object.fromEntries(RP.map(([k, c]) => [k, r[c] ?? null]));
const cardioOf = (r) => Object.fromEntries(CARDIO.map(([k, c]) => [k, r[c] ?? null]));

/** Pläne in der Form der Desktop-App (`TrainingPlan`), auch archivierte, nach Name. */
export function plansOf(raw, local, exercises) {
  const exById = new Map(exercises.map((e) => [e.id, e]));
  const days = rowsOf(raw, local, "training_plan_day");
  const pex = rowsOf(raw, local, "training_plan_exercise");
  const psets = rowsOf(raw, local, "training_plan_set");
  const slots = rowsOf(raw, local, "training_plan_slot");
  return rowsOf(raw, local, "training_plan")
    .map((p) => ({
      id: p.id,
      name: p.name,
      description: p.description ?? null,
      icon: p.icon ?? null,
      gymId: p.gym_id ?? null,
      archived: Boolean(p.archived),
      createdAt: p.created_at,
      updatedAt: p.updated_at,
      days: days
        .filter((d) => d.plan_id === p.id)
        .sort(byPosition)
        .map((d) => ({
          id: d.id,
          name: d.name,
          notes: d.notes ?? null,
          slots: slots
            .filter((s) => s.plan_day_id === d.id)
            .sort(byPosition)
            .map((s) => ({ weekday: s.weekday ?? null, date: s.date ?? null, time: s.time ?? null })),
          exercises: pex
            .filter((e) => e.plan_day_id === d.id)
            .sort(byPosition)
            .map((e) => {
              const ex = exById.get(e.exercise_id);
              return {
                id: e.id,
                exerciseId: e.exercise_id,
                exerciseName: ex?.name ?? "Unbekannte Übung",
                exerciseCategory: ex?.category ?? "strength",
                targetSets: e.target_sets ?? null,
                targetRepsMin: e.target_reps_min ?? null,
                targetRepsMax: e.target_reps_max ?? null,
                targetWeightKg: e.target_weight_kg ?? null,
                restSeconds: e.rest_seconds ?? null,
                notes: e.notes ?? null,
                ...rpOf(e),
                settings: settingsOf(e),
                sets: psets
                  .filter((s) => s.plan_exercise_id === e.id)
                  .sort(byPosition)
                  .map((s) => ({
                    reps: s.reps ?? null,
                    weightKg: s.weight_kg ?? null,
                    durationSeconds: s.duration_seconds ?? null,
                    distanceM: s.distance_m ?? null,
                    rpe: s.rpe ?? null,
                    isWarmup: Boolean(s.is_warmup),
                    isUnilateral: Boolean(s.is_unilateral),
                    ...rpOf(s),
                    ...cardioOf(s),
                  })),
              };
            }),
        })),
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "de", { sensitivity: "base" }));
}

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function reqText(field, what, value, max) {
  const t = String(value ?? "").trim();
  if (t === "") throw new FieldError(field, `Bitte ${what} eingeben.`);
  if (chars(t) > max) throw new FieldError(field, `Höchstens ${max} Zeichen.`);
  return t;
}
function optText(field, value, max) {
  const t = String(value ?? "").trim();
  if (t === "") return null;
  if (chars(t) > max) throw new FieldError(field, `Höchstens ${max} Zeichen.`);
  return t;
}

/** Plan speichern wie `plan::save` (Eingabe = `planDraftToInput` der Desktop-App). */
export function savePlan(raw, local, input, { uuid, now = new Date(), exercises }) {
  // erst den neueren Stand vom PC gelten lassen, sonst kämen dessen alte Zeilen nach dem Speichern zurück
  pruneStalePlans(raw, local);
  const marksBefore = new Set(Object.keys(local.deleted ?? {}));
  const name = reqText("name", "einen Namen", input.name, 80);
  const description = optText("description", input.description, 2000);
  const known = new Set(exercises.map((e) => e.id));
  if (rowsOf(raw, local, "training_plan").some((p) => p.name === name && p.id !== input.id)) {
    throw new FieldError("name", `Einen Plan „${name}“ gibt es bereits.`);
  }
  input.days.forEach((day, di) => {
    reqText(`days.${di}.name`, "einen Namen für den Trainingstag", day.name, 80);
    optText(`days.${di}.notes`, day.notes, 1000);
    if (day.slots.length > 100) throw new FieldError(`days.${di}.slots`, "Höchstens 100 Termine je Trainingstag.");
    day.slots.forEach((s, si) => {
      const f = (n) => `days.${di}.slots.${si}.${n}`;
      if (s.time !== null && !TIME_RE.test(s.time)) throw new FieldError(f("time"), "Bitte eine Uhrzeit wie 18:30 angeben.");
      if ((s.weekday === null) === (s.date === null)) throw new FieldError(f("weekday"), "Bitte Wochentag oder Datum wählen.");
      if (s.weekday !== null && !(s.weekday >= 1 && s.weekday <= 7)) throw new FieldError(f("weekday"), "Bitte einen Wochentag wählen.");
      if (s.date !== null && !DATE_RE.test(s.date)) throw new FieldError(f("date"), "Bitte ein Datum wählen.");
    });
    day.exercises.forEach((ex, ei) => {
      const f = (n) => `days.${di}.exercises.${ei}.${n}`;
      if (!known.has(ex.exerciseId)) throw new FieldError(f("exerciseId"), "Bitte eine Übung wählen.");
      if (ex.sets.length > 50) throw new FieldError(f("sets"), "Höchstens 50 Sätze je Übung.");
      if (ex.restSeconds !== null && !(ex.restSeconds >= 0 && ex.restSeconds <= 1800)) throw new FieldError(f("restSeconds"), "Pause: 0 bis 1800 Sekunden.");
      optText(f("notes"), ex.notes, 500);
    });
  });

  const ts = iso(now);
  const oldPlan = rowsOf(raw, local, "training_plan").find((p) => p.id === input.id) ?? null;
  const planId = oldPlan?.id ?? uuid();
  const planRow = withColumns(raw, "training_plan", { ...(oldPlan ?? {}), id: planId, name, description, ...planIcon(raw, input.icon), ...planGym(raw, input.gymId), archived: input.archived ? 1 : 0, created_at: oldPlan?.created_at ?? ts, updated_at: ts });
  // Geändertes wird gezählt: der Plan selbst bekommt nur dann einen neuen Stand (wie plan::save, für `stalePlanIds`)
  const sig = () => Object.keys(local.deleted ?? {}).length * 100000 + PLAN_TABLES.reduce((n, t) => n + Object.keys(local.rows?.[t] ?? {}).length, 0);
  const sigBefore = sig();
  let changed = 0;
  const pc = (table, row, oldRow) => {
    if (putChanged(local, table, row, oldRow)) changed++;
  };

  const oldDays = rowsOf(raw, local, "training_plan_day").filter((d) => d.plan_id === planId);
  const oldPex = rowsOf(raw, local, "training_plan_exercise");
  const keepDays = new Set();
  const keepPex = new Set();
  input.days.forEach((day, di) => {
    const old = oldDays.find((d) => d.id === day.id) ?? null;
    const dayId = old?.id ?? uuid();
    keepDays.add(dayId);
    pc("training_plan_day", withColumns(raw, "training_plan_day", { ...(old ?? {}), id: dayId, plan_id: planId, name: day.name.trim(), position: di, notes: optText("", day.notes, 1000), created_at: old?.created_at ?? ts, updated_at: ts }), old);
    // Termine (1.276.0): vorhandene Zeilen nach Position weiterverwenden, nur Geändertes schreiben, Überzählige entfernen
    const oldSlots = rowsOf(raw, local, "training_plan_slot").filter((x) => x.plan_day_id === dayId).sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
    day.slots.forEach((s, si) => {
      const o = oldSlots[si] ?? null;
      pc("training_plan_slot", withColumns(raw, "training_plan_slot", { ...(o ?? {}), id: o?.id ?? uuid(), plan_day_id: dayId, position: si, weekday: s.weekday, date: s.date, time: s.time, created_at: o?.created_at ?? ts, updated_at: ts }), o);
    });
    for (const o of oldSlots.slice(day.slots.length)) remove(raw, local, "training_plan_slot", o.id, now);
    day.exercises.forEach((ex, ei) => {
      const oldEx = oldPex.find((e) => e.id === ex.id && oldDays.some((d) => d.id === e.plan_day_id)) ?? null;
      const pexId = oldEx?.id ?? uuid();
      keepPex.add(pexId);
      const st = ex.settings ?? {};
      pc("training_plan_exercise", withColumns(raw, "training_plan_exercise", {
        ...(oldEx ?? {}),
        id: pexId,
        plan_day_id: dayId,
        exercise_id: ex.exerciseId,
        position: ei,
        target_sets: ex.targetSets,
        target_reps_min: ex.targetRepsMin,
        target_reps_max: ex.targetRepsMax,
        target_weight_kg: ex.targetWeightKg,
        rest_seconds: ex.restSeconds,
        notes: optText("", ex.notes, 500),
        ...Object.fromEntries(RP.map(([k, c]) => [c, ex[k] ?? null])),
        seat_height: st.seatHeight ?? null,
        seat_depth: st.seatDepth ?? null,
        chest_pad_height: st.chestPadHeight ?? null,
        chest_pad_angle: st.chestPadAngle ?? null,
        grip_width: st.gripWidth ?? null,
        backrest: st.backrest ?? null,
        footrest: st.footrest ?? null,
        grip_position: st.gripPosition ?? null,
        footrest_angle: st.footrestAngle ?? null,
        pivot_axis_1: st.pivotAxis1 ?? null,
        pivot_axis_2: st.pivotAxis2 ?? null,
        band_count: st.bandCount ?? null,
        band_resistance: st.bandResistance ?? null,
        created_at: oldEx?.created_at ?? ts,
        updated_at: ts,
      }), oldEx);
      // Sätze (1.276.0): wie die Termine – gleiche Position behält ihre Zeile
      const oldSets = rowsOf(raw, local, "training_plan_set").filter((x) => x.plan_exercise_id === pexId).sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
      for (const o of oldSets.slice(ex.sets.length)) remove(raw, local, "training_plan_set", o.id, now);
      ex.sets.forEach((s, si) => {
        const o = oldSets[si] ?? null;
        pc("training_plan_set", withColumns(raw, "training_plan_set", {
          ...(o ?? {}),
          id: o?.id ?? uuid(),
          plan_exercise_id: pexId,
          position: si,
          reps: s.reps,
          weight_kg: s.weightKg,
          duration_seconds: s.durationSeconds,
          distance_m: s.distanceM,
          rpe: s.rpe,
          is_warmup: s.isWarmup ? 1 : 0,
          is_unilateral: s.isUnilateral ? 1 : 0,
          ...Object.fromEntries(RP.map(([k, c]) => [c, s[k] ?? null])),
          ...Object.fromEntries(CARDIO.map(([k, c]) => [c, s[k] ?? null])),
          created_at: o?.created_at ?? ts,
          updated_at: ts,
        }), o);
      });
    });
  });
  // Nicht mehr mitgeschickte Tage und Übungen entfernen
  for (const d of oldDays) if (!keepDays.has(d.id)) removeDay(raw, local, d.id, now);
  for (const e of oldPex) if (oldDays.some((d) => d.id === e.plan_day_id) && keepDays.has(e.plan_day_id) && !keepPex.has(e.id)) removePlanExercise(raw, local, e.id, now);
  if (changed || sig() !== sigBefore || !sameRow(oldPlan, planRow)) put(local, "training_plan", planRow);
  tagPlanMarks(local, marksBefore, planId);
  return planId;
}

function removePlanExercise(raw, local, id, now) {
  for (const s of rowsOf(raw, local, "training_plan_set").filter((x) => x.plan_exercise_id === id)) remove(raw, local, "training_plan_set", s.id, now);
  remove(raw, local, "training_plan_exercise", id, now);
}

function removeDay(raw, local, id, now) {
  for (const e of rowsOf(raw, local, "training_plan_exercise").filter((x) => x.plan_day_id === id)) removePlanExercise(raw, local, e.id, now);
  for (const s of rowsOf(raw, local, "training_plan_slot").filter((x) => x.plan_day_id === id)) remove(raw, local, "training_plan_slot", s.id, now);
  remove(raw, local, "training_plan_day", id, now);
}

/** Plan löschen (mit Tagen, Übungen, Sätzen, Terminen); Einheiten bleiben. */
export function deletePlan(raw, local, id, now = new Date()) {
  pruneStalePlans(raw, local);
  const marksBefore = new Set(Object.keys(local.deleted ?? {}));
  for (const d of rowsOf(raw, local, "training_plan_day").filter((x) => x.plan_id === id)) removeDay(raw, local, d.id, now);
  remove(raw, local, "training_plan", id, now);
  tagPlanMarks(local, marksBefore, id);
}

/**
 * Symbol des Plans (Schema 67, Handy 1.63.0) wie `plan_icon` im Rust-Kern: leer/„auto“ = automatisch.
 * Kennt die PC-Datei die Spalte noch nicht und ist nichts gewählt, bleibt sie weg.
 */
function planIcon(raw, icon) {
  const v = String(icon ?? "").trim();
  const value = v && v !== "auto" ? v : null;
  if (value !== null && (v.length > 20 || !/^[a-z]+$/.test(v))) throw new FieldError("icon", "Unbekanntes Symbol.");
  const known = raw?.columns?.training_plan?.includes("icon");
  return value !== null || known ? { icon: value } : {};
}

/**
 * Gym des Plans (Schema 69, Handy 1.65.0): leer = ohne festes Gym. Kennt die PC-Datei die Spalte
 * noch nicht und ist nichts gewählt, bleibt sie weg.
 */
function planGym(raw, gymId) {
  const value = String(gymId ?? "").trim() || null;
  const known = raw?.columns?.training_plan?.includes("gym_id");
  return value !== null || known ? { gym_id: value } : {};
}

/** Name der Kopie wie `plan::copy_name`. */
/**
 * „Als Plan anlegen“ (1.148.0, wie PC 1.0.217): freier Planname – „Name“, sonst „Name (2)“ …
 * (Vergleich ohne Groß-/Kleinschreibung).
 */
export function freePlanName(raw, local, name) {
  const taken = new Set(rowsOf(raw, local, "training_plan").map((p) => String(p.name).trim().toLocaleLowerCase("de-DE")));
  const base = [...String(name ?? "").trim()].slice(0, 70).join("").trimEnd();
  if (!taken.has(base.toLocaleLowerCase("de-DE"))) return base;
  for (let n = 2; ; n++) {
    const c = `${base} (${n})`;
    if (!taken.has(c.toLocaleLowerCase("de-DE"))) return c;
  }
}

/**
 * Einheit (Form der Handy-App) als Eingabe für `savePlan`: ein Trainingstag mit den Übungen, Sätzen,
 * Einstellungen und Notizen als Richtwerte, Gym der Einheit; „Done“/„Fail“ zählen nicht.
 * `weights(rp)` = Profilgewichte in Spaltenform (core.js `profileWeights`).
 */
export function planInputFromWorkout(raw, local, w, { fallbackName, weights = () => ({}) }) {
  if (!w?.exercises?.length) throw new Error("Die Einheit hat noch keine Übungen – nichts für einen Plan.");
  const title = String(w.title ?? "").trim() || fallbackName;
  return {
    id: null,
    name: freePlanName(raw, local, title),
    description: null,
    icon: null,
    gymId: w.gymId ?? null,
    archived: false,
    days: [
      {
        id: null,
        name: [...title].slice(0, 80).join(""),
        notes: w.notes ? String(w.notes).slice(0, 1000) : null,
        slots: [],
        exercises: w.exercises.map((we) => {
          const sets = (we.sets ?? []).slice(0, 50).map((s) => ({
            reps: s.reps ?? null,
            weightKg: s.weightKg ?? null,
            durationSeconds: s.durationSeconds ?? null,
            distanceM: s.distanceM ?? null,
            rpe: s.rpe ?? null,
            isWarmup: !!s.isWarmup,
            isUnilateral: !!s.isUnilateral,
            ...weights(s.rp),
            ...Object.fromEntries(CARDIO.map(([k]) => [k, s[k] ?? null])),
          }));
          return {
            id: null,
            exerciseId: we.exerciseId,
            targetSets: sets.length || null,
            targetRepsMin: null,
            targetRepsMax: null,
            targetWeightKg: null,
            restSeconds: we.restSeconds ?? null,
            notes: we.notes ? String(we.notes).slice(0, 500) : null,
            settings: { ...(we.settings ?? {}) },
            sets,
          };
        }),
      },
    ],
  };
}

export function copyName(raw, local, name) {
  const taken = new Set(rowsOf(raw, local, "training_plan").map((p) => p.name));
  for (let n = 1; n <= 99; n++) {
    const suffix = n === 1 ? " (Kopie)" : ` (Kopie ${n})`;
    const base = [...name].slice(0, 80 - [...suffix].length).join("").trimEnd();
    if (!taken.has(`${base}${suffix}`)) return `${base}${suffix}`;
  }
  throw new Error("Es gibt bereits zu viele Kopien dieses Plans.");
}

/** Plan kopieren wie `plan::copy` (neue IDs, eigener Name, nicht archiviert). */
export function copyPlan(raw, local, plan, opts) {
  const input = {
    id: null,
    name: copyName(raw, local, plan.name),
    description: plan.description,
    icon: plan.icon ?? null,
    gymId: plan.gymId ?? null,
    archived: false,
    days: plan.days.map((d) => ({
      id: null,
      name: d.name,
      notes: d.notes,
      slots: d.slots ?? [],
      exercises: d.exercises.map((e) => ({ ...e, id: null })),
    })),
  };
  return savePlan(raw, local, input, opts);
}

// ------------------------------------------------------------------ NEAT (wie neat::save)

export const MINUTE_FIELDS = [
  ["standingMin", "standing_min", "Stehen"],
  ["cleaningMin", "cleaning_min", "Reinigungsarbeiten"],
  ["gardeningMin", "gardening_min", "Gartenarbeit"],
  ["fidgetingMin", "fidgeting_min", "Zappeln (Fidgeting)"],
  ["officeMin", "office_min", "Arbeit (Büro)"],
  ["physicalMin", "physical_min", "Arbeit (Physisch)"],
];

function optInt(field, label, value, min, max) {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new FieldError(field, `${label} muss eine ganze Zahl zwischen ${min.toLocaleString("de-DE")} und ${max.toLocaleString("de-DE")} sein.`);
  }
  return n;
}

/** NEAT-Eintrag eines Tages speichern (Eingabe = `neatDraftToInput` der Desktop-App). */
export function saveNeat(raw, local, input, { uuid, now = new Date(), hasActivities = false }) {
  if (!DATE_RE.test(input.date ?? "")) throw new FieldError("date", "Bitte ein gültiges Datum angeben.");
  const steps = optInt("steps", "Die Schrittzahl", input.steps, 0, 200000);
  const minutes = MINUTE_FIELDS.map(([k, , label]) => optInt(k, `${label} (Minuten)`, input[k], 0, 1440));
  const total = minutes.reduce((a, v) => a + (v ?? 0), 0);
  if (total > 1440) throw new FieldError("standingMin", "Zusammen höchstens 1.440 Minuten (24 Stunden) je Tag.");
  const notes = optText("notes", input.notes, 1000);
  if (steps === null && minutes.every((v) => v === null) && !hasActivities) {
    throw new FieldError("steps", "Bitte Schritte, eine Tätigkeit oder eine Minutenangabe eintragen.");
  }
  const ts = iso(now);
  const old = rowsOf(raw, local, "neat_day").find((d) => d.date === input.date) ?? null;
  const row = {
    ...(old ?? {}),
    id: old?.id ?? uuid(),
    date: input.date,
    steps,
    ...Object.fromEntries(MINUTE_FIELDS.map(([, c], i) => [c, minutes[i]])),
    // „Sonstiges“ gibt es seit 05.12.2026 nicht mehr als Feld (Tabelle `neat_activity`)
    other_min: null,
    other_label: null,
    notes,
    created_at: old?.created_at ?? ts,
    updated_at: ts,
  };
  put(local, "neat_day", withColumns(raw, "neat_day", row));
  return row;
}

export function deleteNeat(raw, local, date, now = new Date()) {
  const old = rowsOf(raw, local, "neat_day").find((d) => d.date === date);
  if (old) remove(raw, local, "neat_day", old.id, now);
  // Die Tätigkeiten des Tages gehen mit (am PC ebenso: day_clear leert beide Tabellen)
  for (const r of rowsOf(raw, local, "neat_activity").filter((a) => a.date === date)) {
    remove(raw, local, "neat_activity", r.id, now);
  }
}

/** Tätigkeiten eines Tages, in der gespeicherten Reihenfolge. */
export function neatActivitiesOf(raw, local, date) {
  return rowsOf(raw, local, "neat_activity")
    .filter((r) => r.date === date)
    .sort((a, b) => (a.position ?? 0) - (b.position ?? 0) || String(a.created_at).localeCompare(String(b.created_at)))
    .map((r) => ({
      id: r.id,
      date: r.date,
      position: r.position ?? 0,
      label: r.label,
      met: r.met,
      metEstimated: !!r.met_estimated,
      inSteps: !!r.in_steps,
      minutes: r.minutes,
      // Zeitraum (PC 1.0.337): Beginn HH:MM, das Ende ist Beginn + Minuten
      startTime: r.start_time ?? null,
    }));
}

/**
 * Zeitraum einer Tätigkeit (Schema 109, PC 1.0.337, Handy 1.273.0): Mit Daten vom PC geht er erst ab deren
 * Schemastand 109 – eine Rückgabedatei mit älterem Stand würde der PC ablehnen oder den Zeitraum verlieren.
 * Ein Konto am Handy (Startpaket) kann ihn immer erfassen: die Kontodatei trägt den Schemastand des
 * aktuellen Startpakets (seit 1.273.0: 109).
 */
export const neatPeriodKnown = (raw) => Boolean(raw?.startpaket) || Number(raw?.schemaVersion) >= 109;

/** Hinweis, wenn der Zeitraum mit den geladenen PC-Daten noch nicht geht. */
export const NEAT_PERIOD_STALE = "Der Zeitraum braucht Daten von einem PC ab Version 1.0.337: am PC aktualisieren und die Datei für die Handy-App neu laden.";

/**
 * Alle Tätigkeiten eines Tages speichern (wie `neat::save_activities`): mitgeschickte IDs werden
 * geändert, fehlende gelöscht, neue angelegt. Die Reihenfolge der Liste ist die der Anzeige.
 */
export function saveNeatActivities(raw, local, date, items, { uuid, now = new Date() }) {
  if (!DATE_RE.test(date ?? "")) throw new FieldError("date", "Bitte ein gültiges Datum angeben.");
  if (items.length > 50) throw new FieldError("activities", "Höchstens 50 Einträge je Tag.");
  const ts = iso(now);
  const old = rowsOf(raw, local, "neat_activity").filter((r) => r.date === date);
  const hasStart = neatPeriodKnown(raw);
  const keep = new Set();
  let total = 0;
  const rows = items.map((item, i) => {
    const field = `activity${i}`;
    const label = reqText(field, "eine Tätigkeit", item.label, 80);
    const met = Number(item.met);
    if (!Number.isFinite(met) || met < 0.8 || met > 20) {
      throw new FieldError(field, "Der MET-Wert muss zwischen 0,8 und 20 liegen.");
    }
    const minutes = optInt(field, "Die Minutenzahl", item.minutes, 1, 1440);
    if (minutes === null) throw new FieldError(field, "Bitte die Minuten eintragen.");
    total += minutes;
    const prev = item.id ? (old.find((r) => r.id === item.id) ?? null) : null;
    if (item.id && !prev) throw new FieldError(field, "Diesen Eintrag gibt es an diesem Tag nicht.");
    if (prev) keep.add(prev.id);
    // Zeitraum (PC 1.0.337, Schema 109): Beginn HH:MM, das Ende ergibt sich aus den Minuten
    const start = item.startTime == null || String(item.startTime).trim() === "" ? null : String(item.startTime).trim();
    if (start !== null && !TIME_RE.test(start)) throw new FieldError(field, "Bitte bei „von“ eine Uhrzeit wie 08:15 angeben.");
    if (start !== null && !hasStart) throw new FieldError(field, `${NEAT_PERIOD_STALE} Bis dahin „von“ und „bis“ leer lassen.`);
    return {
      ...(prev ?? {}),
      id: prev?.id ?? uuid(),
      date,
      position: i,
      label,
      met: Math.round(met * 100) / 100,
      met_estimated: item.metEstimated ? 1 : 0,
      in_steps: item.inSteps ? 1 : 0,
      minutes,
      ...(hasStart ? { start_time: start } : {}),
      created_at: prev?.created_at ?? ts,
      updated_at: ts,
    };
  });
  if (total > 1440) throw new FieldError("activity0", "Zusammen höchstens 1.440 Minuten (24 Stunden) je Tag.");
  for (const r of old) if (!keep.has(r.id)) remove(raw, local, "neat_activity", r.id, now);
  for (const row of rows) put(local, "neat_activity", withColumns(raw, "neat_activity", row));
  return rows;
}

/** NEAT-Tag in der Form der Desktop-App (`NeatDay`). */
export function neatDayOf(r) {
  const totalMin = MINUTE_FIELDS.reduce((a, [, c]) => a + (r[c] ?? 0), 0);
  return {
    id: r.id,
    date: r.date,
    steps: r.steps ?? null,
    ...Object.fromEntries(MINUTE_FIELDS.map(([k, c]) => [k, r[c] ?? null])),
    otherLabel: r.other_label ?? null,
    notes: r.notes ?? null,
    totalMin,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

// ------------------------------------------------------------------ Übungen (wie exercise::save)

export const EXERCISE_CATEGORIES = ["strength", "cardio", "mobility", "other"];
export const CARDIO_KINDS = ["run", "walk", "cycle", "row", "ski", "swim", "elliptical", "stairs", "other"];

/**
 * Übung speichern. `all` = alle bekannten Übungen (PC, Handy-Übungen aus Trainings), für den
 * eindeutigen Namen. Übungen, die nur am Handy angelegt wurden, ändert app.js direkt.
 */
export function saveExercise(raw, local, input, { uuid, now = new Date(), all }) {
  const name = reqText("name", "einen Namen", input.name, 80);
  if (!EXERCISE_CATEGORIES.includes(input.category)) throw new FieldError("category", "Bitte eine Kategorie wählen.");
  const muscleGroup = optText("muscleGroup", input.muscleGroup, 60);
  const equipment = optText("equipment", input.equipment, 60);
  const notes = optText("notes", input.notes, 2000);
  const discipline = optText("discipline", input.discipline, 60);
  let cardioKind = String(input.cardioKind ?? "").trim() || null;
  if (input.category !== "cardio") cardioKind = null;
  else if (cardioKind !== null && !CARDIO_KINDS.includes(cardioKind)) throw new FieldError("cardioKind", "Bitte eine Cardio-Art wählen.");
  const profiles = Array.isArray(input.resistanceProfiles) && input.resistanceProfiles.length ? JSON.stringify(input.resistanceProfiles) : null;
  const ts = iso(now);
  const old = input.id ? rowsOf(raw, local, "exercise").find((e) => e.id === input.id) ?? null : null;
  if (input.id && !old) throw new Error("Die Übung gibt es nicht mehr.");
  // Seit PC Schema 88 ist der Name je Maschine eindeutig (dieselbe Übung an mehreren Maschinen), vorher überall
  // neue Übung an einer Maschine (1.382.1, wie `createMachineExercise` am PC): `input.machineId`
  const machineId = old?.machine_id ?? (input.id ? null : (input.machineId ?? null));
  const perMachine = sameNamePerMachine(raw);
  const lower = name.toLowerCase();
  const clash = all.find((e) => e.id !== input.id && String(e.name).toLowerCase() === lower && (!perMachine || (e.machine_id ?? null) === machineId));
  if (clash) throw new FieldError("name", machineId && perMachine ? `Eine Übung „${name}“ gibt es an dieser Maschine bereits.` : `Eine Übung „${name}“ gibt es bereits.`);
  const row = withColumns(raw, "exercise", {
    ...(old ?? { machine_id: machineId, sport_id: null }),
    id: old?.id ?? uuid(),
    name,
    category: input.category,
    muscle_group: muscleGroup,
    equipment,
    notes,
    archived: input.archived ? 1 : 0,
    resistance_profiles: profiles,
    discipline,
    cardio_kind: cardioKind,
    created_at: old?.created_at ?? ts,
    updated_at: ts,
  });
  put(local, "exercise", row);
  return row;
}

/** Darf derselbe Übungsname an mehreren Maschinen stehen? Ab PC Schema 88 (1.0.259). */
export const sameNamePerMachine = (raw) => Number(raw?.schemaVersion) >= 88;

/**
 * Muskelfokus einer Übung auf eine neue Übung übertragen (dieselbe Übung an einer weiteren Maschine, wie
 * `machine_merge::create_exercise_for_machine` am PC). Hat die Ziel-Übung schon einen Fokus, bleibt er.
 * Liefert die Zahl der übernommenen Einträge.
 */
export function copyExerciseFocus(raw, local, sourceId, targetId, { uuid, now = new Date() }) {
  if (!sourceId || !targetId || sourceId === targetId) return 0;
  const l = trainState(local);
  const has = (id) => Object.values(l.rows.exercise_muscle_focus ?? {}).some((e) => e.row.exercise_id === id);
  if (has(targetId) || (raw?.focus?.exercises?.[targetId] ?? []).length) return 0;
  const own = Object.values(l.rows.exercise_muscle_focus ?? {}).filter((e) => e.row.exercise_id === sourceId).map((e) => [e.row.muscle, e.row.percent]);
  const list = own.length ? own : (raw?.focus?.exercises?.[sourceId] ?? []);
  const ts = iso(now);
  for (const [muscle, percent] of list) {
    put(local, "exercise_muscle_focus", { id: uuid(), exercise_id: targetId, muscle, percent, created_at: ts, updated_at: ts });
  }
  return list.length;
}

/** Übung, die nur am Handy existiert (z. B. an einer Maschine angelegt), mit an den PC geben. */
export function addExerciseRow(raw, local, row) {
  if (rowsOf(raw, local, "exercise").some((e) => e.id === row.id)) return;
  put(local, "exercise", withColumns(raw, "exercise", row));
}

/** Löschen wie `exercise::delete`: verwendete Übungen nur archivieren. */
export function deleteExercise(raw, local, id, { usedInWorkouts, now = new Date() }) {
  const inPlans = rowsOf(raw, local, "training_plan_exercise").filter((e) => e.exercise_id === id).length;
  if (usedInWorkouts > 0 || inPlans > 0) {
    throw new Error(`Die Übung wird noch verwendet (${usedInWorkouts}× in Trainingseinheiten, ${inPlans}× in Plänen) und kann nicht gelöscht werden. Du kannst sie stattdessen archivieren.`);
  }
  remove(raw, local, "exercise", id, now);
}

// ------------------------------------------------------------------ Sportarten (wie sport::save)

const IMAGE_PREFIXES = ["data:image/jpeg;base64,", "data:image/png;base64,", "data:image/webp;base64,"];

export function saveSport(raw, local, input, { uuid, now = new Date() }) {
  const name = reqText("name", "einen Namen", input.name, 80);
  const category = reqText("category", "eine Kategorie", input.category, 60);
  const description = optText("description", input.description, 2000);
  let image = String(input.image ?? "").trim() || null;
  if (image) {
    const prefix = IMAGE_PREFIXES.find((p) => image.startsWith(p));
    if (!prefix) throw new FieldError("image", "Das Bild muss ein JPEG-, PNG- oder WebP-Bild sein.");
    if (image.length > 1000000) throw new FieldError("image", "Das Bild ist zu groß. Bitte ein kleineres Bild wählen.");
    if (!/^[A-Za-z0-9+/=]+$/.test(image.slice(prefix.length))) throw new FieldError("image", "Das Bild ist beschädigt.");
  }
  if (rowsOf(raw, local, "sport").some((s) => s.name === name && s.id !== input.id)) throw new FieldError("name", `Eine Sportart „${name}“ gibt es bereits.`);
  const ts = iso(now);
  const old = input.id ? rowsOf(raw, local, "sport").find((s) => s.id === input.id) ?? null : null;
  const row = withColumns(raw, "sport", {
    ...(old ?? { image_key: null }),
    id: old?.id ?? uuid(),
    name,
    category,
    description,
    image_key: input.imageKey === undefined ? (old?.image_key ?? null) : input.imageKey,
    image,
    archived: input.archived ? 1 : 0,
    created_at: old?.created_at ?? ts,
    updated_at: ts,
  });
  put(local, "sport", row);
  return row;
}

/** Löschen wie `sport::delete`: unbenutzte Übungen der Sportart gehen mit. */
export function deleteSport(raw, local, id, { usedInWorkouts, now = new Date() }) {
  const exIds = new Set(rowsOf(raw, local, "exercise").filter((e) => e.sport_id === id).map((e) => e.id));
  const inPlans = rowsOf(raw, local, "training_plan_exercise").filter((e) => exIds.has(e.exercise_id)).length;
  if (usedInWorkouts > 0 || inPlans > 0) {
    throw new Error(`Die Sportart wird noch verwendet (${usedInWorkouts}× in Trainingseinheiten, ${inPlans}× in Plänen) und kann nicht gelöscht werden. Du kannst sie stattdessen archivieren.`);
  }
  for (const eid of exIds) remove(raw, local, "exercise", eid, now);
  remove(raw, local, "sport", id, now);
}

// ------------------------------------------------------------------ Maschinen (1.99.0, wie machine_edit::update_own)

const jsonList = (v) => {
  if (Array.isArray(v)) return v.map(String);
  try {
    const p = JSON.parse(v ?? "[]");
    return Array.isArray(p) ? p.map(String) : [];
  } catch {
    return [];
  }
};
const cleanList = (text, max, chars, field, what) => {
  const items = [...new Set(String(text ?? "").split(/[,;\n]/).map((x) => x.split(/\s+/).filter(Boolean).join(" ")).filter(Boolean))];
  if (items.length > max) throw new FieldError(field, `Höchstens ${max} ${what}.`);
  const long = items.find((x) => [...x].length > chars);
  if (long) throw new FieldError(field, `„${long}“ ist zu lang (höchstens ${chars} Zeichen).`);
  return items;
};

/**
 * Maschine speichern. Eigene (`origin = app`, neu oder bisher eigene): alle Stammdaten; vom PC bzw. aus
 * dem Import: nur eigene Nummer, Notiz und Schlagworte (Stammdaten pflegt der Master-Import).
 */
export function saveMachine(raw, local, input, { uuid, now = new Date() }) {
  const ts = iso(now);
  const old = input.id ? rowsOf(raw, local, "machine").find((m) => m.id === input.id) ?? null : null;
  const own = !old || old.origin === "app";
  const ownNumber = optText("ownNumber", input.ownNumber, 40);
  const notes = optText("notes", input.notes, 2000);
  const tags = cleanList(input.tags, 30, 40, "tags", "Schlagworte");
  let row;
  if (own) {
    const name = reqText("name", "einen Namen", input.name, 120);
    const manufacturer = reqText("manufacturer", "einen Hersteller", input.manufacturer || "Eigene", 80);
    const category = reqText("category", "eine Kategorie", input.category, 60);
    const series = optText("series", input.series, 80) ?? "";
    const muscles = cleanList(input.muscleGroups, 12, 60, "muscleGroups", "Muskelgruppen");
    row = withColumns(raw, "machine", {
      ...(old ?? { article_number: null, machine_type: "", features: "[]", images: "[]", product_url: null, gym_number: null, own_photo: null }),
      id: old?.id ?? uuid(),
      manufacturer,
      folder: old?.folder ?? "Eigene",
      category,
      series,
      name,
      display_name: series ? `${series} | ${name}` : name,
      muscle_groups: JSON.stringify(muscles),
      // Weitere Angaben (1.399.0); fehlt ein Feld in der Eingabe, bleibt der gespeicherte Wert
      ...(input.machineType === undefined ? {} : { machine_type: optText("machineType", input.machineType, 60) ?? "" }),
      ...(input.articleNumber === undefined ? {} : { article_number: optText("articleNumber", input.articleNumber, 60) }),
      ...(input.productUrl === undefined ? {} : { product_url: checkUrl(input.productUrl) }),
      ...(input.features === undefined ? {} : { features: JSON.stringify(cleanList(input.features, 20, 120, "features", "Merkmale")) }),
      ...(input.photo === undefined ? {} : { own_photo: sharedPhoto(input.photo) }),
      ...(input.kind === undefined ? {} : { kind: input.kind }),
      own_number: ownNumber,
      notes,
      tags: JSON.stringify(tags),
      archived: input.archived ? 1 : 0,
      origin: "app",
      created_at: old?.created_at ?? ts,
      updated_at: ts,
    });
  } else {
    row = { ...old, own_number: ownNumber, notes, tags: JSON.stringify(tags), updated_at: ts };
  }
  put(local, "machine", row);
  return row;
}

/**
 * Einzelne Angaben einer Maschine ändern (1.400.0, Wischen im Training): Bild, eigene Nummer, Notiz – auch bei Maschinen
 * der Datenbank. Nicht genannte Felder bleiben. Liefert die Zeile oder null, wenn sich nichts geändert hat.
 */
export function patchMachine(raw, local, id, patch, { now = new Date() } = {}) {
  const old = rowsOf(raw, local, "machine").find((m) => m.id === id);
  if (!old) throw new Error("Die Maschine gibt es nicht mehr.");
  const next = {
    ...(patch.photo === undefined ? {} : { own_photo: sharedPhoto(patch.photo) }),
    ...(patch.ownNumber === undefined ? {} : { own_number: optText("ownNumber", patch.ownNumber, 40) }),
    ...(patch.notes === undefined ? {} : { notes: optText("notes", patch.notes, 2000) }),
  };
  if (Object.entries(next).every(([k, v]) => (old[k] ?? null) === (v ?? null))) return null;
  const row = { ...old, ...next, updated_at: iso(now) };
  put(local, "machine", row);
  return row;
}

/** Löschen: nur eigene Maschinen ohne Übungen (sonst archivieren). */
export function deleteMachine(raw, local, id, { now = new Date() } = {}) {
  const m = rowsOf(raw, local, "machine").find((x) => x.id === id);
  if (!m) return;
  if (m.origin !== "app") throw new Error("Maschinen aus der Datenbank werden nicht gelöscht – du kannst sie archivieren.");
  const used = rowsOf(raw, local, "exercise").some((e) => e.machine_id === id);
  if (used) throw new Error("An der Maschine hängen noch Übungen – archiviere sie stattdessen.");
  remove(raw, local, "machine", id, now);
}

/**
 * Neue eigene Maschine (1.399.0, wie `machine_create::create_own` am PC) aus `newMachine.newMachineInput`: alle Angaben,
 * Bild und Muskelfokus. Ins Gym nimmt sie der Aufrufer auf. `muscles`: erlaubte Muskelteile (Set).
 */
export function createOwnMachine(raw, local, input, { uuid, now = new Date(), muscles }) {
  const ts = iso(now);
  const name = reqText("name", "einen Namen", input.name, 120);
  const series = optText("series", input.series, 80) ?? "";
  const row = withColumns(raw, "machine", {
    id: uuid(),
    manufacturer: optText("manufacturer", input.manufacturer, 80) ?? "Eigene",
    folder: "Eigene",
    article_number: optText("articleNumber", input.articleNumber, 60),
    category: optText("category", input.category, 60) ?? "Eigene Maschine",
    series,
    name,
    display_name: series ? `${series} | ${name}` : name,
    machine_type: optText("machineType", input.machineType, 60) ?? "",
    muscle_groups: JSON.stringify(cleanList(input.muscleGroups, 12, 60, "muscleGroups", "Muskelgruppen")),
    features: JSON.stringify(cleanList(input.features, 20, 120, "features", "Merkmale")),
    images: "[]",
    product_url: checkUrl(input.productUrl),
    own_number: optText("ownNumber", input.ownNumber, 40),
    gym_number: null,
    notes: optText("notes", input.notes, 2000),
    archived: 0,
    created_at: ts,
    updated_at: ts,
    origin: "app",
    own_photo: sharedPhoto(input.photo),
    tags: JSON.stringify(cleanList(input.tags, 30, 40, "tags", "Schlagworte")),
    kind: input.kind ?? "strength",
  });
  put(local, "machine", row);
  addFocus(local, row.id, input.focus, { uuid, ts, muscles });
  return row;
}

function checkUrl(v) {
  const url = optText("productUrl", v, 500);
  if (url && !/^https?:\/\//i.test(url)) throw new FieldError("productUrl", "Bitte eine Adresse wie https://hersteller.com/geraet eingeben.");
  return url;
}

/**
 * Eigene Maschine in die der Datenbank überführen (1.399.0, wie `machine_create::merge_into`): Übungen samt Verlauf
 * gehen mit, das Bild nur, wenn sie dort fehlt (Muskeln gelten aus der Datenbank); die eigene wird archiviert. Heißt eine Übung an beiden
 * gleich, bekommt die mitgebrachte den Zusatz „(eigene)“ – zusammenführen lassen sich die beiden am PC. `exercises`:
 * am Handy angelegte, noch nicht gesendete Übungen; Rückgabe: deren neue Liste und die Zahl der Übungen.
 */
export function mergeMachineInto(raw, local, exercises, ownId, targetId, { now = new Date() } = {}) {
  const ts = iso(now);
  const machines = rowsOf(raw, local, "machine");
  const own = machines.find((m) => m.id === ownId);
  const target = machines.find((m) => m.id === targetId);
  if (!own || !target) throw new Error("Die Maschine gibt es nicht mehr.");
  if (own.origin !== "app" || own === target) throw new Error("Nur eine eigene Maschine lässt sich mit einer anderen zusammenführen.");
  if (target.archived) throw new Error(`„${target.display_name}“ ist archiviert.`);
  const text = (m) => [...jsonList(m.muscle_groups).join(", ")].slice(0, 60).join("") || null;
  const [before, after] = [text(own), text(target)];
  const rows = rowsOf(raw, local, "exercise");
  const names = new Set([...rows, ...exercises].filter((e) => e.machine_id === targetId).map((e) => String(e.name).toLowerCase()));
  let count = 0;
  const move = (e) => {
    count += 1;
    let name = e.name;
    for (let n = 1; names.has(String(name).toLowerCase()); n++) {
      const suffix = n === 1 ? " (eigene)" : ` (eigene ${n})`;
      name = [...e.name].slice(0, 80 - suffix.length).join("").trimEnd() + suffix;
    }
    names.add(String(name).toLowerCase());
    return { ...e, name, machine_id: targetId, muscle_group: before && after && e.muscle_group === before ? after : e.muscle_group, updated_at: ts };
  };
  for (const e of rows) if (e.machine_id === ownId) put(local, "exercise", move(e));
  const list = exercises.map((e) => (e.machine_id === ownId ? move(e) : e));
  const photo = own.own_photo && !target.own_photo && !jsonList(target.images).length;
  if (photo) put(local, "machine", { ...target, own_photo: own.own_photo, updated_at: ts });
  put(local, "machine", { ...own, archived: 1, updated_at: ts });
  return { exercises: list, count };
}

/**
 * Eigene Maschinen auflösen, die in Wahrheit Übungen sind (1.410.0, wie `machine_create::release` am PC). `items`:
 * `{machineId, target}` mit `free`, `discard` oder der ID einer Maschine. Übungen, Verlauf, Muskelgruppe und
 * Muskelfokus bleiben, die Scheinmaschine wird archiviert. Rückgabe: neue Liste der am Handy angelegten Übungen,
 * Zahl der Übungen.
 */
export function releaseMachines(raw, local, exercises, items, { uuid, now = new Date() }) {
  const ts = iso(now);
  const byId = new Map(rowsOf(raw, local, "machine").map((m) => [m.id, m]));
  for (const { machineId, target } of items) {
    const own = byId.get(machineId);
    if (!own || own.origin !== "app") throw new Error("Nur eigene Maschinen lassen sich auflösen.");
    const t = byId.get(target);
    if (target !== "free" && target !== "discard" && (!t || t.archived || target === machineId)) throw new Error(`Bitte für „${own.display_name}“ eine andere Maschine wählen.`);
  }
  let list = exercises;
  let count = 0;
  for (const { machineId, target } of items) {
    const own = byId.get(machineId);
    const muscle = [...jsonList(own.muscle_groups).join(", ")].slice(0, 60).join("") || null;
    const mine = Object.values(local.rows.machine_muscle_focus ?? {}).filter((e) => e.row.machine_id === machineId).map((e) => [e.row.muscle, e.row.percent]);
    const focus = mine.length ? mine : (raw?.focus?.machines?.[machineId] ?? []);
    const to = target === "free" ? null : target;
    const rows = rowsOf(raw, local, "exercise");
    const names = new Set([...rows, ...list].filter((e) => (e.machine_id ?? null) === to && e.machine_id !== machineId).map((e) => String(e.name).toLowerCase()));
    const move = (e) => {
      if (target === "discard") return { ...e, archived: 1, updated_at: ts };
      count += 1;
      let name = e.name;
      for (let n = 2; names.has(String(name).toLowerCase()); n++) name = `${[...e.name].slice(0, 80 - ` (${n})`.length).join("").trimEnd()} (${n})`;
      names.add(String(name).toLowerCase());
      const has = Object.values(local.rows.exercise_muscle_focus ?? {}).some((x) => x.row.exercise_id === e.id) || (raw?.focus?.exercises?.[e.id] ?? []).length;
      if (!has) for (const [m, percent] of focus) put(local, "exercise_muscle_focus", { id: uuid(), exercise_id: e.id, muscle: m, percent, created_at: ts, updated_at: ts });
      return { ...e, name, machine_id: to, muscle_group: e.muscle_group || muscle, updated_at: ts };
    };
    for (const e of rows) if (e.machine_id === machineId) put(local, "exercise", move(e));
    list = list.map((e) => (e.machine_id === machineId ? move(e) : e));
    put(local, "machine", { ...own, archived: 1, updated_at: ts });
  }
  return { exercises: list, count };
}

/**
 * Doppelte Maschinen (1.402.0, wie `machine_merge::merge_machines` am PC): Übungen samt Verlauf und Gym-Einträge gehen
 * von der früheren zur bleibenden Maschine. `merged`: frühere ID → bleibende ID; `entries`: Gym-Einträge am Handy
 * (`S.gyms.entries`, werden angepasst). Rückgabe: neue Liste der am Handy angelegten Übungen.
 */
export function followMergedMachines(raw, local, exercises, entries, merged, { now = new Date() } = {}) {
  const ts = iso(now);
  const ids = new Set(rowsOf(raw, local, "machine").map((m) => m.id));
  let list = exercises;
  for (const [from, into] of Object.entries(merged)) {
    if (!ids.has(from) || !ids.has(into)) continue;
    const rows = rowsOf(raw, local, "exercise");
    const names = new Set([...rows, ...list].filter((e) => e.machine_id === into).map((e) => String(e.name).toLowerCase()));
    const move = (e) => {
      let name = e.name;
      for (let n = 2; names.has(String(name).toLowerCase()); n++) name = `${[...e.name].slice(0, 80 - ` (${n})`.length).join("").trimEnd()} (${n})`;
      names.add(String(name).toLowerCase());
      return { ...e, name, machine_id: into, updated_at: ts };
    };
    for (const e of rows) if (e.machine_id === from) put(local, "exercise", move(e));
    list = list.map((e) => (e.machine_id === from ? move(e) : e));
    for (const [id, e] of Object.entries(entries ?? {})) {
      if (e.row.machine_id !== from) continue;
      const there = Object.values(entries).some((x) => x.row.gym_id === e.row.gym_id && x.row.machine_id === into);
      if (there) delete entries[id];
      else entries[id] = { ...e, row: { ...e.row, machine_id: into, updated_at: ts }, sent: false };
    }
  }
  return list;
}

export const machineTags = (m) => jsonList(m?.tags);

// ------------------------------------------------------------------ Maschinen aus geteilten Gyms (1.138.0, wie PC 1.0.209)

function addFocus(local, machineId, focus, { uuid, ts, muscles }) {
  const seen = new Set();
  for (const f of focus ?? []) {
    const pct = Number(f?.percent);
    if (!muscles.has(f?.muscle) || !Number.isInteger(pct) || pct < 1 || pct > 100 || seen.has(f.muscle)) continue;
    seen.add(f.muscle);
    put(local, "machine_muscle_focus", { id: uuid(), machine_id: machineId, muscle: f.muscle, percent: pct, created_at: ts, updated_at: ts });
  }
}

const sharedPhoto = (v) => {
  const t = String(v ?? "").trim();
  return t.startsWith("data:image/") && t.includes(";base64,") && t.length <= 600000 ? t : null;
};

/**
 * Fremde Maschine als eigene anlegen (gleiche ID, `origin = app`) mit Muskelfokus und Foto – wie `create_shared`
 * am PC. `muscles`: erlaubte Muskelteile (Set). Liefert die Zeile; vorhandene Maschinen bleiben unverändert.
 */
export function addSharedMachine(raw, local, sm, { uuid, now = new Date(), muscles }) {
  const ts = iso(now);
  const id = String(sm?.id ?? "");
  if (!id || id.length > 120 || !/^[A-Za-z0-9_-]+$/.test(id)) throw new Error(`Ungültige Maschinen-ID „${id}“.`);
  const old = rowsOf(raw, local, "machine").find((m) => m.id === id);
  if (old) return old;
  const name = String(sm.name ?? "").trim().slice(0, 120);
  if (!name) throw new Error(`Die Maschine „${id}“ hat keinen gültigen Namen.`);
  const series = String(sm.series ?? "").trim().slice(0, 80);
  const list = (v, n, max) => (Array.isArray(v) ? v : []).map((x) => String(x).trim()).filter((x) => x && [...x].length <= max).slice(0, n);
  const row = withColumns(raw, "machine", {
    id,
    manufacturer: String(sm.manufacturer ?? "").trim().slice(0, 80) || "Eigene",
    folder: "Eigene",
    article_number: String(sm.articleNumber ?? "").trim().slice(0, 60) || null,
    category: String(sm.category ?? "").trim().slice(0, 60) || "Eigene Maschine",
    series,
    name,
    display_name: String(sm.displayName ?? "").trim().slice(0, 200) || (series ? `${series} | ${name}` : name),
    machine_type: String(sm.machineType ?? "").trim().slice(0, 60),
    muscle_groups: JSON.stringify(list(sm.muscleGroups, 12, 60)),
    features: "[]",
    images: "[]",
    product_url: null,
    own_number: null,
    gym_number: null,
    notes: "Aus einem geteilten Gym übernommen.",
    archived: 0,
    created_at: ts,
    updated_at: ts,
    origin: "app",
    own_photo: sharedPhoto(sm.photo),
    tags: JSON.stringify(list(sm.tags, 30, 40)),
  });
  put(local, "machine", row);
  addFocus(local, id, sm.focus, { uuid, ts, muscles });
  return row;
}

/**
 * Mit einer eigenen Maschine zusammenführen (wie `fill_from_shared` am PC): fehlender Muskelfokus und – ohne Bilder
 * und eigenes Foto – das Foto aus der Datei; vorhandene Angaben bleiben.
 */
export function fillFromShared(raw, local, targetId, sm, { uuid, now = new Date(), muscles }) {
  const ts = iso(now);
  const target = rowsOf(raw, local, "machine").find((m) => m.id === targetId);
  if (!target) throw new Error("Die Maschine zum Zusammenführen gibt es nicht.");
  const hasFocus = rowsOf(raw, local, "machine_muscle_focus").some((r) => r.machine_id === targetId);
  if (!hasFocus) addFocus(local, targetId, sm.focus, { uuid, ts, muscles });
  const photo = sharedPhoto(sm.photo);
  if (photo && !target.own_photo && jsonList(target.images).length === 0) put(local, "machine", { ...target, own_photo: photo, updated_at: ts });
}

// ------------------------------------------------------------------ Check-Ins (wie checkin::save)

export const POSE_KEYS = [
  "front_relaxed",
  "front_double_biceps",
  "side_chest_left",
  "side_chest_right",
  "side_triceps_left",
  "side_triceps_right",
  "back_relaxed",
  "rear_double_biceps",
  "abs_thighs",
  "most_muscular",
  "side_relaxed",
  "back_lat_spread",
  "front",
  "side",
  "back",
  "other",
];
const MIMES = ["image/jpeg", "image/png", "image/webp"];
const B64 = /^[A-Za-z0-9+/=]+$/;

export function saveCheckin(raw, local, input, { uuid, now = new Date() }) {
  if (!DATE_RE.test(input.date ?? "")) throw new FieldError("date", "Bitte ein Datum angeben.");
  const time = String(input.time ?? "").trim() || null;
  if (time !== null && !TIME_RE.test(time)) throw new FieldError("time", "Bitte eine Uhrzeit wie 07:30 angeben.");
  if (!POSE_KEYS.includes(input.pose)) throw new FieldError("pose", "Bitte eine Pose wählen.");
  const notes = optText("notes", input.notes, 500);
  const old = input.id ? rowsOf(raw, local, "checkin_photo").find((c) => c.id === input.id) ?? null : null;
  let image = null;
  if (input.imageData && input.thumbData) {
    if (!MIMES.includes(input.mime)) throw new FieldError("image", "Bitte ein JPEG-, PNG- oder WebP-Bild wählen.");
    const okData = (d, max) => d.length > 0 && d.length <= max && B64.test(d);
    if (!okData(input.imageData, 8000000) || !okData(input.thumbData, 600000)) throw new FieldError("image", "Das Bild ist ungültig oder zu groß. Bitte ein anderes Bild wählen.");
    if (!(input.width >= 1 && input.width <= 10000 && input.height >= 1 && input.height <= 10000)) throw new FieldError("image", "Die Bildgröße ist ungültig.");
    image = { mime: input.mime, image_data: input.imageData, thumb_data: input.thumbData, width: input.width, height: input.height };
  }
  if (!old && !image) throw new FieldError("image", "Bitte ein Bild wählen.");
  const ts = iso(now);
  const row = withColumns(raw, "checkin_photo", {
    ...(old ?? {}),
    ...(image ?? {}),
    id: old?.id ?? uuid(),
    date: input.date,
    time,
    pose: input.pose,
    notes,
    created_at: old?.created_at ?? ts,
    updated_at: ts,
  });
  put(local, "checkin_photo", row);
  return row;
}

export function deleteCheckin(raw, local, id, now = new Date()) {
  remove(raw, local, "checkin_photo", id, now);
}

/** Check-Ins in der Form der Desktop-App (`Checkin`), nach Datum und Uhrzeit. */
export function checkinsOf(raw, local) {
  return rowsOf(raw, local, "checkin_photo")
    .map((r) => ({ id: r.id, date: r.date, time: r.time ?? null, pose: r.pose, notes: r.notes ?? null, mime: r.mime, width: r.width, height: r.height, thumbData: r.thumb_data, imageData: r.image_data, createdAt: r.created_at, updatedAt: r.updated_at }))
    .sort((a, b) => cmp(a.date, b.date) || cmp(a.time ?? "", b.time ?? "") || cmp(a.createdAt, b.createdAt));
}

// ------------------------------------------------------------------ Senden, Abgleich

export function unsentTrain(local) {
  if (!local) return 0;
  const l = trainState(local);
  let n = 0;
  for (const t of Object.values(l.rows)) n += Object.values(t).filter((e) => !e.sent).length;
  n += Object.values(l.deleted).filter((d) => !d.sent).length;
  return n;
}

/** Tabellen für die Rückgabedatei (Zeilen und Löschvermerke). */
export function trainTables(local, { all = false } = {}) {
  if (!local) return {};
  const l = trainState(local);
  const out = {};
  for (const t of ORDER) {
    const rows = Object.values(l.rows[t] ?? {})
      .filter((e) => all || !e.sent)
      .map((e) => e.row);
    if (rows.length) out[t] = rows;
  }
  const del = Object.entries(l.deleted)
    .filter(([, d]) => all || !d.sent)
    .map(([key, d]) => {
      const [table, id] = key.split(":");
      return { id: key, table_name: table, record_id: id, deleted_at: d.at };
    });
  if (del.length) out.deleted_record = del;
  return out;
}

/**
 * Verweise der Trainingstabellen (Fremdschlüssel im PC-Schema). Der PC prüft beim Import, dass jeder Verweis in der
 * Datei selbst steht – wie die Trainingsdatei ihre Maschinen mitnimmt, nimmt die Datei „Körperwerte“ seit 1.68.1 die
 * verwiesenen Zeilen (Maschine, Sportart, Gym, Plan, Tag, Übung …) mit.
 */
export const TRAIN_REFERENCES = [
  ["exercise", "machine_id", "machine"],
  ["machine_muscle_focus", "machine_id", "machine"],
  ["exercise", "sport_id", "sport"],
  ["exercise_muscle_focus", "exercise_id", "exercise"],
  ["training_plan", "gym_id", "gym"],
  ["training_plan_day", "plan_id", "training_plan"],
  ["training_plan_exercise", "plan_day_id", "training_plan_day"],
  ["training_plan_exercise", "exercise_id", "exercise"],
  ["training_plan_set", "plan_exercise_id", "training_plan_exercise"],
  ["training_plan_slot", "plan_day_id", "training_plan_day"],
  ["gym_machine", "gym_id", "gym"],
  ["gym_machine", "machine_id", "machine"],
  // To-dos einer eigenen Liste (1.359.4): ohne die Liste lehnt der PC die Datei ab (Meldung 19.12.2026)
  ["todo", "list_id", "todo_list"],
];

/**
 * Ergänzt `tables` um die Zeilen, auf die sie verweisen (auch über mehrere Stufen). `lookup(table, id)` liefert die
 * Zeile vom PC- bzw. Handy-Stand oder null. Gibt ein neues Objekt zurück; vorhandene Zeilen bleiben unverändert.
 */
export function withReferences(tables, lookup) {
  const out = {};
  for (const [t, rows] of Object.entries(tables ?? {})) out[t] = [...rows];
  const ids = (t) => new Set((out[t] ?? []).map((r) => r.id));
  let added = true;
  while (added) {
    added = false;
    for (const [from, col, to] of TRAIN_REFERENCES) {
      const have = ids(to);
      for (const r of out[from] ?? []) {
        const id = r?.[col];
        if (id === null || id === undefined || id === "" || have.has(id)) continue;
        const row = lookup(to, id);
        if (!row) continue;
        (out[to] ??= []).push(row);
        have.add(id);
        added = true;
      }
    }
  }
  return out;
}

export function markTrainSent(local) {
  if (!local) return;
  for (const t of Object.values(local.rows ?? {})) for (const e of Object.values(t)) e.sent = true;
  for (const d of Object.values(local.deleted ?? {})) d.sent = true;
}

/** Nach neuen Daten vom PC: Übertragenes, das der PC (mindestens so neu) hat, entfällt. */
export function pruneTrain(raw, local) {
  const l = trainState(local);
  for (const [t, map] of Object.entries(l.rows)) {
    // Termine (12.12.2026, 1.296.0) und alle Tabellen mit fachlichem Schlüssel (1.297.0): der PC übernimmt
    // eine Handy-Zeile an derselben Stelle bzw. mit gleichem Schlüssel unter seiner Kennung. Ein übertragener
    // Eintrag entfällt daher auch über diesen Schlüssel – sonst verdeckte er spätere Änderungen vom PC.
    const find = pcLookup(t, rawRows(raw, t));
    for (const [id, e] of Object.entries(map)) {
      const r = find(e.row);
      // Grundsatz 12.12.2026: auch nicht Übertragenes weicht einem echt neueren Stand vom PC
      if (localYields(e.sent, r, e.row.updated_at)) delete map[id];
    }
    if (!Object.keys(map).length) delete l.rows[t];
  }
  for (const [key, d] of Object.entries(l.deleted)) {
    const [t, id] = key.split(":");
    if (deletionYields(d, rawRows(raw, t).find((r) => r.id === id))) delete l.deleted[key];
  }
  return l;
}

/**
 * Bleibt die neue Tätigkeit beim automatischen Speichern als Entwurf im Formular? Ja, solange sie begonnen, aber
 * unvollständig ist (Name und Minuten nötig) oder ein Feld davon noch aktiv ist (`inForm`).
 */
export function holdNewActivity(a, inForm) {
  if (!a) return false;
  const has = (v) => String(v ?? "").trim() !== "";
  if (has(a.label) && has(a.minutes)) return Boolean(inForm);
  return has(a.label) || has(a.minutes) || has(a.start) || has(a.end) || (has(a.met) && !a.metEstimated);
}
