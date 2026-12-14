import { test } from "node:test";
import assert from "node:assert/strict";
import * as B from "./bls.js";

const data = {
  source: "BLS 4.0",
  citation: "Max Rubner-Institut (2025)",
  license: "CC BY 4.0",
  basis: "je 100 g essbarer Anteil",
  origins: ["Analyse", "Literatur"],
  nutrients: ["ENERCC", "PROT625", "CHO", "FAT", "FIBT", "SUGAR", "FASAT", "NACL"].map((code) => ({ code, name: code, nameEn: code, unit: code === "ENERCC" ? "kcal" : "g", group: "Makro" })),
  foods: [
    ["C133000", "Hafer Flocken", "Oat flakes", null, [348, 13.22, 53.3, 6.65, 10.98, 0.74, 1.34, 0], [0, 0, 0, 0, 0, 0, 0, 1]],
    ["T410100", "Lachs roh", "Salmon raw", "Zuchtlachs", [180, 19.9, 0, 11.2, "<LOD", null, 2.5, 0.1], [0, 0, 0, 0, 0, 0, 0, 0]],
    ["X1", "Ohne Fett", "No fat", null, [100, 1, 1, null, null, null, null, null], []],
    ["X2", "Kaputt", "Broken", null, [100, 1, 1, 1, null, null, 5, null], []],
  ],
};

test("BLS (1.30.0): Suche, Übernahme wie blsFoodInput, Kennzeichen und fehlende Werte", () => {
  const b = B.prepare(data);
  assert.equal(B.searchBls(b, "haferflocken")[0].code, "C133000", "ohne Leerzeichen gefunden");
  assert.equal(B.searchBls(b, "salmon")[0].code, "T410100", "englischer Name");
  const ok = B.takeover(b, B.foodByCode(b, "T410100"), { id: "0199aaaa-0000-7000-8000-000000000001", now: new Date("2026-11-14T10:00:00Z") });
  assert.equal(ok.ok, true);
  assert.equal(ok.row.brand, "BLS 4.0");
  assert.equal(ok.row.fiber_g, 0, "Kennzeichen → 0");
  assert.equal(ok.row.sugar_g, null, "keine Angabe bleibt leer");
  assert.match(ok.row.notes, /Code T410100.*Als 0 übernommen: Ballaststoffe \(unter Nachweisgrenze\)\. Zuchtlachs/);
  assert.match(B.takeover(b, B.foodByCode(b, "X1"), { id: "0199aaaa-0000-7000-8000-000000000002" }).message, /fehlt: Fett/);
  assert.match(B.takeover(b, B.foodByCode(b, "X2"), { id: "0199aaaa-0000-7000-8000-000000000003" }).message, /Gesättigte Fettsäuren/);
  const g = B.groups(b, B.foodByCode(b, "T410100"));
  assert.equal(g[0].items.length, 7, "ohne Angabe ausgeblendet");
  assert.equal(B.describe(g[0].items.find((i) => i.nutrient.code === "FIBT")), "unter Nachweisgrenze");
});

test("BLS (1.305.0): „Salz“ findet Speisesalz vor gesalzenen Lebensmitteln", () => {
  const b = B.prepare({
    ...data,
    foods: [
      ["A1", "Salzburger Nockerl gebacken", "Salzburg dumplings", null, [200, 5, 30, 5, 0, 0, 0, 0], []],
      ["A2", "Speisesalz/Siedesalz/Tafelsalz", "Salt", null, [0, 0, 0, 0, 0, 0, 0, 99], []],
    ],
  });
  assert.equal(B.searchBls(b, "Salz")[0].code, "A2");
  assert.deepEqual(B.exactWords("Eier gekocht, gesalzen"), []);
});
