import { test } from "node:test";
import assert from "node:assert/strict";
import * as SD from "./superdata.js";
import * as D from "./pcdomain.js";

let n = 0;
const uuid = () => `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`;
const now = new Date("2026-11-14T08:00:00Z");

function catalog() {
  return {
    pc: {
      hrt_entry: [
        { id: "e-pc", date: "2026-11-06", time: "11:00", status: "taken", hormone: "Testosteron Enantat", amount: 52.5, unit: "mg", route: "im", site: "Oberschenkel links (vastus lateralis)", manufacturer: "Panpharma", batch: "60172", expiry_date: "2031-03-31", concentration_mg_ml: 250, volume_ml: 0.21, vial_volume_ml: 1, needle: "27G", prescription: null, reaction: null, notes: null, created_at: "2026-11-06T18:33:49.015Z", updated_at: "2026-11-06T18:33:49.015Z" },
      ],
      hrt_product: [{ id: "p-pc", hormone: "Testosteron Enantat", manufacturer: "Panpharma", batch: "60172", expiry_date: "2031-03-31", vial_volume_ml: 1, concentration_mg_ml: 250, created_at: "2026-11-08T11:52:22.428Z", updated_at: "2026-11-08T11:52:22.428Z" }],
      settings: [],
    },
  };
}

test("Gabe aus dem Formular speichern (Menge aus Volumen × Konzentration)", () => {
  const c = catalog();
  const l = SD.emptySuperLocal();
  const entries = SD.hrtEntriesOf(c, l);
  let d = D.hrt.emptyHrtDraft("2026-11-13", "10:30");
  d.hormone = "Testosteron Enantat";
  d = D.hrt.prefillFromLast(d, entries);
  assert.equal(d.batch, "60172");
  d.volumeMl = "0,2";
  const r = D.hrt.hrtDraftToInput(d);
  assert.equal(r.ok, true);
  assert.equal(r.input.amount, 50);
  const e = SD.saveHrtEntry(c, l, r.input, { uuid, now });
  assert.equal(e.amount, 50);
  const all = SD.hrtEntriesOf(c, l);
  assert.equal(all.length, 2);
  assert.equal(all[0].id, e.id);
  assert.equal(D.duplicateHrtEntries({ ...r.input, id: null }, all).length, 1);
  const t = SD.superTables(l);
  assert.equal(t.hrt_entry.length, 1);
  assert.equal(t.hrt_entry[0].concentration_mg_ml, 250);
  assert.equal(SD.unsentSuper(l), 1);
});

test("Prüfungen wie hrt.rs", () => {
  const c = catalog();
  const l = SD.emptySuperLocal();
  const base = { id: null, date: "2026-11-13", time: null, status: "taken", hormone: "Test", amount: 10, unit: "mg", route: null };
  assert.throws(() => SD.saveHrtEntry(c, l, { ...base, unit: "kg" }, { uuid, now }), /Einheit/);
  assert.throws(() => SD.saveHrtEntry(c, l, { ...base, hormone: " " }, { uuid, now }), /Art/);
  assert.throws(() => SD.saveHrtEntry(c, l, { ...base, volumeMl: 200 }, { uuid, now }), /Injektionsvolumen/);
  assert.throws(() => SD.saveHrtEntry(c, l, { ...base, route: "xx" }, { uuid, now }), /Anwendung/);
  assert.throws(() => SD.saveHrtEntry(c, l, { ...base, date: "2026-02-30" }, { uuid, now }), /Datum/);
});

test("PC-Gabe ändern und löschen, Präparate", () => {
  const c = catalog();
  const l = SD.emptySuperLocal();
  const e = SD.hrtEntriesOf(c, l)[0];
  SD.saveHrtEntry(c, l, { ...e, notes: "ok" }, { uuid, now });
  assert.equal(SD.hrtEntriesOf(c, l)[0].notes, "ok");
  assert.equal(SD.hrtEntriesOf(c, l)[0].createdAt, "2026-11-06T18:33:49.015Z");
  SD.deleteHrtEntry(c, l, "e-pc", now);
  assert.equal(SD.hrtEntriesOf(c, l).length, 0);
  assert.deepEqual(SD.superTables(l).deleted_record.map((d) => d.id), ["hrt_entry:e-pc"]);
  const p = SD.saveProduct(c, l, { id: null, hormone: "hCG", manufacturer: null, batch: "X1", expiryDate: null, vialVolumeMl: 5, concentrationMgMl: null }, { uuid, now });
  assert.equal(SD.productsOf(c, l).length, 2);
  SD.deleteProduct(c, l, p.id, now);
  assert.equal(SD.productsOf(c, l).length, 1);
  SD.markSuperSent(l);
  c.pc.hrt_entry = [];
  SD.pruneSuper(c, l);
  assert.equal(Object.keys(l.deleted).length, 0);
});

test("Präparat-Notiz nur ab Schema 128 (PC 1.0.465)", () => {
  const input = { id: null, hormone: "hCG", manufacturer: null, batch: "N1", expiryDate: null, vialVolumeMl: 5, concentrationMgMl: null, notes: "  Kühl lagern " };
  const old = catalog();
  old.schemaVersion = 127;
  const l1 = SD.emptySuperLocal();
  SD.saveProduct(old, l1, input, { uuid, now });
  const sent1 = SD.superTables(l1).hrt_product[0];
  assert.equal("notes" in sent1, false, "älterer PC bekommt keine unbekannte Spalte");
  const neu = catalog();
  neu.schemaVersion = 128;
  const l2 = SD.emptySuperLocal();
  const p = SD.saveProduct(neu, l2, input, { uuid, now });
  assert.equal(p.notes, "Kühl lagern");
  assert.equal(SD.superTables(l2).hrt_product[0].notes, "Kühl lagern");
  assert.equal(SD.productsOf(neu, l2).find((x) => x.id === p.id).notes, "Kühl lagern");
});

test("Checkliste: Vorlage, abhaken, senden", () => {
  const c = catalog();
  const l = SD.emptySuperLocal();
  let list = SD.checklistOf(c, l);
  const first = list.materials[0];
  list = D.hrtChecklist.toggleItem(list, "materials", first.id);
  SD.setChecklist(l, list, now);
  assert.equal(SD.checklistOf(c, l).materials[0].done, true);
  const t = SD.superTables(l);
  assert.equal(t.settings[0].key, "ui.hrt_checklist");
  SD.markSuperSent(l);
  c.pc.settings = [{ key: "ui.hrt_checklist", value: t.settings[0].value, updated_at: "2026-11-14T09:00:00Z" }];
  const l2 = SD.pruneSuper(c, l);
  assert.equal(l2.checklist, null);
  assert.equal(SD.checklistOf(c, l2).materials[0].done, true);
});

const SUB_PC = "11111111-1111-4111-8111-111111111111";
function protoCatalog() {
  return {
    pc: {
      protocol_substance: [{ id: SUB_PC, name: "BPC-157", category: "peptide", unit: "µg", default_route: "sc", notes: null, archived: 0, created_at: "2026-10-01T10:00:00.000Z", updated_at: "2026-10-01T10:00:00.000Z" }],
      protocol_entry: [{ id: "pe-pc", substance_id: SUB_PC, date: "2026-11-10", time: "08:00", amount: 250, route: "sc", site: "Bauch links", notes: null, created_at: "2026-11-10T08:00:00.000Z", updated_at: "2026-11-10T08:00:00.000Z" }],
      settings: [],
    },
  };
}

test("Protokoll: Substanz anlegen, Einnahme erfassen, Auswertung", () => {
  const c = protoCatalog();
  const l = SD.emptySuperLocal();
  const subs = SD.substancesOf(c, l);
  assert.equal(subs[0].entryCount, 1);
  assert.equal(subs[0].lastDate, "2026-11-10");
  const sd = D.protocol.emptySubstanceDraft();
  sd.name = "Metformin";
  sd.category = "medication";
  sd.unit = "Tablette(n)";
  const s = SD.saveSubstance(c, l, D.protocol.substanceDraftToInput(sd).input, { uuid, now });
  assert.equal(s.name, "Metformin");
  assert.throws(() => SD.saveSubstance(c, l, { ...D.protocol.substanceDraftToInput(sd).input, name: "bpc-157" }, { uuid, now }), /gibt es bereits/);
  const ed = D.protocol.emptyEntryDraft("2026-11-14", "07:30");
  ed.substanceId = SUB_PC;
  ed.amount = "250";
  const e = SD.saveProtocolEntry(c, l, D.protocol.entryDraftToInput(ed).input, { uuid, now });
  assert.equal(e.substanceName, "BPC-157");
  assert.equal(e.unit, "µg");
  const all = SD.protocolEntriesOf(c, l);
  assert.deepEqual(all.map((x) => x.date), ["2026-11-14", "2026-11-10"]);
  assert.equal(SD.protocolEntriesOf(c, l, "2026-11-12").length, 1);
  const sum = D.protocol.summarize(all);
  assert.equal(sum[0].total, 500);
  assert.equal(sum[0].days, 2);
  const weeks = D.protocol.weeklyTotals(all, SUB_PC, "2026-11-14", 12);
  assert.equal(weeks.length, 12);
  assert.equal(weeks[11].total, 500);
  const t = SD.superTables(l);
  assert.equal(t.protocol_substance.length, 1);
  assert.equal(t.protocol_entry.length, 1);
  assert.deepEqual(Object.keys(t.protocol_entry[0]), SD.PROTOCOL_COLUMNS);
  assert.equal(SD.unsentSuper(l), 2);
});

test("Protokoll: Prüfungen und Löschen wie protocol.rs", () => {
  const c = protoCatalog();
  const l = SD.emptySuperLocal();
  assert.throws(() => SD.saveProtocolEntry(c, l, { substanceId: "x", date: "2026-11-14", amount: 1 }, { uuid, now }), /Substanz wählen/);
  assert.throws(() => SD.saveProtocolEntry(c, l, { substanceId: SUB_PC, date: "2026-11-14", amount: 0 }, { uuid, now }), /Menge/);
  assert.throws(() => SD.saveProtocolEntry(c, l, { substanceId: SUB_PC, date: "2026-11-14", amount: 1, route: "xyz" }, { uuid, now }), /Anwendung/);
  assert.throws(() => SD.deleteSubstance(c, l, SUB_PC), /1 Protokolleinträge/);
  SD.deleteProtocolEntry(c, l, "pe-pc", now);
  assert.equal(SD.protocolEntriesOf(c, l).length, 0);
  SD.deleteSubstance(c, l, SUB_PC, now);
  assert.equal(SD.substancesOf(c, l).length, 0);
  const del = SD.superTables(l).deleted_record.map((d) => d.id).sort();
  assert.deepEqual(del, [`protocol_entry:pe-pc`, `protocol_substance:${SUB_PC}`]);
  // Archiviert: nicht mehr zur Auswahl
  const c2 = protoCatalog();
  const l2 = SD.emptySuperLocal();
  const s = SD.substancesOf(c2, l2)[0];
  SD.saveSubstance(c2, l2, { ...D.protocol.substanceDraftToInput({ ...D.protocol.substanceToDraft(s), archived: true }).input }, { uuid, now });
  assert.equal(SD.substancesOf(c2, l2, false).length, 0);
  assert.equal(SD.substancesOf(c2, l2, true)[0].archived, true);
  // Älterer gespeicherter Stand ohne die neuen Bereiche
  const old = SD.superState({ entries: {}, products: {}, deleted: {}, checklist: null });
  delete old.substances;
  delete old.protocol;
  assert.equal(SD.unsentSuper(old), 0);
  assert.deepEqual(SD.superTables(old), {});
});

test("Zyklus (1.213.0): Tag speichern, PC-Eintrag desselben Tages weiterführen, löschen, Rückgabe", () => {
  const c = catalog();
  c.pc.cycle_day = [
    { id: "c-pc", date: "2026-11-10", flow: "medium", intermenstrual: 0, pads: 3, tampons: null, cup_ml: null, clots: null, pain: 4, symptoms: '{"cramps":2}', mood: null, energy: null, libido: null, bbt_c: null, mucus: null, lh_test: null, pregnancy_test: null, notes: null, created_at: "2026-11-10T08:00:00.000Z", updated_at: "2026-11-10T08:00:00.000Z" },
  ];
  const l = SD.emptySuperLocal();
  let days = SD.cycleDaysOf(c, l);
  assert.equal(days.length, 1);
  assert.deepEqual(days[0].symptoms, { cramps: 2 });
  assert.equal(days[0].intermenstrual, false);
  // Bearbeiten am Handy: gleiche ID wie am PC
  const draft = { ...D.cycle.cycleToDraft(days[0]), bbtC: "36,62", clots: "yes" };
  const r = D.cycle.cycleDraftToInput(draft);
  assert.ok(r.ok);
  const id = SD.saveCycleDay(c, l, r.input, { uuid, now });
  assert.equal(id, "c-pc");
  // Neuer Tag
  const r2 = D.cycle.cycleDraftToInput({ ...D.cycle.emptyCycleDraft("2026-11-11"), flow: "light" });
  SD.saveCycleDay(c, l, r2.input, { uuid, now });
  days = SD.cycleDaysOf(c, l);
  assert.deepEqual(days.map((d) => [d.date, d.flow, d.bbtC, d.clots]), [
    ["2026-11-10", "medium", 36.62, true],
    ["2026-11-11", "light", null, null],
  ]);
  assert.equal(SD.unsentSuper(l), 2);
  const t = SD.superTables(l);
  assert.equal(t.cycle_day.length, 2);
  assert.equal(t.cycle_day[0].symptoms, '{"cramps":2}');
  assert.equal(t.cycle_day[0].clots, 1);
  // Löschen eines PC-Eintrags: Löschvermerk
  SD.deleteCycleDay(c, l, "2026-11-10", now);
  assert.equal(SD.cycleDaysOf(c, l).length, 1);
  assert.equal(SD.superTables(l).deleted_record[0].id, "cycle_day:c-pc");
  // Perioden und Vorhersage aus den Handy-Daten
  assert.equal(D.cycle.cycles(SD.cycleDaysOf(c, l)).length, 1);
});

test("Superhuman wie HRT nur ab Schema 129 (PC 1.0.471)", () => {
  const old = catalog();
  old.schemaVersion = 128;
  const l1 = SD.emptySuperLocal();
  const s1 = SD.saveSubstance(old, l1, { name: "Alt", category: "peptide", unit: "mg", manufacturer: "X", concentrationMgMl: 5 }, { uuid, now });
  assert.equal(s1.manufacturer, null, "älterer PC: Zusatzangaben werden nicht gespeichert");
  assert.ok(!("manufacturer" in SD.superTables(l1).protocol_substance[0]));

  const neu = catalog();
  neu.schemaVersion = 129;
  const l = SD.emptySuperLocal();
  const s = SD.saveSubstance(neu, l, { name: "Retatrutid", category: "peptide", unit: "mg", defaultRoute: "sc", manufacturer: " X ", batch: "B1", expiryDate: "2027-06-30", vialVolumeMl: 2, concentrationMgMl: 5 }, { uuid, now });
  assert.deepEqual([s.manufacturer, s.batch, s.expiryDate, s.vialVolumeMl, s.concentrationMgMl], ["X", "B1", "2027-06-30", 2, 5]);
  // Formular wie am PC: Menge = 0,04 ml × 5 mg/ml
  const d = { ...D.protocol.emptyEntryDraft("2026-12-23", "21:19"), substanceId: s.id, route: "sc", volumeMl: "0,04", needle: "30G 8 mm", reaction: "Rötung" };
  const r = D.protocol.entryDraftToInput(d, s);
  assert.ok(r.ok);
  const e = SD.saveProtocolEntry(neu, l, r.input, { uuid, now });
  assert.deepEqual([e.amount, e.status, e.volumeMl, e.needle, e.reaction], [0.2, "taken", 0.04, "30G 8 mm", "Rötung"]);
  const t = SD.superTables(l);
  assert.equal(t.protocol_entry[0].volume_ml, 0.04);
  assert.equal(t.protocol_substance[0].concentration_mg_ml, 5);
  // oral: kein Volumen, keine Kanüle; ausgelassen
  const o = SD.saveProtocolEntry(neu, l, { ...r.input, id: e.id, route: "oral", status: "missed", amount: 1 }, { uuid, now });
  assert.deepEqual([o.status, o.volumeMl, o.needle], ["missed", null, null]);
  assert.throws(() => SD.saveProtocolEntry(neu, l, { ...r.input, status: "geplant" }, { uuid, now }), /durchgeführt/);
  assert.throws(() => SD.saveSubstance(neu, l, { name: "Zu", category: "peptide", unit: "mg", concentrationMgMl: 20000 }, { uuid, now }), /Wirkstoffkonzentration/);
});
