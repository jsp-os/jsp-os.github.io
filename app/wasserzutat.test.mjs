// Wasser als Zutat (1.351.0, wie PC 1.0.413): „Wasser“ – schon ab „was“ – steht ganz oben und zählt
// als Getränk zum Wasserhaushalt.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { exactWords, isWaterQuery } from "./bls.js";
import * as D from "./pcdomain.js";

test("Wasser-Suche erkennt Wasser schon ab „was“", () => {
  for (const q of ["was", "Wasser", " wasser ", "Trinkwasser"]) assert.equal(isWaterQuery(q), true, q);
  for (const q of ["wa", "Wassermelone", "salz"]) assert.equal(isWaterQuery(q), false, q);
  assert.ok(exactWords("Trinkwasser").includes("wasser"));
});

test("Trinkwasser zählt zum Wasserhaushalt, eigenes Trinkwasser steht oben", () => {
  const food = { name: "Trinkwasser", basisUnit: "g", proteinG: 0, fatG: 0, carbsG: 0, waterG: 99.9 };
  assert.equal(D.drinkWater.isDrink(food), true);
  assert.equal(D.drinkWater.waterOfAmount(food, 250), 250);
  const src = readFileSync(new URL("food.js", import.meta.url), "utf8");
  assert.match(src, /if \(isWaterQuery\(query\)\)/);
});
