// Jumyō Stark Prinzip Mobil – Training → Auswertung (ReviewTab.tsx mit Körperkarte, „unter dem
// Zielvolumen“, Muskelgruppen, Hinweisen), Verlauf (ProgressTab.tsx) und Cardio (CardioTab.tsx)
// wie am PC (1.17.0). Rechnung: pcdomain.js (= src/domain der Desktop-App); Cardio-Einheiten wie
// `cardio_report::sessions`, Herzfrequenzzonen wie `heart::get`.

import * as D from "./pcdomain.js";
import * as P from "./pcdb.js";
import * as O from "./pcoverview.js";
import * as TR from "./trainingdata.js";
import { buildDb, today } from "./diary.js";
import { barTrendSvg, COLOR, esc, trendSvg } from "./pcview.js";
import { focusIndex, heatmapHtml, machinesOf } from "./overview.js";
import * as CD from "./checklistdata.js";
import { arrangeCards, setLayoutEditing } from "./layoutedit.js";
import * as MI from "./machineimages.js";
import * as CM from "./cardiomap.js";
import { createCoach, lastWorkoutHtml } from "./lastworkout.js";

/** „Kommentar erstellen“ in „Letztes Training“ (1.289.0) */
export function lastWorkoutCoach(workoutId) {
  const S = X.S;
  const db = buildDb();
  createCoach(S, db, O.setLog(db), exerciseModels(db, S.catalog), machinesOf(S.catalog), focusIndex(S.catalog), workoutId);
  X.rerender();
}

/** Anordnung der Auswertung wie am PC (`ui.training_review_layout`, 1.65.0) */
export const REVIEW_LAYOUT_KEY = "ui.training_review_layout";

let X = null;

export function initTrainingStats(ctx) {
  X = ctx;
}

const F = (v, d = 0) => D.formatNumber(v, d);
/** Angaben mit „ · “ verbinden; fehlende fallen weg statt als „–“ stehen zu bleiben */
const joined = (parts) => parts.filter(Boolean).join(" · ");
const fmtDate = (d) => D.formatDate(d);
const C = () => D.trainingCalc;

function seg(items, current, act) {
  return `<div class="segmented" role="radiogroup">${items
    .map(([v, l]) => `<button type="button" role="radio" aria-checked="${v === current}" class="${v === current ? "is-active" : ""}" data-act="${act}" data-arg="${esc(v)}">${esc(l)}</button>`)
    .join("")}</div>`;
}

const metricBox = (label, value, unit = "") =>
  `<div class="metric"><span class="metric__value">${esc(value)}${unit ? `<span class="metric__unit">${esc(unit)}</span>` : ""}</span><span class="metric__label">${esc(label)}</span></div>`;

/** Übungen in der Form der Desktop-App (alles, was Auswertung und Datenbank brauchen). */
export function exerciseModels(db, catalog) {
  const usage = catalog?.usage ?? {};
  return [...db.exercises.values()].map((e) => {
    let profiles = [];
    try {
      profiles = e.resistance_profiles ? JSON.parse(e.resistance_profiles) : [];
    } catch {
      profiles = [];
    }
    return {
      id: e.id,
      name: e.name,
      category: e.category ?? "strength",
      muscleGroup: e.muscle_group ?? null,
      equipment: e.equipment ?? null,
      notes: e.notes ?? null,
      discipline: e.discipline ?? null,
      archived: Boolean(e.archived),
      machineId: e.machine_id ?? null,
      sportId: e.sport_id ?? null,
      resistanceProfiles: Array.isArray(profiles) ? profiles : [],
      cardioKind: e.cardio_kind ?? null,
      cardioKindEffective: P.effectiveKind(e.category ?? "strength", e.cardio_kind ?? null, e.name ?? "", e.equipment ?? null, e.sport_id ? db.sports.get(e.sport_id)?.category ?? null : null),
      usageCount: usage[e.id] ?? 0,
    };
  });
}

function coverageHtml(items, meta, note) {
  const missing = items.filter((i) => !i.ok).length;
  return `<section class="card card--training insights-coverage"><div class="wo-head"><h3>Welche Daten die Auswertung verbessern</h3><span class="tag">${esc(meta)}</span></div>
    <p class="muted small">${missing === 0 ? "Für alle Auswertungen auf dieser Seite liegen genug Einträge vor." : `${missing} ${missing === 1 ? "Angabe" : "Angaben"} würden weitere oder genauere Auswertungen und Hinweise ermöglichen – je regelmäßiger erfasst, desto aussagekräftiger.`}</p>
    <ul class="plain-list coverage-list">${items
      .map(
        (i) => `<li class="${i.ok ? "is-ok" : ""}"><span class="coverage-list__icon" aria-label="${i.ok ? "ausreichend" : "mehr erfassen"}">${i.ok ? "✓" : "+"}</span>
          <div><strong>${esc(i.label)}</strong> <span class="muted small">· ${esc(i.status)}</span>${i.ok ? "" : `<p class="coverage-list__benefit small">${esc(i.benefit)}</p>`}</div></li>`,
      )
      .join("")}</ul>
    <p class="muted small">${esc(note)}</p></section>`;
}

// ------------------------------------------------------------------ Auswertung (ReviewTab.tsx)

function change(percent) {
  if (percent === null || percent === undefined) return "";
  const cls = percent > 0 ? "review-change is-up" : percent < 0 ? "review-change is-down" : "review-change";
  return `<span class="${cls}">${esc(D.formatSigned(percent, 0))} %</span>`;
}

/**
 * Körperkarte der geöffneten Einheit (1.71.0, wie PC 1.0.161 `WorkoutBodyMap.tsx`): unter
 * „Übung oder Maschine hinzufügen“. Laufendes Training = abgehakte Sätze, Bearbeiten/Nachtragen =
 * alle Sätze mit Werten (`muscleMapForOpenWorkout`). Farbe = Anteil am meistbelasteten Muskel.
 */
/** Färbung der Einheitskarte (1.97.0, wie PC 1.0.174): Standard, Individuell oder Relativ, je Gerät gemerkt. */
const WO_MODE_KEY = "lifespan.workoutMap.mode";
function woMode() {
  try {
    const v = localStorage.getItem(WO_MODE_KEY);
    if (v === "standard" || v === "individual" || v === "relative") return v;
  } catch {
    // ohne Speicher gilt Standard
  }
  return "standard";
}

export function workoutBodyMapHtml(w, exerciseRows, { finished = false } = {}) {
  const S = X.S;
  // angetippter Muskel gilt nur für diese Einheit (1.73.0)
  const mapKey = w.id ?? w.startedAt ?? "";
  if (S.woMuscleFor !== mapKey) {
    S.woMuscleFor = mapKey;
    S.woMuscle = null;
  }
  const exercises = exerciseRows.map((e) => ({ id: e.id, name: e.name, category: e.category ?? "strength", muscleGroup: e.muscle_group ?? null, machineId: e.machine_id ?? null }));
  const sets = w.exercises.flatMap((we) =>
    we.sets.map((s) => ({
      exerciseId: we.exerciseId,
      reps: s.reps ?? null,
      weightKg: s.weightKg ?? null,
      durationSeconds: Number.isFinite(s.durationSeconds) ? s.durationSeconds : null,
      isWarmup: Boolean(s.isWarmup),
      isFailure: Boolean(s.isFailure),
      isDone: Boolean(s.isDone),
      gripWidth: we.settings?.gripWidth || null,
      gripPosition: we.settings?.gripPosition || null,
    })),
  );
  // abgeschlossene Einheit (1.73.0, Detailansicht) wie Bearbeiten: alle Sätze mit Werten
  const running = !finished && !w.backfill && !w.editOf;
  const map = D.muscleMapAll.muscleMapForOpenWorkout(sets, running, exercises, machinesOf(S.catalog), focusIndex(S.catalog));
  // Mobility (1.303.0): gleiche Verteilung, eigene Ansicht der Karte
  const mobilityMap = D.muscleMapAll.muscleMapForOpenWorkout(sets, running, exercises, machinesOf(S.catalog), focusIndex(S.catalog), "mobility");
  // Cardio dieser Einheit als Satz-Äquivalente (1.86.0, wie PC `draftCardioSets`): laufend = abgehakte Blöcke
  const rowById = new Map(exerciseRows.map((e) => [e.id, e]));
  // Datenbank nur bauen, wenn die Einheit Cardio enthält (Rendern während des Trainings bleibt schnell)
  const hasCardio = w.exercises.some((we) => rowById.get(we.exerciseId)?.category === "cardio");
  const db = hasCardio ? buildDb() : null;
  const cardioSets = w.exercises.flatMap((we) => {
    const ex = rowById.get(we.exerciseId);
    if ((ex?.category ?? "strength") !== "cardio") return [];
    const sportCategory = ex.sport_id ? (db?.sports?.get?.(ex.sport_id)?.category ?? null) : null;
    const kind = P.effectiveKind("cardio", ex.cardio_kind ?? null, ex.name ?? "", ex.equipment ?? null, sportCategory);
    return we.sets
      .filter((s) => (running ? s.isDone : true))
      .map((s) => ({
        workoutId: "open",
        exerciseId: we.exerciseId,
        exerciseCategory: "cardio",
        isWarmup: Boolean(s.isWarmup),
        durationSeconds: Number.isFinite(s.durationSeconds) ? s.durationSeconds : null,
        rpe: s.rpe ?? null,
        hrAvg: s.hrAvg ?? null,
        cardioKind: kind,
        machineId: we.machineId ?? null,
      }));
  });
  const cardio = CM.withCardio(db, cardioSets, map.sets, () => true, today(), mobilityMap.sets);
  const values = cardio.values;
  const mode = woMode();
  const MM = D.muscleMapAll;
  const targets = mode === "individual" ? D.parseMuscleMapSettings((db ?? buildDb()).settings.get(D.MUSCLE_MAP_SETTINGS_KEY) ?? null).targets : undefined;
  const levels = MM.sessionLevels ? MM.sessionLevels(values, mode, targets) : D.muscleLevels(values, "relative");
  const legend = MM.sessionLegendLabels ? MM.sessionLegendLabels(mode) : D.legendLabels("relative");
  const modeSwitch = `<div class="segmented" role="radiogroup" aria-label="Darstellung">${Object.entries(D.SCALE_MODE_LABELS)
    .map(([v, l]) => `<button type="button" role="radio" aria-checked="${v === mode}" class="${v === mode ? "is-active" : ""}" data-act="wo-mode" data-arg="${v}">${esc(l)}</button>`)
    .join("")}</div>`;
  const modeText =
    mode === "relative"
      ? "Relativ: Farbe = Anteil am meistbelasteten Muskel dieser Einheit."
      : mode === "individual"
        ? "Individuell: Stufen nach deinen Zielwerten je Muskel, für eine Einheit die Hälfte des Wochenwerts."
        : "Standard: eine Skala für alle Muskeln, für eine Einheit die Hälfte der Wochenskala (etwa zwei Einheiten je Muskel und Woche).";
  const describe = (m) => {
    const level = levels[m];
    const vol = map.volumeKg[m] > 0 ? ` · ${C().formatVolume(map.volumeKg[m])}` : "";
    return `${D.MUSCLE_LABELS[m]} · ${F(values[m], 1)} ${values[m] === 1 ? "Satz" : "Sätze"}${CM.cardioPart(cardio, m)}${vol}${level > 0 ? ` · ${D.LEVEL_NAMES[level - 1]}` : ""}`;
  };
  const sexRaw = S.catalog?.pc?.profile?.[0]?.sex;
  const sex = sexRaw === "female" || sexRaw === "male" ? sexRaw : "male";
  const n = map.totalSets;
  return `<section class="card card--training wo-bodymap"><div class="wo-head"><h3>Muskel-Körperkarte dieser Einheit</h3><span class="tag">${n} ${n === 1 ? "Arbeitssatz" : "Arbeitssätze"}${running ? " abgehakt" : ""}</span></div>
    <div class="muscle-map__tools">${modeSwitch}${CM.bodyMapModeSelectHtml(cardio.mode)}</div>
    ${!cardio.map.hasData ? `<p class="muted small">${esc(D.bodyMapMode.emptyText(cardio.mode))}${running ? " Die Karte füllt sich mit jedem abgehakten Satz." : ""}</p>` : ""}
    ${heatmapHtml({ levels, describe, sex, active: S.woMuscle ?? null, act: "wo-muscle", legend, cardioShare: cardio.share })}
    ${cardio.on ? CM.cardioSummaryHtml(cardio.load, cardio.settings) : ""}
    <p class="muted small card-info">${modeText} ${esc(D.bodyMapMode.modeNote(cardio.mode))} Hauptmuskel = 1 Satz, die übrigen anteilig nach Muskelfokus. ${running ? "Während des Trainings zählen die abgehakten Sätze." : "Gezählt werden alle Sätze mit Werten."}${
      map.setsWithoutMuscle > 0 ? ` ${map.setsWithoutMuscle} ${map.setsWithoutMuscle === 1 ? "Satz" : "Sätze"} ohne zuordenbare Muskelgruppe.` : ""
    }</p></section>`;
}

export function viewReviewTab() {
  const S = X.S;
  const db = buildDb();
  const summaries = db.workouts.map((w) => O.workoutSummary(db, w));
  const statuses = CD.dayStatusOf(S.catalog, S.checklists, "2000-01-01", "2099-12-31");
  const common = [
    { id: "year", node: yearReviewHtml(summaries, statuses) },
    { id: "weekly", node: weeklyVolumeHtml(summaries) },
  ];
  // „Was wirkt bei dir“ (1.331.0, wie PC 1.0.393)
  const addWhatWorks = (log) => common.push({ id: "mobility", node: whatWorksHtml(log) });
  const shell = (cards) => {
    const arranged = arrangeCards(db, REVIEW_LAYOUT_KEY, cards.filter((c) => c.node), { emptyLast: false });
    // „Auswertung anpassen“ steht seit 1.74.0 in der Zeile des Umschalters (training.js)
    return arranged.map((c) => c.node).join("");
  };
  const log = O.setLog(db);
  addWhatWorks(log);
  const exercises = exerciseModels(db, S.catalog);
  const machines = machinesOf(S.catalog);
  const focus = focusIndex(S.catalog);
  // Auswertung des letzten Trainings ganz oben (1.289.0, wie PC 1.0.349)
  try {
    let cardio = null;
    try {
      cardio = cardioSessionsFull(db);
    } catch {
      cardio = null;
    }
    common.unshift({ id: "last", node: lastWorkoutHtml(S, db, log, exercises, machines, focus, X.rerender, { cardio, heartOn: (d) => heartOn(db, d) }) });
  } catch (e) {
    console.warn("Letztes Training:", e);
  }
  const r = D.trainingReview.trainingReview(log, exercises, D.trainingReview.REVIEW_SESSIONS);
  if (r.sessions.length === 0) {
    return shell([
      ...common,
      { id: "sessions", node: `<section class="card card--training"><h3>Letzte Einheiten</h3><div class="empty-state"><p><strong>Noch keine abgeschlossene Einheit</strong></p><p class="muted small">Sobald du Einheiten abschließt, siehst du hier die Auswertung der letzten sieben.</p></div></section>` },
    ]);
  }
  const n = r.sessions.length;
  const ids = r.sessions.map((s) => s.workoutId);
  const totalChange = r.previousVolumeKg !== null && r.previousVolumeKg > 0 ? Math.round(((r.totalVolumeKg - r.previousVolumeKg) / r.previousVolumeKg) * 100) : null;
  const rawLabels = D.trainingGroupLabels.reviewGroupLabels(
    r.groups.map((g) => g.group),
    log,
    exercises,
    machines,
    ids,
    focus,
  );
  // Gleicher Muskelteil aus verschiedenen Datenbank-Texten = eine Zeile (1.52.0, wie PC 1.0.148)
  const merged = D.trainingGroupLabels.mergeLabeledGroups
    ? D.trainingGroupLabels.mergeLabeledGroups(r.groups, rawLabels)
    : { groups: r.groups, labels: rawLabels };
  const groups = merged.groups;
  const labels = merged.labels;
  const labelOf = (g) => labels.get(g)?.label ?? g;
  const maxGroup = Math.max(1, ...groups.map((g) => g.volumeKg));
  const maxCell = Math.max(1, ...groups.flatMap((g) => g.perSession));
  const fv = (v) => C().formatVolume(v);

  // Körperkarte
  const metric = S.trainReviewMetric ?? "volume";
  const map = D.muscleMapAll.muscleMapForWorkouts(log, exercises, machines, ids, focus);
  // Cardio nur bei „Arbeitssätze“ (Satz-Äquivalente der gleichen Einheiten, 1.85.0 wie PC 1.0.172)
  const idSet = new Set(ids);
  const mobilityMap = D.muscleMapAll.muscleMapForWorkouts(log, exercises, machines, ids, focus, "mobility");
  // Ansicht der Karte (1.303.0): Kraft | Cardio | Mobility | Kraft + Cardio | Gesamt – bei „Arbeitssätze“
  const cardio = metric === "sets" ? CM.withCardio(db, log, map.sets, (s) => idSet.has(s.workoutId), today(), mobilityMap.sets) : { on: false, values: map.sets, share: null, load: null, settings: null, map: null };
  const values = metric === "volume" ? map.volumeKg : cardio.values;
  const levels = D.muscleLevels(values, "relative");
  const describe = (m) => {
    const level = levels[m];
    const value = metric === "volume" ? fv(map.volumeKg[m]) : `${F(values[m], 1)} ${values[m] === 1 ? "Satz" : "Sätze"}${CM.cardioPart(cardio, m)}`;
    return `${D.MUSCLE_LABELS[m]} · ${value}${level > 0 ? ` · ${D.LEVEL_NAMES[level - 1]}` : ""}`;
  };
  const sexRaw = db.profile?.sex;
  const sex = sexRaw === "female" || sexRaw === "male" ? sexRaw : null;

  // Unter dem Zielvolumen
  const mapSettings = D.parseMuscleMapSettings(db.settings.get(D.MUSCLE_MAP_SETTINGS_KEY) ?? null);
  // Cardio zählt hier nur mit, wenn es am PC auf die Wochenziele angerechnet wird (1.86.0, wie PC 1.0.172)
  const cardioSet = CM.cardioAvailable() ? CM.cardioSettings(db) : null;
  const cardioCtx = cardioSet?.countInTargets ? CM.cardioContext(db, today()) : null;
  const under = D.trainingProgress.underTargetMuscles(
    log,
    exercises,
    machines,
    mapSettings.targets,
    today(),
    focus,
    D.trainingProgress.UNDER_TARGET_WEEKS,
    cardioCtx ? (wk) => D.cardioMuscles.cardioMuscleLoad(log, cardioCtx, (s) => s.date >= wk.from && s.date <= wk.to).sets : undefined,
  );
  const first = under.weeks[0];
  const last = under.weeks.at(-1);
  const range = first && last ? `${fmtDate(first.from)} – ${fmtDate(last.to)}` : "";
  const W = D.trainingProgress.UNDER_TARGET_WEEKS;

  const ungrouped = D.trainingCoverage.exercisesWithoutGroup(log, exercises, ids);
  const coverage = D.trainingCoverage.trainingCoverage(r, map, ungrouped);

  return shell([
    ...common,
    { id: "sessions", node: `<section class="card card--training"><div class="wo-head"><h3>Letzte ${n} ${n === 1 ? "Einheit" : "Einheiten"}</h3><span class="tag">${fmtDate(r.sessions[0]?.date ?? "")} – ${fmtDate(r.sessions.at(-1)?.date ?? "")}</span></div>
      <div class="metric-row">${metricBox("Gesamtvolumen", F(r.totalVolumeKg), "kg")}${metricBox("Arbeitssätze", F(r.totalSets))}${metricBox("Ø Volumen je Einheit", F(r.totalVolumeKg / n), "kg")}${metricBox("Muskelgruppen", F(groups.length))}</div>
      ${r.previousCount > 0 ? `<p class="muted small">Gegenüber den ${r.previousCount} Einheiten davor (${esc(fv(r.previousVolumeKg ?? 0))}): ${change(totalChange)}${totalChange === null ? "kein Vergleich möglich" : ""}</p>` : ""}
      <ul class="train-list">${[...r.sessions]
        .reverse()
        .map(
          (s) => `<li class="train-row"><span class="train-row__date">${fmtDate(s.date)}</span><span class="train-row__main"><strong>${esc(s.title)}</strong>
            <span class="muted small">${s.exercises} ${s.exercises === 1 ? "Übung" : "Übungen"} · ${s.workingSets} ${s.workingSets === 1 ? "Satz" : "Sätze"}${s.reps > 0 ? ` · ${F(s.reps)} Wdh.` : ""}${s.volumeKg > 0 ? ` · ${esc(fv(s.volumeKg))}` : ""}</span></span></li>`,
        )
        .join("")}</ul>
    </section>` },
    { id: "bodymap", node: `<section class="card card--training"><div class="wo-head"><h3>Muskel-Körperkarte</h3><span class="tag">letzte ${n} ${n === 1 ? "Einheit" : "Einheiten"}</span></div>
      <div class="muscle-map__tools">${seg([["volume", "Volumen"], ["sets", "Arbeitssätze"]], metric, "train-review-metric")}${
        metric === "sets" ? CM.bodyMapModeSelectHtml(cardio.mode) : ""
      }</div>
      ${metric === "sets" && cardio.map && !cardio.map.hasData ? `<p class="muted small">${esc(D.bodyMapMode.emptyText(cardio.mode))}</p>` : ""}
      ${heatmapHtml({ levels, describe, sex: sex ?? "male", active: S.trainMuscle ?? null, act: "train-muscle", legend: D.legendLabels("relative"), cardioShare: cardio.share })}
      ${cardio.on ? CM.cardioSummaryHtml(cardio.load, cardio.settings) : ""}
      <p class="muted small card-info">Farbe = Anteil am meisttrainierten Muskel (${metric === "volume" ? "Volumen" : "Arbeitssätze"}). Hauptmuskel = erste Muskelgruppe der Übung bzw. der Maschine, weitere zählen zur Hälfte. Maschinen mit Bewegungsprofil werden nach diesem Profil verteilt, Griffbreite/Fußstellung und Griffstellung verfeinern es.${
        map.setsWithoutMuscle > 0 ? ` ${map.setsWithoutMuscle} ${map.setsWithoutMuscle === 1 ? "Satz" : "Sätze"} ohne zuordenbare Muskelgruppe.` : ""
      }${map.unmapped.length > 0 ? ` Nicht zugeordnet: ${esc(map.unmapped.map((u) => u.term).join(", "))}.` : ""}${sex === null ? " Ohne Geschlecht im Profil wird das männliche Modell gezeigt – Profil am PC in Settings ergänzen." : ""}</p>
    </section>` },
    { id: "under", node: `<section class="card card--training"><div class="wo-head"><h3>Muskeln unter dem Zielvolumen</h3><span class="tag">letzte ${W} Wochen · ${esc(range)}</span></div>
      ${
        under.kind === "insufficient"
          ? `<p class="muted small">Für den Hinweis braucht es in jeder der letzten ${W} abgeschlossenen Wochen mindestens eine Einheit mit Kraftübungen (vorhanden: ${under.weeksWithTraining}).</p>`
          : under.below.length === 0 && under.untrained.length === 0
            ? `<p class="muted small">Jeder Muskel mit Zielwert lag in mindestens einer der Wochen im Zielbereich.</p>`
            : `${under.below.length ? `<ul class="plain-list insight-list">${under.below.map((m) => `<li><strong>${esc(m.group)} – ${esc(m.label)}:</strong> ${esc(D.trainingProgress.describeUnderTarget(m))}</li>`).join("")}</ul>` : ""}
               ${under.untrained.length ? `<p class="muted small">In diesen Wochen gar nicht trainiert: ${esc(under.untrained.map((m) => m.label).join(", "))}.</p>` : ""}`
      }
      <p class="muted small card-info">Gezählt werden gewichtete Arbeitssätze je Woche (Montag–Sonntag) wie in der Muskel-Körperkarte${cardioCtx ? ", dazu die Satz-Äquivalente aus Cardio" : ""}. Zielvolumen = Beginn der Stufe „Aufbau“ deiner Zielwerte je Muskel (Overview → Muskel-Körperkarte → Individuell; ohne eigene Werte die Ausgangswerte). Ein Muskel erscheint nur, wenn er in jeder der Wochen darunter lag. Das ist ein Hinweis, keine Bewertung.</p>
    </section>` },
    { id: "groups", node: `<section class="card card--training"><div class="wo-head"><h3>Trainingsvolumen je Muskelgruppe</h3><span class="tag">Kraftübungen, ohne Aufwärmsätze</span></div>
      ${
        groups.length === 0
          ? `<p class="muted small">In diesen Einheiten gab es keine Kraftübungen mit Sätzen.</p>`
          : `<ul class="review-bars" aria-label="Volumen je Muskelgruppe">${groups
              .map(
                (g) => `<li><div class="review-bars__head"><strong>${esc(labelOf(g.group))}</strong><span class="review-bars__value">${esc(fv(g.volumeKg))} · ${g.sharePercent} % ${change(g.changePercent)}</span></div>
                <span class="review-bars__track" role="img" aria-label="${esc(`${labelOf(g.group)}: ${fv(g.volumeKg)}, ${g.sharePercent} % des Volumens`)}"><span class="review-bars__fill" style="width:${(g.volumeKg / maxGroup) * 100}%;background:${COLOR.training}"></span></span>
                <span class="muted small">${g.workingSets} ${g.workingSets === 1 ? "Satz" : "Sätze"} · ${F(g.reps)} Wdh. · in ${g.sessions} von ${n} Einheiten${g.previousVolumeKg !== null ? ` · davor ${esc(fv(g.previousVolumeKg))}` : ""}${labels.get(g.group)?.detail ? ` · ${esc(labels.get(g.group).detail)}` : ""}</span>
                ${g.group === D.trainingVolume.NO_MUSCLE_GROUP ? ungroupedHtml(ungrouped, exercises, machines) : ""}</li>`,
              )
              .join("")}</ul>
            <h4>Volumen je Einheit</h4>
            <div class="table-scroll"><table class="data-table review-matrix"><thead><tr><th>Muskelgruppe</th>${r.sessions.map((s) => `<th class="num" title="${esc(s.title)}">${esc(D.formatDate(s.date).slice(0, 6))}</th>`).join("")}<th class="num">Summe</th></tr></thead>
              <tbody>${groups
                .map(
                  (g) => `<tr><td>${esc(labelOf(g.group))}</td>${g.perSession
                    .map((v) => `<td class="num review-matrix__cell" ${v > 0 ? `style="background:rgba(43,89,195,${(0.08 + (v / maxCell) * 0.32).toFixed(3)})"` : ""}>${v > 0 ? F(v) : "–"}</td>`)
                    .join("")}<td class="num"><strong>${F(g.volumeKg)}</strong></td></tr>`,
                )
                .join("")}</tbody></table></div>
            <p class="muted small card-info">Volumen = Wiederholungen × kg der Arbeitssätze (kg). Die Muskelgruppe stammt aus der Übungsdatenbank; Übungen ohne Angabe stehen unter „Ohne Muskelgruppe“ und lassen sich dort direkt zuweisen. Gehören mehrere Zeilen zur selben Körperregion, steht dort der Muskelteil mit dem meisten Volumen laut Fokusprofil (Master-Editor), sofern er mindestens die Hälfte ausmacht. Die Veränderung vergleicht mit den ${D.trainingReview.REVIEW_SESSIONS} Einheiten davor.</p>`
      }
    </section>` },
    { id: "coverage", node: coverageHtml(coverage, `letzte ${n} ${n === 1 ? "Einheit" : "Einheiten"}`, "Gezählt werden nur abgeschlossene Einheiten und Arbeitssätze. Die Hinweise bewerten das Training nicht.") },
  ]);
}

// ------------------------------------------------------------------ Was wirkt bei dir (WhatWorksCard.tsx, 1.331.0)

function whatWorksHtml(log) {
  const seen = new Set();
  const list = [];
  for (const s of log) {
    const key = `${s.workoutId}|${s.exerciseId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    list.push({ exerciseName: s.exerciseName, notes: s.exerciseNotes ?? null });
  }
  const rows = D.mobilityPrograms.whatWorks(list);
  const body = rows.length
    ? `<ul class="plain-list what-works">${rows
        .map((r) => `<li class="what-works__row"><span class="what-works__name">${esc(r.name)}</span><span class="what-works__bar" role="img" aria-label="${r.share} % besser"><span style="width:${r.share}%"></span></span><span class="what-works__count muted small">${r.share} % besser · ${r.better}/${r.same}/${r.worse} aus ${r.total}</span></li>`)
        .join("")}</ul>`
    : `<p class="muted">Noch keine Nachtests. Nach einer Mobilisation im Training kurz testen und „besser“, „gleich“ oder „schlechter“ antippen – hier siehst du dann, was bei dir am meisten bringt.</p>`;
  return `<section class="card card--training"><div class="wo-head"><h3>Was wirkt bei dir</h3>${rows.length ? `<span class="tag">${rows.length} Mobilisationen</span>` : ""}</div>${body}
    <p class="muted small card-info">Zahlen: besser / gleich / schlechter. Der Nachtest ist dein eigener Eindruck direkt nach der Übung – je öfter du testest, desto verlässlicher.</p></section>`;
}

// ------------------------------------------------------------------ Jahresübersicht (YearReviewCard.tsx, 1.65.0)

const MONTHS = () => D.yearReview.MONTH_LABELS;

function yearChange(review, field) {
  const p = review.change[field];
  if (p === null) return `<span class="year-change is-neutral" title="kein Vorjahreswert">kein Vorjahr</span>`;
  const tone = D.yearReview.changeTone(field, p);
  const arrow = p > 0 ? "↗" : p < 0 ? "↘" : "–";
  return `<span class="year-change is-${tone}" title="Veränderung gegenüber ${review.year - 1}">${arrow} ${p > 0 ? "+" : ""}${F(p)} % <span class="year-change__vs">vs. ${review.year - 1}</span></span>`;
}

const yearTile = (tone, iconChar, label, value, unit, changeHtml, big = false) =>
  `<div class="year-tile year-tile--${tone}${big ? " year-tile--big" : ""}"><span class="year-tile__icon" aria-hidden="true">${iconChar}</span>
    <div class="year-tile__body"><span class="year-tile__label">${esc(label)}</span><span class="year-tile__value">${esc(value)}${unit ? `<span class="year-tile__unit"> ${esc(unit)}</span>` : ""}</span>${changeHtml}</div></div>`;

function monthBarsSvg(values, year) {
  const max = Math.max(1, ...values);
  const raw = max / 4;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((f) => f * pow).find((v) => raw <= v) ?? 10 * pow;
  const top = Math.ceil(max / step) * step;
  const W = 360;
  const H = 200;
  // Platz für die längste Zahl der Achse (sonst wird „150.000“ links abgeschnitten)
  const left = Math.max(44, F(top).length * 6.6 + 10);
  const bottom = 22;
  const plotW = W - left - 4;
  const plotH = H - bottom - 8;
  const slot = plotW / 12;
  const y = (v) => 8 + plotH - (v / top) * plotH;
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
  return `<svg class="year-bars" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(`Trainingsvolumen je Monat ${year}: ${values.map((v, i) => `${MONTHS()[i]} ${F(v)} kg`).join(", ")}`)}">
    ${ticks.map((t) => `<line x1="${left}" x2="${W - 4}" y1="${y(t)}" y2="${y(t)}" class="year-bars__grid"/><text x="${left - 6}" y="${y(t) + 4}" text-anchor="end" class="year-bars__axis">${esc(F(t))}</text>`).join("")}
    ${values
      .map((v, i) => {
        const x = left + i * slot + slot * 0.16;
        const w = slot * 0.68;
        return `${v > 0 ? `<rect x="${x}" y="${y(v)}" width="${w}" height="${y(0) - y(v)}" rx="2" fill="${COLOR.training}"><title>${esc(`${MONTHS()[i]} ${year}: ${F(v)} kg`)}</title></rect>` : ""}<text x="${x + w / 2}" y="${H - 6}" text-anchor="middle" class="year-bars__axis">${esc(MONTHS()[i].slice(0, 3))}</text>`;
      })
      .join("")}
  </svg>`;
}

function daysRingSvg(review) {
  const segs = [
    ["training", "Training", review.trainingDays],
    ["rest", "Restday", review.restDays],
    ["sick", "Krankheit", review.sickDays],
    ["none", "Ohne Eintrag", review.untrackedDays],
    ["upcoming", "Noch offen", review.upcomingDays],
  ].filter(([, , v]) => v > 0);
  const total = review.daysInYear;
  const r = 70;
  const c = 2 * Math.PI * r;
  let offset = 0;
  const circles = segs
    .map(([k, label, v]) => {
      const len = (v / total) * c;
      const el = `<circle cx="90" cy="90" r="${r}" class="year-ring__seg is-${k}" stroke-dasharray="${len} ${c - len}" stroke-dashoffset="${-offset}" transform="rotate(-90 90 90)"><title>${esc(`${label}: ${v} Tage`)}</title></circle>`;
      offset += len;
      return el;
    })
    .join("");
  return `<div class="year-ring"><svg viewBox="0 0 180 180" class="year-ring__svg" role="img" aria-label="${esc(`Tage im Jahr ${review.year}: ${segs.map(([, l, v]) => `${l} ${v}`).join(", ")} von ${total}`)}">
      <circle cx="90" cy="90" r="${r}" class="year-ring__track"/>${circles}
      <text x="90" y="88" text-anchor="middle" class="year-ring__num">${total}</text><text x="90" y="110" text-anchor="middle" class="year-ring__label">Tage</text></svg>
    <ul class="year-ring__legend">${segs.map(([k, l, v]) => `<li><span class="year-ring__dot is-${k}" aria-hidden="true"></span><span>${esc(l)}<span class="year-ring__count">${F(v)} (${F((v / total) * 100)} %)</span></span></li>`).join("")}</ul></div>`;
}

function yearReviewHtml(summaries, statuses) {
  const S = X.S;
  const now = today();
  const years = D.yearReview.reviewYears(summaries, statuses, now);
  const year = years.includes(S.trainYear) ? S.trainYear : years[0];
  const rv = D.yearReview.yearReview(summaries, statuses, year, now);
  return `<section class="card card--training year-review">
    <div class="wo-head year-review__head"><h3>📅 Jahresübersicht ${year}</h3>
      <select class="year-review__select" data-schange="year" aria-label="Jahr wählen">${years.map((y) => `<option value="${y}" ${y === year ? "selected" : ""}>${y}</option>`).join("")}</select></div>
    <div class="year-tiles year-tiles--two">
      ${yearTile("training", "🏋️", "Trainingsvolumen gesamt", F(rv.volumeKg), "kg", yearChange(rv, "volumeKg"), true)}
      ${yearTile("time", "⏱", "Trainingszeit", D.yearReview.formatHoursMinutes(rv.minutes), "", yearChange(rv, "minutes"), true)}
    </div>
    <div class="year-tiles year-tiles--three">
      ${yearTile("training", "📆", "Einheiten", F(rv.sessions), "", yearChange(rv, "sessions"))}
      ${yearTile("rest", "🛏", "Restdays", F(rv.restDays), "", yearChange(rv, "restDays"))}
      ${yearTile("sick", "🌡", "Krankheitstage", F(rv.sickDays), "", yearChange(rv, "sickDays"))}
    </div>
    <div class="year-panel"><h4 class="year-panel__title">Trainingsvolumen pro Monat</h4>${monthBarsSvg(rv.monthlyVolumeKg, year)}</div>
    <div class="year-panel"><h4 class="year-panel__title">Tage im Jahr</h4>${daysRingSvg(rv)}</div>
    <p class="card__note">Nur abgeschlossene Einheiten. Volumen = Wiederholungen × kg der Arbeitssätze (ohne Aufwärmsätze). Trainingszeit = Summe der Dauer${
      rv.withoutDuration > 0 ? ` (${rv.withoutDuration} ${rv.withoutDuration === 1 ? "Einheit" : "Einheiten"} ohne Dauer zählen nicht mit)` : ""
    }. Restday und Krankheit zählen nur an Tagen ohne Einheit; „Ohne Eintrag“ sind vergangene Tage ohne Training, Restday oder Krankheit. ${
      rv.compareUntil ? `Vergleich mit dem gleichen Zeitraum ${rv.year - 1} (1. Januar bis ${fmtDate(rv.compareUntil)}).` : `Vergleich mit dem ganzen Jahr ${rv.year - 1}.`
    }</p>
  </section>`;
}

/** Trainingsvolumen je Woche (bis 1.64.0 unter Einheiten). */
function weeklyVolumeHtml(summaries) {
  const finished = summaries.filter((w) => w.status === "done");
  if (!finished.length) return "";
  const weeks = D.workoutDraft.weeklyTotals(finished, today(), 8);
  return `<section class="card card--training"><div class="wo-head"><h3 id="volume-title">Trainingsvolumen je Woche</h3><span class="tag">letzte 8 Wochen</span></div>
    ${barTrendSvg(weeks, { color: COLOR.training, format: (v) => `${F(v)} kg`, label: "Trainingsvolumen je Woche der letzten 8 Wochen" })}
    <p class="card__note">Volumen = Wiederholungen × Gewicht in kg aller Arbeitssätze abgeschlossener Einheiten (ohne Aufwärmsätze; Sätze ohne Zusatzgewicht zählen 0 kg). Die Beschriftung zeigt den Montag der Woche.</p></section>`;
}

function ungroupedHtml(ungrouped, exercises, machines) {
  if (!ungrouped.length) return "";
  const byId = new Map(exercises.map((e) => [e.id, e]));
  const machineById = new Map(machines.map((m) => [m.id, m]));
  const groups = [...new Set(exercises.flatMap((e) => (e.muscleGroup?.trim() ? [e.muscleGroup.trim()] : [])))].sort((a, b) => a.localeCompare(b, "de"));
  const values = X.S.trainUngrouped ?? {};
  return `<div class="ungrouped"><datalist id="ungrouped-groups">${groups.map((g) => `<option value="${esc(g)}"></option>`).join("")}</datalist>
    <p class="muted small">Diese Übungen haben in der Übungsdatenbank keine Muskelgruppe. Hier zuweisen – dann zählt ihr Volumen bei der Muskelgruppe:</p>
    <ul class="plain-list">${ungrouped
      .map((item) => {
        const e = byId.get(item.id);
        const m = e?.machineId ? machineById.get(e.machineId) : null;
        const suggestion = m ? m.muscleGroups.join(", ") : "";
        return `<li class="ungrouped__row"><span><strong>${esc(item.name)}</strong> <span class="muted small">${item.sets} ${item.sets === 1 ? "Satz" : "Sätze"}${m ? ` · Maschine „${esc(m.displayName ?? m.name ?? "")}“` : " · freie Übung"}</span></span>
          ${e ? `<span class="ungrouped__form"><input type="text" list="ungrouped-groups" placeholder="z. B. Brust, Trizeps" aria-label="Muskelgruppe für „${esc(item.name)}“" data-ungrouped="${esc(item.id)}" value="${esc(values[item.id] ?? suggestion)}"><button class="btn sm" data-act="train-ungrouped-save" data-arg="${esc(item.id)}">Zuweisen</button></span>` : ""}</li>`;
      })
      .join("")}</ul></div>`;
}

// ------------------------------------------------------------------ Verlauf (ProgressTab.tsx)

/**
 * Bild der Übung (1.65.0, wie ExerciseThumb am PC): eigenes Foto der Maschine, sonst (1.67.0) das Bild aus
 * dem Bilderpaket des Herstellers (`mimg`), bzw. eigenes Bild der Sportart.
 */
function exerciseImage(db, exercise) {
  if (exercise.machineId) {
    const m = (X.S.catalog?.machines ?? []).find((x) => x.id === exercise.machineId);
    const caption = [m?.manufacturer, m?.display_name ?? m?.name].filter(Boolean).join(" · ");
    if (m?.own_photo) return { src: m.own_photo, caption };
    if (MI.has(exercise.machineId)) return { mimg: exercise.machineId, caption };
  }
  if (exercise.sportId) {
    const sp = db.sports.get(exercise.sportId);
    if (sp?.image && sp.image !== "None") return { src: sp.image, caption: sp.name };
  }
  return null;
}

function exerciseThumbHtml(db, exercise) {
  const img = exerciseImage(db, exercise);
  if (!img) return "";
  const label = esc(`Bild von „${exercise.name}“ groß anzeigen`);
  if (img.mimg) return `<button class="exercise-thumb" data-act="mimg-show" data-arg="${esc(img.mimg)}" data-caption="${esc(img.caption)}" aria-label="${label}">${MI.thumb(img.mimg, "")}</button>`;
  return `<button class="exercise-thumb" data-act="train-prog-img" aria-label="${label}"><img src="${esc(img.src)}" alt=""></button>`;
}

const METRIC_LABEL = {
  weight: "Höchstes Gewicht je Einheit",
  e1rm: "Geschätztes 1RM je Einheit (Epley)",
  volume: "Volumen je Einheit",
  reps: "Wiederholungen je Einheit",
  distance: "Strecke je Einheit",
};

export function viewProgressTab() {
  const S = X.S;
  const db = buildDb();
  const log = O.setLog(db);
  const exercises = exerciseModels(db, S.catalog);
  const byExercise = new Map();
  for (const s of log) {
    if (!byExercise.has(s.exerciseId)) byExercise.set(s.exerciseId, []);
    byExercise.get(s.exerciseId).push(s);
  }
  const used = exercises.filter((e) => (byExercise.get(e.id) ?? []).some((s) => !s.isWarmup)).sort((a, b) => a.name.localeCompare(b.name, "de"));
  // Dieselbe Übung an mehreren Maschinen (1.192.0, PC Schema 88): Maschine nur bei gleichem Namen anzeigen
  const mName = new Map((S.catalog?.machines ?? []).map((m) => [m.id, m.display_name ?? m.name ?? null]));
  const hints = D.sameNameHints(used, (id) => mName.get(id));
  if (!used.length) {
    return `<section class="card card--training"><div class="empty-state"><p><strong>Noch kein Verlauf</strong></p><p class="muted small">Sobald du eine Einheit mit Arbeitssätzen abgeschlossen hast, siehst du hier den Verlauf und deine Bestleistungen je Übung.</p></div></section>`;
  }
  // Vorauswahl Leitübung (1.312.0, wie PC 1.0.374): meistgenutzte Grundübung
  const lead = D.goalSuggestions.leadExercise(log, today());
  const selected = used.find((e) => e.id === S.trainProgEx) ?? used.find((e) => e.id === lead?.id) ?? used[0];
  const elog = byExercise.get(selected.id) ?? [];
  const sessions = C().summarizeSessions(elog);
  const records = C().personalRecords(elog, selected.category);
  const isCardio = selected.category === "cardio";
  const hasWeight = sessions.some((s) => s.maxWeightKg !== null);
  const available = isCardio ? ["distance"] : hasWeight ? ["weight", "e1rm", "volume", "reps"] : ["reps"];
  const metric = available.includes(S.trainProgMetric) ? S.trainProgMetric : available[0];
  const e1rm = new Map(D.trainingVolume.e1rmBySession(elog).map((p) => [p.workoutId, p.value]));
  const best1RM = isCardio ? null : D.trainingVolume.bestE1RM(elog);
  const isolation = !isCardio && elog.length > 0 && !D.goalSuggestions.isCompound(elog[0]);
  const valueOf = (s) => ({ weight: s.maxWeightKg, e1rm: e1rm.get(s.workoutId) ?? null, volume: s.volumeKg, reps: s.totalReps, distance: s.totalDistanceM / 1000 })[metric];
  const chartData = sessions.map((s) => ({ date: s.date, value: valueOf(s) })).filter((p) => p.value !== null && p.value !== undefined);
  const overview = used.map((e) => {
    const entries = byExercise.get(e.id) ?? [];
    const recs = C().personalRecords(entries, e.category);
    const mainKind = e.category === "cardio" ? "longestDistance" : "heaviest";
    return { exercise: e, main: recs.find((r) => r.kind === mainKind) ?? recs[0], sessions: C().summarizeSessions(entries).length };
  });
  // Muskelgruppen der App wie Körperkarte (1.311.0, wie PC 1.0.373)
  const muscleWeeks = D.connTraining.appGroupWeeks({ today: today(), setLog: log, exercises, machines: machinesOf(S.catalog), focus: focusIndex(S.catalog) }, 4);
  const decimals = metric === "distance" ? 2 : metric === "reps" || metric === "volume" ? 0 : 1;
  return `<section class="card card--training" id="progress-title"><h3>Verlauf je Übung</h3>
      <div class="progress-pick"><div class="field"><label for="progress-exercise">Übung</label><select id="progress-exercise" data-schange="progEx">${used.map((e) => `<option value="${esc(e.id)}" ${e.id === selected.id ? "selected" : ""}>${esc(D.nameWithHint(e, hints))}</option>`).join("")}</select></div>${exerciseThumbHtml(db, selected)}</div>
      ${available.length > 1 ? `<div class="field"><label for="progress-metric">Anzeige</label><select id="progress-metric" data-schange="progMetric">${available.map((m) => `<option value="${m}" ${m === metric ? "selected" : ""}>${esc(METRIC_LABEL[m])}</option>`).join("")}</select></div>` : ""}
      ${chartData.length ? trendSvg(chartData, { color: COLOR.training, decimals, label: `Verlauf ${selected.name}: ${METRIC_LABEL[metric]}` }) : ""}
      <p class="muted small card__note">Nur Arbeitssätze abgeschlossener Einheiten. Volumen = Wiederholungen × kg; Sätze ohne Zusatzgewicht zählen 0 kg. Einzige Schätzung ist das 1RM (Epley: Gewicht × (1 + Wdh. ÷ 30), nur aus Sätzen mit 1–12 Wiederholungen).</p>
      <h4>🏆 Bestleistungen</h4>
      ${records.length ? `<dl class="record-list">${records.map((r) => `<div class="record-list__item"><dt>${esc(r.label)}</dt><dd><strong>${esc(r.display)}</strong><span class="muted small"> am ${fmtDate(r.date)}</span></dd></div>`).join("")}</dl>` : `<p class="muted small">Noch keine Messwerte.</p>`}
      ${best1RM && isolation ? `<p class="small muted">Isolationsübung bzw. Maschine ohne Grundmuster: Ein geschätztes 1RM sagt hier wenig aus – maßgeblich ist der beste Satz (Last × Wiederholungen) oben.</p>` : ""}
      ${best1RM && !isolation ? `<p class="small">Geschätztes 1RM (Epley): <strong>${esc(C().formatKg(best1RM.value))}</strong><span class="muted"> aus ${esc(C().formatKg(best1RM.weightKg))} × ${best1RM.reps} am ${fmtDate(best1RM.date)}</span></p>` : ""}
      <h4>Einheiten</h4>
      <ul class="train-list">${[...sessions]
        .reverse()
        .map(
          (s) => `<li class="train-row"><span class="train-row__date">${fmtDate(s.date)}<span class="muted small">${esc(s.title)}</span></span><span class="train-row__main"><span class="small">${s.workingSets} Arbeitssätze · ${s.totalReps} Wdh.</span>
            <span class="muted small">${
              isCardio
                ? `${F(s.totalDistanceM / 1000, 2)} km · ${F(s.totalDurationSeconds / 60)} min`
                : `Schwerster Satz ${s.maxWeightKg !== null ? `${esc(C().formatKg(s.maxWeightKg))} × ${s.repsAtMaxWeight ?? "–"}` : "–"} · ${s.volumeKg > 0 ? esc(C().formatVolume(s.volumeKg)) : "–"}`
            }</span></span></li>`,
        )
        .join("")}</ul>
    </section>
    ${
      muscleWeeks.rows.length
        ? `<section class="card card--training"><div class="wo-head"><h3>Arbeitssätze je Muskelgruppe</h3><span class="tag">letzte 4 Wochen</span></div>
          <div class="table-scroll table-scroll--slim"><table class="data-table"><thead><tr><th>Muskelgruppe</th>${muscleWeeks.weeks.map((w, i) => `<th class="num" title="${esc(`${fmtDate(w.start)} – ${fmtDate(w.end)}`)}">${esc(i === muscleWeeks.weeks.length - 1 ? `${w.label}*` : w.label)}</th>`).join("")}</tr></thead>
          <tbody>${muscleWeeks.rows.map((r) => `<tr><td>${esc(r.group)}</td>${r.sets.map((n, i) => `<td class="num">${n > 0 ? `${F(n, Number.isInteger(n) ? 0 : 1)}${(r.volumeKg[i] ?? 0) > 0 ? `<span class="sub">${esc(C().formatVolume(r.volumeKg[i] ?? 0))}</span>` : ""}` : "–"}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
          <p class="muted small card__note">Arbeitssätze von Kraftübungen je Kalenderwoche (Montag–Sonntag; * = laufende Woche), darunter das Volumen. Verteilung wie in der Körperkarte: Fokus der Übung bzw. Maschine, sonst die Muskelgruppe aus der Übungsdatenbank; je Gruppe zählt der am stärksten belastete Teil.</p></section>`
        : ""
    }
    <section class="card"><div class="wo-head"><h3>Bestleistungen aller Übungen</h3><span class="tag">gemessen, nicht geschätzt</span></div>
      <ul class="train-list">${overview
        .map(
          (o) => `<li class="train-row"><span class="train-row__main"><strong>${esc(o.exercise.name)}</strong>${hints.has(o.exercise.id) ? `<span class="muted small">${esc(hints.get(o.exercise.id))}</span>` : ""}<span class="small">${o.main ? `<span class="muted">${esc(o.main.label)}: </span>${esc(o.main.display)} · ${fmtDate(o.main.date)}` : "–"}</span>
            <span class="muted small">${o.sessions} ${o.sessions === 1 ? "Einheit" : "Einheiten"}</span></span><button class="linkbtn" data-act="train-prog-pick" data-arg="${esc(o.exercise.id)}">Verlauf</button></li>`,
        )
        .join("")}</ul></section>`;
}

// ------------------------------------------------------------------ Cardio (CardioTab.tsx)

const RESTING_HR_METRIC_ID = "00000000-0000-7000-8000-000000000018";

/** Herzfrequenzzonen eines Tages wie `heart::get` (eigene Zonen vor berechneten). */
export function heartOn(db, date) {
  const profile = db.profile ?? null;
  const age = profile ? P.ageOn(profile, date) : null;
  const sex = profile?.sex ?? null;
  const a = age ?? 0;
  const calculated = sex === "male" && age !== null ? Math.round(208 - 0.7 * a) : sex === "female" && age !== null ? Math.round(206 - 0.88 * a) : null;
  const maxCustom = Number.parseInt(String(db.settings.get("heart.max") ?? "").trim(), 10);
  const maxEffective = Number.isFinite(maxCustom) ? maxCustom : calculated;
  const resting = P.latestMeasurement(db, RESTING_HR_METRIC_ID, date);
  let computed = null;
  if (maxEffective !== null && resting) {
    const r = Math.round(resting.value);
    if (r < maxEffective) {
      const reserve = maxEffective - r;
      computed = D.heart.ZONE_SHARES.map(([lo, hi]) => ({ from: Math.round(r + lo * reserve), to: Math.round(r + hi * reserve) }));
    }
  }
  let custom = [null, null, null, null, null];
  try {
    const list = JSON.parse(db.settings.get("heart.zones") ?? "null");
    if (Array.isArray(list)) custom = [0, 1, 2, 3, 4].map((i) => list[i] ?? null);
  } catch {
    /* ohne eigene Zonen */
  }
  return {
    zones: [0, 1, 2, 3, 4].map((i) => ({ zone: i + 1, calculated: computed?.[i] ?? null, custom: custom[i], effective: custom[i] ?? computed?.[i] ?? null })),
    // Für die Cardio-Auswertung „Letztes Training“ (1.296.0): Belastung (TRIMP)
    maxEffective: maxEffective ?? null,
    resting: resting ? Math.round(resting.value) : null,
    sex,
  };
}

function zoneOf(hr, zones) {
  if (hr < zones[0].from) return null;
  for (let i = 1; i < 5; i++) if (hr < zones[i].from) return i - 1;
  return 4;
}

/** Cardio-Einheiten mit Kennzahlen wie `cardio_report::sessions` (älteste zuerst). */
export function cardioSessionsFull(db) {
  const out = [];
  const done = db.workouts
    .filter((w) => (w.status ?? "done") === "done")
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : String(a.start_time ?? "").localeCompare(String(b.start_time ?? "")) || String(a.created_at).localeCompare(String(b.created_at))));
  const profile = db.profile ?? null;
  const discipline = D.heartDiscipline?.parseHeartDiscipline(db.settings.get("ui.heart_discipline") ?? null);
  for (const w of done) {
    const o = P.workoutOf(db, w);
    if (!o.exercises.some((e) => e.exerciseCategory === "cardio")) continue;
    const weight = P.stepEnergy(db, w.date).weightKg;
    const person = weight !== null && weight !== undefined ? { weightKg: weight, sex: profile?.sex ?? null, age: profile ? P.ageOn(profile, w.date) : null } : null;
    const h = heartOn(db, w.date);
    const runZones = h.zones.map((z) => z.effective ?? null);
    const sessionRpe = w.perceived_exertion ?? null;
    for (const ex of o.exercises) {
      if (!ex.cardioKind) continue;
      // Zonen der Disziplin (1.254.0, wie PC 1.0.316): Rad und Schwimmen tiefer als Laufen
      const own = D.heartDiscipline ? D.heartDiscipline.zonesForKind(ex.cardioKind, runZones, discipline) : runZones;
      const zones = own.every((z) => z) ? own : null;
      const s = { workoutId: w.id, date: w.date, title: w.title, exerciseId: ex.exerciseId, exerciseName: ex.exerciseName, kind: ex.cardioKind, blocks: ex.sets.length, durationSeconds: 0, distanceM: 0, hrAvg: null, hrMax: null, powerAvg: null, powerMax: null, speedMax: null, kcal: null, methods: [], deviceKcal: null, deviceKcalNet: null, metMinutes: null, metMinutesDevice: 0, zoneSeconds: [0, 0, 0, 0, 0], belowZoneSeconds: 0, withoutZoneSeconds: 0 };
      let hrSum = 0;
      let hrTime = 0;
      let pSum = 0;
      let pTime = 0;
      let kcal = 0;
      let anyKcal = false;
      for (const set of ex.sets) {
        const sec = set.duration_seconds ?? 0;
        s.durationSeconds += sec;
        s.distanceM += set.distance_m ?? 0;
        if (set.hr_avg !== null && set.hr_avg !== undefined && sec > 0) {
          hrSum += set.hr_avg * sec;
          hrTime += sec;
        }
        const bmax = set.hr_max ?? set.hr_avg ?? null;
        if (bmax !== null) s.hrMax = s.hrMax === null ? bmax : Math.max(s.hrMax, bmax);
        if (set.power_w !== null && set.power_w !== undefined && sec > 0) {
          pSum += set.power_w * sec;
          pTime += sec;
        }
        const pmax = set.power_max_w ?? set.power_w ?? null;
        if (pmax !== null) s.powerMax = s.powerMax === null ? pmax : Math.max(s.powerMax, pmax);
        if (set.speed_max_kmh > 0) s.speedMax = Math.max(s.speedMax ?? 0, set.speed_max_kmh);
        if (set.device_kcal !== null && set.device_kcal !== undefined) s.deviceKcal = (s.deviceKcal ?? 0) + set.device_kcal;
        if (set.device_kcal_net !== null && set.device_kcal_net !== undefined) s.deviceKcalNet = (s.deviceKcalNet ?? 0) + set.device_kcal_net;
        if (set.hr_avg !== null && set.hr_avg !== undefined && zones) {
          const z = zoneOf(set.hr_avg, zones);
          if (z === null) s.belowZoneSeconds += sec;
          else s.zoneSeconds[z] += sec;
        } else s.withoutZoneSeconds += sec;
        // MET-Minuten ab 3 MET (1.346.0, wie PC 1.0.408): Gerät vor Berechnung
        const deviceMm = set.device_met_min > 0 && sec > 0 ? set.device_met_min : null;
        if (deviceMm !== null && deviceMm / (sec / 60) >= 3) {
          s.metMinutes = (s.metMinutes ?? 0) + deviceMm;
          s.metMinutesDevice += deviceMm;
        }
        if (person) {
          const e = P.blockEnergy(ex.cardioKind, set, sessionRpe, person);
          if (e) {
            kcal += e.kcal;
            anyKcal = true;
            if (!s.methods.includes(e.method)) s.methods.push(e.method);
            if (deviceMm === null && sec > 0 && e.met >= 3) s.metMinutes = (s.metMinutes ?? 0) + e.met * (sec / 60);
          }
        }
      }
      if (hrTime > 0) s.hrAvg = hrSum / hrTime;
      if (pTime > 0) s.powerAvg = pSum / pTime;
      if (anyKcal) s.kcal = P.rround(kcal);
      out.push(s);
    }
  }
  return out;
}

const PERIODS = [
  ["4", "Letzte 4 Wochen"],
  ["12", "Letzte 12 Wochen"],
  ["26", "Letzte 26 Wochen"],
  ["52", "Letzte 52 Wochen"],
  ["all", "Alles"],
];

function hoursMinutes(seconds) {
  const min = Math.round(seconds / 60);
  const h = Math.floor(min / 60);
  return h > 0 ? `${h} h ${String(min % 60).padStart(2, "0")} min` : `${min} min`;
}
const percent = (v) => (v === null || v === undefined ? "–" : `${F(v * 100)} %`);

export function viewCardioTab() {
  const S = X.S;
  const day0 = today();
  const db = buildDb();
  const all = cardioSessionsFull(db);
  const heart = heartOn(db, day0);
  if (!all.length) {
    return `<section class="card card--training"><div class="empty-state"><p><strong>Noch keine Cardio-Einheiten</strong></p><p class="muted small">Erfasse Cardio unter „Einheiten“ mit <strong>Cardio erfassen</strong> oder als Cardio-Übung in einer Einheit. Hier erscheinen dann Wochenminuten, Zeit in den Trainingszonen, dein Fitness-Trend und Bestwerte.</p></div></section>`;
  }
  const R = D.cardioReport;
  const period = S.trainCardioPeriod ?? "12";
  const kind = S.trainCardioKind ?? "";
  const weeks = period === "all" ? null : Number(period);
  const shown = R.filterSessions(all, R.periodStart(day0, weeks), kind === "" ? null : kind);
  const t = R.totals(shown);
  // Wochenreihe mit Durchschnittslinie und Umschalter (1.237.x, wie PC 1.0.307)
  const NC = D.neatChart;
  const measure = S.trainCardioMeasure ?? "minutes";
  const wochen = NC.weeksPeriod(Math.min(weeks ?? 12, 26));
  const series = NC.cardioSeries(shown, day0, wochen, measure);
  const perWeek = series.points;
  const minutenReihe = measure === "minutes" ? series : NC.cardioSeries(shown, day0, wochen, "minutes");
  const avgWeek = minutenReihe.average ?? 0;
  const dieseWoche = NC.weekCardioMinutes(shown, day0);
  const whoAnteil = Math.min(100, (dieseWoche / R.WHO_MIN_MINUTES) * 100);
  const messName = measure === "sessions" ? "Einheiten" : measure === "intense" ? "Zone 3–5" : "Minuten";
  const fmtWoche = measure === "sessions" ? (v) => F(v) : (v) => (v > 0 ? D.formatDuration(v) : "0 min");
  const messSchalter = `<div class="segmented" role="radiogroup" aria-label="Was die Säulen zeigen">${NC.CARDIO_MEASURES.map(
    (m) => `<button type="button" role="radio" aria-checked="${m.key === measure}" class="${m.key === measure ? "is-active" : ""}" data-act="cardio-measure" data-arg="${m.key}">${esc(m.label)}</button>`,
  ).join("")}</div>`;
  const z = R.zoneTotals(shown);
  const kinds = R.kindsIn(all);
  const autoTrend = R.bestTrendKind(shown);
  const trendKind = S.trainCardioTrend ?? "";
  const tk = trendKind === "" ? (kind === "" ? autoTrend : kind) : trendKind;
  const trend = tk ? R.efficiencyTrend(shown, tk) : null;
  const bestRows = R.bests(shown);
  const zoneMax = Math.max(1, ...z.zones, z.below);
  const label = (k) => D.cardio.cardioKindLabel(k);
  const tile = (value, lbl) => `<div class="cardio-tile"><span class="cardio-tile__value">${esc(value)}</span><span class="cardio-tile__label">${esc(lbl)}</span></div>`;
  return `<section class="card card--training cardio-week">
      <h3 class="cardio-week__label">Diese Woche</h3>
      <p class="cardio-week__value">${dieseWoche > 0 ? esc(D.formatDuration(dieseWoche)) : "–"}<span class="cardio-week__unit">Cardio</span></p>
      <div class="goal-bar goal-bar--energy" role="img" aria-label="${esc(`${dieseWoche} von ${R.WHO_MIN_MINUTES} Minuten der WHO-Empfehlung`)}"><span class="goal-bar__fill" style="width:${whoAnteil.toFixed(1)}%;background:${dieseWoche >= R.WHO_MIN_MINUTES ? COLOR.recovery : COLOR.training}"></span></div>
      <p class="muted small">${
        dieseWoche >= R.WHO_MIN_MINUTES
          ? `WHO-Empfehlung erreicht (${R.WHO_MIN_MINUTES}–${R.WHO_MAX_MINUTES} min je Woche).`
          : `Noch ${esc(D.formatDuration(Math.max(0, R.WHO_MIN_MINUTES - dieseWoche)))} bis zur WHO-Empfehlung von ${R.WHO_MIN_MINUTES} min je Woche.`
      } Ø der letzten ${minutenReihe.points.length} Wochen: ${esc(F(avgWeek))} min.</p>
    </section>
    <section class="card card--training"><h3>Cardio</h3>
      <div class="field"><label for="cardio-period">Zeitraum</label><select id="cardio-period" data-schange="cardioPeriod">${PERIODS.map(([v, l]) => `<option value="${v}" ${v === period ? "selected" : ""}>${l}</option>`).join("")}</select></div>
      <div class="field"><label for="cardio-kind">Cardio-Art</label><select id="cardio-kind" data-schange="cardioKind"><option value="">Alle Arten</option>${kinds.map((k) => `<option value="${esc(k)}" ${k === kind ? "selected" : ""}>${esc(label(k))}</option>`).join("")}</select></div>
      <div class="cardio-tiles">${tile(String(t.sessions), "Einheiten")}${tile(hoursMinutes(t.seconds), "Dauer")}${tile(`${F(t.meters / 1000, 1)} km`, "Strecke")}${tile(`${F(t.kcal)} kcal`, `Mehrverbrauch${t.withoutKcal > 0 ? ` (${t.withoutKcal} ohne kcal – Gewicht fehlt)` : ""}`)}${tile(`${F(avgWeek)} min`, `Ø je Woche (WHO: ${R.WHO_MIN_MINUTES}–${R.WHO_MAX_MINUTES} min)`)}</div>
    </section>
    <section class="card card--training"><div class="wo-head"><h3>${esc(messName)} je Woche</h3><span class="tag">letzte ${perWeek.length} Wochen</span></div>
      ${messSchalter}
      ${barTrendSvg(perWeek, { color: COLOR.training, format: fmtWoche, height: 200, ticks: measure === "sessions" ? null : [0, R.WHO_MIN_MINUTES, R.WHO_MAX_MINUTES], tickFormat: (v) => `${v}`, average: series.average, averageLabel: series.average !== null ? `Ø ${fmtWoche(series.average)}` : "", label: `${messName} je Woche` })}
      <p class="muted small card-info">Die gestrichelte Linie ist der Durchschnitt der letzten ${perWeek.length} Wochen; Wochen ohne Cardio zählen darin mit.${measure !== "sessions" ? ` Die Hilfslinien bei ${R.WHO_MIN_MINUTES} und ${R.WHO_MAX_MINUTES} Minuten zeigen die WHO-Empfehlung für moderate Ausdauer je Woche (bei intensiver Ausdauer reicht die Hälfte).` : ""}</p>
    </section>
    <section class="card card--training"><div class="wo-head"><h3>Zeit in Trainingszonen</h3><span class="tag">locker (bis Zone 2) ${percent(z.easyShare)} · intensiv (Zone 3–5) ${percent(z.hardShare)}</span></div>
      ${z.withHr > 0 ? `<div class="goal-bar cardio-zonesplit" role="img" aria-label="${esc(`${percent(z.easyShare)} locker, ${percent(z.hardShare)} intensiv`)}"><span class="goal-bar__fill cardio-zonesplit__easy" style="background:${COLOR.recovery};width:${((z.easyShare ?? 0) * 100).toFixed(1)}%"></span><span class="goal-bar__fill cardio-zonesplit__hard" style="background:${COLOR.training};width:${((z.hardShare ?? 0) * 100).toFixed(1)}%"></span></div>` : ""}
      <ul class="zone-list">${D.heart.ZONE_TITLES.map((title, i) => {
        const sec = z.zones[i] ?? 0;
        const share = z.withHr > 0 ? sec / z.withHr : null;
        return `<li><div class="zone-list__head"><strong class="small">${esc(title)}</strong><span class="muted small">Puls heute ${esc(D.heart.formatZone(heart.zones[i]?.effective) || "–")}</span></div>
          <div class="zone-list__bar"><span class="cardio-bar"><span class="cardio-bar__fill cardio-bar__fill--z${i + 1}" style="width:${(sec / zoneMax) * 100}%"></span></span> <span class="small">${esc(hoursMinutes(sec))}</span> <span class="muted small">${percent(share)}</span></div></li>`;
      }).join("")}${
        z.below > 0
          ? `<li><div class="zone-list__head"><strong class="small">Unter Zone 1</strong></div><div class="zone-list__bar"><span class="cardio-bar"><span class="cardio-bar__fill" style="width:${(z.below / zoneMax) * 100}%"></span></span> <span class="small">${esc(hoursMinutes(z.below))}</span> <span class="muted small">${percent(z.withHr > 0 ? z.below / z.withHr : null)}</span></div></li>`
          : ""
      }</ul>
      <p class="muted small card-info">Jeder Block zählt mit seiner ganzen Dauer in der Zone seines Ø Pulses (eine Näherung). Grundlage sind die Zonen aus Body &amp; Longevity → Vitalwerte zum Tag der Einheit.${z.without > 0 ? ` ${esc(hoursMinutes(z.without))} ohne Ø Puls bzw. ohne Zonen sind nicht enthalten.` : ""}${heart.zones.every((x) => x.effective === null) ? " Noch keine Zonen berechenbar – dafür fehlen max. Herzfrequenz oder Ruhepuls." : ""}</p>
    </section>
    <section class="card card--training"><div class="wo-head"><h3>Fitness-Trend</h3></div>
      <div class="field"><label for="cardio-trend-kind">Art</label><select id="cardio-trend-kind" data-schange="cardioTrend"><option value="">Automatisch${tk ? ` (${esc(label(tk))})` : ""}</option>${kinds.map((k) => `<option value="${esc(k)}" ${k === trendKind ? "selected" : ""}>${esc(label(k))}</option>`).join("")}</select></div>
      ${
        trend && trend.points.length >= 2
          ? `${trendSvg(trend.points, { color: COLOR.training, decimals: 2, height: 200, label: `Fitness-Trend ${tk ? label(tk) : ""}: ${trend.unit}` })}
            <p class="muted small card-info">${esc(trend.unit)} je Einheit: Tempo bzw. Leistung geteilt durch den Ø Puls. Steigt der Wert, bist du bei gleichem Puls schneller bzw. stärker – ein Zeichen besserer Ausdauer. Vergleichbar sind vor allem ähnliche Einheiten (z. B. lockere Läufe).</p>`
          : `<p class="muted">Für den Trend braucht es mindestens zwei Einheiten dieser Art mit Ø Puls und Strecke (bzw. Ø Watt bei Geräten).</p>`
      }
    </section>
    <section class="card card--training"><div class="wo-head"><h3>Bestwerte</h3><span class="tag">im gewählten Zeitraum</span></div>
      ${bestRows.length ? `<ul class="train-list">${bestRows.map((r) => `<li class="train-row"><span class="train-row__main"><span>${esc(r.label)}</span><strong>${esc(r.value)}</strong><span class="muted small">${esc(r.exerciseName)} · ${fmtDate(r.date)}</span></span></li>`).join("")}</ul>` : `<p class="muted">Noch keine Bestwerte.</p>`}
    </section>
    <section class="card card--training"><div class="wo-head"><h3>Cardio-Einheiten</h3><span class="tag">${shown.length} Einträge</span></div>
      ${
        shown.length
          ? `<ul class="train-list train-list--corner">${[...shown]
              .reverse()
              .map(
                (s) => `<li class="train-row"><span class="train-row__date">${fmtDate(s.date)}</span><span class="train-row__main"><strong>${esc(s.exerciseName)}</strong> <span class="muted small">${esc(label(s.kind))}</span>
                  <span class="small">${esc(joined([D.cardio.formatDuration(s.durationSeconds), s.distanceM > 0 ? `${F(s.distanceM / 1000, 2)} km` : "", D.cardio.cardioPace(s.kind, s.durationSeconds, s.distanceM), s.speedMax ? `Spitze ${F(s.speedMax, 1)} km/h` : ""]) || "ohne Dauer und Strecke")}</span>
                  <span class="muted small">${esc(joined([s.hrAvg !== null ? `Ø Puls ${F(s.hrAvg)}` : "", s.powerAvg !== null ? `Ø Watt ${F(s.powerAvg)}` : "", s.kcal !== null ? `${F(s.kcal)} kcal` : "ohne kcal"]))}${s.deviceKcal !== null || s.deviceKcalNet !== null ? ` (Gerät ${[s.deviceKcal !== null ? `${F(s.deviceKcal)} brutto` : "", s.deviceKcalNet !== null ? `${F(s.deviceKcalNet)} netto` : ""].filter(Boolean).join(" / ")})` : ""}${s.metMinutes !== null && s.metMinutes !== undefined ? ` · ${F(s.metMinutes)} MET-min${s.metMinutesDevice > 0 ? ` (Gerät)${avgMetText(s)}` : ""}` : ""}</span>${s.methods.length ? `
                  <span class="muted small">${esc(s.methods.map(D.cardio.cardioMethodLabel).join(", "))}</span>` : ""}</span><span class="train-row__acts"><button class="linkbtn" data-act="edit-workout" data-arg="${esc(s.workoutId)}" aria-label="${esc(s.exerciseName)} vom ${fmtDate(s.date)} bearbeiten">Bearbeiten</button></span></li>`,
              )
              .join("")}</ul>`
          : `<p class="muted">Keine Einträge im gewählten Zeitraum.</p>`
      }
    </section>`;
}

// ------------------------------------------------------------------ Aktionen

export const statsActions = {
  /** Was die Wochensäulen im Cardio-Reiter zeigen (1.237.x). */
  "cardio-measure": (el) => {
    X.S.trainCardioMeasure = el.dataset.arg;
    X.rerender();
  },
  "train-prog-img": () => {
    const S = X.S;
    const db = buildDb();
    const ex = exerciseModels(db, S.catalog).find((e) => e.id === S.trainProgEx) ?? null;
    const sel = ex ?? exerciseModels(db, S.catalog).find((e) => document.getElementById("progress-exercise")?.value === e.id);
    const img = sel ? exerciseImage(db, sel) : null;
    if (img?.src) MI.openLightbox(img.src, img.caption);
    else if (img?.mimg) MI.showMachine(img.mimg, img.caption);
  },
  /** Auswertung anpassen (1.65.0): Karten umsortieren und ausblenden wie am PC */
  "train-review-layout": () => {
    setLayoutEditing(REVIEW_LAYOUT_KEY);
    X.rerender();
    window.scrollTo(0, 0);
  },
  "train-review-cardio": (el) => {
    CM.setCardioShow(el.dataset.arg === "1");
    X.rerender();
  },
  "train-review-metric": (el) => {
    X.S.trainReviewMetric = el.dataset.arg;
    X.rerender();
  },
  "wo-mode": (el) => {
    try {
      localStorage.setItem(WO_MODE_KEY, el.dataset.arg);
    } catch {
      // ohne Speicher gilt die Wahl nicht dauerhaft
    }
    X.rerender();
  },
  "wo-cardio": (el) => {
    CM.setCardioShow(el.dataset.arg === "1");
    X.rerender();
  },
  "wo-muscle": (el) => {
    X.S.woMuscle = X.S.woMuscle === el.dataset.arg ? null : el.dataset.arg;
    X.rerender();
  },
  "train-muscle": (el) => {
    X.S.trainMuscle = X.S.trainMuscle === el.dataset.arg ? null : el.dataset.arg;
    X.rerender();
  },
  "train-prog-pick": (el) => {
    X.S.trainProgEx = el.dataset.arg;
    X.S.trainProgMetric = null;
    X.rerender();
    requestAnimationFrame(() => document.getElementById("progress-title")?.scrollIntoView({ block: "start", behavior: "smooth" }));
  },
  "train-ungrouped-save": async (el) => {
    const S = X.S;
    const id = el.dataset.arg;
    const input = document.querySelector(`[data-ungrouped="${CSS.escape(id)}"]`);
    const value = (input?.value ?? "").trim();
    const row = S.catalog.exercises.find((e) => e.id === id) ?? (S.localExercises ?? []).find((e) => e.id === id);
    if (!row || value === "") {
      X.setNotice("error", "Bitte eine Muskelgruppe eintragen.");
      return X.rerender();
    }
    try {
      await X.saveExerciseRow(row, { muscleGroup: value });
      X.setNotice("ok", `„${row.name}“: Muskelgruppe „${value}“ gespeichert.`);
      X.toast(`„${row.name}“: Muskelgruppe „${value}“ gespeichert.`);
    } catch (e) {
      X.toast(e.message, true);
    }
    X.rerender();
  },
};

export function statsChange(el) {
  const S = X.S;
  const k = el.dataset.schange;
  if (!k) return false;
  if (k === "year") {
    S.trainYear = Number(el.value);
    X.rerender();
    return true;
  }
  if (k === "lwSel") {
    S.lwSel = el.value;
    X.rerender();
    return true;
  }
  if (k === "progEx") {
    S.trainProgEx = el.value;
    S.trainProgMetric = null;
  } else if (k === "progMetric") S.trainProgMetric = el.value;
  else if (k === "cardioPeriod") S.trainCardioPeriod = el.value;
  else if (k === "cardioKind") S.trainCardioKind = el.value;
  else if (k === "cardioTrend") S.trainCardioTrend = el.value;
  X.rerender();
  return true;
}

void TR;

/** „ · Ø 7,3 MET“ einer Cardio-Einheit mit Gerätewert (1.398.0) */
function avgMetText(s) {
  const met = D.metMinutes?.avgMetFrom?.(s.metMinutes, s.durationSeconds) ?? null;
  return met === null ? "" : ` · Ø ${String(met).replace(".", ",")} MET`;
}
