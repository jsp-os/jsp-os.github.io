import { test } from "node:test";
import assert from "node:assert/strict";
import { addAlcohol, alcoholOn, alcoholTables, deleteAlcohol, emptyAlcoholLocal, gramsOn, markAlcoholSent, pruneAlcohol, unsentAlcohol, updateAlcohol } from "./alcoholdata.js";

let n = 0;
const uuid = () => `00000000-0000-7000-8000-${String(++n).padStart(12, "0")}`;
const pcRow = { id: "pc-1", date: "2026-12-09", time: "19:00", drink_id: "red-wine", label: "Rotwein (0,125 l)", ml: 125, abv: 13.5, grams: 13.3, with_food: 1, created_at: "a", updated_at: "a" };

test("Getränke am Handy anlegen, ändern, löschen und senden (wie alcohol::save am PC)", () => {
  const local = emptyAlcoholLocal();
  const catalog = { pc: { alcohol_intake: [pcRow] } };
  const id = addAlcohol(local, { date: "2026-12-09", time: "20:30", drinkId: "beer-500", label: "Bier (0,5 l)", ml: "500", abv: 5, withFood: false }, { uuid });
  assert.equal(local.rows[id].row.grams, 19.7);
  const day = alcoholOn(catalog, local, "2026-12-09");
  assert.deepEqual(day.map((d) => d.time), ["19:00", "20:30"]);
  assert.equal(day[0].withFood, true);
  assert.equal(Math.round(gramsOn(catalog, local, "2026-12-09") * 10) / 10, 33);
  updateAlcohol(catalog, local, id, { time: "21:00", drinkId: "beer-330", label: "Bier (0,33 l)", ml: 330, abv: 5, withFood: true });
  assert.equal(local.rows[id].row.grams, 13);
  deleteAlcohol(catalog, local, "pc-1");
  assert.ok(local.deleted["pc-1"]);
  assert.equal(unsentAlcohol(local), 2);
  const t = alcoholTables(local);
  assert.equal(t.alcohol_intake.length, 1);
  assert.equal(t.deleted_record[0].id, "alcohol_intake:pc-1");
  markAlcoholSent(local);
  assert.equal(unsentAlcohol(local), 0);
  // PC hat das Getränk übernommen: Kopie am Handy entfällt
  const after = pruneAlcohol({ pc: { alcohol_intake: [{ ...local.rows[id].row }] } }, local);
  assert.equal(Object.keys(after.rows).length, 0);
});

test("ungültige Eingaben werden abgelehnt", () => {
  const local = emptyAlcoholLocal();
  const base = { date: "2026-12-09", time: "20:00", drinkId: "beer-500", label: "Bier", ml: 500, abv: 5 };
  assert.throws(() => addAlcohol(local, { ...base, time: "2000" }, { uuid }));
  assert.throws(() => addAlcohol(local, { ...base, ml: 0 }, { uuid }));
  assert.throws(() => addAlcohol(local, { ...base, abv: 95 }, { uuid }));
  assert.throws(() => addAlcohol(local, { ...base, label: " " }, { uuid }));
});
