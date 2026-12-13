// Geplante Trainings in den To-dos (1.260.x, wie PC 1.0.324): abhaken durch Erfassen oder von Hand.
// node --test plannedtodos.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as D from "./pcdomain.js";
import { SYNC_KEYS } from "./pcsettings.js";

const entry = (key, dayId, dayName, time) => ({ key, date: "2026-12-09", planId: "p", planName: "Plan", dayId, dayName, slotIndex: 0, slot: { weekday: 3, date: null, time }, time, durationMin: 60 });

test("Regeln aus pcdomain: erfasst oder von Hand", () => {
  const PT = D.plannedTodos;
  const planned = [entry("a", "d1", "Morgenroutine", "07:00"), entry("b", "d2", "OK 1", "17:00")];
  const checks = PT.togglePlannedCheck({}, "2026-12-09", "b", true, "2026-12-09");
  const list = PT.plannedTodos(planned, [{ id: "w", date: "2026-12-09", title: "x", planDayId: "d1" }], checks, "2026-12-09");
  assert.deepEqual(list.map((t) => [t.key, t.done, t.auto]), [["a", true, true], ["b", true, false]]);
});

test("Haken von Hand gehen mit dem Abgleich an den PC", () => {
  assert.ok(SYNC_KEYS.includes("ui.training_checked"));
  assert.ok(SYNC_KEYS.includes("ui.alcohol_free"));
});

test("To-do-Karte und offene Punkte nutzen dieselbe Regel", () => {
  const t = readFileSync(new URL("todos.js", import.meta.url), "utf8");
  assert.match(t, /"todo-plan-toggle": async/);
  assert.match(t, /const planned = plannedTodosFor\(date\);/);
  const o = readFileSync(new URL("openitems.js", import.meta.url), "utf8");
  assert.match(o, /PT\.plannedTodos\(/);
});
