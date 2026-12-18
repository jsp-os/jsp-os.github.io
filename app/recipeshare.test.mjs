// Tests: Rezepte teilen am Handy (1.244.0) – node --test recipeshare.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import * as N from "./nutrition.js";
import * as RS from "./recipeshare.js";

let n = 0;
const uuid = () => `00000000-0000-7000-8000-${String(++n).padStart(12, "0")}`;
const now = new Date("2026-12-06T18:00:00Z");

const food = (id, name, brand, kcal, extra = {}) => ({
  id, name, brand, basis_unit: "g", energy_kcal: kcal, protein_g: 10, carbs_g: 20, fat_g: 5, fiber_g: 2,
  sugar_g: 3, saturated_fat_g: 1, salt_g: 0.1, portion_name: null, portion_amount: null, archived: 0,
  created_at: "", updated_at: "", ...extra,
});

const model = (name, items, extra = {}) => ({
  id: `r-${name}`, name, kind: "recipe", servings: 4, notes: "Gut umrühren", archived: false,
  items: items.map(([f, amount]) => ({ id: `i-${f.id}`, foodId: f.id, foodName: f.name, foodBrand: f.brand, basisUnit: "g", amount,
    energyKcal: (f.energy_kcal * amount) / 100, proteinG: 0, carbsG: 0, fatG: 0, fiberG: null })),
  supplements: [], ...extra,
});

test("Teilen → Datei im PC-Format, gleiche Zutat nur einmal", () => {
  const hafer = food("f1", "Haferflocken", "Kölln", 370, { aminos: '{"leucine":1.2}', portion_name: "Tasse", portion_amount: 40 });
  const milch = food("f2", "Milch", null, 64);
  const foods = new Map([[hafer.id, hafer], [milch.id, milch]]);
  const p = RS.buildShare([model("Porridge", [[hafer, 80], [milch, 250]]), model("Overnight Oats", [[hafer, 60]])], foods, "2026-12-06");
  assert.equal(p.format, "lifespan-rezepte");
  assert.equal(p.version, 1);
  assert.equal(p.foods.length, 2);
  assert.equal(p.foods[0].energyKcal, 370);
  assert.equal(p.foods[0].aminos.leucine, 1.2);
  assert.equal(p.recipes[1].items[0].food, 0);
  assert.deepEqual(RS.parseShare(JSON.stringify(p)).recipes.map((r) => r.name), ["Porridge", "Overnight Oats"]);
  assert.equal(RS.shareFileName([{ name: "Porridge & Co." }]), "Porridge  Co.lsrezept");
  assert.equal(RS.shareFileName([{ name: "A" }, { name: "B" }]), "2 Rezepte.lsrezept");
});

test("Datei prüfen: falsches Format, neuere Version, kaputte Zutat", () => {
  assert.throws(() => RS.parseShare("kein json"), /kein lesbares JSON/);
  assert.throws(() => RS.parseShare('{"format":"x"}'), /keine JSP-OS-Rezepte/);
  assert.throws(() => RS.parseShare('{"format":"lifespan-rezepte","version":2,"foods":[],"recipes":[{}]}'), /neueren/);
  assert.throws(
    () => RS.parseShare('{"format":"lifespan-rezepte","version":1,"foods":[],"recipes":[{"name":"A","items":[{"food":0,"amount":1}]}]}'),
    /Zutat fehlt/,
  );
});

test("Übernehmen: vorhandene Zutat verknüpft, fehlende angelegt, Name mit Nummer, Supplement nur wenn vorhanden", () => {
  const hafer = food("pc-hafer", "Haferflocken", "Kölln", 370);
  const catalog = { nutrition: { foods: [hafer], barcodes: {}, meals: [], recipeNames: ["Porridge"] } };
  const local = N.emptyLocal();
  // Datei wie vom PC (camelCase, Kennungen fehlen)
  const datei = JSON.stringify({
    format: "lifespan-rezepte", version: 1, createdAt: "2026-12-06",
    foods: [
      { name: "haferflocken", brand: "kölln", basisUnit: "g", energyKcal: 999, proteinG: 1, carbsG: 1, fatG: 1, fiberG: null, sugarG: null, saturatedFatG: null, saltG: null, portionName: null, portionAmount: null },
      { name: "Mandelmus", brand: null, basisUnit: "g", energyKcal: 640, proteinG: 21, carbsG: 7, fatG: 55, fiberG: 9, sugarG: 4, saturatedFatG: 4.5, saltG: 0, monoFatG: 35, aminos: { leucine: 1.5 }, portionName: "EL", portionAmount: 15 },
    ],
    recipes: [{ name: "Porridge", kind: "recipe", servings: 2, notes: null, items: [{ food: 0, amount: 80 }, { food: 1, amount: 15 }], supplements: [{ name: "Kreatin", amount: 5 }, { name: "Gibt es nicht", amount: 1 }] }],
  });
  const payload = RS.parseShare(datei);
  const supps = new Map([["s1", { id: "s1", name: "Kreatin", unit: "g" }]]);
  const plan = RS.planImport(payload, N.allFoods(catalog, local).values(), ["Porridge"], supps.values());
  assert.equal(plan.bekannteLebensmittel, 1);
  assert.deepEqual(plan.neueLebensmittel.map((f) => f.name), ["Mandelmus"]);
  assert.equal(plan.rezepte[0].nameVergeben, true);
  assert.deepEqual(plan.fehlendeSupplemente, ["Gibt es nicht"]);

  const res = RS.importShare(catalog, local, payload, supps, { uuid, now });
  assert.equal(res.newFoods, 1);
  assert.deepEqual(res.names, ["Porridge (2)"]);
  const mandel = Object.values(local.foods)[0].row;
  assert.equal(mandel.name, "Mandelmus");
  assert.equal(mandel.portion_name, "EL");
  assert.equal(mandel.mono_fat_g, 35);
  assert.equal(JSON.parse(mandel.aminos).leucine, 1.5);
  const r = Object.values(local.recipes)[0];
  assert.equal(r.row.servings, 2);
  assert.equal(r.sent, false);
  assert.equal(r.items[0].food_id, "pc-hafer"); // vorhandenes Lebensmittel unverändert verknüpft
  assert.equal(r.items[1].food_id, mandel.id);
  assert.deepEqual(r.supplements.map((s) => [s.supplement_id, s.amount]), [["s1", 5]]);
  assert.equal(catalog.nutrition.foods[0].energy_kcal, 370);
  // geht wie Selbstangelegtes an den PC
  const t = N.nutritionTables(catalog, local);
  assert.ok(JSON.stringify([...(t.recipe?.values?.() ?? t.recipe ?? [])]).includes("Porridge (2)"));
});

test("Ungültige Werte: nichts wird angelegt", () => {
  const catalog = { nutrition: { foods: [], barcodes: {}, meals: [], recipeNames: [] } };
  const local = N.emptyLocal();
  const payload = RS.parseShare(JSON.stringify({
    format: "lifespan-rezepte", version: 1, createdAt: "",
    foods: [
      { name: "Gut", brand: null, basisUnit: "g", energyKcal: 100, proteinG: 1, carbsG: 1, fatG: 1, fiberG: null, sugarG: null, saturatedFatG: null, saltG: null, portionName: null, portionAmount: null },
      { name: "Kaputt", brand: null, basisUnit: "g", energyKcal: 5000, proteinG: 1, carbsG: 1, fatG: 1, fiberG: null, sugarG: null, saturatedFatG: null, saltG: null, portionName: null, portionAmount: null },
    ],
    recipes: [{ name: "X", kind: "meal", servings: 1, notes: null, items: [{ food: 0, amount: 10 }, { food: 1, amount: 10 }] }],
  }));
  assert.throws(() => RS.importShare(catalog, local, payload, new Map(), { uuid, now }), /Kaputt/);
  assert.deepEqual(local.foods, {});
  assert.deepEqual(local.recipes, {});
});

test("Hin und zurück: Handy-Datei lässt sich wieder übernehmen", () => {
  const quark = food("q", "Magerquark", null, 67, { basis_unit: "g" });
  const p = RS.buildShare([model("Quarkspeise", [[quark, 250]], { kind: "meal", servings: 1 })], new Map([["q", quark]]), "2026-12-06");
  const catalog = { nutrition: { foods: [], barcodes: {}, meals: [], recipeNames: [] } };
  const local = N.emptyLocal();
  const res = RS.importShare(catalog, local, RS.parseShare(JSON.stringify(p)), new Map(), { uuid, now });
  assert.equal(res.recipes, 1);
  const neu = Object.values(local.foods)[0].row;
  assert.equal(neu.energy_kcal, 67);
  assert.equal(Object.values(local.recipes)[0].row.kind, "meal");
});

test("Teilen als Text (1.305.0): gleicher Text wie am PC, WhatsApp- und Mail-Link", () => {
  const reis = food("f1", "Reis", null, 350);
  const sosse = food("f2", "Hausgemachte Soße", "Eigene", 120);
  const m = model("Chili", [[reis, 250], [sosse, 400]]);
  const p = RS.buildShare([m], new Map([[reis.id, reis], [sosse.id, sosse]]), "2026-12-14");
  const t = RS.shareText(p);
  assert.match(t, /Chili \(Rezept · 4 Portionen\)/);
  assert.match(t, /Je Portion: 339 kcal/);
  assert.match(t, /• Hausgemachte Soße \(Eigene\) – 400 g/);
  assert.ok(t.endsWith("Geteilt mit Jumyō Stark Prinzip"));
  assert.equal(RS.shareSubject(p), "Rezept: Chili");
  assert.equal(RS.mailtoUrl("Rezept: Chili", "x"), "mailto:?subject=Rezept%3A%20Chili&body=x");
  assert.ok(RS.whatsappUrl("a b").startsWith("https://wa.me/?text=a%20b"));
  assert.ok(decodeURIComponent(RS.whatsappUrl("a".repeat(5000)).slice(20)).length <= RS.SHARE_LINK_MAX);
});

test("Meal teilen (1.358.0): angehakte Zeilen als Vorlage, beim Empfänger nur Lebensmittel anlegen", () => {
  const waffel = food("w", "Maiswaffeln gesalzen", "BLS 4.0", 390);
  const nuss = food("n", "Walnuss", null, 720);
  const p = RS.buildMealShare([{ food: waffel, amount: 29 }, { food: nuss, amount: 15 }, { food: waffel, amount: 0 }], "Snacks 18.12.2026", "2026-12-18");
  assert.equal(p.recipes.length, 1);
  assert.equal(p.recipes[0].kind, "meal");
  assert.deepEqual(p.recipes[0].items, [{ food: 0, amount: 29 }, { food: 1, amount: 15 }]);
  // gleiche Datei wie am PC: lässt sich prüfen und als Text teilen
  const back = RS.parseShare(JSON.stringify(p));
  assert.match(RS.shareText(back), /• Maiswaffeln gesalzen \(BLS 4\.0\) – 29 g/);
  // Empfänger hat die Walnuss schon, die Waffel nicht
  const catalog = { nutrition: { foods: [food("pc-n", "walnuss", null, 700)], barcodes: {}, meals: [], recipeNames: [] } };
  const local = N.emptyLocal();
  const { idOf, newFoods } = RS.ensureFoods(catalog, local, back, { uuid, now });
  assert.equal(newFoods, 1);
  assert.equal(idOf(1), "pc-n");
  const neu = N.allFoods(catalog, local).get(idOf(0));
  assert.equal(neu.name, "Maiswaffeln gesalzen");
  assert.equal(Number(neu.energy_kcal), 390);
  // keine Vorlage angelegt
  assert.equal(Object.keys(local.recipes ?? {}).length, 0);
});
