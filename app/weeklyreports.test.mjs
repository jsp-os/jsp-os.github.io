import { test } from "node:test";
import assert from "node:assert/strict";
import { reportsOf, unseenReport } from "./weeklyreports.js";

const row = (week_start, data) => ({ id: week_start, week_start, week_end: "x", data, created_at: "x", updated_at: "x" });
const doc = (weekStart) => JSON.stringify({ version: 1, weekStart, week: 45, year: 2026, kpis: [], sleep: {}, training: {}, nutrition: {} });

test("Weekly Reports aus der Exportdatei: neueste zuerst, unlesbare fallen weg", () => {
  const catalog = { pc: { weekly_report: [row("2026-11-02", doc("2026-11-02")), row("2026-11-09", doc("2026-11-09")), row("2026-10-26", "kaputt"), row("2026-10-19", JSON.stringify({ version: 99, weekStart: "2026-10-19" }))] } };
  assert.deepEqual(reportsOf(catalog).map((x) => x.row.week_start), ["2026-11-09", "2026-11-02"]);
  assert.equal(reportsOf(catalog)[0].report.weekStart, "2026-11-09");
  assert.deepEqual(reportsOf({ pc: {} }), []);
  assert.deepEqual(reportsOf(null), []);
});

test("Hinweis auf neuen Bericht: nur der neueste, solange noch nicht gesehen", () => {
  const catalog = { pc: { weekly_report: [row("2026-11-02", doc("2026-11-02")), row("2026-11-09", doc("2026-11-09"))] } };
  assert.equal(unseenReport({ catalog, prefs: {} })?.row.week_start, "2026-11-09");
  assert.equal(unseenReport({ catalog, prefs: { wrSeen: "2026-11-02" } })?.row.week_start, "2026-11-09");
  assert.equal(unseenReport({ catalog, prefs: { wrSeen: "2026-11-09" } }), null);
  assert.equal(unseenReport({ catalog: { pc: {} }, prefs: {} }), null);
});
