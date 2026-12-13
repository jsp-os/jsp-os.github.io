// Tests für autosave.js (Sofort speichern) – node --test autosave.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { waitForBlur } from "./autosave.js";

test("Uhrzeit- und Datumsfelder speichern erst nach dem Verlassen (Zeitrad am iPhone)", () => {
  const time = { tagName: "INPUT", type: "time" };
  const date = { tagName: "INPUT", type: "date" };
  const text = { tagName: "INPUT", type: "text" };
  const select = { tagName: "SELECT", type: "select-one" };
  assert.equal(waitForBlur(time, time), true, "aktives Uhrzeitfeld wartet");
  assert.equal(waitForBlur(date, date), true, "aktives Datumsfeld wartet");
  assert.equal(waitForBlur(time, null), false, "Feld schon verlassen: sofort speichern");
  assert.equal(waitForBlur(text, text), false, "Textfeld wie bisher");
  assert.equal(waitForBlur(select, select), false, "Auswahl wie bisher");
  assert.equal(waitForBlur(null, null), false);
});
