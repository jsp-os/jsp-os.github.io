import { test } from "node:test";
import assert from "node:assert/strict";
import * as IM from "./itemmerge.js";
import * as V from "./vendor.js";
import * as N from "./nutrition.js";
import * as SP from "./supplements.js";

const A = "0199aaaa-0000-7000-8000-0000000000a1";
const B = "0199aaaa-0000-7000-8000-0000000000b2";
const S1 = "0199aaaa-0000-7000-8000-0000000000c1";
const S2 = "0199aaaa-0000-7000-8000-0000000000c2";
const NOW = new Date("2026-12-31T20:00:00Z");
let n = 0;
const uuid = () => `0199aaaa-bbbb-7ccc-8ddd-${String(++n).padStart(12, "0")}`;
const food = (id, name, kcal = 42) => ({ id, name, brand: "Cola", basisUnit: "ml", energyKcal: kcal, proteinG: 0, carbsG: 10.6, fatG: 0, notes: null });
const supp = (id, name, servingAmount, values) => ({ id, name, manufacturer: "Clif", unit: "g", servingAmount, notes: null, values });
const pack = (foods, supplements, merged) => V.parsePackage({ format: "lifespan-os-paket", version: 1, package: { key: "laden", manufacturer: "Laden", title: "Laden", version: "1" }, foods, supplements, merged });

/** Installiert wie vendorui.js; `pc` = IDs, die schon der PC hat. */
function install(pkg, st, pc = []) {
  const foods = new Map([...Object.values(st.food.foods).map((f) => [f.row.id, f.row]), ...(st.pcFoods ?? []).map((f) => [f.id, f])]);
  const plan = V.planInstall(pkg, {
    foods,
    supplements: new Map(Object.values(st.supp.supplements).map((s) => [s.row.id, s.row])),
    supValues: new Map(Object.values(st.supp.supplements).map((s) => [s.row.id, Object.entries(s.values).map(([nutrient, amount]) => ({ nutrient, amount }))])),
    fields: [],
    installed: null,
    complete: true,
    localOnly: (kind, id) => !pc.includes(id),
    used: () => true,
    merged: st.food.merged ?? null,
    uuid,
    now: NOW,
  });
  V.applyInstall(plan, st.food, st.supp, { uuid, now: NOW });
  return plan;
}
const state = () => ({ food: N.emptyLocal(), supp: SP.normSupp({}) });

test("Paket am Handy führt doppelte Einträge zusammen (1.402.0)", () => {
  const st = state();
  const both = pack([food(A, "Cola (0)"), food(B, "Cola (1)")], [supp(S1, "Bar (68g)", 1, { protein: 0.2 }), supp(S2, "Bar (12x68g)", 10, { protein: 2 })], undefined);
  install(both, st);
  st.food.meals.m = { row: { id: "m" }, items: [{ id: "i", food_id: B, amount: 330 }] };
  st.food.barcodes["4006381333931"] = { foodId: B, sent: false };
  st.supp.items.x = { row: { id: "x", supplement_id: S2, amount: 68 } };
  const next = pack([food(A, "Cola")], [supp(S1, "Bar", 1, { protein: 0.2 })], [{ kind: "food", from: B, into: A }, { kind: "supplement", from: S2, into: S1 }, { kind: "food", from: "kaputt", into: A }]);
  assert.equal(next.merged.length, 2);
  const plan = install(next, st);
  assert.deepEqual([plan.merged, plan.mergeKept.length, plan.foods.added], [2, 0, 0]);
  assert.deepEqual(Object.keys(st.food.foods), [A]);
  assert.deepEqual(Object.keys(st.supp.supplements), [S1]);
  assert.equal(st.food.meals.m.items[0].food_id, A);
  assert.equal(st.food.barcodes["4006381333931"].foodId, A);
  assert.equal(st.supp.items.x.row.supplement_id, S1);
  assert.equal(st.supp.packages.laden.items.filter((i) => i.kind === "food").length, 1);
  // Ältere Paketdatei legt den doppelten nicht wieder an
  const again = install(both, st);
  assert.deepEqual([again.foods.added, again.supplements.added], [0, 0]);
});

test("nur der frühere Eintrag vorhanden: der gemeinsame ersetzt ihn", () => {
  const st = state();
  install(pack([food(B, "Cola")], [], undefined), st);
  st.food.meals.m = { row: { id: "m" }, items: [{ id: "i", food_id: B, amount: 330 }] };
  install(pack([food(A, "Cola")], [], [{ kind: "food", from: B, into: A }]), st);
  assert.deepEqual(Object.keys(st.food.foods), [A]);
  assert.equal(st.food.meals.m.items[0].food_id, A);
});

test("Einträge vom PC und abweichende Werte bleiben, kein zusätzlicher Eintrag", () => {
  const st = state();
  st.pcFoods = [{ id: B, name: "Cola (1)", brand: "Cola", basis_unit: "ml", energy_kcal: 42, protein_g: 0, carbs_g: 10.6, fat_g: 0 }];
  const next = pack([food(A, "Cola")], [], [{ kind: "food", from: B, into: A }]);
  const plan = install(next, st, [B]);
  assert.deepEqual([plan.merged, plan.foods.added, plan.foods.kept], [0, 0, 1]);
  const own = state();
  install(pack([food(B, "Cola (1)", 60)], [], undefined), own);
  const p2 = install(next, own);
  assert.deepEqual([p2.merged, p2.mergeKept, Object.keys(own.food.foods)], [0, ["Cola (1)"], [B]]);
});

test("am PC zusammengeführt: Verweise am Handy werden beim Laden umgestellt", () => {
  const m = IM.mergesFromPc({ settings: [{ key: `vereint.food.${B}`, value: A }, { key: `vereint.supplement.${S2}`, value: S1 }, { key: "ui.day_start", value: "00:00" }] });
  assert.deepEqual(m, { food: { [B]: A }, supplement: { [S2]: S1 } });
  const st = state();
  st.food.planned.p = { row: {}, items: [{ food_id: B }] };
  st.food.recipes.r = { row: {}, items: [{ food_id: B }], supplements: [{ supplement_id: S2 }] };
  st.food.dish.items.push({ foodId: B, amount: 1 });
  st.supp.stacks.s = { row: {}, items: [{ supplement_id: S2 }] };
  assert.equal(IM.remapLocal(st.food, st.supp, m), 5);
  assert.equal(IM.remapLocal(st.food, st.supp, m), 0);
  assert.equal(st.food.recipes.r.supplements[0].supplement_id, S1);
});
