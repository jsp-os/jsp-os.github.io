// Jumyō Stark Prinzip Mobil – Health wie am PC (1.10.0, ab 1.14.0 vollständig): Blutabnahmen (Liste, Werte
// mit Referenzbereich und ↑/↓, erfassen, bearbeiten, löschen), Verlauf je Parameter (Diagramm mit
// Referenzband), Arztbericht (Vorschau, PDF), „Once in a Lifetime“ (Blutgruppe, Lp(a), Gentests
// usw.), Import aus CSV/Excel und Parameter wie HealthPage.tsx mit seinen Reitern.
// Logik: healthdata.js (wie repo/lab.rs, repo/lifetime.rs). Änderungen gehen mit der Datei
// „Körperwerte“ an den PC.

import { isPrime, pageView, primeSubFor, primeSubList, primeTabList, viewHasTab } from "./primemode.js";
import { microbiomeTabHtml } from "./microbiome.js";
import { cycleTab, cycleVisible } from "./cycle.js";
import * as PS from "./pcsettings.js";
import * as H from "./healthdata.js";
import * as D from "./pcdomain.js";
import { masterclassLinkHtml } from "./parity.js";
import { buildDb, dayIntakeValues, today } from "./diary.js";
import * as O from "./pcoverview.js";
import * as SD from "./superdata.js";
import { hasWearable, heartTabHtml, wearableOf } from "./heart.js";
import { glucoseTabHtml } from "./glucose.js";
import { appointmentsHtml } from "./extras.js";
import * as W from "./wearabledata.js";
import * as GLD from "./glucosedata.js";
import * as CD from "./checklistdata.js";
import { bookSourceLink } from "./icoach.js";
import { autoAttrs, autoSaveHtml } from "./autosave.js";
import { allergiesTabHtml, allergyActions, allergyInput, initAllergies } from "./allergyview.js";
import { allergyState } from "./allergydata.js";
import { labBoardHtml } from "./weekboard.js";

let X = null; // { S, esc, header, toast, store, uuid, rerender, go, confirmTwice }

export function initHealth(ctx) {
  X = ctx;
  initAllergies(ctx);
}

const esc = (v) => X.esc(v);
const L = () => D.lab;
const LT = () => D.lifetime;
const LP = () => D.labPanels;

/** Gerätewahl „Quotienten berechnen“ wie am PC (Vorgabe aus = Eingabefeld). */
function ratioAuto() {
  try {
    return localStorage.getItem(LP().RATIO_AUTO_KEY) === "1";
  } catch {
    return false;
  }
}

function setRatioAuto(on) {
  try {
    localStorage.setItem(LP().RATIO_AUTO_KEY, on ? "1" : "0");
  } catch {
    // ohne Speicher gilt die Wahl nur bis zum Neuladen
  }
}

/** Zeilen mit berechneten Quotienten, wenn eingeschaltet (sonst unverändert). */
function ratioRows(results, analytes) {
  return ratioAuto() ? LP().applyRatios(results, analytes) : results;
}

// Reiter wie am PC (seit 1.0.334 gruppiert): Labor fasst Verlauf, Termine, Import und Parameter
// zusammen; die Kennungen der Unterreiter bleiben (Sprünge aus Suche und Longevity). Arztbericht seit
// 1.310.0 eigener Reiter (wie PC 1.0.372).
const LAB_SUBS = [
  ["trend", "Verlauf"],
  ["appointments", "Termine"],
  ["import", "Import"],
  ["analytes", "Parameter"],
];
export const HEALTH_GROUPS = [
  ["draws", "Blutabnahmen", [["draws", "Blutabnahmen"]]],
  ["lab", "Labor", LAB_SUBS],
  ["report", "Arztbericht", [["report", "Arztbericht"]]],
  ["heart", "Heart", [["heart", "Heart"]]],
  ["microbiome", "Mikrobiom", [["microbiome", "Mikrobiom"]]],
  ["glucose", "Blutzucker", [["glucose", "Blutzucker"]]],
  // Zyklus (seit 1.270.0 hier statt unter Superhuman, wie PC 1.0.334): nur bei „weiblich“ bzw. eingeschaltet
  ["cycle", "Zyklus", [["cycle", "Zyklus"]]],
  // Allergien (1.349.0, wie PC 1.0.411, Entwurf B)
  ["allergies", "Allergien", [["allergies", "Allergien"]]],
  ["lifetime", "Once in a Lifetime", [["lifetime", "Once in a Lifetime"]]],
];
/** Gruppe eines Unterreiters (unbekannt = Blutabnahmen). */
export function healthGroupOf(tab) {
  return HEALTH_GROUPS.find(([, , subs]) => subs.some(([v]) => v === tab)) ?? HEALTH_GROUPS[0];
}

/**
 * Once in a Lifetime (1.325.0, wie PC 1.0.387): unter Erfassen nur, solange ein Bereich offen ist,
 * unter Auswerten nur mit Ausgefülltem.
 */
function lifeShown(view = pageView()) {
  try {
    return LT().lifetimeTabIn(H.lifetimeOf(X.S.catalog, X.S.health), view);
  } catch {
    return true;
  }
}

/** Offene Bereiche (Erfassen) – zum Vergleich vor und nach dem Speichern. */
function openLifeSections() {
  try {
    return LT().lifetimeSectionsFor(H.lifetimeOf(X.S.catalog, X.S.health), "entry");
  } catch {
    return [];
  }
}

/** Nach dem Speichern: ausgefüllte Bereiche wandern in die Auswertung – Hinweis, wohin (sonst null). */
function lifeMovedText(before) {
  if (pageView() !== "entry") return null;
  const now = openLifeSections();
  const done = before.filter((x) => !now.includes(x));
  if (!done.length) return null;
  // Letzter offener Bereich ausgefüllt: Reiter verschwindet aus Erfassen → weiter zur Auswertung
  if (!now.length) X.S.pageView = "analysis";
  const LTm = LT();
  const name = (x) => (x === "blood" ? "Blutgruppe" : x === "blood_group" ? "Weitere Blutgruppenmerkmale" : LTm.LIFETIME_CATEGORY_LABELS[x]);
  return now.length ? `${done.map(name).join(", ")} steht jetzt unter „Auswerten“.` : "Once in a Lifetime ist vollständig – alles steht jetzt unter „Auswerten“.";
}

/** Unterreiter beim Tipp auf eine Gruppe: Labor öffnet den zuletzt gewählten (in Prime den ersten sichtbaren). */
function groupTarget(g, subs) {
  const wanted = g === "lab" && subs.some(([v]) => v === X.S.healthLabSub) ? X.S.healthLabSub : subs[0][0];
  return primeSubFor("health", subs, wanted);
}

/** Reiterleiste von Health mit Umschalter der Labor-Unterreiter. */
export function healthNav(active) {
  const group = healthGroupOf(active);
  // Erfassen | Auswerten (1.323.0, wie PC 1.0.385): nur Reiter der Ansicht (Labor-Verlauf, Arztbericht, Heart unter Auswerten)
  const inView = (v) => viewHasTab("health", v) && (v !== "lifetime" || lifeShown());
  const subs = primeSubList("health", group[2].filter(([v]) => inView(v)), active);
  const groups = HEALTH_GROUPS.map(([g, l, list]) => [g, l, list.filter(([v]) => inView(v))]).filter(
    ([g, , list]) => list.length > 0 && (g !== "cycle" || group[0] === "cycle" || cycleVisible()),
  );
  return `<nav class="tabs" aria-label="Health">${primeTabList("health", groups, group[0]).map(
    ([g, l, list]) => `<button class="tab ${g === group[0] ? "active" : ""}" data-act="health-tab" data-arg="${groupTarget(g, list)}" ${g === group[0] ? 'aria-current="page"' : ""}>${l}</button>`,
  ).join("")}</nav>${
    subs.length > 1
      ? `<div class="subtabs-row"><div class="segmented subtabs" role="radiogroup" aria-label="${group[1]}">${subs
          .map(([v, l]) => `<button type="button" role="radio" aria-checked="${v === active}" class="${v === active ? "is-active" : ""}" data-act="health-tab" data-arg="${v}">${l}</button>`)
          .join("")}</div></div>`
      : ""
  }`;
}

async function persist() {
  try {
    await X.store.set("health", X.S.health);
  } catch (e) {
    X.toast("Speichern auf dem Gerät fehlgeschlagen: " + e.message, true);
  }
}

const opts = () => ({ uuid: X.uuid, now: new Date() });

function data() {
  const S = X.S;
  const analytes = H.analytesOf(S.catalog, S.health, today());
  const draws = H.drawsOf(S.catalog, S.health);
  return { analytes, byId: new Map(analytes.map((a) => [a.id, a])), draws };
}

function drawTitle(d) {
  return [D.formatDate(d.date), d.time, d.lab].filter(Boolean).join(" · ");
}

function flagMark(flag) {
  if (flag !== "low" && flag !== "high") return "";
  return `<span class="lab-flag lab-flag--${flag}" title="${esc(L().FLAG_LABELS[flag])}">${L().FLAG_MARKS[flag]}<span class="visually-hidden"> ${esc(L().FLAG_LABELS[flag])}</span></span>`;
}

/** Auswahl der Parameter, nach Gruppe geordnet (wie analyteOptions am PC). */
function analyteOptions(analytes, value, keepId = "") {
  return L()
    .LAB_CATEGORIES.map((c) => {
      const list = analytes.filter((a) => a.category === c && (!a.archived || a.id === keepId));
      if (!list.length) return "";
      return `<optgroup label="${esc(L().LAB_CATEGORY_LABELS[c])}">${list
        .map((a) => `<option value="${esc(a.id)}" ${a.id === value ? "selected" : ""}>${esc(a.unit ? `${a.name} (${a.unit})` : a.name)}</option>`)
        .join("")}</optgroup>`;
    })
    .join("");
}

// ------------------------------------------------------------------ Hauptansicht

export function viewHealth() {
  const S = X.S;
  const nav = healthNav;
  // Reiter der anderen Ansicht → erster Reiter dieser (Erfassen: Blutabnahmen, Auswerten: Laborverlauf)
  if (!viewHasTab("health", S.healthTab ?? "draws")) S.healthTab = pageView() === "analysis" ? "trend" : "draws";
  // Once in a Lifetime (1.325.0): alles ausgefüllt → nur noch unter Auswerten; ohne Einträge nicht unter Auswerten
  if (S.healthTab === "lifetime" && !S.lifeEdit && !lifeShown()) S.healthTab = pageView() === "analysis" ? "trend" : "draws";
  // Zyklus (seit 1.270.0 unter Health, wie PC 1.0.334)
  if (S.healthTab === "cycle") {
    return `${X.header("Health", { intro: "Zyklus: Periode und Blutung, Symptome und Befinden, Fruchtbarkeitszeichen, Vorhersage mit Auffälligkeiten, Labor mit Zyklustag und deine Werte je Zyklusphase." })}<main class="wrap">
    ${nav("cycle")}
    ${cycleTab()}
  </main>`;
  }
  // Mikrobiom (1.270.0, wie PC 1.0.334): Darm-Score aus dem Ernährungstagebuch
  if (S.healthTab === "microbiome") {
    return `${X.header("Health", { intro: "Darm-Score aus deiner Ernährung: Pflanzenvielfalt, Ballaststoffe, Fermentiertes, Präbiotika und Polyphenole, dazu dein Verdauungstagebuch." })}<main class="wrap">
    ${nav("microbiome")}
    ${microbiomeTabHtml()}
  </main>`;
  }
  // Allergien (1.349.0, wie PC 1.0.411): was JSP OS meidet, Einträge, Kreuzallergien, Notfallkarte
  if (S.healthTab === "allergies") {
    return `${X.header("Health", { intro: "Allergien und Unverträglichkeiten: JSP OS warnt beim Erfassen und Scannen, passt die Mikrobiom-Vorschläge an und erstellt eine Notfallkarte." })}<main class="wrap">
    ${nav("allergies")}
    ${allergiesTabHtml()}
  </main>`;
  }
  // Termine (1.54.0, wie am PC unter Health → Labor → Termine) – nur Ansicht, angelegt wird am PC
  if (S.healthTab === "appointments" && S.catalog?.pc) {
    return `${X.header("Health")}<main class="wrap">
    ${nav("appointments")}
    <section class="card"><h3>Anstehende Termine</h3>${appointmentsHtml(buildDb())}
      <p class="card__note">Blutabnahmen, Arzt- und Labortermine vom PC. Anlegen, ändern und als erledigt markieren am PC unter Health → Labor → Termine.</p></section>
  </main>`;
  }
  // Blutzucker (1.44.0) braucht wie Heart keine Laborwerte
  if (S.healthTab === "glucose" && S.catalog?.pc) {
    return `${X.header("Health", { intro: "Blutzucker von Sensor (z. B. FreeStyle Libre, Dexcom), Scans und eigenen Messungen: Zeit im Zielbereich, Tagesverlauf mit Mahlzeiten, Tagesprofil und Nächte." })}<main class="wrap">
    ${nav("glucose")}
    ${glucoseTabHtml(S.catalog, S.glucoseView ?? {}, S.glucose)}
  </main>`;
  }
  // Heart (1.42.0) braucht keine Laborwerte
  if ((S.healthTab === "heart" || (pageView() === "analysis" && !S.catalog?.pc?.lab_analyte?.length && hasWearable(S.catalog))) && S.catalog?.pc) {
    S.healthTab = "heart";
    return `${X.header("Health", { intro: "Herzdaten deiner Uhr: Tagesverlauf, niedrigste Herzfrequenz der Nacht, HRV, Zeit in den Trainingszonen, nächtliche Erholung und Trainings der Uhr." })}<main class="wrap">
    ${nav("heart")}
    ${heartTabHtml(S.catalog, S.heartView ?? {})}
  </main>`;
  }
  if (!S.catalog?.pc?.lab_analyte?.length) {
    // Reiter bleiben sichtbar (1.270.0): Mikrobiom, Zyklus usw. gehen auch ohne Laborwerte vom PC
    return `${X.header("Health")}<main class="wrap">${nav(S.healthTab ?? "draws")}<section class="card"><p class="warn">Für die Laborwerte fehlen noch Daten: Bitte am PC (ab Version 1.0.121) einen neuen Export erstellen und hier unter Import/Export „Neue Exportdatei laden“.</p></section></main>`;
  }
  const tab = S.healthTab ?? "draws";
  const pending = H.unsentHealth(S.health);
  const d = data();
  const views = { trend: trendTab, report: reportTab, lifetime: lifetimeTab, import: importTab, analytes: analytesTab };
  const body = (views[tab] ?? drawsTab)(d);
  return `${X.header("Health", tab === "draws" ? { intro: "Laborwerte mit Referenzbereichen: Blutabnahmen erfassen oder aus CSV/Excel übernehmen, Verläufe mit Normbereich und markierten Ausreißern, Bericht für den Arzttermin und einmalig bestimmte Angaben wie Blutgruppe oder Gentests." } : {})}<main class="wrap">
    ${nav(tab)}
    ${pending ? `<p class="muted small">${pending} ${pending === 1 ? "Änderung" : "Änderungen"} in Health noch nicht am PC · <button class="linkbtn" data-go="send">An den PC senden</button></p>` : ""}
    ${body}
  </main>`;
}

/** So viele auffällige Werte stehen in der Prime-Karte, der Rest unter „Blutabnahmen“ */
const PRIME_MAX_FLAGS = 8;

/**
 * Health in Prime (1.219.0, wie PrimeHealthCard.tsx am PC 1.0.285): nächster Termin und auffällige Laborwerte
 * (je Parameter der neueste Wert außerhalb seines Bereichs, Rechnung in primeView.ts).
 */
function primeHealthHtml({ draws, byId }) {
  const t = today();
  const db = buildDb();
  const A = D.appointments;
  const next = D.primeView.nextAppointment(db.pc.appointment ?? [], t);
  const flags = D.primeView.primeLabFlags(draws, byId);
  const nextHtml = next
    ? `<p><strong>${esc(next.title)}</strong> – ${esc(D.formatDate(next.date))}${next.time ? `, ${esc(next.time)} Uhr` : ""} (${esc(A.whenText(next.date, t))})${(() => {
        const detail = A.appointmentDetail({ kind: next.kind, location: next.location ?? null, fasting: !!next.fasting });
        return detail ? `<br><span class="muted small">${esc(detail)}</span>` : "";
      })()}</p>`
    : `<p class="muted">Kein Termin geplant. Termine legst du am PC unter Health → Labor → Termine an.</p>`;
  const flagsHtml = flags.length
    ? `<ul class="plain-list prime-health__flags">${flags
        .slice(0, PRIME_MAX_FLAGS)
        .map(
          (f) => `<li><span>${esc(f.name)}</span><span class="num"><strong>${esc(L().formatLabValue(f.value, f.comparator))} ${esc(f.unit)}</strong> <span class="lab-flag lab-flag--${f.flag}" title="${esc(L().FLAG_LABELS[f.flag])}">${L().FLAG_MARKS[f.flag]} ${f.flag === "high" ? "erhöht" : "erniedrigt"}</span><br><span class="muted small">${esc(D.formatDate(f.date))}</span></span></li>`,
        )
        .join("")}</ul>${flags.length > PRIME_MAX_FLAGS ? `<p class="muted small">und ${flags.length - PRIME_MAX_FLAGS} weitere unter „Blutabnahmen“.</p>` : ""}`
    : `<p class="muted">${draws.length ? "Kein neuester Wert liegt außerhalb seines Bereichs." : "Noch keine Blutabnahme erfasst."}</p>`;
  return `<section class="card card--body"><h3>Auf einen Blick</h3>
    <div class="prime-health"><div><h4 class="lab-group__title">Nächster Termin</h4>${nextHtml}</div>
      <div><h4 class="lab-group__title">Auffällige Laborwerte</h4>${flagsHtml}</div></div>
    <p class="card__note">Bereich laut Befund, sonst dein eigener Bereich des Parameters, sonst der Vorgabebereich. Eine Blutabnahme trägst du unten mit „Neue Blutabnahme“ ein.</p>
  </section>`;
}

function drawsTab({ draws, byId }) {
  const S = X.S;
  const selected = draws.find((x) => x.id === S.healthDraw) ?? draws[0] ?? null;
  const list = draws.length
    ? `<ul class="lab-list">${draws
        .map((x) => {
          const s = L().summarizeDraw(x, byId);
          const out = s.low + s.high;
          return `<li><button class="lab-list__item ${x.id === selected?.id ? "is-selected" : ""}" data-act="lab-select" data-arg="${esc(x.id)}">
            <span><strong>${esc(D.formatDate(x.date))}</strong>${x.time ? ` <span class="muted small">${esc(x.time)}</span>` : ""}${x.lab ? `<br><span class="muted small">${esc(x.lab)}</span>` : ""}</span>
            <span class="lab-list__nums"><span>${s.total ? `${s.total} ${s.total === 1 ? "Wert" : "Werte"}` : "Werte offen"}</span>${!s.total ? "" : out ? `<strong class="lab-flag lab-flag--high">${out} außerhalb</strong>` : `<span class="muted small">alle im Bereich${s.withoutRange ? ` · ${s.withoutRange} ohne Bereich` : ""}</span>`}</span>
          </button></li>`;
        })
        .join("")}</ul>`
    : `<p class="muted">Noch keine Laborwerte. Trage eine Blutabnahme ein – Referenzbereiche übernimmst du aus dem Befund.</p>`;
  return `${isPrime() ? primeHealthHtml({ draws, byId }) : ""}<section class="card">
      <div class="wo-head"><h3>Blutabnahmen</h3></div>
      <button class="btn primary block lab-new" data-act="lab-new">+ Neue Blutabnahme</button>
      ${reportPick("Befund einlesen (PDF)", "", "block lab-report-open")}
      ${X.S.labReport?.error ? `<p class="field-error" role="alert">${esc(X.S.labReport.error)}</p>` : ""}
      ${(() => {
        // Werte nach 14 Tagen noch nicht da (1.377.0, wie PC 1.0.461)
        const pend = L().pendingLabDraws(draws, today());
        return pend.length ? `<p class="lab-pending-notice" data-open="lab-pending"><strong>Laborwerte fehlen noch:</strong> ${pend.map((p) => `<button class="linkbtn" data-act="lab-select" data-arg="${esc(p.id)}">Blutabnahme vom ${esc(D.formatDate(p.date))}${p.lab ? ` (${esc(p.lab)})` : ""}</button> seit ${p.days} Tagen`).join(", ")}</p>` : "";
      })()}
      ${list}
    </section>
    ${selected ? drawDetails(selected, byId) : ""}`;
}

// ------------------------------------------------------------------ Laborbefund (PDF) einlesen (1.397.0)

/** Dateiwahl; `drawId`: Blutabnahme, aus der sie geöffnet wurde (Ziel, wenn das Datum nicht passt) */
const reportPick = (label, drawId = "", cls = "") =>
  `<label class="btn ${cls}" data-autosave-skip>${esc(label)}<input type="file" data-health="report-file" data-arg="${esc(drawId)}" accept=".pdf,application/pdf" hidden></label>`;

async function readReportFile(file, drawId) {
  const S = X.S;
  // aus dem Formular (1.397.1): eingetragen wird in den offenen Entwurf
  const edit = drawId === "edit" && Boolean(S.labEdit);
  S.labReport = null;
  try {
    const { analytes, draws } = data();
    const text = await D.pdfToText(new Uint8Array(await file.arrayBuffer()), D.browserInflateRaw);
    const report = D.labReportPdf.readLabReport(text, analytes);
    if (!report.rows.length) {
      throw new Error("In dieser PDF-Datei wurden keine Laborwerte erkannt. Eingescannte Befunde (Bilder) lassen sich nicht lesen – dann die Werte bitte von Hand eintragen.");
    }
    const target = D.labReportPdf.matchReportDraw(report, draws)?.id ?? (drawId || (draws.length ? "" : "new"));
    S.labReport = { name: file.name, report, edit, target: edit ? "edit" : target, replace: false, error: null };
    X.go("lab-report");
  } catch (e) {
    S.labReport = { error: e.message };
    if (edit) S.labEdit.message = e.message;
    X.rerender();
  }
}

/** Ziel-Formular und Ergebnis zum gewählten Ziel */
function reportPlan() {
  const st = X.S.labReport;
  const { analytes, draws } = data();
  const draw = draws.find((x) => x.id === st.target) ?? null;
  const ed = st.edit ? X.S.labEdit?.draft ?? null : null;
  // Neue Blutabnahme: das Datum kommt aus dem Befund
  const draft = ed ? (ed.id ? ed : { ...ed, date: st.report.date ?? ed.date }) : draw ? L().drawToDraft(draw, analytes) : st.target === "new" ? L().emptyDrawDraft(st.report.date ?? today()) : null;
  return { analytes, draws, draw, draft, result: draft ? D.labReportPdf.applyLabReport(draft, st.report, { replace: st.replace }) : null };
}

export function viewLabReport() {
  const st = X.S.labReport;
  if (!st?.report) return viewHealth();
  const R = D.labReportPdf;
  const { analytes, draws, draw, draft, result } = reportPlan();
  const rep = st.report;
  const names = new Map(analytes.map((a) => [a.id, a.name]));
  const absent = R.absentInReport(draft, rep).map((id) => names.get(id) ?? "");
  let different = false;
  const rows = rep.rows
    .map((r) => {
      const { state, current } = R.reportRowState(draft, r);
      if (state === "different") different = true;
      const what =
        state === "missing" ? `${r.missing} – bleibt leer`
        : state === "same" ? "schon eingetragen"
        : state === "different" ? (st.replace ? `ersetzt ${current}` : `bleibt bei ${current}`)
        : "wird eingetragen";
      const range = L().formatRange({ low: r.refLow, high: r.refHigh });
      const sub = [
        r.name.toLowerCase() !== r.analyte.name.toLowerCase() ? `im Befund „${r.name}“` : "",
        r.original ? `laut Befund ${r.original}` : "",
        range ? `Referenz ${range}` : "",
        r.value !== null && r.analyte.unit && r.unit !== r.analyte.unit ? `sonst ${r.analyte.unit} – nicht umgerechnet` : "",
      ].filter(Boolean).join(" · ");
      return `<li><span><strong>${esc(r.analyte.name)}</strong>${sub ? `<br><span class="muted small">${esc(sub)}</span>` : ""}${r.note ? `<br><span class="muted small">${esc(r.note)}</span>` : ""}<br><span class="small lab-report__what">${esc(what)}</span></span>
        <span class="tnum">${r.value === null ? "–" : `${esc(L().formatLabValue(r.value, r.comparator))} ${esc(r.unit)}`}</span></li>`;
    })
    .join("");
  const n = result?.written ?? 0;
  const option = (v, label) => `<option value="${esc(v)}" ${st.target === v ? "selected" : ""}>${esc(label)}</option>`;
  return `${X.header("Befund einlesen", { back: st.edit ? "lab-edit" : "health" })}<main class="wrap">
    <section class="card lab-report">
      <h3>Werte im Befund</h3>
      <p class="muted small lab-report__file">${esc(st.name)}</p>
      <p class="muted small">${esc([
        rep.date ? `Abnahme laut Befund: ${D.formatDate(rep.date)}${rep.time ? `, ${rep.time}` : ""}` : "Im Befund wurde kein Abnahmedatum erkannt.",
        rep.resultDate ? `Befund vom ${D.formatDate(rep.resultDate)}` : "",
        rep.capillary ? "Kapillarblut" : "",
      ].filter(Boolean).join(" · "))}</p>
      ${st.edit ? "" : `<div class="field"><label for="lab-report-draw">Eintragen bei</label><select id="lab-report-draw" data-health="report-draw">
        ${option("", "Blutabnahme wählen …")}
        ${draws.map((x) => option(x.id, [`Blutabnahme ${D.formatDate(x.date)}`, x.time, x.lab].filter(Boolean).join(" · "))).join("")}
        ${option("new", `Neue Blutabnahme${rep.date ? ` am ${D.formatDate(rep.date)}` : ""}`)}
      </select></div>`}
      ${(st.edit || draw) && draft && rep.date && draft.date !== rep.date ? `<p class="field-error" role="alert">Das Abnahmedatum im Befund (${esc(D.formatDate(rep.date))}) passt nicht zu dieser Blutabnahme (${esc(D.formatDate(draft.date))}).</p>` : ""}
      <ul class="lab-results">${rows}</ul>
      ${absent.length ? `<p class="muted small">Erwartet, aber nicht im Befund: ${esc(absent.join(", "))}.</p>` : ""}
      ${rep.unknown.length ? `<p class="muted small">Nicht zugeordnet (bitte von Hand eintragen): ${esc(rep.unknown.join(" · "))}</p>` : ""}
      ${different ? `<label class="lab-ratio-auto"><input type="checkbox" data-health="report-replace" ${st.replace ? "checked" : ""}> Vorhandene andere Werte durch den Befund ersetzen</label>` : ""}
      ${st.error ? `<p class="field-error" role="alert">${esc(st.error)}</p>` : ""}
      <button class="btn primary block" data-act="lab-report-apply" ${n ? "" : "disabled"}>${!result ? "Blutabnahme wählen" : n ? `${n} ${n === 1 ? "Wert" : "Werte"} eintragen` : "Nichts Neues einzutragen"}</button>
      <p class="muted small card__note">Geprüft mit dem Befund der Doctrinus-Testsets; bei anderen Laboren die Vorschau genau vergleichen. Positiv/negativ-Befunde werden nicht gelesen. Die Datei bleibt auf diesem Gerät und wird nicht gespeichert.</p>
    </section>
  </main>`;
}

/** Umstände der Abnahme (1.408.0, wie PC 1.0.516): Training, Krankheit, Gewicht, Bilanz und Schlaf davor aus den vorhandenen Einträgen. */
function circumstancesHtml(draw) {
  const C = D.labCircumstances;
  const { from, to } = C.circumstancesRange(draw.date);
  const c = C.labCircumstances(draw, { ...O.insightsFor(buildDb(), from, to), dayStatus: CD.dayStatusOf(X.S.catalog, X.S.checklists ?? CD.emptyChecklistLocal(), from, to) });
  return `<div class="lab-circ"><h4 class="lab-group__title">Umstände der Abnahme</h4>
    <dl class="lab-circ__list">${c.rows.map((r) => `<div><dt>${esc(r.label)}</dt><dd><strong>${esc(r.value)}</strong>${r.note ? `<span class="muted small">${esc(r.note)}</span>` : ""}</dd></div>`).join("")}</dl>
    ${c.hints.map((h) => `<p class="lab-circ__hint small"><strong>${esc(h.analytes.join(", "))}:</strong> ${esc(h.text)}</p>`).join("")}
    <details class="lab-circ__more"><summary>Rechenweg und Fundstelle</summary><p class="muted small">${esc(C.LAB_CIRC_METHOD)}</p>
      ${C.LAB_CIRC_SOURCES.map((s) => bookSourceLink(s, `${esc(D.connections.CONN_BOOK_LABELS[s.book])}: „${esc(s.title)}“`)).join("")}</details></div>`;
}

function drawDetails(draw, byId) {
  const groups = L()
    .LAB_CATEGORIES.map((c) => ({ c, results: draw.results.filter((r) => r.category === c) }))
    .filter((g) => g.results.length);
  return `<section class="card lab-draw">
    <div class="wo-head"><h3>Blutabnahme ${esc(drawTitle(draw))}</h3>
      ${draw.fasting === null ? "" : `<span class="tag">${draw.fasting ? "nüchtern" : "nicht nüchtern"}</span>`}</div>
    ${draw.notes ? `<p class="muted small">${esc(draw.notes)}</p>` : ""}
    ${draw.sentDate || draw.resultDate ? `<p class="muted small">${esc([draw.sentDate ? `Versand ans Labor ${D.formatDate(draw.sentDate)}` : "", draw.resultDate ? `Befund erhalten ${D.formatDate(draw.resultDate)}` : ""].filter(Boolean).join(" · "))}</p>` : ""}
    ${!draw.results.length ? `<div class="lab-pending"><p>Noch keine Werte eingetragen${draw.expected?.length ? ` – erwartet: ${esc(draw.expected.map((id) => byId.get(id)?.name).filter(Boolean).join(", "))}` : ""}.</p></div>` : ""}
    ${groups
      .map(
        (g) => `<h4 class="lab-group__title">${esc(L().LAB_CATEGORY_LABELS[g.c])}</h4>
      <ul class="lab-values">${g.results
        .map((r) => {
          const range = L().rangeFor(r, byId.get(r.analyteId));
          const flag = L().flagOf(r.value, r.comparator, range);
          const rangeText = LP().formatLabRange(range, r.unit);
          return `<li class="${flag === "low" || flag === "high" ? "is-flagged" : ""}">
            <button class="lab-values__row" data-act="lab-trend" data-arg="${esc(r.analyteId)}" aria-label="Verlauf ${esc(r.analyteName)}">
              <span class="lab-values__name">${esc(r.analyteName)}${r.notes ? `<span class="muted small"> · ${esc(r.notes)}</span>` : ""}</span>
              <span class="lab-values__val"><strong>${esc(LP().labValueText(r.value, r.comparator, r.unit))}</strong> ${flagMark(flag)} <span class="muted small">${esc(LP().labUnitText(r.unit))}</span></span>
              <span class="lab-values__ref muted small">${rangeText ? `Ref. ${esc(rangeText)}` : "ohne Bereich"}</span>
            </button>${masterclassLinkHtml(r.analyteName)}</li>`;
        })
        .join("")}</ul>`,
      )
      .join("")}
    ${(() => {
      // erwartete Parameter ohne Wert, z. B. „nicht messbar“ im Befund (1.397.0)
      const open = (draw.expected ?? []).filter((id) => !draw.results.some((r) => r.analyteId === id)).map((id) => byId.get(id)?.name).filter(Boolean);
      return draw.results.length && open.length ? `<p class="muted small">Noch ohne Wert: ${esc(open.join(", "))}</p>` : "";
    })()}
    ${circumstancesHtml(draw)}
    <div class="row-actions lab-draw__actions">
      <button class="btn" data-act="lab-edit" data-arg="${esc(draw.id)}">Bearbeiten</button>
      ${reportPick("Befund (PDF)", draw.id)}
      <button class="btn danger" data-act="lab-delete" data-arg="${esc(draw.id)}">Löschen</button>
    </div>
    <p class="muted small card-info">↑/↓ = über bzw. unter dem Referenzbereich laut Befund (sonst dem eigenen Bereich des Parameters bzw. dem Vorgabebereich nach ${esc(D.REFERENCE_SOURCE)}). Keine Bewertung – die Einordnung bleibt ärztliche Aufgabe. Tippen auf einen Wert zeigt den Verlauf.</p>
  </section>`;
}

// ------------------------------------------------------------------ Verlauf

function labChart(points, range, label) {
  const W = 340;
  const Hh = 170;
  const Lf = 44;
  const R = 10;
  const T = 10;
  const B = 22;
  const vals = points.map((p) => p.value);
  if (range?.low !== null && range?.low !== undefined) vals.push(range.low);
  if (range?.high !== null && range?.high !== undefined) vals.push(range.high);
  let lo = Math.min(...vals);
  let hi = Math.max(...vals);
  if (hi === lo) {
    lo -= 1;
    hi += 1;
  }
  const pad = (hi - lo) * 0.12;
  lo -= pad;
  hi += pad;
  const t = (p) => Date.parse(`${p.date}T${p.time ?? "12:00"}:00Z`);
  const t0 = t(points[0]);
  const t1 = t(points[points.length - 1]);
  const x = (p) => Lf + (t1 === t0 ? (W - Lf - R) / 2 : ((t(p) - t0) / (t1 - t0)) * (W - Lf - R));
  const y = (v) => T + (1 - (v - lo) / (hi - lo)) * (Hh - T - B);
  const band = range && (range.low !== null || range.high !== null)
    ? (() => {
        const top = y(range.high ?? hi);
        const bottom = y(range.low ?? lo);
        return `<rect x="${Lf}" y="${top.toFixed(1)}" width="${W - Lf - R}" height="${Math.max(0, bottom - top).toFixed(1)}" class="lab-band"/>`;
      })()
    : "";
  const ticks = [hi - pad, (hi + lo) / 2, lo + pad];
  const fmt = (v) => L().formatLabNumber(Math.round(v * 100) / 100);
  return `<svg class="pc-chart lab-chart" viewBox="0 0 ${W} ${Hh}" role="img" aria-label="${esc(label)}">
    ${band}
    ${ticks.map((v) => `<line x1="${Lf}" x2="${W - R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" class="grid"/><text x="${Lf - 4}" y="${(y(v) + 3).toFixed(1)}" text-anchor="end">${esc(fmt(v))}</text>`).join("")}
    <polyline points="${points.map((p) => `${x(p).toFixed(1)},${y(p.value).toFixed(1)}`).join(" ")}" fill="none" stroke="var(--blue)" stroke-width="2" stroke-linejoin="round"/>
    ${points
      .map((p) => {
        const out = p.flag === "low" || p.flag === "high";
        return `<circle cx="${x(p).toFixed(1)}" cy="${y(p.value).toFixed(1)}" r="${out ? 4 : 3}" class="${out ? "lab-dot--out" : "lab-dot"}"><title>${esc(D.formatDate(p.date))}: ${esc(L().formatLabValue(p.value, p.comparator))}</title></circle>`;
      })
      .join("")}
    <text x="${Lf}" y="${Hh - 6}" text-anchor="start">${esc(D.formatDate(points[0].date))}</text>
    <text x="${W - R}" y="${Hh - 6}" text-anchor="end">${esc(D.formatDate(points[points.length - 1].date))}</text>
  </svg>`;
}

/** Auswerten → Verlauf im Wochenblick-Aufbau (1.417.0, wie `LabBoard.tsx` am PC 1.0.526) */
function trendTab({ analytes, draws }) {
  return (
    labBoardHtml({ analytes, draws }, { open: X.S.healthTrend || null, trendHtml: () => trendCard({ analytes, draws }), intakeHtml: () => labIntakeHtml(draws) }) ||
    trendCard({ analytes, draws })
  );
}

/** Verlauf eines Parameters */
function trendCard({ analytes, draws }) {
  const S = X.S;
  const used = new Set(draws.flatMap((d) => d.results.map((r) => r.analyteId)));
  const withValues = analytes.filter((a) => used.has(a.id));
  const analyte = withValues.find((a) => a.id === S.healthTrend) ?? withValues[0] ?? null;
  if (!analyte) return `<section class="card"><h3>Noch kein Verlauf</h3><p class="muted">Sobald Laborwerte gespeichert sind, siehst du hier den Verlauf je Parameter.</p></section>`;
  const points = L().seriesFor(draws, analyte);
  const unit = L().mainUnit(points);
  const inUnit = points.filter((p) => p.unit === unit);
  const otherUnits = points.length - inUnit.length;
  const range = L().commonRange(inUnit);
  const outside = inUnit.filter((p) => p.flag === "low" || p.flag === "high").length;
  return `<section class="card lab-trend">
    <label class="field"><span class="muted small">Parameter</span><select data-health="trend">${analyteOptions(withValues, analyte.id, analyte.id)}</select></label>
    <div class="wo-head"><h3>Verlauf ${esc(analyte.name)}</h3>${masterclassLinkHtml(analyte.name, { withText: true })}</div>
    <p class="muted small">${inUnit.length} ${inUnit.length === 1 ? "Wert" : "Werte"}${unit ? ` in ${esc(unit)}` : ""}${range ? ` · Referenzbereich ${esc(LP().formatLabRange(range, unit))}` : " · Bereich wechselt bzw. fehlt – je Wert in der Tabelle"}${outside ? ` · ${outside} außerhalb` : ""}</p>
    ${inUnit.length >= 2 ? labChart(inUnit, range, `Verlauf ${analyte.name}${unit ? ` in ${unit}` : ""}`) : `<p class="muted small">Ab zwei Werten erscheint hier das Diagramm.</p>`}
    <div class="table-scroll"><table class="data-table"><thead><tr><th>Datum</th><th class="tnum">Wert</th><th>Einheit</th><th>Referenz</th></tr></thead><tbody>
      ${[...points]
        .reverse()
        .map((p) => `<tr class="${p.flag === "low" || p.flag === "high" ? "is-flagged" : ""}"><td>${esc(D.formatDate(p.date))}${p.time ? ` <span class="muted small">${esc(p.time)}</span>` : ""}</td>
          <td class="tnum"><strong>${esc(LP().labValueText(p.value, p.comparator, p.unit))}</strong> ${flagMark(p.flag)}</td><td>${esc(LP().labUnitText(p.unit))}</td><td>${esc(LP().formatLabRange(p.range, p.unit) || "–")}</td></tr>`)
        .join("")}
    </tbody></table></div>
    ${otherUnits ? `<p class="muted small">${otherUnits} ${otherUnits === 1 ? "Wert hat" : "Werte haben"} eine andere Einheit und ${otherUnits === 1 ? "steht" : "stehen"} nur in der Tabelle – die App rechnet Einheiten nicht um.</p>` : ""}
    <p class="muted small card__note">Grünes Band = Referenzbereich, rote Punkte = Werte außerhalb. Beobachtung ohne Bewertung.</p>
  </section>`;
}

/** Blutwerte und Zufuhr (1.175.0, wie LabIntakeCard am PC 1.0.240): erst auf Knopfdruck berechnet.
 * Seit 1.204.0 (PC 1.0.271) als Verlauf je Blutwert über bis zu 10 Abnahmen mit Diagramm und Veränderung. */
function labIntakeHtml(draws) {
  const LN = D.labNutrition;
  if (!LN) return "";
  const dates = LN.intakeDatesFor(draws);
  let body;
  if (!dates.length) body = `<p class="muted card__note">Für Vitamin D, B12, Folsäure, Ferritin, Eisen, Zink, Magnesium, Natrium, Kalium, Calcium und Omega-3-Index ist noch kein Blutwert gespeichert.</p>`;
  else if (!X.S.labIntake) body = `<button class="btn" data-act="lab-intake">Zufuhr der ${LN.LAB_INTAKE_DAYS} Tage vor den Abnahmen berechnen</button>`;
  else body = `<div class="lab-course-list">${LN.labIntakeCourse(X.S.labIntake).map((c) => labCourseHtml(c, LN.LAB_INTAKE_DAYS)).join("")}</div>`;
  return `<section class="card"><h3>Blutwerte und Zufuhr</h3>${body}
    <p class="muted small card__note">Zufuhr aus Lebensmitteln mit BLS-Bezug, Supplements und Fasttracking; gezählt werden nur Tage mit erfasster Ernährung. Lebensmittel ohne Angabe fehlen – die tatsächliche Zufuhr kann höher sein. Verlauf über bis zu 10 Abnahmen; die Sonne (Vitamin D) ist nicht erfasst. Werte nebeneinander, keine Deutung – ein Zusammenhang ist damit nicht belegt.</p></section>`;
}

function labCourseHtml(c, days) {
  const F = (v) => D.formatNumber(v, v < 10 ? 1 : 0);
  const S = (v) => D.formatSigned(v, Math.abs(v) < 10 ? 1 : 0);
  const sameUnit = c.points.every((p) => p.unit === c.unit);
  const intakePts = c.points.filter((p) => p.intakeMean !== null).map((p) => ({ date: p.date, value: p.intakeMean }));
  const charts = c.points.length > 1 && sameUnit
    ? `<p class="muted small">${esc(c.analyteName)} (${esc(c.unit)})</p>${labChart(c.points, null, `${c.analyteName} je Abnahme`)}${intakePts.length > 1 && intakePts.some((p) => p.value > 0) ? `<p class="muted small">Ø Zufuhr ${esc(c.link.nutrientLabel)} (${esc(c.link.unit)}/Tag in den ${days} Tagen davor)</p>${labChart(intakePts, null, `Ø Zufuhr ${c.link.nutrientLabel} je Abnahme`)}` : ""}`
    : "";
  const first = c.points[0];
  const parts = [];
  if (c.valueChange !== null) parts.push(`Blutwert <strong>${esc(S(c.valueChange))} ${esc(c.unit)}</strong>`);
  if (c.intakeChange !== null) parts.push(`Ø Zufuhr <strong>${esc(S(c.intakeChange))} ${esc(c.link.unit)}/Tag</strong>`);
  const changeLine = parts.length && first ? `<p class="lab-course__change">Seit ${esc(D.formatDate(first.date))}: ${parts.join(" · ")}</p>` : "";
  const rows = [...c.points].reverse()
    .map((r) => `<tr><td>${esc(D.formatDate(r.date))}</td><td class="tnum"><strong>${esc(L().formatLabValue(r.value, r.comparator))} ${esc(r.unit)}</strong><span class="sub">Ø Zufuhr ${r.intakeMean === null ? "–" : `${F(r.intakeMean)} ${esc(r.link.unit)}`} · ${r.days === 0 ? "keine Tage mit Ernährung" : `${r.days} von ${days} Tagen erfasst`}</span></td></tr>`)
    .join("");
  return `<details class="lab-course" open><summary class="lab-course__head"><strong>${esc(c.analyteName)}</strong> <span class="muted small">${c.points.length} ${c.points.length === 1 ? "Abnahme" : "Abnahmen"} · Zufuhr ${esc(c.link.nutrientLabel)}</span></summary>
    ${c.link.note ? `<p class="muted small">${esc(c.link.note)}</p>` : ""}
    ${charts}${changeLine}
    <table class="data-table lab-course__table"><thead><tr><th>Abnahme</th><th class="tnum">Wert · Ø Zufuhr je Tag</th></tr></thead><tbody>${rows}</tbody></table></details>`;
}

// ------------------------------------------------------------------ Once in a Lifetime

function bloodSelect(name, label, choices, value) {
  return `<label class="field"><span class="muted small">${esc(label)}</span><select data-health="blood" data-name="${esc(name)}">
    <option value="">–</option>
    ${choices.map((c) => `<option value="${esc(c)}" ${c === value ? "selected" : ""}>${esc(c)}</option>`).join("")}
    ${value && !choices.includes(value) ? `<option value="${esc(value)}" selected>${esc(value)}</option>` : ""}
  </select></label>`;
}

function lifeForm(draft, errors) {
  const e = errors ?? {};
  const sugg = LT().LIFETIME_SUGGESTIONS[draft.category] ?? [];
  const f = (k, label, type = "text", extra = "") =>
    `<div class="field ${e[k] ? "has-error" : ""}"><label for="lt-${k}">${esc(label)}</label><input id="lt-${k}" type="${type}" data-life="${k}" value="${esc(draft[k])}" ${extra} autocomplete="off">${e[k] ? `<p class="field-error">${esc(e[k])}</p>` : ""}</div>`;
  return `<div class="lifetime-form" ${autoAttrs("life", draft.id ? "edit" : "new")}>
    <h4>${draft.id ? `„${esc(draft.name)}“ bearbeiten` : "Neuer Eintrag"}</h4>
    ${f("name", "Bezeichnung", "text", `list="lt-sugg" maxlength="80" required`)}
    <datalist id="lt-sugg">${sugg.map((s) => `<option value="${esc(s)}">`).join("")}</datalist>
    <div class="field ${e.value ? "has-error" : ""}"><label for="lt-value">Befund</label><textarea id="lt-value" data-life="value" rows="2" maxlength="500" required>${esc(draft.value)}</textarea>${e.value ? `<p class="field-error">${esc(e.value)}</p>` : ""}</div>
    ${f("date", "Datum (optional)", "date")}
    ${f("source", "Labor / Praxis (optional)", "text", `maxlength="120"`)}
    <div class="field"><label for="lt-notes">Notiz (optional)</label><textarea id="lt-notes" data-life="notes" rows="2" maxlength="2000">${esc(draft.notes)}</textarea>${e.notes ? `<p class="field-error">${esc(e.notes)}</p>` : ""}</div>
    ${autoSaveHtml("life-save", { mode: draft.id ? "edit" : "new" })}
    <div class="row-actions"><button class="btn" data-act="life-cancel">${draft.id ? "Fertig" : "Abbrechen"}</button></div>
  </div>`;
}

function lifetimeTab({ draws }) {
  const S = X.S;
  const records = H.lifetimeOf(S.catalog, S.health);
  const LTm = LT();
  const summary = LTm.bloodGroupSummary(records);
  const val = (name) => LTm.findRecord(records, "blood_group", name)?.value ?? "";
  const lpa = LTm.latestLpa(draws);
  const editing = S.lifeEdit;
  // Erfassen: offene Bereiche, Auswerten: ausgefüllte (1.325.0, wie PC 1.0.387); ein gerade bearbeiteter bleibt
  const view = pageView();
  const sections = LTm.lifetimeSectionsFor(records, view);
  const shows = (x) => sections.includes(x) || (x !== "blood" && editing?.draft.category === x);
  const groups = LTm.LIFETIME_CATEGORIES.filter(shows).map((c) => {
    const list = LTm.sectionRecords(records, c);
    const open = editing?.draft.category === c;
    return `<section class="card lifetime-group">
      <div class="wo-head"><h3>${esc(c === "blood_group" ? "Weitere Blutgruppenmerkmale" : LTm.LIFETIME_CATEGORY_LABELS[c])}</h3>
        ${open ? "" : `<button class="btn sm" data-act="life-new" data-arg="${c}">+ Eintrag</button>`}</div>
      <p class="muted small">${esc(LTm.LIFETIME_CATEGORY_HINTS[c])}</p>
      ${c === "lipoprotein" && lpa ? `<p class="small">Letzter Laborwert: <strong>${esc(L().formatLabValue(lpa.value, lpa.comparator))} ${esc(lpa.unit)}</strong> <span class="muted">(${esc(D.formatDate(lpa.date))}, aus den Blutabnahmen)</span></p>` : ""}
      ${list.length
        ? `<ul class="lifetime-list">${list
            .map((r) =>
              editing?.draft.id === r.id
                ? `<li>${lifeForm(editing.draft, editing.errors)}</li>`
                : `<li><div><strong>${esc(r.name)}</strong>: ${esc(r.value)}
                  <div class="muted small">${[r.date ? D.formatDate(r.date) : "", r.source ?? ""].filter(Boolean).map(esc).join(" · ")}${r.notes ? `<br>${esc(r.notes)}` : ""}</div></div>
                  <div class="row-actions"><button class="btn sm" data-act="life-edit" data-arg="${esc(r.id)}">Bearbeiten</button><button class="btn sm danger" data-act="life-delete" data-arg="${esc(r.id)}">Löschen</button></div></li>`,
            )
            .join("")}</ul>`
        : open ? "" : `<p class="muted small">Noch kein Eintrag.</p>`}
      ${open && !editing.draft.id ? lifeForm(editing.draft, editing.errors) : ""}
    </section>`;
  }).join("");
  const note = view === "entry"
    ? (sections.length ? "Hier stehen nur die Bereiche, die noch offen sind. Jeder ausgefüllte Bereich steht unter „Auswerten“." : "Alles eingetragen – deine Angaben stehen unter „Auswerten“.")
    : (sections.length ? "Deine ausgefüllten Bereiche. Offene Bereiche trägst du unter „Erfassen“ ein." : "Noch nichts eingetragen – das geht unter „Erfassen“.");
  return `<p class="muted small">${esc(note)}</p>
    ${shows("blood") ? `<section class="card">
      <h3>Blutgruppe ${summary ? `<span class="tag">${esc(summary)}</span>` : ""}</h3>
      <div class="blood-grid">
        ${bloodSelect(LTm.AB0_NAME, "Blutgruppe (AB0)", LTm.AB0_OPTIONS, val(LTm.AB0_NAME))}
        ${bloodSelect(LTm.RHESUS_NAME, "Rhesusfaktor", LTm.RHESUS_OPTIONS, val(LTm.RHESUS_NAME))}
        ${bloodSelect(LTm.KELL_NAME, "Kell-System", LTm.KELL_OPTIONS, val(LTm.KELL_NAME))}
      </div>
      <p class="muted small">${esc(LTm.KELL_HINT)}</p>
    </section>` : ""}
    ${groups}
    <p class="muted small card__note">Angaben, die man meist nur einmal im Leben bestimmt. Die App bewertet nichts.</p>`;
}

// ------------------------------------------------------------------ Blutabnahme erfassen

export function viewLabEdit() {
  const S = X.S;
  const ed = S.labEdit;
  if (!ed) return viewHealth();
  const { analytes } = data();
  const d = ed.draft;
  const e = ed.errors ?? {};
  const field = (k, label, type = "text", extra = "") =>
    `<div class="field ${e[k] ? "has-error" : ""}"><label for="lab-${k}">${esc(label)}</label><input id="lab-${k}" type="${type}" data-lab="${k}" value="${esc(d[k])}" ${extra} autocomplete="off">${e[k] ? `<p class="field-error">${esc(e[k])}</p>` : ""}</div>`;
  const byId = new Map(analytes.map((a) => [a.id, a]));
  const auto = ratioAuto();
  const hasRatio = d.results.some((r) => LP().ratioDefFor(byId.get(r.analyteId)));
  const shown = hasRatio ? ratioRows(d.results, analytes) : d.results;
  const sex = H.personOf(S.catalog, today()).sex;
  const rowHtml = (r) => {
      const k = `results.${r.key}`;
      const err = (f) => (e[`${k}.${f}`] ? `<p class="field-error">${esc(e[`${k}.${f}`])}</p>` : "");
      const inp = (f, label, extra = "") =>
        `<div class="field ${e[`${k}.${f}`] ? "has-error" : ""}"><label>${esc(label)}</label><input type="text" id="labr-${esc(r.key)}-${f}" data-labr="${esc(r.key)}" data-f="${f}" value="${esc(r[f])}" ${extra} autocomplete="off">${err(f)}</div>`;
      const a = byId.get(r.analyteId);
      const computed = auto && !!LP().ratioDefFor(a);
      // qualitative Befunde (STI, HPV) als Auswahl negativ/positiv wie am PC
      const valueField = LP().isQualitativeUnit(r.unit || a?.unit)
        ? `<div class="field ${e[`${k}.value`] ? "has-error" : ""}"><label>Befund</label><select id="labr-${esc(r.key)}-value" data-labr="${esc(r.key)}" data-f="value">${[["", "–"], ["0", "negativ"], ["1", "positiv"]].map(([v, l]) => `<option value="${v}" ${String(r.value) === v ? "selected" : ""}>${l}</option>`).join("")}</select>${err("value")}</div>`
        : computed
          ? inp("value", "Wert (berechnet)", `disabled placeholder="aus den Hormonwerten"`)
          : inp("value", "Wert", `inputmode="decimal" placeholder="6,2 oder < 0,5"`);
      // Kompakt untereinander (1.377.0, wie PC 1.0.461): Parameter, Wert und Entfernen in einer Zeile,
      // Einheit und Referenz klein darunter; Beschriftungen nur für Vorleser
      return `<div class="lab-row lab-row--compact">
        <div class="lab-row__main">
          <div class="field ${e[`${k}.analyteId`] ? "has-error" : ""}"><label>Parameter</label><select data-labr="${esc(r.key)}" data-f="analyteId"><option value="">Parameter wählen …</option>${analyteOptions(analytes, r.analyteId, r.analyteId)}</select>${err("analyteId")}</div>
          ${valueField}
          <button class="btn sm lab-row__remove" data-act="lab-row-remove" data-autosave-click data-arg="${esc(r.key)}" aria-label="Wert entfernen" title="Wert entfernen">×</button>
        </div>
        <div class="lab-row__sub">
          ${inp("unit", "Einheit", `maxlength="20" placeholder="Einheit"`)}
          ${inp("refLow", "Referenz von", `inputmode="decimal" placeholder="Ref. von"`)}
          ${inp("refHigh", "bis", `inputmode="decimal" placeholder="bis"`)}
        </div>
      </div>`;
  };
  // Teilüberschrift je Testset bzw. Gruppe (1.377.2, wie PC 1.0.463)
  const rows = LP()
    .groupedRows(shown)
    .map((g) => `${g.title ? `<h4 class="lab-rows__title">${esc(g.title)}</h4>` : ""}${g.rows.map(rowHtml).join("")}`)
    .join("");
  return `${X.header(d.id ? "Blutabnahme bearbeiten" : "Neue Blutabnahme", { back: "health" })}<main class="wrap" ${autoAttrs("lab", d.id ? "edit" : "new")}>
    <section class="card">
      <div class="lab-row__grid">
        ${field("date", "Datum", "date", "required")}
        ${field("time", "Uhrzeit (optional)", "time")}
      </div>
      ${field("lab", "Labor / Praxis (optional)", "text", `maxlength="80"`)}
      <div class="lab-row__grid">
        ${field("sentDate", "Versand ans Labor", "date")}
        ${field("resultDate", "Befund erhalten", "date")}
      </div>
      <div class="field"><label for="lab-fasting">Nüchtern</label><select id="lab-fasting" data-lab="fasting">
        ${[["", "keine Angabe"], ["yes", "ja"], ["no", "nein"]].map(([v, l]) => `<option value="${v}" ${d.fasting === v ? "selected" : ""}>${l}</option>`).join("")}
      </select></div>
    </section>
    <section class="card">
      <h3>Werte</h3>
      ${reportPick("Befund einlesen (PDF)", "edit", "block lab-report-edit")}
      <p class="muted small card__note">Den Referenzbereich so eintragen, wie er im Befund steht (leer = eigener bzw. Vorgabebereich des Parameters). Wo hinterlegt, ist er nach Geschlecht und Alter laut Profil vorbelegt – mit dem Befund abgleichen. Werte unter bzw. über der Messgrenze mit „&lt;“ bzw. „&gt;“ (z. B. „&lt; 0,5“).</p>
      ${hasRatio ? `<label class="lab-ratio-auto"><input type="checkbox" data-lab="ratios" ${auto ? "checked" : ""}> Quotienten aus den Werten berechnen</label>
      <p class="muted small">Aus: Quotient so eintragen, wie er im Befund steht. Ein: die App rechnet Testosteron, Estradiol und Progesteron in pg/ml um und teilt; Labore rechnen teils in anderen Einheiten.</p>` : ""}
      ${rows}
      <div class="row-actions lab-add-actions">
        <button class="btn" data-act="lab-row-add" data-autosave-click>+ Wert hinzufügen</button>
        <label class="field"><span class="muted small">Ganze Gruppe hinzufügen</span><select data-lab="group"><option value="">Gruppe wählen …</option>${L().LAB_CATEGORIES.map((c) => `<option value="${c}">${esc(L().LAB_CATEGORY_LABELS[c])}</option>`).join("")}</select></label>
        <label class="field"><span class="muted small">Testset hinzufügen</span><select data-lab="panel"><option value="">Test wählen …</option>${LP().panelsFor(sex).map((p) => `<option value="${esc(p.id)}">${esc(LP().panelLabel(p))}</option>`).join("")}</select></label>
      </div>
      ${ed.panelNote ? `<p class="muted small card__note">${esc(ed.panelNote)}</p>` : ""}
    </section>
    <section class="card">
      <div class="field ${e.notes ? "has-error" : ""}"><label for="lab-notes">Notiz (optional)</label><textarea id="lab-notes" data-lab="notes" rows="2" maxlength="1000">${esc(d.notes)}</textarea>${e.notes ? `<p class="field-error">${esc(e.notes)}</p>` : ""}</div>
      ${ed.message ? `<p class="field-error">${esc(ed.message)}</p>` : ""}
      ${autoSaveHtml("lab-save", { mode: d.id ? "edit" : "new", note: d.id ? "Änderungen werden automatisch gespeichert; ein geleerter Wert wird entfernt." : "Wird automatisch gespeichert, sobald Datum und ein Wert eingetragen sind." })}
      <div class="row-actions"><button class="btn" data-go="health">${d.id ? "Fertig" : "Abbrechen"}</button></div>
    </section>
  </main>`;
}

// ------------------------------------------------------------------ Aktionen

async function change(fn, ok) {
  try {
    const r = fn();
    await persist();
    if (ok) X.toast(typeof ok === "function" ? ok(r) : ok);
  } catch (e) {
    X.toast(e.message, true);
  }
  X.rerender();
}

/** Berechnete Quotienten ins (gesperrte) Feld schreiben, ohne neu zu zeichnen. */
function showRatios() {
  if (!ratioAuto() || typeof document === "undefined") return;
  const S = X.S;
  for (const r of ratioRows(S.labEdit.draft.results, H.analytesOf(S.catalog, S.health, today()))) {
    const input = document.getElementById(`labr-${r.key}-value`);
    if (input && input.disabled) input.value = r.value;
  }
}

/** Testset wie am PC: alle Parameter als leere Zeilen, Labor vorbelegt, Hinweis bei fehlenden. */
function addPanel(panelId) {
  const S = X.S;
  const ed = S.labEdit;
  const p = LP().LAB_PANELS.find((x) => x.id === panelId);
  if (!p) return;
  const analytes = H.analytesOf(S.catalog, S.health, today());
  const { found, missing } = LP().panelAnalytes(p, analytes);
  const d = ed.draft;
  const present = new Set(d.results.map((r) => r.analyteId));
  const title = LP().panelLabel(p);
  const inPanel = new Set(found.map((a) => a.id));
  const fresh = found.filter((a) => !present.has(a.id)).map((a) => ({ ...L().emptyResultDraft(a), group: title }));
  d.results = [
    ...d.results
      .filter((r) => r.analyteId !== "" || String(r.value).trim() !== "")
      .map((r) => (!r.group && inPanel.has(r.analyteId) ? { ...r, group: title } : r)),
    ...fresh,
  ];
  if (!String(d.lab ?? "").trim()) d.lab = p.provider;
  ed.panelNote = [
    `${LP().panelLabel(p)}: ${fresh.length} Parameter eingefügt${found.length > fresh.length ? `, ${found.length - fresh.length} schon vorhanden` : ""}.`,
    p.note ?? "",
    missing.length ? `Nicht gefunden: ${missing.join(", ")} – am PC (ab 1.0.459) einen neuen Export erstellen und hier laden.` : "",
    "Nicht gemessene Werte einfach leer lassen.",
  ]
    .filter(Boolean)
    .join(" ");
}

function analyteById(id) {
  return H.analytesOf(X.S.catalog, X.S.health, today()).find((a) => a.id === id) ?? null;
}

// ------------------------------------------------------------------ Arztbericht

const ISO = /^\d{4}-\d{2}-\d{2}$/;

function nowLabel() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return `${p(d.getDate())}.${p(d.getMonth() + 1)}.${d.getFullYear()}, ${p(d.getHours())}:${p(d.getMinutes())} Uhr`;
}

/** Schalter „Secret Protocols“ vom PC (Einstellung `secret_protocols`). */
const secretOn = () => String(PS.effective(X.S.catalog, X.S.pcsettings, "secret_protocols")) === "1";

function reportState() {
  const S = X.S;
  if (!S.docReport) {
    const t = today();
    S.docReport = { from: D.trends.shiftDays(t, -89), to: t, withHrt: secretOn(), report: null, message: null, pdf: null };
  }
  return S.docReport;
}

function profileOf() {
  const p = X.S.catalog?.pc?.profile?.[0];
  if (!p) return null;
  return { name: p.name ?? "", birthDate: p.birth_date ?? null, birthYear: p.birth_year ?? null, sex: p.sex ?? null, heightCm: p.height_cm ?? 0 };
}

function buildReport(analytes, draws) {
  const r = reportState();
  if (!ISO.test(r.from) || !ISO.test(r.to)) throw new Error("Bitte Beginn und Ende des Zeitraums angeben.");
  if (r.from > r.to) throw new Error("Der Beginn liegt nach dem Ende.");
  const data = O.doctorReportData(buildDb(), r.from, r.to);
  const hrt = r.withHrt && secretOn() ? SD.hrtEntriesOf(X.S.catalog, X.S.super) : null;
  // Messungen der Uhr und Blutzucker (1.45.0)
  const w = wearableOf(X.S.catalog);
  const wearable = { sleep: w.sleep, recovery: w.recovery, glucose: GLD.allReadings(X.S.catalog, X.S.glucose) };
  let spiro = [];
  try {
    spiro = H.spiroOf(X.S.catalog, X.S.health);
  } catch {
    spiro = [];
  }
  const safe = (f) => {
    try {
      return f();
    } catch {
      return [];
    }
  };
  // Supplemente, Verdauung, Zyklus und einmalige Befunde (wie PC 1.0.373)
  const lifetime = safe(() => H.lifetimeOf(X.S.catalog, X.S.health));
  const gut = safe(() => H.gutOf(X.S.catalog, X.S.health));
  const cycleDays = cycleVisible() ? safe(() => SD.cycleDaysOf(X.S.catalog, X.S.super)) : [];
  return D.doctorReport.buildDoctorReport({ from: r.from, to: r.to, data, draws, analytes, hrt, profile: profileOf(), today: today(), wearable, spiro, lifetime, gut, cycleDays, allergies: allergyState() });
}

function reportTab({ analytes, draws }) {
  const r = reportState();
  const secret = secretOn();
  const rep = r.report;
  const quick = [30, 90, 180, 365].map((n) => `<button class="btn sm" data-act="doc-quick" data-arg="${n}">${n === 365 ? "12 Monate" : n === 180 ? "6 Monate" : `${n} Tage`}</button>`).join("");
  void analytes;
  void draws;
  return `<section class="card">
      <h3>Bericht für den Arzttermin</h3>
      <p class="card__note">Knapp und tabellarisch: Laborwerte mit Referenzbereich und Vorwert, Vitalwerte, Gewicht und Körper, Messungen der Uhr und Blutzucker${secret ? ", auf Wunsch Hormontherapie mit Wirkstoffspiegel" : ""}, Training und Schlaf im gewählten Zeitraum, Supplemente, Verdauung und Zyklus, dazu die letzte Spiroergometrie und deine einmaligen Befunde (Once in a Lifetime). Das PDF entsteht hier auf dem Handy und verlässt es nur, wenn du es weitergibst.</p>
      <div class="lab-row__grid">
        <div class="field"><label for="doc-from">Von</label><input id="doc-from" type="date" data-doc="from" value="${esc(r.from)}"></div>
        <div class="field"><label for="doc-to">Bis</label><input id="doc-to" type="date" data-doc="to" value="${esc(r.to)}"></div>
      </div>
      <div class="seg-grid">${quick}</div>
      ${secret ? `<label class="hrt-check__item"><input type="checkbox" data-doc="withHrt" ${r.withHrt ? "checked" : ""}><span>Hormontherapie und Wirkstoffspiegel einbeziehen</span></label>` : ""}
      <div class="row-actions"><button class="btn" data-act="doc-preview">Vorschau</button><button class="btn primary" data-act="doc-pdf">PDF erstellen</button></div>
      ${r.message ? `<p class="${r.message.tone === "error" ? "field-error" : "muted small"}">${esc(r.message.text)}</p>` : ""}
      <div id="doc-pdf-result">${r.pdf ? `<a class="btn blue block" href="${r.pdf.url}" download="${esc(r.pdf.name)}">${esc(r.pdf.name)}</a>` : ""}</div>
      <p class="card__note">Nur eigene Einträge – keine Diagnose, keine Bewertung. Der Wirkstoffspiegel ist eine Modellrechnung und als solche gekennzeichnet.</p>
    </section>
    ${
      rep
        ? `<section class="card"><h3>Vorschau ${esc(D.formatDate(rep.from))} – ${esc(D.formatDate(rep.to))}</h3>
      <ul class="plain-list small">
        <li>${rep.drawCount} ${rep.drawCount === 1 ? "Blutabnahme" : "Blutabnahmen"}, ${rep.labs.length} Laborwerte, davon ${rep.flagged.length} außerhalb des Referenzbereichs</li>
        <li>${rep.vitals.length} Vitalwerte, ${rep.body.length} Körperwerte mit Messungen im Zeitraum</li>
        ${(rep.measured?.length || rep.glucose) ? `<li>${rep.measured?.length ? `${rep.measured.length} Messungen der Uhr` : ""}${rep.measured?.length && rep.glucose ? " · " : ""}${rep.glucose ? `Blutzucker: ${rep.glucose.count} Werte, ${D.formatNumber(rep.glucose.ranges.inRange, 0)} % im Bereich 70–180 mg/dl` : ""}</li>` : ""}
        ${rep.spiro ? `<li>Spiroergometrie vom ${esc(D.formatDate(rep.spiro.date))}: VO2max ${rep.spiro.vo2maxMlKg !== null ? D.formatNumber(rep.spiro.vo2maxMlKg, 1) : "–"} ml/kg/min</li>` : ""}
        <li>Training: ${rep.training.sessions} Einheiten (${esc(D.formatNumber(rep.training.perWeek, 1))} je Woche) · Schlaf: ${rep.sleep.meanMinutes === null ? "keine Einträge" : `Ø ${esc(D.formatDuration(Math.round(rep.sleep.meanMinutes)))}`}</li>
        ${rep.supplements?.length || rep.lifetime?.length ? `<li>${rep.supplements.length} Supplemente mit Einnahmen · ${rep.lifetime.length} einmalige Befunde</li>` : ""}
        ${rep.allergies?.length ? `<li>Allergien: ${esc(rep.allergies.map((a) => `${a.label} (${a.severity})`).join(", "))}</li>` : ""}
        ${rep.gut ? `<li>Verdauung: ${rep.gut.entries} Einträge, ${rep.gut.complaintDays} ${rep.gut.complaintDays === 1 ? "Tag" : "Tage"} mit Beschwerden</li>` : ""}
        ${rep.cycle ? `<li>Zyklus: ${rep.cycle.periods} ${rep.cycle.periods === 1 ? "Periode" : "Perioden"} im Zeitraum${rep.cycle.meanCycleDays !== null ? `, Ø ${esc(D.formatNumber(rep.cycle.meanCycleDays, 1))} Tage Zykluslänge` : ""}</li>` : ""}
        ${rep.hrt ? `<li>Hormontherapie: ${rep.hrt.rows.length} ${rep.hrt.rows.length === 1 ? "Präparat" : "Präparate"} mit Gaben im Zeitraum</li>` : ""}
      </ul>
      ${
        rep.flagged.length
          ? `<h4>Außerhalb des Referenzbereichs</h4><ul class="lab-results">${rep.flagged
              .map(
                (f) => `<li class="is-flagged"><span>${esc(f.name)}<br><span class="muted small">${esc(D.formatDate(f.date))} · Referenz ${esc(L().formatRange(f.range) || "–")}</span></span>
            <span class="tnum"><strong>${esc(L().formatLabValue(f.value, f.comparator))}</strong> ${esc(f.unit)} ${flagMark(f.flag)}</span></li>`,
              )
              .join("")}</ul>`
          : ""
      }</section>`
        : ""
    }`;
}

async function makePdf() {
  const r = reportState();
  r.message = null;
  if (r.pdf) URL.revokeObjectURL(r.pdf.url);
  r.pdf = null;
  let rep;
  try {
    const d = data();
    rep = buildReport(d.analytes, d.draws);
    r.report = rep;
  } catch (e) {
    r.message = { tone: "error", text: e.message };
    X.rerender();
    return;
  }
  const name = D.doctorReportFileName(rep);
  const bytes = D.doctorReportToPdf(rep, nowLabel());
  const blob = new Blob([bytes], { type: "application/pdf" });
  const file = new File([blob], name, { type: "application/pdf" });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: name });
      r.message = { tone: "ok", text: `„${name}“ weitergegeben.` };
      X.rerender();
      return;
    } catch (e) {
      if (e.name === "AbortError") {
        r.message = { tone: "ok", text: "Abgebrochen." };
        X.rerender();
        return;
      }
    }
  }
  r.pdf = { url: URL.createObjectURL(blob), name };
  r.message = { tone: "ok", text: "Das PDF ist bereit – zum Öffnen oder Sichern antippen:" };
  X.rerender();
}

// ------------------------------------------------------------------ Import

function importState() {
  if (!X.S.labImport) X.S.labImport = { fallbackDate: today(), file: null, error: null, done: null };
  return X.S.labImport;
}

function importPreview(analytes) {
  const st = importState();
  if (!st.file) return null;
  const parsed = D.labImport.parseLabTable(st.file.rows, st.fallbackDate || null);
  const preview = D.labImport.previewRows(parsed.rows, analytes);
  return { parsed, preview };
}

function importTab({ analytes }) {
  const st = importState();
  const p = importPreview(analytes);
  const newNames = p ? [...new Set(p.preview.filter((x) => !x.analyte).map((x) => x.name))] : [];
  return `<section class="card">
      <h3>Laborwerte importieren</h3>
      <div class="field"><label>Datei (CSV oder Excel .xlsx)</label>
        <label class="btn block">Datei auswählen …<input type="file" data-health="import-file" accept=".csv,.txt,.xlsx,.xlsm,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden></label>
        <p class="muted small">${st.file ? esc(st.file.name) : "Noch keine Datei gewählt."}</p></div>
      <div class="field"><label for="imp-date">Datum, falls die Datei keins enthält</label><input id="imp-date" type="date" data-health="import-date" value="${esc(st.fallbackDate)}"></div>
      <p class="card__note">Eine Zeile je Wert mit Spalten wie „Datum“, „Parameter“, „Wert“, „Einheit“, „Referenzbereich“ (z. B. „2,5 - 8,4“ oder „&lt; 200“) – oder je Zeile eine Blutabnahme mit „Datum“ und einer Spalte je Parameter („Testosteron [ng/ml]“). Bekannte Schreibweisen (z. B. „HKT“, „Vitamin D“) werden zugeordnet. Gibt es die Blutabnahme schon, kommen die Werte dazu; vorhandene Werte desselben Parameters werden ersetzt.</p>
      ${st.error ? `<p class="field-error">${esc(st.error)}</p>` : ""}
      ${st.done ? `<p class="ok-note">${esc(st.done)}</p>` : ""}
    </section>
    ${
      p
        ? `<section class="card"><h3>Vorschau: ${esc(st.file.name)} <span class="muted small">(${p.parsed.format === "wide" ? "je Zeile eine Blutabnahme" : "je Zeile ein Wert"})</span></h3>
      ${
        p.preview.length
          ? `<ul class="lab-results">${p.preview
              .map(
                (x) => `<li><span>${esc(x.analyte ? x.analyte.name : x.name)}<br><span class="muted small">Zeile ${x.line} · ${esc(D.formatDate(x.date))}${x.time ? ` ${esc(x.time)}` : ""} · ${
                  x.analyte ? (x.analyte.name.toLowerCase() === x.name.toLowerCase() ? "vorhanden" : `aus „${esc(x.name)}“`) : "wird neu angelegt"
                }${L().formatRange({ low: x.refLow, high: x.refHigh }) ? ` · Referenz ${esc(L().formatRange({ low: x.refLow, high: x.refHigh }))}` : ""}</span>
            ${x.unitDiffers ? `<br><span class="lab-flag small">sonst ${esc(x.analyte?.unit ?? "")} – wird nicht umgerechnet</span>` : ""}</span>
            <span class="tnum">${esc(L().formatLabValue(x.value, x.comparator))} ${esc(x.unit || "")}</span></li>`,
              )
              .join("")}</ul>`
          : `<p class="muted">In der Datei wurden keine Werte gefunden.</p>`
      }
      ${
        p.parsed.skipped.length
          ? `<details><summary>${p.parsed.skipped.length} ${p.parsed.skipped.length === 1 ? "Zeile" : "Zeilen"} übersprungen</summary><ul class="plain-list small">${p.parsed.skipped
              .map((s) => `<li>Zeile ${s.line}: ${esc(s.reason)}${s.text ? ` („${esc(s.text)}“)` : ""}</li>`)
              .join("")}</ul></details>`
          : ""
      }
      ${newNames.length ? `<p class="muted small">Neu angelegt werden: ${esc(newNames.join(", "))}. Gruppe, Einheit und eigenen Bereich kannst du danach unter „Parameter“ anpassen.</p>` : ""}
      <div class="row-actions"><button class="btn primary" data-act="imp-apply" ${p.preview.length ? "" : "disabled"}>${p.preview.length} ${p.preview.length === 1 ? "Wert" : "Werte"} übernehmen</button><button class="btn" data-act="imp-discard">Verwerfen</button></div>
    </section>`
        : ""
    }`;
}

async function readImportFile(f) {
  const st = importState();
  st.error = null;
  st.done = null;
  st.file = null;
  try {
    const name = f.name.toLowerCase();
    let rows;
    if (name.endsWith(".xlsx") || name.endsWith(".xlsm")) {
      rows = (await D.readXlsx(new Uint8Array(await f.arrayBuffer()), D.browserInflateRaw)).rows;
    } else if (name.endsWith(".csv") || name.endsWith(".txt")) {
      rows = D.parseCsv(await f.text());
    } else if (name.endsWith(".xls")) {
      throw new Error("Das alte Excel-Format (.xls) wird nicht unterstützt. Bitte als .xlsx oder .csv speichern.");
    } else {
      throw new Error(name.endsWith(".pdf") ? "PDF-Befunde liest du unter „Blutabnahmen“ mit „Befund einlesen (PDF)“ ein." : "Bitte eine CSV-Datei oder eine Excel-Datei (.xlsx) wählen.");
    }
    st.file = { name: f.name, rows };
  } catch (e) {
    st.error = e.message;
  }
  X.rerender();
}

// ------------------------------------------------------------------ Parameter

const BAR_TEXT = {
  low: "unter dem internationalen Bereich",
  high: "über dem internationalen Bereich",
  normal: "im internationalen Bereich",
  none: "Lage zum Bereich unklar (Messgrenze)",
};

const numText = (n) => (n === null || n === undefined ? "" : L().formatLabNumber(n).replace(/\./g, ""));

function analyteDraft(a) {
  return a
    ? { id: a.id, name: a.name, unit: a.unit, category: a.category, refLow: numText(a.refLow), refHigh: numText(a.refHigh), measurand: a.measurand ?? "", archived: a.archived, builtin: a.builtin, title: a.name }
    : { id: null, name: "", unit: "", category: "other", refLow: "", refHigh: "", measurand: "", archived: false, builtin: false, title: "" };
}

function akhText(a) {
  const own = a.refLow !== null || a.refHigh !== null;
  const known = D.AKH_REFERENCES[a.id] ?? D.OTHER_REFERENCES[a.id];
  if (own && known) return `<span class="muted">eigener Bereich gilt</span>`;
  const r = own ? null : a.defaultRange;
  if (!r) return `<span class="muted">${esc(known && known.unit !== a.unit ? `nur für ${known.unit}` : known ? (known.note ?? "für Profil (Geschlecht/Alter) nicht angegeben") : "–")}</span>`;
  return `${esc(L().formatRange(r))}${r.note ? ` <span class="muted">${esc(r.note)}</span>` : ""}${r.source ? ` <span class="muted">Quelle: ${esc(r.source)}</span>` : ""}`;
}

function intlText(a, person) {
  const r = D.labIntl.intlRange(a, person);
  if (!r) return `<span class="muted">${esc(D.labIntl.intlMissingText(a))}</span>`;
  return `${esc(L().formatRange(r))}${r.note ? ` <span class="muted">${esc(r.note)}</span>` : ""}`;
}

function rangeBar(a, person, latest) {
  if (!latest) return `<span class="muted small">kein Wert</span>`;
  const { draw, result } = latest;
  const unit = result.unit || a.unit;
  const valueText = `${L().formatLabValue(result.value, result.comparator)} ${unit}`.trim();
  const range = D.labIntl.intlRange(a, person);
  const sameUnit = !result.unit || result.unit === a.unit;
  const p = range && sameUnit ? D.labIntl.placeOnBar(result.value, result.comparator, range) : null;
  if (!p) return `<span class="muted small">${esc(valueText)}${range && !sameUnit ? " (andere Einheit)" : ""}</span>`;
  const text = `${valueText} vom ${D.formatDate(draw.date)}: ${BAR_TEXT[p.flag]}`;
  return `<div class="lab-bar" title="${esc(text)}"><span class="lab-bar__value lab-bar__value--${p.flag}">${esc(valueText)}</span>
    <span class="lab-bar__track" role="img" aria-label="${esc(text)}"><span class="lab-bar__range"></span><span class="lab-bar__marker lab-bar__marker--${p.flag}" style="left:${p.position}%"></span></span></div>`;
}

function analyteEditor(f) {
  const d = f.draft;
  const e = f.errors ?? {};
  const HL = D.hormoneLevel;
  const fld = (k, label, mode = "", req = false) =>
    `<div class="field ${e[k] ? "has-error" : ""}"><label for="an-${k}">${esc(label)}</label><input id="an-${k}" type="text" data-an="${k}" value="${esc(d[k])}" ${req ? "required" : ""} ${mode ? `inputmode="${mode}"` : ""} autocomplete="off">${e[k] ? `<p class="field-error">${esc(e[k])}</p>` : ""}</div>`;
  return `<section class="card" ${autoAttrs("an", d.id ? "edit" : "new")}>
    <h3>${d.id ? `„${esc(d.title)}“ bearbeiten` : "Neuer Parameter"}</h3>
    ${fld("name", "Name", "", true)}
    ${fld("unit", "Einheit")}
    <div class="field"><label for="an-category">Gruppe</label><select id="an-category" data-an="category">${L()
      .LAB_CATEGORIES.map((c) => `<option value="${c}" ${c === d.category ? "selected" : ""}>${esc(L().LAB_CATEGORY_LABELS[c])}</option>`)
      .join("")}</select></div>
    <div class="lab-row__grid">${fld("refLow", "Eigener Referenzbereich von", "decimal")}${fld("refHigh", "bis", "decimal")}</div>
    <div class="field"><label for="an-measurand">Wirkstoffspiegel (Superhuman)</label><select id="an-measurand" data-an="measurand"><option value="">nicht verknüpft</option>${HL.MEASURAND_ORDER.map(
      (m) => `<option value="${m}" ${m === d.measurand ? "selected" : ""}>${esc(HL.MEASURAND_LABELS[m])}</option>`,
    ).join("")}</select></div>
    <p class="muted small card__note">Der eigene Bereich gilt nur für Werte, deren Befund keinen Bereich nennt; ohne eigenen Bereich gilt der Vorgabebereich (AKH Wien, für einzelne Parameter eine genannte andere Quelle; nach Geschlecht und Alter laut Profil). Mit dem Wirkstoffspiegel verknüpfte Werte stellen den geschätzten Verlauf in echten Einheiten dar.</p>
    ${d.id ? `<label class="hrt-check__item"><input type="checkbox" data-an="archived" ${d.archived ? "checked" : ""}><span>Archiviert (bei neuen Werten nicht mehr zur Auswahl)</span></label>` : ""}
    ${f.message ? `<p class="field-error">${esc(f.message)}</p>` : ""}
    ${autoSaveHtml("an-save", { mode: d.id ? "edit" : "new" })}
    <div class="row-actions"><button class="btn" data-act="an-cancel">${d.id ? "Fertig" : "Abbrechen"}</button></div>
  </section>`;
}

function analytesTab({ analytes, draws }) {
  const S = X.S;
  const person = H.personOf(S.catalog, today());
  const latest = L().latestResults(draws);
  const groups = L().LAB_CATEGORIES.filter((c) => analytes.some((a) => a.category === c));
  // Am Handy anfangs alle Gruppen zugeklappt (die Liste ist sonst sehr lang)
  const collapsed = new Set(S.anCollapsed ?? groups);
  const allCollapsed = groups.length > 0 && groups.every((c) => collapsed.has(c));
  return `<section class="card">
      <div class="wo-head"><h3>Laborparameter</h3><button class="btn sm primary" data-act="an-new" aria-label="Neuer Parameter">+ Parameter</button></div>
      <p class="card__note">Normbereiche hängen von Labor, Methode, Geschlecht und Alter ab. Es gilt der Bereich aus dem Befund, sonst dein eigener Bereich, sonst der Vorgabebereich (AKH Wien, für einzelne Parameter eine genannte andere Quelle) für dein Geschlecht und Alter laut Profil.</p>
      <div class="row-actions"><button class="btn sm" data-act="an-all">${allCollapsed ? "Alle aufklappen" : "Alle zuklappen"}</button></div>
      ${S.anError ? `<p class="field-error">${esc(S.anError)}</p>` : ""}
    </section>
    ${S.anEdit ? analyteEditor(S.anEdit) : ""}
    ${groups
      .map((c) => {
        const list = analytes.filter((a) => a.category === c);
        const open = !collapsed.has(c);
        const withValues = list.filter((a) => latest.has(a.id)).length;
        return `<section class="card lab-group">
        <button class="lab-group__toggle" data-act="an-toggle" data-arg="${c}" aria-expanded="${open}"><strong>${esc(L().LAB_CATEGORY_LABELS[c])}</strong><span class="muted small">${list.length} Parameter${withValues ? ` · ${withValues} mit Wert` : ""} ${open ? "▴" : "▾"}</span></button>
        ${
          open
            ? `<ul class="lab-analytes">${list
                .map(
                  (a) => `<li class="${a.archived ? "is-archived" : ""}">
            <div class="wo-head"><strong>${esc(a.name)}</strong><span class="muted small">${esc(a.unit || "–")}</span></div>
            <div class="muted small">${a.archived ? "archiviert · " : !a.builtin ? "eigener Parameter · " : ""}${a.resultCount} ${a.resultCount === 1 ? "Wert" : "Werte"}${a.measurand ? ` · Wirkstoffspiegel: ${esc(D.hormoneLevel.MEASURAND_LABELS[a.measurand])}` : ""}</div>
            <dl class="lab-analytes__refs">
              <div><dt>Eigener Bereich</dt><dd>${esc(L().formatRange({ low: a.refLow, high: a.refHigh })) || `<span class="muted">–</span>`}</dd></div>
              <div><dt>Vorgabebereich</dt><dd>${akhText(a)}</dd></div>
              <div><dt>Int. Referenzwerte</dt><dd>${intlText(a, person)}</dd></div>
            </dl>
            ${rangeBar(a, person, latest.get(a.id) ?? null)}
            <div class="row-actions"><button class="btn sm" data-act="an-edit" data-arg="${esc(a.id)}">Bearbeiten</button>${!a.builtin && a.resultCount === 0 ? `<button class="btn sm danger" data-act="an-delete" data-arg="${esc(a.id)}">Löschen</button>` : ""}</div>
          </li>`,
                )
                .join("")}</ul>`
            : ""
        }
      </section>`;
      })
      .join("")}
    <p class="muted small card-info">Referenz AKH Wien: Klinisches Institut für Labormedizin, Referenzwerte-Katalog (${esc(D.REFERENCE_URL)}), Stand 10.11.2026 – Erwachsene, nach Geschlecht und Alter laut Profil. Bereiche hängen von Labor und Methode ab – der Bereich auf deinem Befund geht immer vor.</p>
    <p class="muted small card-info">Andere Quellen: Albumin, Lymphozyten (%), MCV, RDW, Alkalische Phosphatase und Homocystein nach dem Zentrallabor der Medizinischen Hochschule Hannover (Leistungsverzeichnis Referenzbereiche, Version 7.0 vom 18.06.2025, ${esc(D.MHH_URL)}); Omega-3-Index als Zielbereich ab 8 % nach Harris &amp; von Schacky (Prev Med 2004). Die Quelle steht jeweils unter dem Bereich.</p>
    <p class="muted small card-info">Int. Referenzwerte: ${esc(D.labIntl.INTL_SOURCE)} – niedrigste Untergrenze und höchste Obergrenze aus Laborkatalogen in Österreich, Deutschland, Großbritannien, den USA, Japan und China. Die Spanne ist kein Referenzintervall eines einzelnen Labors und dient nur der Einordnung. Der Balken ordnet den letzten Wert ein: der helle Abschnitt ist der internationale Bereich, links davon liegt darunter, rechts darüber.</p>`;
}

export const healthActions = {
  ...allergyActions,
  "glucose-add": () =>
    saveGlucose(() => {
      const at = document.getElementById("gl-at")?.value ?? "";
      const mg = Number(String(document.getElementById("gl-mg")?.value ?? "").replace(",", "."));
      GLD.addManual(X.S.catalog, X.S.glucose, { measuredAt: at.slice(0, 16), mgDl: mg }, opts());
    }),
  "glucose-del": (el) => saveGlucose(() => GLD.deleteReading(X.S.catalog, X.S.glucose, el.dataset.arg)),
  "lab-intake": () => {
    const LN = D.labNutrition;
    const { draws } = data();
    const db = buildDb();
    const intake = LN.intakeDatesFor(draws).flatMap((date) => {
      const values = dayIntakeValues(db, date);
      return values ? [{ date, values }] : [];
    });
    X.S.labIntake = LN.labIntakeRows(draws, intake);
    X.rerender();
  },
  "health-tab": (el) => {
    X.S.healthTab = el.dataset.arg;
    if (healthGroupOf(el.dataset.arg)[0] === "lab") X.S.healthLabSub = el.dataset.arg;
    X.S.lifeEdit = null;
    X.S.gutEdit = null;
    X.S.allergyEdit = null;
    X.rerender();
  },

  "doc-quick": (el) => {
    const r = reportState();
    r.from = D.trends.shiftDays(today(), -(Number(el.dataset.arg) - 1));
    r.to = today();
    X.rerender();
  },
  "doc-preview": () => {
    const r = reportState();
    r.message = null;
    try {
      const d = data();
      r.report = buildReport(d.analytes, d.draws);
    } catch (e) {
      r.message = { tone: "error", text: e.message };
    }
    X.rerender();
  },
  "doc-pdf": () => makePdf(),
  "imp-discard": () => {
    importState().file = null;
    X.rerender();
  },
  "imp-apply": async () => {
    const S = X.S;
    const st = importState();
    const p = importPreview(data().analytes);
    if (!p?.preview.length) return;
    st.error = null;
    try {
      const r = H.importLabRows(S.catalog, S.health, D.labImport.toImportRows(p.preview), opts());
      await persist();
      st.done = `Übernommen: ${r.resultsAdded} neue und ${r.resultsUpdated} ersetzte Werte in ${r.drawsCreated} neuen und ${r.drawsExtended} vorhandenen Blutabnahmen${r.analytesCreated > 0 ? `, ${r.analytesCreated} neue Parameter (Gruppe „Sonstige“).` : "."}`;
      st.file = null;
    } catch (e) {
      st.error = e.message;
    }
    X.rerender();
  },
  "an-new": () => {
    X.S.anEdit = { draft: analyteDraft(null), errors: {}, message: "" };
    X.S.anError = null;
    X.rerender();
    window.scrollTo(0, 0);
  },
  "an-edit": (el) => {
    const a = data().byId.get(el.dataset.arg);
    if (!a) return;
    X.S.anEdit = { draft: analyteDraft(a), errors: {}, message: "" };
    X.S.anError = null;
    X.rerender();
    window.scrollTo(0, 0);
  },
  "an-cancel": () => {
    X.S.anEdit = null;
    X.rerender();
  },
  "an-save": async () => {
    const S = X.S;
    const f = S.anEdit;
    const d = f.draft;
    const errors = {};
    const parse = (t) => (String(t).trim() === "" ? null : D.parseDecimal(t));
    const low = parse(d.refLow);
    const high = parse(d.refHigh);
    if (low !== null && !Number.isFinite(low)) errors.refLow = "Bitte eine Zahl eintragen.";
    if (high !== null && !Number.isFinite(high)) errors.refHigh = "Bitte eine Zahl eintragen.";
    if (d.name.trim() === "") errors.name = "Bitte einen Namen eintragen.";
    f.errors = errors;
    f.message = "";
    if (Object.keys(errors).length) return X.rerender();
    try {
      const id = H.saveAnalyte(S.catalog, S.health, { id: d.id, name: d.name, unit: d.unit, category: d.category, refLow: low, refHigh: high, measurand: d.measurand || null, archived: d.archived }, opts());
      await persist();
      // Sofort speichern (1.131.0): Formular bleibt offen und bearbeitet den gespeicherten Parameter
      if (S.autosaving) d.id = id;
      else S.anEdit = null;
      X.toast(`„${d.name.trim()}“ gespeichert.`);
    } catch (e) {
      if (e.field) f.errors = { [e.field]: e.message };
      else f.message = e.message;
    }
    X.rerender();
  },
  "an-delete": (el) => {
    if (!X.confirmTwice(el, "Nochmal tippen: Parameter löschen")) return;
    const S = X.S;
    S.anError = null;
    try {
      H.deleteAnalyte(S.catalog, S.health, el.dataset.arg);
    } catch (e) {
      S.anError = e.message;
      return X.rerender();
    }
    change(() => null, "Parameter gelöscht.");
  },
  "an-toggle": (el) => {
    const set = new Set(X.S.anCollapsed ?? L().LAB_CATEGORIES);
    if (set.has(el.dataset.arg)) set.delete(el.dataset.arg);
    else set.add(el.dataset.arg);
    X.S.anCollapsed = [...set];
    X.rerender();
  },
  "an-all": () => {
    const groups = L().LAB_CATEGORIES.filter((c) => data().analytes.some((a) => a.category === c));
    X.S.anCollapsed = groups.every((c) => (X.S.anCollapsed ?? groups).includes(c)) ? [] : groups;
    X.rerender();
  },
  "lab-report-apply": async () => {
    const S = X.S;
    const st = S.labReport;
    const { result } = reportPlan();
    if (!result?.written) return;
    st.error = null;
    try {
      const { input, errors } = L().draftToInput(result.draft);
      if (!input) throw new Error(Object.values(errors)[0] ?? "Die Werte lassen sich nicht übernehmen.");
      const id = H.saveDraw(S.catalog, S.health, input, opts());
      await persist();
      S.labReport = null;
      S.labEdit = null;
      S.healthDraw = id;
      S.healthTab = "draws";
      X.toast(`${result.written} ${result.written === 1 ? "Wert" : "Werte"} aus dem Befund eingetragen.`);
      X.go("health");
    } catch (e) {
      st.error = e.message;
      X.rerender();
    }
  },
  "lab-select": (el) => {
    X.S.labReport = null;
    X.S.healthDraw = el.dataset.arg;
    X.rerender();
  },
  "lab-trend": (el) => {
    X.S.healthTrend = el.dataset.arg;
    X.S.healthTab = "trend";
    // Der Laborverlauf steht seit 1.323.0 unter Auswerten
    X.S.pageView = "analysis";
    X.rerender();
    window.scrollTo(0, 0);
  },
  "lab-new": () => {
    X.S.labReport = null;
    const d = L().emptyDrawDraft(today());
    d.results = [L().emptyResultDraft()];
    X.S.labEdit = { draft: d, errors: {}, message: "" };
    X.go("lab-edit");
  },
  "lab-edit": (el) => {
    const draw = H.drawsOf(X.S.catalog, X.S.health).find((d) => d.id === el.dataset.arg);
    if (!draw) return;
    const analytes = H.analytesOf(X.S.catalog, X.S.health, today());
    const d = L().drawToDraft(draw, analytes);
    d.results = LP().assignPanelGroups(d.results, LP().panelsFor(H.personOf(X.S.catalog, today()).sex), analytes);
    X.S.labEdit = { draft: d, errors: {}, message: "" };
    X.go("lab-edit");
  },
  "lab-delete": (el) => {
    if (!X.confirmTwice(el, "Nochmal tippen: Blutabnahme mit allen Werten löschen")) return;
    change(() => {
      H.deleteDraw(X.S.catalog, X.S.health, el.dataset.arg);
      X.S.healthDraw = null;
    }, "Blutabnahme gelöscht.");
  },
  "lab-row-add": () => {
    X.S.labEdit.draft.results.push(L().emptyResultDraft());
    X.rerender();
  },
  "lab-row-remove": (el) => {
    const d = X.S.labEdit.draft;
    d.results = d.results.filter((r) => r.key !== el.dataset.arg);
    X.rerender();
  },
  "lab-save": async () => {
    const S = X.S;
    const ed = S.labEdit;
    // Sofort speichern (1.131.0): Zeilen ohne Wert (gerade in Arbeit) bleiben im Formular, gespeichert werden die übrigen
    const auto = S.autosaving;
    // berechnete Quotienten (falls eingeschaltet) wie am PC mitspeichern
    const base = { ...ed.draft, results: ratioRows(ed.draft.results, H.analytesOf(S.catalog, S.health, today())) };
    // Ohne Werte speichern (1.377.0): leere Zeilen zählen als erwartete Parameter; eine ganz leere neue
    // Abnahme legt das Sofort-Speichern noch nicht an
    const draft = base;
    if (auto && !draft.id && !draft.results.some((r) => r.analyteId || String(r.value ?? "").trim())) return;
    const { input, errors } = L().draftToInput(draft);
    ed.errors = errors;
    ed.message = "";
    if (!input) {
      ed.message = errors.results ?? "Bitte die markierten Felder prüfen.";
      X.rerender();
      return;
    }
    try {
      const id = H.saveDraw(S.catalog, S.health, input, opts());
      await persist();
      if (auto) {
        // das Formular bearbeitet ab jetzt die gespeicherte Blutabnahme und ihre Werte
        ed.draft.id = id;
        const saved = H.drawsOf(S.catalog, S.health).find((x) => x.id === id);
        for (const r of ed.draft.results) {
          if (r.id || !String(r.value ?? "").trim()) continue;
          r.id = saved?.results.find((x) => x.analyteId === r.analyteId)?.id ?? null;
        }
        S.healthDraw = id;
        X.toast("Blutabnahme gespeichert.");
        return X.rerender();
      }
      S.labEdit = null;
      S.healthDraw = id;
      S.healthTab = "draws";
      X.toast("Blutabnahme gespeichert.");
      X.go("health");
    } catch (e) {
      ed.message = e.message;
      X.rerender();
    }
  },
  "life-new": (el) => {
    X.S.lifeEdit = { draft: LT().emptyLifetimeDraft(el.dataset.arg), errors: {} };
    X.rerender();
  },
  "life-edit": (el) => {
    const r = H.lifetimeOf(X.S.catalog, X.S.health).find((x) => x.id === el.dataset.arg);
    if (r) X.S.lifeEdit = { draft: LT().lifetimeToDraft(r), errors: {} };
    X.rerender();
  },
  "life-cancel": () => {
    const before = X.S.lifeBefore ?? openLifeSections();
    X.S.lifeEdit = null;
    X.S.lifeBefore = null;
    const moved = lifeMovedText(before);
    if (moved) X.toast(moved);
    X.rerender();
  },
  "life-save": async () => {
    const S = X.S;
    const ed = S.lifeEdit;
    try {
      // offene Bereiche vor dem ersten Speichern (für den Hinweis beim Schließen des Formulars)
      if (!S.lifeBefore) S.lifeBefore = openLifeSections();
      const id = H.saveLifetime(S.catalog, S.health, ed.draft, opts());
      await persist();
      // Sofort speichern (1.131.0): Formular bleibt offen und bearbeitet den gespeicherten Eintrag
      if (S.autosaving) {
        ed.draft.id = id;
        ed.errors = {};
      } else S.lifeEdit = null;
      X.toast("Gespeichert.");
    } catch (e) {
      ed.errors = e.field ? { [e.field]: e.message } : {};
      if (!e.field) X.toast(e.message, true);
    }
    X.rerender();
  },
  "life-delete": (el) => {
    if (!X.confirmTwice(el, "Löschen?")) return;
    change(() => H.deleteLifetime(X.S.catalog, X.S.health, el.dataset.arg), "Eintrag gelöscht.");
  },
};

/** Eingaben (ohne neu zu zeichnen); true = behandelt. */
export function healthInput(el) {
  const S = X.S;
  if (allergyInput(el)) return true;
  if (el.dataset?.lab && S.labEdit && !["group", "panel", "ratios"].includes(el.dataset.lab)) {
    S.labEdit.draft[el.dataset.lab] = el.value;
    return true;
  }
  if (el.dataset?.labr && S.labEdit) {
    const row = S.labEdit.draft.results.find((r) => r.key === el.dataset.labr);
    if (row && el.dataset.f !== "analyteId") row[el.dataset.f] = el.value;
    if (row && (el.dataset.f === "value" || el.dataset.f === "unit")) showRatios();
    return true;
  }
  if (el.dataset?.life && S.lifeEdit) {
    S.lifeEdit.draft[el.dataset.life] = el.value;
    return true;
  }
  if (el.dataset?.an && S.anEdit) {
    S.anEdit.draft[el.dataset.an] = el.dataset.an === "archived" ? el.checked : el.value;
    if (S.anEdit.errors?.[el.dataset.an]) S.anEdit.errors[el.dataset.an] = "";
    return true;
  }
  if (el.dataset?.doc && el.dataset.doc !== "withHrt") {
    reportState()[el.dataset.doc] = el.value;
    return true;
  }
  return false;
}

/** Auswahlfelder; true = behandelt. */
/** Blutzuckerdatei am Handy einlesen (1.45.0). */
async function readGlucoseFile(file) {
  const S = X.S;
  const view = (S.glucoseView = { ...(S.glucoseView ?? {}) });
  try {
    const parsed = W.parseGlucoseFile(await file.text());
    if (!parsed) throw new Error("Die Datei wurde nicht erkannt – erwartet: LibreView, Dexcom Clarity oder eine Tabelle mit Datum, Uhrzeit und Blutzucker.");
    if (!S.glucose) S.glucose = GLD.emptyGlucoseLocal();
    const rep = GLD.importReadings(S.catalog, S.glucose, parsed.readings, opts());
    await X.store.set("glucose", S.glucose);
    view.message = { text: `„${file.name}“: ${rep.new} neu, ${rep.updated} geändert, ${rep.skipped} übersprungen.${parsed.notes?.length ? ` ${parsed.notes.join(" ")}` : ""}` };
  } catch (e) {
    view.message = { text: e.message, error: true };
  }
  X.rerender();
}

async function saveGlucose(fn) {
  const S = X.S;
  if (!S.glucose) S.glucose = GLD.emptyGlucoseLocal();
  try {
    fn();
    await X.store.set("glucose", S.glucose);
    S.glucoseView = { ...(S.glucoseView ?? {}), message: null };
    X.toast("Gespeichert.");
  } catch (e) {
    X.toast(e.message, true);
  }
  X.rerender();
}

export function healthChange(el) {
  const S = X.S;
  if (el.dataset?.glucoseFile) {
    const file = el.files?.[0];
    el.value = "";
    if (file) readGlucoseFile(file);
    return true;
  }
  if (el.dataset?.glucose) {
    const v = el.dataset.glucose === "days" ? Number(el.value) : el.value;
    S.glucoseView = { ...(S.glucoseView ?? {}), [el.dataset.glucose]: v };
    X.rerender();
    return true;
  }
  if (el.dataset?.heart) {
    // Ebenen des Zeitstrahls (1.44.0): angehakt = sichtbar
    const v = el.type === "checkbox" ? !el.checked : el.dataset.heart === "days" ? Number(el.value) : el.value;
    S.heartView = { ...(S.heartView ?? {}), [el.dataset.heart]: v };
    X.rerender();
    return true;
  }
  if (el.dataset?.health === "import-file") {
    const file = el.files?.[0];
    el.value = "";
    if (file) readImportFile(file);
    return true;
  }
  if (el.dataset?.health === "report-file") {
    const file = el.files?.[0];
    el.value = "";
    if (file) void readReportFile(file, el.dataset.arg);
    return true;
  }
  if (el.dataset?.health === "report-draw" && S.labReport) {
    S.labReport.target = el.value;
    X.rerender();
    return true;
  }
  if (el.dataset?.health === "report-replace" && S.labReport) {
    S.labReport.replace = el.checked;
    X.rerender();
    return true;
  }
  if (el.dataset?.health === "import-date") {
    importState().fallbackDate = el.value;
    X.rerender();
    return true;
  }
  if (el.dataset?.doc === "withHrt") {
    reportState().withHrt = el.checked;
    return true;
  }
  if (el.dataset?.doc) {
    reportState()[el.dataset.doc] = el.value;
    return true;
  }
  if (el.dataset?.an && S.anEdit) {
    healthInput(el);
    return true;
  }
  if (el.dataset?.health === "trend") {
    S.healthTrend = el.value;
    X.rerender();
    return true;
  }
  if (el.dataset?.health === "blood") {
    const before = openLifeSections();
    change(() => H.setBloodGroupField(S.catalog, S.health, el.dataset.name, el.value, opts()), () => lifeMovedText(before) ?? "Gespeichert.");
    return true;
  }
  if (el.dataset?.lab === "panel" && S.labEdit) {
    addPanel(el.value);
    X.rerender();
    return true;
  }
  if (el.dataset?.lab === "ratios" && S.labEdit) {
    // beim Ausschalten bleiben die berechneten Werte als Eingabe stehen
    if (!el.checked && ratioAuto()) {
      S.labEdit.draft.results = LP().applyRatios(S.labEdit.draft.results, H.analytesOf(S.catalog, S.health, today()));
    }
    setRatioAuto(el.checked);
    X.rerender();
    return true;
  }
  if (el.dataset?.lab === "group" && S.labEdit) {
    const d = S.labEdit.draft;
    const present = new Set(d.results.map((r) => r.analyteId));
    const fresh = H.analytesOf(S.catalog, S.health, today())
      .filter((a) => a.category === el.value && !a.archived && !present.has(a.id))
      .map((a) => ({ ...L().emptyResultDraft(a), group: L().LAB_CATEGORY_LABELS[el.value] ?? el.value }));
    d.results = [...d.results.filter((r) => r.analyteId !== "" || r.value.trim() !== ""), ...fresh];
    X.rerender();
    return true;
  }
  if (el.dataset?.labr && el.dataset.f === "analyteId" && S.labEdit) {
    const row = S.labEdit.draft.results.find((r) => r.key === el.dataset.labr);
    if (row) {
      const fresh = L().emptyResultDraft(analyteById(el.value));
      Object.assign(row, {
        analyteId: el.value,
        unit: row.unit || fresh.unit,
        refLow: row.refLow || fresh.refLow,
        refHigh: row.refHigh || fresh.refHigh,
      });
    }
    X.rerender();
    return true;
  }
  return healthInput(el);
}
