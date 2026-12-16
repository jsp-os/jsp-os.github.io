import { test } from "node:test";
import assert from "node:assert/strict";
import * as B from "./bodydata.js";

const id = B.builtinMetricId;
const metric = (n, name, unit, category, min, max, decimals = 1) => ({
  id: id(n), name, unit, category, min_value: min, max_value: max, decimals, position: n, archived: 0, description: null,
});
const catalog = () => ({
  columns: { body_measurement: ["id", "metric_id", "date", "value", "notes", "method", "time", "created_at", "updated_at"] },
  body: {
    metrics: [
      metric(1, "Körpergewicht", "kg", "weight", 20, 400),
      metric(2, "Körperfettanteil", "%", "composition", 2, 70),
      metric(14, "Blutdruck systolisch", "mmHg", "vital", 60, 260, 0),
      metric(16, "VO2max", "ml/kg/min", "fitness", 10, 95),
    ],
    measurements: [
      { id: "pc-1", metric_id: id(1), date: "2026-11-10", value: 82.4, notes: null, method: null, time: null, created_at: "2026-11-10T07:00:00.000Z", updated_at: "2026-11-10T07:00:00.000Z" },
      { id: "pc-2", metric_id: id(1), date: "2026-11-11", value: 82.0, notes: null, method: "Waage", time: null, created_at: "2026-11-11T07:00:00.000Z", updated_at: "2026-11-11T07:00:00.000Z" },
    ],
  },
});
let n = 0;
const uuid = () => `new-${++n}`;
const now = new Date("2026-11-13T09:00:00");

test("Wert erfassen, gleichen Tag ersetzen, Grenzen prüfen", () => {
  const c = catalog();
  const local = B.emptyBodyLocal();
  const a = B.saveValue(c, local, { metricId: id(1), date: "2026-11-13", value: 81.66 }, { uuid, now });
  assert.equal(a.replaced, false);
  assert.equal(a.row.value, 81.7);
  // gleicher Tag wie ein PC-Wert: gleiche ID, ersetzt
  const b = B.saveValue(c, local, { metricId: id(1), date: "2026-11-11", value: 81.9, method: "Waage" }, { uuid, now });
  assert.equal(b.replaced, true);
  assert.equal(b.row.id, "pc-2");
  const list = B.allValues(c, local).get(id(1));
  assert.deepEqual(list.map((v) => [v.row.date, v.row.value]), [["2026-11-13", 81.7], ["2026-11-11", 81.9], ["2026-11-10", 82.4]]);
  const l = B.latestOf(c.body.metrics[0], list);
  assert.deepEqual(l, { value: 81.7, date: "2026-11-13", change: { delta: -0.2, since: "2026-11-11" } });
  assert.throws(() => B.saveValue(c, local, { metricId: id(14), date: "2026-11-13", value: 400 }, { uuid, now }), /erlaubt/);
  assert.throws(() => B.saveValue(c, local, { metricId: id(14), date: "2026-11-14", value: 120 }, { uuid, now }), /Zukunft/);
  assert.throws(() => B.saveValue(c, local, { metricId: id(14), date: "2026-11-13", value: null }, { uuid, now }), /Wert/);
  assert.throws(() => B.saveValue(c, local, { metricId: id(14), date: "2026-11-13", value: 120, time: "25:00" }, { uuid, now }), /Uhrzeit/);
  assert.equal(B.unsentBody(local), 2);
});

test("Rückgabedatei, gesendet markieren und nach neuem PC-Stand aufräumen", () => {
  const c = catalog();
  const local = B.emptyBodyLocal();
  B.saveValue(c, local, { metricId: id(14), date: "2026-11-13", value: 128, time: "07:30" }, { uuid, now });
  const t = B.bodyTables(c, local);
  assert.deepEqual(t.body_metric.map((m) => m.name), ["Blutdruck systolisch"]);
  assert.deepEqual(Object.keys(t.body_measurement[0]), ["id", "metric_id", "date", "value", "notes", "method", "time", "created_at", "updated_at"]);
  B.markBodySent(local);
  assert.equal(B.unsentBody(local), 0);
  assert.deepEqual(B.bodyTables(c, local), {});
  assert.equal(B.bodyTables(c, local, { all: true }).body_measurement.length, 1);
  // PC hat den Wert jetzt: Handy-Kopie entfällt
  const row = Object.values(local.entries)[0].row;
  c.body.measurements.push({ ...row });
  B.pruneBody(c, local);
  assert.deepEqual(local.entries, {});
});

test("Gruppierung wie am PC und Erklärungen", () => {
  const c = catalog();
  const s = B.metricSections(c.body.metrics, { categories: B.SUMMARY_CATEGORIES });
  assert.deepEqual(s.map((x) => x.label), ["Gewicht", "Körperzusammensetzung", "Vitalwerte", "Fitness & Longevity"]);
  assert.equal(s[1].groups[0].label, "Fett");
  assert.equal(s[2].groups[0].label, "Blutdruck");
  assert.match(B.metricHint(c.body.metrics[2]), /Oberer Blutdruckwert/);
  assert.match(B.metricHint(c.body.metrics[3]), /Sauerstoff/);
  assert.equal(B.metricHint(c.body.metrics[0]), null);
});

test("Tageserfassung: alle Werte prüfen, dann speichern", () => {
  const c = catalog();
  const local = B.emptyBodyLocal();
  const day = B.dayForm(c, local, "2026-11-11");
  assert.equal(day.values[id(1)], "82");
  assert.equal(day.methods.weight, "Waage");
  day.values[id(1)] = "81,8";
  day.values[id(2)] = "17,4";
  day.values[id(14)] = "999";
  // Blutdruck hat seit 1.258.0 eigene Messmethode, Uhrzeit und Messbedingung (Abschnitt „bp“)
  day.times.vital = "06:10";
  day.times.bp = "07:30";
  day.methods.bp = "Oberarm-Manschette";
  assert.equal(B.sectionKeyOf({ id: id(14), category: "vital" }), "bp");
  assert.equal(B.methodTopicOf("bp"), "bloodPressure");
  let r = B.saveDay(c, local, day, { uuid, now });
  assert.deepEqual(Object.keys(r.errors), [id(14)]);
  assert.equal(B.unsentBody(local), 0, "bei Fehlern wird nichts gespeichert");
  day.values[id(14)] = "128";
  r = B.saveDay(c, local, day, { uuid, now });
  assert.deepEqual([r.saved, r.removed, r.kept], [3, 0, 0]);
  const bp = Object.values(local.entries).find((e) => e.row.metric_id === id(14)).row;
  assert.equal(bp.time, "07:30");
  assert.equal(bp.method, "Oberarm-Manschette");
  assert.equal(Object.values(local.entries).find((e) => e.row.metric_id === id(1)).row.id, "pc-2");
  // unverändert speichern: nichts zu tun; Feld leeren: Handy-Wert weg, PC-Wert bleibt
  const again = B.dayForm(c, local, "2026-11-11");
  assert.deepEqual([B.saveDay(c, local, again, { uuid, now }).saved], [0]);
  again.values[id(2)] = "";
  r = B.saveDay(c, local, again, { uuid, now });
  assert.deepEqual([r.saved, r.removed], [0, 1]);
  const pcOnly = B.dayForm(c, B.emptyBodyLocal(), "2026-11-10");
  pcOnly.values[id(1)] = "";
  // seit 1.193.0: ein geleerter PC-Wert wird gelöscht (Löschvermerk) statt behalten
  assert.equal(B.saveDay(c, B.emptyBodyLocal(), pcOnly, { uuid, now }).removed, 1);
  assert.match(B.saveDay(c, local, { date: "2026-11-20", values: {} }, { uuid, now }).errors.date, /Zukunft/);
});

test("Messbedingung (1.171.0, wie PC Schema 83): speichern, behalten, leeren, in der Rückgabedatei", () => {
  const c = catalog();
  c.columns.body_measurement.push("condition");
  c.body.measurements[1].condition = "waking";
  const local = B.emptyBodyLocal();
  // Einzelwert ohne Angabe behält die Bedingung des PC-Werts
  const a = B.saveValue(c, local, { metricId: id(1), date: "2026-11-11", value: 81.9 }, { uuid, now });
  assert.equal(a.row.condition, "waking");
  const b = B.saveValue(c, local, { metricId: id(1), date: "2026-11-11", value: 81.9, condition: "" }, { uuid, now });
  assert.equal(b.row.condition, null);
  assert.throws(() => B.saveValue(c, local, { metricId: id(1), date: "2026-11-11", value: 81.9, condition: "mittags" }, { uuid, now }), /Messbedingung/);
  // Tageserfassung: Bereich Gewicht mit Auswahl, Fitness ohne
  const day = B.dayForm(c, B.emptyBodyLocal(), "2026-11-11");
  assert.equal(day.conditions.weight, "waking");
  day.values[id(16)] = "51";
  day.conditions = { ...day.conditions, weight: "evening" };
  const l2 = B.emptyBodyLocal();
  const r = B.saveDay(c, l2, day, { uuid, now });
  assert.equal(r.saved, 2);
  const rows = Object.values(l2.entries).map((e) => e.row);
  assert.equal(rows.find((x) => x.metric_id === id(1)).condition, "evening");
  assert.equal(rows.find((x) => x.metric_id === id(16)).condition, null);
  assert.ok("condition" in B.bodyTables(c, l2).body_measurement[0]);
});

test("Der letzte Stand zählt (1.193.0): Werte vom PC und gesendete löschen und verschieben", () => {
  const c = catalog();
  const local = B.emptyBodyLocal();
  const t0 = new Date("2026-11-13T10:00:00Z");
  // PC-Wert löschen: sofort weg, Löschvermerk in der Rückgabedatei
  B.removeValue(local, "pc-1", t0, c);
  assert.deepEqual(B.allValues(c, local).get(id(1)).map((v) => v.row.id), ["pc-2"]);
  assert.equal(B.unsentBody(local), 1);
  const t = B.bodyTables(c, local);
  assert.deepEqual(t.deleted_record, [{ id: "body_measurement:pc-1", table_name: "body_measurement", record_id: "pc-1", deleted_at: t0.toISOString() }]);
  // PC-Wert auf einen anderen Tag ändern: alter gilt als gelöscht, neuer Wert mit neuer ID
  const r = B.saveValue(c, local, { metricId: id(1), date: "2026-11-12", value: 81.5, editId: "pc-2" }, { uuid, now });
  assert.notEqual(r.row.id, "pc-2");
  assert.ok(local.deleted["pc-2"]);
  assert.deepEqual(B.allValues(c, local).get(id(1)).map((v) => v.row.date), ["2026-11-12"]);
  // gesendeten Handy-Wert löschen: ebenfalls Löschvermerk
  B.markBodySent(local);
  B.removeValue(local, r.row.id, t0, c);
  assert.ok(local.deleted[r.row.id] && !local.deleted[r.row.id].sent);
  assert.equal(B.allValues(c, local).get(id(1)), undefined);
  // nie gesendeter Handy-Wert: einfach weg, kein Vermerk
  const x = B.saveValue(c, local, { metricId: id(14), date: "2026-11-13", value: 120 }, { uuid, now });
  B.removeValue(local, x.row.id, t0, c);
  assert.equal(local.deleted[x.row.id], undefined);
  // Tageserfassung: geleertes Feld löscht auch einen PC-Wert
  const c2 = catalog();
  const l2 = B.emptyBodyLocal();
  const res = B.saveDay(c2, l2, { date: "2026-11-11", values: { [id(1)]: "" } }, { uuid, now });
  assert.equal(res.removed, 1);
  assert.equal(res.kept, 0);
  assert.ok(l2.deleted["pc-2"]);
  // nach dem Senden und neuen PC-Daten ohne den Wert: Vermerk entfällt
  B.markBodySent(l2);
  c2.body.measurements = c2.body.measurements.filter((m) => m.id !== "pc-2");
  B.pruneBody(c2, l2);
  assert.deepEqual(l2.deleted, {});
});

test("Ersatzwerte für Ruhepuls und HRV (1.252.0, wie PC 1.0.313)", async () => {
  const { readFileSync } = await import("node:fs");
  const rs = readFileSync(new URL("../src-tauri/core/src/repo/body.rs", import.meta.url), "utf8");
  assert.ok(rs.includes(`pub const ESTIMATE_METHOD: &str = "${B.ESTIMATE_METHOD}";`));
  const c = catalog();
  c.body.metrics.push(metric(18, "Ruhepuls", "bpm", "vital", 25, 220, 0), metric(19, "HRV (RMSSD)", "ms", "vital", 1, 400));
  const est = (pid, n2, value) => ({
    id: pid, metric_id: id(n2), date: "2026-11-12", value, notes: "Ersatzwert: kein Nightly Recharge", method: B.ESTIMATE_METHOD,
    time: null, condition: "night", created_at: "2026-11-12T07:00:00.000Z", updated_at: "2026-11-12T07:00:00.000Z",
  });
  c.body.measurements.push(est("pc-hr", 18, 53), est("pc-hrv", 19, 61.3));
  const local = B.emptyBodyLocal();
  // Vorbelegung: kein Ersatzwert als Messmethode, nicht in der Auswahl
  const form = B.dayForm(c, local, "2026-11-12");
  assert.equal(form.methods.vital, undefined);
  assert.deepEqual(B.methodsInCategory(c, local, "vital"), []);
  // unveränderte Ersatzwerte bleiben Ersatzwerte, auch mit gewählter Messmethode
  const vals = { [id(18)]: "53", [id(19)]: "61,3" };
  assert.equal(B.saveDay(c, local, { date: "2026-11-12", values: vals, methods: { vital: "Polar" } }, { uuid, now }).saved, 0);
  // eigene Eingabe ersetzt den Ersatzwert (gleiche ID, ohne Merker und ohne die erklärende Notiz)
  const r = B.saveDay(c, local, { date: "2026-11-12", values: { ...vals, [id(19)]: "64" }, methods: { vital: "" } }, { uuid, now });
  assert.equal(r.saved, 1);
  const own = local.entries["pc-hrv"].row;
  assert.deepEqual([own.value, own.method, own.notes], [64, null, null]);
  // Gurt-Messung mit gleichem Ergebnis ist eine echte Messung
  assert.equal(B.saveDay(c, local, { date: "2026-11-12", values: vals, methods: { vital: "Brustgurt" } }, { uuid, now }).saved, 2);
  assert.equal(local.entries["pc-hr"].row.method, "Brustgurt");
  // Merker lässt sich nicht für einen neuen oder geänderten Wert setzen
  const x = B.saveValue(c, B.emptyBodyLocal(), { metricId: id(18), date: "2026-11-13", value: 50, method: B.ESTIMATE_METHOD }, { uuid, now });
  assert.equal(x.row.method, null);
  const kept = B.saveValue(c, B.emptyBodyLocal(), { metricId: id(18), date: "2026-11-12", value: 53, method: B.ESTIMATE_METHOD, notes: "Ersatzwert: kein Nightly Recharge" }, { uuid, now });
  assert.deepEqual([kept.row.method, kept.row.notes], [B.ESTIMATE_METHOD, "Ersatzwert: kein Nightly Recharge"]);
});

test("Funktionstests (1.260.0, wie PC Migration 0102): fehlende Messgrößen ergänzen, archivierte bleiben weg", () => {
  const rows = (list) => (t) => (t === "body_metric" ? list : []);
  const old = B.bodyFromRows(rows([{ id: B.builtinMetricId(1), name: "Gewicht", unit: "kg", position: 1, archived: 0 }]));
  const ids = old.metrics.map((m) => m.id);
  for (const n of [44, 45, 46]) assert.ok(ids.includes(B.builtinMetricId(n)));
  assert.equal(old.metrics.find((m) => m.id === B.builtinMetricId(44)).name, "Sitting-Rising-Test");
  assert.equal(old.metrics.find((m) => m.id === B.builtinMetricId(46)).min_value, -30);
  // am PC archiviert: nicht wieder einblenden
  const archived = B.bodyFromRows(rows([{ id: B.builtinMetricId(45), name: "Einbeinstand", unit: "s", position: 43, archived: 1 }]));
  assert.ok(!archived.metrics.some((m) => m.id === B.builtinMetricId(45)));
  assert.ok(archived.metrics.some((m) => m.id === B.builtinMetricId(44)));
});

test("Funktionstests auch in gespeicherten Daten aus älterem Stand ergänzen (1.260.0)", () => {
  const cat = { body: { metrics: [{ id: B.builtinMetricId(1), name: "Gewicht", position: 1 }] }, pc: { body_metric: [{ id: B.builtinMetricId(46), name: "Sit-and-Reach" }] } };
  const out = B.withFunctionTestMetrics(cat);
  const ids = out.body.metrics.map((m) => m.id);
  // ab 1.331.0 auch die Mobility-Tests (PC Schema 118: 0x47–0x4b), ab 1.340.0 Built to Move (Schema 119: 0x4c–0x55)
  const hex = (n) => `00000000-0000-7000-8000-${n.toString(16).padStart(12, "0")}`;
  assert.deepEqual(ids, [B.builtinMetricId(1), B.builtinMetricId(44), B.builtinMetricId(45), ...[0x47, 0x48, 0x49, 0x4a, 0x4b].map(hex), ...Array.from({ length: 10 }, (_, i) => hex(0x4c + i))]);
  assert.equal(B.withFunctionTestMetrics(out), out);
  assert.equal(B.withFunctionTestMetrics(null), null);
});
