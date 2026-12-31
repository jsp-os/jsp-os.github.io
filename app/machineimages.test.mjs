import { test } from "node:test";
import assert from "node:assert/strict";
import * as MI from "./machineimages.js";

const pkg = (over = {}, images = [{ machine: "gym80-3001", type: "image/jpeg", w: 800, h: 500, data: "AAEC" }]) => ({
  format: "lifespan-os-bilderpaket",
  package: { key: "bilder-gym80", manufacturer: "gym80", folder: "Gym80", version: "2026-11-20", part: 1, parts: 2, images: 3, ...over },
  images,
});

test("Bilderpaket wird geprüft und gelesen", () => {
  const p = MI.parsePackage(JSON.stringify(pkg()));
  assert.equal(p.package.key, "bilder-gym80");
  assert.equal(p.package.parts, 2);
  assert.equal(p.package.images, 3);
  assert.equal(p.images.length, 1);
  assert.throws(() => MI.parsePackage("kein json"), /kein gültiges JSON/);
  assert.throws(() => MI.parsePackage(JSON.stringify({ format: "lifespan-os-paket" })), /kein Bilderpaket/);
  assert.throws(() => MI.parsePackage(JSON.stringify(pkg({ version: "" }))), /Name oder Stand/);
});

test("ungültige Bilder werden ausgelassen", () => {
  const p = MI.parsePackage(
    pkg({}, [
      { machine: "a", type: "image/jpeg", data: "AA" },
      { machine: "", type: "image/jpeg", data: "AA" },
      { machine: "b", type: "text/html", data: "AA" },
      { machine: "c", type: "image/png" },
    ]),
  );
  assert.deepEqual(p.images.map((x) => x.machine), ["a"]);
});

test("Paketliste: nur sichere Dateinamen", () => {
  const list = MI.parseIndex({
    format: "lifespan-os-bilderpaketliste",
    packages: [
      { key: "bilder-panatta", manufacturer: "Panatta", folder: "Panatta", version: "2026-11-20", images: 298, bytes: 100, files: ["Panatta.json", "Panatta-2.json", "../x.json"] },
      { key: "ohne-dateien", files: [] },
    ],
  });
  assert.equal(list.length, 1);
  assert.deepEqual(list[0].files, ["Panatta.json", "Panatta-2.json"]);
  assert.throws(() => MI.parseIndex({ format: "x" }), /ungültig/);
});

test("Zustand gegenüber dem installierten Paket", () => {
  const e = { version: "2026-11-20" };
  assert.equal(MI.packageState(e, null), "none");
  assert.equal(MI.packageState(e, { version: "2026-11-20", parts: 2, partsDone: [1] }), "partial");
  assert.equal(MI.packageState(e, { version: "2026-11-20", parts: 2, partsDone: [1, 2] }), "current");
  assert.equal(MI.packageState(e, { version: "2026-11-01", parts: 1, partsDone: [1] }), "old");
});

test("mehrere Bilder je Maschine: Schlüssel und Anzahl", () => {
  assert.equal(MI.imageKey("gym80-3001"), "gym80-3001");
  assert.equal(MI.imageKey("gym80-3001", 2), "gym80-3001#2");
  const c = MI.countKeys(["gym80-3001", "gym80-3001#1", "gym80-3001#2", "panatta-1", "a-b-c#10"]);
  assert.equal(c.get("gym80-3001"), 3);
  assert.equal(c.get("panatta-1"), 1);
  assert.equal(c.get("a-b-c"), 1);
  const p = MI.parsePackage(pkg({}, [
    { machine: "m", i: 2, type: "image/jpeg", data: "AA" },
    { machine: "m", type: "image/jpeg", data: "AA" },
    { machine: "x#1", type: "image/jpeg", data: "AA" },
  ]));
  assert.deepEqual(p.images.map((x) => [x.machine, x.i]), [["m", 2], ["m", 0]]);
});

test("Base64 wird zu Bytes", () => {
  assert.deepEqual([...MI.decodeBase64("AAEC")], [0, 1, 2]);
});

test("ohne Bilder kein Platzhalter", () => {
  assert.equal(MI.thumb("gym80-3001"), "");
  assert.equal(MI.has("gym80-3001"), false);
  assert.equal(MI.thumbButton("gym80-3001", "Beinpresse"), "");
  assert.equal(MI.thumbButton("gym80-3001", "Beinpresse", { inner: true }), "");
});

test("Maschinenbild (1.403.0): nach rechts wischen = nächste, nach links = vorige, senkrecht und kurz = nichts", async () => {
  const { swipeStep } = await import("./machineimages.js");
  assert.deepEqual(
    [swipeStep(90, 10), swipeStep(-90, -10), swipeStep(30, 0), swipeStep(60, 80)],
    [1, -1, 0, 0],
  );
});
