// Verdauungstagebuch am Handy (1.270.0, wie PC 1.0.334 repo/gut.rs): speichern, ändern, Datei, löschen, Prüfung
import { test } from "node:test";
import assert from "node:assert/strict";
import * as H from "./healthdata.js";
import * as D from "./pcdomain.js";

let n = 0;
const uuid = () => `01900000-0000-7000-8000-${String(++n).padStart(12, "0")}`;
const input = (over = {}) => ({ id: null, date: "2026-12-09", time: "07:30", kind: "digestion", bristol: 4, bloating: 1, pain: false, urgency: false, incomplete: false, antibiotics: false, lab: null, notes: null, ...over });

test("Verdauung speichern, ändern, Datei und löschen (Grabstein)", () => {
  const local = H.emptyHealthLocal();
  const catalog = { pc: { gut_log: [{ id: "pc-1", date: "2026-12-01", time: "10:00", kind: "stool_test", bristol: null, bloating: null, pain: 0, urgency: 0, incomplete: 0, antibiotics: 0, lab: "Biovis", notes: null, file_name: "x.pdf", created_at: "a", updated_at: "a" }] } };
  const id = H.saveGut(catalog, local, input(), { uuid });
  let all = H.gutOf(catalog, local);
  assert.equal(all.length, 2);
  assert.equal(all[0].id, id, "neueste zuerst");
  assert.equal(all[0].bristol, 4);
  assert.equal(all[1].fileName, "x.pdf");
  H.saveGut(catalog, local, input({ id, bristol: 6, pain: true, notes: "  nach Linsen " }), { uuid });
  all = H.gutOf(catalog, local);
  assert.equal(all[0].bristol, 6);
  assert.equal(all[0].pain, true);
  assert.equal(all[0].notes, "nach Linsen");
  H.setGutFile(catalog, local, "pc-1", "neu.pdf");
  assert.equal(H.gutOf(catalog, local)[1].fileName, "neu.pdf");
  H.deleteGut(catalog, local, "pc-1");
  assert.equal(H.gutOf(catalog, local).length, 1);
  const tables = H.healthTables(local);
  assert.equal(tables.gut_log.length, 1, "Tabelle gut_log geht an den PC");
  assert.equal(tables.gut_log[0].pain, 1, "Schalter als 0/1 wie in SQLite");
  assert.ok(H.unsentHealth(local) >= 1);
});

test("Prüfung wie am PC", () => {
  const local = H.emptyHealthLocal();
  assert.throws(() => H.saveGut({}, local, input({ bristol: 9 }), { uuid }));
  assert.throws(() => H.saveGut({}, local, input({ bristol: null, bloating: null }), { uuid }));
  assert.throws(() => H.saveGut({}, local, input({ time: "25:00" }), { uuid }));
  assert.ok(H.saveGut({}, local, input({ kind: "stool_test", bristol: null, bloating: null, lab: "Labor" }), { uuid }));
  assert.equal(D.microbiome.SPICE_POINT_KEY, "ui.microbiome_spice");
});
