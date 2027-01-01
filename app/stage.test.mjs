// Training → Stage (1.230.0, wie PC 1.0.299): Reiter, Umzug von Check-Ins und Posing, Rechnungen aus pcdomain.js.
// node --test stage.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as D from "./pcdomain.js";

const read = (f) => readFileSync(new URL(f, import.meta.url), "utf8").replaceAll("\r\n", "\n");

test("Training hat die Gruppe Stage mit Check-Ins, Posing und Peak Week", () => {
  const t = read("training.js");
  assert.match(t, /\["stage", "Stage", \[\["checkins", "Check-Ins"\], \["posing", "Posing"\], \["peakweek", "Peak Week"\]\]\]/);
  assert.match(t, /checkins: \(\) => notice\(\) \+ viewCheckinsTab\(\)/);
  assert.match(t, /peakweek: peakWeekTabHtml/);
});

test("Body & Longevity zeigt Check-Ins und Posing nicht mehr, alte Verweise führen zu Training", () => {
  const b = read("body.js");
  const tabs = b.slice(b.indexOf("export const BODY_TABS"), b.indexOf("const BODY_TAB_IDS"));
  assert.doesNotMatch(tabs, /"checkins"|"posing"/);
  assert.match(b, /X\.S\.trainTab = X\.S\.bodyTab;/);
  assert.match(read("pending.js"), /view: "training", set: \{ trainTab: "checkins" \}/);
  assert.match(read("navshell.js"), /S\.trainTab = "checkins";\n\s+return go\("training"\);/);
});

test("Peak Week rechnet wie am PC (100 kg Herren Bühne)", () => {
  const p = D.peakWeek.peakWeekPlan({ weightKg: 100, bodyFat: null, sex: "m", context: "stage", femaleClass: "bikini" });
  assert.deepEqual(
    p.map((r) => r.carbsG),
    [[100, 200], [800, 1200], [1000, 1200], [400, 600], [400, 600]],
  );
  assert.deepEqual(p.at(-1).waterL, [3, 4]);
  assert.equal(D.peakWeek.showDaySchedule("09:00", 80)[0].clock, "21:00");
});

test("Posing-Leitfaden: Kür-Planer und Zusatz je Pflichtpose", () => {
  const k = D.stageGuide.kuerPlan(60, 100);
  assert.equal(k.at(-1).end, 60);
  assert.ok(D.stageGuide.poseGuideOf("front_double_biceps"));
  assert.equal(D.stageGuide.poseGuideOf("front_relaxed"), null);
  // Erinnerung „Check-In-Fotos“ verweist auf Training
  const due = D.dashboard.dueReminders({ lastDates: [{ key: "checkin", date: null }] }, "2026-12-04");
  assert.equal(due.find((d) => d.key === "checkin")?.where, "training");
});
