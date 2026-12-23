// Haltezeit bei Mobility (1.378.2, Meldung des Nutzers 23.12.2026): Anzeige m:ss statt „3 h“, und eine
// nicht lesbare Haltezeit blockiert das Abschließen nicht mehr ohne Hinweis, wo sie steht.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as C from "./core.js";
import * as D from "./pcdomain.js";

const { formatDuration, parseDuration } = D.cardio;

test("Haltezeit wird in Sekunden gespeichert und als m:ss angezeigt", () => {
  assert.equal(parseDuration("3"), 180);
  assert.equal(parseDuration("0:45"), 45);
  assert.equal(parseDuration("1:30"), 90);
  assert.equal(formatDuration(180), "3:00");
  assert.equal(formatDuration(45), "0:45");
  assert.ok(Number.isNaN(parseDuration("3 h")));
});

test("Satzzeile und „Letztes Mal“ nutzen das Sekunden-Format, nicht das Minuten-Format", () => {
  const src = readFileSync(new URL("./workoutview.js", import.meta.url), "utf8");
  assert.doesNotMatch(src, /PDOM\.formatDuration\(s\.durationSeconds\)/);
  assert.match(src, /PDOM\.cardio\.formatDuration\(s\.durationSeconds\)/);
  assert.match(src, /lastText\(last, cardio, mobility\)/);
});

test("nicht lesbare Haltezeit: Meldung mit Übung, Satz und Format", () => {
  const w = C.newWorkout({ title: "Morgenroutine" });
  const we = C.workoutExercise({ exerciseId: "e1" });
  we.sets = [{ ...C.newSet({ reps: 1 }), durationSeconds: 180, isDone: true }, { ...C.newSet({ reps: 1 }), durationSeconds: NaN }];
  w.exercises.push(we);
  const errs = C.checkWorkout(w, { nameOf: () => "Deep Squat" });
  assert.deepEqual(errs, ["Dauer bei „Deep Squat“, Satz 2: Eingabe nicht lesbar – bitte als m:ss (z. B. 0:45) oder in Minuten eintragen."]);
  we.sets[1].durationSeconds = 45;
  assert.deepEqual(C.checkWorkout(w), []);
});
