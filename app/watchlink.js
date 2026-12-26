// Jumyō Stark Prinzip Mobil – Trainings der Uhr in der Einheit (1.257.0, wie PC 1.0.321 `repo/wearable_link.rs`).
//
// - In einer Einheit (laufend, nachgetragen oder bearbeitet) lässt sich ein Training der Uhr desselben Tages
//   zuordnen; es steht dann unter „Übungen“. Leere Felder (Beginn, Dauer) kommen aus der Uhr. Eine Einheit, die
//   es noch nicht gibt (Nachtragen, laufendes Training), merkt sich die Wahl und ordnet beim Speichern zu.
// - Die bisherige Einheit des Trainings verschwindet, wenn sie automatisch angelegt und unverändert ist.
//   „Zuordnung lösen“ gibt dem Training wieder eine eigene, automatisch angelegte Einheit.
// - Neue Trainings aus dem Polar-Datenexport am Handy bekommen wie am PC von selbst eine Einheit
//   (`autoAdoptNew`): Begann am selben Tag eine Einheit höchstens 20 Minuten früher oder später, wird zugeordnet.
// - Seit 1.258.0 (wie PC 1.0.322): „In Übung übernehmen“ schreibt die Werte eines zugeordneten Trainings in eine
//   Cardio-Übung der Einheit (alle Werte von der Uhr; bei mehreren Blöcken nur Puls und kcal in Block 1).
// Die Verknüpfung (`wearable_exercise.workout_id`) geht über paritydata.js mit „An den PC senden“ zurück.

import * as C from "./core.js";
import * as D from "./pcdomain.js";
import * as PR from "./paritydata.js";
import * as TR from "./trainingdata.js";
import { X, buildDb } from "./diary.js";
import { refreshCatalog, saveNow } from "./appbase.js";
import { bestExercise, workoutFromWatch } from "./watchparity.js";

const L = () => D.watchLink;
const esc = (v) => X.esc(v);
const camel = (row) => Object.fromEntries(Object.entries(row).map(([k, v]) => [k.replace(/_([a-z])/g, (_, c) => c.toUpperCase()), v]));

/** Einheit als Zeile wie am PC (vom PC oder vom Handy). */
function workoutRow(db, id) {
  if (!id) return null;
  return (db.workouts ?? []).find((w) => w.id === id) ?? null;
}

function metaOf(row) {
  return { notes: row?.notes ?? null, createdAt: row?.created_at ?? null, updatedAt: row?.updated_at ?? null };
}

/** Trainings der Uhr eines Tages mit Zuordnung (wie `day_trainings` am PC). */
export function dayTrainings(date, db = buildDb()) {
  return (X.S.catalog?.pc?.wearable_exercise ?? [])
    .filter((r) => r.date === date && r.id && !r.hidden)
    .sort((a, b) => String(a.start_time ?? "").localeCompare(String(b.start_time ?? "")))
    .map((r) => {
      const w = workoutRow(db, r.workout_id);
      return L().dayTrainingOf(camel(r), w ? { id: w.id, title: w.title ?? "Einheit", auto: L().isUntouchedAuto(metaOf(w)) } : null);
    });
}

/** Neue Einheit für ein Training der Uhr (automatisch angelegt): Kraft ohne Übungen, sonst Cardio mit Block. */
export function autoWorkoutFor(raw, db = buildDb(), now = new Date()) {
  const model = camel(raw);
  const strength = L().isStrengthSport(model.sport, model.detailedSport);
  const ex = strength ? null : bestExercise(db, model);
  const base = ex ? workoutFromWatch(model, ex.id, now) : { ...workoutFromWatch(model, "x", now), exercises: [] };
  const notes = [`${L().AUTO_NOTE} (${model.source})`];
  const load = model.trainingLoad ?? model.cardioLoad ?? null;
  if (load !== null && load !== undefined) notes.push(`Trainingsbelastung ${Math.round(load)}`);
  return { ...base, title: strength ? `Krafttraining (${model.source})` : base.title, notes: notes.join(" · ") };
}

/** Einheit entfernen wie „Training löschen“ (vom PC bzw. schon gesendet: mit Löschvermerk). */
async function removeWorkout(id) {
  const S = X.S;
  const own = S.workouts.find((w) => w.id === id);
  if (!own || own.exported || own.fromPc) {
    TR.markWorkoutDeleted(S.train, id, new Date());
    await X.store.set("train", S.train);
  }
  S.workouts = S.workouts.filter((w) => w.id !== id);
}

/**
 * Zuordnen (`workoutId`) bzw. lösen (`null`). Rückgabe wie am PC: { removedAuto, keptChanged, created }.
 * Speichert die Ablagen; die Oberfläche zeichnet der Aufrufer neu.
 */
export async function assignWatch(watchId, workoutId) {
  const S = X.S;
  const db = buildDb();
  const raw = (S.catalog?.pc?.wearable_exercise ?? []).find((r) => r.id === watchId);
  if (!raw) throw new Error("Dieses Training der Uhr gibt es nicht mehr.");
  const res = { removedAuto: false, keptChanged: null, created: null };
  const old = workoutRow(db, raw.workout_id);
  if ((old?.id ?? null) === workoutId) return res;
  if (workoutId === null && old && L().isAutoWorkout(metaOf(old))) return res;
  let target = workoutId;
  if (target === null) {
    const w = autoWorkoutFor(raw, db);
    // „Zuordnung lösen“ ist Absicht: als geändert merken, damit `mergeWatchDoubles` sie nicht wieder zuordnet
    w.updatedAt = C.isoNow(new Date(Date.now() + 1000));
    S.workouts.push(w);
    target = w.id;
    res.created = w.id;
  }
  S.parity = PR.normParity(S.parity);
  PR.putRow(S.parity, "wearable_exercise", { ...raw, workout_id: target });
  if (old) {
    if (L().isUntouchedAuto(metaOf(old))) {
      await removeWorkout(old.id);
      res.removedAuto = true;
    } else if (L().isAutoWorkout(metaOf(old))) res.keptChanged = old.id;
  }
  await X.store.set("parity", S.parity);
  await saveNow();
  refreshCatalog();
  return res;
}

/** Neue Trainings (IDs aus dem Polar-Datenexport am Handy): zuordnen bzw. Einheit anlegen. */
export async function autoAdoptNew(ids) {
  const S = X.S;
  const rep = { created: 0, linked: 0 };
  if (!ids?.length) return rep;
  refreshCatalog();
  S.parity = PR.normParity(S.parity);
  for (const id of ids) {
    const db = buildDb();
    const raw = (S.catalog?.pc?.wearable_exercise ?? []).find((r) => r.id === id);
    if (!raw || workoutRow(db, raw.workout_id)) continue;
    const list = (db.workouts ?? []).map((w) => ({ id: w.id, date: w.date, startTime: w.start_time ?? null }));
    const match = L().matchingWorkout(list, raw.date, L().startClock(raw.start_time));
    let target = match;
    if (!target) {
      const w = autoWorkoutFor(raw, db);
      S.workouts.push(w);
      target = w.id;
      rep.created += 1;
    } else rep.linked += 1;
    PR.putRow(S.parity, "wearable_exercise", { ...raw, workout_id: target });
    refreshCatalog();
  }
  await X.store.set("parity", S.parity);
  await saveNow();
  refreshCatalog();
  return rep;
}

/** Vor dem Löschen einer doppelten Einheit: ihre Trainings der Uhr der verbleibenden zuordnen (1.389.0). */
export async function moveWatchTo(fromId, toId) {
  const ids = (X.S.catalog?.pc?.wearable_exercise ?? []).filter((r) => r.id && r.workout_id === fromId).map((r) => r.id);
  for (const id of ids) await assignWatch(id, toId);
}

/** So weit zurück räumt `mergeWatchDoubles` auf (Tage) */
const DOUBLE_DAYS = 60;

/**
 * Trainings der Uhr, die als eigene automatische Einheit neben der selbst eingetragenen stehen, dieser zuordnen
 * (1.389.0, Meldung 26.12.2026: „Cycling (Polar)“ neben der Morgenroutine). Der Abgleich beim Abruf findet sie
 * nur, wenn die Einheit da schon eingetragen ist. Entfernt werden nur unveränderte automatische Einheiten.
 * Rückgabe: Anzahl der zugeordneten Trainings.
 */
export async function mergeWatchDoubles(now = new Date()) {
  const S = X.S;
  const rows = S.catalog?.pc?.wearable_exercise ?? [];
  if (!rows.length) return 0;
  const DW = D.workoutDuplicates;
  const from = D.trends.shiftDays(C.localDate(now), -DOUBLE_DAYS);
  const db = buildDb();
  const recent = (db.workouts ?? []).filter((w) => w.date >= from);
  const autoIds = new Set(recent.filter((w) => L().isAutoWorkout(metaOf(w))).map((w) => w.id));
  if (!autoIds.size) return 0;
  const byId = new Map(recent.map((w) => [w.id, w]));
  const trainings = rows
    .filter((r) => r.id && !r.hidden && r.date >= from && autoIds.has(r.workout_id))
    .map((r) => ({ id: r.id, date: r.date, start: L().startClock(r.start_time), workoutId: r.workout_id, workoutAuto: L().isUntouchedAuto(metaOf(byId.get(r.workout_id))) }));
  const workouts = recent.map((w) => ({ id: w.id, date: w.date, title: w.title ?? "", startTime: w.start_time ?? null, durationMin: w.duration_min ?? null, status: w.status ?? "done" }));
  const own = DW.parseIdList(db.settings?.get?.(DW.WATCH_OWN_SETTING));
  // die gerade geöffnete Einheit bleibt, wie sie ist
  const open = S.active?.editOf ?? null;
  let n = 0;
  for (const x of DW.watchDoubles(trainings, workouts, autoIds, own)) {
    const t = trainings.find((y) => y.id === x.trainingId);
    if (open !== null && open === t?.workoutId) continue;
    await assignWatch(x.trainingId, x.workoutId);
    n += 1;
  }
  return n;
}

/** Aufräumen mit Text für die Meldung („“ = nichts zu tun, auch bei einem Fehler). */
export async function mergeDoublesText() {
  try {
    const n = await mergeWatchDoubles();
    return n ? `${n} ${n === 1 ? "Training der Uhr" : "Trainings der Uhr"} der eingetragenen Einheit zugeordnet` : "";
  } catch {
    return "";
  }
}

/** Text für den Bericht des Datenexports. */
export function autoAdoptText(rep) {
  const parts = [];
  if (rep.created) parts.push(`${rep.created} ${rep.created === 1 ? "Training der Uhr" : "Trainings der Uhr"} als Einheit unter Training`);
  if (rep.linked) parts.push(`${rep.linked} ${rep.linked === 1 ? "Training der Uhr" : "Trainings der Uhr"} einer eingetragenen Einheit zugeordnet`);
  return parts.length ? `Ergänzt: ${parts.join(", ")}.` : "";
}

/** Gibt es die Einheit schon (gespeichert, vom PC oder vom Handy)? Sonst wird beim Speichern zugeordnet. */
function savedId(w, db) {
  const id = w.editOf ?? w.id;
  if (w.backfill) return null;
  return workoutRow(db, id) ? id : null;
}

/** Abschnitt „Training der Uhr“ in der Einheit (unter den Übungen). Leer, wenn es an dem Tag keines gibt. */
export function watchLinkHtml(w) {
  const db = buildDb();
  const list = dayTrainings(w.date, db);
  if (!list.length) return "";
  const own = savedId(w, db);
  const pending = w.watchLink ?? null;
  const linked = list.filter((t) => (own !== null && t.workoutId === own) || t.id === pending);
  const others = list.filter((t) => !linked.includes(t));
  const note = X.S.watchLinkNote ? `<p class="muted small" role="status">${esc(X.S.watchLinkNote)}</p>` : "";
  const targets = cardioTargets(w);
  const applySel = (t) =>
    targets.length
      ? `<select class="watch-link__apply" data-wl="apply" data-arg="${esc(t.id)}" aria-label="${esc(`Werte von ${t.label} in eine Übung übernehmen`)}"><option value="">In Übung übernehmen …</option>${targets.map((x) => `<option value="${x.index}">${esc(x.name)}</option>`).join("")}</select>`
      : "";
  return `<section class="card watch-link"><h3>Training der Uhr</h3>
    ${linked
      .map(
        (t) => `<div class="watch-link__row"><span class="watch-link__name"><strong>⌚ ${esc(t.label)} (${esc(t.source)})</strong><span class="muted small">${esc(L().watchFacts(t))}</span></span>${applySel(t)}${
          t.id === pending && (own === null || t.workoutId !== own)
            ? `<button class="linkbtn" data-act="wl-drop">Nicht zuordnen</button>`
            : t.workoutAuto
              ? ""
              : `<button class="linkbtn" data-act="wl-release" data-arg="${esc(t.id)}">Zuordnung lösen</button>`
        }</div>`,
      )
      .join("")}
    ${pending && linked.some((t) => t.id === pending && (own === null || t.workoutId !== own)) ? `<p class="muted small">Wird beim Speichern der Einheit zugeordnet.</p>` : ""}
    ${
      others.length
        ? `<div class="field"><label for="wl-pick">Training der Uhr zuordnen</label><select id="wl-pick" data-wl="pick"><option value="">wählen …</option>${others
            .map((t) => `<option value="${esc(t.id)}">${esc(L().watchChoiceLabel(t))}</option>`)
            .join("")}</select><p class="muted small card-info">Steht dann unter den Übungen; Puls und Zonen kommen aus der Uhr, leere Felder (Beginn, Dauer) werden gefüllt. Eine automatisch angelegte, unveränderte Einheit dieses Trainings verschwindet.</p></div>`
        : ""
    }${note}</section>`;
}

/** Hat die Einheit ein Training der Uhr (gemerkt oder schon zugeordnet)? Dann darf sie ohne eigenen Satz sein. */
export function watchLinkedTo(w) {
  if (!w) return false;
  if (w.watchLink) return true;
  const id = w.editOf ?? w.id;
  return (X.S.catalog?.pc?.wearable_exercise ?? []).some((r) => r.workout_id === id);
}

/** Zugeordnete Trainings der Uhr einer gespeicherten Einheit (nur Anzeige, z. B. in der Ansicht der Einheit). */
export function watchLinkedListHtml(workoutId, date) {
  const list = dayTrainings(date).filter((t) => t.workoutId === workoutId);
  return list
    .map(
      (t) =>
        `<section class="card watch-link"><div class="watch-link__row"><span class="watch-link__name"><strong>⌚ ${esc(t.label)} (${esc(t.source)})</strong><span class="muted small">Training der Uhr · ${esc(L().watchFacts(t))}</span></span></div></section>`,
    )
    .join("");
}

/**
 * Leere Felder der Einheit aus der Uhr füllen (Handy-Felder: startTime „HH:MM“, durationMin Zahl) und – wie am PC –
 * den ersten Block einer Cardio-Übung, solange er leer ist (Dauer, Strecke, Ø/max Puls, kcal).
 */
function fillActive(w, t) {
  const filled = L().fillFromWatch({ startTime: w.startTime ?? "", durationMin: w.durationMin == null ? "" : String(w.durationMin) }, t);
  if (w.editOf) {
    if (filled.startTime) w.startTime = filled.startTime;
    if (filled.durationMin !== "") w.durationMin = Number(filled.durationMin);
  }
  const exs = C.allExercises(X.S.catalog, X.S.localExercises ?? []);
  const isCardio = (id) => (exs.find((e) => e.id === id)?.category ?? "strength") === "cardio";
  const cardio = w.exercises.filter((e) => isCardio(e.exerciseId));
  if (cardio.length !== 1) return;
  const set = cardio[0].sets[0];
  if (!set || set.durationSeconds != null || set.distanceM != null) return;
  const v = L().cardioFromWatch(t);
  set.durationSeconds = v.durationS;
  set.distanceM = v.distanceM;
  set.extra = { ...(set.extra ?? {}), ...(v.hrAvg !== null ? { hr_avg: v.hrAvg } : {}), ...(v.hrMax !== null ? { hr_max: v.hrMax } : {}), ...(v.kcal !== null ? { device_kcal: v.kcal } : {}) };
  set.isDone = true;
}

/** Cardio-Übungen der Einheit (Index in `w.exercises`, Name). */
function cardioTargets(w) {
  const exs = C.allExercises(X.S.catalog, X.S.localExercises ?? []);
  return (w.exercises ?? []).flatMap((e, index) => {
    const ex = exs.find((x) => x.id === e.exerciseId);
    return ex && (ex.category ?? "strength") === "cardio" ? [{ index, name: ex.name }] : [];
  });
}

/**
 * Werte eines Trainings der Uhr in eine Übung übernehmen (wie `applyWatchToExercise` am PC): ein Block → Dauer,
 * Strecke (nur wenn gemessen), Ø/max Puls, kcal überschreiben und erledigt; mehrere Blöcke → nur Puls und kcal in
 * Block 1. Rückgabe: true = mehrere Blöcke.
 */
export function applyToExercise(w, index, t) {
  const e = w.exercises?.[index];
  if (!e) return false;
  if (!e.sets.length) e.sets.push(C.newSet());
  const set = e.sets[0];
  const v = L().cardioFromWatch(t);
  const multi = e.sets.length > 1;
  if (!multi) {
    if (v.durationS !== null) set.durationSeconds = v.durationS;
    if (v.distanceM !== null) set.distanceM = v.distanceM;
    set.isDone = true;
  }
  set.extra = { ...(set.extra ?? {}), ...(v.hrAvg !== null ? { hr_avg: v.hrAvg } : {}), ...(v.hrMax !== null ? { hr_max: v.hrMax } : {}), ...(v.kcal !== null ? { device_kcal: v.kcal } : {}) };
  return multi;
}

/** Auswahl im Abschnitt; true = behandelt. */
export function watchLinkChange(el) {
  if (el.dataset?.wl === "apply" && el.value !== "") {
    void applyChosen(el.dataset.arg, Number(el.value));
    return true;
  }
  if (el.dataset?.wl !== "pick" || !el.value) return false;
  void choose(el.value);
  return true;
}

async function applyChosen(id, index) {
  const S = X.S;
  const w = S.active;
  if (!w) return;
  const t = dayTrainings(w.date).find((x) => x.id === id);
  const target = cardioTargets(w).find((x) => x.index === index);
  if (!t || !target) return;
  const multi = applyToExercise(w, index, t);
  S.watchLinkNote = L().applyMessage(t.label, target.name, multi);
  await saveNow();
  X.rerender();
}

async function choose(id) {
  const S = X.S;
  const w = S.active;
  if (!w) return;
  const db = buildDb();
  const t = dayTrainings(w.date, db).find((x) => x.id === id);
  if (!t) return;
  fillActive(w, t);
  const own = savedId(w, db);
  try {
    if (own) {
      S.watchLinkNote = L().assignMessage(await assignWatch(id, own), false);
    } else {
      w.watchLink = id;
      S.watchLinkNote = null;
      await saveNow();
    }
  } catch (e) {
    S.watchLinkNote = e.message ?? String(e);
  }
  X.rerender();
}

/** Nach dem Speichern einer Einheit: gemerktes Training der Uhr zuordnen. Rückgabe: Meldung oder "". */
export async function applyPendingWatch(watchId, workoutId) {
  if (!watchId) return "";
  try {
    return L().assignMessage(await assignWatch(watchId, workoutId), false);
  } catch (e) {
    return `Das Training der Uhr konnte nicht zugeordnet werden: ${e.message ?? e}`;
  }
}

export const watchLinkActions = {
  "wl-drop": async () => {
    if (!X.S.active) return;
    X.S.active.watchLink = null;
    await saveNow();
    X.rerender();
  },
  "wl-release": async (el) => {
    try {
      X.S.watchLinkNote = L().assignMessage(await assignWatch(el.dataset.arg, null), true);
    } catch (e) {
      X.S.watchLinkNote = e.message ?? String(e);
    }
    X.rerender();
  },
};
