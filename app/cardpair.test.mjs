import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pairCards } from "./cardpair.js";

const ids = (l) => l.map((c) => c.id);

test("Mahlzeiten stehen über dem Wasserhaushalt, an dessen Stelle", () => {
  const list = [{ id: "water" }, { id: "fasttrack" }, { id: "meals" }, { id: "caffeine" }];
  assert.deepEqual(ids(pairCards(list, "meals", "water")), ["meals", "water", "fasttrack", "caffeine"]);
});

test("ohne eine der Karten bleibt die Reihenfolge", () => {
  const list = [{ id: "fasttrack" }, { id: "meals" }];
  assert.deepEqual(ids(pairCards(list, "meals", "water")), ["fasttrack", "meals"]);
});

test("das Tagebuch nutzt das Paar", () => {
  const src = readFileSync(new URL("./diary.js", import.meta.url), "utf8");
  assert.match(src, /pairCards\([\s\S]*?"meals",\s*"water",?\s*\)/);
});
