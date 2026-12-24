// Jumyō Stark Prinzip Mobil – Training wie am PC (1.17.0): dieselben Reiter wie TrainingPage.tsx –
// Einheiten, Auswertung, Cardio, NEAT, Pläne, Datenbank, Check-Ins, Verlauf. Die Erfassung im
// Studio (Plan starten, freies Training, Sätze abhaken, Pausentimer) bleibt in app.js.
// Hier: Rahmen, „Einheiten“ (WorkoutsTab.tsx), „Pläne“ (PlansTab.tsx) und „NEAT“ (NeatTab.tsx).
// Auswertung, Verlauf, Cardio: trainingstats.js. Datenbank, Check-Ins: trainingdb.js.
// Daten: trainingdata.js (Änderungen am Handy, gehen mit „Körperwerte … senden“ an den PC).
// Seit 1.75.0 aufgeteilt: Pläne in trainingplans.js, Aktionen und Eingaben in trainingactions.js.
import { pageView, primeSubList, primeTabList, viewHasTab } from "./primemode.js";
import * as D from "./pcdomain.js";
import { stepsDayHtml } from "./parity.js";
import { stepsConfirmHtml } from "./stepsconfirm.js";
import * as P from "./pcdb.js";
import * as O from "./pcoverview.js";
import * as TR from "./trainingdata.js";
import * as BD from "./bodydata.js";
import * as HX from "./hyrox.js";
import * as CD from "./checklistdata.js";
import { buildDb, today } from "./diary.js";
import { hasWearable, wearableOf, workoutHeartHtml, workoutHeartOf } from "./heart.js";
import { energyHtml, focusIndex, machinesOf, stepGoalBar } from "./overview.js";
import * as SQ from "./stepequiv.js";
import { REVIEW_LAYOUT_KEY, cardioSessionsFull, viewCardioTab, viewProgressTab, viewReviewTab } from "./trainingstats.js";
import { DB_LAYOUT_KEY, viewCheckinsTab, viewDatabaseTab } from "./trainingdb.js";
import { posingTabHtml } from "./posing.js";
import { peakWeekTabHtml, posingGuideHtml } from "./stage.js";
import { layoutEditing } from "./layoutedit.js";
import { activeGymSelectHtml, viewGymsTab } from "./gymsui.js";
import * as GD from "./gymsdata.js";
import { icon } from "./nav.js";
import { ROW_ICONS } from "./rowicons.js";
import { plansTab } from "./trainingplans.js";
import { moveDialogHtml, shiftState, workoutKind } from "./plancalendar.js";
import { allSessions, bridgeFormHtml, sessionRowsHtml, sessionsOn } from "./recsessview.js";
import { dotHtml, openTabsOf } from "./openitems.js";
import { autoAttrs, autoSaveHtml } from "./autosave.js";
import { muscleRecoveryOptions } from "./recoverycockpit.js";
import { polarTrainingHtml } from "./polarrelay.js";
import { napInertia } from "./naptile.js";
export { planPickerResults } from "./trainingplans.js";
export { trainingActions, trainingChange, trainingInput } from "./trainingactions.js";

export let X = null; // { S, esc, header, toast, store, uuid, rerender, go, confirmTwice, saveTrain, startPlanDay, startFree, startBackfill, startCardio, openWorkout, C }

/** Aktion nur als Symbol (1.63.0); der Text steht im Hinweis und für Vorleseprogramme bereit. */
export const actionBtn = (act, id, name, label, tone = "") =>
  `<button class="icon-act ${tone}" data-act="${act}" data-arg="${esc(id)}" aria-label="${esc(label)}" title="${esc(label)}">${icon(name)}</button>`;

export function initTraining(ctx) {
  X = ctx;
}

export const esc = (v) => X.esc(v);

export const F = (v, d = 0) => D.formatNumber(v, d);

export const fmtDate = (d) => D.formatDate(d);

/**
 * Fünf Reiter statt acht (1.72.0, wie PC 1.0.162): Gruppe → Unterreiter. Die Unterreiter behalten
 * ihre Kennungen (`S.trainTab`), Verweise wie „gyms“ oder „neat“ funktionieren weiter.
 */
export const TRAINING_GROUPS = [
  ["workouts", "Einheiten", [["workouts", "Einheiten"]]],
  ["plans", "Pläne", [["plans", "Pläne"]]],
  ["review", "Auswertung", [["review", "Auswertung"], ["progress", "Verlauf"]]],
  ["cardio", "Cardio & NEAT", [["cardio", "Cardio"], ["neat", "NEAT"]]],
  ["database", "Datenbank", [["exercises", "Übungen & Maschinen"], ["gyms", "Meine Gyms"]]],
  // 1.230.0 wie PC 1.0.299: Check-Ins und Posing von Body & Longevity hierher, dazu Peak Week
  ["stage", "Stage", [["checkins", "Check-Ins"], ["posing", "Posing"], ["peakweek", "Peak Week"]]],
];

/** Alle Unterreiter mit Beschriftung (früher `TRAINING_TABS`). */
export const TRAINING_TABS = TRAINING_GROUPS.flatMap(([, , subs]) => subs);

export const groupOfTab = (tab) => TRAINING_GROUPS.find(([, , subs]) => subs.some(([v]) => v === tab)) ?? TRAINING_GROUPS[0];

export const KIND_LABELS = { rest: "Restday", sick: "Krankheit" };

/** Wochen beim Öffnen und je Nachladen (wie am PC) */
export const FIRST_WEEKS = 2;
export const MORE_WEEKS = 2;

/** Ältere Wochen nachladen, sobald das Listenende beim Scrollen in Sicht kommt (nur auf echtes Scrollen) */
let moreWeeksWatched = false;
function watchMoreWeeks() {
  if (moreWeeksWatched || typeof document === "undefined") return;
  moreWeeksWatched = true;
  document.addEventListener(
    "scroll",
    () => {
      const el = document.querySelector("[data-more-weeks]");
      if (!el || el.getBoundingClientRect().top > window.innerHeight + 120) return;
      el.removeAttribute("data-more-weeks");
      X.S.trainWeeks = (X.S.trainWeeks ?? FIRST_WEEKS) + MORE_WEEKS;
      X.rerender();
    },
    { capture: true, passive: true },
  );
}

/** Eine Woche: am Handy je Tag eine Zeile, neuester Tag oben (sieben Spalten wären zu schmal). */
function weekHtml(week, opts) {
  const days = week.days.filter((d) => !d.isFuture || d.rows.length).reverse();
  return `<section class="tw-week" aria-label="${esc(week.label)}"><div class="tw-week__head"><h4>${esc(week.label)}</h4>${
    week.summary ? `<span>${week.summary.split(" · ").map((x) => `<span class="nowrap">${esc(x)}</span>`).join(" · ")}</span>` : ""
  }</div>
    <ol class="tw-days">${days
      .map(
        (d) => `<li class="tw-day${d.isToday ? " is-today" : ""}"><span class="tw-day__date"><b>${esc(d.weekday)}</b><small>${esc(d.day)}</small></span>
      <div class="tw-day__rows">${
        d.rows.length
          ? d.rows.map((r) => (r.kind === "day" ? statusBlock(r.status) : workoutBlock(r.workout, opts))).join("")
          : `<button class="tw-add" data-act="train-backfill-on" data-arg="${esc(d.date)}" aria-label="${esc(`Einheit am ${fmtDate(d.date)} eintragen`)}">＋ Eintragen</button>`
      }</div></li>`,
      )
      .join("")}</ol></section>`;
}

function statusBlock(st) {
  const why = st.kind === "sick" ? "kein Training" : st.autoFilled ? "automatisch" : "Regeneration";
  return `<div class="tw-block tw-block--${st.kind}"><button class="tw-block__open" data-act="train-backfill-on" data-arg="${esc(st.date)}" title="Einheit an diesem Tag eintragen">
      ${st.kind === "rest" ? ROW_ICONS.sleep : ROW_ICONS.thermometer}<span><b>${KIND_LABELS[st.kind]}</b> <small class="nowrap">${why}</small></span></button>
      <button class="tw-block__side" data-act="train-day-clear" data-arg="${esc(st.date)}">Entfernen</button></div>`;
}

function workoutBlock(w, { partsOf, kindLabel, wearable }) {
  const WW = D.workoutWeeks;
  const open = X.S.trainHeart === w.id;
  const heart = w.status === "done" && wearable;
  const place = [w.gymName, w.competition ? HX.describeCompetition(w.competition) : null].filter(Boolean).join(" · ");
  const parts = (t) => t.split(" · ").filter(Boolean).map((x) => `<span class="nowrap">${esc(x)}</span>`).join(" ");
  return `<div class="tw-block tw-block--${WW.blockKind(partsOf(w))}"><button class="tw-block__open" data-act="train-open" data-arg="${esc(w.id)}" aria-label="${esc(`${w.title}, ${kindLabel(w)}, öffnen`)}">
      <span class="tw-block__main"><span class="tw-block__top"><b lang="de">${esc(w.title)}</b><span class="tw-block__time">${esc(w.startTime ?? "")}${w.status === "active" ? " · läuft" : ""}</span></span>
      <span class="tw-block__values">${parts(WW.blockValues(w))}</span>
      <small class="tw-block__meta">${parts(WW.blockSize(w))}</small>${place ? `<small>${esc(place)}</small>` : ""}</span></button>${
        heart
          ? `<button class="tw-block__side" data-act="train-heart" data-arg="${esc(w.id)}" aria-expanded="${open}" aria-label="Herzfrequenz der Einheit" title="Herzfrequenz">♥ HF</button>`
          : ""
      }</div>${open ? `<div class="train-heart">${workoutHeartHtml(workoutHeartOf(X.S.catalog, w))}</div>` : ""}`;
}

/** Meldung oben im Reiter (wie FormMessage am PC). */
export function notice() {
  const n = X.S.trainNotice;
  // „Rückgängig“ nach dem Verschieben bei Restday/Krankheit (1.276.0)
  const undo = n && n.tone !== "error" && X.S.shiftUndo ? ` <button class="linkbtn" data-act="shift-undo">Rückgängig</button>` : "";
  return n ? `<p class="${n.tone === "error" ? "warn" : "ok-note"}" role="status">${esc(n.text)}${undo}</p>` : "";
}

export function setNotice(tone, text) {
  X.S.trainNotice = text ? { tone, text } : null;
}

export async function persistTrain() {
  try {
    await X.store.set("train", X.S.train);
  } catch (e) {
    X.toast("Speichern auf dem Gerät fehlgeschlagen: " + e.message, true);
  }
  X.refreshCatalog();
}

/** Fehler einer Speicherfunktion: Feldfehler merken (für die Markierung) und Meldung zeigen. */
export function failed(e, key = "trainErrors") {
  X.S[key] = e?.field ? { [e.field]: e.message } : {};
  setNotice("error", e?.message ?? String(e));
}

export const fieldError = (errors, name) => (errors?.[name] ? `<p class="field-error">${esc(errors[name])}</p>` : "");

// ------------------------------------------------------------------ Rahmen

/** Rechts in der Zeile des Umschalters stand bis 1.159.0 „… anpassen“ – seit 1.160.0: Karte 3 Sekunden halten. */
export function subAside() {
  return "";
}

export function viewTrainingSection() {
  const S = X.S;
  // Erfassen | Auswerten (1.323.0, wie PC 1.0.385): Auswertung und Verlauf unter Auswerten, der Rest unter Erfassen
  if (!viewHasTab("training", S.trainTab ?? "workouts")) S.trainTab = pageView() === "analysis" ? "review" : "workouts";
  const tab = S.trainTab ?? "workouts";
  const views = {
    review: viewReviewTab,
    cardio: viewCardioTab,
    neat: neatTab,
    plans: plansTab,
    exercises: viewDatabaseTab,
    gyms: viewGymsTab,
    progress: viewProgressTab,
    checkins: () => notice() + viewCheckinsTab(),
    posing: () => posingTabHtml() + posingGuideHtml(),
    peakweek: peakWeekTabHtml,
  };
  let body;
  try {
    body = (views[tab] ?? workoutsTab)();
  } catch (e) {
    console.error(e);
    body = `<section class="card"><p class="warn">Dieser Reiter konnte nicht berechnet werden: ${esc(e.message)}</p></section>`;
  }
  const pending = TR.unsentTrain(S.train);
  return `${X.header("Training")}<main class="wrap">
    ${(() => {
      const [gid, glabel, subs] = groupOfTab(tab);
      // Orange Punkte (1.109.0): Gruppe bzw. Unterreiter mit offenen Punkten für heute
      const marks = openTabsOf("training");
      const groupMarked = (g) => TRAINING_GROUPS.find(([x]) => x === g)?.[2].some(([v]) => marks.has(v));
      const inView = TRAINING_GROUPS.map(([g, l, list]) => [g, l, list.filter(([v]) => viewHasTab("training", v))]).filter(([, , list]) => list.length > 0);
      return `<nav class="tabs" aria-label="Training">${primeTabList("training", inView, gid).map(
        ([g, l]) => `<button class="tab ${g === gid ? "active" : ""}" data-act="train-group" data-arg="${g}" ${g === gid ? 'aria-current="page"' : ""}>${esc(l)}${groupMarked(g) ? dotHtml() : ""}</button>`,
      ).join("")}</nav>${
        primeSubList("training", subs, tab).length > 1
          ? `<div class="subtabs-row"><div class="segmented subtabs" role="radiogroup" aria-label="${esc(glabel)}">${primeSubList("training", subs, tab)
              .map(([v, l]) => `<button type="button" role="radio" aria-checked="${v === tab}" class="${v === tab ? "is-active" : ""}" data-act="train-tab" data-arg="${v}">${esc(l)}${marks.has(v) ? dotHtml() : ""}</button>`)
              .join("")}</div>${subAside(tab)}</div>`
          : ""
      }`;
    })()}
    ${pending ? `<p class="muted small">${pending} ${pending === 1 ? "Änderung" : "Änderungen"} im Training noch nicht am PC · <button class="linkbtn" data-go="send">An den PC senden</button></p>` : ""}
    ${body}
  </main>`;
}

// ------------------------------------------------------------------ Einheiten (WorkoutsTab.tsx)

/** Restdays in Folge bis einschließlich `date` (wie `day_status::get`). */
export function restStreak(statuses, date) {
  const byDate = new Map(statuses.map((s) => [s.date, s.kind]));
  let n = 0;
  let d = date;
  while (byDate.get(d) === "rest") {
    n += 1;
    d = P.addDays(d, -1);
  }
  return n;
}

/**
 * „Diese Woche“ (Vorschlag B, wie PC 06.12.2026): Mo–So mit Einheiten und Ruhetagen, Kraft und
 * Cardio getrennt, Zeitanteil. Rechnung `weekOverview` aus pcdomain.js (= src/domain/weekOverview.ts).
 */
export function weekOverviewHtml(summaries, statuses, cardio, recovery = []) {
  const W = D.weekOverview;
  const offset = Math.min(0, Number(X.S.trainWeek ?? 0) || 0);
  const day0 = today();
  const monday = P.addDays(W.mondayOf(day0), offset * 7);
  const wk = W.summarizeWeek(monday, summaries, cardio, statuses, recovery);
  const title = offset === 0 ? "Diese Woche" : offset === -1 ? "Letzte Woche" : "Woche";
  const cell = (d) => {
    const main = d.entries.find((e) => e.source !== "recovery") ?? null;
    const rec = d.entries.find((e) => e.source === "recovery");
    const tone = main ? main.kind : rec ? "mobility" : (d.status ?? "empty");
    const label = main ? `${main.title} (${main.label ?? W.WEEK_KIND_LABELS[main.kind]})` : rec ? `${rec.title} ${rec.minutes} min aus Recovery` : d.status === "rest" ? "Restday" : d.status === "sick" ? "Krankheit" : "kein Eintrag";
    // Ein Farbpunkt je Einheit (1.286.0): zweimal Kraft + Morgenroutine = drei Punkte; Recovery als Mobilität
    const dots = d.entries.length
      ? d.entries.map((e) => `<i class="wk-dot wk-dot--${e.source === "recovery" ? "mobility" : e.kind}"></i>`).join("")
      : d.status
        ? `<i class="wk-dot wk-dot--${d.status}"></i>`
        : "";
    const inner = `<span class="wk-day__wd">${d.weekday}</span><b>${d.day}</b><span class="wk-day__dots" aria-hidden="true">${dots}</span>`;
    // Tag antippen zeigt den Tag mit seinen Einheiten (1.285.0) – keine Einheit wird mehr direkt geöffnet
    const on = d.date === selDay;
    return `<button type="button" class="wk-day wk-day--${tone}${d.date === day0 ? " is-today" : ""}${on ? " is-selected" : ""}" data-act="train-week-day" data-arg="${d.date}" aria-pressed="${on}" aria-label="${esc(`${d.weekday} ${d.day}.: ${label} – Tag anzeigen`)}">${inner}</button>`;
  };
  // Ausgewählter Tag (1.285.0): Einheiten zum Auswählen, Restday/Krankheit, Mobility aus Recovery
  const selDay = wk.days.some((d) => d.date === X.S.trainWeekDay) ? X.S.trainWeekDay : null;
  const sumOf = new Map((summaries ?? []).map((s) => [s.id, s]));
  const dayPanel = (d) => {
    const mains = d.entries
      .filter((e) => e.source !== "recovery")
      .map((e) => ({ e, s: sumOf.get(e.id) ?? null }))
      .sort((x, y) => String(x.s?.startTime ?? "99").localeCompare(String(y.s?.startTime ?? "99")));
    const recs = d.entries.filter((e) => e.source === "recovery");
    const rows = mains.map(
      ({ e, s }) => `<li><button type="button" class="wk-sel__row" data-act="train-open" data-arg="${esc(e.id)}" aria-label="${esc(`${e.title} öffnen`)}">
        <span class="wk-sel__time">${esc(s?.startTime ?? "–")}</span>
        <span class="wk-sel__main"><strong>${esc(e.title)}${e.active ? ' <span class="status-pill status-pill--active">läuft</span>' : ""}</strong>
          <span class="small muted">${esc([s?.gymName, e.label ?? W.WEEK_KIND_LABELS[e.kind], e.minutes !== null ? `${F(e.minutes)} min` : null].filter(Boolean).join(" · "))}</span></span>
        <span class="wk-sel__go" aria-hidden="true">›</span></button></li>`,
    );
    const extra = [
      ...recs.map((r) => `<li class="wk-sel__note"><span class="wo-kind wo-kind--mobility">Recovery</span> <span class="small">${esc(r.title)} · ${F(r.minutes)} min</span></li>`),
      ...(d.status ? [`<li class="wk-sel__note"><span class="day-pill day-pill--${d.status}">${d.status === "rest" ? "🛏" : "🌡"} ${KIND_LABELS[d.status]}</span></li>`] : []),
    ];
    const empty = !rows.length && !extra.length;
    return `<div class="wk-sel" role="region" aria-label="${esc(fmtDate(d.date))}">
      <div class="wk-sel__head"><strong>${esc(`${d.weekday} ${fmtDate(d.date)}`)}</strong><span class="muted small">${mains.length ? `${mains.length} ${mains.length === 1 ? "Einheit" : "Einheiten"} – zum Öffnen antippen` : ""}</span>
        <button type="button" class="linkbtn" data-act="train-week-day" data-arg="" aria-label="Tag schließen">✕</button></div>
      ${rows.length || extra.length ? `<ul class="wk-sel__list">${rows.join("")}${extra.join("")}</ul>` : ""}
      ${empty ? `<p class="muted small">Kein Training an diesem Tag.</p>` : ""}
      ${d.date <= day0 ? `<button type="button" class="btn sm" data-act="train-backfill-on" data-arg="${d.date}">+ Einheit nachtragen</button>` : ""}
    </div>`;
  };
  // Anteile Kraft, Cardio und (seit 1.258.0) Mobilität
  const sh = wk.shares;
  // Mobility aus Recovery zählt mit (1.278.0, wie PC 1.0.342), aber nicht als Einheit
  const hasMob = wk.mobility.sessions > 0 || wk.mobility.recoveryMinutes > 0;
  const pc = sh ? { s: Math.round(sh.strength * 100), c: Math.round(sh.cardio * 100), m: Math.round(sh.mobility * 100) } : null;
  const shareText = pc ? [`${pc.s} % Kraft`, `${pc.c} % Cardio`, ...(hasMob ? [`${pc.m} % Mobilität`] : [])].join(" / ") : "";
  const n = (k, one, many) => `${k} ${k === 1 ? one : many}`;
  return `<section class="card card--training wk" aria-label="${title}">
    <div class="wk__head"><h3>${title}</h3><span class="muted small">${esc(W.weekLabel(monday))}</span></div>
    <div class="wk__nav"><button class="btn sm" data-act="train-week" data-arg="-1">‹ Vorwoche</button>${offset < 0 ? `<button class="btn sm" data-act="train-week" data-arg="1">Folgewoche ›</button>` : ""}</div>
    <div class="wk__days">${wk.days.map(cell).join("")}</div>
    ${selDay ? dayPanel(wk.days.find((d) => d.date === selDay)) : ""}
    <div class="wk__tiles">
      <div class="wk__tile wk__tile--strength"><span class="wk__label">Kraft</span><b class="wk__value">${F(wk.strength.minutes)} min</b><span class="small">${n(wk.strength.sessions, "Einheit", "Einheiten")} · ${F(wk.strength.volumeKg)} kg</span></div>
      <div class="wk__tile wk__tile--cardio"><span class="wk__label">Cardio</span><b class="wk__value">${F(wk.cardio.minutes)} min</b><span class="small">${n(wk.cardio.sessions, "Einheit", "Einheiten")} · ${F(wk.cardio.distanceKm, 2)} km${wk.cardio.avgWatt !== null ? ` · Ø ${wk.cardio.avgWatt} W` : ""}</span></div>
      ${hasMob ? `<div class="wk__tile wk__tile--mobility"><span class="wk__label">Mobilität</span><b class="wk__value">${F(wk.mobility.minutes)} min</b><span class="small">${n(wk.mobility.sessions, "Einheit", "Einheiten")} · ${n(wk.mobility.sets, "Satz", "Sätze")}${wk.mobility.recoveryMinutes > 0 ? ` · ${F(wk.mobility.recoveryMinutes)} min aus Recovery` : ""}</span></div>` : ""}
    </div>
    ${pc ? `<div class="wk__bar" role="img" aria-label="Zeitanteil: ${esc(shareText)}"><span class="wk__bar-s" style="width:${sh.strength * 100}%"></span><span class="wk__bar-c" style="width:${sh.cardio * 100}%"></span><span class="wk__bar-m" style="width:${sh.mobility * 100}%"></span></div>` : ""}
    <p class="small muted">Gesamt <b>${F(wk.total.minutes)} min</b> · ${n(wk.total.sessions, "Einheit", "Einheiten")}${wk.restDays ? ` · ${n(wk.restDays, "Ruhetag", "Ruhetage")}` : ""}${wk.sickDays ? ` · ${n(wk.sickDays, "Krankheitstag", "Krankheitstage")}` : ""}${pc ? ` · ${shareText}` : ""}</p>
  </section>`;
}

/**
 * Wochen für den Kalender in „Nachtragen“ (1.288.0, Wunsch 11.12.2026 16:18): `count` Wochen (Mo–So) bis
 * einschließlich der Woche `offset` (0 = diese Woche), je Tag Einheiten (Art) und Restday/Krankheit –
 * gleiche Rechnung wie „Diese Woche“ (`weekOverview.summarizeWeek`).
 */
export function backfillWeeks(count = 4, offset = 0) {
  const S = X.S;
  const db = buildDb();
  const statuses = CD.dayStatusOf(S.catalog, S.checklists, "2000-01-01", "2099-12-31");
  const summaries = db.workouts.map((w) => O.workoutSummary(db, w));
  let cardio = [];
  try {
    cardio = cardioSessionsFull(db);
  } catch {
    cardio = [];
  }
  let recovery = [];
  try {
    recovery = D.recoverySessions.recoveryMobility(allSessions());
  } catch {
    recovery = [];
  }
  const W = D.weekOverview;
  const last = P.addDays(W.mondayOf(today()), offset * 7);
  return Array.from({ length: count }, (_, i) => W.summarizeWeek(P.addDays(last, (i - count + 1) * 7), summaries, cardio, statuses, recovery));
}

export function workoutsTab() {
  const S = X.S;
  const db = buildDb();
  const day0 = today();
  const statuses = CD.dayStatusOf(S.catalog, S.checklists, "2000-01-01", "2099-12-31");
  const todayStatus = statuses.find((s) => s.date === day0) ?? null;
  const streak = restStreak(statuses, day0);
  // Gym der Einheit (1.65.0): vom PC (`gym_id`) bzw. am Handy gewählt
  const gymNames = GD.gymNames(S.catalog, S.gyms);
  const gymOf = new Map(db.workouts.map((w) => [w.id, w.gym_id ?? null]));
  for (const w of S.workouts ?? []) gymOf.set(w.id, w.gymId ?? null);
  const summaries = db.workouts.map((w) => {
    const sum = O.workoutSummary(db, w);
    const gymId = gymOf.get(w.id) ?? null;
    return { ...sum, gymId, gymName: gymId ? (gymNames.get(gymId) ?? null) : null };
  });
  // Cardio-Blöcke je Einheit (Wochenübersicht und Art je Einheit, 06.12.2026)
  let cardio = [];
  try {
    cardio = cardioSessionsFull(db);
  } catch {
    cardio = [];
  }
  const cardioBlocks = new Map();
  for (const c of cardio) cardioBlocks.set(c.workoutId, (cardioBlocks.get(c.workoutId) ?? 0) + c.blocks);
  // Art je Einheit (Mobilität seit 1.258.0, wie PC 1.0.322)
  const partsOf = (w) => D.weekOverview.workoutParts(w, cardioBlocks.get(w.id) ?? null);
  const kindOf = (w) => D.weekOverview.partsKind(partsOf(w));
  const kindLabel = (w) => D.weekOverview.partsLabel(partsOf(w));
  const rows = D.workoutList.sortTrainingRows(D.checkin.trainingRows(summaries, statuses), "date", "desc");
  const plans = S.catalog.plans ?? [];
  const dayOptions = plans.flatMap((p) => p.days.map((d) => ({ value: d.row.id, label: `${p.row.name} – ${d.row.name}` })));
  const a = S.active;
  const blocked = Boolean(a);
  // Nutzung als Zahl (1.186.0): `catalog.usage` hält je Übung die Trainings, nicht die Anzahl – vorher fiel die
  // Reihenfolge „häufig genutzte zuerst“ deshalb auf das Alphabet zurück.
  const usageCount = (id) => X.C.usageOf(S.catalog, S.workouts ?? [], [id]).count;
  const exercises = O.exercisesOf(db).map((e) => ({ ...e, archived: Boolean(db.exercises.get(e.id)?.archived), usageCount: usageCount(e.id) }));
  void exercises;
  const planSel = S.trainPlanDay && dayOptions.some((o) => o.value === S.trainPlanDay) ? S.trainPlanDay : "";
  // Ein Hauptknopf (1.185.0, wie PC 1.0.254): der Trainingstag, den auch die Overview als nächsten zeigt
  const TS = D.todayStart;
  const startPlans = plans.map((p) => ({
    id: p.row.id,
    name: p.row.name,
    days: [...p.days]
      .sort((x, y) => (x.row.position ?? 0) - (y.row.position ?? 0))
      .map((d) => ({ id: d.row.id, name: d.row.name, exercises: d.exercises.map((e) => ({ exerciseName: db.exercises.get(e.exerciseId)?.name ?? "" })) })),
  }));
  const start = TS.todayStart(startPlans, O.nextPlanDay(db, plans, day0), day0, summaries);
  let startInfo = null;
  let startList = [];
  if (start && !a) {
    const RC = D.recoveryCockpit;
    const machines = machinesOf(S.catalog);
    const focus = focusIndex(S.catalog);
    const exList = O.exercisesOf(db);
    startList = TS.startMuscles(RC.plannedGroups(start.exerciseNames, exList, machines, focus), RC.muscleRecovery(O.setLog(db), exList, machines, summaries, Date.now(), focus, muscleRecoveryOptions(db, day0)));
    startInfo = TS.startMuscleText(startList);
  }
  // Muskelkater je Region (1.197.0, wie PC 1.0.264): Hinweis zur geplanten Einheit, ggf. Restday-Vorschlag
  let soreInfo = null;
  if (start && !a) {
    const SR = D.soreness;
    const logs = (db.recovery ?? []).map((r) => ({ date: r.date, readiness: r.readiness ?? null, sorenessRegions: SR.parseRegions(r.soreness_regions) }));
    const sore = SR.currentSoreness(logs, day0, P.addDays(day0, -1));
    if (sore) soreInfo = SR.sorenessStartText(SR.sorenessAdvice(sore.regions, sore.readiness), SR.plannedRegions(start.exerciseNames, O.exercisesOf(db), machinesOf(S.catalog), focusIndex(S.catalog)));
  }
  // HRV-Regel wie am PC: heute mehr als 20 % unter dem Mittel der 7 Vortage → leichter starten
  const hrvRule = D.hrvRuleToday(O.measurementsBetween(db, O.HRV_METRIC_ID, P.addDays(day0, -8), day0), day0);
  // Alkohol am Vorabend ab 20 g (1.266.0, wie PC 1.0.329); mit „Ich lebe alkoholfrei“ nie
  const alcoholFree = D.coreValues.isAlcoholFree(db.settings.get(D.coreValues.ALCOHOL_FREE_KEY) ?? null);
  const alcYesterday = alcoholFree ? 0 : (db.alcohol ?? []).filter((r) => r.date === P.addDays(day0, -1)).reduce((sum, r) => sum + Number(r.grams), 0);
  const alcChip =
    alcYesterday >= 20
      ? `<p class="start-card__alcohol"><span class="start-chip start-chip--alcohol" title="Alkohol am Vorabend hebt den Nachtpuls, senkt die HRV und verkürzt den REM-Schlaf – die Erholung kann eingeschränkt sein.">Gestern ${esc(D.formatNumber(alcYesterday, 0))} g Alkohol</span></p>`
      : "";
  // Powernap (1.359.0, wie PC 1.0.424): Nap endete vor weniger als 30 min → Schlafträgheit
  const inertia = napInertia(db, day0);
  const napNote = inertia
    ? `<p class="start-card__note start-card__nap" role="note">Nickerchen bis ${esc(inertia.endTime)} – gib dir noch ${inertia.left} min, bis die Schlafträgheit abklingt.</p>`
    : "";
  // Entwurf A (1.265.0, wie PC 1.0.328): Startkarte mit dem nächsten Training, Erholung als Chips,
  // Restday und Krankheit in der Karte; darunter vier Kacheln (Plan-Tag, Frei, Nachtragen, Cardio).
  const rest = todayStatus?.kind === "rest";
  const sick = todayStatus?.kind === "sick";
  // 1.358.0 (wie PC 1.0.421): Verschieben, Restday und Krankheit unter dem nächsten Training (1.379.0)
  const dayBar = `<div class="day-actions" role="group" aria-label="Heute">
      <span class="day-actions__label">Heute, ${esc(fmtDate(day0))}</span>
      <button class="btn day-actions__btn" data-act="train-move" title="Einheiten von heute auf einen späteren Tag verschieben – heute bleibt ein Trainingstag"><span class="day-actions__ic" aria-hidden="true">${ROW_ICONS.calendar}</span><span>Verschieben</span></button>
      <button class="btn day-actions__btn${rest ? " is-on" : ""}" data-act="train-day" data-arg="${rest ? "" : "rest"}" aria-pressed="${rest}" title="Heute kein Training – Regeneration; offene Einheiten rücken einen Tag weiter"><span class="day-actions__ic" aria-hidden="true">${ROW_ICONS.sleep}</span><span>Restday</span></button>
      <button class="btn day-actions__btn${sick ? " is-on" : ""}" data-act="train-day" data-arg="${sick ? "" : "sick"}" aria-pressed="${sick}" title="Heute kein Training wegen Krankheit; offene Einheiten rücken einen Tag weiter"><span class="day-actions__ic" aria-hidden="true">${ROW_ICONS.thermometer}</span><span>Krankheit</span></button>
    </div>`;
  // Alle geplanten Einheiten von heute: die nächste steht groß in der Karte, hier die übrigen
  let todayUnits = [];
  try {
    todayUnits = shiftState(day0).units;
  } catch {
    todayUnits = [];
  }
  // nur die eine Einheit, die die Startkarte zeigt, auslassen (gleicher Trainingstag mehrmals am Tag möglich)
  const shownKey = start && !a ? todayUnits.find((u) => !u.done && u.dayId === start.dayId)?.key : null;
  const otherUnits = todayUnits.filter((u) => u.key !== shownKey);
  const unitsHtml = otherUnits.length
    ? `<ul class="day-units" aria-label="Weitere Einheiten heute">${otherUnits
        .map(
          (u) => `<li class="day-unit${u.done ? " is-done" : ""}"><span class="day-unit__time">${esc(u.time ?? "–")}</span><span class="day-unit__title"><b>${esc(u.name)}</b><small>${esc(u.planName)}</small></span>${
            u.done
              ? `<span class="day-unit__done">erledigt</span>`
              : `<span class="day-unit__actions"><button class="btn sm" data-act="train-start-today" data-arg="${esc(u.dayId)}" ${blocked ? "disabled" : ""}>▶ Starten</button><button class="btn sm" data-act="train-backfill-plan" data-arg="${esc(u.dayId)}" ${blocked ? "disabled" : ""}>↺ Nachtragen</button></span>`
          }</li>`,
        )
        .join("")}</ul>`
    : "";
  const more = Boolean(S.trainMore);
  const tiles = `<div class="start-tiles">
      ${
        dayOptions.length
          ? `<button class="start-tile${more ? " is-on" : ""}" data-act="train-more" aria-expanded="${more}" ${blocked ? "disabled" : ""}>
         <span class="start-tile__name">📅 Anderer Plan-Tag</span><span class="start-tile__hint">aus deinen Plänen</span></button>`
          : ""
      }
      ${
        start || a
          ? `<button class="start-tile" data-act="start-free" ${blocked ? "disabled" : ""}>
        <span class="start-tile__name">▶ Freies Training</span><span class="start-tile__hint">ohne Plan starten</span></button>`
          : ""
      }
      <button class="start-tile" data-act="train-backfill" ${blocked ? "disabled" : ""}>
        <span class="start-tile__name">＋ Nachtragen</span><span class="start-tile__hint">frühere Einheit</span></button>
      <button class="start-tile" data-act="train-cardio-pick" ${blocked ? "disabled" : ""}>
        <span class="start-tile__name">〰 Cardio erfassen</span><span class="start-tile__hint">live oder nachtragen</span></button>
    </div>`;
  const chips = startList.length
    ? `<ul class="start-card__chips" aria-label="${esc(startInfo ?? "Erholung der Zielmuskeln")}">${startList
        .map(
          (m) =>
            `<li class="start-chip${m.ready ? " start-chip--ready" : ""}">${esc(m.ready ? `${m.label} fit` : m.soreBlocked ? `${m.label} Muskelkater` : `${m.label} ${D.formatNumber(m.load ?? 0, 1)} offen`)}</li>`,
        )
        .join("")}</ul>`
    : "";
  const normalBtn = start
    ? `<button class="btn start-card__second" data-act="train-start-today" data-arg="${esc(start.dayId)}">Normal</button>`
    : "";
  const hero = `<div class="start-hero start-card">
      ${
        a
          ? `<p class="start-card__eyebrow">${a.editOf ? "In Bearbeitung" : "Training läuft"}</p>
             <h3 class="start-card__title">${esc(a.title)}</h3>
             ${a.startTime && !a.editOf ? `<p class="start-card__sub">seit ${esc(a.startTime)} Uhr · ${a.exercises.length} ${a.exercises.length === 1 ? "Übung" : "Übungen"}</p>` : ""}
             <button class="btn primary block start-hero__main" data-go="workout">▶ ${a.editOf ? "Weiter bearbeiten" : "Training fortsetzen"}</button>`
          : start
            ? `<p class="start-card__eyebrow">${esc(start.lead)}</p>
               <h3 class="start-card__title">${esc(start.title)}</h3>
               <p class="start-card__plan">${esc(start.planName)}</p>
               <p class="start-card__sub">${esc(start.reason)}</p>
               ${alcChip}
               ${napNote}
               ${chips}
               ${soreInfo ? `<p class="start-card__note" role="note">${esc(soreInfo)}</p>` : ""}
               ${hrvRule ? `<p class="start-card__warn" role="status">${esc(D.hrvRuleText(hrvRule))}</p>` : ""}
               ${
                 hrvRule
                   ? `<button class="btn primary block start-hero__main" data-act="train-start-today" data-arg="${esc(start.dayId)}" data-light="1" title="Gewicht der Arbeitssätze −20 %, Wiederholungen wie im Plan">▶ Leicht starten (−20 %)</button>`
                   : `<button class="btn primary block start-hero__main" data-act="train-start-today" data-arg="${esc(start.dayId)}" title="${esc(`${start.planName} – ${start.dayName}`)}">▶ Training starten</button>`
               }`
            : `<p class="start-card__eyebrow">Kein Plan-Tag vorgeschlagen</p>
               <h3 class="start-card__title">Freies Training</h3>
               <p class="start-card__sub">Kein Plan hinterlegt – starte frei und wähle die Übungen beim Training.</p>
               ${alcChip}
               ${napNote}
               ${hrvRule ? `<p class="start-card__warn" role="status">${esc(D.hrvRuleText(hrvRule))}</p>` : ""}
               <button class="btn primary block start-hero__main" data-act="start-free">▶ Freies Training starten</button>`
      }
      <div class="start-card__row">
        ${hrvRule && !a ? normalBtn : ""}
        ${activeGymSelectHtml(blocked)}
      </div>
      ${
        !a && start
          ? `<button class="btn block start-hero__main start-card__backfill" data-act="train-backfill-plan" data-arg="${esc(start.dayId)}" ${blocked ? "disabled" : ""} title="${esc(`${start.planName} – ${start.dayName} als bereits gemachtes Training eintragen`)}">↺ Training nachtragen</button>`
          : ""
      }
    </div>`;
  // 1.379.0 (wie PC 1.0.473): das nächste Training ganz oben, Verschieben/Restday/Krankheit darunter
  const actions = `${hero}
    ${dayBar}
    ${unitsHtml}
    ${tiles}
    ${
      more && dayOptions.length
        ? `<div class="workouts-actions">
      <div class="pick-row"><div class="field"><label for="w-from-plan">Trainingstag aus Plan</label>
          <select id="w-from-plan" data-tchange="planDay" ${blocked ? "disabled" : ""}><option value="">wählen …</option>${dayOptions
            .map(
              (o) =>
                `<option value="${esc(o.value)}" ${o.value === planSel ? "selected" : ""}>${esc(o.label)}</option>`,
            )
            .join("")}</select></div>
          <button class="btn" data-act="train-start-day" ${!planSel || blocked ? "disabled" : ""}>▶ Starten</button></div>
    </div>`
        : ""
    }`;
  const banner = todayStatus
    ? `<div class="day-status-banner day-status-banner--${todayStatus.kind}" role="status"><span><strong>Heute: ${KIND_LABELS[todayStatus.kind]}</strong>${
        todayStatus.kind === "rest" ? ` – kein Training, Regeneration${streak > 1 ? ` · ${streak}. Restday in Folge` : ""}` : " – kein Training wegen Krankheit"
      }</span> <button class="linkbtn" data-act="train-day" data-arg="">Rückgängig</button></div>`
    : "";
  const activeBanner = a
    ? `<div class="active-banner" role="status"><span><strong>${a.editOf ? "Bearbeitung" : "Training läuft"}:</strong> ${esc(a.title)}${a.startTime && !a.editOf ? ` · seit ${esc(a.startTime)} Uhr` : ""} · ${a.exercises.length} ${a.exercises.length === 1 ? "Übung" : "Übungen"}</span>
        <button class="btn sm primary" data-go="workout">${a.editOf ? "Weiter bearbeiten" : "Fortsetzen"}</button></div>`
    : "";
  // Wochen Mo–So wie am PC (1.379.0, PC 1.0.473): jeder Tag ist da, jede Einheit ein Block in der Farbe ihrer Art
  const weeks = D.workoutWeeks.trainingWeeks(rows, day0);
  const shownWeeks = S.trainWeeks ?? FIRST_WEEKS;
  watchMoreWeeks();
  const list = `<div class="tw">${weeks
    .slice(0, shownWeeks)
    .map((w) => weekHtml(w, { partsOf, kindLabel, wearable: hasWearable(S.catalog) }))
    .join("")}
    <ul class="tw-legend" aria-label="Farben"><li><i class="tw-block--strength"></i> Kraft</li><li><i class="tw-block--cardio"></i> Cardio</li><li><i class="tw-block--mobility"></i> Mobilität</li></ul>
    ${weeks.length > shownWeeks ? `<div class="tw-more" data-more-weeks><button class="linkbtn" data-act="train-more-weeks">Ältere Wochen anzeigen</button></div>` : ""}</div>`;
  // Kalender als eigener Bereich unter den Einheiten (1.257.0, wie PC 1.0.321)
  return `<section class="card card--training" id="workouts-title">
      <div class="card__head"><h3>Trainingseinheiten</h3></div>
      ${actions}
      ${polarTrainingHtml()}
      ${banner}
      ${activeBanner}
      ${notice()}
      ${list}
    </section>
    ${weekOverviewHtml(summaries, statuses, cardio, D.recoverySessions.recoveryMobility(allSessions()))}
    <section class="card card--training" id="workouts-calendar">
      <div class="card__head"><h3>Kalender</h3></div>
      ${calendarHtml(summaries, statuses, blocked)}
    </section>
    ${moveDialogHtml()}${S.trainDialog ? `<section class="card dialog-card" role="alertdialog"><h3>${esc(S.trainDialog.title)}</h3><p class="small">${esc(S.trainDialog.message)}</p><button class="btn block" data-act="train-dialog-close">Verstanden</button></section>` : ""}`;
}

const MONTHS = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
const pad2 = (n) => String(n).padStart(2, "0");

/** Monatsraster ab Montag wie `domain/monthGrid.ts`. */
export function monthGrid(year, month) {
  const first = new Date(year, month - 1, 1);
  const lead = (first.getDay() + 6) % 7;
  const d = new Date(year, month - 1, 1 - lead);
  const weeks = [];
  do {
    const week = [];
    for (let i = 0; i < 7; i++) {
      week.push({ date: `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`, day: d.getDate(), inMonth: d.getMonth() === month - 1 });
      d.setDate(d.getDate() + 1);
    }
    weeks.push(week);
  } while (d.getMonth() === month - 1);
  return weeks;
}

/** Kalender der Einheiten: Monat, Tag antippen zeigt seine Einheiten darunter. */
function calendarHtml(summaries, statuses, blocked) {
  const S = X.S;
  const t = today();
  const ym = S.trainMonth ?? { year: Number(t.slice(0, 4)), month: Number(t.slice(5, 7)) };
  const byDate = new Map();
  for (const w of summaries) {
    if (!byDate.has(w.date)) byDate.set(w.date, []);
    byDate.get(w.date).push(w);
  }
  const statusOf = new Map(statuses.map((s) => [s.date, s]));
  const prefix = `${ym.year}-${pad2(ym.month)}`;
  const count = summaries.filter((w) => w.date.startsWith(prefix)).length;
  const sel = S.trainCalDay && S.trainCalDay.startsWith(prefix) ? S.trainCalDay : null;
  // Rubrik-Farben wie im Pläne-Kalender (1.116.0 wie PC 1.0.192): Ergometer = Cardio
  const db = buildDb();
  const kindOf = (w) => workoutKind(db, w);
  const cells = monthGrid(ym.year, ym.month)
    .flat()
    .map((c) => {
      const list = byDate.get(c.date) ?? [];
      const st = statusOf.get(c.date);
      const marks = list.length ? `<span class="tcal__dots">${list.map((w) => `<i class="pcal-dot is-done pcal--${kindOf(w)} ${w.status === "active" ? "is-active" : ""}"></i>`).join("")}</span>` : st ? `<span class="tcal__st">${st.kind === "rest" ? "🛏" : "🌡"}</span>` : "";
      return `<button type="button" class="tcal__day ${c.inMonth ? "" : "is-outside"} ${c.date === t ? "is-today" : ""} ${c.date < t ? "is-past" : ""} ${c.date === sel ? "is-selected" : ""} ${st && !list.length ? `is-${st.kind}` : ""}" data-act="train-cal-day" data-arg="${c.date}" aria-label="${fmtDate(c.date)}${list.length ? `: ${list.length} ${list.length === 1 ? "Einheit" : "Einheiten"}` : ""}"><span>${c.day}</span>${marks}</button>`;
    })
    .join("");
  let detail = "";
  if (sel) {
    const list = byDate.get(sel) ?? [];
    const st = statusOf.get(sel);
    detail = `<div class="tcal__detail"><b>${fmtDate(sel)}</b>${list
      .map((w) => `<button class="train-row tcal__entry pcal--${kindOf(w)}" data-act="train-open" data-arg="${esc(w.id)}"><span class="train-row__main"><strong>${esc(w.title)}</strong>${w.status === "active" ? ' <span class="status-pill status-pill--active">läuft</span>' : ""}<span class="muted small">${w.startTime ? `${esc(w.startTime)} Uhr · ` : ""}${w.exerciseCount} ${w.exerciseCount === 1 ? "Übung" : "Übungen"}${w.volumeKg > 0 ? ` · ${F(w.volumeKg)} kg` : ""}${w.durationMin !== null ? ` · ${w.durationMin} min` : ""}</span></span><span aria-hidden="true">›</span></button>`)
      .join("")}${st ? `<span class="day-pill day-pill--${st.kind}">${st.kind === "rest" ? "🛏 Restday" : "🌡 Krankheit"}</span>` : ""}${
      !list.length && !st ? `<span class="muted small">Keine Einheit an diesem Tag.</span>` : ""
    }${sel <= t ? `<button class="btn sm" data-act="train-backfill-on" data-arg="${sel}" ${blocked ? "disabled" : ""}>+ Einheit nachtragen</button>` : ""}</div>`;
  }
  return `<div class="tcal"><div class="tcal__head"><button class="btn sm ghost" data-act="train-cal-month" data-arg="-1" aria-label="Vorheriger Monat">‹</button><b>${MONTHS[ym.month - 1]} ${ym.year}</b><button class="btn sm ghost" data-act="train-cal-month" data-arg="1" aria-label="Nächster Monat">›</button><span class="muted small">${count} ${count === 1 ? "Einheit" : "Einheiten"}</span></div>
    <div class="tcal__grid">${["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"].map((d) => `<span class="tcal__wd">${d}</span>`).join("")}${cells}</div>
    <p class="muted small pcal-legend">${["strength", "cardio", "sport", "mobility"].map((k) => `<span><i class="pcal-dot is-done pcal--${k}"></i> ${esc(D.trainingKind.TRAINING_KIND_LABELS[k])}</span>`).join("")}<span><i class="pcal-rest"></i> Restday</span></p>${detail}</div>`;
}

/** Restday/Krankheit für einen Tag setzen oder entfernen, mit den Meldungen wie am PC. */
export async function applyDay(date, kind) {
  const S = X.S;
  CD.setDayStatus(S.catalog, S.checklists, date, kind || null, { uuid: X.uuid, now: new Date() });
  await X.store.set("checklists", S.checklists);
  const statuses = CD.dayStatusOf(S.catalog, S.checklists, "2000-01-01", "2099-12-31");
  const streak = restStreak(statuses, date);
  if (kind === "sick") S.trainDialog = { title: "Krankheitstag eingetragen", message: D.checkin.SICK_MESSAGE };
  else if (kind === "rest" && streak > D.checkin.REST_LIMIT) S.trainDialog = { title: `${streak}. Restday in Folge`, message: D.checkin.REST_MESSAGE };
  const isToday = date === today();
  const day = isToday ? "heute" : `den ${fmtDate(date)}`;
  const st = streak > 1 ? ` (${streak}. in Folge)` : "";
  setNotice(
    "ok",
    !kind ? `Angabe für ${day} entfernt.` : kind === "rest" ? (isToday ? `Heute ist Restday – Regeneration${st}.` : `${fmtDate(date)} als Restday eingetragen${st}.`) : `${isToday ? "Heute" : fmtDate(date)} als Krankheitstag eingetragen.`,
  );
}

/**
 * Richtwerte aus einer abgeschlossenen Einheit in ihren Trainingstag übernehmen wie
 * `plan::adopt_workout_mode`: je Übung in der Reihenfolge des Plans; Übungen ohne Gegenstück bleiben.
 * Mit `full` (1.343.0, wie PC 1.0.405, Entwurf A „Alles übernehmen“) wird der Trainingstag nach der
 * Einheit neu aufgebaut: Übungen und Reihenfolge wie in der Einheit, dazu Sätze, Einstellungen,
 * Pausen und Notizen; passende Planübungen behalten ihre ID. Andere Trainingstage bleiben unverändert.
 */
/** Werte auf eine Planübung eines anderen Tags übertragen (1.345.0, wie PC `plan::spread_values`). */
function spreadValues(pe, we) {
  const work = (we.sets ?? []).filter((s) => !s.isWarmup);
  let changed = false;
  if (work.length) {
    if (!(pe.sets ?? []).length) {
      const ws = work.map((s) => s.weightKg).filter((v) => v !== null && v !== undefined);
      const reps = work.map((s) => s.reps).filter((v) => v !== null && v !== undefined);
      const top = ws.length ? Math.max(...ws) : null;
      if (top !== null && pe.targetWeightKg !== top) {
        pe.targetWeightKg = top;
        changed = true;
      }
      if (reps.length && (pe.targetRepsMin !== Math.min(...reps) || pe.targetRepsMax !== Math.max(...reps))) {
        pe.targetRepsMin = Math.min(...reps);
        pe.targetRepsMax = Math.max(...reps);
        changed = true;
      }
    } else {
      let k = 0;
      pe.sets = pe.sets.map((ps) => {
        if (ps.isWarmup) return ps;
        const src = work[Math.min(k, work.length - 1)];
        k += 1;
        const next = { reps: src.reps ?? null, weightKg: src.weightKg ?? null, durationSeconds: src.durationSeconds ?? null, distanceM: src.distanceM ?? null };
        if (ps.reps === next.reps && ps.weightKg === next.weightKg && ps.durationSeconds === next.durationSeconds && ps.distanceM === next.distanceM) return ps;
        changed = true;
        return { ...ps, ...next };
      });
    }
  }
  const set = Object.fromEntries(Object.entries(we.settings ?? {}).filter(([, v]) => v !== null && v !== undefined && v !== ""));
  if (Object.keys(set).length) {
    const before = JSON.stringify(pe.settings ?? {});
    pe.settings = { ...Object.fromEntries(Object.keys(pe.settings ?? {}).map((k) => [k, null])), ...set };
    if (JSON.stringify(pe.settings) !== before) changed = true;
  }
  return changed;
}

/**
 * „Übertragen“ (1.345.0, wie PC 1.0.407 `adopt_workout_spread`): erst alles in den Trainingstag,
 * dann die Werte in alle anderen Tage aller Pläne mit derselben Übung.
 */
export function adoptWorkoutSpread(w) {
  const r = adoptWorkout(w, true);
  const S = X.S;
  const all = [...S.catalog.exercises, ...(S.localExercises ?? [])];
  let spreadDays = 0;
  const spreadPlans = [];
  for (const p of TR.plansOf(S.catalogRaw, S.train, all)) {
    let changed = false;
    for (const d of p.days) {
      if (d.id === w.planDayId) continue;
      let dayChanged = false;
      for (const pe of d.exercises) {
        const we = w.exercises.find((x) => x.exerciseId === pe.exerciseId);
        if (we && spreadValues(pe, we)) dayChanged = true;
      }
      if (dayChanged) {
        spreadDays += 1;
        changed = true;
      }
    }
    if (changed) {
      TR.savePlan(S.catalogRaw, S.train, p, { uuid: X.uuid, now: new Date(), exercises: all });
      spreadPlans.push(p.name);
    }
  }
  return { ...r, spreadDays, spreadPlans };
}

export function adoptWorkout(w, full = false) {
  const S = X.S;
  const raw = S.catalogRaw;
  const all = [...S.catalog.exercises, ...(S.localExercises ?? [])];
  const plans = TR.plansOf(raw, S.train, all);
  const exName = (id) => all.find((e) => e.id === id)?.name ?? "Übung";
  const setsOf = (we) =>
    (we.sets ?? []).slice(0, 50).map((s) => ({
      reps: s.reps ?? null,
      weightKg: s.weightKg ?? null,
      durationSeconds: s.durationSeconds ?? null,
      distanceM: s.distanceM ?? null,
      rpe: s.rpe ?? null,
      isWarmup: !!s.isWarmup,
      isUnilateral: !!s.isUnilateral,
      ...X.C.profileWeights(s.rp),
    }));
  const apply = (pe, we) => {
    pe.restSeconds = we.restSeconds ?? pe.restSeconds;
    pe.settings = { ...(pe.settings ?? {}), ...Object.fromEntries(Object.entries(we.settings ?? {}).map(([k, v]) => [k, v ?? null])) };
    const sets = setsOf(we);
    if (sets.length) {
      pe.sets = sets;
      pe.targetSets = sets.length;
      pe.targetRepsMin = null;
      pe.targetRepsMax = null;
      pe.targetWeightKg = null;
    }
  };
  for (const p of plans) {
    const day = p.days.find((d) => d.id === w.planDayId);
    if (!day) continue;
    const used = new Set();
    let updated = 0;
    const notInPlan = [];
    const added = [];
    const removed = [];
    const nextFor = (exerciseId) => day.exercises.findIndex((e, i) => !used.has(i) && e.exerciseId === exerciseId);
    if (full) {
      const out = [];
      for (const we of w.exercises) {
        const i = nextFor(we.exerciseId);
        let pe;
        if (i >= 0) {
          used.add(i);
          pe = { ...day.exercises[i] };
          updated += 1;
        } else {
          added.push(exName(we.exerciseId));
          pe = { id: null, exerciseId: we.exerciseId, targetSets: null, targetRepsMin: null, targetRepsMax: null, targetWeightKg: null, restSeconds: null, notes: null, settings: {}, sets: [] };
          // Übungen, die nur am Handy angelegt wurden, gehen mit dem Plan an den PC
          const local = (S.localExercises ?? []).find((e) => e.id === we.exerciseId);
          if (local) TR.addExerciseRow(raw, S.train, local);
        }
        apply(pe, we);
        if (we.notes) pe.notes = String(we.notes).slice(0, 500);
        out.push(pe);
      }
      day.exercises.forEach((e, i) => {
        if (!used.has(i)) removed.push(e.exerciseName ?? exName(e.exerciseId));
      });
      day.exercises = out;
    } else {
      for (const we of w.exercises) {
        const i = nextFor(we.exerciseId);
        if (i < 0) {
          notInPlan.push(exName(we.exerciseId));
          continue;
        }
        used.add(i);
        apply(day.exercises[i], we);
        updated += 1;
      }
    }
    if (updated > 0 || added.length || removed.length) {
      TR.savePlan(raw, S.train, { ...p, days: p.days.map((d) => ({ ...d, exercises: d.exercises.map((e) => ({ ...e })) })) }, { uuid: X.uuid, now: new Date(), exercises: all });
    }
    return { planName: p.name, dayName: day.name, updated, notInPlan, added, removed };
  }
  throw new Error("Der Trainingstag dieser Einheit ist nicht mehr im Plan.");
}

/** Name des Trainingstags einer Einheit (für die Frage beim Abschließen). */
export function planDayNameOf(dayId) {
  for (const p of X.S.catalog?.plans ?? []) {
    const d = (p.days ?? []).find((x) => (x.row?.id ?? x.id) === dayId);
    if (d) return d.row?.name ?? d.name ?? "";
  }
  return "";
}

// ------------------------------------------------------------------ NEAT (NeatTab.tsx)

export const HISTORY_DAYS = 14;

/** Zeit zum Verteilen seit dem Schlafende (1.212.0, wie PC 1.0.279 `AwakeTimeBar`). */
/**
 * Feldtext „Sitzstunden (ohne Arbeit)“ (1.359.6, wie PC 1.0.430): Entwurf, sonst der gespeicherte
 * Gesamtwert (Body & Longevity) minus Arbeit (Büro) des Tages.
 */
export function privateSittingText(date) {
  const draft = X.S.trainNeatDraft?.date === date ? X.S.trainNeatDraft : null;
  if (draft && draft.sitting !== undefined) return String(draft.sitting ?? "");
  const office = buildDb().neatByDate.get(date)?.office_min ?? 0;
  return D.sittingField.sittingToText(D.sittingField.privateSittingHours(sittingOf(date)?.value, office));
}

/** Sitzen außerhalb der Arbeit in Minuten (zählt zur verteilten Zeit, 1.359.6) */
function sittingMinFor(date) {
  const sit = D.sittingField.parseSitting(privateSittingText(date));
  return sit.ok && sit.value !== null ? Math.round(sit.value * 60) : 0;
}

function awakeBarHtml(db, date, entered) {
  const T = D.neatTime;
  const own = (db.sleep ?? []).map((n) => ({ date: n.date, bedTime: n.bed_time ?? n.bedTime ?? "", wakeTime: n.wake_time ?? n.wakeTime ?? "" }));
  const watch = wearableOf(X.S.catalog).sleep.map((n) => ({ sleepEnd: n.sleepEnd ?? null }));
  const d = new Date();
  const w = T.awakeWindow({ date, today: today(), nowMin: d.getHours() * 60 + d.getMinutes(), own, watch });
  if (!w) return `<p class="muted small">Zeit zum Verteilen: Für diesen Tag ist kein Schlafende bekannt – <button class="linkbtn small" data-act="menu-go" data-arg="sleep">Nacht unter Sleep erfassen</button> oder Uhrdaten vom PC übernehmen.</p>`;
  // 1.359.6 (wie PC 1.0.430): Sitzen außerhalb der Arbeit ist ein eigener Teil der verteilten Zeit
  const sit = sittingMinFor(date);
  const sh = T.awakeShare(entered + sit, w.availableMin);
  const move = Math.min(Math.max(0, Math.round(entered)), sh.available);
  const sitShown = Math.min(sh.entered, sh.available) - move;
  const pct = (m) => (sh.available > 0 ? Math.min(100, (m / sh.available) * 100) : sh.entered > 0 ? 100 : 0);
  const dur = (m) => esc(D.formatDuration(m));
  const status = sh.over > 0 ? `<span class="macro-goal__status is-over">${dur(sh.over)} mehr als Zeit seit dem Aufwachen</span>` : `<span class="macro-goal__status">noch ${dur(sh.free)} zu verteilen</span>`;
  return `<div class="neat-steps neat-awake"><div class="macro-goal__head"><span class="macro-goal__label">${dur(sh.entered)} eingetragen</span><span class="muted">von ${dur(sh.available)}</span>${status}</div>
    <div class="goal-bar" role="img" aria-label="${dur(sh.entered)} von ${dur(sh.available)} eingetragen, davon ${dur(sit)} Sitzen"><span class="goal-bar__fill ${sh.over > 0 ? "is-over" : "is-awake"}" style="width:${pct(move).toFixed(1)}%"></span>${sitShown > 0 ? `<span class="goal-bar__fill is-sitting" style="width:${pct(sitShown).toFixed(1)}%"></span>` : ""}</div>
    <p class="muted small">Zeit zum Verteilen ${esc(T.awakeWindowText(w))}.</p>${sit > 0 ? `<p class="muted small neat-split-legend"><span class="dot is-awake" aria-hidden="true"></span>Alltagsbewegung ${dur(Math.max(0, sh.entered - sit))} <span class="dot is-sitting" aria-hidden="true"></span>Sitzen (ohne Arbeit) ${dur(sit)}</p>` : ""}</div>`;
}

export function neatTab() {
  const S = X.S;
  const day0 = today();
  const date = S.trainNeatDate ?? day0;
  const db = buildDb();
  const row = db.neatByDate.get(date) ?? null;
  const goal = P.goalFor(db, date)?.steps ?? null;
  const step = P.stepEnergy(db, date);
  const errors = S.trainErrors ?? {};
  const v = (k) => (row ? row[k] : null);
  const draft = S.trainNeatDraft?.date === date ? S.trainNeatDraft : null;
  const val = (key, col) => (draft ? draft[key] ?? "" : v(col) ?? "");
  const stepsNow = Number.parseInt(String(val("steps", "steps")).replace(/\./g, ""), 10);
  const kcalNow = Number.isFinite(stepsNow) && step.weightKg !== null ? D.neat.stepKcal(stepsNow, step.weightKg) : null;
  const weightNote =
    step.weightKg === null
      ? "Noch kein Gewicht erfasst – ohne Gewicht keine Berechnung."
      : `${F(step.weightKg, 1)} kg × 0,00040 je Schritt · Gewicht ${step.weighedOnDate ? "vom selben Tag" : `vom ${fmtDate(step.weightDate ?? "")} (zuletzt eingetragen)`}`;
  const acts = neatActDrafts(date);
  const minutesNow =
    TR.MINUTE_FIELDS.reduce((a, [k, c]) => a + (Number.parseInt(val(k, c), 10) || 0), 0) + D.neatActivities.activityMinutes(acts) + recoveryMinutes(date);
  const askToWeigh = date === day0 && !step.weighedOnDate && !(S.trainWeighDismissed ?? []).includes(date);
  const history = [];
  for (let i = 0; i < HISTORY_DAYS; i++) {
    const d = P.addDays(day0, -i);
    const r = db.neatByDate.get(d);
    if (r) history.push(TR.neatDayOf(r));
  }
  let energy = null;
  try {
    energy = P.energyFor(db, date);
  } catch {
    energy = null;
  }
  const field = (id, label, key, col, extra = "") =>
    `<div class="field"><label for="neat-${id}">${esc(label)}</label><div class="input-unit"><input id="neat-${id}" type="text" inputmode="numeric" data-neat="${key}" value="${esc(val(key, col))}" ${extra}><span class="unit">${key === "steps" ? "Schritte" : "min"}</span></div>${fieldError(errors, key)}</div>`;
  return `<div class="date-nav"><button class="btn sm" data-act="train-neat-day" data-arg="-1" aria-label="Vorheriger Tag">‹</button>
      <input type="date" id="neat-date" value="${esc(date)}" max="${esc(day0)}" data-tchange="neatDate">
      <button class="btn sm" data-act="train-neat-day" data-arg="1" ${date >= day0 ? "disabled" : ""} aria-label="Nächster Tag">›</button></div>
    ${notice()}
    ${
      askToWeigh
        ? `<section class="card dialog-card" role="alertdialog"><h3>Bitte heute noch wiegen</h3><p class="small">Für den Kalorienverbrauch durch Schritte wird dein heutiges Gewicht genutzt. Du hast dich heute noch nicht gewogen – trage dein Gewicht unter Body &amp; Longevity ein, um möglichst genaue Werte zu erhalten.</p>
          <p class="muted small">${step.weightKg !== null && step.weightDate ? `Bis dahin wird dein zuletzt eingetragenes Gewicht verwendet: ${F(step.weightKg, 1)} kg vom ${fmtDate(step.weightDate)}.` : "Es ist noch kein Gewicht erfasst – ohne Gewicht kann der Kalorienverbrauch nicht berechnet werden."}</p>
          <div class="row-actions"><button class="btn sm primary" data-act="menu-go" data-arg="body">Gewicht erfassen</button><button class="btn sm" data-act="train-weigh-ok" data-arg="${esc(date)}">Verstanden</button></div></section>`
        : ""
    }
    <section class="card card--training" id="neat-title" ${autoAttrs("neat")}>
      <div class="wo-head"><h3>Alltagsbewegung am ${fmtDate(date)}</h3><span class="tag">Non-Exercise Activity (NEAT)</span></div>
      <p class="card__note">Jede Bewegung, die kein geplantes Training ist. Gehen in Schritten, alles andere in Minuten. Leere Felder gelten als nicht erfasst.</p>
      ${stepsConfirmHtml(date, row?.steps ?? null)}
      <fieldset class="fast-group"><legend>Gehen</legend>
        ${field("steps", "Schritte am Tag", "steps", "steps")}
        <p class="muted small">Gesamtzahl des Tages, z. B. vom Handy oder der Uhr</p>
        <div class="field"><label>Kalorienverbrauch/Schritte</label><div class="input-unit"><input id="neat-kcal" type="text" value="${kcalNow !== null ? F(kcalNow) : "–"}" disabled><span class="unit">kcal</span></div><p class="muted small">${esc(weightNote)}</p></div>
        ${step.weightKg !== null && !step.weighedOnDate ? `<p class="warn small">An diesem Tag ist kein Gewicht eingetragen. Für genaue Werte bitte unter Body &amp; Longevity wiegen – bis dahin gilt ${F(step.weightKg, 1)} kg vom ${fmtDate(step.weightDate ?? "")}.</p>` : ""}
        <div id="neat-goal">${neatGoalHtml(Number.isFinite(stepsNow) ? stepsNow : null, goal, energy, db)}</div>
        <div id="neat-awake">${awakeBarHtml(db, date, minutesNow)}</div>
      </fieldset>
      <fieldset class="fast-group"><legend>Weitere Alltagsbewegung (Minuten)</legend>
        ${TR.MINUTE_FIELDS.map(([k, c, label]) => field(k, label, k, c)).join("")}
        <div class="field"><label for="neat-sitting">Sitzstunden (ohne Arbeit)</label><div class="input-unit"><input id="neat-sitting" type="text" inputmode="decimal" data-neat="sitting" value="${esc(privateSittingText(date))}"><span class="unit">h</span></div>${fieldError(errors, "sitting")}<p class="muted small">${esc(D.sittingField.SITTING_HINT)}</p></div>
        <p class="sum-line" id="neat-sum">${sumLine(minutesNow, sittingMinFor(date))}</p>
      </fieldset>
      <fieldset class="fast-group"><legend>Tätigkeiten</legend>
        <p class="muted small card__note">Alles, was oben nicht vorkommt – so viele Einträge am Tag wie nötig. Aus der Liste wählen oder frei eintippen; JSP OS sucht den MET-Wert dazu. ${TR.neatPeriodKnown(X.S.catalogRaw) ? PERIOD_HINT : TR.NEAT_PERIOD_STALE}</p>
        ${neatActsHtml(acts, errors, neatActListed(date))}
        ${sessionRowsHtml(date)}
      </fieldset>
      <div class="field"><label for="neat-notes">Notizen (optional)</label><textarea id="neat-notes" rows="2" maxlength="1000" data-neat="notes">${esc(val("notes", "notes"))}</textarea>${fieldError(errors, "notes")}</div>
      ${autoSaveHtml("train-neat-save")}
      ${row ? `<div class="row-actions"><button class="btn danger" data-act="train-neat-delete">Eintrag löschen</button></div>` : ""}
    </section>
    ${stepsDayHtml(date)}
    ${
      energy
        ? `<section class="card card--training"><div class="wo-head"><h3>Energieverbrauch am ${fmtDate(date)}</h3><span class="tag">Grundumsatz, NEAT, Training und PAL</span></div>${energyHtml(energy)}</section>`
        : ""
    }
    <section class="card card--training"><h3>Letzte ${HISTORY_DAYS} Tage</h3>
      ${
        history.length
          ? `<ul class="train-list">${history
              .map((d) => {
                const p = D.neat.stepProgress(d.steps, P.goalFor(db, d.date)?.steps ?? null);
                const acts = D.neat.minuteRows(d).map((r) => r.label).join(", ");
                return `<li class="train-row ${d.date === date ? "is-selected" : ""}"><span class="train-row__date">${fmtDate(d.date)}</span>
                  <span class="train-row__main"><strong>${d.steps !== null ? `${F(d.steps)} Schritte` : "– Schritte"}</strong>${p.percent !== null && d.steps !== null ? ` <span class="muted small">${Math.round(p.percent)} % vom Ziel</span>` : ""}
                  <span class="muted small">${d.totalMin > 0 ? esc(D.formatDuration(d.totalMin)) : "–"}${acts ? ` · ${esc(acts)}` : ""}</span></span>
                  <button class="linkbtn" data-act="train-neat-pick" data-arg="${esc(d.date)}">Bearbeiten</button></li>`;
              })
              .join("")}</ul>`
          : `<div class="empty-state"><p><strong>Noch keine Alltagsbewegung erfasst</strong></p><p class="muted small">Trage oben deine Schritte und Minuten für heute ein.</p></div>`
      }
    </section>`;
}

/**
 * Schritte gegen das Ziel (1.292.0, wie PC 1.0.351): mit Cardio ohne echte Schritte der geteilte
 * Balken (echte Schritte + Äquivalent) und die Aufstellung zum Nachrechnen, sonst der bisherige Balken.
 */
function neatGoalHtml(steps, goal, energy, db) {
  const eq = SQ.equivOfEnergy(energy);
  if (eq.total <= 0) return stepGoalBar(steps, goal);
  const s = D.stepEquivalent.movementSummary(steps, goal, eq.total, SQ.goalModeOf(db));
  return `${SQ.splitBarHtml(s)}${SQ.equivListHtml(s, eq.items)}`;
}

/**
 * Entwürfe der Tätigkeiten des Tages: im Zustand bearbeitet, sonst aus den gespeicherten Zeilen.
 * Seit 1.255.0 (wie PC 1.0.317) steht nach den angelegten immer eine leere Zeile – das Feld
 * „neue Tätigkeit“ oben; leere Zeilen übergeht das Speichern.
 */
export function neatActDrafts(date) {
  const S = X.S;
  if (S.trainNeatActs?.date === date) return S.trainNeatActs.items;
  return [...D.neatActivities.activitiesToDrafts(TR.neatActivitiesOf(S.catalogRaw, S.train, date)), D.neatActivities.emptyActivityDraft()];
}

/** Anzahl der angelegten Tätigkeiten (zugeklappte Liste); die Zeile danach ist „neu“. */
export function neatActListed(date) {
  const S = X.S;
  if (S.trainNeatActs?.date === date && Number.isInteger(S.trainNeatActs.listed)) return S.trainNeatActs.listed;
  return TR.neatActivitiesOf(S.catalogRaw, S.train, date).length;
}

/** Hinweis unter den Tätigkeiten: wozu der Zeitraum dient (wie das ⓘ am PC) */
export const PERIOD_HINT = "Mit „von“ und „bis“ rechnet JSP OS die Minuten aus. Tätigkeiten mit Zeitraum stehen als Balken in den Zeitleisten (Overview → Tag im Überblick, Nutrition → Tagebuch → Mahlzeiten).";

const STEPS_HINT = "Zählt die Minuten für die Zeit zum Verteilen. Beim Verbrauch zählt nur, was über Gehen (MET 3,4) hinausgeht – den Rest decken die Schritte ab.";

function neatActFields(a, i, errors) {
  // Zeitraum erst mit PC-Daten ab 1.0.337 (Schema 109); ein Konto am Handy kann ihn immer erfassen
  const period = TR.neatPeriodKnown(X.S.catalogRaw);
  const off = period ? "" : ` disabled title="${esc(TR.NEAT_PERIOD_STALE)}"`;
  return `<div class="field"><label for="neat-act-${i}-label">Tätigkeit</label>
      <input id="neat-act-${i}-label" type="text" maxlength="80" list="neat-act-arten" placeholder="z. B. Staubsaugen, Spaziergang" data-nact="${i}" data-nfield="label" value="${esc(a.label)}">${fieldError(errors, `activity${i}`)}</div>
    <div class="neat-act__row">
      <div class="field"><label for="neat-act-${i}-start">von</label><input id="neat-act-${i}-start" type="time" data-nact="${i}" data-nfield="start" value="${esc(a.start ?? "")}"${off}></div>
      <div class="field"><label for="neat-act-${i}-end">bis</label><input id="neat-act-${i}-end" type="time" data-nact="${i}" data-nfield="end" value="${esc(a.end ?? "")}"${off}></div>
    </div>${period ? "" : `<p class="muted small">${esc(TR.NEAT_PERIOD_STALE)}</p>`}
    <div class="neat-act__row">
      <div class="field"><label for="neat-act-${i}-min">Minuten</label><div class="input-unit"><input id="neat-act-${i}-min" type="text" inputmode="numeric" data-nact="${i}" data-nfield="minutes" value="${esc(a.minutes)}"><span class="unit">min</span></div></div>
      <div class="field"><label for="neat-act-${i}-met">MET${a.metEstimated ? " (geschätzt)" : ""}</label><input id="neat-act-${i}-met" type="text" inputmode="decimal" data-nact="${i}" data-nfield="met" value="${esc(a.met)}"></div>
    </div>
    <label class="check-row" title="${STEPS_HINT}"><input type="checkbox" data-nact="${i}" data-nfield="inSteps" ${a.inSteps ? "checked" : ""}> schon in den Schritten enthalten</label>`;
}

/** Kurzfassung einer angelegten Tätigkeit (zugeklappte Zeile). */
export function neatActSummary(a) {
  const min = Number.parseInt(a.minutes, 10);
  const period = D.neatActivities.activityPeriod(a.start ?? "", Number.isFinite(min) ? min : null);
  const parts = [...(period ? [period] : []), a.minutes.trim() ? `${a.minutes.trim()} min` : "– min"];
  if (a.met.trim()) parts.push(`MET ${a.met.trim()}${a.metEstimated ? " (geschätzt)" : ""}`);
  if (a.inSteps) parts.push("in den Schritten");
  return parts.join(" · ");
}

/** Minuten der Recovery-Anwendungen eines Tages (belegen Zeit wie Tätigkeiten, 1.278.0) */
/**
 * Sitzstunden des Tages (1.356.0, wie PC 1.0.418): derselbe Körperwert wie „Sitzstunden“ unter Body &
 * Longevity – PC- und Handy-Werte zusammen, der neuere gilt. null ohne Wert.
 */
export function sittingOf(date) {
  const S = X.S;
  if (!S.body?.local || !S.catalog?.body) return null;
  const list = BD.allValues(S.catalog, S.body.local).get(D.sittingField.SITTING_HOURS_METRIC) ?? [];
  return list.find((v) => v.row.date === date)?.row ?? null;
}

/** „Zusammen: …“ mit Sitzen außerhalb der Arbeit (1.359.6, wie PC 1.0.430) */
function sumLine(moveMin, sitMin) {
  const all = moveMin + sitMin;
  if (all <= 0) return "";
  return `Zusammen: ${D.formatDuration(all)}${sitMin > 0 ? ` (davon Sitzen ohne Arbeit ${D.formatDuration(sitMin)})` : ""}`;
}

function recoveryMinutes(date) {
  return sessionsOn(date).reduce((a, x) => a + Math.round(x.durationSeconds / 60), 0);
}

/**
 * NEAT ↔ Recovery (1.278.0, wie PC 1.0.342): unter einer Tätigkeit mit Schlagwort das Angebot bzw. das
 * Recovery-Formular; `hidden` = Platz für die neue Zeile (wird beim Tippen eingeblendet).
 */
function recoveryOfferHtml(a, i, date) {
  const S = X.S;
  if (S.rsBridge && S.rsBridge.date === date && S.rsBridge.index === i) return bridgeFormHtml(S.rsBridge);
  const k = D.recoveryLink.recoveryKindForLabel(a.label ?? "");
  const covered = k && D.recoveryLink.coveredByRecovery({ date, label: a.label }, sessionsOn(date));
  return `<div class="neat-rs neat-rs--offer" data-nrs-slot="${i}"${k && !covered ? "" : " hidden"}><p class="small">Das ist eine Recovery-Anwendung – mit der Maske aus Recovery erfassen (Art, Temperatur, Gänge …). Sie zählt dann von dort.</p><button type="button" class="btn sm" data-act="nrs-open" data-arg="${i}">Als Recovery-Anwendung erfassen</button></div>`;
}

/** Oben die neue Tätigkeit, darunter die angelegten zugeklappt (Tippen klappt auf). */
export function neatActsHtml(acts, errors, listed = acts.length) {
  const date = X.S.trainNeatDate ?? today();
  const sessions = sessionsOn(date);
  const options = D.metActivities.MET_ACTIVITIES.map((a) => `<option value="${esc(a.label)}"></option>`).join("");
  const fresh = acts[listed] ?? D.neatActivities.emptyActivityDraft();
  const canAdd = fresh.label.trim() !== "" && fresh.minutes.trim() !== "";
  const open = new Set(X.S.trainNeatOpen ?? []);
  const list = acts.slice(0, listed);
  return (
    `<datalist id="neat-act-arten">${options}</datalist>` +
    `<div class="neat-act neat-act--new" id="neat-acts">${neatActFields(fresh, listed, errors)}${recoveryOfferHtml(fresh, listed, date)}
      <div class="row-actions"><button class="btn sm primary" data-act="train-act-add" ${canAdd ? "" : "disabled"}>＋ Tätigkeit hinzufügen</button></div></div>` +
    (list.length
      ? `<ul class="neat-acts">${list
          .map((a, i) => {
            const expanded = open.has(i) || Boolean(errors?.[`activity${i}`]);
            return `<li class="neat-act neat-act--row${expanded ? " is-open" : ""}">
          <div class="neat-act__head"><button type="button" class="neat-act__toggle" data-act="train-act-open" data-arg="${i}" aria-expanded="${expanded}"><span class="neat-act__text"><b>${esc(a.label.trim() || "Ohne Namen")}</b><span class="muted small">${esc(D.recoveryLink.coveredByRecovery({ date, label: a.label }, sessions) ? "steht in Recovery – zählt dort, hier nicht mehr" : neatActSummary(a))}</span></span><span class="neat-act__chev" aria-hidden="true">${expanded ? "▴" : "▾"}</span></button>
          <button type="button" class="btn sm ghost" data-act="train-act-del" data-arg="${i}" aria-label="${esc(a.label.trim() || "Tätigkeit")} entfernen">✕</button></div>
          ${expanded ? neatActFields(a, i, errors) : ""}${recoveryOfferHtml(a, i, date)}
        </li>`;
          })
          .join("")}</ul>`
      : "")
  );
}

export function updateNeatLive() {
  const S = X.S;
  const d = S.trainNeatDraft;
  const date = d.date;
  const db = buildDb();
  const step = P.stepEnergy(db, date);
  const steps = Number.parseInt(String(d.steps ?? "").replace(/\./g, ""), 10);
  const kcal = Number.isFinite(steps) && step.weightKg !== null ? D.neat.stepKcal(steps, step.weightKg) : null;
  const kEl = document.getElementById("neat-kcal");
  if (kEl) kEl.value = kcal !== null ? F(kcal) : "–";
  const g = document.getElementById("neat-goal");
  if (g) {
    let energy = null;
    try {
      energy = P.energyFor(db, date);
    } catch {
      energy = null;
    }
    g.innerHTML = neatGoalHtml(Number.isFinite(steps) ? steps : null, P.goalFor(db, date)?.steps ?? null, energy, db);
  }
  const min =
    TR.MINUTE_FIELDS.reduce((a, [k]) => a + (Number.parseInt(d[k] ?? "", 10) || 0), 0) +
    D.neatActivities.activityMinutes(neatActDrafts(date)) +
    recoveryMinutes(date);
  const sEl = document.getElementById("neat-sum");
  if (sEl) sEl.textContent = sumLine(min, sittingMinFor(date));
  const aEl = document.getElementById("neat-awake");
  if (aEl) aEl.innerHTML = awakeBarHtml(db, date, min);
}

export function neatDraftNow() {
  const S = X.S;
  const date = S.trainNeatDate ?? today();
  const d = { date };
  for (const el of document.querySelectorAll("[data-neat]")) d[el.dataset.neat] = el.value;
  return d;
}
