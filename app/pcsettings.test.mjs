import { test } from "node:test";
import assert from "node:assert/strict";
import * as PS from "./pcsettings.js";

const at = (h) => new Date(`2026-11-17T${String(h).padStart(2, "0")}:00:00.000Z`);

test("Einstellung ändern, löschen, senden und nach neuer PC-Datei aufräumen", () => {
  const l = PS.emptySync();
  assert.equal(PS.setSetting(l, "secret_protocols", "1", "0", at(8)), true);
  assert.equal(PS.setSetting(l, "secret_protocols", "1", "1", at(9)), false, "gleicher Wert");
  PS.setSetting(l, "meal_hidden", null, '["snack"]', at(8));
  assert.throws(() => PS.setSetting(l, "einheit", "kg", null), /lässt sich am Handy nicht ändern/);
  assert.deepEqual(PS.phoneSettings(l).settings, { secret_protocols: "1" });
  assert.deepEqual(PS.phoneSettings(l).deletedSettings, ["meal_hidden"]);
  assert.equal(PS.unsentSync(l), 2);
  const t = PS.syncTables(l);
  assert.deepEqual(t.settings, [{ key: "secret_protocols", value: "1", updated_at: "2026-11-17T08:00:00.000Z" }]);
  assert.deepEqual(t.deleted_record, [{ id: "settings:meal_hidden", table_name: "settings", record_id: "meal_hidden", deleted_at: "2026-11-17T08:00:00.000Z" }]);
  PS.markSyncSent(l);
  assert.equal(PS.unsentSync(l), 0);
  assert.deepEqual(PS.syncTables(l), {});
  assert.equal(Object.keys(PS.syncTables(l, { all: true })).length, 2);
  // PC hat den Stand übernommen → am Handy aufräumen
  PS.pruneSync({ pc: { settings: [{ key: "secret_protocols", value: "1", updated_at: "2026-11-17T08:00:00.000Z" }] } }, l);
  assert.deepEqual(l.settings, {});
});

test("Gesendetes bleibt, solange der PC einen älteren Stand liefert", () => {
  const l = PS.emptySync();
  PS.setSetting(l, "ui.day_start", "03:00", null, at(10));
  PS.markSyncSent(l);
  PS.pruneSync({ pc: { settings: [{ key: "ui.day_start", value: "02:00", updated_at: "2026-11-17T09:00:00.000Z" }] } }, l);
  assert.equal(l.settings["ui.day_start"].value, "03:00");
  // Ungesendetes bleibt, solange der PC nicht neuer ist …
  PS.setSetting(l, "secret_protocols", "1", "0", at(11));
  PS.pruneSync({ pc: { settings: [{ key: "secret_protocols", value: "0", updated_at: "2026-11-17T09:00:00.000Z" }] } }, l);
  assert.equal(l.settings.secret_protocols.value, "1");
  // … ein echt neuerer Stand vom PC gewinnt (Grundsatz 12.12.2026)
  PS.pruneSync({ pc: { settings: [{ key: "secret_protocols", value: "0", updated_at: "2026-11-17T12:00:00.000Z" }] } }, l);
  assert.equal(l.settings.secret_protocols, undefined);
});

test("Profil mit den Regeln des PCs", () => {
  const ok = PS.validateProfile({ name: " Philipp ", height: "180,5", birthDate: "1985-04-02", sex: "male", lifePhase: "lactating" }, "2026-11-17");
  assert.equal(ok.ok, true);
  assert.deepEqual(ok.value, { name: "Philipp", height_cm: 180.5, birth_year: 1985, birth_date: "1985-04-02", sex: "male", life_phase: null });
  const bad = PS.validateProfile({ name: "", height: "90", birthDate: "2030-01-01", sex: "", lifePhase: "" }, "2026-11-17");
  assert.equal(bad.ok, false);
  assert.deepEqual(Object.keys(bad.errors).sort(), ["birthDate", "height", "name"]);
  const l = PS.emptySync();
  const row = PS.setProfile(l, ok.value, at(8));
  assert.equal(row.id, 1);
  assert.deepEqual(PS.syncTables(l).profile, [row]);
  PS.markSyncSent(l);
  PS.pruneSync({ pc: { profile: [{ ...row, updated_at: "2026-11-17T08:00:00.000Z" }] } }, l);
  assert.equal(l.profile, null);
});

test("Mahlzeitenliste wie am PC", () => {
  // Stand 1.107.0: eigene Mahlzeiten mit „im Tagebuch“, Workout-Mahlzeiten getrennt (Test angepasst 1.170.0)
  const r = PS.validateMealList({ names: { breakfast: "Mahlzeit 1", lunch: "Mittagessen" }, hidden: ["snack"], extras: [" Spät "], workout: ["Pre-Workout"] });
  assert.equal(r.ok, true);
  assert.deepEqual(r.value, { names: { breakfast: "Mahlzeit 1" }, hidden: ["snack"], extras: ["Spät"], extraHidden: [], workout: ["Pre-Workout"] });
  assert.deepEqual(PS.mealListSettings(r.value), {
    "meal_name.breakfast": "Mahlzeit 1",
    "meal_name.lunch": null,
    "meal_name.snack": null,
    "meal_name.dinner": null,
    meal_hidden: '["snack"]',
    meal_extra: '["Spät"]',
    meal_extra_hidden: null,
    meal_workout: '["Pre-Workout"]',
  });
  assert.equal(PS.validateMealList({ names: {}, hidden: [], extras: ["pre workout"] }).errors["extras.0"], "Diese Mahlzeit gibt es schon unter den Workout-Mahlzeiten.");
  assert.equal(PS.validateMealList({ names: {}, hidden: [], extras: ["abendessen"] }).errors["extras.0"], "Diesen Namen gibt es schon in der Liste.");
  assert.equal(PS.validateMealList({ names: {}, hidden: PS.DEFAULT_MEALS, extras: [] }).errors.hidden, "Mindestens eine Mahlzeit muss in der Liste bleiben.");
  assert.equal(PS.validateMealList({ names: {}, hidden: [], extras: ["a", "b", "c", "d", "e", "f", "g"] }).errors.extras, "Höchstens 10 Mahlzeiten im Tagebuch.");
  assert.equal(PS.validateMealList({ names: {}, hidden: [], extras: ["a", "b", "c", "d", "e", "f", "g"], extraShow: [false, false, false, true, true, true, true] }).ok, true, "nur zur Wahl zählt nicht");
  assert.equal(PS.validateMealList({ names: {}, hidden: [], extras: [""] }).errors["extras.0"], "Bitte einen Namen für die Mahlzeit eingeben.");
});

test("Messmethoden und Tageswechsel", () => {
  assert.deepEqual(PS.parseMethods('{"weight":["Waage"]}').weight, ["Waage"]);
  assert.deepEqual(PS.parseMethods("kaputt").sleep, []);
  const r = PS.validateMethods({ weight: ["  Polar   Waage "], sleep: ["Polar", "polar"] });
  assert.equal(r.ok, false);
  assert.equal(r.errors["sleep.1"], "„polar“ ist bereits eingetragen.");
  const ok = PS.validateMethods({ weight: ["Polar  Waage"] });
  assert.equal(ok.ok, true);
  assert.deepEqual(JSON.parse(ok.json).weight, ["Polar Waage"]);
  assert.equal(PS.validDayStart("03:30"), "03:30");
  assert.equal(PS.validDayStart("12:01"), null);
  assert.equal(PS.validDayStart("3:00"), null);
});

test("Seiten anpassen: verschieben, ausblenden, PC-Karten bleiben", () => {
  const layout = { order: ["b", "pc-only", "a"], hidden: ["pc-hidden"], emptyLast: true };
  const moved = PS.layoutWith(layout, ["a", "b", "c"], { move: { id: "c", by: -1 } });
  assert.deepEqual(moved.order, ["a", "c", "b", "pc-only"]);
  assert.equal(moved.emptyLast, true);
  const hid = PS.layoutWith(moved, ["a", "c", "b"], { toggle: "a" });
  assert.deepEqual(hid.hidden, ["pc-hidden", "a"]);
  assert.deepEqual(PS.layoutWith(hid, ["a", "c", "b"], { toggle: "a" }).hidden, ["pc-hidden"]);
  // Ganz oben nicht weiter nach oben
  assert.deepEqual(PS.layoutWith(layout, ["a", "b"], { move: { id: "a", by: -1 } }).order, ["a", "b", "pc-only"]);
});

test("Gültiger Wert: Handy vor PC, gelöscht = null", () => {
  const catalog = { pc: { settings: [{ key: "secret_protocols", value: "1" }] } };
  const l = PS.emptySync();
  assert.equal(PS.effective(catalog, l, "secret_protocols"), "1");
  PS.setSetting(l, "secret_protocols", "0", "1");
  assert.equal(PS.effective(catalog, l, "secret_protocols"), "0");
  PS.setSetting(l, "secret_protocols", null, "0");
  assert.equal(PS.effective(catalog, l, "secret_protocols"), null);
  assert.equal(PS.settingLabel("meal_name.lunch"), "Mahlzeiten");
  assert.equal(PS.settingLabel("ui.sleep_layout"), "Seite anpassen: Sleep");
});

test("Protocols-Fortschritt (1.79.0) geht an den PC", () => {
  assert.equal(PS.syncable("ui.protocols"), true);
  assert.equal(PS.settingLabel("ui.protocols"), "Protocols (Fortschritt)");
  // Trainingsprofil (1.186.0) geht wie die Hauptziele an den PC zurück
  assert.equal(PS.syncable("ui.training_profile"), true);
  assert.equal(PS.settingLabel("ui.training_profile"), "Trainingsprofil");
  const local = PS.emptySync();
  assert.equal(PS.setSetting(local, "ui.protocols", '{"active":"greger"}', null), true);
  assert.equal(PS.syncTables(local).settings?.[0]?.key, "ui.protocols");
});

test("Geplante Restdays und Herzfrequenz je Disziplin gehen an den PC (1.254.0)", () => {
  assert.equal(PS.syncable("ui.training_planned_rest"), true);
  assert.equal(PS.syncable("ui.heart_discipline"), true);
});
