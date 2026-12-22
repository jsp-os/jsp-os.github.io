import { test } from "node:test";
import assert from "node:assert/strict";
import * as DP from "./devprefs.js";

test("Einstellungen je Gerät: Standard und Prüfung", () => {
  const p = DP.normPrefs({ theme: "lila", barLabels: "icons", transfer: { remindDays: 5, autoMark: true }, reminders: { weigh: { on: true, time: "25:00" } } });
  assert.equal(p.theme, "light");
  assert.equal(p.barLabels, "icons");
  assert.deepEqual(p.transfer, { remindDays: 0, autoMark: true, backupDays: 7 });
  assert.deepEqual(p.reminders.weigh, { on: true, time: "07:30" });
  assert.equal(DP.resolvedTheme("system", true), "dark");
  assert.equal(DP.resolvedTheme("system", false), "light");
  assert.equal(DP.resolvedTheme("dark", false), "dark");
  // Vorhandene Einträge (z. B. untere Leiste) bleiben
  assert.deepEqual(DP.normPrefs({ barSlots: ["sleep", "body"] }).barSlots, ["sleep", "body"]);
});

test("Erinnerungen wie am PC: ab der Uhrzeit, nur wenn noch nichts eingetragen, einmal je Tag", () => {
  const p = DP.normPrefs({});
  assert.equal(DP.setReminder(p, "weigh", { on: true, time: "07:00" }), true);
  assert.equal(DP.setReminder(p, "weigh", { time: "7 Uhr" }), false);
  DP.setReminder(p, "supplements", { on: true });
  const status = { weighed: false, supplements: true, hrtDue: [] };
  assert.deepEqual(DP.remindersDue(p, "2026-11-17", "06:59", status, false).due, []);
  const r = DP.remindersDue(p, "2026-11-17", "09:00", status, false);
  assert.deepEqual(r.due.map((n) => n.key), ["weigh:2026-11-17"]);
  assert.equal(r.fresh.length, 1);
  DP.markShown(p, ["weigh:2026-11-17"], "2026-11-17");
  const again = DP.remindersDue(p, "2026-11-17", "09:05", status, false);
  assert.equal(again.due.length, 1, "bleibt in der Overview sichtbar");
  assert.equal(again.fresh.length, 0, "aber keine zweite Benachrichtigung");
  // Alte Tage fallen aus der Liste der gezeigten
  DP.markShown(p, [], "2026-11-18");
  assert.deepEqual(p.remShown, []);
});

test("Stand für die Erinnerungen aus den Daten", () => {
  const db = { body: [{ metric_id: "w", date: "2026-11-17" }], intakesByDate: new Map([["2026-11-16", [{}]]]) };
  assert.deepEqual(DP.reminderStatus(db, "2026-11-17", "w"), { weighed: true, supplements: false, hrtDue: [] });
  const entries = [
    { hormone: "Testo", status: "taken", date: "2026-11-03" },
    { hormone: "Testo", status: "taken", date: "2026-11-10" },
  ];
  assert.equal(DP.reminderStatus(db, "2026-11-17", "w", entries).hrtDue.length, 1);
});

test("Schnellerfassung: Reihenfolge und Ausblenden", () => {
  const items = [{ id: "meal" }, { id: "water" }, { id: "body" }];
  let q = { order: [], hidden: [] };
  q = DP.changeQuick(items, q, { move: { id: "body", by: -1 } });
  assert.deepEqual(q.order, ["meal", "body", "water"]);
  q = DP.changeQuick(items, q, { toggle: "meal" });
  assert.deepEqual(DP.quickItems(items, q).map((x) => x.id), ["body", "water"]);
  assert.equal(DP.quickItems(items, q, { all: true }).length, 3);
  q = DP.changeQuick(items, q, { toggle: "body" });
  assert.deepEqual(DP.changeQuick(items, q, { toggle: "water" }), q, "einer bleibt sichtbar");
  // Neue Einträge (spätere Version) erscheinen hinten
  assert.deepEqual(DP.quickItems([...items, { id: "todo" }], q).map((x) => x.id), ["water", "todo"]);
});

test("Erinnerung ans Senden", () => {
  const p = DP.normPrefs({ transfer: { remindDays: 3 } });
  const now = new Date("2026-11-17T12:00:00Z");
  assert.equal(DP.sendReminder(p, 0, "2026-11-01T00:00:00Z", null, now), null, "nichts offen");
  assert.equal(DP.sendReminder(p, 2, "2026-11-15T12:00:00Z", null, now), null, "erst 2 Tage");
  assert.equal(DP.sendReminder(p, 2, "2026-11-14T12:00:00Z", null, now), 3);
  assert.equal(DP.sendReminder(p, 2, null, "2026-11-10T08:00:00Z", now), 7, "ohne Senden: seit der Exportdatei");
  assert.equal(DP.sendReminder(DP.normPrefs({}), 5, null, "2026-01-01", now), null, "ausgeschaltet");
});

test("Erinnerung an die Datensicherung (1.193.0)", () => {
  const p = DP.normPrefs({});
  assert.equal(p.transfer.backupDays, 7, "Voreinstellung wöchentlich");
  const now = new Date("2026-11-30T12:00:00Z");
  assert.equal(DP.backupReminder(p, now), null, "ohne Startzeitpunkt nichts");
  p.firstUseAt = "2026-11-20T12:00:00Z";
  assert.deepEqual(DP.backupReminder(p, now), { days: 10, never: true });
  p.lastBackupAt = "2026-11-26T12:00:00Z";
  assert.equal(DP.backupReminder(p, now), null);
  p.lastBackupAt = "2026-11-22T12:00:00Z";
  assert.deepEqual(DP.backupReminder(p, now), { days: 8, never: false });
  assert.equal(DP.backupReminder(DP.normPrefs({ ...p, transfer: { backupDays: 0 } }), now), null, "aus");
  assert.equal(DP.normPrefs({ transfer: { backupDays: 5 } }).transfer.backupDays, 7, "unbekannter Wert → Standard");
});

test("Wasser-Erinnerung alle 2 Stunden bis das Trinkziel erreicht ist (1.269.0, wie PC 1.0.333)", () => {
  const prefs = DP.normPrefs({});
  assert.equal(DP.setReminder(prefs, "water", { on: true, everyH: 2, until: "20:00" }), true);
  assert.equal(DP.setReminder(prefs, "water", { until: "25:00" }), false);
  const base = { weighed: true, supplements: true, hrtDue: [] };
  const due = DP.remindersDue(prefs, "2026-12-09", "10:05", DP.reminderStatus({ body: [], intakesByDate: new Map() }, "2026-12-09", "w", [], { drunkMl: 800, targetMl: 3000 }), false);
  assert.deepEqual(due.fresh.map((n) => n.key), ["water@10:00:2026-12-09"]);
  DP.markShown(prefs, ["water@10:00:2026-12-09"], "2026-12-09");
  assert.equal(DP.remindersDue(prefs, "2026-12-09", "11:30", { ...base, waterMl: 800, waterTargetMl: 3000 }, false).fresh.length, 0);
  assert.equal(DP.remindersDue(prefs, "2026-12-09", "12:01", { ...base, waterMl: 800, waterTargetMl: 3000 }, false).fresh.length, 1);
  assert.equal(DP.remindersDue(prefs, "2026-12-09", "12:01", { ...base, waterMl: 3000, waterTargetMl: 3000 }, false).fresh.length, 0);
});

test("Pausen-Signal-Schalter bleiben beim Normalisieren erhalten (1.377.4)", () => {
  const p = DP.normPrefs({ restDuck: true, restNotify: false });
  assert.equal(p.restDuck, true);
  assert.equal(p.restNotify, false);
  assert.equal(DP.normPrefs({}).restDuck, undefined);
});
