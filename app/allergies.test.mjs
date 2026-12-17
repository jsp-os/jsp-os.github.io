// Health → Allergien am Handy (1.349.0, wie PC 1.0.411): Regeln aus pcdomain.js, Synchronisation.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as D from "./pcdomain.js";
import * as PS from "./pcsettings.js";

const A = D.allergyProfile;

test("Allergien gehen mit den Einstellungen an den PC", () => {
  assert.ok(PS.SYNC_KEYS.includes(A.ALLERGIES_SETTING));
});

test("Nussregel und Ersatz-Tipps wie am PC", () => {
  const e = { ...A.emptyAllergyEntry("a", "nut"), scope: "item", item: "Haselnuss" };
  const s = { entries: [e], dismissed: [] };
  const back = A.parseAllergyState(A.serializeAllergyState(s));
  assert.deepEqual(back.entries, s.entries);
  const g = A.gutAvoid(back);
  assert.equal(g.blocks("Haselnuss"), true);
  assert.equal(g.blocks("Walnuss"), false);
  assert.deepEqual(D.allergy.allergyHits("Müsli mit Haselnüssen", A.profileAllergens(back)), ["Haselnuss"]);
  assert.ok(D.allergyCardToPdf({ state: back, name: "", createdAt: "17.12.2026" }).length > 500);
});

test("Reiter, Suche, To-dos und Supplements sind angebunden", () => {
  const health = readFileSync(new URL("health.js", import.meta.url), "utf8");
  assert.match(health, /\["allergies", "Allergien", \[\["allergies", "Allergien"\]\]\]/);
  assert.match(health, /allergies: allergyState\(\)/);
  const search = readFileSync(new URL("searchview.js", import.meta.url), "utf8");
  assert.match(search, /if \(id === "allergy"\)/);
  const supp = readFileSync(new URL("diarysupp.js", import.meta.url), "utf8");
  assert.match(supp, /supplementAllergyLabels\(s\)/);
  const gut = readFileSync(new URL("microbiome.js", import.meta.url), "utf8");
  assert.match(gut, /gutWeek\(days, entries, v\.date, spice, avoid\)/);
});
