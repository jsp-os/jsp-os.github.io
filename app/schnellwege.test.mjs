// Schnellerfassung „Koffein“ und Druck-Effekt langer Karten (1.382.1) – node --test schnellwege.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (f) => readFileSync(new URL(f, import.meta.url), "utf8");

test("„+“ → Koffein öffnet das Formular im Tagebuch, nicht die Simulation in iCoach.me", () => {
  const src = read("navshell.js");
  const start = src.indexOf("export function quickGo(");
  const body = src.slice(start, src.indexOf("\n}\n", start));
  assert.match(body, /id === "caffeine"\) \{[^}]*newCaffeineToday\(\);\s*go\("diary"\)/);
  assert.doesNotMatch(body, /icoach|icTab/);
});

test("Karten verkleinern sich beim Antippen nicht (lange Listen springen sonst unter dem Finger weg)", () => {
  const rules = read("app.css").match(/^[^\n{}]*:active[^\n{}]*\{[^}]*transform:[^}]*\}/gm) ?? [];
  assert.ok(rules.length > 0);
  for (const r of rules) assert.doesNotMatch(r.split("{")[0], /\.(ov-card|card|db-card)\b/);
});
