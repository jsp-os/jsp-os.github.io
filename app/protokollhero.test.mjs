// Kopfbild je Protokoll (1.378.0, wie PC 1.0.467, Variante A) und Weg zu Protocols aus dem Menü.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as D from "./pcdomain.js";

test("Kopfbild kommt aus pcdomain.js, Prime still, Charged bewegt", () => {
  const s = D.protocols.emptyProtocolState();
  const c = D.protokollHero.protokollHeroHtml("happy-life-50", s, { today: "2026-12-23", wide: false, mode: "charged" });
  const p = D.protokollHero.protokollHeroHtml("happy-life-50", s, { today: "2026-12-23", wide: false, mode: "prime" });
  assert.match(c, /@keyframes/);
  assert.match(p, /bz-still/);
  assert.doesNotMatch(p, /<style>/);
  assert.equal(D.protokollHero.protokollHeroHtml("besser-50", s, { today: "2026-12-23", wide: false }), "");
});

test("Protocols zeigt das Kopfbild über dem gewählten Protokoll", () => {
  const view = readFileSync(new URL("protocolsview.js", import.meta.url), "utf8");
  assert.match(view, /extra === "besser-50" \? "" : D\.protokollHero\.protokollHeroHtml\(extra \?\? active\.id, state, \{ today: today\(\), wide: false, mode: appMode\(\), fotoBase: "protokoll\/" \}\)/);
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

test("Fotos (1.378.3): schmaler Zuschnitt neben der App, offline vorgeladen", async () => {
  const { existsSync } = await import("node:fs");
  const s = D.protocols.emptyProtocolState();
  const h = D.protokollHero.protokollHeroHtml("greger", s, { today: "2026-12-23", wide: false, mode: "charged", fotoBase: "protokoll/" });
  assert.match(h, /src="protokoll\/greger-m\.webp"/);
  const sw = readFileSync(new URL("sw.js", import.meta.url), "utf8");
  for (const id of Object.keys(D.protokollHero.PROTOKOLL_FOTOS)) {
    assert.ok(existsSync(new URL(`protokoll/${id}-m.webp`, import.meta.url)), id);
    assert.ok(sw.includes(`"protokoll/${id}-m.webp"`), id);
  }
});
