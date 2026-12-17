// Jumyō Stark Prinzip Mobil – Body & Longevity → Überblick (1.77.0, wie am PC 1.0.163 `LongevityTab.tsx`).
// Wenige Leitwerte (VO2max, Griffkraft, Ruhepuls, HRV, Körperfett, Muskelmasse) mit Verlauf und Einordnung
// gegen Altersnormen, dazu die wichtigsten Laborwerte gegen ihren Referenzbereich. Rechnung und Quellen:
// `src/domain/longevity.ts` über pcdomain.js (D.longevity), Griffkraft wie am PC über `evaluateGrip`.
// Daten: buildDb() (PC + Handy), Laborwerte wie Health (healthdata.js).
// 1.217.0 (wie am PC 1.0.283): Gesamtbild nach sieben Bereichen mit Grenze und Quelle je Wert
// (`D.longevityAreas`) und Phänotypisches Alter nach Levine 2018 (`D.phenoAge`). Ampel und Einordnung nur
// mit KI-Einwilligung (`ui.ai_consent`), sonst nur Werte und Grenzen.
// 1.260.0 (wie am PC 1.0.323): Funktionstests Sitting-Rising-Test, Einbeinstand und Sit-and-Reach als
// weitere Kacheln (`D.functionTests`, Messgrößen aus Migration 0102).
// 1.263.0 (wie am PC 1.0.326): Erklärgrafik je Funktionstest („So wird getestet“, `functionguide.js`).

import * as D from "./pcdomain.js";
import * as H from "./healthdata.js";
import { buildDb, today } from "./diary.js";
import { masterclassLinkHtml } from "./parity.js";
import { guideButtonHtml } from "./functionguide.js";
import * as PDB from "./pcdb.js";
import * as O from "./pcoverview.js";

let X = null; // { S, esc, header, toast, store, uuid, rerender, go, confirmTwice }

export function initLongevity(ctx) {
  X = ctx;
}

const esc = (v) => X.esc(v);
const LG = () => D.longevity;
const fmt = (v, d = 1) => D.formatNumber(v, d);

const LEVEL_CLASS = { low: "is-low", below: "is-below", average: "is-average", good: "is-good", excellent: "is-excellent" };

/** Alter in vollen Jahren an einem Tag (Geburtsdatum, sonst Geburtsjahr) – wie `profileAgeOn` am PC. */
export function ageOn(profile, date) {
  if (!profile || !date) return null;
  if (profile.birth_date) {
    const [y, m, d] = profile.birth_date.split("-").map(Number);
    const [ty, tm, td] = date.split("-").map(Number);
    return ty - y - (tm < m || (tm === m && td < d) ? 1 : 0);
  }
  if (profile.birth_year) return Number(date.slice(0, 4)) - Number(profile.birth_year);
  return null;
}

const sexOf = (profile) => (profile?.sex === "male" || profile?.sex === "female" ? profile.sex : null);

/** Werte einer Messgröße als { date, value } (je Tag gemittelt, aufsteigend). */
function seriesOf(db, metricId) {
  const rows = db.bodyByMetric?.get(metricId) ?? [];
  return LG().dailyMeans(rows.filter((r) => typeof r.value === "number").map((r) => ({ date: r.date, value: r.value })));
}

/** Alle Einzelwerte einer Messgröße (Built to Move wählt den Bestwert je Tag selbst). */
function rawSeriesOf(db, metricId) {
  const rows = db.bodyByMetric?.get(metricId) ?? [];
  return rows.filter((r) => typeof r.value === "number").map((r) => ({ date: r.date, value: r.value }));
}

/** Bester Wert je Tag (Funktionstests: gewertet wird der beste Versuch). */
function bestSeriesOf(db, metricId) {
  const rows = db.bodyByMetric?.get(metricId) ?? [];
  const byDate = new Map();
  for (const r of rows) if (typeof r.value === "number") byDate.set(r.date, Math.max(byDate.get(r.date) ?? -Infinity, r.value));
  return [...byDate.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, value]) => ({ date, value }));
}

/** Kacheln Sitting-Rising-Test und Einbeinstand: Einordnung ohne Perzentil (wie am PC). */
function srtTile(series) {
  const F = D.functionTests;
  const current = series.at(-1) ?? null;
  return {
    key: "srt",
    label: "Sitting-Rising-Test",
    unit: "Pkt.",
    decimals: 1,
    current,
    currentNote: "bester Versuch",
    series,
    higherIsBetter: true,
    flat: 0.5,
    rank: null,
    assessment: current ? F.srtAssessment(current.value) : null,
    source: F.SRT_SOURCE,
    caveat: F.SRT_CAVEAT,
    metricId: F.FUNCTION_TEST_METRICS.srt,
  };
}

function stanceTile(series, profile) {
  const F = D.functionTests;
  const current = series.at(-1) ?? null;
  return {
    key: "stance",
    label: "Einbeinstand",
    unit: "s",
    decimals: 0,
    current,
    currentNote: "Augen offen",
    series,
    higherIsBetter: true,
    flat: 2,
    rank: null,
    assessment: current ? F.stanceAssessment(current.value, ageOn(profile, current.date), sexOf(profile)) : null,
    source: F.STANCE_SOURCE,
    caveat: F.STANCE_CAVEAT,
    metricId: F.FUNCTION_TEST_METRICS.stance,
  };
}

function normTile(key, label, unit, decimals, table, series, current, currentNote, profile, flat, metricId) {
  const sex = sexOf(profile);
  const age = current ? ageOn(profile, current.date) : null;
  const r = current ? LG().assess(table, sex, age, current.value) : null;
  return {
    key,
    label,
    unit,
    decimals,
    current,
    currentNote,
    series,
    higherIsBetter: table.higherIsBetter,
    flat,
    rank: r && sex ? { betterThan: r.betterThan, level: r.level, text: LG().rankText(r, sex), median: `Median: ${fmt(r.median, decimals)} ${unit}` } : null,
    source: table.source,
    caveat: table.caveat,
    metricId,
  };
}

function gripTile(list, profile) {
  const sorted = [...(list ?? [])].sort((a, b) => (a.date + (a.time ?? "")).localeCompare(b.date + (b.time ?? "")));
  const series = sorted.map((g) => ({ date: g.date, value: (g.left_kg + g.right_kg) / 2 }));
  const last = sorted.at(-1) ?? null;
  let rank = null;
  if (last) {
    const sex = last.sex ?? sexOf(profile);
    const ageYears = last.age_years ?? ageOn(profile, last.date);
    const heightCm = last.height_cm ?? profile?.height_cm ?? null;
    const r = sex && ageYears !== null && heightCm ? D.evaluateGrip(D.GRIP_NORMS, { leftKg: last.left_kg, rightKg: last.right_kg, sex, ageYears, heightCm }) : null;
    if (r) {
      rank = {
        betterThan: r.percentile,
        level: LG().levelOfRank(r.percentile),
        text: `besser als ${Math.round(r.percentile)} % ${sex === "male" ? "der Männer" : "der Frauen"} gleichen Alters und gleicher Größe`,
        median: `Mittelwert: ${fmt(r.norm.mean_kg, 1)} kg`,
      };
    }
  }
  return {
    key: "grip",
    label: "Griffkraft",
    unit: "kg",
    decimals: 1,
    current: series.at(-1) ?? null,
    currentNote: "Mittel beider Hände",
    series,
    higherIsBetter: true,
    flat: 0.5,
    rank,
    source: D.GRIP_SOURCE,
    caveat: "Bewertet wird der Durchschnitt aus linker und rechter Hand, eingeordnet nach Geschlecht, Alter und Körpergröße.",
    metricId: null,
  };
}

/** Kleine Verlaufslinie (letztes Jahr) ohne Achsen. */
export function sparkline(points) {
  if (points.length < 2) return "";
  const w = 160;
  const h = 36;
  const xs = points.map((p) => Date.parse(`${p.date}T12:00:00Z`));
  const ys = points.map((p) => p.value);
  const x0 = Math.min(...xs);
  const x1 = Math.max(...xs);
  const y0 = Math.min(...ys);
  const y1 = Math.max(...ys);
  const sx = (x) => (x1 === x0 ? w / 2 : ((x - x0) / (x1 - x0)) * (w - 4) + 2);
  const sy = (y) => (y1 === y0 ? h / 2 : h - 3 - ((y - y0) / (y1 - y0)) * (h - 6));
  const d = points.map((p, i) => `${i ? "L" : "M"}${sx(xs[i]).toFixed(1)},${sy(p.value).toFixed(1)}`).join(" ");
  return `<svg class="lng-tile__spark" viewBox="0 0 ${w} ${h}" role="img" aria-label="Verlauf im letzten Jahr"><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${sx(xs.at(-1)).toFixed(1)}" cy="${sy(ys.at(-1)).toFixed(1)}" r="2.6" fill="currentColor"/></svg>`;
}

function trendHtml(tile) {
  const t = LG().trendOf(tile.series, tile.higherIsBetter, { days: 90, flat: tile.flat });
  if (!t || t.delta === null || !t.previous) return "";
  const sign = t.delta > 0 ? "+" : t.delta < 0 ? "−" : "±";
  const arrow = t.direction === "better" ? "▲" : t.direction === "worse" ? "▼" : "▶";
  const word = t.direction === "better" ? "besser" : t.direction === "worse" ? "schlechter" : "gleich";
  return `<p class="lng-tile__trend small lng-tile__trend--${t.direction ?? "flat"}">${arrow} ${sign}${esc(fmt(Math.abs(t.delta), tile.decimals))} ${esc(tile.unit)} seit ${esc(D.formatDate(t.previous.date))} (${word})</p>`;
}

/** „besser als 85 % der Männer 30–39 Jahre“ → Zahl fett, Vergleichsgruppe klein darunter (schmale Kacheln). */
export function rankHtml(text) {
  const m = /^(besser als (?:über )?\d+ %) (.+)$/.exec(text);
  return m
    ? `<p class="lng-tile__rank small"><b>${esc(m[1])}</b></p><p class="muted small">${esc(m[2])}</p>`
    : `<p class="lng-tile__rank small">${esc(text)}</p>`;
}

function tileHtml(tile) {
  const level = tile.rank?.level ?? tile.assessment?.level ?? null;
  const cls = level ? LEVEL_CLASS[level] : "is-none";
  const levelLabel = tile.rank ? LG().NORM_LEVEL_LABELS[tile.rank.level] : (tile.assessment?.label ?? null);
  // Tippen auf die Kachel öffnet den Verlauf der Messgröße (Griffkraft: Werte erfassen → Fitness)
  const open = tile.metricId ? `data-go="body-metric" data-arg="${esc(tile.metricId)}"` : `data-act="lng-grip"`;
  const body = tile.current
    ? `<p class="lng-tile__value">${esc(fmt(tile.current.value, tile.decimals))}<span class="lng-tile__unit"> ${esc(tile.unit)}</span></p>
      <p class="muted small">${tile.currentNote ? `${esc(tile.currentNote)} · ` : ""}${esc(D.formatDate(tile.current.date))}</p>
      ${
        tile.rank
          ? `<div class="lng-tile__bar" role="img" aria-label="${Math.round(tile.rank.betterThan)} von 100"><span class="lng-tile__marker" style="left:${Math.min(98, Math.max(2, tile.rank.betterThan))}%"></span></div>
        ${rankHtml(tile.rank.text)}`
          : tile.assessment
            ? `<p class="lng-tile__rank small">${esc(tile.assessment.text)}</p>`
            : `<p class="muted small">${
              tile.key === "muscle"
                ? "Für Waagenwerte gibt es keine vergleichbare Altersnorm – entscheidend ist, dass sie hält oder steigt."
                : "Für die Einordnung fehlen Geschlecht oder Geburtsdatum im Profil."
            }</p>`
      }
      ${trendHtml(tile)}${sparkline(LG().recentValues(tile.series, 365))}`
    : `<p class="muted small">Noch kein Wert – antippen zum Erfassen.</p>`;
  return `<article class="lng-tile ${cls}">
    <button class="lng-tile__open" ${open} aria-label="${esc(tile.label)}: Verlauf und Erfassen">
      <span class="lng-tile__head"><span class="lng-tile__title">${esc(D.softHyphenate(tile.label))}</span>${levelLabel ? `<span class="lng-tile__level">${esc(levelLabel)}</span>` : ""}</span>
      ${body}
    </button>
    ${masterclassLinkHtml(tile.label, { withText: true }) ? `<div class="lng-tile__mc">${masterclassLinkHtml(tile.label, { withText: true })}</div>` : ""}
    ${guideButtonHtml(tile.metricId) ? `<div class="lng-tile__mc">${guideButtonHtml(tile.metricId)}</div>` : ""}
    <details class="lng-tile__src"><summary>Quelle</summary><p class="small">${tile.rank?.median ? `${esc(tile.rank.median)}. ` : ""}${tile.source ? `Quelle: ${esc(tile.source)}. ` : ""}${esc(tile.caveat)}</p></details>
  </article>`;
}

/** Mobility-Check (1.331.0, wie PC 1.0.393): vier Tests gegen ein festes Ziel, Knie zur Wand mit beiden Seiten. */
export function mobilityTiles(db) {
  const MP = D.mobilityPrograms;
  const LEVEL = { good: "good", below: "below", low: "low" };
  return MP.MOBILITY_TESTS.map((t) => {
    const series = new Map(t.metrics.map((id) => [id, bestSeriesOf(db, id)]));
    const st = MP.testState(t, series);
    const byDate = new Map();
    for (const id of t.metrics) for (const v of series.get(id)) byDate.set(v.date, Math.min(byDate.get(v.date) ?? Infinity, v.value));
    const line = [...byDate.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, value]) => ({ date, value }));
    const side = (v) => (v === null ? "–" : `${fmt(v, t.decimals)} ${t.unit}`);
    return {
      key: `mob-${t.key}`,
      label: t.label,
      unit: t.key === "wallArms" ? "" : t.unit,
      decimals: t.decimals,
      current: st ? { date: st.date, value: st.value } : null,
      currentNote: st?.sides ? `links ${side(st.sides.left)} · rechts ${side(st.sides.right)}` : t.key === "wallArms" && st ? MP.testValueText(t, st.value) : null,
      series: line,
      higherIsBetter: true,
      flat: t.key === "kneeWall" || t.key === "wallArms" ? 0.5 : 5,
      rank: null,
      assessment: st ? { level: LEVEL[st.level], label: MP.TEST_LEVEL_LABELS[st.level], text: `${t.targetText}. ${t.how}` } : null,
      source: null,
      caveat: `${t.targetText}. ${t.how} Programme dazu: Training → Pläne → Mobility-Programme.`,
      metricId: t.metrics[0],
    };
  });
}

function mobilityCheckHtml(db) {
  return `<section class="card lng">
      <div class="wo-head"><h3>Mobility-Check</h3><span class="muted small">Funktionstests der Beweglichkeit</span></div>
      <p class="muted small card-info">Vier einfache Tests für Sprunggelenk, Hüfte, Schulter und Griff – gewertet gegen ein festes Ziel; bei „Knie zur Wand“ zählt die engere Seite. Passende Programme stehen unter Training → Pläne.</p>
      <div class="lng__grid">${mobilityTiles(db).map(tileHtml).join("")}</div>
    </section>`;
}

/** Built to Move (1.340.0, wie PC 1.0.402): sieben Tests, schlechtere Seite zählt, teils „weniger ist besser“. */
export function btmTiles(db) {
  const B = D.builtToMove;
  return B.BTM_TESTS.map((t) => {
    const series = new Map(t.metrics.map((id) => [id, rawSeriesOf(db, id)]));
    const st = B.btmState(t, series);
    const side = (v) => (v === null ? "–" : `${fmt(v, t.decimals)} ${t.unit}`);
    return {
      key: `btm-${t.key}`,
      label: t.label,
      unit: t.unit,
      decimals: t.decimals,
      current: st ? { date: st.date, value: st.value } : null,
      currentNote: st?.sides ? `links ${side(st.sides.left)} · rechts ${side(st.sides.right)}` : null,
      series: B.btmLine(t, series),
      higherIsBetter: t.better === "higher",
      flat: t.decimals > 0 ? 0.5 : 1,
      rank: null,
      assessment: st ? { level: st.level, label: t.practice ? `Übungswert · ${st.label}` : st.label, text: `${t.targetText}. ${t.note}` } : null,
      source: null,
      caveat: `${t.targetText}. ${t.note}`,
      metricId: t.metrics[0],
    };
  });
}

function btmHtml(db) {
  return `<section class="card lng">
      <div class="wo-head"><h3>Built to Move</h3><span class="muted small">Tests zu den 10 Vitalparametern</span></div>
      <p class="muted small card-info">Sieben Tests aus „Built to Move“ – eingetragen unter Body &amp; Longevity → Erfassen. Bei zwei Seiten zählt die schlechtere; bei Absetzern und Sitzstunden ist weniger besser. Atem anhalten ist ein Übungswert ohne Norm.</p>
      <div class="lng__grid">${btmTiles(db).map(tileHtml).join("")}</div>
    </section>`;
}

/** Kacheln und Laborzeilen aus den zusammengeführten Daten (für Ansicht und Tests). */
export function longevityData(db, analytes, draws, day) {
  const L = LG();
  const M = L.LONGEVITY_METRICS;
  const profile = db.profile ?? null;
  const vo2 = seriesOf(db, M.vo2max);
  const rhr = seriesOf(db, M.restingHr);
  const hrv = seriesOf(db, M.hrv);
  const fat = seriesOf(db, M.bodyFat);
  const muscle = seriesOf(db, M.muscleMass);
  const tiles = [
    normTile("vo2max", "VO2max", "ml/kg/min", 1, L.VO2MAX_NORMS, vo2, vo2.at(-1) ?? null, null, profile, 0.5, M.vo2max),
    gripTile(db.grip, profile),
    normTile("rhr", "Ruhepuls", "bpm", 0, L.RESTING_HR_NORMS, rhr, L.recentMean(rhr, 7), "Mittel der letzten 7 Messtage", profile, 1, M.restingHr),
    normTile("hrv", "HRV (RMSSD)", "ms", 0, L.HRV_NORMS, hrv, L.recentMean(hrv, 7), "Mittel der letzten 7 Messtage", profile, 2, M.hrv),
    normTile("fat", "Körperfett", "%", 1, L.BODY_FAT_NORMS, fat, fat.at(-1) ?? null, null, profile, 0.5, M.bodyFat),
    {
      key: "muscle",
      label: "Skelettmuskelmasse",
      unit: "kg",
      decimals: 1,
      current: muscle.at(-1) ?? null,
      currentNote: null,
      series: muscle,
      higherIsBetter: true,
      flat: 0.3,
      rank: null,
      source: null,
      caveat: "Muskelmasse von Körperfettwaagen (BIA) eignet sich für den eigenen Verlauf, nicht für den Vergleich mit Studiendaten.",
      metricId: M.muscleMass,
    },
    srtTile(bestSeriesOf(db, D.functionTests.FUNCTION_TEST_METRICS.srt)),
    stanceTile(bestSeriesOf(db, D.functionTests.FUNCTION_TEST_METRICS.stance), profile),
    (() => {
      const F = D.functionTests;
      const sr = bestSeriesOf(db, F.FUNCTION_TEST_METRICS.sitReach);
      return normTile("sitreach", "Sit-and-Reach", "cm", 1, F.SIT_REACH_NORMS, sr, sr.at(-1) ?? null, "bester Versuch", profile, 1, F.FUNCTION_TEST_METRICS.sitReach);
    })(),
  ];
  const labRows = L.LONGEVITY_LABS.map(({ id, why }) => {
    const analyte = analytes.find((a) => a.id === id);
    if (!analyte) return null;
    const points = D.lab.seriesFor(draws, analyte);
    return { analyte, why, last: points.at(-1) ?? null, prev: points.length > 1 ? points.at(-2) : null };
  }).filter(Boolean);
  const A = D.longevityAreas;
  const areas = A.longevityAreas({
    sex: sexOf(profile),
    heightCm: profile?.height_cm ?? null,
    tiles,
    waist: seriesOf(db, A.AREA_METRICS.waist),
    systolic: seriesOf(db, A.AREA_METRICS.systolic),
    diastolic: seriesOf(db, A.AREA_METRICS.diastolic),
    labs: A.latestAreaLabs(draws),
  });
  const course = D.phenoAge.phenoAgeCourse(draws, (date) => ageOn(profile, date));
  const consent = D.goalAdvice.parseConsent(db.settings?.get(D.goalAdvice.AI_CONSENT_KEY) ?? null) !== null;
  return { tiles, labRows, day, areas, course, consent };
}

const AREA_CLASS = { good: "is-good", mid: "is-mid", poor: "is-poor" };

/** Antippen eines Werts im Gesamtbild: Verlauf bzw. Erfassen (wie die Kacheln). */
function areaOpen(link, key) {
  if (link.kind === "lab") return link.id ? `data-act="lng-lab" data-arg="${esc(link.id)}"` : `data-act="lng-labs"`;
  if (link.kind === "grip") return `data-act="lng-grip"`;
  if (link.kind === "metric" && link.id) return `data-go="body-metric" data-arg="${esc(link.id)}"`;
  return "";
}

/** Gesamtbild nach Bereichen (wie am PC `AreasCard`). */
export function areasHtml(areas, consent) {
  const A = D.longevityAreas;
  return `<section class="card lng-areas-card">
    <h3>Gesamtbild nach Bereichen</h3>
    <p class="muted small card-info">${esc(A.AREA_METHOD)} Grenzen und Quellen stehen bei jedem Wert unter „Grenze und Quelle“.</p>
    ${consent ? "" : `<p class="muted small card__note">Werte und Grenzen ohne Bewertung. Ampel und Einordnung gibt es mit Einwilligung unter Settings → Hauptziele.</p>`}
    <div class="lng-areas">${areas
      .map(
        (a) => `<section class="lng-area ${consent && a.status ? AREA_CLASS[a.status] : "is-none"}" aria-label="${esc(a.label)}">
        <div class="lng-area__head"><h4 class="lng-area__title">${esc(D.softHyphenate(a.label))}</h4>${consent && a.status ? `<span class="lng-area__status">${esc(A.AREA_STATUS_LABELS[a.status])}</span>` : ""}</div>
        <p class="muted small">${a.measured} von ${a.markers.length} erfasst</p>
        <ul class="lng-area__list">${a.markers
          .map((m) => {
            const open = areaOpen(m.link, m.key);
            const meta = [m.date ? D.formatDate(m.date) : null, ...m.facts].filter(Boolean).join(" · ");
            const head = `<span class="lng-marker__label">${esc(D.softHyphenate(m.label))}</span><span class="lng-marker__value">${m.valueText ? esc(m.valueText) : "–"}</span>`;
            return `<li class="lng-marker ${consent && m.status ? AREA_CLASS[m.status] : ""}">
            ${open ? `<button class="lng-marker__open" ${open} aria-label="${esc(m.label)}: ${m.valueText ? "Verlauf" : "Erfassen"}">${head}</button>` : `<div class="lng-marker__open">${head}</div>`}
            ${meta ? `<p class="muted small">${esc(meta)}</p>` : ""}
            ${consent && m.statusText ? `<p class="lng-marker__status small">${esc(m.statusText)}</p>` : ""}
            ${!m.valueText && open ? `<p class="muted small">Noch kein Wert – antippen zum Erfassen.</p>` : ""}
            <details class="lng-marker__norm"><summary>Grenze und Quelle</summary><p class="small">${esc(m.norm)}</p><p class="muted small">Quelle: ${esc(m.source)}</p></details>
          </li>`;
          })
          .join("")}</ul>
      </section>`,
      )
      .join("")}</div>
  </section>`;
}

const years = (v) => `${fmt(v, 1)} Jahre`;

function diffText(diff) {
  if (Math.abs(diff) < 0.05) return "gleich dem kalendarischen Alter";
  return `${fmt(Math.abs(diff), 1)} Jahre ${diff < 0 ? "unter" : "über"} dem kalendarischen Alter`;
}

/** Phänotypisches Alter (wie am PC `PhenoAgeCard`). */
export function phenoHtml(course, consent) {
  const P = D.phenoAge;
  const done = course.filter((c) => c.phenoAge !== null);
  const latest = done.at(-1) ?? null;
  const lastAny = course.at(-1) ?? null;
  const pending = lastAny && lastAny.phenoAge === null ? lastAny : null;
  const now =
    latest && latest.age !== null
      ? `<div class="pheno-now">
        <p class="pheno-now__value">${esc(years(latest.phenoAge))}</p>
        <p class="small">Blutabnahme ${esc(D.formatDate(latest.date))} · kalendarisch ${latest.age} Jahre${latest.diff !== null ? ` · ${esc(diffText(latest.diff))}` : ""}</p>
        ${consent && latest.diff !== null ? `<p class="pheno-now__verdict small">${esc(P.PHENO_VERDICT_TEXT[P.phenoVerdict(latest.diff)])}</p>` : ""}
        ${latest.notes.length ? `<p class="muted small">${esc(latest.notes.join(" "))}</p>` : ""}
        <details class="pheno-now__inputs"><summary>Verwendete Werte</summary><dl class="pheno-inputs">${latest.inputs
          .map((i) => `<div><dt>${esc(i.analyteName)}</dt><dd>${esc(D.lab.formatLabValue(i.value, i.comparator))} ${esc(i.unit)}</dd></div>`)
          .join("")}</dl></details>
      </div>`
      : `<p class="muted small">Noch keine Blutabnahme mit allen neun Werten. Benötigt: ${esc(P.PHENO_INPUTS.map((d) => d.label).join(", "))}.</p><button class="btn block" data-act="lng-labs">Blutabnahme eintragen</button>`;
  const rest = pending
    ? `<p class="muted small">Blutabnahme ${esc(D.formatDate(pending.date))}: ${esc(pending.missing.length ? `es fehlen ${pending.missing.join(", ")}.` : "alle Werte vorhanden.")} ${esc(pending.notes.join(" "))}</p>`
    : "";
  const list =
    done.length > 1
      ? `<ul class="pheno-list">${[...done]
          .reverse()
          .map(
            (c) => `<li><span>${esc(D.formatDate(c.date))}</span><span><b>${esc(fmt(c.phenoAge, 1))}</b> <span class="muted small">bei ${c.age} Jahren · ${c.diff > 0 ? "+" : c.diff < 0 ? "−" : "±"}${esc(fmt(Math.abs(c.diff), 1))}</span></span></li>`,
          )
          .join("")}</ul>`
      : "";
  return `<section class="card pheno">
    <h3>Phänotypisches Alter (PhenoAge)</h3>
    <div class="muted small card-info"><p>${esc(P.PHENO_METHOD)}</p><p>Quelle: ${esc(P.PHENO_SOURCE)}.</p><ul>${P.PHENO_LITERATURE.map((l) => `<li>${esc(l)}</li>`).join("")}</ul></div>
    ${now}${rest}${list}
  </section>`;
}

/** Inhalt des Reiters „Überblick“. */
// ------------------------------------------------------------------ Die 10 Vitalparameter (1.352.0)

/**
 * Die 10 Vitalparameter als Zeilen mit Band (1.352.0, wie PC 1.0.414 `VitalSignsCard.tsx`, Ansicht 3):
 * Wert, Band mit vier Bereichen und Stelle des Werts; „üben →“ klappt die Übung auf. Logik und Grenzen:
 * `src/domain/vitalSigns.ts` (D.vitalSigns). Referenzwerte und Quellen ganz unten auf der Seite.
 */
const VS_DAY_MS = 86_400_000;
const vsShift = (d, n) => new Date(Date.parse(`${d}T12:00:00Z`) + n * VS_DAY_MS).toISOString().slice(0, 10);

function vitalHabits(db, t) {
  try {
    const from = vsShift(t, -3);
    const dates = [0, 1, 2, 3].map((i) => vsShift(from, i));
    const foodOf = (id) => {
      const f = db.foods?.get(id);
      return f ? { name: f.name, brand: f.brand ?? null, category: f.category ?? null, notes: f.notes ?? null } : null;
    };
    const vegByDate = new Map(dates.map((iso) => [iso, D.veg800.veg800Day(PDB.mealDay(db, iso).meals.flatMap((m) => m.items), foodOf).grams]));
    const weight = PDB.latestMeasurement(db, PDB.WEIGHT_METRIC_ID, t);
    return [...D.btmChallengeHabits.habitDays({ insights: O.insightsFor(db, from, t), vegByDate, weightKg: weight?.value ?? null, today: t }, dates).values()];
  } catch {
    return [];
  }
}

export function vitalRowsFor(db, t = today()) {
  const B = D.builtToMove;
  const btm = new Map(B.BTM_TESTS.map((x) => [x.key, B.btmState(x, new Map(x.metrics.map((id) => [id, rawSeriesOf(db, id)])))]));
  const srt = bestSeriesOf(db, D.functionTests.FUNCTION_TEST_METRICS.srt).at(-1) ?? null;
  return D.vitalSigns.vitalRows({ btm, srt, habits: vitalHabits(db, t), age: ageOn(db.profile ?? null, t), today: t });
}

function vitalsHtml(db) {
  const V = D.vitalSigns;
  const rows = vitalRowsFor(db);
  const sum = V.vitalSummary(rows);
  const open = X.S.vitalOpen ?? null;
  return `<section class="card vital-card" id="vitals">
      <div class="wo-head"><h3>Die 10 Vitalparameter</h3><span class="muted small">Built to Move</span></div>
      <p class="muted small card-info">Jede Zeile zeigt deinen Wert auf einem Band: ausbaufähig · darunter · auf dem Weg · gut. Tests trägst du unter Body &amp; Longevity → Erfassen ein; Schritte, Obst und Gemüse, Protein und Schlaf kommen von selbst aus deinen Daten. Referenzwerte und Quellen stehen am Ende der Seite.</p>
      <ul class="vital-list">${rows
        .map((r) => {
          const lvl = r.level ? V.VITAL_LEVEL_LABELS[r.level] : r.label;
          const act =
            r.valueText === null && !r.auto
              ? `<button class="linkbtn" data-act="menu-go" data-arg="body" data-tab="entry">messen →</button>`
              : `<button class="linkbtn" data-act="vital-open" data-arg="${esc(r.key)}" aria-expanded="${open === r.key}">üben →</button>`;
          return `<li class="vital-row${r.practice ? " is-practice" : ""}">
          <span class="vital-row__n">${r.vital}</span>
          <span class="vital-row__name"><b>${esc(r.name)}</b><span class="muted small">${esc(r.test)}${r.auto ? " · automatisch" : ""}</span></span>
          <span class="vital-band${r.position === null ? " is-empty" : ""}" role="img" aria-label="${esc(r.level ? `${r.label} – ${lvl}` : r.label)}">${r.segments
            .map((x) => `<i class="vital-band__seg is-${x}"></i>`)
            .join("")}${r.position === null ? "" : `<b class="vital-band__mark" style="left:${(r.position * 100).toFixed(1)}%"></b>`}</span>
          <span class="vital-row__val"><b>${esc(r.valueText ?? "–")}</b><span class="small vital-row__lvl${r.level ? ` is-${r.level}` : ""}">${esc(lvl)}</span></span>
          <span class="vital-row__act">${act}</span>
          ${
            open === r.key
              ? `<p class="vital-row__more small"><b>Was hilft:</b> ${esc(r.practiceText)}.${r.detail ? ` ${esc(r.detail)}.` : ""} Einordnung: ${esc(r.label)}${r.date ? ` · Stand ${esc(D.formatDate(r.date))}` : "."}</p>`
              : ""
          }
        </li>`;
        })
        .join("")}</ul>
      <p class="vital-sum small"><span><b>${sum.good}</b> gut</span><span><b>${sum.average}</b> auf dem Weg</span><span><b>${sum.below + sum.low}</b> ausbaufähig</span><span><b>${sum.open}</b> offen</span></p>
    </section>`;
}

function vitalRefsHtml() {
  const V = D.vitalSigns;
  return `<section class="card vital-refs">
      <div class="wo-head"><h3>Vitalparameter: Referenzwerte und Quellen</h3></div>
      <p class="muted small">${esc(V.VITAL_REFERENCE_NOTE)}</p>
      ${V.VITAL_REFERENCES.map(
        (r) => `<div class="vital-ref"><p class="small"><b>${esc(r.vital)}</b> · ${esc(r.test)}</p><p class="small">${esc(r.bands)}</p><p class="muted small">Quelle: ${esc(r.source)}</p></div>`,
      ).join("")}
    </section>`;
}

export function longevityTabHtml() {
  const S = X.S;
  if (!S.catalog?.body) {
    return `<section class="card"><p class="small">Für den Überblick bitte einmal eine neue Exportdatei vom PC laden (am PC Import/Export → „Für die Handy-App exportieren“, dann hier unter Import/Export „Neue Exportdatei laden“).</p></section>`;
  }
  const day = today();
  const db = buildDb();
  const { tiles, labRows, areas, course, consent } = longevityData(db, H.analytesOf(S.catalog, S.health, day), H.drawsOf(S.catalog, S.health), day);
  const rated = tiles.filter((t) => t.rank);
  const good = rated.filter((t) => t.rank.betterThan >= 60).length;
  const measured = labRows.filter((r) => r.last);
  const missing = labRows.filter((r) => !r.last);
  const L = D.lab;
  return `<section class="card lng">
      <div class="wo-head"><h3>Lifespan-Kern</h3><span class="muted small">Stand ${esc(D.formatDate(day))}</span></div>
      <p class="lng__summary">${
        rated.length === 0
          ? "Noch keine Leitwerte mit Altersnorm erfasst."
          : `${good} von ${rated.length} eingeordneten Leitwerten mindestens „gut“ (besser als 60 % deiner Altersgruppe).`
      }</p>
      <p class="muted small card-info">Eingeordnet wird jeweils gegen Menschen gleichen Geschlechts und Alters aus großen Studien (Quelle in jeder Kachel). Normen stammen aus Labor- bzw. Praxismessungen; Uhr und Waage messen anders – entscheidend ist dein eigener Verlauf. Die Leiste zeigt „besser als x %“: links ungünstig, rechts günstig.</p>
      <div class="lng__grid">${tiles.map(tileHtml).join("")}</div>
    </section>
    ${mobilityCheckHtml(db)}
    ${vitalsHtml(db)}
    ${btmHtml(db)}
    ${areasHtml(areas, consent)}
    ${phenoHtml(course, consent)}
    <section class="card lng-labs">
      <h3>Laborwerte für die Lebensspanne</h3>
      <p class="muted small card-info">Letzter Wert gegen den Referenzbereich (laut Befund, eigener Bereich oder Vorgabebereich nach Geschlecht und Alter). Eintragen und Verläufe unter Health → Blutabnahmen.</p>
      ${
        measured.length
          ? `<ul class="lng-labs__list">${measured
              .map(
                ({ analyte, why, last, prev }) => `<li><button class="lng-labs__row" data-act="lng-lab" data-arg="${esc(analyte.id)}">
                <span class="lng-labs__name"><b>${esc(analyte.name)}</b><span class="muted small">${esc(why)}</span></span>
                <span class="lng-labs__val"><b>${esc(L.formatLabValue(last.value, last.comparator))}</b> <span class="muted small">${esc(last.unit)}</span>
                  <span class="lab-flag lab-flag--${last.flag}">${esc(L.FLAG_MARKS[last.flag])} ${esc(L.FLAG_LABELS[last.flag])}</span></span>
                <span class="muted small">${esc(D.formatDate(last.date))}${L.formatRange(last.range) ? ` · Ref. ${esc(L.formatRange(last.range))}` : ""}${prev ? ` · vorher ${esc(L.formatLabValue(prev.value, prev.comparator))} (${esc(D.formatDate(prev.date))})` : ""}</span>
              </button>${masterclassLinkHtml(analyte.name)}</li>`,
              )
              .join("")}</ul>`
          : `<p class="muted">Noch keine dieser Laborwerte eingetragen.</p><button class="btn block" data-act="lng-labs">Zu den Laborwerten</button>`
      }
      ${missing.length ? `<p class="muted small">Noch nicht gemessen: ${esc(missing.map((m) => m.analyte.name).join(", "))}.</p>` : ""}
    </section>
    ${vitalRefsHtml()}`;
}

export const longevityActions = {
  "vital-open": (el) => {
    X.S.vitalOpen = X.S.vitalOpen === el.dataset.arg ? null : el.dataset.arg;
    X.rerender();
  },
  "lng-lab": (el) => {
    X.S.healthTrend = el.dataset.arg;
    X.S.healthTab = "trend";
    X.go("health");
  },
  "lng-labs": () => {
    X.S.healthTab = "draws";
    X.go("health");
  },
  // Griffkraft hat keinen Messgrößen-Verlauf: Werte erfassen öffnen
  "lng-grip": () => X.go("quickfill"),
};
