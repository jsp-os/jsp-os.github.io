// HRT-Gaben in den To-dos und 60 Tage Vorschau (1.231.0, wie PC 1.0.300).
// node --test hrttodo.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as D from "./pcdomain.js";

test("Vorschau: jede Gabe im Intervall bis 60 Tage nach heute", () => {
  const HS = D.hrtSchedule;
  assert.equal(HS.HRT_PREVIEW_DAYS, 60);
  const e = [{ date: "2026-12-02", time: "15:14", status: "taken", hormone: "Testosteron E" }];
  const iv = { "testosteron e": 7 };
  assert.equal(HS.hrtDayItems(e, iv, ["2026-12-23"], "2026-12-04")[0].detail, "Geplant um 15:14 Uhr · alle 7 Tage");
  assert.deepEqual(HS.hrtDayItems(e, iv, ["2027-02-10"], "2026-12-04"), []);
});

test("To-do-Karte zeigt die HRT-Zeilen des Tages", () => {
  const t = readFileSync(new URL("todos.js", import.meta.url), "utf8");
  // seit 1.248.0 („Tagesfokus“) im eigenen Abschnitt „Automatisch aus der App“, seit 1.260.x mit den geplanten Trainings
  // seit 1.341.0 auch „Built to Move – Tag N“ der 21-Tage-Challenge, seit 1.349.0 Erinnerungen aus Health → Allergien,
  // seit 1.378.0 „Besser – Tag N“ aus „50 Tage Besser“
  assert.match(t, /\$\{hrt\.length \|\| planned\.length \|\| btm\.length \|\| happy\.length \|\| besser\.length \|\| allergy\.length \? `<p class="todo-section">Automatisch aus der App<\/p><ul class="todo-list">\$\{plannedTodoRows\(planned\)\}\$\{hrtTodoRows\(hrt\)\}\$\{challengeTodoRows\(btm\)\}\$\{happyTodoRows\(happy\)\}\$\{happyTodoRows\(besser, "bs-go"\)\}\$\{allergyTodoRows\(allergy\)\}<\/ul>`/);
  assert.match(t, /const hrt = hrtItemsFor\(date\);/);
  // HRT-Gaben und geplante Trainings zählen beim Fortschritt mit
  assert.match(t, /const total = list\.length \+ hrt\.length \+ planned\.length \+ btm\.length \+ happy\.length \+ besser\.length;/);
  assert.match(t, /hrt\.filter\(\(h\) => !h\.done\)\.length/);
});

test("HRT-Protokoll: 7 Einträge sichtbar, Rest per Bildlaufleiste", () => {
  const t = readFileSync(new URL("supertabs.js", import.meta.url), "utf8");
  assert.match(t, /<div class="table-scroll" data-rows="7"><ul class="hrt-log">/);
  const pc = readFileSync(new URL("../src/ui/pages/superhuman/HrtTab.tsx", import.meta.url), "utf8");
  assert.match(pc, /<ScrollRows rows=\{7\}>/);
});

test("Kanülen-Übersicht: Bild klein, im Offline-Speicher, am Feld", async () => {
  const { statSync } = await import("node:fs");
  assert.ok(statSync(new URL("icons/kanuele-uebersicht.webp", import.meta.url)).size < 300 * 1024);
  assert.match(readFileSync(new URL("sw.js", import.meta.url), "utf8"), /"icons\/kanuele-uebersicht\.webp"/);
  assert.match(readFileSync(new URL("supertabs.js", import.meta.url), "utf8"), /\$\{NEEDLE_HELP\}/);
  const pc = readFileSync(new URL("../src/ui/pages/superhuman/HrtTab.tsx", import.meta.url), "utf8");
  assert.equal((pc.match(/infoImage=\{NEEDLE_INFO_IMAGE\}/g) ?? []).length, 2);
});
