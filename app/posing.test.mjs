// Posing-Verlauf am Handy (1.382.0): eigener Schlüssel, Abgleich mit dem PC ohne Verlust
import test from "node:test";
import assert from "node:assert/strict";
import * as PS from "./pcsettings.js";
import { posingRun as R, posing as P, poseBody as B } from "./pcdomain.js";

const session = (id, date) => ({ id, date, time: "18:00", classId: "classic", holds: [{ poseId: "abs_thighs", seconds: 20 }] });

test("Handy schreibt nur seinen Schlüssel und sendet ihn an den PC", () => {
  const local = PS.emptySync();
  const raw = R.serializePosingLog(R.withSession(R.EMPTY_LOG, session("h", "2026-12-25")));
  assert.equal(PS.setSetting(local, R.POSING_KEY_PHONE, raw, null), true);
  assert.throws(() => PS.setSetting(local, R.POSING_KEY_PC, raw, null));
  assert.deepEqual(PS.syncTables(local).settings.map((s) => s.key), ["ui.posing_phone"]);
  assert.equal(PS.settingLabel(R.POSING_KEY_PHONE), "Posing: Durchgänge");
});

test("Durchgänge vom PC und vom Handy bleiben beide erhalten", () => {
  const pc = R.withSession(R.EMPTY_LOG, session("p", "2026-12-24"));
  const phone = R.withSession(R.EMPTY_LOG, session("h", "2026-12-25"));
  const all = R.mergePosingLogs(R.parsePosingLog(R.serializePosingLog(phone)), R.parsePosingLog(R.serializePosingLog(pc)));
  assert.deepEqual(all.sessions.map((s) => s.id), ["p", "h"]);
  assert.equal(R.posingWeek(all, "2026-12-25").days, 2);
});

test("jede Pose hat eine Figur mit Nummern, abgehakte zeigen ein Häkchen", () => {
  for (const p of P.POSING_POSES) assert.match(B.poseBodySvg(p, "f", { pins: true }), /pose-body__pin/);
  assert.match(B.poseBodySvg(P.POSING_POSES[0], "m", { pins: true, ticked: new Set([0]) }), /is-done.*✓/);
});
