// Tests Details der Tagessumme am Handy (1.164.0): node --test diarymacros.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import * as D from "./pcdomain.js";
import { macroDetailsHtml } from "./diarymacros.js";
const it = (o) => ({ id: "i", foodId: "f", foodName: "Essen", foodBrand: null, basisUnit: "g", amount: 100, energyKcal: 0, proteinG: 0, carbsG: 0, fatG: 0, fiberG: null, sugarG: null, saturatedFatG: null, saltG: null, portionName: null, portionAmount: null, ...o });
test("Handy: Details der Tagessumme", () => {
  const oil = it({ foodName: "Olivenöl", amount: 10, fatG: 9.1, saturatedFatG: 1.4, monoFatG: 6.7, polyFatG: 0.95, transFatG: 0, energyKcal: 82 });
  const input = { meals: [{ id: "m", label: "Mittag", time: "12:00", items: [oil] }], foods: new Map(), bls: new Map(), supplements: { fat: 1.8, omega3_total: 1800 }, other: { fatG: 0, proteinG: 0, carbsG: 0 }, energyKcal: 100, weightKg: 80 };
  const days = [{ date: "2026-11-26", meals: [{ items: [oil] }] }];
  const closed = macroDetailsHtml(input, days, "2026-11-26", false);
  assert.ok(closed.includes('data-act="macro-toggle"') && !closed.includes("Aufteilung"));
  const html = macroDetailsHtml(input, days, "2026-11-26", true);
  for (const t of ["Aufteilung", "Einfach ungesättigte Fettsäuren", "Mehrfach ungesättigt", "Je Mahlzeit", "Mittag", "Olivenöl", "Aus Supplements", "<svg", "md__bar--mono"]) assert.ok(html.includes(t), t);
  assert.equal(D.macroDetails.macroDetail(input, "fat").totalG.toFixed(1), "10.9");
});
