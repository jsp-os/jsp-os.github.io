import { test } from "node:test";
import assert from "node:assert/strict";
import * as G from "./gymsdata.js";

let n = 0;
const uuid = () => `01900000-0000-7000-8000-${String(++n).padStart(12, "0")}`;
const REF = "01900000-0000-8000-8000-000000000001";
const catalog = () => ({
  machines: [
    { id: "m1", name: "Beinpresse", display_name: "Beinpresse", own_number: null, gym_number: "12" },
    { id: "m2", name: "Brustpresse", display_name: "Brustpresse", own_number: "7", gym_number: null },
    { id: "m3", name: "Rudern", display_name: "Rudern", own_number: null, gym_number: null },
  ],
  pc: {
    gym: [{ id: REF, name: "dasGym Wien", package_id: G.REFERENCE_PACKAGE, archived: 0, created_at: "a", updated_at: "a" }],
    gym_machine: [{ id: "e1", gym_id: REF, machine_id: "m1", number: "12", note: null, created_at: "a", updated_at: "a" }],
  },
});

test("Meine Gyms am Handy: Liste, aktives Gym, Katalog fürs Training", () => {
  const c = catalog();
  const local = G.emptyGymsLocal();
  assert.equal(G.activeGymId(c, local), REF);
  const r = G.saveGym(c, local, { name: "Homegym", member_number: "A-1" }, uuid, new Date("2026-11-20T10:00:00Z"));
  assert.ok(r.row);
  assert.deepEqual(G.gymList(c, local).map((g) => g.name), ["dasGym Wien", "Homegym"]);
  assert.ok(G.setEntry(c, local, r.row.id, "m2", "3", "hinten", uuid).row);
  assert.match(G.setEntry(c, local, r.row.id, "m3", "3", null, uuid).error, /schon „Brustpresse“/);
  assert.equal(G.addMachines(c, local, r.row.id, ["m2", "m3"], uuid), 1);
  local.active = r.row.id;
  assert.equal(G.activeGymId(c, local), r.row.id);
  const entries = G.gymEntries(c, local, r.row.id);
  const only = G.gymCatalog(c, entries);
  assert.deepEqual(only.machines.map((m) => [m.id, m.gym_number]), [["m2", "3"], ["m3", null]]);
  const all = G.gymCatalog(c, entries, { all: true });
  assert.deepEqual(all.machines.map((m) => [m.id, m.gym_number]), [["m1", null], ["m2", "3"], ["m3", null]]);
  assert.equal(G.saveGym(c, local, { name: " " }, uuid).errors.name.length > 0, true);
  assert.ok(G.saveGym(c, local, { name: "X", photo: "kein Bild" }, uuid).errors.photo);
});

test("Rückgabe, Löschen und Abgleich", () => {
  const c = catalog();
  const local = G.emptyGymsLocal();
  // Nummer im Referenz-Gym ändern (Eintrag vom PC)
  assert.ok(G.setEntry(c, local, REF, "m1", "13", null, uuid, new Date("2026-11-20T10:00:00Z")).row);
  assert.equal(G.gymEntries(c, local, REF)[0].number, "13");
  assert.equal(G.gymEntries(c, local, REF)[0].id, "e1", "gleiche ID wie am PC");
  assert.match(G.removeGym(c, local, REF).error, /Referenz/);
  const g = G.saveGym(c, local, { name: "Zweit" }, uuid).row;
  G.setEntry(c, local, g.id, "m3", null, null, uuid);
  let out = G.gymTables(local);
  assert.deepEqual(Object.keys(out).sort(), ["gym", "gym_machine"]);
  assert.equal(out.gym_machine.length, 2);
  G.markGymsSent(local);
  assert.equal(G.unsentGyms(local), 0);
  G.removeGym(c, local, g.id);
  out = G.gymTables(local);
  assert.deepEqual(out.deleted_record.map((d) => d.table_name).sort(), ["gym", "gym_machine"]);
  // PC hat die Nummer übernommen: gesendeter Eintrag entfällt
  c.pc.gym_machine[0] = { ...c.pc.gym_machine[0], number: "13", updated_at: "2026-11-20T11:00:00Z" };
  G.pruneGyms(c, local);
  assert.equal(Object.keys(local.entries).length, 0);
  assert.equal(G.websiteHref("dasgym.at"), "https://dasgym.at");
  assert.equal(G.websiteHref("javascript:x"), null);
});

test("Referenz-Studio ohne PC-Daten (Startpaket): aus den dasGym-Nummern, feste IDs wie am PC", () => {
  const c = { machines: catalog().machines };
  const local = G.emptyGymsLocal();
  // gleiche ID wie `package_gym_id("dasgym-wien")` im Rust-Kern
  assert.equal(G.REFERENCE_ID, G.stableId("gym:dasgym-wien"));
  assert.match(G.REFERENCE_ID, /^[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.equal(Buffer.from(G.sha256("abc")).toString("hex"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  assert.deepEqual(G.gymList(c, local).map((g) => g.name), ["dasGym Wien"]);
  assert.equal(G.activeGymId(c, local), G.REFERENCE_ID);
  assert.deepEqual(G.gymEntries(c, local, G.REFERENCE_ID).map((e) => [e.machine_id, e.number]), [["m1", "12"]]);
  assert.equal(G.unsentGyms(local), 0, "nichts zu senden, solange unverändert");
  // Änderung: Studio und Eintrag gehen an den PC (der Eintrag braucht das Studio)
  G.setEntry(c, local, G.REFERENCE_ID, "m3", "5", "neu", uuid);
  const out = G.gymTables(local);
  assert.deepEqual(out.gym.map((g) => g.id), [G.REFERENCE_ID]);
  assert.equal(out.gym_machine[0].id, G.entryId(G.REFERENCE_ID, "m3"));
  // Maschine aus dem Referenz-Studio nehmen: Löschvermerk, kommt nicht wieder
  G.removeMachine(c, local, G.REFERENCE_ID, "m1");
  assert.deepEqual(G.gymEntries(c, local, G.REFERENCE_ID).map((e) => e.machine_id), ["m3"]);
  assert.equal(G.gymTables(local).deleted_record[0].record_id, G.entryId(G.REFERENCE_ID, "m1"));
});

test("Studio-Paket installieren: feste ID, Nummern ergänzen, eigene Angaben bleiben, fehlende Maschinen genannt", () => {
  const c = { machines: catalog().machines };
  const local = G.emptyGymsLocal();
  assert.match(G.parsePackage("kein json").error, /keine JSON-Datei/);
  assert.match(G.parsePackage(JSON.stringify({ format: "x" })).error, /kein Studio-Paket/);
  assert.match(G.parsePackage(JSON.stringify({ format: "lifespan-studio", version: 2, id: "a", name: "A", machines: [] })).error, /neuer/);
  assert.match(G.parsePackage(JSON.stringify({ format: "lifespan-studio", version: 1, id: "A B", name: "A", machines: [] })).error, /Ungültige Paket-ID/);
  const pkg = G.parsePackage(
    JSON.stringify({
      format: "lifespan-studio",
      version: 1,
      id: "studio-x",
      name: "Studio X",
      address: "Hauptstraße 1",
      machines: [
        { machine: "m1", number: "4", name: "Beinpresse" },
        { machine: "m2", number: "5", name: "Brustpresse" },
        { machine: "m1", number: "9" },
        { machine: "fehlt", number: "6", name: "Unbekannt" },
      ],
    }),
  ).pkg;
  const r1 = G.installPackage(c, local, pkg, new Date("2026-11-20T10:00:00Z"));
  assert.equal(r1.gymId, G.stableId("gym:studio-x"));
  assert.deepEqual([r1.added, r1.updated, r1.unchanged, r1.missing], [2, 0, 0, ["Unbekannt"]]);
  assert.match(G.describeInstall(r1), /„Studio X“: 2 Maschinen aufgenommen\. 1 Maschinen fehlen .*\(Unbekannt\)/);
  // eigene Angaben ergänzen, dann neuere Paketfassung installieren
  G.saveGym(c, local, { id: r1.gymId, name: "Studio X", address: "Hauptstraße 1", member_number: "M-7" }, () => "x");
  G.setEntry(c, local, r1.gymId, "m1", "4", "Sitz 3", () => "x");
  pkg.machines[0].number = "40";
  const r2 = G.installPackage(c, local, pkg, new Date("2026-11-21T10:00:00Z"));
  assert.deepEqual([r2.added, r2.updated, r2.unchanged], [0, 1, 1]);
  const gym = G.gymList(c, local).find((g) => g.id === r1.gymId);
  assert.equal(gym.member_number, "M-7");
  assert.equal(gym.package_id, "studio-x");
  const e = G.gymEntries(c, local, r1.gymId).find((x) => x.machine_id === "m1");
  assert.deepEqual([e.number, e.note, e.id], ["40", "Sitz 3", G.entryId(r1.gymId, "m1")]);
  // das dasGym-Paket landet im Referenz-Studio
  const ref = G.installPackage(c, local, { ...pkg, id: "dasgym-wien", name: "dasGym Wien", machines: [{ machine: "m3", number: "77" }] });
  assert.equal(ref.gymId, G.REFERENCE_ID);
  assert.equal(G.gymList(c, local).filter((g) => g.name === "dasGym Wien").length, 1);
  assert.deepEqual(
    G.gymEntries(c, local, G.REFERENCE_ID).map((x) => [x.machine_id, x.number]).sort(),
    [["m1", "12"], ["m3", "77"]],
  );
});

test("Mitgeliefertes Studio-Paket dasGym Wien ist gültig", async () => {
  const fs = await import("node:fs");
  const idx = JSON.parse(fs.readFileSync(new URL("./studios/index.json", import.meta.url), "utf8"));
  for (const s of idx.studios) {
    const r = G.parsePackage(fs.readFileSync(new URL(`./studios/${s.file}`, import.meta.url), "utf8"));
    assert.ok(r.pkg, r.error);
    assert.equal(r.pkg.id, s.id);
    assert.equal(r.pkg.machines.length, s.machines);
  }
});

test("Kontaktfelder: Telefon, E-Mail, Social Media (Prüfung und Links wie am PC)", () => {
  const c = { machines: catalog().machines };
  const local = G.emptyGymsLocal();
  const bad = G.saveGym(c, local, { name: "X", phone: "01 abc", email: "a@b" }, uuid);
  assert.ok(bad.errors.phone && bad.errors.email);
  const ok = G.saveGym(c, local, { name: "X", phone: "+43 1 234 56-78", email: "info@x.at", social: "@x" }, uuid);
  assert.deepEqual([ok.row.phone, ok.row.email, ok.row.social], ["+43 1 234 56-78", "info@x.at", "@x"]);
  assert.deepEqual(Object.keys(G.gymTables(local).gym[0]).slice(-7), ["phone", "email", "social", "access_code", "access_code_back", "amenities", "amenities_note"]);
  assert.equal(G.phoneHref("0664 / 12 34 567"), "tel:06641234567");
  assert.equal(G.emailHref("info@dasgym.at"), "mailto:info@dasgym.at");
  assert.equal(G.socialHref("@dasgym"), null);
  assert.equal(G.socialHref("instagram.com/dasgym"), "https://instagram.com/dasgym");
});

test("Zutrittscode (1.78.0): Bildgröße, Prüfung, setzen und entfernen", () => {
  assert.deepEqual(G.accessCodeSize(4032, 3024), { width: 1600, height: 1200 });
  assert.deepEqual(G.accessCodeSize(1170, 2532), { width: 739, height: 1600 });
  assert.deepEqual(G.accessCodeSize(800, 400), { width: 800, height: 400 });
  const c = { pc: { gym: [], gym_machine: [], settings: [] }, machines: [] };
  const local = G.emptyGymsLocal();
  let n = 0;
  const uuid = () => `00000000-0000-0000-0000-00000000000${++n}`;
  const g = G.saveGym(c, local, { name: "Studio", member_number: "M-1", photo: "data:image/jpeg;base64,AA" }, uuid).row;
  assert.equal(g.access_code, null);
  assert.ok(G.setAccessCode(c, local, g.id, "12345", uuid).errors.access_code, "nur Bilder");
  assert.ok(G.setAccessCode(c, local, g.id, "data:image/jpeg;base64," + "A".repeat(G.MAX_ACCESS_CODE_CHARS), uuid).errors.access_code, "zu groß");
  const r = G.setAccessCode(c, local, g.id, "data:image/jpeg;base64,QUJD", uuid);
  assert.equal(r.row.access_code, "data:image/jpeg;base64,QUJD");
  assert.equal(r.row.member_number, "M-1", "andere Angaben bleiben");
  assert.equal(r.row.photo, "data:image/jpeg;base64,AA");
  assert.ok(G.gymTables(local).gym[0].access_code, "geht an den PC");
  assert.equal(G.setAccessCode(c, local, g.id, null, uuid).row.access_code, null);
  assert.ok(G.setAccessCode(c, local, "unbekannt", null, uuid).errors);
});

test("Zutrittscode (1.80.0): Rahmen wie am PC – ganzes Bild vorgewählt", () => {
  assert.deepEqual(G.ACCESS_CODE_FRAMES.map((f) => f.id), ["whole", "barcode", "card", "qr"]);
  assert.equal(G.ACCESS_CODE_FRAMES[0].aspect, 0);
  assert.equal(G.ACCESS_CODE_FRAMES[1].aspect, 3);
  assert.equal(G.ACCESS_CODE_FRAMES[3].aspect, 1);
});

test("Zutrittscode (1.82.0): Vorder- und Rückseite", () => {
  const c = { pc: { gym: [], gym_machine: [], settings: [] }, machines: [] };
  const local = G.emptyGymsLocal();
  let n = 0;
  const uuid = () => `00000000-0000-0000-0000-00000000010${++n}`;
  const g = G.saveGym(c, local, { name: "Studio", access_code: "data:image/jpeg;base64,VORN" }, uuid).row;
  const r = G.setAccessCode(c, local, g.id, "data:image/jpeg;base64,HINTEN", uuid, new Date(), "back");
  assert.equal(r.row.access_code, "data:image/jpeg;base64,VORN", "Vorderseite bleibt");
  assert.equal(r.row.access_code_back, "data:image/jpeg;base64,HINTEN");
  assert.ok(G.setAccessCode(c, local, g.id, "kein Bild", uuid, new Date(), "back").errors.access_code_back);
  assert.ok(G.GYM_COLUMNS.includes("access_code_back"));
  assert.deepEqual(G.accessCodeImages({ access_code: "A", access_code_back: "B" }), { front: "A", back: "B" });
  assert.deepEqual(G.accessCodeImages({ access_code: null, access_code_back: "B" }), { front: "B", back: null });
  const cleared = G.setAccessCode(c, local, g.id, null, uuid, new Date(), "back");
  assert.equal(cleared.row.access_code_back, null);
  assert.equal(cleared.row.access_code, "data:image/jpeg;base64,VORN");
});

test("Mitgeliefertes Studio Grünblick (1.97.0): einmal anlegen, nicht doppelt, Gelöschtes bleibt weg", () => {
  const pkg = G.BUILTIN_PACKAGES[0];
  const id = G.stableId(`gym:${pkg.id}`);
  // ohne eine seiner Maschinen: noch nicht
  const c0 = catalog();
  const l0 = G.emptyGymsLocal();
  assert.equal(G.ensureBuiltin(c0, l0), false);
  assert.ok(!G.gymList(c0, l0).some((g) => g.id === id));
  // mit seinen Maschinen: angelegt mit Nummern, danach unverändert
  const c = catalog();
  c.machines.push(...pkg.machines.map((m) => ({ id: m.machine, name: m.name, display_name: m.name })));
  const local = G.emptyGymsLocal();
  assert.equal(G.ensureBuiltin(c, local), true);
  assert.equal(G.gymList(c, local).find((g) => g.id === id)?.name, "Grünblick Private Gym");
  assert.equal(G.gymEntries(c, local, id).length, pkg.machines.length);
  assert.equal(G.ensureBuiltin(c, local), false);
  // gelöscht: kommt nicht wieder (einmal angelegt ist vermerkt)
  G.removeGym(c, local, id);
  assert.equal(G.ensureBuiltin(c, local), false);
  assert.ok(!G.gymList(c, local).some((g) => g.id === id));
  // vom PC geliefert: nicht doppelt
  const c2 = catalog();
  c2.machines.push(...pkg.machines.map((m) => ({ id: m.machine, name: m.name, display_name: m.name })));
  c2.pc.gym.push({ id: "eigen", name: "Grünblick Private Gym", archived: 0, created_at: "a", updated_at: "a" });
  const l2 = G.emptyGymsLocal();
  G.ensureBuiltin(c2, l2);
  assert.equal(G.gymList(c2, l2).filter((g) => g.name === "Grünblick Private Gym").length, 1);
});

test("Referenz-Studio vom PC (1.134.0): neue Maschine mit dasGym-Nummer fehlt noch in der Liste – kommt dazu wie am PC", () => {
  const c = catalog();
  c.machines.push({ id: "m4", name: "Torso Arm", display_name: "Torso Arm", own_number: null, gym_number: " 989 ", archived: 0 });
  c.machines.push({ id: "m5", name: "Alt", display_name: "Alt", own_number: null, gym_number: "5", archived: 1 });
  const local = G.emptyGymsLocal();
  const entries = G.gymEntries(c, local, REF);
  assert.deepEqual(entries.map((e) => [e.machine_id, e.number]), [["m1", "12"], ["m4", "989"]]);
  assert.equal(entries[1].id, G.entryId(REF, "m4"), "gleiche ID wie `entry_id` am PC");
  assert.equal(G.unsentGyms(local), 0, "nichts zu senden");
  const cat = G.gymCatalog(c, entries);
  assert.equal(cat.machines.find((m) => m.id === "m4").gym_number, "989");
  // am PC aus der Liste genommen (Löschvermerk): bleibt weg
  c.pc.deleted_record = [{ table_name: "gym_machine", record_id: G.entryId(REF, "m4") }];
  assert.deepEqual(G.gymEntries(c, local, REF).map((e) => e.machine_id), ["m1"]);
  // anderes Studio: nichts ergänzt
  const g = G.saveGym(c, local, { name: "Zweit" }, uuid).row;
  assert.deepEqual(G.gymEntries(c, local, g.id), []);
});

test("Gyms teilen (1.137.0, wie PC 1.0.208): alles außer Mitgliedsnummer und Zutrittscode, Installation füllt nur leere Felder", () => {
  const c = catalog();
  const local = G.emptyGymsLocal();
  const g = G.saveGym(c, local, { name: "Grünblick Home", address: "Gasse 1", member_number: "MITGLIED-77", contact: "Trainer Max", phone: "0664 111", email: "info@home.at", social: "@home", photo: "data:image/jpeg;base64,FOTO" }, uuid).row;
  local.gyms[g.id].row.access_code = "data:image/png;base64,ZUTRITT";
  local.gyms[g.id].row.access_code_back = "data:image/png;base64,ZUTRITTHINTEN";
  G.setEntry(c, local, g.id, "m2", "3", "OG hinten", uuid);
  G.setEntry(c, local, g.id, "m3", null, null, uuid);
  assert.ok(G.shareBundle(c, local, []).error);
  const { bundle } = G.shareBundle(c, local, [g.id, g.id], new Date("2026-11-24T10:00:00Z"));
  assert.equal(bundle.format, G.BUNDLE_FORMAT);
  assert.equal(bundle.studios.length, 1);
  const json = JSON.stringify(bundle);
  assert.ok(!json.includes("MITGLIED") && !json.includes("ZUTRITT") && !json.includes("access"));
  const s = bundle.studios[0];
  assert.equal(s.id, `gruenblick-home-${g.id.slice(0, 8)}`, "Paket-ID wie `slug` am PC");
  assert.deepEqual([s.contact, s.phone, s.email, s.social, s.photo], ["Trainer Max", "0664 111", "info@home.at", "@home", "data:image/jpeg;base64,FOTO"]);
  assert.deepEqual(s.machines.map((m) => [m.machine, m.number, m.note ?? null]), [["m2", "3", "OG hinten"], ["m3", null, null]]);
  assert.equal(G.shareFileName(new Date("2026-11-24T10:00:00Z")), "Gyms teilen 2026-11-24.json");

  // anderes Gerät
  const c2 = catalog();
  const l2 = G.emptyGymsLocal();
  const parsed = G.parseGymFile(json);
  assert.equal(parsed.pkgs.length, 1);
  const r = G.installPackage(c2, l2, parsed.pkgs[0]);
  assert.equal(r.added, 2);
  const home = G.gymList(c2, l2).find((x) => x.id === r.gymId);
  assert.deepEqual([home.contact, home.phone, home.email, home.social, home.photo, home.member_number ?? null, home.access_code ?? null], ["Trainer Max", "0664 111", "info@home.at", "@home", "data:image/jpeg;base64,FOTO", null, null]);
  assert.equal(G.gymEntries(c2, l2, r.gymId).find((e) => e.machine_id === "m2").note, "OG hinten");
  // eigene Angaben bleiben
  l2.gyms[r.gymId].row.contact = "meiner";
  G.setEntry(c2, l2, r.gymId, "m2", "3", "meine Notiz", uuid);
  const r2 = G.installPackage(c2, l2, G.parseGymFile(json).pkgs[0]);
  assert.equal(r2.unchanged, 2);
  assert.equal(G.gymList(c2, l2).find((x) => x.id === r.gymId).contact, "meiner");
  assert.equal(G.gymEntries(c2, l2, r.gymId).find((e) => e.machine_id === "m2").note, "meine Notiz");
  // einzelnes Paket weiterhin, fehlerhafte Dateien nicht
  assert.equal(G.parseGymFile(JSON.stringify(s)).pkgs.length, 1);
  assert.ok(G.parseGymFile(JSON.stringify({ format: G.BUNDLE_FORMAT, version: 1, studios: [] })).error);
  assert.ok(G.parseGymFile("kein json").error);
});

test("Gyms teilen mit Maschinen (1.138.0, wie PC 1.0.209): Angaben, Muskelfokus, gemerkte Entscheidungen", async () => {
  const TR = await import("./trainingdata.js");
  const c = catalog();
  c.machines.push({ id: "eigen-x", manufacturer: "Eigenbau", series: "", name: "Nackenmaschine", display_name: "Nackenmaschine", category: "Kraft", machine_type: "", muscle_groups: '["Nacken"]', tags: "[]", origin: "app", own_photo: "data:image/jpeg;base64,QUFB" });
  c.focus = { machines: { "eigen-x": [["neck", 80], ["traps_upper", 20]] }, exercises: {} };
  const local = G.emptyGymsLocal();
  const g = G.saveGym(c, local, { name: "Home" }, uuid).row;
  G.setEntry(c, local, g.id, "m1", "1", null, uuid);
  G.setEntry(c, local, g.id, "eigen-x", "2", null, uuid);
  const { bundle } = G.shareBundle(c, local, [g.id]);
  const x = bundle.machines.find((m) => m.id === "eigen-x");
  assert.deepEqual(x.focus, [{ muscle: "neck", percent: 80 }, { muscle: "traps_upper", percent: 20 }]);
  assert.deepEqual(x.muscleGroups, ["Nacken"]);
  assert.equal(x.photo, "data:image/jpeg;base64,QUFB");
  const parsed = G.parseGymFile(JSON.stringify(bundle));
  assert.equal(parsed.machines.length, 2);

  // Empfänger ohne eigen-x: zuerst fehlt sie, „neu übernehmen“ legt sie mit Fokus an
  const c2 = catalog();
  const raw = { machines: c2.machines, exercises: [], sports: [], pc: { machine_muscle_focus: [] } };
  const train = TR.emptyTrainLocal();
  const l2 = G.emptyGymsLocal();
  assert.equal(G.installPackage(c2, l2, parsed.pkgs[0]).missing.length, 1);
  const muscles = new Set(["neck", "traps_upper", "lats"]);
  TR.addSharedMachine(raw, train, x, { uuid, muscles });
  const over = TR.overlayCatalog(raw, train, () => []);
  assert.equal(over.machines.find((m) => m.id === "eigen-x").origin, "app");
  assert.deepEqual(over.focus.machines["eigen-x"], [["neck", 80], ["traps_upper", 20]]);
  assert.deepEqual(Object.keys(TR.trainTables(train)).sort(), ["machine", "machine_muscle_focus"]);
  const r = G.installPackage({ ...c2, machines: over.machines }, l2, parsed.pkgs[0]);
  assert.equal(r.missing.length, 0);

  // Zusammenführen: Fokus nur, wenn die eigene Maschine keinen hat; Zuordnung gemerkt
  const train2 = TR.emptyTrainLocal();
  TR.fillFromShared(raw, train2, "m3", x, { uuid, muscles });
  assert.equal(TR.rowsOf(raw, train2, "machine_muscle_focus").length, 2);
  assert.equal(TR.rowsOf(raw, train2, "machine").find((m) => m.id === "m3").own_photo, "data:image/jpeg;base64,QUFB");
  TR.fillFromShared(raw, train2, "m3", { ...x, focus: [{ muscle: "lats", percent: 100 }] }, { uuid, muscles });
  assert.equal(TR.rowsOf(raw, train2, "machine_muscle_focus").length, 2, "vorhandener Fokus bleibt");
  const l3 = G.emptyGymsLocal();
  G.rememberDecisions(l3, [{ machine: "eigen-x", action: "map", target: "m3" }]);
  const r3 = G.installPackage(c2, l3, parsed.pkgs[0]);
  assert.equal(r3.missing.length, 0);
  assert.ok(G.gymEntries(c2, l3, r3.gymId).some((e) => e.machine_id === "m3"));
  G.rememberDecisions(l3, [{ machine: "eigen-x", action: "skip" }]);
  assert.equal(G.installPackage(c2, l3, parsed.pkgs[0]).skipped, 1);
  assert.throws(() => TR.addSharedMachine(raw, train, { ...x, id: "böse id" }, { uuid, muscles }));
});

test("Ausstattung (1.189.0, wie PC 1.0.257): speichern, prüfen, beim Zutrittscode behalten, teilen", () => {
  const c = { machines: catalog().machines };
  const local = G.emptyGymsLocal();
  const ok = G.saveGym(c, local, { name: "Sauna-Gym", amenities: ["sauna", "ice_bath", "sauna"], amenities_note: " bis 21 Uhr " }, uuid);
  assert.equal(ok.row.amenities, '["sauna","ice_bath"]');
  assert.equal(ok.row.amenities_note, "bis 21 Uhr");
  assert.deepEqual(G.amenitiesOf(ok.row), ["sauna", "ice_bath"]);
  const bad = G.saveGym(c, local, { id: ok.row.id, name: "Sauna-Gym", amenities: ["Sauna!"] }, uuid);
  assert.ok(bad.errors.amenities);
  // Zutrittscode setzen: Ausstattung bleibt
  const code = G.setAccessCode(c, local, ok.row.id, "data:image/png;base64,AA", uuid);
  assert.equal(code.row.amenities, '["sauna","ice_bath"]');
  assert.equal(code.row.amenities_note, "bis 21 Uhr");
  // ohne Angabe (alte Aufrufer) bleibt sie ebenfalls
  const keep = G.saveGym(c, local, { id: ok.row.id, name: "Sauna-Gym 2" }, uuid);
  assert.equal(keep.row.amenities, '["sauna","ice_bath"]');
  assert.deepEqual(G.amenitiesOf({ amenities: "kaputt" }), []);
  assert.equal(G.checkAmenities(Array.from({ length: 81 }, (_, i) => `k${i}`)), null);
});

test("Entfernen geht auch bei Maschinen, die am PC in der Referenzliste noch fehlen (1.384.0)", () => {
  const c = catalog();
  c.machines.push({ id: "m9", name: "Neu", display_name: "Neu", own_number: null, gym_number: "99", builtin: 1 });
  const local = G.emptyGymsLocal();
  const has = () => G.gymEntries(c, local, REF).some((r) => r.machine_id === "m9");
  assert.equal(has(), true, "Eintrag aus der Referenzliste");
  G.removeMachine(c, local, REF, "m9");
  assert.equal(has(), false);
  assert.equal(G.gymTables(local).deleted_record.length, 1);
});

test("Dateiname beim Teilen nennt den Tag in Ortszeit (1.396.1)", () => {
  assert.equal(G.shareFileName(new Date(2026, 11, 28, 0, 20)), "Gyms teilen 2026-12-28.json");
});
