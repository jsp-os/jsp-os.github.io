// Werte nachtragen am Handy (1.361.0, wie PC 1.0.435): „Messung mit Brustgurt“ statt Upload bei Ruhepuls/HRV.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
// IDs wie in pcoverview.js / src/domain/models.ts (ohne die Abhängigkeiten von pcoverview.js zu laden)
const O = { RESTING_HR_METRIC_ID: "00000000-0000-7000-8000-000000000018", HRV_METRIC_ID: "00000000-0000-7000-8000-000000000019" };

const src = readFileSync(new URL("extras.js", import.meta.url), "utf8");

/** `strapFill` aus extras.js ohne die übrigen Abhängigkeiten der Datei laden. */
function loadStrapFill() {
  const start = src.indexOf("export function strapFill(");
  const end = src.indexOf("\n}\n", start);
  const body = src.slice(start, end + 2).replace("export function", "function");
  const valueKey = (m) => `${m.metricId}|${m.date}`;
  return new Function("O", "valueKey", `${body}\nreturn strapFill;`)(O, valueKey);
}

test("Gurt-Ergebnis landet in Ruhepuls und HRV, andere Zeilen bleiben leer", () => {
  const strapFill = loadStrapFill();
  const d = "2026-12-20";
  const out = strapFill(
    [
      { metricId: O.RESTING_HR_METRIC_ID, date: d },
      { metricId: O.HRV_METRIC_ID, date: d },
      { metricId: "00000000-0000-7000-8000-000000000033", date: d },
    ],
    { restingHr: 51.2, rmssdMs: 78.44 },
  );
  assert.deepEqual(out, { [`${O.RESTING_HR_METRIC_ID}|${d}`]: "51", [`${O.HRV_METRIC_ID}|${d}`]: "78,4" });
  assert.deepEqual(strapFill([{ metricId: O.HRV_METRIC_ID, date: d }], { restingHr: 50, rmssdMs: null }), {});
});

test("IDs stimmen mit pcoverview.js überein", () => {
  const ov = readFileSync(new URL("pcoverview.js", import.meta.url), "utf8");
  assert.ok(ov.includes(`RESTING_HR_METRIC_ID = "${O.RESTING_HR_METRIC_ID}"`));
  assert.ok(ov.includes(`HRV_METRIC_ID = "${O.HRV_METRIC_ID}"`));
});

test("Knopf, Messfenster und Methode „Brustgurt“ sind angebunden", () => {
  assert.match(src, /data-act="qf-strap"/);
  assert.match(src, /f\.strap && strapOpen\(\) \? strapPanelHtml\(\)/);
  assert.match(src, /"qf-strap": \(\) =>/);
  assert.match(src, /D\.chestStrap\.STRAP_METHOD/);
  assert.match(src, /autosaveNow\("qf"\)/);
  // Upload nur noch, wenn auch andere Werte (z. B. von der Waage) fällig sind
  assert.match(src, /list\.some\(\(m\) => !STRAP_METRICS\.has\(m\.metricId\)\)/);
});
