// Overview-Karten führen zur Seite des Tages (1.374.0, wie PC 1.0.450) – node --test overviewlinks.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as D from "./pcdomain.js";

const src = readFileSync(new URL("overview.js", import.meta.url), "utf8").replaceAll("\r\n", "\n");

/** `cardGoAttrs` aus overview.js ohne die übrigen Abhängigkeiten der Datei laden. */
function loadGoAttrs() {
  const start = src.indexOf("export function cardGoAttrs(");
  const end = src.indexOf("\n}\n", start);
  const body = src.slice(start, end + 2).replace("export function", "function");
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
  return new Function("D", "esc", `${body}\nreturn cardGoAttrs;`)(D, esc);
}

test("Ziele kommen aus pcdomain.js (gleich wie am PC)", () => {
  assert.deepEqual(D.overviewLinks.overviewCardTarget("nutrition"), { section: "nutrition", tab: "diary", withDate: true });
  assert.equal(D.overviewLinks.overviewCardTarget("gibt-es-nicht"), null);
});

test("Ernährung → Tagebuch des Tages, NEAT → Training · NEAT des Tages, Mikrobiom → Health", () => {
  const go = loadGoAttrs();
  assert.equal(go("nutrition", "2026-12-07"), 'data-act="menu-go" data-arg="nutrition" data-tab="diary" data-diary-date="2026-12-07"');
  // Energieverbrauch (1.409.0, Wunsch 01.01.2027): Auswerten · Tagessumme des Tages
  assert.equal(go("energy", "2026-12-07"), 'data-act="menu-go" data-arg="nutrition" data-tab="totals" data-page="analysis" data-diary-date="2026-12-07"');
  assert.equal(go("neat", "2026-12-21"), 'data-act="menu-go" data-arg="training" data-tab="neat" data-neat-date="2026-12-21"');
  assert.equal(go("microbiome-status", "2026-12-21"), 'data-act="menu-go" data-arg="health" data-tab="microbiome"');
  assert.equal(go("gibt-es-nicht", "2026-12-21"), null);
});

test("Pfeil steht im Kartenkopf, Klick klappt die Karte nicht um", () => {
  assert.match(src, /<h3>\$\{esc\(title\)\}\$\{cardGoHtml\(id, title\)\}<\/h3>/);
  assert.match(src, /closest\("\.ov-card__go"\)\) event\.preventDefault\(\)/);
});
