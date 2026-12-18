// Zurück an den letzten Ort (1.353.0, wie PC 1.0.415): letzte zwei Orte, gleicher Ort ersetzt.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { BACK_MAX, clearPlaces, peekPlace, popPlace, pushPlace } from "./navback.js";

test("merkt sich nur die letzten zwei Orte, gleicher Ort ersetzt den letzten", () => {
  clearPlaces();
  assert.equal(BACK_MAX, 2);
  pushPlace({ view: "health", key: "health", scrollY: 0 });
  pushPlace({ view: "body", key: "body|overview", scrollY: 100 });
  pushPlace({ view: "body", key: "body|overview", scrollY: 1680, card: { title: "Die 10 Vitalparameter", offset: 20 } });
  pushPlace({ view: "body", key: "body|dashboard", scrollY: 0 });
  assert.equal(popPlace().key, "body|dashboard");
  assert.equal(popPlace().card.title, "Die 10 Vitalparameter");
  assert.equal(popPlace(), null);
  assert.equal(peekPlace(), null);
});

test("Kopf und Klicks sind angebunden", () => {
  const base = readFileSync(new URL("appbase.js", import.meta.url), "utf8");
  assert.match(base, /data-act="nav-back"/);
  const app = readFileSync(new URL("app.js", import.meta.url), "utf8");
  assert.match(app, /notePlace\(el\);/);
  assert.match(app, /NB\.startNavBack\(S\);/);
  const acts = readFileSync(new URL("appactions.js", import.meta.url), "utf8");
  assert.match(acts, /"nav-back": \(\) =>/);
});
