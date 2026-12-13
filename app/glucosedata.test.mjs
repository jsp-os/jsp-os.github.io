import { test } from "node:test";
import assert from "node:assert/strict";
import * as G from "./glucosedata.js";

let n = 0;
const uuid = () => `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`;
const now = new Date("2026-11-16T10:00:00Z");
const catalog = () => ({
  pc: {
    glucose_reading: [
      { id: "g-pc", measured_at: "2026-11-15T08:00", date: "2026-11-15", mg_dl: 95, source: "FreeStyle LibreLink", kind: "cgm", notes: null, created_at: "x", updated_at: "x" },
    ],
  },
});

test("Blutzucker: Datei übernehmen ohne Doppelte, Prüfungen wie glucose.rs", () => {
  const c = catalog();
  const l = G.emptyGlucoseLocal();
  const rep = G.importReadings(
    c,
    l,
    [
      { measuredAt: "2026-11-15T08:00", mgDl: 95, source: "FreeStyle LibreLink", kind: "cgm" },
      { measuredAt: "2026-11-15T08:15", mgDl: 140, source: "FreeStyle LibreLink", kind: "cgm" },
      { measuredAt: "2026-11-15T25:00", mgDl: 100, source: "FreeStyle LibreLink", kind: "cgm" },
      { measuredAt: "2026-11-15T08:30", mgDl: 5, source: "FreeStyle LibreLink", kind: "cgm" },
    ],
    { uuid, now },
  );
  assert.deepEqual([rep.new, rep.updated, rep.skipped], [1, 0, 3]);
  const again = G.importReadings(c, l, [{ measuredAt: "2026-11-15T08:00", mgDl: 97, source: "FreeStyle LibreLink", kind: "cgm" }], { uuid, now });
  assert.deepEqual([again.new, again.updated], [0, 1]);
  assert.equal(l.rows["g-pc"].row.mg_dl, 97, "gleicher Messwert behält die ID");
  assert.equal(G.allReadings(c, l).length, 2);
  G.addManual(c, l, { measuredAt: "2026-11-15T12:00", mgDl: 101 }, { uuid, now });
  assert.throws(() => G.addManual(c, l, { measuredAt: "2026-11-15T12:00", mgDl: 101 }, { uuid, now }), /schon einen Messwert/);
  const t = G.glucoseTables(l);
  assert.equal(t.glucose_reading.length, 3);
  assert.deepEqual(Object.keys(t.glucose_reading[0]), G.GLUCOSE_COLUMNS);
  assert.equal(G.unsentGlucose(l), 3);
  G.deleteReading(c, l, "g-pc", now);
  assert.equal(G.glucoseTables(l).deleted_record[0].id, "glucose_reading:g-pc");
  G.markGlucoseSent(l);
  assert.equal(G.unsentGlucose(l), 0);
  const pruned = G.pruneGlucose({ pc: { glucose_reading: [] } }, l);
  assert.equal(Object.keys(pruned.deleted).length, 0);
});
