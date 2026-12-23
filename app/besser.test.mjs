// 50 Tage Besser am Handy (1.378.0, wie PC 1.0.467): gleiche Logik und gleiches Markup aus pcdomain.js,
// Karte in Protocols, Zeile in den To-dos, Heft im Magazin; Prime still, Charged bewegt.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as D from "./pcdomain.js";

test("Logik und Ansicht kommen aus pcdomain.js", () => {
  const L = D.besser;
  assert.equal(L.BESSER_DAYS, 50);
  let s = L.startBesser("2026-12-01");
  s = L.updateBesserDay(s, 1, { exerciseDone: true, mood: 4, check: [3, 5, 6, 7] });
  assert.equal(L.besserCurrentDay(s, "2026-12-03"), 3);
  assert.match(L.besserTodo(s, "2026-12-03").title, /^Besser – Tag 3: /);
  const back = D.protocols.parseProtocolState(D.protocols.serializeProtocolState({ ...D.protocols.emptyProtocolState(), besser: s }, "2026-12-03"));
  assert.deepEqual(back.besser.days[1].check, [3, 5, 6, 7]);
  const o = { today: "2026-12-03", wide: false };
  const charged = D.besserView.besserHtml(s, { ...o, mode: "charged" });
  const prime = D.besserView.besserHtml(s, { ...o, mode: "prime" });
  assert.match(charged, /@keyframes/);
  assert.doesNotMatch(prime, /<style>/);
  assert.match(prime, /bz-still/);
  assert.match(charged, /50-tage-besser\.pdf#page=/);
});

test("Karte, Aktionen, To-do und Heft sind angebunden", () => {
  const view = readFileSync(new URL("protocolsview.js", import.meta.url), "utf8");
  assert.match(view, /extra === "besser-50" \? besserHtml\(state\)/);
  assert.match(view, /mode: appMode\(\)/);
  for (const a of ["bs-start", "bs-day", "bs-part", "bs-pause", "bs-resume", "bs-end", "bs-safety", "bs-mood", "bs-fav", "bs-go"]) assert.match(view, new RegExp(`"${a}": `));
  for (const k of ["ds.bsEx", "ds.bsNote", "ds.bsCheck", 'ds.bs === "restart"']) assert.ok(view.includes(k), k);
  const todos = readFileSync(new URL("todos.js", import.meta.url), "utf8");
  assert.match(todos, /happyTodoRows\(besser, "bs-go"\)/);
  const css = readFileSync(new URL("app.css", import.meta.url), "utf8");
  assert.match(css, /\.bs-hero \{/);
  assert.match(css, /\*:not\(\.bz-a\)/);
  assert.ok(D.magazines.MAGAZINES.some((m) => m.id === "50-tage-besser"));
  assert.ok(readFileSync(new URL("icoach/magazin/50-tage-besser.jpg", import.meta.url)).length > 1000);
});
