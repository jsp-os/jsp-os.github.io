// Jumyō Stark Prinzip Mobil – Superhuman: Reiter HRT, Wirkstoffspiegel, Rechner und Checkliste (aus super.js, 1.75.0).
import * as SD from "./superdata.js";
import * as H from "./healthdata.js";
import * as D from "./pcdomain.js";
import * as PS from "./pcsettings.js";
import { today } from "./diary.js";
import { doseContextHtml } from "./parity.js";
import { CL, CUSTOM, DC, entries, esc, fmt, HL, HR, numberToInput, positive, products, RANGES, viewSuper, X } from "./super.js";
import { autoAttrs, autoSaveHtml } from "./autosave.js";

/**
 * Kanülen-Übersicht (1.231.0, wie PC 1.0.300 beim Überfahren der Beschriftung „Kanüle“): am Handy zum Aufklappen
 * unter dem Feld; Bild vom Nutzer, auf 1200 px WebP verkleinert (230 KB).
 */
export const NEEDLE_HELP = `<details class="needle-help"><summary>ⓘ Kanülen-Übersicht: Aufbau, Farbcode, Injektionsarten</summary>
  <img src="icons/kanuele-uebersicht.webp" loading="lazy" width="1200" height="3796" alt="Die Kanüle – Aufbau, Größen, Anwendung: Bauteile einer 27G-Kanüle, Farbcode nach ISO 6009 (18G bis 30G mit Außen- und Innendurchmesser, typischer Länge und Einsatz), Injektionsarten intrakutan, subkutan, intramuskulär, intravenös und intraarteriell mit Einstichwinkel, Schliffe und Anschlüsse"></details>`;

// ------------------------------------------------------------------ HRT

export function fromFor(range, t) {
  if (range === "all") return null;
  return D.trends.shiftDays(t, -(Number(range) - 1));
}

export function hrtTab() {
  const S = X.S;
  const t = today();
  const all = entries();
  const range = S.hrtRange ?? "90";
  const from = fromFor(range, t);
  const shown = from ? all.filter((e) => e.date >= from) : all;
  const summary = HR().summarizeHrt(all, t);
  const sites = HR().recentSites(all);
  const routeLabel = (r) => (r ? D.ROUTE_LABELS[r] ?? r : "–");
  return `<section class="card">
      <div class="wo-head"><h3>HRT</h3><button class="btn sm primary" data-act="hrt-new">+ Hormongabe erfassen</button></div>
      ${all.length ? "" : `<p class="muted">Noch keine HRT-Einträge.</p>`}
    </section>
    ${labScheduleCard(all, t)}
    ${
      summary.length
        ? `<section class="card"><h3>Übersicht je Art</h3>
      <ul class="hrt-summary">${summary
        .map(
          (s) => `<li><strong>${esc(s.hormone)}</strong>${s.first ? ` <span class="muted small">seit ${esc(D.formatDate(s.first))}</span>` : ""}
        <dl>
          <div><dt>Gaben</dt><dd>${s.taken}${s.missed ? ` · ${s.missed} ausgelassen` : ""}</dd></div>
          <div><dt>Summe</dt><dd>${s.totals.length ? s.totals.map(([u, v]) => `${esc(fmt(v))} ${esc(u)}`).join(" · ") : "–"}</dd></div>
          <div><dt>Letzte Gabe</dt><dd>${s.daysSinceLast === null ? "–" : s.daysSinceLast === 0 ? "heute" : `vor ${s.daysSinceLast} ${s.daysSinceLast === 1 ? "Tag" : "Tagen"}`}</dd></div>
          <div><dt>Ø Abstand</dt><dd>${s.meanIntervalDays === null ? "–" : `${esc(D.formatNumber(s.meanIntervalDays, 1))} Tage`}</dd></div>
          <div><dt>Letzte Charge</dt><dd>${esc(s.lastBatch ?? "–")}</dd></div>
        </dl></li>`,
        )
        .join("")}</ul>
      ${sites.length ? `<p class="muted small">Zuletzt verwendete Orte: ${sites.map((s) => `${esc(s.site)} (${esc(D.formatDate(s.date))})`).join(" · ")}</p>` : ""}
      <p class="muted small card__note">Zählungen und Summen deiner durchgeführten Gaben; Ø Abstand = mittlerer Abstand zwischen aufeinanderfolgenden Gabetagen. Keine Bewertung.</p>
    </section>`
        : ""
    }
    ${
      all.length
        ? `<section class="card">
      <div class="wo-head"><h3>HRT-Protokoll</h3>
        <select data-super="range" aria-label="Zeitraum">${RANGES.map(([v, l]) => `<option value="${v}" ${v === range ? "selected" : ""}>${l}</option>`).join("")}</select></div>
      ${
        shown.length
          ? `<div class="table-scroll" data-rows="7"><ul class="hrt-log">${shown
              .map(
                (e) => `<li class="${e.status === "missed" ? "is-missed" : ""}">
          <div class="hrt-log__head"><strong>${esc(D.formatDate(e.date))}${e.time ? ` · ${esc(e.time)} Uhr` : ""}</strong>
            <span>${esc(fmt(e.amount))} ${esc(e.unit)}${e.status === "missed" ? ` <span class="tag">ausgelassen</span>` : ""}</span></div>
          <div>${esc(e.hormone)}${e.concentrationMgMl !== null ? ` <span class="muted small">· ${esc(fmt(e.concentrationMgMl))} mg/ml</span>` : ""}${e.volumeMl !== null ? ` <span class="muted small">· ${esc(D.formatNumber(e.volumeMl, 2))} ml injiziert</span>` : ""}</div>
          <div class="muted small">${[routeLabel(e.route), e.site, e.needle ? `Kanüle ${e.needle}` : null].filter((x) => x && x !== "–").map(esc).join(" · ") || "–"}</div>
          <div class="muted small">${[e.manufacturer, e.batch ? `Ch.-B. ${e.batch}` : null, e.expiryDate ? `verw. bis ${D.formatDate(e.expiryDate)}` : null].filter(Boolean).map(esc).join(" · ")}</div>
          ${e.notes ? `<div class="small">${esc(e.notes)}</div>` : ""}
          ${e.reaction ? `<div class="muted small">Beobachtung: ${esc(e.reaction)}</div>` : ""}
          ${e.prescription ? `<div class="muted small">Verordnung: ${esc(e.prescription)}</div>` : ""}
          <div class="row-actions"><button class="btn sm" data-act="hrt-edit" data-arg="${esc(e.id)}">Bearbeiten</button><button class="btn sm danger" data-act="hrt-delete" data-arg="${esc(e.id)}">Löschen</button></div>
        </li>`,
              )
              .join("")}</ul></div>`
          : `<p class="muted">In diesem Zeitraum gibt es keine Einträge.</p>`
      }
    </section>`
        : ""
    }`;
}

// ------------------------------------------------------------------ HRT-Formular

export function field(k, label, value, { type = "text", unit = "", hint = "", mode = "", list = "", placeholder = "", disabled = false, error = "", req = false } = {}) {
  return `<div class="field ${error ? "has-error" : ""}"><label for="hf-${k}">${esc(label)}</label>
    <div class="input-row"><input id="hf-${k}" type="${type}" data-hrt="${k}" value="${esc(value)}" ${req && !disabled ? "required" : ""} ${mode ? `inputmode="${mode}"` : ""} ${list ? `list="${list}"` : ""} ${placeholder ? `placeholder="${esc(placeholder)}"` : ""} ${disabled ? "disabled" : ""} autocomplete="off">${unit ? `<span class="unit">${esc(unit)}</span>` : ""}</div>
    ${error ? `<p class="field-error">${esc(error)}</p>` : hint ? `<p class="muted small">${esc(hint)}</p>` : ""}</div>`;
}

export function select(k, label, value, options, error = "") {
  return `<div class="field ${error ? "has-error" : ""}"><label for="hf-${k}">${esc(label)}</label>
    <select id="hf-${k}" data-hrt="${k}">${options.map(([v, l]) => `<option value="${esc(v)}" ${String(v) === String(value) ? "selected" : ""}>${esc(l)}</option>`).join("")}</select>
    ${error ? `<p class="field-error">${esc(error)}</p>` : ""}</div>`;
}

export function textarea(k, label, value, hint = "", error = "") {
  return `<div class="field ${error ? "has-error" : ""}"><label for="hf-${k}">${esc(label)}</label><textarea id="hf-${k}" data-hrt="${k}" rows="2">${esc(value)}</textarea>
    ${error ? `<p class="field-error">${esc(error)}</p>` : hint ? `<p class="muted small">${esc(hint)}</p>` : ""}</div>`;
}

// Nächste Laborkontrolle (1.119.0, wie PC 1.0.195 / Verbesserung 24); Abstände aus `ui.lab_schedule` (am PC änderbar)
function labScheduleCard(all, t) {
  const LS = D.labSchedule;
  const settings = LS.parseLabSchedule(PS.effective(X.S.catalog, X.S.pcsettings, LS.LAB_SCHEDULE_KEY));
  const plan = LS.labPlan(all, H.drawsOf(X.S.catalog, X.S.health), t, settings);
  if (!plan) return "";
  const days = D.trends.daysBetween(t, plan.due);
  const when = days === 0 ? "heute" : days > 0 ? `in ${days} ${days === 1 ? "Tag" : "Tagen"}` : `seit ${-days} ${days === -1 ? "Tag" : "Tagen"} fällig`;
  return `<section class="card lab-schedule">
      <h3>Nächste Laborkontrolle</h3>
      <p class="lab-schedule__due ${plan.overdue ? "is-over" : ""}"><strong>${esc(D.formatDate(plan.due))}</strong> · ${esc(when)}</p>
      <p class="muted small">${plan.anchorKind === "change" ? "Letzte Dosisänderung" : "Beginn"} am ${esc(D.formatDate(plan.anchor))}${plan.lastDraw ? ` · letzte Abnahme am ${esc(D.formatDate(plan.lastDraw))}` : " · seitdem keine Abnahme"}</p>
      <p class="muted small">Werte: ${esc(LS.LAB_PANEL.map((p) => p.label).join(", "))}${plan.missing.length ? ` – bei der letzten Abnahme fehlten: <strong>${esc(plan.missing.join(", "))}</strong>` : ""}</p>
      <p class="muted small card-info">${settings.weeksAfterChange} Wochen nach Beginn bzw. nach einer Dosisänderung, danach alle ${settings.months} Monate nach der letzten Abnahme. Keine ärztliche Empfehlung – die Abstände legst du mit deiner Ärztin oder deinem Arzt fest.</p>
      <details class="lab-schedule__edit">
        <summary>Abstände ändern</summary>
        <div class="grid2">
          <div class="field"><label for="lab-weeks">Wochen nach Beginn/Änderung</label>
            <input id="lab-weeks" type="number" inputmode="numeric" min="2" max="26" data-labsched="weeksAfterChange" value="${settings.weeksAfterChange}"></div>
          <div class="field"><label for="lab-months">danach alle … Monate</label>
            <input id="lab-months" type="number" inputmode="numeric" min="1" max="12" data-labsched="months" value="${settings.months}"></div>
        </div>
        <p class="muted small">Speichert sofort und geht mit „An den PC senden“ an den PC.</p>
      </details>
    </section>`;
}

// Injektionsintervall je Präparat (Einstellung `ui.hrt_intervals`, 1.113.0, wie PC 1.0.189)
const HS = () => D.hrtSchedule;
export const savedIntervals = () => HS().parseHrtIntervals(PS.effective(X.S.catalog, X.S.pcsettings, HS().HRT_INTERVALS_SETTING));
export const savedIntervalOf = (hormone) => (hormone.trim() ? (savedIntervals()[HS().hrtKey(hormone)] ?? null) : null);

function intervalField(f, d, e) {
  const saved = savedIntervalOf(d.hormone);
  const text = f.intervalTouched ? (f.intervalText ?? "") : saved === null ? "" : String(saved);
  const check = HS().parseIntervalInput(text);
  const next = check.ok && check.days !== null && d.date ? `${D.formatDate(D.trends.shiftDays(d.date, check.days))} um ${d.time || HS().HRT_DEFAULT_TIME} Uhr` : null;
  return field("interval", "Injektionsintervall (in Tagen)", text, {
    unit: "Tage",
    mode: "numeric",
    placeholder: "z. B. 7",
    hint: next ? `Nächste Gabe: ${next}. Erinnerung bei Superhuman, ab 6 Stunden leuchtet der Bereich, ab 12 Stunden erscheint eine Warnung.` : "Leer lassen für keine feste Erinnerung.",
    error: e.interval,
  });
}

export function newForm(draft) {
  const all = entries();
  const siteOptions = [...new Set([...all.flatMap((e) => (e.site ? [e.site.trim()] : [])), ...HR().SITE_SUGGESTIONS])];
  const needles = HR().needleOptions(all);
  return {
    draft,
    errors: {},
    message: "",
    productNote: null,
    dupes: null,
    customSite: draft.site.trim() !== "" && !siteOptions.includes(draft.site.trim()),
    customNeedle: needles.length === 0 || (draft.needle.trim() !== "" && !needles.includes(draft.needle.trim())),
  };
}

export function viewHrtEdit() {
  const f = X.S.hrtEdit;
  if (!f) return viewSuper();
  const d = f.draft;
  const e = f.errors ?? {};
  const all = entries();
  const prods = products();
  const match = HR().matchingProduct(d, prods);
  const computed = HR().computedAmount(d);
  const expiry = HR().expiryNote(d.date, d.expiryDate);
  const canPrefill = !d.id && HR().prefillFromLast(d, all) !== d;
  const vialMg = HR().doseFromVolume(positive(d.concentrationMgMl), positive(d.vialVolumeMl));
  const siteOptions = [...new Set([...all.flatMap((x) => (x.site ? [x.site.trim()] : [])), ...HR().SITE_SUGGESTIONS])];
  const needles = HR().needleOptions(all);
  const hormones = [...new Set([...prods.map((p) => p.hormone), ...all.map((x) => x.hormone), ...HR().HORMONE_SUGGESTIONS])];
  const makers = [...new Set([...prods.flatMap((p) => (p.manufacturer ? [p.manufacturer] : [])), ...all.flatMap((x) => (x.manufacturer ? [x.manufacturer] : []))])];
  const routeOpts = [["", "Keine Angabe"], ...Object.entries(D.ROUTE_LABELS)];
  return `${X.header(d.id ? "HRT-Eintrag bearbeiten" : "Hormongabe erfassen", { back: "super" })}<main class="wrap" ${autoAttrs("hrt", d.id ? "edit" : "new")}>
    <datalist id="hrt-hormones">${hormones.map((h) => `<option value="${esc(h)}">`).join("")}</datalist>
    <datalist id="hrt-makers">${makers.map((m) => `<option value="${esc(m)}">`).join("")}</datalist>
    <section class="card">
      <h3>Präparat und Nachweis</h3>
      <div class="field"><label for="hf-product">Gespeichertes Präparat</label>
        <select id="hf-product" data-hrt="product"><option value="">${prods.length ? "Präparat wählen …" : "Noch keine Präparate gespeichert"}</option>${prods
          .map((p) => `<option value="${esc(p.id)}" ${match?.id === p.id ? "selected" : ""}>${esc(HR().productLabel(p))}</option>`)
          .join("")}</select></div>
      <div class="row-actions">
        <button class="btn sm" data-act="hrt-product-save">${match ? "Präparat aktualisieren" : "Als Präparat speichern"}</button>
        ${match ? `<button class="btn sm danger" data-act="hrt-product-delete" data-arg="${esc(match.id)}">Präparat löschen</button>` : ""}
      </div>
      ${(() => {
        // Notiz zum Präparat (wie PC 1.0.465): bei der Auswahl eingeblendet, gespeichert mit „Präparat …“
        const pn = d.productNotes ?? match?.notes ?? "";
        return `<div class="field hrt-product-notes ${pn.trim() ? "hrt-product-notes--filled" : ""}"><label for="hf-productNotes">Notiz zum Präparat (optional)</label><textarea id="hf-productNotes" data-hrt="productNotes" rows="2">${esc(pn)}</textarea>
        <p class="muted small">Gilt für das gespeicherte Präparat, nicht für diese Gabe – mit „Präparat aktualisieren“ speichern.</p></div>`;
      })()}
      ${f.productNote ? `<p class="${f.productNote.tone === "error" ? "field-error" : "muted small"}">${esc(f.productNote.text)}</p>` : ""}
      ${field("manufacturer", "Hersteller (optional)", d.manufacturer, { list: "hrt-makers", error: e.manufacturer })}
      ${field("hormone", "Art (Hormon bzw. Präparat)", d.hormone, { list: "hrt-hormones", placeholder: "z. B. Testosteron Enantat", error: e.hormone, req: true })}
      ${field("batch", "Charge (optional)", d.batch, { placeholder: "Ch.-B. laut Packung", error: e.batch })}
      <div class="lab-row__grid">
        ${field("vialVolumeMl", "Ampullenvolumen (optional)", d.vialVolumeMl, { unit: "ml", mode: "decimal", error: e.vialVolumeMl })}
        ${field("concentrationMgMl", "Wirkstoffkonzentration", d.concentrationMgMl, { unit: "mg/ml", mode: "decimal", error: e.concentrationMgMl })}
      </div>
      ${field("expiryDate", "Verfallsdatum (optional)", d.expiryDate, { type: "date", hint: expiry ?? "", error: e.expiryDate })}
      ${field("prescription", "Verordnung (optional)", d.prescription, { placeholder: "z. B. Praxis, Rezept vom …", error: e.prescription })}
      ${intervalField(f, d, e)}
      ${vialMg !== null ? `<p class="muted small">Inhalt der Ampulle: ${esc(D.formatNumber(positive(d.vialVolumeMl) ?? 0, 2))} ml × ${esc(fmt(positive(d.concentrationMgMl) ?? 0))} mg/ml = ${esc(fmt(vialMg))} mg Wirkstoff.</p>` : ""}
      ${canPrefill ? `<p class="small"><button class="linkbtn" data-act="hrt-prefill">Angaben der letzten Gabe „${esc(d.hormone.trim())}“ übernehmen</button> <span class="muted">(Präparat, Injektionsvolumen, Anwendung, Kanüle, Verordnung)</span></p>` : ""}
    </section>
    <section class="card">
      <h3>Gabe</h3>
      <div class="lab-row__grid">
        ${field("date", "Datum", d.date, { type: "date", error: e.date, req: true })}
        ${field("time", "Uhrzeit (optional)", d.time, { type: "time", error: e.time })}
      </div>
      ${select("status", "Status", d.status, Object.entries(HR().STATUS_LABELS), e.status)}
      <div class="lab-row__grid">
        ${field("volumeMl", "Injektionsvolumen", d.volumeMl, { unit: "ml", mode: "decimal", placeholder: "0,00", hint: "2 Stellen, z. B. 0,45", error: e.volumeMl })}
        ${field("amount", "Wirkstoffmenge", computed !== null ? numberToInput(computed, 3) : d.amount, { unit: d.unit, mode: "decimal", disabled: computed !== null, error: e.amount, req: true })}
      </div>
      <p class="muted small">${
        computed !== null
          ? `Wirkstoffmenge berechnet: ${esc(D.formatNumber(positive(d.volumeMl) ?? 0, 2))} ml × ${esc(fmt(positive(d.concentrationMgMl) ?? 0))} mg/ml.`
          : d.unit === "mg"
            ? "Die Wirkstoffmenge wird berechnet, sobald Injektionsvolumen und Wirkstoffkonzentration eingetragen sind – sonst von Hand."
            : ""
      }</p>
    </section>
    <section class="card">
      <h3>Anwendung</h3>
      ${select("route", "Anwendung (optional)", d.route, routeOpts, e.route)}
      ${select("siteSelect", "Injektionsort (optional)", f.customSite ? CUSTOM : d.site, [["", "Keine Angabe"], ...siteOptions.map((o) => [o, o]), [CUSTOM, "Anderer Ort …"]], f.customSite ? "" : e.site)}
      ${f.customSite ? field("site", "Anderer Injektionsort", d.site, { placeholder: "z. B. Gesäß links", error: e.site }) : ""}
      ${needles.length ? select("needleSelect", "Kanüle (optional)", f.customNeedle ? CUSTOM : d.needle.trim(), [["", "Keine Angabe"], ...needles.map((n) => [n, n]), [CUSTOM, "Andere Kanüle …"]], f.customNeedle ? "" : e.needle) : ""}
      ${f.customNeedle ? field("needle", needles.length ? "Andere Kanüle" : "Kanüle (optional)", d.needle, { placeholder: "z. B. 25G 1″", hint: "Wird mit der Gabe gespeichert und steht beim nächsten Mal zur Auswahl.", error: e.needle }) : ""}
      ${NEEDLE_HELP}
      ${textarea("reaction", "Beobachtungen (optional)", d.reaction, "Frei beschrieben, z. B. an der Einstichstelle – die App bewertet nichts.", e.reaction)}
      ${textarea("notes", "Notiz (optional)", d.notes, "", e.notes)}
      ${f.message ? `<p class="field-error">${esc(f.message)}</p>` : ""}
      ${
        f.dupes
          ? `<div class="warn">${esc(f.dupes)}<div class="row-actions"><button class="btn primary" data-act="hrt-save" data-arg="confirmed">Trotzdem speichern</button><button class="btn" data-act="hrt-dupe-cancel">Zurück</button></div></div>`
          : `${autoSaveHtml("hrt-save", { mode: d.id ? "edit" : "new" })}<div class="row-actions"><button class="btn" data-go="super">${d.id ? "Fertig" : "Abbrechen"}</button></div>`
      }
    </section>
  </main>`;
}

// ------------------------------------------------------------------ Wirkstoffspiegel

export const DAY = 86400000;

export function sinceText(fromMs, nowMs) {
  const days = (nowMs - fromMs) / DAY;
  if (days < 1) return `vor ${D.formatNumber(days * 24, 0)} Std.`;
  return `vor ${D.formatNumber(days, 1)} Tagen`;
}

export function durationText(days) {
  return days < 1 ? `${D.formatNumber(days * 24, 0)} Std.` : `${D.formatNumber(days, 1)} Tage`;
}

export function ignoredText(ignored) {
  const counts = new Map();
  for (const i of ignored) counts.set(i.reason, (counts.get(i.reason) ?? 0) + 1);
  return [...counts.entries()].map(([r, n]) => `${n} × ${HL().IGNORE_LABELS[r]}`).join(", ");
}

export function levelChart(series, draws = []) {
  const W = 340;
  const Hh = 180;
  const L = 34;
  const R = 8;
  const T = 10;
  const B = 22;
  const x = (ms) => L + ((ms - series.fromMs) / (series.toMs - series.fromMs)) * (W - L - R);
  const y = (p) => T + (1 - p / 100) * (Hh - T - B);
  const past = series.points.filter((p) => p.atMs <= series.nowMs);
  const future = series.points.filter((p) => p.atMs >= series.nowMs);
  const line = (list) => list.map((p) => `${x(p.atMs).toFixed(1)},${y(p.percent).toFixed(1)}`).join(" ");
  const short = (ms) => D.formatDate(new Date(ms).toISOString().slice(0, 10)).slice(0, 6);
  return `<svg class="pc-chart level-chart" viewBox="0 0 ${W} ${Hh}" role="img" aria-label="Verlauf Wirkstoffspiegel in Prozent vom Höchstwert">
    ${[0, 50, 100].map((v) => `<line x1="${L}" x2="${W - R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" class="grid"/><text x="${L - 4}" y="${(y(v) + 3).toFixed(1)}" text-anchor="end">${v} %</text>`).join("")}
    <line x1="${x(series.nowMs).toFixed(1)}" x2="${x(series.nowMs).toFixed(1)}" y1="${T}" y2="${Hh - B}" class="level-now"/>
    <text x="${x(series.nowMs).toFixed(1)}" y="${T + 8}" text-anchor="middle" class="level-now__label">jetzt</text>
    ${past.length > 1 ? `<polyline points="${line(past)}" fill="none" stroke="var(--blue)" stroke-width="2" stroke-linejoin="round"/>` : ""}
    ${future.length > 1 ? `<polyline points="${line(future)}" fill="none" stroke="var(--blue)" stroke-width="2" stroke-dasharray="4 4" stroke-opacity=".6"/>` : ""}
    ${draws.map((d) => `<g class="level-draw"><line x1="${x(d.atMs).toFixed(1)}" x2="${x(d.atMs).toFixed(1)}" y1="${T}" y2="${Hh - B}"/><circle cx="${x(d.atMs).toFixed(1)}" cy="${T}" r="3"/><title>${esc(`Blutabnahme ${d.when}${d.detail ? ` · ${d.detail}` : ""}`)}</title></g>`).join("")}
    ${series.doses.map((d) => `<circle cx="${x(d.event.atMs).toFixed(1)}" cy="${y(d.percent).toFixed(1)}" r="3.5" fill="var(--orange)"><title>Gabe ${esc(D.formatDate(new Date(d.event.atMs).toISOString().slice(0, 10)))}</title></circle>`).join("")}
    <text x="${L}" y="${Hh - 6}" text-anchor="start">${esc(short(series.fromMs))}</text>
    <text x="${W - R}" y="${Hh - 6}" text-anchor="end">${esc(short(series.toMs))}</text>
  </svg>`;
}

export function levelsTab() {
  const S = X.S;
  const { events, ignored } = HL().dosesFromHrt(entries());
  const available = HL().measurandsOf(events);
  const measurand = available.includes(S.levelMeasurand) ? S.levelMeasurand : (available[0] ?? null);
  const rangeDays = S.levelRange ?? 90;
  if (!measurand) {
    return `<section class="card"><h3>Noch kein Verlauf</h3><p class="muted card__note">Der Wirkstoffspiegel wird aus deinen durchgeführten Gaben im Reiter „HRT“ gerechnet. Trage dort eine Gabe ein, z. B. Testosteron Enantat in mg.</p>
      ${ignored.length ? `<p class="muted small">Nicht berücksichtigt: ${esc(ignoredText(ignored))}.</p>` : ""}</section>`;
  }
  const nowMs = HL().nowWallClockMs();
  const series = HL().levelSeries(events, measurand, nowMs, rangeDays);
  const draws = H.drawsOf(S.catalog, S.health);
  const cal = D.lab.calibrateLevel(events, measurand, draws, nowMs);
  // Blutabnahmen als Linien im Verlauf (wie PC 1.0.465)
  const drawMarks = D.lab.drawMarkers ? D.lab.drawMarkers(draws, measurand, series.fromMs, series.toMs, HL().MEASURAND_LABELS[measurand]) : [];
  const last = HL().lastDose(events, measurand, nowMs);
  const subs = HL().substancesIn(events, measurand);
  const seg = (items, cur, act) =>
    `<div class="segmented" role="group">${items.map(([v, l]) => `<button class="${String(v) === String(cur) ? "is-active" : ""}" aria-pressed="${String(v) === String(cur)}" data-act="${act}" data-arg="${v}">${esc(l)}</button>`).join("")}</div>`;
  const label = HL().MEASURAND_LABELS[measurand];
  return `<section class="card">
      <div class="wo-head"><h3>Wirkstoffspiegel</h3><span class="tag">Modellrechnung</span></div>
      ${available.length > 1 ? seg(available.map((m) => [m, HL().MEASURAND_LABELS[m]]), measurand, "level-measurand") : ""}
      ${seg([[14, "2 Wochen"], [90, "3 Monate"], [365, "1 Jahr"]], rangeDays, "level-range")}
      <div class="level-metrics">
        <div><span class="muted small">${esc(label)} jetzt, vom Höchstwert im Zeitraum</span><strong class="level-big">${series.nowPercent === null ? "–" : esc(D.formatNumber(series.nowPercent, 0))} %</strong></div>
        ${last ? `<div><span class="muted small">Letzte Gabe · ${esc(D.formatDate(new Date(last.atMs).toISOString().slice(0, 10)))}</span><strong>${esc(sinceText(last.atMs, nowMs))}</strong></div>` : ""}
        <div><span class="muted small">Gaben im Zeitraum</span><strong>${series.doses.length}</strong></div>
        ${cal ? `<div><span class="muted small">geschätzt jetzt, angepasst an ${cal.rows.length} ${cal.rows.length === 1 ? "Blutwert" : "Blutwerte"}</span><strong>${esc(D.lab.formatLabNumber(Math.round(cal.nowEstimate * 100) / 100))} ${esc(cal.unit)}</strong></div>` : ""}
      </div>
      ${levelChart(series, drawMarks)}
      <p class="muted small"><span class="level-key level-key--line"></span> bisher · <span class="level-key level-key--forecast"></span> Fortsetzung ohne weitere Gaben · <span class="level-key level-key--dot"></span> Gabe${drawMarks.length ? ` · <span class="level-key level-key--draw"></span> Blutabnahme` : ""}</p>
      ${drawMarks.length ? `<p class="muted small level-draws">${drawMarks.slice(-3).reverse().map((d) => `Blutabnahme ${esc(d.when)}${d.detail ? ` · ${esc(d.detail)}` : ""}`).join("<br>")}</p>` : ""}
      <p class="muted small card-info">Modellrechnung aus deinen Einträgen im Reiter „HRT“ – keine Messung, keine Bewertung. Ohne Blutwerte zeigt der Verlauf nur das Verhältnis zum Höchstwert im gewählten Zeitraum.${cal ? " Mit Blutwerten aus Health wird zusätzlich ein Schätzwert in deren Einheit gezeigt (Grundspiegel + Faktor × Modell)." : " Blutwerte aus Health (Parameter mit Verknüpfung zum Wirkstoffspiegel) ergänzen einen Schätzwert in echten Einheiten."}${ignored.length ? ` Nicht berücksichtigt: ${esc(ignoredText(ignored))}.` : ""}</p>
    </section>
    ${
      cal
        ? `<section class="card"><div class="wo-head"><h3>Abgleich mit Blutwerten</h3><span class="tag">Health · ${esc(cal.unit)}</span></div>
      <div class="table-scroll"><table class="data-table"><thead><tr><th>Blutabnahme</th><th class="tnum">gemessen</th><th class="tnum">Modell (angepasst)</th></tr></thead><tbody>
      ${cal.rows.map((r) => `<tr><td>${esc(D.formatDate(r.date))}${r.time ? ` <span class="muted small">${esc(r.time)}</span>` : ""}</td><td class="tnum">${esc(D.lab.formatLabNumber(r.measured))}</td><td class="tnum">${esc(D.lab.formatLabNumber(Math.round(r.estimated * 100) / 100))}</td></tr>`).join("")}
      </tbody></table></div>
      <p class="muted small card__note">Das Modell wird an die gemessenen Werte angepasst (ein Wert: nur Faktor; ab zwei Werten zusätzlich ein Grundspiegel). Trotzdem eine Schätzung, keine Messung.</p></section>`
        : ""
    }
    ${doseContextHtml(entries(), events, measurand)}
    <section class="card"><div class="wo-head"><h3>Gerechnet mit</h3><span class="tag">Richtwerte</span></div>
      <div class="table-scroll"><table class="data-table"><thead><tr><th>Art</th><th class="tnum">Wirkstoffanteil</th><th class="tnum">Höchstwert nach</th><th class="tnum">Halbwertszeit</th></tr></thead><tbody>
      ${subs.map((s) => `<tr><td>${esc(s.name)}${s.note ? `<br><span class="muted small">${esc(s.note)}</span>` : ""}</td><td class="tnum">${esc(D.formatNumber(s.esterFraction * s.bioavailability * 100, 0))} %</td><td class="tnum">${esc(durationText(s.tmaxDays))}</td><td class="tnum">${esc(durationText(s.halfLifeDays))}</td></tr>`).join("")}
      </tbody></table></div>
      <p class="muted small card__note">Werte aus Fachinformationen und Literatur; sie schwanken von Person zu Person deutlich. Der Wirkstoffanteil berücksichtigt den Ester und, wo nötig, die Aufnahme ins Blut.</p>
    </section>`;
}

// ------------------------------------------------------------------ Wirkstoffrechner

export let rowCounter = 0;

export const newRow = (name = "", mgPerMl = "") => ({ key: `c${(rowCounter += 1)}`, name, mgPerMl });

export function calcState() {
  const S = X.S;
  if (!S.calc) S.calc = { rows: [newRow()], volume: "", target: "", weekMode: "weekly", perInjection: "", weeklyTarget: "", intervalDays: "", vial: "", powderMg: "", solventMl: "" };
  return S.calc;
}

export function intervalText(days) {
  const hours = Math.round(days * 24 * 10) / 10;
  return `${fmt(days, 2)} ${days === 1 ? "Tag" : "Tage"}${Number.isInteger(days) ? "" : ` (${fmt(hours, 1)} Stunden)`}`;
}

export function calcInput(k, label, value, unit, placeholder = "") {
  return `<div class="field"><label for="calc-${k}">${esc(label)}</label><div class="input-row"><input id="calc-${k}" type="text" inputmode="decimal" data-calc="${k}" value="${esc(value)}" ${placeholder ? `placeholder="${esc(placeholder)}"` : ""} autocomplete="off"><span class="unit">${esc(unit)}</span></div></div>`;
}

export function calculatorTab() {
  const c = calcState();
  const prods = products();
  const ingredients = c.rows.flatMap((r) => {
    const v = positive(r.mgPerMl);
    return v === null ? [] : [{ name: r.name.trim() || "Wirkstoff", mgPerMl: v }];
  });
  const total = DC().totalConcentration(ingredients);
  const volumeMl = positive(c.volume);
  const amounts = ingredients.length && volumeMl !== null ? DC().amountsForVolume(ingredients, volumeMl) : null;
  const targetMg = positive(c.target);
  const neededMl = ingredients.length && targetMg !== null ? DC().volumeForAmount(ingredients, targetMg) : null;
  const vialMl = positive(c.vial);
  const vialContent = ingredients.length && vialMl !== null ? DC().amountsForVolume(ingredients, vialMl) : null;
  const perVial = vialMl !== null && volumeMl !== null ? DC().dosesPerVial(vialMl, volumeMl) : null;
  const perInj = positive(c.perInjection);
  const interval = positive(c.intervalDays);
  const weeklyMg = positive(c.weeklyTarget);
  const wm = c.weekMode;
  const week =
    wm === "weekly"
      ? perInj !== null && interval !== null ? { weekly: DC().weeklyDose(perInj, interval), perInj, interval } : null
      : wm === "interval"
        ? perInj !== null && weeklyMg !== null ? { weekly: weeklyMg, perInj, interval: DC().intervalForWeeklyDose(perInj, weeklyMg) } : null
        : weeklyMg !== null && interval !== null ? { weekly: weeklyMg, perInj: DC().perInjectionForWeeklyDose(weeklyMg, interval), interval } : null;
  const mlFor = (mg) => (mg !== null && total > 0 ? mg / total : null);
  const pm = positive(c.powderMg);
  const sm = positive(c.solventMl);
  const powderConc = pm !== null && sm !== null ? DC().concentrationFromPowder(pm, sm) : null;
  const modes = [
    ["weekly", "Wochendosis aus Intervall"],
    ["interval", "Intervall aus Wochendosis"],
    ["perInjection", "Menge je Injektion"],
  ];
  return `<section class="card">
      <h3>Wirkstoffe der Lösung</h3>
      <p class="card__note">Konzentration je Wirkstoff in mg je ml – bei Mischungen mehrere Zeilen. Ein gespeichertes Präparat aus dem Reiter „HRT“ lässt sich übernehmen.</p>
      ${prods.length ? `<div class="field"><label for="calc-product">Gespeichertes Präparat übernehmen</label><select id="calc-product" data-calc="product"><option value="">Präparat wählen …</option>${prods.map((p) => `<option value="${esc(p.id)}">${esc(HR().productLabel(p) + (p.concentrationMgMl !== null ? ` – ${fmt(p.concentrationMgMl)} mg/ml` : " – ohne Konzentration"))}</option>`).join("")}</select></div>` : ""}
      ${c.rows
        .map(
          (r, i) => `<div class="calc-row">
        <div class="field"><label>Wirkstoff ${i + 1} (optional)</label><input id="calc-${r.key}-name" type="text" data-calcrow="${r.key}" data-f="name" value="${esc(r.name)}" placeholder="z. B. Testosteron Enantat" autocomplete="off"></div>
        <div class="field"><label>Konzentration</label><div class="input-row"><input id="calc-${r.key}-conc" type="text" inputmode="decimal" data-calcrow="${r.key}" data-f="mgPerMl" value="${esc(r.mgPerMl)}" autocomplete="off"><span class="unit">mg/ml</span></div></div>
        <button class="btn sm" data-act="calc-row-remove" data-arg="${r.key}" aria-label="Wirkstoff ${i + 1} entfernen">✕</button>
      </div>`,
        )
        .join("")}
      <div class="row-actions"><button class="btn sm" data-act="calc-row-add">+ Wirkstoff hinzufügen</button></div>
      ${ingredients.length > 1 ? `<p class="muted small">Gesamtkonzentration: ${esc(fmt(total))} mg je ml.</p>` : ""}
    </section>
    <section class="card"><h3>Wirkstoffmenge aus Volumen</h3>
      ${calcInput("volume", "Menge der Lösung", c.volume, "ml", "z. B. 0,5")}
      ${
        amounts
          ? `<table class="data-table"><tbody>
        ${amounts.items.length > 1 ? amounts.items.map((it) => `<tr><td>${esc(it.name)}</td><td class="tnum">${esc(fmt(it.mg))} mg</td></tr>`).join("") : ""}
        <tr class="calc-total"><td>${esc(amounts.items.length > 1 ? "Summe Wirkstoff" : (amounts.items[0]?.name ?? "Wirkstoff"))}</td><td class="tnum">${esc(fmt(amounts.totalMg))} mg</td></tr>
        <tr><td>U-100-Insulinspritze</td><td class="tnum">${esc(fmt(DC().insulinUnits(volumeMl ?? 0), 1))} Einheiten</td></tr></tbody></table>`
          : `<p class="muted small">Konzentration oben und Menge der Lösung eintragen.</p>`
      }
    </section>
    <section class="card"><h3>Volumen für eine Wirkstoffmenge</h3>
      ${calcInput("target", ingredients.length > 1 ? "Gewünschte Wirkstoffmenge (Summe)" : "Gewünschte Wirkstoffmenge", c.target, "mg")}
      ${neededMl !== null ? `<p>${esc(fmt(targetMg ?? 0))} mg ÷ ${esc(fmt(total))} mg/ml = <strong>${esc(D.formatNumber(neededMl, 2))} ml</strong> <span class="muted small">(${esc(fmt(neededMl))} ml · ${esc(fmt(DC().insulinUnits(neededMl), 1))} Einheiten auf einer U-100-Insulinspritze)</span></p>` : `<p class="muted small">Konzentration oben und gewünschte Wirkstoffmenge eintragen.</p>`}
    </section>
    <section class="card"><h3>Wochendosis und Injektionsintervall</h3>
      <p class="card__note">Wochendosis = Wirkstoffmenge je Injektion × 7 ÷ Intervall (alle X Tage). Mit einer Konzentration oben wird zusätzlich das Volumen angezeigt.</p>
      <div class="segmented" role="radiogroup">${modes.map(([v, l]) => `<button role="radio" aria-checked="${v === wm}" class="${v === wm ? "is-active" : ""}" data-act="calc-mode" data-arg="${v}">${l}</button>`).join("")}</div>
      ${wm !== "perInjection" ? calcInput("perInjection", "Wirkstoffmenge je Injektion", c.perInjection, "mg") : ""}
      ${wm !== "weekly" ? calcInput("weeklyTarget", "Gewünschte Wochendosis", c.weeklyTarget, "mg") : ""}
      ${wm !== "interval" ? calcInput("intervalDays", "Injektion alle", c.intervalDays, "Tage", "z. B. 3,5") : ""}
      ${wm !== "perInjection" && amounts ? `<p class="small"><button class="linkbtn" data-act="calc-take" data-arg="${esc(numberToInput(amounts.totalMg, 3))}">${esc(fmt(amounts.totalMg))} mg aus „Wirkstoffmenge aus Volumen“ übernehmen</button></p>` : ""}
      ${
        week && week.weekly !== null && week.perInj !== null && week.interval !== null
          ? `<table class="data-table"><tbody>
        <tr class="${wm === "weekly" ? "calc-total" : ""}"><td>Wochendosis</td><td class="tnum">${esc(fmt(week.weekly))} mg${mlFor(week.weekly) !== null ? `<br><span class="muted small">${esc(D.formatNumber(mlFor(week.weekly), 2))} ml je Woche</span>` : ""}</td></tr>
        <tr class="${wm === "perInjection" ? "calc-total" : ""}"><td>Je Injektion</td><td class="tnum">${esc(fmt(week.perInj))} mg${mlFor(week.perInj) !== null ? `<br><span class="muted small">${esc(D.formatNumber(mlFor(week.perInj), 2))} ml · ${esc(fmt(DC().insulinUnits(mlFor(week.perInj)), 1))} Einheiten U-100</span>` : ""}</td></tr>
        <tr class="${wm === "interval" ? "calc-total" : ""}"><td>Intervall</td><td class="tnum">alle ${esc(intervalText(week.interval))}</td></tr>
        <tr><td>Injektionen je Woche</td><td class="tnum">${esc(fmt(DC().injectionsPerWeek(week.interval) ?? 0, 2))}</td></tr></tbody></table>`
          : `<p class="muted small">${wm === "weekly" ? "Wirkstoffmenge je Injektion und Intervall eintragen." : wm === "interval" ? "Gewünschte Wochendosis und Wirkstoffmenge je Injektion eintragen." : "Gewünschte Wochendosis und Intervall eintragen."}</p>`
      }
    </section>
    <section class="card"><h3>Inhalt einer Ampulle</h3>
      ${calcInput("vial", "Ampullenvolumen", c.vial, "ml")}
      ${
        vialContent
          ? `<p>Wirkstoff in der Ampulle: <strong>${esc(fmt(vialContent.totalMg))} mg</strong>${vialContent.items.length > 1 ? ` <span class="muted small">(${vialContent.items.map((it) => `${esc(it.name)} ${esc(fmt(it.mg))} mg`).join(" · ")})</span>` : ""}
        ${perVial ? `<br>Bei ${esc(fmt(volumeMl ?? 0))} ml je Gabe: ${perVial.doses} ${perVial.doses === 1 ? "ganze Gabe" : "ganze Gaben"}${perVial.restMl > 0 ? `, Rest ${esc(fmt(perVial.restMl))} ml` : ""}.` : ""}</p>`
          : `<p class="muted small">Konzentration oben und Ampullenvolumen eintragen.</p>`
      }
    </section>
    <section class="card"><h3>Pulver auflösen</h3>
      <p class="muted small">Konzentration nach dem Auflösen = Pulvermenge ÷ Lösungsmittel.</p>
      <div class="lab-row__grid">${calcInput("powderMg", "Pulvermenge (Wirkstoff)", c.powderMg, "mg")}${calcInput("solventMl", "Lösungsmittel", c.solventMl, "ml")}</div>
      ${powderConc !== null ? `<p>Konzentration: <strong>${esc(fmt(powderConc))} mg je ml</strong> <button class="linkbtn" data-act="calc-powder-take" data-arg="${esc(numberToInput(powderConc, 3))}">Als Konzentration oben übernehmen</button></p>` : ""}
      <p class="card__note">Reiner Rechner: Es wird nichts gespeichert und nichts empfohlen. Ergebnisse auf 0,001 gerundet (Volumen zusätzlich auf 0,01 ml); U-100: 100 Einheiten = 1 ml.</p>
    </section>`;
}

// ------------------------------------------------------------------ Checkliste

export function checklistTab() {
  const S = X.S;
  const list = SD.checklistOf(S.catalog, S.super);
  const anyDone = CL().CHECKLIST_SECTIONS.some((s) => list[s.id].some((i) => i.done));
  const editing = S.chkEdit ?? null;
  const item = S.chkItem ?? null;
  const sections = CL()
    .CHECKLIST_SECTIONS.map((s) => {
      const items = list[s.id];
      const p = CL().progress(items);
      const isEdit = editing === s.id;
      return `<section class="card hrt-check">
      <div class="wo-head"><h3>${esc(s.title)}</h3><span class="tag">${p.done}/${p.total}</span></div>
      <p class="muted small">${esc(s.intro)}</p>
      ${items.length ? "" : `<p class="muted small">Keine Punkte. Über „Bearbeiten“ hinzufügen.</p>`}
      <ul class="hrt-check__list">${items
        .map((it, i) => {
          if (item && item.section === s.id && item.id === it.id) {
            return `<li class="is-editing" ${autoAttrs("chk-edit")}><input type="text" data-chk="edit" value="${esc(item.text)}" maxlength="${CL().ITEM_MAX_LENGTH}" aria-label="Punkt bearbeiten">
            ${autoSaveHtml("chk-edit-save", { note: "" })}<div class="row-actions"><button class="btn sm" data-act="chk-edit-cancel">Fertig</button></div></li>`;
          }
          return `<li class="${it.done ? "is-done" : ""}"><label class="hrt-check__item"><input type="checkbox" data-chk="toggle" data-section="${s.id}" data-id="${esc(it.id)}" ${it.done ? "checked" : ""}><span>${esc(it.text)}</span></label>
          ${
            isEdit
              ? `<div class="row-actions">
            <button class="btn sm" data-act="chk-edit" data-arg="${s.id}|${esc(it.id)}">Bearbeiten</button>
            <button class="btn sm" data-act="chk-move" data-arg="${s.id}|${esc(it.id)}|-1" ${i === 0 ? "disabled" : ""} aria-label="Nach oben">↑</button>
            <button class="btn sm" data-act="chk-move" data-arg="${s.id}|${esc(it.id)}|1" ${i === items.length - 1 ? "disabled" : ""} aria-label="Nach unten">↓</button>
            <button class="btn sm danger" data-act="chk-remove" data-arg="${s.id}|${esc(it.id)}">Löschen</button></div>`
              : ""
          }</li>`;
        })
        .join("")}</ul>
      ${isEdit ? `<div class="row-actions"><input type="text" data-chk="new" value="${esc(S.chkNew ?? "")}" maxlength="${CL().ITEM_MAX_LENGTH}" placeholder="Neuer Punkt" aria-label="Neuer Punkt in ${esc(s.title)}"><button class="btn sm" data-act="chk-add" data-arg="${s.id}">+ Hinzufügen</button></div>` : ""}
      <div class="row-actions">
        <button class="linkbtn" data-act="chk-editmode" data-arg="${s.id}">${isEdit ? "Bearbeiten beenden" : "Bearbeiten"}</button>
        ${p.done ? `<button class="linkbtn" data-act="chk-reset" data-arg="${s.id}">Häkchen zurücksetzen</button>` : ""}
        ${isEdit ? `<button class="linkbtn danger" data-act="chk-template" data-arg="${s.id}">Vorlage wiederherstellen</button>` : ""}
      </div>
    </section>`;
    })
    .join("");
  return `<section class="card">
      <div class="wo-head"><h3>Checkliste Injektion</h3>${anyDone ? `<button class="btn sm" data-act="chk-reset" data-arg="">Alle Häkchen zurücksetzen</button>` : ""}</div>
      <p class="card__note">Allgemeine Punkte zu Hygiene und Sicherheit – keine ärztliche Anleitung und keine Dosierungsangaben. Maßgeblich sind die Anweisungen deiner Ärztin bzw. deines Arztes und die Packungsbeilage. Alle Punkte lassen sich über „Bearbeiten“ ändern, ergänzen, sortieren und löschen; Häkchen bleiben gespeichert, bis du sie zurücksetzt. Im Notfall: 112.</p>
    </section>${sections}`;
}
