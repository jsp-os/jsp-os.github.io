// Grafiken im Querformat (1.299.0): welche Elemente als Grafik zählen
import test from "node:test";
import assert from "node:assert/strict";
import { HTML_CHARTS, isChart } from "./chartrule.js";

/** Kleines Ersatz-Element: nur was isChart braucht. */
function el(tag, { classes = [], parent = null, inside = [] } = {}) {
  const node = {
    tagName: tag.toUpperCase(),
    parentElement: parent,
    matches: (sel) => sel.split(",").some((s) => classes.includes(s.trim().replace(/^\./, ""))),
    closest: (sel) => {
      for (let n = node; n; n = n.parentElement) if (n.matches(sel) || sel.split(",").some((s) => s.trim() === n.tagName.toLowerCase())) return n;
      return inside.some((s) => sel.includes(s)) ? {} : null;
    },
  };
  return node;
}

test("großes SVG ist eine Grafik, kleines (Symbol) nicht", () => {
  assert.equal(isChart(el("svg"), { width: 320, height: 120 }), true);
  assert.equal(isChart(el("svg"), { width: 60, height: 22 }), false);
});

test("HTML-Grafik aus der Liste zählt, anderes HTML nicht", () => {
  assert.ok(HTML_CHARTS.includes(".lw-band"));
  assert.equal(isChart(el("div", { classes: ["lw-band"] }), { width: 340, height: 70 }), true);
  assert.equal(isChart(el("div", { classes: ["card"] }), { width: 340, height: 70 }), false);
});

test("SVG in einer HTML-Grafik und Grafiken in Bedienelementen zählen nicht einzeln", () => {
  const band = el("div", { classes: ["lw-band"] });
  assert.equal(isChart(el("svg", { parent: band }), { width: 300, height: 100 }), false);
  assert.equal(isChart(el("svg", { inside: ["button"] }), { width: 300, height: 100 }), false);
});
