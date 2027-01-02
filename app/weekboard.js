// Jumyō Stark Prinzip Mobil – Auswertungen im Wochenblick (1.417.0, wie PC 1.0.526 `ui/components/WeekBoard.tsx`).
//
// Je Seite sechs Kacheln mit Wochenwert und kleiner Grafik, darunter der Verlauf über acht Wochen und Zeilen,
// die eine der bisherigen Karten öffnen. Gerechnet wird in pcdomain.js (`D.weekBoard`, `D.weekBoards`,
// `D.weekBoardBars`, `D.labBoard` = src/domain), hier steht nur die Darstellung. Karten, die in keiner Zeile
// vorkommen, erscheinen von selbst als Knopf am Ende – so geht keine Auswertung verloren.

import * as D from "./pcdomain.js";
import * as O from "./pcoverview.js";
import { X, today } from "./diary.js";
import { wearableOf } from "./heart.js";
import { boardState as st } from "./boardstate.js";

const esc = (v) => X.esc(v);
const WB = () => D.weekBoard;

/** Gezeigte Woche (Montag); `dflt` beim ersten Öffnen. */
export function boardWeek(page, dflt) {
  const s = st(page);
  const current = D.trends.weekStart(today());
  if (!s.week || s.week > current) s.week = dflt ?? WB().defaultBoardWeek(today());
  return s.week;
}

/** Einträge und Uhr ab zwölf Wochen vor der gezeigten Woche (wie `weekBoardData.ts` am PC). */
export function boardBase(db, week, t) {
  const from = WB().boardFrom(week);
  const end = D.trends.shiftDays(week, 6);
  const to = end > t ? t : end;
  const data = O.insightsFor(db, from, to);
  const w = wearableOf(X.S.catalog);
  const days = D.recoveryCockpit.recoveryDays(
    {
      measurements: data.measurements,
      recoveryLogs: data.recovery,
      sleepLogs: data.sleep,
      wearableRecovery: w.recovery ?? [],
      wearableSleep: w.sleep ?? [],
      sleepTargetMin: data.goal?.sleepMin ?? null,
    },
    from,
    to,
  );
  return { data, days };
}

const CHEVRON = `<svg class="wb-chev" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3l5 5-5 5"/></svg>`;
const AWAY = `<svg class="wb-chev" viewBox="0 0 16 16" aria-hidden="true"><path d="M5 11l6-6M6 5h5v5"/></svg>`;
const ARROW = { prev: "‹", next: "›" };

export function weekNavHtml(page, title, week, t) {
  const current = D.trends.weekStart(t);
  const end = D.trends.shiftDays(week, 6);
  return `<section class="wb-head"><h2 class="wb-head__title">${esc(title)} · KW ${D.trends.isoWeek(week).week}</h2>
    <div class="wb-head__nav"><button class="btn sm" data-act="wb-week" data-arg="${page}:-7" aria-label="Vorherige Woche">${ARROW.prev}</button>
      <span class="wb-head__range">${esc(D.trends.formatRange(week, end))}</span>
      <button class="btn sm" data-act="wb-week" data-arg="${page}:7" aria-label="Nächste Woche" ${week >= current ? "disabled" : ""}>${ARROW.next}</button>
      ${week !== current ? `<button class="linkbtn" data-act="wb-week" data-arg="${page}:0">Diese Woche</button>` : ""}</div></section>`;
}

/** Linie durch die erfassten Werte (Lücken werden überbrückt, nicht geschätzt). */
function linePoints(bars, width, height) {
  const step = width / bars.length;
  return bars
    .map((b, i) => (b.value === null ? "" : `${(step * (i + 0.5)).toFixed(1)},${(height * (1 - b.pct / 100)).toFixed(1)}`))
    .filter(Boolean)
    .join(" ");
}

const px = (v) => `${Math.round(v * 10) / 10}%`;

function miniHtml(tile) {
  const plot = tile.line
    ? `<svg viewBox="0 0 140 70" preserveAspectRatio="none"><polyline points="${linePoints(tile.mini, 140, 70)}" vector-effect="non-scaling-stroke"/></svg>`
    : tile.mini.map((b) => `<span class="wb-mini__bar${b.value === null ? " is-none" : ""}" style="height:${px(b.pct)}"></span>`).join("");
  return `<span class="wb-mini" aria-hidden="true"><span class="wb-mini__plot">${tile.goalPct !== null ? `<span class="wb-mini__goal" style="bottom:${px(tile.goalPct)}"></span>` : ""}${plot}</span></span>`;
}

function chartHtml(tile) {
  const cols = tile.weeks
    .map((w) =>
      tile.line
        ? `<span class="wb-chart__col">${w.value === null ? "" : `<span class="wb-chart__dot" style="bottom:${px(w.pct)}"><b>${esc(w.text)}</b></span>`}</span>`
        : `<span class="wb-chart__col"><b>${esc(w.text)}</b><span class="wb-chart__bar${w.current ? " is-current" : ""}" style="height:${px(w.pct * 0.8)}"></span></span>`,
    )
    .join("");
  const line = tile.line ? `<svg viewBox="0 0 800 100" preserveAspectRatio="none" aria-hidden="true"><polyline points="${linePoints(tile.weeks, 800, 100)}" vector-effect="non-scaling-stroke"/></svg>` : "";
  return `<div role="img" aria-label="${esc(`${tile.chartLabel}: ${tile.weeks.map((w) => w.title).join(", ")}`)}">
    <div class="wb-chart__plot${tile.line ? " is-line" : ""}">${line}${cols}</div>
    <div class="wb-chart__labels" aria-hidden="true">${tile.weeks.map((w) => `<span class="${w.current ? "is-current" : ""}">${esc(w.label.replace("KW ", ""))}</span>`).join("")}</div></div>`;
}

const nodeOf = (c) => (typeof c?.node === "function" ? c.node() : (c?.node ?? ""));

/** Überschrift einer Karte (erste h2/h3) als Text – Name des Knopfs einer Karte ohne eigene Zeile. */
function titleOf(card) {
  const m = /<h[23][^>]*>([\s\S]*?)<\/h[23]>/.exec(String(nodeOf(card)));
  return m ? m[1].replace(/<[^>]+>/g, "").trim() : card.id;
}

const openHtml = (page, card) => {
  const html = nodeOf(card);
  return `<div class="wb-open" data-arrange-skip="1" data-wb-open="${esc(card.id)}"><button type="button" class="btn sm wb-open__close" data-act="wb-close" data-arg="${page}">✕ Schließen</button>${
    String(html).trim() ? html : `<section class="card"><p class="muted">Dafür gibt es noch keine Werte.</p></section>`
  }</div>`;
};

/**
 * Die Seite. `cards` = [{ id, node }]; `node` darf eine Funktion sein, dann wird die Karte erst beim Öffnen
 * berechnet. Leere Karten (`node` leer) bekommen keine Zeile.
 */
export function weekBoardHtml(page, { tiles, cards, more = [], running = false, children = "" }) {
  const s = st(page);
  const tile = tiles.find((x) => x.id === s.tile) ?? tiles[0];
  const byId = new Map(cards.filter((c) => c.node).map((c) => [c.id, c]));
  const cardOf = (r) => r.cards.find((id) => byId.has(id)) ?? null;
  const extra = [
    ...more,
    ...WB().uncoveredCards([...byId.keys()], tiles, more).map((id) => ({ id, label: titleOf(byId.get(id)), cards: [id] })),
  ].filter(cardOf);
  const opened = (from) => (s.open && s.from === from && byId.has(s.open) ? openHtml(page, byId.get(s.open)) : "");
  const isOpen = (card, from) => s.open === card && s.from === from;
  return `<div class="wb">
    <div class="wb-tiles" role="group" aria-label="Bereiche">${tiles
      .map(
        (x) => `<button type="button" class="wb-tile wb-tone-${x.tone}${x.id === tile.id ? " is-active" : ""}" data-act="wb-tile" data-arg="${page}:${esc(x.id)}" aria-pressed="${x.id === tile.id}">
        <span class="wb-tile__name">${esc(x.name)}</span><strong class="wb-tile__value">${esc(x.value)}</strong><span class="wb-tile__caption">${esc(x.caption)}</span>${miniHtml(x)}</button>`,
      )
      .join("")}</div>
    <section data-collapse-skip="1" class="card wb-tone-${tile.tone}"><h3 class="wb-title">${esc(tile.name)}: ${esc(tile.headline)}</h3>
      <p class="wb-sub">${esc(tile.chartLabel)}${tile.goalText ? ` · ${esc(tile.goalText)}` : ""}${tile.change ? ` · ${esc(/Vorwoche/.test(tile.change) ? tile.change : `${tile.change} zur Vorwoche`)}` : ""}</p>
      ${tile.empty ? `<p class="muted">Sobald du Werte erfasst, steht hier der Verlauf.</p>` : chartHtml(tile)}
      ${running ? `<p class="wb-foot">Die Woche läuft noch. Verglichen wird mit denselben Tagen der Vorwoche.</p>` : ""}
      <ul class="wb-rows">${tile.rows
        .map((r) => {
          const value = r.value ? `<span class="wb-row__value">${esc(r.value)}</span>` : "";
          if (r.link) return `<li><button type="button" class="wb-row" data-act="menu-go" data-arg="${esc(r.link.section)}"${r.link.tab ? ` data-tab="${esc(r.link.tab)}"` : ""}${r.link.analysis ? ` data-page="analysis"` : ""}><span>${esc(r.label)}</span>${value}${AWAY}</button></li>`;
          const card = cardOf(r);
          if (!card) return "";
          const on = isOpen(card, "rows");
          return `<li><button type="button" class="wb-row${on ? " is-open" : ""}" data-act="wb-open" data-arg="${page}:rows:${esc(card)}" aria-expanded="${on}"><span>${esc(r.label)}</span>${value}${CHEVRON}</button></li>`;
        })
        .join("")}</ul></section>
    ${opened("rows")}
    ${children}
    ${
      extra.length
        ? `<div class="wb-more" role="group" aria-label="Weitere Auswertungen">${extra
            .map((r) => {
              const card = cardOf(r);
              const on = isOpen(card, "more");
              return `<button type="button" class="btn sm${on ? " is-open" : ""}" data-act="wb-open" data-arg="${page}:more:${esc(card)}" aria-expanded="${on}">${esc(r.label)}</button>`;
            })
            .join("")}</div>`
        : ""
    }
    ${opened("more")}
  </div>`;
}

/** Balken mit Name, Wert und optionalem Zielstrich (Muskeln in Recovery und Training). */
export function boardBarsHtml(title, meta, rows) {
  if (!rows.length) return "";
  return `<section data-collapse-skip="1" class="card"><div class="wb-bars__head"><h3 class="wb-title">${esc(title)}</h3>${meta ? `<span class="wb-sub">${esc(meta)}</span>` : ""}</div>
    <ul class="wb-bars__list">${rows
      .map(
        (r) => `<li><span class="wb-bars__label">${esc(r.label)}</span><span class="wb-bars__value">${esc(r.value)}</span><span class="wb-bars__track" aria-hidden="true"><span class="wb-bars__fill${r.full ? " is-full" : ""}" style="width:${px(Math.min(100, Math.max(0, r.pct)))}"></span>${r.mark === null || r.mark === undefined ? "" : `<span class="wb-bars__mark" style="left:${px(r.mark)}"></span>`}</span></li>`,
      )
      .join("")}</ul></section>`;
}

const runs = (week, t) => D.trends.shiftDays(week, 6) >= t;

/** Sleep → Auswerten */
export function sleepBoardHtml(db, t, cards) {
  const week = boardWeek("sleep");
  const base = boardBase(db, week, t);
  const ctx = { week, today: t };
  const night = D.weekBoards.lastNightPhases(base.days, ctx);
  const phases = night
    ? `<section data-collapse-skip="1" class="card"><div class="wb-bars__head"><h3 class="wb-title">Phasen der letzten Nacht</h3><span class="wb-sub">${esc(D.formatDate(night.date))}</span></div>
      <div class="wb-phases" aria-hidden="true">${night.parts.map((p) => `<span class="wb-tone-${p.tone}" style="flex:${p.min} 1 0"></span>`).join("")}</div>
      <ul class="wb-phases__legend">${night.parts.map((p) => `<li class="wb-tone-${p.tone}">${esc(p.label)} <strong>${esc(D.formatDuration(p.min))}</strong></li>`).join("")}</ul></section>`
    : "";
  return weekNavHtml("sleep", "Dein Schlaf", week, t) + weekBoardHtml("sleep", { tiles: D.weekBoards.sleepTiles(base, ctx), cards, more: D.weekBoards.SLEEP_MORE, running: runs(week, t), children: phases });
}

/** Recovery → Auswerten; `musclesAt(ms, current)` = Muskelerholung zu einem Zeitpunkt */
export function recoveryBoardHtml(db, t, cards, musclesAt) {
  const week = boardWeek("recovery");
  const base = boardBase(db, week, t);
  const now = Date.now();
  const known = new Map();
  const at = (ms) => {
    if (!known.has(ms)) known.set(ms, musclesAt(ms, ms === now));
    return known.get(ms);
  };
  const trained = base.data.workouts.some((w) => w.status === "done");
  return (
    weekNavHtml("recovery", "Deine Erholung", week, t) +
    weekBoardHtml("recovery", {
      tiles: D.weekBoards.recoveryTiles({ data: base.data, days: base.days, musclesAt: at, now }, { week, today: t }),
      cards,
      more: D.weekBoards.RECOVERY_MORE,
      running: runs(week, t),
      children: trained ? boardBarsHtml("Wann sind deine Muskeln wieder erholt?", "Stand jetzt", D.weekBoardBars.muscleReadyRows(at(now))) : "",
    })
  );
}

/** Training → Auswertung; `inp` = { workouts, log, exercises, machines, targets, focus } */
export function trainingBoardHtml(t, cards, inp) {
  const week = boardWeek("training");
  return (
    weekNavHtml("training", "Dein Training", week, t) +
    weekBoardHtml("training", {
      tiles: D.weekBoards.trainingTiles(inp, { week, today: t }),
      cards,
      more: D.weekBoards.TRAINING_MORE,
      running: runs(week, t),
      children: boardBarsHtml("Sätze je Muskel", "Strich = Wochenziel", D.weekBoardBars.muscleSetRows(D.weekBoards.muscleWeek(inp, week))),
    })
  );
}

// ------------------------------------------------------------------ Blutwerte

const bandHtml = (b) =>
  `<span class="wb-band" aria-hidden="true">${b ? `<span class="wb-band__range" style="left:${px(b.left)};width:${px(b.width)}"></span><span class="wb-band__dot" style="left:${px(b.at)}"></span>` : ""}</span>`;

/**
 * Health → Auswerten → Verlauf (wie `LabBoard.tsx` am PC). `open` = gewählter Parameter, `trendHtml(id)` = sein
 * Verlauf (bisherige Karte), `intakeHtml` = „Blutwerte und Zufuhr“. Ohne Werte: leer.
 */
export function labBoardHtml({ analytes, draws }, { open, trendHtml, intakeHtml }) {
  const groups = D.labBoard.labBoard(analytes, draws);
  const latest = draws.reduce((a, d) => (d.results.length && d.date > a ? d.date : a), "");
  if (!latest) return "";
  const s = st("lab");
  const ofOpen = open ? groups.find((g) => g.values.some((v) => v.analyteId === open)) : null;
  const active = ofOpen ?? groups.find((g) => g.id === s.tile) ?? groups.find((g) => g.id === D.labBoard.firstLabGroup(groups)) ?? groups[0];
  const count = (g) => (g.ranged > 0 ? `${g.inside} von ${g.ranged}` : String(g.values.length));
  const changes = D.labBoard.labChanges(analytes, draws);
  return `<section class="wb-head"><h2 class="wb-head__title">Deine Blutwerte · ${esc(D.formatDate(latest))}</h2></section>
  <div class="wb">
    <div class="wb-tiles" role="group" aria-label="Gruppen">${groups
      .slice(0, 6)
      .map(
        (g) => `<button type="button" class="wb-tile wb-tone-${g.tone}${g.id === active.id ? " is-active" : ""}" data-act="wb-lab-group" data-arg="${g.id}" aria-pressed="${g.id === active.id}">
        <span class="wb-tile__name">${esc(g.name)}</span><strong class="wb-tile__value">${esc(count(g))}</strong><span class="wb-tile__caption">${g.ranged > 0 ? "im Bereich" : g.values.length === 1 ? "Wert vorhanden" : "Werte vorhanden"}</span>
        <span class="wb-bands">${g.values.slice(0, 5).map((v) => bandHtml(v.band)).join("")}</span></button>`,
      )
      .join("")}</div>
    ${
      groups.length > 6
        ? `<div class="wb-more" role="group" aria-label="Weitere Gruppen">${groups
            .slice(6)
            .map((g) => `<button type="button" class="btn sm${g.id === active.id ? " is-open" : ""}" data-act="wb-lab-group" data-arg="${g.id}" aria-pressed="${g.id === active.id}">${esc(g.name)} · ${esc(count(g))}</button>`)
            .join("")}</div>`
        : ""
    }
    <section data-collapse-skip="1" class="card wb-tone-${active.tone}"><h3 class="wb-title">${esc(active.name)}: ${esc(active.headline)}</h3>${
      active.values.length
        ? `<p class="wb-sub">Helle Fläche = Referenzbereich, Punkt = dein letzter Wert. Antippen zeigt den Verlauf.</p>
      <ul class="wb-rows">${active.values
        .map(
          (v) => `<li><button type="button" class="wb-lab${v.analyteId === open ? " is-open" : ""}" data-act="wb-lab" data-arg="${esc(v.analyteId)}" aria-expanded="${v.analyteId === open}">
          <span class="wb-lab__name">${esc(v.name)}</span><strong class="wb-lab__value">${esc(v.value)}</strong>${CHEVRON}${bandHtml(v.band)}<span class="wb-lab__range">${esc(v.range || "ohne Bereich")}${v.date !== latest ? ` · ${esc(D.formatDate(v.date))}` : ""}</span></button></li>`,
        )
        .join("")}</ul>`
        : `<p class="muted">Werte trägst du unter Erfassen → Blutabnahmen ein, dann stehen sie hier.</p>`
    }</section>
    ${open && ofOpen ? `<div class="wb-open" data-arrange-skip="1" data-wb-open="lab"><button type="button" class="btn sm wb-open__close" data-act="wb-lab" data-arg="">✕ Schließen</button>${trendHtml(open)}</div>` : ""}
    ${
      changes.length
        ? `<section data-collapse-skip="1" class="card"><h3 class="wb-title">Seit dem vorigen Wert am meisten verändert</h3><ul class="wb-changes">${changes
            .map(
              (c) => `<li><strong>${esc(c.name)}: ${esc(c.from)} auf ${esc(c.to)}</strong><span>${esc(c.change)}${c.place ? `, jetzt ${esc(c.place)}` : ""}</span><span class="wb-sub">${esc(D.formatDate(c.dates[0]))} bis ${esc(D.formatDate(c.dates[1]))}</span></li>`,
            )
            .join("")}</ul></section>`
        : ""
    }
    <div class="wb-more"><button type="button" class="btn sm${s.open === "intake" ? " is-open" : ""}" data-act="wb-lab-intake" aria-expanded="${s.open === "intake"}">Blutwerte und Zufuhr</button></div>
    ${s.open === "intake" ? intakeHtml() : ""}
  </div>`;
}

// ------------------------------------------------------------------ Bedienung

const show = (sel) => requestAnimationFrame(() => document.querySelector(sel)?.scrollIntoView({ block: "start", behavior: "smooth" }));

export const weekBoardActions = {
  "wb-week": (el) => {
    const [page, n] = el.dataset.arg.split(":");
    const s = st(page);
    const current = D.trends.weekStart(today());
    const next = Number(n) === 0 ? current : D.trends.shiftDays(s.week ?? current, Number(n));
    s.week = next > current ? current : next;
    X.rerender();
  },
  "wb-tile": (el) => {
    const [page, tile] = el.dataset.arg.split(":");
    Object.assign(st(page), { tile, open: null, from: null });
    X.rerender();
  },
  "wb-open": (el) => {
    const [page, from, card] = el.dataset.arg.split(":");
    const s = st(page);
    const same = s.open === card && s.from === from;
    Object.assign(s, { open: same ? null : card, from: same ? null : from });
    X.rerender();
    if (!same) show(".wb-open");
  },
  "wb-close": (el) => {
    Object.assign(st(el.dataset.arg), { open: null, from: null });
    X.rerender();
  },
  "wb-lab-group": (el) => {
    st("lab").tile = el.dataset.arg;
    X.S.healthTrend = null;
    X.rerender();
  },
  "wb-lab": (el) => {
    const id = el.dataset.arg;
    const same = !id || X.S.healthTrend === id;
    X.S.healthTrend = same ? null : id;
    X.rerender();
    if (!same) show(".wb-open");
  },
  "wb-lab-intake": () => {
    const s = st("lab");
    s.open = s.open === "intake" ? null : "intake";
    X.rerender();
  },
};
