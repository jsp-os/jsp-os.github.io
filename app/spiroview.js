// Jumyō Stark Prinzip Mobil – Spiroergometrie (1.262.0, wie PC 1.0.325 SpiroCard.tsx): Tests eingeben oder einlesen (PDF,
// CSV, Excel, eingefügter Text – immer mit Vorschau und Bestätigung), Ergebnisse mit Fettstoffwechsel,
// Zonen-Vorschlag zum Übernehmen und Befund (PDF) im Speicher dieses Handys. Rechnungen aus
// src/domain/spiro.ts über pcdomain.js; Daten in healthdata.js (Tabelle spiro_test, geht mit „Körperwerte …
// senden“ an den PC). Die VO2max wird zusätzlich als Körperwert (Methode „Spiroergometrie“) gespeichert.

import * as D from "./pcdomain.js";
import * as H from "./healthdata.js";
import * as BD from "./bodydata.js";
import * as PS from "./pcsettings.js";
import { buildDb, today } from "./diary.js";
import { COLOR } from "./pcview.js";

let X = null; // { S, esc, toast, store, uuid, rerender, confirmTwice }
export function initSpiro(ctx) {
  X = ctx;
}

const esc = (v) => X.esc(v);
const SP = () => D.spiro;
const num = (v, d = 0) => (v === null || v === undefined || !Number.isFinite(v) ? "–" : D.formatNumber(v, d));
const fileKey = (id) => `spiroFile:${id}`;
const FIELD_KEYS = Object.keys(D.spiro.SPIRO_LIMITS);
const STAGE_KEYS = ["load", "hr", "vo2", "vco2", "rer", "lactate"];
const stageLabel = (k, p) =>
  ({ load: `Last (${SP().loadUnit(p)})`, hr: "HF", vo2: "VO2 l/min", vco2: "VCO2 l/min", rer: "RER", lactate: "Laktat" })[k];

/** Tests wie am PC (neueste zuerst). */
export const spiroTests = () => H.spiroOf(X.S.catalog, X.S.health);

async function persist() {
  try {
    await X.store.set("health", X.S.health);
    if (X.S.body?.local) await X.store.set("body", X.S.body.local);
  } catch (e) {
    X.toast("Speichern auf dem Gerät fehlgeschlagen: " + e.message, true);
  }
}

// ------------------------------------------------------------------ Ansicht

function chartSvg(test) {
  const a = SP().analyzeSpiro(test);
  const pts = a.stages.filter((s) => s.hr !== null && s.fatKcal !== null).sort((x, y) => x.hr - y.hr);
  if (pts.length < 2) return "";
  const W = 340, H = 150, L = 30, R = 8, T = 10, B = 20;
  const lo = pts[0].hr, hi = pts[pts.length - 1].hr || lo + 1;
  const max = Math.max(...pts.map((p) => Math.max(p.fatKcal, p.choKcal ?? 0)), 0.1);
  const x = (h) => L + ((h - lo) / (hi - lo || 1)) * (W - L - R);
  const y = (v) => T + (1 - v / max) * (H - T - B);
  const line = (k) => pts.map((p) => `${x(p.hr).toFixed(1)},${y(p[k] ?? 0).toFixed(1)}`).join(" ");
  const mark = (pt, label, color, dy) =>
    pt?.hr && pt.hr >= lo && pt.hr <= hi
      ? `<line x1="${x(pt.hr).toFixed(1)}" x2="${x(pt.hr).toFixed(1)}" y1="${T}" y2="${H - B}" stroke="${color}" stroke-dasharray="4 3"/><text x="${(x(pt.hr) + 3).toFixed(1)}" y="${T + dy}">${label}</text>`
      : "";
  return `<svg class="pc-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Energie aus Fett und Kohlenhydraten je Puls">
    <line x1="${L}" x2="${W - R}" y1="${y(0)}" y2="${y(0)}" class="grid"/><text x="${L - 4}" y="${y(max) + 3}" text-anchor="end">${num(max, 1)}</text>
    ${mark(a.fatmax, "Fatmax", COLOR.fat, 9)}${mark(a.crossover, "Wechsel", COLOR.ink, 22)}
    <polyline points="${line("fatKcal")}" fill="none" stroke="${COLOR.fat}" stroke-width="2"/>
    <polyline points="${line("choKcal")}" fill="none" stroke="${COLOR.carbs}" stroke-width="2"/>
    <text x="${L}" y="${H - 5}">${lo} /min</text><text x="${W - R}" y="${H - 5}" text-anchor="end">${hi} /min</text>
  </svg><p class="muted small"><span class="swatch" style="background:var(--c-fat)"></span> Fett · <span class="swatch" style="background:var(--c-carbs)"></span> Kohlenhydrate (kcal/min je Puls)</p>`;
}

function zonesHtml(test) {
  const zones = SP().spiroZones(test);
  if (!zones) return "";
  const bike = test.protocol === "bike";
  return `<h4 class="logs-sub">Zonen-Vorschlag aus den Schwellen</h4>
    <div class="spiro-zones">${zones.map((z, i) => `<span class="spiro-zone" style="border-left-color:var(--zone${i + 1})"><b>Z${i + 1}</b> ${z.from}–${z.to} /min</span>`).join("")}</div>
    <p class="muted small card-info">Z1 bis 90 % des Pulses an VT1, Z2 bis VT1, Z3 bis zur Mitte zwischen VT1 und VT2, Z4 bis VT2, Z5 bis HFmax. ${bike ? "Test auf dem Rad: übernommen werden die Rad-Zonen." : "Übernommen werden HFmax und die Zonen."}</p>
    <button class="btn sm" data-act="spiro-zones" data-arg="${esc(test.id)}">${bike ? "Als Rad-Zonen übernehmen" : "Als meine Zonen übernehmen"}</button>`;
}

function detailHtml(test) {
  const a = SP().analyzeSpiro(test);
  const unit = SP().loadUnit(test.protocol);
  const thr = (hr, load, pct) =>
    [hr !== null ? `${hr} /min` : null, load !== null ? `${num(load, unit === "W" ? 0 : 1)} ${unit}` : null, pct !== null ? `${num(pct)} %` : null].filter(Boolean).join(" · ") || "–";
  const tiles = [
    [`${num(a.vo2maxMlKg, 1)}`, "VO2max ml/kg/min"],
    [`${num(a.vo2maxL, 2)}`, "VO2max l/min"],
    [`${num(a.hrMax)} /min`, "HFmax"],
    [thr(test.vt1Hr, test.vt1Load, test.vt1Pct), "VT1 (aerobe Schwelle)"],
    [thr(test.vt2Hr, test.vt2Load, test.vt2Pct), "VT2 (anaerobe Schwelle)"],
    [a.fatmax ? `${num(a.fatmax.hr)} /min${a.fatmax.gPerMin != null ? ` · ${num(a.fatmax.gPerMin, 2)} g/min` : ""}` : "–", `Fatmax${a.fatmax?.fromReport ? " (Befund)" : ""}`],
    [a.crossover ? `${num(a.crossover.hr)} /min` : "–", `Wechselpunkt Fett → KH${a.crossover?.fromReport ? " (Befund)" : ""}`],
    ...(test.rerMax !== null ? [[num(test.rerMax, 2), "RER max"]] : []),
    ...(test.lactateMax !== null ? [[`${num(test.lactateMax, 1)} mmol/l`, "Laktat max"]] : []),
  ];
  const local = X.S.spiroFiles?.[test.id];
  return `<p><b>${esc(D.formatDate(test.date))}</b> · ${esc(SP().SPIRO_PROTOCOL_LABELS[test.protocol])}${test.lab ? ` · ${esc(test.lab)}` : ""}${test.device ? ` · ${esc(test.device)}` : ""}</p>
    <div class="stat stat--wide spiro-stats">${tiles.map(([v, l]) => `<div><b>${esc(v)}</b><span>${esc(l)}</span></div>`).join("")}</div>
    ${chartSvg(test)}
    ${zonesHtml(test)}
    ${test.notes ? `<p class="muted small">${esc(test.notes)}</p>` : ""}
    <div class="row-actions spiro-actions">
      ${
        test.fileName
          ? local
            ? `<button class="btn sm ghost" data-act="spiro-file-open" data-arg="${esc(test.id)}">Befund öffnen</button>`
            : `<span class="muted small">Befund „${esc(test.fileName)}“ liegt am PC.</span>`
          : `<label class="btn sm ghost">Befund anhängen (PDF)<input type="file" accept=".pdf,application/pdf" data-spiro-attach="${esc(test.id)}" hidden></label>`
      }
      <button class="btn sm ghost" data-act="spiro-edit" data-arg="${esc(test.id)}">Bearbeiten</button>
      <button class="btn sm ghost danger" data-act="spiro-del" data-arg="${esc(test.id)}">Löschen</button>
    </div>`;
}

function formHtml(f) {
  const d = f.draft;
  const e = f.errors ?? {};
  const field = (k) => {
    const unit = k.endsWith("Load") ? ` (${SP().loadUnit(d.protocol)})` : "";
    return `<div class="field"><label for="sf-${k}">${esc(SP().SPIRO_FIELD_LABELS[k])}${unit}</label><input id="sf-${k}" data-sf="${k}" inputmode="decimal" value="${esc(d[k])}" ${e[k] ? 'aria-invalid="true"' : ""}>${e[k] ? `<p class="field-error">${esc(e[k])}</p>` : ""}</div>`;
  };
  const group = (title, keys) => `<h4 class="logs-sub">${esc(title)}</h4><div class="spiro-grid">${keys.map(field).join("")}</div>`;
  const imp = f.imp;
  const stageErr = Object.entries(e).find(([k]) => k.startsWith("stage"));
  return `<div class="spiro-import">
      <h4 class="logs-sub">Auswertung einlesen</h4>
      <p class="muted small card-info">PDF-Befund, Export des Geräts (CSV oder Excel) oder Text aus dem Befund einfügen. Erkanntes erscheint als Vorschau und wird nur auf Tippen übernommen. Eingescannte PDFs (Bilder) lassen sich nicht lesen.</p>
      <label class="btn block">Datei wählen (PDF, CSV, Excel) …<input type="file" accept=".pdf,.csv,.txt,.xlsx" data-spiro-file="1" hidden></label>
      <div class="field"><label for="spiro-paste">Oder Text aus dem Befund einfügen</label><textarea id="spiro-paste" rows="3">${esc(f.paste ?? "")}</textarea></div>
      <button class="btn sm ghost" data-act="spiro-paste">Text auswerten</button>
      ${
        imp
          ? `<div class="spiro-preview"><p><b>Erkannt:</b> ${Object.keys(imp.summary).length} Einzelwerte, ${imp.stages.length} Stufen. Bitte prüfen, dann übernehmen – vorhandene Eingaben bleiben, Stufen werden ersetzt.</p>
            <ul class="muted small">${imp.notes.slice(0, 30).map((t) => `<li>${esc(t)}</li>`).join("")}</ul>
            <div class="row-actions"><button class="btn sm" data-act="spiro-imp-apply">In das Formular übernehmen</button><button class="btn sm ghost" data-act="spiro-imp-discard">Verwerfen</button></div></div>`
          : ""
      }
    </div>
    <h4 class="logs-sub">Test</h4>
    <div class="spiro-grid">
      <div class="field"><label for="sf-date">Datum</label><input id="sf-date" data-sf="date" type="date" value="${esc(d.date)}" ${e.date ? 'aria-invalid="true"' : ""}>${e.date ? `<p class="field-error">${esc(e.date)}</p>` : ""}</div>
      <div class="field"><label for="sf-protocol">Protokoll</label><select id="sf-protocol" data-sf="protocol">${SP().SPIRO_PROTOCOLS.map((p) => `<option value="${p}" ${p === d.protocol ? "selected" : ""}>${esc(SP().SPIRO_PROTOCOL_LABELS[p])}</option>`).join("")}</select></div>
      <div class="field"><label for="sf-lab">Labor / Praxis</label><input id="sf-lab" data-sf="lab" value="${esc(d.lab)}"></div>
      <div class="field"><label for="sf-device">Gerät</label><input id="sf-device" data-sf="device" value="${esc(d.device)}"></div>
      ${field("weightKg")}
    </div>
    ${group("Kernwerte", ["vo2maxMlKg", "vo2maxL", "hrMax", "hrRest", "rerMax", "lactateMax"])}
    ${group("Schwellen", ["vt1Hr", "vt1Load", "vt1Pct", "vt2Hr", "vt2Load", "vt2Pct"])}
    ${group("Fettstoffwechsel laut Befund (sonst aus den Stufen gerechnet)", ["fatmaxHr", "fatmaxGMin", "crossoverHr"])}
    <h4 class="logs-sub">Stufen</h4>
    <p class="muted small card-info">Mittelwerte je Stufe. Aus VO2 und VCO2 bzw. RER rechnet die App Fett und Kohlenhydrate, Fatmax und den Wechselpunkt.</p>
    <div class="table-scroll"><table class="spiro-stages"><thead><tr><th>#</th>${STAGE_KEYS.map((k) => `<th>${esc(stageLabel(k, d.protocol))}</th>`).join("")}<th></th></tr></thead><tbody>${d.stages
      .map(
        (s, i) => `<tr><td>${i + 1}</td>${STAGE_KEYS.map((k) => `<td><input data-ss="${i}.${k}" inputmode="decimal" value="${esc(s[k])}" aria-label="Stufe ${i + 1}: ${esc(stageLabel(k, d.protocol))}" ${e[`stage${i}.${k}`] ? 'aria-invalid="true"' : ""}></td>`).join("")}<td><button class="btn sm ghost" data-act="spiro-stage-del" data-arg="${i}" aria-label="Stufe ${i + 1} entfernen">✕</button></td></tr>`,
      )
      .join("")}</tbody></table></div>
    ${stageErr ? `<p class="field-error">${esc(stageErr[1])}</p>` : ""}
    <button class="btn sm ghost" data-act="spiro-stage-add">+ Stufe</button>
    <div class="field"><label for="sf-notes">Notiz</label><textarea id="sf-notes" data-sf="notes" rows="2">${esc(d.notes)}</textarea></div>
    ${f.pdf ? `<label class="check-row"><input type="checkbox" data-sf-attach="1" ${f.attach !== false ? "checked" : ""}> „${esc(f.pdf.name)}“ als Befund anhängen</label>` : ""}
    ${f.message ? `<p class="warn small">${esc(f.message)}</p>` : ""}
    <div class="row-actions"><button class="btn" data-act="spiro-save">Test speichern</button><button class="btn ghost" data-act="spiro-cancel">Abbrechen</button></div>`;
}

/** Karte „Spiroergometrie“ (Body & Longevity → Überblick, auch in Prime). */
export function spiroCardHtml() {
  const S = X.S;
  let tests = [];
  try {
    tests = spiroTests();
  } catch (e) {
    console.error(e);
  }
  const current = tests.find((t) => t.id === S.spiroSel) ?? tests[0] ?? null;
  // Befunde im Gerätespeicher einmal nachladen
  if (!S.spiroFiles && tests.some((t) => t.fileName)) void loadSpiroFiles().then(() => X.rerender());
  const body = S.spiroEdit
    ? formHtml(S.spiroEdit)
    : `${current ? detailHtml(current) : `<p class="muted">Noch kein Test eingetragen. Trag die Werte ein oder lies den Befund ein.</p>`}
      ${
        tests.length > 1
          ? `<ul class="list spiro-list">${tests
              .map(
                (t) => `<li><button class="meal-item ${t.id === current?.id ? "is-current" : ""}" data-act="spiro-sel" data-arg="${esc(t.id)}"><span>${esc(D.formatDate(t.date))} · ${esc(SP().SPIRO_PROTOCOL_LABELS[t.protocol])}</span><span class="muted small">VO2max ${num(SP().vo2maxPerKg(t), 1)} · VT1/VT2 ${num(t.vt1Hr)}/${num(t.vt2Hr)}</span></button></li>`,
              )
              .join("")}</ul>`
          : ""
      }
      <button class="btn block" data-act="spiro-new">+ Test eintragen oder einlesen</button>`;
  return `<section class="card spiro-card" id="spiro"><div class="wo-head"><h3>Spiroergometrie</h3>${tests.length ? `<span class="muted small">${tests.length} Test${tests.length === 1 ? "" : "s"}</span>` : ""}</div>
    <p class="muted small card-info">Leistungstest mit Atemgasanalyse. Die VO2max geht als Körperwert (Methode „Spiroergometrie“) in den Verlauf, die Schwellen ergeben einen Zonen-Vorschlag, und der Fettstoffwechsel der Stufen ist die Grundlage der Energiekurve deiner Uhr-Trainings (Health → Heart). Der Befund (PDF) bleibt auf diesem Handy; am PC liegt er unter Dokumente\\LIFESPAN OS\\Befunde\\Spiroergometrie.</p>
    ${body}
  </section>`;
}

// ------------------------------------------------------------------ Aktionen

function readForm() {
  const f = X.S.spiroEdit;
  if (!f) return null;
  for (const el of document.querySelectorAll("[data-sf]")) f.draft[el.dataset.sf] = el.value;
  for (const el of document.querySelectorAll("[data-ss]")) {
    const [i, k] = el.dataset.ss.split(".");
    if (f.draft.stages[Number(i)]) f.draft.stages[Number(i)][k] = el.value;
  }
  const att = document.querySelector("[data-sf-attach]");
  if (att) f.attach = att.checked;
  const paste = document.getElementById("spiro-paste");
  if (paste) f.paste = paste.value;
  return f;
}

/** VO2max-Körperwert des Testtags mit Methode „Spiroergometrie“ (wie write_vo2max/remove_vo2max am PC). */
function syncVo2(date, oldDate, value) {
  const S = X.S;
  if (!S.body?.local || !S.catalog?.body) return;
  const now = new Date();
  const list = BD.allValues(S.catalog, S.body.local).get(SP().VO2MAX_METRIC_ID) ?? [];
  const drop = (d) => {
    const hit = list.find((v) => v.row.date === d && v.row.method === SP().SPIRO_METHOD);
    if (hit) BD.removeValue(S.body.local, hit.row.id, now, S.catalog);
  };
  if (oldDate && oldDate !== date) drop(oldDate);
  if (value === null || value < 10 || value > 95) return drop(date);
  BD.saveValue(S.catalog, S.body.local, { metricId: SP().VO2MAX_METRIC_ID, date, value: Math.round(value * 10) / 10, method: SP().SPIRO_METHOD, notes: "aus der Spiroergometrie" }, { uuid: X.uuid, now });
}

async function setPcSetting(key, value) {
  const S = X.S;
  S.pcsettings = PS.normSync(S.pcsettings);
  const cur = buildDb()?.settings?.get(key) ?? null;
  if (PS.setSetting(S.pcsettings, key, value, cur)) await X.store.set("pcsettings", S.pcsettings);
}

async function readImportFile(file) {
  const name = file.name.toLowerCase();
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (name.endsWith(".pdf")) {
    const text = await D.pdfToText(bytes, D.browserInflateRaw);
    if (!text.trim()) throw new Error("In der PDF-Datei steht kein lesbarer Text (vermutlich ein eingescanntes Bild). Bitte die Werte eintippen.");
    return { imp: SP().parseSpiroText(text), pdf: { name: file.name, bytes } };
  }
  if (name.endsWith(".xlsx")) return { imp: SP().parseSpiroRows((await D.readXlsx(bytes, D.browserInflateRaw)).rows), pdf: null };
  return { imp: SP().parseSpiroRows(SP().splitTable(new TextDecoder("utf-8").decode(bytes))), pdf: null };
}

export async function loadSpiroFiles() {
  const S = X.S;
  if (S.spiroFiles) return;
  S.spiroFiles = {};
  for (const t of spiroTests()) {
    if (!t.fileName) continue;
    try {
      const f = await X.store.get(fileKey(t.id));
      if (f?.bytes) S.spiroFiles[t.id] = f;
    } catch {
      /* fehlt */
    }
  }
}

/** Dateiauswahl im Formular bzw. Befund an einen Test hängen. */
export function spiroChange(el) {
  if (el.dataset?.spiroFile) {
    const file = el.files?.[0];
    el.value = "";
    if (!file) return true;
    readForm();
    void readImportFile(file)
      .then(({ imp, pdf }) => {
        const f = X.S.spiroEdit;
        if (!f) return;
        f.imp = imp;
        if (pdf) f.pdf = pdf;
        f.message = null;
        X.rerender();
      })
      .catch((e) => {
        if (X.S.spiroEdit) X.S.spiroEdit.message = e.message;
        X.rerender();
      });
    return true;
  }
  if (el.dataset?.spiroAttach) {
    const id = el.dataset.spiroAttach;
    const file = el.files?.[0];
    el.value = "";
    if (!file) return true;
    void file.arrayBuffer().then(async (buf) => {
      const bytes = new Uint8Array(buf);
      if (latinHead(bytes) !== "%PDF") return X.toast("Bitte eine PDF-Datei wählen.", true);
      await X.store.set(fileKey(id), { name: file.name, bytes });
      X.S.spiroFiles = { ...(X.S.spiroFiles ?? {}), [id]: { name: file.name, bytes } };
      H.setSpiroFile(X.S.catalog, X.S.health, id, file.name);
      await persist();
      X.toast("Befund angehängt");
      X.rerender();
    });
    return true;
  }
  return false;
}

const latinHead = (b) => String.fromCharCode(...b.subarray(0, 4));

export const spiroActions = {
  "spiro-new": () => {
    X.S.spiroEdit = { draft: SP().emptySpiroDraft(today()), errors: null, imp: null, pdf: null, attach: true };
    X.rerender();
  },
  "spiro-edit": (el) => {
    const t = spiroTests().find((x) => x.id === el.dataset.arg);
    if (!t) return;
    X.S.spiroEdit = { draft: SP().spiroToDraft(t), errors: null, imp: null, pdf: null, attach: true };
    X.rerender();
  },
  "spiro-sel": (el) => {
    X.S.spiroSel = el.dataset.arg;
    X.rerender();
  },
  "spiro-cancel": () => {
    X.S.spiroEdit = null;
    X.rerender();
  },
  "spiro-stage-add": () => {
    const f = readForm();
    f.draft.stages.push(SP().emptyStageDraft());
    X.rerender();
  },
  "spiro-stage-del": (el) => {
    const f = readForm();
    f.draft.stages.splice(Number(el.dataset.arg), 1);
    X.rerender();
  },
  "spiro-paste": () => {
    const f = readForm();
    const text = f.paste ?? "";
    if (!text.trim()) return;
    const rows = SP().parseSpiroRows(SP().splitTable(text));
    f.imp = rows.stages.length ? rows : SP().parseSpiroText(text);
    X.rerender();
  },
  "spiro-imp-apply": () => {
    const f = readForm();
    if (f.imp) f.draft = SP().applyImport(f.draft, f.imp);
    f.imp = null;
    X.rerender();
  },
  "spiro-imp-discard": () => {
    const f = readForm();
    f.imp = null;
    X.rerender();
  },
  "spiro-save": async () => {
    const S = X.S;
    const f = readForm();
    const r = SP().spiroDraftToInput(f.draft, today());
    if (!r.ok) {
      f.errors = r.errors;
      f.message = "Bitte die markierten Felder prüfen.";
      return X.rerender();
    }
    let saved;
    try {
      saved = H.saveSpiro(S.catalog, S.health, r.input, { uuid: X.uuid, now: new Date() });
    } catch (e) {
      f.errors = e.field ? { [e.field]: e.message } : null;
      f.message = e.message;
      return X.rerender();
    }
    try {
      syncVo2(r.input.date, saved.oldDate, SP().vo2maxPerKg(r.input));
    } catch (e) {
      X.toast(`VO2max nicht als Körperwert gespeichert: ${e.message}`, true);
    }
    if (f.pdf && f.attach !== false) {
      await X.store.set(fileKey(saved.id), { name: f.pdf.name, bytes: f.pdf.bytes });
      S.spiroFiles = { ...(S.spiroFiles ?? {}), [saved.id]: f.pdf };
      H.setSpiroFile(S.catalog, S.health, saved.id, f.pdf.name);
    }
    await persist();
    S.spiroEdit = null;
    S.spiroSel = saved.id;
    X.toast("Test gespeichert");
    X.rerender();
  },
  "spiro-del": async (el) => {
    if (!X.confirmTwice(el, "Nochmal tippen: Test löschen")) return;
    const S = X.S;
    const t = spiroTests().find((x) => x.id === el.dataset.arg);
    if (!t) return;
    H.deleteSpiro(S.catalog, S.health, t.id);
    try {
      syncVo2(t.date, null, null);
    } catch {
      /* kein Körperwert */
    }
    await X.store.set(fileKey(t.id), null);
    if (S.spiroFiles) delete S.spiroFiles[t.id];
    await persist();
    S.spiroSel = null;
    X.toast("Test gelöscht");
    X.rerender();
  },
  "spiro-file-open": (el) => {
    const f = X.S.spiroFiles?.[el.dataset.arg];
    if (!f) return X.toast("Der Befund liegt nicht auf diesem Handy.", true);
    const url = URL.createObjectURL(new Blob([f.bytes], { type: "application/pdf" }));
    window.open(url, "_blank");
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  },
  "spiro-zones": async (el) => {
    const t = spiroTests().find((x) => x.id === el.dataset.arg);
    const zones = t ? SP().spiroZones(t) : null;
    if (!zones) return;
    if (t.protocol === "bike") {
      const cur = D.heartDiscipline.parseHeartDiscipline(buildDb()?.settings?.get(D.heartDiscipline.HEART_DISCIPLINE_KEY) ?? null);
      await setPcSetting(D.heartDiscipline.HEART_DISCIPLINE_KEY, D.heartDiscipline.serializeHeartDiscipline({ ...cur, bikeZones: zones }));
      X.toast("Die Zonen gelten jetzt als deine Rad-Zonen.");
    } else {
      if (t.hrMax !== null) await setPcSetting("heart.max", String(t.hrMax));
      await setPcSetting("heart.zones", JSON.stringify(zones));
      X.toast("HFmax und Zonen gelten jetzt als deine eigenen Werte.");
    }
    X.rerender();
  },
};
