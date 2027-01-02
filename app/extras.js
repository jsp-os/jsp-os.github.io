// Jumyō Stark Prinzip Mobil 1.54.0 – Funktionen vom PC (1.0.149–1.0.152):
// - Quick Fill: fehlende Werte (ohne Import), Schlaf und seit 1.56.0 die Griffkraft gesammelt
//   nachtragen (Ansicht „quickfill“),
// - Insights: Empfehlungen zu den Hauptzielen, Ziele mit Meilensteinen, Datenqualität mit „Erledigt“,
// - Health: Termine, Nutrition: Wochenplan.
// Gerechnet mit den Regeln aus pcdomain.js (= src/domain); Auswahl, Hauptziele und Einwilligung
// kommen aus den Einstellungen des PCs (Exportdatei). „Erledigt“ und „überspringen“ merkt sich das
// Handy zusätzlich je Gerät (localStorage).

import * as O from "./pcoverview.js";
import * as D from "./pcdomain.js";
import * as B from "./bodydata.js";
import * as L from "./logsdata.js";
import * as GLD from "./glucosedata.js";
import { buildDb, nutritionTabs, today } from "./diary.js";
import { autoAttrs, autoSaveHtml, autosaveNow } from "./autosave.js";
import { bookSourceLink } from "./icoach.js";
import { stopwatchHtml } from "./stopwatch.js";
import { strapFor, strapOpen, strapPanelHtml } from "./cheststrap.js";
import { heartProfile } from "./heartfields.js";
import * as HD from "./healthdata.js";
import * as SD from "./superdata.js";
import * as CD from "./checklistdata.js";
import * as PS from "./pcsettings.js";
import { workoutsBetween } from "./pcdb.js";
import { cardioStepsOf } from "./cardiosteps.js";

let X = null; // { S, esc, header, toast, store, uuid, rerender, go }

export function initExtras(ctx) {
  X = ctx;
}

const esc = (v) => X.esc(v);
const F = (v, d = 0) => D.formatNumber(v, d);
const Q = () => D.quickFill;
const QD = () => D.quickFillDay;
const SKIP_KEY = "lifespan.quickfill.skips";
const DQ_KEY = "lifespan.dq.confirmed";

function readLocal(key) {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "[]");
  } catch {
    return [];
  }
}
function writeLocal(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* privater Modus: nur für diese Sitzung */
  }
}

// ------------------------------------------------------------------ Quick Fill

/** Messgrößen mit letztem Wert (wie `listMetrics` am PC). */
function metricsWithLatest(db, measurements) {
  const last = new Map();
  for (const m of measurements) {
    const cur = last.get(m.metricId);
    if (!cur || m.date > cur.date) last.set(m.metricId, m);
  }
  return (X.S.catalog?.body?.metrics ?? []).map((m) => ({
    id: m.id,
    name: m.name,
    unit: m.unit ?? "",
    decimals: m.decimals ?? 1,
    minValue: m.min_value ?? 0,
    maxValue: m.max_value ?? 1e9,
    category: m.category,
    archived: !!m.archived,
    latestValue: last.get(m.id)?.value ?? null,
    latestDate: last.get(m.id)?.date ?? null,
  }));
}

/** Fehlende Werte wie am PC (Auswahl aus den PC-Einstellungen, Überspringen PC + Handy). */
export function missingAll(db = buildDb()) {
  if (!X.S.catalog?.body) return { values: [], sleep: [], sleepRows: [], grip: null, day: [] };
  const t = today();
  const measurements = O.measurementsBetween(db, null, D.trends.shiftDays(t, -400), t);
  const metrics = metricsWithLatest(db, measurements);
  const raw = db.settings.get(Q().QUICK_FILL_KEY) ?? null;
  const skips = [...Q().parseSkips(db.settings.get(Q().QUICK_FILL_SKIP_KEY) ?? null), ...Q().parseSkips(JSON.stringify(readLocal(SKIP_KEY)))];
  // Während der 21-Tage-Challenge abends die Sitzstunden (1.350.0, wie PC 1.0.412)
  const challenge = D.protocols.parseProtocolState(PS.effective(X.S.catalog, X.S.pcsettings, D.protocols.PROTOCOLS_SETTING)).challenge;
  const rules = D.btmChallenge.withChallengeFillRules(Q().effectiveRules(Q().parseFillRules(raw), metrics), challenge, t);
  const values = Q().missingValues({ metrics, measurements: measurements.filter((m) => m.date >= D.trends.shiftDays(t, -31)), rules, skips, today: t });
  const from = D.trends.shiftDays(t, -1);
  const sleepRows = (db.sleep ?? []).filter((r) => r.date >= from && r.date <= t);
  const sleep = Q().missingSleep({
    sleep: sleepRows.map((r) => ({ id: r.id, date: r.date, quality: r.quality ?? null, sleepLatencyMin: r.sleep_latency_min ?? null, awakenings: r.awakenings ?? null, awakeMin: r.awake_min ?? null })),
    rule: Q().parseSleepRule(raw),
    skips,
    today: t,
  });
  // Griffkraft (1.56.0): nach Rhythmus aus Settings → Quick Fill am PC
  const grip = Q().missingGrip({
    grip: (db.grip ?? []).map((g) => ({ date: g.date, leftKg: g.left_kg, rightKg: g.right_kg })),
    rule: Q().parseGripRule(raw),
    skips,
    today: t,
  });
  // Tageswerte (1.307.0 wie PC 1.0.370): Erholung, Tagesstatus, Schritte, Darm, Zyklus, Check-in-Fotos
  let day = [];
  try {
    day = QD().missingDayValues({ ...dayLast(db, t, raw), skips, today: t, now: nowClock() });
  } catch {
    day = [];
  }
  return { values, sleep, sleepRows, grip, day };
}

const nowClock = () => {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

const maxDate = (dates, t) => dates.filter((d) => d && d <= t).reduce((a, d) => (a === null || d > a ? d : a), null);

/** Letzte Einträge der Tageswerte am Handy (PC-Daten plus Handy-Einträge). */
function dayLast(db, t, raw) {
  const S = X.S;
  const cat = S.catalog;
  const status = CD.dayStatusOf(cat, S.checklists ?? CD.emptyChecklistLocal(), t, t);
  const workoutsToday = workoutsBetween(db, t, t);
  const gut = HD.gutOf(cat, S.health ?? HD.emptyHealthLocal());
  const cycleDays = SD.cycleDaysOf(cat, S.super ?? SD.emptySuperLocal());
  const C = D.cycle;
  const profile = C.parseCycleProfile(PS.effective(cat, S.pcsettings, C.CYCLE_PROFILE_KEY));
  const cycleOn = C.cycleTabVisible(db.profile?.sex ?? null, profile);
  const prediction = cycleOn ? C.predictCycle(C.cycles(cycleDays), profile) : null;
  return {
    rules: QD().parseDayRules(raw),
    last: {
      recovery: maxDate((db.recovery ?? []).map((r) => r.date), t),
      daystatus: status.length || workoutsToday.length ? t : null,
      steps: db.neatByDate?.get(t)?.steps != null ? t : null,
      // Stuhlgang und Blähungen getrennt (1.346.0, wie PC 1.0.408)
      ...QD().gutLastDays(gut, t),
      cycle: maxDate(cycleDays.map((c) => c.date), t),
      checkin: maxDate((db.pc?.checkin_date ?? []).map((c) => c.date), t),
    },
    cycleOn,
    cycleWindow: QD().cycleAskToday({
      today: t,
      nextStart: prediction?.nextStart ?? null,
      lastPeriodDay: maxDate(cycleDays.filter((c) => C.isPeriodDay(c)).map((c) => c.date), t),
    }),
  };
}

/** Wo ein Tageswert am Handy eingetragen wird. */
export function openDayValue(key) {
  const S = X.S;
  if (key === "steps") S.trainTab = "neat";
  if (key === "checkin") S.trainTab = "checkins";
  if (key === "gut" || key === "bloating") S.healthTab = "microbiome";
  if (key === "cycle") S.healthTab = "cycle";
  const view = { recovery: "recovery", daystatus: "todos", steps: "training", checkin: "training", gut: "health", bloating: "health", cycle: "health" }[key];
  X.go(view ?? "home");
}

export function missingCount() {
  try {
    const m = missingAll();
    return m.values.length + m.sleep.length + (m.grip ? 1 : 0) + m.day.length;
  } catch {
    return 0;
  }
}

/** Uhrzeit der Griffkraft: heute „jetzt“, sonst leer (1.126.0). */
function gripTimeDefault(grip) {
  if (grip?.date !== today()) return "";
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

/** Übliches 90-Minuten-Messfenster aus den bisherigen Messungen (wie PC). */
function gripWindow() {
  try {
    const db = buildDb();
    return D.gripTiming.usualGripWindow(D.gripTiming.recentGripTimes(db.grip ?? [], today()));
  } catch {
    return null;
  }
}

/** Hinweis oben in der Overview, wenn Werte fehlen. */
export function quickFillBanner() {
  const n = missingCount();
  if (!n) return "";
  return `<section class="card qf-banner"><div><strong>${n} ${n === 1 ? "Wert fehlt" : "Werte fehlen"}</strong>
    <span class="muted small">Werte ohne Import, Schlaf, Griffkraft und Tageswerte – Auswahl unter Settings → Quick Fill.</span></div>
    <button class="btn sm primary" data-go="quickfill">Nachtragen</button></section>`;
}

const sleepKey = (m) => (m.kind === "night" ? `sleep|night|${m.date}` : `sleep|${m.field}|${m.date}`);
const valueKey = (m) => `${m.metricId}|${m.date}`;

const dayKey = (d) => `day|${d.key}`;

/**
 * Gespeicherte Werte bleiben stehen (1.396.0, wie PC 1.0.492; Meldung des Nutzers 28.12.2026): Vorher verschwand z. B.
 * die Griffkraft sofort nach dem Speichern, die Uhrzeit ließ sich nicht mehr ändern. `S.qf.kept` merkt sich je Wert
 * den gespeicherten Stand der Eingabe und die gezeigten Werte, bis die Seite verlassen wird (`go` in appbase.js).
 */
const keptOf = () => X.S.qf?.kept ?? null;
const isKept = (key) => Boolean(keptOf()?.map[key]);
const sameKept = (key, state) => keptOf()?.map[key]?.state === state;

/** Fehlende Werte und dazu die auf dieser Seite schon gespeicherten */
function shownAll(db) {
  const list = missingAll(db);
  const k = keptOf();
  if (!k) return list;
  const has = { has: (key) => Boolean(k.map[key]) };
  return {
    ...list,
    values: Q().keepSaved(k.shown.values, list.values, valueKey, has),
    sleep: Q().keepSaved(k.shown.sleep, list.sleep, sleepKey, has),
    grip: list.grip ?? (k.map.grip ? k.shown.grip : null),
    day: Q().keepSaved(k.shown.day, list.day, dayKey, has),
  };
}

const gripStateOf = (f, grip) => `${Q().parseFillInput(f.inputs["grip|left"] ?? "")}|${Q().parseFillInput(f.inputs["grip|right"] ?? "")}|${f.inputs["grip|time"] ?? gripTimeDefault(grip)}`;
const gutStateOf = (f) => `${f.inputs["day|gut"] ?? ""}|${f.inputs["day|bloating"] ?? ""}`;
const valueStateOf = (f, key) => `${Q().parseFillInput(f.inputs[key] ?? "")}|${f.strapKeys?.includes(key) ? "gurt" : ""}`;
const nightStateOf = (f, k) => `${Q().parseClock(f.inputs[`${k}|bed`] ?? "")}|${Q().parseClock(f.inputs[`${k}|wake`] ?? "")}`;
/** „✓ gespeichert“, solange der gespeicherte Wert im Feld steht */
const SAVED_MARK = `<span class="autosave-note autosave-note--ok small">✓ gespeichert</span>`;
const keptMark = (key, state) => (sameKept(key, state) ? SAVED_MARK : "");

/** Mit dem Brustgurt messbar (1.361.0, wie PC 1.0.435): Ruhepuls und HRV – „Messung mit Brustgurt“ statt Upload. */
const STRAP_METRICS = new Set([O.RESTING_HR_METRIC_ID, O.HRV_METRIC_ID]);

/** Gurt-Ergebnis in die Felder (wie PC `strapFill`): Schlüssel `metricId|date` → Eingabe mit Komma. */
export function strapFill(items, r) {
  const out = {};
  for (const m of items) {
    const [v, d] = m.metricId === O.RESTING_HR_METRIC_ID ? [r.restingHr, 0] : m.metricId === O.HRV_METRIC_ID ? [r.rmssdMs, 1] : [null, 0];
    if (v !== null && v !== undefined && Number.isFinite(Number(v))) out[valueKey(m)] = Number(v).toFixed(d).replace(".", ",");
  }
  return out;
}

/** Werte für die VO2max-Schätzung nach Uth (wie im Formular „ANS-Werte erfassen“), Messdatum heute. */
function strapVo2Info() {
  const S = X.S;
  const date = today();
  const h = heartProfile(buildDb(), date);
  const row = (B.allValues(S.catalog, S.body.local).get(D.spiro.VO2MAX_METRIC_ID) ?? []).find((v) => v.row.date === date)?.row ?? null;
  return { max: h.maxEffective, own: h.maxCustom !== null, exists: Boolean(row), method: row?.method ?? null };
}

export function viewQuickFill() {
  const S = X.S;
  const f = (S.qf ??= { inputs: {}, errors: {} });
  const { values, sleep, grip, day } = shownAll();
  const input = (key, attrs = "") =>
    `<input class="qf-input" id="qf-${esc(key.replace(/[^a-z0-9]/gi, "-"))}" data-qf="${esc(key)}" value="${esc(f.inputs[key] ?? "")}" ${attrs} autocomplete="off">`;
  const err = (key) => (f.errors[key] ? `<p class="err small">${esc(f.errors[key])}</p>` : "");
  const groups = new Map();
  for (const m of values) {
    const title = m.reason === "gap" ? `Fehlt in der Messung vom ${D.formatDate(m.date)}` : m.date === today() ? "Heute fällig" : `Fällig am ${D.formatDate(m.date)}`;
    if (!groups.has(title)) groups.set(title, []);
    groups.get(title).push(m);
  }
  const sleepHtml = sleep.length
    ? `<section class="card"><div class="wo-head"><h3>Schlaf der Nacht auf ${esc(D.formatDate(sleep[0].date))}</h3><button class="linkbtn" data-act="qf-skip-sleep">überspringen</button></div>
      ${sleep
        .map((m) => {
          const k = sleepKey(m);
          if (m.kind === "night") {
            return `<div class="qf-row qf-row--night"><div><strong>Nacht fehlt</strong><span class="muted small">Zubettgehen und Aufstehen, z. B. 23:15 und 06:45</span>${keptMark(k, nightStateOf(f, k))}</div>
              <div class="qf-times">${input(`${k}|bed`, 'inputmode="numeric" placeholder="Zubettgehen" aria-label="Zubettgehen"')}${input(`${k}|wake`, 'inputmode="numeric" placeholder="Aufstehen" aria-label="Aufstehen"')}</div>${err(k)}</div>`;
          }
          const def = Q().SLEEP_FILL_FIELDS.find((x) => x.key === m.field);
          return `<div class="qf-row"><div class="qf-head"><strong class="qf-name">${esc(def.label)}</strong>${keptMark(k, String(Q().parseFillInput(f.inputs[k] ?? "")))}</div>
            <div class="qf-info muted small"><span>fehlt im Eintrag dieser Nacht</span></div>
            <div class="qf-value">${input(k, 'inputmode="numeric"')}<span class="qf-unit muted small">${esc(def.unit)}</span></div>${err(k)}</div>`;
        })
        .join("")}</section>`
    : "";
  const gripHtml = grip
    ? `<section class="card"><div class="wo-head"><h3>Griffkraft · ${esc(Q().RHYTHM_LABELS[grip.rhythm])}</h3>${isKept("grip") ? keptMark("grip", gripStateOf(f, grip)) : `<button class="linkbtn" data-act="qf-skip-grip">überspringen</button>`}</div>
      <div class="qf-grip">
        <p class="qf-grip__last muted small">${
          grip.lastDate ? !isKept("grip") ? `Zuletzt am ${esc(D.formatDate(grip.lastDate))}` : `Zuletzt: links ${esc(F(grip.lastLeftKg ?? 0, 1))} kg, rechts ${esc(F(grip.lastRightKg ?? 0, 1))} kg am ${esc(D.formatDate(grip.lastDate))}` : "Noch keine Messung"
        }</p>
        <div class="qf-grip__fields">
          <div class="field"><label for="qf-grip-left">Links <span class="muted">(kg)</span></label>${input("grip|left", 'inputmode="decimal" aria-label="Griffkraft links in kg"')}</div>
          <div class="field"><label for="qf-grip-right">Rechts <span class="muted">(kg)</span></label>${input("grip|right", 'inputmode="decimal" aria-label="Griffkraft rechts in kg"')}</div>
          <div class="field qf-grip__time"><label for="qf-grip-time">Uhrzeit</label><input id="qf-grip-time" class="qf-input" type="time" data-qf="grip|time" value="${esc(f.inputs["grip|time"] ?? gripTimeDefault(grip))}"></div>
        </div>
        <p class="muted small">${esc(D.gripTiming.gripWindowText(gripWindow()))}</p>${err("grip")}
      </div></section>`
    : "";
  const valuesHtml = [...groups.entries()]
    .map(
      ([title, list]) => `<section class="card"><div class="wo-head"><h3>${esc(title)}</h3><span class="qf-head-actions">${
        // Ruhepuls/HRV fällig (1.361.0, wie PC 1.0.435): Messung mit dem Brustgurt statt Bild-Upload
        title === "Heute fällig" && list.some((m) => STRAP_METRICS.has(m.metricId))
          ? `<button type="button" class="btn sm" data-act="qf-strap" ${f.strap && strapOpen() ? "disabled" : ""}>Messung mit Brustgurt</button>`
          : ""
      }${
        title === "Heute fällig" && list.some((m) => !STRAP_METRICS.has(m.metricId))
          ? `<label class="btn sm ${f.reading ? "is-busy" : ""}">${f.reading ? "Liest …" : "Upload"}<input type="file" accept="image/*,application/pdf,.pdf" data-qf-upload="${esc(list.map(valueKey).join(","))}" data-autosave-skip hidden ${f.reading ? "disabled" : ""}></label>`
          : ""
      }<button class="linkbtn" data-act="qf-skip-group" data-arg="${esc(list.map(valueKey).join(","))}">alle überspringen</button>${postponeHtml(list)}</span></div>
      ${title === "Heute fällig" && f.strap && strapOpen() ? strapPanelHtml() : ""}
      ${title === "Heute fällig" && (f.upload || f.reading) ? `<p class="${f.upload?.tone === "error" ? "warn" : "muted"} small" id="qf-upload-status" role="status">${esc(f.reading ? f.readStatus ?? "Datei wird gelesen …" : f.upload.text)}</p>` : ""}
      ${Q()
        .sectionsOf(list)
        .map(
          // Bereiche (1.377.0, wie PC 1.0.461): je Bereich überspringen oder auf einen Tag verschieben
          (sec) => `<div class="qf-section"><div class="qf-section__head"><span>${esc(sec.section)}</span><span class="qf-head-actions"><button class="linkbtn" data-act="qf-skip-group" data-arg="${esc(sec.items.map(valueKey).join(","))}">überspringen</button>${postponeHtml(sec.items)}</span></div>
      ${sec.items
        .map(
          // Aufbau je Zeile (1.186.0): Name über die ganze Breite (rechts der Rhythmus), darunter links „zuletzt …“
          // in zwei kurzen Zeilen, rechts Eingabefeld und Einheit – in jeder Zeile an derselben Stelle.
          (m) => `<div class="qf-row"><div class="qf-head"><strong class="qf-name">${esc(m.name)}</strong>${
            keptMark(valueKey(m), valueStateOf(f, valueKey(m))) ||
            (m.reason === "due" ? `<span class="qf-rhythm muted small">${esc(Q().RHYTHM_LABELS[m.rhythm])}</span>` : "")
          }</div>
          <div class="qf-info muted small">${
            m.lastDate ? !isKept(valueKey(m)) ? `<span>zuletzt am ${esc(D.formatDate(m.lastDate))}</span>` : `<span>zuletzt ${esc(F(m.lastValue ?? 0, m.decimals))} ${esc(m.unit)}</span><span>am ${esc(D.formatDate(m.lastDate))}</span>` : "<span>noch kein Wert</span>"
          }${f.notes?.[valueKey(m)] ? `<span>${esc(f.notes[valueKey(m)])}</span>` : ""}</div>
          <div class="qf-value sw-box">${input(valueKey(m), 'inputmode="decimal"')}${stopwatchHtml(m.unit, `qf-${valueKey(m)}`, m.name)}<span class="qf-unit muted small">${esc(m.unit)}</span></div>${err(valueKey(m))}</div>`,
        )
        .join("")}</div>`,
        )
        .join("")}</section>`,
    )
    .join("");
  const extraHtml = f.extra?.length
    ? `<section class="card"><div class="wo-head"><h3>Weitere Werte aus der Datei · ${esc(D.formatDate(today()))}</h3>${f.extra.some((x) => x.saved !== undefined) ? "" : `<button class="linkbtn" data-act="qf-extra-drop">verwerfen</button>`}</div>
      ${f.extra
        .map(
          (x, i) => `<div class="qf-row"><div class="qf-head"><strong class="qf-name">${esc(x.name)}</strong>
          ${x.use && x.saved === x.text ? SAVED_MARK : `<label class="qf-use"><input type="checkbox" data-qf-extra-use="${i}" ${x.use ? "checked" : ""}> speichern</label>`}</div>
          <div class="qf-info muted small">${x.note ? `<span>${esc(x.note)}</span>` : ""}</div>
          <div class="qf-value"><input class="qf-input" data-qf-extra="${i}" value="${esc(x.text)}" inputmode="decimal" autocomplete="off" ${x.use ? "" : "disabled"}><span class="qf-unit muted small">${esc(x.unit)}</span></div>${err(`extra|${x.metricId}`)}</div>`,
        )
        .join("")}</section>`
    : "";
  // Tageswerte (1.307.0): Verweis zum Eintragen und überspringen (wie PC)
  const dayHtml = day.length
    ? `<section class="card qf-day"><div class="wo-head"><h3>Tageswerte</h3><button class="linkbtn" data-act="qf-skip-day" data-arg="${esc(day.map((d) => d.key).join(","))}">alle überspringen</button></div>
      ${day
        .map(
          (d) => `<div class="qf-row qf-row--day${d.key === "gut" || d.key === "bloating" ? " qf-row--gut" : ""}"><div class="qf-head"><strong class="qf-name">${esc(d.label)}</strong><span class="qf-rhythm muted small">${esc(Q().RHYTHM_LABELS[d.rhythm])}</span></div>
          <div class="qf-info muted small"><span>${d.lastDate ? `zuletzt am ${esc(D.formatDate(d.lastDate))}` : "noch kein Eintrag"}</span></div>
          <div class="qf-day__actions">${
            d.key === "gut" || d.key === "bloating"
              ? `<select class="qf-input qf-gut" id="qf-day-${esc(d.key)}" data-qf="day|${esc(d.key)}" aria-label="${esc(d.label)}"><option value="">– wählen –</option>${(d.key === "gut"
                  ? D.microbiome.BRISTOL.map((b) => [b.type, `Typ ${b.type} · ${b.label}`])
                  : D.microbiome.BLOATING_LABELS.map((l, i) => [i, l])
                )
                  .map(([v, l]) => `<option value="${v}" ${String(f.inputs[`day|${d.key}`] ?? "") === String(v) ? "selected" : ""}>${esc(l)}</option>`)
                  .join("")}</select>`
              : `<button class="btn sm" data-act="qf-day-open" data-arg="${esc(d.key)}">Eintragen</button>`
          }${isKept(dayKey(d)) ? keptMark("gut", gutStateOf(f)) : `<button class="linkbtn" data-act="qf-skip-day" data-arg="${esc(d.key)}">überspringen</button>`}</div>${err(`day|${d.key}`)}</div>`,
        )
        .join("")}</section>`
    : "";
  const empty = !values.length && !sleep.length && !grip && !day.length;
  return `${X.header("Werte nachtragen", { back: "home", intro: QF_INTRO })}<main class="wrap" ${autoAttrs("qf")}>
    ${empty ? `<section class="card"><p class="ok-note">Alles erfasst – es fehlt gerade kein Wert.</p></section>` : `<div class="qf-later-row"><button class="btn sm ghost" data-act="qf-later">Später erinnern (1 Std.)</button></div>${sleepHtml}${gripHtml}${valuesHtml}${dayHtml}${extraHtml}${autoSaveHtml("qf-save", { note: "Jeder Wert wird beim Verlassen des Feldes gespeichert; Schlaf und Griffkraft, sobald beide Felder ausgefüllt sind. Bis du die Seite verlässt, lässt sich alles noch ändern." })}${keptOf() ? `<button type="button" class="btn primary block" data-go="home">Fertig</button>` : ""}`}
  </main>`;
}

/**
 * Upload (1.94.0, wie am PC): Foto oder PDF der Waagen-Auswertung lesen (wie „Aus Waagen-App übernehmen“)
 * und die erkannten Werte sofort speichern (1.413.0, vorher blieben sie ungespeichert in den Feldern stehen):
 * fällige in ihren Feldern, alle weiteren darunter.
 */
export async function quickFillUpload(el) {
  if (el.dataset?.qfUpload === undefined || el.type !== "file") return false;
  const file = el.files?.[0];
  if (!file) return true;
  const f = (X.S.qf ??= { inputs: {}, errors: {} });
  const keys = new Set(String(el.dataset.qfUpload).split(","));
  const list = missingAll().values.filter((m) => keys.has(valueKey(m)));
  f.reading = true;
  f.readStatus = "Datei wird gelesen …";
  f.upload = null;
  X.rerender();
  let save = false;
  try {
    const { readScaleFile } = await import("./body.js");
    // Seit 1.106.0 gegen alle Messgrößen lesen (wie Body → „Bild oder PDF wählen“): fällige Werte in ihre
    // Felder, alle weiteren darunter zum Prüfen
    const bounds = (X.S.catalog?.body?.metrics ?? []).map((m) => ({ id: m.id, name: m.name, unit: m.unit ?? "", minValue: m.min_value ?? null, maxValue: m.max_value ?? null, decimals: m.decimals ?? 1 }));
    const vals = await readScaleFile(file, bounds, (text) => {
      f.readStatus = text;
      const s = document.getElementById("qf-upload-status");
      if (s) s.textContent = text;
    });
    // Gemeinsame Regel mit dem PC (1.413.0): plausible Werte sofort speichern, unsicher Gelesenes abgewählt zeigen
    const height = X.S.catalog?.pc?.profile?.[0]?.height_cm ?? null;
    const fill = D.scaleFill.planScaleFill(vals, list, height ? Number(height) : null);
    f.notes = {};
    for (const m of list) {
      if (fill.fields[m.metricId] === undefined) continue;
      f.inputs[valueKey(m)] = fill.fields[m.metricId];
      if (fill.notes[m.metricId]) f.notes[valueKey(m)] = fill.notes[m.metricId];
    }
    f.extra = fill.extra;
    f.scanHint = fill.count ? fill.hint : undefined;
    f.upload =
      fill.count
        ? { tone: "ok", text: `${fill.count} Werte erkannt, werden gespeichert …${fill.hint}` }
        : { tone: "error", text: fill.extra.length ? `Noch nichts gespeichert.${fill.hint}` : `In der Datei wurden keine Werte erkannt.${fill.hint}` };
    save = fill.count > 0;
  } catch (e) {
    f.upload = { tone: "error", text: e?.message || "Die Datei lässt sich nicht lesen." };
  } finally {
    f.reading = false;
    X.rerender();
    // Eingelesenes löst keine Eingabe aus – das Speichern selbst anstoßen
    if (save) autosaveNow("qf");
  }
  return true;
}

/** Eingelesener Wert von Hand geändert: BMI, Unterhautfettanteil usw. mitrechnen (1.413.0, wie PC) */
function followScan(f, metricId, text) {
  if (!f.notes) return;
  const due = missingAll().values.filter((m) => m.date === today());
  const shown = [...due, ...(f.kept?.shown?.values ?? []).filter((m) => m.date === today() && !due.some((x) => x.metricId === m.metricId))];
  const texts = {};
  const hints = {};
  for (const x of f.extra ?? []) if (x.use) texts[x.metricId] = x.text;
  for (const m of shown) {
    if (f.inputs[valueKey(m)]) texts[m.metricId] = f.inputs[valueKey(m)];
    hints[m.metricId] = f.notes[valueKey(m)] ?? "";
  }
  const height = X.S.catalog?.pc?.profile?.[0]?.height_cm ?? null;
  const r = D.scaleFill.rederive({ ...texts, [metricId]: text }, { ...hints, [metricId]: "" }, shown, height ? Number(height) : null);
  for (const m of shown) {
    if (r.fields[m.metricId] === undefined) continue;
    f.inputs[valueKey(m)] = r.fields[m.metricId];
    f.notes[valueKey(m)] = r.notes[m.metricId];
  }
}

/** Eingabe im Quick-Fill-Formular (ohne neu zu zeichnen). */
export function quickFillInput(el) {
  const f0 = (X.S.qf ??= { inputs: {}, errors: {} });
  if (el.dataset.qfExtra !== undefined) {
    const x = f0.extra?.[Number(el.dataset.qfExtra)];
    if (x) {
      x.text = el.value;
      followScan(f0, x.metricId, x.text);
    }
    return true;
  }
  if (el.dataset.qfExtraUse !== undefined) {
    const x = f0.extra?.[Number(el.dataset.qfExtraUse)];
    if (x) x.use = el.checked;
    X.rerender();
    return true;
  }
  if (el.dataset.qfPostpone !== undefined) {
    f0.postponeUntil = el.value;
    return true;
  }
  if (!el.dataset.qf) return false;
  const f = f0;
  f.inputs[el.dataset.qf] = el.value;
  if (f.notes?.[el.dataset.qf]) delete f.notes[el.dataset.qf];
  if (f.notes && el.dataset.qf.endsWith(`|${today()}`)) followScan(f, el.dataset.qf.split("|")[0], el.value);
  // von Hand geändert: kein Gurt-Wert mehr (Methode leer)
  if (f.strapKeys?.includes(el.dataset.qf)) f.strapKeys = f.strapKeys.filter((k) => k !== el.dataset.qf);
  return true;
}

/** „verschieben“ (1.377.0, wie PC 1.0.461): Kalender für den Tag, ab dem wieder gefragt wird. */
function postponeHtml(list) {
  const keys = list.map(valueKey).join(",");
  const f = X.S.qf ?? {};
  if (f.postpone !== keys) return `<button class="linkbtn" data-act="qf-postpone-open" data-arg="${esc(keys)}">verschieben</button>`;
  const t = today();
  return `<span class="qf-postpone"><input type="date" class="qf-postpone__date" aria-label="Verschieben auf" min="${esc(D.trends.shiftDays(t, 1))}" value="${esc(f.postponeUntil ?? D.trends.shiftDays(t, 7))}" data-qf-postpone data-autosave-skip><button type="button" class="btn sm" data-act="qf-postpone" data-arg="${esc(keys)}">OK</button><button class="linkbtn" data-act="qf-postpone-cancel">Abbrechen</button></span>`;
}

function postpone(all, until) {
  const values = all.filter((m) => !isKept(valueKey(m)));
  const t = today();
  const skips = Q().postponeSkips(values, until, t);
  if (!skips) {
    X.toast("Bitte einen Tag ab morgen wählen.");
    return;
  }
  const list = [...readLocal(SKIP_KEY), ...skips.map((s) => ({ k: s.kind, m: s.metricId, d: s.date }))];
  writeLocal(SKIP_KEY, JSON.parse(Q().serializeSkips(Q().parseSkips(JSON.stringify(list)), t)));
  if (X.S.qf) X.S.qf.postpone = null;
  X.toast(values.length === 1 ? `„${values[0].name}“ verschoben auf ${D.formatDate(until)}.` : `${values.length} Werte verschoben auf ${D.formatDate(until)}.`);
  X.rerender();
}

/** Seite „Werte nachtragen“ verlassen: Gespeichertes vergessen, angefangene Eingaben bleiben */
export function leaveQuickFill() {
  const f = X?.S.qf;
  if (!f?.kept) return;
  for (const k of Object.keys(f.kept.map)) for (const key of k === "grip" ? ["grip|left", "grip|right", "grip|time"] : [k, `${k}|bed`, `${k}|wake`]) delete f.inputs[key];
  f.kept = null;
  f.errors = {};
}

function skip(allValues, allSleep, grip = false, allDay = []) {
  // schon Gespeichertes bleibt, wie es ist
  const values = allValues.filter((m) => !isKept(valueKey(m)));
  const sleep = allSleep.filter((m) => !isKept(sleepKey(m)));
  const day = allDay.filter((k) => !isKept(`day|${k}`));
  const t = today();
  const list = [
    ...readLocal(SKIP_KEY),
    ...values.map((m) => ({ k: m.reason, m: m.metricId, d: m.reason === "gap" ? m.date : t })),
    ...sleep.map((m) => ({ k: "gap", m: Q().sleepSkipId(m), d: m.date })),
    ...(grip ? [{ k: "due", m: Q().GRIP_SKIP_ID, d: t }] : []),
    ...day.map((k) => ({ k: "due", m: QD().daySkipId(k), d: t })),
  ];
  writeLocal(SKIP_KEY, JSON.parse(Q().serializeSkips(Q().parseSkips(JSON.stringify(list)), t)));
  const n = values.length + sleep.length + (grip ? 1 : 0) + day.length;
  X.toast(n === 1 && grip ? "Griffkraft übersprungen." : n === 1 ? "Übersprungen." : `${n} Werte übersprungen.`);
  X.rerender();
}

function sleepDraftOf(r) {
  const s = (v) => (v === null || v === undefined ? "" : String(v));
  return {
    id: r.id,
    date: r.date,
    bedTime: r.bed_time,
    wakeTime: r.wake_time,
    sleepLatencyMin: s(r.sleep_latency_min),
    awakeMin: s(r.awake_min),
    awakenings: s(r.awakenings),
    awakeningsLong: s(r.awakenings_long),
    quality: s(r.quality),
    notes: r.notes ?? "",
    efficiencyPct: s(r.efficiency_pct),
    lightMin: s(r.light_min),
    deepMin: s(r.deep_min),
    remMin: s(r.rem_min),
    method: r.method ?? "",
  };
}

export const extrasActions = {
  // Messung mit dem Brustgurt (1.361.0, wie PC 1.0.435): Ergebnis in Ruhepuls/HRV, dann sofort speichern
  "qf-strap": () => {
    const f = (X.S.qf ??= { inputs: {}, errors: {} });
    f.strap = true;
    strapFor(
      (r, vo2) => {
        const S = X.S;
        const q = (S.qf ??= { inputs: {}, errors: {} });
        q.strap = false;
        if (vo2 && S.catalog?.body && S.body?.local) {
          try {
            B.saveValue(S.catalog, S.body.local, { metricId: D.spiro.VO2MAX_METRIC_ID, date: today(), value: vo2.value, method: D.vo2Estimate.UTH_METHOD, notes: D.vo2Estimate.uthText(vo2) }, { uuid: X.uuid, now: new Date() });
            void X.store.set("body", S.body.local);
            X.toast(`VO2max-Schätzung ${D.formatNumber(vo2.value, 1)} ml/kg/min gespeichert`);
          } catch (e) {
            X.toast(`VO2max-Schätzung nicht gespeichert: ${e?.message ?? e}`, true);
          }
        }
        const due = missingAll().values.filter((m) => m.reason === "due" && m.date === today());
        const fill = strapFill(due, r);
        q.inputs = { ...q.inputs, ...fill };
        q.strapKeys = [...new Set([...(q.strapKeys ?? []), ...Object.keys(fill)])];
        X.rerender();
        autosaveNow("qf");
      },
      { vo2Info: strapVo2Info },
    );
    X.rerender();
  },
  "qf-skip-day": (el) => skip([], [], false, String(el.dataset.arg ?? "").split(",").filter(Boolean)),
  "qf-day-open": (el) => openDayValue(String(el.dataset.arg ?? "")),
  // „Später“ (1.307.0 wie PC): Quick-Fill-Erinnerungen eine Stunde ruhen lassen
  "qf-later": () => {
    const S = X.S;
    S.prefs.fillSnooze = { d: today(), u: QD().snoozeTime(nowClock()) };
    void X.store?.set?.("prefs", S.prefs);
    X.toast(`Erinnerung pausiert bis ${S.prefs.fillSnooze.u} Uhr.`);
    X.go("home");
  },
  "qf-skip-group": (el) => {
    const keys = new Set(String(el.dataset.arg).split(","));
    skip(missingAll().values.filter((m) => keys.has(valueKey(m))), []);
  },
  "qf-skip-sleep": () => skip([], missingAll().sleep),
  "qf-postpone-open": (el) => {
    const f = (X.S.qf ??= { inputs: {}, errors: {} });
    f.postpone = String(el.dataset.arg ?? "");
    f.postponeUntil = null;
    X.rerender();
  },
  "qf-postpone-cancel": () => {
    if (X.S.qf) X.S.qf.postpone = null;
    X.rerender();
  },
  "qf-postpone": (el) => {
    const keys = new Set(String(el.dataset.arg).split(","));
    const dateEl = el.parentElement?.querySelector("[data-qf-postpone]");
    const until = String(dateEl?.value ?? X.S.qf?.postponeUntil ?? "");
    postpone(missingAll().values.filter((m) => keys.has(valueKey(m))), until);
  },
  "qf-extra-drop": () => {
    if (X.S.qf) X.S.qf.extra = [];
    X.rerender();
  },
  "qf-skip-grip": () => skip([], [], true),
  "qf-save": async () => {
    const S = X.S;
    const f = (S.qf ??= { inputs: {}, errors: {} });
    const db = buildDb();
    const { values, sleep, sleepRows, grip, day } = shownAll(db);
    const errors = {};
    const bodyItems = [];
    for (const m of values) {
      const v = Q().parseFillInput(f.inputs[valueKey(m)] ?? "");
      const e = Q().fillInputError(v, m);
      if (e) errors[valueKey(m)] = e === "Bitte eine Zahl eingeben." ? e : `Erlaubt: ${F(m.minValue, m.decimals)}–${F(m.maxValue, m.decimals)} ${m.unit}`;
      else if (v !== null && !sameKept(valueKey(m), valueStateOf(f, valueKey(m)))) bodyItems.push({ m, v });
    }
    // Weitere Werte aus der Datei (angehakt) als Messung von heute
    for (const x of f.extra ?? []) {
      if (!x.use) continue;
      const v = Q().parseFillInput(x.text ?? "");
      if (v === null) continue;
      if (Number.isNaN(v) || (x.minValue !== null && v < x.minValue) || (x.maxValue !== null && v > x.maxValue)) {
        errors[`extra|${x.metricId}`] = x.minValue !== null && x.maxValue !== null ? `Erlaubt: ${F(x.minValue, x.decimals)}–${F(x.maxValue, x.decimals)} ${x.unit}` : "Bitte eine Zahl eingeben.";
        continue;
      }
      if (x.saved === x.text || bodyItems.some((b) => b.m.metricId === x.metricId)) continue;
      bodyItems.push({ m: { metricId: x.metricId, date: today() }, v });
    }
    const nights = [];
    const patches = new Map();
    for (const m of sleep) {
      const k = sleepKey(m);
      if (m.kind === "night") {
        const bed = Q().parseClock(f.inputs[`${k}|bed`] ?? "");
        const wake = Q().parseClock(f.inputs[`${k}|wake`] ?? "");
        if (bed === null && wake === null) continue;
        // Sofort speichern (1.131.0): halb ausgefüllte Nacht bleibt stehen, bis beide Zeiten da sind
        if ((!bed || !wake) && S.autosaving) continue;
        if (!bed || !wake) {
          errors[k] = "Bitte Zubettgehen und Aufstehen als Uhrzeit eingeben, z. B. 23:15.";
          continue;
        }
        if (sameKept(k, `${bed}|${wake}`)) continue;
        // schon angelegte Nacht ändern statt eine zweite anzulegen
        const row = sleepRows.find((r) => r.id === keptOf()?.map[k]?.id);
        if (row) {
          nights.push({ ...sleepDraftOf(row), bedTime: bed, wakeTime: wake });
          continue;
        }
        nights.push({ id: null, date: m.date, bedTime: bed, wakeTime: wake, sleepLatencyMin: "", awakeMin: "", awakenings: "", awakeningsLong: "", quality: "", notes: "", efficiencyPct: "", lightMin: "", deepMin: "", remMin: "", method: "" });
        continue;
      }
      const v = Q().parseFillInput(f.inputs[k] ?? "");
      const e = Q().sleepInputError(v, m.field);
      if (e) {
        errors[k] = e;
        continue;
      }
      if (v === null || sameKept(k, String(v))) continue;
      const row = sleepRows.find((r) => r.id === m.logId);
      if (!row) continue;
      const draft = patches.get(row.id) ?? sleepDraftOf(row);
      draft[m.field] = String(v);
      patches.set(row.id, draft);
    }
    // Griffkraft: beide Hände oder keine (wie am PC)
    let gripDraft = null;
    if (grip) {
      const left = Q().parseFillInput(f.inputs["grip|left"] ?? "");
      const right = Q().parseFillInput(f.inputs["grip|right"] ?? "");
      const e = Q().gripInputError(left) ?? Q().gripInputError(right);
      if (e) errors.grip = e;
      else if ((left === null) !== (right === null)) {
        if (!S.autosaving) errors.grip = "Bitte beide Hände eintragen (oder beide leer lassen).";
      }
      else if (left !== null) {
        // Uhrzeit ist Pflicht (1.126.0, wie PC 1.0.201)
        const time = f.inputs["grip|time"] ?? gripTimeDefault(grip);
        if (D.gripTiming.minutesOf(time) === null) errors.grip = "Bitte die Uhrzeit der Messung angeben.";
        else if (!sameKept("grip", gripStateOf(f, grip))) gripDraft = { date: grip.date, time, leftKg: left, rightKg: right };
      }
    }
    // Stuhlgang und Blähungen (1.346.0, wie PC 1.0.408): ein Eintrag im Verdauungstagebuch für heute
    const bristol = day.some((d) => d.key === "gut") ? QD().parseGutChoice(f.inputs["day|gut"], 7, 1) : null;
    const bloating = day.some((d) => d.key === "bloating") ? QD().parseGutChoice(f.inputs["day|bloating"], 3) : null;
    if (Number.isNaN(bristol)) errors["day|gut"] = "Bitte einen Bristol-Typ von 1 bis 7 wählen.";
    if (Number.isNaN(bloating)) errors["day|bloating"] = "Bitte eine Stärke wählen.";
    const gutKept = keptOf()?.map.gut;
    const gutFill = Number.isNaN(bristol) || Number.isNaN(bloating) || sameKept("gut", gutStateOf(f)) ? null : QD().gutFillInput({ bristol, bloating, date: today(), time: gutKept?.time ?? nowClock() });
    const gutInput = gutFill && { ...gutFill, id: gutKept?.id ?? null };
    f.errors = errors;
    if (Object.keys(errors).length) {
      X.rerender();
      return X.toast("Bitte die markierten Felder prüfen.", true);
    }
    const gutCount = gutInput ? (gutInput.bristol !== null && gutInput.bloating !== null ? 2 : 1) : 0;
    const total = bodyItems.length + nights.length + patches.size + (gripDraft ? 1 : 0) + gutCount;
    if (!total) return S.autosaving ? undefined : X.toast("Noch kein Wert eingetragen.", true);
    const map = {};
    try {
      for (const { m, v } of bodyItems) {
        const method = m.name && f.strapKeys?.includes(valueKey(m)) ? D.chestStrap.STRAP_METHOD : "";
        B.saveValue(S.catalog, S.body.local, { metricId: m.metricId, date: m.date, time: "", value: v, method, notes: "", editId: null }, { uuid: X.uuid, now: new Date() });
      }
      for (const draft of [...nights, ...patches.values()]) {
        const res = L.saveSleep(db, S.logs, draft, { uuid: X.uuid, now: new Date() });
        if (res.errors) throw new Error(Object.values(res.errors)[0]);
        if (nights.includes(draft)) map[`sleep|night|${draft.date}`] = { state: `${draft.bedTime}|${draft.wakeTime}`, id: res.row.id };
      }
      if (gripDraft) {
        const res = L.saveGrip(db, S.logs, gripDraft, { uuid: X.uuid, now: new Date() });
        if (res.errors) throw new Error(Object.values(res.errors)[0]);
      }
      if (gutInput) {
        S.health ??= HD.emptyHealthLocal();
        const id = HD.saveGut(S.catalog, S.health, gutInput, { uuid: X.uuid, now: new Date() });
        map.gut = { state: gutStateOf(f), id, time: gutInput.time };
        if (gutInput.bristol !== null) map["day|gut"] = map.gut;
        if (gutInput.bloating !== null) map["day|bloating"] = map.gut;
        await X.store.set("health", S.health);
      }
      if (bodyItems.length) await X.store.set("body", S.body.local);
      if (nights.length || patches.size || gripDraft) await X.store.set("logs", S.logs);
    } catch (e) {
      X.rerender();
      return X.toast(e.message, true);
    }
    // Gespeichertes bleibt mit seinem Stand stehen (1.396.0)
    for (const { m } of bodyItems) if (m.name) map[valueKey(m)] = { state: valueStateOf(f, valueKey(m)) };
    for (const m of sleep) {
      const v = m.kind === "night" ? null : Q().parseFillInput(f.inputs[sleepKey(m)] ?? "");
      if (v !== null && patches.has(m.logId)) map[sleepKey(m)] = { state: String(v) };
    }
    if (gripDraft) {
      f.inputs["grip|time"] = gripDraft.time; // die Vorgabe „jetzt“ liefe sonst weiter und gälte als Änderung
      map.grip = { state: gripStateOf(f, grip) };
    }
    const done = new Set(bodyItems.filter((b) => b.m.metricId && !b.m.name).map((b) => `extra|${b.m.metricId}`));
    S.qf = {
      ...f,
      errors: {},
      // Meldung des Uploads erst nach dem Speichern auf „gespeichert“
      ...(f.scanHint !== undefined ? { upload: { tone: "ok", text: `${total === 1 ? "1 Wert" : `${total} Werte`} gespeichert.${f.scanHint}` }, scanHint: undefined } : {}),
      // bleiben wie am PC stehen und lassen sich berichtigen (1.413.0)
      extra: (f.extra ?? []).map((x) => (x.use && done.has(`extra|${x.metricId}`) ? { ...x, saved: x.text } : x)),
      kept: { map: { ...f.kept?.map, ...map }, shown: { values, sleep, grip, day } },
    };
    X.toast(total === 1 ? "1 Wert gespeichert – mit „An den PC senden“ übertragen." : `${total} Werte gespeichert – mit „An den PC senden“ übertragen.`);
    X.rerender();
  },
  "dq-ok": (el) => confirmDq(String(el.dataset.arg).split("\u0001")),
  "dq-reset": () => {
    writeLocal(DQ_KEY, []);
    X.toast("Bestätigungen auf diesem Handy zurückgesetzt.");
    X.rerender();
  },
};

// ------------------------------------------------------------------ Insights: Empfehlungen

export function goalAdviceCard(db, card, t = today()) {
  const G = D.goalAdvice;
  const goals = G.parseMainGoals(db.settings.get(G.MAIN_GOALS_KEY) ?? null);
  const consent = G.parseConsent(db.settings.get(G.AI_CONSENT_KEY) ?? null);
  const title = "Empfehlungen zu deinen Hauptzielen";
  const link = (s) =>
    bookSourceLink(s, `${esc(D.BOOKS[s.book].collection)}: „${esc(s.title)}“`);
  if (!goals.length) {
    return card("goal-advice", title, "", `<p class="muted">Noch keine Hauptziele gewählt – unter Settings → Hauptziele (z. B. Fettabbau, Muskelaufbau).</p>`, { wide: true });
  }
  const labels = goals.map((g) => G.MAIN_GOAL_LABELS[g]).join(", ");
  if (!consent) {
    return card(
      "goal-advice",
      title,
      labels,
      `<p class="muted small card__note">Empfehlungen und Bewertungen deiner Werte gibt es erst mit Einwilligung unter Settings → Hauptziele. Bis dahin die passenden Stellen aus der Ultima Edition:</p>
      ${G.goalReading(goals)
        .map((r) => `<h4 class="logs-sub">${esc(G.MAIN_GOAL_LABELS[r.goal])}</h4><ul class="plain-list">${r.sources.map((s) => `<li>${link(s)}</li>`).join("")}</ul>`)
        .join("")}`,
      { wide: true },
    );
  }
  // 1.380.1: 21 Tage, der Gewichtsvergleich braucht die Tage 14–20 davor
  const data = O.insightsFor(db, D.trends.shiftDays(t, -(G.ADVICE_LOAD_DAYS - 1)), t);
  const advice = G.goalAdvice({
    goals,
    to: t,
    nutrition: data.nutrition,
    energy: data.energy ?? [],
    sleep: data.sleep,
    measurements: data.measurements,
    neat: data.neat ?? [],
    stepGoal: D.stepsGoal.stepGoalOf(data.goal),
    cardioSteps: cardioStepsOf(db, D.trends.shiftDays(t, -(G.ADVICE_LOAD_DAYS - 1))),
    setLog: O.setLog(db),
  });
  const LABEL = { act: "Handlungsbedarf", info: "Hinweis", ok: "im Rahmen", nodata: "zu wenige Werte" };
  const act = advice.filter((a) => a.status === "act").length;
  return card(
    "goal-advice",
    title,
    `${D.formatDate(D.trends.shiftDays(t, -(G.ADVICE_DAYS - 1)))} – ${D.formatDate(t)}`,
    `<p class="muted small">Ziele: ${esc(labels)}. ${act ? `${act}× Handlungsbedarf.` : "Kein Handlungsbedarf erkannt."}</p>
    <div class="advice-list">${advice
      .map(
        (a) => `<div class="advice advice--${a.status}"><div class="advice__head"><strong>${esc(a.title)}</strong><span class="advice__status">${LABEL[a.status]}</span></div>
        <p>${esc(a.text)}</p><p class="muted small">Deine Werte: ${esc(a.basis)}</p>${link(a.source)}</div>`,
      )
      .join("")}</div>
    <p class="card__note">Feste Regeln mit Grenzwerten aus der Ultima Edition, gerechnet aus deinen Werten der letzten ${G.ADVICE_DAYS} Tage (mind. 4 Tage je Regel), wie am PC. Ersetzt keine ärztliche Beratung. Einwilligung vom ${esc(D.formatDate(consent.acceptedAt.slice(0, 10)))}.</p>`,
    { wide: true },
  );
}

// Insights → Ziele: seit 1.91.0 mit Bearbeiten in goalsparity.js

// ------------------------------------------------------------------ Insights: Datenqualität

function confirmedKeys(db) {
  return [...D.dataQuality.parseConfirmed(db.settings.get(D.dataQuality.DQ_CONFIRMED_KEY) ?? null), ...readLocal(DQ_KEY)];
}

function confirmDq(keys) {
  writeLocal(DQ_KEY, D.dataQuality.addConfirmed(readLocal(DQ_KEY), keys));
  X.toast(keys.length === 1 ? "Als erledigt bestätigt." : `${keys.length} Hinweise als erledigt bestätigt.`);
  X.rerender();
}

export function dataQualityCard(db, card, t = today()) {
  const Qd = D.dataQuality;
  const from = D.trends.shiftDays(t, -29);
  const data = O.insightsFor(db, from, t);
  const categories = new Map((db.pc.body_metric ?? []).map((m) => [m.id, m.category]));
  const all = Qd.dataQuality({
    from,
    to: t,
    gapTo: D.trends.shiftDays(t, -1),
    setLog: O.setLog(db),
    workouts: data.workouts,
    measurements: O.measurementsBetween(db, null, D.trends.shiftDays(from, -60), t),
    categoryOf: (id) => categories.get(id),
    hrt: null,
    sleep: data.sleep,
    nutrition: data.nutrition,
    neat: data.neat ?? [],
    glucose: GLD.allReadings(X.S.catalog, X.S.glucose).filter((g) => g.measuredAt.slice(0, 10) >= from),
  });
  const confirmed = confirmedKeys(db);
  const open = Qd.withoutConfirmed(all, confirmed);
  const hidden = all.length - open.length;
  const shown = open.slice(0, 30);
  return card(
    "data-quality",
    "Datenqualität",
    `${open.length} offen`,
    `${
      open.length
        ? `<ul class="plain-list insight-list">${shown
            .map((i) => `<li><span class="tag">${esc(Qd.QUALITY_KIND_LABELS[i.kind])}</span> <strong>${esc(i.area)}:</strong> ${esc(i.text)} <button class="linkbtn small" data-act="dq-ok" data-arg="${esc(i.key)}">Erledigt</button></li>`)
            .join("")}</ul>
          ${open.length > 1 ? `<button class="linkbtn small" data-act="dq-ok" data-arg="${esc(open.map((i) => i.key).join("\u0001"))}">Alle ${open.length} als erledigt bestätigen</button>` : ""}
          ${open.length > shown.length ? `<p class="muted small">… und ${open.length - shown.length} weitere.</p>` : ""}`
        : `<p class="muted">Keine offenen Lücken, Ausreißer oder Doppelten seit ${esc(D.formatDate(from))}.</p>`
    }
    ${hidden ? `<p class="muted small">${hidden} als erledigt bestätigt und ausgeblendet. <button class="linkbtn small" data-act="dq-reset">Bestätigungen dieses Handys zurücksetzen</button></p>` : ""}
    <p class="card__note">Letzte 30 Tage, Regeln wie am PC (Insights → Datenqualität). Gibt es keine Daten (z. B. Uhr nicht getragen), „Erledigt“ tippen – der Hinweis bleibt dann auf diesem Handy ausgeblendet; am PC bestätigte Hinweise sind hier ebenfalls ausgeblendet.</p>`,
    { wide: true },
  );
}

// ------------------------------------------------------------------ Health: Termine

export function appointmentsHtml(db, t = today()) {
  const A = D.appointments;
  const list = (db.pc.appointment ?? [])
    .filter((a) => !a.done && a.date >= t)
    .sort((a, b) => (a.date + (a.time ?? "")).localeCompare(b.date + (b.time ?? "")));
  if (!list.length) return `<p class="muted">Keine anstehenden Termine. Termine legst du am PC unter Health → Labor → Termine an.</p>`;
  return `<ul class="plain-list appt-list">${list
    .map((a) => {
      const detail = A.appointmentDetail({ kind: a.kind, location: a.location ?? null, fasting: !!a.fasting });
      return `<li><strong>${esc(a.title)}</strong> <span class="tag">${esc(A.whenText(a.date, t))}</span><br>
        <span class="muted small">${esc(D.formatDate(a.date))}${a.time ? ` · ${esc(a.time)} Uhr` : ""}${detail ? ` · ${esc(detail)}` : ""}</span>${a.notes ? `<p class="small">${esc(a.notes)}</p>` : ""}</li>`;
    })
    .join("")}</ul>`;
}

// ------------------------------------------------------------------ Nutrition: Wochenplan

// Nutrition → Planen: seit 1.92.0 mit Bearbeiten in planparity.js

const QF_INTRO = "Werte, die kein Import liefert – aus der letzten Messung, nach ihrem Rhythmus fällig, aus der letzten Nacht oder die Griffkraft. Leere Felder bleiben offen. Die Auswahl stellst du am PC unter Settings → Quick Fill ein.";
