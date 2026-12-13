import { test } from "node:test";
import assert from "node:assert/strict";
import { drawerHtml, setHiddenSections, setPrimeHidden, barChoices } from "./nav.js";
import * as D from "./pcdomain.js";

const esc = (v) => String(v);
const items = (html) => [...html.matchAll(/data-act="menu-go" data-arg="([a-z]+)"/g)].map((m) => m[1]);

test("Prime nimmt Superhuman und iCoach.me aus dem Menü (08.12.2026, wie PC)", () => {
  setHiddenSections([]);
  setPrimeHidden(D.appMode.primeHiddenAreas("prime"));
  const ids = items(drawerHtml({ view: "home", open: true, esc }));
  assert.ok(!ids.includes("superhuman"));
  assert.ok(!ids.includes("icoach"));
  assert.ok(ids.includes("health"));
  assert.ok(!barChoices().some((c) => c.id === "icoach"));
  // offener Bereich bleibt sichtbar
  assert.ok(items(drawerHtml({ view: "icoach", open: true, esc })).includes("icoach"));
  // HRT fällig: Superhuman bleibt
  setPrimeHidden(D.appMode.primeHiddenAreas("prime", true));
  assert.ok(items(drawerHtml({ view: "home", open: true, esc })).includes("superhuman"));
  // Charged: alles
  setPrimeHidden(D.appMode.primeHiddenAreas("charged"));
  const all = items(drawerHtml({ view: "home", open: true, esc }));
  assert.ok(all.includes("icoach") && all.includes("superhuman"));
});
