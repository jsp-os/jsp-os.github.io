// Tests für suppdb.js (Supplementdatenbank am Handy) und foodRows (Lebensmitteldatenbank) –
// node --test suppdb.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import * as SB from "./suppdb.js";
import * as SP from "./supplements.js";
import * as N from "./nutrition.js";
import { makeDb, pcFromRows } from "./pcdb.js";

const ts = "2026-11-20T08:00:00.000Z";
const now = new Date("2026-11-25T10:00:00.000Z");
let n = 0;
const uuid = () => `00000000-0000-7000-8000-${String(++n).padStart(12, "0")}`;
const nutrients = [
  { key: "energy", label: "Energie", unit: "kcal" },
  { key: "protein", label: "Protein", unit: "g" },
  { key: "vit_d", label: "Vitamin D (D3)", unit: "µg" },
  { key: "magnesium", label: "Magnesium", unit: "mg" },
];

function catalog() {
  const rows = {
    supplement: [
      { id: "s-mg", name: "Magnesium", manufacturer: "Muster", unit: "Kapsel(n)", serving_amount: 2, daily_dose: 0, archived: 0, notes: "Abends", created_at: ts, updated_at: ts },
      { id: "s-old", name: "Altes Zeug", manufacturer: null, unit: "g", serving_amount: 1, daily_dose: 0, archived: 1, notes: null, created_at: ts, updated_at: ts },
    ],
    supplement_value: [
      { id: "v-1", supplement_id: "s-mg", nutrient: "magnesium", amount: 300, created_at: ts, updated_at: ts },
      { id: "v-2", supplement_id: "s-mg", nutrient: "energy", amount: 1, created_at: ts, updated_at: ts },
    ],
    supplement_stack: [{ id: "st-1", name: "Abend", archived: 0, position: 0, created_at: ts, updated_at: ts }],
    supplement_stack_item: [{ id: "si-1", stack_id: "st-1", supplement_id: "s-mg", amount: 2, position: 0, created_at: ts, updated_at: ts }],
  };
  const pc = pcFromRows((name) => rows[name] ?? []);
  return { pc };
}

test("Export fürs Handy: Supplement mit Notiz, Werte mit ID; archivierte nur, soweit verwendet", () => {
  const c = catalog();
  assert.equal(c.pc.supplement.length, 1);
  assert.equal(c.pc.supplement[0].notes, "Abends");
  assert.deepEqual(c.pc.supplement_value.map((v) => v.id).sort(), ["v-1", "v-2"]);
});

test("Liste: Werte, Verwendung, Suche", () => {
  const c = catalog();
  const db = makeDb(c, { supp: SP.phoneSupp(SP.emptySupp()) });
  const list = SB.supplementModels(db, SP.emptySupp());
  assert.equal(list[0].used, 1);
  assert.deepEqual(list[0].values, { magnesium: 300, energy: 1 });
  assert.equal(list[0].notesKnown, true);
  assert.equal(SB.filterSupplements(list, { query: "muster" }).length, 1);
  assert.equal(SB.filterSupplements(list, { query: "zink" }).length, 0);
  assert.equal(SB.perServingLabel(2, "Kapsel(n)"), "je 2 Kapseln");
  assert.equal(SB.perServingLabel(1, "g"), "je 1 g");
  const stacks = SB.stackModels(db);
  assert.equal(stacks[0].items[0].name, "Magnesium");
});

test("Prüfregeln wie write_supplement", () => {
  const d = { ...SB.emptyDraft(), name: "magnesium", unit: "Stück", servingAmount: "0", values: { vit_d: "abc", protein: "6000", unknown: "1" } };
  const r = SB.checkDraft(d, { nutrients, names: [{ id: "s-mg", name: "Magnesium" }] });
  assert.equal(r.ok, false);
  assert.match(r.errors.name, /bereits ein Supplement/);
  assert.equal(r.errors.unit, "Bitte eine Einheit wählen.");
  assert.match(r.errors.servingAmount, /0,001 und 100.000/);
  assert.match(r.errors["values.vit_d"], /Zahl/);
  assert.match(r.errors["values.protein"], /0 bis 5.000 g/);
  assert.match(r.errors["values.unknown"], /Unbekannter Nährstoff/);
  const ok = SB.checkDraft({ ...SB.emptyDraft(), name: "Vitamin D3", values: { vit_d: "50", energy: " " } }, { nutrients, names: [] });
  assert.equal(ok.ok, true);
  assert.deepEqual(ok.value.values, { vit_d: 50 });
  assert.equal(SB.parseNum("1.000,5"), 1000.5);
});

test("Supplement vom PC ändern: Notiz bleibt, Wert-IDs vom PC, entfernter Wert als Löschvermerk", () => {
  const c = catalog();
  const local = SP.emptySupp();
  const db0 = makeDb(c, { supp: SP.phoneSupp(local) });
  const m = SB.supplementModels(db0, local)[0];
  const d = SB.draftFromModel(m);
  delete d.values.energy;
  d.values.magnesium = "350";
  d.manufacturer = "Neu GmbH";
  const ok = SB.checkDraft(d, { nutrients, names: [] });
  assert.equal(ok.ok, true);
  const pcIds = { magnesium: "v-1", energy: "v-2" };
  SB.saveSupplement(local, ok.value, m, { uuid, now, pcValueIds: pcIds });
  const db = makeDb(c, { supp: SP.phoneSupp(local) });
  const after = SB.supplementModels(db, local)[0];
  assert.equal(after.manufacturer, "Neu GmbH");
  assert.equal(after.notes, "Abends");
  assert.deepEqual(after.values, { magnesium: 350 });
  assert.equal(after.onPhone, true);
  assert.equal(SP.unsentSupp(local), 1);
  const t = SP.suppTables(local, db, {});
  assert.equal(t.supplement[0].notes, "Abends");
  assert.deepEqual(t.supplement_value.map((v) => [v.id, v.amount]), [["v-1", 350]]);
  assert.deepEqual(t.deleted_record.map((x) => x.id), ["supplement_value:v-2"]);
  // Löschen geht nicht (vom PC und verwendet)
  assert.throws(() => SB.deleteSupplement(local, after), /verwendet/);
});

test("Neues Supplement: löschen nur solange ungesendet und unbenutzt", () => {
  const local = SP.emptySupp();
  const ok = SB.checkDraft({ ...SB.emptyDraft(), name: "Zink", unit: "Tablette(n)", values: { magnesium: "10" } }, { nutrients, names: [] });
  const row = SB.saveSupplement(local, ok.value, null, { uuid, now });
  const db = makeDb({ pc: {} }, { supp: SP.phoneSupp(local) });
  const m = SB.supplementModels(db, local).find((s) => s.id === row.id);
  assert.equal(m.onPc, false);
  SB.deleteSupplement(local, m);
  assert.equal(local.supplements[row.id], undefined);
  assert.deepEqual(local.deleted ?? {}, {}, "nie gesendet: kein Löschvermerk");
});

test("Supplement vom PC löschen (1.193.0): Löschvermerk, sofort ausgeblendet", () => {
  const local = SP.emptySupp();
  const pc = { pc: { supplement: [{ id: "s-pc", name: "Vitamin D3", unit: "Tropfen", archived: 0, created_at: "2026-11-01T00:00:00Z", updated_at: "2026-11-01T00:00:00Z" }] } };
  const m = SB.supplementModels(makeDb(pc, { supp: SP.phoneSupp(local) }), local).find((s) => s.id === "s-pc");
  assert.equal(m.onPc, true);
  SB.deleteSupplement(local, m, new Date("2026-11-30T08:00:00Z"));
  assert.deepEqual(local.deleted["supplement:s-pc"], { table: "supplement", id: "s-pc", at: "2026-11-30T08:00:00.000Z", sent: false });
  const db = makeDb(pc, { supp: SP.phoneSupp(local) });
  assert.equal(db.supplements.has("s-pc"), false);
  assert.deepEqual(SP.suppTables(local, db, {}).deleted_record.map((x) => x.id), ["supplement:s-pc"]);
});

test("Lebensmitteldatenbank: Suche, archivierte, Sortierung", () => {
  const f = (id, name, kcal, archived = 0) => [id, { id, name, brand: "", basis_unit: "g", energy_kcal: kcal, protein_g: 1, carbs_g: 1, fat_g: 1, archived }];
  const foods = new Map([f("a", "Apfel", 52), f("b", "Banane", 89), f("c", "Butter", 741, 1)]);
  assert.deepEqual(N.foodRows(foods).map((r) => r.f.id), ["a", "b"]);
  assert.deepEqual(N.foodRows(foods, { archived: true }).map((r) => r.f.id), ["a", "b", "c"]);
  assert.deepEqual(N.foodRows(foods, { sort: "kcal" }).map((r) => r.f.id), ["b", "a"]);
  assert.deepEqual(N.foodRows(foods, { query: "ban" }).map((r) => r.f.id), ["b"]);
  assert.deepEqual(N.foodRows(foods, { sort: "used", usedBy: new Map([["a", 3]]) }).map((r) => [r.f.id, r.used]), [["a", 3], ["b", 0]]);
  // archivieren am Handy: erscheint nicht mehr in der Auswahl
  const local = N.emptyLocal();
  const cat = { nutrition: { foods: [foods.get("a"), foods.get("b")], barcodes: {}, meals: [] } };
  N.setFoodArchived(local, foods.get("a"), true, now);
  assert.deepEqual(N.searchFoods(cat, local, "nan").map((x) => x.id), ["b"]);
  // kurze Suchwörter (1–2 Zeichen) nur am Wortanfang (1.304.0): „a“ fände sonst auch „Banane“
  assert.deepEqual(N.searchFoods(cat, local, "a").map((x) => x.id), []);
});

test("Stacks am Handy (1.149.0): anlegen, vom PC ändern, löschen, senden", () => {
  const c = catalog();
  const local = SP.emptySupp();
  const db = () => makeDb(c, { supp: SP.phoneSupp(local) });
  const list = () => SB.stackModels(db(), local);
  assert.equal(list()[0].items[0].name, "Magnesium");
  // Prüfregeln wie save_stack
  const bad = SB.checkStackDraft({ ...SB.emptyStackDraft(), name: "abend" }, { supplements: db().supplements, names: list() });
  assert.match(bad.errors.name, /bereits einen Stack/);
  assert.equal(bad.errors.items, "Bitte mindestens ein Supplement hinzufügen.");
  // Stack vom PC ändern: Eintrag entfernt → Löschvermerk, neuer Eintrag
  const m = list()[0];
  const d = SB.stackDraftFromModel(m);
  d.items = [SB.stackDraftItem("s-mg", "3")];
  d.name = "Abends";
  const ok = SB.checkStackDraft(d, { supplements: db().supplements, names: list() });
  assert.equal(ok.ok, true);
  SB.saveStack(local, ok.value, m, { uuid, now, positions: [0], onPc: true });
  assert.equal(list()[0].name, "Abends");
  assert.equal(list()[0].items[0].amount, 3);
  assert.equal(list()[0].onPhone, true);
  assert.equal(SP.stackChoices(SP.withPhoneStacks(c.pc, local))[0].name, "Abends");
  assert.equal(SP.unsentSupp(local), 1);
  const t = SP.suppTables(local, db(), {});
  assert.equal(t.supplement_stack[0].name, "Abends");
  assert.equal(t.supplement_stack_item.length, 1);
  assert.ok(t.supplement.some((s) => s.id === "s-mg"));
  assert.deepEqual(t.deleted_record.map((x) => x.id), ["supplement_stack_item:si-1"]);
  // neuer Stack kommt ans Ende; löschen ungesendet → ohne Löschvermerk
  const row = SB.saveStack(local, { id: null, name: "Morgens", notes: null, archived: false, items: [{ id: null, supplementId: "s-mg", amount: 1 }] }, null, { uuid, now, positions: [0] });
  assert.equal(row.position, 1);
  SB.deleteStack(local, row.id, { onPc: false, now });
  assert.equal(local.deleted[`supplement_stack:${row.id}`], undefined);
  // Stack vom PC löschen → Löschvermerk, fällt aus der Auswahl
  SB.deleteStack(local, "st-1", { onPc: true, now });
  assert.equal(list().length, 0);
  assert.ok(local.deleted["supplement_stack:st-1"]);
});
