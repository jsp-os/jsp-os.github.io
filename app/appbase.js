// Jumyō Stark Prinzip Mobil – Gemeinsamer Zustand und Grundfunktionen der Handy-App (aus app.js, 1.74.0): Zustand `S`, Formatierung, Meldungen, Speichern, Seitenwechsel `go`, Kopfzeilen.
import * as ND from "./nutridraft.js";
import * as C from "./core.js";
import * as PR from "./paritydata.js";
import * as store from "./store.js";
import * as N from "./nutrition.js";
import { bodyLeave } from "./body.js";
import { leaveQuickFill } from "./extras.js";
import * as BD from "./bodydata.js";
import { icon } from "./nav.js";
import * as P from "./pcdb.js";
import * as FT from "./fastdata.js";
import * as SP from "./supplements.js";
import * as GL from "./goals.js";
import * as LG from "./logsdata.js";
import * as TD from "./todosdata.js";
import * as HD from "./healthdata.js";
import * as SD from "./superdata.js";
import * as CD from "./checklistdata.js";
import * as CF from "./caffeinedata.js";
import * as AL from "./alcoholdata.js";
import * as GLD from "./glucosedata.js";
import { LAYOUT_PAGES, layoutEditing, setLayoutEditing } from "./layoutedit.js";
import * as PS from "./pcsettings.js";
import * as DP from "./devprefs.js";
import * as D from "./pcdomain.js";
import { introPanel, proButton } from "./infonotes.js";
import * as TR from "./trainingdata.js";
import * as GD from "./gymsdata.js";
import * as NB from "./navback.js";

export const app = document.getElementById("app");

export const restEl = document.getElementById("rest");

export const toastEl = document.getElementById("toast");

export const S = {
  catalog: null,
  accountId: "", // Konten (1.25.0): "" = Hauptkonto
  accounts: [],
  mainAccountName: null,
  accountForm: null,
  localExercises: [],
  workouts: [], // abgeschlossene Trainings vom Handy
  active: null, // laufendes Training
  prefs: DP.normPrefs({ onlyNumbered: true, keepUnticked: false }),
  pcsettings: PS.emptySync(), // Einstellungen für PC und Handy (1.48.0)
  view: "home",
  arg: null,
  query: "",
  rest: null, // { endsAt, total, label }
  pendingFinish: null,
  food: null, // Ernährung (siehe food.js)
};

// ------------------------------------------------------------------ Hilfen

export const esc = (v) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export const fmtDate = (iso) => {
  if (!iso) return "–";
  const [y, m, d] = iso.slice(0, 10).split("-");
  return `${d}.${m}.${y}`;
};

export const fmtDateTime = (iso) => {
  if (!iso) return "–";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${fmtDate(C.localDate(d))}, ${C.localTime(d)} Uhr`;
};

export const fmtSec = (s) => {
  const a = Math.max(0, Math.round(s));
  return `${Math.floor(a / 60)}:${String(a % 60).padStart(2, "0")}`;
};

/** Meldung oben; mit `undo` (Funktion) zusätzlich ein Knopf „Rückgängig“ (1.55.0, 6 Sekunden). */
export function toast(text, err = false, undo = null) {
  // Nutrition mit Speichern-Knopf (1.368.0): solange der Entwurf offen ist, ist noch nichts gespeichert
  if (!err && ND.draftCount() && typeof text === "string") text = text.replace(/\bgespeichert\b/g, "geändert (noch nicht gespeichert)");
  // Sofort speichern (1.131.0): Meldungen der Aktion sammeln, eine Meldung mit „Rückgängig“ folgt
  if (toast.capture && typeof undo !== "function" && toast.capture(text, err)) return;
  toastEl.textContent = text;
  toastEl.className = err ? "toast err" : "toast";
  // Pulse to confirm bzw. Schütteln am zuletzt gedrückten Knopf (Paket B, 1.377.5 wie PC 1.0.466)
  if (err) D.motion.rejectShake();
  else D.motion.confirmPulse();
  if (typeof undo === "function") {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "toast__undo";
    b.textContent = "Rückgängig";
    b.addEventListener("click", async () => {
      toastEl.hidden = true;
      clearTimeout(toast.t);
      try {
        await undo();
        toast("Rückgängig gemacht.");
      } catch (e) {
        toast(e.message || "Rückgängig ging nicht.", true);
      }
    });
    toastEl.append(" ", b);
  }
  toastEl.hidden = false;
  clearTimeout(toast.t);
  toast.t = setTimeout(() => (toastEl.hidden = true), err ? 5000 : undo ? 6000 : 2200);
}

export let saveTimer = null;

export function saveSoon() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 250);
}

/** Dieselbe Einheit (Tag, Titel, Beginn) unter anderer Kennung, vom PC oder vom Handy (1.389.0) – sonst null. */
export function sameWorkoutAs(w) {
  const id = w.editOf ?? w.id;
  const gone = new Set(S.train ? TR.deletedWorkoutIds(S.train) : []);
  const pc = (S.catalog?.pc?.workout ?? [])
    .filter((r) => r.date === w.date && r.status !== "active" && !gone.has(r.id))
    .map((r) => ({ id: r.id, date: r.date, title: r.title ?? "", startTime: r.start_time ?? null, durationMin: r.duration_min ?? null }));
  const me = { id, date: w.date, title: w.title ?? "", startTime: w.startTime ?? null, durationMin: w.durationMin ?? null };
  return [...S.workouts.filter((x) => x.date === w.date), ...pc].find((x) => D.workoutDuplicates.isSameWorkout(me, { ...x, title: x.title ?? "" })) ?? null;
}

/**
 * Sofort speichern (1.359.4, wie PC 1.0.428): Beim Bearbeiten oder Nachtragen einer Einheit geht
 * jede gültige Änderung gleich in die Trainingsliste; „Fertig“ schließt nur noch ab (Uhr zuordnen,
 * zur Ansicht). Ungültige Zwischenstände bleiben still im Entwurf.
 */
function commitEditNow() {
  const a = S.active;
  if (!a?.editOf) return;
  const opts = { keepUnticked: S.prefs.keepUnticked, allowEmpty: false };
  if (C.checkWorkout(a, opts).length) return;
  if (!a.date || !/^\d{4}-\d{2}-\d{2}$/.test(a.date)) return;
  if (a.startTime && !/^([01]\d|2[0-3]):[0-5]\d$/.test(a.startTime)) return;
  const d = a.durationMin;
  if (d !== null && d !== undefined && (!Number.isFinite(d) || d < 1 || d > 1440)) return;
  const { pcOriginal, backfill, watchLink, cardioPick, before, ...edited } = a;
  void before;
  void watchLink;
  void cardioPick;
  if (backfill && !edited.exercises.some((e) => e.sets.length)) return;
  const i = S.workouts.findIndex((x) => x.id === a.editOf);
  const original = i >= 0 ? S.workouts[i] : pcOriginal;
  if (!original) return;
  // Steht die Einheit an dem Tag schon, fragt erst „Fertig“ nach (1.389.0)
  if (backfill && i < 0 && sameWorkoutAs(a)) return;
  const saved = C.saveEdit(original, edited, new Date(), opts);
  // Zwischenstände: wieder vorhandene Sätze/Übungen dürfen keinen Löschvermerk behalten
  const alive = new Set(saved.exercises.flatMap((e) => [e.id, ...e.sets.map((x) => x.id)]));
  saved.tombstones = (saved.tombstones || []).filter((t) => !alive.has(t.id));
  if (i >= 0) S.workouts[i] = saved;
  else S.workouts.push(saved);
}

export async function saveNow() {
  clearTimeout(saveTimer);
  try {
    if (S.active) S.active.updatedAt = C.isoNow();
    try {
      commitEditNow();
    } catch {
      // Zwischenstand nicht übernehmbar: bleibt im Entwurf, „Fertig“ meldet den Grund
    }
    await store.set("active", S.active);
    await store.set("workouts", S.workouts);
    await store.set("localExercises", S.localExercises);
    await store.set("prefs", S.prefs);
  } catch (e) {
    toast("Speichern auf dem Gerät fehlgeschlagen: " + e.message, true);
  }
}

/** Katalog vom PC plus Änderungen im Training am Handy (Pläne, Übungen, Sportarten, NEAT, Check-Ins). */
export function refreshCatalog() {
  // 07.12.2026: Pläne, die am PC neuer sind, gelten wieder ganz vom PC (alte Handy-Kopie verwerfen)
  if (S.catalogRaw && S.train && TR.pruneStalePlans(S.catalogRaw, S.train)) {
    store.set("train", S.train).catch(() => {});
  }
  // 1.400.2: Einheiten vom Handy mit dem PC-Stand zusammenführen (am PC ergänzte oder neuere Übungen und Sätze)
  if (S.catalogRaw?.pc && S.workouts?.length) {
    const merged = C.mergePcWorkouts(S.workouts, S.catalogRaw.pc, S.active?.editOf ?? null);
    if (merged !== S.workouts) {
      S.workouts = merged;
      store.set("workouts", merged).catch(() => {});
    }
  }
  // 1.90.0: dazu Lebensstil, Messgrößen, Ziele und Wochenplan vom Handy (paritydata.js)
  // 1.260.0: Funktionstests ergänzen, solange die gespeicherten Daten aus einem älteren Stand stammen
  S.catalog = S.catalogRaw ? PR.overlayCatalog(TR.overlayCatalog(BD.withFunctionTestMetrics(S.catalogRaw), S.train, C.plansFromRows), S.parity) : null;
  // 1.372.0: Lebensmittelsuche im Hintergrund vorbereiten, damit sie beim Tippen nicht hakt
  N.warmFoodSearch(S.catalog);
}

export const exById = () => new Map(C.allExercises(S.catalog, S.localExercises).map((e) => [e.id, e]));

export const machineById = () => new Map(S.catalog.machines.map((m) => [m.id, m]));

export const unsent = () => S.workouts.filter((w) => w.status === "done" && !w.exported);

export const unsentFood = () => (S.food ? N.unsentCount(S.food.local) : 0) + P.unsentWater(S.water) + SP.unsentSupp(S.supp) + FT.unsentFast(S.fast);

// Körperwerte plus Schlaf und Regeneration (gehen zusammen in die Datei „Körperwerte“, 1.7.0)
export const unsentBodyCount = () => (S.body ? BD.unsentBody(S.body.local) : 0) + LG.unsentLogs(S.logs) + TD.unsentTodos(S.todos) + HD.unsentHealth(S.health) + SD.unsentSuper(S.super) + CD.unsentChecklists(S.checklists) + CF.unsentCaffeine(S.caffeine) + AL.unsentAlcohol(S.alcohol) + GLD.unsentGlucose(S.glucose) + TR.unsentTrain(S.train) + GL.unsentGoals(S.goals) + PS.unsentSync(S.pcsettings) + GD.unsentGyms(S.gyms) + PR.unsentParity(S.parity);

export function go(view, arg = null) {
  // Nutrition mit Speichern-Knopf (1.368.0): offene Änderungen vor dem Verlassen speichern oder verwerfen
  if (ND.leavesDraftArea(view)) {
    void ND.leaveDraft((q) => window.confirm(q)).then((r) => {
      if (r === "stay") return render();
      if (r === "saved" || r === "discarded") S.quickOpen = false;
      toast(r === "saved" ? "Gespeichert." : "Änderungen verworfen.");
      go(view, arg);
    });
    return;
  }
  // Seite anpassen (1.48.0): Bearbeiten endet, wenn eine andere Seite geöffnet wird
  const editing = layoutEditing();
  if (editing && LAYOUT_PAGES.find(([k]) => k === editing)?.[1] !== view) setLayoutEditing(null);
  // „Werte erfassen“ verlassen: Geändertes sofort sichern (1.40.0)
  if (S.view === "body-entry" && view !== "body-entry") bodyLeave();
  if (view === "food-review" && S.view !== "food-review") S.reviewFrom = S.view === "send" ? "send" : S.view === "pending" ? "pending" : S.view === "food" ? "food" : "home";
  if (view !== S.view && view !== "detail") S.trainNotice = null;
  // „Werte nachtragen“ verlassen: gespeicherte Werte nicht mehr zeigen (1.396.0)
  if (S.view === "quickfill" && view !== "quickfill") leaveQuickFill();
  S.view = view;
  S.arg = arg;
  render();
  // Nach dem Eintragen aus dem Tagebuch: zur Mahlzeit springen statt an den Anfang (1.70.1)
  const mealKey = view === "diary" ? S.diaryFocus : null;
  S.diaryFocus = null;
  const slot = mealKey ? [...document.querySelectorAll(".meal-slot[data-meal-key]")].find((el) => el.dataset.mealKey === mealKey) : null;
  if (slot) slot.scrollIntoView({ block: "start" });
  else window.scrollTo(0, 0);
}

// ------------------------------------------------------------------ Ansichten

/** Knopf für das Menü (wie die linke Leiste am PC). */
export const menuButton = () =>
  S.catalog ? `<button class="menu-btn" data-act="menu-open" aria-label="Menü öffnen" aria-expanded="${S.menuOpen ? "true" : "false"}">${icon("menu")}</button>` : "";

export function header(title, { back = null, sub = "", intro = "" } = {}) {
  // Settings (1.376.3, Wunsch des Nutzers 22.12.2026): Versionsnummer klein links neben der Figur
  const version = title === "Settings" ? `<span class="top__version" title="Version ${esc(C.MOBILE_VERSION)}">v${esc(C.MOBILE_VERSION)}</span>` : "";
  return `<header class="top${version ? " top--version" : ""}">${version}<div class="wrap">
    ${menuButton()}
    ${backButton(back)}
    <h1${title.length > 11 ? ' class="h1--long"' : ""}>${esc(title)}${sub ? `<span class="sub">${esc(sub)}</span>` : ""}</h1>
  </div>${S.btmReturn ? `<div class="wrap top__return"><button class="top__return-btn" data-act="btm-back">‹ Zurück zur 21-Tage-Challenge</button></div>` : ""}${proButton(title, { intro })}${introPanel(title, intro)}</header>`;
}

/**
 * Zurück-Knopf im Kopf (1.353.0, wie PC 1.0.415): führt an den zuletzt besuchten Ort samt Reiter und
 * Karte (`navback.js`, letzte zwei Orte); ohne gemerkten Ort wie bisher zur festen Seite `back`.
 */
function backButton(back) {
  const p = NB.peekPlace();
  if (p) return `<button class="back back--icon" data-act="nav-back" aria-label="${esc(`Zurück${p.card?.title ? ` zu ${p.card.title}` : ""}`)}" title="${esc(`Zurück${p.card?.title ? ` zu ${p.card.title}` : ""}`)}">‹</button>`;
  return back ? `<button class="back back--icon" data-go="${back}" aria-label="Zurück">‹</button>` : "";
}

export function brandHeader(hero = "") {
  return `<header class="top${hero ? " top--hero" : ""}"><div class="wrap">
    ${menuButton()}
    ${NB.peekPlace() ? backButton(null) : ""}
    <div class="brand"><img src="icons/icon-192.png" alt=""><div><b>Jumyō Stark Prinzip</b><small class="brand__date">${esc(new Date().toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long" }))}</small></div></div>
    ${S.catalog ? `<button class="top__search" data-act="gs-open" aria-label="Suchen">${icon("search")}</button>` : `<button class="back" data-go="help">Hilfe</button>`}
  </div>${hero ? `<div class="wrap top__hero">${hero}</div>${proButton("Overview", { hero: true })}${introPanel("Overview")}` : ""}</header>`;
}

let renderView = () => {};
/** Aktuelle Ansicht zeichnen – app.js meldet seine Funktion mit `setRender` an (1.74.0). */
export function render() {
  renderView();
}
export function setRender(fn) {
  renderView = fn;
}
