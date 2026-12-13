import { test } from "node:test";
import assert from "node:assert/strict";
import * as O from "./off.js";
import { emptyForm } from "./nutrition.js";
import { foodRow } from "./vendor.js";

// Gleiche Testzeilen wie `core/src/off.rs` (liest_prueft_und_findet_produkte)
const HEADER = "code\tname\tmarke\tmenge\tportion\tkcal\tfett\tgesaettigt\tkh\tzucker\tballaststoffe\teiweiss\tsalz\tgeaendert";
const tsv = (rows) => [HEADER, ...rows].join("\n") + "\n";

test("Open Food Facts (1.58.0): Prüfregeln wie im Rust-Kern", () => {
  const c = O.prepare(
    tsv([
      "4061458027519\tSkyr Natur\tMilbona, Lidl\t500 g\t150 g\t65\t0.2\t0.1\t4\t4\t\t11\t0.1\t1700000000",
      "4061458027519\tDoppelt\tX\t\t\t65\t0.2\t\t4\t\t\t11\t\t1",
      "4061458027512\tFalsche Prüfziffer\tX\t\t\t65\t0.2\t\t4\t\t\t11\t\t1",
      "40084107\tCola\tCoca-Cola\t1,5 l\t250ml\t42\t0\t0\t10.6\t10.6\t\t0\t0\t1",
      "4000000000001\tkcal falsch\tX\t\t\t400\t1\t\t10\t\t\t10\t\t1",
      "4000000000018\tZucker zu hoch\tX\t\t\t100\t1\t\t10\t12\t\t10\t\t1",
      "4000000000025\tOhne Fett\tX\t\t\t100\t\t\t10\t\t\t10\t\t1",
      "",
    ]),
  );
  assert.equal(O.count(c), 2);
  assert.equal(c.skipped, 5);
  const skyr = O.byCode(c, "4061458027519");
  assert.equal(skyr.brand, "Milbona");
  assert.equal(skyr.basisUnit, "g");
  assert.equal(skyr.portionAmount, 150);
  assert.equal(skyr.macroKcal, 9 * 0.2 + 4 * 4 + 4 * 11);
  const cola = O.byCode(c, "40084107");
  assert.equal(cola.basisUnit, "ml");
  assert.equal(cola.portionAmount, 250);
  assert.deepEqual(O.searchOff(c, "skyr milbona").map((p) => p.code), ["4061458027519"]);
  assert.deepEqual(O.searchOff(c, "MILBONA").map((p) => p.code), ["4061458027519"]);
  assert.deepEqual(O.searchOff(c, "4008 4107").map((p) => p.code), ["40084107"]);
  assert.deepEqual(O.searchOff(c, "s"), []);
  assert.throws(() => O.prepare("code\tname\n1\tx"), /unvollständig/);
});

test("Open Food Facts: Hilfsfunktionen", () => {
  assert.ok(O.validCode("4061458027519"));
  assert.ok(!O.validCode("4061458027512"));
  assert.ok(!O.validCode("12345"));
  assert.equal(O.basisOf("75 cl"), "ml");
  assert.equal(O.basisOf("0,33L"), "ml");
  assert.equal(O.basisOf("500 g"), "g");
  assert.equal(O.basisOf("2 Liter"), "ml");
  assert.equal(O.basisOf("1 Lolli"), "g");
  assert.equal(O.parseAmount("1 Riegel (40 g)", "g"), 40);
  assert.equal(O.parseAmount("0,25 l", "ml"), 250);
  assert.equal(O.parseAmount("2 Stück", "g"), null);
  assert.equal(O.normalize("Müsli Größe"), "musli grosse");
  assert.equal(O.kcalDeviation({ energyKcal: 110, macroKcal: 100 }), 10);
});

test("Open Food Facts: Formular ist bearbeitbar und lässt sich speichern", () => {
  const c = O.prepare(tsv(["4061458027519\tSkyr Natur\tMilbona\t500 g\t150 g\t65.4\t0.2\t0.1\t4\t4\t\t11\t0.1\t1"]));
  const p = O.byCode(c, "4061458027519");
  const f = O.offToForm(p, emptyForm());
  assert.equal(f.name, "Skyr Natur");
  assert.equal(f.brand, "Milbona");
  assert.equal(f.values.energyKcal, "65");
  assert.equal(f.values.fatG, "0,2");
  assert.equal(f.values.fiberG, "");
  assert.equal(f.portionName, "Portion");
  assert.equal(f.portionAmount, "150");
  assert.equal(f.barcode, "4061458027519");
  assert.match(f.notes, /Open Food Facts \(ODbL\).*Strichcode 4061458027519.*Packung 500 g/);
  // Die geprüften Werte passen zu den Regeln eigener Lebensmittel
  const n = (t) => (t === "" ? null : Number(t.replace(",", ".")));
  const row = foodRow(
    { name: f.name, brand: f.brand, basisUnit: f.basis, ...Object.fromEntries(Object.entries(f.values).map(([k, v]) => [k, n(v)])), portionName: f.portionName, portionAmount: n(f.portionAmount), notes: f.notes },
    "id",
    "2026-11-19T00:00:00.000Z",
  );
  assert.equal(row.energy_kcal, 65);
});

test("Open Food Facts (1.170.0): weitere Angaben wie im Rust-Kern", () => {
  const H = `${HEADER}\teinfach\tmehrfach\ttrans\tstaerke`;
  const c = O.prepare(
    [
      H,
      "4006381333931\tHaferflocken\tKoelln\t500 g\t40 g\t372\t7\t1.3\t58.7\t0.7\t10\t13.5\t0\t1\t2.5\t2.9\t0\t57.8",
      "4061458027519\tSkyr Natur\tMilbona\t500 g\t150 g\t63\t0.2\t0.1\t3.9\t3.9\t\t11\t0.1\t1\t0.5\t0.3\t\t2",
    ].join("\n"),
  );
  const oats = O.byCode(c, "4006381333931");
  assert.deepEqual([oats.monoFatG, oats.polyFatG, oats.transFatG, oats.starchG], [2.5, 2.9, 0, 57.8]);
  const skyr = O.byCode(c, "4061458027519");
  assert.deepEqual([skyr.monoFatG, skyr.polyFatG, skyr.starchG], [null, null, null]);
  const form = O.offToForm(oats, emptyForm());
  assert.equal(form.details.monoFatG, "2,5");
  assert.equal(form.details.starchG, "57,8");
  // ältere Liste ohne die Spalten
  const old = O.prepare(tsv(["4006381333931\tHaferflocken\tKoelln\t500 g\t40 g\t372\t7\t1.3\t58.7\t0.7\t10\t13.5\t0\t1"]));
  assert.equal(O.byCode(old, "4006381333931").monoFatG, null);
});
