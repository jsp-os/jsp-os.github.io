// Kopfbild je Protokoll (1.378.0, wie PC 1.0.467, Variante A) und Weg zu Protocols aus dem Menü.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as D from "./pcdomain.js";

test("Kopfbild kommt aus pcdomain.js, Prime still, Charged bewegt", () => {
  const s = D.protocols.emptyProtocolState();
  const c = D.protokollHero.protokollHeroHtml("greger", s, { today: "2026-12-23", wide: false, mode: "charged" });
  const p = D.protokollHero.protokollHeroHtml("greger", s, { today: "2026-12-23", wide: false, mode: "prime" });
  assert.match(c, /@keyframes/);
  assert.match(p, /bz-still/);
  assert.doesNotMatch(p, /<style>/);
  assert.equal(D.protokollHero.protokollHeroHtml("besser-50", s, { today: "2026-12-23", wide: false }), "");
});

test("Protocols zeigt das Kopfbild über dem gewählten Protokoll", () => {
  const view = readFileSync(new URL("protocolsview.js", import.meta.url), "utf8");
  assert.match(view, /extra === "besser-50" \? "" : D\.protokollHero\.protokollHeroHtml\(extra \?\? active\.id, state, \{ today: today\(\), wide: false, mode: appMode\(\) \}\)/);
  assert.match(readFileSync(new URL("app.css", import.meta.url), "utf8"), /\.ph-hero \{/);
});

test("Body aus Menü und unterer Leiste öffnet die Seite mit Reitern, nicht direkt das Formular", () => {
  const a = readFileSync(new URL("appactions.js", import.meta.url), "utf8");
  assert.match(a, /el\.dataset\.tab\?\.startsWith\("entry"\) && !fromMenu\) return bodyOpenEntry/);
});

test("Overview-Karten mit eigenem Kopf haben nur einen Klappknopf", () => {
  const css = readFileSync(new URL("app.css", import.meta.url), "utf8");
  assert.doesNotMatch(css, /details\.ov-card > summary::after \{ content: "▾"/);
  assert.match(css, /details\.ov-card:not\(\[open\]\) > summary::after \{ rotate: -90deg; \}/);
});
