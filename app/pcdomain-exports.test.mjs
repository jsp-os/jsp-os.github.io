// Jeder Zugriff „D.<Name>“ in den Handy-Modulen muss in pcdomain.js vorhanden sein (Handy 1.254.1).
// Anlass 07.12.2026: D.mealPick fehlte im Bündel – das Supplement-Formular und „Jetzt eintragen“
// brachen beim Anzeigen ab, danach reagierte die Seite nicht mehr.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import * as D from "./pcdomain.js";

const here = new URL(".", import.meta.url);

test("alle D.<Name> der Handy-Module gibt es in pcdomain.js", () => {
  const missing = [];
  for (const file of readdirSync(here)) {
    if (!file.endsWith(".js") || file === "pcdomain.js" || file === "app.bundle.js" || file === "sw.js") continue;
    const text = readFileSync(new URL(file, here), "utf8");
    if (!/import \* as D from "\.\/pcdomain\.js"/.test(text)) continue;
    for (const m of text.matchAll(/(?<![\w.$])D\.([A-Za-z_$][\w$]*)/g)) {
      if (!(m[1] in D)) missing.push(`${file}: D.${m[1]}`);
    }
  }
  assert.deepEqual([...new Set(missing)], []);
});
