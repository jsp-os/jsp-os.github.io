import { test } from "node:test";
import assert from "node:assert/strict";
import * as V from "./vendor.js";
import * as SP from "./supplements.js";
import * as N from "./nutrition.js";
import * as P from "./pcdb.js";

let n = 0;
const uuid = () => `0199aaaa-bbbb-7ccc-8ddd-${String(++n).padStart(12, "0")}`;
const T = "2026-11-10T08:00:00.000Z";

const pkgFile = (over = {}) => ({
  format: "lifespan-os-paket",
  version: 1,
  package: { key: "test-hersteller", manufacturer: "Test", title: "Test – Pakete", version: "2026.11.01", source: "https://example.org" },
  fields: [
    { key: "custom_abc123", group: "plants", label: "Testextrakt", unit: "mg" },
    { key: "magnesium", group: "minerals", label: "Magnesium", unit: "g" },
  ],
  foods: [
    { id: "0199aaaa-0000-7000-8000-000000000001", name: "Riegel", brand: "Test", basisUnit: "g", energyKcal: 400, proteinG: 30, carbsG: 40, fatG: 10, fiberG: null, sugarG: 20, saturatedFatG: 3, saltG: 0.5, portionName: "Riegel", portionAmount: 45, notes: null },
    { id: "0199aaaa-0000-7000-8000-000000000002", name: "Kaputt", brand: "Test", basisUnit: "g", energyKcal: 400, proteinG: 30, carbsG: 10, fatG: 10, fiberG: null, sugarG: 20, saturatedFatG: null, saltG: null, portionName: null, portionAmount: null, notes: null },
    { id: "pc-food", name: "Haferflocken", brand: "", basisUnit: "g", energyKcal: 370, proteinG: 13, carbsG: 59, fatG: 7, portionName: null, portionAmount: null, notes: null },
  ],
  supplements: [
    { id: "0199aaaa-0000-7000-8000-000000000011", name: "Magnesium Plus", manufacturer: "Test", unit: "Kapsel(n)", servingAmount: 2, dailyDose: true, notes: null, values: { magnesium: 300, custom_abc123: 50, energy: 1 } },
    { id: "0199aaaa-0000-7000-8000-000000000012", name: "vitamin d", manufacturer: "Test", unit: "Tropfen", servingAmount: 1, values: { vit_d: 20 } },
  ],
  ...over,
});

const catalog = () => ({
  nutrition: { foods: [{ id: "pc-food-1", name: "Haferflocken", brand: "", basis_unit: "g", energy_kcal: 370, protein_g: 13, carbs_g: 59, fat_g: 7, archived: 0 }], meals: [] },
  pc: {
    supplement: [{ id: "pc-s", name: "Vitamin D", unit: "Tropfen", serving_amount: 1, daily_dose: 0, archived: 0, created_at: T, updated_at: T }],
    supplement_value: [],
    nutrient_field: [],
    vendor_package: [],
  },
});

test("Herstellerpakete (1.27.0): Datei prüfen", () => {
  assert.throws(() => V.parsePackage("{}"), /kein Hersteller-Paket/);
  assert.throws(() => V.parsePackage({ ...pkgFile(), version: 2 }), /neuere Version/);
  assert.throws(() => V.parsePackage(pkgFile({ package: { ...pkgFile().package, key: "Groß" } })), /Schlüssel/);
  assert.throws(() => V.parsePackage(pkgFile({ foods: [], supplements: [] })), /keine Einträge/);
  assert.equal(V.parsePackage(JSON.stringify(pkgFile())).package.key, "test-hersteller");
});

test("Herstellerpakete (1.27.0): Vorschau, Installieren, Senden, Zurücknehmen", () => {
  const cat = catalog();
  const food = N.emptyLocal();
  const supp = SP.emptySupp();
  const db = P.makeDb(cat, { supp: SP.phoneSupp(supp) });
  const plan = V.planInstall(V.parsePackage(pkgFile()), { foods: db.foods, supplements: db.supplements, fields: db.nutrientFields, installed: null, uuid, now: new Date(T) });
  assert.deepEqual(plan.foods, { inFile: 3, added: 1, kept: 1, completed: 0 });
  assert.equal(plan.skipped.length, 1);
  assert.match(plan.skipped[0], /Kaputt.*Zucker/);
  assert.deepEqual(plan.supplements, { inFile: 2, added: 1, kept: 1, completed: 0 }, "„vitamin d“ = „Vitamin D“ (Groß/klein egal)");
  assert.deepEqual(plan.fieldsAdded, ["Testextrakt"]);
  assert.equal(plan.fieldsSkipped.length, 1, "Magnesium hier mg, im Paket g");
  assert.deepEqual(plan.newSupps[0].values, { custom_abc123: 50, energy: 1 }, "Magnesium-Wert ausgelassen");

  V.applyInstall(plan, food, supp, { uuid, now: new Date(T) });
  assert.equal(N.unsentCount(food), 0, "Paket-Lebensmittel zählen nicht einzeln");
  assert.equal(SP.unsentSupp(supp), 1, "das Paket zählt einmal");

  const db2 = P.makeDb(cat, { foods: Object.values(food.foods).map((f) => [f.row.id, f.row]), supp: SP.phoneSupp(supp) });
  assert.ok(db2.supplements.has("0199aaaa-0000-7000-8000-000000000011"));
  assert.ok(db2.nutrientFields.some((f) => f.key === "custom_abc123"));
  assert.equal(SP.searchSupplements(db2, "magnesium plus")[0].id, "0199aaaa-0000-7000-8000-000000000011");

  const t = SP.suppTables(supp, db2, { now: new Date(T) });
  assert.equal(t.vendor_package[0].package_key, "test-hersteller");
  assert.equal(t.vendor_package_item.length, 2, "neues Lebensmittel und neues Supplement");
  assert.equal(t.supplement[0].daily_dose, 1);
  assert.equal(t.supplement_value.length, 2);
  assert.equal(t.nutrient_field[0].key, "custom_abc123");
  assert.equal(N.nutritionTables(cat, food).food.length, 1);

  // Nochmal installieren: nichts Neues
  const again = V.planInstall(V.parsePackage(pkgFile()), { foods: db2.foods, supplements: db2.supplements, fields: db2.nutrientFields, installed: supp.packages["test-hersteller"].row, uuid });
  assert.equal(again.foods.added + again.supplements.added, 0);
  assert.equal(again.installedVersion, "2026.11.01");

  // Zurücknehmen; verwendetes Lebensmittel bleibt
  const r = V.removeLocalPackage("test-hersteller", food, supp, (kind) => kind === "food");
  assert.deepEqual(r, { removed: 1, kept: 1 });
  assert.equal(Object.keys(supp.supplements).length, 0);
  assert.equal(Object.keys(supp.fields).length, 0);
  assert.equal(supp.packages["test-hersteller"], undefined);
});

test("Paketzeile mit Fettsäuren, Stärke und Wasser (Schema 80, wie PC 1.0.228)", () => {
  const row = V.foodRow(
    { name: "Haferflocken", brand: "Test", basisUnit: "g", energyKcal: 372, proteinG: 13.5, carbsG: 58.7, fatG: 7, monoFatG: 2.3, polyFatG: 2.9, starchG: 52.6, waterG: 9.3 },
    "00000000-0000-4000-8000-000000000001",
    "2026-11-26T14:00:00.000Z",
  );
  assert.deepEqual([row.mono_fat_g, row.poly_fat_g, row.trans_fat_g, row.starch_g, row.water_g], [2.3, 2.9, null, 52.6, 9.3]);
  assert.throws(() => V.foodRow({ name: "X", basisUnit: "g", energyKcal: 1, proteinG: 0, carbsG: 0, fatG: 0, waterG: 101 }, "00000000-0000-4000-8000-000000000002", "2026-11-26T14:00:00.000Z"), /Wasser/);
});

test("Neue Paketversion ergänzt fehlende Werte, Aminosäuren, Quelle (1.165.0, wie PC 1.0.230)", () => {
  const cat = catalog();
  const food = N.emptyLocal();
  const supp = SP.emptySupp();
  const id = "0199aaaa-0000-7000-8000-000000000001";
  const sid = "0199aaaa-0000-7000-8000-000000000011";
  const old = { id, name: "Riegel", brand: "Test", basis_unit: "g", energy_kcal: 400, protein_g: 30, carbs_g: 40, fat_g: 10, fiber_g: null, sugar_g: 25, saturated_fat_g: 3, salt_g: 0.5, aminos: '{"leucine":2}', notes: "Eigene Notiz.", archived: 0, created_at: T, updated_at: T };
  cat.nutrition.foods.push(old);
  cat.pc.supplement.push({ id: sid, name: "Magnesium Plus", unit: "Kapsel(n)", serving_amount: 2, daily_dose: 1, notes: null, archived: 0, created_at: T, updated_at: T });
  cat.pc.supplement_value.push({ supplement_id: sid, nutrient: "magnesium", amount: 0.3 });
  const db = P.makeDb(cat, { supp: SP.phoneSupp(supp) });
  const file = pkgFile();
  file.foods[0] = { ...file.foods[0], fiberG: 4, sugarG: 20, aminos: { leucine: 3, valine: 1.5 }, notes: "Angaben laut Hersteller. Quelle: https://example.org/riegel (Stand 26.11.2026). Aminosäuren laut Produktseite je 100 g (ergänzt 26.11.2026)." };
  file.supplements[0] = { ...file.supplements[0], values: { magnesium: 999, energy: 1 } };
  const plan = V.planInstall(V.parsePackage(file), { foods: db.foods, supplements: db.supplements, supValues: db.supValues, fields: db.nutrientFields, installed: null, uuid, now: new Date(T), complete: true });
  assert.equal(plan.foods.completed, 1);
  const row = plan.completedFoods[0];
  assert.equal(row.fiber_g, 4, "fehlender Wert ergänzt");
  assert.equal(row.sugar_g, 25, "eigener Wert bleibt");
  assert.deepEqual(JSON.parse(row.aminos), { leucine: 2, valine: 1.5 }, "vorhandene Aminosäure bleibt");
  assert.match(row.notes, /^Eigene Notiz\. Quelle: https:\/\/example\.org\/riegel \(Stand 26\.11\.2026\)\. Aminosäuren laut Produktseite/);
  assert.equal(plan.supplements.completed, 1);
  assert.equal(plan.completedSupps[0].values.magnesium, 0.3, "vorhandener Wert bleibt");
  assert.equal(plan.completedSupps[0].values.energy, 1, "fehlender Wert ergänzt");
  V.applyInstall(plan, food, supp, { uuid, now: new Date(T) });
  assert.equal(food.foods[id].row.fiber_g, 4);
  assert.equal(food.foods[id].sent, false);
  assert.equal(V.completingNotes("x https://example.org/riegel", "Quelle: https://example.org/riegel (Stand 1.1.2026)."), null);
  // Zutaten der Küchengewürz-Mischungen (1.270.0)
  const mix = "Gewürzmischungen. Zutaten (typische Zusammensetzung, kann je nach Hersteller abweichen): Kreuzkümmel, Zimt. Nährwerte nicht bekannt.";
  const added = V.completingNotes("Gewürzmischungen. Nährwerte nicht bekannt.", mix);
  assert.ok(added.endsWith("abweichen): Kreuzkümmel, Zimt."));
  assert.equal(V.completingNotes(added, mix), null);
});

test("Aminosäuren im Lebensmittel-Formular und in Paketzeilen (Schema 81)", () => {
  const f = N.emptyForm();
  Object.assign(f, { name: "Whey", basis: "g" });
  f.values = { ...f.values, energyKcal: "380", proteinG: "80", carbsG: "5", fatG: "5" };
  f.aminos = { leucine: "8,123", valine: "4", histidine: "" };
  const ok = N.checkForm(f);
  assert.equal(ok.ok, true);
  assert.equal(ok.values.aminos, '{"leucine":8.123,"valine":4}');
  const back = N.foodToForm({ ...ok.values, id: "x", aminos: ok.values.aminos });
  assert.equal(back.aminos.leucine, "8,123");
  f.aminos = { leucine: "60", valine: "60" };
  assert.equal(N.checkForm(f).ok, false);
  f.aminos = { leucine: "abc" };
  assert.ok(N.checkForm(f).errors["a.leucine"]);
  const row = V.foodRow({ name: "W", brand: "", basisUnit: "g", energyKcal: 380, proteinG: 80, carbsG: 5, fatG: 5, aminos: { valine: 4.1, leucine: 8.5, foo: 1 } }, "id", T);
  assert.equal(row.aminos, '{"leucine":8.5,"valine":4.1}');
  assert.throws(() => V.foodRow({ name: "W", brand: "", basisUnit: "g", energyKcal: 1, proteinG: 1, carbsG: 1, fatG: 1, aminos: { leucine: 101 } }, "id", T), /höchstens 100/);
  const item = P.mealItem(P.makeDb({ nutrition: { foods: [{ ...row, id: "fid", archived: 0 }], meals: [] }, pc: {} }, {}), { food_id: "fid", amount: 50 });
  assert.equal(item.aminos.leucine, 4.25);
});

test("Strichcodes aus dem Paket und Herkunftssatz Open Food Facts (1.303.1, wie PC 1.0.364)", () => {
  const cat = catalog();
  const food = N.emptyLocal();
  const supp = SP.emptySupp();
  const db = P.makeDb(cat, { supp: SP.phoneSupp(supp) });
  const pkg = pkgFile();
  pkg.foods[0].barcodes = ["4069366486145", "40170725", "123"];
  const plan = V.planInstall(V.parsePackage(JSON.stringify(pkg)), {
    foods: db.foods, supplements: db.supplements, fields: db.nutrientFields, installed: null, uuid, now: new Date(T),
    barcodes: { "40170725": "pc-food-1" },
  });
  assert.deepEqual(plan.barcodes, [{ code: "4069366486145", foodId: "0199aaaa-0000-7000-8000-000000000001" }], "ungültiger und schon vergebener Code fehlen");
  V.applyInstall(plan, food, supp, { uuid, now: new Date(T) });
  assert.equal(N.foodByBarcode(cat, food, "4069366486145")?.id, "0199aaaa-0000-7000-8000-000000000001");
  assert.equal(N.unsentCount(food), 0, "Paket-Strichcodes gehen nicht einzeln an den PC");
  const note = "Ergänzt aus Open Food Facts (Code 4069366486145: Ballaststoffe 1 g).";
  assert.equal(V.completingNotes("Angaben laut Hersteller.", note), "Angaben laut Hersteller. " + note);
  assert.equal(V.completingNotes("x " + note, note), null);
});

test("Gesamtpakete mit mehr als 5.000 Einträgen (1.303.2, wie PC 1.0.364)", () => {
  const food = pkgFile().foods[0];
  const many = Array.from({ length: 9600 }, (_, i) => ({ ...food, id: `0199bbbb-0000-7000-8000-${String(i).padStart(12, "0")}`, name: `Riegel ${i}` }));
  assert.equal(V.parsePackage(JSON.stringify(pkgFile({ foods: many }))).foods.length, 9600);
  // 1.360.2: Gesamtpaket mit den Supermarkt-Paketen (rund 30.000 Lebensmittel)
  const more = Array.from({ length: 32000 }, (_, i) => ({ ...food, id: `0199cccc-0000-7000-8000-${String(i).padStart(12, "0")}`, name: `Brot ${i}` }));
  assert.equal(V.parsePackage(JSON.stringify(pkgFile({ foods: more }))).foods.length, 32000);
  assert.ok(V.MAX_BYTES >= 64 * 1024 * 1024);
  // mit den beiden Supplements zu viele
  assert.throws(() => V.parsePackage(pkgFile({ foods: Array.from({ length: V.MAX_ITEMS }, () => food) })), /mehr als/);
});

test("Eigene Nährstofffelder mit „_“ im Schlüssel werden angelegt und bei neuer Paketversion ergänzt (1.398.0, wie PC 1.0.498)", () => {
  const id = "0199aaaa-0000-7000-8000-000000000031";
  const file = (values) =>
    V.parsePackage(
      pkgFile({
        fields: [
          { key: "custom_vv_testextrakt", group: "plants", label: "Extrakt mit Strich", unit: "mg" },
          { key: "custom_a-b", group: "plants", label: "Ungültig", unit: "mg" },
        ],
        foods: [],
        supplements: [{ id, name: "Kapsel X", manufacturer: "Test", unit: "Kapsel(n)", servingAmount: 1, notes: null, values }],
      }),
    );
  const plan = V.planInstall(file({ custom_vv_testextrakt: 80, "custom_a-b": 1 }), { foods: new Map(), supplements: new Map(), fields: [], installed: null, uuid, now: new Date(T) });
  assert.deepEqual(plan.fieldsAdded, ["Extrakt mit Strich"]);
  assert.equal(plan.fieldsSkipped.length, 1);
  assert.deepEqual(plan.newSupps[0].values, { custom_vv_testextrakt: 80 });

  // Schon installiert, damals ohne den Wert: die neue Version ergänzt ihn
  const old = { id, name: "Kapsel X", manufacturer: "Test", unit: "Kapsel(n)", serving_amount: 1, daily_dose: 0, archived: 0, notes: null, created_at: T, updated_at: T };
  const next = V.planInstall(file({ custom_vv_testextrakt: 80 }), {
    foods: new Map(),
    supplements: new Map([[id, old]]),
    supValues: new Map([[id, []]]),
    fields: [],
    installed: { version: "1" },
    complete: true,
    uuid,
    now: new Date(T),
  });
  assert.equal(next.supplements.completed, 1);
});
