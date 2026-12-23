// Tests für todosdata.js (To-dos am Handy) – node --test todosdata.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import * as T from "./todosdata.js";

const ts = "2026-11-01T08:00:00.000Z";
const catalog = () => ({
  pc: {
    todo: [
      { id: "a", date: "2026-11-12", position: 0, text: "Bett machen", done: 1, checklist_id: null, created_at: ts, updated_at: ts },
      { id: "b", date: "2026-11-12", position: 1, text: "Einkaufen", done: 0, checklist_id: null, created_at: ts, updated_at: ts },
      { id: "c", date: "2026-11-13", position: 0, text: "Einkaufen", done: 0, checklist_id: null, created_at: ts, updated_at: ts },
    ],
  },
});
let n = 0;
const uuid = () => `t-${++n}`;
const now = new Date("2026-11-13T07:00:00.000Z");

test("Anlegen, abhaken, sortieren, löschen wie checklist.rs", () => {
  const cat = catalog();
  const l = T.emptyTodosLocal();
  assert.throws(() => T.addTodo(cat, l, "2026-11-13", "  ", { uuid, now }), /Aufgabe/);
  T.addTodo(cat, l, "2026-11-13", " Lesen ", { uuid, now });
  let day = T.todosFor(cat, l, "2026-11-13");
  assert.deepEqual(day.map((t) => [t.text, t.position]), [["Einkaufen", 0], ["Lesen", 1]]);
  T.updateTodo(cat, l, "c", { done: true }, now);
  // Abgehakt rutscht nach unten (1.145.0), Verschieben wirkt in dieser Reihenfolge
  day = T.todosFor(cat, l, "2026-11-13");
  assert.deepEqual(day.map((t) => [t.text, t.done]), [["Lesen", 0], ["Einkaufen", 1]]);
  T.moveTodo(cat, l, day[0].id, 1, now);
  day = T.todosFor(cat, l, "2026-11-13");
  assert.deepEqual(day.map((t) => [t.text, t.position, t.done]), [["Lesen", 1, 0], ["Einkaufen", 0, 1]]);
  T.updateTodo(cat, l, "c", { done: false }, now);
  assert.deepEqual(T.todosFor(cat, l, "2026-11-13").map((t) => t.text), ["Einkaufen", "Lesen"]);
  T.deleteTodo(cat, l, "c", now);
  assert.deepEqual(T.todosFor(cat, l, "2026-11-13").map((t) => t.text), ["Lesen"]);
  const tables = T.todoTables(l);
  assert.deepEqual(tables.deleted_record, [{ id: "todo:c", table_name: "todo", record_id: "c", deleted_at: now.toISOString() }]);
  assert.deepEqual(Object.keys(tables.todo[0]), T.TODO_COLUMNS);
});

test("Mehrere Tage, Übernehmen vom Vortag, Erledigte entfernen, Abgleich", () => {
  const cat = catalog();
  const l = T.emptyTodosLocal();
  const r = T.addTodoDates(cat, l, ["2026-11-12", "2026-11-13", "2026-11-14"], "einkaufen", { uuid, now });
  assert.deepEqual(r, { added: 1, skipped: 2 });
  assert.equal(T.carryOver(cat, l, "2026-11-12", "2026-11-14", { uuid, now }), 0); // „Einkaufen“ steht schon da
  assert.equal(T.carryOver(cat, l, "2026-11-12", "2026-11-15", { uuid, now }), 1);
  assert.equal(T.clearDone(cat, l, "2026-11-12", now), 1);
  assert.deepEqual(T.openCounts(cat, l, "2026-11-12", "2026-11-15").map((c) => [c.date, c.open, c.total]), [
    ["2026-11-12", 1, 1],
    ["2026-11-13", 1, 1],
    ["2026-11-14", 1, 1],
    ["2026-11-15", 1, 1],
  ]);
  assert.equal(T.unsentTodos(l), 3);
  T.markTodosSent(l);
  const later = catalog();
  later.pc.todo = later.pc.todo.filter((t) => t.id !== "a");
  for (const e of Object.values(l.rows)) later.pc.todo.push(e.row);
  T.pruneTodos(later, l);
  assert.deepEqual(l.rows, {});
  assert.deepEqual(l.deleted, {});
});

test("Eigene Listen (höchstens 3) und automatisches Nachziehen auf heute (1.156.0)", () => {
  const cat = catalog();
  cat.pc.todo_list = [{ id: "L1", name: "Einkauf", position: 0, created_at: ts, updated_at: ts }];
  cat.pc.todo.push({ id: "d", date: "2026-11-12", position: 2, text: "Milch", done: 0, checklist_id: null, list_id: "L1", created_at: ts, updated_at: ts });
  const l = T.emptyTodosLocal();
  assert.throws(() => T.saveList(cat, l, null, " einkauf ", { uuid, now }), /gibt es schon/);
  assert.throws(() => T.saveList(cat, l, null, "  ", { uuid, now }), /Namen/);
  const l2 = T.saveList(cat, l, null, "Arbeit", { uuid, now });
  T.saveList(cat, l, null, "Haushalt", { uuid, now });
  assert.throws(() => T.saveList(cat, l, null, "Viertens", { uuid, now }), /höchstens 3/);
  T.saveList(cat, l, "L1", "Supermarkt", { uuid, now });
  assert.deepEqual(T.todoLists(cat, l).map((x) => [x.name, x.position]), [["Supermarkt", 0], ["Arbeit", 1], ["Haushalt", 2]]);
  // Listenpunkte stehen nicht bei den To-dos des Tages
  T.addTodo(cat, l, "2026-11-13", "Bericht", { uuid, now, listId: l2 });
  assert.throws(() => T.addTodo(cat, l, "2026-11-13", "x", { uuid, now, listId: "weg" }), /Liste gibt es nicht/);
  assert.deepEqual(T.todosFor(cat, l, "2026-11-13", null).map((t) => t.text), ["Einkaufen"]);
  assert.deepEqual(T.todosFor(cat, l, "2026-11-13", l2).map((t) => t.text), ["Bericht"]);
  // Nachziehen: „Einkaufen“ (12.) steht am 13. schon → entfällt; „Milch“ wandert mit Liste; Erledigtes bleibt
  assert.equal(T.carryForward(cat, l, "2026-11-13", now), 2);
  assert.deepEqual(T.todosFor(cat, l, "2026-11-12").map((t) => t.text), ["Bett machen"]);
  assert.deepEqual(T.todosFor(cat, l, "2026-11-13", "L1").map((t) => [t.text, t.date]), [["Milch", "2026-11-13"]]);
  assert.equal(T.carryForward(cat, l, "2026-11-13", now), 0);
  // Älter als 7 Tage bleibt liegen
  cat.pc.todo.push({ id: "old", date: "2026-11-01", position: 0, text: "Alt", done: 0, checklist_id: null, list_id: null, created_at: ts, updated_at: ts });
  assert.equal(T.carryForward(cat, l, "2026-11-13", now), 0);
  // Erledigte nur der gewählten Liste entfernen
  T.updateTodo(cat, l, "d", { done: true }, now);
  assert.equal(T.clearDone(cat, l, "2026-11-13", now, l2), 0);
  assert.equal(T.clearDone(cat, l, "2026-11-13", now, "L1"), 1);
  // Liste löschen nimmt ihre Punkte mit; Löschvermerk für die PC-Liste
  T.addTodo(cat, l, "2026-11-13", "Brot", { uuid, now, listId: "L1" });
  T.deleteList(cat, l, "L1", now);
  assert.deepEqual(T.todoLists(cat, l).map((x) => x.name), ["Arbeit", "Haushalt"]);
  assert.equal(T.todosFor(cat, l, "2026-11-13", "L1").length, 0);
  const tables = T.todoTables(l);
  assert.deepEqual(Object.keys(tables.todo_list[0]), T.LIST_COLUMNS);
  assert.ok(tables.deleted_record.some((d) => d.id === "todo_list:L1" && d.table_name === "todo_list" && d.record_id === "L1"));
  assert.ok(tables.deleted_record.some((d) => d.id === "todo:b"));
  assert.ok(tables.todo.every((r) => "list_id" in r));
  // Nach dem Senden und neuem PC-Stand entfällt alles Übertragene
  T.markTodosSent(l);
  const later = { pc: { todo: [], todo_list: Object.values(l.lists).map((e) => e.row) } };
  for (const e of Object.values(l.rows)) later.pc.todo.push(e.row);
  T.pruneTodos(later, l);
  assert.deepEqual(l.lists, {});
  assert.deepEqual(l.deleted, {});
});

test("Offene To-dos auf einen anderen Tag verschieben (1.378.5, wie move_todos_to_date)", () => {
  const cat = catalog();
  const l = T.emptyTodosLocal();
  T.addTodo(cat, l, "2026-11-13", "Lesen", { uuid, now });
  const lesen = T.todosFor(cat, l, "2026-11-13").find((t) => t.text === "Lesen").id;
  // b (offen, 12.) → 13.: dort steht „Einkaufen“ schon → zusammengelegt; a ist erledigt → bleibt
  let r = T.moveTodosToDate(cat, l, ["a", "b"], "2026-11-13", now);
  assert.deepEqual(r, { moved: 0, merged: 1 });
  assert.deepEqual(T.todosFor(cat, l, "2026-11-12").map((t) => t.text), ["Bett machen"]);
  // Lesen → 15., ans Ende; gleicher Tag oder unbekannt: nichts
  r = T.moveTodosToDate(cat, l, [lesen, "x"], "2026-11-15", now);
  assert.deepEqual(r, { moved: 1, merged: 0 });
  assert.deepEqual(T.todosFor(cat, l, "2026-11-15").map((t) => [t.text, t.position]), [["Lesen", 0]]);
  assert.deepEqual(T.moveTodosToDate(cat, l, [lesen], "2026-11-15", now), { moved: 0, merged: 0 });
  // PC-Eintrag c verschieben → geht als geänderte Zeile an den PC
  r = T.moveTodosToDate(cat, l, ["c"], "2026-11-15", now);
  assert.deepEqual(r, { moved: 1, merged: 0 });
  assert.equal(T.todoTables(l).todo.find((x) => x.id === "c").date, "2026-11-15");
  assert.ok(T.todoTables(l).deleted_record.some((d) => d.record_id === "b"), "zusammengelegt = Löschvermerk");
  assert.throws(() => T.moveTodosToDate(cat, l, [], "2026-11-15", now), /mindestens/);
  assert.throws(() => T.moveTodosToDate(cat, l, ["c"], "15.11.2026", now), /Datum/);
});
