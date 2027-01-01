// Jumyō Stark Prinzip Mobil – „Neue Maschine“ im laufenden Training und in der Datenbank (1.399.0, wie PC 1.0.499
// `NewMachineDialog.tsx` und `OwnMachinesPanel.tsx`; Wunsch 30.12.2026, Entwurf A „Ein Formular“).
// Fach von unten: Art, Bild, Name, ähnliche Maschinen, Hersteller, Nummer, Muskelfokus „geschätzt · ändern“, „Alle
// Angaben“, „Zum Gym hinzufügen“. Pflicht ist nur der Name; Regeln aus `src/domain/newMachine.ts`.
// Beim Tippen wird nur der abhängige Teil neu gezeichnet, damit das Feld den Fokus behält.
// Dazu die eigenen Maschinen in der Datenbank: gesammelt exportieren und mit der offiziellen zusammenführen.

import * as D from "./pcdomain.js";
import * as C from "./core.js";
import * as G from "./gymsdata.js";
import * as GY from "./gymsui.js";
import * as MI from "./machineimages.js";
import * as TR from "./trainingdata.js";
import * as store from "./store.js";
import { esc, refreshCatalog, S, saveNow, toast } from "./appbase.js";
import { cropPhoto, MACHINE_PHOTO_FRAMES, wholePhoto } from "./photocrop.js";
import { sheetRoot } from "./sheets.js";
import { today } from "./diary.js";
import { machineModels } from "./trainingdb.js";
import { initOwnExercises, ownExercisesHtml } from "./ownexercises.js";

// Von app.js gesetzt (kein Import: navshell.js und workoutview.js hängen selbst an den Aktionen)
let X = { rerender: () => {}, addExercise: () => {} };
export function initNewMachine(ctx) {
  X = ctx;
  initOwnExercises(ctx);
}
const rerenderKeepScroll = () => X.rerender();

const N = () => D.newMachine;
const M = () => D.machinesDomain;
const MUSCLES = () => new Set(Object.keys(D.MUSCLE_LABELS));
const uuid = () => C.uuidv7();

/** Zustand des offenen Fachs: { form, kindFixed, muscles, all, errors, error, from } oder null */
const open = () => S.newMachine ?? null;
const inTraining = () => S.newMachine?.from === "picker";

// ------------------------------------------------------------------ Darstellung

const err = (key) => (open()?.errors?.[key] ? `<p class="field-error">${esc(open().errors[key])}</p>` : "");

function field(key, label, { max = 120, list = "", placeholder = "", type = "text", hint = "" } = {}) {
  return `<div class="field"><label for="nm-${key}">${label}</label><input id="nm-${key}" type="${type}" maxlength="${max}" value="${esc(open().form[key] ?? "")}" data-nm="${key}" autocomplete="off"${list ? ` list="${list}"` : ""}${placeholder ? ` placeholder="${esc(placeholder)}"` : ""}>${hint ? `<p class="muted small">${esc(hint)}</p>` : ""}${err(key)}</div>`;
}

const kindsHtml = () =>
  M().MACHINE_KINDS.map((k) => `<button type="button" class="chip${open().form.kind === k.id ? " on" : ""}" data-act="nm-kind" data-arg="${k.id}" aria-pressed="${open().form.kind === k.id}">${esc(k.label)}</button>`).join("");

function photoHtml() {
  const p = open().form.photo;
  return `<label class="nm-photo${p ? " has-photo" : ""}">${p ? `<img src="${esc(p)}" alt="Bild der neuen Maschine">` : `<span>Foto aufnehmen oder wählen</span>`}<input type="file" accept="image/*" data-nm-photo aria-label="Bild der Maschine"></label>${p ? `<div class="nm-photo-acts"><button type="button" class="btn sm" data-act="nm-photo-crop">Zuschneiden</button><button type="button" class="linkbtn" data-act="nm-photo-remove">Bild entfernen</button></div>` : ""}`;
}

/** Modelle der Maschinen; im Fach einmal gerechnet (über 4 000 Geräte) */
let models = { catalog: null, list: [] };
function machines() {
  if (models.catalog !== S.catalog) models = { catalog: S.catalog, list: machineModels(S.catalog) };
  return models.list;
}

function similarHtml() {
  const list = N().similarMachines(open().form, machines());
  if (!list.length) return "";
  return `<h4>Ist es eine davon?</h4><ul class="nm-similar">${list
    .map(
      (m) => `<li>${MI.thumbButton(m.id, m.displayName)}<span class="nm-similar__text"><b>${esc(m.displayName)}</b><span class="muted small">${esc([m.manufacturer, m.category].filter(Boolean).join(" · "))}</span></span>
      <span class="nm-similar__acts"><button type="button" class="btn sm" data-act="nm-use" data-arg="${esc(m.id)}">Diese nehmen</button><button type="button" class="linkbtn" data-act="nm-template" data-arg="${esc(m.id)}">Als Vorlage</button></span></li>`,
    )
    .join("")}</ul>`;
}

function musclesHtml() {
  const st = open();
  const mu = N().formMuscles(st.form);
  const choice = st.muscles || (!mu.list.length && st.form.name.trim().length > 2);
  return `<h4>Muskelfokus${mu.list.length && mu.estimated ? ` <span class="tag">geschätzt</span>` : ""}</h4>
    <p class="nm-muscles__text">${mu.list.length ? esc(mu.list.join(", ")) : "Aus dem Namen nicht erkennbar – bitte den Hauptmuskel wählen (oder später nachtragen)."}${
      choice ? "" : ` <button type="button" class="linkbtn" data-act="nm-muscles">${mu.list.length ? "ändern" : "wählen"}</button>`
    }</p>${
      choice
        ? `<div class="chip-row" role="group" aria-label="Muskelgruppen">${[...new Set([...mu.list, ...N().MAIN_MUSCLES])]
            .map((m) => `<button type="button" class="chip${mu.list.includes(m) ? " on" : ""}" data-act="nm-muscle" data-arg="${esc(m)}" aria-pressed="${mu.list.includes(m)}">${esc(m)}</button>`)
            .join("")}</div><p class="muted small">Die erste Muskelgruppe zählt doppelt.</p>`
        : ""
    }${err("muscleGroups")}`;
}

/** Fach „Neue Maschine“; leer, wenn es nicht offen ist */
export function newMachineSheet() {
  const st = open();
  if (!st) return "";
  const list = (values) => values.map((v) => `<option value="${esc(v)}"></option>`).join("");
  return `<section class="card nm-sheet" data-sheet-panel="Neue Maschine" data-close="nm-close|">
    <div class="chip-row" id="nm-kinds" role="group" aria-label="Art">${kindsHtml()}</div>
    <div class="nm-photo-box" id="nm-photo">${photoHtml()}</div>
    ${field("name", "Name", { placeholder: "z. B. Beinpresse 45 Grad" })}
    <div id="nm-similar">${similarHtml()}</div>
    <div class="nm-pair">${field("manufacturer", "Hersteller", { max: 80, list: "nm-makers", placeholder: "optional" })}${field("number", "Nummer am Gerät", { max: 40, placeholder: "optional" })}</div>
    <div id="nm-muscle-box">${musclesHtml()}</div>
    <details class="nm-all" data-nm-all ${st.all ? "open" : ""}><summary>Alle Angaben</summary>
      ${field("series", "Serie", { max: 80 })}${field("category", "Kategorie", { max: 60, list: "nm-cats" })}${field("machineType", "Typ", { max: 60, placeholder: "z. B. Scheibengeladen" })}
      ${field("articleNumber", "Artikelnummer", { max: 60 })}${field("features", "Merkmale", { max: 800, hint: "Mehrere mit Komma trennen." })}${field("tags", "Schlagworte", { max: 1200, hint: "Mehrere mit Komma trennen." })}
      ${field("productUrl", "Produktseite", { max: 500, type: "url", placeholder: "https://…" })}
      <div class="field"><label for="nm-notes">Notiz</label><textarea id="nm-notes" rows="2" maxlength="2000" data-nm="notes">${esc(st.form.notes)}</textarea>${err("notes")}</div>
    </details>
    <datalist id="nm-makers">${list(M().distinct(machines(), (m) => m.manufacturer))}</datalist><datalist id="nm-cats">${list(M().distinct(machines(), (m) => m.category))}</datalist>
    ${st.gym ? `<label class="toggle"><input type="checkbox" data-nm="addToGym" ${st.form.addToGym ? "checked" : ""}> Zu „${esc(st.gym.name)}“ hinzufügen</label>` : ""}
    <div class="nm-acts"><p class="field-error" id="nm-error" role="alert">${esc(st.error ?? "")}</p><button type="button" class="btn primary block" data-act="nm-save">${inTraining() ? "Anlegen und hinzufügen" : "Anlegen"}</button></div>
  </section>`;
}

const put = (id, html) => {
  const el = document.getElementById(id);
  if (el) el.innerHTML = html;
};
let timer = 0;
/** Abhängige Teile neu zeichnen (Name geändert): Art, ähnliche Maschinen, Muskelfokus */
function refreshParts() {
  if (!open()) return;
  put("nm-kinds", kindsHtml());
  put("nm-similar", similarHtml());
  put("nm-muscle-box", musclesHtml());
}

/** Eingaben des Fachs übernehmen (vor jedem Neuzeichnen) */
function readForm() {
  const st = open();
  if (!st) return;
  for (const el of document.querySelectorAll("[data-nm]")) st.form[el.dataset.nm] = el.type === "checkbox" ? el.checked : el.value;
  const all = document.querySelector("[data-nm-all]");
  if (all) st.all = all.open;
}

sheetRoot.addEventListener("input", (ev) => {
  const key = ev.target.dataset?.nm;
  const st = open();
  if (!key || !st) return;
  st.form[key] = ev.target.type === "checkbox" ? ev.target.checked : ev.target.value;
  if (key === "name" && !st.kindFixed) st.form.kind = N().guessKind(st.form.name);
  if (key !== "name" && key !== "manufacturer" && key !== "articleNumber") return;
  clearTimeout(timer);
  timer = setTimeout(refreshParts, 300);
});

sheetRoot.addEventListener("change", (ev) => {
  if (ev.target.dataset?.nmPhoto === undefined || !open()) return;
  const file = ev.target.files?.[0];
  ev.target.value = "";
  if (!file) return;
  // Das ganze Bild gilt sofort (Wunsch 30.12.2026); „Zuschneiden“ ist freiwillig
  wholePhoto(file)
    .then((url) => {
      if (!open()) return;
      open().source = file;
      open().form.photo = url;
      put("nm-photo", photoHtml());
    })
    .catch((e) => toast(e.message, true));
});

// ------------------------------------------------------------------ Aktionen

function start(from) {
  const mobility = from === "picker" && S.prefs.pickMobility ? "mobility" : null;
  const { gym } = GY.activeGym();
  S.newMachine = {
    from,
    form: N().emptyNewMachine(from === "picker" ? S.query : "", mobility),
    kindFixed: mobility !== null,
    muscles: false,
    all: false,
    source: null,
    errors: {},
    error: null,
    gym: gym ? { id: gym.id, name: gym.name } : null,
  };
  rerenderKeepScroll();
  // Gleich im selben Tippen: nur dann öffnet iOS die Tastatur für „Name“ (Wunsch 30.12.2026, Bild 15:19)
  const name = document.getElementById("nm-name");
  name?.focus({ preventScroll: true });
  fitKeyboard();
  name?.setSelectionRange(name.value.length, name.value.length);
}

/**
 * Tastatur offen: iOS verkleinert die Seite nicht, das Ende des Fachs läge hinter der Tastatur. Um deren Höhe
 * verlängert sich der untere Rand, damit „Anlegen“ auch dann erreichbar ist. Liefert die Höhe in Pixel.
 */
export const keyboardGap = (full, visible) => (full - visible < 120 ? 0 : Math.round(full - visible));
function fitKeyboard() {
  const vv = window.visualViewport;
  const gap = vv && sheetRoot.querySelector(".nm-sheet") ? keyboardGap(window.innerHeight, vv.height) : 0;
  document.documentElement.style.setProperty("--kb", `${gap}px`);
}
window.visualViewport?.addEventListener("resize", fitKeyboard);

function close() {
  clearTimeout(timer);
  S.newMachine = null;
}

/** Übung der Maschine zur laufenden Einheit (vorhandene, sonst neue) bzw. Einzelheiten in der Datenbank */
function take(machineId) {
  const training = inTraining();
  close();
  if (!training) {
    S.trainMachine = machineId;
    return rerenderKeepScroll();
  }
  const { exercise, created } = C.exerciseForMachine(S.catalog, S.localExercises, machineId);
  if (created) S.localExercises.push(exercise);
  X.addExercise(exercise.id);
}

async function save() {
  readForm();
  const st = open();
  if (!st || st.busy) return;
  st.error = null;
  st.errors = N().newMachineErrors(st.form);
  const wrong = Object.keys(st.errors);
  if (wrong.length) {
    if (wrong.some((k) => !["name", "manufacturer", "number", "muscleGroups"].includes(k))) st.all = true;
    rerenderKeepScroll();
    document.getElementById(`nm-${wrong[0]}`)?.scrollIntoView({ block: "center" });
    return;
  }
  st.busy = true;
  const input = N().newMachineInput(st.form, st.gym?.id ?? null);
  // Nummer vorher prüfen, damit nie eine halbe Maschine entsteht
  const nr = input.gymNumber?.toLowerCase();
  if (input.gymId && nr) {
    const byId = new Map(S.catalog.machines.map((m) => [m.id, m]));
    const other = G.gymEntries(S.catalog, S.gyms, input.gymId).find((e) => String(e.number ?? "").trim().toLowerCase() === nr && byId.get(e.machine_id) && !byId.get(e.machine_id).archived);
    if (other) {
      st.busy = false;
      st.errors = { number: `Die Nummer ${input.gymNumber} hat in diesem Gym schon „${byId.get(other.machine_id).display_name}“.` };
      return rerenderKeepScroll();
    }
  }
  try {
    const row = TR.createOwnMachine(S.catalogRaw, S.train, input, { uuid, muscles: MUSCLES() });
    await store.set("train", S.train);
    refreshCatalog();
    if (input.gymId) {
      const r = G.setEntry(S.catalog, S.gyms, input.gymId, row.id, input.gymNumber, null, uuid);
      if (r.error) toast(r.error, true);
      await store.set("gyms", S.gyms);
    }
    toast(`„${row.display_name}“ angelegt`);
    take(row.id);
    await saveNow();
  } catch (e) {
    if (open()) {
      st.busy = false;
      st.errors = e.field ? { [e.field]: e.message } : {};
      st.error = e.field ? null : e.message;
      rerenderKeepScroll();
    } else toast(e.message, true);
  }
}

// ------------------------------------------------------------------ Eigene Maschinen in der Datenbank

const dismissed = () => N().parseDismissed(JSON.stringify(S.prefs.machineMergeDismissed ?? []));

/** Karte „Eigene Maschinen“: Export und Vorschläge zum Zusammenführen (leer ohne eigene Maschinen) */
export function ownMachinesHtml() {
  const all = machines();
  const own = all.filter((m) => m.origin === "app" && !m.archived);
  if (!own.length) return "";
  const missing = own.filter((m) => N().missingFields(m).length).length;
  return `<div class="nm-own"><p><button type="button" class="linkbtn nm-own__count" data-act="ow-show">${own.length} eigene ${own.length === 1 ? "Maschine" : "Maschinen"}</button>${missing ? ` <span class="muted">· ${missing} unvollständig</span>` : ""}</p>
    <button class="btn sm" data-act="nm-export">Eigene Maschinen exportieren</button><div id="nm-export-result"></div>
    ${N()
      .officialMatches(all, dismissed())
      .map(
        ({ own: m, official }) => `<div class="nm-own__match"><p>Deine Maschine <b>${esc(m.displayName)}</b> gibt es jetzt in der Datenbank: <b>${esc(official.manufacturer)} · ${esc(official.displayName)}</b></p>
      <div class="row-actions"><button class="btn sm primary" data-act="nm-merge" data-arg="${esc(N().mergeKey(m.id, official.id))}">Zusammenführen</button><button class="btn sm" data-act="nm-merge-no" data-arg="${esc(N().mergeKey(m.id, official.id))}">Nicht dieselbe</button></div></div>`,
      )
      .join("")}${ownExercisesHtml(all)}</div>`;
}

/** „Es fehlt noch: …“ bei einer unvollständigen eigenen Maschine */
export const missingText = (m) => N().missingFields(m).join(", ");

async function exportOwn() {
  const byId = new Map(S.catalog.machines.map((m) => [m.id, m]));
  const own = machines().filter((m) => m.origin === "app" && !m.archived);
  const photos = new Map(own.map((m) => [m.id, byId.get(m.id)?.own_photo]).filter(([, p]) => p));
  const focus = new Map(Object.entries(S.catalog.focus?.machines ?? {}).map(([id, l]) => [id, l.map(([muscle, percent]) => ({ muscle, percent }))]));
  const now = new Date();
  const name = N().ownMachinesFileName(today());
  const file = new File([N().ownMachinesFile(machines(), { now, photos, focus })], name, { type: "application/json" });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: name });
      return toast("Datei weitergegeben.");
    } catch (e) {
      if (e.name === "AbortError") return toast("Abgebrochen");
    }
  }
  put("nm-export-result", `<p class="small">Die Datei ist bereit – zum Öffnen oder Sichern antippen:</p><a class="btn blue block" href="${URL.createObjectURL(file)}" download="${esc(name)}">${esc(name)}</a>`);
}

async function merge(key) {
  const [ownId, targetId] = key.split("|");
  try {
    const r = TR.mergeMachineInto(S.catalogRaw, S.train, S.localExercises, ownId, targetId);
    S.localExercises = r.exercises;
    // Gyms: Nummer und Notiz mitnehmen, vorhandene Angaben der offiziellen bleiben
    for (const g of G.gymList(S.catalog, S.gyms)) {
      const entries = G.gymEntries(S.catalog, S.gyms, g.id);
      const mine = entries.find((e) => e.machine_id === ownId);
      if (!mine) continue;
      const there = entries.find((e) => e.machine_id === targetId);
      G.removeMachine(S.catalog, S.gyms, g.id, ownId);
      G.setEntry(S.catalog, S.gyms, g.id, targetId, there?.number || mine.number, there?.note || mine.note, uuid);
    }
    // Cardio-Gerät in Einheiten, die noch nicht am PC sind
    for (const w of [S.active, ...S.workouts.filter((x) => !x.exported)]) for (const we of w?.exercises ?? []) if (we.machineId === ownId) we.machineId = targetId;
    await store.set("train", S.train);
    await store.set("gyms", S.gyms);
    await saveNow();
    refreshCatalog();
    toast(`Zusammengeführt – der Verlauf ist erhalten.`);
  } catch (e) {
    toast(e.message, true);
  }
  rerenderKeepScroll();
}

export const newMachineActions = {
  "nm-open": () => start(S.view === "picker" ? "picker" : "db"),
  "nm-close": () => {
    close();
    rerenderKeepScroll();
  },
  "nm-kind": (el) => {
    open().form.kind = el.dataset.arg;
    open().kindFixed = true;
    put("nm-kinds", kindsHtml());
  },
  "nm-muscles": () => {
    open().muscles = true;
    put("nm-muscle-box", musclesHtml());
  },
  "nm-muscle": (el) => {
    const { form } = open();
    const now = N().formMuscles(form).list;
    const m = el.dataset.arg;
    form.muscleGroups = (now.includes(m) ? now.filter((x) => x !== m) : [...now, m]).join(", ");
    open().muscles = true;
    put("nm-muscle-box", musclesHtml());
  },
  "nm-photo-crop": () => {
    // vom Original aus, damit auch ein zweiter Zuschnitt scharf ist und Abgeschnittenes zurückkommt
    cropPhoto(open().source ?? open().form.photo, { title: "Bild zuschneiden", frames: MACHINE_PHOTO_FRAMES, maxSide: 900 })
      .then((url) => {
        if (!url || !open()) return;
        open().form.photo = url;
        put("nm-photo", photoHtml());
      })
      .catch((e) => toast(e.message, true));
  },
  "nm-photo-remove": () => {
    open().source = null;
    open().form.photo = null;
    put("nm-photo", photoHtml());
  },
  "nm-template": (el) => {
    readForm();
    const m = machines().find((x) => x.id === el.dataset.arg);
    if (!m) return;
    open().form = N().fromTemplate(open().form, { ...m, kind: M().machineKindOf(m) });
    open().kindFixed = true;
    rerenderKeepScroll();
  },
  "nm-use": (el) => take(el.dataset.arg),
  "nm-save": () => void save(),
  "nm-export": () => void exportOwn(),
  "nm-merge": (el) => {
    if (el.dataset.sure) return void merge(el.dataset.arg);
    el.dataset.sure = "1";
    el.textContent = "Nochmal tippen: zusammenführen";
  },
  "nm-merge-no": async (el) => {
    S.prefs.machineMergeDismissed = [...dismissed(), el.dataset.arg];
    await saveNow();
    rerenderKeepScroll();
  },
};
