// Jumyō Stark Prinzip Mobil – Overview wie am PC (1.6.0): dieselben Karten mit denselben Werten und
// Grafiken (LiveOverview.tsx, DashboardWidgets.tsx, Widgets.tsx) in der Anordnung, die am PC
// unter „Übersicht anpassen“ gewählt ist (Settings `ui.overview_layout`). Daten: pcoverview.js
// (wie der Rust-Kern), Rechnung: pcdomain.js (= src/domain der Desktop-App).

import { verdictCardBody, verdictData } from "./connections.js";
import { arrangeCards } from "./layoutedit.js";
import * as P from "./pcdb.js";
import * as O from "./pcoverview.js";
import * as D from "./pcdomain.js";
import { barTrendSvg, COLOR, dayChartHtml, esc, trendSvg } from "./pcview.js";
import { REGIONS } from "./musclemap/regions.js";
import { stepsDayHtml } from "./heart.js";
import { stepsConfirmHtml } from "./stepsconfirm.js";
import { overviewCaffeine } from "./icoach.js";
import { alcoholDayBody } from "./alcoholview.js";
import { overviewGutBody } from "./microbiome.js";
import * as CM from "./cardiomap.js";
import * as PS from "./pcsettings.js";
import * as store from "./store.js";
import { buildDb } from "./diary.js";
import { cycleBands } from "./cyclebands.js";
import { openItemsNow, phoneTab } from "./openitems.js";
import { withCarbCycle } from "./carbcycle.js";
import { autoAttrs, autoSaveHtml } from "./autosave.js";
import { isPrime } from "./primemode.js";
import { dayTimelineBody } from "./daytimeline.js";
import * as CF from "./caffeinedata.js";
import * as GLD from "./glucosedata.js";
import * as SD from "./superdata.js";
import { primeCoreHtml } from "./primecore.js";
import { runningProtocolsBody } from "./protocolsview.js";
import * as SQ from "./stepequiv.js";

let X = null; // { S, buildDb, rerender, today }

export function initOverview(ctx) {
  X = ctx;
}

const F = (v, d = 0) => D.formatNumber(v, d);
const dur = (m) => D.formatDuration(m);

// ------------------------------------------------------------------ Bausteine

/**
 * Overview-Karten lassen sich zuklappen (1.52.0): Tippen auf den Kartenkopf zeigt nur noch den
 * Titel. Der Zustand bleibt auf diesem Handy gespeichert, die Overview wird so deutlich kürzer.
 */
const COLLAPSED_KEY = "lifespan.overview.collapsed";
/** Overview „Reduziert“ (1.303.2): dort sind Karten zugeklappt, bis man sie öffnet – geöffnete merkt sich diese Liste. */
const REDUCED_OPEN_KEY = "lifespan.overview.reducedOpen";

function storedSet(key) {
  try {
    const list = JSON.parse(localStorage.getItem(key) ?? "[]");
    return new Set(Array.isArray(list) ? list : []);
  } catch {
    return new Set();
  }
}

const collapsedCards = () => storedSet(COLLAPSED_KEY);
const reducedOpenCards = () => storedSet(REDUCED_OPEN_KEY);

if (typeof document !== "undefined") {
  // „toggle“ steigt nicht auf – deshalb in der Einfangphase am Dokument
  document.addEventListener(
    "toggle",
    (event) => {
      const el = event.target;
      if (!(el instanceof HTMLDetailsElement) || !el.classList.contains("ov-card")) return;
      // Reduziert: geöffnete Karten merken; sonst zugeklappte (bis 1.303.1 vergaß „Reduziert“ den Zustand)
      const reduced = el.classList.contains("ov-card--row");
      const set = reduced ? reducedOpenCards() : collapsedCards();
      if (el.open === reduced) set.add(el.dataset.card);
      else set.delete(el.dataset.card);
      try {
        localStorage.setItem(reduced ? REDUCED_OPEN_KEY : COLLAPSED_KEY, JSON.stringify([...set]));
      } catch {
        // ohne Speicher bleibt der Zustand nur bis zum Neuladen
      }
    },
    true,
  );
  // Pfeil im Kartenkopf (1.374.0): führt zur Seite, ohne die Karte auf- oder zuzuklappen
  document.addEventListener(
    "click",
    (event) => {
      if (event.target instanceof Element && event.target.closest(".ov-card__go")) event.preventDefault();
    },
    true,
  );
}

/** Zuklappbare Karte anderer Seiten (1.74.0, Training → Datenbank): gleicher Speicher wie die Overview. */
export const cardOpen = (id) => !collapsedCards().has(id);

/** Zuklappbare Karte aufklappen (1.344.0, z. B. Übungsdatenbank für eine Übung aus der Challenge) */
export function openCard(id) {
  const set = collapsedCards();
  if (!set.delete(id)) return;
  try {
    localStorage.setItem(COLLAPSED_KEY, JSON.stringify([...set]));
  } catch {
    // ohne Speicher bleibt der Zustand nur bis zum Neuladen
  }
}

/**
 * Overview „Reduziert“ (1.118.0, wie PC 1.0.194): Karten zugeklappt, im Kopf eine Kennzahl statt der
 * Beschriftung. Wird beim Zeichnen gesetzt (`overviewCardsHtml`).
 */
let reducedFigures = null;
/** Tag der Overview beim Zeichnen der Karten (für die Sprungziele, 1.374.0) */
let cardDate = null;

/**
 * Pfeil im Kartenkopf zur Seite des Tages (1.374.0, wie PC 1.0.450: Titel als Link). Ziele aus
 * `D.overviewLinks` – Ernährung → Tagebuch des Tages, NEAT → Training · NEAT des Tages usw.
 */
export function cardGoAttrs(id, date) {
  const t = D.overviewLinks.overviewCardTarget(id);
  if (!t) return null;
  let attrs = `data-act="menu-go" data-arg="${esc(t.section)}"`;
  if (t.tab) attrs += ` data-tab="${esc(t.tab)}"`;
  if (t.view === "analysis") attrs += ` data-page="analysis"`;
  if (t.withDate && date) {
    if (t.section === "nutrition") attrs += ` data-diary-date="${esc(date)}"`;
    if (t.section === "training" && t.tab === "neat") attrs += ` data-neat-date="${esc(date)}"`;
  }
  return attrs;
}

function cardGoHtml(id, title) {
  const attrs = cardGoAttrs(id, cardDate);
  return attrs ? ` <button type="button" class="ov-card__go" ${attrs} aria-label="${esc(title)} öffnen" title="${esc(title)} öffnen">›</button>` : "";
}

function card(id, title, meta, body, { area = "", wide = false } = {}) {
  const open = reducedFigures ? reducedOpenCards().has(id) : !collapsedCards().has(id);
  const tag = reducedFigures ? (reducedFigures[id] ?? "") : meta;
  return `<details class="card ov-card ${area ? `card--${area}` : ""} ${wide ? "ov-card--wide" : ""}${reducedFigures ? " ov-card--row" : ""}" data-card="${esc(id)}"${open ? " open" : ""}>
    <summary class="wo-head ov-card__head"><h3>${esc(title)}${cardGoHtml(id, title)}</h3>${tag ? `<span class="tag">${esc(tag)}</span>` : ""}</summary>
    ${body}</details>`;
}

/** Kennzahl je Karte für die zugeklappte Zeile */
function keyFigures(data, sleepMin) {
  const n = data.nutritionToday;
  const w = data.weightLast30Days?.at(-1);
  return {
    training: data.workoutsToday.length ? `${data.workoutsToday.length} ${data.workoutsToday.length === 1 ? "Einheit" : "Einheiten"}` : data.lastWorkout ? `zuletzt ${D.formatDate(data.lastWorkout.date)}` : "",
    recovery: data.recoveryToday?.readiness != null ? `${data.recoveryToday.readiness}/10` : "",
    nutrition: n ? `${F(n.energyKcal)} kcal` : "",
    sleep: sleepMin ? dur(sleepMin) : "",
    neat: data.neatToday?.steps != null ? `${F(data.neatToday.steps)} Schritte` : "",
    energy: data.energyToday?.totalKcal != null ? `${F(data.energyToday.totalKcal)} kcal` : "",
    weight: w ? `${F(w.value, 1)} kg` : "",
  };
}

/** Eingaben der Zeilen „Heute“ (reduzierte Overview und Prime) und die Schlafdauer mit Nickerchen */
function todayInputOf(data, widgets, isToday) {
  const goal = data.goal ? D.withProteinFromWeight(data.goal, data.stepEnergyToday.weightKg) : null;
  const need = D.dailyNeed(goal, data.stepEnergyToday.kcal, data.energyToday);
  const macros = goal ? D.dayMacroGoals(goal, need, data.energyToday) : null;
  const naps = D.sleep.napMinutesByDate(data.napsLast7Days ?? []);
  const sleepMin = data.sleepToday ? data.sleepToday.sleepMin + (naps.get(data.sleepToday.date) ?? 0) : null;
  const vital = (id) => {
    const m = data.vitalsLast7Days.filter((x) => x.metricId === id).at(-1);
    return m && m.date === data.date ? m.value : null;
  };
  const next = widgets.dashboard.nextPlanDay;
  const todayInput = {
    today: data.date,
    readiness: data.recoveryToday?.readiness ?? null,
    sleepMin,
    restingHr: vital(O.RESTING_HR_METRIC_ID),
    hrvMs: vital(O.HRV_METRIC_ID),
    kcal: data.nutritionToday?.energyKcal ?? null,
    kcalTarget: need?.total ?? null,
    proteinG: data.nutritionToday?.proteinG ?? null,
    proteinTarget: macros?.proteinG ?? null,
    proteinMinimum: macros?.minimums?.protein ?? null,
    training: {
      done: data.workoutsToday.map((w) => ({ title: w.title, setCount: w.exercises.flatMap((e) => e.sets).filter((s) => !s.isWarmup).length, running: w.status === "active" })),
      next: next ? { name: next.dayName, date: next.scheduledDate, time: next.scheduledTime } : null,
      dayKind: null,
    },
    openItems: isToday ? openItemsNow().length : null,
    waterMl: widgets.dashboard.water.find((w) => w.date === data.date)?.value ?? null,
    waterGoalMl: data.goal?.waterL != null ? Math.round(data.goal.waterL * 1000) : null,
    steps: data.neatToday?.steps ?? null,
    stepGoal: data.goal?.steps ?? null,
  };
  return { todayInput, sleepMin };
}

/** Block „Heute“ der reduzierten Overview */
function todayBlockHtml(data, widgets, isToday) {
  const { todayInput, sleepMin } = todayInputOf(data, widgets, isToday);
  const lines = D.overviewToday.overviewToday(todayInput);
  // Geführter Tagesablauf (1.120.0, wie PC 1.0.196): Wiegen nur, wer sich in 30 Tagen gewogen hat
  const weights = data.weightLast30Days ?? [];
  const flow = isToday ? D.dayFlow.dayFlow({ ...todayInput, weighedToday: weights.length ? weights.some((w) => w.date === data.date) : null, hidden: X.S.prefs?.flowHidden ?? [] }) : null;
  return {
    sleepMin,
    html: `<section class="card ov-today ov-card--wide"><h3>${isToday ? "Heute" : esc(D.formatDate(data.date))}</h3>
      <ul class="ov-today__lines">${lines
        .map((l) => `<li class="ov-today__line is-${l.state}"><span class="ov-today__label">${esc(l.label)}</span><span class="ov-today__value">${esc(l.value)}</span></li>`)
        .join("")}</ul></section>${flow && flow.steps.length ? flowHtml(flow, data.date) : ""}${isToday && widgets.insights ? qualityHtml(D.coverageSummary(D.coverage(widgets.insights, data.date))) : ""}`,
  };
}

// Datenqualität sichtbar (1.120.0, wie PC 1.0.196): Kurzfassung „Auswertung verbessern“ aus Insights
function qualityHtml(q) {
  return `<p class="ov-quality ov-card--wide"><span class="ov-quality__label">Datenqualität</span> <span>${esc(q.text)}</span> <button class="linkbtn" data-act="ins-coverage">Details</button></p>`;
}

/**
 * Ziel je Punkt des Tagesablaufs (1.130.0, wie PC 1.0.204): jeder Punkt führt dorthin; „Offene
 * Punkte“ zum ersten noch offenen Punkt, „Schritte“ zur Schritteingabe des Tages.
 */
function flowGoAttrs(key, date) {
  const go = (section, tab = null) => `data-act="menu-go" data-arg="${section}"${tab ? ` data-tab="${tab}"` : ""}`;
  switch (key) {
    case "check": return go("recovery");
    case "weigh": return go("body", "entry");
    case "meals":
    case "water": return go("nutrition");
    case "training": return go("training");
    case "steps": return stepsEntryAttrs(date);
    case "open": {
      const first = openItemsNow()[0];
      return first ? go(first.section, phoneTab(first)) : go("checklists");
    }
    default: return go("checklists");
  }
}

function flowHtml(flow, date) {
  const next = flow.next;
  return `<section class="card ov-flow ov-card--wide"><h3>Tagesablauf <span class="muted small">${flow.done} von ${flow.steps.length} erledigt</span></h3>
    ${next ? `<p class="ov-flow__next">Als Nächstes: <strong>${esc(next.label)}</strong>${next.detail ? ` <span class="muted">· ${esc(next.detail)}</span>` : ""} <button class="btn sm primary" ${flowGoAttrs(next.key, date)}>Öffnen</button></p>` : `<p class="ov-flow__next">Alles für heute erledigt.</p>`}
    <ol class="ov-flow__steps">${flow.steps
      .map((s) => `<li class="${s.done ? "is-done" : ""}"><span class="ov-flow__mark" aria-hidden="true">${s.done ? "✓" : ""}</span><button type="button" class="linkbtn ov-flow__go" ${flowGoAttrs(s.key, date)}>${esc(s.label)}</button>${s.detail ? `<span class="muted small">${esc(s.detail)}</span>` : "<span></span>"}<span class="visually-hidden">${s.done ? " (erledigt)" : " (offen)"}</span></li>`)
      .join("")}</ol></section>`;
}

const metric = (label, value, unit = "", display = false) =>
  `<div class="metric ${display ? "metric--display" : ""}"><span class="metric__value">${esc(value)}${unit ? `<span class="metric__unit">${esc(unit)}</span>` : ""}</span><span class="metric__label">${esc(label)}</span></div>`;

const row = (...items) => `<div class="metric-row">${items.filter(Boolean).join("")}</div>`;
const note = (text) => (text ? `<p class="card__note">${text}</p>` : "");
// Echte Werte bleiben neben dem Info-Symbol sichtbar (1.64.0, infonotes.js); `over` = über dem Ziel (orange)
const keepNote = (text, over = false) => (text ? `<p class="card__note card__note--keep${over ? " card__note--over" : ""}">${text}</p>` : "");
const link = (section, label, tab = null) => `<button class="linkbtn" data-act="menu-go" data-arg="${section}"${tab ? ` data-tab="${tab}"` : ""}>${esc(label)}</button>`;
/** Erinnerung → direkt zum passenden Reiter bzw. Bereich (1.40.0). */
const REMINDER_TARGET = {
  weight: "entry:weight",
  circumference: "entry:circumference",
  grip: "entry:fitness",
  vo2max: "entry:fitness",
  checkin: "checkins",
};
const missing = (text, section, action, tab = null) => `<p class="muted">${esc(text)} ${link(section, action, tab)}</p>`;

function ring(share, label) {
  const r = 26;
  const c = 2 * Math.PI * r;
  const f = Math.max(0, Math.min(1, share));
  return `<svg class="goal-ring" viewBox="0 0 64 64" role="img" aria-label="${esc(label)}">
    <circle class="goal-ring__track" cx="32" cy="32" r="${r}"/>
    <circle class="goal-ring__fill ${f >= 1 ? "is-done" : ""}" cx="32" cy="32" r="${r}" stroke-dasharray="${c * f} ${c}" transform="rotate(-90 32 32)"/>
    <text x="32" y="37" text-anchor="middle" class="goal-ring__text">${Math.round(f * 100)}%</text></svg>`;
}

const FLAME =
  '<svg class="streaks__icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg>';

function logoProgress(share, label) {
  const pct = Math.round(Math.max(0, Math.min(1, share)) * 100);
  return `<span class="logo-progress" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-label="${esc(label)}" title="${esc(label)}">
    <span class="logo-progress__base" aria-hidden="true">Jumyō Stark Prinzip</span>
    <span class="logo-progress__fill" aria-hidden="true" style="clip-path:inset(0 ${100 - pct}% 0 0)">Jumyō Stark Prinzip</span></span>`;
}

const LEVEL = (l) => D.dashboard.LEVEL_LABELS[l] ?? "";

// ------------------------------------------------------------------ Daten des Tages

/** Alles, was die Karten brauchen (wie OverviewPage.tsx lädt). */
export function overviewData(db, catalog, date) {
  const data = O.overviewFor(db, date);
  // Carb-Cycling (1.119.0): KH-Ziel nach Trainings- bzw. Ruhetag
  if (data.goal) data.goal = withCarbCycle(data.goal, db, catalog, date, data.workoutsToday.length);
  const insights = O.insightsFor(db, P.addDays(date, -(O.STREAK_DAYS - 1)), date);
  const monday = D.trends.weekStart(date);
  const week = D.insights.weeklySummary(O.insightsFor(db, D.trends.shiftDays(monday, -7), date), monday);
  return {
    data,
    week,
    widgets: {
      dashboard: O.dashboardFor(db, date, catalog?.plans ?? []),
      insights,
      cardio: O.cardioSessions(db),
      exportReminder: { lastExportAt: catalog?.exportedAt ? String(catalog.exportedAt).slice(0, 19) : null, snoozedUntil: null },
      log: O.setLog(db),
      exercises: O.exercisesOf(db),
      foods: O.foodsWithUsage(db),
      weekGoals: D.dashboard.parseWeekGoals(db.settings.get(D.dashboard.WEEK_GOALS_KEY) ?? null),
      machines: machinesOf(catalog),
      sex: db.profile?.sex === "female" || db.profile?.sex === "male" ? db.profile.sex : null,
      focus: focusIndex(catalog),
      mapSettings: D.parseMuscleMapSettings(db.settings.get(D.MUSCLE_MAP_SETTINGS_KEY) ?? null),
      // Griffkraft in der Tagesbereitschaft (1.97.0, wie PC 1.0.174): Messungen bis zum Tag
      grip: (db.grip ?? db.pc?.grip_strength_measurement ?? [])
        .filter((g) => g.date <= date)
        .map((g) => ({ id: g.id, date: g.date, time: g.time ?? null, leftKg: g.left_kg, rightKg: g.right_kg })),
      db,
    },
  };
}

// ------------------------------------------------------------------ Karten wie DashboardWidgets.tsx

const PROGRESS_KEY = "overview.progressExercise";
function storedExercise() {
  try {
    return localStorage.getItem(PROGRESS_KEY) ?? "";
  } catch {
    return "";
  }
}
export function chooseProgressExercise(id) {
  try {
    localStorage.setItem(PROGRESS_KEY, id);
  } catch {
    // ohne Speicher gilt die Auswahl bis zum Schließen
  }
}

function dashboardCards(data, w, isToday) {
  const today = data.date;
  const weight = data.stepEnergyToday.weightKg;
  const goal = w.insights.goal ?? data.goal;
  const insights = { ...w.insights, goal };
  const next = w.dashboard.nextPlanDay;
  const exportState = D.exportReminderState(w.exportReminder, today);
  // Muskelgruppen der App wie Körperkarte und Trainingsauswertung (1.311.0, wie PC 1.0.373)
  const muscles = D.connTraining.appGroupWeeks({ today, setLog: w.log, exercises: w.exercises, machines: w.machines ?? [], focus: w.focus }, 2);
  const current = muscles.weeks.length - 1;
  const regularity = D.dashboard.sleepRegularity(w.insights.sleep, today);
  const due = D.dashboard.dueReminders(w.dashboard, today);
  const exportText = isToday && exportState.due ? exportState.text : null;
  const machineIds = new Set(w.exercises.filter((e) => e.machineId).map((e) => e.id));

  // Tagesaussage (1.185.0, wie PC 1.0.254): dieselbe Aussage wie in Recovery und Insights; die
  // Kennung bleibt „readiness“, damit die Anordnung der Overview weiter gilt
  const readinessCard = card("readiness", "Tagesaussage", isToday ? "Heute" : "An diesem Tag", verdictCardBody(verdictData(undefined, today)), { area: "recovery" });

  // Wochenziele
  // Makroziele von heute wie in der Tagessumme: Wochenziel und Serie zählen das Tagesziel (1.116.0)
  const goalW = insights.goal ? D.withProteinFromWeight(insights.goal, weight) : null;
  const todayMacros = goalW ? D.dayMacroGoals(goalW, D.dailyNeed(goalW, data.stepEnergyToday.kcal, data.energyToday), data.energyToday) : null;
  const goals = D.dashboard.weeklyGoals({
    today,
    data: insights,
    todayMacros,
    cardio: w.cardio,
    weightKg: weight,
    planDays: next?.planDayCount ?? null,
    planName: next?.planName ?? null,
    settings: w.weekGoals,
  });
  const weeklyCard = card(
    "weekly",
    "Wochenziele",
    D.trends.formatRange(D.trends.weekStart(today), today),
    `<ul class="goal-rings">${goals
      .map(
        (g) => `<li>${ring(g.share, `${g.label}: ${g.value}`)}<span class="goal-rings__label">${esc(g.label)}</span>
          <strong class="goal-rings__value">${esc(g.value)}</strong><span class="goal-rings__note">${esc(g.note)}</span></li>`,
      )
      .join("")}</ul>
    ${
      goals.length < 4
        ? note(
            `${
              goals.some((g) => g.key === "protein")
                ? "Der Schlafring erscheint mit einem Schlafziel"
                : goals.some((g) => g.key === "sleep")
                  ? "Der Proteinring erscheint mit einem Proteinziel"
                  : "Protein- und Schlafring erscheinen mit einem Proteinziel bzw. Schlafziel"
            } unter Settings → Tagesziele.`,
          )
        : ""
    }
    ${note("Alle Wochenziele bearbeiten: Settings → Wochenziele.")}`,
    { area: "training" },
  );

  // Streaks
  const list = D.dashboard.streaks({ today, days: O.STREAK_DAYS, data: insights, todayMacros, dashboard: w.dashboard, weightKg: weight });
  const streaksCard = card(
    "streaks",
    "Streaks",
    `Tage in Folge · letzte ${O.STREAK_DAYS} Tage`,
    list.length === 0
      ? `<p class="muted">Für Streaks braucht es Tagesziele (Protein, Wasser, Schritte, Schlaf) oder Supplement-Einträge – unter Settings → Tagesziele.</p>`
      : `<ul class="streaks">${list
          .map(
            (s) => `<li class="${s.current > 0 ? "is-active" : ""}">${FLAME}
          <span class="streaks__label"><strong>${esc(s.label)}</strong>
            <span class="streaks__goal"><span class="muted small">${esc(s.goal)}</span>${logoProgress(s.todayShare, `${s.label}: ${s.todayText}`)}</span></span>
          <span class="streaks__count"><span><strong>${s.current}${s.atLimit ? "+" : ""}</strong> ${s.current === 1 ? "Tag" : "Tage"}</span>
            <span class="muted small">${s.today ? "heute geschafft" : s.current > 0 ? "heute noch offen" : "—"}${s.best > s.current ? ` · Rekord ${s.best}` : ""}</span></span></li>`,
          )
          .join("")}</ul>`,
    { area: "nutrition" },
  );

  // Nächstes Training
  const nextCard = card(
    "next",
    "Nächstes Training",
    next ? next.planName : "aus deinem Plan",
    next
      ? `<p class="card__subject">${esc(next.dayName)}</p>
        ${next.scheduledDate ? `<p class="next-training__when">Geplant: <strong>${esc(D.describeScheduled(next.scheduledDate, next.scheduledTime, today))}</strong></p>` : ""}
        ${note(
          esc(
            `${next.previousDayName && next.previousDate ? `Nach „${next.previousDayName}“ am ${D.formatDate(next.previousDate)}. ` : ""}${
              next.lastDate
                ? `Zuletzt am ${D.formatDate(next.lastDate)}${next.lastVolumeKg ? ` · ${D.trainingCalc.formatVolume(next.lastVolumeKg)}` : ""}.`
                : "Diesen Tag hast du noch nicht trainiert."
            }`,
          ),
        )}
        ${next.exercises.length ? `<ul class="plain-list next-training__list">${next.exercises.map((e) => `<li>${esc(e)}</li>`).join("")}</ul>` : ""}
        <button class="btn block" data-go="plans">Plan starten</button>`
      : `<p class="muted">Noch kein Termin und keine Einheit aus einem Trainingsplan. Gib am PC unter Training → Pläne einem Trainingstag einen Termin oder starte einen Tag aus einem Plan – danach steht hier der nächste.</p>`,
    { area: "training" },
  );

  // Arbeitssätze je Muskelgruppe
  const mrows = muscles.rows
    .filter((x) => (x.sets[current] ?? 0) > 0 || (x.sets[current - 1] ?? 0) > 0)
    .sort((a, b) => (b.sets[current] ?? 0) - (a.sets[current] ?? 0) || (b.sets[current - 1] ?? 0) - (a.sets[current - 1] ?? 0));
  const mmax = Math.max(1, ...mrows.map((x) => Math.max(x.sets[current] ?? 0, x.sets[current - 1] ?? 0)));
  const mbar = (x) => {
    const now = x.sets[current] ?? 0;
    const before = x.sets[current - 1] ?? 0;
    const f = (v) => F(v, Number.isInteger(v) ? 0 : 1);
    return `<li><div class="review-bars__head"><strong>${esc(x.group)}</strong><span class="review-bars__value">${f(now)} ${now === 1 ? "Satz" : "Sätze"}<span class="muted"> · Vorwoche ${f(before)}</span></span></div>
      <span class="review-bars__track" role="img" aria-label="${esc(`${x.group}: ${now} Sätze diese Woche, ${before} in der Vorwoche`)}"><span class="review-bars__fill" style="width:${(now / mmax) * 100}%;background:${COLOR.training}"></span></span></li>`;
  };
  const musclesCard = card(
    "muscles",
    "Arbeitssätze je Muskelgruppe",
    "diese Woche · Vorwoche",
    `${
      mrows.length === 0
        ? `<p class="muted">In dieser und der letzten Woche keine Kraftübungen mit zugeordneten Muskeln.</p>`
        : `<ul class="review-bars">${mrows.slice(0, 8).map(mbar).join("")}</ul>${
            mrows.length > 8
              ? `<details class="ov-more"><summary>Weitere ${mrows.length - 8} Muskelgruppen anzeigen</summary><ul class="review-bars">${mrows.slice(8).map(mbar).join("")}</ul></details>`
              : ""
          }`
    }
    ${note("Arbeitssätze von Kraftübungen (Montag–Sonntag); oft genannt werden 10–20 Sätze je Muskelgruppe und Woche.")}`,
    { area: "training" },
  );

  // Übungsfortschritt
  const options = D.dashboard.progressExercises(w.log, today, 180);
  const chosen = storedExercise();
  const selected = options.find((o) => o.exerciseId === chosen) ?? options[0];
  let progressBody;
  if (!selected) {
    progressBody = `<p class="muted">Noch keine Kraftübung mit Gewicht und 1–12 Wiederholungen in den letzten 6 Monaten.</p>`;
  } else {
    const p = D.dashboard.exerciseProgress(w.log, selected.exerciseId, today);
    const last = p.points.at(-1);
    progressBody = `<div class="field"><label for="ov-progress">Übung</label><select id="ov-progress" data-ov="progress">${options
      .map((o) => `<option value="${esc(o.exerciseId)}" ${o.exerciseId === selected.exerciseId ? "selected" : ""}>${esc(`${o.name} (${o.sessions}×)`)}</option>`)
      .join("")}</select></div>
      ${row(
        last ? metric("Zuletzt", F(last.value, 1), "kg", true) : "",
        p.changePercent !== null ? metric(`Seit ${D.formatDate(p.points[0]?.date ?? today)}`, D.formatSigned(p.changePercent, 0), "%") : "",
        p.best ? metric(`Bestwert am ${D.formatDate(p.best.date)}`, F(p.best.value, 1), "kg") : "",
      )}
      ${p.points.length >= 2 ? trendSvg(p.points.map((x) => ({ date: x.date, value: x.value })), { color: COLOR.training, decimals: 0, height: 150, label: `1RM-Schätzung ${selected.name} der letzten 6 Monate` }) : ""}
      ${
        machineIds.has(selected.exerciseId)
          ? note(
              "Maschine: Das eingestellte Gewicht wirkt über Hebel bzw. Übersetzung – die Schätzung ist nicht mit freien Gewichten oder anderen Maschinen vergleichbar, zeigt aber zuverlässig deinen eigenen Fortschritt an dieser Maschine.",
            )
          : ""
      }
      ${note("Epley: Gewicht × (1 + Wdh. ÷ 30), bester Arbeitssatz je Einheit (1–12 Wdh.). Die Auswahl merkt sich die App.")}`;
  }
  const progressCard = card("progress", "Übungsfortschritt", selected ? "1RM-Schätzung · 6 Monate" : "1RM-Schätzung", progressBody, { area: "training" });

  // Schlaf-Regelmäßigkeit
  const sleepregCard = card(
    "sleepreg",
    "Schlaf-Regelmäßigkeit",
    "14 Nächte",
    regularity
      ? `<div class="readiness"><span class="readiness__light readiness__light--${regularity.level}" role="img" aria-label="${esc(`Ampel ${LEVEL(regularity.level)}`)}"></span>
          <p class="readiness__headline">${esc(regularity.text)}</p></div>
        ${row(metric(`Zubettgehen Ø (± ${F(regularity.bedSd)} min)`, regularity.bedMean, "Uhr"), metric(`Aufwachen Ø (± ${F(regularity.wakeSd)} min)`, regularity.wakeMean, "Uhr"))}
        ${note(`Streuung (Standardabweichung) aus ${regularity.nights} Nächten: bis ± 30 min regelmäßig, bis ± 60 min mittel.`)}`
      : `<p class="muted">Dafür braucht es mindestens 5 Nächte mit Zubettgeh- und Aufwachzeit in den letzten 14 Tagen.</p>`,
    { area: "sleep" },
  );

  // Ballaststoffe, Zucker, Salz
  const ex = D.dashboard.extrasCheck(w.dashboard.extras);
  const extrasCard = card(
    "extras",
    "Ballaststoffe, Zucker, Salz",
    "Ø letzte 7 Tage",
    `${
      ex.checks.length === 0
        ? `<p class="muted">Dafür braucht es an mindestens 3 der letzten 7 Tage Mahlzeiten mit Lebensmitteln (bisher ${ex.days}). ${link("nutrition", "Mahlzeit erfassen")}</p>`
        : `<ul class="readiness__factors">${ex.checks
            .map(
              (c) => `<li><span class="readiness__dot readiness__dot--${c.level}" aria-hidden="true"></span><strong>${esc(c.label)}:</strong> ${esc(c.value)}
            <span class="muted small"> · Richtwert ${esc(c.reference)}</span>${c.missingShare >= 0.2 ? `<span class="muted small"> · bei ${F(c.missingShare * 100)} % der Einträge ohne Angabe</span>` : ""}</li>`,
            )
            .join("")}</ul>`
    }
    ${note(
      `Aus den Lebensmitteln deiner Mahlzeiten an ${ex.days} ${ex.days === 1 ? "Tag" : "Tagen"} (ohne Fasttracking). Beim Zucker zählt der gesamte Zucker – auch aus Obst und Milch –, der WHO-Richtwert gilt nur für freie Zucker; die Ampel ist hier also eher streng. Orientierung, keine Ernährungsberatung. <button class="linkbtn" data-act="menu-go" data-arg="nutrition" data-focus="extras-diary">Details je Stoff unter Nutrition → Tagebuch</button>`,
    )}`,
    { area: "nutrition" },
  );

  // Erinnerungen
  const none = due.length === 0 && !exportText;
  const remindersCard = card(
    "reminders",
    "Erinnerungen",
    none ? "alles erledigt" : `${due.length + (exportText ? 1 : 0)} fällig`,
    `${
      none
        ? `<p class="muted">Keine Messung fällig – alles im Rhythmus.</p>`
        : `<ul class="reminders">${due
            .map((d) => `<li>${link(d.where, d.label, REMINDER_TARGET[d.key] ?? null)}<span class="muted small">${esc(d.text)}</span></li>`)
            .join("")}${exportText ? `<li><strong>Datenexport (am PC)</strong><span class="muted small">${esc(exportText)}</span></li>` : ""}</ul>`
    }
    ${note(
      "Rhythmus: Gewicht, Umfänge und ANS-Werte wöchentlich, Check-In-Fotos alle 4 Wochen, Griffkraft monatlich, VO2max vierteljährlich. Griffkraft, VO2max und ANS-Werte erst, wenn du sie einmal erfasst hast.",
    )}`,
    { area: "body" },
  );

  return [
    { id: "readiness", node: readinessCard },
    { id: "weekly", node: weeklyCard },
    { id: "streaks", node: streaksCard },
    { id: "next", empty: next === null, node: nextCard },
    { id: "bodymap", node: bodyMapCard(w, today) },
    { id: "muscles", empty: mrows.length === 0, node: musclesCard },
    { id: "progress", empty: w.log.length === 0, node: progressCard },
    { id: "sleepreg", empty: regularity === null, node: sleepregCard },
    { id: "extras", empty: w.dashboard.extras.length === 0, node: extrasCard },
    { id: "reminders", empty: none, node: remindersCard },
  ];
}

// ------------------------------------------------------------------ Muskel-Körperkarte (BodyMapCard.tsx)

const groupsOf = (v) => {
  if (Array.isArray(v)) return v.map(String);
  if (typeof v === "string" && v.trim()) {
    try {
      const a = JSON.parse(v);
      if (Array.isArray(a)) return a.map(String);
    } catch {
      return v.split(",").map((x) => x.trim()).filter(Boolean);
    }
  }
  return [];
};

/** Maschinen für die Zuordnung wie `listMachines` (Muskelgruppen und Namen). */
export function machinesOf(catalog) {
  return (catalog?.machines ?? []).map((m) => ({
    id: m.id,
    muscleGroups: groupsOf(m.muscle_groups),
    name: m.name ?? undefined,
    displayName: m.display_name ?? undefined,
    manufacturer: m.manufacturer ?? undefined,
  }));
}

/** Eigener Muskelfokus von Maschinen und Übungen (Exportdatei) wie `muscle_focus_list`. */
export function focusIndex(catalog) {
  const f = catalog?.focus ?? { machines: {}, exercises: {} };
  return D.buildFocusIndex({
    machines: Object.entries(f.machines).flatMap(([machineId, list]) => list.map(([muscle, percent]) => ({ machineId, muscle, percent }))),
    exercises: Object.entries(f.exercises).flatMap(([exerciseId, list]) => list.map(([muscle, percent]) => ({ exerciseId, muscle, percent }))),
  });
}

const HEAT = ["#FDE7C8", "#FBB46A", "#F57C1F", "#D9480F", "#8F1D0A"];
const MODE_KEY = "overview.muscleMapMode";
const VIEW_LABELS = { front: "Vorderansicht", back: "Rückansicht" };

function storedMode(fallback) {
  try {
    const v = localStorage.getItem(MODE_KEY);
    return v === "standard" || v === "individual" || v === "relative" ? v : fallback;
  } catch {
    return fallback;
  }
}

const setsText = (n) => `${F(n, 1)} ${n === 1 ? "Satz" : "Sätze"}`;

/**
 * Ebene „Muskelkater“ (1.198.0, wie PC 1.0.265): jüngster Eintrag mit Regionen von heute oder gestern,
 * je Muskelteil; null ohne Eintrag.
 */
export function sorenessLayer() {
  const SR = D.soreness;
  const t = X.today ? X.today() : new Date().toISOString().slice(0, 10);
  let db;
  try {
    db = buildDb();
  } catch {
    return null;
  }
  const logs = (db.recovery ?? []).map((r) => ({ date: r.date, readiness: r.readiness ?? null, sorenessRegions: SR.parseRegions(r.soreness_regions) }));
  const sore = SR.currentSoreness(logs, t, P.addDays(t, -1));
  return sore ? { date: sore.date, parts: SR.sorenessByPart(sore.regions) } : null;
}

/** Muskel-Körperkarte (Vorder- und Rückansicht, Legende) wie `MuscleHeatmap.tsx`. */
export function heatmapHtml({ levels, describe: describeBase, sex, active = null, act, legend, cardioShare = null, soreness }) {
  const model = REGIONS[sex] ?? REGIONS.male;
  const SR = D.soreness;
  const sore = soreness === undefined ? sorenessLayer() : soreness;
  const hasSore = Boolean(sore && Object.keys(sore.parts).length);
  const soreOn = hasSore && X.S.mapSoreHidden !== true;
  const describe = (m) => {
    const p = soreOn ? sore.parts[m] : null;
    return `${describeBase(m)}${p ? ` · ${SR.sorePartText(p)}` : ""}`;
  };
  const soreLayerSvg = (regions) =>
    soreOn
      ? `<g class="muscle-map__sore" aria-hidden="true">${regions
          .map((r) => {
            const p = SR.soreOnSide(sore.parts[r.muscle], r.side);
            return p ? `<path d="${r.d}" class="${p.kind === "doms" ? "muscle-map__sore-line" : "muscle-map__pain-line"}" stroke-width="${SR.soreStroke(p.value)}"/>` : "";
          })
          .join("")}</g>`
      : "";
  const soreSwitch = hasSore
    ? `<label class="muscle-map__sore-switch"><input type="checkbox" data-act="map-sore" ${soreOn ? "checked" : ""}> Muskelkater vom ${esc(D.formatDate(sore.date))}</label>`
    : "";
  // Cardio-Anteil schraffiert (1.85.0, wie MuscleHeatmap.tsx am PC)
  const hatch = CM.hasHatch(cardioShare);
  const hatchId = `hatch-${act}`;
  const views = ["front", "back"]
    .map((v) => {
      const vd = model.views[v];
      return `<svg class="muscle-map__svg" viewBox="0 0 ${vd.width} ${vd.height}" role="img" aria-label="${VIEW_LABELS[v]}">
        <rect class="muscle-map__backdrop" x="0" y="0" width="${vd.width}" height="${vd.height}"/>
        <image class="muscle-map__image" href="musclemap/${sex}.webp" x="${-vd.x0}" y="0" width="${model.width}" height="${model.height}"/>
        <g class="muscle-map__regions">${vd.regions
          .map((r) => {
            const level = levels[r.muscle] ?? 0;
            const on = active === r.muscle;
            const fill = level > 0 ? HEAT[level - 1] : COLOR.training;
            return `<path d="${r.d}" fill="${fill}" fill-opacity="${level > 0 ? (on ? 1 : 0.85) : 0}" stroke="${on ? COLOR.training : "none"}" stroke-width="3" data-act="${act}" data-arg="${esc(r.muscle)}"><title>${esc(describe(r.muscle))}</title></path>`;
          })
          .join("")}</g>${hatch ? CM.hatchLayer(vd.regions, levels, cardioShare, `${hatchId}-${v}`) : ""}${soreLayerSvg(vd.regions)}</svg>`;
    })
    .join("");
  // 1.73.0: angetippter Muskel ohne Belastung nur als Umriss (blaue Füllung sah wie ein Wert aus); Lupe öffnet `mapzoom.js`
  return `<div class="muscle-map">${soreSwitch}<div class="muscle-map__views">${views}<button type="button" class="muscle-map__zoom" data-map-zoom aria-label="Karte vergrößern" title="Vergrößern"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/><path d="M11 8v6M8 11h6"/></svg></button></div>
      <p class="muscle-map__hover" aria-live="polite">${esc(active ? describe(active) : "Muskel antippen")}</p>
      <ul class="muscle-map__legend" aria-label="Legende">${legend.map((l, i) => `<li><span class="muscle-map__swatch" style="background:${HEAT[i]}"></span>${esc(l)}</li>`).join("")}${
        hatch ? `<li><span class="muscle-map__swatch muscle-map__swatch--hatch"></span>Anteil aus Cardio</li>` : ""
      }${soreOn ? `<li><span class="muscle-map__swatch muscle-map__swatch--sore"></span>Muskelkater (Rand je Stärke)</li><li><span class="muscle-map__swatch muscle-map__swatch--pain"></span>Schmerz (Warnhinweis)</li>` : ""}</ul></div>`;
}

// ------------------------------------------------------------------ Zielwerte „Individuell“ (1.99.0, wie PC MuscleTargetsEditor)

const TARGET_FIELDS = [
  ["moderate", 1],
  ["build", 2],
  ["high", 3],
  ["veryHigh", 4],
];

/** Tabelle: je Muskel der Wert dieser Woche und die vier Schwellen (Arbeitssätze je Woche). */
function targetsEditorHtml(targets, current) {
  const err = X.S.ovTargetsErr ?? {};
  const rows = D.muscleMapAll.MUSCLE_IDS.map((m) => {
    const t = targets[m];
    return `<tr${err[m] ? ' class="is-invalid"' : ""}><th scope="row">${esc(D.MUSCLE_LABELS[m])}${err[m] ? `<span class="field-error">${esc(err[m])}</span>` : ""}</th><td class="num">${F(current[m] ?? 0, 1)}</td>${TARGET_FIELDS.map(
      ([k]) => `<td><input class="mt-input" data-mt="${m}|${k}" type="text" inputmode="decimal" value="${esc(String(t[k]).replace(".", ","))}" aria-label="${esc(`${D.MUSCLE_LABELS[m]} ${D.LEVEL_NAMES[TARGET_FIELDS.findIndex((f) => f[0] === k) + 1]} ab`)}"></td>`,
    ).join("")}</tr>`;
  }).join("");
  return `<div class="muscle-targets" ${autoAttrs("ov-targets")}>
    <p class="muted small card-info">Ab wie vielen Arbeitssätzen je Woche eine Stufe beginnt. Gilt für PC und Handy (geht mit „An den PC senden“ an den PC).</p>
    <div class="table-scroll"><table class="data-table muscle-targets__table"><thead><tr><th>Muskel</th><th class="num">diese Woche</th>${TARGET_FIELDS.map(
      ([, lvl]) => `<th class="num"><span class="muscle-map__swatch" style="background:${HEAT[lvl]}"></span>${esc(D.LEVEL_NAMES[lvl])} ab</th>`,
    ).join("")}</tr></thead><tbody>${rows}</tbody></table></div>
    ${autoSaveHtml("ov-targets-save")}
    <div class="row-actions"><button class="btn sm ghost" data-act="ov-targets-reset">Startwerte</button></div>
  </div>`;
}

/** Zielwerte aus den Feldern lesen; Fehler je Muskel. */
function readTargets(base) {
  const targets = structuredClone(base);
  const errors = {};
  const num = (x) => (String(x).trim() === "" ? NaN : Number(String(x).replace(",", ".")));
  for (const el of document.querySelectorAll("[data-mt]")) {
    const [m, k] = el.dataset.mt.split("|");
    targets[m][k] = num(el.value);
  }
  for (const m of D.muscleMapAll.MUSCLE_IDS) {
    const e = Object.values(targets[m]).some(Number.isNaN) ? "Bitte alle Felder ausfüllen" : D.muscleMapAll.validateTarget(targets[m]);
    if (e) errors[m] = e;
  }
  return { targets, errors };
}

async function saveTargets(targets) {
  const S = X.S;
  const db = buildDb();
  const key = D.MUSCLE_MAP_SETTINGS_KEY;
  const current = D.parseMuscleMapSettings(db.settings.get(key) ?? null);
  const json = D.muscleMapAll.serializeMuscleMapSettings({ ...current, targets });
  S.pcsettings = PS.normSync(S.pcsettings);
  const changed = PS.setSetting(S.pcsettings, key, json, db.settings.get(key) ?? null);
  if (changed) await store.set("pcsettings", S.pcsettings);
  return changed;
}

function bodyMapCard(w, today) {
  const S = X.S;
  const previous = Boolean(S.ovBodyPrev);
  const monday = D.trends.weekStart(today);
  const from = previous ? D.trends.shiftDays(monday, -7) : monday;
  const to = previous ? D.trends.shiftDays(monday, -1) : today;
  const mode = storedMode(w.mapSettings.mode);
  const targets = w.mapSettings.targets;
  const data = D.muscleMapForRange(w.log, w.exercises, w.machines, from, to, w.focus);
  const mobilityData = D.muscleMapForRange(w.log, w.exercises, w.machines, from, to, w.focus, "mobility");
  // Ansicht (1.303.0, wie PC 1.0.363): Kraft | Cardio | Mobility | Kraft + Cardio | Gesamt; Cardio schraffiert
  const cardio = CM.withCardio(w.db, w.log, data.sets, (s) => s.date >= from && s.date <= to, today, mobilityData.sets);
  const values = cardio.values;
  const levels = D.muscleLevels(values, mode, targets);
  const describe = (m) => {
    let t = `${D.MUSCLE_LABELS[m]} · ${setsText(values[m])}${CM.cardioPart(cardio, m)}`;
    if (levels[m] > 0) t += ` · ${D.LEVEL_NAMES[levels[m] - 1]}`;
    if (mode === "individual") t += ` · Aufbau ab ${F(D.targetFor(m, "individual", targets).build, 1)}`;
    return t;
  };
  const sex = w.sex ?? "male";
  const model = REGIONS[sex];
  const active = S.ovMuscle ?? null;
  const seg = (items, current, act) =>
    `<div class="segmented" role="radiogroup">${items
      .map(([v, l]) => `<button type="button" role="radio" aria-checked="${v === current}" class="${v === current ? "is-active" : ""}" data-act="${act}" data-arg="${v}">${esc(l)}</button>`)
      .join("")}</div>`;
  void model;
  const legend = D.legendLabels(mode);
  return card(
    "bodymap",
    "Muskel-Körperkarte",
    D.trends.formatRange(from, to),
    `<div class="muscle-map__tools">${seg(
      [
        ["0", "Diese Woche"],
        ["1", "Vorwoche"],
      ],
      previous ? "1" : "0",
      "ov-body-week",
    )}${seg(
      Object.entries(D.SCALE_MODE_LABELS),
      mode,
      "ov-body-mode",
    )}${CM.bodyMapModeSelectHtml(cardio.mode)}${
      mode === "individual" ? `<button class="linkbtn small" data-act="ov-targets-toggle">${S.ovTargetsEdit ? "Zielwerte schließen" : "Zielwerte bearbeiten"}</button>` : ""
    }</div>
    ${!cardio.map.hasData ? `<p class="muted small">Im Zeitraum: ${esc(D.bodyMapMode.emptyText(cardio.mode))}</p>` : ""}
    ${heatmapHtml({ levels, describe, sex, active, act: "ov-muscle", legend, cardioShare: cardio.share })}
    ${cardio.on ? CM.cardioSummaryHtml(cardio.load, cardio.settings) : ""}
    ${mode === "individual" && S.ovTargetsEdit ? targetsEditorHtml(targets, values) : ""}
    ${note(
      esc(
        `${D.bodyMapMode.modeNote(cardio.mode)} Zeitraum Montag–Sonntag; Cardio-Einstellungen am PC unter Settings → Cardio in der Körperkarte. Mit Muskelfokus (bei Maschine bzw. Übung in Prozent eingetragen) zählt jeder Muskelteil mit seinem Anteil; sonst Hauptmuskel = erste Muskelgruppe der Übung (bzw. der Maschine), weitere Muskelgruppen zählen als halber Satz.${
          mode === "standard" ? " Standard: eine Skala für alle Muskeln." : mode === "individual" ? " Individuell: Stufen nach deinen Zielwerten je Muskel („Zielwerte bearbeiten“, gilt auch am PC)." : " Relativ: Anteil am meisttrainierten Muskel."
        }${data.setsWithoutMuscle > 0 ? ` ${data.setsWithoutMuscle} ${data.setsWithoutMuscle === 1 ? "Satz" : "Sätze"} ohne zuordenbare Muskelgruppe.` : ""}${
          data.unmapped.length > 0 ? ` Nicht zugeordnet: ${data.unmapped.map((u) => u.term).join(", ")}.` : ""
        }${w.sex === null ? " Ohne Geschlecht im Profil wird das männliche Modell gezeigt – Profil am PC in Settings ergänzen." : ""}`,
      ),
    )}`,
    { area: "training" },
  );
}

// ------------------------------------------------------------------ Karten wie LiveOverview.tsx

export function energyHtml(energy) {
  const rows = D.energy.energyRows(energy);
  const total = energy.calibratedTotalKcal ?? energy.totalKcal;
  const pal = energy.calibratedPal ?? energy.pal;
  const cal = D.energy.describeCalibration(energy);
  if (total === null) {
    return `<p class="muted">Für den Gesamtverbrauch fehlt noch: ${esc(energy.missing.join(", "))}.</p>
      ${keepNote(`${link("body", "Gewicht erfassen", "entry:weight")} · Profil am PC unter Settings`)}`;
  }
  return `${row(
    metric(energy.calibratedTotalKcal !== null ? "Gesamtverbrauch (kalibriert)" : "Gesamtverbrauch (berechnet)", F(total), "kcal", true),
    pal !== null ? metric(`PAL · ${D.energy.palLabel(pal)}`, D.energy.formatPal(pal)) : "",
  )}
    <table class="data-table"><tbody>
      ${rows.map((r) => `<tr><td>${esc(r.label)}${r.detail ? `<span class="muted small"> · ${esc(r.detail)}</span>` : ""}</td><td class="tnum">${F(r.kcal)} kcal</td></tr>`).join("")}
      ${energy.calibratedTotalKcal !== null && energy.totalKcal !== null ? `<tr><td>Berechnet (vor Kalibrierung)</td><td class="tnum">${F(energy.totalKcal)} kcal</td></tr>` : ""}
    </tbody></table>
    ${cal ? note(esc(cal)) : ""}
    ${
      energy.workoutsWithoutDuration > 0
        ? keepNote(energy.workoutsWithoutDuration === 1 ? "Eine Einheit ohne Dauer zählt nicht mit." : `${energy.workoutsWithoutDuration} Einheiten ohne Dauer zählen nicht mit.`)
        : ""
    }
    ${note("Schätzung aus Formeln, keine Messung. PAL = Gesamtverbrauch ÷ Grundumsatz.")}`;
}

/** Knopf-Attribute „zur Schritteingabe“ (Training → NEAT, Tag `date`, Feld Schritte), 1.87.0 */
export const stepsEntryAttrs = (date) => `data-act="menu-go" data-arg="training" data-tab="neat" data-neat-date="${esc(date)}" data-focus="neat-steps"`;

export function stepGoalBar(steps, goal, entryDate = null) {
  const p = D.neat.stepProgress(steps, goal);
  // 1.87.0: in der Overview ist „Schritte“ ein Link zur Schritteingabe (wie PC 1.0.173)
  const word = entryDate ? `<button type="button" class="linkbtn steps-link" ${stepsEntryAttrs(entryDate)}>Schritte</button>` : "Schritte";
  if (p.goal === null || p.percent === null) {
    return `<p class="muted small">${steps !== null ? `${F(steps)} ${word}. ` : ""}Kein Tagesschrittziel festgelegt – am PC in den Tageszielen eintragen.</p>`;
  }
  return `<div class="neat-steps"><div class="macro-goal__head"><span class="macro-goal__label">${F(p.steps)} ${word}</span><span class="muted">von ${F(p.goal)}</span>
    <span class="macro-goal__status ${p.reached ? "is-reached" : ""}">${p.reached ? `Ziel erreicht (${Math.round(p.percent)} %)` : `${Math.round(p.percent)} % · noch ${F(p.remaining ?? 0)}`}</span></div>
    <div class="goal-bar goal-bar--energy" role="img" aria-label="${esc(`${F(p.steps)} von ${F(p.goal)} Schritten`)}"><span class="goal-bar__fill" style="width:${Math.min(100, p.percent)}%;background:${COLOR.training}"></span></div></div>`;
}

/**
 * Overview, Alltagsbewegung (1.292.0, wie PC 1.0.351): zwei Ringe „Schritte“ und „Bewegung gesamt“
 * (Schritt-Äquivalent aus Cardio); ohne Ziel und ohne Cardio der bisherige Balken.
 */
function neatStepsHtml(steps, stepGoal, data) {
  const eq = SQ.equivOfEnergy(data.energyToday);
  if (eq.total <= 0 && stepGoal === null) return stepGoalBar(steps, stepGoal, data.date);
  let mode = "total";
  try {
    mode = SQ.goalModeOf(buildDb());
  } catch {
    mode = "total";
  }
  const s = D.stepEquivalent.movementSummary(steps, stepGoal, eq.total, mode);
  return `${SQ.ringsHtml(s)}<p class="card__note"><button type="button" class="linkbtn steps-link" ${stepsEntryAttrs(data.date)}>Schritte eintragen und Rechnung ansehen</button></p>`;
}

function liveCards(data, week, widgets, isToday) {
  const dayMeta = isToday ? "Heute" : D.formatDate(data.date);
  const onDay = isToday ? "Heute" : "An diesem Tag";
  const nightMeta = isToday ? "Letzte Nacht" : `Nacht zum ${D.formatDate(data.date)}`;
  const goal = data.goal ? D.withProteinFromWeight(data.goal, data.stepEnergyToday.weightKg) : null;

  // Training
  const workouts = data.workoutsToday;
  const allSets = workouts.flatMap((w) => w.exercises.flatMap((e) => e.sets));
  const workingSets = allSets.filter((s) => !s.isWarmup);
  const volume = D.trainingCalc.volumeBreakdown(allSets).volumeKg;
  const duration = workouts.reduce((a, w) => a + (w.durationMin ?? 0), 0);
  const trainingCard = card(
    "training",
    "Training",
    dayMeta,
    workouts.length
      ? `<p class="card__subject">${esc(workouts.map((w) => (w.status === "active" ? `${w.title} (läuft)` : w.title)).join(" · "))}</p>
        ${row(
          duration > 0 ? metric("Dauer", dur(duration), "", true) : "",
          metric("Arbeitssätze", String(workingSets.length)),
          volume > 0 ? metric("Volumen (Wdh. × kg, Arbeitssätze)", D.trainingCalc.formatVolume(volume).replace(" kg", ""), "kg") : "",
        )}
        <table class="data-table"><thead><tr><th>Übung</th><th class="tnum">Sätze</th><th class="tnum">Höchstes Gewicht</th></tr></thead><tbody>
        ${workouts
          .flatMap((w) =>
            w.exercises.map((e) => {
              const sets = e.sets.filter((s) => !s.isWarmup);
              const max = Math.max(...sets.map((s) => s.weightKg ?? 0));
              return `<tr><td>${esc(e.exerciseName)}</td><td class="tnum">${sets.length}</td><td class="tnum">${max > 0 ? esc(D.trainingCalc.formatKg(max)) : "–"}</td></tr>`;
            }),
          )
          .join("")}</tbody></table>`
      : `${missing(`${onDay} noch keine Einheit erfasst.`, "training", "Zum Training", "workouts")}
        ${data.lastWorkout ? keepNote(esc(`Letzte Einheit: ${data.lastWorkout.title} am ${D.formatDate(data.lastWorkout.date)} · ${data.lastWorkout.setCount} ${data.lastWorkout.setCount === 1 ? "Arbeitssatz" : "Arbeitssätze"}`)) : ""}`,
    { area: "training" },
  );

  // Regeneration
  const recovery = D.insights.recoverySeries(data.recoveryLast7Days, "readiness");
  const today = data.recoveryToday;
  const latestVital = (id) => data.vitalsLast7Days.filter((m) => m.metricId === id).at(-1) ?? null;
  const hr = latestVital(O.RESTING_HR_METRIC_ID);
  const hrv = latestVital(O.HRV_METRIC_ID);
  const vitalLabel = (name, date) => (date === data.date ? `${name}, ${isToday ? "heute" : "an diesem Tag"}` : `${name}, ${D.formatDate(date)}`);
  // Ersatzwerte (1.252.0, wie PC 1.0.313): Polar hat für die Nacht kein Nightly Recharge geliefert
  const VE = D.vitalsEstimate;
  const hrEst = VE.isEstimate(hr?.method);
  const hrvEst = VE.isEstimate(hrv?.method);
  const estTag = (on) => (on ? ` · ${VE.ESTIMATE_TAG}` : "");
  const vitalsHint = VE.estimateHint(hrEst, hrvEst);
  const recoveryCard = card(
    "recovery",
    "Regeneration",
    "Selbsteinschätzung",
    `${
      today
        ? row(
            today.readiness !== null ? metric(isToday ? "Erholung heute (1–10)" : "Erholung (1–10)", String(today.readiness), "/ 10", true) : "",
            ...D.recovery.RECOVERY_SCALES.filter((s) => s.key !== "readiness" && today[s.key] !== null).map((s) => metric(`${s.label} (0–10)`, String(today[s.key]), "/ 10")),
          )
        : missing(`${onDay} noch nicht erfasst.`, "recovery", "Jetzt erfassen")
    }
    ${recovery.length >= 2 ? trendSvg(recovery, { color: COLOR.recovery, decimals: 0, height: 150, label: "Selbsteinschätzung der letzten 7 Tage", domain: [1, 10] }) : ""}
    ${hr || hrv ? row(hr ? metric(vitalLabel("Ruhepuls", hr.date) + estTag(hrEst), F(hr.value), "bpm") : "", hrv ? metric(vitalLabel("HRV (RMSSD)", hrv.date) + estTag(hrvEst), F(hrv.value, 1), "ms") : "") : ""}
    ${note(`Eigene Einschätzung, kein berechneter Wert.${hr || hrv ? " Ruhepuls und HRV: zuletzt erfasste Messung, ohne Bewertung." : ""}`)}
    ${vitalsHint ? note(vitalsHint) : ""}`,
    { area: "recovery" },
  );

  // Ernährung
  const n = data.nutritionToday;
  const energyDay = data.energyToday;
  const need = D.dailyNeed(goal, data.stepEnergyToday.kcal, energyDay);
  const needNote = D.describeNeed(need);
  const dayMacros = goal ? D.dayMacroGoals(goal, need, energyDay) : null;
  const targets = { energyKcal: need?.total ?? null, proteinG: dayMacros?.proteinG ?? null, carbsG: dayMacros?.carbsG ?? null, fatG: dayMacros?.fatG ?? null, minimums: dayMacros?.minimums };
  const proteinMin = dayMacros?.minimums.protein ?? null;
  const macroNote = dayMacros ? D.describeMacroGoals(dayMacros) : null;
  const openProtein = isToday && targets.proteinG !== null ? targets.proteinG - (n?.proteinG ?? 0) : null;
  const openKcal = need !== null ? need.total - (n?.energyKcal ?? 0) : null;
  const suggestions = openProtein !== null ? D.dashboard.proteinSuggestions(widgets.foods, openProtein, openKcal) : [];
  const budget =
    openProtein !== null && openProtein >= 10
      ? `<div class="protein-suggest card-info"><p class="card__note"><strong>Noch ${F(openProtein)} g Protein offen.</strong>${
          suggestions.length
            ? openProtein > D.dashboard.MEAL_PROTEIN
              ? ` Für die nächste Mahlzeit (etwa ${D.dashboard.MEAL_PROTEIN} g Protein) passend aus deinen häufig genutzten Lebensmitteln – je eines davon:`
              : " Passend aus deinen häufig genutzten Lebensmitteln – je eines davon:"
            : ""
        }</p>${
          suggestions.length
            ? `<ul class="plain-list">${suggestions.map((s) => `<li>${esc(`${s.amount} ${s.name} – ${F(s.proteinG)} g Protein, ${F(s.energyKcal)} kcal`)}</li>`).join("")}</ul>`
            : ""
        }</div>`
      : "";
  const hasFood = n && n.energyKcal > 0;
  const nutritionCard = card(
    "nutrition",
    "Ernährung",
    dayMeta,
    hasFood
      ? `${dayChartHtml(D.dayChart(n, targets))}
        ${n.fasttracking ? note(n.mealCount > 0 ? "Mahlzeiten und Fasttracking-Tageswerte zusammen." : "Aus Fasttracking (Tageswerte ohne einzelne Mahlzeiten).") : ""}
        ${needNote ? note(esc(needNote)) : ""}${macroNote ? note(esc(macroNote)) : ""}${budget}
        ${
          need !== null || targets.proteinG !== null
            ? keepNote(
                esc(
                  [
                    need !== null ? `Energie: ${D.describeGoalProgress(D.goalProgress(need.total, n.energyKcal, 0), "kcal")}` : null,
                    targets.proteinG !== null
                      ? `Protein (Tagesziel ${F(targets.proteinG)} g${proteinMin !== null && proteinMin < targets.proteinG - 0.5 ? `, Minimum ${F(proteinMin)} g` : ""}): ${D.describeGoalProgress(D.goalProgress(targets.proteinG, n.proteinG, 1), "g")}`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" · "),
                ),
                need !== null && n.energyKcal > need.total,
              )
            : ""
        }`
      : `${need !== null ? dayChartHtml(D.dayChart(null, targets)) : ""}
        ${missing(`${onDay} noch keine Mahlzeit erfasst.`, "nutrition", "Zur Ernährung")}
        ${needNote ? note(esc(needNote)) : ""}${macroNote ? note(esc(macroNote)) : ""}${budget}`,
    { area: "nutrition" },
  );

  // Schlaf
  const nights = data.sleepLast7Days;
  const naps = D.sleep.napMinutesByDate(data.napsLast7Days ?? []);
  const sleepAvg = nights.length ? D.stats.mean(nights.map((s) => D.sleep.sleepWithNaps(s, naps))) : null;
  const napsToday = naps.get(data.date) ?? 0;
  const sleepCard = card(
    "sleep",
    "Schlaf",
    nightMeta,
    `${
      data.sleepToday
        ? row(
            metric(`${data.sleepToday.bedTime} bis ${data.sleepToday.wakeTime} Uhr`, dur(D.sleep.sleepWithNaps(data.sleepToday, naps)), "", true),
            sleepAvg !== null && nights.length > 1 ? metric(`Mittel, ${nights.length} Nächte`, dur(sleepAvg)) : "",
          )
        : missing(isToday ? "Letzte Nacht noch nicht erfasst." : "Für diese Nacht nichts erfasst.", "sleep", "Jetzt erfassen")
    }
    ${
      nights.length >= 2
        ? barTrendSvg(
            nights.map((s) => ({ date: s.date, value: D.sleep.sleepWithNaps(s, naps) })),
            { color: COLOR.sleep, format: (v) => dur(v), label: "Schlafdauer der letzten 7 Nächte", ticks: [0, 240, 480], tickFormat: (v) => `${F(v / 60)} h` },
          )
        : ""
    }
    ${data.sleepToday && napsToday > 0 ? keepNote(`Nacht ${dur(data.sleepToday.sleepMin)} + Nickerchen ${dur(napsToday)}`) : ""}
    ${goal?.sleepMin != null ? keepNote(`Dein Schlafziel: ${dur(goal.sleepMin)}`) : ""}`,
    { area: "sleep" },
  );

  // Alltagsbewegung
  const neat = data.neatToday;
  const stepGoal = goal?.steps ?? null;
  const stepDays = data.neatLast7Days.filter((d) => d.steps !== null);
  const minutes = neat ? D.neat.minuteRows(neat) : [];
  const maxMin = Math.max(1, ...minutes.map((r) => r.minutes));
  const neatCard = card(
    "neat",
    "Alltagsbewegung (NEAT)",
    dayMeta,
    neat
      ? `<div class="neat-overview"><div>${stepsConfirmHtml(data.date, neat.steps)}${neatStepsHtml(neat.steps, stepGoal, data)}
          ${
            minutes.length
              ? `${keepNote(`Weitere Alltagsbewegung: ${dur(neat.totalMin)}`)}<ul class="neat-bars" aria-label="Minuten je Tätigkeit">${minutes
                  .map(
                    (r) =>
                      `<li><span>${esc(r.label)}</span><span class="goal-bar"><span class="goal-bar__fill" style="width:${(r.minutes / maxMin) * 100}%;background:${COLOR.recovery}"></span></span><span class="muted">${dur(r.minutes)}</span></li>`,
                  )
                  .join("")}</ul>`
              : ""
          }</div>
          ${
            stepDays.length >= 2
              ? barTrendSvg(
                  stepDays.map((d) => ({ date: d.date, value: d.steps ?? 0 })),
                  {
                    color: COLOR.training,
                    format: (v) => `${F(v)} Schritte`,
                    label: "Schritte der letzten 7 Tage",
                    ticks: stepGoal !== null ? [0, stepGoal] : undefined,
                  },
                )
              : ""
          }</div>`
      : `${missing(`${onDay} noch keine Alltagsbewegung erfasst.`, "training", "Zum Training (NEAT)", "neat")}${stepGoal !== null ? keepNote(`Dein Tagesschrittziel: ${F(stepGoal)} Schritte`) : ""}`,
    { area: "training" },
  );

  const energyCard = card("energy", "Energieverbrauch", dayMeta, energyHtml(energyDay), { area: "nutrition" });

  // Gewichtstrend
  const weights = data.weightLast30Days.map((w) => ({ date: w.date, value: w.value }));
  const latest = data.weightLast30Days.at(-1) ?? null;
  const thisWeek = D.stats.windowMean(weights, data.date, 7);
  const lastWeek = D.stats.windowMean(weights, D.addDaysIso(data.date, -7), 7);
  const chart = D.energy.weightTrendSeries(weights);
  const composition = [
    { label: "Taille", c: D.dashboard.metricChange(widgets.insights.measurements, O.WAIST_METRIC_ID, data.date) },
    { label: "Körperfett", c: D.dashboard.metricChange(widgets.insights.measurements, P.BODY_FAT_METRIC_ID, data.date) },
  ].filter((x) => x.c !== null);
  const weightCard = card(
    "weight",
    "Gewichtstrend",
    "30 Tage",
    latest
      ? `${row(
          metric(`Zuletzt gemessen am ${D.formatDate(latest.date)}`, F(latest.value, 1), "kg", true),
          thisWeek ? metric(`Mittel der letzten 7 Tage (${thisWeek.count} ${thisWeek.count === 1 ? "Messung" : "Messungen"})`, F(thisWeek.mean, 1), "kg") : "",
          thisWeek && lastWeek ? metric("Änderung zum Mittel der 7 Tage davor", D.formatSigned(thisWeek.mean - lastWeek.mean, 1), "kg") : "",
          goal?.weightKg != null ? metric("Zielgewicht", F(goal.weightKg, 1), "kg") : "",
        )}
        ${
          composition.length
            ? row(
                ...composition.map(({ label, c }) =>
                  metric(
                    c.change !== null && c.since
                      ? `${label} am ${D.formatDate(c.latestDate)} · ${D.formatSigned(c.change, c.decimals)} ${c.unit} seit ${D.formatDate(c.since)}`
                      : `${label} am ${D.formatDate(c.latestDate)}`,
                    F(c.latest, c.decimals),
                    c.unit,
                  ),
                ),
              )
            : ""
        }
        ${
          weights.length >= 2
            ? `${trendSvg(weights, {
                color: COLOR.body,
                decimals: 1,
                label: "Körpergewicht der letzten 30 Tage",
                trend: chart.filter((p) => p.average !== null).map((p) => ({ date: p.date, value: p.average })),
                target: goal?.weightKg ?? null,
                bands: cycleBands(data.date),
              })}<ul class="legend"><li><span class="swatch" style="background:${COLOR.body}"></span>Messwert</li><li><span class="swatch" style="background:${COLOR.ink}"></span>Gewichtstrend (Mittel der letzten 7 Tage)</li>${goal?.weightKg != null ? `<li><span class="swatch swatch--dashed"></span>Zielgewicht ${F(goal.weightKg, 1)} kg</li>` : ""}${cycleBands(data.date).some((b) => b.to >= weights[0].date) ? `<li><span class="swatch swatch--band"></span>zweite Zyklushälfte</li>` : ""}</ul>`
            : ""
        }`
      : missing("In den letzten 30 Tagen kein Gewicht erfasst.", "body", "Gewicht erfassen", "entry:weight"),
    { area: "body", wide: true },
  );

  const cards = [
    ...dashboardCards(data, widgets, isToday),
    { id: "training", empty: workouts.length === 0, node: trainingCard },
    { id: "recovery", empty: !today && !hr && !hrv, node: recoveryCard },
    { id: "nutrition", empty: !hasFood, node: nutritionCard },
    { id: "sleep", empty: !data.sleepToday && nights.length < 2, node: sleepCard },
    { id: "neat", empty: !neat, node: neatCard },
    { id: "energy", empty: false, node: energyCard },
    { id: "weight", empty: !latest, node: weightCard },
  ];
  if (week) {
    cards.push({
      id: "week",
      empty: week.observations.length === 0,
      node: card(
        "week",
        "Diese Woche",
        D.trends.formatRange(week.from, week.to),
        `${
          week.observations.length
            ? `<ul class="plain-list insight-list">${week.observations
                .slice(0, 3)
                .map((o) => `<li>${esc(o)}</li>`)
                .join("")}</ul>`
            : `<p class="muted">Noch keine deutlichen Veränderungen gegenüber der Vorwoche – oder zu wenige Werte für einen Vergleich.</p>`
        }
        ${note(`Nur aus deinen erfassten Daten, ohne Diagnose oder Empfehlung. ${link("insights", "Zum Wochenrückblick")}`)}`,
        { wide: true },
      ),
    });
  }
  return cards;
}

// ------------------------------------------------------------------ Ansicht

/**
 * Kopf der Overview (1.38.0, Entwurf „APP 1“): gegessene kcal des Tages groß, Tagesbedarf, offene kcal
 * und Makros (gleiche Rechnung wie die Karte Ernährung). Seit 1.53.0 rechts daneben die Schritte zum
 * Schrittziel; Zahlen und Figur kleiner, damit der Kopf weniger Platz braucht.
 */
export function overviewHero(db, catalog, date, today) {
  const { data } = overviewData(db, catalog, date);
  const goal = data.goal ? D.withProteinFromWeight(data.goal, data.stepEnergyToday.weightKg) : null;
  const n = data.nutritionToday;
  const need = D.dailyNeed(goal, data.stepEnergyToday.kcal, data.energyToday);
  const macros = goal ? D.dayMacroGoals(goal, need, data.energyToday) : null;
  const kcal = n?.energyKcal ?? 0;
  const target = need?.total ?? null;
  const dayText = new Date(`${date}T12:00:00`).toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long" });
  const open = target !== null ? target - kcal : null;
  const share = target ? Math.max(0, Math.min(1, kcal / target)) : 0;
  const macro = (val, goalG, label) =>
    `<span class="hero__macro"><b>${F(val ?? 0, val && val < 100 ? 1 : 0)}</b> <span>${goalG != null ? `/ ${F(goalG)} g ` : "g "}${label}</span></span>`;
  return `<div class="hero">
    <span class="hero__date">${date === today ? "Heute" : `<button type="button" class="hero__today" data-act="ov-today" aria-label="Zurück zu heute">Heute</button> ${esc(dayText)}`}${open !== null ? ` · ${open >= 0 ? `noch ${F(open)} kcal offen` : `${F(-open)} kcal über Bedarf`}` : ""}</span>
    <div class="hero__row">
      <div class="hero__main">
        <div class="hero__kcal"><span class="hero__num">${F(kcal)}</span><span class="hero__goal">${target !== null ? `/ ${F(target)} kcal` : "kcal"}</span></div>
        ${target !== null ? `<div class="hero__bar" role="img" aria-label="${esc(`${F(kcal)} von ${F(target)} kcal`)}"><span style="flex-grow:${share}"></span><span style="flex-grow:${1 - share}"></span></div>` : ""}
      </div>
      ${heroSteps(data.neatToday?.steps ?? null, goal?.steps ?? data.goal?.steps ?? null, date)}
    </div>
    <div class="hero__macros">${macro(n?.proteinG, macros?.proteinG, "P")}${macro(n?.carbsG, macros?.carbsG, "KH")}${macro(n?.fatG, macros?.fatG, "F")}</div>
  </div>`;
}

/**
 * Schritte zum Schrittziel im Kopf der Overview (1.53.0), im Stil der kcal zum Tagesbedarf:
 * große Zahl, Ziel daneben, Balken. Ohne Schritte und ohne Ziel entfällt der Block.
 */
export function heroSteps(steps, goal, entryDate = null) {
  if (steps === null && (goal === null || goal <= 0)) return "";
  const s = steps ?? 0;
  const share = goal > 0 ? Math.max(0, Math.min(1, s / goal)) : 0;
  // 1.87.0: Antippen öffnet die Schritteingabe dieses Tages
  const tag = entryDate ? "button" : "div";
  return `<${tag} ${entryDate ? `type="button" class="hero__steps hero__steps--link" ${stepsEntryAttrs(entryDate)} aria-label="${esc(`${F(s)} Schritte – Schritte eintragen`)}"` : `class="hero__steps"`}>
        <div class="hero__kcal"><span class="hero__num hero__num--steps">${F(s)}</span>${goal > 0 ? `<span class="hero__goal">/ ${F(goal)}</span>` : ""}</div>
        <span class="hero__unit">Schritte</span>
        ${goal > 0 ? `<${entryDate ? "span" : "div"} class="hero__bar hero__bar--steps"${entryDate ? "" : ` role="img" aria-label="${esc(`${F(s)} von ${F(goal)} Schritten`)}"`}><span style="flex-grow:${share}"></span><span style="flex-grow:${1 - share}"></span></${entryDate ? "span" : "div"}>` : ""}
      </${tag}>`;
}

/** Drei Sätze: Erholung, offene Punkte, nächster Schritt (wie `TodayInThree` am PC 1.0.373). */
function todayThreeHtml(db, data, widgets, date) {
  const { todayInput } = todayInputOf(data, widgets, true);
  const { verdict: v, consent } = verdictData(db, date);
  const lines = D.overviewToday.overviewToday(todayInput);
  const line = (k) => lines.find((l) => l.key === k);
  const sentences = D.overviewToday.todayInThree({
    verdict: v?.band ? { label: v.label, score: v.score, action: v.action } : null,
    consent: consent !== null,
    openLabels: openItemsNow().map((o) => o.label),
    training: line("training"),
    food: line("food"),
  });
  return `<section class="card today-three"><h3>Heute in 3 Sätzen</h3><ol class="today-three__list">${sentences.map((t) => `<li>${esc(t)}</li>`).join("")}</ol></section>`;
}

const PRIME_BAND = { high: "verdict--high", normal: "verdict--normal", low: "verdict--low" };

/**
 * Overview in Prime (1.219.0, wie PrimeOverview.tsx am PC 1.0.285, Variante C): Erholungswert mit einem Satz
 * (Einordnung und Farbe nur mit Einwilligung), Schlaf, HRV und Gewicht, die Tagesliste Training und Ernährung
 * plus Supplemente und ein Hinweis des Tages. Fest, ohne eigene Anpassung.
 * Seit 1.260.0 (wie PC 1.0.323) steht darüber das Kernwerte-Raster (primecore.js, nur für heute).
 */
function primeOverviewHtml(db, data, widgets, date, isToday) {
  const { todayInput } = todayInputOf(data, widgets, isToday);
  const { verdict: v, consent: consentRaw } = verdictData(db, date);
  const consent = consentRaw !== null;
  const weight = data.weightLast30Days?.at(-1) ?? null;
  const lines = D.overviewToday.overviewToday(todayInput).filter((l) => l.key === "training" || l.key === "food");
  const intakes = P.intakesOn(db, date);
  const supp = intakes.length
    ? `${intakes.length} ${intakes.length === 1 ? "Einnahme" : "Einnahmen"}: ${intakes
        .slice(0, 3)
        .map((i) => i.name)
        .join(", ")}${intakes.length > 3 ? " …" : ""}`
    : "heute noch keine";
  const open = isToday ? openItemsNow() : [];
  // Die Empfehlung steht schon oben bei „Heute“ – der Hinweis nennt den ersten offenen Punkt (02.12.2026)
  const hint = D.primeView.primeHint(open.map((o) => o.label), null);
  const first = open[0];
  const fig = (label, value, meta = "") =>
    `<div class="prime-figure"><span class="prime-figure__label">${esc(label)}</span><span class="prime-figure__value">${esc(value)}</span>${meta ? `<span class="prime-figure__meta">${esc(meta)}</span>` : ""}</div>`;
  const plain =
    v.score !== null
      ? "Erholungswert aus Schlaf, HRV, Ruhepuls und deiner Einschätzung (0–100)."
      : "Noch kein Erholungswert – dafür braucht es Schlaf, HRV oder Einschätzung und einige Vergleichstage.";
  const line = (key, state, label, value) =>
    `<li class="ov-today__line is-${state}"><span class="ov-today__label">${esc(label)}</span><span class="ov-today__value">${esc(value)}</span></li>`;
  return `<div class="prime-today">${isToday ? primeCoreHtml(db, data, todayInput) : ""}
    <section class="card card--recovery prime-hero"><h3>${isToday ? "Heute" : esc(D.formatDate(date))}</h3>
      <div class="verdict prime-hero__verdict ${consent && v.band ? PRIME_BAND[v.band] : ""}">
        <span class="verdict__score" role="img" aria-label="${v.score !== null ? `Erholungswert ${v.score} von 100` : "Kein Erholungswert"}">${v.score ?? "–"}</span>
        <div class="prime-hero__text">${
          v.band && consent
            ? `<p class="verdict__label">${esc(v.label)}</p>${v.action ? `<p class="verdict__action">${esc(v.action)}</p>` : ""}`
            : `<p class="prime-hero__plain">${esc(plain)}</p>`
        }</div>
      </div>
      <div class="prime-figures">${fig("Schlaf", todayInput.sleepMin !== null && todayInput.sleepMin > 0 ? dur(todayInput.sleepMin) : "–")}${fig(
        "HRV",
        todayInput.hrvMs !== null ? `${F(todayInput.hrvMs)} ms` : "–",
      )}${fig("Gewicht", weight ? `${F(weight.value, 1)} kg` : "–", weight ? D.formatDate(weight.date) : "")}</div>
    </section>
    <section class="card ov-today"><h3>Tagesliste</h3>
      <ul class="ov-today__lines">${lines.map((l) => line(l.key, l.state, l.label, l.value)).join("")}${line("supplements", intakes.length ? "ok" : "open", "Supplemente", supp)}</ul>
    </section>
    <section class="card"><h3>Hinweis des Tages</h3>
      <p class="prime-hint__text">${esc(hint)}${
        first ? ` <button class="linkbtn" data-act="menu-go" data-arg="${esc(first.section)}"${phoneTab(first) ? ` data-tab="${esc(phoneTab(first))}"` : ""}>Öffnen</button>` : ""
      }</p>
      <p class="card__note">Alle Karten, Diagramme und Auswertungen zeigt die Ansicht „Charged“ (Schalter im Menü). ${link("recovery", "Recovery")}</p>
    </section>
  </div>`;
}

/** Alle Karten der Overview in der Anordnung vom PC (ausgeblendete fehlen, leere ans Ende). */
export function overviewCardsHtml(db, catalog, date, today) {
  const { data, week, widgets } = overviewData(db, catalog, date);
  // Prime (1.219.0, wie PC 1.0.285): feste Kurzansicht statt der Karten
  if (isPrime()) return primeOverviewHtml(db, data, widgets, date, date === today);
  const layout = D.parseLayout(db.settings.get(D.OVERVIEW_LAYOUT_KEY) ?? null);
  // Ansicht dieses Handys (Settings → Darstellung, 1.118.0)
  const reduced = (X.S.prefs?.overviewMode ?? "reduced") === "reduced";
  let todayHtml = "";
  let threeHtml = "";
  // „Heute in 3 Sätzen“ über allen Karten (1.311.0, wie PC 1.0.373) – nur in der vollen Ansicht
  if (!reduced && date === today) {
    try {
      threeHtml = todayThreeHtml(db, data, widgets, date);
    } catch (e) {
      console.error(e);
    }
  }
  if (reduced) {
    try {
      const t = todayBlockHtml(data, widgets, date === today);
      todayHtml = t.html;
      reducedFigures = keyFigures(data, t.sleepMin);
    } catch (e) {
      console.error(e);
      reducedFigures = {};
    }
  }
  cardDate = date;
  try {
    return overviewGridHtml(db, catalog, date, today, data, week, widgets, layout, todayHtml, threeHtml);
  } finally {
    reducedFigures = null;
    cardDate = null;
  }
}

function overviewGridHtml(db, catalog, date, today, data, week, widgets, layout, todayHtml, threeHtml = "") {
  const live = liveCards(data, week, widgets, date === today);
  // Laufende Protokolle mit Fortschritt (1.377.5, wie PC 1.0.466) – ganz oben, nur wenn eins läuft
  try {
    const prot = runningProtocolsBody();
    if (prot) live.unshift({ id: "protocols", empty: false, node: card("protocols", "Meine Protokolle", "laufend", prot, { area: "body" }) });
  } catch (e) {
    console.error(e);
  }
  // Schritte über den Tag mit Median (1.45.5, wie am PC); nur mit Schrittverlauf der Uhr
  const now = new Date();
  const steps = stepsDayHtml(catalog, date, date === today ? Math.min(1440, minutesSince(date, now)) : 1440);
  if (steps) live.push({ id: "wearable-steps", empty: false, node: steps });
  // Koffein über den Tag mit Linie „jetzt“ (1.69.0, wie am PC)
  try {
    const caf = overviewCaffeine(date, date === today ? minutesSince(date, now) : null);
    live.push({ id: "caffeine-status", empty: caf.empty, node: card("caffeine-status", "Koffein", "Modellrechnung", caf.body, { area: "nutrition" }) });
  } catch {
    // ohne Koffein-Daten keine Kachel
  }
  // Alkohol über den Tag (1.266.0, wie PC 1.0.329); mit „Ich lebe alkoholfrei“ ausgeblendet
  try {
    const alc = alcoholDayBody(date, date === today ? minutesSince(date, now) : null);
    if (alc) live.push({ id: "alcohol-status", empty: alc.empty, node: card("alcohol-status", "Alkohol", "Modellrechnung", alc.body, { area: "nutrition" }) });
  } catch {
    // ohne Alkohol-Daten keine Kachel
  }
  // Mikrobiom (1.277.0, wie PC 1.0.341): Darm-Score, Details, Link zu Health → Mikrobiom
  try {
    const gut = overviewGutBody(date);
    live.push({ id: "microbiome-status", empty: gut.empty, node: card("microbiome-status", "Mikrobiom", "Darm-Score · 7 Tage", gut.body) });
  } catch (e) {
    console.error(e);
  }
  // Tag im Überblick (1.269.0, wie PC 1.0.333): Liste oder Zeitleiste
  try {
    const events = dayEvents(db, catalog, date);
    live.push({ id: "timeline", empty: events.length === 0, node: card("timeline", "Tag im Überblick", "alle Einträge", dayTimelineBody(events, dayChartOn())) });
  } catch (e) {
    console.error(e);
  }
  // Anordnung immer wie vom Nutzer festgelegt (1.377.0, wie PC 1.0.461, Wunsch 22.12.2026): Karten ohne Daten
  // bleiben an ihrem Platz statt unter „noch ohne Daten“ zu verschwinden
  const cards = arrangeCards(db, D.OVERVIEW_LAYOUT_KEY, live, { emptyLast: false });
  return `<div class="ov-grid${todayHtml ? " ov-grid--reduced" : ""}">${threeHtml}${todayHtml}${cards.map((c) => c.node).join("")}</div>`;
}

const DAY_VIEW_KEY = "lifespan.dayTimelineView";
const dayChartOn = () => {
  try {
    return localStorage.getItem(DAY_VIEW_KEY) === "chart";
  } catch {
    return false;
  }
};

/** Einträge des Tages wie `DayTimelineCard` am PC (Schlaf, Naps, Mahlzeiten, Training, Koffein, …). */
export function dayEvents(db, catalog, date) {
  const S = X.S;
  const next = D.addDaysIso(date, 1);
  const secret = String(PS.effective(catalog, S.pcsettings, "secret_protocols")) === "1";
  const opt = (fn) => {
    try {
      return fn();
    } catch {
      return [];
    }
  };
  return D.dayTimelineAll.dayTimeline({
    date,
    sleep: db.sleep.filter((r) => r.date === date || r.date === next).map(O.sleepLog),
    naps: (db.naps ?? []).filter((r) => r.date === date).map(O.sleepNap),
    // Tätigkeiten der Alltagsbewegung mit Zeitraum (1.273.0, wie PC 1.0.337)
    activities: opt(() => P.activitiesWithRecovery(db, [date])),
    meals: P.mealDay(db, date).meals,
    workouts: P.workoutsBetween(db, date, date).map((w) => O.workoutSummary(db, w)),
    caffeine: opt(() => CF.intakesOn(catalog, S.caffeine, date)),
    supplements: opt(() => P.intakesOn(db, date)),
    measurements: O.measurementsBetween(db, null, date, date),
    glucose: opt(() => GLD.allReadings(catalog, S.glucose).filter((g) => g.measuredAt.slice(0, 10) === date)),
    hrt: secret ? opt(() => SD.hrtEntriesOf(catalog, S.super).filter((e) => e.date === date)) : null,
    protocol: secret ? opt(() => SD.protocolEntriesOf(catalog, S.super, date).filter((e) => e.date === date)) : null,
    mealName: D.mealDisplayName,
  });
}

/** Minute ab 00:00 des Tages `date` (nach Mitternacht vor Tagesbeginn über 1440). */
export function minutesSince(date, now) {
  const [y, m, d] = String(date).split("-").map(Number);
  return Math.floor((now.getTime() - new Date(y, m - 1, d).getTime()) / 60000);
}

/**
 * Overview-Tag um `delta` Tage verschieben (Wischen, seit 1.66.0). Nie in die Zukunft: heute = null.
 * Gibt false zurück, wenn es nicht weitergeht (schon heute und „vor“).
 */
export function shiftOverviewDay(delta) {
  const S = X.S;
  const today = X.today();
  const cur = S.ovDate && S.ovDate < today ? S.ovDate : today;
  if (delta > 0 && cur >= today) return false;
  const d = new Date(`${cur}T12:00:00`);
  d.setDate(d.getDate() + delta);
  const pad = (x) => String(x).padStart(2, "0");
  const next = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  S.ovDate = next >= today ? null : next;
  return true;
}

export const overviewActions = {
  "ov-day-view": (el) => {
    try {
      if (el.dataset.arg === "chart") localStorage.setItem(DAY_VIEW_KEY, "chart");
      else localStorage.removeItem(DAY_VIEW_KEY);
    } catch {
      // ohne Speicher gilt die Wahl bis zum Schließen
    }
    X.rerender();
  },
  "ov-body-week": (el) => {
    X.S.ovBodyPrev = el.dataset.arg === "1";
    X.rerender();
  },
  "ov-targets-toggle": () => {
    X.S.ovTargetsEdit = !X.S.ovTargetsEdit;
    X.S.ovTargetsErr = null;
    X.rerender();
  },
  "ov-targets-save": async () => {
    const base = D.parseMuscleMapSettings(buildDb().settings.get(D.MUSCLE_MAP_SETTINGS_KEY) ?? null).targets;
    const { targets, errors } = readTargets(base);
    if (Object.keys(errors).length) {
      X.S.ovTargetsErr = errors;
      return X.rerender();
    }
    X.S.ovTargetsErr = null;
    const changed = await saveTargets(targets);
    // Sofort speichern (1.131.0): die Tabelle bleibt offen
    if (!X.S.autosaving) X.S.ovTargetsEdit = false;
    X.toast?.(changed ? "Zielwerte gespeichert" : "Keine Änderung");
    X.rerender();
  },
  "ov-targets-reset": async () => {
    await saveTargets(structuredClone(D.muscleMapAll.DEFAULT_TARGETS));
    X.S.ovTargetsErr = null;
    X.toast?.("Startwerte übernommen");
    X.rerender();
  },
  "ov-body-mode": (el) => {
    try {
      localStorage.setItem(MODE_KEY, el.dataset.arg);
    } catch {
      // ohne Speicher gilt die Wahl bis zum Schließen
    }
    X.rerender();
  },
  "ov-body-cardio": (el) => {
    CM.setCardioShow(el.dataset.arg === "1");
    X.rerender();
  },
  // Ebene „Muskelkater“ der Karte ein- und ausblenden (1.198.0)
  "map-sore": () => {
    X.S.mapSoreHidden = !X.S.mapSoreHidden;
    X.rerender();
  },
  "ov-muscle": (el) => {
    X.S.ovMuscle = X.S.ovMuscle === el.dataset.arg ? null : el.dataset.arg;
    X.rerender();
  },
  "ov-shift": (el) => {
    shiftOverviewDay(Number(el.dataset.arg));
    X.rerender();
  },
  "ov-today": () => {
    X.S.ovDate = null;
    X.rerender();
  },
};

/** Änderungen an Auswahlfeldern der Overview; true = behandelt. */
export function overviewChange(el) {
  const k = el.dataset?.ov;
  if (!k) return false;
  if (k === "date") {
    const v = el.value;
    const today = X.today();
    if (/^\d{4}-\d{2}-\d{2}$/.test(v)) X.S.ovDate = v >= today ? null : v;
    X.rerender();
    return true;
  }
  if (k === "progress") {
    chooseProgressExercise(el.value);
    X.rerender();
    return true;
  }
  return false;
}
