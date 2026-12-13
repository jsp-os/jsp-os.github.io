import { test } from "node:test";
import assert from "node:assert/strict";
import { pickNextMark } from "./openjump.js";
import { readFileSync } from "node:fs";

test("pickNextMark: erst die erste offene Stelle, dann eine weiter, nach der letzten wieder die erste", () => {
  assert.equal(pickNextMark(0, -1), -1);
  assert.equal(pickNextMark(3, -1), 0);
  assert.equal(pickNextMark(3, 0), 1);
  assert.equal(pickNextMark(3, 2), 0);
});

test("Reiterpunkt trägt den Hinweis zum Sprung", () => {
  for (const f of ["openitems.js", "diary.js"]) {
    const src = readFileSync(new URL(`./${f}`, import.meta.url), "utf8");
    assert.match(src, /class="tab__dot" aria-label="offen" title="[^"]*springt zum nächsten offenen Eintrag/);
  }
});
