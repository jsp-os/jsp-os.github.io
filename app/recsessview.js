// Jumyō Stark Prinzip Mobil – Recovery → Anwendungen (1.276.0, wie PC 1.0.340, Vorschlag A vom 10.12.2026).
// „Diese Woche“ oben kompakt (Ring Saunabesuche, Sauna/Kälte/Natur), darunter „Anwendung erfassen“ (Kategorien,
// Art, Datum, von/bis, Felder je Art, Gefühl, Gym, Notiz, Favoriten), der Hinweis „Kälte direkt nach dem
// Krafttraining“ und die Einträge (antippen = bearbeiten). Logik in pcdomain.js (`recoverySessions`), gespeichert
// in `logs.sessions` (geht mit „An den PC senden“ als `recovery_session` an den PC, Schema 110).
// 1.293.0 (wie PC 1.0.352): Wochenziel einstellbar, Alkohol-Hinweis, Schweiß/Salz, Muskelkater des Tages,
// Gym-Filter und „Nächte danach“ (HRV, Ruhepuls, Schlaf mit und ohne Anwendung).

import * as D from "./pcdomain.js";
import * as L from "./logsdata.js";
import * as GD from "./gymsdata.js";
import * as PS from "./pcsettings.js";
import { buildDb, today } from "./diary.js";
import { workoutKind } from "./plancalendar.js";
import * as O from "./pcoverview.js";
import * as P from "./pcdb.js";
import { cardioSessionsFull } from "./trainingstats.js";
import { autoAttrs, autoSaveHtml } from "./autosave.js";

const RS = () => D.recoverySessions;
let X = null;
/** Verbindung zur App (wie `initLogs`): `X = { S, esc, header, toast, store, uuid, rerender, go, confirmTwice }` */
export function initRecSessions(x) {
  X = x;
}

const esc = (v) => String(v ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const fmtDay = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString("de-DE", { weekday: "short", day: "2-digit", month: "2-digit" });

function draft() {
  const S = X.S;
  if (!S.rsDraft) S.rsDraft = RS().emptyDraft(today());
  return S.rsDraft;
}

function sessionsOf(db) {
  return (db.sessions ?? []).map((r) => RS().sessionFromRow(r));
}

function favorites(db) {
  return RS().parseFavorites(db.settings?.get?.(RS().FAVORITES_SETTING) ?? null);
}

/** Gyms vom PC und vom Handy (ohne das virtuelle Referenz-Gym) */
function gyms() {
  const S = X.S;
  const pcIds = new Set((S.catalog?.pc?.gym ?? []).map((g) => g.id));
  const own = new Set(Object.keys(S.gyms?.gyms ?? {}));
  return GD.gymList(S.catalog, S.gyms).filter((g) => pcIds.has(g.id) || own.has(g.id));
}

function strengthRefs(db) {
  return (db.workouts ?? [])
    .filter((w) => w.status !== "active" && workoutKind(db, w) === "strength")
    .map((w) => ({ date: w.date, startTime: w.start_time ?? null, durationMin: w.duration_min ?? null, title: w.title ?? "Training" }));
}

const field = (id, label, value, attrs = "", err = "") =>
  `<div class="field"><label for="${id}">${esc(label)}</label><input id="${id}" ${attrs} value="${esc(value)}">${err ? `<p class="err small">${esc(err)}</p>` : ""}</div>`;

/** Wochenziel Saunabesuche (synchronisiert mit dem PC, `ui.recovery_sauna_goal`) */
function saunaGoal(db) {
  return RS().parseSaunaGoal(db.settings?.get?.(RS().SAUNA_GOAL_SETTING) ?? null);
}

function alcoholRefs(db) {
  return (db.alcohol ?? []).map((a) => ({ date: a.date, time: a.time ?? null, grams: Number(a.grams) || 0 }));
}

/** Morgenwerte je Tag: HRV und Ruhepuls (Körperwerte), Schlaf der Nacht davor (Datum = Aufwachtag) */
function morningsOf(db, from, to) {
  const m = new Map();
  const at = (date) => {
    if (!m.has(date)) m.set(date, { date, hrv: null, rhr: null, sleepMin: null });
    return m.get(date);
  };
  for (const v of O.measurementsBetween(db, O.HRV_METRIC_ID, from, to)) at(v.date).hrv = v.value;
  for (const v of O.measurementsBetween(db, O.RESTING_HR_METRIC_ID, from, to)) at(v.date).rhr = v.value;
  for (const r of db.sleep ?? []) {
    if (r.date < from || r.date > to) continue;
    const n = O.sleepLog(r);
    at(n.date).sleepMin = n.sleepMin > 0 ? n.sleepMin : null;
  }
  return [...m.values()];
}

function compareHtml(db, sessions) {
  const t = today();
  const mornings = morningsOf(db, P.addDays(t, -RS().COMPARE_DAYS - 1), t);
  const groups = RS().COMPARE_GROUPS.map((g) => RS().nightComparison(sessions, mornings, t, g));
  const cls = (r) => (r.better === true ? "rs-diff is-better" : r.better === false ? "rs-diff is-worse" : "rs-diff");
  return `<section class="card card--recovery rs-compare">
    <div class="wo-head"><h3>Nächte danach</h3></div>
    ${groups
      .map(
        (c) => `<h4 class="rs-compare__h">Nach ${esc(c.label)} <span class="muted small">(${c.days} ${c.days === 1 ? "Tag" : "Tage"} in ${RS().COMPARE_DAYS / 7} Wochen)</span></h4>
      <table class="rs-compare__table small"><thead><tr><th></th><th>mit</th><th>ohne</th><th>Δ</th></tr></thead><tbody>${c.rows
        .map((r) => `<tr><td>${esc(r.label)}</td><td>${r.with !== null ? `${r.with} ${esc(r.unit)}` : "–"}</td><td>${r.without !== null ? `${r.without} ${esc(r.unit)}` : "–"}</td><td class="${cls(r)}">${esc(r.diff === null ? "zu wenige" : RS().compareDiffText(r))}</td></tr>`)
        .join("")}</tbody></table>`,
      )
      .join("")}
    <p class="muted small card__note">${esc(RS().COMPARE_INFO)}</p>
  </section>`;
}

function weekHtml(sessions, fromTraining = [], goal = 3) {
  const w = RS().weekSummary(sessions, today(), goal);
  const sweat = RS().sweatOnDay(sessions, today());
  const mobRec = Math.round(sessions.filter((s) => s.kind === RS().MOBILITY_KIND && s.date >= w.from && s.date <= w.to).reduce((a, s) => a + s.durationSeconds / 60, 0));
  const mobTr = fromTraining.filter((t) => t.date >= w.from && t.date <= w.to).reduce((a, t) => a + t.minutes, 0);
  const pct = Math.min(1, w.saunaVisits / w.saunaGoal);
  const C = 2 * Math.PI * 30;
  return `<section class="card card--recovery rs-week">
    <div class="wo-head"><h3>Diese Woche</h3></div>
    <div class="rs-week__top">
      <div class="rs-ring-wrap"><svg class="rs-ring" viewBox="0 0 76 76" role="img" aria-label="${w.saunaVisits} von ${w.saunaGoal} Saunabesuchen"><circle cx="38" cy="38" r="30" class="rs-ring__bg"/>${pct > 0 ? `<circle cx="38" cy="38" r="30" class="rs-ring__fg" stroke-dasharray="${(C * pct).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 38 38)"/>` : ""}<text x="38" y="39" class="rs-ring__value">${w.saunaVisits}/${w.saunaGoal}</text><text x="38" y="52" class="rs-ring__label">Sauna</text></svg>
      <label class="rs-goal small">Ziel <select data-rs="sauna-goal" aria-label="Saunabesuche je Woche">${RS().SAUNA_GOAL_OPTIONS.map((n) => `<option value="${n}"${n === w.saunaGoal ? " selected" : ""}>${n}</option>`).join("")}</select></label></div>
      <p class="rs-kpis small"><b>${w.heatMin} min</b> Sauna<br><b>${RS().formatMinSec(w.coldSec)}</b> Kälte<br><b>${w.breathMin} min</b> Atmung<br><b>${w.natureMin} / ${w.natureGoal} min</b> Natur<br><b>${mobRec + mobTr} min</b> Mobility${mobTr > 0 ? ` <span class="muted">(${mobTr} aus Training)</span>` : ""}</p>
    </div>
    <div class="rs-bars" role="img" aria-label="Minuten je Tag nach Kategorie">${w.days
      .map((d, i) => {
        const segs = Object.entries(d.minutes)
          .filter(([, m]) => m > 0)
          .map(([c, m]) => `<span class="rs-bar__seg rs--${c}" style="height:${w.maxDayMin ? ((m / w.maxDayMin) * 100).toFixed(1) : 0}%"></span>`)
          .join("");
        return `<div class="rs-bar${d.date === today() ? " is-today" : ""}"><div class="rs-bar__stack">${segs}</div><span class="rs-bar__day">${["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"][i]}</span></div>`;
      })
      .join("")}</div>
    ${sweat.ml > 0 ? `<p class="rs-sweat small"><b>Heute ${esc(RS().sweatText(sweat))}</b> – kommt im Wasserhaushalt zum Trinkziel dazu. Salz über das Essen oder ein Elektrolytgetränk ersetzen.</p>` : ""}
    <p class="muted small card__note">${esc(RS().INFO_WEEK)}</p>
  </section>`;
}

function formHtml(db, bridge = null) {
  const S = X.S;
  const d = draft();
  const e = S.rsErrors ?? {};
  const def = RS().KIND_BY_KEY.get(d.kind);
  const f = new Set(def?.fields ?? []);
  const favs = bridge ? [] : favorites(db);
  const opt = (v, label, cur) => `<option value="${esc(v)}"${v === cur ? " selected" : ""}>${esc(label)}</option>`;
  // Sofort speichern (1.359.3, wie PC 1.0.427) – nicht in der Brücke aus NEAT
  return `<section class="${bridge ? "neat-rs" : "card card--recovery rs-form"}" ${bridge ? "" : autoAttrs("rs", d.id ? "edit" : "new")}>
    ${
      bridge
        ? `<p class="neat-rs__head small">„${esc(bridge.label)}“ ist eine Recovery-Anwendung – hier mit den Angaben aus Recovery erfassen. Sie zählt dann von dort in den Verbrauch und steht in den Tagesverläufen.</p>`
        : `<div class="wo-head"><h3>Anwendung erfassen</h3></div>
    <p class="muted small card__note">${esc(RS().INFO_FORM)}</p>`
    }
    ${favs.length ? `<div class="rs-favs">${favs.map((x) => `<span class="rs-fav"><button type="button" class="rs-fav__use" data-act="rs-fav" data-arg="${esc(RS().favoriteKey(x))}">★ ${esc(RS().favoriteLabel(x))}</button><button type="button" class="rs-fav__del" data-act="rs-fav-del" data-arg="${esc(RS().favoriteKey(x))}" aria-label="Favorit entfernen">×</button></span>`).join("")}</div>` : ""}
    <div class="rs-cats" role="group" aria-label="Kategorie">${RS().CATEGORIES.map((c) => `<button type="button" class="rs-cat${d.category === c ? " is-active" : ""}" data-act="rs-cat" data-arg="${c}" aria-pressed="${d.category === c}">${esc(RS().CATEGORY_SHORT[c])}</button>`).join("")}</div>
    <div class="field"><label for="rs-kind">Art</label><select id="rs-kind" data-rs="kind">${RS().kindsOf(d.category).map((k) => opt(k.key, RS().kindOptionLabel(k), d.kind)).join("")}</select>${e.kind ? `<p class="err small">${esc(e.kind)}</p>` : ""}</div>
    <div class="rs-row">${field("rs-date", "Datum", d.date, `type="date" data-rs="date"`, e.date)}</div>
    <div class="rs-row rs-row--2">${field("rs-start", "von", d.start, `type="time" data-rs="start"`, e.start)}${field("rs-end", "bis", d.end, `type="time" data-rs="end"`, e.end)}</div>
    ${
      f.size
        ? `<div class="rs-row rs-row--3">${f.has("temperature") ? field("rs-temp", "°C", d.temperature, `type="text" inputmode="decimal" data-rs="temperature"`, e.temperature) : ""}${f.has("rounds") ? field("rs-rounds", d.category === "contrast" ? "Runden" : "Gänge", d.rounds, `type="text" inputmode="numeric" data-rs="rounds"`, e.rounds) : ""}${f.has("minutesPerRound") ? field("rs-per", "min/Gang", d.minutesPerRound, `type="text" inputmode="decimal" data-rs="minutesPerRound"`, e.minutesPerRound) : ""}${f.has("duration") ? field("rs-dur", "Dauer m:ss", d.duration, `type="text" inputmode="text" placeholder="3:00" data-rs="duration"${d.start ? " disabled" : ""}`, e.duration) : ""}</div>`
        : ""
    }
    ${
      f.has("cooldown")
        ? `<div class="rs-row rs-row--2"><div class="field"><label for="rs-cool-kind">Abkühlung</label><select id="rs-cool-kind" data-rs="cooldownKind">${opt("", "keine", d.cooldownKind)}${RS().COOLDOWNS.map((c) => opt(c.key, c.label, d.cooldownKind)).join("")}</select></div>${field("rs-cool", "Dauer", d.cooldown, `type="text" placeholder="3:00" data-rs="cooldown"${d.cooldownKind ? "" : " disabled"}`, e.cooldown)}</div>`
        : ""
    }
    <div class="rs-row rs-row--2"><div class="field"><label for="rs-feel">Gefühl</label><select id="rs-feel" data-rs="feeling">${opt("", "–", d.feeling)}${[5, 4, 3, 2, 1].map((n) => opt(String(n), `${RS().feelingDots(n)} ${RS().FEELING_LABELS[n]}`, d.feeling)).join("")}</select></div>
      <div class="field"><label for="rs-gym">Gym</label><select id="rs-gym" data-rs="gymId">${opt("", "ohne Gym", d.gymId)}${gyms().map((g) => opt(g.id, g.name, d.gymId)).join("")}</select></div></div>
    ${field("rs-notes", "Notiz", d.notes, `type="text" maxlength="1000" data-rs="notes"`, e.notes)}
    ${S.rsMsg ? `<p class="${S.rsMsg.tone === "error" ? "warn" : "ok-note"}" role="status">${esc(S.rsMsg.text)}</p>` : ""}
    ${bridge ? `<div class="row"><button class="btn primary" data-act="rs-save">In Recovery speichern</button><button class="btn ghost" data-act="nrs-close">Abbrechen</button></div>` : ""}
    ${bridge ? "" : `${autoSaveHtml("rs-save", { mode: d.id ? "edit" : "new" })}<div class="row">${d.id ? `<button class="btn primary" data-act="rs-cancel">Fertig</button>` : ""}<button class="btn" data-act="rs-fav-add">★ Als Favorit</button>${d.id ? `<button class="btn ghost" data-act="rs-del" data-arg="${esc(d.id)}">Löschen</button>` : ""}</div>`}
  </section>`;
}

function listHtml(db, sessions, fromTraining = []) {
  const hints = RS().coldAfterStrength(sessions, strengthRefs(db));
  const hintOf = new Map(hints.map((h) => [h.sessionId, h]));
  const t = today();
  const gymFilter = X.S.rsGymFilter ?? "";
  const alcOf = new Map(RS().heatWithAlcohol(sessions, alcoholRefs(db)).map((h) => [h.sessionId, h]));
  const soreDays = (db.recovery ?? []).map((r) => ({ date: r.date, sorenessRegions: D.soreness.parseRegions(r.soreness_regions) }));
  const usedGyms = RS().gymsUsed(sessions);
  const listFrom = P.addDays(RS().weekStart(t), -28);
  const latestAlc = [...sessions].filter((s) => alcOf.has(s.id) && s.date <= t).sort((a, b) => b.date.localeCompare(a.date))[0] ?? null;
  const rows = sessions
    .filter((s) => s.date <= t && s.date >= listFrom && RS().matchesGym(s, gymFilter))
    .sort((a, b) => b.date.localeCompare(a.date) || (b.startTime ?? "").localeCompare(a.startTime ?? ""))
    .slice(0, 30);
  // Zeilen „aus Training“ (Mobility, 1.278.0): nur zum Ansehen, kcal zählen beim Training
  const items = [...rows.map((s) => ({ date: s.date, s })), ...(gymFilter ? [] : fromTraining.map((tr) => ({ date: tr.date, tr })))].sort((a, b) => b.date.localeCompare(a.date));
  const names = GD.gymNames(X.S.catalog, X.S.gyms);
  const latest = rows.find((s) => hintOf.has(s.id));
  const h = latest ? hintOf.get(latest.id) : null;
  return `<section class="card card--recovery rs-list">
    <div class="wo-head"><h3>Einträge</h3></div>
    ${latestAlc ? `<p class="rs-hint small"><span class="rs-hint__icon" aria-hidden="true">⚠</span> <b>Alkohol und Hitze am selben Tag</b> (${esc(fmtDay(latestAlc.date))}, ${alcOf.get(latestAlc.id).grams} g Alkohol): ${esc(RS().HEAT_ALCOHOL_TEXT)}</p>` : ""}
    ${usedGyms.length || gymFilter ? `<label class="rs-filter small">Gym <select data-rs="gym-filter"><option value="">Alle</option>${usedGyms.map((id) => `<option value="${esc(id)}"${id === gymFilter ? " selected" : ""}>${esc(names.get(id) ?? "Gym")}</option>`).join("")}<option value="none"${gymFilter === "none" ? " selected" : ""}>Ohne Gym</option></select></label>` : ""}
    ${h ? `<p class="rs-hint small"><b>Kälte direkt nach dem Krafttraining</b> (${esc(fmtDay(latest.date))}, ${h.minutesAfter} min nach „${esc(h.title)}“): ${esc(RS().COLD_AFTER_STRENGTH_TEXT)}</p>` : ""}
    ${
      items.length
        ? `<ul class="rs-items">${items
            .map(({ s, tr }) => {
              if (tr) return `<li><div class="rs-item rs-item--training"><span class="rs-item__head"><span class="rs-tag rs--body">${esc(RS().CATEGORY_SHORT.body)}</span> <b>Mobility · ${esc(tr.title)}</b><span class="muted small">${esc(fmtDay(tr.date))} · ${tr.minutes} min</span></span><span class="muted small">aus Training – zählt dort (kcal nur einmal)</span></div></li>`;
              const hh = hintOf.get(s.id);
              const alc = alcOf.get(s.id);
              const sweat = RS().sweatLoss(s);
              const sore = ["body", "cold", "contrast"].includes(s.category) ? RS().sorenessText(soreDays, s.date) : null;
              const extra = `${alc ? ` · <span class="rs-warn">${alc.grams} g Alkohol am Tag</span>` : ""}${sweat ? ` · ${esc(RS().sweatText(sweat))}` : ""}${sore ? ` · <span class="rs-sore">Muskelkater: ${esc(sore)}</span>` : ""}`;
              return `<li><button type="button" class="rs-item" data-act="rs-edit" data-arg="${esc(s.id)}" title="Antippen: bearbeiten oder löschen"><span class="rs-item__head"><span class="rs-tag rs--${s.category}">${esc(RS().CATEGORY_SHORT[s.category])}</span> <b>${esc(RS().kindLabel(s.kind))}</b><span class="muted small">${esc(fmtDay(s.date))} · ${esc(RS().periodText(s))}</span></span><span class="muted small">${esc(RS().detailText(s, s.gymId ? names.get(s.gymId) : null))}${hh ? ` · <span class="rs-warn">${hh.minutesAfter} min nach Krafttraining</span>` : ""}${extra}${s.feeling ? ` · ${RS().feelingDots(s.feeling)}` : ""}</span></button></li>`;
            })
            .join("")}</ul>`
        : `<p class="muted small">${gymFilter ? "Keine Anwendungen in diesem Gym." : "Noch keine Anwendungen."}</p>`
    }
  </section>`;
}

/**
 * NEAT ↔ Recovery (1.278.0, wie PC 1.0.342): Recovery-Formular unter einer Tätigkeit mit Schlagwort.
 * `S.rsBridge = { date, index, label }`; nach dem Speichern ruft `rs-save` `bridgeDone` (Tätigkeit entfernen).
 */
export function bridgeFormHtml(bridge) {
  return formHtml(buildDb(), bridge);
}
/** Rückruf aus NEAT; als Eigenschaft der Funktion, damit der Modulkreis beim Start keine Rolle spielt */
export function onBridgeSaved(fn) {
  onBridgeSaved.fn = fn;
}

/** Anwendungen eines Tages als Zeilen „aus Recovery“ (NEAT) */
export function sessionRowsHtml(date) {
  const list = sessionsOf(buildDb()).filter((s) => s.date === date);
  if (!list.length) return "";
  return `<ul class="neat-acts neat-acts--recovery" aria-label="Anwendungen aus Recovery">${list
    .map(
      (s) =>
        `<li class="neat-act neat-act--row neat-act--recovery"><div class="neat-act__head"><button type="button" class="neat-act__toggle" data-act="menu-go" data-arg="recovery"><span class="neat-act__text"><b>${esc(RS().kindLabel(s.kind))}</b><span class="muted small">${esc(RS().periodText(s))}${s.startTime ? ` · ${Math.round(s.durationSeconds / 60)} min` : ""} · MET ${esc(D.formatNumber(D.recoveryLink.recoveryMet(s.kind), 1))} · aus Recovery</span></span></button></div></li>`,
    )
    .join("")}</ul>`;
}

/** Alle Anwendungen (Training → „Diese Woche“: Mobility aus Recovery, 1.278.0) */
export const allSessions = () => sessionsOf(buildDb());

/** Mobility aus dem Training (1.278.0, wie PC 1.0.342): Einheiten mit Mobilitätsübungen und ihre Minuten */
function trainingMobilityOf(db, from, to) {
  const done = (db.workouts ?? []).filter((w) => w.date >= from && w.date <= to);
  if (!done.length) return [];
  const summaries = done.map((w) => O.workoutSummary(db, w));
  let cardio = [];
  try {
    cardio = cardioSessionsFull(db);
  } catch {
    cardio = [];
  }
  return D.weekOverview.trainingMobility(summaries, cardio, from, to);
}

/** Anwendungen eines Tages (für Minuten und den Hinweis „zählt in Recovery“) */
export const sessionsOn = (date) => sessionsOf(buildDb()).filter((s) => s.date === date);

/** Bereich „Anwendungen“ in Recovery */
/** Karten der Anwendungen für das Raster der Recovery-Seite (1.323.0, Kennungen wie PC 1.0.385). */
export function recSessionCards() {
  const db = buildDb();
  const sessions = sessionsOf(db);
  const t = today();
  const fromTraining = trainingMobilityOf(db, P.addDays(RS().weekStart(t), -28), t);
  return [
    { id: "rs-form", node: formHtml(db) },
    { id: "rs-week", node: weekHtml(sessions, fromTraining, saunaGoal(db)) },
    { id: "rs-list", node: listHtml(db, sessions, fromTraining) },
    { id: "rs-compare", node: compareHtml(db, sessions) },
  ];
}

async function putSetting(key, value) {
  const S = X.S;
  S.pcsettings = PS.normSync(S.pcsettings);
  const changed = PS.setSetting(S.pcsettings, key, value, buildDb().settings.get(key) ?? null);
  if (changed) await X.store.set("pcsettings", S.pcsettings);
}

export const recSessionActions = {
  "rs-cat": (el) => {
    X.S.rsDraft = RS().withCategory(draft(), el.dataset.arg);
    X.S.rsErrors = {};
    X.rerender();
  },
  "rs-save": async () => {
    const S = X.S;
    const r = RS().draftToInput(draft());
    if (r.errors) {
      // Sofort speichern (1.359.3, wie PC 1.0.427): neuer Eintrag still, bis er vollständig ist
      if (S.autosaving && !draft().id) return;
      S.rsErrors = r.errors;
      S.rsMsg = null;
      return X.rerender();
    }
    const label = RS().kindLabel(r.input.kind);
    const saved = L.saveSession(buildDb(), S.logs, r.input, RS().durationOf(r.input), { uuid: X.uuid, now: new Date() });
    await X.store.set("logs", S.logs);
    if (S.autosaving && !S.rsBridge) {
      // Eintrag bleibt offen; „Fertig“ leert für den nächsten
      S.rsDraft = { ...draft(), id: saved.id };
      S.rsErrors = {};
      S.rsMsg = null;
      return X.rerender();
    }
    if (S.rsBridge) {
      // aus NEAT (1.278.0): Tätigkeit entfernen, Formular schließen
      const b = S.rsBridge;
      S.rsBridge = null;
      S.rsDraft = null;
      S.rsErrors = {};
      return onBridgeSaved.fn ? onBridgeSaved.fn(b, label) : X.rerender();
    }
    const keep = draft();
    S.rsDraft = { ...RS().emptyDraft(today(), keep.category), kind: keep.kind, gymId: keep.gymId };
    S.rsErrors = {};
    S.rsMsg = { tone: "ok", text: `${label} gespeichert.` };
    X.rerender();
  },
  "nrs-close": () => {
    X.S.rsBridge = null;
    X.S.rsDraft = null;
    X.S.rsErrors = {};
    X.rerender();
  },
  "rs-cancel": () => {
    X.S.rsDraft = RS().emptyDraft(today());
    X.S.rsErrors = {};
    X.rerender();
  },
  // Knopf „Anwendung erfassen“ oben (1.379.0, wie PC 1.0.473): springt zum Formular
  "rs-goto": () => {
    const form = document.querySelector(".rs-form");
    form?.scrollIntoView({ block: "start", behavior: "smooth" });
    form?.querySelector("#rs-kind")?.focus({ preventScroll: true });
  },
  "rs-edit": (el) => {
    const s = sessionsOf(buildDb()).find((x) => x.id === el.dataset.arg);
    if (!s) return;
    X.S.rsDraft = RS().sessionToDraft(s);
    X.S.rsErrors = {};
    X.S.rsMsg = null;
    X.rerender();
    requestAnimationFrame(() => document.querySelector(".rs-form")?.scrollIntoView({ block: "start", behavior: "smooth" }));
  },
  "rs-del": async (el) => {
    const S = X.S;
    if (!X.confirmTwice(el, "Nochmal tippen: löschen")) return;
    L.removeEntry(S.catalog, S.logs, "sessions", el.dataset.arg, new Date());
    await X.store.set("logs", S.logs);
    S.rsDraft = RS().emptyDraft(today());
    S.rsMsg = { tone: "ok", text: "Eintrag gelöscht." };
    X.rerender();
  },
  "rs-fav": (el) => {
    const f = favorites(buildDb()).find((x) => RS().favoriteKey(x) === el.dataset.arg);
    if (f) X.S.rsDraft = RS().applyFavorite(draft(), f);
    X.rerender();
  },
  "rs-fav-add": async () => {
    await putSetting(RS().FAVORITES_SETTING, JSON.stringify(RS().addFavorite(favorites(buildDb()), RS().favoriteOf(draft()))));
    X.S.rsMsg = { tone: "ok", text: `„${RS().kindLabel(draft().kind)}“ als Favorit gespeichert.` };
    X.rerender();
  },
  "rs-fav-del": async (el) => {
    await putSetting(RS().FAVORITES_SETTING, JSON.stringify(RS().removeFavorite(favorites(buildDb()), el.dataset.arg)));
    X.rerender();
  },
};

/** Eingaben im Formular (ohne Neuzeichnen, außer bei Art und Feldern, die andere Felder ein-/ausschalten) */
export function recSessionInput(el) {
  const k = el.dataset?.rs;
  if (!k) return false;
  const S = X.S;
  if (k === "sauna-goal") {
    void putSetting(RS().SAUNA_GOAL_SETTING, String(el.value)).then(() => X.rerender());
    return true;
  }
  if (k === "gym-filter") {
    S.rsGymFilter = el.value;
    X.rerender();
    return true;
  }
  const d = draft();
  if (k === "kind") S.rsDraft = RS().withKind(d, el.value);
  else d[k] = el.value;
  if (S.rsErrors?.[k]) delete S.rsErrors[k];
  if (k === "kind") X.rerender();
  if (k === "start") {
    const dur = document.getElementById("rs-dur");
    if (dur) dur.disabled = el.value !== "";
  }
  if (k === "cooldownKind") {
    const c = document.getElementById("rs-cool");
    if (c) c.disabled = el.value === "";
  }
  return true;
}
