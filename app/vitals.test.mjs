// Die 10 Vitalparameter am Handy (1.352.0, wie PC 1.0.414): Zeilen mit Band, Referenzwerte unten.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as D from "./pcdomain.js";

test("Logik kommt aus pcdomain.js", () => {
  const V = D.vitalSigns;
  const rows = V.vitalRows({ btm: new Map(), srt: { value: 8, date: "2026-12-01" }, habits: [], age: 40, today: "2026-12-17" });
  assert.equal(rows.length, 12);
  assert.equal(rows[0].level, "good");
  assert.equal(V.VITAL_REFERENCES.length, 11);
});

test("Karte und Infotext sind eingebunden", () => {
  const src = readFileSync(new URL("longevityview.js", import.meta.url), "utf8");
  assert.match(src, /\$\{vitalsHtml\(db\)\}/);
  assert.match(src, /\$\{vitalRefsHtml\(\)\}`;/);
  assert.match(src, /"vital-open": \(el\) =>/);
});
