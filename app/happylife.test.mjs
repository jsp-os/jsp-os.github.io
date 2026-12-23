// 50 Tage Happy Life am Handy (1.351.0, wie PC 1.0.413): gleiche Logik aus pcdomain.js, Karte in
// Protocols, Zeile in den To-dos, Hefte im Magazin.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as D from "./pcdomain.js";

test("Logik kommt aus pcdomain.js", () => {
  const L = D.happyLife;
  assert.equal(L.HAPPY_DAYS, 50);
  let s = L.startHappy("2026-12-01");
  s = L.updateHappyDay(s, 1, { exerciseDone: true, mood: 4, who5: [3, 3, 3, 3, 3] });
  assert.equal(L.happyCurrentDay(s, "2026-12-03"), 3);
  assert.equal(L.who5Results(s)[0].percent, 60);
  const t = L.happyTodo(s, "2026-12-03");
  assert.match(t.title, /^Happy Life – Tag 3: /);
  const back = D.protocols.parseProtocolState(D.protocols.serializeProtocolState({ ...D.protocols.emptyProtocolState(), happyLife: s }, "2026-12-03"));
  assert.equal(back.happyLife.days[1].mood, 4);
});

test("Karte, Aktionen, To-do und Hefte sind angebunden", () => {
  const view = readFileSync(new URL("protocolsview.js", import.meta.url), "utf8");
  assert.match(view, /extra === "happy-life-50" \? happyHtml\(state\)/);
  for (const a of ["hl-start", "hl-day", "hl-pause", "hl-end", "hl-mood", "hl-fav", "hl-go"]) assert.match(view, new RegExp(`"${a}": `));
  assert.match(view, /ds\.hlNote/);
  const todos = readFileSync(new URL("todos.js", import.meta.url), "utf8");
  assert.match(todos, /happyTodoRows\(happy\)/);
  const ids = D.magazines.MAGAZINES.filter((m) => m.category === "mind").map((m) => m.id);
  // seit 1.378.0 auch das Begleitheft zu „50 Tage Besser“
  assert.equal(ids.length, 6);
  for (const id of ids) assert.ok(readFileSync(new URL(`icoach/magazin/${id}.jpg`, import.meta.url)).length > 1000);
});
