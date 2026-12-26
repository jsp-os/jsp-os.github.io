// Jumyō Stark Prinzip Mobil – Training: Aktionen, Eingaben und Auswahlfelder (aus training.js, 1.75.0).
import { primeSubFor } from "./primemode.js";
import * as D from "./pcdomain.js";
import * as P from "./pcdb.js";
import * as TR from "./trainingdata.js";
import { today } from "./diary.js";
import { checkBackfill, openBackfill } from "./backfillform.js";
import { lastWorkoutCoach, statsActions, statsChange } from "./trainingstats.js";
import { dbActions, dbChange, dbInput } from "./trainingdb.js";
import { offShift, openMove, planCalActions } from "./plancalendar.js";
import { mobilityProgramActions } from "./mobprograms.js";
import { adoptWorkout, applyDay, failed, FIRST_WEEKS, fmtDate, groupOfTab, MORE_WEEKS, neatActDrafts, neatActListed, neatDraftNow, persistTrain, setNotice, sittingOf, TRAINING_GROUPS, updateNeatLive, X } from "./training.js";
import * as BD from "./bodydata.js";
import { addPlanExercise, isCardioCheck, planPickerResults, syncPlanInputs } from "./trainingplans.js";
import { autosaveNow } from "./autosave.js";
import { keepWatchSteps } from "./stepsconfirm.js";
import { refreshCatalog, saveNow, saveSoon } from "./appbase.js";
import { buildDb } from "./diary.js";
import { onBridgeSaved, sessionsOn } from "./recsessview.js";

// ------------------------------------------------------------------ Aktionen

export const trainingActions = {
  // „Letztes Training“: iCoach-Kommentar erstellen (1.289.0)
  "lw-coach": (el) => lastWorkoutCoach(el.dataset.arg),
  ...statsActions,
  ...dbActions,
  ...planCalActions,
  ...mobilityProgramActions,
  // Gruppe der Reiterleiste: zuletzt gewählter Unterreiter dieser Gruppe, sonst der erste (1.72.0)
  "train-group": (el) => {
    const S = X.S;
    const group = TRAINING_GROUPS.find(([g]) => g === el.dataset.arg);
    if (!group) return;
    const last = S.trainSub?.[group[0]];
    const wanted = group[2].some(([v]) => v === last) ? last : group[2][0][0];
    // Prime (1.219.0): Auswertung öffnet „Verlauf“
    trainingActions["train-tab"]({ dataset: { arg: primeSubFor("training", group[2], wanted) } });
  },
  "train-tab": (el) => {
    const S = X.S;
    syncPlanInputs();
    S.trainTab = el.dataset.arg;
    S.trainSub = { ...(S.trainSub ?? {}), [groupOfTab(S.trainTab)[0]]: S.trainTab };
    S.trainNotice = null;
    S.trainErrors = {};
    X.rerender();
  },
  "train-start-day": () => X.startPlanDay(X.S.trainPlanDay),
  "train-sort-dir": () => {
    const S = X.S;
    const cur = S.trainSort ?? D.workoutList.DEFAULT_WORKOUT_SORT;
    S.trainSort = { key: cur.key, direction: cur.direction === "asc" ? "desc" : "asc" };
    X.rerender();
  },
  "train-start-plan-day": (el) => X.startPlanDay(el.dataset.arg),
  // „Heute: … starten“ bzw. „Leichter starten (−20 %)“ (1.185.0)
  "train-start-today": (el) => X.startPlanDay(el.dataset.arg, el.dataset.light === "1"),
  // Auswahl „Trainingstag oder Cardio“ auf- und zuklappen (bleibt für die Sitzung).
  // Mit Argument (Kachel „Trainingstag“ bzw. „Cardio“, 06.12.2026) klappt sie auf und das
  // passende Feld bekommt den Schreibzeiger – sonst sucht man es unter der Karte.
  "train-more": (el) => {
    const ziel = el?.dataset?.arg || "";
    X.S.trainMore = ziel ? true : !X.S.trainMore;
    X.rerender();
    if (!ziel) return;
    setTimeout(() => {
      const feld = document.getElementById("w-from-plan");
      if (!feld) return;
      feld.scrollIntoView({ block: "center" });
      feld.focus();
    }, 0);
  },
  // 1.287.0 (wie PC): erst fragen, was an dem Tag war – Trainingstag, frei, Restday, Krankheit
  "train-backfill": () => openBackfill(today()),
  // Kalender der Einheiten (1.103.0)
  "train-backfill-on": (el) => openBackfill(el.dataset.arg || today()),
  // „Training nachtragen“ in der Startkarte (1.295.0): Formular mit dem geplanten Trainingstag vorbelegt
  "train-backfill-plan": (el) => openBackfill(today(), el.dataset.arg),
  "bf-kind": (el) => {
    if (!X.S.backfillForm) return;
    X.S.backfillForm.kind = el.dataset.arg;
    X.S.backfillForm.error = null;
    X.rerender();
  },
  // Kalender in „Nachtragen“ (1.288.0): Tag wählen, vier Wochen vor/zurück
  "bf-day": (el) => {
    const f = X.S.backfillForm;
    if (!f || el.dataset.arg > today()) return;
    f.date = el.dataset.arg;
    f.error = null;
    X.rerender();
  },
  "bf-page": (el) => {
    const f = X.S.backfillForm;
    if (!f) return;
    f.page = Math.min(0, (f.page ?? 0) + Number(el.dataset.arg || 0));
    X.rerender();
  },
  "bf-rpe": (el) => {
    const f = X.S.backfillForm;
    if (!f) return;
    const n = Number(el.dataset.arg);
    f.rpe = f.rpe === n ? null : n;
    X.rerender();
  },
  "bf-cancel": () => {
    X.S.backfillForm = null;
    X.go("training");
  },
  "bf-go": async () => {
    const S = X.S;
    const f = S.backfillForm;
    if (!f) return X.go("training");
    const errors = checkBackfill(f);
    if (errors.length) {
      f.error = errors;
      return X.rerender();
    }
    if (f.kind === "rest" || f.kind === "sick") {
      S.backfillForm = null;
      await applyDay(f.date, f.kind);
      return X.go("training");
    }
    S.backfillForm = null;
    await X.startBackfill(f.date, null, { planDayId: f.kind === "plan" ? f.dayId : null, startTime: f.startTime, durationMin: f.durationMin, rpe: f.rpe });
  },
  // Wochenübersicht: Vorwoche / Folgewoche (06.12.2026)
  "train-week": (el) => {
    X.S.trainWeek = Math.min(0, (Number(X.S.trainWeek ?? 0) || 0) + Number(el.dataset.arg || 0));
    X.rerender();
  },
  "train-cal-month": (el) => {
    const t = today();
    const cur = X.S.trainMonth ?? { year: Number(t.slice(0, 4)), month: Number(t.slice(5, 7)) };
    const n = cur.year * 12 + cur.month - 1 + Number(el.dataset.arg || 0);
    X.S.trainMonth = { year: Math.floor(n / 12), month: (n % 12) + 1 };
    X.S.trainCalDay = null;
    X.rerender();
  },
  "train-cal-day": (el) => {
    X.S.trainCalDay = X.S.trainCalDay === el.dataset.arg ? null : el.dataset.arg;
    X.rerender();
  },
  "train-cardio": () => X.startCardio(X.S.trainCardio),
  // „Cardio erfassen“ (1.257.0, wie PC 1.0.321): Übung und Art in der Einheit wählen
  "train-cardio-pick": () => X.startCardioPick(),
  "train-open": (el) => X.openWorkout(el.dataset.arg),
  // „Verschieben“ über den Einheiten des Tages (1.358.0, wie PC 1.0.421)
  "train-move": () => openMove(today()),
  // Ältere Wochen der Liste (1.379.0, vorher Tage)
  "train-more-weeks": () => {
    X.S.trainWeeks = (X.S.trainWeeks ?? FIRST_WEEKS) + MORE_WEEKS;
    X.rerender();
  },
  // Herzfrequenz der Einheit ein-/ausklappen (1.44.0)
  "train-heart": (el) => {
    X.S.trainHeart = X.S.trainHeart === el.dataset.arg ? null : el.dataset.arg;
    X.rerender();
  },
  "train-day": async (el) => {
    try {
      const kind = el.dataset.arg || null;
      X.S.shiftUndo = null;
      // 1.358.0 (wie PC 1.0.421): ohne Rückfrage – offene Einheiten von heute rücken sofort einen Tag weiter
      if (!kind || !(await offShift(today(), kind))) await applyDay(today(), kind);
    } catch (e) {
      setNotice("error", e.message);
    }
    X.rerender();
  },
  "train-day-clear": async (el) => {
    if (!X.confirmTwice(el, "Nochmal tippen: entfernen")) return;
    try {
      await applyDay(el.dataset.arg, null);
    } catch (e) {
      setNotice("error", e.message);
    }
    X.rerender();
  },
  // Doppelte Einheiten (1.389.0): eine löschen (wie „Training löschen“) bzw. bewusst behalten
  "dup-del": async (el) => {
    if (!X.confirmTwice(el, "Nochmal tippen")) return;
    const S = X.S;
    const id = el.dataset.arg;
    // Trainings der Uhr gehen auf die verbleibende Einheit über
    if (el.dataset.twin) await (await import("./watchlink.js")).moveWatchTo(id, el.dataset.twin);
    const own = S.workouts.find((w) => w.id === id);
    if (!own || own.exported || own.fromPc) {
      TR.markWorkoutDeleted(S.train, id, new Date());
      await X.store.set("train", S.train);
    }
    S.workouts = S.workouts.filter((w) => w.id !== id);
    await saveNow();
    refreshCatalog();
    X.toast("Doppelte Einheit gelöscht.");
    X.rerender();
  },
  "dup-keep": async (el) => {
    X.S.prefs.workoutDoubleKeep = [...(X.S.prefs.workoutDoubleKeep ?? []), el.dataset.arg].slice(-50);
    await saveNow();
    X.rerender();
  },
  "train-dialog-close": () => {
    X.S.trainDialog = null;
    X.rerender();
  },
  // NEAT
  "train-neat-day": (el) => {
    const S = X.S;
    const d = P.addDays(S.trainNeatDate ?? today(), Number(el.dataset.arg));
    if (d > today()) return;
    S.trainNeatDate = d;
    S.trainNeatDraft = null;
    S.trainNeatActs = null;
    S.trainNotice = null;
    S.trainErrors = {};
    X.rerender();
  },
  "train-neat-pick": (el) => {
    const S = X.S;
    S.trainNeatDate = el.dataset.arg;
    S.trainNeatDraft = null;
    S.trainNeatActs = null;
    S.trainNotice = null;
    S.trainErrors = {};
    X.rerender();
    requestAnimationFrame(() => document.getElementById("neat-title")?.scrollIntoView({ block: "start", behavior: "smooth" }));
  },
  "train-weigh-ok": (el) => {
    const S = X.S;
    S.trainWeighDismissed = [...(S.trainWeighDismissed ?? []), el.dataset.arg];
    X.rerender();
  },
  // Tätigkeiten der Alltagsbewegung (05.12.2026)
  // Seit 1.255.0: „Hinzufügen“ legt die neue Tätigkeit oben an und speichert sofort
  "train-act-add": () => {
    const S = X.S;
    const date = S.trainNeatDate ?? today();
    const listed = neatActListed(date);
    const items = neatActDrafts(date);
    S.trainNeatDraft = neatDraftNow();
    S.trainNeatActs = { date, items: [...items.slice(0, listed + 1), D.neatActivities.emptyActivityDraft()], listed: listed + 1 };
    S.trainNeatOpen = [];
    return trainingActions["train-neat-save"]();
  },
  "train-act-open": (el) => {
    const S = X.S;
    const i = Number(el.dataset.arg);
    const open = new Set(S.trainNeatOpen ?? []);
    if (open.has(i)) open.delete(i);
    else open.add(i);
    S.trainNeatDraft = neatDraftNow();
    S.trainNeatOpen = [...open];
    X.rerender();
  },
  // NEAT ↔ Recovery (1.278.0): Recovery-Formular unter der Tätigkeit öffnen
  "nrs-open": (el) => {
    const S = X.S;
    const date = S.trainNeatDate ?? today();
    const i = Number(el.dataset.arg);
    S.trainNeatDraft = neatDraftNow();
    const a = neatActDrafts(date)[i];
    const d = a ? D.recoveryLink.draftFromActivity(a, date) : null;
    if (!d) return;
    S.rsDraft = d;
    S.rsErrors = {};
    S.rsMsg = null;
    S.rsBridge = { date, index: i, label: a.label.trim() };
    X.rerender();
  },
  "train-act-del": (el) => {
    const S = X.S;
    const date = S.trainNeatDate ?? today();
    const i = Number(el.dataset.arg);
    const listed = neatActListed(date);
    S.trainNeatDraft = neatDraftNow();
    S.trainNeatActs = { date, items: neatActDrafts(date).filter((_, j) => j !== i), listed: Math.max(0, listed - (i < listed ? 1 : 0)) };
    S.trainNeatOpen = [];
    S.trainErrors = {};
    X.rerender();
  },
  "train-neat-save": async () => {
    const S = X.S;
    const d = neatDraftNow();
    S.trainNeatDraft = d;
    const all = neatActDrafts(d.date);
    // Sofort speichern (1.273.0): Eine begonnene neue Tätigkeit (Name ohne Minuten oder umgekehrt) bleibt im
    // Formular stehen, bis sie vollständig ist – z. B. solange „von“ und „bis“ noch fehlen. Der Rest wird gespeichert.
    const listed = neatActListed(d.date);
    const fresh = all[listed] ?? null;
    // 1.384.0: auch „von“/MET zählen als begonnen (gingen sonst verloren); solange noch ein Feld der neuen
    // Tätigkeit aktiv ist, bleibt sie offen – sonst klappte sie beim Wechsel von Minuten zu MET weg
    const inForm = Boolean(document.activeElement?.closest?.(".neat-act--new"));
    const hold = S.autosaving && TR.holdNewActivity(fresh, inForm) ? fresh : null;
    const hadErrors = Object.keys(S.trainErrors ?? {}).length > 0;
    const acts = hold ? all.slice(0, listed) : all;
    const filled = acts.filter((a) => !D.neatActivities.isEmptyActivity(a));
    const items = D.neatActivities.activityDraftsToInput(acts);
    // Sitzstunden (1.356.0): nur wenn das Feld da ist; derselbe Körperwert wie unter Body & Longevity
    const sit = d.sitting === undefined ? null : D.sittingField.parseSitting(d.sitting);
    // nur Sitzstunden eingetragen: kein Tageseintrag der Alltagsbewegung, nur der Körperwert
    const blank = D.sittingField.onlySitting({
      exists: buildDb().neatByDate.has(d.date),
      texts: [d.steps ?? "", d.notes ?? "", ...TR.MINUTE_FIELDS.map(([k]) => d[k] ?? "")],
      activities: filled.length + TR.neatActivitiesOf(S.catalogRaw, S.train, d.date).length + (hold ? 1 : 0),
    });
    // gespeichert wird die Summe mit Arbeit (Büro) (1.359.6, wie PC 1.0.430)
    const total = sit?.ok ? { ok: true, value: D.sittingField.totalSittingHours(sit.value, D.sittingField.minutesOf(d.officeMin)) } : sit;
    if (blank && total?.ok && D.sittingField.sittingChanged(sittingOf(d.date)?.value, total.value)) {
      try {
        await saveSitting(d.date, total);
        S.trainErrors = {};
        S.trainNeatDraft = null;
        const msg = `Sitzstunden für ${fmtDate(d.date)} gespeichert`;
        if (S.autosaving) X.toast(msg);
        else setNotice("ok", `${msg}.`);
      } catch (e) {
        failed(e);
      }
      return X.rerender();
    }
    const r = D.neat.neatDraftToInput(
      {
        date: d.date,
        exists: false,
        steps: d.steps ?? "",
        minutes: Object.fromEntries(TR.MINUTE_FIELDS.map(([k]) => [k, d[k] ?? ""])),
        notes: d.notes ?? "",
      },
      filled.length > 0 || Boolean(hold),
    );
    if (!r.ok || !items.ok || (sit && !sit.ok)) {
      S.trainErrors = { ...(r.ok ? {} : r.errors), ...(items.ok ? {} : items.errors), ...(sit && !sit.ok ? { sitting: sit.error } : {}) };
      setNotice("error", "Bitte die markierten Felder prüfen.");
      return X.rerender();
    }
    const dayHasValues = r.input.steps !== null || TR.MINUTE_FIELDS.some(([k]) => r.input[k] !== null);
    try {
      if (dayHasValues) TR.saveNeat(S.catalogRaw, S.train, r.input, { uuid: X.uuid, now: new Date(), hasActivities: filled.length > 0 });
      TR.saveNeatActivities(S.catalogRaw, S.train, d.date, items.items, { uuid: X.uuid, now: new Date() });
      await persistTrain();
      await saveSitting(d.date, total);
      S.trainErrors = {};
      if (hold) {
        // die begonnene Tätigkeit bleibt Entwurf; die Liste trägt jetzt die gespeicherten Einträge (mit Kennung)
        S.trainNeatActs = { date: d.date, items: [...D.neatActivities.activitiesToDrafts(TR.neatActivitiesOf(S.catalogRaw, S.train, d.date)), hold], listed: items.items.length };
        X.toast(`Alltagsbewegung für ${fmtDate(d.date)} gespeichert`);
        // ohne Neuaufbau, solange sich an der Liste nichts verschoben hat: Fokus und Uhrzeit-Rad bleiben
        if (items.items.length === listed && !hadErrors) return;
        return X.rerender();
      }
      S.trainNeatDraft = null;
      S.trainNeatActs = null;
      // Sofort speichern (1.131.0): Meldung kommt oben mit „Rückgängig“
      if (S.autosaving) X.toast(`Alltagsbewegung für ${fmtDate(d.date)} gespeichert`);
      else setNotice("ok", `Alltagsbewegung für ${fmtDate(d.date)} gespeichert.`);
    } catch (e) {
      failed(e);
    }
    X.rerender();
  },
  // Schritte der Uhr bestätigen (1.326.0, wie PC 1.0.388): übernehmen bzw. eigene behalten
  "steps-keep": (el) => {
    keepWatchSteps(el.dataset.arg, Number(el.dataset.steps));
    saveSoon();
    X.toast("Deine Schritte bleiben stehen.");
    X.rerender();
  },
  "steps-adopt": async (el) => {
    const S = X.S;
    const date = el.dataset.arg;
    const steps = Number(el.dataset.steps);
    if (!date || !Number.isInteger(steps)) return;
    const row = buildDb().neatByDate.get(date) ?? null;
    const draft = row ? D.neat.neatToDraft(TR.neatDayOf(row)) : D.neat.emptyNeatDraft(date);
    const hasActivities = TR.neatActivitiesOf(S.catalogRaw, S.train, date).length > 0;
    const r = D.neat.neatDraftToInput({ ...draft, steps: String(steps) }, hasActivities);
    if (!r.ok) return X.toast("Die Schritte ließen sich nicht übernehmen.", true);
    try {
      TR.saveNeat(S.catalogRaw, S.train, r.input, { uuid: X.uuid, now: new Date(), hasActivities });
      await persistTrain();
      if (S.trainNeatDraft?.date === date) S.trainNeatDraft = null;
      X.toast(`${D.formatNumber(steps, 0)} Schritte der Uhr übernommen.`);
    } catch (e) {
      failed(e);
    }
    X.rerender();
  },
  "train-neat-delete": async (el) => {
    const S = X.S;
    if (!X.confirmTwice(el, "Nochmal tippen: Alltagsbewegung dieses Tages löschen")) return;
    const date = S.trainNeatDate ?? today();
    TR.deleteNeat(S.catalogRaw, S.train, date, new Date());
    await persistTrain();
    S.trainNeatDraft = null;
    S.trainNeatActs = null;
    setNotice("ok", `Eintrag für ${fmtDate(date)} gelöscht.`);
    X.rerender();
  },
  // Pläne
  // aus „Pläne“ ohne Plan (1.193.0): Training → Pläne mit neuem Plan öffnen
  "plans-new-go": () => {
    X.S.trainTab = "plans";
    trainingActions["plan-new"]();
    X.go("training");
  },
  "plan-new": () => {
    const S = X.S;
    S.trainPlanEdit = D.planDraft.emptyPlanDraft();
    S.trainPlanDayIdx = null;
    S.trainNotice = null;
    S.trainErrors = {};
    X.rerender();
  },
  "plan-icon": (el) => {
    const S = X.S;
    if (!S.trainPlanEdit) return;
    S.trainPlanEdit.icon = el.dataset.arg;
    X.rerender();
  },
  "plan-edit": (el) => {
    const S = X.S;
    const plan = TR.plansOf(S.catalogRaw, S.train, S.catalog.exercises).find((p) => p.id === el.dataset.arg);
    if (!plan) return;
    S.trainPlanEdit = D.planDraft.planToDraft(plan, isCardioCheck());
    S.trainPlanDayIdx = null;
    S.trainNotice = null;
    S.trainErrors = {};
    X.rerender();
    window.scrollTo(0, 0);
  },
  "plan-copy": async (el) => {
    const S = X.S;
    const plan = TR.plansOf(S.catalogRaw, S.train, S.catalog.exercises).find((p) => p.id === el.dataset.arg);
    if (!plan) return;
    try {
      const id = TR.copyPlan(S.catalogRaw, S.train, plan, { uuid: X.uuid, now: new Date(), exercises: [...S.catalog.exercises, ...(S.localExercises ?? [])] });
      await persistTrain();
      const copy = TR.plansOf(S.catalogRaw, S.train, S.catalog.exercises).find((p) => p.id === id);
      setNotice("ok", `Kopie „${copy?.name ?? ""}“ angelegt. Du kannst sie jetzt unabhängig vom Original bearbeiten.`);
      if (copy) S.trainPlanEdit = D.planDraft.planToDraft(copy, isCardioCheck());
      S.trainPlanDayIdx = null;
    } catch (e) {
      setNotice("error", e.message);
    }
    X.rerender();
  },
  "plan-delete": async (el) => {
    const S = X.S;
    const plan = TR.plansOf(S.catalogRaw, S.train, S.catalog.exercises).find((p) => p.id === el.dataset.arg);
    if (!plan || !X.confirmTwice(el, `Nochmal tippen: Plan „${plan.name}“ löschen`)) return;
    TR.deletePlan(S.catalogRaw, S.train, plan.id, new Date());
    await persistTrain();
    setNotice("ok", `Plan „${plan.name}“ gelöscht. Durchgeführte Einheiten bleiben erhalten.`);
    X.rerender();
  },
  "plan-cancel": () => {
    const S = X.S;
    S.trainPlanEdit = null;
    S.trainPlanDayIdx = null;
    S.trainErrors = {};
    S.trainNotice = null;
    X.rerender();
  },
  "plan-day-add": () => {
    const S = X.S;
    syncPlanInputs();
    const d = S.trainPlanEdit;
    d.days.push(D.planDraft.emptyPlanDay(`Tag ${String.fromCharCode(65 + d.days.length)}`));
    X.rerender();
  },
  "plan-day-move": (el) => {
    const S = X.S;
    syncPlanInputs();
    const [i, dir] = el.dataset.arg.split("|").map(Number);
    S.trainPlanEdit.days = D.planDraft.move(S.trainPlanEdit.days, i, dir);
    X.rerender();
  },
  "plan-day-remove": (el) => {
    const S = X.S;
    syncPlanInputs();
    if (!X.confirmTwice(el, "Nochmal tippen: Tag entfernen")) return;
    S.trainPlanEdit.days = S.trainPlanEdit.days.filter((_, i) => i !== Number(el.dataset.arg));
    X.rerender();
  },
  "plan-day-open": (el) => {
    const S = X.S;
    syncPlanInputs();
    S.trainPlanDayIdx = Number(el.dataset.arg);
    S.trainPlanQuery = "";
    X.rerender();
    window.scrollTo(0, 0);
  },
  "plan-slot-add": (el) => {
    syncPlanInputs();
    X.S.trainPlanEdit.days[Number(el.dataset.arg)].slots.push(D.planDraft.emptySlot());
    X.rerender();
  },
  "plan-slot-remove": (el) => {
    syncPlanInputs();
    const [di, si] = el.dataset.arg.split("|").map(Number);
    const day = X.S.trainPlanEdit.days[di];
    day.slots = day.slots.filter((_, i) => i !== si);
    X.rerender();
  },
  "plan-save": async () => {
    const S = X.S;
    syncPlanInputs();
    const all = [...S.catalog.exercises, ...(S.localExercises ?? [])];
    const defaults = (id) => {
      const e = all.find((x) => x.id === id);
      try {
        return e?.resistance_profiles ? JSON.parse(e.resistance_profiles) : [];
      } catch {
        return [];
      }
    };
    const r = D.planDraft.planDraftToInput(S.trainPlanEdit, defaults);
    if (!r.ok) {
      S.trainErrors = r.errors;
      setNotice("error", "Bitte die markierten Felder prüfen.");
      return X.rerender();
    }
    try {
      // Übungen, die nur am Handy angelegt wurden, gehen mit dem Plan an den PC
      for (const day of r.input.days) for (const ex of day.exercises) {
        const local = (S.localExercises ?? []).find((e) => e.id === ex.exerciseId);
        if (local) TR.addExerciseRow(S.catalogRaw, S.train, local);
      }
      const planId = TR.savePlan(S.catalogRaw, S.train, r.input, { uuid: X.uuid, now: new Date(), exercises: all });
      await persistTrain();
      S.trainErrors = {};
      // Sofort speichern (1.131.0): Editor bleibt offen und bearbeitet den gespeicherten Plan
      const saved = S.autosaving ? TR.plansOf(S.catalogRaw, S.train, S.catalog.exercises).find((p) => p.id === planId) : null;
      if (saved) {
        S.trainPlanEdit = D.planDraft.planToDraft(saved, isCardioCheck());
        X.toast(`Plan „${r.input.name.trim()}“ gespeichert`);
        return X.rerender();
      }
      setNotice("ok", `Plan „${r.input.name.trim()}“ gespeichert.`);
      S.trainPlanEdit = null;
      S.trainPlanDayIdx = null;
    } catch (e) {
      failed(e);
    }
    X.rerender();
    window.scrollTo(0, 0);
  },
  "pday-done": () => {
    const S = X.S;
    syncPlanInputs();
    const di = S.trainPlanDayIdx;
    const day = S.trainPlanEdit.days[di];
    const r = D.planDraft.checkPlanDay(day);
    if (!r.ok) {
      S.trainErrors = Object.fromEntries(Object.entries(r.errors).map(([k, v]) => [`days.${di}.${k}`, v]));
      setNotice("error", "Bitte die markierten Felder prüfen.");
      return X.rerender();
    }
    S.trainErrors = Object.fromEntries(Object.entries(S.trainErrors ?? {}).filter(([k]) => !k.startsWith(`days.${di}.`)));
    S.trainNotice = null;
    S.trainPlanDayIdx = null;
    X.rerender();
    window.scrollTo(0, 0);
    // Sofort speichern (1.131.0): geänderte Übungen des Tages gleich im Plan speichern
    autosaveNow("plan");
  },
  "pday-ex-add": (el) => addPlanExercise(el.dataset.arg),
  "pday-machine-add": (el) => {
    const S = X.S;
    try {
      const { exercise, created } = X.C.exerciseForMachine(S.catalog, S.localExercises, el.dataset.arg);
      if (created) S.localExercises.push(exercise);
      addPlanExercise(exercise.id);
    } catch (e) {
      X.toast(e.message, true);
    }
  },
  "pday-ex-remove": (el) => {
    const S = X.S;
    syncPlanInputs();
    const day = S.trainPlanEdit.days[S.trainPlanDayIdx];
    day.exercises = day.exercises.filter((_, i) => i !== Number(el.dataset.arg));
    X.rerender();
  },
  "pday-ex-move": (el) => {
    const S = X.S;
    syncPlanInputs();
    const [i, dir] = el.dataset.arg.split("|").map(Number);
    const day = S.trainPlanEdit.days[S.trainPlanDayIdx];
    day.exercises = D.planDraft.move(day.exercises, i, dir);
    X.rerender();
  },
  "pday-set-add": (el) => {
    const S = X.S;
    syncPlanInputs();
    const ex = S.trainPlanEdit.days[S.trainPlanDayIdx].exercises[Number(el.dataset.arg)];
    const prev = ex.sets[ex.sets.length - 1];
    ex.sets.push(prev ? { ...D.workoutDraft.copySet(prev), isWarmup: false } : D.workoutDraft.emptySet());
    X.rerender();
  },
  "pday-set-remove": (el) => {
    const S = X.S;
    syncPlanInputs();
    const [ei, si] = el.dataset.arg.split("|").map(Number);
    const ex = S.trainPlanEdit.days[S.trainPlanDayIdx].exercises[ei];
    ex.sets = ex.sets.filter((_, i) => i !== si);
    X.rerender();
  },
};

/**
 * Eingabe in einer Tätigkeitszeile der Alltagsbewegung. Bei der Art sucht JSP OS den MET-Wert und trägt
 * ihn beim Verlassen des Feldes nach; „von“, „bis“ und Minuten rechnen sich gegenseitig aus (1.273.0).
 * Alles ohne Neuaufbau, damit das nächste Feld den Fokus behält.
 */
function neatActInput(el, finished) {
  const S = X.S;
  const date = S.trainNeatDate ?? today();
  const i = Number(el.dataset.nact);
  const field = el.dataset.nfield;
  const items = neatActDrafts(date).map((a, j) => {
    if (j !== i) return a;
    if (field === "label") return D.neatActivities.withActivityLabel(a, el.value);
    if (field === "met") return D.neatActivities.withActivityMet(a, el.value);
    if (field === "inSteps") return { ...a, inSteps: el.checked };
    // Zeitraum (1.273.0): von, bis und Minuten halten sich gegenseitig aktuell
    if (field === "start") return D.neatActivities.withActivityStart(a, el.value);
    if (field === "end") return D.neatActivities.withActivityEnd(a, el.value);
    return D.neatActivities.withActivityMinutes(a, el.value);
  });
  S.trainNeatActs = { date, items, listed: neatActListed(date) };
  S.trainNeatDraft = neatDraftNow();
  // die anderen beiden Felder der Zeile nachziehen (ohne Neuaufbau, der Fokus bleibt)
  const cur = items[i];
  if (cur && (field === "start" || field === "end" || field === "minutes")) {
    for (const f of ["start", "end", "minutes"]) {
      const node = document.querySelector(`[data-nact="${i}"][data-nfield="${f}"]`);
      if (node && node !== el && node.value !== (cur[f] ?? "")) node.value = cur[f] ?? "";
    }
  }
  if (finished && field === "inSteps") X.rerender();
  else {
    if (finished && field === "label" && cur) {
      // Name aus der Liste, MET-Wert und Häkchen nachziehen – ohne Neuaufbau (1.273.0): das als Nächstes
      // angetippte Feld (z. B. „von“) behält so den Fokus, das Uhrzeit-Rad bleibt offen
      const at = (f) => document.querySelector(`[data-nact="${i}"][data-nfield="${f}"]`);
      if (el.value !== cur.label) el.value = cur.label;
      const met = at("met");
      if (met) {
        if (met.value !== cur.met) met.value = cur.met;
        const lab = met.id ? document.querySelector(`label[for="${met.id}"]`) : null;
        if (lab) lab.textContent = `MET${cur.metEstimated ? " (geschätzt)" : ""}`;
      }
      const inSteps = at("inSteps");
      if (inSteps) inSteps.checked = Boolean(cur.inSteps);
    }
    updateNeatLive();
    // „Hinzufügen“ erst mit Tätigkeit und Minuten (ohne Neuaufbau, sonst ginge der Fokus verloren)
    const fresh = items[neatActListed(date)];
    const btn = document.querySelector('[data-act="train-act-add"]');
    if (btn && fresh) btn.disabled = !(fresh.label.trim() && fresh.minutes.trim());
    // Recovery-Schlagwort (1.278.0): Angebot unter der Zeile ein- bzw. ausblenden, ohne Neuaufbau
    const slot = document.querySelector(`[data-nrs-slot="${i}"]`);
    if (slot && field === "label" && cur) {
      const k = D.recoveryLink.recoveryKindForLabel(cur.label);
      slot.hidden = !k || D.recoveryLink.coveredByRecovery({ date, label: cur.label }, sessionsOn(date));
    }
  }
}

/** Sitzstunden als Körperwert schreiben bzw. löschen (Notiz, Methode und Uhrzeit bleiben). */
async function saveSitting(date, sit) {
  const S = X.S;
  if (!sit?.ok || !S.body?.local || !S.catalog?.body) return;
  const stored = sittingOf(date);
  if (!D.sittingField.sittingChanged(stored?.value, sit.value)) return;
  const now = new Date();
  if (sit.value === null) BD.removeValue(S.body.local, stored.id, now, S.catalog);
  else BD.saveValue(S.catalog, S.body.local, { metricId: D.sittingField.SITTING_HOURS_METRIC, date, value: sit.value, method: stored?.method ?? "", time: stored?.time ?? "", notes: stored?.notes ?? "", editId: null }, { uuid: X.uuid, now });
  // offenes Tagesformular unter Body & Longevity: Feld mitziehen (übrige Eingaben bleiben)
  if (S.body.day?.date === date && S.body.day.values) S.body.day.values[D.sittingField.SITTING_HOURS_METRIC] = D.sittingField.sittingToText(sit.value);
  await X.store.set("body", S.body.local);
}

export function trainingInput(el) {
  if (dbInput(el)) return true;
  if (el.dataset.tinput === "planQuery") {
    X.S.trainPlanQuery = el.value;
    const box = document.getElementById("pday-results");
    if (box) box.innerHTML = planPickerResults(el.value);
    return true;
  }
  if (el.dataset.neat) {
    // Kalorien, Zielbalken und Summe live wie am PC – ohne Neuaufbau (sonst ginge der Fokus verloren)
    X.S.trainNeatDraft = neatDraftNow();
    updateNeatLive();
    return true;
  }
  if (el.dataset.nact) {
    neatActInput(el, false);
    return true;
  }
  return false;
}

export function trainingChange(el) {
  const S = X.S;
  if (statsChange(el)) return true;
  if (dbChange(el)) return true;
  const k = el.dataset.tchange;
  if (k === "sort") {
    S.trainSort = D.workoutList.nextWorkoutSort(S.trainSort ?? D.workoutList.DEFAULT_WORKOUT_SORT, el.value);
    X.rerender();
    return true;
  }
  if (k === "planDay") {
    S.trainPlanDay = el.value;
    X.rerender();
    return true;
  }
  if (k === "cardio") {
    S.trainCardio = el.value;
    X.rerender();
    return true;
  }
  if (k === "neatDate") {
    if (el.value && el.value <= today()) {
      S.trainNeatDate = el.value;
      S.trainNeatDraft = null;
      S.trainNeatActs = null;
      S.trainNotice = null;
      S.trainErrors = {};
    }
    X.rerender();
    return true;
  }
  if (el.dataset.neat) {
    S.trainNeatDraft = neatDraftNow();
    return true;
  }
  if (el.dataset.nact) {
    neatActInput(el, true);
    return true;
  }
  if (el.dataset.slot && el.dataset.pf === "kind") {
    syncPlanInputs();
    X.rerender();
    return true;
  }
  return false;
}

// NEAT ↔ Recovery (1.278.0): nach dem Speichern in Recovery die Tätigkeit entfernen und NEAT speichern
onBridgeSaved(async (b, label) => {
  const S = X.S;
  if ((S.trainNeatDate ?? today()) === b.date) {
    const listed = neatActListed(b.date);
    S.trainNeatActs = { date: b.date, items: neatActDrafts(b.date).filter((_, j) => j !== b.index), listed: Math.max(0, listed - (b.index < listed ? 1 : 0)) };
    S.trainNeatOpen = [];
    await trainingActions["train-neat-save"]();
  }
  setNotice("ok", `„${label}“ in Recovery gespeichert – die Anwendung zählt jetzt von dort.`);
  X.rerender();
});
