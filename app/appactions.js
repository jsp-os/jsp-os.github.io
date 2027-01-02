// Jumyō Stark Prinzip Mobil – Aktionen der Knöpfe (`data-act`) der Handy-App (aus app.js, 1.74.0).
import * as NB from "./navback.js";
import * as ND from "./nutridraft.js";
import * as C from "./core.js";
import * as D from "./pcdomain.js";
import { bodyParityActions } from "./bodyparity.js";
import { posingActions } from "./posing.js";
import { contentsActions } from "./mealcontents.js";
import { stageActions } from "./stage.js";
import { goalsParityActions } from "./goalsparity.js";
import { planParityActions } from "./planparity.js";
import { recipeActions } from "./recipesui.js";
import { nutriDbActions } from "./nutridb.js";
import { searchActions } from "./searchview.js";
import { imageSearchActions } from "./imagesearch.js";
import { pdfParityActions } from "./pdfparity.js";
import { activityImportActions, watchParityActions } from "./watchparity.js";
import { applyPendingWatch, mergeDoublesText, watchLinkActions, watchLinkedTo } from "./watchlink.js";
import { cardioLiveActions, endLive } from "./cardiolive.js";
import { polarExportActions, wearableActions } from "./wearableui.js";
import { polarRelayActions } from "./polarrelay.js";
import { cockpitActions } from "./recoverycockpit.js";
import { napActions } from "./naptile.js";
import { setupActions } from "./setupparity.js";
import * as store from "./store.js";
import { foodActions } from "./food.js";
import { bodyActions, bodyOpenEntry } from "./body.js";
import { SECTIONS } from "./nav.js";
import { diaryActions, diaryCaffeineActions, timelineActions, today as todayIso } from "./diary.js";
import { alcoholActions } from "./alcoholview.js";
import { vendorActions } from "./vendorui.js";
import * as MI from "./machineimages.js";
import { catalogActions } from "./catalogui.js";
import { goalActions } from "./goalsui.js";
import { blsActions } from "./blsui.js";
import { offActions } from "./offui.js";
import { overviewActions } from "./overview.js";
import { primeCoreActions } from "./primecore.js";
import { stopwatchActions } from "./stopwatch.js";
import { parityActions } from "./parity.js";
import { logsActions } from "./logs.js";
import { insightsActions } from "./insightsview.js";
import { weekBoardActions } from "./weekboard.js";
import { oneInputActions } from "./oneinput.js";
import { weeklyReportsActions } from "./weeklyreports.js";
import { todoActions } from "./todos.js";
import { healthActions } from "./health.js";
import { longevityActions } from "./longevityview.js";
import { functionGuideActions } from "./functionguide.js";
import { spiroActions } from "./spiroview.js";
import { microbiomeActions } from "./microbiome.js";
import { protocolsActions } from "./protocolsview.js";
import { superActions } from "./super.js";
import { ackHrtAlarms } from "./openitems.js";
import { icoachActions } from "./icoach.js";
import { layoutActions, settingsActions } from "./settingsview.js";
import { adoptWorkout, adoptWorkoutSpread, persistTrain, trainingActions } from "./training.js";
import * as TR from "./trainingdata.js";
import * as PD from "./pending.js";
import * as N from "./nutrition.js";
import * as HX from "./hyrox.js";
import * as GY from "./gymsui.js";
import { machineQuickActions } from "./machinequick.js";
import { newMachineActions } from "./newmachine.js";
import { ownExerciseActions } from "./ownexercises.js";
import { extrasActions } from "./extras.js";
import { exById, go, refreshCatalog, render, S, sameWorkoutAs, saveNow, saveSoon, toast } from "./appbase.js";
import { foldTabs, jumpTargets } from "./sheets.js";
import { quickGo, renderNav, rerenderKeepScroll, setMenu } from "./navshell.js";
import { adjustRest, restHooks, startRest, stopRest, wakeLock } from "./resttimer.js";
import { mountInfo, sensorOn, sensorState, startSensor, stopSensor } from "./repsensor.js";
import { sensitivityOf, sensorikActions, setOnSensitivity } from "./sensorik.js";
import { planPdfActions } from "./planpdf.js";
import { videoActions } from "./videorec.js";
import { analysisActions, setAnalysisRerender } from "./videoanalysis.js";
import { accountName, createAccount, switchAccount } from "./accounts.js";
import { addExercise, applyDivisionWeights, exComplete, findSet, findWe, focusExId, isOpen, pcWorkout, planDayMatchOf, removedExercisesOf, setFocus, startWorkout } from "./workoutview.js";
import { backupActions, exportAccount, markSent, sendFile, transferRowActions } from "./transferview.js";

/** Reiter der Auswertung von Nutrition (Kennung wie am PC) → Ansicht am Handy */
const NUTRITION_REVIEWS = { totals: "food-totals", fiber: "food-fiber", micros: "food-micros", water: "water-review", history: "food-history" };

export const actions = {
  // Nutrition mit Speichern-Knopf (1.368.0)
  "nd-save": async () => {
    try {
      const n = await ND.saveDraft();
      toast(n ? `Gespeichert (${ND.changesText(n)}).` : "Nichts zu speichern.");
    } catch (e) {
      toast("Speichern fehlgeschlagen: " + e.message, true);
    }
    rerenderKeepScroll();
  },
  "nd-discard": async (el) => {
    if (!confirmTwice(el, "Wirklich verwerfen?")) return;
    const n = await ND.discardDraft();
    toast(n ? `Verworfen (${ND.changesText(n)}).` : "Nichts zu verwerfen.");
    rerenderKeepScroll();
  },
  // Sensorik je Übung und Vorgaben (1.334.0)
  ...sensorikActions(() => rerenderKeepScroll()),
  ...planPdfActions(() => rerenderKeepScroll()),
  // Videoaufnahme der Übung (1.335.0)
  ...videoActions((id) => findWe(id), () => rerenderKeepScroll()),
  // Videoauswertung (1.336.0, Entwurf A)
  ...analysisActions((id) => findWe(id), () => saveSoon(), () => rerenderKeepScroll()),
  ...backupActions,
  ...transferRowActions,
  ...alcoholActions,
  ...wearableActions,
  ...polarExportActions,
  ...polarRelayActions,
  ...cockpitActions,
  ...napActions,
  ...foodActions,
  ...recipeActions,
  ...nutriDbActions,
  ...diaryActions,
  ...diaryCaffeineActions,
  ...timelineActions,
  ...vendorActions,
  ...MI.machineImageActions,
  ...machineQuickActions,
  ...newMachineActions,
  ...ownExerciseActions,
  ...catalogActions,
  ...goalActions,
  ...settingsActions,
  ...layoutActions,
  "rem-go": (el) => {
    const k = el.dataset.arg;
    if (k === "weigh") return quickGo("body");
    if (k === "hrt") return go("super");
    if (k === "holiday") return go("todos");
    S.diaryDate = todayIso();
    return go("diary");
  },
  ...blsActions,
  ...offActions,
  ...overviewActions,
  ...primeCoreActions,
  ...stopwatchActions,
  ...parityActions,
  ...bodyParityActions,
  ...posingActions,
  ...contentsActions,
  ...stageActions,
  ...goalsParityActions,
  ...planParityActions,
  ...searchActions,
  ...imageSearchActions,
  ...pdfParityActions,
  ...watchParityActions,
  ...watchLinkActions,
  ...cardioLiveActions,
  ...activityImportActions,
  ...setupActions,
  ...logsActions,
  ...insightsActions,
  ...weekBoardActions,
  ...oneInputActions,
  ...weeklyReportsActions,
  ...todoActions,
  ...icoachActions,
  ...healthActions,
  ...longevityActions,
  ...functionGuideActions,
  ...spiroActions,
  ...microbiomeActions,
  ...protocolsActions,
  ...superActions,
  ...bodyActions,
  ...extrasActions,
  ...trainingActions,
  ...GY.gymsActions,
  "start-free": () => startWorkout("Freies Training"),
  "comp-add": () => {
    S.active.competition = { ...HX.emptyCompetition(null), sex: "women" };
    saveSoon();
    rerenderKeepScroll();
  },
  "comp-remove": () => {
    S.active.competition = null;
    saveSoon();
    rerenderKeepScroll();
  },
  "comp-sex": (el) => {
    const c = S.active?.competition;
    if (!c) return;
    c.sex = el.dataset.arg;
    if (c.division && !HX.divisionsFor(c.sex).some((d) => d.value === c.division)) {
      c.division = HX.defaultDivision(c.sex);
      applyDivisionWeights(S.active, c.division);
    }
    saveSoon();
    rerenderKeepScroll();
  },
  "start-plan": (el) => {
    for (const p of S.catalog.plans) {
      const d = p.days.find((x) => x.row.id === el.dataset.arg);
      if (d) return startWorkout(d.row.name, d, p.row.gym_id ?? null);
    }
  },
  // Jede Maschine führt in ihre Ansicht (06.12.2026): dort stehen die angelegten Übungen, die
  // Muskelverteilung und das Feld für eine weitere Übung. Vorher sprang eine Maschine ohne Übung
  // sofort ins Training, und man sah nie, was an ihr schon angelegt war.
  "pick-machine": (el) => go("machine", el.dataset.arg),
  // Schnellweg in der Maschinenansicht: Übung mit dem Namen der Maschine anlegen und hinzufügen
  "machine-default-ex": (el) => {
    try {
      const { exercise, created } = C.exerciseForMachine(S.catalog, S.localExercises, el.dataset.arg);
      if (created) S.localExercises.push(exercise);
      addExercise(exercise.id);
    } catch (e) {
      toast(e.message, true);
    }
  },
  "pick-exercise": (el) => addExercise(el.dataset.arg),
  "new-machine-ex": (el) => {
    const name = document.getElementById("new-ex-name")?.value ?? "";
    try {
      const { exercise, created, source } = C.newMachineExercise(S.catalog, S.localExercises, el.dataset.arg, name);
      if (created) S.localExercises.push(exercise);
      // Dieselbe Übung an einer weiteren Maschine (1.192.0): Muskelfokus übernehmen, geht mit „Körperwerte“ an den PC
      if (created && source && TR.copyExerciseFocus(S.catalogRaw, S.train, source.id, exercise.id, { uuid: () => C.uuidv7(), now: new Date() })) {
        TR.addExerciseRow(S.catalogRaw, S.train, exercise);
        store.set("train", S.train);
        refreshCatalog();
      }
      addExercise(exercise.id);
    } catch (e) {
      toast(e.message, true);
    }
  },
  // Bewegungssensor (1.319.0, Vorschlag A; ab 1.320.0 einmal je Übung starten): nach dem Abhaken
  // läuft die Pause, danach zählt der Sensor den nächsten offenen Satz der Übung von selbst.
  "sensor-start": (el) => {
    const { we, set } = el.dataset;
    S.sensorEx = we;
    S.sensorWait = false;
    const wait = startSensor(we, set, rerenderKeepScroll, sensorOpts(findWe(we)));
    void wait.then((err) => {
      if (err) {
        S.sensorEx = null;
        toast(err, true);
        rerenderKeepScroll();
      }
    });
  },
  // Nachtest nach einer Mobilisation (1.331.0, wie PC 1.0.393): Zeile „Nachtest: …“ in der Notiz der Übung
  "mob-check": (el) => {
    const we = findWe(el.dataset.we);
    if (!we) return;
    const MP = D.mobilityPrograms;
    const next = MP.checkOf(we.notes) === el.dataset.arg ? null : el.dataset.arg;
    we.notes = MP.withCheck(we.notes, next);
    saveSoon();
    rerenderKeepScroll();
  },
  // Messort je Übung (1.322.0, wie PC 1.0.384): gemerkt und beim nächsten Mal übernommen; eine
  // laufende Messung der Übung startet mit dem neuen Messort neu
  "sensor-mount": (el) => {
    const we = findWe(el.dataset.we);
    if (!we) return;
    S.prefs.sensorMount = { ...(S.prefs.sensorMount ?? {}), [we.exerciseId]: el.dataset.arg };
    saveSoon();
    const run = sensorState() && we.sets.find((x) => sensorOn(x.id));
    if (run) {
      stopSensor();
      void startSensor(we.id, run.id, rerenderKeepScroll, { ...sensorOpts(we), ask: false }).then((err) => {
        if (err) {
          sensorOff();
          toast(err, true);
          rerenderKeepScroll();
        }
      });
    }
    rerenderKeepScroll();
  },
  "sensor-cancel": () => {
    stopSensor();
    sensorOff();
    rerenderKeepScroll();
  },
  "sensor-off": () => {
    stopSensor();
    sensorOff();
    rerenderKeepScroll();
  },
  // Unilateral (1.324.0, wie PC 1.0.386): Seite 2 wie Seite 1 übernehmen bzw. Wdh. anpassen
  "side-step": (el) => {
    const run = S.sideRun;
    if (!run || run.setId !== el.dataset.set) return;
    run.second = Math.max(0, Math.min(1000, (run.second ?? 0) + Number(el.dataset.arg)));
    rerenderKeepScroll();
  },
  "side-measure": (el) => {
    const run = S.sideRun;
    const we = findWe(el.dataset.we);
    if (!run || run.setId !== el.dataset.set || !we) return;
    run.phase = "measure2";
    void startSensor(we.id, run.setId, rerenderKeepScroll, { ...sensorOpts(we), ask: false }).then((err) => {
      if (err) {
        run.phase = "ask";
        toast(err, true);
        rerenderKeepScroll();
      }
    });
    rerenderKeepScroll();
  },
  // Mit welcher Seite die Übung beginnt (Sensor-Einstellung je Übung, Standard rechts)
  "side-first": (el) => {
    const we = findWe(el.dataset.we);
    if (!we || !D.setSides?.isBodySide(el.dataset.arg)) return;
    S.prefs.sensorFirstSide = { ...(S.prefs.sensorFirstSide ?? {}), [we.exerciseId]: el.dataset.arg };
    saveSoon();
    rerenderKeepScroll();
  },
  "sensor-finish": (el) => {
    const s = findSet(el.dataset.we, el.dataset.set);
    if (!s) return rerenderKeepScroll();
    if (!s.isDone) return actions["toggle-done"](el);
    applySensor(s);
    saveSoon();
    rerenderKeepScroll();
  },
  // Eingeklappten (abgehakten) Satz aufklappen bzw. wieder zuklappen (1.318.0)
  "set-open": (el) => {
    S.setOpen = S.setOpen ?? {};
    if (S.setOpen[el.dataset.arg]) delete S.setOpen[el.dataset.arg];
    else S.setOpen[el.dataset.arg] = true;
    rerenderKeepScroll();
  },
  "toggle-done": (el) => {
    const we = findWe(el.dataset.we);
    const s = findSet(el.dataset.we, el.dataset.set);
    if (!s) return;
    // Unilateral mit Sensor (1.324.0): erst Seite 1, Seitenwechsel, dann Seite 2 – abgehakt wird
    // erst nach Seite 2
    if (!s.isDone && sideFlow(we, s)) return;
    // Satz mit laufender Messung abgehakt: Ergebnis des Sensors übernehmen (1.320.0)
    if (!s.isDone && sensorOn(s.id)) applySensor(s);
    s.isDone = !s.isDone;
    // Abgehakt: Satz klappt ein (1.318.0)
    if (S.setOpen) delete S.setOpen[s.id];
    // Zeitpunkt des Abhakens (unsichtbar, PC Schema 82): nur im laufenden Training
    if (!s.isDone) s.doneAt = null;
    else if (!S.active.editOf) s.doneAt = new Date().toISOString();
    if (s.isDone && we.restSeconds) startRest(we.restSeconds);
    // Bestwert-Moment: Satz leuchtet kurz auf, ohne Konfetti (Paket B, 1.377.5 wie PC 1.0.466)
    if (s.isDone && !S.active.editOf && D.bestMoment.isNewBest(s, C.bestSessionFor(S.catalog, S.workouts, we.exerciseId, S.active.id)?.sets)) {
      S.bestFlash = s.id;
      clearTimeout(S.bestFlashT);
      S.bestFlashT = setTimeout(() => { S.bestFlash = null; }, 1700);
      try { navigator.vibrate?.([20, 60, 20]); } catch { /* ohne */ }
    }
    // letzter Satz der Einheit: kleines Konfetti (Paket B, 1.377.5 wie PC 1.0.466)
    if (s.isDone && !S.active.editOf && D.workoutDraft.everySetDone(S.active.exercises)) D.motion.celebrate();
    if (s.isDone && S.sensorEx === we.id) armNextSensor(we);
    // Übung fertig: nächste offene Übung wird die aktuelle (aufgeklappt), diese klappt zu
    if (s.isDone && we.sets.every((x) => x.isDone)) {
      const list = S.active.exercises;
      const idx = list.findIndex((e) => e.id === we.id);
      const next = [...list.slice(idx + 1), ...list.slice(0, idx)].find((e) => !e.sets.length || e.sets.some((x) => !x.isDone));
      if (next) {
        setFocus(S.active, next.id);
        delete S.exOpen?.[we.id];
        saveSoon();
        render();
        requestAnimationFrame(() => document.getElementById(`ex-${next.id}`)?.scrollIntoView({ block: "start", behavior: "smooth" }));
        return;
      }
    }
    // abgehakte Übung wird die aktuelle (wie am PC)
    if (s.isDone && !exComplete(we) && focusExId(S.active) !== we.id) setFocus(S.active, we.id);
    saveSoon();
    rerenderKeepScroll();
  },
  // RPE 1–10 beim Cardio (28.11.2026), nochmal tippen hebt sie auf
  "cardio-effort": (el) => {
    const s = findSet(el.dataset.we, el.dataset.set);
    if (!s) return;
    const rpe = Number(el.dataset.arg);
    s.rpe = s.rpe === rpe ? null : rpe;
    saveSoon();
    rerenderKeepScroll();
  },
  flag: (el) => {
    const s = findSet(el.dataset.we, el.dataset.set);
    if (!s) return;
    s[el.dataset.flag] = !s[el.dataset.flag];
    saveSoon();
    rerenderKeepScroll();
  },
  // Seite eines Mobility-Satzes (1.303.0): links, rechts, beidseitig; erneut tippen = keine Angabe
  "set-side": (el) => {
    const s = findSet(el.dataset.we, el.dataset.set);
    if (!s) return;
    s.side = s.side === el.dataset.arg ? null : el.dataset.arg;
    s.isUnilateral = s.side === "left" || s.side === "right";
    saveSoon();
    rerenderKeepScroll();
  },
  // Satzart per Chip wechseln (1.289.0): Restpause ↔ Drop
  "set-kind": (el) => {
    const s = findSet(el.dataset.we, el.dataset.set);
    const p = D.setTiming.parseParts(s?.parts);
    if (!s || !p) return;
    s.kind = p.k === "rp" ? "drop" : "rp";
    s.parts = D.setTiming.partsToJson({ ...p, k: s.kind });
    saveSoon();
    rerenderKeepScroll();
  },
  // „+ Drop“ / „+ RP“ nach dem Abhaken (1.289.0, wie PC 1.0.349): Block anhängen, Satz wieder
  // öffnen und den Timer mit der Kurzpause starten; Abhaken des Blocks startet die Satzpause.
  "set-add-block": (el) => {
    const we = findWe(el.dataset.we);
    const s = findSet(el.dataset.we, el.dataset.set);
    if (!we || !s) return;
    const T = D.setTiming;
    const t = T.parseTiming(we.timing);
    const kind = el.dataset.arg === "drop" ? "drop" : "rp";
    const next = T.addBlock(T.parseParts(s.parts), kind, s.reps, s.weightKg, t);
    s.parts = T.partsToJson(next);
    s.kind = next.k;
    s.isDone = false;
    s.doneAt = null;
    const pause = T.shortPause(kind, t);
    if (pause > 0) startRest(pause);
    saveSoon();
    rerenderKeepScroll();
    requestAnimationFrame(() => document.getElementById(`r-${we.id}-${s.id}`)?.focus());
  },
  "toggle-profile": (el) => {
    const we = findWe(el.dataset.we);
    const ex = exById().get(we.exerciseId);
    const vis = C.visibleProfiles(we, ex);
    const k = el.dataset.arg;
    if (vis.includes(k) && el.dataset.locked) return toast("Erst die Werte in dieser Spalte löschen.", true);
    we.profiles = vis.includes(k) ? vis.filter((x) => x !== k) : C.PROFILE_KEYS.filter((x) => x === k || vis.includes(x));
    saveSoon();
    rerenderKeepScroll();
  },
  "focus-info": (el) => {
    S.focusOpen = S.focusOpen === el.dataset.arg ? null : el.dataset.arg;
    rerenderKeepScroll();
  },
  // Reiter der Übung (1.289.0): nochmal tippen klappt zu
  "ex-tab": (el) => {
    if (!S.exTab) S.exTab = {};
    const k = el.dataset.arg;
    S.exTab[el.dataset.we] = S.exTab[el.dataset.we] === k ? null : k;
    rerenderKeepScroll();
  },
  "toggle-ex": (el) => {
    const we = findWe(el.dataset.we);
    if (!we) return;
    if (!S.exOpen) S.exOpen = {};
    S.exOpen[we.id] = !isOpen(S.active, we);
    rerenderKeepScroll();
  },
  // Resistanceband: Farbe an-/abwählen, Farben sind kombinierbar (1.155.0)
  "band-color": (el) => {
    const we = findWe(el.dataset.we);
    if (!we) return;
    const v = C.toggleBandColor(we.settings.bandResistance, el.dataset.color);
    we.settings.bandResistance = v.slice(0, 40) || null;
    saveSoon();
    rerenderKeepScroll();
  },
  "add-set": (el) => {
    const we = findWe(el.dataset.we);
    const prev = we.sets[we.sets.length - 1] || null;
    we.sets.push(C.newSet(prev ? { ...prev, isWarmup: false } : null));
    saveSoon();
    rerenderKeepScroll();
  },
  // Freies Training: passenden Trainingstag übernehmen bzw. ausblenden (1.120.0)
  "wo-match-adopt": () => {
    const m = S.active ? planDayMatchOf(S.active) : null;
    if (!m) return;
    S.active.planDayId = m.id;
    S.active.title = m.name;
    saveSoon();
    toast(`Als „${m.name}“ übernommen`);
    rerenderKeepScroll();
  },
  "wo-match-dismiss": () => {
    const m = S.active ? planDayMatchOf(S.active) : null;
    if (!m) return;
    S.active.matchDismissed = m.id;
    saveSoon();
    rerenderKeepScroll();
  },
  // Gewichtsvorschlag zurücknehmen: Sätze wie in der letzten Einheit (1.117.0)
  "ex-like-last": (el) => {
    const we = findWe(el.dataset.we);
    if (!we || we.sets.some((s) => s.isDone)) return;
    const last = C.lastSessionFor(S.catalog, S.workouts, we.exerciseId, S.active.id);
    if (!last?.sets?.length) return;
    we.sets = last.sets.map((s) => C.newSet(s));
    saveSoon();
    rerenderKeepScroll();
  },
  // Sätze und Einstellungen der Einheit mit dem schwersten Arbeitssatz (06.12.2026)
  "ex-like-best": (el) => {
    const we = findWe(el.dataset.we);
    if (!we || we.sets.some((s) => s.isDone)) return;
    const best = C.bestSessionFor(S.catalog, S.workouts, we.exerciseId, S.active.id);
    if (!best?.sets?.length) return;
    we.sets = best.sets.map((s) => C.newSet(s));
    // Geräteeinstellungen nur ergänzen, nie überschreiben (wie am PC)
    we.settings = we.settings || C.emptySettings();
    for (const [k, v] of Object.entries(best.settings ?? {})) {
      if (v && !we.settings[k]) we.settings[k] = v;
    }
    saveSoon();
    rerenderKeepScroll();
  },
  "del-set": (el) => {
    const we = findWe(el.dataset.we);
    we.sets = we.sets.filter((s) => s.id !== el.dataset.set);
    saveSoon();
    rerenderKeepScroll();
  },
  "remove-ex": (el) => {
    const we = findWe(el.dataset.we);
    if (we.sets.some((s) => s.isDone) && !confirmTwice(el, "Wirklich entfernen?")) return;
    S.active.exercises = S.active.exercises.filter((e) => e.id !== el.dataset.we);
    saveSoon();
    rerenderKeepScroll();
  },
  "move-up": (el) => {
    const list = S.active.exercises;
    const i = list.findIndex((e) => e.id === el.dataset.we);
    if (i > 0) [list[i - 1], list[i]] = [list[i], list[i - 1]];
    saveSoon();
    rerenderKeepScroll();
  },
  discard: async (el) => {
    const editOf = S.active?.editOf ?? null;
    if (!confirmTwice(el, editOf ? "Nochmal tippen: Änderungen verwerfen" : "Nochmal tippen: Training wirklich verwerfen")) return;
    await endLive();
    // Seit 1.359.4 steht jede Änderung sofort in der Liste: beim Verwerfen den Stand davor zurückholen bzw. den
    // Nachtrag wieder entfernen (1.389.0) – sonst blieb er stehen und die Einheit gab es danach doppelt
    if (editOf && S.active.before !== undefined) {
      const i = S.workouts.findIndex((w) => w.id === editOf);
      if (i >= 0 && S.active.before) S.workouts[i] = S.active.before;
      else if (i >= 0) S.workouts.splice(i, 1);
    }
    S.active = null;
    stopRest();
    wakeLock(false);
    await saveNow();
    refreshCatalog();
    toast(editOf ? "Änderungen verworfen" : "Training verworfen");
    if (editOf && (S.workouts.some((w) => w.id === editOf) || pcWorkout(editOf))) go("detail", editOf);
    else go("training");
  },
  // Frage beim Abschließen (1.343.0, Entwurf A)
  "finish-adopt": (el) => {
    S.finishAdopt = el.dataset.arg;
    rerenderKeepScroll();
  },
  exertion: (el) => {
    const n = Number(el.dataset.arg);
    S.active.perceivedExertion = S.active.perceivedExertion === n ? null : n;
    saveSoon();
    rerenderKeepScroll();
  },
  finish: async () => {
    const opts = { keepUnticked: S.prefs.keepUnticked, allowEmpty: watchLinkedTo(S.active) };
    if (C.checkWorkout(S.active, opts).length) return render();
    // Steht dieselbe Einheit an dem Tag schon? (1.389.0, Meldung 26.12.2026) Erst nach einem zweiten Tippen speichern
    const twin = !S.active.editOf || S.active.backfill ? sameWorkoutAs(S.active) : null;
    if (twin && S.twinOk !== S.active.id) {
      S.twinOk = S.active.id;
      return toast(`„${S.active.title}“ um ${twin.startTime} Uhr steht an diesem Tag schon${twin.durationMin ? ` (${twin.durationMin} min)` : ""}. Nochmal tippen, um sie trotzdem zusätzlich zu speichern.`, true);
    }
    S.twinOk = null;
    if (S.active.editOf) {
      const d = S.active.durationMin;
      if (d !== null && (!Number.isFinite(d) || d < 1 || d > 1440)) return render();
      if (!S.active.date || !/^\d{4}-\d{2}-\d{2}$/.test(S.active.date)) return toast("Bitte ein gültiges Datum angeben.", true);
      if (S.active.startTime && !/^([01]\d|2[0-3]):[0-5]\d$/.test(S.active.startTime)) return toast("Uhrzeit als HH:MM eingeben.", true);
      const i = S.workouts.findIndex((x) => x.id === S.active.editOf);
      const original = i >= 0 ? S.workouts[i] : S.active.pcOriginal;
      if (!original) {
        toast("Das ursprüngliche Training gibt es nicht mehr.", true);
        return;
      }
      const { pcOriginal, backfill, watchLink, cardioPick, before, ...edited } = S.active;
      void before;
      void pcOriginal;
      void cardioPick;
      // Mit einem Training der Uhr (1.257.0) darf eine nachgetragene Einheit ohne eigene Übung sein
      if (backfill && !opts.allowEmpty && !edited.exercises.some((e) => e.sets.length)) return toast("Bitte mindestens eine Übung mit Satz eintragen oder ein Training der Uhr zuordnen.", true);
      const saved = C.saveEdit(original, edited, new Date(), opts);
      // Seit 1.359.4 ist „original“ oft schon ein Zwischenstand: keine Löschvermerke für Vorhandenes
      const alive = new Set(saved.exercises.flatMap((e) => [e.id, ...e.sets.map((x) => x.id)]));
      saved.tombstones = (saved.tombstones || []).filter((t) => !alive.has(t.id));
      if (i >= 0) S.workouts[i] = saved;
      else S.workouts.push(saved);
      S.active = null;
      stopRest();
      wakeLock(false);
      await saveNow();
      const linkText = (await applyPendingWatch(watchLink, saved.id)) || (await mergeDoublesText());
      toast(`${backfill ? "Einheit gespeichert" : "Änderungen gespeichert"}${linkText ? `. ${linkText}` : ""}`);
      go("detail", saved.id);
      return;
    }
    if (C.durationError(S.active.durationMin)) return render();
    if (S.active.startTime && !/^([01]\d|2[0-3]):[0-5]\d$/.test(S.active.startTime)) return toast("Uhrzeit als HH:MM eingeben.", true);
    await endLive();
    const { watchLink, ...activeRest } = S.active;
    const done = C.finishWorkout(activeRest, new Date(), opts);
    S.workouts.push(done);
    // Aus einem Plan (1.343.0, wie PC 1.0.405, Entwurf A): wie in der Frage beim Abschließen gewählt
    const choice = done.planDayId && TR.hasTable(S.catalogRaw, "training_plan") && D.planAdopt.isAdoptChoice(S.finishAdopt) ? S.finishAdopt : "only";
    S.finishAdopt = null;
    S.active = null;
    stopRest();
    wakeLock(false);
    await saveNow();
    let adoptText = "";
    if (choice !== "only") {
      try {
        const r = choice === "spread" ? adoptWorkoutSpread(done) : adoptWorkout(done, true);
        await persistTrain();
        refreshCatalog();
        adoptText = ` ${D.planAdopt.adoptMessage(r, choice)}`;
      } catch (e) {
        adoptText = ` ${e.message}`;
      }
    }
    const linkText = (await applyPendingWatch(watchLink, done.id)) || (await mergeDoublesText());
    toast(`Training gespeichert${linkText ? `. ${linkText}` : ""}.${adoptText}`);
    go("detail", done.id);
  },
  send: (el) => {
    const [kind, scope] = el.dataset.arg.split("|");
    sendFile(kind, scope === "all");
  },
  "mark-sent": async (el) => {
    await markSent(el.dataset.arg);
    toast("Als übertragen markiert");
    go("home");
  },
  // Nach dem Senden automatisch markieren (Settings → Import/Export, 1.48.0): Tipp auf die Datei
  "sent-auto": async (el) => {
    if (!S.prefs.transfer.autoMark) return;
    await markSent(el.dataset.arg);
    const note = document.getElementById("send-auto-note");
    if (note) note.textContent = "Als übertragen markiert.";
    toast("Als übertragen markiert");
  },
  "edit-workout": async (el) => {
    if (S.active) {
      toast(S.active.editOf ? "Erst die laufende Bearbeitung speichern oder verwerfen." : "Erst das laufende Training beenden.", true);
      return;
    }
    const own = S.workouts.find((x) => x.id === el.dataset.arg);
    const w = own ?? pcWorkout(el.dataset.arg);
    if (!w) return;
    S.active = own ? { ...C.startEdit(w), before: JSON.parse(JSON.stringify(w)) } : { ...C.startEdit(w), pcOriginal: w, before: null };
    await saveNow();
    go("workout");
  },
  // am Handy entfernte Übung aus dem PC-Stand zurückholen (1.400.2)
  "restore-exercise": async (el) => {
    const [id, weId] = el.dataset.arg.split("|");
    const i = S.workouts.findIndex((w) => w.id === id);
    const ex = i >= 0 ? removedExercisesOf(S.workouts[i]).find((e) => e.id === weId) : null;
    if (!ex) return;
    S.workouts[i] = C.restoreExercise(S.workouts[i], ex);
    await saveNow();
    toast("Übung zurückgeholt");
    render();
  },
  // „Als Plan anlegen“ (1.148.0, wie PC 1.0.217): Einheit als neuer Plan, sofort unter Training → Pläne
  "train-as-plan": async (el) => {
    const arg = el.dataset.arg;
    const w = arg === "active" ? S.active : (S.workouts.find((x) => x.id === arg) ?? pcWorkout(arg));
    if (!w) return toast("Einheit nicht gefunden.", true);
    try {
      const all = [...S.catalog.exercises, ...(S.localExercises ?? [])];
      const fallbackName = /^\d{4}-\d{2}-\d{2}$/.test(w.date ?? "") ? `Training vom ${w.date.split("-").reverse().join(".")}` : "Neuer Plan";
      const input = TR.planInputFromWorkout(S.catalogRaw, S.train, w, { fallbackName, weights: C.profileWeights });
      // Übungen, die nur am Handy angelegt wurden, gehen mit dem Plan an den PC
      for (const ex of input.days[0].exercises) {
        const local = (S.localExercises ?? []).find((e) => e.id === ex.exerciseId);
        if (local) TR.addExerciseRow(S.catalogRaw, S.train, local);
      }
      TR.savePlan(S.catalogRaw, S.train, input, { uuid: () => C.uuidv7(), now: new Date(), exercises: all });
      await store.set("train", S.train);
      refreshCatalog();
      toast(`Plan „${input.name}“ angelegt – ab sofort unter Training → Pläne in der Liste und im Kalender wählbar.`);
      rerenderKeepScroll();
    } catch (e) {
      toast(e.message || "Der Plan konnte nicht angelegt werden.", true);
    }
  },
  "delete-workout": async (el) => {
    if (!confirmTwice(el, "Nochmal tippen: Training löschen")) return;
    const id = el.dataset.arg;
    const own = S.workouts.find((w) => w.id === id);
    // vom PC oder schon gesendet (1.193.0): Löschvermerk, damit sie auch am PC verschwindet
    if (!own || own.exported || own.fromPc) {
      TR.markWorkoutDeleted(S.train, id, new Date());
      await store.set("train", S.train);
    }
    S.workouts = S.workouts.filter((w) => w.id !== id);
    await saveNow();
    refreshCatalog();
    go("home");
  },
  "pending-toggle": (el) => {
    S.pendingOpen = S.pendingOpen === el.dataset.arg ? null : el.dataset.arg;
    render();
  },
  "pending-edit": (el) => {
    const it = PD.pendingItems(S).find((x) => x.key === el.dataset.arg);
    if (!it?.edit) return;
    const t = it.edit;
    Object.assign(S, t.set ?? {});
    S.trainNotice = null;
    S.view = t.view;
    S.arg = t.viewArg ?? null;
    const fn = t.act ? actions[t.act] : null;
    if (fn) fn({ dataset: { arg: t.arg }, closest: () => null });
    render();
    window.scrollTo(0, 0);
  },
  "pending-discard": async (el) => {
    const all = PD.pendingItems(S);
    const it = all.find((x) => x.key === el.dataset.arg);
    if (!it) return;
    if (!el.dataset.swiped && !confirmTwice(el, it.status === "Löschung" ? "Nochmal tippen: wiederherstellen" : "Nochmal tippen: verwerfen")) return;
    let stores;
    try {
      stores = PD.discardItem(S, it, all);
    } catch (e) {
      return toast(e.message, true);
    }
    for (const name of stores) await store.set(name, name === "body" ? S.body.local : S[name]);
    if (stores.includes("train")) refreshCatalog();
    S.pendingOpen = null;
    toast(it.status === "Löschung" ? `„${it.title}“ wiederhergestellt` : `„${it.title}“ verworfen`);
    render();
  },
  "pending-wo-discard": async (el) => {
    if (!el.dataset.swiped && !confirmTwice(el, "Nochmal tippen: Training verwerfen")) return;
    S.workouts = S.workouts.filter((w) => w.id !== el.dataset.arg);
    await saveNow();
    toast("Training verworfen");
    render();
  },
  // Offene Daten (1.94.0): ganze Rubrik nach Wischen nach rechts und Rückfrage verwerfen
  "pending-area-cancel": () => {
    S.pendingAreaConfirm = null;
    render();
  },
  "pending-area-discard": async (el) => {
    const area = el.dataset.arg;
    S.pendingAreaConfirm = null;
    const changed = new Set();
    let n = 0;
    let kept = 0;
    // Einträge einzeln verwerfen (Reihenfolge neu ermitteln, weil Teile zusammenhängen können)
    for (let guard = 0; guard < 2000; guard++) {
      const all = PD.pendingItems(S);
      const next = all.filter((x) => x.area === area).find((x) => !x._skip && !(S._pendingSkip ?? new Set()).has(x.key));
      if (!next) break;
      try {
        for (const s of PD.discardItem(S, next, all)) changed.add(s);
        n++;
      } catch {
        (S._pendingSkip ??= new Set()).add(next.key);
        kept++;
      }
    }
    S._pendingSkip = null;
    for (const name of changed) await store.set(name, name === "body" ? S.body.local : S[name]);
    if (changed.has("train")) refreshCatalog();
    if (area === "training") {
      const before = S.workouts.length;
      S.workouts = S.workouts.filter((w) => !(w.status === "done" && !w.exported));
      n += before - S.workouts.length;
      await saveNow();
    }
    if (area === "nutrition" && S.food) {
      n += N.discardUnsentFood(S.food.local);
      await store.set("nutrition", S.food.local);
    }
    S.pendingOpen = null;
    toast(`${n} ${n === 1 ? "Eintrag" : "Einträge"} verworfen${kept ? ` – ${kept} bleiben, weil sie noch verwendet werden` : ""}`);
    render();
  },
  "account-new": () => {
    S.accountForm = null;
    go("account-new");
  },
  "account-create": async () => {
    const val = (id) => document.getElementById(id)?.value ?? "";
    const f = { name: val("acc-name"), sex: val("acc-sex"), birthDate: val("acc-birth"), heightCm: val("acc-height"), error: null, busy: true };
    S.accountForm = f;
    render();
    try {
      const reload = await createAccount(f);
      S.accountForm = null;
      if (reload) {
        toast(`Konto „${f.name.trim()}“ angelegt`);
        setTimeout(() => location.reload(), 600);
        return;
      }
      toast(`Konto „${f.name.trim()}“ angelegt`);
      go("home");
    } catch (e) {
      S.accountForm = { ...f, busy: false, error: e.message };
      render();
    }
  },
  "account-switch": (el) => switchAccount(el.dataset.arg),
  // Konto umbenennen (1.48.0): ein anderes Konto bekommt den Namen beim nächsten Wechsel auch im Profil
  "account-rename-cancel": () => {
    S.accRename = null;
    rerenderKeepScroll();
  },
  "account-rename": (el) => {
    S.accRename = el.dataset.arg;
    rerenderKeepScroll();
    setTimeout(() => document.getElementById("acc-rename")?.focus(), 0);
  },
  "account-rename-save": async (el) => {
    const id = el.dataset.arg;
    const name = (document.getElementById("acc-rename")?.value ?? "").trim();
    if (!name || [...name].length > 60) return toast("Bitte einen Namen mit höchstens 60 Zeichen eingeben.", true);
    if (id === "") {
      S.mainAccountName = name;
      await store.setGlobal("mainName", name);
      await store.setGlobal("mainRename", name);
    } else {
      S.accounts = S.accounts.map((a) => (a.id === id ? { ...a, name, rename: name } : a));
      await store.setGlobal("accounts", S.accounts);
    }
    S.accRename = null;
    toast(`Umbenannt in „${name}“`);
    render();
  },
  "account-export": (el) => exportAccount(el),
  "account-delete": async (el) => {
    const id = el.dataset.arg;
    const name = accountName(id);
    if (!confirmTwice(el, "Nochmal tippen: endgültig löschen")) return;
    await store.clearAccount(id);
    S.accounts = S.accounts.filter((a) => a.id !== id);
    await store.setGlobal("accounts", S.accounts);
    toast(`Konto „${name}“ mit allen Daten gelöscht`);
    render();
  },
  "transfer-glucose": () => {
    S.healthTab = "glucose";
    return go("health");
  },
  "bar-reset": async () => {
    delete S.prefs.barSlots;
    await saveNow();
    toast("Untere Leiste: Training und Nutrition");
    render();
  },
  // Untermenü „Abschnitte“: zur Überschrift springen (1.33.0)
  "sheet-jump": (el) => {
    const h = jumpTargets[Number(el.dataset.arg)];
    S.tabsOpen = { ...(S.tabsOpen ?? {}), page: false };
    foldTabs();
    renderNav();
    const card = h?.closest(".card") ?? h;
    // scroll-padding-top (Höhe des Kopfs) sorgt dafür, dass die Karte unter dem Kopf beginnt
    card?.scrollIntoView({ block: "start", behavior: "smooth" });
  },
  "tabs-fold": (el) => {
    const key = el.dataset.arg;
    S.tabsOpen = { ...(S.tabsOpen ?? {}), [key]: !S.tabsOpen?.[key] };
    rerenderKeepScroll();
  },
  "menu-open": () => setMenu(true),
  // Erfassen | Auswerten oben auf der Seite (1.323.0, wie PC 1.0.385)
  "page-view": (el) => {
    const want = el.dataset.arg === "analysis" ? "analysis" : "entry";
    if (S.pageView === want) return;
    S.pageView = want;
    if (["diary", "food-history", "water-review", "food-totals", "food-fiber", "food-micros"].includes(S.view)) return go(want === "analysis" ? "food-totals" : "diary");
    go(S.view, S.arg);
  },
  // Zurück an den letzten Ort samt Reiter und Karte (1.353.0, navback.js)
  "nav-back": () => {
    S.menuOpen = false;
    void NB.goBackPlace(S, go);
  },
  "menu-go": (el) => {
    S.menuOpen = false;
    // Erfassen, außer ein Verweis zeigt auf einen Reiter der Auswertung (1.323.0)
    S.pageView = el.dataset.tab && D.pageView.viewOfTab(el.dataset.arg, el.dataset.tab) === "analysis" ? "analysis" : "entry";
    // Ziel in der Auswertung ohne eigenen Reiter, z. B. Overview „Schlafrhythmus“ → Sleep · Auswerten (1.409.0)
    if (el.dataset.page === "analysis") S.pageView = "analysis";
    // Links auf einen Reiter (wie #/training?tab=neat am PC). Aus dem Menü und der unteren Leiste führt
    // „Training“ seit 1.185.0 immer zu den Einheiten (Trainingsstart) – auch mit orangem Punkt für
    // fehlende Schritte; der Punkt bleibt und zeigt im Untermenü auf NEAT.
    if (el.dataset.arg === "training") {
      const fromNav = Boolean(el.closest(".drawer") || el.closest(".tabbar"));
      S.trainTab = fromNav ? "workouts" : (el.dataset.tab ?? S.trainTab ?? "workouts");
    }
    // Schritte aus der Overview (1.87.0): Tag der Overview öffnen und zum Feld „Schritte am Tag“ springen
    if (el.dataset.neatDate) {
      S.trainNeatDate = el.dataset.neatDate === todayIso() ? null : el.dataset.neatDate;
      S.trainErrors = null;
    }
    // Overview-Karte „Ernährung“ (1.374.0): Tagebuch des Tages der Overview
    if (el.dataset.diaryDate) S.diaryDate = el.dataset.diaryDate;
    const focusId = el.dataset.focus ?? null;
    if (focusId) {
      setTimeout(() => {
        const f = document.getElementById(focusId);
        if (!f) return;
        f.scrollIntoView({ block: "center" });
        f.focus({ preventScroll: true });
      }, 80);
    }
    // Body: direkt „Werte erfassen“, auf Wunsch beim Bereich (z. B. „entry:circumference“, 1.40.0)
    // Aus Menü und unterer Leiste (1.378.0, Meldung 23.12.2026): Body-Seite mit Reitern öffnen (Reiter „Erfassen“),
    // nicht direkt das Formular – sonst waren Protocols & Co. bei offenem Punkt nicht mehr erreichbar
    const fromMenu = Boolean(el.closest(".drawer") || el.closest(".tabbar"));
    if (el.dataset.arg === "body" && el.dataset.tab?.startsWith("entry") && !fromMenu) return bodyOpenEntry(el.dataset.tab.split(":")[1] ?? null);
    if (el.dataset.arg === "body" && el.dataset.tab?.startsWith("entry") && fromMenu) el.dataset.tab = "entry";
    // Check-Ins liegen seit 1.60.0 unter Body & Longevity; aus dem Menü seit 1.77.0 immer „Überblick“ (wie am PC)
    if (el.dataset.arg === "body") S.bodyTab = el.dataset.tab ?? (el.closest(".drawer") ? "overview" : S.bodyTab ?? "overview");
    // Fällige Hormongabe: direkt Superhuman → HRT (1.113.0)
    if (el.dataset.arg === "superhuman" && el.dataset.tab) S.superTab = el.dataset.tab;
    // Health-Reiter aus der Overview, z. B. Mikrobiom (1.277.0)
    if (el.dataset.arg === "health" && el.dataset.tab) S.healthTab = el.dataset.tab;
    // Nutrition · Auswerten (1.409.0): eigene Ansichten je Reiter, z. B. Energieverbrauch → Tagessumme
    if (el.dataset.arg === "nutrition" && NUTRITION_REVIEWS[el.dataset.tab]) return go(NUTRITION_REVIEWS[el.dataset.tab]);
    const sec = SECTIONS.find((x) => x.id === el.dataset.arg);
    return sec?.view ? go(sec.view) : go("pc-only", el.dataset.arg);
  },
  // Warnung „Hormongabe überfällig“ wegklicken bzw. direkt zum Eintragen (1.113.0)
  "hrt-alarm-ok": () => {
    ackHrtAlarms();
    render();
  },
  "hrt-alarm-go": () => {
    ackHrtAlarms();
    S.superTab = "hrt";
    go("super");
  },
  "rest-plus": () => adjustRest(15),
  "rest-minus": () => adjustRest(-15),
  "rest-stop": () => stopRest(),
};

/** Zweistufige Bestätigung im Knopf selbst (Browser-Dialoge sind auf dem Handy unpraktisch). */
export function confirmTwice(el, text) {
  if (el.dataset.armed === "1") return true;
  el.dataset.armed = "1";
  const old = el.textContent;
  el.textContent = text;
  setTimeout(() => {
    if (el.isConnected) {
      el.dataset.armed = "";
      el.textContent = old;
    }
  }, 3500);
  return false;
}

// ------------------------------------------------------------------ Bewegungssensor je Übung (1.320.0)

/** Ergebnis der laufenden Messung in den Satz schreiben (Wdh., Tempo in der Notiz). */
function applySensor(s) {
  const st = stopSensor() ?? sensorState();
  if (!st || st.reps <= 0) return;
  s.reps = st.reps;
  s.notes = D.repSensor.sensorNote(s.notes, st.timings);
}

/** Messort und konzentrische Richtung der Übung für den Zähler. */
function sensorOpts(we) {
  const m = mountInfo(we?.exerciseId);
  const ex = we ? exById().get(we.exerciseId) : null;
  return { mount: m.mount, concentric: m.concentric, sensitivity: sensitivityOf(we?.exerciseId), exerciseId: we?.exerciseId ?? null, exerciseName: ex?.name ?? null };
}

// Videoauswertung (1.336.0): Karte nach dem Auswerten neu zeichnen
setAnalysisRerender(() => rerenderKeepScroll());

// Empfindlichkeit geändert (1.334.0): eine laufende Messung der Übung startet mit dem neuen Wert neu
setOnSensitivity((exerciseId) => {
  const we = S.active?.exercises?.find((x) => x.exerciseId === exerciseId);
  const run = we && sensorState() && we.sets.find((x) => sensorOn(x.id));
  if (!run) return;
  stopSensor();
  void startSensor(we.id, run.id, rerenderKeepScroll, { ...sensorOpts(we), ask: false });
});

function sensorOff() {
  S.sensorEx = null;
  S.sensorWait = false;
  S.sideRun = null;
  restHooks.onEnd = null;
}

/** Übung, die der Sensor zählen kann (keine Cardio- oder Mobility-Übung). */
function sensorable(we) {
  const ex = we ? exById().get(we.exerciseId) : null;
  return !!ex && ex.category !== "cardio" && ex.category !== "mobility";
}

/**
 * Unilaterale Sätze mit Sensor (1.324.0, wie PC 1.0.386; Wunsch des Nutzers vom 15.12.2026).
 * Seite 1 fertig → Seitenwechsel (Timing der Übung: Seitenwechsel + Unilateral-Pause) → Seite 2:
 * am Weight Stack misst der Sensor weiter, an Loading Pin und Body fragt die App kurz, ob Seite 2
 * gleich war (Umstecken des Handys wäre zu umständlich). Erst danach wird der Satz abgehakt.
 * @returns true, wenn der Satz (noch) nicht abgehakt werden soll
 */
function sideFlow(we, s) {
  const SS = D.setSides;
  if (!SS) return false;
  const run = S.sideRun && S.sideRun.setId === s.id ? S.sideRun : null;
  if (run) {
    if (run.phase === "measure2" && sensorOn(s.id)) {
      const st = stopSensor();
      run.second = st && st.reps > 0 ? st.reps : run.second;
    }
    if (run.phase === "switch") {
      // Abgehakt im Seitenwechsel: Seite 2 wie Seite 1, Countdown endet ohne Folgen
      restHooks.onEnd = null;
      if (S.rest?.label) stopRest();
    }
    const sides = SS.assignSides(run.first, run.firstReps, run.second ?? run.firstReps);
    s.repsRight = sides.repsRight;
    s.repsLeft = sides.repsLeft;
    if (run.firstReps !== null) s.reps = run.firstReps;
    S.sideRun = null;
    return false;
  }
  if (!s.isUnilateral || !sensorOn(s.id)) return false;
  const st = stopSensor();
  if (st && st.reps > 0) {
    s.reps = st.reps;
    s.notes = D.repSensor.sensorNote(s.notes, st.timings);
  }
  const firstReps = Number.isFinite(s.reps) ? s.reps : null;
  const first = SS.firstSideOf(S.prefs.sensorFirstSide?.[we.exerciseId]);
  S.sideRun = { weId: we.id, setId: s.id, first, firstReps, second: firstReps, phase: "switch" };
  S.sensorEx = we.id;
  S.sensorWait = false;
  const sec = SS.switchSeconds(we.timing);
  if (sec > 0) {
    startRest(sec, "Seitenwechsel");
    restHooks.onEnd = () => sideTwo(we.id, s.id);
  } else sideTwo(we.id, s.id);
  saveSoon();
  rerenderKeepScroll();
  return true;
}

/** Nach dem Seitenwechsel: Seite 2 messen (Weight Stack) oder kurz fragen (Loading Pin, Body). */
function sideTwo(weId, setId) {
  const run = S.sideRun;
  if (!run || run.setId !== setId || !S.active) return;
  const we = findWe(weId);
  const s = findSet(weId, setId);
  if (!we || !s || s.isDone) {
    S.sideRun = null;
    rerenderKeepScroll();
    return;
  }
  if (mountInfo(we.exerciseId).mount === "stack") {
    run.phase = "measure2";
    void startSensor(weId, setId, rerenderKeepScroll, { ...sensorOpts(we), ask: false }).then((err) => {
      if (err) {
        run.phase = "ask";
        toast(err, true);
        rerenderKeepScroll();
      }
    });
  } else run.phase = "ask";
  rerenderKeepScroll();
}

/**
 * Nach dem Abhaken (1.324.0): Der nächste offene Satz wird erst am Ende der Pause im aktuellen
 * Plan gesucht – gelöschte, verschobene oder neue Sätze und Übungen zählen so mit. Liegt er in
 * einer anderen Übung, startet der Sensor dort erst nach Tippen auf „≋ Sensor“ (Handy umsetzen).
 */
function armNextSensor(we) {
  if (!S.prefs.sensorOn) {
    sensorOff();
    return;
  }
  const fromIndex = Math.max(0, S.active.exercises.findIndex((e) => e.id === we.id));
  const go = () => {
    S.sensorWait = false;
    if (!S.active || S.sensorEx === null) return;
    const next = D.setSides.nextOpenSet(S.active.exercises, S.sensorEx, fromIndex);
    const nwe = next ? findWe(next.exerciseId) : null;
    if (!next || !nwe) {
      sensorOff();
      toast("Alle Sätze erledigt – der Sensor ist aus.");
      rerenderKeepScroll();
      return;
    }
    if (next.otherExercise || !sensorable(nwe)) {
      sensorOff();
      toast(
        sensorable(nwe)
          ? `Nächste Übung: Handy an den Messort (${mountInfo(nwe.exerciseId).label}) und dort „≋ Sensor“ tippen.`
          : "Die nächste Übung zählt der Sensor nicht (Cardio oder Mobility) – er ist aus.",
      );
      rerenderKeepScroll();
      return;
    }
    S.sensorEx = nwe.id;
    void startSensor(nwe.id, next.setId, rerenderKeepScroll, { ...sensorOpts(nwe), ask: false }).then((err) => {
      if (err) {
        sensorOff();
        toast(err, true);
        rerenderKeepScroll();
      }
    });
    rerenderKeepScroll();
  };
  if (S.rest) {
    S.sensorWait = true;
    restHooks.onEnd = go;
  } else go();
}
