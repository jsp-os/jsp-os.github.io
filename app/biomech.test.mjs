// Biomechanik-Analyse am Handy (1.226.1): Kopie des Hebel-Labors aus public/biomechanik/ (PC) muss gleich bleiben
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

for (const f of ["hebel-labor.html", "hebel-labor.js"]) {
  test(`biomechanik/${f} ist identisch mit dem PC`, () => {
    const pc = readFileSync(new URL(`../public/biomechanik/${f}`, import.meta.url));
    const handy = readFileSync(new URL(`./biomechanik/${f}`, import.meta.url));
    assert.ok(pc.equals(handy), `mobile/biomechanik/${f} weicht von public/biomechanik/${f} ab – neu kopieren`);
  });
}

test("Service Worker hält das Hebel-Labor offline bereit", () => {
  const sw = readFileSync(new URL("./sw.js", import.meta.url), "utf8");
  assert.match(sw, /"biomechanik\/hebel-labor\.html"/);
  assert.match(sw, /"biomechanik\/hebel-labor\.js"/);
});
