// Jumyō Stark Prinzip Mobil – Body & Longevity (1.3.0): letzte Werte je Bereich wie am PC
// (Verlauf → „… – letzte Werte“), Verlauf je Messgröße, Werte erfassen und an den PC senden.

import { viewTrainingSection } from "./training.js";
import { isPrime, primeTabList, viewHasTab, viewTabList } from "./primemode.js";
import * as B from "./bodydata.js";
import * as BP from "./bodyparity.js";
import * as D from "./pcdomain.js";
import { appDay } from "./appday.js";
import { ageOn, longevityTabHtml } from "./longevityview.js";
import { spiroCardHtml } from "./spiroview.js";
import { guideFigureHtml } from "./functionguide.js";
import { protocolsTabHtml } from "./protocolsview.js";
import { dotHtml, openTabsOf } from "./openitems.js";
import { autoAttrs, autoSaveHtml } from "./autosave.js";
import { gripActions, gripLatestText, gripPanelHtml, initGrip } from "./gripview.js";
import { heartActions, heartFieldsHtml, initHeartFields } from "./heartfields.js";
import { weightJumpNoteHtml } from "./connections.js";
import { stopwatchHtml } from "./stopwatch.js";
import { coreToggleHtml, dashActions, dashboardTabHtml } from "./bodydash.js";

let X = null; // { S, esc, header, toast, store, uuid, rerender, go, confirmTwice }

export function initBody(ctx) {
  X = ctx;
  initHeartFields(ctx);
  // Griffkraft unter „Fitness & Longevity“ (1.145.0): „Öffnen“ im Verlauf springt zum Tag
  initGrip({
    ...ctx,
    openGripDay: (date) => {
      autoSave();
      S().day = B.dayForm(X.S.catalog, S().local, date);
      X.rerender();
      requestAnimationFrame(() => document.getElementById("grip-panel")?.scrollIntoView({ block: "start" }));
    },
  });
  // Bereich verlassen (z. B. von Umfänge zu Vitalwerte): ungespeicherte Werte sofort sichern (1.40.0)
  document.addEventListener("focusout", (ev) => {
    const from = ev.target?.closest?.(".body-entry section[id^='be-']");
    if (!from || !S()?.day?.dirty) return;
    const to = ev.relatedTarget;
    if (to instanceof Node && from.contains(to)) return;
    setTimeout(() => {
      if (autoSave()) rerenderKeepFocus();
    }, 0);
  });
}

/**
 * Speichert die Tageserfassung ohne die Ansicht zu wechseln, sofern etwas geändert wurde.
 * Rückgabe: true, wenn gespeichert wurde (dann ist das Formular neu vorbelegt).
 */
function autoSave() {
  const st = S();
  const d = st?.day;
  if (!d?.dirty) return false;
  for (const [id, v] of Object.entries(derivedFor(d))) {
    if (metricById(id)) d.values[id] = String(v.value).replace(".", ",");
  }
  const r = B.saveDay(X.S.catalog, st.local, d, { uuid: () => X.uuid(), now: new Date() });
  if (Object.keys(r.errors).length) {
    d.errors = r.errors;
    X.toast(`Nicht gespeichert: bitte ${Object.keys(r.errors).length === 1 ? "einen Wert" : `${Object.keys(r.errors).length} Werte`} prüfen.`, true);
    return true;
  }
  void persist();
  // Gewählte Messmethode, Uhrzeit und Bedingung bleiben stehen, auch wenn im Abschnitt noch kein Wert
  // gespeichert ist (1.258.0 – vorher gingen sie beim Wechsel ins nächste Feld verloren)
  const fresh = B.dayForm(X.S.catalog, st.local, d.date);
  const keep = (a, b) => ({ ...a, ...Object.fromEntries(Object.entries(b ?? {}).filter(([, v]) => v)) });
  st.day = { ...fresh, methods: keep(fresh.methods, d.methods), times: keep(fresh.times, d.times), conditions: keep(fresh.conditions, d.conditions) };
  const parts = [r.saved ? `${r.saved} ${r.saved === 1 ? "Wert" : "Werte"} gespeichert` : "", r.removed ? `${r.removed} entfernt` : ""].filter(Boolean);
  if (parts.length) X.toast(parts.join(", "));
  return true;
}

/** „Werte erfassen“ für heute öffnen, optional direkt beim Bereich (z. B. „circumference“). */
export function bodyOpenEntry(category = null) {
  if (!S().day || S().day.date !== today() || !S().day.dirty) S().day = B.dayForm(X.S.catalog, S().local, today());
  X.go("body-entry");
  // Messgröße direkt (1.344.0, z. B. „Test eintragen“ aus der 21-Tage-Challenge): Feld zeigen und fokussieren
  if (category && /^[0-9a-f]{8}-[0-9a-f-]{27}$/.test(category)) {
    requestAnimationFrame(() => {
      const f = document.querySelector(`input[data-bd="value"][data-id="${category}"]`);
      if (!f) return;
      f.closest("details")?.setAttribute("open", "");
      f.scrollIntoView({ block: "center" });
      f.focus({ preventScroll: true });
    });
  } else if (category) requestAnimationFrame(() => document.getElementById(`be-${category}`)?.scrollIntoView({ block: "start" }));
}

/** Aufruf beim Verlassen der Ansicht „Werte erfassen“: Geändertes sichern. */
export function bodyLeave() {
  autoSave();
}

export function bodyState(local) {
  return { local: local || B.emptyBodyLocal(), form: null, day: null };
}

const S = () => X.S.body;
const esc = (v) => X.esc(v);
const pad = (n) => String(n).padStart(2, "0");
const today = () => appDay();
const fmtNum = (v, d = 1) =>
  v === null || v === undefined ? "–" : (Math.round(v * 10 ** d) / 10 ** d).toLocaleString("de-DE", { minimumFractionDigits: d, maximumFractionDigits: d });
const fmtDate = (iso) => {
  const [y, m, d] = String(iso).split("-");
  return `${d}.${m}.${y}`;
};
const fmtShort = (iso) => {
  const [, m, d] = String(iso).split("-");
  return `${d}.${m}.`;
};
/** Feste Nachkommastellen („95,0“), damit alle Werte untereinander gleich aussehen (1.414.0) */
const fmtFix = (v, d = 1) => D.formatNumber(Number(v), d ?? 1);
const metrics = () => X.S.catalog?.body?.metrics ?? [];
const metricById = (id) => metrics().find((m) => m.id === id);

async function persist() {
  try {
    await X.store.set("body", S().local);
  } catch (e) {
    X.toast("Speichern auf dem Gerät fehlgeschlagen: " + e.message, true);
  }
}

function blankForm(metricId) {
  return { metricId: metricId ?? metrics()[0]?.id ?? "", date: today(), time: "", value: "", method: "", condition: "", notes: "", editId: null };
}

// ------------------------------------------------------------------ Formular „Wert erfassen“

function metricOptions(selected) {
  return B.metricSections(metrics())
    .flatMap((s) =>
      s.groups.map(
        (g) => `<optgroup label="${esc(g.label ? `${s.label} – ${g.label}` : s.label)}">${g.metrics
          .map((m) => `<option value="${esc(m.id)}" ${m.id === selected ? "selected" : ""}>${esc(m.name)} (${esc(m.unit)})</option>`)
          .join("")}</optgroup>`,
      ),
    )
    .join("");
}

/** Auswahl der Messbedingung (1.171.0, wie PC 1.0.236). */
function conditionSelect(attr, value, label = "Messbedingung") {
  return `<label class="field"><span>${esc(label)}</span><select ${attr}><option value="">Keine Angabe</option>${B.CONDITION_KEYS.map(
    (k) => `<option value="${k}" ${value === k ? "selected" : ""}>${esc(B.CONDITION_LABELS[k])}</option>`,
  ).join("")}</select></label>`;
}

function formCard({ fixed = false } = {}) {
  const st = S();
  if (!st.form) st.form = blankForm(fixed ? X.S.arg : undefined);
  const f = st.form;
  const m = metricById(f.metricId);
  const values = m ? B.allValues(X.S.catalog, st.local).get(m.id) : [];
  const methods = B.methodsFor(values);
  return `<section class="card" id="body-form" ${autoAttrs("body-form", f.editId ? "edit" : "new")}><h3>${f.editId ? "Wert ändern" : "Wert erfassen"}</h3>
    ${
      fixed
        ? ""
        : `<label class="field"><span>Messgröße</span><select data-bf="metricId" data-autosave-skip>${metricOptions(f.metricId)}</select></label>`
    }
    <div class="grid2">
      <label class="field"><span>Datum</span><input type="date" data-bf="date" value="${esc(f.date)}" max="${today()}"></label>
      <label class="field"><span>Uhrzeit (optional)</span><input type="time" data-bf="time" value="${esc(f.time)}"></label>
    </div>
    <label class="field"><span>${esc(m?.name ?? "Wert")}${m ? ` (${esc(m.unit)})` : ""}</span>
      <span class="sw-box sw-box--form"><input type="text" inputmode="decimal" data-bf="value" required value="${esc(f.value)}" placeholder="${m ? `${fmtNum(m.min_value, m.decimals)} – ${fmtNum(m.max_value, m.decimals)}` : ""}">${m ? stopwatchHtml(m.unit, "bf", m.name) : ""}</span></label>
    <label class="field"><span>Messmethode (optional)</span>
      <input type="text" data-bf="method" list="body-methods" value="${esc(f.method)}" placeholder="z. B. Waage, InBody, Labor"></label>
    <datalist id="body-methods">${methods.map((x) => `<option value="${esc(x)}">`).join("")}</datalist>
    ${conditionSelect('data-bf="condition"', f.condition ?? "", "Messbedingung (optional)")}
    <label class="field"><span>Notiz (optional)</span><input type="text" data-bf="notes" value="${esc(f.notes)}"></label>
    <p class="muted small card__note">Je Messgröße und Tag gilt ein Wert – ein vorhandener Wert dieses Tages wird ersetzt.</p>
    ${autoSaveHtml("body-save", { mode: f.editId ? "edit" : "new" })}
    ${f.editId ? `<button class="btn ghost block" data-act="body-cancel">Fertig</button>` : ""}
  </section>`;
}

// ------------------------------------------------------------------ Ansicht „Body & Longevity“

/**
 * Reiter „Überblick“ (1.77.0, wie am PC 1.0.163: erster Reiter und Standard), „Erfassen“ und „Check-Ins“
 * (Check-Ins seit 1.60.0 hier statt im Training, wie am PC 1.0.159).
 */
export const BODY_TABS = [
  ["overview", "Überblick"],
  // 1.191.0 wie am PC 1.0.258: alle Werte als Kacheln mit Verlauf
  ["dashboard", "Dashboard"],
  // 1.79.0: Longevity-Protokolle wie am PC 1.0.165
  ["protocols", "Protocols"],
  ["entry", "Erfassen"],
  // Check-Ins und Posing seit 1.230.0 unter Training → Stage (wie PC 1.0.299)
  // 1.90.0 wie am PC
  // 1.229.0: „Zeiträume vergleichen“ steht im Verlauf (wie PC 1.0.298)
  ["history", "Verlauf"],
  ["lifestyle", "Lebensstil"],
  ["metrics", "Messgrößen"],
];
const BODY_TAB_IDS = new Set(BODY_TABS.map(([v]) => v));

// Oranger Punkt am Reiter mit offenen Punkten für heute (1.109.0, z. B. „Erfassen“ am Morgen)
const bodyTabsHtml = (tab, marks = openTabsOf("body")) =>
  `<nav class="tabs" aria-label="Body &amp; Longevity">${primeTabList("body", viewTabList("body", BODY_TABS), tab).map(
    ([v, l]) => `<button class="tab ${v === tab ? "active" : ""}" data-act="body-tab" data-arg="${v}" ${v === tab ? 'aria-current="page"' : ""}>${esc(l)}${marks.has(v) ? dotHtml() : ""}</button>`,
  ).join("")}</nav>`;

export function viewBody() {
  // Alte Verweise auf Check-Ins und Posing (seit 1.230.0 unter Training → Stage) dorthin umlenken
  if (X.S.bodyTab === "checkins" || X.S.bodyTab === "posing") {
    X.S.trainTab = X.S.bodyTab;
    X.S.bodyTab = "overview";
    X.S.view = "training";
    return viewTrainingSection();
  }
  const st = S();
  // Erfassen | Auswerten (1.323.0, wie PC 1.0.385): Reiter der anderen Ansicht → erster Reiter dieser
  // („Erfassen“ öffnet zuerst)
  const tab = BODY_TAB_IDS.has(X.S.bodyTab) && viewHasTab("body", X.S.bodyTab) ? X.S.bodyTab : viewTabList("body", BODY_TABS)[0][0];
  // Zurück an der Challenge angekommen: Hinweis „Zurück zur Challenge“ ausblenden (1.344.0)
  if (tab === "protocols") X.S.btmReturn = null;
  const head = X.header("Body & Longevity", { back: "home" });
  const nav = bodyTabsHtml(tab);
  if (tab === "overview" || tab === "protocols") {
    let body;
    try {
      // Prime (1.219.0, wie PC 1.0.285): Überblick nur Gewicht, Körperfett, Taille mit Trend
      body =
        tab === "protocols"
          ? protocolsTabHtml()
          : isPrime() && X.S.catalog?.body
            ? dashboardTabHtml({ only: D.appMode.PRIME_BODY_METRICS, title: "Gewicht, Körperfett, Taille" })
            : longevityTabHtml();
      // Spiroergometrie (1.262.0, wie PC 1.0.325): im Überblick, auch in Prime
      if (tab === "overview") body += spiroCardHtml();
    } catch (e) {
      console.error(e);
      body = `<section class="card"><p class="warn">Der Reiter konnte nicht angezeigt werden: ${esc(e.message)}</p></section>`;
    }
    return `${head}<main class="wrap">${nav}${body}</main>`;
  }
  if (tab === "dashboard") {
    let body;
    try {
      body = X.S.catalog?.body
        ? dashboardTabHtml()
        : `<section class="card"><p class="small">Für das Dashboard bitte einmal eine neue Exportdatei vom PC laden.</p></section>`;
    } catch (e) {
      console.error(e);
      body = `<section class="card"><p class="warn">Der Reiter konnte nicht angezeigt werden: ${esc(e.message)}</p></section>`;
    }
    return `${head}<main class="wrap">${nav}${body}</main>`;
  }
  if (["history", "lifestyle", "metrics"].includes(tab) && (X.S.catalog?.body || tab === "lifestyle")) {
    let body;
    try {
      body = {
        history: () => latestCardsHtml() + BP.historyTab() + (isPrime() ? "" : BP.compareTab()),
        lifestyle: BP.lifestyleTab,
        metrics: BP.metricsTab,
      }[tab]();
    } catch (e) {
      console.error(e);
      body = `<section class="card"><p class="warn">Der Reiter konnte nicht angezeigt werden: ${esc(e.message)}</p></section>`;
    }
    return `${head}<main class="wrap">${nav}${body}</main>`;
  }
  if (!X.S.catalog?.body) {
    return `${head}<main class="wrap">${nav}<section class="card"><p class="small">Für die Körperwerte bitte einmal eine neue Exportdatei vom PC laden (am PC Import/Export → „Für die Handy-App exportieren“, dann hier unter Import/Export „Neue Exportdatei laden“).</p></section></main>`;
  }
  const open = B.unsentBody(st.local);
  return `${head}<main class="wrap">${nav}
    ${
      open
        ? `<section class="card hl"><div class="wo-head"><h3>${open} ${open === 1 ? "Wert" : "Werte"} noch nicht am PC</h3></div>
          <button class="btn block" data-go="send">An den PC senden</button></section>`
        : ""
    }
    <button class="btn primary block big-entry" data-act="body-day-open">Werte erfassen<small>Alle Messgrößen eines Tages auf einen Blick</small></button>
    ${gripCardHtml()}
  </main>`;
}

/**
 * „… – letzte Werte“ je Bereich: seit 1.414.0 im Verlauf statt beim Erfassen (wie am PC) – vor der
 * Messung sollen die alten Werte nicht zu sehen sein (Wunsch des Nutzers 02.01.2027).
 */
function latestCardsHtml() {
  const all = B.allValues(X.S.catalog, S().local);
  const withData = metrics().filter((m) => all.get(m.id)?.length);
  return B.metricSections(withData, { categories: B.SUMMARY_CATEGORIES })
    .map(
      (sec) => `<section class="card"><h3>${esc(sec.label)} – letzte Werte</h3>
      ${sec.groups
        .map(
          (g) => `${g.label ? `<p class="body-sub">${esc(g.label)}</p>` : ""}<div class="latest">
          ${g.metrics.map((m) => latestRow(m, all.get(m.id))).join("")}</div>`,
        )
        .join("")}
    </section>`,
    )
    .join("");
}

function latestRow(m, values) {
  const l = B.latestOf(m, values);
  const hint = B.metricHint(m);
  const open = values?.some((v) => v.local && !v.sent);
  const sign = (d) => (d > 0 ? "+" : d < 0 ? "−" : "±");
  return `<button class="latest-row" data-go="body-metric" data-arg="${esc(m.id)}" ${hint ? `title="${esc(hint)}"` : ""}>
    <span class="latest-row__name">${esc(m.name)}${hint ? ` <span class="info" aria-hidden="true">ⓘ</span>` : ""}${open ? ` <span class="tag">offen</span>` : ""}</span>
    <span class="latest-row__value">${l ? `${fmtNum(l.value, m.decimals)} ${esc(m.unit)}` : "–"}</span>
    <span class="latest-row__meta muted small">${l?.change ? `${sign(l.change.delta)}${fmtNum(Math.abs(l.change.delta), m.decimals)} · ` : ""}${l ? fmtShort(l.date) : ""}</span>
  </button>`;
}

// ------------------------------------------------------------------ Ansicht „Verlauf“ einer Messgröße

export function viewBodyMetric() {
  const st = S();
  const m = metricById(X.S.arg);
  if (!m) return viewBody();
  if (st.form && st.form.metricId !== m.id) st.form = null;
  const values = B.allValues(X.S.catalog, st.local).get(m.id) ?? [];
  const hint = B.metricHint(m);
  const l = B.latestOf(m, values);
  return `${X.header(m.name, { back: "body" })}<main class="wrap">
    ${hint ? `<section class="card"><p class="small">${esc(hint)}</p></section>` : ""}
    ${guideFigureHtml(m.id)}
    <section class="card"><div class="wo-head"><h3>Verlauf</h3>${l ? `<span class="tag">${fmtNum(l.value, m.decimals)} ${esc(m.unit)}</span>` : ""}</div>
      ${values.length > 1 ? chart(m, values) : `<p class="muted small">Für einen Verlauf werden mindestens zwei Werte benötigt.</p>`}
      ${values.length > 1 ? facts(m, values) : ""}
      <p class="small">${coreToggleHtml(m.id)}</p>
    </section>
    ${formCard({ fixed: true })}
    <section class="card"><h3>Werte</h3>
      ${
        values.length
          ? `<div class="list">${values
              .map(
                (v) => `<div class="meal-item body-value"><span><b>${fmtNum(v.row.value, m.decimals)} ${esc(m.unit)}</b>
                  <span class="muted small">${fmtDate(v.row.date)}${v.row.time ? `, ${esc(v.row.time)} Uhr` : ""}${v.row.method ? ` · ${esc(v.row.method)}` : ""}${v.row.condition ? ` · ${esc(B.CONDITION_SHORT[v.row.condition] ?? "")}` : ""}${v.row.notes ? ` · ${esc(v.row.notes)}` : ""}</span></span>
                  <span class="row">${v.local && !v.sent ? `<span class="tag">offen</span>` : ""}<button class="btn sm" data-act="body-edit" data-arg="${esc(v.row.id)}">Ändern</button>
                    <button class="btn sm ghost" data-act="body-remove" data-arg="${esc(v.row.id)}">Löschen</button></span></div>`,
              )
              .join("")}</div>`
          : `<p class="empty">Noch keine Werte.</p>`
      }
    </section>
  </main>`;
}

function facts(m, values) {
  const asc = [...values].reverse();
  const first = asc[0].row;
  const last = asc[asc.length - 1].row;
  const nums = asc.map((v) => v.row.value);
  const d = Math.round((last.value - first.value) * 10 ** m.decimals) / 10 ** m.decimals;
  const sign = d > 0 ? "+" : d < 0 ? "−" : "±";
  return `<div class="body-facts small">
    <span>Seit ${fmtDate(first.date)}: <b>${sign}${fmtNum(Math.abs(d), m.decimals)} ${esc(m.unit)}</b></span>
    <span>Min ${fmtNum(Math.min(...nums), m.decimals)} · Max ${fmtNum(Math.max(...nums), m.decimals)} · ${values.length} Messungen</span>
  </div>`;
}

/**
 * Einfaches Liniendiagramm ohne Bibliothek: alle Messungen des gewählten Zeitraums.
 * 1.233.0: vorher nur die letzten 60 Werte – darüber stand aber „… Messungen“ für den ganzen
 * Zeitraum, die Kurve begann also mitten darin (Rückmeldung des Nutzers 04.12.2026).
 */
function chart(m, values) {
  const pts = [...values].reverse().map((v) => v.row);
  const W = 320;
  const H = 140;
  const L = 34;
  const R = 8;
  const T = 10;
  const Bm = 22;
  const nums = pts.map((p) => p.value);
  let lo = Math.min(...nums);
  let hi = Math.max(...nums);
  if (hi === lo) {
    lo -= 1;
    hi += 1;
  }
  const padv = (hi - lo) * 0.12;
  lo -= padv;
  hi += padv;
  const t0 = new Date(`${pts[0].date}T12:00:00`).getTime();
  const t1 = new Date(`${pts[pts.length - 1].date}T12:00:00`).getTime();
  const x = (p) => L + (t1 === t0 ? (W - L - R) / 2 : ((new Date(`${p.date}T12:00:00`).getTime() - t0) / (t1 - t0)) * (W - L - R));
  const y = (v) => T + (1 - (v - lo) / (hi - lo)) * (H - T - Bm);
  const line = pts.map((p) => `${x(p).toFixed(1)},${y(p.value).toFixed(1)}`).join(" ");
  const ticks = [hi - padv, (hi + lo) / 2, lo + padv];
  return `<svg class="body-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Verlauf ${esc(m.name)}">
    ${ticks
      .map(
        (v) => `<line x1="${L}" x2="${W - R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" class="grid"/>
      <text x="${L - 4}" y="${(y(v) + 3).toFixed(1)}" text-anchor="end">${fmtNum(v, m.decimals)}</text>`,
      )
      .join("")}
    <polyline points="${line}" class="line"/>
    ${pts.length > 90 ? "" : pts.map((p) => `<circle cx="${x(p).toFixed(1)}" cy="${y(p.value).toFixed(1)}" r="2.6" class="dot"/>`).join("")}
    <text x="${L}" y="${H - 6}" text-anchor="start">${fmtShort(pts[0].date)}${pts[0].date.slice(0, 4)}</text>
    <text x="${W - R}" y="${H - 6}" text-anchor="end">${fmtShort(pts[pts.length - 1].date)}${pts[pts.length - 1].date.slice(0, 4)}</text>
  </svg>`;
}

// ------------------------------------------------------------------ Ansicht „Werte erfassen“ (1.3.1)

function shiftDate(iso, days) {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const WEEKDAYS = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];

// ------------------------------------------------------------------ Aus Bild übernehmen (1.12.0)

/** Karte „Aus Waagen-App übernehmen“: Screenshot der Waagen-Auswertung (Hume) lesen und zuordnen. */
function scaleCard() {
  const sc = S().scale ?? null;
  const rows = sc?.rows ?? null;
  return `<section class="card scale-scan"><h3>Aus Waagen-App übernehmen</h3>
    <p class="muted small card__note">PDF der Waagen-Auswertung (Hume, „ganze Seite“) oder einen Screenshot wählen. Übernommen wird je Kachel der aktuelle (rechte) Wert für den oben gewählten Tag; Gesundheitspunktzahl, BMR und Herzfrequenz bleiben außen vor. Magermasse in Prozent, Unterhautfettanteil und BMI rechnet die App selbst. Die übernommenen Werte werden sofort gespeichert.</p>
    <label class="btn block ${sc?.busy ? "is-busy" : ""}">${sc?.busy ? "Wird gelesen …" : "Bild oder PDF wählen"}<input type="file" accept="image/*,application/pdf,.pdf" data-scale="file" hidden ${sc?.busy ? "disabled" : ""}></label>
    <p class="muted small" id="scale-status" role="status">${esc(sc?.status ?? "")}</p>
    ${
      rows
        ? `<ul class="scale-list">${rows
            .map(
              (r) => `<li class="${r.use ? "" : "is-muted"}">
          <label class="scale-list__check"><input type="checkbox" data-scale-use="${r.key}" ${r.use ? "checked" : ""} ${r.metricId ? "" : "disabled"}>
            <span><strong>${esc(r.label)}</strong>${r.name && r.name !== r.label ? `<br><span class="muted small">→ ${esc(r.name)}</span>` : ""}${r.note ? `<br><span class="muted small">${esc(r.note)}</span>` : ""}</span></label>
          ${r.metricId ? `<span class="entry-row__input"><input type="text" inputmode="decimal" data-scale-val="${r.key}" value="${esc(r.text)}" aria-label="Wert ${esc(r.name ?? r.label)}"><span class="unit">${esc(r.unit)}</span></span>` : `<span class="muted">–</span>`}
        </li>`,
            )
            .join("")}</ul>
      <div class="row-actions"><button class="btn primary" data-act="scale-apply">Übernehmen und speichern</button><button class="btn" data-act="scale-discard">Verwerfen</button></div>`
        : ""
    }
  </section>`;
}

const nowTime = () => {
  const d = new Date();
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

/**
 * Bildquelle aus Bild oder PDF („ganze Seite“-Screenshot von iOS bzw. der Hume-App: das größte
 * Bild der PDF-Datei wird ausgelesen).
 */
async function loadSource(file, loadImage) {
  const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name || "");
  if (!isPdf) return loadImage(file);
  const pdf = D.scaleScan.findPdfImage(new Uint8Array(await file.arrayBuffer()));
  if (!pdf) throw new Error("In dieser PDF-Datei wurde kein Bild gefunden. Bitte einen Screenshot (Bild) wählen.");
  if (pdf.filter === "DCTDecode") return loadImage(new Blob([pdf.data], { type: "image/jpeg" }));
  if (typeof DecompressionStream === "undefined") throw new Error("Dieses Gerät kann PDF-Bilder nicht entpacken. Bitte einen Screenshot als Bild wählen.");
  const raw = new Uint8Array(await new Response(new Blob([pdf.data]).stream().pipeThrough(new DecompressionStream("deflate"))).arrayBuffer());
  const rgba = D.scaleScan.pixelsToRgba(raw, pdf.width, pdf.height, pdf.bitsPerComponent);
  if (!rgba) throw new Error("Das Bild in der PDF-Datei hat ein unbekanntes Format. Bitte einen Screenshot als Bild wählen.");
  const c = document.createElement("canvas");
  c.width = pdf.width;
  c.height = pdf.height;
  c.getContext("2d").putImageData(new ImageData(rgba, pdf.width, pdf.height), 0, 0);
  return c;
}

/**
 * Waagen-Auswertung (Bild oder PDF) lesen und den Messgrößen `bounds` zuordnen (1.94.0 ausgelagert,
 * auch für den Upload in „Werte nachtragen“). `onStatus(text)` meldet den Fortschritt.
 * Rückgabe: Werte wie `scaleScan.scaleValues` (ohne Gesundheitspunktzahl, BMR, Herzfrequenz).
 */
export async function readScaleFile(file, bounds, onStatus = () => {}) {
  const { loadImage, recognizeRows } = await import("./ocr.js");
  onStatus("Bild wird vorbereitet …");
  const img = await loadSource(file, loadImage);
  const w0 = img.naturalWidth || img.width;
  const h0 = img.naturalHeight || img.height;
  const base = w0 < 1000 ? Math.min(3, 1400 / w0) : Math.min(1, 1600 / w0);
  /** Graustufen-Abschnitte des Bildes in einer Größe (Faktor `f`). */
  const canvasesAt = (f) => {
    const w = Math.round(w0 * f);
    const h = Math.round(h0 * f);
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, w, h);
    const gray = D.scaleScan.prepareGray(ctx.getImageData(0, 0, w, h).data);
    return D.scaleScan.sliceRanges(gray, w, h, 2000).map(([y0, y1]) => {
      const part = document.createElement("canvas");
      part.width = w;
      part.height = y1 - y0;
      const pctx = part.getContext("2d");
      const out = pctx.createImageData(w, y1 - y0);
      for (let i = 0, j = y0 * w; j < y1 * w; i += 4, j++) {
        out.data[i] = out.data[i + 1] = out.data[i + 2] = gray[j];
        out.data[i + 3] = 255;
      }
      pctx.putImageData(out, 0, 0);
      return part;
    });
  };
  // Drei Durchgänge (Textblock, Spalten, kleinere Bildgröße): die Mehrheit zählt, Widersprüche
  // werden markiert
  const PASSES = [
    { zoom: 1, psm: "6" },
    { zoom: 1, psm: "4" },
    { zoom: 0.7, psm: "6" },
  ];
  const results = [];
  for (const [i, pass] of PASSES.entries()) {
    const rows = await recognizeRows(
      canvasesAt(base * pass.zoom),
      (text, p) => onStatus(`Durchgang ${i + 1} von ${PASSES.length}: ${text} ${Math.round((p ?? 0) * 100)} %`),
      pass.psm,
    );
    results.push(D.scaleScan.scaleValues(D.scaleScan.readScaleRows(rows), bounds));
  }
  // Gesundheitspunktzahl, BMR und Herzfrequenz erscheinen nicht (Festlegung 14.11.2026)
  return D.scaleScan.visibleValues(D.scaleScan.combinePasses(results));
}

/** Screenshot lesen: Graustufen (dunkel umgekehrt), lange Bilder geteilt, Texterkennung. */
async function readScale(file) {
  const st = S();
  st.scale = { busy: true, status: "Bild wird vorbereitet …", rows: null };
  X.rerender();
  try {
    const bounds = metrics().map((m) => ({ id: m.id, name: m.name, unit: m.unit, minValue: m.min_value ?? null, maxValue: m.max_value ?? null, decimals: m.decimals ?? 1 }));
    const vals = await readScaleFile(file, bounds, (text) => {
      const el = document.getElementById("scale-status");
      if (el) el.textContent = text;
    });
    const found = vals.filter((v) => v.value !== null).length;
    st.scale = {
      busy: false,
      status: found ? `${found} Werte erkannt – bitte prüfen und übernehmen.` : "Im Bild wurden keine Werte erkannt. Bitte den Screenshot der Auswertung (Kacheln mit „vorher › aktuell“) wählen.",
      rows: found
        ? vals.map((v) => ({
            key: v.field.key,
            label: v.field.label,
            metricId: v.metric?.id ?? null,
            name: v.metric?.name ?? null,
            unit: v.metric?.unit ?? "",
            text: v.value === null ? "" : String(v.value).replace(".", ","),
            use: v.ok,
            note: v.note,
          }))
        : null,
    };
  } catch (e) {
    st.scale = { busy: false, status: e.message || "Das Bild lässt sich nicht lesen.", rows: null };
  }
  X.rerender();
}

/**
 * Berechnete Felder wie am PC (derivedComposition): Anteil Skelettmuskulatur, A/G-Verhältnis,
 * Magermasse in Prozent, Unterhautfettanteil und BMI (Körpergröße laut Profil vom PC).
 * Körpergewicht: Wert des Tages, sonst der zuletzt erfasste bis zu diesem Tag.
 */
/** Kennzeichen der letzten Wiegungen – ändert es sich (neue Wiegung), rechnet der Hinweis zum Gewichtssprung neu. */
function weightStamp() {
  const weights = B.allValues(X.S.catalog, S().local).get(B.WEIGHT_METRIC_ID) ?? [];
  return weights
    .slice(0, 3)
    .map((v) => `${v.row.date}|${v.row.time ?? ""}|${v.row.value}`)
    .join(";");
}

/** Körperfett (%) – mitgelieferte Messgröße 2 */
const BODY_FAT_ID = "00000000-0000-7000-8000-000000000002";

/** Fettmasse und fettfreie Masse als Hinweis unter „Körperfett“ (wie PC 1.0.457). */
function fatHintFor(d) {
  const weights = B.allValues(X.S.catalog, S().local).get(B.WEIGHT_METRIC_ID) ?? [];
  const last = weights.find((v) => v.row.date <= d.date);
  return D.bodyFatMassHint ? D.bodyFatMassHint(d.values, last ? Number(last.row.value) : null) : null;
}

function derivedFor(d) {
  const weights = B.allValues(X.S.catalog, S().local).get(B.WEIGHT_METRIC_ID) ?? [];
  const last = weights.find((v) => v.row.date <= d.date);
  const height = X.S.catalog?.pc?.profile?.[0]?.height_cm ?? null;
  return D.derivedComposition(d.values, last ? Number(last.row.value) : null, height ? Number(height) : null);
}

/** Nach dem Verlassen eines Felds neu zeichnen (berechnete Felder), Fokus bleibt erhalten. */
function rerenderKeepFocus() {
  setTimeout(() => {
    const el = document.activeElement;
    const id = el?.dataset?.id;
    const kind = el?.dataset?.bd;
    X.rerender();
    if (id && kind) document.querySelector(`[data-bd="${kind}"][data-id="${id}"]`)?.focus();
  }, 0);
}

/** Messmethoden eines Themas aus Settings → Messmethoden (vom PC bzw. am Handy gepflegt). */
function settingMethods(topic) {
  try {
    const raw = (X.S.catalog?.pc?.settings ?? []).find((s) => s.key === "measurement_methods")?.value;
    const list = raw ? JSON.parse(raw)[topic] ?? [] : [];
    return Array.isArray(list) ? list.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

/**
 * Messmethode, Uhrzeit und Messbedingung eines Abschnitts (Kategorie oder „bp“ = Blutdruck, 1.258.0 wie PC
 * 1.0.322). Die Methoden kommen aus Settings → Messmethoden, dazu bisher verwendete.
 */
function entryMetaHtml(d, key, category) {
  const st = S();
  const methods = [...new Set([...settingMethods(B.methodTopicOf(key)), ...B.methodsInCategory(X.S.catalog, st.local, key)])];
  return `<div class="grid2 entry-meta">
          <label class="field"><span>Messmethode</span>
            <input type="text" data-bd="method" data-cat="${key}" list="bm-${key}" value="${esc(d.methods[key] ?? "")}" placeholder="optional"></label>
          <label class="field"><span>Uhrzeit</span>
            <input type="time" data-bd="time" data-cat="${key}" value="${esc(d.times[key] ?? "")}"></label>
          ${B.WITH_CONDITION.has(category) ? conditionSelect(`data-bd="condition" data-cat="${key}"`, d.conditions?.[key] ?? "") : ""}
        </div>
        ${d.errors[`time-${key}`] ? `<p class="err small">${esc(d.errors[`time-${key}`])}</p>` : ""}
        <datalist id="bm-${key}">${methods.map((x) => `<option value="${esc(x)}">`).join("")}</datalist>`;
}

/** Messmethode mit „Hume“ für einen Bereich: bisher verwendet, sonst aus den Settings vom PC. */
function humeMethod(category) {
  const used = B.methodsInCategory(X.S.catalog, S().local, category).find((m) => /hume/i.test(m));
  if (used) return used;
  try {
    const raw = (X.S.catalog?.pc?.settings ?? []).find((s) => s.key === "measurement_methods")?.value;
    const list = raw ? JSON.parse(raw)[B.methodTopicOf(category)] ?? [] : [];
    return list.find((m) => /hume/i.test(m)) ?? null;
  } catch {
    return null;
  }
}

/**
 * Griffkraft direkt unter Body & Longevity (1.150.0, Wunsch des Nutzers): letzter Wert und Knopf, der
 * „Werte erfassen“ für heute öffnet und zur Griffkraft springt (wie GripPanel am PC).
 */
function gripCardHtml() {
  const last = gripLatestText();
  return `<section class="card body-grip"><div class="wo-head"><h3 data-open="grip">Griffkraft</h3></div>
    <p class="muted small">${last ? "Beide Hände, jeweils der beste Versuch." : "Noch keine Messung – beide Hände, jeweils der beste Versuch."}</p>
    <button class="btn block" data-act="body-grip-open">Griffkraft eintragen</button></section>`;
}

/** Link am Ende jedes Bereichs: Auswertung genau dieses Bereichs (wie PC 1.0.523) */
const areaLinkHtml = (category, label) =>
  `<button type="button" class="linkbtn entry-eval" data-act="body-eval" data-arg="${esc(category)}">${esc(label)} auswerten →</button>`;

export function viewBodyEntry() {
  const st = S();
  if (!X.S.catalog?.body) return viewBody();
  if (!st.day) st.day = B.dayForm(X.S.catalog, st.local, today());
  const d = st.day;
  const all = B.allValues(X.S.catalog, st.local);
  const sections = B.metricSections(metrics());
  const derived = derivedFor(d);
  const fatHint = fatHintFor(d);
  const weightOpen = D.entrySheet.entryNumber(String(d.values[B.WEIGHT_METRIC_ID] ?? "")) === null;
  // Richtwerte der Altersgruppe unter VO2max und den Funktionstests (wie PC 1.0.351)
  const profile = X.S.catalog?.pc?.profile?.[0] ?? null;
  const normAge = ageOn(profile, d.date);
  const normSex = profile?.sex === "male" || profile?.sex === "female" ? profile.sex : null;
  const normCache = new Map();
  const normOf = (id) => {
    if (!normCache.has(id)) normCache.set(id, D.functionTests?.functionNormHint?.(id, normAge, normSex) ?? null);
    return normCache.get(id);
  };
  const wd = WEEKDAYS[new Date(`${d.date}T12:00:00`).getDay()];
  return `${X.header("Werte erfassen", { back: "body" })}<main class="wrap body-entry" ${autoAttrs("body-day")}>
    <section class="card day-nav">
      <button class="btn sm" data-act="body-day-shift" data-arg="-1" aria-label="Vortag">‹</button>
      <label class="day-nav__date"><span class="muted small">${d.date === today() ? "Heute" : wd}</span>
        <input type="date" data-bd="date" data-autosave-skip value="${esc(d.date)}" max="${today()}" aria-label="Tag"></label>
      <button class="btn sm" data-act="body-day-shift" data-arg="1" aria-label="Folgetag" ${d.date >= today() ? "disabled" : ""}>›</button>
    </section>
    ${d.errors.date ? `<p class="err small">${esc(d.errors.date)}</p>` : ""}
    ${scaleCard()}
    <nav class="entry-jump">${sections.map((sec) => `<button type="button" data-act="body-jump" data-arg="be-${sec.category}">${esc(sec.label)}</button>`).join("")}<button type="button" data-act="body-jump" data-arg="grip-panel">Griffkraft</button></nav>
    ${sections
      .map((sec) => {
        // Oranger Punkt bis aufs Feld (1.145.0, wie PC 1.0.215): Überschrift und fällige Felder
        const isToday = d.date === today();
        const ids = sec.groups.flatMap((g) => g.metrics.map((m) => `metric:${m.id}`));
        const secOpen = [...ids, ...(sec.category === "fitness" ? ["grip"] : [])].join(" ");
        return `<section class="card" id="be-${sec.category}"><h3${isToday ? ` data-open="${esc(secOpen)}"` : ""}>${esc(sec.label)}</h3>
        ${entryMetaHtml(d, sec.category, sec.category)}
        <div class="entry-row entry-row--sheet entry-row--head" aria-hidden="true"><span>Messwert</span><span class="entry-row__last">Zuletzt</span><span class="entry-row__new">Neu</span><span class="entry-row__change">Änderung</span></div>
        ${sec.groups
          .map(
            (g) => `${g.label ? `<p class="body-sub${g.metrics.some((m) => B.sectionKeyOf(m) === "bp") ? " body-sub--bp" : ""}">${esc(g.label)}</p>` : ""}${g.metrics.some((m) => B.sectionKeyOf(m) === "bp") ? entryMetaHtml(d, "bp", sec.category) : ""}${g.metrics
              .map((m) => {
                const last = (all.get(m.id) ?? []).find((v) => v.row.date < d.date);
                const hint = B.metricHint(m);
                const calc = derived[m.id];
                const dec = m.decimals ?? 1;
                // Ohne Gewicht an diesem Tag rechnet die App mit dem letzten – das darf sie nicht verraten
                const hidden = calc && m.id === D.BMI_METRIC_ID && weightOpen;
                const text = hidden ? "" : calc ? fmtFix(calc.value, dec) : D.entrySheet.padDecimals(String(d.values[m.id] ?? ""), dec);
                const note = calc && weightOpen && calc.note.includes("zuletzt erfasst") ? "Wird mit deinem letzten Körpergewicht berechnet." : calc?.note;
                // „Zuletzt“ und Änderung erst, wenn der neue Wert eingetragen ist (wie PC 1.0.523)
                const change = d.errors[m.id] ? null : D.entrySheet.entryChange(text, last ? { value: Number(last.row.value), date: last.row.date } : null, dec);
                return `<label class="entry-row entry-row--sheet" ${hint ? `title="${esc(hint)}"` : ""}>
                  <span class="entry-row__name"${d.date === today() ? ` data-open="metric:${esc(m.id)}"` : ""}>${esc(m.name)}${hint ? ` <span class="info" aria-hidden="true">ⓘ</span>` : ""} <span class="muted small entry-row__unit">${esc(m.unit)}</span></span>
                  <span class="entry-row__last muted">${change ? fmtFix(last.row.value, dec) : ""}</span>
                  <span class="entry-row__input sw-box"><input type="text" inputmode="decimal" enterkeyhint="next" data-bd="value" data-id="${esc(m.id)}"
                    value="${esc(text)}" ${calc ? "disabled" : ""} ${d.errors[m.id] ? 'aria-invalid="true"' : ""} aria-label="${esc(m.name)}">${calc ? "" : stopwatchHtml(m.unit, `bd-${m.id}`, m.name)}</span>
                  <span class="entry-row__change${change?.delta === 0 ? " is-same" : ""}">${change ? esc(D.entrySheet.changeText(change, (v) => fmtFix(v, dec))) : ""}</span>
                  ${calc ? `<span class="muted small entry-row__err">${esc(note)}</span>` : ""}
                  ${m.id === BODY_FAT_ID && fatHint ? `<span class="muted small entry-row__err">${esc(fatHint)}</span>` : ""}
                  ${normOf(m.id) ? `<span class="muted small entry-row__err entry-row__norm" title="${esc(`${normOf(m.id).note} Quelle: ${normOf(m.id).source}.`)}">${esc(normOf(m.id).text)}</span>` : ""}
                  ${d.errors[m.id] ? `<span class="err small entry-row__err">${esc(d.errors[m.id])}</span>` : ""}
                </label>`;
              })
              .join("")}`,
          )
          .join("")}
        ${sec.category === "weight" && isToday && !weightOpen ? weightJumpNoteHtml(weightStamp()) : ""}
        ${sec.category === "fitness" ? gripPanelHtml(d.date) : ""}
        ${sec.category === "vital" ? heartFieldsHtml(d.date) : ""}
        ${areaLinkHtml(sec.category, sec.label)}
      </section>`;
      })
      .join("")}
    ${sections.some((sec) => sec.category === "fitness") ? "" : `<section class="card" id="be-fitness"><h3${d.date === today() ? ' data-open="grip"' : ""}>Fitness &amp; Longevity</h3>${gripPanelHtml(d.date)}${areaLinkHtml("fitness", "Fitness & Longevity")}</section>`}
    <div class="entry-save">${autoSaveHtml("body-day-save", { note: "Jeder Wert wird beim Verlassen des Feldes automatisch gespeichert." })}</div>
    <p class="muted small card__note">Messmethode und Uhrzeit gelten für alle Werte ihres Bereichs. Ein geleertes Feld entfernt den Wert dieses Tages (auch einen vom PC – er wird dort beim nächsten Abgleich gelöscht).</p>
  </main>`;
}

// ------------------------------------------------------------------ Ereignisse

export const bodyActions = {
  ...gripActions,
  ...heartActions,
  ...dashActions,
  "body-tab": (el) => {
    X.S.bodyTab = el.dataset.arg;
    X.S.bodyDashArea = null;
    X.S.trainNotice = null;
    X.S.trainErrors = {};
    X.rerender();
  },
  "scale-discard": () => {
    S().scale = null;
    X.rerender();
  },
  "scale-apply": () => {
    const st = S();
    const d = st.day;
    const rows = st.scale?.rows ?? [];
    const picked = rows.filter((r) => r.use && r.metricId && r.text.trim() && metricById(r.metricId));
    for (const r of picked) {
      d.values[r.metricId] = r.text.trim();
      delete d.errors[r.metricId];
    }
    for (const cat of new Set(picked.map((r) => B.sectionKeyOf(metricById(r.metricId))))) {
      if (!d.methods[cat]) {
        const hume = humeMethod(cat);
        if (hume) d.methods[cat] = hume;
      }
      if (d.date === today() && !d.times[cat]) d.times[cat] = nowTime();
    }
    // Sofort sichern (1.40.0)
    d.dirty = picked.length > 0;
    autoSave();
    const ok = !Object.keys(S().day.errors).length;
    const n = `${picked.length} ${picked.length === 1 ? "Wert" : "Werte"} übernommen`;
    st.scale = { busy: false, status: ok ? `${n} und gespeichert.` : `${n}, aber noch nicht gespeichert – bitte die markierten Felder prüfen.`, rows: null };
    X.rerender();
  },
  "body-eval": (el) => {
    autoSave();
    if (Object.keys(S().day?.errors ?? {}).length) return X.rerender();
    X.S.bodyDashArea = el.dataset.arg;
    X.S.bodyTab = "dashboard";
    X.S.pageView = "analysis";
    X.go("body");
    window.scrollTo(0, 0);
  },
  "body-eval-back": (el) => {
    X.S.pageView = "entry";
    X.S.bodyTab = "entry";
    X.S.bodyDashArea = null;
    bodyOpenEntry(el.dataset.arg);
  },
  "body-eval-all": () => {
    X.S.bodyDashArea = null;
    X.rerender();
  },
  "body-jump": (el) => document.getElementById(el.dataset.arg)?.scrollIntoView({ block: "start", behavior: "smooth" }),
  "body-day-open": () => {
    S().day = B.dayForm(X.S.catalog, S().local, today());
    X.go("body-entry");
  },
  "body-grip-open": () => {
    S().day = B.dayForm(X.S.catalog, S().local, today());
    X.go("body-entry");
    requestAnimationFrame(() => document.getElementById("grip-panel")?.scrollIntoView({ block: "start", behavior: "smooth" }));
  },
  "body-day-shift": (el) => {
    autoSave();
    const d = S().day;
    const next = shiftDate(d.date, Number(el.dataset.arg));
    if (next > today() || Object.keys(d.errors).length) return X.rerender();
    S().day = B.dayForm(X.S.catalog, S().local, next);
    X.rerender();
  },
  "body-day-save": async () => {
    const st = S();
    const d = st.day;
    // Berechnete Felder mit speichern
    for (const [id, v] of Object.entries(derivedFor(d))) {
      if (metricById(id)) d.values[id] = String(v.value).replace(".", ",");
    }
    const r = B.saveDay(X.S.catalog, st.local, d, { uuid: () => X.uuid(), now: new Date() });
    if (Object.keys(r.errors).length) {
      d.errors = r.errors;
      X.rerender();
      X.toast(`Bitte ${Object.keys(r.errors).length === 1 ? "einen Wert" : `${Object.keys(r.errors).length} Werte`} prüfen.`, true);
      requestAnimationFrame(() => document.querySelector('[aria-invalid="true"], .err')?.scrollIntoView({ block: "center", behavior: "smooth" }));
      return;
    }
    await persist();
    const parts = [
      r.saved ? `${r.saved} ${r.saved === 1 ? "Wert" : "Werte"} gespeichert` : "",
      r.removed ? `${r.removed} entfernt` : "",
    ].filter(Boolean);
    X.toast(parts.length ? parts.join(", ") : "Keine Änderungen");
    st.day = B.dayForm(X.S.catalog, st.local, d.date);
    X.go("body");
  },
  "body-save": async () => {
    const st = S();
    const f = st.form;
    const raw = String(f.value).trim().replace(/\s/g, "").replace(",", ".");
    const value = raw === "" ? null : Number(raw);
    try {
      const { replaced, row } = B.saveValue(
        X.S.catalog,
        st.local,
        { ...f, value: Number.isFinite(value) ? value : null },
        { uuid: () => X.uuid(), now: new Date() },
      );
      await persist();
      const m = metricById(f.metricId);
      X.toast(replaced && !f.editId ? `${m.name}: Wert vom ${fmtDate(f.date)} ersetzt` : `${m.name} gespeichert`);
      // Sofort speichern (1.131.0): das Formular bearbeitet danach den gespeicherten Wert
      st.form = X.S.autosaving ? { ...f, editId: row.id, auto: true } : blankForm(f.metricId);
      X.rerender();
    } catch (e) {
      X.toast(e.message, true);
    }
  },
  "body-cancel": () => {
    S().form = blankForm(S().form?.metricId);
    X.rerender();
  },
  "body-edit": (el) => {
    // seit 1.193.0 auch Werte vom PC (der Handy-Stand ersetzt sie mit gleicher ID)
    const r = S().local.entries[el.dataset.arg]?.row ?? (X.S.catalog?.body?.measurements ?? []).find((x) => x.id === el.dataset.arg);
    if (!r) return;
    const m = metricById(r.metric_id);
    S().form = {
      metricId: r.metric_id,
      date: r.date,
      time: r.time ?? "",
      value: fmtNum(r.value, m?.decimals ?? 1).replace(/\./g, ""),
      method: r.method ?? "",
      condition: r.condition ?? "",
      notes: r.notes ?? "",
      editId: r.id,
    };
    X.rerender();
    requestAnimationFrame(() => document.getElementById("body-form")?.scrollIntoView({ block: "start", behavior: "smooth" }));
  },
  "body-remove": async (el) => {
    if (!X.confirmTwice(el, "Nochmal tippen: löschen")) return;
    try {
      B.removeValue(S().local, el.dataset.arg, new Date(), X.S.catalog);
      await persist();
    } catch (e) {
      X.toast(e.message, true);
    }
    X.rerender();
  },
};

/** Eingaben im Formular (ohne neu zu zeichnen). */
export function bodyInput(el) {
  if (el.dataset.scaleVal && S()?.scale?.rows) {
    const r = S().scale.rows.find((x) => x.key === el.dataset.scaleVal);
    if (r) {
      r.text = el.value;
      r.use = true;
    }
    return true;
  }
  if (el.dataset.scale || el.dataset.scaleUse) return true;
  const d = S()?.day;
  if (el.dataset.bd && d) {
    if (el.dataset.bd !== "date") d.dirty = true;
    if (el.dataset.bd === "value") {
      d.values[el.dataset.id] = el.value;
      if (d.errors[el.dataset.id]) {
        delete d.errors[el.dataset.id];
        el.removeAttribute("aria-invalid");
      }
    } else if (el.dataset.bd === "method") d.methods[el.dataset.cat] = el.value;
    else if (el.dataset.bd === "time") d.times[el.dataset.cat] = el.value;
    else if (el.dataset.bd === "condition") d.conditions = { ...(d.conditions ?? {}), [el.dataset.cat]: el.value };
    return el.dataset.bd !== "date";
  }
  if (!el.dataset.bf || !S()?.form) return false;
  S().form[el.dataset.bf] = el.value;
  return true;
}

/** Messgröße gewechselt: Formular neu zeichnen (Einheit, Bereich, Messmethoden). */
export function bodyChange(el) {
  if (el.dataset.scale === "file") {
    const file = el.files?.[0];
    el.value = "";
    if (file) readScale(file);
    return true;
  }
  if (el.dataset.scaleUse && S()?.scale?.rows) {
    const r = S().scale.rows.find((x) => x.key === el.dataset.scaleUse);
    if (r) r.use = el.checked;
    X.rerender();
    return true;
  }
  if (el.dataset.scaleVal) return bodyInput(el);
  if (el.dataset.bd === "value" && S()?.day) {
    bodyInput(el);
    rerenderKeepFocus();
    return true;
  }
  if (el.dataset.bd === "date") {
    autoSave();
    if (el.value && el.value <= today() && !Object.keys(S().day.errors).length) S().day = B.dayForm(X.S.catalog, S().local, el.value);
    X.rerender();
    return true;
  }
  if (el.dataset.bf !== "metricId") return false;
  // andere Messgröße: neuer Wert (der bisherige ist schon gespeichert)
  if (S().form.auto) S().form = blankForm(el.value);
  else S().form.metricId = el.value;
  X.rerender();
  return true;
}
