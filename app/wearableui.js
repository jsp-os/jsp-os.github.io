// Jumyō Stark Prinzip Mobil – Import/Export → „Werte von Uhr, Ring oder Waage“ (1.194.0, APP eigenständig).
// Exportdateien von Apple Health, Garmin, Samsung Health, Huawei, Xiaomi, Fitbit, Withings, Oura, WHOOP oder
// eine eigene CSV direkt am Handy lesen (dieselben Leser wie am PC, pcdomain.js) und übernehmen
// (wearableimport.js). Die Dateien werden nur auf dem Handy gelesen, nichts verlässt das Gerät.

import * as D from "./pcdomain.js";
import * as WI from "./wearableimport.js";
import * as PR from "./paritydata.js";
import * as PX from "./polarexport.js";
import { X, buildDb } from "./diary.js";
import { refreshCatalog } from "./appbase.js";
import { autoAdoptNew, autoAdoptText } from "./watchlink.js";

const esc = (v) => X.esc(v);
const F = (v) => Number(v).toLocaleString("de-DE");

/** Karte unter Import/Export. Zustand in `S.wearImport` = { busy, progress, result, errors, unknown, done }. */
export function wearableImportHtml() {
  const st = X.S.wearImport ?? {};
  const rows = (st.result?.vendors ?? [])
    .map((v, i) => {
      const c = D.countValues(v.days);
      const parts = [
        c.sleep ? `${F(c.sleep)} Nächte` : null,
        c.restingHr ? `${F(c.restingHr)}× Ruhepuls` : null,
        c.hrv ? `${F(c.hrv)}× HRV` : null,
        c.steps ? `${F(c.steps)} Tage Schritte` : null,
        c.weight ? `${F(c.weight)}× Gewicht` : null,
        (v.body ?? []).length ? `${F(v.body.length)} Körperwerte` : null,
        (v.glucose ?? []).length ? `${F(v.glucose.length)} Blutzuckerwerte` : null,
      ].filter(Boolean);
      const from = v.days[0]?.date;
      const to = v.days[v.days.length - 1]?.date;
      const range = from ? `${new Date(`${from}T12:00:00`).toLocaleDateString("de-DE")} – ${new Date(`${to}T12:00:00`).toLocaleDateString("de-DE")}` : "";
      const done = st.done?.[i];
      return `<tr><td>${esc(D.VENDOR_LABELS[v.vendor] ?? v.vendor)}<span class="sub">${esc(range)}</span></td><td class="tnum"><span class="sub">${esc(parts.join(" · ") || "keine Werte")}</span>${done ? `<span class="sub"><b>${esc(done)}</b></span>` : ""}</td></tr>`;
    })
    .join("");
  const open = (st.result?.vendors ?? []).some((_, i) => !st.done?.[i]);
  const notes = [...(st.result?.vendors ?? []).flatMap((v) => v.notes ?? []), ...(st.errors ?? [])];
  return `<section class="card" id="wear-card">
    <h3>Werte von Uhr, Ring oder Waage</h3>
    <p class="muted small card-info">Exportdatei des Herstellers wählen – auch als ZIP: Apple Health (export.zip), Garmin, Samsung Health, Huawei, Xiaomi, Fitbit/Google, Withings, Oura, WHOOP oder eine CSV mit Datum und Werten. Übernommen werden Nächte, Ruhepuls, HRV, Schritte, Gewicht, Blutdruck, Körperfett und Blutzucker, dazu – wo die Datei sie enthält – Puls je Minute und Schritte über den Tag (Heart); vorhandene Einträge bleiben unverändert. Die Dateien werden nur auf dem Handy gelesen. Trainings als FIT/TCX liest die Karte „Aktivitäten“.</p>
    <label class="btn block" for="wearable-in">${st.busy ? esc(st.progress || "Wird gelesen …") : "Exportdatei wählen …"}</label>
    <input id="wearable-in" type="file" multiple hidden ${st.busy ? "disabled" : ""}>
    ${rows ? `<table class="data-table insights-table"><tbody>${rows}</tbody></table>` : ""}
    ${st.result && !rows && !st.busy ? `<p class="small">In den Dateien wurden keine bekannten Werte gefunden.</p>` : ""}
    ${(st.unknown ?? []).length ? `<p class="muted small">Nicht erkannt: ${esc(st.unknown.join(", "))}</p>` : ""}
    ${notes.length ? `<p class="muted small">${esc(notes.slice(0, 6).join(" · "))}</p>` : ""}
    ${open && !st.busy ? `<button class="btn primary block" data-act="wear-apply">Werte übernehmen</button>` : ""}
  </section>`;
}

/** Dateien gewählt: lesen und als Vorschau zeigen. */
export async function readWearableFiles(files) {
  const st = (X.S.wearImport = { busy: true, progress: "Dateien werden gelesen …" });
  X.rerender();
  try {
    const res = await D.parseWearableFiles(
      files.map((f) => ({ name: f.name, blob: f })),
      (text) => {
        st.progress = text;
        const lbl = document.querySelector('label[for="wearable-in"]');
        if (lbl) lbl.textContent = text;
      },
    );
    st.result = res;
    st.unknown = res.unknown;
    st.errors = res.errors;
    st.done = {};
  } catch (e) {
    X.toast(`Die Datei konnte nicht gelesen werden: ${e.message ?? e}`, true);
    X.S.wearImport = null;
    return X.rerender();
  }
  st.busy = false;
  X.rerender();
  requestAnimationFrame(() => document.getElementById("wear-card")?.scrollIntoView({ block: "start", behavior: "smooth" }));
}

export const wearableActions = {
  "wear-apply": async () => {
    const S = X.S;
    const st = S.wearImport;
    if (!st?.result) return;
    const texts = [];
    try {
      st.result.vendors.forEach((v, i) => {
        if (st.done[i]) return;
        // je Hersteller frischer Stand (ein zweiter Hersteller sieht, was der erste schon eingetragen hat)
        S.parity = PR.normParity(S.parity);
        const ctx = { db: buildDb(), catalog: S.catalog, raw: S.catalogRaw, body: S.body.local, logs: S.logs, train: S.train, glucose: S.glucose, parity: S.parity };
        // Tagesverläufe unter derselben Herkunft wie am PC (`VENDOR_LABELS`, z. B. „Apple Health“)
        const rep = WI.applyVendor(ctx, v, D.VENDOR_METHOD[v.vendor] ?? "Import", { uuid: X.uuid, now: new Date(), seriesSource: D.VENDOR_LABELS[v.vendor] });
        st.done[i] = WI.reportText(rep);
        texts.push(`${D.VENDOR_LABELS[v.vendor]}: ${st.done[i]}`);
        if (rep.problems.length) st.errors = [...(st.errors ?? []), ...rep.problems.slice(0, 5)];
      });
      await X.store.set("body", S.body.local);
      await X.store.set("logs", S.logs);
      await X.store.set("train", S.train);
      if (S.glucose) await X.store.set("glucose", S.glucose);
      await X.store.set("parity", S.parity);
    } catch (e) {
      X.toast(`Übernahme fehlgeschlagen: ${e.message ?? e}`, true);
    }
    refreshCatalog();
    X.toast(texts.join(" ") || "Nichts übernommen.");
    X.rerender();
  },
};

// ------------------------------------------------------------------ Polar-Datenexport (1.229.0, Handy ganz ohne PC)

const inflateRaw = async (data) => new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer());

/** Karte unter Import/Export. Zustand in `S.polarExport` = { busy, progress, parts, files, errors, done }. */
export function polarExportHtml() {
  const st = X.S.polarExport ?? {};
  const all = st.parts ? PX.collectParts(st.parts) : null;
  const summary = all
    ? [
        all.heart.size ? `${F(all.heart.size)} ${all.heart.size === 1 ? "Tag" : "Tage"} Puls je Minute` : null,
        all.sleep.size ? `${F(all.sleep.size)} ${all.sleep.size === 1 ? "Nacht" : "Nächte"}` : null,
        all.recovery.size ? `${F(all.recovery.size)}× nächtliche Erholung` : null,
        all.exercises.length ? `${F(all.exercises.length)} ${all.exercises.length === 1 ? "Training" : "Trainings"}` : null,
        all.days.size ? `${F(all.days.size)} ${all.days.size === 1 ? "Tag" : "Tage"} Aktivität` : null,
        all.weights.length ? `${F(all.weights.length)}× Gewicht` : null,
        all.vo2max.length ? `${F(all.vo2max.length)}× VO2max` : null,
      ].filter(Boolean)
    : [];
  return `<section class="card" id="polar-export-card">
    <h3>Polar-Datenexport</h3>
    <p class="muted small card-info">ZIP aus account.polar.com („Daten herunterladen“) wählen. Übernommen werden Herzfrequenz je Minute, Nächte, nächtliche Erholung, Trainings, Tagesaktivität, Gewicht und VO2max – dazu wie am PC neue Nächte im Schlafprotokoll, Ruhepuls, HRV und Schritte. Vorhandenes bleibt, nur Fehlendes wird ergänzt. Rohdaten und Herzschlag-Intervalle übernimmt nur der Import am PC. Die Datei wird nur auf dem Handy gelesen.</p>
    <label class="btn block" for="polar-export-in">${st.busy ? esc(st.progress || "Wird gelesen …") : "Polar-ZIP wählen …"}</label>
    <input id="polar-export-in" type="file" accept=".zip,application/zip" hidden ${st.busy ? "disabled" : ""}>
    ${all && !st.busy ? `<p class="small">${esc(`${F(all.files)} Dateien gelesen${summary.length ? `: ${summary.join(" · ")}` : " – keine übernehmbaren Werte"}.`)}</p>` : ""}
    ${st.done ? `<p class="small"><b>${esc(st.done)}</b></p>` : ""}
    ${(st.errors ?? []).length ? `<p class="muted small">${esc(st.errors.slice(0, 6).join(" · "))}</p>` : ""}
    ${all && !st.done && !st.busy && summary.length ? `<button class="btn primary block" data-act="polar-export-apply">Werte übernehmen</button>` : ""}
  </section>`;
}

/** ZIP gewählt: Dateien lesen (Reihenfolge wie am PC) und als Vorschau zeigen. */
export async function readPolarExport(file) {
  const st = (X.S.polarExport = { busy: true, progress: "Archiv wird gelesen …" });
  X.rerender();
  const label = (text) => {
    st.progress = text;
    const lbl = document.querySelector('label[for="polar-export-in"]');
    if (lbl) lbl.textContent = text;
  };
  try {
    const P = D.polarExportRows;
    const entries = D.listZip(new Uint8Array(await file.arrayBuffer()), "ZIP-Datei")
      .filter((e) => P.exportKind(e.name) !== null)
      .sort((a, b) => P.exportKindOrder(P.exportKind(a.name)) - P.exportKindOrder(P.exportKind(b.name)));
    if (!entries.length) throw new Error("In der Datei stecken keine Polar-Exportdateien. Bitte die ZIP aus account.polar.com wählen.");
    const utf8 = new TextDecoder("utf-8");
    const parts = [];
    const errors = [];
    for (const [i, e] of entries.entries()) {
      label(`Datei ${i + 1} von ${entries.length}: ${e.name.split("/").pop()} …`);
      try {
        const kind = P.exportKind(e.name);
        // Herzschlag-Intervalle nicht entpacken (nur am PC verwertbar, oft sehr groß)
        parts.push(kind === "ppi" || kind === "sleep_wake" ? P.parsePolarExportEntry(e.name, "") : P.parsePolarExportEntry(e.name, utf8.decode(await D.unpackZipEntry(e, inflateRaw))));
      } catch (err) {
        errors.push(`${e.name}: ${err.message ?? err}`);
      }
    }
    st.parts = parts;
    st.errors = errors;
  } catch (e) {
    X.toast(`Die Datei konnte nicht gelesen werden: ${e.message ?? e}`, true);
    X.S.polarExport = null;
    return X.rerender();
  }
  st.busy = false;
  X.rerender();
  requestAnimationFrame(() => document.getElementById("polar-export-card")?.scrollIntoView({ block: "start", behavior: "smooth" }));
}

export const polarExportActions = {
  "polar-export-apply": async () => {
    const S = X.S;
    const st = S.polarExport;
    if (!st?.parts || st.done) return;
    try {
      S.parity = PR.normParity(S.parity);
      const ctx = { db: buildDb(), catalog: S.catalog, raw: S.catalogRaw, body: S.body.local, logs: S.logs, train: S.train, glucose: S.glucose, parity: S.parity };
      const rep = PX.applyPolarExport(ctx, st.parts, { uuid: X.uuid, now: new Date() });
      st.done = PX.polarReportText(rep);
      if (rep.warnings.length || rep.vendor?.problems?.length) st.errors = [...(st.errors ?? []), ...rep.warnings.slice(0, 5), ...(rep.vendor?.problems ?? []).slice(0, 5)];
      await X.store.set("parity", S.parity);
      await X.store.set("body", S.body.local);
      await X.store.set("logs", S.logs);
      await X.store.set("train", S.train);
      // Neue Trainings der Uhr: zuordnen bzw. als Einheit unter Training (1.257.0, wie PC 1.0.321)
      const auto = autoAdoptText(await autoAdoptNew(rep.newExerciseIds));
      if (auto) st.done = `${st.done} ${auto}`;
      X.toast(st.done);
    } catch (e) {
      X.toast(`Übernahme fehlgeschlagen: ${e.message ?? e}`, true);
    }
    refreshCatalog();
    X.rerender();
  },
};
