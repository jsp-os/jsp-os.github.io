// Jumyō Stark Prinzip Mobil – Body & Longevity → Protocols (1.79.0, wie am PC 1.0.165 `ProtocolsTab.tsx`).
// Longevity-Protokolle (Huberman, Attia, Strunz, Sinclair, Greger, Darm-Diät; seit 1.81.0 auch Trübel,
// Longevity-Kompass, Augen-Yoga) mit Kernidee, Tagesablauf,
// Leitwerten, Fundament / Ergänzung / Optional, 7-Wochen-Start zum Abhaken, Einordnung und Laborwerten;
// dazu Gemeinsamkeiten, Widersprüche, Tägliches Dutzend und Genetik-Grundlagen. Inhalte und Regeln:
// `src/domain/protocols.ts` über pcdomain.js (D.protocols). Fortschritt in der Einstellung
// `ui.protocols` – geht mit „An den PC senden“ an den PC und kommt mit der Exportdatei zurück.

import * as D from "./pcdomain.js";
import * as PS from "./pcsettings.js";
import { SECTIONS } from "./nav.js";
import { bodyOpenEntry } from "./body.js";
import { openCard } from "./overview.js";
import * as MG from "./mobguide.js";
import { neatActDrafts, neatActListed } from "./training.js";
import { buildDb, today } from "./diary.js";
import * as TR from "./trainingdata.js";
import * as PDB from "./pcdb.js";
import * as O from "./pcoverview.js";
import * as Core from "./core.js";
import * as CF from "./caffeinedata.js";
import { appMode } from "./primemode.js";

let X = null; // { S, esc, header, toast, store, uuid, rerender, go, confirmTwice }

export function initProtocols(ctx) {
  X = ctx;
}

const esc = (v) => X.esc(v);
const P = () => D.protocols;

function readState() {
  return P().parseProtocolState(PS.effective(X.S.catalog, X.S.pcsettings, P().PROTOCOLS_SETTING));
}

async function writeState(next) {
  const S = X.S;
  const key = P().PROTOCOLS_SETTING;
  const current = PS.effective(S.catalog, S.pcsettings, key);
  // Zeitstempel je geändertem Teil (1.351.0, wie PC 1.0.413): Zusammenführen PC ↔ Handy je Tag
  const changed = PS.setSetting(S.pcsettings, key, P().serializeProtocolState(next, today(), P().parseProtocolState(current)), current);
  if (changed) {
    try {
      await X.store.set("pcsettings", S.pcsettings);
    } catch (e) {
      X.toast("Speichern auf dem Gerät fehlgeschlagen: " + e.message, true);
    }
  }
  X.rerender();
}

const list = (items) => `<ul class="prot-ul">${items.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`;
const dl = (items) => `<dl class="prot-dl">${items.map((i) => `<div><dt>${esc(i.label)}</dt><dd>${esc(i.text)}</dd></div>`).join("")}</dl>`;

function dozenHtml(state) {
  const L = P();
  const day = today();
  const row = state.dozen[day] ?? {};
  const total = L.dozenDone(state, day);
  return `<section class="card prot-dozen">
    <div class="wo-head"><h3>Tägliches Dutzend</h3><span class="muted small">${total} von ${L.DAILY_DOZEN_TOTAL}</span></div>
    <div class="dozen-bar" role="img" aria-label="${total} von ${L.DAILY_DOZEN_TOTAL}"><span style="width:${(total / L.DAILY_DOZEN_TOTAL) * 100}%"></span></div>
    <ul class="dozen-list">${L.DAILY_DOZEN.map((d) => {
      const n = row[d.key] ?? 0;
      return `<li class="dozen-row ${n >= d.servings ? "is-full" : ""}"><span class="dozen-row__name"><b>${esc(d.label)}</b><span class="muted small">${esc(d.example)}</span></span>
        <span class="dozen-row__count"><button class="btn sm" data-act="prot-dozen" data-arg="${d.key}" data-delta="-1" ${n <= 0 ? "disabled" : ""} aria-label="${esc(d.label)} eine Portion weniger">−</button>
        <b>${n}/${d.servings}</b>
        <button class="btn sm" data-act="prot-dozen" data-arg="${d.key}" data-delta="1" ${n >= d.servings ? "disabled" : ""} aria-label="${esc(d.label)} eine Portion mehr">+</button></span></li>`;
    }).join("")}</ul>
    <p class="muted small card-info">Zwölf Lebensmittelgruppen, zusammen ${L.DAILY_DOZEN_TOTAL} Portionen am Tag. Quelle: ${esc(L.DAILY_DOZEN_SOURCE)}. Die letzten 14 Tage bleiben gespeichert.</p>
  </section>`;
}

const C = () => D.btmChallenge;
const fmtDay = (iso) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.`;
const num = (v, dec) => v.toLocaleString("de-DE", { minimumFractionDigits: dec, maximumFractionDigits: dec });

/**
 * Gewohnheiten der Challenge-Tage (1.350.0, wie PC 1.0.412 `btmChallengeHabits.ts`): Schritte-Zielband,
 * 800 g Obst und Gemüse, Proteinziel, Schlafregeln, Arbeiten im Stehen.
 */
function habitsFor(db, start, dates) {
  const t = today();
  try {
    const foodOf = (id) => {
      const f = db.foods?.get(id);
      return f ? { name: f.name, brand: f.brand ?? null, category: f.category ?? null, notes: f.notes ?? null } : null;
    };
    const vegByDate = new Map(dates.map((iso) => [iso, D.veg800.veg800Day(PDB.mealDay(db, iso).meals.flatMap((m) => m.items), foodOf).grams]));
    const weight = PDB.latestMeasurement(db, PDB.WEIGHT_METRIC_ID, t);
    return D.btmChallengeHabits.habitDays({ insights: O.insightsFor(db, start, t), vegByDate, weightKg: weight?.value ?? null, today: t }, dates);
  } catch {
    return new Map();
  }
}

const habitEvidence = (h) =>
  h ? { stepsReached: h.stepsReached, vegGrams: h.vegGrams ?? 0, proteinReached: h.proteinReached, sleepRegular: h.sleepRegular, standingMinutes: h.standingMinutes } : {};

/** Vorher-nachher ab Tag 21 aus den erfassten Messwerten (wie PC `ChallengeCard`). */
function beforeAfterHtml(start) {
  const L = C();
  const db = buildDb();
  const list = (id) => (db.bodyByMetric?.get(id) ?? []).filter((r) => typeof r.value === "number").map((r) => ({ date: r.date, value: r.value }));
  const ids = D.builtToMove.BTM_TESTS.flatMap((t) => t.metrics);
  const series = new Map(ids.map((id) => [id, list(id)]));
  // Gewohnheiten (1.350.0, wie PC 1.0.412): Woche 1 gegen Woche 3
  const dates = Array.from({ length: L.CHALLENGE_DAYS }, (_, i) => D.trends.shiftDays(start, i)).filter((d) => d <= today());
  const rows = [...L.challengeBeforeAfter(start, series, list(D.functionTests.FUNCTION_TEST_METRICS.srt)), ...D.btmChallengeHabits.challengeHabitRows(start, habitsFor(db, start, dates))];
  const val = (r, v) => (v ? `${num(v.value, r.decimals)}${r.unit ? ` ${esc(r.unit)}` : ""}` : "–");
  return `<div class="btm-ba"><p class="prot-tier">Vorher – nachher</p><ul class="btm-ba__list">${rows
    .map((r) => {
      const w = L.changeWord(r);
      return `<li><span>${esc(r.label)}</span><span class="btm-ba__val">${val(r, r.before)} → ${val(r, r.after)}</span><span class="btm-ba__word ${w ? `is-${w}` : ""}">${w ?? "noch offen"}</span></li>`;
    })
    .join("")}</ul><p class="muted small">Tests: erster Wert ab dem Start gegen den letzten. Bei Sitzstunden, Einbeinstand und Socke und Schuh ist weniger besser; bei zwei Seiten zählt die schlechtere. Schritte, Obst und Gemüse, Protein und Schlaf: Mittel der ersten gegen die dritte Woche (je ab 3 Tagen).</p></div>`;
}

/**
 * Selbst abhaken (1.346.0, wie PC 1.0.408): Test eingetragen, Bodensitzen ab 30 min, Mobilisation;
 * seit 1.350.0 (wie PC 1.0.412) auch Schritte, 800 g, Protein, Schlafregeln und Arbeiten im Stehen.
 * Gibt den ergänzten Zustand zurück oder `null`.
 */
function autoChecked(s) {
  const L = C();
  if (!s || s.pausedAt) return null;
  const db = buildDb();
  const t = today();
  const last = Math.min(L.CHALLENGE_DAYS, L.currentDay({ start: s.start, pausedAt: null, done: {} }, t));
  const exById = new Map([...(X.S.catalog?.exercises ?? []), ...(X.S.localExercises ?? [])].map((e) => [e.id, e]));
  const isMob = (id) => {
    const e = exById.get(id);
    return e && (e.category === "mobility" || e.discipline === "Mobility");
  };
  let next = s;
  let changed = false;
  // Gewohnheiten (1.350.0, wie PC 1.0.412)
  const dates = Array.from({ length: Math.max(0, last) }, (_, i) => L.dateOfDay(s, i + 1));
  const habits = habitsFor(db, s.start, dates);
  for (let n = 1; n <= last; n++) {
    const d = L.challengeDay(n);
    if (!d) continue;
    const date = L.dateOfDay(next, n);
    const metric = L.TEST_TARGET[d.test ?? ""]?.metric;
    let acts = [];
    try {
      acts = TR.neatActivitiesOf(X.S.catalogRaw, X.S.train, date);
    } catch {
      acts = [];
    }
    const ev = {
      testEntered: Boolean(metric && (db.bodyByMetric?.get(metric) ?? []).some((r) => r.date === date && typeof r.value === "number")),
      floorSitMinutes: acts.filter((a) => L.isFloorSitting(a.label ?? "")).reduce((sum, a) => sum + (Number(a.minutes) || 0), 0),
      mobility: (X.S.workouts ?? []).some((w) => w.date === date && (w.exercises ?? []).some((we) => isMob(we.exerciseId) && (we.sets ?? []).some((x) => x.isDone))),
      ...habitEvidence(habits.get(date)),
    };
    const merged = L.mergeAutoDone(next, n, L.autoDoneItems(d, ev));
    if (merged) {
      next = merged;
      changed = true;
    }
  }
  return changed ? next : null;
}

/** Aufgeklappte Mobilisation (1.344.0, wie PC 1.0.406): Anleitung direkt in der Challenge */
function mobGuideHtml() {
  const m = X.S.btmMob ? D.mobilityGuide.mobilisationFor(X.S.btmMob) : null;
  if (!m) return "";
  return `<div class="btm-guide"><div class="btm-guide__head"><strong>${esc(m.name)}</strong><button class="linkbtn btm-go" data-act="btm-ex" data-arg="${esc(m.name)}">In der Übungsdatenbank →</button></div>${MG.mobHtml(m)}</div>`;
}

/** Link einer Challenge-Zeile (wie PC: Test → Feld im Erfassen, sonst Bereich und Reiter). */
function linkBtn(l) {
  const tab = l.metric ? `entry:${l.metric}` : l.tab;
  return `<button class="linkbtn btm-go" data-act="btm-link" data-arg="${esc(l.section)}"${tab ? ` data-tab="${esc(tab)}"` : ""}${l.activity ? ` data-activity="${esc(l.activity)}"` : ""}>${esc(l.label)} →</button>`;
}

/** Erklärung und Link je Punkt (1.344.0, wie PC 1.0.406 `itemHelp`) */
function helpHtml(d, text) {
  const h = C().itemHelp(d, text);
  if (!h.info && !h.link && !h.exercise) return "";
  return `<div class="btm-help">${h.info ? `<details class="btm-info"><summary>So geht’s</summary><p class="small">${esc(h.info)}</p></details>` : ""}${h.link ? linkBtn(h.link) : ""}${
    h.exercise ? `<button class="linkbtn btm-go" data-act="btm-mob" data-arg="${esc(h.exercise)}">Übung zeigen →</button>` : ""
  }</div>`;
}

/** 21-Tage-Built-to-Move-Challenge (1.341.0, wie PC 1.0.403, Entwurf A „Kalender-Raster“). */
function challengeHtml(state) {
  const auto = autoChecked(state.challenge);
  if (auto) {
    state = { ...state, challenge: auto };
    void writeState(state);
  }
  const L = C();
  const ch = L.BTM_CHALLENGE;
  const s = state.challenge;
  const t = today();
  const rules = `<details class="btm-more"><summary class="small">Regeln und Anpassungen</summary>${list(ch.rules)}<p class="muted small">Angepasst nach Studienlage:</p>${list(ch.changes)}<p class="muted small">Quelle: ${esc(ch.source)}.</p></details>`;
  if (!s) {
    return `<section class="card btm-card" id="btm-challenge">
      <div class="wo-head"><h3>${esc(ch.name)}</h3></div>
      <p class="muted small">${esc(ch.tagline)}</p>
      <div class="btm-start"><label class="small">Start am <input type="date" data-btm="start" value="${t}" max="${t}"></label>
      <button class="btn primary" data-act="btm-start">▶ Challenge starten</button></div>${rules}</section>`;
  }
  const now = L.currentDay(s, t);
  const finished = now > L.CHALLENGE_DAYS;
  const sel = X.S.btmDay && X.S.btmDay >= 1 && X.S.btmDay <= L.CHALLENGE_DAYS ? X.S.btmDay : Math.min(now, L.CHALLENGE_DAYS);
  const tiles = ch.days
    .map((d) => {
      const pr = L.dayProgress(s, d.day);
      const cls = ["btm-tile", L.dayComplete(s, d.day) ? "is-done" : "", d.day === now && !finished ? "is-today" : "", d.day === sel ? "is-picked" : ""].filter(Boolean).join(" ");
      return `<button class="${cls}" data-act="btm-day" data-arg="${d.day}" aria-pressed="${d.day === sel}" aria-label="Tag ${d.day}, ${pr.done} von ${pr.total}"><b>${d.day}</b><span class="btm-tile__label">${esc(L.tileLabel(d))}</span><span class="btm-bar"><span style="width:${(pr.done / Math.max(1, pr.total)) * 100}%"></span></span></button>`;
    })
    .join("");
  const d = L.challengeDay(sel);
  const done = new Set(s.done[String(sel)] ?? []);
  const pr = L.dayProgress(s, sel);
  const meta = finished
    ? `geschafft · seit ${fmtDay(s.start)}`
    : `Tag ${now} von ${L.CHALLENGE_DAYS} · seit ${fmtDay(s.start)}${s.pausedAt ? " · pausiert" : ""}`;
  return `<section class="card btm-card" id="btm-challenge">
    <div class="wo-head"><h3>${esc(ch.name)}</h3><span class="muted small">${esc(meta)}</span></div>
    <div class="btm-actions">${
      s.pausedAt
        ? `<button class="btn sm" data-act="btm-resume">▶ Fortsetzen</button>`
        : finished
          ? ""
          : `<button class="btn sm" data-act="btm-pause">Pausieren</button>`
    }<button class="btn sm" data-act="btm-end">Beenden</button></div>
    <div class="btm-grid" role="group" aria-label="21 Tage">${tiles}</div>
    <div class="btm-day">
      <div class="wo-head"><h4>Tag ${sel} · ${esc(d.testLabel ?? "Üben und Alltag")}</h4><span class="muted small">${pr.done} von ${pr.total}</span></div>
      ${L.dayItems(d)
        .map((text, i) => `<label class="prot-check"><input type="checkbox" data-btm-check="${sel}" value="${i}" ${done.has(i) ? "checked" : ""}><span>${esc(text)}</span></label>${helpHtml(d, text)}`)
        .join("")}
      <div class="btm-mobs"><span class="muted small">Mobilisationen:</span>${d.mobilisations
        .map((m) =>
          D.mobilityGuide.mobilisationFor(m)
            ? `<button class="btm-chip${X.S.btmMob === m ? " is-open" : ""}" data-act="btm-mob" data-arg="${esc(m)}" aria-expanded="${X.S.btmMob === m}">${esc(m)}</button>`
            : `<button class="btm-chip" data-act="btm-ex" data-arg="${esc(m)}">${esc(m)}</button>`,
        )
        .join("")}<button class="btn sm btm-unit" data-act="btm-unit" data-arg="${sel}">▶ Als Einheit starten</button></div>
      ${X.S.btmUnitError ? `<p class="small btm-unit-error">${esc(X.S.btmUnitError)}</p>` : ""}
      ${mobGuideHtml()}
      ${d.extras.length ? `<p class="small"><span class="muted">Extra, wenn du magst:</span> ${esc(d.extras.join(" · "))}</p>` : ""}
    </div>
    ${!s.pausedAt && now > 1 ? `<p class="muted small">Verpasste Tage holst du einfach nach oder überspringst sie – die Challenge läuft nach Kalender weiter.</p>` : ""}
    ${now >= L.CHALLENGE_DAYS ? beforeAfterHtml(s.start) : ""}
    ${finished ? "" : `<label class="small btm-startedit">Startdatum <input type="date" data-btm="restart" value="${s.start}" max="${t}"></label>`}
    ${rules}
  </section>`;
}

// 50 Tage Happy Life (1.351.0, wie PC 1.0.413 `HappyLifeCard.tsx`, Ansicht A1 einspaltig): Tageskarte
// mit Gedanke, Übung, Abendfrage, Stimmung, Stern und WHO-5 an Tag 1/25/50, dazu Kalender, Kennzahlen,
// Stimmungskurve und Rückblick an Tag 50. Logik: `src/domain/happyLife.ts` (D.happyLife).
const HL = () => D.happyLife;
const HL_FACES = ["😞", "🙁", "😐", "🙂", "😄"];
const HL_MEDIA = "../media/icoach/magazin/";
const hlMag = (id, label) => `<a class="linkbtn hl-mag" href="${esc(HL_MEDIA + encodeURIComponent(id) + ".pdf")}" target="_blank" rel="noopener">📖 ${esc(label)} →</a>`;

function hlCurve(s) {
  const pts = HL().moodSeries(s);
  if (pts.length < 2) return `<p class="muted small">Die Kurve erscheint ab zwei Tagen mit Stimmung.</p>`;
  const W = 340;
  const H = 120;
  const last = Math.max(...pts.map((p) => p.day), 7);
  const x = (d) => 20 + ((d - 1) / Math.max(1, last - 1)) * (W - 30);
  const y = (m) => 8 + ((5 - m) / 4) * (H - 20);
  const grid = [1, 2, 3, 4, 5].map((m) => `<line class="hl-curve__grid" x1="20" x2="${W - 10}" y1="${y(m)}" y2="${y(m)}"/><text class="hl-curve__axis" x="6" y="${y(m) + 4}">${m}</text>`).join("");
  return `<svg class="hl-curve" viewBox="0 0 ${W} ${H}" role="img" aria-label="Stimmung je Tag">${grid}<polyline class="hl-curve__line" points="${pts.map((p) => `${x(p.day)},${y(p.mood)}`).join(" ")}"/>${pts
    .map((p) => `<circle class="hl-curve__dot" cx="${x(p.day)}" cy="${y(p.mood)}" r="3.5"><title>Tag ${p.day}</title></circle>`)
    .join("")}</svg>`;
}

function hlWho5Form(s, day) {
  const L = HL();
  const saved = L.dayEntry(s, day).who5;
  const draft = X.S.hlWho5?.day === day ? X.S.hlWho5.values : null;
  const values = draft ?? saved ?? L.WHO5.items.map(() => -1);
  const pct = L.who5Percent(values.every((v) => v >= 0) ? values : null);
  const hint = L.who5Hint(pct);
  return `<div class="hl-who5"><p class="small"><strong>WHO-5:</strong> ${esc(L.WHO5.stem)}</p>${L.WHO5.items
    .map(
      (item, i) =>
        `<label class="hl-who5__row"><span class="small">${esc(item)}</span><select data-hl-who5="${day}" data-idx="${i}"><option value="" disabled ${values[i] >= 0 ? "" : "selected"}>bitte wählen</option>${L.WHO5.answers
          .map(([label, v]) => `<option value="${v}" ${values[i] === v ? "selected" : ""}>${esc(label)}</option>`)
          .join("")}</select></label>`,
    )
    .join("")}${pct === null ? "" : `<p class="small">Ergebnis: <strong>${pct} von 100</strong>${hint ? ` <span class="hl-who5__hint">${esc(hint)}</span>` : ""}</p>`}</div>`;
}

function hlFinale(s, steps) {
  const r = HL().happyReview(s);
  return `<div class="hl-finale"><p class="prot-tier">Rückblick</p>${list(steps)}<p class="small">WHO-5: Tag 1 <strong>${r.who5First ?? "–"}</strong> → Tag 50 <strong>${r.who5Last ?? "–"}</strong></p>${
    r.favorites.length ? `<p class="prot-tier">Lieblingsgedanken</p><ul class="prot-ul">${r.favorites.map((f) => `<li><b>Tag ${f.day}:</b> ${esc(f.thought)}</li>`).join("")}</ul>` : ""
  }${r.notes.length ? `<p class="prot-tier">Deine Notizen</p><ul class="prot-ul">${r.notes.map((n) => `<li><b>Tag ${n.day} · ${esc(n.question)}</b> ${esc(n.note)}</li>`).join("")}</ul>` : ""}</div>`;
}

function happyHtml(state) {
  const L = HL();
  const t = today();
  const s = state.happyLife;
  if (!s) {
    return `<section class="card hl-card" id="happy-life">
      <div class="wo-head"><h3>50 Tage Happy Life</h3></div>
      <p class="muted small card-info">${esc(L.HAPPY_LIFE.subtitle)}. Sieben Themenwochen nach Charles Pépins „Wie also glücklich sein?“, dazu Stimmung und an Tag 1, 25 und 50 der WHO-5-Fragebogen.</p>
      <ul class="prot-ul small">${L.HAPPY_LIFE.weeks.map((w) => `<li><b>Woche ${w.week}:</b> ${esc(w.title)}</li>`).join("")}<li><b>Tag 50:</b> Abschluss mit Rückblick</li></ul>
      <p class="hl-safety small">${esc(L.SAFETY_TEXT)}</p>
      <div class="btm-start"><label class="small">Start am <input type="date" data-hl="start" value="${t}" max="${t}"></label>
      <button class="btn primary" data-act="hl-start">▶ Protokoll starten</button></div>
      ${hlMag("happy-life-50-tage", "Begleitheft lesen")}</section>`;
  }
  const cur = L.happyCurrentDay(s, t);
  const finished = L.happyFinished(s, t);
  const sel = Math.min(L.HAPPY_DAYS, X.S.hlDay ?? Math.min(cur, L.HAPPY_DAYS));
  const k = L.happyKpis(s, t);
  const d = L.happyDay(sel);
  const e = L.dayEntry(s, sel);
  const week = L.happyWeek(sel);
  const todayDef = L.happyDay(Math.min(cur, L.HAPPY_DAYS));
  const badge = s.pausedAt ? `pausiert seit ${fmtDay(s.pausedAt)}` : finished ? "abgeschlossen" : `läuft seit ${fmtDay(s.start)}`;
  const weeks = [...L.HAPPY_LIFE.weeks.map((w) => ({ label: `Woche ${w.week} · ${w.title}`, days: w.days })), { label: "Abschluss", days: [L.HAPPY_DAYS] }];
  const cal = weeks
    .map(
      (w) =>
        `<p class="hl-cal__label">${esc(w.label)}</p><div class="hl-cal__days">${w.days
          .map((n) => `<button class="hl-cal__day is-${L.happyStatus(s, n, t)}${n === sel ? " is-selected" : ""}" data-act="hl-day" data-arg="${n}" aria-pressed="${n === sel}">${n}</button>`)
          .join("")}</div>`,
    )
    .join("");
  const who5 = L.who5Results(s)
    .map((r) => `<div class="hl-who5bars__col"><span class="hl-who5bars__val">${r.percent ?? "–"}</span><span class="hl-who5bars__bar${r.percent === null ? " is-empty" : ""}"${r.percent === null ? "" : ` style="height:${Math.max(6, Math.round(r.percent * 0.8))}px"`}></span><span class="muted small">Tag ${r.day}</span></div>`)
    .join("");
  const mood = k.mood7 === null ? "–" : num(k.mood7, 1);
  const delta = k.moodDelta === null ? "noch kein Vergleich" : `${k.moodDelta >= 0 ? "▲ +" : "▼ "}${num(k.moodDelta, 1)} ${k.moodDelta >= 0 ? "heller" : "trüber"}`;
  return `<section class="card hl-card" id="happy-life">
    <div class="wo-head"><h3>50 Tage Happy Life</h3></div>
    <div class="btm-actions"><span class="hl-badge">${esc(badge)}</span>${
      finished ? "" : s.pausedAt ? `<button class="btn sm" data-act="hl-resume">▶ Weiter</button>` : `<button class="btn sm" data-act="hl-pause">Pausieren</button>`
    }<button class="btn sm" data-act="hl-end">Beenden</button></div>
    ${s.safetySeen ? "" : `<div class="hl-safety"><p class="small">${esc(L.SAFETY_TEXT)}</p><button class="btn sm" data-act="hl-safety">Verstanden</button></div>`}
    <div class="hl-kpis">
      <div class="hl-kpi"><span class="muted small">Etappe</span><b>${Math.min(k.day, L.HAPPY_DAYS)} / ${L.HAPPY_DAYS}</b></div>
      <div class="hl-kpi"><span class="muted small">Glücksgedanken</span><b>${k.done}</b><span class="muted small">${k.missed ? `${k.missed} nachholbar` : "alles eingesammelt"}</span></div>
      <div class="hl-kpi"><span class="muted small">Leuchtspur</span><b>${k.streak} ${k.streak === 1 ? "Tag" : "Tage"}</b><span class="muted small">längste Spur: ${k.longest}</span></div>
      <div class="hl-kpi"><span class="muted small">Stimmungsbarometer</span><b>${mood}</b><span class="muted small">${esc(delta)}</span></div>
    </div>
    ${!finished && !s.pausedAt && todayDef ? `<p class="small hl-reminder"><b>Nächste Etappe:</b> Happy Life – Tag ${cur}: ${esc(todayDef.question)}</p>` : ""}
    <div class="hl-day">
      <div class="hl-day__tags"><span class="hl-pill hl-pill--day">Tag ${sel}</span><span class="hl-pill">${week ? `Woche ${week.week} · ${esc(week.title)}` : "Abschluss"}</span>${sel < cur && !e.exerciseDone ? `<span class="hl-pill hl-pill--late">nachholen</span>` : ""}</div>
      ${d.sensitive && d.sensitiveNote ? `<p class="hl-sensitive small">${esc(d.sensitiveNote)}</p>` : ""}
      <h4 class="hl-day__q">${esc(d.question)}</h4>
      <p class="muted small">Gedanke ${d.bookChapter} im Buch</p>
      <p class="prot-tier">① Gedanke</p><p class="small">${esc(d.thought)}</p>
      <p class="prot-tier">② Übung</p><label class="prot-check"><input type="checkbox" data-hl-ex="${sel}" ${e.exerciseDone ? "checked" : ""}><span>${esc(d.exercise)}</span></label>
      <p class="prot-tier">③ Abendfrage</p><p class="small hl-evening">${esc(d.eveningQuestion)}</p>
      <textarea class="hl-note" data-hl-note="${sel}" rows="3" maxlength="${L.NOTE_MAX}" placeholder="Deine Notiz …" aria-label="Notiz zu Tag ${sel}">${esc(e.note)}</textarea>
      ${d.who5 ? hlWho5Form(s, sel) : ""}
      ${d.finale ? hlFinale(s, d.finale.steps) : ""}
      <div class="hl-day__foot"><span class="muted small">Stimmung</span><span class="hl-moods">${HL_FACES.map(
        (f, i) => `<button class="hl-mood${e.mood === i + 1 ? " is-active" : ""}" data-act="hl-mood" data-arg="${i + 1}" data-day="${sel}" aria-pressed="${e.mood === i + 1}" aria-label="${esc(L.MOOD_LABELS[i])}">${f}</button>`,
      ).join("")}</span></div>
      <div class="hl-day__foot"><button class="btn sm hl-fav${e.favorite ? " is-active" : ""}" data-act="hl-fav" data-arg="${sel}" aria-pressed="${e.favorite}">${e.favorite ? "★" : "☆"} Lieblingsgedanke</button>${hlMag(d.magazine, "Zum Heft")}</div>
    </div>
    <p class="prot-tier">Alle 50 Tage</p>
    <div class="hl-cal">${cal}</div>
    <p class="small muted hl-legend"><span class="hl-sw is-done"></span> erledigt <span class="hl-sw is-today"></span> heute <span class="hl-sw is-missed"></span> nachholbar</p>
    <p class="prot-tier">Stimmung je Tag</p>${hlCurve(s)}
    <p class="prot-tier">Wohlbefinden WHO-5</p><div class="hl-who5bars">${who5}</div>
    ${finished ? "" : `<label class="small btm-startedit">Startdatum <input type="date" data-hl="restart" value="${s.start}" max="${t}"></label>`}
    ${hlMag("happy-life-50-tage", "Begleitheft")}
  </section>`;
}


// 50 Tage Besser (1.378.0, wie PC 1.0.467 `BesserCard.tsx`, Ansicht A „Der Weg“): Markup aus
// src/domain/besserView.ts (D.besserView, schmal), Logik D.besser. Prime zeigt die Landschaften still, Charged
// bewegt sie immer; der Regler Prime | Charged zeichnet die Seite ohnehin neu.
const BS = () => D.besser;
const besserHtml = (state) =>
  D.besserView.besserHtml(state.besser, { today: today(), sel: X.S.bsDay ?? undefined, part: X.S.bsPart ?? undefined, wide: false, checkDraft: X.S.bsCheck ?? null, mode: appMode() });

// Matcha Ritual (1.365.0, wie PC 1.0.440 `MatchaRitualCard.tsx`, Ansicht wie Happy Life einspaltig): Ritual-Karte
// mit sechs Schritten, Zubereitung, Menge, Uhrzeit, Fokus und Ruhe, Notiz; Koffein auf Wunsch als Einnahme
// (caffeinedata.js, Getränk „matcha“). Kalender je Monat, Verlauf, Kurve. Logik: `src/domain/matchaRitual.ts`.
const MR = () => D.matchaRitual;
const nowClock = () => {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};
const mrFresh = () => ({ date: today(), time: nowClock(), style: "usucha", grams: 2, steps: [], focus: null, calm: null, note: "", editId: null, caf: true });
const mrDraft = () => (X.S.mrDraft ??= mrFresh());

function mrCurve(s) {
  const pts = MR().matchaSeries(s);
  if (pts.length < 2) return `<p class="muted small">Die Kurve erscheint ab zwei Ritualen mit Fokus oder Ruhe.</p>`;
  const W = 340;
  const H = 120;
  const x = (i) => 20 + (i / Math.max(1, pts.length - 1)) * (W - 30);
  const y = (m) => 8 + ((5 - m) / 4) * (H - 20);
  const line = (k) => pts.map((p, i) => (p[k] === null ? null : `${x(i)},${y(p[k])}`)).filter(Boolean).join(" ");
  const grid = [1, 2, 3, 4, 5].map((m) => `<line class="hl-curve__grid" x1="20" x2="${W - 10}" y1="${y(m)}" y2="${y(m)}"/><text class="hl-curve__axis" x="6" y="${y(m) + 4}">${m}</text>`).join("");
  return `<svg class="hl-curve" viewBox="0 0 ${W} ${H}" role="img" aria-label="Fokus und Ruhe">${grid}<polyline class="hl-curve__line" points="${line("focus")}"/><polyline class="hl-curve__line mr-curve--calm" points="${line("calm")}"/></svg>`;
}

const mrScale = (key, value) =>
  `<span class="hl-moods">${[1, 2, 3, 4, 5]
    .map((n) => `<button class="hl-mood${value === n ? " is-active" : ""}" data-act="mr-scale" data-key="${key}" data-arg="${n}" aria-pressed="${value === n}">${n}</button>`)
    .join("")}</span>`;

function matchaHtml(state) {
  const L = MR();
  const t = today();
  const s = state.matchaRitual;
  const d = mrDraft();
  const k = L.matchaKpis(s, t);
  const style = L.styleDef(d.style);
  const mg = L.matchaCaffeine(Number(d.grams) || 0);
  const month = X.S.mrMonth ?? t.slice(0, 7);
  const picked = X.S.mrDay ?? null;
  const weeks = L.matchaMonth(s, month, t);
  const all = L.matchaList(s);
  const shown = picked ? all.filter((e) => e.date === picked) : all.slice(0, 8);
  const [yy, mm] = month.split("-");
  const monthName = new Date(Number(yy), Number(mm) - 1, 1).toLocaleDateString("de-DE", { month: "long", year: "numeric" });
  const err = X.S.mrErrors ?? {};
  const cal = `<div class="hl-cal__days">${["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"].map((w) => `<span class="muted small mr-cal__wd">${w}</span>`).join("")}${weeks
    .flat()
    .map(
      (x) =>
        `<button class="hl-cal__day${x.count ? " is-done" : ""}${x.today ? " is-today" : ""}${picked === x.date ? " is-selected" : ""}${x.inMonth ? "" : " mr-cal__out"}" data-act="mr-day" data-arg="${x.date}" aria-pressed="${picked === x.date}">${Number(x.date.slice(8))}</button>`,
    )
    .join("")}</div>`;
  const rows = shown.length
    ? `<ul class="mr-list">${shown
        .map(
          (e) => `<li class="mr-list__row"><button class="linkbtn mr-list__main" data-act="mr-edit" data-arg="${esc(e.id)}"><b>${fmtDay(e.date)} ${esc(e.time)}</b> · ${esc(L.styleDef(e.style).label)} · ${num(e.grams, 1)} g · ${e.steps.length}/${L.MATCHA_STEPS.length} Schritte${e.focus !== null ? ` · Fokus ${e.focus}` : ""}${e.calm !== null ? ` · Ruhe ${e.calm}` : ""}${e.caffeineId ? ` · ${num(L.matchaCaffeine(e.grams), 0)} mg` : ""}${e.note ? `<span class="muted small mr-list__note">${esc(e.note)}</span>` : ""}</button><button class="btn sm mr-list__del" data-act="mr-del" data-arg="${esc(e.id)}" aria-label="Ritual löschen">🗑</button></li>`,
        )
        .join("")}</ul>`
    : `<p class="muted small">${picked ? "An diesem Tag gab es kein Ritual." : "Noch kein Ritual gespeichert."}</p>`;
  return `<section class="card hl-card mr" id="matcha-ritual">
    <div class="wo-head"><h3>Matcha Ritual</h3></div>
    <p class="muted small card-info">Eine Schale Matcha in sechs Schritten – so oft du willst. Koffein: rund 32 mg je Gramm Pulver.</p>
    <div class="hl-kpis">
      <div class="hl-kpi"><span class="muted small">Rituale</span><b>${k.total}</b><span class="muted small">${k.week} diese Woche</span></div>
      <div class="hl-kpi"><span class="muted small">Serie</span><b>${k.streak} ${k.streak === 1 ? "Tag" : "Tage"}</b><span class="muted small">längste Serie: ${k.longest}</span></div>
      <div class="hl-kpi"><span class="muted small">Fokus · Ruhe</span><b>${k.focus === null ? "–" : num(k.focus, 1)} · ${k.calm === null ? "–" : num(k.calm, 1)}</b><span class="muted small">Ø letzte 10</span></div>
      <div class="hl-kpi"><span class="muted small">Koffein aus Matcha</span><b>${num(k.caffeine7, 0)} mg</b><span class="muted small">letzte 7 Tage</span></div>
    </div>
    <p class="small hl-reminder"><b>Tipp:</b> Matcha am Vormittag oder frühen Nachmittag – spätestens 8 Stunden vor dem Schlafen.</p>
    <div class="hl-day">
      <div class="hl-day__tags"><span class="hl-pill hl-pill--day">${d.editId ? "Ritual ändern" : "Neues Ritual"}</span></div><p class="small muted">${esc(style.label)}: ${esc(style.text)}</p>
      ${L.MATCHA_STEPS.map((st, i) => `<p class="prot-tier">${"①②③④⑤⑥"[i]} ${esc(st.title)}</p><label class="prot-check"><input type="checkbox" data-mr-step="${i}" ${d.steps.includes(i) ? "checked" : ""}><span>${esc(st.text)}</span></label>`).join("")}
      <div class="mr-form">
        <label class="small">Zubereitung<select data-mr="style">${L.MATCHA_STYLES.map((x) => `<option value="${x.id}" ${x.id === d.style ? "selected" : ""}>${esc(x.label)}</option>`).join("")}</select></label>
        <label class="small">Pulver (g)<input type="number" inputmode="decimal" min="0.5" max="20" step="0.5" data-mr="grams" value="${esc(String(d.grams))}">${err.grams ? `<span class="field-error">${esc(err.grams)}</span>` : ""}</label>
        <label class="small">Datum<input type="date" data-mr="date" value="${esc(d.date)}" max="${t}">${err.date ? `<span class="field-error">${esc(err.date)}</span>` : ""}</label>
        <label class="small">Uhrzeit<input type="time" data-mr="time" value="${esc(d.time)}">${err.time ? `<span class="field-error">${esc(err.time)}</span>` : ""}</label>
      </div>
      <div class="hl-day__foot"><span class="muted small">Fokus danach</span>${mrScale("focus", d.focus)}</div>
      <div class="hl-day__foot"><span class="muted small">Ruhe danach</span>${mrScale("calm", d.calm)}</div>
      <textarea class="hl-note" data-mr="note" rows="2" maxlength="${L.MATCHA_NOTE_MAX}" placeholder="Notiz (Geschmack, Sorte, wie es dir ging) …" aria-label="Notiz zum Ritual">${esc(d.note)}</textarea>
      <label class="prot-check small"><input type="checkbox" data-mr="caf" ${d.caf ? "checked" : ""}><span>Koffein mitzählen (${num(mg, 0)} mg unter „Koffein“)</span></label>
      <div class="btm-actions">${d.editId ? `<button class="btn sm" data-act="mr-cancel">Abbrechen</button>` : ""}<button class="btn primary" data-act="mr-save">${d.editId ? "Änderung speichern" : "Ritual speichern"}</button></div>
    </div>
    <div class="mr-calhead"><button class="btn sm" data-act="mr-month" data-arg="-1" aria-label="Voriger Monat">‹</button><p class="prot-tier">${esc(monthName)}</p><button class="btn sm" data-act="mr-month" data-arg="1" aria-label="Nächster Monat" ${month >= t.slice(0, 7) ? "disabled" : ""}>›</button></div>
    <div class="hl-cal">${cal}</div>
    <p class="small muted hl-legend"><span class="hl-sw is-done"></span> Ritual <span class="hl-sw is-today"></span> heute</p>
    <p class="prot-tier">${picked ? `Rituale am ${fmtDay(picked)}` : "Letzte Rituale"}</p>${rows}
    <p class="prot-tier">Fokus und Ruhe</p>${mrCurve(s)}
    <p class="muted small"><span class="mr-key"></span> Fokus <span class="mr-key mr-key--calm"></span> Ruhe · Skala 1–5</p>
    ${hlMag(L.MATCHA_MAGAZINE, "Zum Heft")}
  </section>`;
}

async function mrSave() {
  const L = MR();
  const S = X.S;
  const d = mrDraft();
  const input = { date: d.date, time: d.time, style: d.style, grams: Number(String(d.grams).replace(",", ".")), steps: d.steps, focus: d.focus, calm: d.calm, note: d.note };
  const errors = L.checkMatcha(input, today());
  S.mrErrors = errors;
  if (Object.keys(errors).length) return X.rerender();
  const state = readState();
  const id = d.editId ?? X.uuid();
  const old = d.editId ? state.matchaRitual?.sessions[d.editId] : null;
  let cafId = old?.caffeineId ?? null;
  try {
    const cin = { date: input.date, time: input.time, drinkId: L.MATCHA_DRINK_ID, label: L.matchaLabel(input.style, input.grams), ml: null, mg: L.matchaCaffeine(input.grams) };
    if (d.caf) {
      if (cafId && old && old.date === input.date) CF.updateIntake(S.catalog, S.caffeine, cafId, cin, new Date());
      else {
        if (cafId) CF.deleteIntake(S.catalog, S.caffeine, cafId, new Date());
        cafId = CF.addIntake(S.catalog, S.caffeine, cin, { uuid: X.uuid, now: new Date() });
      }
    } else if (cafId) {
      CF.deleteIntake(S.catalog, S.caffeine, cafId, new Date());
      cafId = null;
    }
    await X.store.set("caffeine", S.caffeine);
  } catch (e) {
    X.toast(e.message, true);
    return;
  }
  S.mrDraft = mrFresh();
  S.mrErrors = {};
  await writeState({ ...state, matchaRitual: L.saveMatchaSession(state.matchaRitual, id, input, cafId) });
  X.toast(`Ritual gespeichert${cafId ? ` · ${num(L.matchaCaffeine(input.grams), 0)} mg Koffein` : ""}.`);
}

function detailHtml(p, state) {
  const L = P();
  const done = new Set(state.done[p.id] ?? []);
  const pr = L.startProgress(p, state);
  return `<section class="card prot">
      <div class="wo-head"><h3>${esc(p.book)}</h3></div>
      <p class="muted small">${esc(p.author)}</p>
      <p class="prot__tagline">${esc(p.tagline)}</p>
      <div class="prot__figure"><b>${esc(p.keyFigure.value)}</b><span class="small">${esc(p.keyFigure.text)}</span></div>
      <ul class="prot__pillars">${p.pillars.map((x) => `<li><b>${esc(x.title)}</b><span class="small">${esc(x.text)}</span></li>`).join("")}</ul>
      <p class="muted small card-info">Quelle: ${esc(p.source)}. Grundlage: ${esc(p.basis)}. Keine individuelle Therapieempfehlung.</p>
    </section>
    <details class="card ov-card prot-more" open><summary class="wo-head ov-card__head"><h3>Tagesablauf</h3></summary>
      <table class="data-table prot-day"><tbody>${p.day.map((d) => `<tr><th scope="row">${esc(d.time)}</th><td>${esc(d.text)}</td></tr>`).join("")}</tbody></table>
      <p class="muted small card__note">Beispiel für Aufstehen um 7 und Schlafen um 23 Uhr – bei anderem Rhythmus verschieben.</p>
    </details>
    <details class="card ov-card prot-more" open><summary class="wo-head ov-card__head"><h3>Leitwerte</h3></summary>
      <ul class="prot-rules">${p.rules.map((r) => `<li><b class="prot-rules__v">${esc(r.value)}</b><span><b>${esc(r.label)}</b> – ${esc(r.text)}</span></li>`).join("")}</ul>
    </details>
    ${p.sections.map((s) => `<details class="card ov-card prot-more"><summary class="wo-head ov-card__head"><h3>${esc(s.title)}</h3></summary>${dl(s.items)}</details>`).join("")}
    <details class="card ov-card prot-more"><summary class="wo-head ov-card__head"><h3>Fundament, Ergänzung, Optional</h3></summary>
      <p class="prot-tier">A · Fundament</p>${list(p.tiers.foundation)}
      <p class="prot-tier">B · Ergänzung</p>${list(p.tiers.addOn)}
      <p class="prot-tier">C · Optional</p>${list(p.tiers.optional)}
    </details>
    <section class="card prot-start">
      <div class="wo-head"><h3>Dein 7-Wochen-Start</h3><span class="muted small">${pr.done} von ${pr.total}</span></div>
      ${p.start
        .map(
          (s) => `<p class="prot-tier">${esc(s.title)}</p>${s.items
            .map(
              (i) => `<label class="prot-check"><input type="checkbox" data-prot-check="${esc(p.id)}" value="${esc(i.id)}" ${done.has(i.id) ? "checked" : ""}><span>${esc(i.text)}</span></label>`,
            )
            .join("")}`,
        )
        .join("")}
      <p class="muted small card-info">Abgehakte Punkte gehen mit „An den PC senden“ an den PC. Immer nur eine Sache neu beginnen.</p>
    </section>
    <section class="card">
      <div class="wo-head"><h3>Einordnung und Laborwerte</h3></div>
      <p class="small">${esc(p.assessment)}</p>
      <p class="small prot-caution">${esc(p.caution)}</p>
      <p class="small"><b>Laborwerte:</b> ${esc(p.labs.join(", "))}.</p>
      <button class="btn block" data-act="lng-labs">Zu den Laborwerten</button>
      <p class="muted small">${esc(p.tracking)}</p>
    </section>
    ${p.id === "greger" ? dozenHtml(state) : ""}`;
}

/** Inhalt des Reiters „Protocols“. */
export function protocolsTabHtml() {
  const L = P();
  const state = readState();
  const active = L.PROTOCOLS.find((p) => p.id === state.active) ?? L.PROTOCOLS[0];
  // Zusatz-Kacheln (1.354.0, wie PC 1.0.416): Challenge und Happy Life öffnen sich erst nach Klick
  const extra = L.EXTRA_TILES.includes(state.active) ? state.active : null;
  const t = today();
  const extraTiles = [
    ["btm-challenge", "21 Tage Challenge", "Built to Move – 10–20 min am Tag", state.challenge ? `Tag ${Math.min(C().CHALLENGE_DAYS, C().currentDay(state.challenge, t))}/${C().CHALLENGE_DAYS}` : ""],
    ["happy-life-50", "50 Tage Happy Life", "Wie also glücklich sein? (Pépin)", state.happyLife ? `Etappe ${Math.min(HL().HAPPY_DAYS, HL().happyCurrentDay(state.happyLife, t))}/${HL().HAPPY_DAYS}` : ""],
    ["besser-50", "50 Tage Besser", "Jeden Tag fünf Minuten – eine Reise in 50 Etappen", state.besser ? `Etappe ${Math.min(BS().BESSER_DAYS, BS().besserCurrentDay(state.besser, t))}/${BS().BESSER_DAYS}` : ""],
    ["matcha-ritual", "Matcha Ritual", "Eine Schale in sechs Schritten", (() => {
      const n = MR().matchaKpis(state.matchaRitual, t).total;
      return n ? `${n} Ritual${n === 1 ? "" : "e"}` : "";
    })()],
  ]
    .map(
      ([id, name, book, pr]) =>
        `<button role="tab" aria-selected="${extra === id}" class="prot-pick__btn ${extra === id ? "is-active" : ""}" data-act="prot-pick" data-arg="${id}"><b>${esc(name)}</b><span class="small">${esc(book)}</span>${pr ? `<span class="muted small">✓ ${esc(pr)}</span>` : ""}</button>`,
    )
    .join("");
  return `<section class="card">
      <div class="wo-head"><h3>Longevity-Protokolle</h3></div>
      <p class="muted small card-info">Bekannte Protokolle für ein langes, gesundes Leben – in eigenen Worten zusammengefasst, mit Quelle und ehrlicher Einordnung nach Studienlage am Menschen. Wähle eins, hake deinen Start ab und miss mit Jumyō Stark Prinzip, was es bei dir bewirkt.</p>
      <div class="prot-pick" role="tablist" aria-label="Protokoll wählen">${L.PROTOCOLS.map((p) => {
        const pr = L.startProgress(p, state);
        const on = !extra && p.id === active.id;
        return `<button role="tab" aria-selected="${on}" class="prot-pick__btn ${on ? "is-active" : ""}" data-act="prot-pick" data-arg="${esc(p.id)}"><b>${esc(p.name)}</b><span class="small">${esc(p.book)}</span>${pr.done ? `<span class="muted small">✓ ${pr.done}/${pr.total}</span>` : ""}</button>`;
      }).join("")}${extraTiles}</div>
    </section>
    ${extra === "besser-50" ? "" : D.protokollHero.protokollHeroHtml(extra ?? active.id, state, { today: today(), wide: false, mode: appMode(), fotoBase: "protokoll/" })}
    ${extra === "btm-challenge" ? challengeHtml(state) : extra === "happy-life-50" ? happyHtml(state) : extra === "besser-50" ? besserHtml(state) : extra === "matcha-ritual" ? matchaHtml(state) : detailHtml(active, state)}
    <details class="card ov-card prot-more"><summary class="wo-head ov-card__head"><h3>Gemeinsamer Nenner</h3></summary>${list(L.COMMON_GROUND)}</details>
    <details class="card ov-card prot-more"><summary class="wo-head ov-card__head"><h3>Wo sich die Protokolle widersprechen</h3></summary>
      ${L.DISAGREEMENTS.map((d) => `<p class="prot-tier">${esc(d.topic)}</p><dl class="prot-dl">${L.PROTOCOLS.map((p) => `<div><dt>${esc(p.name)}</dt><dd>${esc(d.views[p.id] ?? "–")}</dd></div>`).join("")}</dl>`).join("")}
      <p class="muted small card__note">Einordnung beim Protein: ohne Trainingsziel reichen 0,8 g/kg; wer Muskeln aufbaut oder über 65 ist, liegt mit 1,2–1,6 g/kg auf der sicheren Seite.</p>
    </details>
    <details class="card ov-card prot-more"><summary class="wo-head ov-card__head"><h3>${esc(L.GENETICS_BASICS.title)}</h3></summary>${dl(L.GENETICS_BASICS.items)}<p class="muted small">Quelle: ${esc(L.GENETICS_BASICS.source)}.</p></details>`;
}

const setChallenge = (c) => writeState({ ...readState(), challenge: c });
const setHappy = (h) => writeState({ ...readState(), happyLife: h });
const setBesser = (b) => writeState({ ...readState(), besser: b });
const bsPatch = (day, patch) => {
  const s = readState().besser;
  if (s) void setBesser(BS().updateBesserDay(s, day, patch));
};
const hlPatch = (day, patch) => {
  const s = readState().happyLife;
  if (s) void setHappy(HL().updateHappyDay(s, day, patch));
};

/**
 * Overview → „Meine Protokolle“ (1.377.5, wie PC 1.0.466): laufende Protokolle mit Fortschritt; Antippen
 * öffnet das Protokoll. Leer, solange keins läuft.
 */
export function runningProtocolsBody() {
  const list = D.protocolOverview.runningProtocols(readState(), today());
  if (!list.length) return "";
  return `<ul class="proto-ov">${list
    .map(
      (p) => `<li><button type="button" class="proto-ov__item" data-act="prot-open" data-arg="${esc(p.id)}"><span class="proto-ov__name">${esc(p.name)}${p.paused ? '<span class="proto-ov__paused">angehalten</span>' : ""}</span><span class="proto-ov__progress">${esc(p.progress)}</span>${
        p.pct !== null ? `<span class="proto-ov__bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${p.pct}" aria-label="${esc(`${p.name}: ${p.progress}`)}"><span style="width:${p.pct}%"></span></span>` : ""
      }<span class="proto-ov__go" aria-hidden="true">›</span></button></li>`,
    )
    .join("")}</ul>`;
}

export const protocolsActions = {
  // aus der Overview: Protokoll öffnen
  "prot-open": (el) => {
    const id = el.dataset.arg;
    if (readState().active !== id) void writeState({ ...readState(), active: id });
    X.S.bodyTab = "protocols";
    X.S.pageView = D.pageView.viewOfTab("body", "protocols");
    X.go("body");
    const anchor = { "btm-challenge": "btm-challenge", "happy-life-50": "happy-life", "besser-50": "besser", "matcha-ritual": "matcha-ritual" }[id];
    setTimeout(() => (anchor ? document.getElementById(anchor) : document.querySelector(".prot-pick"))?.scrollIntoView({ block: "start" }), 80);
  },
  "btm-start": () => {
    const v = document.querySelector('[data-btm="start"]')?.value || today();
    void setChallenge(C().startChallenge(v > today() ? today() : v));
  },
  "btm-day": (el) => {
    X.S.btmDay = Number(el.dataset.arg);
    X.S.btmMob = null;
    X.rerender();
  },
  "btm-pause": () => {
    const s = readState().challenge;
    if (s) void setChallenge(C().pauseChallenge(s, today()));
  },
  "btm-resume": () => {
    const s = readState().challenge;
    if (s) void setChallenge(C().resumeChallenge(s, today()));
  },
  "btm-end": (el) => {
    if (!X.confirmTwice(el, "Wirklich beenden?")) return;
    X.S.btmDay = null;
    void setChallenge(null);
  },
  // Übung in der Übungsdatenbank suchen
  // Mobilisation bzw. Übung direkt öffnen (1.344.0): Übungsdatenbank aufklappen, genau diese Übung
  // zeigen; „Zurück zur Challenge“ steht dann über der Karte
  "btm-ex": (el) => {
    X.S.trainTab = "exercises";
    X.S.trainExQuery = el.dataset.arg;
    X.S.trainExDisc = "";
    X.S.btmReturn = { day: X.S.btmDay ?? null };
    openCard("db-exercises");
    X.go("training");
    setTimeout(() => document.getElementById("exercises-title")?.scrollIntoView({ block: "start" }), 80);
  },
  // Link aus einer Zeile (Test eintragen, Schritte, Ernährung, Schlaf)
  "btm-link": (el) => {
    X.S.btmReturn = { day: X.S.btmDay ?? null };
    const { arg, tab } = el.dataset;
    if (arg === "body" && tab?.startsWith("entry")) return bodyOpenEntry(tab.split(":")[1] ?? null);
    if (arg === "training" && tab) X.S.trainTab = tab;
    // NEAT-Tätigkeit vorausfüllen (1.346.0, z. B. Bodensitzen)
    if (el.dataset.activity) {
      const date = today();
      X.S.trainNeatDate = null;
      const items = neatActDrafts(date).map((a) => ({ ...a }));
      const listed = neatActListed(date);
      items[listed] = D.neatActivities.withActivityLabel(items[listed] ?? D.neatActivities.emptyActivityDraft(), el.dataset.activity);
      X.S.trainNeatActs = { date, items, listed };
      setTimeout(() => document.getElementById("neat-acts")?.scrollIntoView({ block: "start" }), 120);
    }
    X.S.pageView = "entry";
    const sec = SECTIONS.find((x) => x.id === arg);
    return X.go(sec?.view ?? "home");
  },
  // „Als Einheit starten“ (1.350.0, wie PC 1.0.412): Mobilisationen des Tages als laufende Einheit
  "btm-unit": (el) => {
    const L = C();
    const day = Number(el.dataset.arg);
    const d = L.challengeDay(day);
    if (!d) return;
    const exercises = Core.allExercises(X.S.catalog, X.S.localExercises);
    const H = D.btmChallengeHabits;
    const { ids, missing } = H.challengeUnitExercises(d.mobilisations, exercises, D.normalizeSearch);
    if (!ids.length) {
      X.S.btmUnitError = "Keine Mobilisation dieses Tages ist in der Übungsdatenbank. Bitte unter Training → Datenbank ergänzen.";
      return X.rerender();
    }
    X.S.btmUnitError = null;
    if (missing.length) X.toast(`Nicht in der Übungsdatenbank: ${missing.join(", ")}`);
    const title = H.challengeUnitTitle(day);
    void X.startWorkout(title, { row: { id: null, name: title }, exercises: ids.map((exerciseId) => ({ exerciseId })) });
  },
  "btm-mob": (el) => {
    X.S.btmMob = X.S.btmMob === el.dataset.arg ? null : el.dataset.arg;
    X.rerender();
  },
  "btm-back": () => {
    const r = X.S.btmReturn;
    X.S.btmReturn = null;
    X.S.btmDay = r?.day ?? X.S.btmDay;
    X.S.bodyTab = "protocols";
    X.S.pageView = D.pageView.viewOfTab("body", "protocols");
    X.go("body");
    setTimeout(() => document.getElementById("btm-challenge")?.scrollIntoView({ block: "start" }), 80);
  },
  // Aus den To-dos: Tageskachel öffnen
  "btm-go": (el) => {
    X.S.btmDay = Number(el.dataset.arg);
    if (readState().active !== "btm-challenge") void writeState({ ...readState(), active: "btm-challenge" });
    X.S.bodyTab = "protocols";
    X.S.pageView = D.pageView.viewOfTab("body", "protocols");
    X.go("body");
    setTimeout(() => document.getElementById("btm-challenge")?.scrollIntoView({ block: "start" }), 80);
  },
  "hl-go": (el) => {
    X.S.hlDay = Number(el.dataset.arg);
    X.S.hlWho5 = null;
    if (readState().active !== "happy-life-50") void writeState({ ...readState(), active: "happy-life-50" });
    X.S.bodyTab = "protocols";
    X.S.pageView = D.pageView.viewOfTab("body", "protocols");
    X.go("body");
    setTimeout(() => document.getElementById("happy-life")?.scrollIntoView({ block: "start" }), 80);
  },
  "hl-start": () => {
    const v = document.querySelector('[data-hl="start"]')?.value || today();
    X.S.hlDay = null;
    void setHappy(HL().startHappy(v > today() ? today() : v));
  },
  "hl-day": (el) => {
    X.S.hlDay = Number(el.dataset.arg);
    X.S.hlWho5 = null;
    X.rerender();
  },
  "hl-pause": () => {
    const s = readState().happyLife;
    if (s) void setHappy(HL().pauseHappy(s, today()));
  },
  "hl-resume": () => {
    const s = readState().happyLife;
    if (s) void setHappy(HL().resumeHappy(s, today()));
  },
  "hl-end": (el) => {
    if (!X.confirmTwice(el, "Wirklich beenden?")) return;
    X.S.hlDay = null;
    void setHappy(null);
  },
  "hl-safety": () => {
    const s = readState().happyLife;
    if (s) void setHappy({ ...s, safetySeen: true });
  },
  "hl-mood": (el) => {
    const day = Number(el.dataset.day);
    const s = readState().happyLife;
    if (!s) return;
    const m = Number(el.dataset.arg);
    hlPatch(day, { mood: HL().dayEntry(s, day).mood === m ? null : m });
  },
  "hl-fav": (el) => {
    const day = Number(el.dataset.arg);
    const s = readState().happyLife;
    if (s) hlPatch(day, { favorite: !HL().dayEntry(s, day).favorite });
  },
  // 50 Tage Besser (1.378.0)
  "bs-go": (el) => {
    X.S.bsDay = Number(el.dataset.arg);
    X.S.bsPart = null;
    X.S.bsCheck = null;
    if (readState().active !== "besser-50") void writeState({ ...readState(), active: "besser-50" });
    X.S.bodyTab = "protocols";
    X.S.pageView = D.pageView.viewOfTab("body", "protocols");
    X.go("body");
    setTimeout(() => document.getElementById("besser")?.scrollIntoView({ block: "start" }), 80);
  },
  "bs-start": () => {
    const v = document.querySelector('[data-bs="start"]')?.value || today();
    X.S.bsDay = null;
    X.S.bsPart = null;
    void setBesser(BS().startBesser(v > today() ? today() : v));
  },
  "bs-day": (el) => {
    X.S.bsDay = Number(el.dataset.arg);
    X.S.bsPart = null;
    X.S.bsCheck = null;
    X.rerender();
  },
  "bs-part": (el) => {
    X.S.bsPart = Number(el.dataset.arg);
    X.rerender();
  },
  "bs-pause": () => {
    const s = readState().besser;
    if (s) void setBesser(BS().pauseBesser(s, today()));
  },
  "bs-resume": () => {
    const s = readState().besser;
    if (s) void setBesser(BS().resumeBesser(s, today()));
  },
  "bs-end": (el) => {
    if (!X.confirmTwice(el, "Wirklich beenden?")) return;
    X.S.bsDay = null;
    X.S.bsPart = null;
    void setBesser(null);
  },
  "bs-safety": () => {
    const s = readState().besser;
    if (s) void setBesser({ ...s, safetySeen: true });
  },
  "bs-mood": (el) => {
    const day = Number(el.dataset.day);
    const s = readState().besser;
    if (!s) return;
    const m = Number(el.dataset.arg);
    bsPatch(day, { mood: BS().dayEntry(s, day).mood === m ? null : m });
  },
  "bs-fav": (el) => {
    const day = Number(el.dataset.arg);
    const s = readState().besser;
    if (s) bsPatch(day, { favorite: !BS().dayEntry(s, day).favorite });
  },
  "mr-scale": (el) => {
    const d = mrDraft();
    const n = Number(el.dataset.arg);
    d[el.dataset.key] = d[el.dataset.key] === n ? null : n;
    X.rerender();
  },
  "mr-save": () => void mrSave(),
  "mr-cancel": () => {
    X.S.mrDraft = mrFresh();
    X.S.mrErrors = {};
    X.rerender();
  },
  "mr-edit": (el) => {
    const e = readState().matchaRitual?.sessions[el.dataset.arg];
    if (!e) return;
    X.S.mrDraft = { ...e, steps: [...e.steps], editId: el.dataset.arg, caf: e.caffeineId !== null };
    X.S.mrErrors = {};
    X.rerender();
    setTimeout(() => document.getElementById("matcha-ritual")?.scrollIntoView({ block: "start" }), 50);
  },
  "mr-del": async (el) => {
    if (!X.confirmTwice(el, "Löschen?")) return;
    const state = readState();
    const id = el.dataset.arg;
    const caf = state.matchaRitual?.sessions[id]?.caffeineId;
    if (caf) {
      try {
        CF.deleteIntake(X.S.catalog, X.S.caffeine, caf, new Date());
        await X.store.set("caffeine", X.S.caffeine);
      } catch (e) {
        X.toast(e.message, true);
      }
    }
    if (X.S.mrDraft?.editId === id) X.S.mrDraft = mrFresh();
    await writeState({ ...state, matchaRitual: MR().deleteMatchaSession(state.matchaRitual, id) });
  },
  "mr-month": (el) => {
    X.S.mrMonth = MR().shiftMonth(X.S.mrMonth ?? today().slice(0, 7), Number(el.dataset.arg));
    X.S.mrDay = null;
    X.rerender();
  },
  "mr-day": (el) => {
    X.S.mrDay = X.S.mrDay === el.dataset.arg ? null : el.dataset.arg;
    X.rerender();
  },
  "prot-pick": (el) => {
    const s = readState();
    void writeState({ ...s, active: el.dataset.arg });
    window.scrollTo(0, 0);
  },
  "prot-dozen": (el) => {
    const s = readState();
    const day = today();
    const n = (s.dozen[day]?.[el.dataset.arg] ?? 0) + Number(el.dataset.delta);
    void writeState(P().setDozen(s, day, el.dataset.arg, n));
  },
};

/** Regler des Standort-Checks (50 Tage Besser): Zahl daneben sofort zeigen, gespeichert wird beim Loslassen. */
export function protocolsInput(el) {
  if (el.dataset?.bsCheck === undefined) return false;
  const out = el.parentElement?.querySelector("b");
  if (out) out.textContent = el.value;
  el.classList.remove("is-unset");
  return true;
}

/** Häkchen im 7-Wochen-Start. true = behandelt. */
export function protocolsChange(el) {
  const ds = el.dataset ?? {};
  if (ds.mrStep !== undefined) {
    const d = mrDraft();
    const i = Number(ds.mrStep);
    d.steps = el.checked ? [...new Set([...d.steps, i])] : d.steps.filter((n) => n !== i);
    return true;
  }
  if (ds.mr) {
    const d = mrDraft();
    if (ds.mr === "caf") d.caf = el.checked;
    else if (ds.mr === "style") {
      d.style = el.value;
      d.grams = MR().styleDef(el.value).grams;
      X.rerender();
    } else if (ds.mr === "grams") {
      d.grams = el.value;
    } else d[ds.mr] = el.value;
    return true;
  }
  if (ds.bsEx) {
    bsPatch(Number(ds.bsEx), { exerciseDone: el.checked });
    return true;
  }
  if (ds.bsNote) {
    bsPatch(Number(ds.bsNote), { note: el.value });
    return true;
  }
  if (ds.bsCheck) {
    const day = Number(ds.bsCheck);
    const s = readState().besser;
    if (!s) return true;
    const base = X.S.bsCheck?.day === day ? X.S.bsCheck.values : (BS().dayEntry(s, day).check ?? BS().CHECK.items.map(() => -1));
    const values = base.map((v, i) => (i === Number(ds.idx) ? Number(el.value) : v));
    if (values.every((v) => v >= 0)) {
      X.S.bsCheck = null;
      bsPatch(day, { check: values });
    } else {
      X.S.bsCheck = { day, values };
      X.rerender();
    }
    return true;
  }
  if (ds.bs === "restart") {
    const s = readState().besser;
    if (s && el.value) void setBesser(BS().setBesserStart(s, el.value > today() ? today() : el.value));
    return true;
  }
  if (ds.hlEx) {
    hlPatch(Number(ds.hlEx), { exerciseDone: el.checked });
    return true;
  }
  if (ds.hlNote) {
    hlPatch(Number(ds.hlNote), { note: el.value });
    return true;
  }
  if (ds.hlWho5) {
    const day = Number(ds.hlWho5);
    const s = readState().happyLife;
    if (!s) return true;
    const base = X.S.hlWho5?.day === day ? X.S.hlWho5.values : (HL().dayEntry(s, day).who5 ?? HL().WHO5.items.map(() => -1));
    const values = base.map((v, i) => (i === Number(ds.idx) ? Number(el.value) : v));
    if (values.every((v) => v >= 0)) {
      X.S.hlWho5 = null;
      hlPatch(day, { who5: values });
    } else X.S.hlWho5 = { day, values };
    return true;
  }
  if (ds.hl === "restart") {
    const s = readState().happyLife;
    if (s && el.value) void setHappy(HL().setHappyStart(s, el.value > today() ? today() : el.value));
    return true;
  }
  const day = el.dataset?.btmCheck;
  if (day) {
    const s = readState().challenge;
    if (s) void setChallenge(C().toggleDayItem(s, Number(day), Number(el.value)));
    return true;
  }
  if (el.dataset?.btm === "restart") {
    const s = readState().challenge;
    if (s && el.value) void setChallenge(C().setChallengeStart(s, el.value > today() ? today() : el.value));
    return true;
  }
  const pid = el.dataset?.protCheck;
  if (!pid) return false;
  const s = readState();
  void writeState(P().toggleStartItem(s, pid, el.value));
  return true;
}
