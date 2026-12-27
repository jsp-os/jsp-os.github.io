import { test } from "node:test";
import assert from "node:assert/strict";
import { gzipSync } from "node:zlib";
import * as PF from "./pcfile.js";

const T = (r) => ({ c: ["id", "kcal"], k: ["id"], r });
const voll = (id, r) => ({ format: PF.FULL_FORMAT, id, compact: true, tables: { food: T(r), sport: T([["s", 1]]) } });
const delta = (id, bases, r, removed, n) => ({ format: PF.DELTA_FORMAT, id, compact: true, exportedAt: id, tables: { food: T(r) }, delta: { bases, removed: { food: removed }, counts: { food: n, sport: 1 } } });
const datei = (doc, packen = true) => new Blob([packen ? gzipSync(JSON.stringify(doc)) : JSON.stringify(doc)]);

test("Änderungsdateien ergeben denselben Stand wie die vollständige", async () => {
  const eins = await PF.readPcFile(datei(voll("1", [["a", 1], ["b", 2], ["c", 3]]), false), null);
  assert.equal(eins.deltaRows, null);
  assert.equal(eins.parts.length, 1);
  const zwei = await PF.readPcFile(datei(delta("2", ["1"], [["b", 9], ["d", 4]], [["a"]], 3)), { parts: eins.parts });
  assert.deepEqual(zwei.doc.tables.food.r, [["b", 9], ["c", 3], ["d", 4]]);
  assert.deepEqual([zwei.deltaRows, zwei.parts.length, zwei.doc.id, zwei.doc.format], [3, 2, "2", PF.FULL_FORMAT]);
  // gilt für „1“ und „2“: das Handy bleibt bei der vollständigen und einer Änderungsdatei
  const drei = await PF.readPcFile(datei(delta("3", ["1", "2"], [["b", 9], ["d", 5]], [["a"], ["c"]], 2)), { parts: zwei.parts });
  assert.deepEqual(drei.doc.tables.food.r, [["b", 9], ["d", 5]]);
  assert.deepEqual(drei.parts.map((p) => p.id), ["1", "3"]);
  // gilt nur noch für „3“: beide Teile bleiben
  const vier = await PF.readPcFile(datei(delta("4", ["3"], [["e", 1]], [], 3)), { parts: drei.parts });
  assert.deepEqual(vier.parts.map((p) => p.id), ["1", "3", "4"]);
  assert.deepEqual(vier.doc.tables.food.r, [["b", 9], ["d", 5], ["e", 1]]);
});

test("ohne passenden Stand oder mit falscher Zeilenzahl: klare Meldung statt falscher Daten", async () => {
  const parts = (await PF.readPcFile(datei(voll("1", [["a", 1]])), null)).parts;
  await assert.rejects(PF.readPcFile(datei(delta("9", ["8"], [], [], 1)), { parts }), /Vollständige Handy-Datei/);
  await assert.rejects(PF.readPcFile(datei(delta("9", ["8"], [], [], 1)), null), /Vollständige Handy-Datei/);
  await assert.rejects(PF.readPcFile(datei(delta("2", ["1"], [["b", 1]], [], 7)), { parts }), /passen nicht/);
  await assert.rejects(PF.readPcFile(new Blob([gzipSync(JSON.stringify(voll("1", []))).subarray(0, 40)]), null), /beschädigt/);
});

test("Datei ohne Kennung (älterer PC) wird gelesen, aber nicht aufgehoben", async () => {
  const { id: _, ...alt } = voll("1", [["a", 1]]);
  const r = await PF.readPcFile(datei(alt, false), null);
  assert.equal(r.parts, null);
  assert.equal(PF.receipt({}), null);
  assert.deepEqual(PF.receipt({ phoneDevice: "h", fileId: null }), { device: "h", base: null });
});

const AT = "2026-12-19T10:00:00.000Z";
const NEU = "2026-12-20T10:00:00.000Z";
const katalog = {
  fileId: "1",
  nutrition: { foods: [{ id: "f1", name: "Hafer", updated_at: AT }, { id: "f2", name: "Milch", updated_at: AT }] },
  pc: { vendor_package: [{ id: "x", package_key: "p", version: 3 }], gym: [{ id: "g", name: "Studio", updated_at: AT }], workout: [] },
  machines: [],
};

test("Rückgabedatei ohne das, was der PC schon hat", () => {
  const f1 = { id: "f1", name: "Hafer", updated_at: AT };
  const tables = {
    food: [f1, { id: "f2", name: "Milch 1,5 %", updated_at: NEU }, { id: "f3", name: "Neu", updated_at: AT }],
    vendor_package: [{ id: "y", package_key: "p", version: 3, updated_at: NEU }],
    vendor_package_item: [{ id: "i", package_id: "y", item_id: "f1" }],
    gym: [{ id: "g", name: "Studio", updated_at: AT }],
    workout: [{ id: "w", gym_id: "g", updated_at: NEU }],
    deleted_record: [{ id: "food:f1", record_id: "f1", deleted_at: AT }],
  };
  const out = PF.withoutKnown(tables, katalog);
  assert.deepEqual(Object.keys(out).sort(), ["deleted_record", "food", "workout"]);
  assert.deepEqual(out.food.map((r) => r.id), ["f2", "f3"]);
  // Bezug: die Portion braucht ihr Lebensmittel, auch wenn der PC es kennt
  const mit = PF.withoutKnown({ ...tables, meal_item: [{ id: "m", food_id: "f1", updated_at: NEU }] }, katalog);
  assert.deepEqual(mit.food.map((r) => r.id).sort(), ["f1", "f2", "f3"]);
  // ohne Kennung nichts weglassen
  assert.equal(PF.withoutKnown(tables, { ...katalog, fileId: null }), tables);
});

test("anderes Paket oder andere Fassung geht vollständig mit", () => {
  const t = { vendor_package: [{ id: "y", package_key: "p", version: 4, updated_at: NEU }], vendor_package_item: [{ id: "i", package_id: "y", item_id: "f1" }], food: [{ id: "f1", name: "Hafer", updated_at: AT }] };
  const out = PF.withoutKnown(t, katalog);
  assert.equal(out.vendor_package_item.length, 1);
  assert.equal(out.food.length, 1);
});
