// Jumyō Stark Prinzip Mobil – Body & Longevity → Dashboard (1.191.0, wie am PC 1.0.258, Wunsch des Nutzers 29.11.2026):
// alle eingetragenen Körperwerte als Kacheln mit letztem Wert, Veränderung im Zeitraum und kleinem Verlauf.
// Tippen öffnet den Verlauf der Messgröße (bestehende Ansicht mit großem Diagramm und allen Werten).
// Rechenregeln aus src/domain/bodyDashboard.ts (über pcdomain.js), am PC dieselben.

import * as B from "./bodydata.js";
import * as D from "./pcdomain.js";
import { X, today, buildDb } from "./diary.js";
import { gripMeasurements, gripProfile } from "./gripview.js";

const esc = (v) => X.esc(v);
const fmtNum = (v, d = 1) =>
  v === null || v === undefined ? "–" : (Math.round(v * 10 ** d) / 10 ** d).toLocaleString("de-DE", { minimumFractionDigits: d, maximumFractionDigits: d });
const fmtDay = (iso) => {
  const [y, m, d] = String(iso).split("-");
  return `${d}.${m}.${y}`;
};
const ARROW = { up: "↗", down: "↘", flat: "→" };
const signed = (v, d) => `${v > 0 ? "+" : v < 0 ? "−" : "±"}${fmtNum(Math.abs(v), d)}`;

const W = 160;
const H = 40;

function sparkHtml(tile) {
  const s = D.sparkline(tile.points, W, H);
  if (!s) return `<span class="dash-tile__spark dash-tile__spark--empty">ein Wert</span>`;
  return `<svg class="dash-tile__spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">
    <path d="${s.area}" class="dash-tile__area"/><path d="${s.line}" class="dash-tile__line" vector-effect="non-scaling-stroke"/>
    <circle cx="${s.last.x}" cy="${s.last.y}" r="2.5" class="dash-tile__dot"/></svg>`;
}

/** Kacheln je Bereich für die Messgrößen mit Werten (rein, für Tests). `only`: nur diese Messgrößen (Prime). */
export function dashSections(catalog, local, range, day, only = null) {
  const all = B.allValues(catalog, local);
  const withTile = (catalog?.body?.metrics ?? [])
    .filter((m) => !m.archived && (!only || only.includes(m.id)))
    .map((m) => ({
      ...m,
      tile: D.dashboardTile(m.decimals ?? 1, (all.get(m.id) ?? []).map((v) => ({ date: v.row.date, value: Number(v.row.value) })), {
        today: day,
        range,
      }),
    }))
    .filter((m) => m.tile);
  return B.metricSections(withTile);
}

const CORE_KEY = "lifespan.bodyDash.core";
const CLOSED_KEY = "lifespan.bodyDash.closed";
const readStore = (k) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const writeStore = (k, v) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    // ohne Speicher gilt die Wahl bis zum Neuladen
  }
};

function tileHtml(m, section, core = false) {
  const t = m.tile;
  const d = m.decimals ?? 1;
  return `<button type="button" class="dash-tile${core ? " dash-tile--core" : ""} ${t.outOfRange ? "dash-tile--old" : ""}" data-go="body-metric" data-arg="${esc(m.id)}">
    ${section ? `<span class="dash-tile__cat">${esc(D.softHyphenate(section))}</span>` : ""}
    <span class="dash-tile__name">${esc(D.softHyphenate(m.name))}</span>
    <span class="dash-tile__value">${fmtNum(t.latest.value, d)} ${esc(m.unit)}</span>
    <span class="dash-tile__meta">${
      t.change && t.trend ? `<span class="dash-tile__change dash-tile__change--${t.trend}">${ARROW[t.trend]} ${signed(t.change.delta, d)} ${esc(m.unit)}</span>` : ""
    }<span class="muted">${fmtDay(t.latest.date)}</span></span>
    ${sparkHtml(t)}
    ${t.count > 1 ? `<span class="dash-tile__range muted">Min ${fmtNum(t.min, d)} · Max ${fmtNum(t.max, d)} · ${t.count} Werte</span>` : ""}
  </button>`;
}

/** Letzte Werte der Longevity-Marker und Profil (1.295.0, wie PC 1.0.354) */
export function markerData(day = today()) {
  const db = buildDb();
  const all = B.allValues(X.S.catalog, X.S.body?.local ?? B.emptyBodyLocal());
  const latest = new Map();
  for (const m of D.longevityMarkers.MARKERS) {
    if (!m.metricId) continue;
    for (const v of all.get(m.metricId) ?? []) {
      const date = v.row.date;
      const old = latest.get(m.metricId);
      if (!old || date > old.date) latest.set(m.metricId, { value: Number(v.row.value), date });
    }
  }
  const grips = gripMeasurements(db);
  const profile = gripProfile(db);
  return { latest, grip: grips.length ? grips[grips.length - 1] : null, profile, day };
}

/** „Was sagt deine Waage?“ (1.313.0, wie PC 1.0.375 `DashboardTab.ScaleStoryBox`) */
export function scaleStoryHtml(day = today()) {
  const all = B.allValues(X.S.catalog, X.S.body?.local ?? B.emptyBodyLocal());
  const list = [];
  for (const [metricId, vals] of all) for (const v of vals) list.push({ metricId, date: v.row.date, value: Number(v.row.value) });
  const s = D.scaleStory.scaleStory(list, day);
  if (!s.changes.length) return "";
  const F = (v) => D.formatNumber(v, 1);
  return `<section class="scale-story"><h4>Was sagt deine Waage?</h4>${s.verdict ? `<p class="scale-story__verdict">${esc(s.verdict)}</p>` : ""}
    <ul class="scale-story__list">${s.changes
      .map((c) => `<li><span>${esc(c.label)}</span> <strong class="tnum">${esc(D.formatSigned(c.diff, 1))} ${c.unit === "%" ? "Prozentpunkte" : esc(c.unit)}</strong> <span class="muted small">${F(c.before)} → ${F(c.now)} ${esc(c.unit)}</span></li>`)
      .join("")}</ul><p class="card__note">${esc(s.basis)}</p></section>`;
}

/** Karte „Longevity-Marker“ oben im Dashboard (Vorschlag A vom 12.12.2026) */
export function markersCardHtml() {
  const LM = D.longevityMarkers;
  const { latest, grip, profile, day } = markerData();
  const age = D.grip.profileAgeOn(profile, day);
  const sex = profile?.sex === "male" || profile?.sex === "female" ? profile.sex : null;
  const tiles = LM.MARKERS.map((m) => {
    if (m.key === "grip") {
      if (!grip) return { m, value: null, date: null, status: null };
      const ev = D.grip.evaluateMeasurement(grip, profile);
      return { m, value: (grip.leftKg + grip.rightKg) / 2, date: grip.date, status: ev.ok ? LM.gripStatus(ev.result.percentile) : null };
    }
    const v = latest.get(m.metricId);
    if (!v) return { m, value: null, date: null, status: null };
    return { m, value: v.value, date: v.date, status: LM.markerStatus(m.key, v.value, age, sex) };
  });
  const vo2 = tiles.find((t) => t.m.key === "vo2max")?.value ?? null;
  const reserve = vo2 !== null ? LM.vo2Reserve(vo2, age) : null;
  const due = LM.testsDue(Object.fromEntries(tiles.map((t) => [t.m.key, t.date])), day);
  const tileHtml2 = (t) => `<button type="button" class="lm-tile${t.status ? ` lm-tile--${t.status.level}` : ""}" data-act="body-tab" data-arg="entry" title="${t.date ? `Gemessen am ${fmtDay(t.date)}` : "Noch kein Wert – jetzt erfassen"}">
      <span class="lm-tile__name">${esc(t.m.name)}</span>
      <span class="lm-tile__value">${t.value !== null ? `${fmtNum(t.value, t.m.decimals)} <small>${esc(t.m.unit === "Punkte" ? "P." : t.m.unit)}</small>` : "–"}</span>
      <span class="lm-tile__status">${esc(t.status?.label ?? (t.value === null ? "noch kein Wert" : "Profil ergänzen"))}</span></button>`;
  return `<section class="lm-card" aria-label="Longevity-Marker"><h4 class="lm-card__title">Longevity-Marker</h4>
    <div class="lm-grid">${tiles.map(tileHtml2).join("")}</div>
    ${
      reserve
        ? `<div class="lm-reserve lm-reserve--${reserve.level}"><span class="lm-reserve__label">Was brauchst du mit 80?</span>
      <div class="lm-reserve__bar" aria-hidden="true"><span style="width:${Math.round(reserve.fill * 100)}%"></span></div>
      <span class="lm-reserve__text">${esc(reserve.text)}${reserve.needNow !== null ? ` · Für 25 ml/kg/min mit 80 brauchst du heute etwa ${fmtNum(reserve.needNow, 1)}` : ""}</span>
      <p class="muted small card__note">${esc(LM.VO2_RESERVE_INFO)}</p></div>`
        : ""
    }
    ${due.text ? `<button type="button" class="lm-due lm-due--${due.tone}" data-act="body-tab" data-arg="entry"><span aria-hidden="true">⚠</span> ${esc(due.text)}</button>` : ""}
  </section>`;
}

/**
 * Reiter „Dashboard“; in Prime (1.219.0, wie PC 1.0.285) als Überblick mit `only` = Gewicht, Körperfett und
 * Taille und eigenem Titel.
 */
export function dashboardTabHtml({ only = null, title = "Dashboard" } = {}) {
  const range = D.parseDashRange(X.S.bodyDashRange);
  // „Umfänge auswerten“ aus dem Erfassen (1.414.0): nur dieser Bereich
  const area = only ? null : (X.S.bodyDashArea ?? null);
  const sections = dashSections(X.S.catalog, X.S.body?.local ?? B.emptyBodyLocal(), range, today(), only).filter((s) => !area || s.category === area);
  const areaLabel = area ? (B.metricSections(X.S.catalog?.body?.metrics ?? []).find((s) => s.category === area)?.label ?? "") : "";
  const seg = D.DASHBOARD_RANGES.map(
    (r) => `<button class="${r.value === range ? "is-active" : ""}" data-act="body-dash-range" data-arg="${r.value}" aria-pressed="${r.value === range}">${esc(r.label)}</button>`,
  ).join("");
  let body;
  if (only) {
    // Prime: eine durchgehende Fläche, der Bereich steht klein in der Kachel
    const tiles = sections.flatMap((sec) => sec.groups.flatMap((g) => g.metrics).map((m) => tileHtml(m, sec.label)));
    body = tiles.length ? `<div class="dash-grid">${tiles.join("")}</div>` : "";
  } else if (area) {
    const groups = sections
      .flatMap((s) => s.groups)
      .map((g) => `<section class="dash-group">${g.label ? `<h4>${esc(g.label)}</h4>` : ""}<div class="dash-grid">${g.metrics.map((m) => tileHtml(m, null)).join("")}</div></section>`)
      .join("");
    body = `${area === "weight" || area === "composition" ? scaleStoryHtml() : ""}${area === "fitness" ? markersCardHtml() : ""}${groups}`;
  } else {
    // 1.292.0 (wie PC 1.0.351): vier Kernwerte oben, darunter Sachgruppen zum Aufklappen
    const metrics = X.S.catalog?.body?.metrics ?? [];
    if (X.S.bodyDashCore === undefined) X.S.bodyDashCore = D.parseCoreIds(readStore(CORE_KEY));
    if (X.S.bodyDashClosed === undefined) X.S.bodyDashClosed = D.parseCoreIds(readStore(CLOSED_KEY)) ?? [];
    const layout = D.dashboardGroups(sections, X.S.bodyDashCore ?? D.defaultCoreIds(metrics));
    X.S.bodyDashCoreNow = layout.core.map((m) => m.id);
    const core = layout.core.length ? `<div class="dash-core">${layout.core.map((m) => tileHtml(m, null, true)).join("")}</div>` : "";
    const groups = layout.groups
      .map((g) => {
        const isClosed = X.S.bodyDashClosed.includes(g.key);
        return `<section class="dash-group"><button type="button" class="dash-group__head" data-act="body-dash-group" data-arg="${esc(g.key)}" aria-expanded="${!isClosed}">
          <span aria-hidden="true">${isClosed ? "▸" : "▾"}</span><span class="dash-group__label">${esc(g.label)}</span><span class="dash-group__count muted">${g.metrics.length}</span></button>
          ${isClosed ? "" : `<div class="dash-grid">${g.metrics.map((m) => tileHtml(m, null)).join("")}</div>`}</section>`;
      })
      .join("");
    body = `${scaleStoryHtml()}${markersCardHtml()}${core || groups ? `${core}${groups}` : ""}`;
  }
  return `<section class="card card--body"><div class="card__head"><h3>${esc(area ? `${areaLabel} – Auswertung` : title)}</h3></div>
    ${area ? `<p class="row-actions"><button type="button" class="btn sm" data-act="body-eval-back" data-arg="${esc(area)}">← Zurück zum Erfassen</button><button type="button" class="btn sm ghost" data-act="body-eval-all">Alle Bereiche zeigen</button></p>` : ""}
    <p class="card__note">Veränderung, Min/Max und Verlauf beziehen sich auf den gewählten Zeitraum. Gibt es darin keinen
      Wert, zeigt die Kachel grau den letzten bekannten. Tippen öffnet den Verlauf mit allen Werten${only || area ? "" : "; dort lässt sich ein Wert oben als Kernwert zeigen"}.</p>
    <span class="segmented dash-range" role="group" aria-label="Zeitraum">${seg}</span>
    ${body || `<p class="empty">Noch keine Werte. Unter „Erfassen“ trägst du sie ein.</p>`}
  </section>`;
}

/** Knopf im Verlauf einer Messgröße: als Kernwert oben zeigen bzw. herausnehmen */
export function coreToggleHtml(metricId) {
  const ids = X.S.bodyDashCoreNow ?? X.S.bodyDashCore ?? D.defaultCoreIds(X.S.catalog?.body?.metrics ?? []);
  const isCore = ids.includes(metricId);
  return `<button type="button" class="linkbtn small" data-act="body-dash-core" data-arg="${esc(metricId)}">${isCore ? "Aus den Kernwerten nehmen" : "📌 Im Dashboard oben als Kernwert zeigen"}</button>`;
}

export const dashActions = {
  "body-dash-group": (el) => {
    const k = el.dataset.arg;
    const list = X.S.bodyDashClosed ?? [];
    X.S.bodyDashClosed = list.includes(k) ? list.filter((x) => x !== k) : [...list, k];
    writeStore(CLOSED_KEY, JSON.stringify(X.S.bodyDashClosed));
    X.rerender();
  },
  "body-dash-core": (el) => {
    const ids = X.S.bodyDashCoreNow ?? X.S.bodyDashCore ?? D.defaultCoreIds(X.S.catalog?.body?.metrics ?? []);
    X.S.bodyDashCore = D.toggleCore(ids, el.dataset.arg);
    X.S.bodyDashCoreNow = X.S.bodyDashCore;
    writeStore(CORE_KEY, JSON.stringify(X.S.bodyDashCore));
    X.rerender();
  },
  "body-dash-range": (el) => {
    X.S.bodyDashRange = D.parseDashRange(el.dataset.arg);
    X.rerender();
  },
};
