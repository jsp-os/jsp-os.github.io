import { test } from "node:test";
import assert from "node:assert/strict";
import { dayTimelineBody } from "./daytimeline.js";

const events = [
  { time: "07:30", kind: "sleep", title: "Aufgewacht", detail: "Zu Bett 23:20 Uhr", fromTime: "23:20" },
  { time: "08:55", kind: "workout", title: "Push", detail: "52 min", durationMin: 52 },
  { time: "08:57", kind: "caffeine", title: "Espresso", detail: "80 mg Koffein" },
  { time: null, kind: "meal", title: "Snack", detail: "" },
];

test("Tag im Überblick: Liste mit Schalter, Zeitleiste mit Stunden, Balken und Karten (wie PC 1.0.333)", () => {
  const list = dayTimelineBody(events, false);
  assert.match(list, /role="switch" aria-checked="false"/);
  assert.equal((list.match(/dtl-list__item/g) ?? []).length, 4);
  const chart = dayTimelineBody(events, true);
  assert.match(chart, /aria-checked="true"/);
  assert.match(chart, /dt-chart__hour" style="top:0px"><span>07:00/);
  assert.equal((chart.match(/dt-chart__card /g) ?? []).length, 3);
  assert.equal((chart.match(/dt-chart__bar /g) ?? []).length, 2);
  assert.match(chart, /Ohne Uhrzeit: Snack/);
  // dicht beieinander: die zweite Karte rutscht unter die erste
  const tops = [...chart.matchAll(/dt-chart__card [^"]*" style="top:([\d.]+)px/g)].map((m) => Number(m[1]));
  assert.ok(tops[2] >= tops[1] + 44);
});

test("ohne Einträge ein Hinweis statt Schalter", () => {
  assert.match(dayTimelineBody([], false), /noch nichts erfasst/);
});
