import { test } from "node:test";
import assert from "node:assert/strict";
import { srowHtml, switchInput } from "./rowicons.js";

test("Zeile nach Vorschlag A: Wert mit Stift, das Feld bleibt verborgen im Dokument (1.269.0)", () => {
  const closed = srowHtml({ icon: "user", label: "Name", value: "Philipp", key: "prof-name", editor: '<input data-prof="name" value="Philipp">' });
  assert.match(closed, /class="srow__text">Philipp/);
  assert.match(closed, /data-act="srow-edit" data-arg="prof-name"[^>]*>✎/);
  assert.match(closed, /<div class="srow__editor" hidden><input data-prof="name"/);
  const open = srowHtml({ label: "Name", value: "Philipp", key: "prof-name", open: true, editor: "<input>" });
  assert.match(open, /<div class="srow__value" hidden>/);
  assert.match(open, /<div class="srow__editor"><input>/);
  assert.match(open, /srow__value--done[^]*✓/);
});

test("Schalter in der Zeile und als Kontrollkästchen mit seinen Merkmalen", () => {
  const html = srowHtml({ label: "Ich lebe alkoholfrei", inline: true, control: switchInput('data-alcfree="1"', true, "Ich lebe alkoholfrei") });
  assert.match(html, /srow--inline/);
  assert.match(html, /<input type="checkbox" class="sw-input" role="switch" data-alcfree="1" checked/);
});
