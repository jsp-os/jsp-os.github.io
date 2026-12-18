import test from "node:test";
import assert from "node:assert/strict";
import { sleepVizCards } from "./sleepviz.js";

// 1.354.0: „Anteile der Phasen“ startet mit der letzten Nacht, wählbar (wie PC 1.0.416)
const t = Date.parse("2026-12-18");
const sleep = [0, 1, 2].map((i) => ({
  id: `s${i}`,
  date: new Date(t - i * 864e5).toISOString().slice(0, 10),
  source: "polar",
  sleepStart: null,
  sleepEnd: null,
  lightS: 12600,
  deepS: i ? 3600 : 3000,
  remS: 5400,
  unrecognizedS: 0,
  interruptionS: 1800,
  hypnogram: null,
  hrSamples: null,
}));
const wearable = { heart: [], sleep, recovery: [], exercises: [], days: [], sleepwise: [], biosensing: [], context: [] };
const card = (pickPhase) =>
  sleepVizCards(wearable, { from: "2026-12-01", to: "2026-12-18", logs: [], goalMin: null, pick: null, pickPhase }).find((c) => c.id === "viz-phase-shares").node;

test("startet mit der letzten Nacht", () => {
  const h = card(null);
  assert.match(h, /Nacht zum 18\.12\.2026/);
  assert.match(h, /<option value="2026-12-18" selected>Letzte Nacht \(18\.12\.2026\)/);
  assert.match(h, /Tief<\/strong> 14 % · 50 min/);
});

test("Durchschnitt und andere Nacht wählbar", () => {
  assert.match(card("avg"), /Ø aus 3 Nächte/);
  assert.match(card("avg"), /<option value="avg" selected>Durchschnitt/);
  assert.match(card("2026-12-17"), /Tief<\/strong> 17 % · 1 h/);
});
