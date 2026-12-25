// Nutrition mit Speichern-Knopf (1.368.0): Entwurf statt sofortigem Schreiben
import { test } from "node:test";
import assert from "node:assert/strict";
import * as ND from "./nutridraft.js";

function setup(view = "diary") {
  ND.resetDraftForTests();
  const disk = new Map([["nutrition", { meals: { a: 1 } }]]);
  const state = { view, applied: {}, reloaded: [] };
  const views = new Set(["diary", "food", "fast-entry"]);
  ND.initDraft({
    isActive: () => views.has(state.view),
    isView: (v) => views.has(v),
    write: async (k, v) => {
      if (v === null) disk.delete(k);
      else disk.set(k, v);
    },
    reload: async (keys) => state.reloaded.push(...keys),
    apply: (k, v) => (state.applied[k] = v),
    rerender: () => {},
  });
  return { disk, state };
}

test("merkt Nutrition-Schreibvorgänge in der Ansicht, schreibt erst beim Speichern", async () => {
  const { disk } = setup();
  const local = { meals: { a: 2 } };
  assert.equal(ND.intercept("nutrition", local), true);
  local.meals.a = 3; // spätere Änderung am Objekt verändert den Entwurf nicht
  assert.equal(ND.intercept("water", { rows: [1] }), true);
  assert.equal(ND.draftCount(), 2);
  assert.deepEqual(disk.get("nutrition"), { meals: { a: 1 } });
  assert.match(ND.draftBarHtml(), /2 Änderungen nicht gespeichert/);
  assert.equal(await ND.saveDraft(), 2);
  assert.deepEqual(disk.get("nutrition"), { meals: { a: 2 } });
  assert.deepEqual(disk.get("water"), { rows: [1] });
  assert.equal(disk.has(ND.DRAFT_KEY), false);
  assert.equal(ND.draftCount(), 0);
  assert.equal(ND.draftBarHtml(), "");
});

test("andere Schlüssel und andere Ansichten werden sofort geschrieben", () => {
  const { state } = setup();
  assert.equal(ND.intercept("train", {}), false);
  assert.equal(ND.intercept("prefs", {}), false);
  state.view = "training";
  assert.equal(ND.intercept("nutrition", {}), false);
  assert.equal(ND.draftCount(), 0);
});

test("Verwerfen lädt den gespeicherten Stand neu", async () => {
  const { disk, state } = setup();
  ND.intercept("nutrition", { meals: { a: 9 } });
  ND.intercept("caffeine", { intakes: [] });
  assert.equal(await ND.discardDraft(), 2);
  assert.deepEqual(state.reloaded.sort(), ["caffeine", "nutrition"]);
  assert.deepEqual(disk.get("nutrition"), { meals: { a: 1 } });
  assert.equal(ND.draftCount(), 0);
});

test("Verlassen: nachfragen, speichern, verwerfen oder bleiben", async () => {
  const { disk } = setup();
  ND.intercept("nutrition", { meals: { a: 5 } });
  assert.equal(ND.leavesDraftArea("food"), false, "innerhalb von Nutrition keine Nachfrage");
  assert.equal(ND.leavesDraftArea("training"), true);
  assert.equal(await ND.leaveDraft(() => false), "stay");
  assert.equal(ND.draftCount(), 1);
  const answers = [false, true];
  assert.equal(await ND.leaveDraft(() => answers.shift()), "discarded");
  ND.intercept("nutrition", { meals: { a: 6 } });
  assert.equal(await ND.leaveDraft(() => true), "saved");
  assert.deepEqual(disk.get("nutrition"), { meals: { a: 6 } });
  assert.equal(await ND.leaveDraft(() => true), "none");
});

test("Entwurf wird abgelegt und beim Start wiederhergestellt", async () => {
  const { disk } = setup();
  ND.intercept("nutrition", { meals: { a: 7 } });
  ND.intercept("nutrition", { meals: { a: 8 } });
  await ND.persistNow();
  const saved = disk.get(ND.DRAFT_KEY);
  assert.deepEqual(saved, { changes: 2, values: { nutrition: { meals: { a: 8 } } } });
  const { state } = setup();
  assert.equal(ND.restoreDraft(saved), 2);
  assert.deepEqual(state.applied.nutrition, { meals: { a: 8 } });
  assert.equal(ND.restoreDraft({ values: { train: {} } }), 0, "fremde Schlüssel werden ignoriert");
  assert.equal(ND.restoreDraft(null), 0);
});

test("Text der Änderungen", () => {
  assert.equal(ND.changesText(1), "1 Änderung");
  assert.equal(ND.changesText(4), "4 Änderungen");
});

test("vergisst den Entwurf, wenn der Stand direkt geschrieben wurde", async () => {
  const { disk } = setup();
  ND.intercept("nutrition", { meals: { a: 4 } });
  await ND.persistNow();
  await ND.forgetDraft();
  assert.equal(ND.draftCount(), 0);
  assert.equal(disk.has(ND.DRAFT_KEY), false);
});

test("Supplements und Schnellerfassung: selbst speichern, beim Verlassen fragen (1.376.3)", async () => {
  const { disk, state } = setup("home");
  // Schnell-erfassen-Blatt offen: der Entwurf gilt auch außerhalb von Nutrition
  let sheet = true;
  ND.initDraft({
    isActive: () => sheet || state.view === "diary",
    isView: (v) => v === "diary",
    write: async (k, v) => (v === null ? disk.delete(k) : disk.set(k, v)),
    reload: async () => {},
    apply: () => {},
    rerender: () => {},
  });
  assert.equal(ND.DRAFT_KEYS.has("supp"), true);
  assert.equal(ND.intercept("supp", { intakes: [1] }), true);
  assert.equal(ND.intercept("water", { rows: [2] }), true);
  assert.equal(disk.has("supp"), false, "noch nicht gespeichert");
  assert.match(ND.draftBarHtml(true), /nd-bar--sheet/);
  sheet = false;
  assert.equal(ND.leavesDraftArea("home"), true, "Blatt zu, Seite dahinter gehört nicht zu Nutrition");
  assert.equal(ND.leavesDraftArea("diary"), false);
  let asked = "";
  assert.equal(await ND.leaveDraft((q) => ((asked = q), true), "in der Schnellerfassung"), "saved");
  assert.match(asked, /2 Änderungen in der Schnellerfassung sind nicht gespeichert/);
  assert.deepEqual(disk.get("supp"), { intakes: [1] });
});

test("Tippen in einem Feld zählt als eine Änderung (1.384.0)", () => {
  setup();
  const a = { matches: () => true };
  const b = { matches: () => true };
  globalThis.document = { activeElement: a };
  try {
    for (const name of ["S", "Sk", "Sky"]) ND.intercept("nutrition", { name });
    assert.equal(ND.draftCount(), 1);
    globalThis.document.activeElement = b;
    ND.intercept("nutrition", { name: "Sky", servings: 2 });
    assert.equal(ND.draftCount(), 2);
    globalThis.document.activeElement = null;
    ND.intercept("nutrition", { name: "x" });
    ND.intercept("nutrition", { name: "y" });
    assert.equal(ND.draftCount(), 4, "Knöpfe zählen wie bisher einzeln");
  } finally {
    delete globalThis.document;
  }
});
