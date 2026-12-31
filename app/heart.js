// Jumyō Stark Prinzip Mobil – Health → Heart und Sleep → Gemessene Nächte (1.42.0, erweitert 1.43.0 und 1.44.0), gleiche
// Inhalte und Rechnungen wie am PC (HeartTab.tsx, MeasuredSleepCard.tsx, RecoveryTodayCard.tsx,
// BiosensingCard.tsx, WatchLoadCard.tsx, WatchAssociationsCard.tsx; Rechnungen in wearabledata.js aus
// src/domain/wearable.ts und wearableMore.ts). Daten aus dem PC-Export: heart_rate_day, wearable_sleep,
// wearable_recovery, wearable_exercise, wearable_day, wearable_sleepwise, wearable_biosensing (am PC
// über Settings → Polar synchronisiert); Tageskontext aus caffeine_intake, meal, supplement_intake.

import { ROW_ICONS } from "./rowicons.js";
import * as D from "./pcdomain.js";
import * as W from "./wearabledata.js";
import { buildDb, today } from "./diary.js";
import { cycleBands } from "./cyclebands.js";
import { COLOR, esc, infoMark, trendSvg } from "./pcview.js";
import { icon } from "./nav.js";
import { heartOn } from "./trainingstats.js";
import { watchAdoptHtml, watchEditHtml, watchSwipeAttrs } from "./watchparity.js";
import { spiroTests } from "./spiroview.js";
import * as IB from "./insightbars.js";

const DAY_MS = 86400000;
const shift = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
const num = (v, d = 0) => (v === null || v === undefined ? "–" : D.formatNumber(v, d));
const dur = (min) => (min === null || min === undefined || !Number.isFinite(min) ? "–" : D.formatDuration(min));
const note = (t) => `<p class="card__note">${t}</p>`;

// ------------------------------------------------------------------ Erklärungen je Kachel (1.226.0 wie PC 1.0.293)

/**
 * Kachel von „Eine Nacht im Detail“ mit Info-Knopf: `[key, Wert-HTML, Beschriftung]`. Der Knopf öffnet unter der
 * Reihe, was das Feld misst, wie der Wert zu deuten ist und wie man ihn beeinflusst (Texte aus
 * src/domain/nightInfo.ts über wearabledata.js). `open` = Schlüssel der offenen Erklärung.
 */
function infoTile([key, value, label], open) {
  const has = !!W.nightInfo(key);
  return `<div${has ? ' class="stat-tile--info"' : ""}><b>${value}</b><span>${esc(label)}</span>${
    has
      ? `<button class="stat-info" data-act="night-info" data-arg="${esc(key)}" aria-expanded="${open === key}" aria-label="Erklärung: ${esc(label)}">${icon("info")}</button>`
      : ""
  }</div>`;
}

function infoRow(tiles, open) {
  if (!tiles.length) return "";
  const keys = tiles.map((t) => t[0]);
  const info = open && keys.includes(open) ? W.nightInfo(open) : null;
  const label = info ? tiles.find((t) => t[0] === open)[2] : "";
  return `<div class="stat stat--wide">${tiles.map((t) => infoTile(t, open)).join("")}</div>${
    info
      ? `<div class="night-info" role="note" aria-label="Erklärung: ${esc(label)}"><p class="night-info__title">${esc(label)}</p>${["what", "means", "influence"]
          .map((k) => `<p><strong>${esc(W.NIGHT_INFO_HEADS[k])}</strong> ${esc(info[k])}</p>`)
          .join("")}</div>`
      : ""
  }`;
}

/** Zeilen aus dem PC-Export (snake_case) → Felder wie am PC (camelCase). */
const camel = (row) => Object.fromEntries(Object.entries(row).map(([k, v]) => [k.replace(/_([a-z])/g, (_, c) => c.toUpperCase()), v]));

function rows(catalog, table) {
  return (catalog?.pc?.[table] ?? []).map(camel);
}

/** Alles Gemessene aus dem Export (Herzfrequenz mit Einzelwerten). */
export function wearableOf(catalog) {
  const heart = rows(catalog, "heart_rate_day").map((h) => {
    let samples = [];
    try {
      samples = typeof h.samples === "string" ? JSON.parse(h.samples) : h.samples ?? [];
    } catch {
      samples = [];
    }
    return { ...h, samples };
  });
  const sort = (a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
  return {
    heart: heart.sort(sort),
    sleep: rows(catalog, "wearable_sleep").sort(sort),
    recovery: rows(catalog, "wearable_recovery").sort(sort),
    // gelöschte Trainings der Uhr (1.271.0, `hidden`) bleiben nur als Löschvermerk
    exercises: rows(catalog, "wearable_exercise").filter((r) => !r.hidden).sort(sort),
    days: rows(catalog, "wearable_day").sort(sort),
    sleepwise: rows(catalog, "wearable_sleepwise").sort(sort),
    biosensing: rows(catalog, "wearable_biosensing").sort(sort),
    context: contextOf(catalog),
  };
}

/** Tageskontext wie `wearable_data::day_context` am PC (Koffein, letzte Mahlzeit, Supplements). */
function contextOf(catalog) {
  const pc = catalog?.pc ?? {};
  const days = new Map();
  const day = (date) => {
    if (!days.has(date)) days.set(date, { date, caffeineMg: null, caffeineLast: null, mealLast: null, supplements: [] });
    return days.get(date);
  };
  for (const c of pc.caffeine_intake ?? []) {
    if (!c.date || typeof c.mg !== "number") continue;
    const d = day(c.date);
    d.caffeineMg = (d.caffeineMg ?? 0) + c.mg;
    if (c.time && (!d.caffeineLast || c.time > d.caffeineLast)) d.caffeineLast = c.time;
  }
  for (const m of pc.meal ?? []) {
    if (!m.date || !m.time) continue;
    const d = day(m.date);
    if (!d.mealLast || m.time > d.mealLast) d.mealLast = m.time;
  }
  for (const i of pc.supplement_intake ?? []) {
    const name = (i.name ?? "").trim();
    if (!i.date || !name) continue;
    const d = day(i.date);
    if (!d.supplements.includes(name)) d.supplements.push(name);
  }
  for (const d of days.values()) d.supplements.sort();
  return [...days.values()].sort((a, b) => (a.date < b.date ? -1 : 1));
}

// Seit 1.44.0 „±0“ statt „−0“, wenn der gerundete Unterschied null ist
const signed = (v, d = 0) => (v === null || v === undefined ? "–" : W.signedText(v, d));

const RECOVERY_INFO =
  "Je Messung: Wert, Lage im Normalbereich laut Polar (Band), dein Durchschnitt der 28 Tage davor (feiner Strich) und der Unterschied dazu (Δ Ø; ▲ günstig, ▼ ungünstig, ohne Pfeil ohne Wertung). Nur Messwerte deiner Uhr – keine Bewertung durch Jumyō Stark Prinzip. Unter 14 eigenen Vergleichstagen rechnet der Unterschied gegen das Polar-Mittel („Polar“). pNN50: Anteil aufeinanderfolgender Herzschläge mit mehr als 50 ms Unterschied. Darunter Polars eigene Einstufung: Nightly Recharge (Stufe 1–6) aus Nervensystem und Schlaf (je 1–5, 3 = üblich), dazu Belastungsstatus und Wachheit.";

const RATING_ICONS = { ans: ROW_ICONS.steps, sleep: ROW_ICONS.moon, load: ROW_ICONS.protein, alert: ROW_ICONS.sun };

/** Polars Einstufung des Tages (Variante C, wie PolarRatings.tsx am PC): Ring, zwei Leisten, Kacheln */
function polarRatingsHtml(ratings) {
  const { head, parts, tiles } = W.ratingLayout(ratings);
  if (!head && !tiles.length) return "";
  const LEN = 2 * Math.PI * 44;
  const GAP = 5;
  // feste Trennstelle: die automatische Silbentrennung greift nicht überall, das Wort ragte in den Ring (28.12.2026)
  const ring = (r) => {
    const part = (LEN * 0.75 - (r.steps - 1) * GAP) / r.steps;
    const arcs = Array.from({ length: r.steps }, (_, i) => `<circle class="prate__arc${i < r.step ? " is-on" : ""}" cx="54" cy="54" r="44" stroke-dasharray="${part.toFixed(2)} ${(LEN - part).toFixed(2)}" transform="rotate(${(135 + ((i * (part + GAP)) / LEN) * 360).toFixed(2)} 54 54)"/>`).join("");
    return `<div class="prate__ring" role="img" aria-label="${esc(`${r.value}, Stufe ${r.step} von ${r.steps}`)}"><svg viewBox="0 0 108 100" aria-hidden="true">${arcs}</svg><span class="prate__result${r.value.length > 4 ? " is-long" : ""}"><b>${esc(r.value.replace("beeinträchtigt", "beein\u00ADträchtigt"))}</b><small>${r.step} von ${r.steps}</small></span></div>`;
  };
  const partHtml = (r) => `<div class="prate__part"><span>${RATING_ICONS[r.key]} ${r.key === "ans" ? "Nervensystem" : "Schlaf"}</span><b>${esc(r.value)}</b><span class="prate__steps" role="img" aria-label="Stufe ${r.step} von ${r.steps}">${Array.from({ length: r.steps }, (_, i) => `<i${i < r.step ? ' class="is-on"' : ""}></i>`).join("")}</span></div>`;
  const tile = (r) => `<div class="prate__tile prate__tile--${r.tone}"><span class="prate__icon">${RATING_ICONS[r.key]}</span><span class="prate__text"><small>${esc(r.label)}</small><b>${esc(r.value)}</b>${r.note ? `<small>${esc(r.note)}</small>` : ""}</span></div>`;
  return `<div class="prate">${head ? `<div class="prate__head">${ring(head)}<div class="prate__parts"><b>${esc(head.label)}</b>${parts.map(partHtml).join("")}</div></div>` : ""}${tiles.length ? `<div class="prate__tiles">${tiles.map(tile).join("")}</div>` : ""}</div>`;
}

/** Gemessene Erholung der letzten Nacht gegen den eigenen Durchschnitt (wie RecoveryTodayCard). */
export function recoveryTodayHtml(w, day) {
  const rows_ = W.recoveryToday(w, day);
  const labels = W.polarDayLabels(w, day);
  if (rows_.every((r) => r.today === null) && !labels.length) return "";
  // Heute noch ohne Messung der Nacht: nicht „–“ oder 0 zeigen (wie PC 1.0.192)
  const pending = day === today();
  // 1.377.4 (wie PC 1.0.465): eine Zeile je Messung mit Band (Normalbereich Polar, Ø 28 Tage, heute)
  const anyPolar = rows_.some((r) => r.polar);
  const range = (r) =>
    r.polar
      ? r.polar.low !== null && r.polar.high !== null
        ? `${num(Math.min(r.polar.low, r.polar.high), r.digits)}–${num(Math.max(r.polar.low, r.polar.high), r.digits)} ${r.unit}`
        : `Ø ${num(r.polar.mean, r.digits)} ${r.unit}`
      : "–";
  const withValue = rows_.filter((r) => r.today !== null);
  const missing = rows_.filter((r) => r.today === null);
  return `<section class="card recovery-today"><div class="wo-head"><h3>Gemessene Erholung heute ${infoMark(RECOVERY_INFO)}</h3></div>
    ${IB.recoveryBandsHtml(withValue, { anyPolar, fmt: num, signed, range })}
    ${missing.length ? `<p class="muted small rband__missing">${pending ? "Noch nicht synchronisiert" : "Ohne Wert"}: ${missing.map((r) => esc(r.label)).join(", ")}</p>` : ""}
    ${polarRatingsHtml(labels)}
  </section>`;
}

/**
 * Herzfrequenz eines Trainings (Sekunde, bpm) vor den Zonen der Uhr (wie HeartZonesChart am PC, 1.262.0):
 * links Schläge/min an den Zonengrenzen, rechts % HFmax (HFmax = obere Grenze der höchsten Zone).
 */
function exerciseSvg(points, bands = []) {
  const scale = W.hrScale(points, bands);
  if (points.length < 2 || !scale) return "";
  const { lo, hi, ticks, hrMax } = scale;
  const Wd = 340;
  const H = bands.length ? 170 : 120;
  const L = 34;
  const R = hrMax ? 36 : 6;
  const T = 8;
  const B = 18;
  const end = points[points.length - 1].second || 1;
  const x = (sec) => L + (sec / end) * (Wd - L - R);
  const y = (v) => T + (1 - (Math.min(hi, Math.max(lo, v)) - lo) / (hi - lo)) * (H - T - B);
  const line = points.map((p) => `${x(p.second).toFixed(1)},${y(p.bpm).toFixed(1)}`).join(" ");
  const label = hrMax
    ? `Herzfrequenz im Training vor den Zonen der Uhr, maximale Herzfrequenz ${hrMax} Schläge pro Minute`
    : "Herzfrequenz im Training";
  return `<svg class="pc-chart" viewBox="0 0 ${Wd} ${H}" role="img" aria-label="${label}">
    ${bands
      .map((b) => `<rect class="hr-band hr-band--z${Math.min(5, Math.max(1, b.zone))}" x="${L}" width="${Wd - L - R}" y="${y(b.upper).toFixed(1)}" height="${(y(b.lower) - y(b.upper)).toFixed(1)}"/>`)
      .join("")}
    ${ticks
      .map(
        (v) =>
          `<line x1="${L}" x2="${Wd - R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" class="grid"/><text x="${L - 4}" y="${(y(v) + 3).toFixed(1)}" text-anchor="end">${num(v)}</text>${
            hrMax ? `<text x="${Wd - R + 4}" y="${(y(v) + 3).toFixed(1)}">${W.percentOfMax(v, hrMax)} %</text>` : ""
          }`,
      )
      .join("")}
    <polyline points="${line}" fill="none" stroke="${COLOR.body}" stroke-width="1.5" stroke-linejoin="round"/>
    <text x="${L}" y="${H - 4}">0 min</text><text x="${Wd - R}" y="${H - 4}" text-anchor="end">${num(end / 60)} min</text>
  </svg>`;
}

/** Verbrauchte Energie und ihre Quellen laut Uhr (wie EnergySourcesBlock am PC, 1.262.0). */
function energySourcesHtml(e) {
  const energy = W.energySources(e);
  if (!energy) return "";
  const shown = energy.parts.filter((p) => p.pct > 0);
  return `<h4 class="logs-sub">Verbrauchte Energie${energy.kcal !== null ? ` · ${num(energy.kcal)} kcal` : ""}</h4>
    ${
      shown.length
        ? `<div class="goal-bar goal-bar--energy energy-split" role="img" aria-label="${esc(energy.parts.map((p) => `${p.label} ${num(p.pct)} %`).join(", "))}">${shown
            .map((p) => `<span class="goal-bar__fill energy-split__seg--${p.key}" style="flex-grow:${p.pct}"></span>`)
            .join("")}</div>`
        : ""
    }
    <div class="stat energy-parts">${energy.parts
      .map((p) => `<div class="energy-parts__item energy-parts__item--${p.key}"><b>${num(p.pct)} %</b><span>${esc(p.label).replace("Kohlenhydrate", "Kohlen&shy;hydrate")}</span>${p.kcal !== null ? `<span>${num(p.kcal)} kcal</span>` : ""}</div>`)
      .join("")}</div>
    <p class="muted small">Anteile laut Polar, geschätzt aus Herzfrequenz und Körperangaben – nicht gemessen. Min. HF liest die App aus dem Verlauf ab.</p>`;
}

// ------------------------------------------------------------------ Energiekurve (1.262.0, wie PC EnergyCurveChart)

const RESTING_HR_ID = "00000000-0000-7000-8000-000000000018";
let curveCtx = null;

/** Ruhepuls, VO2max, HFmax, Spiroergometrie und Abstand Lauf ↔ Rad für die Kurve (wie loadCurveContext am PC). */
function buildCurveCtx(exercises) {
  try {
    const db = buildDb();
    const rows = (id) => (db.bodyByMetric?.get(id) ?? []).map((r) => ({ date: r.date, value: Number(r.value) }));
    const custom = Number.parseInt(String(db.settings.get("heart.max") ?? "").trim(), 10);
    let tests = [];
    try {
      tests = spiroTests();
    } catch {
      tests = [];
    }
    return {
      restingHr: rows(RESTING_HR_ID),
      vo2max: rows(D.spiro.VO2MAX_METRIC_ID),
      hrMax: Number.isFinite(custom) ? custom : heartOn(db, today()).zones[4]?.effective?.to ?? null,
      spiro: tests,
      disciplineOffset: D.heartDiscipline.parseHeartDiscipline(db.settings.get(D.heartDiscipline.HEART_DISCIPLINE_KEY) ?? null).offset,
      exercises,
    };
  } catch (err) {
    console.error(err);
    return null;
  }
}

function energyCurveHtml(e) {
  if (!curveCtx) return "";
  const c = D.energyCurve.exerciseCurve(e, curveCtx);
  if (!c || c.minutes.length < 2) return "";
  const Wd = 340, Hh = 150, L = 28, R = 8, T = 8, B = 18;
  const mins = c.minutes;
  const end = mins[mins.length - 1].minute || 1;
  const start = mins[0].minute;
  const max = Math.max(1, ...mins.map((m) => Math.max(m.carbs, m.fat, m.protein)));
  const x = (m) => L + ((m - start) / (end - start || 1)) * (Wd - L - R);
  const y = (v) => T + (1 - v / max) * (Hh - T - B);
  const line = (k, color, w = 2) => `<polyline points="${mins.map((m) => `${x(m.minute).toFixed(1)},${y(m[k]).toFixed(1)}`).join(" ")}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linejoin="round"/>`;
  const hasProtein = c.totals.protein > 0.05;
  const source = c.spiroDate ? `aus deiner Spiroergometrie vom ${D.formatDate(c.spiroDate)}` : D.energyCurve.CURVE_SOURCE_LABELS[c.source];
  const facts = [
    c.crossoverHr !== null && `Wechselpunkt Fett → Kohlenhydrate ca. ${c.crossoverHr} /min`,
    source,
    c.source === "spiro" && c.watchKcal !== null && `Summe ${num(c.totals.kcal)} kcal (Uhr: ${num(c.watchKcal)} kcal)`,
    c.clamped && "Anteil der Uhr nur annähernd erreichbar",
    ...c.assumed,
  ].filter(Boolean);
  return `<h4 class="logs-sub">kcal je Minute nach Quelle (geschätzt)</h4>
    <svg class="pc-chart" viewBox="0 0 ${Wd} ${Hh}" role="img" aria-label="Geschätzte kcal je Minute aus Kohlenhydraten, Fett und Eiweiß">
      <line x1="${L}" x2="${Wd - R}" y1="${y(0)}" y2="${y(0)}" class="grid"/><line x1="${L}" x2="${Wd - R}" y1="${y(max / 2).toFixed(1)}" y2="${y(max / 2).toFixed(1)}" class="grid"/>
      <text x="${L - 4}" y="${y(max) + 3}" text-anchor="end">${num(max)}</text><text x="${L - 4}" y="${(y(max / 2) + 3).toFixed(1)}" text-anchor="end">${num(max / 2, 1)}</text>
      ${line("carbs", COLOR.carbs)}${line("fat", COLOR.fat)}${hasProtein ? line("protein", COLOR.protein, 1.5) : ""}
      <text x="${L}" y="${Hh - 4}">${start}′</text><text x="${Wd - R}" y="${Hh - 4}" text-anchor="end">${end}′</text>
    </svg>
    <p class="muted small energy-curve-legend"><span class="swatch" style="background:var(--c-carbs)"></span> Kohlenhydrate · <span class="swatch" style="background:var(--c-fat)"></span> Fett${hasProtein ? ` · <span class="swatch" style="background:var(--c-protein)"></span> Eiweiß` : ""} (kcal/min)</p>
    <p class="muted small">${esc(facts.join(" · "))}</p>
    <p class="muted small card-info">Schätzung, keine Messung: Belastung je Minute aus der Herzfrequenzreserve, kcal je Minute aus der geschätzten Sauerstoffaufnahme (Summe = kcal der Uhr), Fettanteil als S-Kurve, abgestimmt auf den Anteil der Uhr. Mit eingetragener Spiroergometrie (Body &amp; Longevity → Überblick) gelten deine gemessenen Stufen.</p>`;
}

function exerciseItem(e) {
  const zones = W.exerciseZones(e.zones);
  const hr = W.exerciseHr(e.hrSamples);
  const stats = W.exerciseHrStats(hr);
  const total = zones.reduce((a, z) => a + z.seconds, 0);
  const facts = [
    e.device && `Gerät: ${e.device}`,
    e.trainingLoad != null && `Trainingsbelastung ${num(e.trainingLoad)}`,
    e.cardioLoad != null && `Cardio Load ${num(e.cardioLoad)}`,
    e.muscleLoad != null && `Muskelbelastung ${num(e.muscleLoad)}`,
    e.distanceM != null && e.distanceM > 0 && `${num(e.distanceM / 1000, 2)} km`,
    e.rrRmssd != null && `HRV im Training (RMSSD) ${num(e.rrRmssd)} ms`,
    e.workoutId && "als Trainingseinheit übernommen",
  ].filter(Boolean);
  const tiles = [
    e.durationS != null && [dur(e.durationS / 60), "Dauer"],
    [`${num(e.hrAvg ?? stats?.avg ?? null)} /min`, "Ø HF"],
    [`${num(stats?.min ?? null)} /min`, "Min. HF"],
    [`${num(e.hrMax ?? stats?.max ?? null)} /min`, "Max. HF"],
    e.calories != null && [`${num(e.calories)} kcal`, "Kalorien"],
  ].filter(Boolean);
  return `<li><details class="watch-ex"><summary class="meal-item"${watchSwipeAttrs(e)}><span><b>${esc(W.sportLabel(e.sport, e.detailedSport))}</b><br><span class="muted small">${esc(D.formatDate(e.date))}${e.startTime && e.startTime.length >= 16 ? `, ${esc(e.startTime.slice(11, 16))} Uhr` : ""} · ${dur(e.durationS != null ? e.durationS / 60 : null)}</span></span><span class="muted small">Ø ${num(e.hrAvg)} / max ${num(e.hrMax)}</span></summary>
    <div class="stat watch-ex__stats">${tiles.map(([v, l]) => `<div><b>${v}</b><span>${esc(l)}</span></div>`).join("")}</div>
    ${exerciseSvg(hr, W.zoneBands(zones))}
    ${
      zones.length && total > 0
        ? `<div class="goal-bar goal-bar--energy" role="img" aria-label="Zeit in den Zonen">${zones
            .map((z) => `<span class="goal-bar__fill" style="width:${((z.seconds / total) * 100).toFixed(1)}%;background:var(--zone${Math.min(5, Math.max(1, z.zone))})"></span>`)
            .join("")}</div><p class="muted small">${zones
            .map((z) => `Zone ${z.zone}: ${Math.floor(z.seconds / 60)}:${String(Math.round(z.seconds % 60)).padStart(2, "0")} min (${num((z.seconds / total) * 100)} %)`)
            .join(" · ")}</p>`
        : ""
    }
    ${energySourcesHtml(e)}
    ${energyCurveHtml(e)}
    <p class="muted small">${facts.length ? esc(facts.join(" · ")) : "Keine weiteren Angaben der Uhr."}</p>
    ${watchAdoptHtml(e)}
  </details>${watchEditHtml(e)}</li>`;
}

/** Belastung laut Uhr (wie WatchLoadCard am PC). */
function loadHtml(w, from) {
  const points = W.loadSeries(w.days).filter((p) => p.date >= from);
  if (!points.length) return "";
  const last = points[points.length - 1];
  const loads = points.filter((p) => p.load !== null).map((p) => ({ date: p.date, value: p.load }));
  return `<section class="card"><div class="wo-head"><h3>Belastung laut Uhr</h3></div>
    <div class="stat stat--wide">
      <div><b>${num(last.strain, 1)}</b><span>kurzfristige Belastung</span></div>
      <div><b>${num(last.tolerance, 1)}</b><span>Belastbarkeit</span></div>
      <div><b>${num(last.ratio, 2)}</b><span>Verhältnis</span></div>
    </div>
    ${last.status && last.status !== "LOAD_STATUS_NOT_AVAILABLE" ? `<p class="muted small">Status laut Polar (${esc(D.formatDate(last.date))}): <strong>${esc(W.polarLabel(last.status))}</strong></p>` : ""}
    ${loads.length > 1 ? trendSvg(loads, { color: COLOR.training, decimals: 0, height: 150, label: "Cardio Load je Tag" }) : ""}
    ${note("Rechenwerte von Polar aus der Herzfrequenz deiner Trainings. Verhältnis = kurzfristige Belastung ÷ Belastbarkeit.")}
  </section>`;
}

/** Temperatur, SpO2 und EKG (wie BiosensingCard am PC). */
function biosensingHtml(list) {
  if (!list.length) {
    return `<section class="card"><div class="wo-head"><h3>Temperatur, SpO2 und EKG</h3></div><p class="muted small">Noch keine Messungen. Diese Werte liefern nur Polar-Uhren mit Elixir-Sensoren (z. B. Grit X2 Pro, Vantage V3); sie erscheinen nach dem Synchronisieren am PC und dem nächsten Export.</p></section>`;
  }
  const when = (b) => `${D.formatDate(b.date)}${b.measuredAt && b.measuredAt.length >= 16 ? `, ${b.measuredAt.slice(11, 16)} Uhr` : ""}`;
  const skin = W.biosensingOf(list, "skin_temp");
  const items = [
    ...[...skin].reverse().map((b) => [`Hauttemperatur im Schlaf`, when(b), `${num(b.value, 1)} °C${b.value2 !== null ? ` (${signed(b.value2, 1)} °C)` : ""}`]),
    ...W.biosensingOf(list, "body_temp").reverse().map((b) => [`Temperaturverlauf (${W.polarLabel(b.status) ?? "–"})`, when(b), `Ø ${num(b.value, 2)} °C`]),
    ...W.biosensingOf(list, "spo2").reverse().map((b) => [`SpO2-Test${b.status ? ` · ${W.polarLabel(b.status)}` : ""}`, when(b), `${num(b.value)} %`]),
    ...W.biosensingOf(list, "ecg").reverse().map((b) => [`EKG-Test · HRV ${num(b.value2)} ms${b.status ? ` (${W.polarLabel(b.status)})` : ""}`, when(b), `${num(b.value)} /min`]),
  ];
  const dev = skin.filter((s) => s.value2 !== null).map((s) => ({ date: s.date, value: s.value2 }));
  return `<section class="card"><div class="wo-head"><h3>Temperatur, SpO2 und EKG</h3></div>
    ${dev.length > 1 ? trendSvg(dev, { color: COLOR.body, decimals: 1, height: 150, label: "Abweichung der Hauttemperatur vom Ausgangswert" }) : ""}
    <ul class="list">${items.slice(0, 40).map(([a, b, c]) => `<li class="meal-item"><span>${esc(a)}<br><span class="muted small">${esc(b)}</span></span><strong>${esc(c)}</strong></li>`).join("")}</ul>
    ${note("Messungen der Elixir-Sensoren der Uhr; Einstufungen stammen von Polar. Keine Diagnose.")}
  </section>`;
}

/** Tag und folgende Nacht (wie WatchAssociationsCard am PC, ohne Trainings- und Ernährungssummen). */
export function associationsHtml(w) {
  const targets = W.nightTargets(w);
  const nights = targets.reduce((a, t) => Math.max(a, t.series.length), 0);
  if (!nights) return "";
  const findings = W.nightAssociations(W.daySources(w.context, w.days), targets);
  const clear = findings.filter((f) => f.association.r !== null && Math.abs(f.association.r) >= 0.3);
  const supp = W.supplementComparisons(w.context, targets).sort((a, b) => Math.abs(b.difference) - Math.abs(a.difference));
  return `<section class="card"><div class="wo-head"><h3>Tag und folgende Nacht</h3></div>
    ${
      !findings.length
        ? `<p class="muted small">Noch zu wenige gemeinsame Tage (mindestens 10 Tage mit eigener Angabe und gemessener Nacht danach).</p>`
        : clear.length
          ? `${IB.correlationBarsHtml("watch-assoc", clear.slice(0, 6).map((f) => ({ label: `${f.source} → ${f.target}`, text: f.association.text, kind: "shown", r: f.association.r })), "Zusammenhänge Tag und folgende Nacht nach Stärke")}<p class="muted small causation-note">Alles Beobachtungen in deinen Daten, kein Nachweis einer Ursache.</p>`
          : `<p class="muted small">Bisher kein deutlicher Zusammenhang erkennbar (${findings.length} Vergleiche geprüft).</p>`
    }
    ${
      supp.length
        ? `<h4 class="logs-sub">Nächte nach Tagen mit und ohne Supplement</h4><ul class="list">${supp
            .slice(0, 8)
            .map((s) => `<li class="meal-item"><span>${esc(s.name)}<br><span class="muted small">${esc(s.target)}: mit ${num(s.withMean, 1)} (${s.withCount}) · ohne ${num(s.withoutMean, 1)} (${s.withoutCount})</span></span><strong>${signed(s.difference, 1)}</strong></li>`)
            .join("")}</ul>`
        : ""
    }
    ${note("Angaben eines Tages neben den Messungen der Uhr in der Nacht danach. Beobachtungen, keine Ursachen. Am PC zusätzlich mit Trainingsdauer und gegessener Energie.")}
  </section>`;
}

export function hasWearable(catalog) {
  const w = wearableOf(catalog);
  return w.heart.length + w.sleep.length + w.recovery.length > 0;
}

function compare(r, unit, digits = 0) {
  if (r.recent === null) return `<p class="muted small">In den letzten 7 Tagen keine Werte.</p>`;
  return `<p class="muted small">Letzte 7 Tage: Ø ${num(r.recent, digits)} ${unit} (${r.recentCount} Werte)${
    r.baseline !== null ? ` · 28 Tage davor: Ø ${num(r.baseline, digits)} ${unit} (${r.baselineCount} Werte)` : ""
  }${r.difference !== null ? ` · Unterschied ${signed(r.difference, digits)} ${unit}` : ""}. Vergleich nur mit deinem eigenen Verlauf (ab 3 Werten je Zeitraum).</p>`;
}

/**
 * Herzfrequenz und Schritte eines Tages auf einem 24-Stunden-Zeitstrahl (wie DayTimelineChart am PC,
 * seit 1.44.0): Schritte als Säulen je 5 Minuten (rechte Achse), Herzfrequenz als Linie (linke Achse).
 * `hide` = { hr, steps } blendet Ebenen aus.
 */
function timelineSvg(samples, stepSamples, hide = {}) {
  const rows_ = W.dayTimeline(samples ?? [], W.stepSeries(stepSamples ?? null));
  const hrPts = rows_.filter((p) => p.hr !== null);
  const stepPts = rows_.filter((p) => p.steps !== null && p.steps > 0);
  const showHr = !hide.hr && hrPts.length >= 2;
  const showSteps = !hide.steps && stepPts.length > 0;
  if (!showHr && !showSteps) return "";
  const Wd = 340;
  const H = 180;
  const L = 34;
  const R = showSteps ? 34 : 6;
  const T = 8;
  const B = 20;
  const x = (m) => L + (m / 1440) * (Wd - L - R);
  let lo = showHr ? Math.min(...hrPts.map((p) => p.hr)) - 5 : 0;
  let hi = showHr ? Math.max(...hrPts.map((p) => p.hr)) + 5 : 1;
  if (hi === lo) hi += 1;
  const y = (v) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  const maxSteps = Math.max(1, ...stepPts.map((p) => p.steps));
  const ys = (v) => T + (1 - v / maxSteps) * (H - T - B);
  const barW = Math.max(1, ((Wd - L - R) / 288) * 0.8);
  const bars = showSteps
    ? stepPts
        .map((p) => `<rect x="${x(p.minute).toFixed(1)}" y="${ys(p.steps).toFixed(1)}" width="${barW.toFixed(2)}" height="${(H - B - ys(p.steps)).toFixed(1)}" fill="${COLOR.nutrition}" fill-opacity="0.6"><title>${W.clockOf(p.minute)} · ${num(p.steps)} Schritte</title></rect>`)
        .join("")
    : "";
  // Linie mit Lücken, wo länger als 15 Minuten kein Wert vorliegt
  const parts = [];
  let cur = [];
  let prev = null;
  for (const p of hrPts) {
    if (prev !== null && p.minute - prev > 15 && cur.length) {
      parts.push(cur);
      cur = [];
    }
    cur.push(`${x(p.minute).toFixed(1)},${y(p.hr).toFixed(1)}`);
    prev = p.minute;
  }
  if (cur.length) parts.push(cur);
  const line = showHr
    ? parts.map((pp) => `<polyline points="${pp.join(" ")}" fill="none" stroke="${COLOR.body}" stroke-width="1.5" stroke-linejoin="round"/>`).join("")
    : "";
  const ticks = showHr ? [lo + 5, Math.round((lo + hi) / 2), hi - 5] : [];
  const stepTicks = showSteps ? [0, Math.round(maxSteps / 2), maxSteps] : [];
  return `<svg class="pc-chart" viewBox="0 0 ${Wd} ${H}" role="img" aria-label="Herzfrequenz und Schritte über den Tag">
    ${ticks.map((v) => `<line x1="${L}" x2="${Wd - R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" class="grid"/><text x="${L - 4}" y="${(y(v) + 3).toFixed(1)}" text-anchor="end">${num(v)}</text>`).join("")}
    ${stepTicks.map((v) => `<text x="${Wd - R + 4}" y="${(ys(v) + 3).toFixed(1)}" text-anchor="start">${num(v)}</text>`).join("")}
    ${bars}${line}
    ${[0, 360, 720, 1080, 1440].map((m) => `<text x="${x(m).toFixed(1)}" y="${H - 5}" text-anchor="${m === 0 ? "start" : m === 1440 ? "end" : "middle"}">${String(m / 60).padStart(2, "0")}:00</text>`).join("")}
  </svg>`;
}

/**
 * Übersicht → „Schritte über den Tag“ (1.45.5, wie StepsDayCard am PC): bis zu jeder Uhrzeit
 * gesammelte Schritte neben dem Median derselben Uhrzeit an den bisherigen Tagen mit Schrittverlauf
 * (bis 28 Tage zurück). `nowMinute` = jetzt (heute) bzw. 1440. Ohne Schrittverlauf leer.
 */
export function stepsDayHtml(catalog, day, nowMinute = 1440) {
  const w = wearableOf(catalog);
  const from = D.addDaysIso(day, -28);
  const todayRow = w.days.find((d) => d.date === day && d.stepSamples);
  const past = w.days.filter((d) => d.date < day && d.date >= from).map((d) => d.stepSamples);
  const c = W.stepDayCompare(todayRow?.stepSamples, past, nowMinute);
  if (!c) return "";
  const isToday = nowMinute < 1440;
  const until = c.nowMinute >= 1440 ? "bis 24:00 Uhr" : `bis ${W.clockOf(c.nowMinute)} Uhr`;
  const Wd = 340;
  const H = 170;
  const L = 40;
  const R = 8;
  const T = 8;
  const B = 20;
  const max = Math.max(100, ...c.points.map((p) => Math.max(p.today ?? 0, p.median ?? 0)));
  const nice = [500, 1000, 2000, 3000, 4000, 5000, 6000, 8000, 10000, 12000, 15000, 20000, 25000, 30000, 40000, 50000].find((v) => v >= max) ?? Math.ceil(max / 10000) * 10000;
  const x = (m) => L + (m / 1440) * (Wd - L - R);
  const y = (v) => T + (1 - v / nice) * (H - T - B);
  const path = (key) =>
    c.points
      .filter((p) => p[key] !== null)
      .map((p, k) => `${k ? "L" : "M"}${x(p.minute).toFixed(1)},${y(p[key]).toFixed(1)}`)
      .join(" ");
  const med = path("median");
  const tod = path("today");
  const diff = c.todayNow !== null && c.medianNow !== null && c.medianNow > 0 ? c.todayNow - c.medianNow : null;
  const label = isToday ? "Heute" : "An diesem Tag";
  return `<section class="card ov-card card--training" data-card="wearable-steps"><div class="wo-head"><h3>Schritte über den Tag</h3><span class="tag">${isToday ? "Heute" : esc(D.formatDate(day))}</span></div>
    <div class="level-metrics">
      <div><span class="muted small">${label} ${until}</span><strong class="level-big">${num(c.todayNow)}</strong></div>
      <div><span class="muted small">Median ${until} (${c.days} Tage)</span><strong>${num(c.medianNow)}</strong></div>
      ${diff !== null ? `<div><span class="muted small">Unterschied zum Median</span><strong>${diff > 0 ? "+" : diff < 0 ? "−" : "±"}${num(Math.abs(diff))}</strong></div>` : ""}
    </div>
    <svg class="pc-chart" viewBox="0 0 ${Wd} ${H}" role="img" aria-label="Gesammelte Schritte ${until} neben dem Median der bisherigen Tage">
      ${[0, nice / 2, nice].map((v) => `<line x1="${L}" x2="${Wd - R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" class="grid"/><text x="${L - 4}" y="${(y(v) + 3).toFixed(1)}" text-anchor="end">${num(v)}</text>`).join("")}
      ${isToday ? `<line x1="${x(c.nowMinute).toFixed(1)}" x2="${x(c.nowMinute).toFixed(1)}" y1="${T}" y2="${H - B}" class="steps-now"/>` : ""}
      ${med ? `<path d="${med}" fill="none" stroke="${COLOR.ink}" stroke-opacity=".55" stroke-width="1.5" stroke-dasharray="5 4"/>` : ""}
      ${tod ? `<path d="${tod}" fill="none" stroke="${COLOR.training}" stroke-width="2.5" stroke-linejoin="round"/>` : ""}
      ${[0, 360, 720, 1080, 1440].map((m) => `<text x="${x(m).toFixed(1)}" y="${H - 5}" text-anchor="${m === 0 ? "start" : m === 1440 ? "end" : "middle"}">${String(m / 60).padStart(2, "0")}:00</text>`).join("")}
    </svg>
    <ul class="legend"><li><span class="swatch" style="background:${COLOR.training}"></span>${label} gesammelt</li><li><span class="swatch" style="background:${COLOR.ink};opacity:.55"></span>Median derselben Uhrzeit</li></ul>
    <p class="muted small card-info">Gemessene Schritte deiner Uhr im 5-Minuten-Raster. Median = mittlerer Wert der bisherigen Tage mit Schrittverlauf (bis 28 Tage zurück, ab ${W.MIN_STEP_DAYS} Tagen) zur selben Uhrzeit – Vergleich mit dir selbst, keine Bewertung.</p>
  </section>`;
}

/** Health → Heart. `state` = { days, day } aus dem App-Zustand. */
export function heartTabHtml(catalog, state = {}) {
  const t = today();
  const days = state.days ?? 28;
  const from = shift(t, -(days - 1));
  const w = wearableOf(catalog);
  if (w.heart.length + w.sleep.length + w.recovery.length === 0) {
    return `<section class="card"><div class="empty-state"><p><strong>Noch keine Herzdaten</strong></p><p class="muted small card__note">Herzfrequenz über den Tag, Nachtwerte und die Zeit in deinen Trainingszonen kommen von einer Uhr: am PC per Abgleich (Import/Export → Polar) oder als Datei (Import/Export → Geräte-Import, je nach Hersteller mit Verlauf über den Tag); nach dem nächsten Export erscheinen sie hier.</p><p class="muted small card__note">Ohne Uhr geht es auch: Ruhepuls und HRV misst du morgens mit einem Brustgurt (Recovery → ANS-Werte erfassen) oder trägst sie von Hand ein. Sie fließen in die Tagesaussage ein.</p></div></section>`;
  }
  const inPeriod = (list) => list.filter((x) => x.date >= from && x.date <= t);
  const lastDay = [w.heart.at(-1)?.date, w.days.filter((d) => d.stepSamples).at(-1)?.date].filter(Boolean).sort().at(-1) ?? t;
  const day = state.day ?? lastDay;
  const hd = w.heart.find((h) => h.date === day) ?? null;
  let zones = [];
  try {
    zones = heartOn(buildDb(), t)
      .zones.filter((z) => z.effective)
      .map((z) => ({ zone: z.zone, from: z.effective.from, to: z.effective.to }));
  } catch {
    zones = [];
  }
  const zm = hd ? W.zoneMinutes(hd.samples, zones) : null;
  const nightLow = w.sleep.map((s) => ({ date: s.date, value: W.nightLowestHr(s) }));
  const hrv = w.recovery.map((r) => ({ date: r.date, value: r.hrvMs }));
  const lowSeries = inPeriod(nightLow).filter((p) => p.value !== null);
  const hrvSeries = inPeriod(hrv).filter((p) => p.value !== null);
  const breath = w.recovery.map((r) => ({ date: r.date, value: r.breathingAvg ?? null }));
  const breathSeries = inPeriod(breath).filter((p) => p.value !== null);
  const recovery = [...inPeriod(w.recovery)].reverse();
  const exercises = [...inPeriod(w.exercises)].reverse();
  curveCtx = buildCurveCtx(w.exercises);
  const stepDays = w.days.filter((d) => d.stepSamples);
  const dayOptions = [
    ...new Set([...w.heart.map((h) => h.date), ...stepDays.map((d) => d.date)]),
  ]
    .sort()
    .reverse()
    .slice(0, 60);
  const stepSamples = stepDays.find((d) => d.date === day)?.stepSamples ?? null;
  const hide = { hr: !!state.hideHr, steps: !!state.hideSteps };
  const hasSteps = W.stepSeries(stepSamples).length > 0;

  return `${recoveryTodayHtml(w, t)}<section class="card logs-toolbar">
      <label class="field logs-select"><span>Zeitraum</span><select data-heart="days">${[
        [7, "7 Tage"],
        [28, "28 Tage"],
        [90, "90 Tage"],
        [365, "1 Jahr"],
      ].map(([v, l]) => `<option value="${v}" ${v === days ? "selected" : ""}>${l}</option>`).join("")}</select></label>
    </section>
    <section class="card"><div class="wo-head"><h3>Herzfrequenz und Schritte am Tag</h3></div>
      ${dayOptions.length ? `<label class="field"><span>Tag</span><select data-heart="day">${dayOptions.map((d) => `<option value="${d}" ${d === day ? "selected" : ""}>${esc(D.formatDate(d))}</option>`).join("")}</select></label>` : ""}
      ${
        hd
          ? `<div class="stat stat--wide"><div><b>${num(hd.minBpm)} /min</b><span>Minimum</span></div><div><b>${num(hd.avgBpm)} /min</b><span>Mittel</span></div><div><b>${num(hd.maxBpm)} /min</b><span>Maximum</span></div><div><b>${num(hd.sampleCount)}</b><span>Messwerte</span></div></div>`
          : `<p class="muted">Für diesen Tag gibt es keine Herzfrequenz-Werte.</p>`
      }
      ${
        hd || hasSteps
          ? `<div class="heart-layers">
          <label class="toggle"><input type="checkbox" data-heart="hideHr" ${hide.hr ? "" : "checked"} ${hd ? "" : "disabled"}> <span style="color:${COLOR.body}">━</span> Herzfrequenz</label>
          <label class="toggle"><input type="checkbox" data-heart="hideSteps" ${hide.steps ? "" : "checked"} ${hasSteps ? "" : "disabled"}> <span style="color:${COLOR.nutrition}">■</span> Schritte je 5 Minuten</label>
        </div>
        <div class="chart-zoomable" data-chart-zoom="${esc(`Herzfrequenz und Schritte · ${D.formatDate(day)}`)}" role="button" tabindex="0" aria-label="Grafik groß im Querformat anzeigen">${timelineSvg(hd?.samples ?? [], stepSamples, hide)}<span class="chart-zoomable__hint muted small">Antippen: groß im Querformat</span></div>
        ${hasSteps ? "" : `<p class="muted small card__note">Schritte über den Tag gibt es ab der Synchronisierung mit PC-Version 1.0.130 (Polar) oder aus dem Apple-Health-Export.</p>`}`
          : ""
      }
      ${
        zm
          ? zones.length
            ? `<h4 class="logs-sub">Zeit in den Trainingszonen an diesem Tag</h4><ul class="list">${zones
                .map((z) => `<li class="meal-item"><span>Zone ${z.zone} <span class="muted small">${z.from}–${z.to} /min</span></span><strong>${dur(zm.byZone[z.zone - 1] ?? 0)}</strong></li>`)
                .join("")}<li class="meal-item"><span>unter Zone 1</span><strong>${dur(zm.below)}</strong></li></ul>`
            : `<p class="muted small">Für die Zonen fehlen maximale Herzfrequenz oder Ruhepuls (Body &amp; Longevity → Vitalwerte am PC).</p>`
          : ""
      }
      ${note("Jeder Messwert der Uhr steht für die Zeit bis zum nächsten (Polar: 5 Minuten). Schritte: Summe je 5 Minuten. Optische Messung am Handgelenk – geeignet für Verläufe, nicht für einzelne Werte.")}
    </section>
    <section class="card"><div class="wo-head"><h3>Niedrigste Herzfrequenz der Nacht</h3></div>
      ${lowSeries.length > 1 ? trendSvg(lowSeries, { color: COLOR.body, decimals: 0, height: 160, label: "Niedrigste Herzfrequenz je Nacht", bands: cycleBands(today()) }) : `<p class="muted small">Für einen Verlauf werden mindestens zwei Nächte benötigt.</p>`}
      ${compare(W.recentVsBaseline(nightLow, t), "/min")}
    </section>
    <section class="card"><div class="wo-head"><h3>HRV (RMSSD) der Nacht</h3></div>
      ${hrvSeries.length > 1 ? trendSvg(hrvSeries, { color: COLOR.recovery, decimals: 0, height: 160, label: "HRV je Nacht", bands: cycleBands(today()) }) : `<p class="muted small">Für einen Verlauf werden mindestens zwei Nächte benötigt.</p>`}
      ${compare(W.recentVsBaseline(hrv, t), "ms")}
      ${note("HRV aus Polar Nightly Recharge. Werte verschiedener Geräte sind nicht direkt vergleichbar – aussagekräftig ist dein eigener Verlauf.")}
    </section>
    ${
      breathSeries.length
        ? `<section class="card"><div class="wo-head"><h3>Atemfrequenz in der Nacht</h3></div>
      ${breathSeries.length > 1 ? trendSvg(breathSeries, { color: COLOR.sleep, decimals: 1, height: 160, label: "Atemfrequenz je Nacht" }) : `<p class="muted small">Für einen Verlauf werden mindestens zwei Nächte benötigt.</p>`}
      ${compare(W.recentVsBaseline(breath, t), "/min", 1)}
      ${note("Atemzüge pro Minute aus Polar Nightly Recharge. Den Verlauf einer Nacht zeigt Sleep → Gemessene Nächte.")}
    </section>`
        : ""
    }
    ${
      recovery.length
        ? `<section class="card"><div class="wo-head"><h3>Nächtliche Erholung</h3></div><ul class="list">${recovery
            .map((r) => `<li class="meal-item"><span><b>${esc(D.formatDate(r.date))}</b><br><span class="muted small">Ø HF ${num(r.hrAvg)} /min · Atem ${num(r.breathingAvg, 1)} /min · ANS ${num(r.ansCharge, 1)}${W.rechargeStatusLabel(r.rechargeStatus) ? ` · Recharge ${esc(W.rechargeStatusLabel(r.rechargeStatus))}` : ""}</span></span><strong>${r.hrvMs != null ? `${num(r.hrvMs)} ms` : "–"}</strong></li>`)
            .join("")}</ul>${note("ANS-Ladung und Nightly Recharge sind Rechenwerte und Einstufungen von Polar, keine Messwerte.")}</section>`
        : ""
    }
    ${
      exercises.length
        ? `<section class="card"><div class="wo-head"><h3>Trainings der Uhr</h3></div><ul class="list">${exercises
            .map(exerciseItem)
            .join("")}</ul>${note("Antippen für Herzfrequenz-Verlauf und Zonen. Nach rechts wischen ändert die Dauer, nach links löschen (mit Rückfrage); beides bleibt beim nächsten Abruf von der Uhr erhalten. Neue Trainings erscheinen beim Abruf bzw. Datenexport von selbst unter Training (Krafttraining als eigene Einheit, sonst Cardio; begann zur selben Zeit schon eine Einheit, wird es ihr zugeordnet). In jeder Einheit lässt es sich unter den Übungen einer anderen Einheit desselben Tages zuordnen. „Ins Training übernehmen“ gibt es für ältere Trainings ohne Einheit; alles geht mit „An den PC senden“ an den PC.")}</section>`
        : ""
    }
    ${loadHtml(w, from)}
    ${biosensingHtml(inPeriod(w.biosensing))}
    ${associationsHtml(w)}
    <p class="muted small card__note">Quelle: Polar (am PC unter Import/Export → Polar). Nur Messwerte und Rechnungen, keine medizinische Bewertung.</p>`;
}

/** Sleep → Gemessene Nächte (nur wenn im Zeitraum vorhanden). `logs` = eigene Nächte wie am PC. */
export function measuredSleepHtml(catalog, from, to, logs, caffeine = null, infoOpen = null) {
  const nights = wearableOf(catalog)
    .sleep.filter((s) => s.date >= from && s.date <= to)
    .reverse();
  if (!nights.length) return "";
  const own = new Map(logs.map((l) => [l.date, l]));
  const measured = nights.map(W.measuredSleepMin);
  const diffs = nights
    .map((n) => {
      const m = W.measuredSleepMin(n);
      const o = own.get(n.date);
      return m !== null && o && o.method !== n.source ? o.sleepMin - m : null;
    })
    .filter((d) => d !== null);
  const shares = nights.map(W.phaseShares).filter(Boolean);
  const bedSpread = W.spread(nights.map(W.bedMinute).filter((m) => m !== null));
  const lowest = W.mean(nights.map(W.nightLowestHr));
  const avgDiff = W.mean(diffs);
  const min = (s) => (s === null || s === undefined ? "–" : dur(s / 60));
  return `<section class="card ov-card card--sleep"><div class="wo-head"><h3>Gemessene Nächte (Uhr)</h3><span class="tag">${nights.length} ${nights.length === 1 ? "Nacht" : "Nächte"}</span></div>
    <div class="stat stat--wide">
      <div><b>${dur(W.mean(measured))}</b><span>Ø Schlaf gemessen</span></div>
      <div><b>${shares.length ? `${num(W.mean(shares.map((s) => s.deep)))} %` : "–"}</b><span>Ø Tiefschlaf-Anteil</span></div>
      <div><b>${shares.length ? `${num(W.mean(shares.map((s) => s.rem)))} %` : "–"}</b><span>Ø REM-Anteil</span></div>
      <div><b>${bedSpread !== null ? `± ${num(bedSpread)} min` : "–"}</b><span>Schwankung Einschlafzeit</span></div>
      <div><b>${lowest !== null ? `${num(lowest)} /min` : "–"}</b><span>Ø niedrigste HF</span></div>
    </div>
    ${avgDiff !== null ? `<p class="muted small">Deine eigene Angabe liegt im Mittel <strong>${dur(Math.abs(avgDiff))} ${avgDiff >= 0 ? "über" : "unter"}</strong> der gemessenen Schlafdauer (${diffs.length} ${diffs.length === 1 ? "Nacht" : "Nächte"} mit beidem).</p>` : ""}
    <ul class="list">${nights
      .map((n) => {
        const o = own.get(n.date);
        const low = W.nightLowestHr(n);
        return `<li class="meal-item"><span><b>${esc(D.formatDate(n.date))}</b><br><span class="muted small">Tief ${min(n.deepS)} · REM ${min(n.remS)} · Leicht ${min(n.lightS)} · Unterbr. ${min(n.interruptionS)}${low !== null ? ` · min. HF ${low}` : ""}${n.sleepScore != null ? ` · Schlafwert ${num(n.sleepScore)}` : ""}</span></span><span class="meal-item__side"><strong>${dur(W.measuredSleepMin(n))}</strong>${o && o.method !== n.source ? `<br><span class="muted small">eigene ${dur(o.sleepMin)}</span>` : ""}</span></li>`;
      })
      .join("")}</ul>
    ${nightDetailHtml(nights[0], wearableOf(catalog), caffeine, infoOpen)}
    ${note("Gemessen von der Uhr (Polar, am PC synchronisiert). Wearables erkennen Schlaf und Wach recht gut, Schlafphasen nur mäßig genau – aussagekräftig ist der Verlauf über viele Nächte. Schwankung der Einschlafzeit = Standardabweichung (ab 3 Nächten).")}
  </section>`;
}

const STAGE_COLOR = { wake: "#7A889D", rem: "#2F86B8", light: "#A39BE3", deep: "#2E2580", unknown: "#DCE3EC" };
const evening = (m) => ((m % 1440) + 1440) % 1440;

/** Letzte Nacht im Detail: Schlafverlauf, Werte von Polar, SleepWise (wie MeasuredSleepCard am PC). */
/** Verlauf eines Werts über die Nacht ({"HH:MM": Wert}), wie NightLine am PC (1.45.0). */
/**
 * `overlay` (1.47.0): zweite Linie mit eigener Skala rechts, z. B. Koffein – { values (zu den
 * Zeitpunkten der Werte), color, unit, label }. Werte erscheinen beim Antippen/Überfahren.
 */
export function nightLineSvg(json, { color, label, unit, digits = 0, overlay = null }) {
  const pts = W.nightSeries(json ?? null).map((p) => ({ t: p.minute >= 720 ? p.minute - 1440 : p.minute, v: p.value }));
  if (pts.length < 2) return "";
  const Wd = 340;
  const H = 130;
  const L = 34;
  const R = overlay ? 34 : 6;
  const T = 8;
  const B = 20;
  const t0 = pts[0].t;
  const t1 = pts[pts.length - 1].t;
  const x = (t) => L + ((t - t0) / Math.max(1, t1 - t0)) * (Wd - L - R);
  const lo = Math.min(...pts.map((p) => p.v)) - (digits ? 1 : 3);
  const hi = Math.max(...pts.map((p) => p.v)) + (digits ? 1 : 3);
  const y = (v) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  const ticks = [lo, (lo + hi) / 2, hi];
  const clock = (t) => W.clockOf(evening(t) % 1440);
  const ov = overlay ? overlay.values.map((v) => (Number.isFinite(v) ? v : 0)) : null;
  const ovHi = ov ? Math.max(10, Math.ceil(Math.max(...ov) / 10) * 10) : 1;
  const yo = (v) => T + (1 - v / ovHi) * (H - T - B);
  // Werte fürs Antippen: Minute|Wert|Koffein je Punkt (siehe logs.js nightHover)
  const data = pts.map((p, i) => `${p.t}|${p.v}${ov ? `|${Math.round(ov[i] * 10) / 10}` : ""}`).join(";");
  const meta = `${esc(label)}|${esc(unit)}|${digits}${overlay ? `|${esc(overlay.label)}|${esc(overlay.unit)}` : ""}`;
  return `<p class="small"><b>${esc(label)}</b> <span class="muted">(${unit}) · ${num(Math.min(...pts.map((p) => p.v)), digits)}–${num(Math.max(...pts.map((p) => p.v)), digits)}</span>${
    overlay ? ` <span style="color:${overlay.color}">┅</span> <span class="muted">${esc(overlay.label)} (${esc(overlay.unit)}, Skala rechts)</span>` : ""
  }</p><svg class="pc-chart night-hover" viewBox="0 0 ${Wd} ${H}" role="img" aria-label="${esc(label)}" data-l="${L}" data-r="${Wd - R}" data-w="${Wd}" data-t0="${t0}" data-t1="${t1}" data-pts="${data}" data-meta="${meta}">
    ${ticks.map((v) => `<line x1="${L}" x2="${Wd - R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" class="grid"/><text x="${L - 4}" y="${(y(v) + 3).toFixed(1)}" text-anchor="end">${num(v)}</text>`).join("")}
    ${ov ? [0, ovHi / 2, ovHi].map((v) => `<text x="${Wd - R + 4}" y="${(yo(v) + 3).toFixed(1)}" text-anchor="start" style="fill:${overlay.color}">${num(v)}</text>`).join("") : ""}
    <polyline points="${pts.map((p) => `${x(p.t).toFixed(1)},${y(p.v).toFixed(1)}`).join(" ")}" fill="none" stroke="${color}" stroke-width="1.5" stroke-linejoin="round"><title>${esc(label)} (${unit})</title></polyline>
    ${ov ? `<polyline points="${pts.map((p, i) => `${x(p.t).toFixed(1)},${yo(ov[i]).toFixed(1)}`).join(" ")}" fill="none" stroke="${overlay.color}" stroke-width="1.5" stroke-dasharray="6 4" stroke-linejoin="round"><title>${esc(overlay.label)} (${esc(overlay.unit)})</title></polyline>` : ""}
    <line class="night-hover__cursor" x1="0" x2="0" y1="${T}" y2="${H - B}" visibility="hidden"/>
    <text x="${L}" y="${H - 5}" text-anchor="start">${clock(t0)}</text>
    <text x="${Wd - R}" y="${H - 5}" text-anchor="end">${clock(t1)}</text>
  </svg><p class="muted small night-hover__readout" aria-live="polite">Für Werte auf die Linie tippen.</p>`;
}

/**
 * `caffeine` (1.47.0): { show, levels(n, ts) → mg je Zeitpunkt oder null ohne Koffein } –
 * Koffein über der Nacht in der Herzfrequenz-Grafik (wie am PC, gleiche Rechnung wie „Koffein vor
 * dem Schlafen“).
 */
function nightDetailHtml(n, w, caffeine = null, infoOpen = null) {
  if (!n) return "";
  const rec = w.recovery.find((r) => r.date === n.date && r.source === n.source);
  const segs = W.hypnogramSegments(n);
  const total = segs.reduce((a, x) => a + (x.to - x.from), 0);
  const sw = w.sleepwise.find((x) => x.date === n.date);
  const skin = w.biosensing.find((b) => b.kind === "skin_temp" && b.date === n.date);
  const start = n.sleepStart?.split("T")[1]?.slice(0, 5) ?? null;
  const off = sw?.tzOffsetMin ?? null;
  const prefStart = W.localClock(sw?.preferredStart ?? null, off);
  const prefEnd = W.localClock(sw?.preferredEnd ?? null, off);
  const gateStart = W.localClock(sw?.gateStart ?? null, off);
  const gateEnd = W.localClock(sw?.gateEnd ?? null, off);
  const offset = W.bedtimeOffset(start, prefStart);
  const charge = W.usualLabel(n.sleepCharge ?? null);
  const eff = W.sleepEfficiencyPct(n);
  const recharge = rec ? W.rechargeStatusLabel(rec.rechargeStatus ?? null) : null;
  const ansStatus = rec ? W.usualLabel(rec.ansChargeStatus ?? null) : null;
  const rechargeHtml = rec
    ? `<h4 class="logs-sub">Nightly Recharge (Polar)</h4>
    ${infoRow(
      [
        ["hrAvg", num(rec.hrAvg), "Ø Puls /min (→ Ruhepuls)"],
        ["hrvMs", num(rec.hrvMs), "Ø HRV ms"],
        ["breathingAvg", num(rec.breathingAvg, 1), "Ø Atemfrequenz /min"],
      ],
      infoOpen,
    )}
    ${infoRow(
      [
        ["rrAvgMs", num(rec.rrAvgMs), "Ø Schlag-zu-Schlag ms"],
        ["ansCharge", num(rec.ansCharge, 1), "ANS Charge (−10…+10)"],
        ["rechargeStatus", recharge ? esc(recharge) : "–", "Nightly Recharge"],
      ],
      infoOpen,
    )}
    ${ansStatus ? `<p class="muted small">ANS Charge: ${esc(ansStatus)}</p>` : ""}
    ${(() => {
      // Recovery-Indikator laut Polar (AccessLink v4, seit 1.225.0 angezeigt wie PC 1.0.293)
      const t = W.recoveryIndicatorText(rec);
      return t ? `<p class="muted small">Recovery-Indikator laut Polar (v4): ${esc(t)}</p>` : "";
    })()}
    ${(() => {
      // Normalbereich (AccessLink v4, seit 1.221.0 wie PC 1.0.288); fehlt Polars Mittelwert, der eigene Schnitt
      // der 28 Tage davor mit Polars Streuung (1.222.0 wie PC 1.0.291)
      const rows = W.rechargeBaselines(rec, w.recovery);
      return rows.length
        ? `<ul class="list">${rows
            .map(
              (b) =>
                `<li class="muted small">${esc(b.label)}: ${b.value !== null ? `${num(b.value, b.digits)} ${b.unit} · ` : ""}Normalbereich ${num(b.mean, b.digits)} ${b.unit}${b.low !== null && b.high !== null ? ` (${num(b.low, b.digits)}–${num(b.high, b.digits)} ${b.unit})` : ""} ${esc(W.baselineSourceText(b))}</li>`,
            )
            .join("")}</ul>`
        : "";
    })()}
    <p class="muted small card__note">Der Ø Puls stammt aus den ersten Stunden des Schlafs. Am PC wird er als Ruhepuls (nachts, Methode Polar) in Body &amp; Longevity eingetragen, wenn für den Tag noch keiner erfasst ist. Fehlt Nightly Recharge, trägt der PC Ruhepuls und HRV als Ersatzwert aus den Herzdaten der Nacht ein; eine Messung von Polar, dem Brustgurt oder eine eigene Eingabe ersetzt ihn.</p>`
    : "";
  const swLines = sw
    ? [
        sw.grade !== null && sw.grade !== undefined && `Wachheit am Tag: <strong>${num(sw.grade, 1)}</strong> von 10${sw.gradeClass ? ` (${esc(W.polarLabel(sw.gradeClass))})` : ""}`,
        sw.sleepInertia && `Schlafträgheit: ${esc(W.polarLabel(sw.sleepInertia))}`,
        prefStart && prefEnd && `Bevorzugtes Schlaffenster laut Polar: ${prefStart}–${prefEnd} Uhr${gateStart && gateEnd ? ` (Einschlafzeitraum ${gateStart}–${gateEnd} Uhr)` : ""}`,
        offset !== null && start && `Eingeschlafen um ${start} Uhr – ${offset === 0 ? "genau zum bevorzugten Beginn" : `${dur(Math.abs(offset))} ${offset > 0 ? "nach" : "vor"} dem bevorzugten Beginn`}`,
      ].filter(Boolean)
    : [];
  return `<h4 class="logs-sub">Letzte Nacht im Detail (${esc(D.formatDate(n.date))})</h4>
    ${infoRow(
      [
        ["sleepScore", num(n.sleepScore), "Schlafwert (Polar)"],
        ["continuity", num(n.continuity, 1), "Kontinuität (1–5)"],
        ["cycles", n.cycles ?? "–", "Schlafzyklen"],
        ["efficiency", eff !== null ? `${eff} %` : "–", "Schlafeffizienz"],
        // Hauttemperatur als Kachel wie am PC (1.226.0)
        ["skinTemp", skin?.value != null ? `${num(skin.value, 1)} °C` : "–", "Hauttemperatur"],
      ],
      infoOpen,
    )}
    ${
      n.groupDurationScore != null || n.groupSolidityScore != null || n.groupRegenerationScore != null
        ? infoRow(
            [
              ["groupDuration", num(n.groupDurationScore), "Schlafmenge (Teilwert)"],
              ["groupSolidity", num(n.groupSolidityScore), "Stabilität (Teilwert)"],
              ["groupRegeneration", num(n.groupRegenerationScore), "Erholung (Teilwert)"],
            ],
            infoOpen,
          )
        : ""
    }
    ${(() => {
      // Teilwerte des Sleep Score (AccessLink v4), je mit Erklärung (1.226.0)
      const parts = W.sleepScoreParts(n);
      return infoRow(
        parts.map((p) => [W.SLEEP_PART_INFO[p.key] ?? p.key, num(p.value), `${p.label} (Teilwert)`]),
        infoOpen,
      );
    })()}
    ${(() => {
      const sleptMin = W.measuredSleepMin(n);
      const lines = [
        W.interruptionCountText(n) &&
          `Unterbrechungen laut Polar: ${esc(W.interruptionCountText(n))} – am PC als Wachphasen gesamt und über 90 s ins Schlafprotokoll übernommen (eigene Angaben bleiben)`,
        (n.shortInterruptionS != null || n.longInterruptionS != null) &&
          `Unterbrechungen: kurz (unter 90 s) ${n.shortInterruptionS != null ? dur(n.shortInterruptionS / 60) : "–"}, lang ${n.longInterruptionS != null ? dur(n.longInterruptionS / 60) : "–"}`,
        n.sleepGoalS > 0 &&
          `Schlafziel bei Polar ${dur(n.sleepGoalS / 60)}${sleptMin !== null ? ` – gemessen ${dur(sleptMin)} (${num((sleptMin * 60 * 100) / n.sleepGoalS)} % des Ziels)` : ""}`,
        W.continuityClassLabel(n.continuityClass) && `Kontinuität laut Polar: ${esc(W.continuityClassLabel(n.continuityClass))}`,
        W.sleepRatingLabel(n.sleepRating) && `Deine Bewertung der Nacht bei Polar: ${esc(W.sleepRatingLabel(n.sleepRating))}`,
        n.sleepRating >= 1 && n.sleepRating <= 5 && `Polar-Bewertung ${n.sleepRating}/5 → Schlafqualität ${n.sleepRating * 2}/10 im Schlafprotokoll (nur wenn dort noch keine steht)`,
        n.unrecognizedS > 0 && `Nicht erkannte Schlafphase: ${dur(n.unrecognizedS / 60)}`,
        eff !== null && `Schlafeffizienz = geschlafene Zeit ÷ Zeit von Einschlafen bis Aufwachen (${eff} %)`,
        n.deviceId && `Gerät: ${esc(n.deviceId)}`,
      ].filter(Boolean);
      return lines.length ? `<ul class="list">${lines.map((l) => `<li class="muted small">${l}</li>`).join("")}</ul>` : "";
    })()}
    ${rechargeHtml}
    ${ppiHtml(n, infoOpen)}
    ${charge ? `<p class="muted small">Sleep Charge laut Polar: <strong>${esc(charge)}</strong></p>` : ""}
    ${
      segs.length && total > 0
        ? `<div class="goal-bar goal-bar--energy" role="img" aria-label="Schlafverlauf">${segs
            .map((x) => `<span class="goal-bar__fill" style="width:${(((x.to - x.from) / total) * 100).toFixed(2)}%;background:${STAGE_COLOR[x.stage]}" title="${W.STAGE_LABEL[x.stage]} ${W.clockOf(evening(Math.round(x.from)))}–${W.clockOf(evening(Math.round(x.to)))}"></span>`)
            .join("")}</div><p class="muted small">${["deep", "light", "rem", "wake"].map((k) => `<span style="color:${STAGE_COLOR[k]}">■</span> ${W.STAGE_LABEL[k]}`).join(" · ")} · ${W.clockOf(evening(Math.round(segs[0].from)))}–${W.clockOf(evening(Math.round(segs[segs.length - 1].to)))} Uhr</p>`
        : ""
    }
    ${(() => {
      if (!caffeine) return nightLineSvg(n.hrSamples, { color: COLOR.sleep, label: "Herzfrequenz in der Nacht", unit: "/min" });
      const ts = W.nightSeries(n.hrSamples ?? null).map((p) => (p.minute >= 720 ? p.minute - 1440 : p.minute));
      if (ts.length < 2) return "";
      const values = caffeine.levels(n, ts);
      const toggle = `<div class="row"><button class="btn sm ${caffeine.show ? "primary" : ""}" data-act="night-caffeine" aria-pressed="${caffeine.show}">${caffeine.show ? "Koffein ausblenden" : "Koffein anzeigen"}</button>${
        values === null ? `<span class="muted small">Am Vorabend und in der Nacht ist kein Koffein eingetragen.</span>` : ""
      }</div>`;
      return `${toggle}${nightLineSvg(n.hrSamples, {
        color: COLOR.sleep,
        label: "Herzfrequenz in der Nacht",
        unit: "/min",
        overlay: caffeine.show && values ? { values, color: COLOR.caffeine, unit: "mg", label: "Koffein (Modellrechnung)" } : null,
      })}`;
    })()}
    ${nightLineSvg(rec?.hrvSamples, { color: COLOR.recovery, label: "HRV in der Nacht", unit: "ms" })}
    ${nightLineSvg(rec?.breathingSamples, { color: COLOR.body, label: "Atemfrequenz in der Nacht", unit: "/min", digits: 1 })}
    ${swLines.length ? `<h4 class="logs-sub">SleepWise (Polar)</h4><ul class="list">${swLines.map((l) => `<li class="muted small">${l}</li>`).join("")}</ul>` : ""}`;
}

// ------------------------------------------------------------------ Herzfrequenz einer Trainingseinheit (1.44.0)

const minuteOfClock = (t) => {
  const m = /^(\d{2}):(\d{2})/.exec(t ?? "");
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};

/** UTC-Zeitstempel → { date, minute } in Ortszeit */
function localOf(ts) {
  const d = new Date(ts ?? "");
  if (Number.isNaN(d.getTime())) return null;
  const p = (n) => String(n).padStart(2, "0");
  return { date: `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`, minute: d.getHours() * 60 + d.getMinutes() };
}

/**
 * Herzfrequenz einer Einheit wie `repo/workout_heart.rs` am PC: zuerst ein Training der Uhr, das in
 * diese Einheit übernommen wurde oder zur selben Zeit begann (± 20 Minuten), sonst der Ausschnitt der
 * ganztägigen Herzfrequenz. `w` = { id, date, startTime, durationMin }; Beginn/Ende der Aufzeichnung
 * (Ersatz ohne eingetragene Zeit) kommen aus `workout` des PC-Exports.
 */
export function workoutHeartOf(catalog, w) {
  const row = (catalog?.pc?.workout ?? []).find((x) => x.id === w.id) ?? {};
  let date = w.date;
  let start = null;
  let end = null;
  const s = localOf(row.started_at);
  const e = localOf(row.finished_at);
  // Beginn und Dauer wie unter Training eingetragen; die Stoppuhr nur, wenn etwas davon fehlt (1.403.1)
  start = minuteOfClock(w.startTime ?? row.start_time);
  const d = w.durationMin ?? row.duration_min;
  if (start !== null && d != null) end = Math.min(1440, start + d);
  else if (s && e && s.date === e.date && e.minute > s.minute) {
    date = s.date;
    start = s.minute;
    end = e.minute;
  } else return null;
  const clock = (m) => W.clockOf(m);
  const data = wearableOf(catalog);
  const exercises = data.exercises.filter((x) => x.date === date);
  const exStart = (x) => minuteOfClock(x.startTime?.split("T")[1]);
  const linked = exercises.find((x) => x.workoutId === w.id) ?? exercises.find((x) => exStart(x) !== null && Math.abs(exStart(x) - start) <= 20);
  if (linked) {
    const points = W.exerciseHr(linked.hrSamples);
    if (points.length || linked.hrAvg != null) {
      return { kind: "exercise", label: `Training der Uhr (${linked.source})`, start: clock(exStart(linked) ?? start), points, hrAvg: linked.hrAvg, hrMax: linked.hrMax, rrRmssd: linked.rrRmssd ?? null, zones: linked.zones ?? null };
    }
  }
  const byMin = new Map();
  const sources = [];
  for (const d of data.heart.filter((h) => h.date === date)) {
    let used = false;
    for (const [m, bpm] of d.samples) {
      if (m >= start && m <= end) {
        const v = byMin.get(m) ?? [0, 0];
        byMin.set(m, [v[0] + bpm, v[1] + 1]);
        used = true;
      }
    }
    if (used) sources.push(d.source);
  }
  if (!byMin.size) return null;
  const points = [...byMin.entries()].sort((a, b) => a[0] - b[0]).map(([m, [sum, n]]) => ({ second: (m - start) * 60, bpm: Math.round(sum / n) }));
  const avg = points.reduce((a, p) => a + p.bpm, 0) / points.length;
  return { kind: "day", label: `Ganztägige Herzfrequenz (${sources.join(", ")})`, start: clock(start), points, hrAvg: Math.round(avg * 10) / 10, hrMax: Math.max(...points.map((p) => p.bpm)), rrRmssd: null, zones: null };
}

/** Zeit je Zone: Zonen der Uhr, sonst Rechnung mit den eigenen Zonen (1.45.0, wie am PC). */
function workoutZonesLine(h) {
  const mmss = (sec) => `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, "0")}`;
  const watch = W.exerciseZones(h.zones ?? null);
  if (watch.length) {
    const total = watch.reduce((a, z) => a + z.seconds, 0);
    return total > 0 ? `<p class="muted small">Zonen laut Uhr: ${watch.map((z) => `Zone ${z.zone} ${mmss(z.seconds)}`).join(" · ")}</p>` : "";
  }
  let own = [];
  try {
    own = heartOn(buildDb(), today())
      .zones.filter((z) => z.effective)
      .map((z) => ({ zone: z.zone, from: z.effective.from }));
  } catch {
    own = [];
  }
  if (!own.length || h.points.length < 2) return "";
  const c = W.secondsInZones(h.points.map((p) => [p.second, p.bpm]), own, h.kind === "day" ? 900 : 15);
  if (!c.total) return "";
  const parts = c.byZone.map((sec, i) => ({ zone: i + 1, sec })).filter((z) => z.sec > 0);
  return `<p class="muted small">Zonen nach deinen Einstellungen: ${parts.length ? parts.map((z) => `Zone ${z.zone} ${mmss(z.sec)} (${num((z.sec / c.total) * 100)} %)`).join(" · ") : "keine Zeit in den Zonen"}${c.below > 0 ? ` · unter Zone 1 ${mmss(c.below)}` : ""}</p>`;
}

export function workoutHeartHtml(h) {
  if (!h) return `<p class="muted small">Für diese Einheit gibt es keine Herzfrequenz der Uhr (Startzeit und Dauer nötig).</p>`;
  return `<div class="workout-heart">
    <p class="small"><b>Herzfrequenz</b> · ${esc(h.label)} · ab ${esc(h.start)} Uhr</p>
    ${exerciseSvg(h.points)}
    <p class="muted small">Ø ${num(h.hrAvg)} /min · max ${num(h.hrMax)} /min${h.rrRmssd != null ? ` · HRV im Training (RMSSD) ${num(h.rrRmssd)} ms` : ""}</p>
    ${workoutZonesLine(h)}
    ${h.kind === "day" ? `<p class="muted small card__note">Aus den ganztägigen Werten der Uhr (Polar: alle 5 Minuten) – für einen genauen Verlauf das Training auf der Uhr starten.</p>` : ""}
  </div>`;
}

/**
 * Herzschlag-Intervalle (PPI) der Nacht (1.225.0 wie PC 1.0.293, `MeasuredSleepCard`): Kennzahlen, die der PC
 * aus den Rohdaten zwischen Einschlafen und Aufwachen gerechnet hat (die Rohdaten selbst bleiben am PC).
 */
function ppiHtml(n, infoOpen = null) {
  const p = W.ppiNight(n);
  if (!p) return "";
  // je Kennzahl ein Info-Knopf (1.226.0 wie PC 1.0.293)
  const stats = infoRow(
    p.metrics.map((m) => [m.key, esc(D.formatNumber(m.value, m.digits)), `${m.label} ${m.unit}`]),
    infoOpen,
  );
  return `<h4 class="logs-sub">Herzschlag-Intervalle (PPI) der Nacht</h4>
    ${stats}
    <p class="muted small card-info">${esc(D.formatNumber(p.count, 0))} Intervalle in der Nacht${p.validPct !== null ? `, davon ${esc(D.formatNumber(p.validPct, 0))} % verwertbar` : ""}${!p.metrics.length && p.count > 0 ? " – zu wenige für Kennzahlen" : ""}. Gerechnet am PC aus den Rohdaten der Uhr (nur zwischen Einschlafen und Aufwachen; Hautkontakt, ohne Bewegung, höchstens 20 % Änderung von Schlag zu Schlag). Polars eigene HRV gilt nur für die ersten Stunden des Schlafs.</p>`;
}
