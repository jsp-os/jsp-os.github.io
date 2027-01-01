// Jumyō Stark Prinzip Mobil – Einstieg: Ansichten-Tabelle, Eingaben, Start. Logik in core.js, Speicher in store.js;
// Oberfläche seit 1.74.0 auf Module verteilt (appbase, sheets, navshell, workoutview, transferview, appactions …).
import { limitRows } from "./scrollrows.js";
import { isActiveTab, resetTransientState } from "./tabreset.js";
import * as NB from "./navback.js";
import { setModeSource, setPageViewSource, viewSwitchHtml } from "./primemode.js";
import { readActivityFiles } from "./watchparity.js";
import { readPolarExport, readWearableFiles } from "./wearableui.js";
import "./sheets.js";
import { bodyParityChange } from "./bodyparity.js";
import { goalsParityChange } from "./goalsparity.js";
import { initRowSwipe } from "./swiperow.js";
import { initPullRefresh } from "./pullrefresh.js";
import { RELOAD_EXTRA_VIEWS, saveReloadPlace, scrollToPlace, takeReloadPlace } from "./reloadplace.js";
import { initSwipeEdit } from "./swipeedit.js";
import * as PR from "./paritydata.js";
import { parityChangeB as parityChange } from "./parity.js";
import "./navshell.js";
import * as C from "./core.js";
import * as store from "./store.js";
import * as D from "./pcdomain.js";
import { foodChange, foodInput, foodState, initFood, viewDish, viewFood, viewFoodReview } from "./food.js";
import { bodyChange, bodyInput, bodyOpenEntry, bodyState, initBody, viewBody, viewBodyEntry, viewBodyMetric } from "./body.js";
import { SECTIONS, barSlots } from "./nav.js";
import * as P from "./pcdb.js";
import { openTabsOf } from "./openitems.js";
import { startOpenJump } from "./openjump.js";
import { hydraChange, viewWaterReview } from "./waterreview.js";
import { afterRenderSensorik, sensorikChange, sensorikInput } from "./sensorik.js";
import { planPdfChange } from "./planpdf.js";
import { stopRecordingIfLeft } from "./videorec.js";
import { rollDay } from "./appday.js";
import { setNutritionMarks, diaryCaffeineChange, diaryChange, diaryInput, initDiary, initTimelineDrag, timelineChange, timelineInput, today as todayIso, viewDiary, viewFastEntry, viewFoodFiber, viewFoodMicros, viewFoodTotals, viewNutritionHistory, viewSuppIntake } from "./diary.js";
import * as FT from "./fastdata.js";
import * as SP from "./supplements.js";
import { initVendor, vendorChange, viewVendor } from "./vendorui.js";
import * as MI from "./machineimages.js";
import { catalogChange, initCatalog } from "./catalogui.js";
import { goalChange, initGoals, viewGoals } from "./goalsui.js";
import * as GL from "./goals.js";
import { blsBoot, blsChange, blsInput, initBls, viewBls } from "./blsui.js";
import { initOff, offBoot } from "./offui.js";
import { focusIndex, initOverview, machinesOf, minutesSince, overviewChange, shiftOverviewDay } from "./overview.js";
import { initPrimeCore } from "./primecore.js";
import { initDaySwipe } from "./dayswipe.js";
import { initLogs, logsChange, logsInput, viewLogEdit, viewRecovery, viewSleep } from "./logs.js";
import { initNapTile, renderNapBar } from "./naptile.js";
import * as LG from "./logsdata.js";
import { initInsights, viewInsights } from "./insightsview.js";
import { initConnections, setNapUnits } from "./connections.js";
import { initOneInput } from "./oneinput.js";
import { initWeeklyReports } from "./weeklyreports.js";
import { initTodos, todoChange, todoInput, viewChecklistEdit, viewTodos } from "./todos.js";
import * as TD from "./todosdata.js";
import { healthChange, healthInput, initHealth, viewHealth, viewLabEdit, viewLabReport } from "./health.js";
import { initLongevity } from "./longevityview.js";
import { initSpiro, spiroChange } from "./spiroview.js";
import { initMicrobiome, microbiomeChange } from "./microbiome.js";
import { initProtocols, protocolsChange, protocolsInput } from "./protocolsview.js";
import * as HD from "./healthdata.js";
import { initSuper, superChange, superInput, viewHrtEdit, viewProtocolEdit, viewSubstanceEdit, viewSuper } from "./super.js";
import * as SD from "./superdata.js";
import * as CD from "./checklistdata.js";
import * as CF from "./caffeinedata.js";
import * as AL from "./alcoholdata.js";
import * as GLD from "./glucosedata.js";
import { icoachChange, icoachInput, initICoach, magazineLinksHtml, overviewCaffeine, viewICoach } from "./icoach.js";
import { alcoholChange } from "./alcoholview.js";
import { initSettings, layoutChange, settingsChange, settingsInput, viewSettings } from "./settingsview.js";
import * as PS from "./pcsettings.js";
import * as DP from "./devprefs.js";
import { enhanceInfo, initInfoNotes } from "./infonotes.js";
import { stageChange } from "./stage.js";
import { posingChange } from "./posing.js";
import { failed as trainFailed, initTraining, persistTrain, setNotice as trainSetNotice, trainingChange, trainingInput, viewTrainingSection } from "./training.js";
import { initTrainingStats } from "./trainingstats.js";
import { moveChange, promotePlannedRest, shiftPlanMonth, shiftState } from "./plancalendar.js";
import { initTrainingDb, machineNeighbor, saveExerciseRow, stepMachine } from "./trainingdb.js";
import * as TR from "./trainingdata.js";
import * as HX from "./hyrox.js";
import * as GY from "./gymsui.js";
import { gymsState } from "./gymsdata.js";
import { initExtras, quickFillInput, quickFillUpload, viewQuickFill } from "./extras.js";
import { viewMealPlan } from "./planparity.js";
import { recipeChange, recipeInput, viewRecipeEdit, viewRecipes } from "./recipesui.js";
import { nutriDbChange, nutriDbInput, viewBlsDb, viewFoodDb, viewOffDb, viewSuppCompare, viewSuppDb, viewSuppEdit, viewStackEdit } from "./nutridb.js";
import { viewSearch, searchInput } from "./searchview.js";
import { imageSearchChange } from "./imagesearch.js";
import { reviewChange } from "./reviewparity.js";
import { pdfParityChange } from "./pdfparity.js";
import { watchParityChange } from "./watchparity.js";
import { mergeDoublesText, watchLinkChange } from "./watchlink.js";
import { cardioPickChange } from "./cardiolive.js";
import { app, esc, go, header, refreshCatalog, render, restEl, S, saveNow, saveSoon, setRender, toast } from "./appbase.js";
import { foldTabs, sheetRoot } from "./sheets.js";
import { initAutosave } from "./autosave.js";
import * as ND from "./nutridraft.js";
import { brokenViewHtml, initSafeguard, logError, restoreRescue, safeguardActions } from "./safeguard.js";
import { initPainPrompt } from "./painprompt.js";
import { measureHead, renderNav, rerenderKeepScroll } from "./navshell.js";
import { stopSensor } from "./repsensor.js";
import { readBackupFile, readMasterFile, setBackupRerender } from "./transferview.js";
import { renderRest, tone, unlockAudio, wakeLock } from "./resttimer.js";
import { initStopwatch } from "./stopwatch.js";
import { applyPrefs, notify, startReminders, syncSections } from "./devsettings.js";
import { accountsCard, applyPendingRename, renameActiveAccount, viewAccountNew } from "./accounts.js";
import { loadFile } from "./catalogload.js";
import { barSlotsHtml, viewHelp, viewHome, viewPcOnly, viewPlans, viewSetup } from "./homeview.js";
import { backfillInput, viewBackfill } from "./backfillform.js";
import { initMachineQuick } from "./machinequick.js";
import { initNewMachine } from "./newmachine.js";
import { addExercise, applyDivisionWeights, findSet, findWe, pickerResults, startBackfill, startCardioPick, startPlanDay, startWorkout, viewDetail, viewFinish, viewMachine, viewPicker, viewWorkout } from "./workoutview.js";
import { viewPending, viewSend, viewTransfer } from "./transferview.js";
import { actions, confirmTwice } from "./appactions.js";
import "./mapzoom.js";
import { initChartFull } from "./chartfull.js";
import { applyAutoTimes, syncMet } from "./cardiofields.js";
import { setBodyMapMode } from "./cardiomap.js";
import { polarRelayBoot } from "./polarrelay.js";

// Maschinenbilder (1.67.0): Platzhalter <img data-mimg> nach jedem Zeichnen füllen
new MutationObserver(() => MI.hydrate(app)).observe(app, { childList: true, subtree: true });

initInfoNotes(app);
// 1.299.0: Grafiken im Querformat bildschirmfüllend, Kopf und Leiste ausgeblendet
initChartFull();

const VIEWS = {
  sleep: viewSleep,
  recovery: viewRecovery,
  "log-edit": viewLogEdit,
  insights: viewInsights,
  todos: viewTodos,
  "checklist-edit": viewChecklistEdit,
  icoach: viewICoach,
  health: viewHealth,
  "lab-edit": viewLabEdit,
  "lab-report": viewLabReport,
  super: viewSuper,
  "hrt-edit": viewHrtEdit,
  "protocol-edit": viewProtocolEdit,
  "substance-edit": viewSubstanceEdit,
  diary: () => viewDiary(),
  "food-history": viewNutritionHistory,
  "water-review": viewWaterReview,
  "food-totals": viewFoodTotals,
  "food-fiber": viewFoodFiber,
  "food-micros": viewFoodMicros,
  food: viewFood,
  "food-review": viewFoodReview,
  body: viewBody,
  "body-metric": viewBodyMetric,
  "body-entry": viewBodyEntry,
  dish: viewDish,
  setup: viewSetup,
  home: viewHome,
  training: viewTrainingSection,
  settings: viewSettings,
  transfer: viewTransfer,
  "pc-only": viewPcOnly,
  plans: viewPlans,
  workout: viewWorkout,
  picker: viewPicker,
  machine: viewMachine,
  finish: viewFinish,
  // Nachtragen wie am PC (1.287.0): erst Art, Datum, Beginn, Dauer, Anstrengung
  backfill: viewBackfill,
  send: viewSend,
  pending: viewPending,
  "account-new": viewAccountNew,
  "supp-intake": viewSuppIntake,
  "fast-entry": viewFastEntry,
  vendor: viewVendor,
  mimages: MI.viewMachineImages,
  goals: viewGoals,
  bls: viewBls,
  detail: viewDetail,
  help: viewHelp,
  quickfill: viewQuickFill,
  "meal-plan": viewMealPlan,
  // Nutrition wie am PC (1.147.0): Vorlagen & Rezepte, Datenbanken
  recipes: viewRecipes,
  "recipe-edit": viewRecipeEdit,
  "food-db": viewFoodDb,
  "bls-db": viewBlsDb,
  "off-db": viewOffDb,
  "supp-db": viewSuppDb,
  "supp-db-edit": viewSuppEdit,
  "stack-edit": viewStackEdit,
  "supp-cmp": viewSuppCompare,
  search: viewSearch,
};

/**
 * Erfassen | Auswerten (1.323.0, wie PC 1.0.385, Entwurf C): Hauptansicht je Bereich mit dem Schalter
 * oben. Nutrition: „Verlauf“ ist die Auswertung, alle anderen Ansichten gehören zum Erfassen.
 */
const SPLIT_VIEWS = new Set(["training", "diary", "food-history", "water-review", "food-totals", "food-fiber", "food-micros", "sleep", "recovery", "body", "health", "super"]);
const NUTRITION_REVIEW_VIEWS = new Set(["food-history", "water-review", "food-totals", "food-fiber", "food-micros"]);
const NUTRITION_ENTRY_VIEWS = new Set(["diary", "food", "dish", "fast-entry", "meal-plan", "recipes", "recipe-edit", "food-db", "bls-db", "off-db", "supp-db", "supp-db-edit", "stack-edit"]);

/** Menü Nutrition (Erfassen und Auswerten): hier gilt der Entwurf mit Speichern-Knopf (1.368.0) */
const NUTRITION_DRAFT_VIEWS = new Set([...NUTRITION_ENTRY_VIEWS, ...NUTRITION_REVIEW_VIEWS, "food-review"]);

function syncPageView() {
  if (NUTRITION_REVIEW_VIEWS.has(S.view)) S.pageView = "analysis";
  else if (NUTRITION_ENTRY_VIEWS.has(S.view)) S.pageView = "entry";
}

/** Bereich und Reiter der Ansicht für die Magazin-Links (Schlüssel wie am PC), sonst null. */
function magazineSpot() {
  const v = S.view;
  if (v === "diary") return ["nutrition", "diary"];
  if (v === "food-db") return ["nutrition", "foods"];
  if (v === "supp-db") return ["nutrition", "supplements"];
  if (v === "health") return ["health", S.healthTab ?? "draws"];
  if (v === "body") return ["body", S.bodyTab ?? ""];
  if (v === "training") return ["training", S.trainTab ?? ""];
  if (v === "super") return ["superhuman", S.superTab ?? ""];
  return null;
}

let heute = null;
/** Offener Ort vor dem letzten Klick (`notePlace`), gilt höchstens 300 ms */
let settlePlace = null;

function renderApp() {
  settlePlace?.();
  const neu = todayIso();
  rollDay(S, heute, neu);
  heute = neu;
  if (!S.catalog && S.view !== "help" && S.view !== "account-new") S.view = "setup";
  syncSections();
  syncPageView();
  let html;
  try {
    html = (VIEWS[S.view] || viewHome)();
  } catch (e) {
    // Auffangnetz (1.409.0): Seite mit Ausweg statt einer leeren oder alten Ansicht
    console.error(e);
    logError(e, "Anzeige");
    html = brokenViewHtml(header);
  }
  if (SPLIT_VIEWS.has(S.view) && S.catalog) html = html.replace("</header>", `</header><div class="wrap page-view-bar">${viewSwitchHtml()}</div>`);
  // Magazine des Reiters unten (1.339.0, wie PC 1.0.401)
  const mag = magazineSpot();
  if (mag) {
    const links = magazineLinksHtml(mag[0], mag[1]);
    const end = html.lastIndexOf("</main>");
    if (links && end >= 0) html = `${html.slice(0, end)}${links}${html.slice(end)}`;
  }
  // Nutrition mit Speichern-Knopf (1.368.0): Leiste mit offenen Änderungen
  // Offene Änderungen (auch aus der Schnellerfassung, 1.376.3) bleiben überall sichtbar; im offenen
  // Schnellblatt steht die Leiste im Blatt selbst
  const draftBar = S.quickOpen ? "" : ND.draftBarHtml();
  if (draftBar) html += draftBar;
  document.body.classList.toggle("has-nd-bar", Boolean(draftBar));
  app.innerHTML = html;
  // Seitenwechsel: Inhalt gleitet weich herein – nur beim Wechsel der Ansicht, nicht bei jeder Aktion
  const viewKey = `${S.view}|${S.trainTab ?? ""}|${S.healthTab ?? ""}|${S.bodyTab ?? ""}|${S.superTab ?? ""}|${S.pageView ?? ""}`;
  if (viewKey !== renderApp.lastKey) {
    if (renderApp.lastKey !== undefined) {
      app.classList.remove("view-enter");
      void app.offsetWidth;
      app.classList.add("view-enter");
      clearTimeout(renderApp.enterT);
      renderApp.enterT = setTimeout(() => app.classList.remove("view-enter"), 400);
    }
    renderApp.lastKey = viewKey;
  }
  // Kleingedrucktes hinter das Info-Symbol (1.64.0) – sofort, damit nichts aufblitzt
  enhanceInfo(app);
  foldTabs();
  // Verlauf und Zeiträume vergleichen (1.229.0): höchstens 10 Zeilen sichtbar, Rest per Bildlaufleiste
  limitRows(app);
  renderNav();
  measureHead();
  if (S.view === "picker") {
    // Fach „Neue Maschine“ offen (1.399.1): die Suche dahinter bekommt keinen Fokus, dort gilt das Feld „Name“
    const q = S.newMachine ? null : document.getElementById("q");
    q?.focus();
  }
  renderRest();
  // Sensorik (1.334.0): laufende Kamera-Vorschau an das neue Video hängen, sonst beenden
  afterRenderSensorik();
  // Videoaufnahme (1.335.0): Übung nicht mehr im laufenden Training → Aufnahme beenden
  stopRecordingIfLeft(S.active);
}
setRender(renderApp);
Object.assign(actions, safeguardActions(() => render()));
initSafeguard({ toast, view: () => [S.view, S.trainTab, S.healthTab, S.bodyTab, S.superTab].filter(Boolean).join("/"), version: C.MOBILE_VERSION });
startOpenJump();
setBackupRerender(() => rerenderKeepScroll());

// ------------------------------------------------------------------ Eingaben

/** Reiter erneut angetippt (Regel 1.265.0): Offenes verwerfen, Seite neu zeichnen, nach oben. */
function resetToTab() {
  resetTransientState(S);
  go(S.view, S.arg);
}

/**
 * Ort vor einem Klick merken (1.353.0, `navback.js`): Wechselt der Klick Ansicht oder Reiter – sofort
 * oder kurz danach –, kommt der Ort davor auf den Zurück-Stapel (letzte zwei Orte).
 */
function notePlace(el) {
  if (el.dataset.act === "nav-back") return;
  const before = NB.snapshot(S);
  let done = false;
  const settle = () => {
    if (done || NB.snapshot(S).key === before.key) return false;
    done = true;
    NB.pushPlace(before);
    return true;
  };
  // Zeichnet der Klick die neue Seite, kommt der Ort davor schon dabei auf den Stapel (1.409.0) –
  // vorher wurde jede neue Seite zweimal berechnet, nur um den Zurück-Knopf zu zeigen
  settlePlace = settle;
  const check = () => {
    if (!settle()) return;
    // Zurück-Knopf zeigen, ohne eine Eingabe zu stören
    if (!document.activeElement?.matches?.("input, textarea, select")) rerenderKeepScroll();
  };
  queueMicrotask(check);
  setTimeout(() => {
    check();
    if (settlePlace === settle) settlePlace = null;
  }, 300);
}

app.addEventListener("click", (ev) => {
  const el = ev.target.closest("[data-act],[data-go]");
  if (!el || el.disabled) return;
  unlockAudio();
  notePlace(el);
  // Eintrag im Fach gewählt: Fach schließen
  if (el.dataset.sheetKey) S.tabsOpen = { ...(S.tabsOpen ?? {}), [el.dataset.sheetKey]: false };
  // Regel 1.265.0: schon offener Reiter → alles Offene abbrechen, Reiter neu aufbauen
  if (isActiveTab(el)) return resetToTab();
  if (el.dataset.go) {
    return go(el.dataset.go, el.dataset.arg ?? null);
  }
  const fn = actions[el.dataset.act];
  if (fn) fn(el);
});

// Fächer von unten liegen außerhalb von #app: Klicks dort genauso behandeln
sheetRoot.addEventListener("click", (ev) => {
  const el = ev.target.closest("[data-act],[data-go]");
  if (!el || el.disabled) return;
  notePlace(el);
  if (el.dataset.sheetKey) S.tabsOpen = { ...(S.tabsOpen ?? {}), [el.dataset.sheetKey]: false };
  if (isActiveTab(el)) return resetToTab();
  if (el.dataset.go) return go(el.dataset.go, el.dataset.arg ?? null);
  actions[el.dataset.act]?.(el);
});
// Eingaben in Fächern (1.228.0: Quiz im Evolve-Modul – Ultima-Edition-Auswahl und Suche)
sheetRoot.addEventListener("input", (ev) => {
  if (ev.target.dataset?.ic) icoachInput(ev.target);
});

restEl.addEventListener("click", (ev) => {
  const el = ev.target.closest("[data-act]");
  if (el) actions[el.dataset.act]?.(el);
});

/** Ø MET und MET-min eines Cardio-Satzes abgleichen und im jeweils anderen Feld zeigen (1.398.0) */
function showMet(el, s) {
  const met = syncMet(s, D.metMinutes);
  for (const [col, value] of [["avg_met", met.avg], ["device_met_min", met.minutes]]) {
    const field = document.getElementById(`c-${el.dataset.we}-${el.dataset.set}-${col}`);
    if (field && field !== el) field.value = value === null ? "" : C.fmtNum(value, 1);
  }
}

app.addEventListener("input", (ev) => {
  if (backfillInput(ev.target)) return;
  const el = ev.target;
  if (sensorikInput(el)) return;
  if (protocolsInput(el)) return;
  if (searchInput(el)) return;
  if (settingsInput(el)) return;
  if (recipeInput(el)) return;
  if (nutriDbInput(el)) return;
  if (foodInput(el)) return;
  if (diaryInput(el)) return;
  if (timelineInput(el)) return;
  if (blsInput(el)) return;
  if (quickFillInput(el)) return;
  if (bodyInput(el)) return;
  if (logsInput(el)) return;
  if (todoInput(el)) return;
  if (icoachInput(el)) return;
  if (healthInput(el)) return;
  if (superInput(el)) return;
  if (GY.gymsInput(el)) return;
  if (trainingInput(el)) return;
  if (el.id === "q") {
    S.query = el.value;
    document.getElementById("results").innerHTML = pickerResults();
    return;
  }
  if (el.dataset.f === "reps" || el.dataset.f === "weightKg") {
    // Restpause „8+3+2“ bzw. Drop „10+8+6“ / „60+50+40“ (1.289.0, wie PC 1.0.349)
    const s = findSet(el.dataset.we, el.dataset.set);
    const id = `${el.dataset.we}-${el.dataset.set}`;
    const repsText = document.getElementById(`r-${id}`)?.value ?? "";
    const weightText = document.getElementById(`w-${id}`)?.value ?? "";
    if (s && (repsText.includes("+") || weightText.includes("+") || s.parts)) {
      const e = D.setTiming.readSetEntry(repsText, weightText, s.kind ?? null);
      const r = C.parseNum(e.reps);
      const w = C.parseNum(e.weight);
      s.reps = r === null ? null : Number.isNaN(r) ? NaN : Math.round(r);
      if (C.profileTotal(s.rp) === null) s.weightKg = w;
      s.parts = e.hint ? null : D.setTiming.partsToJson(e.parts);
      if (!s.parts) s.kind = null;
      el.setAttribute("aria-invalid", e.hint ? "true" : "false");
      el.style.borderColor = e.hint ? "var(--danger)" : "";
      el.title = e.hint ?? "";
      saveSoon();
      return;
    }
  }
  if (el.dataset.f) {
    const s = findSet(el.dataset.we, el.dataset.set);
    if (!s) return;
    const v = C.parseNum(el.value);
    const ok = v === null || !Number.isNaN(v);
    el.setAttribute("aria-invalid", ok ? "false" : "true");
    el.style.borderColor = ok ? "" : "var(--danger)";
    const f = el.dataset.f;
    if (f === "holdTime") {
      // Haltezeit bei Mobility (1.303.0): „0:45“ (m:ss) oder Minuten
      const sec = D.cardio.parseDuration(el.value);
      const good = sec === null || !Number.isNaN(sec);
      el.setAttribute("aria-invalid", good ? "false" : "true");
      el.style.borderColor = good ? "" : "var(--danger)";
      s.durationSeconds = sec;
      saveSoon();
      return;
    }
    if (f.startsWith("c:")) {
      // Cardio-Felder wie am PC (1.253.0): Spalte von workout_set im Satz unter `extra`
      const col = f.slice(2);
      const value = v === null || Number.isNaN(v) ? null : v;
      // Ø MET oder MET-min (1.398.0): der getippte Wert gilt, der andere wird gerechnet
      if (col === "avg_met") {
        s.avgMet = value;
        if (value === null) s.extra = { ...(s.extra ?? {}), device_met_min: null };
      } else {
        s.extra = { ...(s.extra ?? {}), [col]: value };
        if (col === "device_met_min") s.avgMet = null;
      }
      if (col === "avg_met" || col === "device_met_min") showMet(el, s);
      saveSoon();
      return;
    }
    if (f.startsWith("rp:")) {
      if (!s.rp) s.rp = C.emptyProfiles();
      s.rp[f.slice(3)] = v;
      const total = C.profileTotal(s.rp);
      if (total !== null) s.weightKg = total;
      const kg = document.getElementById(`w-${el.dataset.we}-${el.dataset.set}`);
      if (kg) {
        kg.value = C.fmtNum(s.weightKg);
        kg.readOnly = total !== null;
        kg.classList.toggle("sum", total !== null);
      }
      saveSoon();
      return;
    }
    if (f === "reps") s.reps = v === null ? null : Number.isNaN(v) ? NaN : Math.round(v);
    // Wiederholungen je Seite bei unilateralen Sätzen (1.324.0, wie PC 1.0.386)
    else if (f === "repsRight" || f === "repsLeft") s[f] = v === null ? null : Number.isNaN(v) ? NaN : Math.round(v);
    else if (f === "weightKg") s.weightKg = v;
    else if (f === "rpe") s.rpe = v;
    else if (f === "durationMin") {
      s.durationSeconds = v === null ? null : Number.isNaN(v) ? NaN : Math.round(v * 60);
      showMet(el, s);
      // Nachtragen/Bearbeiten einer Cardio-Einheit: Dauer und Beginn mitrechnen (1.254.0, wie PC 1.0.315)
      const exs = C.allExercises(S.catalog, S.localExercises);
      applyAutoTimes(S.active, (id) => exs.find((e) => e.id === id)?.category === "cardio", { today: todayIso(), startBefore: D.workoutAutoTime?.startBefore });
      // Felder oben neben „Gym“ (1.399.0) mitführen
      for (const [id, val] of [["wo-top-start", S.active.startTime], ["wo-top-duration", S.active.durationMin]]) {
        const feld = document.getElementById(id);
        if (feld) feld.value = val ?? "";
      }
    }
    else if (f === "distanceKm") s.distanceM = v === null ? null : Number.isNaN(v) ? NaN : Math.round(v * 1000);
    saveSoon();
    return;
  }
  if (el.dataset.setting) {
    const we = findWe(el.dataset.we);
    we.settings[el.dataset.setting] = el.value.trim() || null;
    saveSoon();
    return;
  }
  if (el.dataset.field === "notes") {
    const we = findWe(el.dataset.we);
    we.notes = el.value.slice(0, 500) || null;
    saveSoon();
    return;
  }
  if (el.dataset.field === "machineId") {
    // Gerät einer Cardio-Übung (1.96.0): Körperkarte nach dessen Muskelgruppen
    const we = findWe(el.dataset.we);
    we.machineId = el.value || null;
    saveSoon();
    rerenderKeepScroll();
    return;
  }
  if (el.dataset.timing) {
    // Timing der Übung (1.289.0, wie PC 1.0.349): leer = Standardwert
    const we = findWe(el.dataset.we);
    if (!we) return;
    const v = C.parseNum(el.value);
    const ok = v === null || !Number.isNaN(v);
    el.setAttribute("aria-invalid", ok ? "false" : "true");
    if (!ok) return;
    we.timing = D.setTiming.withTiming(we.timing, el.dataset.timing, v);
    saveSoon();
    return;
  }
  if (el.dataset.field === "restSeconds") {
    const we = findWe(el.dataset.we);
    const v = C.parseNum(el.value);
    we.restSeconds = v === null || Number.isNaN(v) ? null : Math.min(3600, Math.max(0, Math.round(v)));
    saveSoon();
    return;
  }
  if (el.dataset.cfield && S.active?.competition) {
    const c = S.active.competition;
    const f = el.dataset.cfield;
    if (f === "location") c.location = el.value.trim() || null;
    else if (f === "finish") {
      c.finishText = el.value;
      c.finishSeconds = HX.parseFinishTime(el.value);
      el.setAttribute("aria-invalid", Number.isNaN(c.finishSeconds) ? "true" : "false");
    } else if (["rank", "field", "rankAge", "fieldAge"].includes(f)) {
      const v = C.parseNum(el.value.replace(/\./g, ""));
      c[f] = v === null ? null : Number.isNaN(v) ? NaN : v;
      el.setAttribute("aria-invalid", Number.isNaN(c[f]) ? "true" : "false");
    }
    saveSoon();
    return;
  }
  if (el.dataset.wfield) {
    const f = el.dataset.wfield;
    // von Hand geändert: nicht mehr aus den Blöcken nachrechnen
    if (f === "durationMin") S.active.autoDur = false;
    if (f === "startTime") S.active.autoStart = false;
    S.active[f] = f === "title" ? el.value : f === "durationMin" ? C.parseNum(el.value) : el.value.trim() || null;
    saveSoon();
  }
});

app.addEventListener("change", async (ev) => {
  const el = ev.target;
  // Ansicht der Körperkarte (1.303.0): gilt für alle Karten, zuletzt gewählte bleibt
  if (el.dataset?.bodyMapMode !== undefined) {
    setBodyMapMode(el.value);
    return void renderApp();
  }
  // Nachtragen (1.287.0): Auswahl des Trainingstags neu zeichnen
  if (backfillInput(el)) return void (el.dataset.bf === "dayId" && renderApp());
  if (el.dataset?.qfUpload !== undefined) return void quickFillUpload(el);
  // Zieltag im Dialog „Einheiten verschieben“ (1.358.0)
  if (moveChange(el)) return;
  if (imageSearchChange(el)) return;
  if (recipeChange(el)) return;
  if (nutriDbChange(el)) return;
  if (foodChange(el)) return;
  if (protocolsChange(el)) return;
  if (bodyChange(el)) return;
  if (diaryCaffeineChange(el)) return;
  if (alcoholChange(el)) return;
  if (timelineChange(el)) return;
  if (diaryChange(el)) return;
  if (el?.dataset?.hydra) {
    void hydraChange(el);
    return;
  }
  if (sensorikChange(el, rerenderKeepScroll)) return;
  if (planPdfChange(el, rerenderKeepScroll)) return;
  if (vendorChange(el)) return;
  if (MI.machineImageChange(el)) return;
  if (catalogChange(el)) return;
  if (goalChange(el)) return;
  if (settingsChange(el)) return;
  if (layoutChange(el)) return;
  if (blsChange(el)) return;
  if (overviewChange(el)) return;
  if (parityChange(el)) return;
  if (bodyParityChange(el)) return;
  if (goalsParityChange(el)) return;
  if (reviewChange(el)) return;
  if (pdfParityChange(el)) return;
  if (watchParityChange(el)) return;
  if (watchLinkChange(el)) return;
  if (cardioPickChange(el)) return;
  if (logsChange(el)) return;
  if (todoChange(el)) return;
  if (icoachChange(el)) return;
  if (healthChange(el)) return;
  if (spiroChange(el)) return;
  if (microbiomeChange(el)) return;
  if (superChange(el)) return;
  if (GY.gymsChange(el)) return;
  if (stageChange(el)) return;
  if (posingChange(el)) return;
  if (trainingChange(el)) return;
  if (el.dataset?.cfield && S.active?.competition) {
    const c = S.active.competition;
    if (el.dataset.cfield === "division") {
      c.division = el.value || null;
      applyDivisionWeights(S.active, c.division);
      saveSoon();
      return rerenderKeepScroll();
    }
    if (el.dataset.cfield === "ageGroup") {
      c.ageGroup = el.value || null;
      return saveSoon();
    }
  }
  if (el.dataset?.bar !== undefined && el.dataset?.bar !== null && el.matches?.("[data-bar]")) {
    const slots = [...barSlots(S.prefs.barSlots)];
    slots[Number(el.dataset.bar)] = el.value;
    S.prefs.barSlots = slots;
    await saveNow();
    renderNav();
    return toast("Untere Leiste angepasst");
  }
  if (el.id === "only-nr") {
    S.prefs.onlyNumbered = el.checked;
    saveSoon();
    document.getElementById("results").innerHTML = pickerResults();
  } else if (el.id === "pick-mobility") {
    // Mobilisations-Bibliothek (1.328.0): nur Mobilisationen, nach Zonen geordnet
    S.prefs.pickMobility = el.checked;
    saveSoon();
    document.getElementById("results").innerHTML = pickerResults();
  } else if (el.id === "pick-show-m" || el.id === "pick-show-e") {
    // Übungsauswahl (1.243.0): Maschinen bzw. Übungen ausblenden, gilt auf diesem Handy
    S.prefs[el.id === "pick-show-m" ? "pickHideMachines" : "pickHideExercises"] = !el.checked;
    saveSoon();
    document.getElementById("results").innerHTML = pickerResults();
  } else if (el.id === "sensor-on") {
    // Bewegungssensor im Training (1.320.0): Schalter gilt auf diesem Handy
    S.prefs.sensorOn = el.checked;
    if (!el.checked) {
      stopSensor();
      S.sensorEx = null;
      S.sensorWait = false;
    }
    saveSoon();
    rerenderKeepScroll();
  } else if (el.id === "keep-unticked") {
    S.prefs.keepUnticked = el.checked;
    saveSoon();
    rerenderKeepScroll();
  } else if (el.id === "file-in" && el.files?.[0]) {
    await loadFile(el.files[0]);
  } else if (el.id === "master-in" && el.files?.[0]) {
    await readMasterFile(el.files[0]);
    el.value = "";
  } else if (el.id === "wearable-in" && el.files?.length) {
    // Werte von Uhr, Ring oder Waage (1.194.0)
    await readWearableFiles([...el.files]);
    el.value = "";
  } else if (el.id === "polar-export-in" && el.files?.[0]) {
    // Polar-Datenexport direkt am Handy (1.229.0)
    await readPolarExport(el.files[0]);
    el.value = "";
  } else if (el.id === "activity-in" && el.files?.length) {
    // Aktivitäten aus FIT/TCX (1.176.0)
    await readActivityFiles([...el.files]);
    el.value = "";
  } else if (el.id === "backup-in" && el.files?.[0]) {
    // Datensicherung wiederherstellen (1.99.0): erst prüfen, dann Rückfrage in der Karte
    await readBackupFile(el.files[0]);
    el.value = "";
  } else if (el.dataset.wfield === "title") {
    if (!S.active.title.trim()) S.active.title = "Training";
  } else if (el.dataset.wfield === "durationMin" || el.dataset.wfield === "startTime") {
    // Abschlussseite (1.399.0): Fehlerhinweis und Knopf nach der Korrektur auffrischen
    // (nur dann neu zeichnen, sonst ginge ein Tippen auf „Training beenden“ direkt nach der Eingabe verloren)
    if (S.view === "finish" && (app.querySelector(".errors") || C.durationError(S.active.durationMin))) rerenderKeepScroll();
  } else if (el.dataset.wfield === "gymId") {
    // Geräteauswahl beim Cardio zeigt die Geräte des neuen Gyms (1.397.1)
    S.active.gymId = el.value || null;
    saveSoon();
    rerenderKeepScroll();
  }
});

// Satzfelder: beim Antippen alles markieren, damit man direkt überschreiben kann
app.addEventListener("focusin", (ev) => {
  const el = ev.target;
  if (!el.dataset?.f) return;
  const vorher = el.value;
  // schon getippt? Dann nicht mehr markieren, sonst ersetzt die nächste Ziffer die erste
  setTimeout(() => el.value === vorher && el.select?.(), 0);
});

// Overview: Koffein-Linie „jetzt“ jede Minute nachziehen (1.69.0) – nur die Kachel, ohne neu zu zeichnen
setInterval(() => {
  if (S.view !== "home" || document.hidden) return;
  const cardEl = document.querySelector('[data-card="caffeine-status"]');
  const day = cardEl?.closest("main")?.dataset.day;
  if (!cardEl || !day || day !== todayIso()) return;
  try {
    const { body } = overviewCaffeine(day, minutesSince(day, new Date()));
    const summary = cardEl.querySelector("summary");
    cardEl.replaceChildren(...(summary ? [summary] : []));
    cardEl.insertAdjacentHTML("beforeend", body);
  } catch {
    // beim nächsten Neuzeichnen
  }
}, 60_000);

// ------------------------------------------------------------------ Start

/**
 * iPhone-Sicherheitsabstand: Manche iOS-Versionen melden env(safe-area-inset-top) = 0, obwohl die
 * App als Home-Bildschirm-App unter Statusleiste und Notch beginnt (z. B. wenn sie mit
 * durchsichtiger Statusleiste installiert wurde). Dann wird ein fester Abstand gesetzt.
 */
/**
 * Abstand der Kopfzeile zur Statusleiste (1.1.8, am iPhone des Nutzers abgestimmt): Sicherheitsabstand
 * von iOS minus 58 px (siehe app.css). Meldet iOS im Vollbild 0, gilt derselbe Abzug vom Ersatzwert
 * 46 px – also 0.
 */
function fixSafeTop() {
  const root = document.documentElement;
  root.style.removeProperty("--safe-top");
  try {
    const probe = document.createElement("div");
    probe.style.cssText = "position:fixed;top:0;height:0;padding-top:env(safe-area-inset-top,0px);visibility:hidden";
    document.body.appendChild(probe);
    const inset = parseFloat(getComputedStyle(probe).paddingTop) || 0;
    probe.remove();
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
    const standalone = navigator.standalone === true || matchMedia("(display-mode: standalone)").matches;
    const fullScreen = window.innerHeight >= screen.height - 2; // Inhalt reicht bis unter die Statusleiste
    if (ios && standalone && inset < 20 && fullScreen) root.style.setProperty("--safe-top", "0px");
  } catch {
    /* Standardabstand */
  }
}

const moduleCtx = {
  get S() {
    return S;
  },
  // „Als Einheit starten“ der 21-Tage-Challenge (1.350.0): Einheit mit vorgegebenen Übungen
  startWorkout: (title, planDay = null) => startWorkout(title, planDay),
  esc,
  header,
  toast,
  store,
  uuid: () => C.uuidv7(),
  rerender: () => rerenderKeepScroll(),
  go: (view, arg) => go(view, arg),
  confirmTwice: (el, text) => confirmTwice(el, text),
  refreshCatalog: () => refreshCatalog(),
  /** Maschinen und Muskelfokus wie in der Körperkarte (für Sätze je Muskelgruppe, connections.js) */
  machinesOf: () => machinesOf(S.catalog),
  focusIndex: () => focusIndex(S.catalog),
  /** Trainings vom Handy als Tabellen (für die Rechnung wie am PC) */
  buildReturnTables: () =>
    C.buildReturnFile(S.catalog, S.localExercises, S.workouts.filter((w) => w.status === "done"), new Date()).tables,
};

initBody(moduleCtx);
initLongevity(moduleCtx);
initSpiro(moduleCtx);
initMicrobiome(moduleCtx);
initProtocols(moduleCtx);

GY.initGyms(moduleCtx);

initDiary(moduleCtx);
setNutritionMarks(() => openTabsOf("nutrition"));
// Prime | Charged (1.219.0): Wahl dieses Handys
setModeSource(() => S.prefs?.appMode);
// Erfassen | Auswerten (1.323.0, wie PC 1.0.385)
setPageViewSource(() => S.pageView);
initTimelineDrag();

initVendor(moduleCtx);

MI.initMachineImages(moduleCtx);

MI.loadIds(() => rerenderKeepScroll());

initCatalog(moduleCtx);

initGoals(moduleCtx);

initSettings({
  ...moduleCtx,
  saveNow,
  accountsCard,
  applyPrefs,
  notify,
  renameActiveAccount,
  barSlotsHtml,
  version: C.MOBILE_VERSION,
});

initBls(moduleCtx);

initOff(moduleCtx);

initOverview({ ...moduleCtx, S, today: todayIso });
initPrimeCore({ ...moduleCtx, today: todayIso });
// Läuft ein Training, bleibt der Bildschirm ohnehin an
initStopwatch({ tone, wake: (on) => void (on || !S.active ? wakeLock(on) : null) });

// Overview: Tag per Wischen wechseln (1.66.0); nie in die Zukunft
// Zeilen wischen (1.94.0, Offene Daten): links = Aktion der Zeile, rechts = ganze Rubrik mit Rückfrage
initRowSwipe({
  left: (act, arg) => actions[act]?.({ dataset: { arg, swiped: "1" }, closest: () => null }),
  right: (area) => {
    S.pendingAreaConfirm = area;
    render();
    requestAnimationFrame(() => document.querySelector(`[data-swipe-area="${area}"]`)?.scrollIntoView({ block: "start", behavior: "smooth" }));
  },
});

// Einträge wischen (1.271.0): rechts = bearbeiten, links = löschen mit Rückfrage (Kalender, Trainings der Uhr)
initSwipeEdit((act, arg) => actions[act]?.({ dataset: { arg, swiped: "1" }, closest: () => null }));

initDaySwipe(
  {
    ov: {
      canShift: (delta) => delta < 0 || Boolean(S.ovDate && S.ovDate < todayIso()),
      shift: (delta) => shiftOverviewDay(delta),
    },
    // Training → Pläne → Kalender (1.399.0): nach links = nächster, nach rechts = voriger Monat
    pcal: {
      canShift: () => true,
      shift: (delta) => shiftPlanMonth(delta),
    },
    // Maschinen-Details (1.217.0): nach links = nächste, nach rechts = vorige Maschine
    machine: {
      canShift: (delta) => machineNeighbor(delta) !== null,
      shift: (delta) => stepMachine(delta),
    },
  },
  rerenderKeepScroll,
);

initLogs(moduleCtx);
initNapTile(moduleCtx);
setNapUnits((d) => shiftState(d).units);
renderNapBar();

initInsights(moduleCtx);
initConnections(moduleCtx);
initOneInput(moduleCtx);

initExtras(moduleCtx);

initWeeklyReports({ ...moduleCtx, saveSoon: () => saveSoon() });

initTodos(moduleCtx);

initICoach(moduleCtx);

initHealth(moduleCtx);

initSuper(moduleCtx);

const trainingCtx = {
  get S() {
    return S;
  },
  esc,
  header,
  toast,
  store,
  C,
  uuid: () => C.uuidv7(),
  rerender: () => rerenderKeepScroll(),
  go: (view, arg) => go(view, arg),
  confirmTwice: (el, text) => confirmTwice(el, text),
  refreshCatalog: () => refreshCatalog(),
  persistTrain: () => persistTrain(),
  saveNow: () => saveNow(),
  setNotice: (tone, text) => trainSetNotice(tone, text),
  failed: (e) => trainFailed(e),
  saveExerciseRow: (row, patch) => saveExerciseRow(row, patch),
  startPlanDay: (id, light = false) => startPlanDay(id, light),
  startFree: () => startWorkout("Freies Training"),
  startBackfill: (date, exerciseId = null, opts = {}) => startBackfill(date, exerciseId, opts),
  startCardio: (id) => startBackfill(todayIso(), id),
  // „Cardio erfassen“ (1.257.0, wie PC 1.0.321): Übung und Art in der Einheit wählen
  startCardioPick: () => startCardioPick(todayIso()),
  openWorkout: (id) => go("detail", id),
};

initTraining(trainingCtx);

initTrainingStats(trainingCtx);

initTrainingDb(trainingCtx);

initMachineQuick({ rerender: () => rerenderKeepScroll() });
initNewMachine({ rerender: () => rerenderKeepScroll(), addExercise: (id) => addExercise(id) });

initFood({
  get S() {
    return S;
  },
  esc,
  header,
  toast,
  store,
  uuid: () => C.uuidv7(),
  rerender: () => rerenderKeepScroll(),
  go: (view, arg) => go(view, arg),
  confirmTwice: (el, text) => confirmTwice(el, text),
});

/** Zustände zu Speicherschlüsseln neu laden (Sofort speichern → „Rückgängig“, 1.131.0) */
const RELOAD = {
  catalog: async () => (S.catalogRaw = await store.get("catalog")),
  train: async () => (S.train = TR.trainState(await store.get("train"))),
  localExercises: async () => (S.localExercises = (await store.get("localExercises")) || []),
  workouts: async () => (S.workouts = (await store.get("workouts")) || []),
  prefs: async () => (S.prefs = DP.normPrefs({ ...S.prefs, ...((await store.get("prefs")) || {}) })),
  nutrition: async () => (S.food = foodState(await store.get("nutrition"))),
  body: async () => (S.body = bodyState(await store.get("body"))),
  water: async () => (S.water = (await store.get("water")) || P.emptyWaterLocal()),
  fast: async () => (S.fast = FT.normFast(await store.get("fast"))),
  supp: async () => (S.supp = SP.normSupp(await store.get("supp"))),
  goals: async () => (S.goals = GL.normGoals(await store.get("goals"))),
  parity: async () => (S.parity = PR.normParity(await store.get("parity"))),
  pcsettings: async () => (S.pcsettings = PS.normSync(await store.get("pcsettings"))),
  logs: async () => (S.logs = LG.logsState(await store.get("logs"))),
  todos: async () => (S.todos = TD.todosState(await store.get("todos"))),
  checklists: async () => (S.checklists = CD.checklistState(await store.get("checklists"))),
  caffeine: async () => (S.caffeine = CF.caffeineState(await store.get("caffeine"))),
  alcohol: async () => (S.alcohol = AL.alcoholState(await store.get("alcohol"))),
  caffeineSettings: async () => (S.caffeineSettings = (await store.get("caffeineSettings")) ?? null),
  glucose: async () => (S.glucose = GLD.glucoseState(await store.get("glucose"))),
  health: async () => (S.health = HD.healthState(await store.get("health"))),
  super: async () => (S.super = SD.superState(await store.get("super"))),
};
/** Werte aus einem gespeicherten Entwurf in den Zustand übernehmen (Nutrition-Entwurf, 1.368.0) */
const FROM_VALUE = {
  nutrition: (v) => (S.food = foodState(v)),
  water: (v) => (S.water = v || P.emptyWaterLocal()),
  fast: (v) => (S.fast = FT.normFast(v)),
  caffeine: (v) => (S.caffeine = CF.caffeineState(v)),
  alcohol: (v) => (S.alcohol = AL.alcoholState(v)),
};
ND.initDraft({
  // Schnellerfassung (1.376.3): auch im offenen Schnell-erfassen-Blatt gilt der Entwurf
  isActive: () => Boolean(S.catalog) && (NUTRITION_DRAFT_VIEWS.has(S.view) || Boolean(S.quickOpen)),
  isView: (v) => NUTRITION_DRAFT_VIEWS.has(v),
  write: (key, value) => store.setDirect(key, value),
  reload: (keys) => reloadKeys(keys),
  apply: (key, value) => FROM_VALUE[key]?.(value),
  rerender: () => (showDraftBarOnly() ? undefined : rerenderKeepScroll()),
});
/**
 * Erste offene Änderung beim Tippen (1.384.0): nur die Leiste einfügen statt neu zu zeichnen – sonst verlor das Feld
 * (z. B. „Name des Gerichts“) nach dem ersten Buchstaben den Fokus und der Rest des Wortes fehlte.
 */
function showDraftBarOnly() {
  if (S.quickOpen || !document.activeElement?.matches?.("input, textarea")) return false;
  if (!app.querySelector(".nd-bar")) app.insertAdjacentHTML("beforeend", ND.draftBarHtml());
  document.body.classList.add("has-nd-bar");
  return true;
}
store.setDraftHook(ND.intercept);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) void ND.persistNow();
  // am nächsten Tag wieder geöffnet: Ansicht auf den neuen Tag stellen (1.391.0)
  else if (heute && heute !== todayIso() && !document.activeElement?.matches?.("input, textarea, select")) rerenderKeepScroll();
});
window.addEventListener("pagehide", () => void ND.persistNow());

async function reloadKeys(keys) {
  for (const k of keys) {
    if (RELOAD[k]) await RELOAD[k]();
    else if (/^gym/i.test(k)) await GY.gymsBoot();
  }
  refreshCatalog();
  rerenderKeepScroll();
}
initAutosave({
  S,
  actions,
  store,
  toast,
  reload: (keys) => {
    // „Rückgängig“ unter „Werte nachtragen“: die Felder zeigen wieder den Stand davor (1.396.0)
    if (S.qf?.kept) S.qf = null;
    return reloadKeys(keys);
  },
});
NB.startNavBack(S);
// Schmerz in einer Notiz ohne Stufe: Frage nach der Einordnung 1–10 unter dem Feld (1.186.0)
initPainPrompt();

/**
 * Bereiche verschieben (1.160.0, wie PC 1.0.226): Karte 3 Sekunden halten, dann ziehen; „Fertig“ oben.
 * Gleicher Ablauf wie am PC (`startArranger` aus pcdomain.js). Anordnung je Seite auf diesem Gerät
 * (Speicher „cardArrange“, Seite = Ansicht + gewählte Reiter).
 */
let stopArrange = null;
async function startCardArrange() {
  if (stopArrange) return;
  let saved = {};
  try {
    saved = D.cardArrange.parseArrange(JSON.stringify((await store.get("cardArrange")) ?? {}));
  } catch {
    saved = {};
  }
  stopArrange = D.startArranger({
    root: document.getElementById("app"),
    scroller: null,
    route: () => (S.pageView === "analysis" && SPLIT_VIEWS.has(S.view) ? `auswerten/${S.view}` : S.view || "home"),
    tabs: () => [...document.querySelectorAll('#app [data-act="tabs-fold"]')].map((b) => b.textContent.trim()),
    fetch: async (page) => saved[page],
    save: (page, entry) => {
      saved = D.cardArrange.withPage(saved, page, entry);
      store.set("cardArrange", saved).catch(() => {});
    },
  });
}

/**
 * Karten zuklappen und Reiterleiste umsortieren (1.239.0, wie PC 1.0.308). Beides gilt je Gerät
 * und liegt darum im Browser-Speicher, nicht in den Konto-Einstellungen.
 */
const COLLAPSE_KEY = "lifespan.cards.collapsed";
const TABORDER_KEY = "lifespan.tabs.order";
let stopCollapse = null;
let stopTabOrder = null;
function startCardCollapse() {
  const root = document.getElementById("app");
  if (!root || stopCollapse) return;
  stopCollapse = D.startCardCollapse({
    root,
    route: () => (S.pageView === "analysis" && SPLIT_VIEWS.has(S.view) ? `auswerten/${S.view}` : S.view || "home"),
    tabs: () => [...root.querySelectorAll(".tabs .tab.active, .subtabs .is-active")].map((b) => b.textContent.trim()),
    read: () => {
      try {
        return D.cardCollapse.parseCollapsed(localStorage.getItem(COLLAPSE_KEY));
      } catch {
        return {};
      }
    },
    write: (state) => {
      try {
        localStorage.setItem(COLLAPSE_KEY, JSON.stringify(state));
      } catch {
        // ohne Speicher gilt der Zustand nur bis zum Neuladen
      }
    },
  });
  stopTabOrder = D.startTabOrder({
    root,
    route: () => (S.pageView === "analysis" && SPLIT_VIEWS.has(S.view) ? `auswerten/${S.view}` : S.view || "home"),
    read: () => {
      try {
        return D.tabOrder.parseTabOrder(localStorage.getItem(TABORDER_KEY));
      } catch {
        return {};
      }
    },
    write: (state) => {
      try {
        localStorage.setItem(TABORDER_KEY, JSON.stringify(state));
      } catch {
        // ohne Speicher gilt die Reihenfolge nur bis zum Neuladen
      }
    },
  });
}

/** Schlüssel, die der Start auf einmal liest (Reihenfolge egal). */
const BOOT_KEYS = ["catalog", "train", "localExercises", "workouts", "active", "prefs", "nutrition", "body", "water", "fast", "supp", "goals", "parity", "pcsettings", `${store.GLOBAL}blsInfo`, `${store.GLOBAL}offInfo`, "gyms", "logs", "todos", "checklists", "caffeine", "alcohol", "caffeineSettings", "weekReview", "glucose", "health", "super", ND.DRAFT_KEY];

async function boot() {
  fixSafeTop();
  // Zahl und Einheit nie getrennt umbrechen (1.187.0, wie PC 1.0.256) – gilt für jede Ansicht und jedes Blatt
  D.watchUnitSpaces(document.body);
  let rescued = 0;
  try {
    // zuletzt nicht gespeicherte Werte zuerst zurückholen (1.409.0)
    rescued = await restoreRescue();
    // Konten (1.25.0): aktives Konto wählt den Speicherbereich
    S.accounts = (await store.getGlobal("accounts")) || [];
    S.mainAccountName = (await store.getGlobal("mainName")) || null;
    const activeId = (await store.getGlobal("activeAccount")) || "";
    S.accountId = activeId && S.accounts.some((a) => a.id === activeId) ? activeId : "";
    store.useAccount(S.accountId);
    // Alle Werte des Kontos in einem Lesevorgang statt nacheinander (1.158.0, schnellerer Start)
    const v = await store.getMany(BOOT_KEYS);
    S.catalogRaw = v.catalog;
    S.train = TR.trainState(v.train);
    S.localExercises = v.localExercises || [];
    S.workouts = v.workouts || [];
    S.active = v.active;
    S.prefs = DP.normPrefs({ ...S.prefs, ...(v.prefs || {}) });
    S.food = foodState(v.nutrition);
    S.body = bodyState(v.body);
    S.water = v.water || P.emptyWaterLocal();
    S.fast = FT.normFast(v.fast);
    S.supp = SP.normSupp(v.supp);
    S.goals = GL.normGoals(v.goals);
    S.parity = PR.normParity(v.parity);
    S.pcsettings = PS.normSync(v.pcsettings);
    S.blsInfo = v[`${store.GLOBAL}blsInfo`] ?? null; // wie blsBoot()
    S.offInfo = v[`${store.GLOBAL}offInfo`] ?? null; // wie offBoot()
    S.gyms = gymsState(v.gyms); // wie gymsBoot()
    S.logs = LG.logsState(v.logs);
    S.todos = TD.todosState(v.todos);
    S.checklists = CD.checklistState(v.checklists);
    S.caffeine = CF.caffeineState(v.caffeine);
    S.alcohol = AL.alcoholState(v.alcohol); // 1.266.0: Getränke mit Alkohol
    S.caffeineSettings = v.caffeineSettings ?? null; // 1.47.0: Einschlafzeit, Halbwertszeit
    S.weekAck = v.weekReview ?? null; // 1.47.0: quittierte To-dos im Wochenabschluss
    S.glucose = GLD.glucoseState(v.glucose);
    S.health = HD.healthState(v.health);
    S.super = SD.superState(v.super);
    // Offener Nutrition-Entwurf vom letzten Mal (1.368.0): Werte wieder anzeigen, Leiste bleibt
    ND.restoreDraft(v[ND.DRAFT_KEY]);
    delete S.prefs.topOffset; // Einstellung aus 1.1.7 entfällt
    refreshCatalog();
    // Polar-Vermittler (1.355.0): Zustand laden, laufende Kopplung abschließen
    await polarRelayBoot(store);
  } catch (e) {
    console.error(e);
    logError(e, "Start");
    app.innerHTML = `<div class="boot"><p>Der Gerätespeicher antwortet gerade nicht. Deine gespeicherten Daten sind davon nicht betroffen.</p>
      <button class="btn primary block" id="boot-again">Noch einmal versuchen</button>
      <p class="muted small">Hilft das nicht: App ganz schließen und neu öffnen. Im privaten Modus des Browsers funktioniert sie nicht. (${esc(e.message)})</p></div>`;
    document.getElementById("boot-again").addEventListener("click", () => location.reload());
    return;
  }
  store.persist().then(async () => {
    const ok = await navigator.storage?.persisted?.().catch(() => false);
    S.persisted = Boolean(ok);
  });
  if (S.catalog) await applyPendingRename();
  // Geplante Restdays, deren Tag da ist, als Restday eintragen (1.277.0, wie PC 1.0.341)
  if (S.catalog) await promotePlannedRest().catch(() => false);
  applyPrefs();
  // Bewegung und Rückmeldung (Paket B, 1.377.5 wie PC 1.0.466): Umschalter gleiten, Zahlen zählen, Gummiband
  D.motion.installMotion({ content: app });
  initPullRefresh({ save: () => saveNow(), remember: () => saveReloadPlace(NB.snapshot(S), S.accountId) });
  S.view = S.catalog ? (S.active ? "workout" : "home") : "setup";
  // Nach Pull to refresh (1.378.1): dieselbe Seite samt Reiter wieder öffnen statt der Overview
  const back = S.catalog && !S.active ? takeReloadPlace(S.accountId, new Set([...SECTIONS.map((x) => x.view).filter(Boolean), ...RELOAD_EXTRA_VIEWS])) : null;
  if (back) {
    for (const [k, v] of Object.entries(back.tabs)) S[k] = v;
    if (back.view === "body-entry") {
      S.view = "home";
      render();
      bodyOpenEntry(null);
    } else {
      S.view = back.view;
      S.arg = back.arg;
      render();
    }
    void scrollToPlace(back);
  } else render();
  if (rescued) toast("Zuletzt nicht gespeicherte Eingaben sind wieder da.");
  // Trainings der Uhr, die schon in einer Einheit stecken, dieser zuordnen (1.389.0)
  if (S.catalog)
    setTimeout(async () => {
      const text = await mergeDoublesText();
      if (!text) return;
      toast(`${text}.`);
      if (!S.active && ["home", "training"].includes(S.view)) render();
    }, 1200);
  startCardArrange();
  startCardCollapse();
  startReminders();
  if (S.active) wakeLock(true);
  if ("serviceWorker" in navigator && location.protocol === "https:") {
    // Neue Version (1.158.0): Die App startet aus dem Speicher des Geräts; eine neue Version lädt der
    // Service Worker im Hintergrund. Übernimmt er, lädt die Startseite (ohne laufendes Training und ohne
    // offene Eingabe) gleich neu, sonst gilt die neue Version ab dem nächsten Öffnen.
    const hadController = Boolean(navigator.serviceWorker.controller);
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (!hadController || S.updateReloaded) return;
      const typing = document.activeElement?.matches?.("input, textarea, select");
      if (S.view === "home" && !S.active && !typing) {
        S.updateReloaded = true;
        location.reload();
      } else toast("Neue Version geladen – sie gilt ab dem nächsten Öffnen der App.");
    });
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
}

boot();
