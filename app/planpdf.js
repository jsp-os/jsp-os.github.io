// Trainingsplan als PDF (1.343.0, wie PC 1.0.405): Auswahl der Tage und Angaben, dann „PDF erstellen“ –
// über das Teilen-Menü (iPhone: „In Dateien sichern“, Drucken), sonst Download. Rechnung in
// `pcdomain.js` → `planPdf`. Die Auswahl (ohne Tage) bleibt in `S.prefs.planPdf`. Seit 1.344.0 (wie PC
// 1.0.406) folgt das Layout den leeren Spalten; Bilder der Maschinen auf Wunsch.

import * as D from "./pcdomain.js";
import * as TR from "./trainingdata.js";
import { esc, S, saveSoon, toast } from "./appbase.js";
import { has as hasImage, imageUrl } from "./machineimages.js";
import { jpegPdfImage } from "./gymsui.js";

const P = () => D.planPdf;

function opts() {
  return { ...P().DEFAULT_PLAN_PDF_OPTIONS, ...(S.prefs.planPdf ?? {}), dayIds: S.planPdf?.dayIds ?? [] };
}
function keep(o) {
  const { dayIds, ...rest } = o;
  S.prefs.planPdf = rest;
  if (S.planPdf) S.planPdf.dayIds = dayIds;
  saveSoon();
}
const planOf = (id) => TR.plansOf(S.catalogRaw, S.train, S.catalog.exercises).find((p) => p.id === id) ?? null;

/** Karte mit der Auswahl; leer, wenn gerade kein Plan gewählt ist. */
export function planPdfCardHtml(planId) {
  if (S.planPdf?.planId !== planId) return "";
  const plan = planOf(planId);
  if (!plan) return "";
  const o = opts();
  const all = o.dayIds.length === 0;
  const box = (attr, label, on) => `<label class="toggle"><input type="checkbox" ${attr} ${on ? "checked" : ""}> ${esc(label)}</label>`;
  return `<div class="plan-pdf" id="plan-pdf">
    <p class="small"><b>Als PDF</b> · ${P().planPdfLayout(o) === "cards" ? "Kompakt-Karten hochkant – je Trainingstag eine Karte." : "Protokoll quer – Tabelle mit Spalten zum Mitschreiben."}</p>
    <fieldset class="plan-pdf__group"><legend>Trainingstage</legend>
      ${box('data-ppdf="all"', "Ganzer Plan", all)}
      ${plan.days.map((d) => box(`data-ppdf="day" data-arg="${esc(d.id)}"`, d.name, all || o.dayIds.includes(d.id))).join("")}
    </fieldset>
    <fieldset class="plan-pdf__group"><legend>Im PDF anzeigen</legend>
      ${box('data-ppdf="targets"', "Richtwerte (Soll)", o.targets)}
      ${box('data-ppdf="settings"', "Maschineneinstellungen", o.settings)}
      ${box('data-ppdf="notes"', "Notizen", o.notes)}
      <label class="plan-pdf__sel">Leere Spalten zum Mitschreiben <select data-ppdf="weeks">${Array.from({ length: P().PLAN_PDF_MAX_WEEKS + 1 }, (_, i) => `<option value="${i}" ${i === o.weeks ? "selected" : ""}>${i === 0 ? "keine" : `${i} ${i === 1 ? "Woche" : "Wochen"}`}</option>`).join("")}</select></label>
      ${box('data-ppdf="images"', "Bilder der Maschinen", o.images)}
    </fieldset>
    <div class="row-actions"><button class="btn primary" data-act="plan-pdf-make" data-arg="${esc(planId)}">PDF erstellen</button><button class="btn" data-act="plan-pdf-close">Schließen</button></div>
  </div>`;
}

/** Eingaben der Karte; true, wenn das Feld dazugehört. */
export function planPdfChange(el, rerender) {
  const k = el.dataset?.ppdf;
  if (!k || !S.planPdf) return false;
  const o = opts();
  const plan = planOf(S.planPdf.planId);
  if (k === "all") o.dayIds = el.checked ? [] : [plan?.days[0]?.id ?? ""];
  else if (k === "day") {
    const cur = o.dayIds.length ? o.dayIds : (plan?.days ?? []).map((d) => d.id);
    const next = el.checked ? [...cur, el.dataset.arg] : cur.filter((x) => x !== el.dataset.arg);
    o.dayIds = next.length === (plan?.days.length ?? 0) ? [] : next;
  } else if (k === "weeks") o.weeks = Number(el.value);
  else o[k] = el.checked;
  keep(o);
  rerender();
  return true;
}

export const planPdfActions = (rerender) => ({
  "plan-pdf": (el) => {
    S.planPdf = S.planPdf?.planId === el.dataset.arg ? null : { planId: el.dataset.arg, dayIds: [] };
    rerender();
  },
  "plan-pdf-close": () => {
    S.planPdf = null;
    rerender();
  },
  "plan-pdf-make": async (el) => {
    const plan = planOf(el.dataset.arg);
    if (!plan) return toast("Den Plan gibt es nicht mehr.", true);
    const o = opts();
    const d = new Date();
    const p2 = (n) => String(n).padStart(2, "0");
    const iso = `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
    let bytes;
    try {
      // Bilder der Maschinen (1.344.0): je Maschine einmal, nur was auf diesem Handy liegt
      let src = plan;
      const images = new Map();
      if (o.images) {
        const machineOf = new Map(S.catalog.exercises.filter((e) => e.machine_id ?? e.machineId).map((e) => [e.id, e.machine_id ?? e.machineId]));
        src = { ...plan, days: plan.days.map((day) => ({ ...day, exercises: day.exercises.map((e) => ({ ...e, imageKey: machineOf.get(e.exerciseId) ?? null })) })) };
        const ids = new Set(P().planPdfDays(src, o).flatMap((day) => day.exercises.flatMap((e) => (e.imageKey ? [e.imageKey] : []))));
        for (const id of ids) images.set(id, hasImage(id) ? await jpegPdfImage(await imageUrl(id)) : null);
      }
      bytes = P().planToPdf(src, o, `${p2(d.getDate())}.${p2(d.getMonth() + 1)}.${d.getFullYear()}`, images);
    } catch (e) {
      return toast(e.message || "Das PDF konnte nicht erstellt werden.", true);
    }
    const name = P().planPdfFileName(plan.name, iso);
    const file = new File([bytes], name, { type: "application/pdf" });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: name });
        return;
      } catch (e) {
        if (e.name === "AbortError") return;
      }
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(file);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30_000);
    toast(`„${name}“ erstellt.`);
  },
});
