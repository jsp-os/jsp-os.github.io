// Aktionsnamen (data-act) sind in der ganzen Handy-App eindeutig (1.217.0): Die Aktionen der Module werden
// in app.js bzw. trainingactions.js zusammengeführt – ein doppelter Name überdeckt still den anderen
// (so tat „Weitere anzeigen“ der Maschinendatenbank nichts, weil „train-more“ zweimal vergeben war).
// node --test actions.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";

const DIR = new URL(".", import.meta.url);
const SKIP = new Set(["pcdomain.js", "app.bundle.js"]);

test("jede Aktion ist nur einmal angelegt", () => {
  const where = new Map();
  for (const file of readdirSync(DIR).filter((f) => f.endsWith(".js") && !SKIP.has(f))) {
    const text = readFileSync(new URL(file, DIR), "utf8");
    // Schlüssel der Aktionsobjekte: „  "name": (el) => …“ bzw. „  "name": async () => …“
    for (const m of text.matchAll(/^\s+"([a-z][a-z0-9-]*)":\s*(?:async\s*)?\(/gm)) {
      const list = where.get(m[1]) ?? [];
      list.push(file);
      where.set(m[1], list);
    }
  }
  const twice = [...where].filter(([, files]) => files.length > 1).map(([k, files]) => `${k}: ${files.join(", ")}`);
  assert.deepEqual(twice, []);
  assert.ok(where.size > 300, "Aktionen gefunden");
});

test("Weitere anzeigen der Datenbank hat eine eigene Aktion", () => {
  const db = readFileSync(new URL("trainingdb.js", DIR), "utf8");
  assert.match(db, /"train-db-more":/);
  assert.doesNotMatch(db, /data-act="train-more"/);
});
