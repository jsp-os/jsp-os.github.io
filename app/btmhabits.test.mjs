// 21-Tage-Challenge am Handy (1.350.0, wie PC 1.0.412): Gewohnheiten abhaken, Einheit starten, Sitzstunden.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as D from "./pcdomain.js";

test("Regeln kommen aus pcdomain.js", () => {
  const L = D.btmChallenge;
  const d = L.challengeDay(6);
  const items = L.dayItems(d);
  const done = L.autoDoneItems(d, { testEntered: false, floorSitMinutes: 0, mobility: false, vegGrams: 900, proteinReached: true }).map((i) => items[i]);
  assert.deepEqual(done, ["Iss 800 g Obst und Gemüse.", "Erreiche dein Proteinziel."]);
  const r = D.btmChallengeHabits.challengeUnitExercises(["90/90-Sitz"], [{ id: "x", name: "90/90-Sitz" }], D.normalizeSearch);
  assert.deepEqual(r.ids, ["x"]);
});

test("Challenge-Ansicht, Quick Fill und Erinnerung sind angebunden", () => {
  const view = readFileSync(new URL("protocolsview.js", import.meta.url), "utf8");
  assert.match(view, /\.\.\.habitEvidence\(habits\.get\(date\)\)/);
  assert.match(view, /"btm-unit": \(el\) =>/);
  assert.match(view, /challengeHabitRows\(start, habitsFor\(db, start, dates\)\)/);
  const extras = readFileSync(new URL("extras.js", import.meta.url), "utf8");
  assert.match(extras, /withChallengeFillRules\(/);
  const dev = readFileSync(new URL("devsettings.js", import.meta.url), "utf8");
  assert.match(dev, /BC\.SITTING_FILL_TIME/);
});
