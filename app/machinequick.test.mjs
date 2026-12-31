// Übung im Training wischen (1.400.0): einzelne Angaben einer Maschine ändern
import assert from "node:assert/strict";
import { test } from "node:test";
import * as TR from "./trainingdata.js";
import { swipeOutcome } from "./swipeedit.js";

const T = "2026-11-01T08:00:00.000Z";
const FOTO = "data:image/jpeg;base64,QUFB";
const raw = { machines: [{ id: "m1", name: "Beinpresse", display_name: "Beinpresse", origin: "import", own_number: "7", notes: null, own_photo: null, tags: '["x"]', updated_at: T }] };
const now = new Date("2026-12-31T12:00:00.000Z");
const zeile = (l) => TR.rowsOf(raw, l, "machine").find((m) => m.id === "m1");

test("Bild und Notiz auch an einer Maschine der Datenbank, übrige Angaben bleiben", () => {
  const l = TR.trainState(null);
  const r = TR.patchMachine(raw, l, "m1", { photo: FOTO, notes: " Sitz 3 " }, { now });
  assert.equal(r.own_photo, FOTO);
  assert.equal(r.notes, "Sitz 3");
  assert.deepEqual([zeile(l).own_number, zeile(l).origin, zeile(l).tags], ["7", "import", '["x"]']);
  assert.equal(zeile(l).updated_at, now.toISOString());
  assert.equal(TR.unsentTrain(l), 1);
  TR.patchMachine(raw, l, "m1", { photo: null }, { now });
  assert.equal(zeile(l).own_photo, null);
});

test("Ohne Änderung wird nichts gespeichert, unbekannte Maschine gemeldet", () => {
  const l = TR.trainState(null);
  assert.equal(TR.patchMachine(raw, l, "m1", { notes: "", ownNumber: "7" }, { now }), null);
  assert.equal(TR.unsentTrain(l), 0);
  assert.throws(() => TR.patchMachine(raw, l, "weg", { notes: "a" }), /gibt es nicht mehr/);
});

test("Übung ohne Maschine lässt sich nur nach links wischen", () => {
  assert.equal(swipeOutcome(100, { edit: undefined, del: "a|1" }), null);
  assert.equal(swipeOutcome(-100, { edit: undefined, del: "a|1" }), "del");
});
