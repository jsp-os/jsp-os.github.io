import { test } from "node:test";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import * as MS from "./machinesync.js";

const T = "2026-11-01T10:00:00.000Z";
const row = (id, over = {}) => ({ id, manufacturer: "Technogym", folder: "TG", article_number: null, category: "Cardio", series: "", name: id, display_name: id, machine_type: "", muscle_groups: "[]", features: "[]", images: "[]", product_url: null, own_number: null, gym_number: null, notes: null, archived: 0, created_at: T, updated_at: T, origin: "import", own_photo: null, tags: "[]", ...over });

test("Maschinen aktualisieren (1.99.0): neu, geändert, eigene Angaben bleiben, eigene Maschinen bleiben", () => {
  const now = new Date("2026-11-22T18:00:00Z");
  const current = [row("a", { own_number: "7", notes: "OG", tags: '["Lieblingsgerät"]' }), row("b"), row("eigen", { origin: "app" })];
  const incoming = [row("a", { name: "Neu", own_number: null, notes: null }), row("b"), row("c")];
  const r = MS.mergeMachines(current, incoming, { now });
  assert.deepEqual([r.added, r.updated, r.unchanged, r.archived], [1, 1, 1, 0]);
  const a = r.machines.find((m) => m.id === "a");
  assert.deepEqual([a.name, a.own_number, a.notes, a.tags, a.updated_at], ["Neu", "7", "OG", '["Lieblingsgerät"]', now.toISOString()]);
  assert.ok(r.machines.some((m) => m.id === "eigen"));
  // Master-Import: Fehlendes wird archiviert, eigene nicht
  const m = MS.mergeMachines(current, [row("a")], { archiveMissing: true, now });
  assert.equal(m.archived, 1);
  assert.equal(m.machines.find((x) => x.id === "b").archived, 1);
  assert.equal(m.machines.find((x) => x.id === "eigen").archived, 0);
});

test("maschinen_master.json am Handy wie am PC lesen", () => {
  const text = JSON.stringify({ version: 3, maschinen: [
    { id: "gym80-3001", hersteller: "gym80", ordner: "Gym80", kategorie: "Weight Stack", serie: "Sygnum", name: "Beinstrecker", anzeigename: "Sygnum | Beinstrecker", muskelgruppen: ["Quadrizeps", "Quadrizeps", " "], bilder: ["Gym80/a.webp", "../geheim.jpg", "C:/x.jpg", "Gym80/a.txt"], eigene_nummer: "12", notiz: "" },
    { id: "gym80-3001", hersteller: "gym80", kategorie: "K", name: "Doppelt" },
    { id: "", hersteller: "X", kategorie: "K", name: "Ohne ID" },
  ] });
  const r = MS.parseMaster(text);
  assert.equal(r.machines.length, 1);
  assert.equal(r.skipped.length, 2);
  const m = r.machines[0];
  assert.deepEqual([m.display_name, m.muscle_groups, m.images, m.own_number, m.notes], ["Sygnum | Beinstrecker", '["Quadrizeps"]', '["Gym80/a.webp"]', "12", null]);
  assert.match(MS.parseMaster("{}").error, /maschinen/);
  assert.equal(MS.machinesFromStartpaket({ tables: { machine: { c: ["id", "name"], r: [["x", "X"]] } } })[0].name, "X");
});

test("Art der Maschine (1.383.0): aus „art“ bzw. Kategorie, falsche Vorbelegung wird berichtigt, eigene Wahl bleibt", () => {
  const text = JSON.stringify({ maschinen: [
    { id: "a", hersteller: "X", kategorie: "Cardio", name: "Laufband", typ: "Cardio" },
    { id: "b", hersteller: "X", kategorie: "Weight Stack", name: "Dehngerät", art: "mobility" },
    { id: "c", hersteller: "X", kategorie: "Functional & Performance", name: "Rack" },
    { id: "d", hersteller: "X", kategorie: "Basics", name: "Bank" },
  ] });
  const { machines } = MS.parseMaster(text);
  assert.deepEqual(machines.map((m) => m.kind), ["cardio", "mobility", "functional", "strength"]);
  const r = MS.mergeMachines([row("a", { kind: "strength" }), row("b", { kind: "functional" })], [row("a", { kind: "cardio" }), row("b", { kind: "strength" })]);
  assert.deepEqual(r.machines.map((m) => m.kind), ["cardio", "functional"]);
  assert.deepEqual([r.updated, r.unchanged], [1, 1]);
});

test("Muskelangaben berichtigt: übernommener Text der Übung geht mit, eigener bleibt (Umsetzungsliste 29.12.2026)", () => {
  const alt = [row("a", { muscle_groups: '["Obere Brust","Trizeps"]' })];
  const neu = [row("a", { muscle_groups: '["Oberer Rücken", "Latissimus"]' })];
  const now = new Date("2026-12-30T10:00:00Z");
  const ex = [
    { id: "1", machine_id: "a", muscle_group: "Obere Brust, Trizeps", updated_at: "x" },
    { id: "2", machine_id: "a", muscle_group: "Rücken", updated_at: "x" },
    { id: "3", machine_id: null, muscle_group: "Obere Brust, Trizeps", updated_at: "x" },
  ];
  const r = MS.followMuscles(alt, neu, ex, now);
  assert.deepEqual(r.map((e) => e.muscle_group), ["Oberer Rücken, Latissimus", "Rücken", "Obere Brust, Trizeps"]);
  assert.deepEqual(r.map((e) => e.updated_at), [now.toISOString(), "x", "x"]);
});

test("Doppelte Maschinen (1.402.0): gleiche Liste wie am PC, Übungen und Gym-Einträge ziehen um", async () => {
  const pc = JSON.parse(readFileSync(new URL("../src-tauri/core/data/maschinen-vereint.json", import.meta.url), "utf8"));
  assert.deepEqual(MS.MERGED_MACHINES, pc.maschinen);
  const [from, into] = ["dhz-e7036-prestige", "dhz-e7036-fusion"];
  const r = MS.mergeMachines([row(from), row("a")], [row(into), row(from)]);
  assert.deepEqual([r.added, r.archived], [1, 1]);
  assert.equal(r.machines.find((m) => m.id === from).archived, 1);
  // Ohne die bleibende Maschine gilt die frühere weiter
  assert.equal(MS.mergeMachines([], [row(from)]).added, 1);
  const TR = await import("./trainingdata.js");
  const raw = { machines: r.machines, exercises: [{ id: "e1", name: "Bankdrücken", machine_id: from }], pc: {} };
  const local = TR.trainState(null);
  const entries = { x: { row: { id: "x", gym_id: "g", machine_id: from }, sent: true } };
  const list = TR.followMergedMachines(raw, local, [{ id: "e2", name: "Bankdrücken", machine_id: from }], entries, MS.MERGED_MACHINES);
  assert.deepEqual([list[0].machine_id, list[0].name], [into, "Bankdrücken (2)"]);
  assert.equal(local.rows.exercise.e1.row.machine_id, into);
  assert.deepEqual([entries.x.row.machine_id, entries.x.sent], [into, false]);
});
