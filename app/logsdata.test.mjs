// Tests für logsdata.js (Schlaf und Regeneration am Handy) – node --test logsdata.test.mjs
import * as D from "./pcdomain.js";
import test from "node:test";
import assert from "node:assert/strict";
import * as P from "./pcdb.js";
import * as L from "./logsdata.js";
import * as O from "./pcoverview.js";

const ts = "2026-11-01T08:00:00.000Z";
const rows = (t) => (name) => t[name] ?? [];

function catalog() {
  const t = {
    sleep_log: [{ id: "s-pc", date: "2026-11-10", bed_time: "23:00", wake_time: "07:00", awake_min: 20, quality: 7, created_at: ts, updated_at: ts }],
    sleep_nap: [{ id: "n-pc", date: "2026-11-10", start_time: "13:00", end_time: "13:20", created_at: ts, updated_at: ts }],
    recovery_log: [{ id: "r-pc", date: "2026-11-10", readiness: 7, created_at: ts, updated_at: ts }],
    settings: [{ key: "measurement_methods", value: '{"sleep":["Ring"],"vital":["Polar360"]}', updated_at: ts }],
  };
  return { pc: P.pcFromRows(rows(t)), nutrition: { foods: [] }, exercises: [], sports: [], body: { measurements: [] } };
}

let n = 0;
const uuid = () => `00000000-0000-7000-8000-${String(++n).padStart(12, "0")}`;
const now = new Date("2026-11-12T07:30:00.000Z");
const db = (cat, local) => P.makeDb(cat, { logs: L.phoneLogs(local) });

const night = (over = {}) => ({
  id: null,
  date: "2026-11-12",
  bedTime: "23:30",
  wakeTime: "7:15",
  sleepLatencyMin: "10",
  awakeMin: "15",
  awakenings: "2",
  quality: "8",
  notes: " ",
  efficiencyPct: "92 %",
  lightMin: "4:00",
  deepMin: "80",
  remMin: "1 h 30",
  method: "Ring",
  ...over,
});

test("Nacht: Prüfregeln wie sleep.rs", () => {
  const cat = catalog();
  const local = L.emptyLogsLocal();
  let r = L.saveSleep(db(cat, local), local, night({ bedTime: "07:15" }), { uuid, now });
  assert.match(r.errors.wakeTime, /nicht gleich/);
  r = L.saveSleep(db(cat, local), local, night({ sleepLatencyMin: "300", awakeMin: "200" }), { uuid, now });
  assert.match(r.errors.awakeMin, /länger als die Zeit im Bett/);
  r = L.saveSleep(db(cat, local), local, night({ quality: "11", lightMin: "x" }), { uuid, now });
  assert.match(r.errors.quality, /zwischen 1 und 10/);
  assert.match(r.errors.lightMin, /Minuten/);
  r = L.saveSleep(db(cat, local), local, night({ date: "2026-11-10" }), { uuid, now });
  assert.match(r.errors.date, /bereits einen Eintrag/);
  r = L.saveSleep(db(cat, local), local, night({ lightMin: "400", deepMin: "100", remMin: "50" }), { uuid, now });
  assert.match(r.errors.lightMin, /Schlafphasen/);
});

test("Nacht speichern, ändern (PC-Eintrag) und löschen mit Löschvermerk", () => {
  const cat = catalog();
  const local = L.emptyLogsLocal();
  const r = L.saveSleep(db(cat, local), local, night(), { uuid, now });
  assert.equal(r.row.wake_time, "07:15");
  assert.deepEqual([r.row.efficiency_pct, r.row.light_min, r.row.deep_min, r.row.rem_min, r.row.notes], [92, 240, 80, 90, null]);
  const s = O.sleepLog(r.row);
  assert.equal(s.timeInBedMin, 465);
  assert.equal(s.sleepMin, 440);
  // Eintrag vom PC bearbeiten: gleiche ID, created_at bleibt
  const e = L.saveSleep(db(cat, local), local, { ...night({ date: "2026-11-10", quality: "9" }), id: "s-pc" }, { uuid, now });
  assert.equal(e.row.id, "s-pc");
  assert.equal(e.row.created_at, ts);
  assert.equal(db(cat, local).sleep.find((x) => x.id === "s-pc").quality, 9);
  // Löschen: Eintrag vom PC → Löschvermerk, ausgeblendet; eigener ungesendeter → einfach weg
  L.removeEntry(cat, local, "sleep", "s-pc", now);
  L.removeEntry(cat, local, "sleep", r.row.id, now);
  assert.deepEqual(db(cat, local).sleep, []);
  const t = L.logTables(local);
  assert.equal(t.sleep_log, undefined);
  assert.deepEqual(t.deleted_record, [{ id: "sleep_log:s-pc", table_name: "sleep_log", record_id: "s-pc", deleted_at: now.toISOString() }]);
  assert.equal(L.unsentLogs(local), 1);
});

test("Wachphasen über 90 s wie sleep.rs (Schema 96)", () => {
  const cat = catalog();
  const local = L.emptyLogsLocal();
  let r = L.saveSleep(db(cat, local), local, night({ awakeningsLong: "3" }), { uuid, now });
  assert.match(r.errors.awakeningsLong, /nicht mehr Wachphasen über 90 Sekunden/);
  r = L.saveSleep(db(cat, local), local, night({ awakeningsLong: "201", awakenings: "" }), { uuid, now });
  assert.match(r.errors.awakeningsLong, /zwischen 0 und 200/);
  r = L.saveSleep(db(cat, local), local, night({ awakeningsLong: "1" }), { uuid, now });
  assert.deepEqual([r.row.awakenings, r.row.awakenings_long], [2, 1]);
  assert.equal(O.sleepLog(r.row).awakeningsLong, 1);
  // Rückgabe an den PC: Feld nur, wenn gesetzt (ältere PCs kennen es nicht)
  let t = L.logTables(local);
  assert.equal(t.sleep_log[0].awakenings_long, 1);
  assert.deepEqual(Object.keys(t.sleep_log[0]), [...L.SLEEP_COLUMNS, "awakenings_long"]);
  // Entwurf ohne das Feld (ältere Aufrufer): der bisherige Wert bleibt
  const e = L.saveSleep(db(cat, local), local, { ...night({ quality: "6" }), id: r.row.id, awakeningsLong: undefined }, { uuid, now });
  assert.equal(e.row.awakenings_long, 1);
  // Leeren: Feld fällt aus der Rückgabe
  const c = L.saveSleep(db(cat, local), local, { ...night(), id: r.row.id, awakeningsLong: "" }, { uuid, now });
  assert.equal(c.row.awakenings_long, null);
  t = L.logTables(local);
  assert.deepEqual(Object.keys(t.sleep_log[0]), L.SLEEP_COLUMNS);
});

test("Herkunft der Wachphasen wie PC Schema 97", () => {
  const cat = catalog();
  // Nacht vom PC mit Polars Zählung
  cat.pc.sleep_log = [
    { id: "s-polar", date: "2026-11-11", bed_time: "23:00", wake_time: "07:00", awakenings: 23, awakenings_long: 6, awakenings_origin: "polar", awakenings_long_origin: "hypnogram", created_at: ts, updated_at: ts },
  ];
  const local = L.emptyLogsLocal();
  const base = { ...night({ date: "2026-11-11", awakenings: "23", awakeningsLong: "6" }), id: "s-polar" };
  // Andere Angabe geändert: Herkunft bleibt
  let r = L.saveSleep(db(cat, local), local, { ...base, quality: "6" }, { uuid, now });
  assert.deepEqual([r.row.awakenings_origin, r.row.awakenings_long_origin], ["polar", "hypnogram"]);
  let t = L.logTables(local);
  assert.deepEqual([t.sleep_log[0].awakenings_origin, t.sleep_log[0].awakenings_long_origin], ["polar", "hypnogram"]);
  // Wert selbst geändert: eigene Angabe (Herkunft leer, nicht mitgeschickt)
  r = L.saveSleep(db(cat, local), local, { ...base, awakeningsLong: "5" }, { uuid, now });
  assert.deepEqual([r.row.awakenings_origin, r.row.awakenings_long_origin], ["polar", null]);
  t = L.logTables(local);
  assert.equal("awakenings_long_origin" in t.sleep_log[0], false);
  // Neue Nacht: keine Herkunft
  r = L.saveSleep(db(cat, local), local, night(), { uuid, now });
  assert.deepEqual([r.row.awakenings_origin, r.row.awakenings_long_origin], [null, null]);
});

test("Nap und Einschätzung wie nap.rs und recovery.rs", () => {
  const cat = catalog();
  const local = L.emptyLogsLocal();
  let r = L.saveNap(db(cat, local), local, { id: null, date: "2026-11-12", startTime: "12:00", endTime: "19:00", notes: "" }, { uuid, now });
  assert.match(r.errors.endTime, /höchstens 6 Stunden/);
  r = L.saveNap(db(cat, local), local, { id: null, date: "2026-11-12", startTime: "13:00", endTime: "13:25", notes: "Powernap" }, { uuid, now });
  assert.equal(O.sleepNap(r.row).durationMin, 25);
  r = L.saveRecovery(db(cat, local), local, { id: null, date: "2026-11-12", readiness: "", fatigue: "", soreness: "", stress: "", notes: "" }, { uuid, now });
  assert.match(r.errors.readiness, /mindestens eine/);
  r = L.saveRecovery(db(cat, local), local, { id: null, date: "2026-11-10", readiness: "5", fatigue: "", soreness: "", stress: "", notes: "" }, { uuid, now });
  assert.match(r.errors.date, /bereits einen Eintrag/);
  r = L.saveRecovery(db(cat, local), local, { id: null, date: "2026-11-12", readiness: "8", fatigue: "0", soreness: "11", stress: "", notes: "" }, { uuid, now });
  assert.match(r.errors.soreness, /zwischen 0 und 10/);
  r = L.saveRecovery(db(cat, local), local, { id: null, date: "2026-11-12", readiness: "8", fatigue: "0", soreness: "3", stress: "", notes: "" }, { uuid, now });
  assert.deepEqual([r.row.readiness, r.row.fatigue, r.row.soreness, r.row.stress], [8, 0, 3, null]);
  const t = L.logTables(local);
  assert.deepEqual(Object.keys(t).sort(), ["recovery_log", "sleep_nap"]);
  assert.deepEqual(Object.keys(t.sleep_nap[0]), L.NAP_COLUMNS);
  assert.deepEqual(Object.keys(t.recovery_log[0]), L.RECOVERY_COLUMNS);
  assert.deepEqual(L.methodsOf(db(cat, local), "sleep"), ["Ring"]);
});

test("Muskelkater je Region wie recovery.rs (Schema 89)", () => {
  const cat = catalog();
  const local = L.emptyLogsLocal();
  const base = { id: null, date: "2026-11-12", readiness: "", fatigue: "", soreness: "", stress: "", notes: "" };
  let r = L.saveRecovery(db(cat, local), local, { ...base, regions: [{ region: "quads", value: 6, kind: "doms", side: null }] }, { uuid, now });
  assert.match(r.errors.soreness, /Gesamtwert/);
  r = L.saveRecovery(db(cat, local), local, { ...base, soreness: "6", regions: [{ region: "knie", value: 6, kind: "doms", side: null }] }, { uuid, now });
  assert.match(r.errors.sorenessRegions, /Unbekannte Muskelregion/);
  r = L.saveRecovery(db(cat, local), local, { ...base, soreness: "6", regions: [{ region: "quads", value: 11, kind: "doms", side: null }] }, { uuid, now });
  assert.match(r.errors.sorenessRegions, /zwischen 1 und 10/);
  r = L.saveRecovery(db(cat, local), local, { ...base, soreness: "6", regions: [{ region: "quads", value: 6, kind: "doms", side: "oben" }] }, { uuid, now });
  assert.match(r.errors.sorenessRegions, /links oder rechts/);
  r = L.saveRecovery(
    db(cat, local),
    local,
    { ...base, soreness: "7", regions: [{ region: "calves", value: 3, kind: "strain", side: "left" }, { region: "chest", value: 7, kind: "doms", side: null }] },
    { uuid, now },
  );
  assert.equal(r.row.soreness_regions, '[{"region":"chest","value":7,"kind":"doms","side":null},{"region":"calves","value":3,"kind":"strain","side":"left"}]');
  // ohne Regionen kein Feld in der Rückgabe (ältere PCs kennen es nicht)
  L.saveRecovery(db(cat, local), local, { ...base, date: "2026-11-13", readiness: "6" }, { uuid, now });
  const t = L.logTables(local).recovery_log;
  const withR = t.find((x) => x.date === "2026-11-12");
  const without = t.find((x) => x.date === "2026-11-13");
  assert.deepEqual(Object.keys(withR), [...L.RECOVERY_COLUMNS, "soreness_regions"]);
  assert.deepEqual(Object.keys(without), L.RECOVERY_COLUMNS);
  assert.equal(D.soreness.parseRegions(withR.soreness_regions).length, 2);
});

test("Senden, neuer Export vom PC: Übertragenes entfällt", () => {
  const cat = catalog();
  const local = L.emptyLogsLocal();
  const r = L.saveRecovery(db(cat, local), local, { id: null, date: "2026-11-12", readiness: "8", fatigue: "", soreness: "", stress: "", notes: "" }, { uuid, now });
  L.removeEntry(cat, local, "naps", "n-pc", now);
  L.markLogsSent(local);
  assert.equal(L.unsentLogs(local), 0);
  assert.equal(Object.keys(L.logTables(local, { all: true })).length, 2);
  // PC hat den Tag übernommen (am PC unter anderer ID, natürlicher Schlüssel Datum) und den Nap gelöscht
  const later = catalog();
  later.pc.recovery_log.push({ ...r.row, id: "r-pc2", updated_at: r.row.updated_at });
  later.pc.sleep_nap = [];
  L.pruneLogs(later, local);
  assert.deepEqual(local.recovery, {});
  assert.deepEqual(local.deleted, {});
});

test("Griffkraft (Quick Fill 1.56.0): speichern mit Profil, Tag vom PC ersetzen, senden", () => {
  const cat = catalog();
  cat.pc.profile = [{ id: 1, name: "P", height_cm: 182, birth_year: 1985, birth_date: "1985-12-01", sex: "male", updated_at: ts }];
  cat.pc.grip_strength_measurement = [
    { id: "g-pc", date: "2026-11-01", time: null, left_kg: 48, right_kg: 52, dominant_hand: "right", sex: "male", age_years: 40, height_cm: 182, notes: null, created_at: ts, updated_at: ts, method: "Jamar" },
  ];
  const local = L.emptyLogsLocal();
  let r = L.saveGrip(db(cat, local), local, { date: "2026-11-12", leftKg: 50.04, rightKg: 0.5 }, { uuid, now });
  assert.match(r.errors.rightKg, /zwischen 1 und 150/);
  r = L.saveGrip(db(cat, local), local, { date: "2026-11-12", leftKg: 50.04, rightKg: 54 }, { uuid, now });
  assert.equal(r.row.left_kg, 50);
  assert.equal(r.row.age_years, 40); // Geburtstag im Dezember noch nicht erreicht
  assert.deepEqual([r.row.sex, r.row.height_cm, r.row.dominant_hand, r.row.method], ["male", 182, "right", "Jamar"]);
  const d = db(cat, local);
  assert.deepEqual(d.grip.map((g) => g.date).sort(), ["2026-11-01", "2026-11-12"]);
  // gleicher Tag wie am PC: gleiche ID, PC-Zeile ausgeblendet
  r = L.saveGrip(db(cat, local), local, { date: "2026-11-01", leftKg: 49, rightKg: 53 }, { uuid, now });
  assert.equal(r.row.id, "g-pc");
  assert.equal(db(cat, local).grip.filter((g) => g.date === "2026-11-01").length, 1);
  const t = L.logTables(local);
  assert.deepEqual(Object.keys(t.grip_strength_measurement[0]), L.GRIP_COLUMNS);
  assert.equal(L.unsentLogs(local), 2);
  // nach dem Senden und neuem Export vom PC (anderer ID, gleiches Datum) aufgeräumt
  L.markLogsSent(local);
  const later = catalog();
  later.pc.grip_strength_measurement = Object.values(local.grip).map((e) => ({ ...e.row, id: e.row.id === "g-pc" ? "g-pc" : "g-pc2" }));
  L.pruneLogs(later, local);
  assert.deepEqual(local.grip, {});
});

test("Griffkraft ohne Profil bzw. Geschlecht nicht speichern", () => {
  const cat = catalog();
  const local = L.emptyLogsLocal();
  let r = L.saveGrip(db(cat, local), local, { date: "2026-11-12", leftKg: 50, rightKg: 50 }, { uuid, now });
  assert.match(r.errors.date, /Profil/);
  cat.pc.profile = [{ id: 1, name: "P", height_cm: 182, birth_year: 1985, sex: null, updated_at: ts }];
  r = L.saveGrip(db(cat, local), local, { date: "2026-11-12", leftKg: 50, rightKg: 50 }, { uuid, now });
  assert.match(r.errors.date, /Geschlecht/);
  // alte Ablage ohne Griffkraft-Teil
  assert.deepEqual(L.logsState({ sleep: {}, naps: {}, recovery: {}, deleted: {} }).grip, {});
});

test("Griffkraft erfassen wie am PC (1.145.0): dominante Hand, Methode, Notiz, Geschlecht ohne Profilangabe", () => {
  const cat = catalog();
  cat.pc.profile = [{ id: 1, name: "P", height_cm: 182, birth_year: 1985, sex: null, updated_at: ts }];
  const local = L.emptyLogsLocal();
  let r = L.saveGrip(db(cat, local), local, { date: "2026-11-12", time: "09:30", leftKg: 50, rightKg: 52, dominantHand: "links" }, { uuid, now });
  assert.ok(r.errors.dominantHand);
  r = L.saveGrip(db(cat, local), local, { date: "2026-11-12", time: "09:30", leftKg: 50, rightKg: 52, dominantHand: "left", method: " E108H ", notes: "nach dem Frühstück", sex: "female" }, { uuid, now });
  assert.deepEqual([r.row.dominant_hand, r.row.method, r.row.notes, r.row.sex, r.row.time], ["left", "E108H", "nach dem Frühstück", "female", "09:30"]);
  // leere Angaben entfernen Methode und Notiz, ohne Angabe bleibt der bisherige Stand
  r = L.saveGrip(db(cat, local), local, { date: "2026-11-12", leftKg: 51, rightKg: 52, method: "", notes: "", sex: "female" }, { uuid, now });
  assert.deepEqual([r.row.dominant_hand, r.row.method, r.row.notes, r.row.time], ["left", null, null, "09:30"]);
  assert.equal(Object.keys(local.grip).length, 1);
});

test("Griffkraft: Messbedingung (1.171.0) speichern, behalten, prüfen", () => {
  const cat = catalog();
  cat.pc.profile = [{ id: 1, name: "P", height_cm: 182, birth_year: 1985, birth_date: "1985-12-01", sex: "male", updated_at: ts }];
  const local = L.emptyLogsLocal();
  let r = L.saveGrip(db(cat, local), local, { date: "2026-11-12", leftKg: 50, rightKg: 54, condition: "post_training" }, { uuid, now });
  assert.equal(r.row.condition, "post_training");
  r = L.saveGrip(db(cat, local), local, { date: "2026-11-12", leftKg: 51, rightKg: 54 }, { uuid, now });
  assert.equal(r.row.condition, "post_training", "ohne Angabe bleibt sie");
  r = L.saveGrip(db(cat, local), local, { date: "2026-11-12", leftKg: 51, rightKg: 54, condition: "" }, { uuid, now });
  assert.equal(r.row.condition, null);
  r = L.saveGrip(db(cat, local), local, { date: "2026-11-12", leftKg: 51, rightKg: 54, condition: "mittags" }, { uuid, now });
  assert.equal(r.errors.condition, "Unbekannte Messbedingung.");
});

test("Anwendung speichern (1.276.0): Zeile wie recovery_session, Rückgabedatei, Löschvermerk", () => {
  const local = L.emptyLogsLocal();
  const input = { id: null, date: "2026-12-10", category: "heat", kind: "finnish_sauna", startTime: "17:10", endTime: "18:05", durationSeconds: null, temperatureC: 90, rounds: 3, minutesPerRound: 12, cooldownKind: "ice_bath", cooldownSeconds: 180, feeling: 4, gymId: null, notes: null };
  let n = 0;
  const row = L.saveSession({ sessions: [] }, local, input, 3300, { uuid: () => `00000000-0000-7000-8000-${String(++n).padStart(12, "0")}`, now: new Date("2026-12-10T18:10:00Z") });
  assert.equal(row.duration_seconds, 3300);
  const t = L.logTables(local);
  assert.deepEqual(Object.keys(t.recovery_session[0]), L.SESSION_COLUMNS);
  assert.equal(L.unsentLogs(local), 1);
  // vom PC: Löschen hinterlässt einen Löschvermerk
  const cat = { pc: { recovery_session: [{ ...row }] } };
  L.markLogsSent(local);
  L.removeEntry(cat, local, "sessions", row.id, new Date("2026-12-10T19:00:00Z"));
  assert.equal(L.logTables(local).deleted_record[0].table_name, "recovery_session");
});

test("Powernap-Werte (1.359.0, PC-Schema 122): prüfen, speichern, nur gesetzt mitschicken", () => {
  const cat = catalog();
  const local = L.emptyLogsLocal();
  const base = { id: null, date: "2026-11-12", startTime: "13:00", endTime: "13:31", notes: "Powernap" };
  let r = L.saveNap(db(cat, local), local, { ...base, feel: 6 }, { uuid, now });
  assert.match(r.errors.feel, /zwischen 1 und 5/);
  r = L.saveNap(db(cat, local), local, { ...base, pnn50After: 120 }, { uuid, now });
  assert.match(r.errors.pnn50After, /zwischen 0 und 100/);
  r = L.saveNap(db(cat, local), local, { ...base, plannedMin: 30, feel: 4, rmssdBefore: 42.46, rmssdAfter: 51, pnn50Before: 18, pnn50After: 24, hrBefore: 62, hrAfter: null }, { uuid, now });
  assert.equal(r.row.rmssd_before, 42.5);
  assert.equal(r.row.feel, 4);
  assert.equal("hr_after" in r.row, false);
  const n = O.sleepNap(r.row);
  assert.deepEqual([n.plannedMin, n.feel, n.pnn50After, n.hrAfter], [30, 4, 24, null]);
  assert.equal(D.napAdvice.napHrvText(n), "RMSSD 43 → 51 ms · pNN50 18 → 24 %");
  // Ohne Werte bleibt die Zeile wie bisher (ältere PCs)
  L.saveNap(db(cat, local), local, { ...base, startTime: "15:00", endTime: "15:20" }, { uuid, now });
  const t = L.logTables(local);
  const withVals = t.sleep_nap.find((x) => x.start_time === "13:00");
  const plain = t.sleep_nap.find((x) => x.start_time === "15:00");
  assert.deepEqual(Object.keys(plain), L.NAP_COLUMNS);
  assert.deepEqual(
    Object.keys(withVals).filter((k) => !L.NAP_COLUMNS.includes(k)).sort(),
    ["feel", "hr_before", "planned_min", "pnn50_after", "pnn50_before", "rmssd_after", "rmssd_before"],
  );
});
