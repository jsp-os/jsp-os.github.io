import { test } from "node:test";
import assert from "node:assert/strict";
import { foldSearch, matchesSearch, searchTerms } from "./textsearch.js";

test("Suche: Bindestrich, ß, ae und ohne Leerzeichen (wie PC 1.0.366)", () => {
  assert.equal(foldSearch("Vital-Universal (WIBERG)"), "vital universal wiberg");
  assert.ok(matchesSearch("Vital-Universal", "vital universal"));
  assert.ok(matchesSearch("Vital-Universal", "vitaluniversal"));
  assert.ok(matchesSearch("Vital Universal", "vital-universal"));
  assert.ok(matchesSearch("Weißbier", "weissbier"));
  assert.ok(matchesSearch("Weissbier", "weißbier"));
  assert.ok(matchesSearch("Käse Aufschnitt", "kaese"));
  assert.ok(matchesSearch("Müsli", "muesli"));
  assert.ok(matchesSearch("Erdnuss-Butter", "erdnussbutter"));
  assert.ok(!matchesSearch("Vital-Universal", "vital salz"));
  assert.equal(searchTerms("  ").length, 0);
});

test("Suche 1.304.0: Tippfehler, andere Wörter, Mehrzahl, Merkmale, Filter, Zahlen", async () => {
  const { rankedSearch, foodValues, highlightHtml, parseQuery } = await import("./textsearch.js");
  const foods = [
    { name: "Haferflocken", energy_kcal: 372, protein_g: 13 },
    { name: "Speisequark", energy_kcal: 67, protein_g: 12 },
    { name: "Banane", energy_kcal: 89, protein_g: 1 },
    { name: "Erbsenprotein", notes: "vegan", energy_kcal: 380, protein_g: 80 },
    { name: "Milch 1,5 %", energy_kcal: 47, protein_g: 3.4 },
  ];
  const get = (f) => ({ name: f.name, notes: f.notes, values: foodValues(f) });
  const names = (q) => rankedSearch(foods, q, get).map((h) => h.item.name);
  assert.deepEqual(names("hafeflocken"), ["Haferflocken"]);
  assert.deepEqual(names("topfen"), ["Speisequark"]);
  assert.deepEqual(names("bananen"), ["Banane"]);
  assert.deepEqual(names("vegan"), ["Erbsenprotein"]);
  assert.deepEqual(names("protein>50"), ["Erbsenprotein"]);
  assert.deepEqual(names("milch 1.5%"), ["Milch 1,5 %"]);
  assert.equal(highlightHtml("Speisequark", parseQuery("quark"), (s) => s), "Speise<strong>quark</strong>");
});
