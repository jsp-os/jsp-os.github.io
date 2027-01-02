// Jumyō Stark Prinzip Mobil – Recovery-Cockpit wie am PC (1.229.0, PC 1.0.251 `ui/pages/logs/RecoveryCockpit.tsx`).
//
// Lücke aus dem Abgleich PC ↔ Handy vom 04.12.2026 („Handy ganz ohne PC“): Erholung heute, HRV, Ruhepuls, Schlaf
// der letzten Nacht, Selbsteinschätzung, 14 Tage, diese Woche, Muskelerholung, nächste Einheit, Griffkraft,
// Einflussfaktoren, Prognose und Blutwerte. Alle Rechnungen kommen aus dem geteilten Rechenkern
// (`D.recoveryCockpit`, src/domain/recoveryCockpit.ts); hier nur die Darstellung mit denselben Kennungen
// (rc-hero, rc-hrv …), damit Anordnung (`ui.recovery_layout`) und Prime-Liste am PC und am Handy passen.

import * as D from "./pcdomain.js";
import * as O from "./pcoverview.js";
import * as HD from "./healthdata.js";
import { X } from "./diary.js";
import { wearableOf } from "./heart.js";
import { focusIndex, machinesOf } from "./overview.js";
import { verdictBlockHtml, verdictData } from "./connections.js";
import { napCardHtml } from "./naptile.js";
import { cardioAvailable, cardioContext } from "./cardiomap.js";

const esc = (v) => X.esc(v);
const F = (v, d = 0) => D.formatNumber(v, d);
const pctText = (v) => `${D.formatSigned(v, 0)} %`;
const BAND_CLASS = { high: "rc-band--high", normal: "rc-band--normal", low: "rc-band--low" };
const RC = () => D.recoveryCockpit;

/**
 * Optionen der Muskelerholung (1.302.0, wie PC 1.0.362 `muscleRecoveryOptions.ts`): Regeneration aus
 * dem Trainingsprofil, Cardio als Satz-Äquivalente, Muskelkater über 6 als Sperre.
 */
export function muscleRecoveryOptions(db, today) {
  const TP = D.trainingProfile;
  const SR = D.soreness;
  let setsPerDay = null;
  try {
    setsPerDay = TP.parseTrainingProfile(db.settings.get(TP.TRAINING_PROFILE_KEY) ?? null).recoverySetsPerDay ?? null;
  } catch {
    setsPerDay = null;
  }
  let cardio;
  if (cardioAvailable()) {
    try {
      const ctx = cardioContext(db, today);
      cardio = (sets) => D.cardioMuscles.cardioMuscleLoad(sets, ctx, () => true).sets;
    } catch {
      cardio = undefined;
    }
  }
  let soreParts;
  if (SR.soreBlockedParts) {
    const logs = (db.recovery ?? []).map((r) => ({ date: r.date, readiness: r.readiness ?? null, sorenessRegions: SR.parseRegions(r.soreness_regions) }));
    const sore = SR.currentSoreness(logs, today, D.addDaysIso(today, -1));
    if (sore) soreParts = SR.soreBlockedParts(sore.regions);
  }
  return { setsPerDay, cardio, soreParts };
}

/** „Brust (1,8 Sätze offen)“ bzw. „Brust (Muskelkater über 6)“ */
const muscleState = (m) => (m.soreBlocked ? `${m.label} (Muskelkater über 6)` : `${m.label} (${F(m.load, 1)} Sätze offen)`);

function head(id, title, meta) {
  return `<div class="card__head"><h3 class="card__title" id="${id}">${esc(title)}</h3>${meta ? `<span class="card__meta">${esc(meta)}</span>` : ""}</div>`;
}

/** Kleine Verlaufslinie (ohne Achsen) wie `Spark` am PC */
export function sparkSvg(values, label) {
  const xs = values.filter((v) => v !== null && v !== undefined);
  if (xs.length < 2) return "";
  const min = Math.min(...xs);
  const max = Math.max(...xs);
  const span = max - min || 1;
  const pts = [];
  values.forEach((v, i) => {
    if (v === null || v === undefined) return;
    const x = (i / Math.max(1, values.length - 1)) * 200;
    const y = 32 - ((v - min) / span) * 28;
    pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  });
  return `<svg class="rc-spark" viewBox="0 0 200 36" preserveAspectRatio="none" role="img" aria-label="${esc(label)}"><polyline points="${pts.join(" ")}" /></svg>`;
}

/**
 * Verlauf mit Werteskala, Zeitachse und Wert beim Antippen (wie `TrendChart` am PC, 1.377.4). `points`:
 * [{ date, value }]; `band`: Normalbereich { low, high } als Fläche im Hintergrund.
 */
export function trendSvg(points, { unit = "", digits = 0, band = null, label = "" } = {}) {
  const vals = points.map((p) => p.value).filter((v) => v !== null && v !== undefined);
  if (vals.length < 2) return "";
  const lo = Math.min(...vals, ...(band ? [band.low] : []));
  const hi = Math.max(...vals, ...(band ? [band.high] : []));
  const sc = D.chartScale?.niceScale(lo, hi, 2, digits);
  if (!sc) return sparkSvg(points.map((p) => p.value), label);
  const W = 300, H = 112, L = 34, R = 8, T = 8, B = 20;
  const pw = W - L - R, ph = H - T - B;
  const x = (i) => L + (i / Math.max(1, points.length - 1)) * pw;
  const y = (v) => T + ph - ((v - sc.min) / (sc.max - sc.min || 1)) * ph;
  const f = (v) => D.formatNumber(v, digits);
  const mid = Math.floor((points.length - 1) / 2);
  const xl = [...new Set([0, mid, points.length - 1])];
  const line = points.map((p, i) => (p.value === null || p.value === undefined ? null : `${x(i).toFixed(1)},${y(p.value).toFixed(1)}`)).filter(Boolean).join(" ");
  const slot = pw / Math.max(1, points.length - 1);
  return `<div class="trend-chart"><svg class="trend-chart__svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">
    ${band ? `<rect x="${L}" width="${pw}" y="${y(band.high).toFixed(1)}" height="${Math.max(0, y(band.low) - y(band.high)).toFixed(1)}" class="trend-chart__band"/>` : ""}
    ${sc.ticks.map((t) => `<line x1="${L}" x2="${W - R}" y1="${y(t).toFixed(1)}" y2="${y(t).toFixed(1)}" class="trend-chart__grid"/><text x="${L - 5}" y="${(y(t) + 3.5).toFixed(1)}" text-anchor="end" class="trend-chart__tick">${esc(D.formatNumber(t, sc.digits))}</text>`).join("")}
    ${xl.map((i, k) => `<text x="${x(i).toFixed(1)}" y="${H - 5}" text-anchor="${k === 0 ? "start" : k === xl.length - 1 ? "end" : "middle"}" class="trend-chart__tick">${esc(D.formatDateShort(points[i].date))}</text>`).join("")}
    <polyline points="${line}" class="trend-chart__line"/>
    ${points.map((p, i) => (p.value === null || p.value === undefined ? "" : `<g class="trend-chart__pt" data-act="chart-tip" data-arg="${esc(`${wd2(p.date)} ${D.formatDateShort(p.date)} · ${f(p.value)} ${unit}`)}"><rect x="${(x(i) - slot / 2).toFixed(1)}" y="${T}" width="${slot.toFixed(1)}" height="${ph}" class="trend-chart__hit"/><circle cx="${x(i).toFixed(1)}" cy="${y(p.value).toFixed(1)}" r="4" class="trend-chart__dot"/></g>`)).join("")}
  </svg><p class="muted small chart-readout" aria-live="polite">Antippen zeigt den Wert.</p></div>`;
}

function ringSvg(score, label = "Erholung") {
  const r = 92;
  const len = 2 * Math.PI * r;
  return `<div class="rc-ring"><svg viewBox="0 0 220 220" role="img" aria-label="${label} ${score} von 100">
      <circle class="rc-ring__track" cx="110" cy="110" r="${r}" />
      <circle class="rc-ring__value ${BAND_CLASS[RC().scoreBand(score)]}" cx="110" cy="110" r="${r}" stroke-dasharray="${((len * score) / 100).toFixed(1)} ${len.toFixed(1)}" transform="rotate(-90 110 110)" />
    </svg><div class="rc-ring__label"><strong>${score}</strong><span>${label} · von 100</span></div></div>`;
}

/** Muskelerholung zu einem Zeitpunkt (Wochenblick, 1.417.0); Muskelkater über 6 gilt nur für heute. */
export function musclesAtFor(db, today) {
  const log = O.setLog(db);
  const exercises = O.exercisesOf(db);
  const machines = machinesOf(X.S.catalog);
  const focus = focusIndex(X.S.catalog);
  const workouts = O.insightsFor(db, D.trends.shiftDays(today, -89), today).workouts;
  const opts = muscleRecoveryOptions(db, today);
  return (at, current) => RC().muscleRecovery(log, exercises, machines, workouts, at, focus, current ? opts : { ...opts, soreParts: undefined });
}

/** Eingaben wie `loadCockpit` am PC: 90 Tage Tagebuch, Uhr-Daten, Sätze, Übungen, Maschinen, Griffkraft, Labor. */
export function cockpitData(db, today) {
  const S = X.S;
  const sh = D.trends.shiftDays;
  const insights = O.insightsFor(db, sh(today, -89), today);
  const w = wearableOf(S.catalog);
  const inputs = {
    measurements: insights.measurements,
    recoveryLogs: insights.recovery,
    sleepLogs: insights.sleep,
    wearableRecovery: w.recovery ?? [],
    wearableSleep: w.sleep ?? [],
    sleepTargetMin: insights.goal?.sleepMin ?? null,
  };
  const exercises = O.exercisesOf(db);
  const machines = machinesOf(S.catalog);
  const focus = focusIndex(S.catalog);
  const plans = S.catalog?.plans ?? [];
  const next = O.nextPlanDay(db, plans, today);
  const muscles = RC().muscleRecovery(O.setLog(db), exercises, machines, insights.workouts, Date.now(), focus, muscleRecoveryOptions(db, today));
  const groups = next ? RC().plannedGroups(next.exercises, exercises, machines, focus) : [];
  // Griffkraft wie `connections.js` (am Handy erfasste und vom PC)
  const grip = (db.grip ?? db.pc?.grip_strength_measurement ?? []).map((g) => ({ id: g.id, date: g.date, time: g.time ?? null, leftKg: g.left_kg, rightKg: g.right_kg }));
  const lab = S.health ? HD.drawsOf(S.catalog, S.health) : [];
  const effects = RC().factorEffects({ ...inputs, context: w.context ?? [], workouts: insights.workouts }, sh(today, -89), today);
  return {
    today,
    naps: (db.naps ?? []).filter((r) => r.date === today).map(O.sleepNap),
    days: RC().recoveryDays(inputs, sh(today, -41), today),
    inputs,
    workouts: insights.workouts,
    next,
    groups,
    muscles,
    grip,
    lab,
    effects,
  };
}

/** „Am Morgen → Jetzt“ nach einem Nickerchen (1.388.0, wie PC 1.0.484 `NapNow`) */
function napNowHtml(r) {
  const pts = (v) => (v === 0 ? "±0" : D.formatSigned(v, 0));
  const row = (text, value, muted = false) => `<div><dt>${esc(text)}</dt><dd${muted ? ' class="muted"' : ""}>${esc(value)}</dd></div>`;
  const strap = r.strap
    ? [r.strap.hrv ? `HRV ${r.strap.hrv[0]} → ${r.strap.hrv[1]} ms` : null, r.strap.hr ? `Puls ${r.strap.hr[0]} → ${r.strap.hr[1]}` : null].filter(Boolean).join(", ")
    : "";
  return `<div class="rc-now"><p class="rc-now__head">Am Morgen <strong>${r.morning}</strong> → Jetzt <strong>${r.now}</strong><span class="muted small"> nach ${esc(D.formatDuration(r.napMin))} Nickerchen</span></p><dl class="rc-now__rows">${
    r.sleep ? row(`Schlaf ${D.formatDuration(r.sleep.nightMin)} + ${D.formatDuration(r.napMin)}, Ziel ${D.formatDuration(r.sleep.targetMin)}`, pts(r.sleep.points)) : ""
  }${r.feel ? row(`Gefühl nach dem Aufwachen ${r.feel.value}/5`, pts(r.feel.points)) : ""}${strap ? row(`Brustgurt: ${strap}`, "nur Anzeige", true) : ""}</dl></div>`;
}

function heroCard(c, verdict) {
  const { days, today, next, groups, muscles } = c;
  const RCx = RC();
  const day = days.find((d) => d.date === today) ?? null;
  const last = [...days].reverse().find((d) => d.score !== null) ?? null;
  const shown = day && day.score !== null ? day : last;
  const avg = shown ? RCx.scoreAverageBefore(days, shown.date) : null;
  const nap = RCx.napRecovery(day, c.naps ?? [], c.inputs?.sleepTargetMin ?? null);
  const facts = [];
  if (shown) {
    const hp = RCx.pctFromBase(shown.hrv, shown.hrvBase);
    if (hp !== null) facts.push(`HRV ${pctText(hp)} zu deinem Schnitt`);
    if (shown.restingHr !== null && shown.restingHrBase) facts.push(`Ruhepuls ${D.formatSigned(shown.restingHr - shown.restingHrBase.mean, 0)} bpm zum Schnitt`);
    if (shown.sleepMin !== null) facts.push(`${D.formatDuration(shown.sleepMin)} Schlaf`);
    if (shown.self?.soreness != null && shown.self.soreness >= 5) facts.push(`Muskelkater ${shown.self.soreness}/10`);
  }
  const plannedToday = next && (next.scheduledDate === today || next.scheduledDate === null);
  const nextMuscles = groups.flatMap((g) => muscles.filter((m) => m.id === g.id));
  const weak = nextMuscles.filter((m) => m.ready === false);
  const verdictBand = verdict && shown?.date === today ? verdict.verdict.band : null;
  const band = verdictBand ?? RCx.scoreBand(shown?.score ?? 0);
  let headline = "Heute kein Training geplant";
  if (next && plannedToday) headline = `${next.scheduledDate === today ? "Heute geplant" : "Als Nächstes"}: ${next.dayName}`;
  const body =
    !shown || shown.score === null
      ? `<p class="muted">Für den Erholungswert braucht es mindestens zwei von vier Angaben: HRV oder Ruhepuls (mit 5 Werten der 28 Tage davor), Schlafdauer oder deine Selbsteinschätzung.</p>`
      : `<div class="rc-hero__body">${ringSvg(nap?.now ?? shown.score, nap ? "Jetzt" : "Erholung")}<div class="rc-hero__text">
          <span class="rc-pill ${BAND_CLASS[band]}">${esc(RCx.BAND_LABELS[band])}${avg !== null ? ` · Schnitt der 28 Tage davor: ${avg}` : ""}</span>
          ${verdict && shown.date === today ? verdictBlockHtml(verdict) : ""}
          ${nap ? napNowHtml(nap) : ""}
          <h3 class="rc-hero__headline">${esc(headline)}</h3>
          ${facts.length ? `<p class="rc-hero__facts">${esc(facts.join(" · "))}</p>` : ""}
          ${next && plannedToday && groups.length ? `<p class="rc-hero__facts">${esc(weak.length === 0 ? "Die beteiligten Muskelgruppen sind fit." : `Noch nicht fit: ${weak.map(muscleState).join(", ")}.`)}</p>` : ""}
        </div></div>`;
  return `<section class="card card--recovery rc-hero" aria-labelledby="rc-hero-title">${head("rc-hero-title", "Erholung heute", shown && shown.date !== today ? `letzter Wert ${D.formatDate(shown.date)}` : "")}
    ${body}
    <p class="card__note">Erholungswert 0–100 aus HRV und Ruhepuls (je gegen deinen Normalbereich der 28 Tage davor), Schlafdauer (gegen dein Schlafziel, ohne Ziel 8 h) und Selbsteinschätzung; Gewichte 35 / 20 / 25 / 20 %, fehlende Angaben zählen nicht. Eine Beschreibung deiner Daten, keine Diagnose. Die Stufe ist die Tagesaussage, die auch Overview und Insights zeigen: Sie richtet sich nach dem Erholungswert; die HRV-Regel (heute mehr als 20 % unter dem Mittel der 7 Vortage), eine hohe Belastung der letzten 3 Tage oder schwache Griffkraft senken sie.${nap ? " „Jetzt“ rechnet dein Nickerchen zum Schlaf (höchstens bis zum Ziel) und dein Gefühl nach dem Aufwachen statt Erholung und Müdigkeit vom Morgen. Die Tagesaussage rechnet genauso, der Verlauf bleibt beim Morgenwert." : ""}</p>
  </section>`;
}

function vitalTile(id, title, unit, days, pick, base, higherIsBetter) {
  const last = [...days].reverse().find((d) => pick(d) !== null) ?? null;
  const v = last ? pick(last) : null;
  const b = last ? base(last) : null;
  const diff = v !== null && b ? v - b.mean : null;
  const good = diff !== null && (higherIsBetter ? diff >= 0 : diff <= 0);
  const body =
    v === null
      ? `<p class="muted">Noch kein Wert.</p>`
      : `<p class="rc-tile__value">${F(v, 0)} <span>${unit}</span></p>
        ${trendSvg(days.slice(-14).map((d) => ({ date: d.date, value: pick(d) })), { unit, digits: 0, band: b ? { low: b.mean - b.sd, high: b.mean + b.sd } : null, label: `${title} der letzten 14 Tage` })}
        <p class="rc-tile__diff ${diff === null ? "" : good ? "rc-up" : "rc-down"}">${diff === null || !b ? "Normalbereich ab 5 Werten der 28 Tage davor" : `${esc(D.formatSigned(diff, 0))} ${unit} zum Schnitt · Normalbereich (28 Tage) <span class="nowrap">${F(b.mean - b.sd, 0)}–${F(b.mean + b.sd, 0)}</span>`}</p>`;
  return `<section class="card card--recovery rc-tile" aria-labelledby="${id}-title">${head(`${id}-title`, title, last ? D.formatDate(last.date) : "")}${body}</section>`;
}

function sleepTile(days) {
  const last = [...days].reverse().find((d) => d.sleepMin !== null) ?? null;
  const p = last?.phases ?? null;
  const total = p ? p.deep + p.light + p.rem + p.awake : 0;
  const share = (n) => (total ? Math.round((n / total) * 100) : 0);
  const body =
    !last || last.sleepMin === null
      ? `<p class="muted">Noch keine Nacht erfasst.</p>`
      : `<p class="rc-tile__value">${esc(D.formatDuration(last.sleepMin))}</p>
        ${
          p && total > 0
            ? `<div class="rc-phases" role="img" aria-label="Schlafphasen"><span class="rc-phases__deep" style="flex-grow:${p.deep}"></span><span class="rc-phases__light" style="flex-grow:${p.light}"></span><span class="rc-phases__rem" style="flex-grow:${p.rem}"></span><span class="rc-phases__awake" style="flex-grow:${p.awake}"></span></div>
              <p class="rc-tile__diff">Tief ${share(p.deep)} % · Leicht ${share(p.light)} % · REM ${share(p.rem)} % · Wach ${share(p.awake)} %</p>`
            : ""
        }`;
  return `<section class="card card--recovery rc-tile" aria-labelledby="rc-sleep-title">${head("rc-sleep-title", "Schlaf der letzten Nacht", last ? D.formatDate(last.date) : "")}${body}</section>`;
}

function selfTile(days, today) {
  const d = days.find((x) => x.date === today)?.self ?? null;
  const cell = (label, v, warn) => `<span>${label} <b class="${warn ? "rc-warn" : ""}">${v === null || v === undefined ? "–" : v}</b></span>`;
  return `<section class="card card--recovery rc-tile" aria-labelledby="rc-self-title">${head("rc-self-title", "Selbsteinschätzung heute")}
    ${
      !d
        ? `<p class="muted">Heute noch nicht eingeschätzt („Heute einschätzen“ oben).</p>`
        : `<div class="rc-self">${cell("Erholung", d.readiness, d.readiness !== null && d.readiness <= 4)}${cell("Müdigkeit", d.fatigue, d.fatigue !== null && d.fatigue >= 6)}${cell("Muskelkater", d.soreness, d.soreness !== null && d.soreness >= 6)}${cell("Stress", d.stress, d.stress !== null && d.stress >= 6)}</div>`
    }</section>`;
}

const wd2 = (iso) => D.weekdayName(iso).slice(0, 2);

function historyCard(days, workouts) {
  const last = days.slice(-14);
  const trained = new Set(workouts.filter((w) => (w.status ?? "done") === "done").map((w) => w.date));
  const body = last.every((d) => d.score === null)
    ? `<p class="muted">Noch keine Erholungswerte.</p>`
    : `<div class="rc-bars-wrap"><div class="rc-bars__scale" aria-hidden="true"><span class="rc-bars__tick" style="bottom:100%">100</span><span class="rc-bars__tick" style="bottom:50%">50</span><span class="rc-bars__tick" style="bottom:0">0</span></div><div class="rc-bars">${last
        .map(
          (d) => `<div class="rc-bars__col" data-act="chart-tip" data-arg="${esc(`${wd2(d.date)} ${D.formatDate(d.date)} · ${d.score === null ? "kein Wert" : `Erholung ${d.score}`}${trained.has(d.date) ? " · Training" : ""}`)}" title="${esc(`${D.formatDate(d.date)}: ${d.score ?? "–"}`)}">
            <span class="rc-bars__bar ${d.score === null ? "rc-bars__bar--none" : BAND_CLASS[RC().scoreBand(d.score)]}" style="height:calc((100% - 20px) * ${(d.score ?? 4) / 100})"></span>
            <span class="rc-bars__day">${esc(wd2(d.date))}${trained.has(d.date) ? `<i class="rc-bars__dot" aria-label="Training"></i>` : ""}</span></div>`,
        )
        .join("")}</div></div>
      <p class="muted small chart-readout" aria-live="polite">Antippen zeigt den Tag.</p>
      <div class="rc-legend"><span><i class="rc-band--high"></i> ab 70</span><span><i class="rc-band--normal"></i> 50–69</span><span><i class="rc-band--low"></i> unter 50</span></div>`;
  return `<section class="card card--recovery" aria-labelledby="rc-history-title">${head("rc-history-title", "Erholung der letzten 14 Tage", "Punkt = Training")}${body}</section>`;
}

function weekCard(days, workouts, next, today) {
  const sh = D.trends.shiftDays;
  const wd = (new Date(`${today}T12:00:00`).getDay() + 6) % 7;
  const monday = sh(today, -wd);
  const week = Array.from({ length: 7 }, (_, i) => sh(monday, i));
  const cells = week
    .map((d) => {
      const score = days.find((x) => x.date === d)?.score ?? null;
      const titles = workouts.filter((w) => w.date === d && (w.status ?? "done") === "done").map((w) => w.title);
      const planned = next?.scheduledDate === d ? next.dayName : null;
      const cls = ["rc-week__day", d === today ? "is-today" : "", d > today ? "is-future" : "", score !== null ? BAND_CLASS[RC().scoreBand(score)] : ""].filter(Boolean).join(" ");
      const what = titles.length ? titles.join(", ") : planned ? `geplant: ${planned}` : d <= today ? "Rest" : "";
      return `<div class="${cls}"><b>${esc(wd2(d))}</b><span>${score ?? "–"}</span><span class="rc-week__what">${esc(what)}</span></div>`;
    })
    .join("");
  return `<section class="card card--recovery" aria-labelledby="rc-week-title">${head("rc-week-title", "Diese Woche")}<div class="rc-week">${cells}</div></section>`;
}

const musclePctClass = (m) => (m.ready ? "rc-band--high" : m.pct >= 60 && !m.soreBlocked ? "rc-band--normal" : "rc-band--low");

function readyText(t) {
  const d = new Date(t);
  const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  return `${D.weekdayName(iso)} ${String(d.getHours()).padStart(2, "0")} Uhr`;
}

function musclesCard(muscles) {
  const sorted = [...muscles].sort((a, b) => Number(a.ready) - Number(b.ready) || b.load - a.load);
  const state = (m) => (m.soreBlocked ? "Muskelkater" : m.ready ? "fit" : `${F(m.load, 1)} offen${m.readyAt ? ` · ${readyText(m.readyAt)}` : ""}`);
  return `<section class="card card--recovery" aria-labelledby="rc-muscles-title">${head("rc-muscles-title", "Muskelerholung", "jetzt")}
    <ul class="rc-muscles">${sorted.map((m) => `<li><span>${esc(m.label)}</span><span class="rc-meter" role="img" aria-label="${esc(`${m.label}: ${m.ready ? "fit" : muscleState(m)}`)}"><span class="${musclePctClass(m)}" style="width:${m.pct}%"></span></span><b class="${m.ready ? "" : "rc-warn"}">${esc(state(m))}</b></li>`).join("")}</ul>
    <p class="card__note">Offene Sätze je Muskel: Arbeitssätze × Muskelanteil (wie in der Körperkarte, am stärksten belasteten Teil der Gruppe), ab RPE 8 voll, RPE 7 halb, RPE 6 ein Viertel, darunter nicht; Cardio mit seinen Satz-Äquivalenten. Ein Muskel baut pro Tag 1,5 Sätze ab (Voreinstellung, im Trainingsprofil änderbar) und ist fit bei höchstens 0,7 offenen Sätzen. Muskelkater über 6 überstimmt die Regel. Ein Modell zur Orientierung.</p>
  </section>`;
}

function nextCard(next, groups, muscles) {
  const byId = new Map(muscles.map((m) => [m.id, m]));
  const meta = next?.scheduledDate ? `${D.weekdayName(next.scheduledDate)}, ${D.formatDate(next.scheduledDate)}${next.scheduledTime ? ` ${next.scheduledTime}` : ""}` : "";
  const body = !next
    ? `<p class="muted">Kein Trainingsplan mit einem nächsten Tag.</p>`
    : `<h3 class="rc-next__name">${esc(next.dayName)} <span class="muted">· ${esc(next.planName)}</span></h3>
      ${
        groups.length === 0
          ? `<p class="muted">Die Übungen des Plans haben keine Muskelgruppen.</p>`
          : `<ul class="rc-next__list">${groups
              .map((g) => {
                const m = byId.get(g.id);
                const ok = m?.ready ?? true;
                const txt = ok ? "fit" : m.soreBlocked ? "Muskelkater über 6 · nicht fit" : `${F(m.load, 1)} Sätze offen${m.readyAt ? ` · fit ab ${readyText(m.readyAt)}` : ""}`;
                return `<li><span>${esc(g.label)}</span><b class="${ok ? "rc-up" : "rc-warn"}">${esc(txt)}</b></li>`;
              })
              .join("")}</ul>`
      }
      <button class="linkbtn" data-go="training">Zum Training</button>`;
  return `<section class="card card--recovery rc-next" aria-labelledby="rc-next-title">${head("rc-next-title", "Nächste Einheit", meta)}${body}</section>`;
}

function gripCard(marker) {
  const body = !marker
    ? `<p class="muted">Noch keine Griffkraft gemessen (Body &amp; Longevity → Griffkraft).</p>`
    : `<p class="rc-tile__value">${F(marker.value, 1)} <span>kg</span></p>
      ${trendSvg(marker.recent, { unit: "kg", digits: 1, label: "Griffkraft der letzten Messungen" })}
      <p class="rc-tile__diff ${marker.pct === null ? "" : marker.pct >= -3 ? "rc-up" : "rc-down"}">${esc(marker.pct === null ? `Vergleich ab 2 Messungen der 28 Tage davor (bisher ${marker.baselineCount})` : `${pctText(marker.pct)} zum Schnitt der 28 Tage davor (${F(marker.baseline ?? 0, 1)} kg)`)}</p>`;
  return `<section class="card card--recovery rc-tile" aria-labelledby="rc-grip-title">${head("rc-grip-title", "Griffkraft als Ermüdungsmarker", marker ? D.formatDate(marker.date) : "")}${body}
    <p class="card__note">Mittel beider Hände. Ein Rückgang am Morgen kann auf Ermüdung hinweisen; Messbedingungen (Uhrzeit, Haltung) möglichst gleich halten.</p></section>`;
}

function factorsCard(effects, days) {
  const max = Math.max(10, ...effects.map((e) => Math.abs(e.pct ?? 0)));
  const items = effects
    .map(
      (e) => `<li><span>${esc(e.label)}</span>${
        e.pct === null
          ? `<span class="muted small rc-factors__wait">noch zu wenig Nächte (${e.withCount} mit / ${e.withoutCount} ohne, je 7 nötig)</span>`
          : `<span class="rc-factors__axis" role="img" aria-label="${esc(`${e.label}: ${pctText(e.pct)}`)}"><span class="${e.pct >= 0 ? "rc-factors__pos" : "rc-factors__neg"}" style="width:${((Math.abs(e.pct) / max) * 50).toFixed(1)}%"></span></span><b class="${e.pct >= 0 ? "rc-up" : "rc-down"}">${esc(pctText(e.pct))}</b>`
      }</li>`,
    )
    .join("");
  return `<section class="card card--recovery" aria-labelledby="rc-factors-title">${head("rc-factors-title", "Was deine Erholung bewegt", `Nacht-HRV · ${days} Tage`)}
    <ul class="rc-factors">${items}</ul>
    <p class="card__note">Unterschied der mittleren Nacht-HRV zwischen Nächten mit und ohne diesen Zustand (Vortag = Tag vor dem Aufwachen). Zusammenhänge in deinen Daten, keine Ursachen.</p></section>`;
}

/** Auswahl der Prognose (wie `useState` am PC): `S.rcForecast` = { key: bool }, Standard alle nutzbaren an */
function forecastCard(base, effects) {
  const RCx = RC();
  const usable = RCx.FORECAST_FACTORS.filter((k) => effects.find((e) => e.key === k)?.pct != null);
  const saved = X.S.rcForecast ?? {};
  const chosen = Object.fromEntries(usable.map((k) => [k, saved[k] ?? true]));
  const f = RCx.hrvForecast(base, effects, chosen);
  const body = !f
    ? `<p class="muted">Für eine Schätzung braucht es mindestens 5 Nächte mit HRV in den letzten 28 Tagen.</p>`
    : `<p class="rc-forecast__value">${F(f.low, 0)}–${F(f.high, 0)} <span>ms HRV</span></p>
      <p class="muted small">dein Normalbereich (28 Tage): ${F(f.base.mean - f.base.sd, 0)}–${F(f.base.mean + f.base.sd, 0)} ms</p>
      ${
        usable.length
          ? `<div class="rc-forecast__choices">${usable
              .map((k) => {
                const e = effects.find((x) => x.key === k);
                return `<label class="rc-forecast__choice"><input type="checkbox" data-act="rc-forecast" data-arg="${k}" ${chosen[k] ? "checked" : ""}><span>${esc(RCx.FORECAST_LABELS[k])}</span>${e?.pct != null ? `<b class="${e.pct >= 0 ? "rc-up" : "rc-down"}">${esc(pctText(e.pct))}</b>` : ""}</label>`;
              })
              .join("")}</div>`
          : `<p class="muted small">Sobald „Was deine Erholung bewegt“ genug Nächte hat, lassen sich hier Abendessen, Koffein und Schlafdauer durchspielen.</p>`
      }`;
  return `<section class="card card--recovery rc-forecast" aria-labelledby="rc-forecast-title">${head("rc-forecast-title", "Prognose für die nächste Nacht")}${body}
    <p class="card__note">Grobe Schätzung aus deinen eigenen Nächten (Mittel der letzten 28 Nächte, je Auswahl um die Hälfte des Unterschieds verschoben). Keine Vorhersage im medizinischen Sinn.</p></section>`;
}

function labCard(values) {
  const body = !values.length
    ? `<p class="muted">Noch keine passenden Laborwerte (CRP, CK, Ferritin, Vitamin D, Hämoglobin, Cortisol, Testosteron) – eintragen unter Health → Blutwerte.</p>`
    : `<table class="data-table rc-lab insights-table"><tbody>${values
        .map(
          (v) => `<tr><td>${esc(v.label)}<span class="sub">${esc(D.formatDate(v.date))}</span></td><td class="num"><b>${esc(`${v.comparator ?? ""}${F(v.value, v.value < 10 ? 2 : 1)} ${v.unit}`)}</b>${
            v.refLow !== null || v.refHigh !== null
              ? `<span class="sub ${v.outside ? "rc-warn" : ""}">${esc(`Referenz ${v.refLow !== null ? F(v.refLow, 1) : "–"}–${v.refHigh !== null ? F(v.refHigh, 1) : "–"}${v.outside ? " · außerhalb" : ""}`)}</span>`
              : ""
          }</td></tr>`,
        )
        .join("")}</tbody></table>`;
  return `<section class="card card--recovery" aria-labelledby="rc-lab-title">${head("rc-lab-title", "Blutwerte zur Erholung", "letzter Wert")}${body}<button class="linkbtn" data-go="health">Zu Health</button></section>`;
}

/** Karten des Cockpits in der Reihenfolge des PCs (ohne „Belastung und Erholung“ – die steht schon in Recovery). */
export function cockpitCards(db, today) {
  const c = cockpitData(db, today);
  let verdict = null;
  try {
    verdict = verdictData(db, today);
  } catch {
    verdict = null;
  }
  const RCx = RC();
  return [
    { id: "rc-hero", node: heroCard(c, verdict) },
    // Powernap (1.359.0, wie PC 1.0.424)
    { id: "rc-nap", node: napCardHtml(db, today, verdict?.nap) },
    { id: "rc-hrv", node: vitalTile("rc-hrv", "HRV (RMSSD)", "ms", c.days, (d) => d.hrv, (d) => d.hrvBase, true) },
    { id: "rc-rhr", node: vitalTile("rc-rhr", "Ruhepuls", "bpm", c.days, (d) => d.restingHr, (d) => d.restingHrBase, false) },
    { id: "rc-sleep", node: sleepTile(c.days) },
    { id: "rc-self", node: selfTile(c.days, today) },
    { id: "rc-history", node: historyCard(c.days, c.workouts) },
    { id: "rc-week", node: weekCard(c.days, c.workouts, c.next, today) },
    { id: "rc-muscles", node: musclesCard(c.muscles) },
    { id: "rc-next", node: nextCard(c.next, c.groups, c.muscles) },
    { id: "rc-grip", node: gripCard(RCx.gripMarker(c.grip, today)) },
    { id: "rc-factors", node: factorsCard(c.effects, 90) },
    { id: "rc-forecast", node: forecastCard(RCx.hrvBaselineUntil(c.inputs, today), c.effects) },
    { id: "rc-lab", node: labCard(RCx.recoveryLab(c.lab)) },
  ];
}

export const cockpitActions = {
  // Wert einer Grafik beim Antippen unter der Grafik zeigen, ohne neu aufzubauen (1.377.4)
  "chart-tip": (el) => {
    const box = el.closest(".trend-chart, .card");
    const out = box?.querySelector(".chart-readout");
    if (out) out.textContent = el.dataset.arg ?? "";
    box?.querySelectorAll(".is-tip").forEach((n) => n.classList.remove("is-tip"));
    el.classList.add("is-tip");
  },
  "rc-forecast": (el) => {
    X.S.rcForecast = { ...(X.S.rcForecast ?? {}), [el.dataset.arg]: el.checked };
    X.rerender();
  },
};
