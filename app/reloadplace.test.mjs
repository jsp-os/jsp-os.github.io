// Seite nach Pull to refresh behalten (1.378.1, Meldung des Nutzers 23.12.2026)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { RELOAD_MAX_AGE, saveReloadPlace, takeReloadPlace } from "./reloadplace.js";

const mem = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
};
const place = { view: "body", arg: null, tabs: { bodyTab: "protocols", pageView: "entry", trainTab: null }, scrollY: 420, card: { title: "/ 50 Tage Happy Life", offset: 90 }, key: "x" };
const allowed = new Set(["body", "home", "body-entry"]);

test("merkt Ansicht, Reiter und Karte und gibt sie einmal zurück", () => {
  const st = mem();
  assert.equal(saveReloadPlace(place, "acc1", { st, now: 1000 }), true);
  const p = takeReloadPlace("acc1", allowed, { st, now: 5000 });
  assert.deepEqual(p, { view: "body", arg: null, tabs: { bodyTab: "protocols", pageView: "entry", trainTab: null }, scrollY: 420, card: { title: "/ 50 Tage Happy Life", offset: 90 } });
  assert.equal(takeReloadPlace("acc1", allowed, { st, now: 5000 }), null);
});

test("kein Ort bei anderem Konto, zu alt oder nicht erlaubter Ansicht", () => {
  const st = mem();
  saveReloadPlace(place, "acc1", { st, now: 1000 });
  assert.equal(takeReloadPlace("acc2", allowed, { st, now: 2000 }), null);
  saveReloadPlace(place, "acc1", { st, now: 1000 });
  assert.equal(takeReloadPlace("acc1", allowed, { st, now: 1000 + RELOAD_MAX_AGE + 1 }), null);
  saveReloadPlace({ ...place, view: "workout" }, "acc1", { st, now: 1000 });
  assert.equal(takeReloadPlace("acc1", allowed, { st, now: 2000 }), null);
});

test("nimmt nur Reiter-Felder und übersteht kaputte Einträge", () => {
  const st = mem();
  st.setItem("jsp-reload-place", JSON.stringify({ at: 1000, account: "", view: "body", tabs: { bodyTab: "lifestyle", evil: "x", healthTab: 3 } }));
  assert.deepEqual(takeReloadPlace("", allowed, { st, now: 1500 }).tabs, { bodyTab: "lifestyle" });
  st.setItem("jsp-reload-place", "{kaputt");
  assert.equal(takeReloadPlace("", allowed, { st, now: 1500 }), null);
});

test("Pull to refresh merkt den Ort, der Start öffnet ihn wieder", () => {
  const pr = readFileSync(new URL("./pullrefresh.js", import.meta.url), "utf8");
  assert.match(pr, /remember\(\);[\s\S]*location\.reload\(\)/);
  const app = readFileSync(new URL("./app.js", import.meta.url), "utf8");
  assert.match(app, /remember: \(\) => saveReloadPlace\(NB\.snapshot\(S\), S\.accountId\)/);
  assert.match(app, /takeReloadPlace\(S\.accountId/);
});
