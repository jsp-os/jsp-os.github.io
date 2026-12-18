// Polar am Handy über den Vermittler (1.355.0): Adresse, Schlüssel, Abruf mit Attrappe.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { newPairId, normRelayUrl, pullParts } from "./polarrelaycore.js";

test("Adresse des Vermittlers: nur https ohne Pfad", () => {
  assert.equal(normRelayUrl("jsp-polar.philipp.workers.dev"), "https://jsp-polar.philipp.workers.dev");
  assert.equal(normRelayUrl("https://jsp-polar.philipp.workers.dev/"), "https://jsp-polar.philipp.workers.dev");
  assert.equal(normRelayUrl("http://jsp-polar.philipp.workers.dev"), null);
  assert.equal(normRelayUrl("https://x.workers.dev/v3/users"), null);
  assert.equal(normRelayUrl("https://a:b@x.workers.dev"), null);
  assert.equal(normRelayUrl(""), null);
});

test("Kopplungs-ID: 43 Zeichen Base64url", () => {
  const id = newPairId(() => new Uint8Array(32).fill(255));
  assert.equal(id, "_".repeat(42) + "8");
  assert.match(newPairId(), /^[A-Za-z0-9_-]{43}$/);
});

test("Abruf: alle Abfragen, Antworten werden Teile wie beim Datenexport", async () => {
  const asked = [];
  const get = async (path) => {
    asked.push(path);
    if (path.startsWith("/v3/users/continuous-heart-rate/2026-12-18")) return { ok: true, body: { date: "2026-12-18", heart_rate_samples: [{ heart_rate: 60, sample_time: "08:00:00" }] } };
    if (path === "/v3/exercises?zones=true&samples=true")
      return { ok: true, body: [{ id: 8507262508, start_time: "2026-12-18T08:38:08", duration: "PT30M2S", sport: "CYCLING", calories: 292, heart_rate: { average: 110, maximum: 127 } }] };
    if (path === "/v3/users/sleep") return { ok: true, body: { nights: [{ date: "2026-12-18", deep_sleep: 3600, light_sleep: 12000, rem_sleep: 5000 }] } };
    return { ok: true, body: null };
  };
  const res = await pullParts("2026-12-17", "2026-12-18", get);
  assert.equal(res.stop, false);
  assert.equal(asked.length, 7);
  const ex = res.parts.flatMap((p) => p.exercises);
  assert.equal(ex.length, 1);
  assert.equal(ex[0].external_id, "8507262508");
  assert.equal(ex[0].duration_s, 1802);
  assert.equal(ex[0].hr_avg, 110);
  assert.equal(res.parts.flatMap((p) => p.heart)[0].points[0][0], 480);
  assert.equal(res.parts.flatMap((p) => p.sleep)[0].deep_s, 3600);
});

test("Abruf bricht bei ungültigem Gerät bzw. Polar-Zugang ab", async () => {
  const res = await pullParts("2026-12-18", "2026-12-18", async () => ({ ok: false, status: 401, body: { message: "Bitte neu verbinden." } }));
  assert.equal(res.stop, true);
  assert.deepEqual(res.errors, ["Bitte neu verbinden."]);
  const soft = await pullParts("2026-12-18", "2026-12-18", async (p) => (p.includes("sleep") ? { ok: false, status: 502, body: { message: "kaputt" } } : { ok: true, body: null }));
  assert.equal(soft.stop, false);
  assert.equal(soft.errors.length, 1);
});

test("Polar-Zeilen unter Import/Export und Training eingebunden", () => {
  const tv = readFileSync(new URL("./transferview.js", import.meta.url), "utf8");
  assert.match(tv, /id: "polar", label: "Polar"/);
  const tr = readFileSync(new URL("./training.js", import.meta.url), "utf8");
  assert.match(tr, /\$\{polarTrainingHtml\(\)\}/);
  const app = readFileSync(new URL("./app.js", import.meta.url), "utf8");
  assert.match(app, /polarRelayBoot\(store\)/);
});
