// Jumyō Stark Prinzip Mobil – Health → Allergien (1.349.0, wie PC 1.0.411 `AllergiesTab.tsx`,
// Entwurf B): „Das meidet JSP OS für dich“, Kreuzallergien zum Nachfragen, Einträge mit Auslöser,
// Art, Stärke, Nachweis, Notfallmedikament, Pollenzeit, IgE-Wert und Notfallkarte als PDF.
// Gespeichert in `ui.allergies` (Einstellungen, gehen mit der Datei „Körperwerte“ an den PC).
// Regeln: src/domain/allergyProfile.ts (über pcdomain.js).

import * as D from "./pcdomain.js";
import * as PS from "./pcsettings.js";
import * as H from "./healthdata.js";
import * as W from "./wearabledata.js";
import { wearableOf } from "./heart.js";
import { buildDb, today } from "./diary.js";
import { allergyState } from "./allergydata.js";
import { autoAttrs, autoSaveHtml } from "./autosave.js";

let X = null;

export function initAllergies(ctx) {
  X = ctx;
}

const AP = () => D.allergyProfile;
const esc = (v) => X.esc(v);
const opt = (value, label, sel) => `<option value="${esc(value)}" ${String(value) === String(sel) ? "selected" : ""}>${esc(label)}</option>`;
const de1 = (n) => (n === null ? "–" : String(Math.round(n * 10) / 10).replace(".", ","));

/** Allergien speichern (Einstellung) und neu zeichnen. */
export async function writeAllergies(next, ok) {
  const S = X.S;
  const key = AP().ALLERGIES_SETTING;
  const current = PS.effective(S.catalog, S.pcsettings, key);
  const changed = PS.setSetting(S.pcsettings, key, AP().serializeAllergyState(next), current);
  if (changed) {
    try {
      await X.store.set("pcsettings", S.pcsettings);
      if (ok) X.toast(ok);
    } catch (e) {
      X.toast("Speichern auf dem Gerät fehlgeschlagen: " + e.message, true);
    }
  }
  X.rerender();
}

function labData() {
  try {
    const S = X.S;
    return { analytes: H.analytesOf(S.catalog, S.health, today()), draws: H.drawsOf(S.catalog, S.health) };
  } catch {
    return { analytes: [], draws: [] };
  }
}

function lifetimeTests() {
  try {
    return H.lifetimeOf(X.S.catalog, X.S.health).filter((r) => r.category === "allergy");
  } catch {
    return [];
  }
}

function editorHtml(ed) {
  const A = AP();
  const d = ed.draft;
  const def = A.triggerDef(d.trigger);
  const err = ed.errors ?? {};
  const fieldErr = (k) => (err[k] ? `<span class="field-error">${esc(err[k])}</span>` : "");
  const groups = Object.entries(A.GROUP_LABELS)
    .map(([g, label]) => `<optgroup label="${esc(label)}">${A.TRIGGERS.filter((t) => t.group === g).map((t) => opt(t.key, t.label, d.trigger)).join("")}</optgroup>`)
    .join("");
  const sel = (id, key, label, labels) => `<label class="field"><span class="muted small">${label}</span><select id="${id}" data-al="${key}">${Object.entries(labels).map(([v, l]) => opt(v, l, d[key])).join("")}</select></label>`;
  const text = (id, key, label, ph = "", type = "text") => `<label class="field"><span class="muted small">${label}</span><input id="${id}" type="${type}" data-al="${key}" value="${esc(d[key])}" placeholder="${esc(ph)}">${fieldErr(key)}</label>`;
  const ige = A.igeAnalytes(labData().analytes);
  const tests = lifetimeTests();
  const months = [["0", "nach Sorte"], ...A.MONTHS.map((m, i) => [String(i + 1), m])];
  const season = d.item ? A.POLLEN_SEASON[d.item] : null;
  const mode = ed.isNew ? "new" : "edit";
  return `<section class="card allergy-editor" ${autoAttrs("al", mode)}>
    <h3>${esc(ed.isNew ? "Neue Allergie" : `${A.entryLabel(d)} bearbeiten`)}</h3>
    <div class="allergy-form">
      <label class="field"><span class="muted small">Auslöser</span><select id="al-trigger" data-al="trigger">${groups}</select></label>
      ${def.sorts ? `<label class="field"><span class="muted small">Umfang</span><select id="al-scope" data-al="scope">${opt("group", "ganze Gruppe", d.scope)}${opt("item", "nur diese Sorte", d.scope)}</select></label>` : ""}
      ${def.sorts && d.scope === "item" ? `<label class="field"><span class="muted small">Sorte</span><select id="al-item" data-al="item"><option value="">Bitte wählen …</option>${def.sorts.map((s) => opt(s, s, d.item)).join("")}</select>${fieldErr("item")}</label>` : ""}
      ${def.free ? text("al-item", "item", def.key === "drug" ? "Wirkstoff" : "Auslöser", def.free) : ""}
      ${sel("al-kind", "kind", "Art", A.KIND_LABELS)}
      ${sel("al-severity", "severity", "Stärke", A.SEVERITY_LABELS)}
      ${sel("al-proof", "proof", "Nachweis", A.PROOF_LABELS)}
      ${text("al-tolerated", "tolerated", "Verträgliche Menge", "z. B. 1 Glas Milch, gekocht geht")}
      ${text("al-since", "since", "Seit", "z. B. 2019")}
      ${text("al-med", "med", "Notfallmedikament", "z. B. Adrenalin-Pen 0,3 mg")}
      ${text("al-med-expiry", "medExpiry", "Gültig bis", "", "date")}
      ${text("al-hypo", "hypoNext", "Hypo-Termin", "", "date")}
      ${
        d.trigger === "pollen"
          ? `<label class="field"><span class="muted small">Pollenzeit von${season ? ` (nach Sorte: ${esc(A.MONTHS[season[0] - 1])}–${esc(A.MONTHS[season[1] - 1])})` : ""}</span><select id="al-season-from" data-al="seasonFrom">${months.map(([v, l]) => opt(v, l, d.seasonFrom)).join("")}</select>${fieldErr("seasonFrom")}</label>
             <label class="field"><span class="muted small">bis</span><select id="al-season-to" data-al="seasonTo">${months.map(([v, l]) => opt(v, l, d.seasonTo)).join("")}</select></label>`
          : ""
      }
      ${tests.length ? `<label class="field"><span class="muted small">Allergietest (Once in a Lifetime)</span><select id="al-lifetime" data-al="lifetimeId"><option value="">keiner</option>${tests.map((t) => opt(t.id, `${t.name}: ${t.value}`, d.lifetimeId)).join("")}</select></label>` : ""}
      <label class="field"><span class="muted small">IgE (Labor)</span><select id="al-ige" data-al="labAnalyteId"><option value="">${ige.length ? "keiner" : "kein IgE-Parameter angelegt"}</option>${ige.map((a) => opt(a.id, `${a.name} (${a.unit})`, d.labAnalyteId)).join("")}</select></label>
      <label class="field allergy-form__wide"><span class="muted small">Befund</span><textarea id="al-finding" data-al="finding" rows="3" placeholder="Befundtext oder wo der Befund liegt">${esc(d.finding)}</textarea></label>
    </div>
    <p class="muted small">Gültig bis: Erinnerung in den To-dos ab 30 Tage vor Ablauf. Hypo-Termin: nächster Termin der Hyposensibilisierung, erscheint am Vortag und am Tag in den To-dos.${def.note ? ` ${esc(def.note)}` : ""}</p>
    ${autoSaveHtml("al-save", { mode })}
    <div class="row-actions"><button class="btn" data-act="al-cancel">${ed.isNew ? "Abbrechen" : "Fertig"}</button>${ed.isNew ? "" : `<button class="btn danger" data-act="al-del">Löschen</button>`}</div>
  </section>`;
}

/** Inhalt des Reiters. */
export function allergiesTabHtml() {
  const A = AP();
  const S = X.S;
  const state = allergyState();
  const sum = A.avoidSummary(state);
  const cross = A.crossSuggestions(state);
  const lab = labData();
  let pollen = [];
  try {
    const w = wearableOf(S.catalog);
    const hrv = (w.recovery ?? []).flatMap((r) => (r.hrvMs == null ? [] : [{ date: r.date, value: r.hrvMs }]));
    const sleep = (w.sleep ?? []).flatMap((s) => {
      const m = W.measuredSleepMin(s);
      return m == null ? [] : [{ date: s.date, value: m }];
    });
    pollen = A.pollenCompare(state, hrv, sleep, today()).filter((p) => p.inDays + p.outDays > 0);
  } catch {
    pollen = [];
  }
  const chips = sum.avoid.length
    ? `<ul class="allergy-chips">${sum.avoid.map((a) => `<li class="allergy-chip allergy-chip--${a.severity}${a.suspected ? " is-suspected" : ""}">${esc(a.label)}</li>`).join("")}</ul>`
    : "";
  const crossHtml = cross.length
    ? `<div class="allergy-cross"><p class="small"><strong>Kreuzallergien prüfen</strong> – häufig zusammen mit deinen Einträgen. Nur eintragen, wenn du darauf reagierst:</p>
        <ul class="allergy-cross__list">${cross.map((c) => `<li><span>${esc(c.label)} <span class="muted small">· wegen ${esc(c.because)}</span></span><span class="allergy-cross__btns"><button class="btn sm" data-act="al-cross-add" data-arg="${esc(c.key)}">Eintragen</button><button class="btn sm ghost" data-act="al-cross-no" data-arg="${esc(c.key)}">Nein</button></span></li>`).join("")}</ul></div>`
    : "";
  const rows = state.entries
    .map((e) => {
      const l = e.labAnalyteId ? A.latestLab(lab.draws, e.labAnalyteId) : null;
      return `<li class="allergy-row">
        <div class="allergy-row__main"><strong>${esc(A.entryLabel(e))}</strong> <span class="allergy-sev allergy-sev--${e.severity}">${esc(A.SEVERITY_LABELS[e.severity])}</span>
          <span class="muted small">${esc(A.KIND_LABELS[e.kind])} · ${esc(A.PROOF_LABELS[e.proof])}${e.med ? ` · ${esc(e.med)}${e.medExpiry ? ` bis ${esc(A.formatDe(e.medExpiry))}` : ""}` : ""}${l ? ` · IgE ${esc(D.lab.formatLabValue(l.value, null))} ${esc(l.unit)} (${esc(A.formatDe(l.date))})` : ""}</span></div>
        <button class="btn sm ghost" data-act="al-edit" data-arg="${esc(e.id)}" aria-label="${esc(A.entryLabel(e))} bearbeiten">✎</button>
      </li>`;
    })
    .join("");
  const pollenHtml = pollen.length
    ? `<section class="card"><h3>Pollenzeit und Erholung</h3>
        <ul class="allergy-pollen">${pollen
          .map(
            (p) => `<li><strong>${esc(p.label)}</strong> <span class="muted small">${esc(A.MONTHS[p.from - 1])} bis ${esc(A.MONTHS[p.to - 1])} · ${p.inDays} / ${p.outDays} Tage</span>
              <span>HRV ${p.hrvIn === null ? "–" : `${de1(p.hrvIn)} ms`} in der Zeit · ${p.hrvOut === null ? "–" : `${de1(p.hrvOut)} ms`} sonst</span>
              <span>Schlaf ${p.sleepIn === null ? "–" : `${de1(p.sleepIn)} Std.`} in der Zeit · ${p.sleepOut === null ? "–" : `${de1(p.sleepOut)} Std.`} sonst</span></li>`,
          )
          .join("")}</ul>
        <p class="card__note">HRV der Nacht und gemessene Schlafdauer deiner Uhr in der Pollenzeit gegen den Rest der letzten 365 Tage, ab 5 Tagen je Gruppe. Beobachtung, keine Ursache.</p></section>`
    : "";
  const pdf = S.allergyPdf ? `<a class="btn blue block" href="${S.allergyPdf.url}" download="${esc(S.allergyPdf.name)}">${esc(S.allergyPdf.name)}</a>` : "";
  return `<section class="card">
      <h3>Das meidet JSP OS für dich</h3>
      <div class="allergy-actions"><button class="btn sm primary" data-act="al-new">+ Neue Allergie</button><button class="btn sm" data-act="al-pdf">Notfallkarte (PDF)</button></div>
      ${pdf}
      ${
        state.entries.length
          ? `${chips}${sum.allowed.length ? `<p class="allergy-allowed"><strong>erlaubt:</strong> ${esc(sum.allowed.join(", "))}</p>` : ""}${sum.other.length ? `<p class="muted small">Außerdem eingetragen: ${esc(sum.other.map((o) => o.label).join(", "))}</p>` : ""}`
          : `<p class="muted">Noch nichts eingetragen. Mit „+ Neue Allergie“ legst du Allergien und Unverträglichkeiten an – JSP OS warnt dann beim Erfassen und passt die Vorschläge an.</p>`
      }
      ${crossHtml}
      <p class="card__note">Gilt für die Hinweise beim Erfassen und Scannen von Lebensmitteln und Supplements, für die Vorschläge im Mikrobiom und für die Notfallkarte. Bei „nur diese Sorte“ bleiben andere Sorten (z. B. andere Nüsse) in den Vorschlägen.</p>
    </section>
    ${S.allergyEdit ? editorHtml(S.allergyEdit) : ""}
    ${state.entries.length ? `<section class="card"><h3>Allergien und Unverträglichkeiten</h3><ul class="allergy-list">${rows}</ul></section>` : ""}
    ${pollenHtml}`;
}

/** Neuer Eintrag (auch aus der Suche). */
export function newAllergy() {
  X.S.allergyEdit = { draft: AP().emptyAllergyEntry(X.uuid()), isNew: true, errors: {} };
}

async function sharePdf() {
  const S = X.S;
  const A = AP();
  const profile = buildDb().profile;
  const bytes = D.allergyCardToPdf({ state: allergyState(), name: profile?.name ?? "", createdAt: A.formatDe(today()) });
  const name = `${D.ALLERGY_CARD_FILE}.pdf`;
  const blob = new Blob([bytes], { type: "application/pdf" });
  const file = new File([blob], name, { type: "application/pdf" });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: name });
      return;
    } catch (e) {
      if (e.name === "AbortError") return;
    }
  }
  if (S.allergyPdf) URL.revokeObjectURL(S.allergyPdf.url);
  S.allergyPdf = { url: URL.createObjectURL(blob), name };
  X.rerender();
}

export const allergyActions = {
  "al-new": () => {
    newAllergy();
    X.rerender();
  },
  "al-edit": (el) => {
    const e = allergyState().entries.find((x) => x.id === el.dataset.arg);
    if (e) X.S.allergyEdit = { draft: { ...e }, isNew: false, errors: {} };
    X.rerender();
  },
  "al-cancel": () => {
    X.S.allergyEdit = null;
    X.rerender();
  },
  "al-save": () => {
    const ed = X.S.allergyEdit;
    if (!ed) return;
    const errors = AP().allergyEntryErrors(ed.draft);
    // Sofort speichern (1.359.3, wie PC 1.0.427): neuer Eintrag still, bis er vollständig ist
    if (Object.keys(errors).length && X.S.autosaving && ed.isNew) return;
    ed.errors = errors;
    if (Object.keys(errors).length) return X.rerender();
    if (X.S.autosaving) {
      ed.isNew = false;
      ed.errors = {};
    } else X.S.allergyEdit = null;
    return writeAllergies(AP().upsertAllergy(allergyState(), ed.draft), `„${AP().entryLabel(ed.draft)}“ gespeichert.`);
  },
  "al-del": (el) => {
    const ed = X.S.allergyEdit;
    if (!ed || !X.confirmTwice(el, "Nochmal tippen: Eintrag löschen")) return;
    X.S.allergyEdit = null;
    writeAllergies(AP().removeAllergy(allergyState(), ed.draft.id), "Gelöscht.");
  },
  "al-cross-add": (el) => {
    const s = allergyState();
    const c = AP().crossSuggestions(s).find((x) => x.key === el.dataset.arg);
    if (c) writeAllergies(AP().upsertAllergy(s, AP().entryFromSuggestion(X.uuid(), c)), `„${c.label}“ als vermutet eingetragen.`);
  },
  "al-cross-no": (el) => writeAllergies(AP().dismissSuggestion(allergyState(), el.dataset.arg), "Ausgeblendet."),
  "al-suspect-add": (el) => {
    const s = allergyState();
    writeAllergies(
      AP().upsertAllergy(s, AP().entryFromSuggestion(X.uuid(), { trigger: "custom", item: el.dataset.label, scope: "item" }, "intolerance")),
      `„${el.dataset.label}“ als vermutet eingetragen.`,
    );
  },
  "al-suspect-no": (el) => writeAllergies(AP().dismissSuggestion(allergyState(), el.dataset.arg), "Ausgeblendet."),
  "al-pdf": () => sharePdf(),
};

/** Eingaben im Formular; true = behandelt. Auslöser, Umfang und Monate zeichnen neu. */
export function allergyInput(el) {
  const ed = X.S.allergyEdit;
  const k = el.dataset?.al;
  if (!k || !ed) return false;
  const d = ed.draft;
  if (k === "trigger") {
    const def = AP().triggerDef(el.value);
    ed.draft = { ...d, trigger: def.key, item: "", scope: def.free ? "item" : "group", kind: def.kind };
    X.rerender();
    return true;
  }
  if (k === "seasonFrom" || k === "seasonTo") d[k] = Number(el.value) || 0;
  else if (k === "scope") d.scope = el.value === "item" ? "item" : "group";
  else d[k] = el.value;
  if (ed.errors?.[k]) ed.errors[k] = "";
  if (k === "scope" || (k === "item" && el.tagName === "SELECT")) X.rerender();
  return true;
}
