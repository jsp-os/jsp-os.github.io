// Jumyō Stark Prinzip Mobil – reine Logik (ohne Oberfläche, ohne Speicher).
// Läuft im Browser und unter Node (Tests). Format und Prüfregeln folgen
// docs/EXPORTFORMAT.md und den Migrationen der Desktop-App.

import { nutritionFromRows } from "./nutrition.js";
import { bodyFromRows } from "./bodydata.js";
import { focusFromRows } from "./focusinfo.js";
import { pcFromRows } from "./pcdb.js";
import { checkCompetition, competitionColumns, competitionFromRow } from "./hyrox.js";
import { appDay } from "./appday.js";

export const FORMAT_NAME = "performance-os-export";
export const FORMAT_VERSION = 2;
export const MOBILE_VERSION = "1.410.1";

// ------------------------------------------------------------------ IDs und Zeit

/** UUID Version 7 (zeitlich sortierbar), wie in der Desktop-App. */
/** Schreibweisen eines Herstellers, die zusammengehören (wie `domain/machines.ts`). */
export const MANUFACTURER_ALIASES = { gym80: "Gym80" };

export function uuidv7(now = Date.now(), rand = cryptoRandom) {
  const b = rand(16);
  const ms = BigInt(now);
  for (let i = 0; i < 6; i++) b[i] = Number((ms >> BigInt(8 * (5 - i))) & 0xffn);
  b[6] = (b[6] & 0x0f) | 0x70;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

function cryptoRandom(n) {
  const a = new Uint8Array(n);
  globalThis.crypto.getRandomValues(a);
  return a;
}

/** UTC, ISO 8601 mit Millisekunden, z. B. 2026-11-12T08:15:02.123Z */
export const isoNow = (d = new Date()) => d.toISOString();

export {
  setDayStart,
  dayStartMinutes,
  appDay,
  setDayStartHistory,
  dayStartHistory,
  dayStartMinutesOn,
  recordDayStartChange,
} from "./appday.js";

/** Kalendertag in Ortszeit: JJJJ-MM-TT */
export function localDate(d = new Date()) {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Uhrzeit in Ortszeit: HH:MM */
export function localTime(d = new Date()) {
  const p = (n) => String(n).padStart(2, "0");
  return `${p(d.getHours())}:${p(d.getMinutes())}`;
}

// ------------------------------------------------------------------ Zahlen

/** "62,5" / "62.5" / "" → 62.5 / null; ungültig → NaN */
export function parseNum(text) {
  if (text === null || text === undefined) return null;
  const t = String(text).trim().replace(",", ".");
  if (t === "") return null;
  if (!/^-?\d+(\.\d+)?$/.test(t)) return NaN;
  return Number(t);
}

export function fmtNum(v, digits = 2) {
  if (v === null || v === undefined || Number.isNaN(v)) return "";
  const r = Math.round(v * 10 ** digits) / 10 ** digits;
  return String(r).replace(".", ",");
}

// ------------------------------------------------------------------ Export einlesen

const SETTING_KEYS = [
  ["seat_height", "seatHeight"],
  ["seat_depth", "seatDepth"],
  ["chest_pad_height", "chestPadHeight"],
  ["chest_pad_angle", "chestPadAngle"],
  ["grip_width", "gripWidth"],
  ["backrest", "backrest"],
  ["footrest", "footrest"],
  ["grip_position", "gripPosition"],
  ["footrest_angle", "footrestAngle"],
  ["pivot_axis_1", "pivotAxis1"],
  ["pivot_axis_2", "pivotAxis2"],
  ["band_count", "bandCount"],
  ["band_resistance", "bandResistance"],
];

/** Freitext-Felder der Geräteeinstellungen in Anzeigereihenfolge (wie PC 1.0.221, Schema 78);
 * die Griffstellung (Auswahl) steht direkt neben der Griffbreite. */
export const SETTING_LABELS = {
  seatHeight: "Sitzhöhe",
  seatDepth: "Sitzweite",
  chestPadHeight: "Brustpolster",
  chestPadAngle: "Brustpolster Winkel",
  gripWidth: "Griffbreite",
  backrest: "Rückenlehne",
  footrest: "Fußstütze",
  footrestAngle: "Fußstütze Winkel",
  pivotAxis1: "Drehachse 1",
  pivotAxis2: "Drehachse 2",
  bandCount: "Resistanceband Anzahl",
  bandResistance: "Resistanceband Widerstand/Farbe",
};

/** Farben für Resistanceband Widerstand/Farbe, von leicht nach schwer, kombinierbar (wie PC `BAND_RESISTANCE_OPTIONS`). */
export const BAND_RESISTANCE_OPTIONS = ["Beige", "Gelb", "Rot", "Grün", "Blau", "Schwarz", "Lila", "Silber", "Gold"];

const sameColor = (a, b) => a.toLowerCase() === b.toLowerCase();

/** Teile einer Bandangabe, z. B. „Rot + Blau“ → ["Rot", "Blau"] (wie PC `bandParts`). */
export function bandParts(value) {
  return String(value ?? "")
    .split("+")
    .map((p) => p.trim())
    .filter((p) => p !== "");
}

/** Ist die Farbe gewählt? */
export function hasBandColor(value, color) {
  return bandParts(value).some((p) => sameColor(p, color));
}

/** Farbe an-/abwählen: bekannte Farben von leicht nach schwer, eigene Angaben dahinter (wie PC `toggleBandColor`). */
export function toggleBandColor(value, color) {
  const parts = bandParts(value);
  const next = hasBandColor(value, color) ? parts.filter((p) => !sameColor(p, color)) : [...parts, color];
  const known = BAND_RESISTANCE_OPTIONS.filter((o) => next.some((p) => sameColor(p, o)));
  const own = next.filter((p) => !BAND_RESISTANCE_OPTIONS.some((o) => sameColor(o, p)));
  return [...known, ...own].join(" + ");
}

export const GRIP_LABELS = { supinated: "Untergriff", neutral: "Neutral", pronated: "Obergriff" };

// Widerstandsprofil wie in der Desktop-App (src/domain/resistance.ts), feste Reihenfolge Feld 1–9
export const PROFILES = [
  { key: "mid", col: "rp_mid_kg", label: "Middle Range", short: "Middle" },
  { key: "end", col: "rp_end_kg", label: "End Range (Kontraktion)", short: "End" },
  { key: "begin", col: "rp_begin_kg", label: "Beginning Range (Dehnung)", short: "Beginning" },
  { key: "mid_end", col: "rp_mid_end_kg", label: "Middle + End Range", short: "Middle + End" },
  { key: "mid_begin", col: "rp_mid_begin_kg", label: "Middle + Beginning Range", short: "Middle + Beginning" },
  { key: "isokin", col: "rp_isokinetic_kg", label: "Isokinetisch", short: "Isokinetisch" },
  { key: "ecc", col: "rp_eccentric_kg", label: "Exzentrisch", short: "Exzentrisch" },
  { key: "conc", col: "rp_concentric_kg", label: "Konzentrisch", short: "Konzentrisch" },
  { key: "isom", col: "rp_isometric_kg", label: "Isometrisch", short: "Isometrisch" },
];
export const PROFILE_KEYS = PROFILES.map((p) => p.key);
export const CONC_ECC_RULE =
  "Sind Konzentrisch und Exzentrisch beide eingetragen, zählt für das Gewicht nur der konzentrische Wert.";

/** Profilgewichte eines Satzes in der Form der Desktop-App (`rpMidKg` …). */
export function profileWeights(rp) {
  const camel = (col) => col.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
  return Object.fromEntries(PROFILES.map((p) => [camel(p.col), rp?.[p.key] ?? null]));
}

export function emptyProfiles() {
  return Object.fromEntries(PROFILE_KEYS.map((k) => [k, null]));
}

function profilesFromRow(row) {
  const rp = emptyProfiles();
  if (!row) return rp;
  for (const p of PROFILES) rp[p.key] = row[p.col] ?? null;
  return rp;
}

const filled = (v) => v !== null && v !== undefined && !Number.isNaN(v);

/** Eingetragene Profile (feste Reihenfolge). */
export function usedProfiles(rp) {
  return PROFILE_KEYS.filter((k) => filled(rp?.[k]));
}

/**
 * Gesamtgewicht aus den Profilgewichten (null, wenn keins eingetragen ist), auf 2 Nachkommastellen.
 * Alle Profile werden addiert; sind Konzentrisch und Exzentrisch beide eingetragen, zählt nur Konzentrisch.
 */
export function profileTotal(rp) {
  const entered = usedProfiles(rp);
  if (!entered.length) return null;
  const counted = entered.includes("conc") && entered.includes("ecc") ? entered.filter((k) => k !== "ecc") : entered;
  return Math.round(counted.reduce((a, k) => a + rp[k], 0) * 100) / 100;
}

/** Standardprofile einer Übung aus exercise.resistance_profiles („mid,end“). */
export function defaultProfiles(exercise) {
  const keys = String(exercise?.resistance_profiles ?? "").split(",").map((k) => k.trim());
  return PROFILE_KEYS.filter((k) => keys.includes(k));
}

/** Sichtbare Profilspalten: gewählte (sonst Standard der Übung) plus alle mit Werten. */
export function visibleProfiles(we, exercise) {
  const base = we.profiles ?? defaultProfiles(exercise);
  return PROFILE_KEYS.filter((k) => base.includes(k) || we.sets.some((s) => filled(s.rp?.[k])));
}

/** Kurztext wie „Middle 40 + End 20“. */
export function describeProfiles(rp) {
  return usedProfiles(rp)
    .map((k) => `${PROFILES.find((p) => p.key === k).short} ${fmtNum(rp[k])}`)
    .join(" + ");
}

export function emptySettings() {
  return Object.fromEntries(SETTING_KEYS.map(([, k]) => [k, null]));
}

function settingsFromRow(row) {
  const s = emptySettings();
  if (!row) return s;
  for (const [col, key] of SETTING_KEYS) s[key] = row[col] ?? null;
  return s;
}

function parseJsonList(text) {
  try {
    const v = JSON.parse(text ?? "[]");
    return Array.isArray(v) ? v.map(String) : [];
  } catch {
    return [];
  }
}

const byPosition = (a, b) => (a.position ?? 0) - (b.position ?? 0);

/**
 * Liest eine Exportdatei der Desktop-App und behält nur, was die Handy-App braucht.
 * Wirft Error mit deutscher Meldung, wenn die Datei nicht passt.
 */
/**
 * Kompakte Tabellen (Startpaket, 1.25.0: `{ c: Spalten, r: Zeilen }`) in Zeilenobjekte wie im
 * PC-Export umwandeln. Gibt zusätzlich die Spalten jeder Tabelle zurück – auch leerer.
 */
export function expandCompact(doc) {
  if (!doc?.compact) return { doc, columns: {} };
  const tables = {};
  const columns = {};
  for (const [name, t] of Object.entries(doc.tables ?? {})) {
    // `a` = alle Spalten der Tabelle am PC, falls das Paket weniger mitliefert (z. B. Nährwerte ohne IDs)
    columns[name] = t.a ?? t.c;
    tables[name] = t.r.map((row) => Object.fromEntries(t.c.map((c, i) => [c, row[i]])));
  }
  return { doc: { ...doc, compact: false, tables }, columns };
}

/**
 * Neues Konto am Handy (1.25.0): Startpaket plus Profil (wie die Tabelle `profile` am PC).
 * `input` = { name, sex: "male"|"female", birthDate: "JJJJ-MM-TT", heightCm }.
 */
export function accountDoc(startDoc, input, now = new Date()) {
  const name = String(input.name ?? "").trim();
  if (!name) throw new Error("Bitte einen Namen eingeben.");
  if (name.length > 80) throw new Error("Der Name darf höchstens 80 Zeichen haben.");
  if (!["male", "female"].includes(input.sex)) throw new Error("Bitte das Geschlecht wählen.");
  const bd = String(input.birthDate ?? "");
  const year = Number(bd.slice(0, 4));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(bd) || year < 1900 || year > now.getFullYear()) throw new Error("Bitte ein gültiges Geburtsdatum eingeben.");
  const h = Number(String(input.heightCm ?? "").replace(",", "."));
  if (!(h >= 100 && h <= 250)) throw new Error("Größe bitte in cm zwischen 100 und 250 eingeben.");
  const { doc } = expandCompact(startDoc);
  const iso = isoNow(now);
  const profile = { id: 1, name, height_cm: Math.round(h * 10) / 10, birth_year: year, updated_at: iso, birth_date: bd, sex: input.sex, life_phase: null };
  const keepColumns = startDoc?.compact ? Object.fromEntries(Object.entries(startDoc.tables).map(([k, t]) => [k, t.a ?? t.c])) : {};
  return { ...doc, exportedAt: iso, columns: keepColumns, tables: { ...doc.tables, profile: [profile] } };
}

export function parseExport(text) {
  let doc;
  if (text && typeof text === "object") doc = text;
  else {
    try {
      doc = JSON.parse(text);
    } catch {
      throw new Error("Die Datei ist keine gültige JSON-Datei.");
    }
  }
  const expanded = expandCompact(doc);
  doc = expanded.doc;
  const knownColumns = { ...(doc.columns ?? {}), ...expanded.columns };
  if (!doc || doc.format !== FORMAT_NAME) {
    throw new Error("Das ist keine Exportdatei von Jumyō Stark Prinzip. Am PC: Import/Export → „Für die Handy-App exportieren“ (Datei JSP-OS-Handy-…json).");
  }
  if (!Number.isInteger(doc.schemaVersion) || doc.schemaVersion < 38) {
    throw new Error(
      "Die Exportdatei ist zu alt. Bitte die Desktop-App aktualisieren und neu exportieren.",
    );
  }
  const t = doc.tables || {};
  const rows = (name) => (Array.isArray(t[name]) ? t[name] : []);

  // Spalten je Tabelle merken: die Rückgabedatei darf nur bekannte Spalten enthalten
  const columns = { ...knownColumns };
  for (const [name, list] of Object.entries(t)) {
    if (Array.isArray(list) && list.length && !knownColumns[name]) columns[name] = Object.keys(list[0]);
  }

  // eine Schreibweise je Hersteller (1.205.0, wie PC 1.0.272 `canonicalManufacturer`): „gym80“ → „Gym80“
  const machines = rows("machine").map((m) => (MANUFACTURER_ALIASES[String(m.manufacturer ?? "").trim().toLowerCase()] ? { ...m, manufacturer: MANUFACTURER_ALIASES[String(m.manufacturer).trim().toLowerCase()] } : m));
  const exercises = rows("exercise");
  const sports = rows("sport");

  const plans = plansFromRows(rows);

  const last = lastSessionsFromRows(rows("workout"), rows("workout_exercise"), rows("workout_set"));
  const best = bestSessionsFromRows(rows("workout"), rows("workout_exercise"), rows("workout_set"));
  const usage = usageFromRows(rows("workout"), rows("workout_exercise"));

  return {
    schemaVersion: doc.schemaVersion,
    appVersion: doc.appVersion ?? null,
    exportedAt: doc.exportedAt ?? null,
    loadedAt: isoNow(),
    /** Konto am Handy (1.25.0): Angaben zum Startpaket, sonst null (Daten vom PC) */
    startpaket: doc.startpaket ?? null,
    /** Am PC zurückgehaltene Dateien vom Handy (1.301.0, PC 1.0.361): [{ file, modifiedMs, text }] */
    exchangeHeld: Array.isArray(doc.exchangeHeld) ? doc.exchangeHeld.filter((h) => h && typeof h.file === "string") : [],
    columns,
    machines,
    exercises,
    sports,
    plans,
    last,
    best,
    usage,
    nutrition: nutritionFromRows(rows, doc.exportedAt ?? null),
    body: bodyFromRows(rows),
    focus: focusFromRows(rows),
    /** Tabellen für die Ansichten wie am PC (Overview, Nutrition; seit 1.5.0) */
    pc: pcFromRows(rows),
  };
}

/** Trainingspläne (nicht archiviert) mit Tagen, Übungen und Sätzen zum Starten am Handy. */
/**
 * Neue Exportdatei vom PC prüfen (1.56.0, „Importieren“ mit einem Tipp): Ist sie älter als der
 * geladene Stand, wird sie nicht übernommen; gleicher Stand → Hinweis; `stale`, wenn der Stand
 * mehr als `staleHours` alt ist (am PC entsteht im Betrieb alle 2 Stunden eine neue Handy-Datei).
 * Vorher ein Konto am Handy (Startpaket) oder nichts geladen: immer übernehmen.
 */
export function importCheck(previous, next, now = new Date(), staleHours = 3) {
  const t = (iso) => {
    const v = iso ? Date.parse(iso) : NaN;
    return Number.isNaN(v) ? null : v;
  };
  const prev = previous && !previous.startpaket ? t(previous.exportedAt) : null;
  const nextAt = t(next?.exportedAt);
  const hours = nextAt === null ? null : Math.max(0, (now.getTime() - nextAt) / 3_600_000);
  const stale = hours !== null && hours > staleHours;
  if (prev !== null && nextAt !== null && !next.startpaket) {
    if (nextAt < prev) return { action: "older", hours, stale };
    if (nextAt === prev) return { action: "same", hours, stale };
  }
  return { action: "apply", hours, stale };
}

export function plansFromRows(rows) {
  const planRows = rows("training_plan").filter((p) => !p.archived);
  const dayRows = rows("training_plan_day");
  const pexRows = rows("training_plan_exercise");
  const psetRows = rows("training_plan_set");
  return planRows
    .map((p) => ({
      row: p,
      days: dayRows
        .filter((d) => d.plan_id === p.id)
        .sort(byPosition)
        .map((d) => ({
          row: d,
          exercises: pexRows
            .filter((e) => e.plan_day_id === d.id)
            .sort(byPosition)
            .map((e) => ({
              exerciseId: e.exercise_id,
              restSeconds: e.rest_seconds ?? null,
              timing: e.timing ?? null,
              notes: e.notes ?? null,
              settings: settingsFromRow(e),
              targetSets: e.target_sets ?? null,
              targetRepsMax: e.target_reps_max ?? null,
              targetRepsMin: e.target_reps_min ?? null,
              targetWeightKg: e.target_weight_kg ?? null,
              rp: profilesFromRow(e),
              sets: psetRows
                .filter((s) => s.plan_exercise_id === e.id)
                .sort(byPosition)
                .map((s) => ({
                  reps: s.reps ?? null,
                  weightKg: s.weight_kg ?? null,
                  durationSeconds: s.duration_seconds ?? null,
                  distanceM: s.distance_m ?? null,
                  rpe: s.rpe ?? null,
                  isWarmup: !!s.is_warmup,
                  isUnilateral: !!s.is_unilateral,
                  rp: profilesFromRow(s),
                })),
            })),
        })),
    }))
    .filter((p) => p.days.length)
    .sort((a, b) => String(a.row.name).localeCompare(String(b.row.name), "de"));

}

/** Je Übung die zuletzt abgeschlossene Einheit (Datum, Sätze, Einstellungen). */
/**
 * Beste Einheit je Übung (06.12.2026): die mit dem schwersten Arbeitssatz.
 *
 * Gleiche Form wie `lastSessionsFromRows`, nur eine andere Reihenfolge: es zählt das höchste
 * Gewicht eines Arbeitssatzes, bei Gleichstand die höhere Wiederholungszahl, danach die neuere
 * Einheit. Übungen ohne Gewicht (Körpergewicht, Cardio) kommen nicht vor.
 */
export function bestSessionsFromRows(workouts, wexRows, wsetRows) {
  return lastSessionsFromRows(workouts, wexRows, wsetRows, true);
}

export function lastSessionsFromRows(workouts, wexRows, wsetRows, nachGewicht = false) {
  const done = new Map(workouts.filter((w) => w.status !== "active").map((w) => [w.id, w]));
  const setsByWex = new Map();
  for (const s of wsetRows) {
    if (!setsByWex.has(s.workout_exercise_id)) setsByWex.set(s.workout_exercise_id, []);
    setsByWex.get(s.workout_exercise_id).push(s);
  }
  const last = {};
  for (const we of wexRows) {
    const w = done.get(we.workout_id);
    if (!w) continue;
    const datum = `${w.date} ${w.start_time ?? "00:00"} ${w.created_at ?? ""}`;
    const roh = (setsByWex.get(we.id) || []).filter((s) => !s.is_warmup && s.weight_kg != null);
    if (nachGewicht && roh.length === 0) continue;
    // Nach Gewicht: schwerster Satz, dann Wiederholungen, dann Datum – als vergleichbarer Text
    const key = nachGewicht
      ? `${String(Math.round(Math.max(...roh.map((s) => s.weight_kg)) * 100)).padStart(9, "0")} ` +
        `${String(Math.max(...roh.map((s) => s.reps ?? 0))).padStart(5, "0")} ${datum}`
      : datum;
    const prev = last[we.exercise_id];
    if (prev && prev.key >= key) continue;
    last[we.exercise_id] = {
      key,
      date: w.date,
      settings: settingsFromRow(we),
      restSeconds: we.rest_seconds ?? null,
      timing: we.timing ?? null,
      machineId: we.machine_id ?? null,
      sets: (setsByWex.get(we.id) || []).sort(byPosition).map((s) => ({
        reps: s.reps ?? null,
        weightKg: s.weight_kg ?? null,
        durationSeconds: s.duration_seconds ?? null,
        distanceM: s.distance_m ?? null,
        rpe: s.rpe ?? null,
        isWarmup: !!s.is_warmup,
        isUnilateral: !!s.is_unilateral,
        side: s.side ?? null,
        isFailure: !!s.is_failure,
        parts: s.parts ?? null,
        rp: profilesFromRow(s),
      })),
    };
  }
  return last;
}

/**
 * Nutzung je Übung (1.4.1): IDs der abgeschlossenen Trainings mit dieser Übung und das letzte
 * Datum – für „wie oft benutzt, wann zuletzt“ bei der Maschinensuche.
 */
export function usageFromRows(workouts, wexRows) {
  const done = new Map(workouts.filter((w) => w.status !== "active").map((w) => [w.id, w]));
  const usage = {};
  for (const we of wexRows) {
    const w = done.get(we.workout_id);
    if (!w) continue;
    const u = (usage[we.exercise_id] ??= { workouts: [], last: null });
    if (!u.workouts.includes(w.id)) u.workouts.push(w.id);
    if (!u.last || w.date > u.last) u.last = w.date;
  }
  return usage;
}

/**
 * Wie oft eine Maschine (alle ihre Übungen) bzw. eine Übung benutzt wurde und wann zuletzt –
 * Trainings vom PC und abgeschlossene Trainings auf dem Handy, jedes Training einmal gezählt.
 */
export function usageOf(catalog, localWorkouts, exerciseIds) {
  const ids = new Set();
  let last = null;
  for (const id of exerciseIds) {
    const u = catalog.usage?.[id];
    if (!u) continue;
    for (const w of u.workouts) ids.add(w);
    if (u.last && (!last || u.last > last)) last = u.last;
  }
  for (const w of localWorkouts) {
    if (w.status !== "done" || !w.exercises.some((e) => exerciseIds.includes(e.exerciseId))) continue;
    ids.add(w.editOf ?? w.id);
    if (!last || w.date > last) last = w.date;
  }
  return { count: ids.size, last };
}

/** Letzte Einheit je Übung aus Export und den auf dem Handy erfassten Trainings. */
export function lastSessionFor(catalog, localWorkouts, exerciseId, excludeWorkoutId = null) {
  let best = catalog.last[exerciseId] || null;
  for (const w of localWorkouts) {
    if (w.status !== "done" || w.id === excludeWorkoutId) continue;
    const we = w.exercises.find((e) => e.exerciseId === exerciseId);
    if (!we) continue;
    const key = `${w.date} ${w.startTime ?? "00:00"} ${w.createdAt}`;
    if (best && best.key >= key) continue;
    best = { key, date: w.date, settings: we.settings, restSeconds: we.restSeconds, timing: we.timing ?? null, machineId: we.machineId ?? null, sets: we.sets };
  }
  return best;
}

/**
 * Einheit mit dem schwersten Arbeitssatz (06.12.2026), aus den Daten vom PC und den Einheiten,
 * die nur am Handy stehen. Ohne Satz mit Gewicht gibt es keine – dann bleibt nur „Letztes Mal“.
 */
export function bestSessionFor(catalog, localWorkouts, exerciseId, excludeWorkoutId = null) {
  const gewichtsKey = (sets, datum) => {
    const roh = (sets || []).filter((s) => !s.isWarmup && s.weightKg != null);
    if (roh.length === 0) return null;
    const kg = Math.max(...roh.map((s) => s.weightKg));
    const wdh = Math.max(...roh.map((s) => s.reps ?? 0));
    return `${String(Math.round(kg * 100)).padStart(9, "0")} ${String(wdh).padStart(5, "0")} ${datum}`;
  };
  let best = catalog.best?.[exerciseId] || null;
  for (const w of localWorkouts) {
    if (w.status !== "done" || w.id === excludeWorkoutId) continue;
    const we = w.exercises.find((e) => e.exerciseId === exerciseId);
    if (!we) continue;
    const key = gewichtsKey(we.sets, `${w.date} ${w.startTime ?? "00:00"} ${w.createdAt}`);
    if (!key || (best && best.key >= key)) continue;
    best = { key, date: w.date, settings: we.settings, restSeconds: we.restSeconds, timing: we.timing ?? null, machineId: we.machineId ?? null, sets: we.sets };
  }
  return best;
}

// ------------------------------------------------------------------ Maschinen und Übungen

export function machineMuscles(m) {
  return parseJsonList(m.muscle_groups);
}

/** Alle Übungen: aus dem Export plus auf dem Handy angelegte (noch nicht am PC). */
export function allExercises(catalog, localExercises) {
  const ids = new Set(catalog.exercises.map((e) => e.id));
  return [...catalog.exercises, ...localExercises.filter((e) => !ids.has(e.id))];
}

/**
 * Alle nicht archivierten Übungen an einer Maschine (vom PC und auf dem Handy angelegt), älteste
 * zuerst. An einer Maschine kann es mehrere geben, z. B. „Butterfly“ und „Rear Delt“.
 */
export function machineExercises(catalog, localExercises, machineId) {
  return allExercises(catalog, localExercises)
    .filter((e) => e.machine_id === machineId && !e.archived)
    .sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
}

function buildMachineExercise(m, name, now) {
  const muscles = machineMuscles(m);
  const ts = isoNow(now);
  return {
    id: uuidv7(now.getTime()),
    name,
    // Übungen an Mobility-Maschinen zählen als Mobility (1.303.0, wie PC 1.0.363 `machine.kind`)
    // und an Cardiogeräten als Cardio (1.399.0): Dauer, Strecke und Puls statt Gewicht
    category: m.kind === "mobility" || m.kind === "cardio" ? m.kind : "strength",
    muscle_group: muscles.length ? [...muscles.join(", ")].slice(0, 60).join("") : null,
    equipment: m.gym_number || m.own_number || null,
    notes: null,
    archived: 0,
    created_at: ts,
    updated_at: ts,
    machine_id: m.id,
  };
}

/**
 * Übung zu einer Maschine – wie in der Desktop-App (repo/machine_merge.rs,
 * exercise_for_machine): vorhandene nicht archivierte Übung, sonst neue mit freiem Namen.
 */
export function exerciseForMachine(catalog, localExercises, machineId, now = new Date()) {
  const all = allExercises(catalog, localExercises);
  const existing = machineExercises(catalog, localExercises, machineId)[0];
  if (existing) return { exercise: existing, created: false };
  const m = catalog.machines.find((x) => x.id === machineId);
  if (!m) throw new Error("Maschine nicht gefunden.");
  const cut = (s) => [...s].slice(0, 80).join("").trim();
  const taken = new Set(all.map((e) => String(e.name).toLowerCase()));
  const candidates = [cut(m.display_name), cut(`${m.manufacturer} ${m.display_name}`)];
  for (let n = 2; n < 100; n++) {
    const suffix = ` (${n})`;
    const base = [...m.display_name].slice(0, 80 - suffix.length).join("");
    candidates.push(`${base.trimEnd()}${suffix}`);
  }
  const name = candidates.find((c) => c && !taken.has(c.toLowerCase()));
  if (!name) throw new Error("Kein freier Übungsname für diese Maschine.");
  return { exercise: buildMachineExercise(m, name, now), created: true };
}

/**
 * Weitere Übung an einer Maschine mit eigenem Namen. Gibt es den Namen an dieser Maschine schon,
 * wird diese Übung genommen. Seit PC Schema 88 (1.0.259) darf derselbe Name an einer anderen Maschine
 * stehen (z. B. „Rear Delt Pull“ an zwei Kabeltürmen, jede mit eigenem Verlauf): Die neue Übung
 * übernimmt dann Muskelgruppe, Widerstandsprofile und Bereich der vorhandenen (`source`, deren
 * Muskelfokus überträgt `copyExerciseFocus` in trainingdata.js) – wie `create_exercise_for_machine`.
 * Mit älteren PC-Daten bleibt der Name überall eindeutig.
 */
export function newMachineExercise(catalog, localExercises, machineId, name, now = new Date()) {
  const m = catalog.machines.find((x) => x.id === machineId);
  if (!m) throw new Error("Maschine nicht gefunden.");
  const clean = [...String(name ?? "").trim().replace(/\s+/g, " ")].slice(0, 80).join("").trim();
  if (!clean) throw new Error("Bitte einen Namen für die Übung eingeben.");
  const lower = clean.toLowerCase();
  const same = allExercises(catalog, localExercises).filter((e) => String(e.name).toLowerCase() === lower);
  const here = same.find((e) => e.machine_id === machineId);
  if (here) {
    if (!here.archived) return { exercise: here, created: false, source: null };
    throw new Error(`„${here.name}“ gibt es an dieser Maschine schon (archiviert). Bitte am PC wieder aktivieren oder einen anderen Namen wählen.`);
  }
  const exercise = buildMachineExercise(m, clean, now);
  if (!same.length) return { exercise, created: true, source: null };
  if (!(Number(catalog.schemaVersion) >= 88)) {
    throw new Error(`Den Namen „${same[0].name}“ hat schon eine andere Übung. Bitte einen anderen wählen – oder die Desktop-App auf 1.0.259 aktualisieren und die Daten neu laden, dann geht dieselbe Übung an mehreren Maschinen.`);
  }
  // Vorlage: bevorzugt eine Übung mit Muskelfokus, sonst eine nicht archivierte
  const focus = catalog.focus?.exercises ?? {};
  const source = [...same].sort((a, b) => Number(!(focus[a.id] ?? []).length) - Number(!(focus[b.id] ?? []).length) || Number(!!a.archived) - Number(!!b.archived))[0];
  if (source.muscle_group) exercise.muscle_group = source.muscle_group;
  exercise.resistance_profiles = source.resistance_profiles ?? null;
  exercise.discipline = source.discipline ?? null;
  return { exercise, created: true, source };
}

/**
 * Suche über Maschinen (Nummern, Name, Hersteller) und freie Übungen.
 * Übungsauswahl (1.243.0): `machines`/`exercises` = false blendet die Art aus; `machinesFirst` stellt
 * alle Maschinen vor die Übungen (innerhalb jeder Art bleibt die Reihenfolge nach Treffergüte).
 */
export function search(
  catalog,
  localExercises,
  query,
  { onlyNumbered = false, limit = 60, smart = null, machines = true, exercises = true, machinesFirst = false } = {},
) {
  const q = query.trim().toLowerCase();
  const byMachine = new Map();
  for (const e of allExercises(catalog, localExercises)) {
    if (!e.machine_id || e.archived) continue;
    byMachine.set(e.machine_id, [...(byMachine.get(e.machine_id) ?? []), e]);
  }
  const machineHits = [];
  for (const m of machines ? catalog.machines : []) {
    if (m.archived) continue;
    const numbered = !!(m.own_number || m.gym_number);
    if (onlyNumbered && !numbered) continue;
    let score = -1;
    if (!q) score = numbered ? 1 : 0;
    else if (numberParts(m.own_number).includes(q)) score = 100;
    else if (numberParts(m.gym_number).includes(q)) score = 95;
    else if (numberParts(m.own_number).some((n) => n.startsWith(q))) score = 60;
    else if (numberParts(m.gym_number).some((n) => n.startsWith(q))) score = 55;
    else {
      const names = (byMachine.get(m.id) ?? []).map((e) => e.name).join(" ");
      // eigene Schlagworte, Merkmale, Kategorie und Notiz zählen mit (1.97.0, wie PC 1.0.174)
      const hay = `${m.display_name} ${m.name} ${m.manufacturer} ${m.series} ${m.muscle_groups} ${names} ${machineKeywordText(m)}`.toLowerCase();
      if (q.split(/\s+/).every((w) => hay.includes(w))) score = 20;
    }
    if (score >= 0) machineHits.push({ kind: "machine", score, machine: m, exercises: byMachine.get(m.id) ?? [] });
  }
  const exHits = [];
  for (const e of exercises ? allExercises(catalog, localExercises) : []) {
    if (e.archived || e.machine_id) continue; // Maschinenübungen erscheinen über die Maschine
    const hay = `${e.name} ${e.muscle_group ?? ""} ${e.equipment ?? ""}`.toLowerCase();
    if (!q || q.split(/\s+/).every((w) => hay.includes(w))) {
      exHits.push({ kind: "exercise", score: q && e.name.toLowerCase().startsWith(q) ? 30 : 10, exercise: e });
    }
  }
  const sortKey = (h) =>
    h.kind === "machine"
      ? `${h.machine.own_number ?? h.machine.gym_number ?? "~"} ${h.machine.display_name}`
      : h.exercise.name;
  const kindRank = (h) => (machinesFirst && h.kind !== "machine" ? 1 : 0);
  const all = [...machineHits, ...exHits].sort(
    (a, b) => kindRank(a) - kindRank(b) || b.score - a.score || numCompare(sortKey(a), sortKey(b)),
  );
  const direct = all.slice(0, limit);
  if (!smart || q.length < 3 || direct.length >= limit) return direct;
  // Intelligente Suche (1.62.0, `smartFilter` aus pcdomain.js wie am PC): Übersetzungen,
  // Schreibweisen, ähnliche Bewegungen und Tippfehler hinten anhängen.
  const seen = new Set(direct.map((h) => (h.kind === "machine" ? `m:${h.machine.id}` : `e:${h.exercise.id}`)));
  const options = [];
  for (const m of machines ? catalog.machines : []) {
    if (m.archived || (onlyNumbered && !(m.own_number || m.gym_number)) || seen.has(`m:${m.id}`)) continue;
    const names = (byMachine.get(m.id) ?? []).map((e) => e.name).join(" ");
    options.push({ id: `m:${m.id}`, label: m.display_name, detail: `${m.name} ${m.manufacturer} ${m.series ?? ""} ${names}`, keywords: [machineKeywordText(m)], exact: [m.own_number, m.gym_number].map((x) => String(x ?? "").trim()).filter(Boolean), ref: m });
  }
  for (const e of exercises ? allExercises(catalog, localExercises) : []) {
    if (e.archived || e.machine_id || seen.has(`e:${e.id}`)) continue;
    options.push({ id: `e:${e.id}`, label: e.name, detail: `${e.muscle_group ?? ""} ${e.equipment ?? ""}`, ref: e });
  }
  const extra = smart(options, query, limit - direct.length)
    // Tippfehler nur, wenn es sonst keine Treffer gibt (wie am PC)
    .filter((h) => h.kind !== "exact" && !(direct.length && h.kind === "typo"))
    .map((h) =>
      h.option.id.startsWith("m:")
        ? { kind: "machine", score: 0, machine: h.option.ref, exercises: byMachine.get(h.option.ref.id) ?? [], match: h.kind }
        : { kind: "exercise", score: 0, exercise: h.option.ref, match: h.kind },
    );
  if (machinesFirst) {
    // je Trefferart (gleichbedeutend, ähnlich, Tippfehler) Maschinen vor Übungen, damit die Gruppen zusammenbleiben
    const matchRank = { synonym: 0, related: 1, typo: 2 };
    extra.sort((a, b) => (matchRank[a.match] ?? 1) - (matchRank[b.match] ?? 1) || kindRank(a) - kindRank(b));
  }
  return [...direct, ...extra];
}

/**
 * Nummer einer Maschine zum Suchen (1.366.0, Wunsch des Nutzers 20.12.2026): ganz und – bei „/“ wie
 * „40 / 147“ – jeder Teil einzeln, damit „147“ und „40“ die Maschine ebenfalls finden.
 */
export function numberParts(nr) {
  const full = String(nr ?? "").trim().toLowerCase();
  if (!full) return [];
  const parts = full.split("/").map((x) => x.trim()).filter(Boolean);
  return [...new Set([full, full.replace(/\s*\/\s*/g, "/"), ...parts])];
}

/** Zusätzliche Suchbegriffe einer Maschine: Schlagworte (Schema 73), Merkmale, Kategorie, Typ, Notiz. */
export function machineKeywordText(m) {
  return [...parseJsonList(m.tags), ...parseJsonList(m.features), m.category ?? "", m.machine_type ?? "", m.notes ?? ""].join(" ");
}

function numCompare(a, b) {
  return String(a).localeCompare(String(b), "de", { numeric: true, sensitivity: "base" });
}

// ------------------------------------------------------------------ Training

export function newSet(from = null) {
  return {
    id: uuidv7(),
    reps: from?.reps ?? null,
    weightKg: from?.weightKg ?? null,
    durationSeconds: from?.durationSeconds ?? null,
    distanceM: from?.distanceM ?? null,
    rpe: null,
    isWarmup: !!from?.isWarmup,
    isUnilateral: !!from?.isUnilateral,
    // Mobility (1.303.0): nach links folgt rechts und umgekehrt
    side: from?.side === "left" ? "right" : from?.side === "right" ? "left" : (from?.side ?? null),
    isDone: false,
    isFailure: false,
    doneAt: null,
    // Restpause-/Drop-Satz (1.289.0) wird wie Wdh. und Gewicht übernommen
    parts: from?.parts ?? null,
    notes: null,
    rp: { ...emptyProfiles(), ...(from?.rp ?? {}) },
  };
}

export function newWorkout({ title, planDayId = null, gymId = null, now = new Date() }) {
  const ts = isoNow(now);
  return {
    id: uuidv7(now.getTime()),
    date: appDay(now),
    startTime: localTime(now),
    title: [...title].slice(0, 80).join("").trim() || "Training",
    planDayId,
    // Gym der Einheit (Schema 69, Handy 1.65.0): Plan-Gym bzw. aktives Gym, im Training änderbar
    gymId: gymId || null,
    perceivedExertion: null,
    notes: null,
    status: "active",
    startedAt: ts,
    finishedAt: null,
    durationMin: null,
    createdAt: ts,
    updatedAt: ts,
    exported: false,
    exercises: [],
  };
}

/** Übung in die Einheit aufnehmen; Sätze aus Plan oder letzter Einheit vorbelegen. */
export function workoutExercise({ exerciseId, planExercise = null, last = null }) {
  let sets = [];
  if (planExercise?.sets?.length) sets = planExercise.sets.map((s) => newSet(s));
  else if (planExercise?.targetSets) {
    for (let i = 0; i < planExercise.targetSets; i++) {
      sets.push(newSet({ reps: planExercise.targetRepsMax ?? planExercise.targetRepsMin, weightKg: planExercise.targetWeightKg, rp: planExercise.rp }));
    }
  } else if (last?.sets?.length) {
    sets = last.sets.map((s) => newSet(s));
  } else sets = [newSet()];
  const fromPlan = planExercise?.settings && Object.values(planExercise.settings).some((v) => v);
  return {
    id: uuidv7(),
    exerciseId,
    notes: null,
    settings: { ...emptySettings(), ...(fromPlan ? planExercise.settings : last?.settings ?? {}) },
    restSeconds: planExercise?.restSeconds ?? last?.restSeconds ?? 90,
    // Timing der Übung (1.289.0, wie PC 1.0.349): aus dem Plan, sonst vom letzten Mal
    timing: planExercise?.timing ?? last?.timing ?? null,
    // Gerät vom letzten Mal (Cardio, 1.96.0)
    machineId: last?.machineId ?? null,
    profiles: null, // null = Standardprofile der Übung
    sets,
  };
}

/** Dauer eines Satzes: „30 min“, „45 s“, „1:30 min“; nicht lesbar oder leer = „–“ (1.389.0, vorher „0 min“/„NaN min“). */
export function durationText(seconds) {
  const n = Math.round(Number(seconds));
  if (seconds === null || seconds === undefined || !Number.isFinite(n)) return "–";
  if (n < 60) return `${n} s`;
  return n % 60 ? `${Math.floor(n / 60)}:${String(n % 60).padStart(2, "0")} min` : `${n / 60} min`;
}

const hasValue = (s) =>
  (s.reps !== null && s.reps !== undefined) ||
  (s.durationSeconds !== null && s.durationSeconds !== undefined) ||
  (s.distanceM !== null && s.distanceM !== undefined);

/** Prüft eine Einheit vor dem Abschließen. Liefert Fehlertexte (leer = in Ordnung). */
export function checkWorkout(w, { keepUnticked = false, allowEmpty = false, nameOf = null } = {}) {
  const errors = [];
  const kept = w.exercises.filter((e) => e.sets.some((s) => hasValue(s) && (keepUnticked || s.isDone)));
  // `allowEmpty` (1.257.0): Einheit mit zugeordnetem Training der Uhr – die Werte kommen aus der Uhr
  if (!kept.length && !allowEmpty) {
    errors.push(
      keepUnticked
        ? "Trage mindestens einen Satz mit Wiederholungen ein."
        : "Hake mindestens einen Satz mit Wiederholungen ab.",
    );
  }
  for (const e of w.exercises) {
    for (const [si, s] of e.sets.entries()) {
      for (const [v, lo, hi, label] of [
        [s.reps, 0, 1000, "Wiederholungen"],
        // Wiederholungen je Seite (1.324.0, wie PC 1.0.386)
        [s.isUnilateral ? (s.repsRight ?? null) : null, 0, 1000, "Wiederholungen rechts"],
        [s.isUnilateral ? (s.repsLeft ?? null) : null, 0, 1000, "Wiederholungen links"],
        // Gewicht 0,25–600 kg wie am PC (1.183.0); 0 kg = ohne Gewicht
        [s.weightKg === 0 ? null : s.weightKg, 0.25, 600, "Gewicht"],
        [s.rpe, 1, 10, "RPE"],
        [s.durationSeconds, 1, 86400, "Dauer"],
        [s.distanceM, 0, 1000000, "Strecke"],
        ...PROFILES.map((p) => [s.rp?.[p.key] ?? null, 0, 1000, p.short]),
      ]) {
        if (v === null || v === undefined) continue;
        if (!(Number.isNaN(v) || v < lo || v > hi)) continue;
        // Mit Übung und Satz (1.378.2), damit der Wert auch in einer zugeklappten Übung zu finden ist;
        // nicht lesbare Eingaben (NaN) mit Hinweis auf das Format statt „Wert  ist ungültig“
        const name = nameOf ? nameOf(e) : null;
        const where = name ? ` bei „${name}“, Satz ${si + 1}` : "";
        if (Number.isNaN(v)) {
          errors.push(`${label}${where}: Eingabe nicht lesbar${label === "Dauer" ? " – bitte als m:ss (z. B. 0:45) oder in Minuten eintragen" : ""}.`);
        } else errors.push(`${label}${where}: Wert ${fmtNum(v)} ist ungültig (erlaubt ${fmtNum(lo)} bis ${fmtNum(hi)}).`);
      }
    }
  }
  if (w.perceivedExertion !== null && (w.perceivedExertion < 1 || w.perceivedExertion > 10)) {
    errors.push("Anstrengung muss zwischen 1 und 10 liegen.");
  }
  errors.push(...checkCompetition(w.competition ?? null));
  return [...new Set(errors)];
}

/** Sätze mit Werten, die nicht abgehakt sind (z. B. aus dem Plan vorbelegt). */
export function untickedCount(w) {
  return w.exercises.reduce((n, e) => n + e.sets.filter((s) => hasValue(s) && !s.isDone).length, 0);
}

/** Gemessene Minuten eines laufenden Trainings (1–1440) */
export function measuredMinutes(w, now = new Date()) {
  return Math.min(1440, Math.max(1, Math.round((now.getTime() - new Date(w.startedAt).getTime()) / 60000)));
}

/** Fehler in der eingetragenen Dauer (leer = gemessene bzw. keine Dauer), sonst null */
export function durationError(min) {
  return min === null || min === undefined || (Number.isFinite(min) && min >= 1 && min <= 1440) ? null : "Dauer: bitte 1 bis 1440 Minuten eintragen.";
}

/**
 * Abschließen: leere Sätze, nicht abgehakte Sätze (außer keepUnticked) und Übungen
 * ohne Sätze entfernen, Dauer berechnen. Von Hand eingetragene Dauer (1.399.0, nachträglich ausgefülltes
 * Training) hat Vorrang vor der gemessenen Zeit; ohne Startzeit gilt der echte Start.
 */
export function finishWorkout(w, now = new Date(), { keepUnticked = false } = {}) {
  const ts = isoNow(now);
  const exercises = w.exercises
    .map((e) => ({ ...e, sets: e.sets.filter((s) => hasValue(s) && (keepUnticked || s.isDone)) }))
    .filter((e) => e.sets.length);
  const minutes = Number.isFinite(w.durationMin) ? Math.round(w.durationMin) : measuredMinutes(w, now);
  return {
    ...w,
    exercises,
    startTime: w.startTime || localTime(new Date(w.startedAt)),
    status: "done",
    finishedAt: ts,
    updatedAt: ts,
    durationMin: Math.min(1440, Math.max(1, minutes)),
  };
}

/**
 * Abgeschlossenes Training bearbeiten (1.1.5): Kopie als laufendes Training mit `editOf`.
 * Alle Sätze bleiben abgehakt; Dauer, Datum und Startzeit bleiben, bis sie geändert werden.
 */
export function startEdit(w) {
  const copy = JSON.parse(JSON.stringify(w));
  delete copy.exported;
  return { ...copy, status: "active", editOf: w.id };
}

/**
 * Bearbeitung übernehmen: Sätze wie beim Abschließen filtern, `updatedAt` neu (gewinnt beim
 * Abgleich am PC), Dauer aus `durationMin`. Entfernte Übungen und Sätze werden als
 * Löschvermerk (`deleted_record` der Rückgabedatei) gemerkt, damit sie auch am PC verschwinden.
 * Das Training gilt danach wieder als „noch nicht an den PC gesendet“.
 */
export function saveEdit(original, edited, now = new Date(), { keepUnticked = false } = {}) {
  const ts = isoNow(now);
  const exercises = edited.exercises
    .map((e) => ({ ...e, sets: e.sets.filter((s) => hasValue(s) && (keepUnticked || s.isDone)) }))
    .filter((e) => e.sets.length);
  const keptWe = new Set(exercises.map((e) => e.id));
  const keptSets = new Set(exercises.flatMap((e) => e.sets.map((x) => x.id)));
  const tombstones = [...(original.tombstones || [])];
  const known = new Set(tombstones.map((t) => `${t.table}:${t.id}`));
  const add = (table, id) => {
    const key = `${table}:${id}`;
    if (known.has(key)) return;
    known.add(key);
    tombstones.push({ table, id, at: ts });
  };
  for (const e of original.exercises) {
    for (const x of e.sets) if (!keptSets.has(x.id)) add("workout_set", x.id);
    if (!keptWe.has(e.id)) add("workout_exercise", e.id);
  }
  const minutes = Number.isFinite(edited.durationMin) ? Math.round(edited.durationMin) : original.durationMin;
  const { editOf, ...rest } = edited;
  void editOf;
  return {
    ...rest,
    exercises,
    status: "done",
    startedAt: original.startedAt,
    finishedAt: original.finishedAt,
    updatedAt: ts,
    durationMin: minutes === null || minutes === undefined ? null : Math.min(1440, Math.max(1, minutes)),
    tombstones,
    exported: false,
  };
}

/**
 * Einheit vom PC (Zeilen der Exportdatei) als Handy-Training zum Bearbeiten (1.17.0). IDs bleiben,
 * damit der PC beim Abgleich die Einheit ersetzt; alle übrigen Spalten (z. B. Cardio-Messwerte)
 * stehen in `extra` und gehen unverändert mit zurück.
 */
export function workoutFromPc(w, wexRows, setsByWex) {
  return {
    id: w.id,
    date: w.date,
    startTime: w.start_time ?? null,
    title: w.title,
    planDayId: w.plan_day_id ?? null,
    gymId: w.gym_id ?? null,
    perceivedExertion: w.perceived_exertion ?? null,
    notes: w.notes ?? null,
    status: "done",
    startedAt: w.started_at ?? w.created_at,
    finishedAt: w.finished_at ?? w.updated_at,
    durationMin: w.duration_min ?? null,
    createdAt: w.created_at,
    updatedAt: w.updated_at,
    exported: true,
    fromPc: true,
    competition: competitionFromRow(w),
    extra: { ...w },
    exercises: [...wexRows]
      .sort(byPosition)
      .map((we) => ({
        id: we.id,
        exerciseId: we.exercise_id,
        notes: we.notes ?? null,
        settings: settingsFromRow(we),
        restSeconds: we.rest_seconds ?? null,
        // Timing der Übung (PC Schema 112, 1.289.0)
        timing: we.timing ?? null,
        // Gerät der Übung (PC Schema 72, 1.96.0): Cardio nach dessen Muskelgruppen in der Körperkarte
        machineId: we.machine_id ?? null,
        profiles: null,
        extra: { ...we },
        sets: [...(setsByWex.get(we.id) ?? [])].sort(byPosition).map((s) => ({
          id: s.id,
          reps: s.reps ?? null,
          weightKg: s.weight_kg ?? null,
          durationSeconds: s.duration_seconds ?? null,
          distanceM: s.distance_m ?? null,
          rpe: s.rpe ?? null,
          isWarmup: !!s.is_warmup,
          isUnilateral: !!s.is_unilateral,
          side: s.side ?? null,
          // Wiederholungen je Seite (PC Schema 116, 1.324.0)
          repsRight: s.reps_right ?? null,
          repsLeft: s.reps_left ?? null,
          isDone: true,
          isFailure: !!s.is_failure,
          doneAt: s.done_at ?? null,
          // Restpause-/Drop-Satz (PC Schema 112, 1.289.0)
          parts: s.parts ?? null,
          notes: s.notes ?? null,
          rp: profilesFromRow(s),
          extra: { ...s },
        })),
      })),
  };
}

/**
 * Handy-Kopie einer Einheit mit dem Stand vom PC zusammenführen (1.400.2, Befund des Nutzers 31.12.2026: Liste 5 Übungen,
 * geöffnete Einheit 4). Gleiche Regeln wie der Abgleich am PC (`import.rs`), je Zeile:
 *   - gleiche Kennung: der neuere Stand (`updated_at`) gilt, bei Gleichstand der vom Handy;
 *   - nur am PC vorhanden: kommt dazu, außer sie wurde am Handy danach entfernt (Löschvermerk);
 *   - nur am Handy vorhanden: bleibt, außer der PC hat sie danach gelöscht (`gone` = Kennung → Zeitpunkt).
 * Liefert dieselbe Einheit (gleiches Objekt), wenn sich nichts ändert. `exported` und `updatedAt` bleiben.
 */
export function mergePcWorkout(own, w, wexRows, setsByWex, gone = new Map()) {
  const at = (iso) => {
    const v = iso ? Date.parse(iso) : NaN;
    return Number.isNaN(v) ? -Infinity : v;
  };
  const mine = at(own.updatedAt);
  const removed = new Map((own.tombstones ?? []).map((t) => [`${t.table}:${t.id}`, at(t.at)]));
  const removedHere = (table, row) => removed.has(`${table}:${row.id}`) && removed.get(`${table}:${row.id}`) >= at(row.updated_at);
  const goneThere = (table, id) => gone.has(`${table}:${id}`) && at(gone.get(`${table}:${id}`)) >= mine;
  const pc = workoutFromPc(w, wexRows, setsByWex);
  const pcFirst = at(w.updated_at) > mine;

  // `pcList` in der Reihenfolge des PCs, `ownList` in der des Handys; `both` führt gleiche Kennungen zusammen
  const join = (table, ownList, pcList, both) => {
    const pcById = new Map(pcList.map((x) => [x.id, x]));
    const ownById = new Map(ownList.map((x) => [x.id, x]));
    const fromPc = pcList.filter((x) => ownById.has(x.id) || !removedHere(table, x.extra));
    const fromOwn = ownList.filter((x) => pcById.has(x.id) || !goneThere(table, x.id));
    const [base, more] = pcFirst ? [fromPc, fromOwn] : [fromOwn, fromPc];
    const out = [...base];
    const seen = new Set(base.map((x) => x.id));
    more.forEach((x, i) => {
      if (!seen.has(x.id)) out.splice(Math.min(i, out.length), 0, x);
    });
    return out.map((x) => (ownById.has(x.id) && pcById.has(x.id) ? both(ownById.get(x.id), pcById.get(x.id)) : x));
  };
  const newer = (o, p) => (at(p.extra?.updated_at) > mine ? p : o);
  const exercises = join("workout_exercise", own.exercises, pc.exercises, (o, p) => ({
    ...newer(o, p),
    sets: join("workout_set", o.sets, p.sets, newer),
  }));
  const head = pcFirst ? { ...own, ...pc, exported: own.exported, fromPc: own.fromPc, updatedAt: own.updatedAt } : own;
  if (pcFirst && own.fromPc === undefined) delete head.fromPc;
  const next = { ...head, exercises };
  return JSON.stringify(next) === JSON.stringify(own) ? own : next;
}

/** Alle Einheiten vom Handy mit dem PC-Stand zusammenführen; `skip` = Einheit, die gerade bearbeitet wird. */
export function mergePcWorkouts(workouts, pc, skip = null) {
  const own = new Set((workouts ?? []).map((w) => w.id));
  const rows = new Map((pc?.workout ?? []).filter((r) => own.has(r.id) && r.id !== skip && (r.status ?? "done") === "done").map((r) => [r.id, r]));
  if (!rows.size) return workouts;
  const group = (list, key, has) => {
    const m = new Map();
    for (const r of list ?? []) if (has(r[key])) m.has(r[key]) ? m.get(r[key]).push(r) : m.set(r[key], [r]);
    return m;
  };
  const wex = group(pc.workout_exercise, "workout_id", (id) => rows.has(id));
  const wexIds = new Set([...wex.values()].flat().map((r) => r.id));
  const sets = group(pc.workout_set, "workout_exercise_id", (id) => wexIds.has(id));
  const gone = new Map((pc.deleted_record ?? []).map((d) => [`${d.table_name}:${d.record_id}`, d.deleted_at]));
  let changed = false;
  const out = workouts.map((w) => {
    if (w.status !== "done" || !rows.has(w.id)) return w;
    const next = mergePcWorkout(w, rows.get(w.id), wex.get(w.id) ?? [], sets, gone);
    if (next !== w) changed = true;
    return next;
  });
  return changed ? out : workouts;
}

/** Übungen, die der PC noch hat, am Handy aber aus der Einheit entfernt wurden: [Übung in Handy-Form]. */
export function removedHereExercises(own, w, wexRows, setsByWex) {
  const have = new Set(own.exercises.map((e) => e.id));
  const removed = new Set((own.tombstones ?? []).filter((t) => t.table === "workout_exercise").map((t) => t.id));
  return workoutFromPc(w, wexRows, setsByWex).exercises.filter((e) => removed.has(e.id) && !have.has(e.id));
}

/** Entfernte Übung zurückholen: Löschvermerke der Übung und ihrer Sätze fallen weg, die Einheit gilt wieder als offen. */
export function restoreExercise(own, exercise, now = new Date()) {
  const back = new Set([exercise.id, ...exercise.sets.map((s) => s.id)]);
  const exercises = [...own.exercises];
  exercises.splice(Math.min(exercise.extra?.position ?? exercises.length, exercises.length), 0, exercise);
  return { ...own, exercises, tombstones: (own.tombstones ?? []).filter((t) => !back.has(t.id)), updatedAt: isoNow(now), exported: false };
}

/** Volumen der weiteren Blöcke eines Restpause-/Drop-Satzes (wie PC `setTiming.extraVolume`) */
export function partsExtraVolume(json, weightKg) {
  if (!json) return 0;
  try {
    const p = JSON.parse(json);
    let v = 0;
    for (let i = 1; i < (p.r?.length ?? 0); i++) v += (Number(p.r[i]) || 0) * (p.w?.[i] ?? weightKg ?? 0);
    return v;
  } catch {
    return 0;
  }
}

/** Volumen wie in der Desktop-App: Wdh. × kg der Arbeitssätze, „Fail“ mit 50 %. */
export function volumeKg(w) {
  let v = 0;
  for (const e of w.exercises) {
    for (const s of e.sets) {
      if (s.isWarmup || !s.reps || !s.weightKg) continue;
      v += s.isFailure ? (s.reps - 1) * s.weightKg + 0.5 * s.weightKg : s.reps * s.weightKg;
      // Restpause/Drop (1.289.0, wie PC): weitere Blöcke zählen mit
      v += partsExtraVolume(s.parts, s.weightKg);
    }
  }
  return v;
}

// ------------------------------------------------------------------ Rückgabedatei

const nn = (v) => (v === undefined || (typeof v === "number" && Number.isNaN(v)) ? null : v);
const txt = (v, max) => {
  if (v === null || v === undefined) return null;
  const t = [...String(v).trim()].slice(0, max).join("");
  return t === "" ? null : t;
};

/**
 * Tabellen, die erst ab einem bestimmten Schemastand der Desktop-App existieren (Migrationen ab 0039;
 * das Handy verlangt mindestens Schemastand 38). Die Rückgabedatei trägt den Schemastand der geladenen
 * PC-Exportdatei; enthält sie eine Tabelle, die es bei diesem Stand noch nicht gab, lehnt der PC den
 * Import ab („Tabelle … passt nicht zum Schemastand …“). Seit 1.153.0 meldet das Handy das vorher.
 * Neue Tabellen in späteren Migrationen hier ergänzen (Test in core.test.mjs vergleicht mit den Migrationen).
 */
export const TABLE_SINCE = {
  vendor_package: 42, vendor_package_item: 42, hrt_entry: 43, hrt_product: 44,
  exercise_muscle_focus: 45, machine_muscle_focus: 45, deleted_record: 47,
  lab_analyte: 49, lab_draw: 49, lab_result: 49, lifetime_record: 50, caffeine_intake: 51,
  heart_rate_day: 56, wearable_connection: 56, wearable_day: 56, wearable_exercise: 56, wearable_recovery: 56,
  wearable_sleep: 56, wearable_biosensing: 57, wearable_sleepwise: 57, glucose_reading: 58, wearable_raw: 61,
  weekly_report: 62, appointment: 63, goal: 63, meal_plan_entry: 64, gym: 65, gym_machine: 65,
  planned_meal: 74, planned_meal_item: 74, recipe_supplement: 75, todo_list: 79, local_secret: 94,
  cycle_day: 95, neat_activity: 101, spiro_test: 104, alcohol_intake: 105, gut_log: 107, recovery_session: 110,
  // nur am PC (Nutrition-Entwurf, 1.0.447), nie in einer Datei
  nutrition_draft_log: 125,
};

/** Fehlertext, wenn die PC-Daten am Handy zu alt für die zu sendenden Tabellen sind (sonst null). */
export function staleSchemaMessage(schemaVersion, tableNames) {
  const need = Math.max(0, ...tableNames.map((t) => TABLE_SINCE[t] ?? 0));
  if (!Number.isInteger(schemaVersion) || need <= schemaVersion) return null;
  return (
    `Die Daten vom PC auf diesem Handy sind zu alt (Schemastand ${schemaVersion}, nötig ist mindestens ${need}). ` +
    "Bitte am PC unter Import/Export „Für die Handy-App exportieren“, die Datei hier unter Import/Export → " +
    "„Daten vom PC“ laden und danach erneut senden. Deine Einträge vom Handy bleiben dabei erhalten."
  );
}

/**
 * Baut eine Teil-Exportdatei mit den abgeschlossenen Trainings vom Handy.
 * Enthält alle Einträge, auf die die Trainings verweisen (Übungen, Maschinen,
 * Sportarten, Planttage), damit die Desktop-App sie vollständig prüfen kann.
 * Am PC mit „Abgleichen (zweites Gerät)“ importieren.
 */
export function buildReturnFile(catalog, localExercises, workouts, now = new Date(), extraTables = {}) {
  const done = workouts.filter((w) => w.status === "done");
  const exById = new Map(allExercises(catalog, localExercises).map((e) => [e.id, e]));
  const machineById = new Map(catalog.machines.map((m) => [m.id, m]));
  const sportById = new Map(catalog.sports.map((s) => [s.id, s]));
  const dayById = new Map();
  const planById = new Map();
  for (const p of catalog.plans) {
    planById.set(p.row.id, p.row);
    for (const d of p.days) dayById.set(d.row.id, d.row);
  }

  const out = {
    machine: new Map(),
    sport: new Map(),
    exercise: new Map(),
    training_plan: new Map(),
    training_plan_day: new Map(),
    workout: [],
    workout_exercise: [],
    workout_set: [],
    /** Löschvermerke aus bearbeiteten Trainings (entfernte Übungen und Sätze) */
    deleted_record: [],
  };

  for (const w of done) {
    let planDayId = w.planDayId;
    if (planDayId && dayById.has(planDayId)) {
      const day = dayById.get(planDayId);
      out.training_plan_day.set(day.id, day);
      if (planById.has(day.plan_id)) out.training_plan.set(day.plan_id, planById.get(day.plan_id));
      else planDayId = null;
    } else planDayId = null;

    out.workout.push({
      ...(w.extra ?? {}),
      id: w.id,
      date: w.date,
      start_time: w.startTime,
      duration_min: w.durationMin,
      title: txt(w.title, 80) ?? "Training",
      plan_day_id: planDayId,
      gym_id: w.gymId ?? null,
      perceived_exertion: nn(w.perceivedExertion),
      notes: txt(w.notes, 2000),
      created_at: w.createdAt,
      updated_at: w.updatedAt,
      status: "done",
      started_at: w.startedAt,
      finished_at: w.finishedAt,
      ...competitionColumns(w.competition ?? null),
    });

    w.exercises.forEach((we, wi) => {
      const ex = exById.get(we.exerciseId);
      if (!ex) throw new Error(`Übung fehlt (${we.exerciseId}). Bitte neue Daten vom PC laden.`);
      out.exercise.set(ex.id, ex);
      if (ex.machine_id && machineById.has(ex.machine_id)) out.machine.set(ex.machine_id, machineById.get(ex.machine_id));
      if (we.machineId && machineById.has(we.machineId)) out.machine.set(we.machineId, machineById.get(we.machineId));
      if (ex.sport_id && sportById.has(ex.sport_id)) out.sport.set(ex.sport_id, sportById.get(ex.sport_id));
      const st = we.settings || {};
      out.workout_exercise.push({
        ...(we.extra ?? {}),
        id: we.id,
        workout_id: w.id,
        exercise_id: ex.id,
        position: wi,
        notes: txt(we.notes, 500),
        created_at: w.createdAt,
        updated_at: w.updatedAt,
        seat_height: txt(st.seatHeight, 40),
        seat_depth: txt(st.seatDepth, 40),
        chest_pad_height: txt(st.chestPadHeight, 40),
        chest_pad_angle: txt(st.chestPadAngle, 40),
        grip_width: txt(st.gripWidth, 40),
        backrest: txt(st.backrest, 40),
        footrest: txt(st.footrest, 40),
        rest_seconds: nn(we.restSeconds),
        grip_position: st.gripPosition || null,
        footrest_angle: txt(st.footrestAngle, 40),
        pivot_axis_1: txt(st.pivotAxis1, 40),
        pivot_axis_2: txt(st.pivotAxis2, 40),
        band_count: txt(st.bandCount, 40),
        band_resistance: txt(st.bandResistance, 40),
        machine_id: we.machineId ?? null,
        timing: we.timing ?? null,
      });
      we.sets.forEach((s, si) => {
        const total = profileTotal(s.rp);
        const rpCols = Object.fromEntries(PROFILES.map((p) => [p.col, filled(s.rp?.[p.key]) ? s.rp[p.key] : null]));
        out.workout_set.push({
          ...(s.extra ?? {}),
          id: s.id,
          workout_exercise_id: we.id,
          position: si,
          reps: nn(s.reps),
          weight_kg: total !== null ? total : nn(s.weightKg),
          duration_seconds: nn(s.durationSeconds),
          distance_m: nn(s.distanceM),
          rpe: nn(s.rpe),
          is_warmup: s.isWarmup ? 1 : 0,
          notes: txt(s.notes, 200),
          created_at: w.createdAt,
          updated_at: w.updatedAt,
          is_unilateral: s.isUnilateral ? 1 : 0,
          // Seite (PC Schema 115, Mobility)
          side: s.side ?? null,
          // Wiederholungen je Seite bei unilateralen Sätzen (PC Schema 116); ältere PC-Stände kennen die Spalten nicht (fit)
          reps_right: s.isUnilateral ? nn(s.repsRight ?? null) : null,
          reps_left: s.isUnilateral ? nn(s.repsLeft ?? null) : null,
          is_done: s.isDone ? 1 : 0,
          is_failure: s.isFailure ? 1 : 0,
          // Zeitpunkt des Abhakens (PC Schema 82); ältere PC-Stände kennen die Spalte nicht (fit)
          done_at: s.isDone ? (s.doneAt ?? null) : null,
          parts: s.parts ?? null,
          ...rpCols,
        });
      });
    });
    for (const t of w.tombstones || []) {
      out.deleted_record.push({
        id: `${t.table}:${t.id}`,
        table_name: t.table,
        record_id: t.id,
        deleted_at: t.at,
      });
    }
  }

  // Nur Spalten, die die Desktop-App beim Export kannte (passend zum Schemastand)
  const fit = (table, row) => {
    const cols = catalog.columns[table];
    if (!cols) return row;
    return Object.fromEntries(Object.entries(row).filter(([k]) => cols.includes(k)));
  };

  const tables = {};
  for (const [name, val] of Object.entries(out)) {
    const list = Array.isArray(val) ? val : [...val.values()];
    if (list.length) tables[name] = list.map((r) => fit(name, r));
  }
  // Ernährung vom Handy (Lebensmittel, Strichcodes, Mahlzeiten, Rezepte; siehe nutrition.js)
  for (const [name, list] of Object.entries(extraTables)) {
    if (list.length) tables[name] = [...(tables[name] ?? []), ...list.map((r) => fit(name, r))];
  }
  // Verweise weiterer Tabellen (z. B. Ziel mit Übung, 1.187.1): Übung samt Maschine und Sportart mitsenden, sonst
  // meldet die Desktop-App „verweist auf einen Eintrag, der in der Datei fehlt“ (sie prüft die Datei für sich allein)
  const addRef = (name, id, byId) => {
    if (!id || !byId.has(id)) return;
    const list = (tables[name] ??= []);
    if (!list.some((r) => r.id === id)) list.push(fit(name, byId.get(id)));
  };
  for (const [name, list] of Object.entries(tables)) {
    if (name === "deleted_record") continue;
    for (const r of list) {
      const ex = r.exercise_id ? exById.get(r.exercise_id) : null;
      if (ex) {
        addRef("exercise", ex.id, exById);
        addRef("machine", ex.machine_id, machineById);
        addRef("sport", ex.sport_id, sportById);
      }
      if (name !== "exercise") {
        addRef("machine", r.machine_id, machineById);
        addRef("sport", r.sport_id, sportById);
      }
    }
  }
  if (!Object.keys(tables).length) throw new Error("Es gibt nichts zu senden.");
  const stale = staleSchemaMessage(catalog.schemaVersion, Object.keys(tables));
  if (stale) throw new Error(stale);

  return {
    format: FORMAT_NAME,
    formatVersion: FORMAT_VERSION,
    schemaVersion: catalog.schemaVersion,
    appVersion: catalog.appVersion ?? "mobil",
    exportedAt: now.toISOString(),
    source: `Jumyō Stark Prinzip Mobil ${MOBILE_VERSION}`,
    tables,
  };
}

/**
 * Dateiname der Rückgabedatei (1.2.4): Trainings „JSP OS Smartphone-Training 2026-11-12 1810.json“,
 * Ernährung „JSP OS Lebensmittel 2026-11-12 1810.json“.
 */
export function returnFileName(now = new Date(), kind = "training") {
  // 1.342.0: eine Datei mit allem („Handy-Daten“); die getrennten Namen bleiben für alte Abläufe
  const label = kind === "all" ? "Handy-Daten" : kind === "food" ? "Lebensmittel" : kind === "body" ? "Körperwerte" : "Smartphone-Training";
  return `JSP OS ${label} ${localDate(now)} ${localTime(now).replace(":", "")}.json`;
}

/**
 * Zeilen gleicher Tabelle und gleicher ID zusammenführen (1.342.0, eine Datei mit allem): Ein Eintrag
 * kann aus mehreren Teilen kommen (z. B. ein Plan aus den Trainings und aus den Änderungen am Handy);
 * der spätere Teil gewinnt, Felder werden ergänzt. `settings` hat als Schlüssel `key`.
 */
export function dedupeTables(tables) {
  const out = {};
  for (const [name, rows] of Object.entries(tables)) {
    const byKey = new Map();
    const loose = [];
    for (const r of rows) {
      const k = name === "settings" ? r.key : r.id;
      if (k === undefined || k === null) loose.push(r);
      else byKey.set(k, { ...(byKey.get(k) ?? {}), ...r });
    }
    out[name] = [...byKey.values(), ...loose];
  }
  return out;
}

/** Beim Laden neuer Daten: Handy-Übungen behalten, die noch von offenen Trainings gebraucht werden. */
export function keepLocalExercises(catalog, localExercises, workouts) {
  const inCatalog = new Set(catalog.exercises.map((e) => e.id));
  const needed = new Set();
  for (const w of workouts) for (const e of w.exercises) needed.add(e.exerciseId);
  return localExercises.filter((e) => !inCatalog.has(e.id) && needed.has(e.id));
}
