// Tests für pcview.js (Diagramme wie in der PC-Version) – node --test pcview.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { trendSvg } from "./pcview.js";

const axis = (svg) => [...svg.matchAll(/<text x="[\d.]+" y="[\d.]+" text-anchor="end">([^<]*)</g)].map((m) => m[1]).slice(0, 3);
const left = (svg) => Number(/<line x1="([\d.]+)"/.exec(svg)[1]);
const pts = (list) => list.map(([date, value]) => ({ date, value }));

test("Verlauf: Achsenwerte bleiben unterscheidbar (1.186.0)", () => {
  // 10,4 → 10,3 %: mit einer Nachkommastelle stünde zweimal „10,4“ an der Achse
  const svg = trendSvg(pts([["2026-11-27", 10.4], ["2026-11-28", 10.3]]), { decimals: 1 });
  assert.deepEqual(axis(svg), ["10,40", "10,35", "10,30"]);
  // genügt die Genauigkeit des Messwerts, bleibt sie
  assert.deepEqual(axis(trendSvg(pts([["2026-11-20", 86.9], ["2026-11-28", 85.1]]), { decimals: 1 })), ["86,9", "86,0", "85,1"]);
});

test("Verlauf: lange Achsenwerte bekommen links mehr Platz (1.186.0)", () => {
  assert.equal(left(trendSvg(pts([["2026-11-20", 52], ["2026-11-28", 58]]), { decimals: 0 })), 40);
  const big = trendSvg(pts([["2026-11-20", 1234567], ["2026-11-28", 2345678]]), { decimals: 0 });
  assert.ok(left(big) > 50, `links ${left(big)}`);
});
