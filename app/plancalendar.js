// Jumyō Stark Prinzip Mobil – Training → Pläne als Kalender (1.108.0, wie PC 1.0.182, Wunsch 23.11.2026).
// Alle Termine der Pläne im Monat (dazu getrackte Einheiten). Tag antippen zeigt seine Termine;
// ein Termin lässt sich auf einen anderen Tag, eine andere Uhrzeit oder Dauer legen, löschen bzw.
// heute starten – bei Wochenterminen nur dieser Termin oder jede Woche. „+ Training planen“ legt
// einen Kalendertermin an. Regeln aus `pcdomain.js` (`workoutTimeline`, wie am PC).
//
// Seit 1.254.0 (wie PC 1.0.314, Regel des Nutzers: gleiche Funktionen wie am PC): Über dem Kalender
// stehen die Trainingstage der Pläne und „Restday“ als Kacheln. Kachel antippen und dann den Tag –
// oder auf den Tag ziehen. Ein Trainingstag öffnet das Formular mit der Uhrzeit (Enter oder „Planen“),
// ein Restday ist sofort geplant (`ui.training_planned_rest`, wie am PC kein Eintrag im Protokoll).
// „Schema übernehmen“ erkennt das Schema der letzten acht Wochen und plant 30 Tage – mit Vorschau.
//
// Seit 1.277.0 (wie PC 1.0.341, Wunsch 10.12.2026 18:02 „vereinheitlichen“): Ein Restday für heute oder
// früher ist sofort ein echter Restday (Tageshinweis wie `training_day_status`) und steht damit auch unter
// Einheiten und in den Checklisten; zukünftige bleiben geplant und werden an ihrem Tag eingetragen
// (`promotePlannedRest` beim Start, Regel `trainingScheme.promotePlannedRest`). Der Kalender kann jeden
// Restday bzw. jede Krankheit entfernen.
//
// Seit 1.282.0 (wie PC 1.0.345, Meldung 11.12.2026 11:23): Ein Restday verschiebt die offenen Einheiten auch
// rückwirkend (Restday für gestern nachgetragen), die Rückfrage scrollt ins Bild, und an einem Tag mit Restday und
// noch offenen Einheiten gibt es „Geplante Einheiten einen Tag verschieben“.
//
// Seit 1.399.0 (Umsetzungsliste 29.12.2026): Das Formular für einen neuen Termin öffnet sich als Fach von unten
// (vorher unter dem Kalender, am Handy halb verdeckt), die gewählte Kachel ist voll orange mit Häkchen
// (Entwurf A „Volle Farbe“; der Kalender selbst bleibt beim Auswählen gleich) und Wischen blättert den Monat.

import * as D from "./pcdomain.js";
import * as P from "./pcdb.js";
import * as TR from "./trainingdata.js";
import * as PS from "./pcsettings.js";
import * as CD from "./checklistdata.js";
import { buildDb, today } from "./diary.js";
import { applyDay, esc, fmtDate, monthGrid, persistTrain, setNotice, X } from "./training.js";

const WT = () => D.workoutTimeline;
const KIND = () => D.trainingKind;
const TS = () => D.trainingScheme;

/** Rubrik einer erfassten Einheit (1.110.0 → 1.111.0, wie PC 1.0.187): aus ihren Übungen */
export function workoutKind(db, w) {
  try {
    const ex = [...(db.wexByWorkout?.get(w.id) ?? [])].map((we) => {
      const e = db.exercises?.get(we.exercise_id);
      return { exerciseCategory: e?.category ?? "strength", sportId: e?.sport_id ?? null };
    });
    return KIND().trainingKind(ex, w.title ?? "");
  } catch {
    return "other";
  }
}

/** Rubrik eines geplanten Termins: aus den Übungen seines Trainingstags */
function entryKind(db, list, e) {
  try {
    const day = list.find((p) => p.id === e.planId)?.days.find((d) => d.id === e.dayId);
    const ex = (day?.exercises ?? []).map((x) => ({ exerciseCategory: x.exerciseCategory ?? x.category ?? "strength", sportId: db.exercises?.get(x.exerciseId)?.sport_id ?? null }));
    return KIND().trainingKind(ex, e.dayName ?? "");
  } catch {
    return "other";
  }
}
const MONTHS = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
const WEEKDAYS = { 1: "Montag", 2: "Dienstag", 3: "Mittwoch", 4: "Donnerstag", 5: "Freitag", 6: "Samstag", 7: "Sonntag" };
const pad2 = (n) => String(n).padStart(2, "0");
const TICK = `<svg class="pcal-tile__tick" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8.5l3.2 3.2L13 4.8"/></svg>`;
const shortDate = (iso) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.`;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

function isoMinus(iso, days) {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() - days);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}
const isoPlus = (iso, days) => isoMinus(iso, -days);
function weekdayOf(iso) {
  const d = new Date(`${iso}T12:00:00`).getDay();
  return d === 0 ? 7 : d;
}

function plans() {
  const S = X.S;
  try {
    return TR.plansOf(S.catalogRaw, S.train, S.catalog?.exercises ?? []);
  } catch {
    return [];
  }
}

function settingsOf(db) {
  return {
    skips: WT().parseSkips(db.settings?.get?.(WT().TRAINING_SKIPS_SETTING) ?? null),
    durations: WT().parseDurations(db.settings?.get?.(WT().TRAINING_DURATIONS_SETTING) ?? null),
  };
}

/** Geplante Restdays (wie PC `ui.training_planned_rest`) */
function plannedRestOf(db) {
  try {
    return TS().parsePlannedRest(db.settings?.get?.(TS().PLANNED_REST_SETTING) ?? null);
  } catch {
    return [];
  }
}

/** Restday/Krankheit eines Tages direkt setzen oder entfernen (ohne Meldungen) */
async function setOff(date, kind) {
  const S = X.S;
  CD.setDayStatus(S.catalog, S.checklists, date, kind, { uuid: X.uuid, now: new Date() });
  await X.store.set("checklists", S.checklists);
}

/**
 * Geplante Restdays, deren Tag da ist, als Restday eintragen (wie PC `day_status::auto_fill` seit
 * 1.0.341). Rückgabe: ob sich etwas geändert hat.
 */
export async function promotePlannedRest() {
  const S = X.S;
  if (!S.catalog) return false;
  const db = buildDb();
  const list = plannedRestOf(db);
  const t = today();
  if (!list.some((d) => d <= t)) return false;
  const existing = new Set(CD.dayStatusOf(S.catalog, S.checklists, "2000-01-01", "2099-12-31").map((x) => x.date));
  let trained = new Set();
  try {
    trained = new Set(P.workoutsBetween(db, list[0], t).map((w) => w.date));
  } catch {
    // ohne Einheiten
  }
  const r = TS().promotePlannedRest(list, t, { existing, trained });
  for (const d of r.add) CD.setDayStatus(S.catalog, S.checklists, d, "rest", { uuid: X.uuid, now: new Date() });
  if (r.add.length) await X.store.set("checklists", S.checklists);
  await putSetting(TS().PLANNED_REST_SETTING, JSON.stringify(r.keep));
  return true;
}

/** Rubrik eines Trainingstags aus seinen Übungen */
function dayKind(db, day) {
  try {
    const ex = (day?.exercises ?? []).map((x) => ({ exerciseCategory: x.exerciseCategory ?? x.category ?? "strength", sportId: db.exercises?.get(x.exerciseId)?.sport_id ?? null }));
    return KIND().trainingKind(ex, day?.name ?? "");
  } catch {
    return "other";
  }
}

/** Zuletzt verwendete Uhrzeit eines Trainingstags (Vorbelegung) */
function lastTime(list, key) {
  const [planId, dayId] = String(key).split(":");
  const slots = list.find((p) => p.id === planId)?.days.find((d) => d.id === dayId)?.slots ?? [];
  const withTime = slots.filter((s) => s.time);
  return withTime[withTime.length - 1]?.time ?? "";
}

/** Kacheln über dem Kalender: Trainingstage je Plan und „Restday“ */
function tilesHtml(db, list) {
  const active = list.filter((p) => !p.archived && p.days.length);
  if (!active.length) return "";
  const picked = X.S.pcalPick ?? null;
  const tile = (key, label, kind, title) =>
    `<button type="button" class="pcal-tile pcal--${kind}${picked === key ? " is-picked" : ""}" data-act="pcal-pick" data-arg="${esc(key)}" data-tile="${esc(key)}" aria-pressed="${picked === key}" title="${esc(title)}">${picked === key ? TICK : ""}<span>${esc(label)}</span></button>`;
  const label = (key) => (key === "rest" ? "Restday" : key === "move" ? "Verschieben" : key === "sick" ? "Krankheit" : list.flatMap((p) => p.days.map((d) => [`${p.id}:${d.id}`, d.name])).find(([k]) => k === key)?.[1] ?? "");
  // Plan-Reiter (1.377.0, wie PC 1.0.461 Entwurf B): ein Plan auf einmal, Tages-Kacheln immer daneben
  const groups = active.map((p) => ({ planId: p.id, planName: p.name, days: p.days.map((d) => ({ p, d })) }));
  const tabs = D.planPalette.paletteTabs(groups);
  const tab = D.planPalette.pickTab(tabs, X.S.prefs?.pcalTab ?? null);
  const dayTile = ({ p, d }) => tile(`${p.id}:${d.id}`, d.name, dayKind(db, d), `${p.name} · ${d.name}`);
  const multi = (tab?.groups ?? []).filter((g) => g.days.length > 1);
  const singles = (tab?.groups ?? []).filter((g) => g.days.length === 1);
  const tabsHtml =
    tabs.length > 1
      ? `<div class="pcal-tabs" role="tablist" aria-label="Pläne">${tabs
          .map((t) => `<button type="button" role="tab" class="pcal-tab${tab?.id === t.id ? " is-active" : ""}" aria-selected="${tab?.id === t.id}" data-act="pcal-tab" data-arg="${esc(t.id)}">${esc(t.label)} <span class="pcal-tab__count">${t.count}</span></button>`)
          .join("")}</div>`
      : "";
  return `<div class="pcal-tiles${picked ? " is-picking" : ""}" aria-label="Trainingstage und Restday zum Einplanen">
    <p class="small pcal-tiles__hint" aria-live="polite">${picked ? `„${esc(label(picked))}“ ausgewählt. Jetzt einen Tag antippen.` : "Kachel antippen, dann den Tag, oder auf den Tag ziehen."}</p>
    ${tabsHtml}
    <div class="pcal-tiles__body"><div class="pcal-tiles__days" role="tabpanel">${multi
      .map((g) => `<div class="pcal-tiles__group">${(tab?.groups.length ?? 0) > 1 ? `<span class="pcal-tiles__plan">${esc(g.planName)}</span>` : ""}${g.days.map(dayTile).join("")}</div>`)
      .join("")}${singles.length ? `<div class="pcal-tiles__group">${multi.length ? '<span class="pcal-tiles__plan">Einzelne Einheiten</span>' : ""}${singles.flatMap((g) => g.days.map(dayTile)).join("")}</div>` : ""}</div>
    <div class="pcal-tiles__status">${tile("move", "Verschieben", "move", "Verschieben – auf einen Tag ziehen, dann Einheiten und Zieltag wählen")}${tile("rest", "Restday", "rest", "Restday – offene Einheiten rücken einen Tag weiter")}${tile("sick", "Krankheit", "sick", "Krankheit – heute oder früher; offene Einheiten rücken einen Tag weiter")}</div></div>
  </div>`;
}

// ------------------------------------------------------------------ Restday verschiebt Einheiten (1.276.0, wie PC 1.0.340)

const RS = () => D.restShift;

/** Stand für den Tag: Pläne, Einstellungen, erledigte Termine (bleiben stehen), offene Einheiten. */
export function shiftState(date) {
  const db = buildDb();
  const list = plans();
  const raw = (k) => db.settings?.get?.(k) ?? null;
  const rawSkips = raw(WT().TRAINING_SKIPS_SETTING);
  const skips = WT().parseSkips(rawSkips);
  const entries = WT().plannedEntries(list, date, date, { skips });
  let doneList = [];
  try {
    doneList = P.workoutsBetween(db, date, date);
  } catch {
    // ohne Einheiten
  }
  const match = D.plannedDone.matchPlannedDone(entries, doneList.map((w) => ({ id: w.id, date: w.date, title: w.title ?? "", planDayId: w.plan_day_id ?? null })));
  const keep = new Set(entries.filter((e) => match.has(e.key)).map((e) => `${e.planId}:${e.dayId}:${e.slotIndex}`));
  // 1.286.0 (wie PC 1.0.347): ein Tag wird nur einmal verschoben – auch wenn es schon am PC geschah
  const rawShifted = raw(RS().SHIFTED_DAYS_SETTING);
  const shifted = RS().wasShifted(RS().parseShiftedDays(rawShifted), date);
  // 1.358.0 (wie PC 1.0.421): alle geplanten Einheiten des Tages, erledigte mit `done`
  const units = entries.map((e) => ({ key: RS().unitKey(e), dayId: e.dayId, name: e.dayName, planName: e.planName, time: e.time, done: keep.has(RS().unitKey(e)) }));
  return { date, plans: list, rawRest: raw(TS().PLANNED_REST_SETTING), rawDurations: raw(WT().TRAINING_DURATIONS_SETTING), rawSkips, rawShifted, shifted, keep, units, open: shifted ? 0 : RS().openPlannedOn(date, list, skips, keep) };
}

/** Verschieben und speichern; „Rückgängig“ liegt danach in `S.shiftUndo`. Rückgabe: Anzahl verschobener Termine. */
export async function applyShift(st, extraRest = null, offKind = "rest") {
  const S = X.S;
  if (st.shifted) return 0;
  const r = RS().shiftPlannedFrom({ date: st.date, plans: st.plans, plannedRest: TS().parsePlannedRest(st.rawRest), durations: WT().parseDurations(st.rawDurations), skips: WT().parseSkips(st.rawSkips), keep: st.keep });
  const before = st.plans.filter((p) => r.plans.some((x) => x.id === p.id));
  for (const p of r.plans) TR.savePlan(S.catalogRaw, S.train, planInput(p, "", []), { uuid: X.uuid, now: new Date(), exercises: allExercises() });
  await persistTrain();
  // Restday heute oder früher: sofort echter Restday (1.277.0), sonst geplant
  const actual = Boolean(extraRest) && (extraRest <= today() || offKind === "sick");
  const rest = extraRest && !actual ? [...new Set([...r.plannedRest, extraRest])].sort() : r.plannedRest;
  if (actual) await setOff(extraRest, offKind);
  await putSetting(TS().PLANNED_REST_SETTING, JSON.stringify(rest));
  await putSetting(WT().TRAINING_DURATIONS_SETTING, JSON.stringify(r.durations));
  await putSetting(WT().TRAINING_SKIPS_SETTING, JSON.stringify(r.skips));
  await putSetting(RS().SHIFTED_DAYS_SETTING, JSON.stringify(RS().markShifted(RS().parseShiftedDays(st.rawShifted), st.date)));
  S.shiftUndo = { plans: before, rawRest: st.rawRest, rawDurations: st.rawDurations, rawSkips: st.rawSkips, rawShifted: st.rawShifted ?? "[]", offDate: actual ? extraRest : null };
  return r.moved;
}

/** „Rückgängig“: alter Stand der Pläne und Einstellungen */
export async function undoShift() {
  const S = X.S;
  const u = S.shiftUndo;
  S.shiftUndo = null;
  if (!u) return;
  for (const p of u.plans) TR.savePlan(S.catalogRaw, S.train, planInput(p, "", []), { uuid: X.uuid, now: new Date(), exercises: allExercises() });
  await persistTrain();
  if (u.offDate) await setOff(u.offDate, null);
  await putSetting(TS().PLANNED_REST_SETTING, u.rawRest);
  await putSetting(WT().TRAINING_DURATIONS_SETTING, u.rawDurations);
  await putSetting(WT().TRAINING_SKIPS_SETTING, u.rawSkips);
  if (u.rawShifted !== undefined) await putSetting(RS().SHIFTED_DAYS_SETTING, u.rawShifted);
}

/**
 * „Verschieben“ (1.358.0, wie PC 1.0.421): ausgewählte Einheiten des Tages auf `target`; mit `chain`
 * rücken die folgenden Termine um denselben Abstand mit. Der Tag bleibt ein Trainingstag (kein
 * Restday) und wird nicht als verschoben gemerkt. „Rückgängig“ liegt danach in `S.shiftUndo`.
 */
export async function applyMove(st, target, only, chain) {
  const S = X.S;
  const r = RS().movePlanned({ date: st.date, target, only: new Set(only), chain, plans: st.plans, plannedRest: TS().parsePlannedRest(st.rawRest), durations: WT().parseDurations(st.rawDurations), skips: WT().parseSkips(st.rawSkips) });
  if (!r.moved) return 0;
  const before = st.plans.filter((p) => r.plans.some((x) => x.id === p.id));
  for (const p of r.plans) TR.savePlan(S.catalogRaw, S.train, planInput(p, "", []), { uuid: X.uuid, now: new Date(), exercises: allExercises() });
  await persistTrain();
  await putSetting(TS().PLANNED_REST_SETTING, JSON.stringify(r.plannedRest));
  await putSetting(WT().TRAINING_DURATIONS_SETTING, JSON.stringify(r.durations));
  await putSetting(WT().TRAINING_SKIPS_SETTING, JSON.stringify(r.skips));
  S.shiftUndo = { plans: before, rawRest: st.rawRest, rawDurations: st.rawDurations, rawSkips: st.rawSkips, offDate: null };
  return r.moved;
}

/** Dialog „Einheiten verschieben“ für einen Tag öffnen (Knopf unter Einheiten, Kachel im Kalender) */
export function openMove(date) {
  const S = X.S;
  S.shiftUndo = null;
  const st = shiftState(date);
  S.moveAsk = { date, units: st.units, picked: st.units.filter((u) => !u.done).map((u) => u.key), target: RS().moveTargets(date)[0]?.value ?? date, chain: true };
  X.rerender();
  requestAnimationFrame(() => document.getElementById("move-ask-title")?.closest("section")?.scrollIntoView({ block: "center", behavior: "smooth" }));
}

/** Restday oder Krankheit an einem Tag, offene Einheiten rücken sofort einen Tag weiter (ohne Rückfrage) */
export async function offShift(date, kind) {
  const S = X.S;
  S.shiftUndo = null;
  const st = shiftState(date);
  const name = kind === "sick" ? "Krankheit" : "Restday";
  if (!st.open) return 0;
  // heute oder früher: echter Tagesstatus mit den üblichen Hinweisen (wie der Knopf bisher), später: geplanter Restday
  const actual = kind === "sick" || date <= today();
  if (actual) await applyDay(date, kind);
  const moved = await applyShift(st, actual ? null : date, kind);
  if (actual && S.shiftUndo) S.shiftUndo.offDate = date;
  setNotice("ok", `${name} am ${fmtDate(date)} ${kind === "sick" || date <= today() ? "eingetragen" : "geplant"} – ${moved} ${moved === 1 ? "Einheit" : "Einheiten"} einen Tag später.`);
  return moved;
}

/** Dialog „Einheiten verschieben“ (wie PC `MoveDialog`) */
export function moveDialogHtml() {
  const a = X.S.moveAsk;
  if (!a) return "";
  const open = a.units.filter((u) => !u.done);
  const n = a.picked.length;
  const head = `<h3 id="move-ask-title">Einheiten verschieben</h3>`;
  if (!open.length)
    return `<section class="card dialog-card move-dialog" role="dialog" aria-labelledby="move-ask-title">${head}<p class="small muted">Am ${esc(fmtDate(a.date))} ist keine offene Einheit geplant.</p><button class="btn block" data-act="move-no">Schließen</button></section>`;
  return `<section class="card dialog-card move-dialog" role="dialog" aria-labelledby="move-ask-title">${head}
    <p class="small muted">Welche Einheiten vom ${esc(fmtDate(a.date))} sollen verschoben werden?</p>
    <ul class="move-dialog__units">${a.units
      .map(
        (u) =>
          `<li><label class="move-dialog__unit${u.done ? " is-done" : ""}"><input type="checkbox" data-act="move-pick" data-arg="${esc(u.key)}" ${!u.done && a.picked.includes(u.key) ? "checked" : ""} ${u.done ? "disabled" : ""}><span><b>${esc(u.name)}</b><small>${esc([u.time ? `${u.time} Uhr` : null, u.planName, u.done ? "erledigt" : null].filter(Boolean).join(" · "))}</small></span></label></li>`,
      )
      .join("")}</ul>
    <div class="field"><label for="move-target">Auf</label><select id="move-target" data-move="target">${RS()
      .moveTargets(a.date)
      .map((t) => `<option value="${esc(t.value)}" ${t.value === a.target ? "selected" : ""}>${esc(t.label)}</option>`)
      .join("")}</select><span class="small muted">gleiche Uhrzeit</span></div>
    <label class="move-dialog__chain"><input type="checkbox" data-act="move-chain" ${a.chain ? "checked" : ""}> Folgende Einheiten rücken mit</label>
    <p class="small muted">Der Tag bleibt ein normaler Trainingstag, kein Restday.</p>
    <div class="row"><button class="btn primary" data-act="move-yes" ${n ? "" : "disabled"}>${n} ${n === 1 ? "Einheit" : "Einheiten"} verschieben</button><button class="btn" data-act="move-no">Abbrechen</button></div></section>`;
}

/** Zieltag im Dialog gewählt (Change-Ereignis) */
export function moveChange(el) {
  if (el?.dataset?.move !== "target" || !X.S.moveAsk) return false;
  X.S.moveAsk.target = el.value;
  return true;
}

/**
 * Termin am Griff auf einen anderen Tag gezogen (1.410.0, wie PC 1.0.518): sofort verschoben, Uhrzeit und Dauer
 * bleiben; bei einem Wochentermin nur dieser eine Termin.
 */
async function moveEntry(key, date) {
  const S = X.S;
  const r = entryOf(key);
  if (!r || date === r.date) return;
  if (date < today()) {
    X.toast("Trainings lassen sich nur auf heute oder einen späteren Tag ziehen.", true);
    return;
  }
  const { skips, durations } = settingsOf(buildDb());
  const keepFrom = isoMinus(today(), 30);
  try {
    const next = WT().rescheduledSlots(r.day.slots, r.slotIndex, date, r.slot.time, "day");
    TR.savePlan(S.catalogRaw, S.train, planInput(r.plan, r.day.id, next.slots), { uuid: X.uuid, now: new Date(), exercises: allExercises() });
    await persistTrain();
    if (next.skip) await putSetting(WT().TRAINING_SKIPS_SETTING, JSON.stringify(WT().addSkip(skips, WT().skipKey(r.day.id, r.slot, r.date), keepFrom)));
    const dur = WT().plannedDuration(durations, r.day.id, r.date);
    if (dur !== WT().plannedDuration(durations, r.day.id, date)) await putSetting(WT().TRAINING_DURATIONS_SETTING, JSON.stringify(WT().setDuration(durations, r.day.id, dur, date, keepFrom)));
    S.planCalEdit = null;
    S.planCalDay = date;
    X.toast(`„${r.day.name}“ auf ${fmtDate(date)} verschoben${r.slot.time ? `, ${r.slot.time} Uhr` : ""}.`);
  } catch (e) {
    X.toast(e.message, true);
  }
  X.rerender();
}

/** Kachel auf einem Tag abgelegt (Antippen oder Ziehen) */
async function drop(key, date) {
  const S = X.S;
  S.pcalPick = null;
  const db = buildDb();
  if (key.startsWith("entry:")) return moveEntry(key.slice(6), date);
  // 1.358.0 (wie PC 1.0.421): „Verschieben“ öffnet den Dialog für den Tag
  if (key === "move") {
    S.planCalDay = date;
    return openMove(date);
  }
  if (key === "rest" || key === "sick") {
    const list = plannedRestOf(db);
    const off = CD.dayStatusOf(S.catalog, S.checklists, date, date)[0];
    if (off || list.includes(date)) {
      X.toast(`Am ${fmtDate(date)} steht schon ${off?.kind === "sick" ? "Krankheit" : "ein Restday"}.`);
      return X.rerender();
    }
    if (key === "sick" && date > today()) {
      X.toast("Krankheit lässt sich nur für heute oder vergangene Tage eintragen.", true);
      return X.rerender();
    }
    S.shiftUndo = null;
    S.planCalDay = date;
    // 1.358.0: ohne Rückfrage – offene Einheiten rücken sofort einen Tag weiter, „Rückgängig“ in der Meldung
    try {
      if (await offShift(date, key)) return X.rerender();
      if (key === "sick") {
        await setOff(date, "sick");
        X.toast(`Krankheit am ${fmtDate(date)} eingetragen.`);
        return X.rerender();
      }
    } catch (e) {
      setNotice("error", e.message);
      return X.rerender();
    }
    S.planCalDay = date;
    if (date <= today()) {
      // heute oder früher: echter Restday (1.277.0, wie PC 1.0.341)
      await setOff(date, "rest");
      if (list.includes(date)) await putSetting(TS().PLANNED_REST_SETTING, JSON.stringify(TS().removePlannedRest(list, date)));
      X.toast(`Restday am ${fmtDate(date)} eingetragen.`);
      return X.rerender();
    }
    await putSetting(TS().PLANNED_REST_SETTING, JSON.stringify(TS().addPlannedRest(list, [date], isoMinus(today(), TS().KEEP_PAST_DAYS))));
    X.toast(`Restday am ${fmtDate(date)} geplant.`);
    return X.rerender();
  }
  if (date < today()) {
    X.toast("Trainings lassen sich ab heute einplanen.", true);
    return X.rerender();
  }
  S.planCalDay = date;
  S.planCalEdit = { kind: "new", date, dayKey: key, time: lastTime(plans(), key), dur: String(WT().DEFAULT_PLANNED_MIN), error: null };
  X.rerender();
}

// ------------------------------------------------------------------ Ziehen (Zeigerereignisse wie am PC)

let dragReady = false;
function ensureDrag() {
  if (dragReady || typeof document === "undefined") return;
  dragReady = true;
  document.addEventListener("pointerdown", (ev) => {
    const tileEl = ev.target instanceof Element ? ev.target.closest(".pcal-tile[data-tile], .pcal-grip[data-tile]") : null;
    if (!tileEl || ev.button > 0) return;
    const key = tileEl.dataset.tile;
    const sx = ev.clientX;
    const sy = ev.clientY;
    let ghost = null;
    let over = null;
    const dayAt = (x, y) => {
      const el = document.elementFromPoint(x, y);
      return el instanceof Element ? el.closest(".tcal__day[data-date]") : null;
    };
    const move = (e) => {
      if (!ghost && Math.hypot(e.clientX - sx, e.clientY - sy) < 8) return;
      if (!ghost) {
        if (key.startsWith("entry:")) {
          ghost = document.createElement("div");
          ghost.className = "pcal-tile";
          ghost.textContent = tileEl.parentElement?.querySelector("strong")?.textContent ?? "";
        } else ghost = tileEl.cloneNode(true);
        ghost.classList.add("pcal-ghost");
        ghost.removeAttribute("data-act");
        document.body.appendChild(ghost);
      }
      e.preventDefault();
      ghost.style.left = `${e.clientX + 10}px`;
      ghost.style.top = `${e.clientY + 10}px`;
      const cell = dayAt(e.clientX, e.clientY);
      if (over && over !== cell) over.classList.remove("is-drop-target");
      over = cell;
      over?.classList.add("is-drop-target");
    };
    const stop = (e, cancelled) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      over?.classList.remove("is-drop-target");
      if (!ghost) return;
      ghost.remove();
      // Ziehen beendet: den folgenden Klick auf die Kachel nicht als Antippen werten
      tileEl.dataset.dragged = "1";
      setTimeout(() => delete tileEl.dataset.dragged, 300);
      const cell = cancelled ? null : dayAt(e.clientX, e.clientY);
      if (cell?.dataset.date) void drop(key, cell.dataset.date);
    };
    const up = (e) => stop(e, false);
    const cancel = (e) => stop(e, true);
    window.addEventListener("pointermove", move, { passive: false });
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
  });
  // Enter in der Uhrzeit bzw. Dauer speichert den Termin
  document.addEventListener("change", (ev) => {
    const k = ev.target?.dataset?.pcalScheme;
    if (!k) return;
    const r = X.S.planScheme?.range ?? null;
    if (k === "from") openScheme(ev.target.value ? { from: ev.target.value, to: null } : null);
    else if (r) openScheme({ from: r.from, to: ev.target.value || null });
  });
  document.addEventListener("keydown", (ev) => {
    if (ev.key !== "Enter") return;
    const el = ev.target instanceof Element ? ev.target.closest(".pcal-form input") : null;
    if (!el) return;
    ev.preventDefault();
    void save();
  });
}

// ------------------------------------------------------------------ Schema übernehmen

function schemeDaysOf(list) {
  const active = list.filter((p) => !p.archived);
  return active.flatMap((p) =>
    p.days.filter((d) => d.exercises.length > 0).map((d) => ({ key: `${p.id}:${d.id}`, planId: p.id, dayId: d.id, label: active.length > 1 ? `${p.name} · ${d.name}` : d.name })),
  );
}

/** `range` = selbst gewählter Zeitraum (1.411.0, wie PC 1.0.520); ohne = die letzten acht Wochen */
function buildScheme(range = null) {
  const S = X.S;
  const db = buildDb();
  const list = plans();
  const days = schemeDaysOf(list);
  if (!days.length) return { kind: "none" };
  const t = today();
  const doneToday = P.workoutsBetween(db, t, t).length > 0;
  const first = doneToday ? isoPlus(t, 1) : t;
  const ahead = range ? WT().plannedEntries(list, t, isoPlus(t, TS().SCHEME_FROM_DAYS), settingsOf(db)) : [];
  const from = range ? range.from : isoMinus(first, TS().HISTORY_DAYS);
  const limit = isoPlus(from, TS().HISTORY_DAYS);
  const until = range ? range.to || TS().defaultSchemeTo(from, [...ahead.filter((e) => e.slot.date !== null).map((e) => e.date), ...plannedRestOf(db), ...P.workoutsBetween(db, from, t).map((w) => w.date)].filter((d) => d <= limit)) : isoMinus(first, 1);
  const start = range ? TS().schemeStart(until, first) : first;
  const chosen = range ? { from, to: until } : null;
  const end = isoPlus(start, TS().SCHEME_DAYS - 1);
  const candidates = list
    .filter((p) => !p.archived)
    .flatMap((p) => p.days.map((d) => ({ id: `${p.id}:${d.id}`, label: `${p.name} – ${d.name}`, name: d.name, exerciseIds: d.exercises.map((e) => e.exerciseId) })));
  const norm = (s) => String(s ?? "").trim().toLocaleLowerCase("de-DE");
  const matched = P.workoutsBetween(db, from, until).map((w) => {
    const ids = (db.wexByWorkout?.get(w.id) ?? []).map((we) => we.exercise_id);
    const byEx = D.planDayMatch.matchPlanDay(ids, candidates)?.id ?? null;
    const byTitle = candidates.find((c) => norm(c.name) === norm(w.title) || norm(c.label) === norm(w.title))?.id ?? null;
    return { date: w.date, key: byEx ?? byTitle, time: w.start_time ?? null };
  });
  const rest = new Set(CD.dayStatusOf(S.catalog, S.checklists, from, until).map((x) => x.date));
  const history = [];
  for (let d = from; d <= until; d = isoPlus(d, 1)) {
    const own = matched.filter((m) => m.date === d).sort((a, b) => String(a.time ?? "").localeCompare(String(b.time ?? "")));
    // gewählter Zeitraum: ab heute zählen auch geplante Termine
    const keys = own.length ? own.flatMap((m) => (m.key ? [m.key] : [])) : [...new Set(ahead.filter((e) => e.date === d).map((e) => `${e.planId}:${e.dayId}`))];
    history.push({ date: d, keys, other: own.filter((m) => !m.key).length, rest: rest.has(d) });
  }
  const occupied = new Map();
  for (const e of WT().plannedEntries(list, start, end, settingsOf(db))) {
    const o = occupied.get(e.date) ?? { keys: [], rest: false };
    o.keys.push(`${e.planId}:${e.dayId}`);
    occupied.set(e.date, o);
  }
  for (const d of [...plannedRestOf(db), ...CD.dayStatusOf(S.catalog, S.checklists, start, end).map((x) => x.date)]) if (d >= start && d <= end) occupied.set(d, { keys: [], rest: true });
  const scheme = (range ? TS().schemeFromRange : TS().detectScheme)(history, days, start, { occupied });
  if (!scheme) return { kind: "none", range: chosen };
  const labels = new Map(days.map((d) => [d.key, d.label]));
  const times = TS().typicalTimes([
    ...matched.flatMap((m) => (m.key ? [{ key: m.key, time: m.time }] : [])),
    ...ahead.filter((e) => e.date >= from && e.date <= until).map((e) => ({ key: `${e.planId}:${e.dayId}`, time: e.time })),
  ]);
  return { kind: "ok", range: chosen, scheme, times: Object.fromEntries(times), labels: Object.fromEntries(labels) };
}

/** „Erkennen ab … bis“ (1.411.0) */
function schemeRangeHtml(r) {
  const t = today();
  const max = isoPlus(t, TS().SCHEME_FROM_DAYS);
  return `<div class="pcal-scheme__range"><label>Erkennen ab<input type="date" data-pcal-scheme="from" value="${esc(r?.from ?? "")}" min="${isoMinus(t, TS().SCHEME_FROM_DAYS)}" max="${max}"></label>${
    r ? `<label>bis<input type="date" data-pcal-scheme="to" value="${esc(r.to)}" min="${esc(r.from)}" max="${isoPlus(r.from, TS().HISTORY_DAYS)}"></label><button class="linkbtn small" data-act="pcal-scheme">Letzte 8 Wochen</button>` : ""
  }</div><p class="muted small">${r ? "Zählt trainierte und schon geplante Tage in diesem Zeitraum. Ein Restday am Ende gehört dazu, wenn du „bis“ auf ihn stellst." : "Ohne Datum gelten die letzten 8 Wochen. Wähle einen Tag, wenn dein Schema erst ab dort gilt."}</p>`;
}

function openScheme(range = null) {
  try {
    X.S.planScheme = buildScheme(range);
  } catch (e) {
    X.S.planScheme = { kind: "error", text: e.message, range };
  }
  X.rerender();
}

function schemeHtml() {
  const v = X.S.planScheme;
  if (!v) return "";
  const W = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
  if (v.kind !== "ok") {
    return `<section class="pcal-scheme"><h4 class="logs-sub">Schema übernehmen</h4>${schemeRangeHtml(v.range)}<p class="muted small">${v.kind === "error" ? esc(v.text) : v.range ? "In diesem Zeitraum liegt kein Training aus deinen Plänen." : "Kein Schema gefunden – lege zuerst einen Plan mit Trainingstagen und Übungen an."}</p><div class="row-actions"><button class="btn sm ghost" data-act="pcal-scheme-close">Schließen</button></div></section>`;
  }
  const labelOf = (k) => v.labels[k] ?? k;
  const list = v.scheme.entries;
  return `<section class="pcal-scheme"><h4 class="logs-sub">Schema übernehmen</h4>
    ${schemeRangeHtml(v.range)}
    <p class="small">${esc(v.scheme.summary)}</p>
    ${
      list.length
        ? `<ul class="pcal-scheme__list">${list
            .map((e) => `<li class="${e.rest ? "is-rest" : ""}"><b>${W[weekdayOf(e.date) - 1]}</b><span>${esc(TS().describeEntry(e, labelOf))}</span><span class="muted">${esc(e.keys.map((k) => v.times[k]).filter(Boolean).map((x) => `${x} Uhr`).join(", "))}</span></li>`)
            .join("")}</ul>`
        : `<p class="muted small">In den nächsten ${TS().SCHEME_DAYS} Tagen ist schon alles geplant.</p>`
    }
    <p class="muted small card__note">Tage, an denen schon etwas geplant ist, bleiben unverändert. Uhrzeit: die übliche Uhrzeit des Trainingstags aus deinen Einheiten, sonst ohne.</p>
    <div class="row-actions">${list.length ? `<button class="btn sm primary" data-act="pcal-scheme-apply">✓ ${list.length} Tage einplanen</button>` : ""}<button class="btn sm ghost" data-act="pcal-scheme-close">Abbrechen</button></div>
  </section>`;
}

async function applyScheme() {
  const S = X.S;
  const v = S.planScheme;
  if (v?.kind !== "ok") return;
  const db = buildDb();
  const keep = isoMinus(today(), TS().KEEP_PAST_DAYS);
  const added = new Map();
  for (const e of v.scheme.entries)
    for (const key of e.keys) {
      const [planId, dayId] = key.split(":");
      const perPlan = added.get(planId) ?? new Map();
      perPlan.set(dayId, [...(perPlan.get(dayId) ?? []), { weekday: null, date: e.date, time: v.times[key] ?? null }]);
      added.set(planId, perPlan);
    }
  const restDates = v.scheme.entries.filter((e) => e.rest).map((e) => e.date);
  const trainings = v.scheme.entries.reduce((n, e) => n + e.keys.length, 0);
  try {
    for (const [planId, perPlan] of added) {
      const plan = plans().find((p) => p.id === planId);
      if (plan) TR.savePlan(S.catalogRaw, S.train, TS().planWithAddedSlots(plan, perPlan, keep), { uuid: X.uuid, now: new Date(), exercises: allExercises() });
    }
    if (added.size) await persistTrain();
    if (restDates.length) await putSetting(TS().PLANNED_REST_SETTING, JSON.stringify(TS().addPlannedRest(plannedRestOf(db), restDates, keep)));
    S.planScheme = null;
    X.toast(`Schema übernommen: ${trainings} ${trainings === 1 ? "Training" : "Trainings"} und ${restDates.length} ${restDates.length === 1 ? "Restday" : "Restdays"} für die nächsten ${TS().SCHEME_DAYS} Tage geplant.`);
  } catch (e) {
    S.planScheme = { kind: "error", text: e.message };
  }
  X.rerender();
}

async function putSetting(key, value) {
  const S = X.S;
  S.pcsettings = PS.normSync(S.pcsettings);
  const changed = PS.setSetting(S.pcsettings, key, value, buildDb().settings.get(key) ?? null);
  if (changed) await X.store.set("pcsettings", S.pcsettings);
}

/** Kalender der Termine (Training → Pläne → Kalender). */
export function planCalendarHtml() {
  const S = X.S;
  const t = today();
  const ym = S.planMonth ?? { year: Number(t.slice(0, 4)), month: Number(t.slice(5, 7)) };
  const weeks = monthGrid(ym.year, ym.month);
  const first = weeks[0][0].date;
  const last = weeks[weeks.length - 1][6].date;
  const db = buildDb();
  const list = plans();
  const entries = WT().plannedEntries(list, first, last, settingsOf(db));
  const done = new Map();
  let doneList = [];
  try {
    doneList = P.workoutsBetween(db, first, last);
    for (const w of doneList) done.set(w.date, [...(done.get(w.date) ?? []), w]);
  } catch {
    // ohne Einheiten
  }
  // Erledigte Termine nur einmal, als erfasste Einheit (1.258.0, wie PC 1.0.322)
  const match = D.plannedDone.matchPlannedDone(entries, doneList.map((w) => ({ id: w.id, date: w.date, title: w.title ?? "", planDayId: w.plan_day_id ?? null })));
  const byDate = new Map();
  for (const e of entries) if (!match.has(e.key)) byDate.set(e.date, [...(byDate.get(e.date) ?? []), e]);
  // Restday/Krankheit je Tag (Checklisten)
  const off = new Map();
  try {
    for (const x of CD.dayStatusOf(S.catalog, S.checklists, first, last)) off.set(x.date, x.kind);
  } catch {
    // ohne Tageshinweise
  }
  const restPlanned = new Set(plannedRestOf(db));
  ensureDrag();
  const prefix = `${ym.year}-${pad2(ym.month)}`;
  const count = entries.filter((e) => e.date.startsWith(prefix)).length;
  const sel = S.planCalDay && S.planCalDay >= first && S.planCalDay <= last ? S.planCalDay : null;
  const cells = weeks
    .flat()
    .map((c) => {
      const p = byDate.get(c.date) ?? [];
      const w = done.get(c.date) ?? [];
      // Punkte in der Farbe der Rubrik: Ring = geplant, gefüllt = erfasst
      const marks = p.length || w.length ? `<span class="tcal__dots">${p.map((e) => `<i class="pcal-dot pcal--${entryKind(db, list, e)}"></i>`).join("")}${w.map((x) => `<i class="pcal-dot is-done pcal--${workoutKind(db, x)}"></i>`).join("")}</span>` : "";
      const o = off.get(c.date);
      const rp = !o && restPlanned.has(c.date);
      return `<button type="button" class="tcal__day ${c.inMonth ? "" : "is-outside"} ${c.date === t ? "is-today" : ""} ${c.date < t ? "is-past" : ""} ${c.date === sel ? "is-selected" : ""} ${o ? `is-${o}` : ""} ${rp ? "is-rest-planned" : ""}" data-act="pcal-day" data-arg="${c.date}" data-date="${c.date}" aria-label="${fmtDate(c.date)}${o === "rest" ? ", Restday" : o === "sick" ? ", Krankheit" : rp ? ", Restday geplant" : ""}${p.length ? `: ${p.length} ${p.length === 1 ? "Termin" : "Termine"}` : ""}"><span>${c.day}</span>${marks}</button>`;
    })
    .join("");
  const edit = S.planCalEdit;
  let detail = "";
  if (sel) {
    const p = byDate.get(sel) ?? [];
    const w = done.get(sel) ?? [];
    const o = off.get(sel);
    const rp = !o && restPlanned.has(sel);
    detail = `<div class="tcal__detail"><b>${fmtDate(sel)}</b>${o ? `<div class="pcal-rest-planned"><span class="pcal-off pcal--${o}">${o === "rest" ? "Restday" : "Krankheit"}</span><button class="btn sm ghost" data-act="pcal-rest-del" data-arg="${sel}">Entfernen</button></div>` : ""}${rp ? `<div class="pcal-rest-planned"><span class="pcal-off pcal--rest is-planned">Restday (geplant)</span><button class="btn sm ghost" data-act="pcal-rest-del" data-arg="${sel}">Entfernen</button></div>` : ""}${(o || rp) && p.length && shiftState(sel).open > 0 ? `<button class="btn sm block pcal-rest-shift" data-act="pcal-rest-shift" data-arg="${sel}">Geplante Einheiten einen Tag verschieben</button>` : ""}${p
      .map((e) => {
        const open = edit && edit.kind === "edit" && edit.key === e.key;
        return `<button class="train-row tcal__entry pcal--${entryKind(db, list, e)} ${open ? "is-open" : ""}" data-act="pcal-open" data-arg="${esc(e.key)}" data-swipe-edit="pcal-swipe-edit|${esc(e.key)}" data-swipe-del="pcal-swipe-del|${esc(e.key)}" title="Antippen oder nach rechts wischen: bearbeiten · nach links: löschen · am Griff auf einen Tag ziehen"><span class="pcal-grip" data-tile="entry:${esc(e.key)}" aria-hidden="true"></span><span class="train-row__main"><strong>${esc(e.dayName)}</strong><span class="muted small">${esc(e.planName)} · ${e.time ? `${esc(e.time)} Uhr · ` : ""}${e.durationMin} min${e.slot.weekday !== null ? ` · jeden ${WEEKDAYS[e.slot.weekday]}` : ""}</span></span></button>${open ? editForm(edit, e, t) : ""}`;
      })
      .join("")}${w.map((x) => `<button type="button" class="pcal-done pcal--${workoutKind(db, x)}" data-go="detail" data-arg="${esc(x.id)}">✓ ${esc(x.title)}${x.start_time ? ` · ${esc(x.start_time)} Uhr` : ""}<span aria-hidden="true">›</span></button>`).join("")}${
      !p.length && !w.length ? `<span class="muted small">Kein Termin an diesem Tag.</span>` : ""
    }${sel >= t ? `<button class="btn sm" data-act="pcal-new" data-arg="${sel}">+ Training planen</button>` : ""}</div>`;
  }
  return `${moveDialogHtml()}<div class="tcal pcal">${tilesHtml(db, list)}<div class="pcal-month" data-day-swipe="pcal"><div class="tcal__head"><button class="btn sm ghost" data-act="pcal-month" data-arg="-1" aria-label="Vorheriger Monat">‹</button><b>${MONTHS[ym.month - 1]} ${ym.year}</b><button class="btn sm ghost" data-act="pcal-month" data-arg="1" aria-label="Nächster Monat">›</button><span class="muted small">${count} ${count === 1 ? "Termin" : "Termine"}</span></div>
    <div class="tcal__grid">${["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"].map((d) => `<span class="tcal__wd">${d}</span>`).join("")}${cells}</div>
    <p class="muted small pcal-legend"><span><i class="pcal-dot"></i> geplant</span><span><i class="pcal-dot is-done"></i> erfasst</span>${["strength", "cardio", "sport", "mobility"].map((k) => `<span><i class="pcal-dot is-done pcal--${k}"></i> ${esc(KIND().TRAINING_KIND_LABELS[k])}</span>`).join("")}<span><i class="pcal-rest"></i> Restday</span></p></div>${detail}
    ${schemeDaysOf(list).length ? `<div class="pcal-foot"><button class="btn sm" data-act="pcal-scheme">✨ Schema übernehmen</button><span class="muted small">Erkennt dein Trainingsschema – aus den letzten Wochen oder ab einem Tag deiner Wahl – und plant die nächsten ${TS().SCHEME_DAYS} Tage – mit Vorschau, bevor etwas gespeichert wird.</span></div>` : ""}${schemeHtml()}</div>${edit?.kind === "new" ? newForm(edit, list) : ""}`;
}

function editForm(edit, e, t) {
  const weekly = e.slot.weekday !== null;
  return `<div class="pcal-form">
    <div class="row"><label class="field"><span>Tag</span><input type="date" id="pcal-date" value="${esc(edit.date)}"></label><label class="field"><span>Uhrzeit</span><input type="time" id="pcal-time" value="${esc(edit.time)}"></label><label class="field"><span>Dauer (Min.)</span><input type="number" id="pcal-dur" min="5" max="600" step="5" inputmode="numeric" value="${esc(edit.dur)}"></label></div>
    ${weekly ? `<div class="pcal-scope"><label><input type="radio" name="pcal-scope" value="day" ${edit.scope === "day" ? "checked" : ""}> Nur dieser Termin (${shortDate(e.date)})</label><label><input type="radio" name="pcal-scope" value="series" ${edit.scope === "series" ? "checked" : ""}> Jeden ${WEEKDAYS[e.slot.weekday]}</label></div>` : ""}
    ${edit.error ? `<p class="field-error">${esc(edit.error)}</p>` : ""}
    ${
      edit.ask
        ? `<div class="row"><span class="small">${weekly && edit.scope === "day" ? `Training am ${shortDate(e.date)} auslassen?` : "Termin aus dem Plan entfernen?"}</span><button class="btn sm danger" data-act="pcal-del">Ja</button><button class="btn sm ghost" data-act="pcal-ask" data-arg="0">Nein</button></div>`
        : `<div class="row"><button class="btn sm primary" data-act="pcal-save">✓ Speichern</button><button class="btn sm" data-act="pcal-ask" data-arg="1">🗑 Löschen</button>${
            e.date === t && !X.S.active ? `<button class="btn sm" data-act="train-start-plan-day" data-arg="${esc(e.dayId)}">▶ Starten</button>` : ""
          }<button class="btn sm ghost" data-act="pcal-cancel">Abbrechen</button></div>`
    }</div>`;
}

function newForm(edit, list) {
  const opts = list
    .filter((p) => !p.archived)
    .flatMap((p) => p.days.map((d) => ({ key: `${p.id}:${d.id}`, label: `${p.name} · ${d.name}` })));
  const sheet = (body) => `<section class="card pcal-sheet" data-sheet-panel="Training planen" data-close="pcal-cancel|">${body}</section>`;
  if (!opts.length) return sheet(`<p class="muted small">Noch kein Plan mit Trainingstagen.</p>`);
  return sheet(`<div class="pcal-form">
    <p class="pcal-sheet__date"><b>${WEEKDAYS[weekdayOf(edit.date)]}, ${esc(fmtDate(edit.date))}</b></p>
    <label class="field"><span>Trainingstag</span><select id="pcal-daykey">${opts.map((o) => `<option value="${esc(o.key)}" ${o.key === edit.dayKey ? "selected" : ""}>${esc(o.label)}</option>`).join("")}</select></label>
    <div class="row"><label class="field"><span>Geplante Uhrzeit</span><input type="time" id="pcal-time" value="${esc(edit.time)}" enterkeyhint="done"></label><label class="field"><span>Dauer (Min.)</span><input type="number" id="pcal-dur" min="5" max="600" step="5" inputmode="numeric" value="${esc(edit.dur)}" enterkeyhint="done"></label></div>
    <p class="muted small">Ohne Uhrzeit gilt der Termin für den ganzen Tag.</p>
    ${edit.error ? `<p class="field-error">${esc(edit.error)}</p>` : ""}
    <div class="pcal-sheet__acts"><button class="btn primary" data-act="pcal-save">✓ Speichern</button><button class="btn" data-act="pcal-cancel">Abbrechen</button></div></div>`);
}

/** Eingaben des offenen Formulars übernehmen. */
function readForm() {
  const edit = X.S.planCalEdit;
  if (!edit) return null;
  const v = (id) => document.getElementById(id)?.value;
  if (v("pcal-date")) edit.date = v("pcal-date");
  if (v("pcal-time") !== undefined) edit.time = v("pcal-time") ?? "";
  if (v("pcal-dur") !== undefined) edit.dur = v("pcal-dur") ?? "";
  if (v("pcal-daykey")) edit.dayKey = v("pcal-daykey");
  const scope = document.querySelector('input[name="pcal-scope"]:checked')?.value;
  if (scope === "day" || scope === "series") edit.scope = scope;
  return edit;
}

function check(edit) {
  if (edit.time !== "" && !TIME.test(edit.time)) throw new Error("Bitte eine Uhrzeit wie 18:30 angeben.");
  const n = Number(String(edit.dur).replace(",", "."));
  if (!Number.isFinite(n) || n < 5 || n > 600) throw new Error("Dauer: 5 bis 600 Minuten.");
  return Math.round(n);
}

function entryOf(key) {
  const [planId, dayId, idx, date] = String(key).split(":");
  const list = plans();
  const plan = list.find((p) => p.id === planId);
  const day = plan?.days.find((d) => d.id === dayId);
  const slot = day?.slots[Number(idx)];
  if (!plan || !day || !slot) return null;
  return { plan, day, slot, slotIndex: Number(idx), date };
}

function planInput(plan, dayId, slots) {
  return { ...plan, days: plan.days.map((d) => ({ ...d, slots: d.id === dayId ? slots : d.slots.map((s) => ({ ...s })), exercises: d.exercises.map((e) => ({ ...e })) })) };
}

const allExercises = () => [...(X.S.catalog?.exercises ?? []), ...(X.S.localExercises ?? [])];

async function save() {
  const S = X.S;
  const edit = readForm();
  if (!edit) return;
  const db = buildDb();
  const { skips, durations } = settingsOf(db);
  const keepFrom = isoMinus(today(), 30);
  try {
    const dur = check(edit);
    const time = edit.time === "" ? null : edit.time;
    if (edit.kind === "new") {
      const [planId, dayId] = String(edit.dayKey).split(":");
      const plan = plans().find((p) => p.id === planId);
      const day = plan?.days.find((d) => d.id === dayId);
      if (!plan || !day) throw new Error("Bitte einen Trainingstag wählen.");
      TR.savePlan(S.catalogRaw, S.train, planInput(plan, day.id, [...day.slots.map((s) => ({ ...s })), { weekday: null, date: edit.date, time }]), { uuid: X.uuid, now: new Date(), exercises: allExercises() });
      await persistTrain();
      if (dur !== WT().DEFAULT_PLANNED_MIN || durations[day.id] !== undefined) await putSetting(WT().TRAINING_DURATIONS_SETTING, JSON.stringify(WT().setDuration(durations, day.id, dur, edit.date, keepFrom)));
      S.planCalEdit = null;
      X.toast(`„${day.name}“ am ${fmtDate(edit.date)}${time ? ` um ${time} Uhr` : ""} geplant.`);
      return X.rerender();
    }
    const r = entryOf(edit.key);
    if (!r) throw new Error("Der Termin ist nicht mehr im Plan.");
    const weekly = r.slot.weekday !== null;
    if (edit.date !== r.date || time !== r.slot.time) {
      const next = WT().rescheduledSlots(r.day.slots, r.slotIndex, edit.date, time, edit.scope);
      TR.savePlan(S.catalogRaw, S.train, planInput(r.plan, r.day.id, next.slots), { uuid: X.uuid, now: new Date(), exercises: allExercises() });
      await persistTrain();
      if (next.skip) await putSetting(WT().TRAINING_SKIPS_SETTING, JSON.stringify(WT().addSkip(skips, WT().skipKey(r.day.id, r.slot, r.date), keepFrom)));
    }
    if (dur !== WT().plannedDuration(durations, r.day.id, r.date)) {
      const perDay = !weekly || edit.scope === "day";
      await putSetting(WT().TRAINING_DURATIONS_SETTING, JSON.stringify(WT().setDuration(durations, r.day.id, dur, perDay ? edit.date : null, keepFrom)));
    }
    S.planCalEdit = null;
    S.planCalDay = edit.date;
    X.toast(weekly && edit.scope === "series" ? `„${r.day.name}“ jetzt jeden ${WEEKDAYS[weekdayOf(edit.date)]}${time ? ` um ${time} Uhr` : ""}.` : `„${r.day.name}“ am ${fmtDate(edit.date)} gespeichert.`);
  } catch (e) {
    edit.error = e.message;
  }
  X.rerender();
}

async function remove() {
  const S = X.S;
  const edit = readForm();
  if (!edit || edit.kind !== "edit") return;
  const r = entryOf(edit.key);
  if (!r) return;
  const db = buildDb();
  const { skips } = settingsOf(db);
  const onlyDay = r.slot.weekday !== null && edit.scope === "day";
  try {
    if (onlyDay) await putSetting(WT().TRAINING_SKIPS_SETTING, JSON.stringify(WT().addSkip(skips, WT().skipKey(r.day.id, r.slot, r.date), isoMinus(today(), 30))));
    else {
      TR.savePlan(S.catalogRaw, S.train, planInput(r.plan, r.day.id, r.day.slots.filter((_, i) => i !== r.slotIndex)), { uuid: X.uuid, now: new Date(), exercises: allExercises() });
      await persistTrain();
    }
    S.planCalEdit = null;
    X.toast(onlyDay ? `„${r.day.name}“ am ${fmtDate(r.date)} ausgelassen.` : `Termin „${r.day.name}“ aus dem Plan entfernt.`);
  } catch (e) {
    edit.error = e.message;
  }
  X.rerender();
}

/** Termin im Kalender öffnen; `ask` = gleich die Rückfrage zum Löschen zeigen. */
function openEntry(key, ask) {
  const S = X.S;
  const r = entryOf(key);
  if (!r) return;
  const { durations } = settingsOf(buildDb());
  S.planCalEdit = { kind: "edit", key, date: r.date, time: r.slot.time ?? "", dur: String(WT().plannedDuration(durations, r.day.id, r.date)), scope: "day", ask, error: null };
  X.rerender();
  requestAnimationFrame(() => document.querySelector(".tcal__entry.is-open + .pcal-form")?.scrollIntoView({ block: "nearest", behavior: "smooth" }));
}

/** Monat blättern (Pfeile und Wischen, 1.399.0); zeichnet nicht selbst neu */
export function shiftPlanMonth(delta) {
  const S = X.S;
  const t = today();
  const cur = S.planMonth ?? { year: Number(t.slice(0, 4)), month: Number(t.slice(5, 7)) };
  const n = cur.year * 12 + cur.month - 1 + delta;
  S.planMonth = { year: Math.floor(n / 12), month: (n % 12) + 1 };
  S.planCalDay = null;
  S.planCalEdit = null;
}

export const planCalActions = {
  // Dialog „Einheiten verschieben“ (1.358.0)
  "move-pick": (el) => {
    const a = X.S.moveAsk;
    if (!a) return;
    const k = el.dataset.arg;
    a.picked = a.picked.includes(k) ? a.picked.filter((x) => x !== k) : [...a.picked, k];
    X.rerender();
  },
  "move-chain": () => {
    const a = X.S.moveAsk;
    if (!a) return;
    a.chain = !a.chain;
    X.rerender();
  },
  "move-yes": async () => {
    const S = X.S;
    const a = S.moveAsk;
    S.moveAsk = null;
    if (!a) return X.rerender();
    try {
      const sel = document.getElementById("move-target");
      const target = sel?.value || a.target;
      const moved = await applyMove(shiftState(a.date), target, a.picked, a.chain);
      setNotice("ok", RS().moveNotice(moved, target, a.chain));
    } catch (e) {
      setNotice("error", e.message);
    }
    X.rerender();
  },
  "move-no": () => {
    X.S.moveAsk = null;
    X.rerender();
  },
  "shift-undo": async () => {
    try {
      await undoShift();
      setNotice("ok", "Verschieben rückgängig gemacht.");
    } catch (e) {
      setNotice("error", e.message);
    }
    X.rerender();
  },
  "plan-view": (el) => {
    X.S.plansView = el.dataset.arg === "calendar" ? "calendar" : "list";
    try {
      localStorage.setItem("lifespan.plansView", X.S.plansView);
    } catch {
      // nur für diese Sitzung
    }
    X.rerender();
  },
  "pcal-tab": (el) => {
    X.S.prefs.pcalTab = String(el.dataset.arg ?? "");
    void X.store?.set?.("prefs", X.S.prefs);
    X.rerender();
  },
  "pcal-month": (el) => {
    shiftPlanMonth(Number(el.dataset.arg || 0));
    X.rerender();
  },
  "pcal-pick": (el) => {
    if (el.dataset.dragged) return;
    X.S.pcalPick = X.S.pcalPick === el.dataset.arg ? null : el.dataset.arg;
    X.rerender();
  },
  /** 1.282.0 (wie PC 1.0.345): Restday steht schon, Einheiten des Tages nachträglich verschieben */
  "pcal-rest-shift": async (el) => {
    const date = el.dataset.arg;
    try {
      const st = shiftState(date);
      if (st.shifted) {
        X.toast(RS().shiftedNotice(fmtDate(date)));
        return X.rerender();
      }
      if (!st.open) {
        X.toast(`Am ${fmtDate(date)} sind keine offenen Einheiten geplant.`);
        return X.rerender();
      }
      const moved = await applyShift(st, null);
      setNotice("ok", `${moved} ${moved === 1 ? "Einheit" : "Einheiten"} ab ${fmtDate(date)} einen Tag später.`);
    } catch (e) {
      setNotice("error", e.message);
    }
    X.rerender();
  },
  "pcal-rest-del": async (el) => {
    const date = el.dataset.arg;
    const list = plannedRestOf(buildDb());
    if (list.includes(date)) await putSetting(TS().PLANNED_REST_SETTING, JSON.stringify(TS().removePlannedRest(list, date)));
    // eingetragener Restday bzw. Krankheit (1.277.0)
    const off = CD.dayStatusOf(X.S.catalog, X.S.checklists, date, date)[0];
    if (off) await setOff(date, null);
    X.toast(`${off?.kind === "sick" ? "Krankheit" : off ? "Restday" : "Geplanter Restday"} am ${fmtDate(date)} entfernt.`);
    X.rerender();
  },
  "pcal-scheme": () => openScheme(),
  "pcal-scheme-apply": () => applyScheme(),
  "pcal-scheme-close": () => {
    X.S.planScheme = null;
    X.rerender();
  },
  "pcal-day": (el) => {
    if (X.S.pcalPick) return void drop(X.S.pcalPick, el.dataset.arg);
    X.S.planCalDay = X.S.planCalDay === el.dataset.arg ? null : el.dataset.arg;
    X.S.planCalEdit = null;
    X.rerender();
  },
  "pcal-open": (el) => {
    if (el.querySelector(".pcal-grip[data-dragged]")) return;
    const S = X.S;
    const key = el.dataset.arg;
    if (S.planCalEdit?.key === key) {
      S.planCalEdit = null;
      return X.rerender();
    }
    openEntry(key, false);
  },
  // Wischen (1.271.0, wie Mahlzeiten im Tagesverlauf): rechts = bearbeiten, links = löschen mit Rückfrage
  "pcal-swipe-edit": (el) => openEntry(el.dataset.arg, false),
  "pcal-swipe-del": (el) => openEntry(el.dataset.arg, true),
  "pcal-new": (el) => {
    // vorausgefüllt wie nach dem Ablegen einer Kachel: erster Trainingstag mit seiner letzten Uhrzeit
    const first = plans().filter((p) => !p.archived).flatMap((p) => p.days.map((d) => `${p.id}:${d.id}`))[0] ?? "";
    X.S.planCalEdit = { kind: "new", date: el.dataset.arg, dayKey: first, time: first ? lastTime(plans(), first) : "", dur: String(WT().DEFAULT_PLANNED_MIN), error: null };
    X.rerender();
  },
  "pcal-ask": (el) => {
    const edit = readForm();
    if (edit) edit.ask = el.dataset.arg === "1";
    X.rerender();
  },
  "pcal-cancel": () => {
    X.S.planCalEdit = null;
    X.rerender();
  },
  "pcal-save": () => save(),
  "pcal-del": () => remove(),
};

/** Liste oder Kalender (gemerkt im Browser). */
export function plansView() {
  const S = X.S;
  if (!S.plansView) {
    try {
      S.plansView = localStorage.getItem("lifespan.plansView") === "calendar" ? "calendar" : "list";
    } catch {
      S.plansView = "list";
    }
  }
  return S.plansView;
}
