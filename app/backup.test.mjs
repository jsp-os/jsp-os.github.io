import { test } from "node:test";
import assert from "node:assert/strict";
import * as BK from "./backup.js";

test("Datensicherung (1.99.0): Werte samt Map, Set, Datum und Binärdaten kommen gleich zurück", async () => {
  const values = {
    workouts: [{ id: "w1", title: "Push", sets: [1, 2] }],
    catalog: { exportedAt: "2026-11-22T10:00:00Z", startpaket: false, last: new Map([["e1", { kg: 80 }]]) },
    prefs: { seen: new Set(["a", "b"]), at: new Date("2026-11-22T08:00:00Z") },
    photo: new Uint8Array([1, 2, 250]),
    empty: null,
  };
  const doc = await BK.buildBackup(values, { accountId: "", accountName: "Philipp", appVersion: "1.99.0", now: new Date("2026-11-22T17:10:00Z") });
  const text = JSON.stringify(doc);
  const r = BK.parseBackup(text);
  assert.equal(r.error, undefined);
  assert.deepEqual(r.values.workouts, values.workouts);
  assert.ok(r.values.catalog.last instanceof Map);
  assert.deepEqual(r.values.catalog.last.get("e1"), { kg: 80 });
  assert.deepEqual([...r.values.prefs.seen], ["a", "b"]);
  assert.equal(r.values.prefs.at.toISOString(), "2026-11-22T08:00:00.000Z");
  assert.deepEqual([...r.values.photo], [1, 2, 250]);
  assert.equal(r.values.empty, null);
  assert.deepEqual(r.summary, { keys: 5, workouts: 1, pcExportedAt: "2026-11-22T10:00:00Z", startpaket: false });
  assert.equal(r.backup.account.name, "Philipp");
});

test("Datensicherung: fremde, kaputte und zu neue Dateien werden abgelehnt", () => {
  assert.match(BK.parseBackup("kein json").error, /kein JSON/);
  assert.match(BK.parseBackup(JSON.stringify({ format: "performance-os-export" })).error, /keine Datensicherung/);
  assert.match(BK.parseBackup(JSON.stringify({ format: BK.BACKUP_FORMAT, version: 99, values: {} })).error, /neuer/);
  assert.match(BK.parseBackup(JSON.stringify({ format: BK.BACKUP_FORMAT, version: 1 })).error, /keine Daten/);
  assert.equal(BK.backupFileName("Philipp / Test", new Date(2026, 10, 22, 17, 5)), "JSP OS Sicherung Philipp Test 2026-11-22 1705.json");
});
