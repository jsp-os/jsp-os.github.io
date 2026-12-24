// Jumyō Stark Prinzip Mobil – Sleep und Recovery wie am PC (1.7.0): Ansichten wie SleepPage.tsx und
// RecoveryPage.tsx – Schlafdauer je Nacht, Schlafphasen, Wochen- und Monatstrend, Einträge,
// Nacht und Nickerchen erfassen/bearbeiten/löschen; Selbsteinschätzung, Vergleich mit Schlaf und
// Training, ANS-Werte (Ruhepuls, HRV, Atemfrequenz, Schlag-zu-Schlag-Intervall, ANS-Status).
// Logik: logsdata.js (wie der Rust-Kern), Rechenregeln aus pcdomain.js (= src/domain).
// Änderungen gehen mit „Körperwerte senden“ an den PC.

import { connData, connectionsCard, influenceCard, loadRecoveryCard } from "./connections.js";
import { cockpitCards } from "./recoverycockpit.js";
import { focusIndex, machinesOf } from "./overview.js";
import { arrangeCards } from "./layoutedit.js";
import { isPrime, pageView, primeCardList, viewCardList } from "./primemode.js";
import * as P from "./pcdb.js";
import * as O from "./pcoverview.js";
import * as D from "./pcdomain.js";
import * as L from "./logsdata.js";
import * as BD from "./bodydata.js";
import { barTrendSvg, COLOR, trendSvg } from "./pcview.js";
import { buildDb, today } from "./diary.js";
import { cycleBands } from "./cyclebands.js";
import { measuredSleepHtml, wearableOf } from "./heart.js";
import { sleepVizCards } from "./sleepviz.js";
import { caffeineIntakesOn, caffeineSettings, sleepCaffeineHtml } from "./icoach.js";
import { sleepAlcoholHtml } from "./alcoholview.js";
import { autoAttrs, autoSaveHtml } from "./autosave.js";
import { initChestStrap, strapActions, strapPanelHtml } from "./cheststrap.js";
import { heartProfile } from "./heartfields.js";
import { ROW_ICONS } from "./rowicons.js";
import { initRecSessions, recSessionActions, recSessionInput, recSessionCards } from "./recsessview.js";

let X = null; // { S, esc, header, toast, store, uuid, rerender, go, confirmTwice }

export function initLogs(ctx) {
  X = ctx;
  initRecSessions(ctx);
  initChestStrap(ctx, adoptStrap, { vo2Info: strapVo2Info });
  document.addEventListener("pointermove", nightHover);
  document.addEventListener("pointerdown", nightHover);
}

/**
 * Werte einer Nachtgrafik beim Antippen oder Überfahren (1.47.0, wie der Tooltip am PC): nächster
 * Messpunkt zur Fingerposition, darunter Uhrzeit, Wert und ggf. Koffein.
 */
function nightHover(e) {
  const svg = e.target?.closest?.(".night-hover");
  if (!svg) return;
  const box = svg.getBoundingClientRect();
  if (!box.width) return;
  const vbX = ((e.clientX - box.left) / box.width) * Number(svg.dataset.w);
  const l = Number(svg.dataset.l);
  const r = Number(svg.dataset.r);
  const t0 = Number(svg.dataset.t0);
  const t1 = Number(svg.dataset.t1);
  const t = t0 + ((Math.min(r, Math.max(l, vbX)) - l) / Math.max(1, r - l)) * (t1 - t0);
  const pts = String(svg.dataset.pts ?? "")
    .split(";")
    .map((p) => p.split("|").map(Number));
  let best = pts[0];
  for (const p of pts) if (Math.abs(p[0] - t) < Math.abs(best[0] - t)) best = p;
  if (!best) return;
  const [label, unit, digits, ovLabel, ovUnit] = String(svg.dataset.meta ?? "").split("|");
  const x = l + ((best[0] - t0) / Math.max(1, t1 - t0)) * (r - l);
  const cursor = svg.querySelector(".night-hover__cursor");
  if (cursor) {
    cursor.setAttribute("x1", x.toFixed(1));
    cursor.setAttribute("x2", x.toFixed(1));
    cursor.setAttribute("visibility", "visible");
  }
  const m = ((best[0] % 1440) + 1440) % 1440;
  const hh = String(Math.floor(m / 60)).padStart(2, "0");
  const mm = String(Math.round(m % 60)).padStart(2, "0");
  const out = svg.nextElementSibling;
  if (out?.classList.contains("night-hover__readout")) {
    out.textContent = `${hh}:${mm} Uhr · ${label}: ${D.formatNumber(best[1], Number(digits) || 0)} ${unit}${
      ovLabel && best.length > 2 ? ` · ${ovLabel}: ${D.caffeine.formatMg(best[2])} ${ovUnit}` : ""
    }`;
  }
}

const esc = (v) => X.esc(v);
const F = (v, d = 0) => D.formatNumber(v, d);
const dur = (m) => D.formatDuration(m);
const PHASE_COLOR = { light: "#A39BE3", deep: "#2E2580", rem: "#2F86B8" };
const PHASE_FIELD = { light: "lightMin", deep: "deepMin", rem: "remMin" };
const ANS_STATUS = "00000000-0000-7000-8000-000000000022";
const VITALS = [
  { id: "00000000-0000-7000-8000-000000000018", label: "Ruhepuls", unit: "bpm", decimals: 0, hint: "Morgens in Ruhe gemessen, z. B. vor dem Aufstehen." },
  { id: "00000000-0000-7000-8000-000000000019", label: "HRV (RMSSD)", unit: "ms", decimals: 1, hint: "Werte verschiedener Geräte oder Verfahren sind nicht direkt vergleichbar." },
  { id: "00000000-0000-7000-8000-000000000020", label: "Atemfrequenz", unit: "br/Min", decimals: 1, hint: "Atemzüge pro Minute (Breath per Minute)." },
  { id: "00000000-0000-7000-8000-000000000021", label: "Ø Schlag-zu-Schlag-Intervall", unit: "ms", decimals: 0, hint: "Mittlere Zeit zwischen zwei Herzschlägen (RR-Intervall)." },
  { id: ANS_STATUS, label: "ANS-Status", unit: "Punkte", decimals: 1, hint: "Wert von −10 bis +10, wie ihn dein Gerät oder deine App angibt." },
];
const signed = (v) => `${v > 0 ? "+" : ""}${F(v, 1)}`;

const shift = (iso, n) => {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + n);
  const pad = (x) => String(x).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

async function persist() {
  try {
    await X.store.set("logs", X.S.logs);
  } catch (e) {
    X.toast("Speichern auf dem Gerät fehlgeschlagen: " + e.message, true);
  }
}

function card(title, meta, body, area = "", open = "") {
  return `<section class="card ${area ? `ov-card card--${area}` : ""}"><div class="wo-head"><h3${open ? ` data-open="${esc(open)}"` : ""}>${esc(title)}</h3>${meta ? `<span class="tag">${esc(meta)}</span>` : ""}</div>${body}</section>`;
}
const note = (t) => (t ? `<p class="card__note">${t}</p>` : "");

/**
 * Karten in der Anordnung vom PC (1.47.0: Sleep/Recovery → Seite anpassen, `ui.*_layout`). In Prime nur die
 * Karten der Kurzansicht (1.219.0, wie PC 1.0.285; Liste in appMode.ts), auch im Anpassen-Fenster.
 */
function arranged(db, key, cards, page) {
  // Erfassen | Auswerten (1.323.0, wie PC 1.0.385): nur die Karten der Ansicht
  return arrangeCards(db, key, primeCardList(page, viewCardList(page, cards)), { emptyLast: false })
    .map((c) => c.node)
    .join("");
}

/**
 * Liste mit zuerst 10 Einträgen; „Alle … anzeigen“ klappt den Rest auf (1.52.0, vorher ein eigener
 * Bildlaufbereich in der Seite – zwei Bildläufe ineinander waren am Handy schwer zu bedienen).
 * Reines CSS über ein verstecktes Kästchen, damit kein Zustand nötig ist.
 */
let moreId = 0;
const tenRows = (html, count) => {
  if (count <= 10) return `<div class="list logs-list">${html}</div>`;
  const id = `logs-more-${++moreId}`;
  return `<input type="checkbox" class="more-toggle" id="${id}" hidden><div class="list logs-list logs-list--rows">${html}</div>
    <label for="${id}" class="btn sm block more-label">Alle ${count} Einträge anzeigen</label>`;
};

function select(attr, value, options, label) {
  return `<label class="field logs-select"><span>${esc(label)}</span><select data-logs="${attr}">${options
    .map(([v, l]) => `<option value="${esc(v)}" ${String(v) === String(value) ? "selected" : ""}>${esc(l)}</option>`)
    .join("")}</select></label>`;
}

function phaseBar(shares, label = "") {
  const name = (k) => D.sleep.SLEEP_PHASES.find((p) => p.key === k)?.label ?? k;
  return `<div class="goal-bar goal-bar--energy phase-bar" role="img" aria-label="${esc(`${label ? `${label}: ` : ""}${shares.phases.map((p) => `${name(p.key)} ${Math.round(p.percent)} %`).join(", ")}`)}">${shares.phases
    .map((p) => `<span class="goal-bar__fill" style="width:${p.percent}%;background:${PHASE_COLOR[p.key]}" title="${esc(`${name(p.key)}: ${dur(p.minutes)} (${Math.round(p.percent)} %)`)}"></span>`)
    .join("")}</div>`;
}

function phaseSummary(shares) {
  return `<div class="phase-summary">${phaseBar(shares)}
    <ul class="legend phase-legend">${shares.phases
      .map((p) => {
        const info = D.sleep.SLEEP_PHASES.find((i) => i.key === p.key);
        return `<li><span class="swatch" style="background:${PHASE_COLOR[p.key]}"></span><span><strong>${esc(info.label)}</strong> ${dur(p.minutes)} · <strong>${Math.round(p.percent)} %</strong><span class="muted small"> (typisch ${info.typicalMin}–${info.typicalMax} %)</span></span></li>`;
      })
      .join("")}</ul>
    <p class="muted small card-info">Gesamtschlaf aus den Phasen: ${dur(shares.totalMin)}. Die Anteile beziehen sich auf diese Summe.</p></div>`;
}

/** Senkrechte Balken je Woche bzw. Monat wie PeriodBars (Mittelwert, Zahl der Nächte darunter). */
function periodBars(bars, { color, format, label }) {
  const W = 340;
  const H = 200;
  const Lp = 38;
  const T = 10;
  const B = 34;
  const max = Math.max(720, ...bars.map((b) => b.value));
  const step = (W - Lp - 6) / Math.max(1, bars.length);
  const bw = Math.max(0.4, step * 0.62);
  const y = (v) => T + (1 - v / max) * (H - T - B);
  return `<svg class="pc-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">
    ${[0, 240, 480, 720].map((v) => `<line x1="${Lp}" x2="${W - 6}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" class="grid"/><text x="${Lp - 4}" y="${(y(v) + 3).toFixed(1)}" text-anchor="end">${v / 60} h</text>`).join("")}
    ${bars
      .map((b, i) => {
        const x = Lp + i * step + (step - bw) / 2;
        const top = y(b.value);
        return `<rect x="${x.toFixed(1)}" y="${top.toFixed(1)}" width="${bw.toFixed(1)}" height="${(H - B - top).toFixed(1)}" rx="2" fill="${color}"><title>${esc(`${b.label} (${b.range}): ${format(b.value)} · ${b.count} ${b.count === 1 ? "Nacht" : "Nächte"}`)}</title></rect>
          <text x="${(x + bw / 2).toFixed(1)}" y="${H - 20}" text-anchor="middle">${esc(b.label.replace("KW ", ""))}</text>
          <text x="${(x + bw / 2).toFixed(1)}" y="${H - 8}" text-anchor="middle">${b.count}×</text>`;
      })
      .join("")}
  </svg>`;
}

// ------------------------------------------------------------------ Sleep

function sleepData(db, from, to) {
  const logs = db.sleep
    .filter((s) => s.date >= from && s.date <= to)
    .map(O.sleepLog)
    .sort((a, b) => b.date.localeCompare(a.date));
  const naps = db.naps
    .filter((n) => n.date >= from && n.date <= to)
    .map(O.sleepNap)
    .sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime));
  return { logs, naps };
}

const isLocal = (kind, id) => {
  const e = X.S.logs[kind][id];
  return e ? (e.sent ? "gesendet" : "noch nicht am PC") : "";
};

export function viewSleep() {
  const S = X.S;
  if (!S.catalog?.pc) return `${X.header("Sleep")}<main class="wrap"><section class="card"><p class="warn">Für Sleep wie am PC fehlen noch Daten: Bitte am PC einen neuen Export erstellen und hier unter Import/Export „Neue Exportdatei laden“.</p></section></main>`;
  const days = S.sleepDays ?? 30;
  const t = today();
  const from = shift(t, -(days - 1));
  const db = buildDb();
  const { logs, naps } = sleepData(db, from, t);
  const goal = P.goalFor(db, t);
  const napMin = D.sleep.napMinutesByDate(naps);
  const hasNaps = logs.some((l) => napMin.has(l.date));
  const chart = [...logs].reverse().map((l) => ({ date: l.date, value: D.sleep.sleepWithNaps(l, napMin) }));
  const avg = D.stats.mean(logs.map((l) => D.sleep.sleepWithNaps(l, napMin)));
  const open = L.unsentLogs(S.logs);

  const entry = pageView() === "entry";
  let out = `${X.header("Sleep")}<main class="wrap">
    <section class="card logs-toolbar">
      ${entry ? "" : select("sleep-days", days, [
        [7, "7 Nächte"],
        [30, "30 Nächte"],
        [90, "90 Nächte"],
        [365, "1 Jahr"],
      ], "Zeitraum")}
      ${entry ? `<div class="logs-actions">
        <button class="btn primary" data-act="sleep-new">${ROW_ICONS.moon} Nacht erfassen</button>
        <button class="btn" data-act="nap-new">${ROW_ICONS.bed} Nap erfassen</button>
        <button class="btn" data-act="nap-goto">${ROW_ICONS.alarm} Powernap starten</button>
      </div>` : ""}
      ${open ? `<p class="muted small">${open} ${open === 1 ? "Änderung" : "Änderungen"} bei Schlaf/Regeneration noch nicht am PC · <button class="linkbtn" data-go="send">An den PC senden</button></p>` : ""}
    </section>`;
  // Grafische Karten der gemessenen Nächte (1.180.0, wie SleepVisualCards.tsx am PC) – oben
  const vizCards = sleepVizCards(wearableOf(S.catalog), { from, to: t, logs, goalMin: goal?.sleepMin ?? null, pick: S.sleepHypno ?? null, pickPhase: S.sleepPhase ?? null });
  // Prime (1.219.0, wie PC 1.0.285): Kurzfassung „Letzte Nacht und 7 Tage“ ganz oben
  // seit 1.323.0 auch immer unter Erfassen (heutiger Stand, wie PC 1.0.385)
  const cards = [...(isPrime() || entry ? [{ id: "prime-summary", node: nightsCard(db, t, goal?.sleepMin ?? null) }] : []), ...vizCards];
  if (logs.length || !entry) {
    cards.push({ id: "duration", node: card(
      "Schlafdauer je Nacht",
      `Mittel: ${avg !== null ? dur(avg) : "–"}${goal?.sleepMin != null ? ` · Ziel: ${dur(goal.sleepMin)}` : ""}`,
      `${barTrendSvg(chart, { color: COLOR.sleep, format: dur, height: 200, label: "Schlafdauer je Nacht im gewählten Zeitraum", ticks: [0, 240, 480, 720], tickFormat: (v) => `${v / 60} h` })}
      ${note(`Schlafdauer = Zeit im Bett minus Einschlafdauer und Wachzeit (soweit angegeben), plus Nickerchen desselben Tages.${hasNaps ? " Unter Erfassen steht jeder Tag mit Nacht und Nickerchen einzeln." : ""}`)}`,
      "sleep",
    ) });
    cards.push({ id: "phases", node: phasesCard(logs) });
    cards.push({ id: "trends", node: trendsCard(db, t, goal?.sleepMin ?? null) });
  }
  // Gemessene Nächte der Uhr (1.42.0, wie MeasuredSleepCard am PC)
  // Koffein in der Herzfrequenz-Grafik der Nacht (1.47.0, wie am PC)
  cards.push({ id: "measured", node: measuredSleepHtml(S.catalog, from, t, logs, {
    show: !!S.nightCaffeine,
    levels: (n, ts) => {
      const evening = caffeineIntakesOn(D.addDaysIso(n.date, -1));
      const night = caffeineIntakesOn(n.date);
      if (!evening.length && !night.length) return null;
      return D.caffeine.nightCaffeineLevels(evening, night, ts, caffeineSettings().halfLifeH);
    },
    // offene Erklärung einer Kachel in „Eine Nacht im Detail“ (1.226.0)
  }, S.nightInfo ?? null) });
  // Koffein vor dem Schlafen (1.45.5, wie SleepCaffeineCard am PC)
  // Nickerchen und die nächste Nacht (1.359.0, wie PC 1.0.424 NapNightsCard)
  if (naps.length) cards.push({ id: "nap-nights", node: napNightsCard(logs, naps) });
  cards.push({ id: "caffeine", node: sleepCaffeineHtml(logs, t) });
  // Alkohol vor dem Schlafen (1.266.0, wie SleepAlcoholCard am PC); mit „Ich lebe alkoholfrei“ ausgeblendet
  cards.push({ id: "alcohol", node: sleepAlcoholHtml(logs, t) });
  // Verbindungen: Schlaf-Hebel am Vorabend und Alkohol (1.185.0, wie PC 1.0.254; auch in Insights)
  if (logs.length) cards.push({ id: "connections-sleep", node: connectionsCard((id, title, meta, body, o = {}) => card(title, meta, body, o.area ?? ""), "sleep", connData(db, t), t) });
  if (logs.length) cards.push({ id: "influence-matrix", node: influenceCard((id, title, meta, body, o = {}) => card(title, meta, body, o.area ?? ""), connData(db, t), t) });
  out += arranged(db, "ui.sleep_layout", cards, "sleep");
  return `${out}</main>`;
}

/**
 * Sleep → Erfassen (1.379.0, Variante C wie SleepNightsCard.tsx am PC): eine Nacht groß, darunter sieben Tage
 * als Balken. Jeder Tag ist da; Tippen zeigt ihn oben, leere Tage lassen sich dort nachtragen.
 */
function nightsCard(db, t, goalMin) {
  const S = X.S;
  const W = D.sleepWeek;
  const back = S.sleepBack ?? 0;
  const to = shift(t, -7 * back);
  const { logs, naps } = sleepData(db, shift(to, -6), to);
  const week = W.sleepWeek(logs, naps, to, goalMin);
  const shown = W.shownNight(week, S.sleepPick ?? null);
  const title = back === 0 ? "Die letzten 7 Tage" : `${D.formatDate(week.from).slice(0, 6)}–${D.formatDate(week.to)}`;
  const avg =
    week.avgMin === null
      ? "Keine Nacht erfasst"
      : [`Ø ${dur(week.avgMin)}`, week.avgQuality !== null ? `Qualität ${F(week.avgQuality, 1)} / 10` : "", `${week.nights} ${week.nights === 1 ? "Nacht" : "Nächte"}`]
          .filter(Boolean)
          .map((x) => `<span class="nowrap">${esc(x)}</span>`)
          .join(" · ");
  const bars = week.days
    .map((d) => {
      const active = d.date === shown?.date;
      const label = d.totalMin === null ? `${D.formatDate(d.date)}: kein Eintrag` : `${D.formatDate(d.date)}: ${dur(d.totalMin)}`;
      const nightMin = d.log?.sleepMin ?? 0;
      const seg = (key, grow) => `<i class="night-seg--${key}" style="flex-grow:${grow}"></i>`;
      const fill =
        d.totalMin === null
          ? `<span class="night-bar__empty" aria-hidden="true">＋</span>`
          : `<span class="night-bar__value">${W.clockDuration(d.totalMin)}</span><span class="night-bar__fill" style="height:${((d.totalMin / week.scaleMin) * 100).toFixed(1)}%">${
              d.napMin > 0 ? seg("nap", d.napMin) : ""
            }${d.shares ? d.shares.phases.map((p) => seg(p.key, ((nightMin * p.percent) / 100).toFixed(1))).join("") : nightMin > 0 ? seg("plain", nightMin) : ""}</span>`;
      return `<button class="night-bar${active ? " is-active" : ""}" data-act="night-pick" data-arg="${d.date}" aria-pressed="${active}" aria-label="${esc(label)}"><span class="night-bar__plot">${fill}</span><span class="night-bar__foot"><b>${d.weekday}</b><small>${d.day}</small></span></button>`;
    })
    .join("");
  const key = (cls, text) => `<li><i class="${cls}"></i> ${esc(text)}</li>`;
  return card(
    "Letzte Nacht und 7 Tage",
    "",
    `${shown ? nightHtml(shown, t, goalMin) : ""}
    <div class="nights__head"><h4>${esc(title)}</h4><span class="nights__nav"><button class="btn" data-act="night-week" data-arg="1" aria-label="7 Tage zurück">‹</button><button class="btn" data-act="night-week" data-arg="-1" aria-label="7 Tage weiter" ${back === 0 ? "disabled" : ""}>›</button></span></div>
    <p class="muted small nights__avg">${avg}</p>
    <div class="nights__chart">${goalMin !== null ? `<span class="nights__goal-area" aria-hidden="true"><span class="nights__goal" style="bottom:${((goalMin / week.scaleMin) * 100).toFixed(1)}%"></span></span>` : ""}${bars}</div>
    <ul class="nights__legend">${D.sleep.SLEEP_PHASES.map((p) => key(`night-seg--${p.key}`, p.label)).join("")}${week.days.some((d) => d.napMin > 0) ? key("night-seg--nap", "Nickerchen") : ""}${goalMin !== null ? key("nights__goal-key", `Ziel ${dur(goalMin)}`) : ""}</ul>`,
    "sleep",
  );
}

/** Die gewählte Nacht mit allen Werten; „Nacht bearbeiten“ bzw. „Nacht nachtragen“ */
function nightHtml(day, t, goalMin) {
  const l = day.log;
  const st = l ? isLocal("sleep", l.id) : "";
  const fact = (label, value) => `<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`;
  const diff = l ? D.sleepWeek.goalDiffText(day.totalMin, goalMin) : "";
  const phases = day.shares
    ? `<div class="night__bar" aria-hidden="true">${day.shares.phases.map((p) => `<i class="night-seg--${p.key}" style="flex-grow:${p.percent}"></i>`).join("")}</div>
      <ul class="night__phases">${day.shares.phases
        .map((p) => `<li><i class="night-seg--${p.key}"></i><span>${esc(D.sleep.SLEEP_PHASES.find((x) => x.key === p.key)?.label ?? p.key)} <span class="nowrap">${Math.round(p.percent)} %</span><small>${dur(p.minutes)}</small></span></li>`)
        .join("")}</ul>`
    : "";
  const naps = day.naps
    .map((n) => {
      const extra = [n.feel ? `Gefühl ${n.feel}/5` : "", D.napAdvice.napHrvText(n), n.notes, isLocal("naps", n.id)].filter(Boolean).join(" · ");
      return `<button class="night__nap" data-act="nap-edit" data-arg="${esc(n.id)}">${ROW_ICONS.bed}<span>Nickerchen ${esc(n.startTime)}–${esc(n.endTime)} · <span class="nowrap">${dur(n.durationMin)}</span>${extra ? `<small>${esc(extra)}</small>` : ""}</span><span aria-hidden="true">›</span></button>`;
    })
    .join("");
  return `<div class="night"><div class="night__head"><span>${day.date === t ? "Letzte Nacht" : "Nacht bis"} · ${day.weekday} ${day.day}</span>${
    l && l.quality !== null ? `<span class="night__quality${l.quality >= 9 ? " is-good" : ""}">Qualität ${l.quality} / 10</span>` : ""
  }</div>
    <p class="night__total">${day.totalMin === null ? "–" : dur(day.totalMin)}</p>
    <p class="night__sub">${l ? [`${l.bedTime}–${l.wakeTime} Uhr`, diff].filter(Boolean).map((x) => `<span>${esc(x)}</span>`).join(" · ") : "Für diese Nacht ist nichts eingetragen."}</p>
    ${phases}
    ${
      l
        ? `<dl class="night__facts">${fact("Im Bett", dur(l.timeInBedMin))}${fact("Effizienz", l.efficiencyPct !== null ? `${l.efficiencyPct} %` : "–")}${fact("Wachphasen", l.awakenings !== null ? String(l.awakenings) : "–")}${fact("über 90 s", l.awakeningsLong != null ? String(l.awakeningsLong) : "–")}</dl>`
        : ""
    }
    ${naps}${l?.notes ? `<p class="night__note">${esc(l.notes)}</p>` : ""}${st ? `<p class="night__note">${esc(st)}</p>` : ""}
    ${
      l
        ? `<button class="btn night__edit" data-act="sleep-edit" data-arg="${esc(l.id)}">✎ Nacht bearbeiten</button>`
        : `<button class="btn night__edit" data-act="night-add" data-arg="${day.date}">＋ Nacht nachtragen</button>`
    }</div>`;
}

function phasesCard(logs) {
  const nights = logs.map((l) => ({ log: l, shares: D.sleep.phaseShares(l) })).filter((n) => n.shares);
  if (!nights.length) {
    return card("Schlafphasen", "", `<p class="muted">Noch keine Nacht mit allen drei Schlafphasen im Zeitraum. Trage Light, Deep und REM beim Erfassen einer Nacht ein, dann erscheinen hier die Anteile.</p>`, "sleep");
  }
  const tot = { light: 0, deep: 0, rem: 0 };
  for (const n of nights) for (const ph of n.shares.phases) tot[ph.key] += ph.minutes;
  const avg = D.sleep.phaseShares({ lightMin: tot.light, deepMin: tot.deep, remMin: tot.rem });
  const shown = nights.slice(0, 14);
  return card(
    "Schlafphasen",
    `${nights.length} ${nights.length === 1 ? "Nacht" : "Nächte"} mit Phasen`,
    `${avg ? `<h4 class="logs-sub">Mittlere Anteile im Zeitraum</h4>${phaseSummary(avg)}` : ""}
    <h4 class="logs-sub">Je Nacht${nights.length > shown.length ? " (letzte 14)" : ""}</h4>
    <ul class="phase-nights">${shown
      .map(
        ({ log, shares }) =>
          `<li><span class="phase-nights__date">${esc(D.formatDate(log.date))}</span><span class="muted small">${shares.phases.map((p) => `${Math.round(p.percent)} %`).join(" · ")}</span>${phaseBar(shares, D.formatDate(log.date))}</li>`,
      )
      .join("")}</ul>
    ${note("Reihenfolge in jeder Leiste: Light, Deep, REM. Anteile an der Summe der drei Phasen. Typische Bereiche sind grobe Richtwerte, keine Bewertung.")}`,
    "sleep",
  );
}

function trendsCard(db, t, goalMin) {
  const period = X.S.sleepPeriod ?? "week";
  const from = D.trends.periodStartBack(t, period, 12);
  const { logs, naps } = sleepData(db, from, t);
  const napMin = D.sleep.napMinutesByDate(naps);
  const duration = D.trends.groupByPeriod(
    logs.map((l) => ({ date: l.date, value: D.sleep.sleepWithNaps(l, napMin) })),
    period,
  );
  const quality = new Map(D.trends.groupByPeriod(D.insights.sleepQualitySeries(logs), period).map((q) => [q.key, q]));
  const bars = duration.map((p) => ({ key: p.key, label: p.label, range: D.trends.formatRange(p.start, p.end), value: p.mean, count: p.count }));
  const head = select("sleep-period", period, [
    ["week", "Wochen (letzte 12)"],
    ["month", "Monate (letzte 12)"],
  ], "Einteilung");
  if (!bars.length) return card("Wochen- und Monatstrend", "", `${head}<p class="muted">Keine Nächte in diesem Zeitraum.</p>`, "sleep");
  return card(
    "Wochen- und Monatstrend",
    "",
    `${head}${periodBars(bars, { color: COLOR.sleep, format: dur, label: period === "week" ? "Mittlere Schlafdauer je Woche" : "Mittlere Schlafdauer je Monat" })}
    <div class="table-scroll"><table class="data-table"><thead><tr><th>${period === "week" ? "Woche" : "Monat"}</th><th class="tnum">Erfasst</th><th class="tnum">Ø Schlaf</th><th class="tnum">Ø Qualität</th></tr></thead><tbody>
    ${[...duration]
      .reverse()
      .map((p) => {
        const q = quality.get(p.key);
        return `<tr><td>${esc(p.label)}<span class="sub">${esc(D.trends.formatRange(p.start, p.end))}</span></td><td class="tnum">${p.count} von ${p.days}</td><td class="tnum">${dur(p.mean)}<span class="sub">${dur(p.min)} – ${dur(p.max)}</span></td><td class="tnum">${q ? `${F(q.mean, 1)} / 10<span class="sub">${q.count}×</span>` : "–"}</td></tr>`;
      })
      .join("")}</tbody></table></div>
    ${note(`Mittelwerte nur aus erfassten Nächten (inklusive Nickerchen desselben Tages); fehlende Nächte werden nicht geschätzt.${goalMin !== null ? ` Dein Schlafziel: ${dur(goalMin)}.` : ""}`)}`,
    "sleep",
  );
}

function napNightsCard(logs, naps) {
  const groups = D.napAdvice.napNightCompare(logs, naps, (d) => D.trends.shiftDays(d, -1));
  const min = (v) => (v === null ? "–" : `${F(v)} min`);
  const measured = naps.filter((n) => n.rmssdBefore != null && n.rmssdAfter != null);
  const avg = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
  return card(
    "Nickerchen und die nächste Nacht",
    "",
    `<table class="data-table insights-table"><thead><tr><th>Vortag</th><th class="num">Nächte</th><th class="num">Einschlafen</th><th class="num">Wach</th><th class="num">Schlaf</th></tr></thead><tbody>${groups
      .map((g) => `<tr><td>${esc(g.label)}</td><td class="num">${g.nights}</td><td class="num">${min(g.latencyMin)}</td><td class="num">${min(g.awakeMin)}</td><td class="num">${g.sleepMin === null ? "–" : dur(g.sleepMin)}</td></tr>`)
      .join("")}</tbody></table>
    ${measured.length ? `<p class="small"><strong>Powernap mit Brustgurt (${measured.length}×):</strong> Ø RMSSD ${F(avg(measured.map((n) => n.rmssdBefore)))} → ${F(avg(measured.map((n) => n.rmssdAfter)))} ms</p>` : ""}
    ${note("Vergleicht die Nächte nach einem Tag ohne Nickerchen, mit frühem Nap (Ende mindestens 7 h vor dem Zubettgehen) und mit spätem Nap. Ab etwa drei Nächten je Gruppe aussagekräftig – Beobachtung, keine Ursache.")}`,
    "sleep",
  );
}

// ------------------------------------------------------------------ Formulare (Nacht, Nap, Einschätzung)

const str = (v) => (v === null || v === undefined ? "" : String(v));

function sleepDraft(row) {
  return row
    ? {
        id: row.id,
        date: row.date,
        bedTime: row.bed_time,
        wakeTime: row.wake_time,
        sleepLatencyMin: str(row.sleep_latency_min),
        awakeMin: str(row.awake_min),
        awakenings: str(row.awakenings),
        awakeningsLong: str(row.awakenings_long),
        // Herkunft (wie PC 1.0.288): nur für den Hinweis; gespeichert wird sie in logsdata.saveSleep
        wakeOrigin: { all: row.awakenings_origin ?? null, long: row.awakenings_long_origin ?? null, savedAll: str(row.awakenings), savedLong: str(row.awakenings_long) },
        quality: str(row.quality),
        notes: row.notes ?? "",
        efficiencyPct: str(row.efficiency_pct),
        lightMin: str(row.light_min),
        deepMin: str(row.deep_min),
        remMin: str(row.rem_min),
        method: row.method ?? "",
      }
    : null;
}

/** Hinweis zur Herkunft eines automatisch eingetragenen Wachphasen-Werts (wie PC `originHint`). */
function originHint(d, which) {
  const o = d.wakeOrigin;
  if (!o) return "";
  const unchanged = which === "all" ? d.awakenings === o.savedAll : d.awakeningsLong === o.savedLong;
  const origin = which === "all" ? o.all : o.long;
  if (!unchanged || !origin) return "";
  return origin === "polar" ? " Von Polar gezählt." : " Aus dem Hypnogramm der Uhr gezählt – Polars eigene Zählung (v4) ersetzt ihn.";
}

function field(name, label, value, { type = "text", unit = "", hint = "", mode = "", error = "", placeholder = "", req = false } = {}) {
  return `<div class="field ${error ? "has-error" : ""}"><label for="lf-${name}">${esc(label)}</label>
    <div class="input-row"><input id="lf-${name}" type="${type}" data-lf="${name}" value="${esc(value)}" ${req ? "required" : ""} ${mode ? `inputmode="${mode}"` : ""} ${placeholder ? `placeholder="${esc(placeholder)}"` : ""} ${error ? 'aria-invalid="true"' : ""} autocomplete="off">${unit ? `<span class="unit">${esc(unit)}</span>` : ""}</div>
    ${error ? `<p class="field-error">${esc(error)}</p>` : hint ? `<p class="muted small">${esc(hint)}</p>` : ""}</div>`;
}

function selectField(name, label, value, options, { error = "", hint = "" } = {}) {
  return `<div class="field ${error ? "has-error" : ""}"><label for="lf-${name}">${esc(label)}</label>
    <select id="lf-${name}" data-lf="${name}" ${error ? 'aria-invalid="true"' : ""}>${options.map(([v, l]) => `<option value="${esc(v)}" ${String(v) === String(value) ? "selected" : ""}>${esc(l)}</option>`).join("")}</select>
    ${error ? `<p class="field-error">${esc(error)}</p>` : hint ? `<p class="muted small">${esc(hint)}</p>` : ""}</div>`;
}

function sleepPreview(d) {
  const T = /^\d{2}:\d{2}$/;
  if (!T.test(d.bedTime) || !T.test(d.wakeTime) || d.bedTime === d.wakeTime) return "";
  const inBed = D.sleep.sleepMinutes(d.bedTime, d.wakeTime);
  const asleep = Math.max(0, inBed - ((Number(d.sleepLatencyMin) || 0) + (Number(d.awakeMin) || 0)));
  return `Zeit im Bett: <strong>${dur(inBed)}</strong> · Schlafdauer: <strong>${dur(asleep)}</strong>`;
}

function phasePreview(d) {
  const v = (t) => {
    const x = L.parseDuration(t);
    return x === null || Number.isNaN(x) ? null : x;
  };
  const sh = D.sleep.phaseShares({ lightMin: v(d.lightMin), deepMin: v(d.deepMin), remMin: v(d.remMin) });
  return sh
    ? phaseSummary(sh)
    : `<p class="muted small card__note">Dauer je Phase in Minuten oder Stunden:Minuten, z. B. von deiner Uhr. Sind alle drei ausgefüllt, siehst du hier ihren Anteil am Gesamtschlaf.</p>`;
}

function formButtons(isEdit, deleteLabel) {
  return `${autoSaveHtml("log-save", { mode: isEdit ? "edit" : "new" })}<div class="logs-form-actions">
    <button class="btn" data-act="log-cancel">${isEdit ? "Fertig" : "Abbrechen"}</button>
    ${isEdit ? `<button class="btn danger" data-act="log-delete">${esc(deleteLabel)}</button>` : ""}
  </div>`;
}

function editSleepView(f) {
  const d = f.draft;
  const e = f.errors;
  const db = buildDb();
  const methods = D.methodChoices(L.methodsOf(db, "sleep"), d.method);
  return `${X.header(d.id ? "Nacht bearbeiten" : "Nacht erfassen", { back: "sleep" })}<main class="wrap">
    <section class="card card--sleep ov-card logs-form" ${autoAttrs("log", d.id ? "edit" : "new")}>
      ${field("date", "Aufgewacht am", d.date, { type: "date", error: e.date, req: true })}
      ${selectField("method", "Messmethode", d.method, [["", "Keine Angabe"], ...methods.map((m) => [m, m])], {
        error: e.method,
        hint: methods.length ? "" : "Messmethoden legst du unter Settings → Messmethoden (Schlaf) an.",
      })}
      <div class="logs-grid">
        ${field("bedTime", "Zu Bett gegangen", d.bedTime, { type: "time", error: e.bedTime, req: true })}
        ${field("wakeTime", "Aufgestanden", d.wakeTime, { type: "time", error: e.wakeTime, req: true })}
        ${field("sleepLatencyMin", "Einschlafdauer (optional)", d.sleepLatencyMin, { unit: "min", mode: "numeric", error: e.sleepLatencyMin })}
        ${field("awakeMin", "Wach in der Nacht (optional)", d.awakeMin, { unit: "min", mode: "numeric", error: e.awakeMin })}
        ${field("awakenings", "Wachphasen gesamt (optional)", d.awakenings, { unit: "×", mode: "numeric", error: e.awakenings, hint: `Wie oft du nachts aufgewacht bist.${originHint(d, "all")}` })}
        ${field("awakeningsLong", "Wachphasen über 90 s (optional)", d.awakeningsLong, { unit: "×", mode: "numeric", error: e.awakeningsLong, hint: `Davon länger als 90 Sekunden wach – höchstens so viele wie gesamt.${originHint(d, "long")}` })}
        ${field("quality", "Schlafqualität (optional)", d.quality, { unit: "/ 10", mode: "numeric", error: e.quality, hint: "1 = sehr schlecht, 10 = sehr gut." })}
        ${field("efficiencyPct", "Efficiency (optional)", d.efficiencyPct, { unit: "%", mode: "numeric", error: e.efficiencyPct, hint: "Anteil der Zeit im Bett, in der du geschlafen hast." })}
      </div>
      <p class="muted" id="lf-preview">${sleepPreview(d)}</p>
      <fieldset class="logs-phases"><legend>Schlafphasen (optional)</legend>
        <div class="logs-grid">${D.sleep.SLEEP_PHASES.map((ph) =>
          field(PHASE_FIELD[ph.key], ph.label, d[PHASE_FIELD[ph.key]], {
            unit: "min",
            mode: "numeric",
            placeholder: "z. B. 95 oder 1:35",
            error: e[PHASE_FIELD[ph.key]],
            hint: `${ph.title}: ${D.sleep.typicalShareText(ph)}`,
          }),
        ).join("")}</div>
        <div id="lf-phases">${phasePreview(d)}</div>
      </fieldset>
      <div class="field"><label for="lf-notes">Notizen (optional)</label><textarea id="lf-notes" data-lf="notes" rows="2">${esc(d.notes)}</textarea>${e.notes ? `<p class="field-error">${esc(e.notes)}</p>` : ""}</div>
      ${formButtons(Boolean(d.id), "Eintrag löschen")}
    </section></main>`;
}

function editNapView(f) {
  const d = f.draft;
  const e = f.errors;
  const T = /^\d{2}:\d{2}$/;
  const duration = T.test(d.startTime) && T.test(d.endTime) && d.startTime !== d.endTime ? D.sleep.sleepMinutes(d.startTime, d.endTime) : null;
  return `${X.header(d.id ? "Nap bearbeiten" : "Nap erfassen", { back: "sleep" })}<main class="wrap">
    <section class="card card--sleep ov-card logs-form" ${autoAttrs("log", d.id ? "edit" : "new")}>
      ${field("date", "Datum", d.date, { type: "date", error: e.date, req: true })}
      <div class="logs-grid">
        ${field("startTime", "Beginn", d.startTime, { type: "time", error: e.startTime, req: true })}
        ${field("endTime", "Ende", d.endTime, { type: "time", error: e.endTime, req: true })}
      </div>
      ${field("notes", "Notiz (optional)", d.notes, { placeholder: "z. B. Powernap", error: e.notes })}
      <p class="muted" id="lf-preview">${duration !== null ? `Dauer: <strong>${dur(duration)}</strong> – wird zur Schlafdauer dieses Tages addiert.` : ""}</p>
      ${formButtons(Boolean(d.id), "Nap löschen")}
    </section></main>`;
}

function scaleOptions(s) {
  return [
    ["", "– keine Angabe –"],
    ...Array.from({ length: s.max - s.min + 1 }, (_, i) => {
      const v = s.min + i;
      return [String(v), v === s.min ? `${v} – ${s.low}` : v === s.max ? `${v} – ${s.high}` : String(v)];
    }),
  ];
}

function editRecoveryView(f) {
  const d = f.draft;
  const e = f.errors;
  return `${X.header(d.id ? "Einschätzung bearbeiten" : "Tag einschätzen", { back: "recovery" })}<main class="wrap">
    <section class="card card--recovery ov-card logs-form" ${autoAttrs("log", d.id ? "edit" : "new")}>
      <p class="muted small card__note">Alle Angaben sind deine eigene Einschätzung. Wähle nur aus, was du heute einschätzen möchtest – leere Felder bleiben leer und werden nicht geschätzt.</p>
      ${field("date", "Datum", d.date, { type: "date", error: e.date, req: true })}
      ${D.recovery.RECOVERY_SCALES.map((s) => selectField(s.key, s.question, d[s.key], scaleOptions(s), { error: e[s.key], hint: D.recovery.scaleHint(s.key) })).join("")}
      <div class="field"><label for="lf-notes">Notizen</label><textarea id="lf-notes" data-lf="notes" rows="2">${esc(d.notes)}</textarea>${e.notes ? `<p class="field-error">${esc(e.notes)}</p>` : ""}</div>
      <div id="lf-sore">${sorenessHtml(d, e)}</div>
      ${formButtons(Boolean(d.id), "Eintrag löschen")}
    </section></main>`;
}

/** Gesamtwert Muskelkater des Entwurfs als Zahl (leer = null) */
const draftSoreness = (d) => (String(d.soreness ?? "").trim() === "" ? null : Number(d.soreness));

/**
 * Muskelkater je Region (1.197.0, wie PC 1.0.264 SorenessRegions.tsx): offen ab Muskelkater 1 oder
 * bei Begriffen wie „Muskelkater“/„soreness“ in den Notizen. Je Region Wert 1–10, Art und optional
 * „nur eine Seite“ mit links/rechts.
 */
function sorenessHtml(d, e) {
  const SR = D.soreness;
  const regions = d.regions ?? [];
  if (!SR.sorenessFieldOpen(draftSoreness(d), d.notes, regions)) return "";
  const byId = new Map(regions.map((r) => [r.region, r]));
  const opt = (v, l, cur) => `<option value="${esc(v)}" ${String(v) === String(cur) ? "selected" : ""}>${esc(l)}</option>`;
  const R = SR.SORENESS_RULES;
  const rows = SR.SORENESS_REGIONS.map((reg) => {
    const cur = byId.get(reg.id);
    const id = `sore-${reg.id}`;
    const more = cur
      ? `<div class="soreness__more">
          <select aria-label="Art bei ${esc(reg.label)}" data-sore="${reg.id}" data-sore-k="kind">${Object.entries(SR.SORENESS_KIND_LABELS).map(([k, l]) => opt(k, l, cur.kind)).join("")}</select>
          <label class="soreness__side"><input type="checkbox" data-sore="${reg.id}" data-sore-k="one" ${cur.side ? "checked" : ""}> nur eine Seite</label>
          ${cur.side ? `<select aria-label="Seite bei ${esc(reg.label)}" data-sore="${reg.id}" data-sore-k="side">${Object.entries(SR.SORENESS_SIDE_LABELS).map(([k, l]) => opt(k, l, cur.side)).join("")}</select>` : ""}
        </div>`
      : "";
    return `<div class="soreness__row${cur ? " is-set" : ""}"><label for="${id}" class="soreness__name">${esc(reg.label)}</label>
      <select id="${id}" data-sore="${reg.id}" data-sore-k="value">${opt("", "–", cur ? cur.value : "")}${Array.from({ length: 10 }, (_, i) => opt(i + 1, String(i + 1), cur ? cur.value : "")).join("")}</select>${more}</div>`;
  }).join("");
  return `<fieldset class="soreness"><legend class="soreness__legend">Muskelkater je Region</legend>
    <details class="ov-more"><summary>ⓘ Erklärung</summary><p class="muted small">Wähle nur die Regionen, die du spürst (1 = kaum, 10 = sehr stark). „Art“ trennt Muskelkater von Schmerz: Schmerz (Gelenk, stechend, Zerrung) zählt nicht als Trainingsreiz, sondern als Warnhinweis. Für die nächste Einheit gilt: Muskelkater ab ${R.avoid} → Region nicht direkt belasten, ab ${R.reduce} → weniger Volumen. Sind mehrere große Regionen ab ${R.avoid} und deine Erholung höchstens ${R.lowReadiness}, schlägt die App einen Restday vor.</p></details>
    ${e.sorenessRegions ? `<p class="field-error" role="alert">${esc(e.sorenessRegions)}</p>` : ""}
    <div class="soreness__grid">${rows}</div></fieldset>`;
}

/**
 * Muskelkater je Region für die nächste Einheit (wie der Block im Recovery-Cockpit am PC):
 * jüngster Eintrag von heute oder gestern; leer, wenn es nichts zu sagen gibt.
 */
function sorenessAdviceCard(db, t) {
  const SR = D.soreness;
  const logs = (db.recovery ?? []).map((r) => ({ date: r.date, readiness: r.readiness ?? null, sorenessRegions: SR.parseRegions(r.soreness_regions) }));
  const sore = SR.currentSoreness(logs, t, shift(t, -1));
  if (!sore) return "";
  const a = SR.sorenessAdvice(sore.regions, sore.readiness);
  if (!SR.hasAdvice(a)) return "";
  // Nach der nächsten geplanten Einheit filtern (1.302.0, wie PC 1.0.362); ohne Plan wie bisher
  let planned = null;
  let next = null;
  try {
    next = O.nextPlanDay(db, X.S.catalog?.plans ?? [], t);
    if (next) planned = SR.plannedRegions(next.exercises, O.exercisesOf(db), machinesOf(X.S.catalog), focusIndex(X.S.catalog));
  } catch {
    planned = null;
  }
  const s = SR.sessionSoreness ? SR.sessionSoreness(a, planned) : { relevant: a, other: { avoid: [], reduce: [], warn: [] }, restDay: a.restDay, planned: false };
  const list = (label, items, withKind = false) =>
    items.length ? `<p class="rc-sore__label">${label}</p><ul class="rc-sore__list">${items.map((r) => `<li>${esc(SR.regionText(r))}${withKind ? ` · ${esc(SR.SORENESS_KIND_LABELS[r.kind])}` : ""}</li>`).join("")}</ul>` : "";
  const otherSore = [...s.other.avoid, ...s.other.reduce];
  const relevantAny = s.relevant.avoid.length + s.relevant.reduce.length + s.relevant.warn.length > 0;
  return `<section class="card card--recovery rc-sore" role="note">
      <h3 class="rc-sore__head">Muskelkater vom ${esc(D.formatDate(sore.date))}</h3>
      <p class="muted small">${esc(a.basis)}${s.planned && next ? ` · nächste Einheit: ${esc(next.dayName)}` : ""}</p>
      ${s.restDay ? `<p class="rc-sore__rest"><strong>Restday-Vorschlag:</strong> mehrere große Regionen mit starkem Muskelkater und niedrige Erholung.</p>` : ""}
      ${s.planned && !relevantAny ? `<p class="muted small">Die geplante Einheit belastet keine der eingetragenen Regionen.</p>` : ""}
      ${list("Nicht direkt belasten", s.relevant.avoid)}${list("Weniger Volumen", s.relevant.reduce)}${list("Schmerz – Warnhinweis, kein Trainingsreiz", s.relevant.warn, true)}${list("Schmerz an anderer Stelle – Warnhinweis", s.other.warn, true)}
      ${otherSore.length ? `<details class="rc-sore__other"><summary>Nicht betroffen von dieser Einheit (${otherSore.length})</summary><ul class="rc-sore__list">${otherSore.map((r) => `<li>${esc(SR.regionText(r))}</li>`).join("")}</ul></details>` : ""}
    </section>`;
}

/** Änderung einer Region im Formular „Tag einschätzen“ übernehmen */
function sorenessChange(f, el) {
  const SR = D.soreness;
  const region = el.dataset.sore;
  const k = el.dataset.soreK;
  const list = f.draft.regions ?? [];
  const rest = list.filter((r) => r.region !== region);
  const old = list.find((r) => r.region === region) ?? { region, value: 1, kind: "doms", side: null };
  let next;
  if (k === "value") next = el.value === "" ? null : { ...old, value: Number(el.value) };
  else if (k === "kind") next = { ...old, kind: el.value };
  else if (k === "one") next = { ...old, side: el.checked ? "left" : null };
  else next = { ...old, side: el.value };
  f.draft.regions = SR.sortRegions(next ? [...rest, next] : rest);
  // Gesamtwert vorschlagen, solange er leer ist (wie am PC)
  if (draftSoreness(f.draft) === null) {
    const t = SR.suggestedTotal(f.draft.regions);
    if (t !== null) f.draft.soreness = String(t);
  }
  delete f.errors.sorenessRegions;
  delete f.errors.soreness;
  X.rerender();
}

function ansBar(value, previous) {
  const ticks = [-10, -5, 0, 5, 10];
  return `<div class="ans-bar"><div class="ans-bar__track" role="img" aria-label="${esc(value === null ? "Noch kein Wert eingegeben" : `ANS-Status ${signed(value)}${previous ? `, Mittel der früheren Messungen ${signed(previous.mean)}` : ""}`)}">
      <span class="ans-bar__zero" style="left:50%"></span>
      ${previous ? `<span class="ans-bar__mean" style="left:${D.ansPercent(previous.mean)}%"></span>` : ""}
      ${value !== null ? `<span class="ans-bar__value" style="left:${D.ansPercent(value)}%"></span>` : ""}</div>
    <div class="ans-bar__ticks">${ticks.map((t) => `<span style="left:${D.ansPercent(t)}%">${t > 0 ? `+${t}` : t}</span>`).join("")}</div>
    <p class="ans-bar__legend"><span class="ans-bar__key ans-bar__key--value"></span> Aktuell: <strong>${value === null ? "–" : signed(value)}</strong>
      <span class="ans-bar__key ans-bar__key--mean"></span> Mittel der früheren Messungen: <strong>${previous ? signed(previous.mean) : "–"}</strong>
      ${previous ? `<span class="muted"> (${previous.count} ${previous.count === 1 ? "Messung" : "Messungen"}${value !== null ? `, Abstand ${signed(Math.round((value - previous.mean) * 10) / 10)}` : ""})</span>` : ""}</p></div>`;
}

function vitalsHistory(db) {
  return O.measurementsBetween(db, ANS_STATUS, null, null).map((m) => ({ date: m.date, value: m.value }));
}

function editVitalsView(f) {
  const S = X.S;
  const d = f.draft;
  const e = f.errors;
  const db = buildDb();
  const methods = D.methodChoices(L.methodsOf(db, "vital"), d.method);
  const ansText = d.values[ANS_STATUS] ?? "";
  const ansNum = ansText.trim() === "" ? null : Number(ansText.replace(",", "."));
  const prev = D.previousMean(vitalsHistory(db), d.date);
  const hasMetric = (id) => (S.catalog?.body?.metrics ?? []).some((m) => m.id === id);
  // Ersatzwerte des Messdatums (1.252.0, wie PC 1.0.313)
  const estimated = new Set(O.measurementsBetween(db, null, d.date, d.date).filter((m) => BD.isEstimate(m.method)).map((m) => m.metricId));
  const estHint = D.vitalsEstimate.estimateHint(estimated.has(VITALS[0].id), estimated.has(VITALS[1].id), { editable: true });
  const vf = (v) =>
    hasMetric(v.id)
      ? field(`v-${v.id}`, v.label, d.values[v.id] ?? "", {
          unit: v.unit,
          mode: v.decimals === 0 ? "numeric" : "decimal",
          hint: estimated.has(v.id) ? [D.vitalsEstimate.ESTIMATE_TAG, v.hint].filter(Boolean).join(" · ") : v.hint,
          error: e[v.id],
        })
      : "";
  return `${X.header("ANS-Werte erfassen", { back: "recovery", sub: D.ANS_TITLE })}<main class="wrap">
    <section class="card card--recovery ov-card logs-form" ${autoAttrs("log")}>
      <p class="muted small card__note">Manuell übertragene Messwerte, z. B. von Uhr, Brustgurt oder App. Sie werden unter Body &amp; Longevity gespeichert. Alle Werte sind freiwillig. Ein geleertes Feld entfernt den Wert dieses Tages (auch einen vom PC).</p>
      ${strapPanelHtml()}
      ${field("date", "Messdatum", d.date, { type: "date", error: e.date })}
      ${selectField("method", "Messmethode", d.method, [["", "Keine Angabe"], ...methods.map((m) => [m, m])], {
        hint: methods.length ? "Gilt für alle Werte dieses Messdatums." : "Messmethoden legst du unter Settings → Messmethoden (Vitalwerte) an.",
      })}
      ${estHint ? `<p class="muted small">${esc(estHint)}</p>` : ""}
      <div class="logs-grid">${VITALS.filter((v) => v.id !== ANS_STATUS).map(vf).join("")}</div>
      <div class="ans-status"><h4 class="logs-sub">ANS-Status</h4><div id="lf-ans">${ansBar(ansNum !== null && Number.isFinite(ansNum) ? ansNum : null, prev)}</div>${vf(VITALS[4])}</div>
      <details class="ov-more"><summary>Was bedeuten die Werte?</summary><p class="muted small logs-help">${esc(D.ANS_INFO).replace(/\n/g, "<br>")}</p></details>
      ${autoSaveHtml("log-save", { note: "Jeder Wert wird beim Verlassen des Feldes automatisch gespeichert." })}<div class="logs-form-actions"><button class="btn" data-act="log-cancel">Fertig</button></div>
    </section></main>`;
}

export function viewLogEdit() {
  const f = X.S.logEdit;
  if (!f) return viewSleep();
  if (f.kind === "sleep") return editSleepView(f);
  if (f.kind === "naps") return editNapView(f);
  if (f.kind === "recovery") return editRecoveryView(f);
  return editVitalsView(f);
}

// ------------------------------------------------------------------ Recovery

export function viewRecovery() {
  const S = X.S;
  if (!S.catalog?.pc) return `${X.header("Recovery")}<main class="wrap"><section class="card"><p class="warn">Für Recovery wie am PC fehlen noch Daten: Bitte am PC einen neuen Export erstellen und hier unter Import/Export „Neue Exportdatei laden“.</p></section></main>`;
  const days = S.recoveryDays ?? 30;
  const scale = S.recoveryScale ?? "readiness";
  const t = today();
  const from = shift(t, -(days - 1));
  const db = buildDb();
  const data = O.insightsFor(db, from, t);
  const logs = [...data.recovery].reverse();
  const todayLog = logs.find((l) => l.date === t);
  const s = D.recovery.recoveryScale(scale);
  const chart = D.insights.recoverySeries(data.recovery, scale);
  const open = L.unsentLogs(S.logs) + BD.unsentBody(S.body.local);

  const entry = pageView() === "entry";
  let out = `${X.header("Recovery")}<main class="wrap">
    <section class="card logs-toolbar">
      ${entry ? "" : select("recovery-days", days, [
        [14, "14 Tage"],
        [30, "30 Tage"],
        [90, "90 Tage"],
        [365, "1 Jahr"],
      ], "Zeitraum")}
      ${entry ? `<div class="logs-actions">
        <button class="btn primary" data-act="rec-today">${ROW_ICONS.battery} ${todayLog ? "Heute bearbeiten" : "Heute einschätzen"}</button>
        <button class="btn" data-act="rs-goto">${ROW_ICONS.flame} Anwendung erfassen</button>
        <button class="btn" data-act="vitals-new">${ROW_ICONS.heart} ANS-Werte erfassen</button>
      </div>` : ""}
      ${open ? `<p class="muted small">${open} ${open === 1 ? "Änderung" : "Änderungen"} noch nicht am PC · <button class="linkbtn" data-go="send">An den PC senden</button></p>` : ""}
    </section>${sorenessAdviceCard(db, t)}`;
  const cards = [];
  // Recovery-Cockpit wie am PC (1.229.0, PC 1.0.251): „Erholung heute“ zeigt auch die Tagesaussage (vorher eigene
  // Karte „verdict“), dazu HRV, Ruhepuls, Schlaf, Selbsteinschätzung, Verlauf, Woche, Muskeln, nächste Einheit, Griffkraft
  const rc = cockpitCards(db, t);
  const at = rc.findIndex((c) => c.id === "rc-grip");
  cards.push(...rc.slice(0, at + 1));
  // Belastung gegen Erholung über 8 Wochen (1.216.0, wie PC 1.0.282)
  cards.push({ id: "rc-load", node: loadRecoveryCard(card, db, t) });
  cards.push(...rc.slice(at + 1));
  if (logs.length) {
    cards.push({ id: "selfrating", node: card(
      "Selbsteinschätzung",
      "",
      `${select("recovery-scale", scale, D.recovery.RECOVERY_SCALES.map((x) => [x.key, x.label]), "Skala")}
      ${chart.length > 1 ? trendSvg(chart, { color: COLOR.recovery, decimals: 0, height: 180, label: `Verlauf ${s.label}`, domain: [s.min, s.max] }) : `<p class="muted">Für „${esc(s.label)}“ ${chart.length === 1 ? "gibt es erst einen Wert" : "gibt es keine Werte"} in diesem Zeitraum.</p>`}
      ${note(`Skala ${s.min} bis ${s.max}: ${esc(D.recovery.scaleHint(scale))}`)}`,
      "recovery",
    ) });
    cards.push({ id: "compare", node: comparisonCard(data, scale, days) });
  }
  cards.push({ id: "vitals", node: vitalsCard(data) });
  cards.push({ id: "list", node: recoveryListCard(db, t) });
  // Anwendungen (Sauna, Kälte …) seit 1.323.0 als Karten im selben Raster (vorher eigener Block, über
  // dessen Grenze sich keine Karte verschieben ließ; wie PC 1.0.385)
  cards.push(...recSessionCards());
  out += arranged(db, "ui.recovery_layout", cards, "recovery");
  return `${out}</main>`;
}

function comparisonCard(data, scale, days) {
  const s = D.recovery.recoveryScale(scale);
  const values = D.insights.recoverySeries(data.recovery, scale);
  const sleep = D.insights.sleepSeries(data.sleep);
  const loads = D.insights.trainingLoadByDay(data.workouts);
  const loadPoints = loads.map((l) => ({ date: l.date, value: l.load }));
  const incomplete = loads.reduce((a, l) => a + l.incomplete, 0);
  const assoc = D.insights.describeAssociation(D.insights.pairByDate(sleep, values), {
    x: "Längerer Schlaf",
    pair: `Schlafdauer und deiner Einschätzung „${s.label}“ am selben Morgen`,
    higher: `einer höheren Einschätzung „${s.label}“`,
    lower: `einer niedrigeren Einschätzung „${s.label}“`,
  });
  const after = D.insights.afterTrainingComparison(loads, values);
  const daily = (pts) => D.trends.dailySeries(pts, data.from, data.to).map((p) => ({ date: p.date, value: p.value ?? 0 }));
  return card(
    "Zeitlicher Vergleich mit Schlaf und Training",
    `${days} Tage`,
    `<h4 class="logs-sub">${esc(s.label)} (${s.min}–${s.max})</h4>
    ${values.length ? trendSvg(values, { color: COLOR.recovery, decimals: 0, height: 120, label: s.label, from: data.from, to: data.to, domain: [s.min, s.max] }) : `<p class="muted small">Keine Werte.</p>`}
    <h4 class="logs-sub">Schlafdauer</h4>
    ${barTrendSvg(daily(sleep), { color: COLOR.sleep, format: dur, height: 120, label: "Schlafdauer", ticks: [0, 360, 720], tickFormat: (v) => `${F(v / 60)} h` })}
    <h4 class="logs-sub">Trainingsbelastung (Dauer × Anstrengung)</h4>
    ${barTrendSvg(daily(loadPoints), { color: COLOR.training, height: 120, label: "Trainingsbelastung" })}
    <ul class="plain-list insight-list">
      <li><strong>Schlafdauer und ${esc(s.label)}:</strong> ${esc(assoc.text)}</li>
      <li><strong>Training und ${esc(s.label)} am Folgetag:</strong> ${esc(
        after.withCount >= 3 && after.withoutCount >= 3 && after.withMean !== null && after.withoutMean !== null
          ? `An Tagen nach einem Training lag „${s.label}“ im Mittel bei ${F(after.withMean, 1)}, an anderen Tagen bei ${F(after.withoutMean, 1)} (${after.withCount} bzw. ${after.withoutCount} Tage).`
          : `Für einen Vergleich „nach Trainingstagen / an anderen Tagen“ werden je mindestens 3 Tage mit Angabe „${s.label}“ benötigt (vorhanden: ${after.withCount} bzw. ${after.withoutCount}).`,
      )}</li>
    </ul>
    ${note(`Trainingsbelastung = Dauer in Minuten × deine Anstrengung (1–10) je abgeschlossener Einheit.${incomplete > 0 ? ` ${incomplete} ${incomplete === 1 ? "Einheit ist" : "Einheiten sind"} ohne Dauer oder Anstrengung erfasst und nicht enthalten.` : ""} Tage ohne Eintrag bleiben leer. Alles Beobachtungen in deinen Daten, kein Nachweis einer Ursache.`)}`,
    "recovery",
  );
}

function vitalsCard(data) {
  const ids = new Set(VITALS.map((v) => v.id));
  const rows = data.measurements.filter((m) => ids.has(m.metricId)).slice().reverse();
  const latestAns = rows.find((m) => m.metricId === ANS_STATUS) ?? null;
  const ansAll = D.insights.metricSeries(data.measurements, ANS_STATUS);
  let body;
  if (!rows.length) body = `<p class="muted">In diesem Zeitraum keine Werte erfasst. Alle Angaben sind optional.</p>`;
  else {
    body = `${latestAns ? `<h4 class="logs-sub">ANS-Status am ${esc(D.formatDate(latestAns.date))}</h4>${ansBar(latestAns.value, D.previousMean(ansAll, latestAns.date))}` : ""}
      ${VITALS.map((v) => {
        const series = D.insights.metricSeries(data.measurements, v.id);
        if (series.length < 2) return "";
        return `<h4 class="logs-sub">${esc(v.label)}</h4>${trendSvg(series, { color: COLOR.recovery, decimals: v.decimals, height: 150, label: `Verlauf ${v.label}`, bands: cycleBands(today()), ...(v.id === ANS_STATUS ? { domain: [D.ANS_MIN, D.ANS_MAX] } : {}) })}`;
      }).join("")}
      ${tenRows(
        rows
          .map(
            (m) => `<button class="item" data-act="vitals-edit" data-arg="${esc(m.date)}"><span class="main"><b>${esc(m.metricName)}: ${esc(m.metricId === ANS_STATUS ? signed(m.value) : `${F(m.value, m.decimals)} ${m.unit}`)}</b>
            <span class="muted small">${esc(D.formatDate(m.date))}${m.method ? ` · ${esc(m.method)}` : ""}</span></span><span class="chev" aria-hidden="true">›</span></button>`,
          )
          .join(""),
        rows.length,
      )}`;
  }
  return card(D.ANS_TITLE, "manuell erfasste Messwerte", `${body}${note("Einzelne Messwerte schwanken stark und werden nicht bewertet. Die App stellt keine Diagnosen und gibt keine medizinischen Empfehlungen.")}`, "recovery");
}

/** Tage, die zuerst in der Liste stehen */
const REC_LIST_DAYS = 10;

/** Jeder Tag steht von selbst in der Liste (1.379.0, wie PC 1.0.473); leere Tage tragen nach. */
function recoveryListCard(db, t) {
  const from = shift(t, -((X.S.recListDays ?? REC_LIST_DAYS) - 1));
  const data = O.insightsFor(db, from, t);
  const vital = (date, id) => data.measurements.find((m) => m.date === date && m.metricId === id);
  const parts = (xs) => xs.filter(Boolean).map((x) => `<span class="nowrap">${esc(x)}</span>`).join(" · ");
  return card(
    "Einschätzungen",
    "",
    `<div class="list logs-list">${D.everyDay
      .everyDay(data.recovery, from, t)
      .map(({ date, entry: l }) => {
        const hr = vital(date, VITALS[0].id);
        const hrv = vital(date, VITALS[1].id);
        const ans = vital(date, ANS_STATUS);
        const st = l ? isLocal("recovery", l.id) : "";
        const measured = parts([hr && `Ruhepuls ${F(hr.value)} bpm${BD.isEstimate(hr.method) ? " (Ersatzwert)" : ""}`, hrv && `HRV ${F(hrv.value, 1)} ms${BD.isEstimate(hrv.method) ? " (Ersatzwert)" : ""}`, ans && `ANS ${signed(ans.value)}`]);
        return `<button class="item${l ? "" : " rec-open"}" data-act="rec-day" data-arg="${date}"><span class="main"><span class="rec-day__head"><b>${esc(D.workoutDayGroups.dayGroupLabel(date, t))}</b><span class="tag">${st || (l ? "Bearbeiten" : "Eintragen")}</span></span>
          ${l ? `<span class="muted small">${parts(D.recovery.RECOVERY_SCALES.map((x) => `${x.label} ${D.recovery.formatScale(x.key, l[x.key])}`))}</span>` : ""}
          ${measured ? `<span class="muted small">${measured}</span>` : ""}
          ${l?.notes ? `<span class="muted small">${esc(l.notes)}</span>` : ""}</span></button>`;
      })
      .join("")}</div><button class="btn sm block" data-act="rec-more">Weitere 30 Tage anzeigen</button>`,
    "",
    "status-recovery", // oranger Punkt, solange heute noch nicht eingeschätzt (1.167.0)
  );
}

// ------------------------------------------------------------------ Aktionen

function openEdit(kind, draft, back) {
  X.S.logEdit = { kind, draft, errors: {}, back };
  X.go("log-edit");
}

/** Leeres Formular einer Nacht; Methode wie bei der letzten erfassten Nacht */
function openNight(date) {
  const last = [...buildDb().sleep].sort((a, b) => b.date.localeCompare(a.date)).find((s) => s.method);
  const empty = ["bedTime", "wakeTime", "sleepLatencyMin", "awakeMin", "awakenings", "awakeningsLong", "quality", "notes", "efficiencyPct", "lightMin", "deepMin", "remMin"];
  openEdit("sleep", { id: null, date, ...Object.fromEntries(empty.map((k) => [k, ""])), method: last?.method ?? "" }, "sleep");
}

function rowOf(kind, id) {
  const db = buildDb();
  const list = kind === "sleep" ? db.sleep : kind === "naps" ? db.naps : db.recovery;
  return list.find((r) => r.id === id) ?? null;
}

function vitalsDraft(date) {
  const S = X.S;
  const form = BD.dayForm(S.catalog, S.body.local, date);
  const values = Object.fromEntries(VITALS.map((v) => [v.id, form.values[v.id] ?? ""]));
  // Uhrzeit der Messung (wie in Body & Longevity) bleibt erhalten
  return { date, values, method: form.methods.vital ?? "", time: form.times.vital ?? "" };
}

export const logsActions = {
  ...recSessionActions,
  ...strapActions,
  "night-caffeine": () => {
    X.S.nightCaffeine = !X.S.nightCaffeine;
    X.rerender();
  },
  // Info-Knopf einer Kachel in „Eine Nacht im Detail“: Erklärung auf- bzw. zuklappen (1.226.0 wie PC 1.0.293)
  "night-info": (el) => {
    const key = el.dataset.arg;
    X.S.nightInfo = X.S.nightInfo === key ? null : key;
    X.rerender();
  },
  "sleep-new": () => {
    const t = today();
    openNight(buildDb().sleep.some((s) => s.date === t) ? shift(t, -1) : t);
  },
  // Karte „Letzte Nacht und 7 Tage“ (1.379.0): Tag wählen, Woche blättern, leeren Tag nachtragen
  "night-pick": (el) => {
    X.S.sleepPick = el.dataset.arg;
    X.rerender();
  },
  "night-week": (el) => {
    X.S.sleepBack = Math.max(0, (X.S.sleepBack ?? 0) + Number(el.dataset.arg));
    X.S.sleepPick = null;
    X.rerender();
  },
  "night-add": (el) => openNight(el.dataset.arg),
  "sleep-edit": (el) => {
    const r = rowOf("sleep", el.dataset.arg);
    if (r) openEdit("sleep", sleepDraft(r), "sleep");
  },
  "nap-new": () => openEdit("naps", { id: null, date: today(), startTime: "", endTime: "", notes: "" }, "sleep"),
  "nap-edit": (el) => {
    const r = rowOf("naps", el.dataset.arg);
    // Powernap-Werte (1.359.0) bleiben beim Bearbeiten erhalten
    const keep = r ? Object.fromEntries(L.NAP_EXTRA.map(([k, c]) => [k, r[c] ?? null])) : {};
    if (r) openEdit("naps", { id: r.id, date: r.date, startTime: r.start_time, endTime: r.end_time, notes: r.notes ?? "", ...keep }, "sleep");
  },
  "rec-today": () => {
    const t = today();
    const r = buildDb().recovery.find((x) => x.date === t);
    openEdit("recovery", recDraft(r, t), "recovery");
  },
  // Jeder Tag der Liste (1.379.0, wie PC 1.0.473): vorhandene Einschätzung bearbeiten, sonst eintragen
  "rec-day": (el) => {
    const date = el.dataset.arg;
    openEdit("recovery", recDraft(buildDb().recovery.find((x) => x.date === date) ?? null, date), "recovery");
  },
  "rec-more": () => {
    X.S.recListDays = (X.S.recListDays ?? REC_LIST_DAYS) + 30;
    X.rerender();
  },
  "rec-edit": (el) => {
    const r = rowOf("recovery", el.dataset.arg);
    if (r) openEdit("recovery", recDraft(r, r.date), "recovery");
  },
  "vitals-new": () => openEdit("vitals", vitalsDraft(today()), "recovery"),
  "vitals-edit": (el) => openEdit("vitals", vitalsDraft(el.dataset.arg), "recovery"),
  "log-cancel": () => {
    const back = X.S.logEdit?.back ?? "sleep";
    X.S.logEdit = null;
    X.go(back);
  },
  "log-save": async () => {
    const S = X.S;
    const f = S.logEdit;
    if (!f) return;
    if (f.kind === "vitals") return saveVitals(f);
    const db = buildDb();
    const fn = f.kind === "sleep" ? L.saveSleep : f.kind === "naps" ? L.saveNap : L.saveRecovery;
    const res = fn(db, S.logs, f.draft, { uuid: X.uuid, now: new Date() });
    if (res.errors) {
      f.errors = res.errors;
      X.rerender();
      return X.toast("Bitte die markierten Felder prüfen.", true);
    }
    await persist();
    const msg = f.kind === "sleep" ? "Nacht gespeichert." : f.kind === "naps" ? "Nap gespeichert." : "Einschätzung gespeichert.";
    // Sofort speichern (1.131.0): Formular bleibt offen und bearbeitet den gespeicherten Eintrag
    if (S.autosaving) {
      if (res.row?.id) f.draft.id = res.row.id;
      f.errors = {};
      X.toast(msg);
      return X.rerender();
    }
    S.logEdit = null;
    X.toast(msg);
    X.go(f.back);
  },
  "log-delete": async (el) => {
    const S = X.S;
    const f = S.logEdit;
    if (!f?.draft.id) return;
    if (!X.confirmTwice(el, "Nochmal tippen: löschen")) return;
    L.removeEntry(S.catalog, S.logs, f.kind, f.draft.id);
    await persist();
    S.logEdit = null;
    X.toast(f.kind === "naps" ? "Nap gelöscht." : "Eintrag gelöscht.");
    X.go(f.back);
  },
};

function recDraft(r, date) {
  return r
    ? { id: r.id, date: r.date, readiness: str(r.readiness), fatigue: str(r.fatigue), soreness: str(r.soreness), stress: str(r.stress), notes: r.notes ?? "", regions: D.soreness.parseRegions(r.soreness_regions) }
    : { id: null, date, readiness: "", fatigue: "", soreness: "", stress: "", notes: "", regions: [] };
}

/**
 * Ergebnis der Gurt-Messung (cheststrap.js) in „ANS-Werte erfassen“ übernehmen und speichern:
 * Ruhepuls, HRV und mittlerer Schlag-Abstand mit Messmethode „Brustgurt“ und der Uhrzeit von jetzt.
 */
/** HFmax und vorhandener VO2max-Wert zum Messdatum des Formulars (1.357.0) */
function strapVo2Info() {
  const S = X.S;
  const date = S.logEdit?.draft?.date ?? today();
  const h = heartProfile(buildDb(), date);
  const row = (BD.allValues(S.catalog, S.body.local).get(D.spiro.VO2MAX_METRIC_ID) ?? []).find((v) => v.row.date === date)?.row ?? null;
  return { max: h.maxEffective, own: h.maxCustom !== null, exists: Boolean(row), method: row?.method ?? null };
}

function adoptStrap(r, vo2 = null) {
  const f = X.S.logEdit;
  if (!f || f.kind !== "vitals") return;
  if (vo2 && X.S.catalog?.body && X.S.body?.local) {
    try {
      BD.saveValue(X.S.catalog, X.S.body.local, { metricId: D.spiro.VO2MAX_METRIC_ID, date: f.draft.date, value: vo2.value, method: D.vo2Estimate.UTH_METHOD, notes: D.vo2Estimate.uthText(vo2) }, { uuid: X.uuid, now: new Date() });
      X.toast(`VO2max-Schätzung ${D.formatNumber(vo2.value, 1)} ml/kg/min gespeichert`);
    } catch (e) {
      X.toast(`VO2max-Schätzung nicht gespeichert: ${e?.message ?? e}`, true);
    }
  }
  const input = (v, decimals) => (v === null || v === undefined ? "" : String(Number(v).toFixed(decimals)).replace(".", ","));
  f.draft.values[VITALS[0].id] = input(r.restingHr, 0);
  f.draft.values[VITALS[1].id] = input(r.rmssdMs, 1);
  f.draft.values[VITALS[3].id] = input(r.meanRrMs, 0);
  f.draft.method = D.chestStrap.STRAP_METHOD;
  const now = new Date();
  f.draft.time = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  void saveVitals(f);
}

async function saveVitals(f) {
  const S = X.S;
  const d = f.draft;
  const values = Object.fromEntries(VITALS.filter((v) => (S.catalog?.body?.metrics ?? []).some((m) => m.id === v.id)).map((v) => [v.id, d.values[v.id] ?? ""]));
  const res = BD.saveDay(S.catalog, S.body.local, { date: d.date, values, methods: { vital: d.method }, times: { vital: d.time ?? "" } }, { uuid: X.uuid, now: new Date() });
  if (Object.keys(res.errors).length) {
    f.errors = res.errors;
    X.rerender();
    return X.toast("Bitte die markierten Felder prüfen.", true);
  }
  if (!res.saved && !res.removed && !res.kept && Object.values(values).every((v) => !String(v).trim())) {
    if (S.autosaving) return;
    f.errors = { [VITALS[0].id]: "Bitte mindestens einen Wert eingeben." };
    X.rerender();
    return;
  }
  try {
    await X.store.set("body", S.body.local);
  } catch (e) {
    X.toast("Speichern auf dem Gerät fehlgeschlagen: " + e.message, true);
  }
  // Sofort speichern (1.131.0): Formular bleibt offen
  if (!S.autosaving) S.logEdit = null;
  else f.errors = {};
  X.toast(
    res.saved || res.removed
      ? `${res.saved ? `${res.saved === 1 ? "1 Messwert" : `${res.saved} Messwerte`} gespeichert` : ""}${res.saved && res.removed ? ", " : ""}${res.removed ? `${res.removed} entfernt` : ""}.${res.kept ? " Werte vom PC bitte am PC löschen." : ""}`
      : res.kept
        ? "Werte vom PC bitte am PC löschen."
        : "Keine Änderung.",
  );
  if (S.autosaving) return X.rerender();
  X.go("recovery");
}

/** Eingaben in den Formularen (ohne neu zu zeichnen); true = behandelt. */
export function logsInput(el) {
  if (recSessionInput(el)) return true;
  const f = X.S.logEdit;
  const k = el.dataset?.lf;
  if (!f || !k) return false;
  if (f.kind === "vitals" && k.startsWith("v-")) f.draft.values[k.slice(2)] = el.value;
  else f.draft[k] = el.value;
  if (f.errors[k] || f.errors[k.slice(2)]) {
    delete f.errors[k];
    delete f.errors[k.slice(2)];
    el.removeAttribute("aria-invalid");
  }
  // Vorschau aktualisieren
  if (f.kind === "sleep") {
    const p = document.getElementById("lf-preview");
    if (p) p.innerHTML = sleepPreview(f.draft);
    const ph = document.getElementById("lf-phases");
    if (ph && PHASE_FIELD_SET.has(k)) ph.innerHTML = phasePreview(f.draft);
  } else if (f.kind === "naps") {
    const p = document.getElementById("lf-preview");
    const d = f.draft;
    const T = /^\d{2}:\d{2}$/;
    if (p) p.innerHTML = T.test(d.startTime) && T.test(d.endTime) && d.startTime !== d.endTime ? `Dauer: <strong>${dur(D.sleep.sleepMinutes(d.startTime, d.endTime))}</strong> – wird zur Schlafdauer dieses Tages addiert.` : "";
  } else if (f.kind === "recovery" && (k === "soreness" || k === "notes")) {
    // Feld „Muskelkater je Region“ öffnen/schließen, ohne das Formular neu zu zeichnen
    const box = document.getElementById("lf-sore");
    const open = D.soreness.sorenessFieldOpen(draftSoreness(f.draft), f.draft.notes, f.draft.regions ?? []);
    if (box && open !== Boolean(box.firstElementChild)) box.innerHTML = sorenessHtml(f.draft, f.errors);
  } else if (f.kind === "vitals" && k === `v-${ANS_STATUS}`) {
    const a = document.getElementById("lf-ans");
    const n = el.value.trim() === "" ? null : Number(el.value.replace(",", "."));
    if (a) a.innerHTML = ansBar(n !== null && Number.isFinite(n) ? n : null, D.previousMean(vitalsHistory(buildDb()), f.draft.date));
  }
  return true;
}
const PHASE_FIELD_SET = new Set(Object.values(PHASE_FIELD));

/** Auswahlfelder (Zeitraum, Skala, Datum der ANS-Werte); true = behandelt. */
export function logsChange(el) {
  if (el.dataset?.rs) return recSessionInput(el);
  const S = X.S;
  const k = el.dataset?.logs;
  if (k) {
    if (k === "sleep-days") S.sleepDays = Number(el.value);
    else if (k === "sleep-period") S.sleepPeriod = el.value;
    else if (k === "sleep-hypno") S.sleepHypno = el.value;
    else if (k === "sleep-phase") S.sleepPhase = el.value;
    else if (k === "recovery-days") S.recoveryDays = Number(el.value);
    else if (k === "recovery-scale") S.recoveryScale = el.value;
    X.rerender();
    return true;
  }
  const f = S.logEdit;
  if (f && f.kind === "recovery" && el.dataset?.sore) {
    sorenessChange(f, el);
    return true;
  }
  if (f && el.dataset?.lf === "date" && f.kind === "vitals") {
    if (/^\d{4}-\d{2}-\d{2}$/.test(el.value) && el.value <= today()) {
      S.logEdit = { ...f, draft: vitalsDraft(el.value), errors: {} };
      X.rerender();
    }
    return true;
  }
  if (f && el.dataset?.lf) {
    logsInput(el);
    return true;
  }
  return false;
}
