// Tests für autosave.js (Sofort speichern) – node --test autosave.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { restoreTyping, waitForBlur } from "./autosave.js";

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

const field = (id, value, type = "text") => ({
  id,
  value,
  type,
  selectionStart: value.length,
  selectionEnd: value.length,
  focus() {
    this.focused = true;
  },
  setSelectionRange(a, b) {
    this.range = [a, b];
  },
});

test("Weitergetippter Text übersteht das Neuzeichnen beim Speichern (1.382.1)", () => {
  const before = [field("nr", "77"), field("tags", "Testwort, OG"), field("notes", "")];
  const after = [field("nr", "77"), field("tags", "T"), field("notes", "")];
  const changed = restoreTyping(before, after, [before[1]], before[1]);
  assert.equal(after[1].value, "Testwort, OG");
  assert.deepEqual(changed, [after[1]]);
  assert.equal(after[1].focused, true, "Fokus bleibt im Feld");
  assert.deepEqual(after[1].range, [12, 12], "Schreibmarke bleibt am Ende");
});

test("Felder ohne Kennung nur bei gleich vielen Feldern zuordnen, Haken bleiben unberührt", () => {
  const before = [field("", "a"), field("", "neu")];
  const same = [field("", "a"), field("", "alt")];
  restoreTyping(before, same, [before[1]], null);
  assert.equal(same[1].value, "neu");
  const fewer = [field("", "x")];
  assert.deepEqual(restoreTyping(before, fewer, [before[1]], before[1]), []);
  assert.equal(fewer[0].value, "x");
  const box = field("k", "on", "checkbox");
  assert.deepEqual(restoreTyping([box], [field("k", "off", "checkbox")], [box], null), []);
});
