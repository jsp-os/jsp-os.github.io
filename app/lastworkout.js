// Jumyō Stark Prinzip Mobil – Training → Auswertung, ganz oben: „Letztes Training“ (1.289.0, wie PC
// 1.0.349 `LastWorkoutCard.tsx`, Entwurf A „Zeitstrahl“; seit 1.0.351 Zeitband je Übung). Rechnung in pcdomain.js
// (`workoutAnalysis`): Pausen aus dem Abhaken und der geschätzten Satzdauer, Puls, Leistung gegenüber
// letztem Mal, Dichte, Muskeln und Wochenstand, Kontext, Fazit. Wird bei jedem Anzeigen neu
// berechnet – später ankommende Pulswerte fließen also automatisch ein. Der iCoach-Text ist
// gespeichert (am PC als `ui.workout_coach.<id>`, am Handy zusätzlich lokal) und meldet geänderte Daten.

import * as D from "./pcdomain.js";
import * as P from "./pcdb.js";
import * as store from "./store.js";
import { workoutHeartOf } from "./heart.js";
import { esc } from "./appbase.js";
import { appDay } from "./appday.js";

const EX_COLORS = ["#2B59C3", "#F39A22", "#1E7A72", "#A8415F", "#5446B8", "#14A3C7"];
const STATUS_COLOR = { ok: "#1D7048", long: "#D9480F", short: "#7C8798", switch: "#C3CEDC" };
const LOCAL_KEY = "lwCoach";

const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;
const pct = (v) => (v === null || v === undefined ? "–" : `${v > 0 ? "+" : ""}${String(v).replace(".", ",")} %`);
const tone = (v) => (v === null || v === undefined ? "" : v > 0.5 ? "up" : v < -0.5 ? "down" : "");

/** Lokal gespeicherte Kommentare (einmal aus dem Speicher laden, danach im Zustand) */
function localCoach(S, rerender) {
  if (S.lwCoach === undefined) {
    S.lwCoach = {};
    store
      .get(LOCAL_KEY)
      .then((v) => {
        if (v && typeof v === "object") {
          S.lwCoach = { ...v, ...S.lwCoach };
          rerender?.();
        }
      })
      .catch(() => undefined);
  }
  return S.lwCoach;
}

/** Kontext: letzte Mahlzeit vor dem Training (aus den Tagesdaten) */
function contextOf(db, w) {
  const ctx = {};
  try {
    if (!w.startTime) throw new Error("ohne Uhrzeit");
    const start = Number(w.startTime.slice(0, 2)) * 60 + Number(w.startTime.slice(3, 5));
    const meals = (db.mealsByDate?.get(w.date) ?? [])
      .filter((m) => m.time)
      .map((m) => ({ m, min: Number(m.time.slice(0, 2)) * 60 + Number(m.time.slice(3, 5)) }))
      .filter((x) => x.min <= start)
      .sort((a, b) => b.min - a.min);
    const last = meals[0];
    if (last) ctx.meal = { name: last.m.name ?? "Mahlzeit", minutesBefore: start - last.min, kcal: null, proteinG: null, carbsG: null };
  } catch {
    // ohne Mahlzeit
  }
  // Muskelkater/Schmerz je Region der letzten 7 Tage (1.298.0, wie PC 1.0.357)
  try {
    const today = appDay(new Date());
    const from = new Date(Date.parse(`${today}T00:00:00Z`) - 7 * 86400000).toISOString().slice(0, 10);
    ctx.soreness = {
      today,
      entries: (db.recovery ?? [])
        .filter((r) => r.date >= from && r.date <= today)
        .map((r) => ({ date: r.date, regions: D.soreness.parseRegions(r.soreness_regions) }))
        .filter((e) => e.regions.length > 0),
    };
  } catch {
    // ohne Muskelkater
  }
  return ctx;
}

/** Karte „Letztes Training“ */
/**
 * `extra` (1.296.0, wie PC 1.0.355): `cardio` = alle Cardio-Einheiten (`cardioSessionsFull`),
 * `heartOn(date)` = Zonen, Ruhepuls, HFmax und Geschlecht für die Cardio-Auswertung.
 */
export function lastWorkoutHtml(S, db, log, exercises, machines, focus, rerender = null, extra = {}) {
  const A = D.workoutAnalysis;
  if (!A) return "";
  const done = [...db.workouts]
    .filter((w) => (w.status ?? "done") === "done")
    .sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.start_time ?? "").localeCompare(String(a.start_time ?? "")))
    .filter((w) => log.some((s) => s.workoutId === w.id))
    .slice(0, 20);
  if (!done.length) return "";
  const row = done.find((w) => w.id === S.lwSel) ?? done[0];
  const w = P.workoutOf(db, row);
  let heart = null;
  try {
    const h = workoutHeartOf(S.catalog, w);
    if (h) heart = { kind: h.kind === "day" ? "day" : "exercise", start: h.start, points: h.points ?? [], hrAvg: h.hrAvg ?? null, hrMax: h.hrMax ?? null };
  } catch {
    heart = null;
  }
  const targets = D.parseMuscleMapSettings(db.settings.get(D.MUSCLE_MAP_SETTINGS_KEY) ?? null).targets;
  const a = A.analyzeWorkout({
    workout: {
      id: w.id,
      date: w.date,
      title: w.title,
      startTime: w.startTime,
      durationMin: w.durationMin,
      perceivedExertion: w.perceivedExertion,
      exercises: w.exercises.map((e) => ({ exerciseId: e.exerciseId, name: e.exerciseName, restSeconds: e.restSeconds ?? null, timing: e.timing ?? null })),
    },
    log,
    heart,
    exercises,
    machines,
    focus,
    targets,
    context: contextOf(db, w),
  });
  const stored = localCoach(S, rerender)[w.id] ?? A.parseCoachText(db.settings.get(A.COACH_TEXT_KEY(w.id)) ?? null);
  const stale = stored && stored.fingerprint !== a.fingerprint;
  // Erklärungen (ⓘ) stehen unter den Kacheln über die ganze Breite – in der Kachel wäre der Text zu schmal
  const infos = [];
  const kpi = (l, v, sub = "", info = "") => {
    if (info) infos.push(`<details class="lw-info"><summary aria-label="Erklärung ${esc(l)}">ⓘ ${esc(l)}</summary><span class="small">${esc(info)}</span></details>`);
    return `<div class="lw-kpi"><span class="muted small">${l}${info ? " ⓘ" : ""}</span><b>${v}</b>${sub ? `<span class="muted small">${sub}</span>` : ""}</div>`;
  };
  // Cardio (1.296.0, wie PC 1.0.355: Vorschlag A + Pulskurve aus B)
  let cardio = null;
  let zones = [];
  try {
    const C = D.cardioAnalysis;
    const h = extra.heartOn ? extra.heartOn(w.date) : null;
    zones = h?.zones?.map((z) => z.effective ?? null) ?? [];
    if (C && extra.cardio)
      cardio = C.analyzeCardio({
        workoutId: w.id,
        date: w.date,
        totalSeconds: a.totalSeconds,
        sessions: extra.cardio,
        curve: a.heart && !a.heart.coarse ? a.heart.points : null,
        zones,
        resting: h?.resting ?? null,
        max: h?.maxEffective ?? null,
        sex: h?.sex ?? null,
      });
  } catch {
    cardio = null;
  }
  const cardioIds = new Set(cardio?.blocks.map((b) => b.exerciseId) ?? []);
  const strength = a.exercises.filter((e) => !cardioIds.has(e.exerciseId));
  const pureCardio = cardio !== null && strength.length === 0;
  const lead = cardio?.lead ?? null;
  const pulse = a.heart?.avg ? `${a.heart.avg}/${a.heart.max ?? "–"}` : lead?.hrAvg ? `${lead.hrAvg}/${lead.hrMax ?? "–"}` : "–";
  const showCurve = (a.heart?.points?.length ?? 0) > 1 && !a.heart?.coarse;
  const num = (v, d) => String(Number(v).toFixed(d)).replace(".", ",");
  return `<section class="card card--training last-workout" id="last-workout">
    <div class="lw-head"><h3>Letztes Training</h3>
      <select aria-label="Einheit wählen" data-schange="lwSel">${done.map((x) => `<option value="${esc(x.id)}"${x.id === row.id ? " selected" : ""}>${esc(D.formatDate(x.date))} · ${esc(x.title || "Einheit")}</option>`).join("")}</select></div>
    <div class="lw-kpis">
      ${kpi("Dauer", mmss(a.totalSeconds))}
      ${
        pureCardio
          ? `${cardio.distanceM > 0 ? kpi("Strecke", `${num(cardio.distanceM / 1000, 2)} km`, lead?.speedKmh ? `${num(lead.speedKmh, 1)} km/h` : "") : ""}${
              cardio.powerAvg !== null ? kpi("Ø Leistung", `${cardio.powerAvg} W`) : ""
            }${kpi(
              lead?.unit === "m" ? "Meter je Schlag" : "Watt je Schlag",
              lead?.efficiency !== null && lead?.efficiency !== undefined ? num(lead.efficiency, 2) : "–",
              lead?.efficiencyDeltaPct !== null && lead?.efficiencyDeltaPct !== undefined ? pct(lead.efficiencyDeltaPct) : "",
              D.cardioAnalysis.EFFICIENCY_INFO,
            )}`
          : `${kpi("Dichte", a.noTimes ? "–" : `${Math.round(a.density * 100)} %`, "", DENSITY_INFO)}
      ${kpi("Volumen", `${a.volumeKg.toLocaleString("de-DE")} kg`)}
      ${kpi("Satzzeit", mmss(a.workSeconds))}
      ${kpi("Pausen", mmss(a.pauseSeconds))}
      ${cardio ? kpi("Cardio", mmss(cardio.cardioSeconds), cardio.share !== null ? `${Math.round(cardio.share * 100)} % der Einheit` : "") : ""}`
      }
      ${kpi("Puls Ø/max", pulse, a.heart?.coarse ? "5-Min.-Werte" : "")}
    </div>
    ${infos.join("")}
    ${cardio?.zoneSource ? zoneBarHtml(cardio) : ""}
    ${showCurve ? heartCurveHtml(a, cardio, cardioIds, zones) : ""}
    ${a.noTimes ? "" : timelineSvg(a, !showCurve)}
    ${a.pauses.some((p) => p.status !== "switch") ? pauseSvg(a) : ""}
    ${cardio ? cardioTableHtml(cardio) : ""}
    ${
      strength.length
        ? `<h4>Leistung gegenüber letztem Mal</h4>
    <div class="table-scroll"><table class="lw-perf"><thead><tr><th>Übung</th><th>Δ e1RM</th><th>Δ Vol.</th><th>Verlauf</th><th>Ø Pause</th></tr></thead><tbody>
      ${strength.map((e) => `<tr><td>${esc(e.name)}</td><td class="${tone(e.e1rmDeltaPct)}">${pct(e.e1rmDeltaPct)}</td><td class="${tone(e.volumeDeltaPct)}">${pct(e.volumeDeltaPct)}</td><td>${spark(e.trend.map((t) => t.value))}</td><td>${e.avgPause === null ? "–" : mmss(e.avgPause)}${e.targetPause ? `/${mmss(e.targetPause)}` : ""}</td></tr>`).join("")}
    </tbody></table></div>`
        : ""
    }
    <h4>Muskeln und Wochenstand</h4>
    ${muscleBars(a)}
    <h4>Vor dem Training</h4>
    <p class="small">${a.context.meal ? `Letzte Mahlzeit: ${esc(a.context.meal.name)}, ${Math.floor(a.context.meal.minutesBefore / 60)}:${String(a.context.meal.minutesBefore % 60).padStart(2, "0")} h vorher` : "Keine Mahlzeit mit Uhrzeit vor dem Training erfasst."}</p>
    <h4>Fazit</h4>
    <ul class="lw-fazit">${a.fazit.map((f) => `<li class="${f.tone}">${esc(f.text)}</li>`).join("")}</ul>
    <div class="lw-coach"><b>iCoach</b>
      ${stored ? `<p>${esc(stored.text)}</p>` : `<p class="muted">Noch kein Kommentar zu dieser Einheit.</p>`}
      ${stale ? `<p class="muted small">Daten seit dem Kommentar geändert – neu erstellen.</p>` : ""}
      <button class="btn sm" data-act="lw-coach" data-arg="${esc(w.id)}">${stored ? "Neu erstellen" : "Kommentar erstellen"}</button>
    </div>
  </section>`;
}

/** Erklärung hinter dem ⓘ der Kachel „Dichte“ (1.296.0, wie PC) */
const DENSITY_INFO =
  "Dichte = Anteil der reinen Satzzeit an der Trainingszeit, gemessen vom ersten Satzbeginn bis zum letzten Abhaken (z. B. 12:39 ÷ 53:56 ≈ 23 %). Der Rest sind Pausen und Übungswechsel. Bei klassischem Krafttraining mit langen Satzpausen sind 20–30 % üblich; höher wird sie mit kürzeren Pausen oder Supersätzen.";

const WARN_ICON = `<svg class="lw-warn" width="12" height="12" viewBox="0 0 24 24" role="img" aria-label="Hinweis"><path d="M12 3 2 21h20L12 3z" fill="#FEB11D" stroke="#B7791F" stroke-width="1.5" stroke-linejoin="round"/><path d="M12 10v5M12 18h.01" stroke="#3B2A07" stroke-width="2" stroke-linecap="round"/></svg>`;

/**
 * Zeitstrahl als Gantt-Zeilen (1.299.0, wie PC 1.0.359): je Übung eine Zeile, Name darüber, Sätze und
 * Pausen auf der gemeinsamen Zeitachse, der Wechsel als gestrichelte Einleitung mit Zeit rechts im Kopf.
 * Vorher (1.291.x, wie PC 1.0.351, Vorschlag B mit klarer Trennung): Puls oben, darunter je Übung
 * ein Abschnitt (Name, Sätze, bewertete Pausen, „n Sätze · Dauer“), dazwischen der Übungswechsel
 * als gestrichelter Schnitt mit eigener Zeit; gelbes Dreieck, wenn der Wechsel mehr als 25 % über
 * dem Durchschnitt der Satzpausen-Vorgaben davor und danach liegt (nur Hinweis, keine Wertung).
 */
function timelineSvg(a, withPulse = true) {
  const W = 360;
  const H = 54;
  const x = (s) => (Math.max(0, s) / Math.max(1, a.totalSeconds)) * W;
  const pts = (a.heart?.points ?? []).filter(([s]) => s >= 0 && s <= a.totalSeconds);
  const lo = pts.length ? Math.min(...pts.map((p) => p[1])) - 5 : 0;
  const hi = pts.length ? Math.max(...pts.map((p) => p[1])) + 5 : 1;
  const y = (b) => 4 + (1 - (b - lo) / Math.max(1, hi - lo)) * (H - 8);
  const pulse =
    withPulse && pts.length > 1
      ? `<svg class="lw-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Puls ${lo + 5} bis ${hi - 5} pro Minute"><polyline fill="none" stroke="#D9480F" stroke-width="1.5" points="${pts.map(([s, b]) => `${x(s).toFixed(1)},${y(b).toFixed(1)}`).join(" ")}"/><text x="2" y="10">Puls ${lo + 5}–${hi - 5}</text></svg>`
      : "";
  const blocks = a.blocks ?? [];
  const switches = a.switches ?? [];
  const total = Math.max(1, a.totalSeconds);
  const pct = (sec) => `${((Math.min(total, Math.max(0, sec)) / total) * 100).toFixed(2)}%`;
  const wid = (from, to) => `${((Math.max(0, to - from) / total) * 100).toFixed(2)}%`;
  const rows = blocks
    .map((b, k) => {
      const color = EX_COLORS[b.exerciseIndex % EX_COLORS.length];
      const sw = k > 0 ? switches[k - 1] : null;
      const items = b.setIdx
        .map((si, n) => {
          const set = a.sets[si];
          if (!set) return "";
          const p = n > 0 ? a.pauses[si - 1] : null;
          const pause = p
            ? `<span class="lw-gp lw-tp--${p.status}" style="left:${pct(p.start)};width:${wid(p.start, p.end)}">${p.seconds / total >= 0.06 ? mmss(p.seconds) : ""}</span>`
            : "";
          return `${pause}<span class="lw-gs${set.isWarmup ? " warm" : ""}" style="left:${pct(set.start)};width:${wid(set.start, set.end)};background:${color}"></span>`;
        })
        .join("");
      const lead = sw ? `<span class="lw-gsw${sw.warn ? " lw-gsw--warn" : ""}" style="left:${pct(sw.start)};width:${wid(sw.start, sw.end)}"></span>` : "";
      const swText = sw ? `<span class="lw-gr-sw${sw.warn ? " lw-gr-sw--warn" : ""}">${sw.warn ? WARN_ICON : ""}Wechsel ${mmss(sw.seconds)}</span>` : "";
      return `<div class="lw-gr" role="listitem"><div class="lw-gr-head"><span class="lw-gr-name" style="border-left-color:${color}">${esc(b.name)} <small>${b.workSets} ${b.workSets === 1 ? "Satz" : "Sätze"} · ${mmss(b.end - b.start)}</small></span>${swText}</div><div class="lw-gr-track">${lead}${items}</div></div>`;
    })
    .join("");
  const ticks = Array.from({ length: Math.floor(a.totalSeconds / 600) + 1 }, (_, n) => n * 600);
  return `${pulse}<div class="lw-gantt" role="list" aria-label="Ablauf je Übung">${rows}</div>
  <div class="lw-gaxis">${ticks.map((t) => `<span style="left:${pct(t)}">${Math.round(t / 60)}′</span>`).join("")}</div>
  <div class="lw-legend"><span><i class="lw-tp--ok"></i>passt</span><span><i class="lw-tp--long"></i>zu lang</span><span><i class="lw-tp--short"></i>zu kurz</span><span><i class="lw-key-sw"></i>Wechsel</span></div>`;
}

function pauseSvg(a) {
  const list = a.pauses.filter((p) => p.status !== "switch");
  const max = Math.max(60, ...list.map((p) => Math.max(p.seconds, p.target ?? 0))) * 1.1;
  const W = 360;
  const H = 80;
  const bw = W / Math.max(list.length, 1);
  // Dauer über jedem Balken (1.310.0, wie PC 1.0.372)
  const TOP = 12;
  const anyHr = list.some((p) => p.hrDrop60 !== null);
  return `<h4>Echte Pausen gegenüber der Satzpause</h4><svg class="lw-svg" viewBox="0 ${-TOP} ${W} ${H + 12 + TOP}" role="img" aria-label="Pausen je Satz">
    ${list
      .map((p, i) => {
        const h = (p.seconds / max) * H;
        const t = p.target ? H - (p.target / max) * H : null;
        return `<rect x="${(i * bw + bw * 0.2).toFixed(1)}" y="${(H - h).toFixed(1)}" width="${(bw * 0.6).toFixed(1)}" height="${h.toFixed(1)}" rx="2" fill="${STATUS_COLOR[p.status]}"/>${
          t !== null ? `<line x1="${(i * bw + bw * 0.1).toFixed(1)}" x2="${(i * bw + bw * 0.9).toFixed(1)}" y1="${t.toFixed(1)}" y2="${t.toFixed(1)}" stroke="#14233B" stroke-dasharray="3 2"/>` : ""
        }<text x="${(i * bw + bw / 2).toFixed(1)}" y="${(H - h - 3).toFixed(1)}" text-anchor="middle">${mmss(p.seconds)}</text>${p.hrDrop60 !== null ? `<text x="${(i * bw + bw / 2).toFixed(1)}" y="${H + 10}" text-anchor="middle">−${p.hrDrop60}</text>` : ""}`;
      })
      .join("")}
  </svg><p class="muted small">Zahl oben = echte Pause · Strich = Satzpause${anyHr ? " · Zahl unten = Pulsabfall in 60 s" : " · Pulsabfall nur mit Brustgurt bzw. Uhr-Puls"}</p>`;
}

function spark(values) {
  if (values.length < 2) return "–";
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const pts = values.map((v, i) => `${((i / (values.length - 1)) * 56).toFixed(1)},${(18 - ((v - lo) / Math.max(0.1, hi - lo)) * 14).toFixed(1)}`);
  return `<svg width="60" height="22" viewBox="-2 0 60 22" aria-hidden="true"><polyline fill="none" stroke="#2B59C3" stroke-width="1.5" points="${pts.join(" ")}"/></svg>`;
}

function muscleBars(a) {
  const rows = a.week.length ? a.week : a.muscles.map((m) => ({ ...m, target: 0 }));
  if (!rows.length) return `<p class="muted small">Keine Muskelgruppen zugeordnet.</p>`;
  const max = Math.max(...rows.map((r) => Math.max(r.sets, r.target)), 1);
  return `${rows
    .map((r) => {
      const today = a.muscles.find((m) => m.id === r.id)?.sets ?? 0;
      return `<div class="lw-muscle"><span>${esc(r.label)}</span><span class="lw-muscle__bar"><i class="lw-muscle__week" style="width:${(((r.sets - today) / max) * 100).toFixed(1)}%"></i><i class="lw-muscle__today" style="width:${((today / max) * 100).toFixed(1)}%"></i>${r.target > 0 ? `<b style="left:${((r.target / max) * 100).toFixed(1)}%"></b>` : ""}</span><span>${String(r.sets).replace(".", ",")}${r.target > 0 ? `/${r.target}` : ""}</span></div>`;
    })
    .join("")}<p class="muted small">Dunkel = diese Einheit, hell = übrige Woche, Strich = Wochenziel</p>`;
}

/** iCoach-Text erstellen und lokal speichern */
export function createCoach(S, db, log, exercises, machines, focus, workoutId) {
  const prev = S.lwSel;
  S.lwSel = workoutId;
  const A = D.workoutAnalysis;
  const row = db.workouts.find((w) => w.id === workoutId);
  if (!row || !A) return;
  const w = P.workoutOf(db, row);
  let heart = null;
  try {
    const h = workoutHeartOf(S.catalog, w);
    if (h) heart = { kind: h.kind === "day" ? "day" : "exercise", start: h.start, points: h.points ?? [], hrAvg: h.hrAvg ?? null, hrMax: h.hrMax ?? null };
  } catch {
    heart = null;
  }
  const a = A.analyzeWorkout({
    workout: {
      id: w.id,
      date: w.date,
      title: w.title,
      startTime: w.startTime,
      durationMin: w.durationMin,
      perceivedExertion: w.perceivedExertion,
      exercises: w.exercises.map((e) => ({ exerciseId: e.exerciseId, name: e.exerciseName, restSeconds: e.restSeconds ?? null, timing: e.timing ?? null })),
    },
    log,
    heart,
    exercises,
    machines,
    focus,
    targets: D.parseMuscleMapSettings(db.settings.get(D.MUSCLE_MAP_SETTINGS_KEY) ?? null).targets,
    context: contextOf(db, w),
  });
  const all = localCoach(S);
  all[workoutId] = { text: A.coachText(a), fingerprint: a.fingerprint, createdAt: new Date().toISOString() };
  store.set(LOCAL_KEY, all).catch(() => undefined);
  S.lwSel = prev ?? workoutId;
}

/** Zeit in Pulszonen (1.296.0, wie PC 1.0.355) */
function zoneBarHtml(c) {
  const total = c.zoneSeconds.reduce((x, y) => x + y, 0);
  if (total <= 0) return "";
  const colors = D.cardioAnalysis.ZONE_COLORS;
  const src = c.zoneSource === "curve" ? "aus der Pulskurve" : "aus den Cardio-Blöcken (Ø Puls je Block)";
  return `<h4>Zeit in Pulszonen</h4><div class="lw-zone-bar" role="img" aria-label="Zeit je Pulszone">${c.zoneSeconds
    .map((sec, i) => (sec > 0 ? `<i style="flex-grow:${sec};background:${colors[i]}"></i>` : ""))
    .join("")}</div><p class="muted small">${c.zoneSeconds
    .map((sec, i) => (sec > 0 ? `Z${i + 1} ${Math.round(sec / 60)} min` : ""))
    .filter(Boolean)
    .join(" · ")} · ${src}</p>`;
}

/** Cardio-Blöcke gegenüber der letzten Einheit derselben Art */
function cardioTableHtml(c) {
  const C = D.cardioAnalysis;
  return `<h4>Cardio gegenüber letztem Mal</h4>
    <div class="table-scroll"><table class="lw-perf"><thead><tr><th>Block</th><th>Ø</th><th>Je Schlag</th><th>Δ</th></tr></thead><tbody>
      ${c.blocks
        .map(
          (b) =>
            `<tr><td>${esc(b.name)}<br><span class="muted small">${mmss(b.durationSeconds)}</span></td><td>${b.powerAvg !== null ? `${b.powerAvg} W` : b.speedKmh !== null ? `${String(b.speedKmh).replace(".", ",")} km/h` : "–"}</td><td>${b.efficiency !== null ? `${String(b.efficiency.toFixed(2)).replace(".", ",")} ${b.unit}` : "–"}</td><td class="${tone(b.efficiencyDeltaPct)}">${pct(b.efficiencyDeltaPct)}</td></tr>`,
        )
        .join("")}
    </tbody></table></div>
    <details class="lw-info"><summary aria-label="Erklärung Leistung je Herzschlag">ⓘ Je Schlag</summary><span class="small">${esc(C.EFFICIENCY_INFO)}</span></details>`;
}

/** Pulskurve über die ganze Einheit mit Zonenbändern und Blöcken (aus Vorschlag B) */
function heartCurveHtml(a, cardio, cardioIds, zones) {
  const pts = (a.heart?.points ?? []).filter(([s]) => s >= 0);
  if (pts.length < 2) return "";
  const colors = D.cardioAnalysis.ZONE_COLORS;
  const W = 360;
  const H = 80;
  const end = Math.max(a.totalSeconds, pts[pts.length - 1][0]);
  const x = (s) => (Math.max(0, s) / Math.max(1, end)) * W;
  const full = zones.length >= 5 && zones.every((z) => z) ? zones : null;
  const bpm = pts.map((p) => p[1]);
  const lo = Math.min(...bpm, full ? full[0].from : Infinity) - 5;
  const hi = Math.max(...bpm, full ? Math.min(full[4].to, Math.max(...bpm) + 10) : -Infinity) + 5;
  const y = (b) => 4 + (1 - (b - lo) / Math.max(1, hi - lo)) * (H - 8);
  const bands = full
    ? full
        .map((z, i) => {
          const top = y(Math.min(hi, i === 4 ? hi : z.to));
          const bottom = y(Math.max(lo, z.from));
          return bottom > top ? `<rect x="0" y="${top.toFixed(1)}" width="${W}" height="${(bottom - top).toFixed(1)}" fill="${colors[i]}" opacity="0.14"/>` : "";
        })
        .join("")
    : "";
  const strips =
    !a.noTimes && a.blocks?.length
      ? `<div class="lw-hz-strips">${a.blocks
          .map((b) => {
            const isCardio = cardioIds.has(a.exercises[b.exerciseIndex]?.exerciseId ?? "");
            return `<span class="lw-hz-strip${isCardio ? " lw-hz-strip--cardio" : ""}" style="left:${((x(b.start) / W) * 100).toFixed(1)}%;width:${((Math.max(3, x(b.end) - x(b.start)) / W) * 100).toFixed(1)}%"></span>`;
          })
          .join("")}</div>`
      : "";
  const drops = a.pauses.map((p) => p.hrDrop60).filter((v) => v !== null && v !== undefined);
  const recovery = drops.length ? Math.round(drops.reduce((s, v) => s + v, 0) / drops.length) : null;
  const facts = [
    full ? "Bänder = Zonen 1–5" : "",
    !a.noTimes ? `<span><i class="lw-hz-key lw-hz-key--cardio"></i>Cardio</span><span><i class="lw-hz-key"></i>Kraft</span>` : "",
    cardio?.share !== null && cardio?.share !== undefined ? `Cardio-Anteil ${Math.round(cardio.share * 100)} %` : "",
    cardio?.trimp !== null && cardio?.trimp !== undefined ? `Belastung ${cardio.trimp}` : "",
    recovery !== null ? `Puls-Erholung Ø −${recovery} in 60 s` : "",
  ].filter(Boolean);
  return `<h4>Puls über die Einheit</h4><svg class="lw-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Pulskurve mit Trainingszonen">${bands}<polyline fill="none" stroke="#D9480F" stroke-width="1.5" points="${pts
    .map(([s, b]) => `${x(s).toFixed(1)},${y(b).toFixed(1)}`)
    .join(" ")}"/></svg>${strips}<div class="lw-legend">${facts.map((f) => (f.startsWith("<span") ? f : `<span>${f}</span>`)).join("")}</div>${
    cardio?.trimp !== null && cardio?.trimp !== undefined
      ? `<details class="lw-info"><summary aria-label="Erklärung Belastung">ⓘ Belastung</summary><span class="small">${esc(D.cardioAnalysis.TRIMP_INFO)}</span></details>`
      : ""
  }`;
}
