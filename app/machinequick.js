// Jumyō Stark Prinzip Mobil – Übung im laufenden Training wischen (1.400.0, Wunsch 31.12.2026):
// nach rechts = Maschine bearbeiten (Bild, Gym, Nummer), nach links = Übung aus dem Training entfernen, immer mit
// Rückfrage. Gewischt wird die Kopfzeile der Karte (`swipeedit.js`); beide Wege öffnen ein Fach von unten.
// Nummer: mit Gym die Nummer der Maschine in diesem Gym (`gym_machine`), ohne Gym die eigene Nummer der Maschine.

import * as C from "./core.js";
import * as G from "./gymsdata.js";
import * as GY from "./gymsui.js";
import * as MI from "./machineimages.js";
import * as TR from "./trainingdata.js";
import * as store from "./store.js";
import { esc, refreshCatalog, S, saveNow, saveSoon, toast } from "./appbase.js";
import { cropPhoto, MACHINE_PHOTO_FRAMES, wholePhoto } from "./photocrop.js";
import { sheetRoot } from "./sheets.js";

// Von app.js gesetzt (kein Import: navshell.js hängt selbst an den Aktionen)
let X = { rerender: () => {} };
export function initMachineQuick(ctx) {
  X = ctx;
}

const machine = (id) => S.catalog.machines.find((m) => m.id === id) ?? null;
const findWe = (id) => S.active?.exercises.find((e) => e.id === id) ?? null;
/** Maschine einer Übung im Training: beim Cardio das gewählte Gerät, sonst die der Übung */
export function machineIdOf(we, ex) {
  const id = we?.machineId || ex?.machine_id || null;
  return id && machine(id) ? id : null;
}

/** Eintrag der Maschine in einem Gym oder null */
const entryOf = (gymId, machineId) => (gymId ? G.gymEntries(S.catalog, S.gyms, gymId).find((e) => e.machine_id === machineId) ?? null : null);

/** Nummern im Gym der Einheit: Maschine → Nummer (für die Kachel an der Übung) */
export function gymNumbers(gymId) {
  if (!gymId) return new Map();
  return new Map(G.gymEntries(S.catalog, S.gyms, gymId).filter((e) => String(e.number ?? "").trim()).map((e) => [e.machine_id, String(e.number).trim()]));
}

const storedNumber = (gymId, machineId) => String((gymId ? entryOf(gymId, machineId)?.number : machine(machineId)?.own_number) ?? "");

// ------------------------------------------------------------------ Darstellung

function photoHtml(st) {
  const p = st.photo === undefined ? machine(st.machineId)?.own_photo ?? null : st.photo;
  // Eigenes Bild entfernt: das aus dem Paket zeigen (ein gespeichertes eigenes ginge sonst vor)
  const pack = !p && st.photo === undefined && MI.has(st.machineId) ? MI.thumb(st.machineId, "mq-pack") : "";
  const input = `<input type="file" accept="image/*" data-mq-photo aria-label="Bild der Maschine">`;
  if (!p && !pack) return `<label class="nm-photo"><span>Foto aufnehmen oder wählen</span>${input}</label>`;
  return `<button type="button" class="mq-pic" data-act="mq-photo-show" aria-label="Bild groß anzeigen">${p ? `<img src="${esc(p)}" alt="Eigenes Bild der Maschine">` : pack}</button>
    <div class="nm-photo-acts"><label class="btn sm mq-file">${p ? "Anderes Foto" : "Eigenes Foto"}${input}</label>${p ? `<button type="button" class="btn sm" data-act="mq-photo-crop">Zuschneiden</button><button type="button" class="linkbtn" data-act="mq-photo-remove">Bild entfernen</button>` : ""}</div>`;
}

const where = (st) =>
  G.gymList(S.catalog, S.gyms)
    .map((g) => ({ g, e: entryOf(g.id, st.machineId) }))
    .filter((x) => x.e);

function gymHtml(st) {
  const list = G.gymList(S.catalog, S.gyms);
  const inGym = Boolean(entryOf(st.gymId, st.machineId));
  const others = where(st).filter((x) => x.g.id !== st.gymId);
  return `<div class="nm-pair"><div class="field"><label for="mq-gym">Gym</label><select id="mq-gym" data-mq-gym><option value="">Ohne Gym</option>${list
    .map((g) => `<option value="${esc(g.id)}"${g.id === st.gymId ? " selected" : ""}>${esc(g.name)}</option>`)
    .join("")}</select></div>
    <div class="field"><label for="mq-number">${st.gymId ? "Nummer am Gerät" : "Eigene Nummer"}</label><input id="mq-number" type="text" maxlength="40" autocomplete="off" value="${esc(st.number)}" data-mq="number" placeholder="optional"></div></div>
    ${st.gymId ? `<p class="muted small mq-where">${inGym ? `Steht in diesem Gym. <button type="button" class="linkbtn" data-act="mq-gym-remove">Aus dem Gym nehmen</button>` : "Beim Speichern kommt die Maschine in dieses Gym."}</p>` : ""}
    ${others.length ? `<p class="muted small mq-where">Auch in: ${esc(others.map((x) => `${x.g.name}${x.e.number ? ` (Nr. ${x.e.number})` : ""}`).join(", "))}</p>` : ""}`;
}

/** Offenes Fach: Maschine bearbeiten oder Rückfrage zum Entfernen (leer, wenn keins offen ist) */
export function machineQuickSheet() {
  const st = S.machineQuick;
  if (st && machine(st.machineId)) {
    const m = machine(st.machineId);
    return `<section class="card nm-sheet mq-sheet" data-sheet-panel="Maschine bearbeiten" data-close="mq-close|">
      <p class="mq-name"><b>${esc(m.display_name)}</b><span class="muted small">${esc(m.manufacturer ?? "")}</span></p>
      <div class="nm-photo-box" id="mq-photo">${photoHtml(st)}</div>
      <div id="mq-gym-box">${gymHtml(st)}</div>
      <div class="field"><label for="mq-notes">Notiz zur Maschine</label><textarea id="mq-notes" rows="2" maxlength="2000" data-mq="notes" placeholder="optional">${esc(st.notes)}</textarea></div>
      <div class="nm-acts"><p class="field-error" id="mq-error" role="alert">${esc(st.error ?? "")}</p><button type="button" class="btn primary block" data-act="mq-save">Speichern</button></div>
    </section>`;
  }
  const rm = S.exRemove ? findWe(S.exRemove.id) : null;
  if (!rm) return "";
  const done = rm.sets.filter((s) => s.isDone).length;
  return `<section class="card mq-remove" data-sheet-panel="Aus dem Training entfernen?" data-close="exrm-no|">
    <p><b>${esc(S.exRemove.name)}</b></p>
    <p class="muted">${done ? `${done === 1 ? "Ein erledigter Satz geht" : `${done} erledigte Sätze gehen`} dabei verloren.` : "Es ist noch kein Satz erledigt."} Die Maschine selbst bleibt in der Datenbank.</p>
    <div class="mq-remove__acts"><button type="button" class="btn" data-act="exrm-no">Abbrechen</button><button type="button" class="btn danger" data-act="exrm-yes">Entfernen</button></div>
  </section>`;
}

const put = (id, html) => {
  const el = document.getElementById(id);
  if (!el) return;
  el.innerHTML = html;
  MI.hydrate(el);
};

function readForm() {
  const st = S.machineQuick;
  if (st) for (const el of sheetRoot.querySelectorAll("[data-mq]")) st[el.dataset.mq] = el.value;
}

sheetRoot.addEventListener("input", (ev) => {
  const key = ev.target.dataset?.mq;
  if (key && S.machineQuick) S.machineQuick[key] = ev.target.value;
});

sheetRoot.addEventListener("change", (ev) => {
  const st = S.machineQuick;
  if (!st) return;
  if (ev.target.dataset?.mqGym !== undefined) {
    st.gymId = ev.target.value;
    st.number = storedNumber(st.gymId, st.machineId);
    st.error = null;
    put("mq-error", "");
    return put("mq-gym-box", gymHtml(st));
  }
  if (ev.target.dataset?.mqPhoto === undefined) return;
  const file = ev.target.files?.[0];
  ev.target.value = "";
  if (!file) return;
  wholePhoto(file)
    .then((url) => {
      if (S.machineQuick !== st) return;
      st.source = file;
      st.photo = url;
      put("mq-photo", photoHtml(st));
    })
    .catch((e) => toast(e.message, true));
});

// ------------------------------------------------------------------ Aktionen

async function save() {
  readForm();
  const st = S.machineQuick;
  const m = st && machine(st.machineId);
  if (!m || st.busy) return;
  const number = st.number.trim();
  st.busy = true;
  st.error = null;
  try {
    // Gym zuerst: dort kann die Nummer schon vergeben sein, dann wird nichts gespeichert
    if (st.gymId) {
      const before = entryOf(st.gymId, m.id);
      if (!before || String(before.number ?? "").trim() !== number) {
        const r = G.setEntry(S.catalog, S.gyms, st.gymId, m.id, number, before?.note ?? null, C.uuidv7);
        if (r.error) throw new Error(r.error);
        await store.set("gyms", S.gyms);
      }
    }
    const patch = { notes: st.notes, ...(st.photo === undefined ? {} : { photo: st.photo }), ...(st.gymId ? {} : { ownNumber: number }) };
    if (TR.patchMachine(S.catalogRaw, S.train, m.id, patch)) {
      await store.set("train", S.train);
      refreshCatalog();
    }
    S.machineQuick = null;
    toast(`„${m.display_name}“ gespeichert`);
    await saveNow();
  } catch (e) {
    st.busy = false;
    st.error = e.message;
  }
  X.rerender();
}

export const machineQuickActions = {
  // Wischen nach rechts
  "mq-open": (el) => {
    const we = findWe(el.dataset.arg);
    if (!we) return;
    const ex = C.allExercises(S.catalog, S.localExercises).find((e) => e.id === we.exerciseId);
    const machineId = machineIdOf(we, ex);
    if (!machineId) return toast("Zu dieser Übung gehört keine Maschine.");
    const gymId = GY.activeGym().gym?.id ?? "";
    S.exRemove = null;
    S.machineQuick = { machineId, gymId, number: storedNumber(gymId, machineId), notes: machine(machineId).notes ?? "", photo: undefined, source: null, error: null };
    X.rerender();
  },
  "mq-close": () => {
    S.machineQuick = null;
    X.rerender();
  },
  "mq-save": () => void save(),
  // Tippen aufs Bild: groß; ein noch nicht gespeichertes Foto direkt
  "mq-photo-show": () => {
    const st = S.machineQuick;
    const name = machine(st.machineId)?.display_name ?? "";
    if (st.photo) MI.openLightbox(st.photo, name);
    else void MI.showMachine(st.machineId, name);
  },
  "mq-photo-crop": () => {
    const st = S.machineQuick;
    cropPhoto(st.source ?? st.photo ?? machine(st.machineId)?.own_photo, { title: "Bild zuschneiden", frames: MACHINE_PHOTO_FRAMES, maxSide: 900 })
      .then((url) => {
        if (!url || S.machineQuick !== st) return;
        st.photo = url;
        put("mq-photo", photoHtml(st));
      })
      .catch((e) => toast(e.message, true));
  },
  "mq-photo-remove": () => {
    const st = S.machineQuick;
    st.source = null;
    st.photo = null;
    put("mq-photo", photoHtml(st));
  },
  "mq-gym-remove": async () => {
    readForm();
    const st = S.machineQuick;
    G.removeMachine(S.catalog, S.gyms, st.gymId, st.machineId);
    await store.set("gyms", S.gyms);
    const name = G.gymNames(S.catalog, S.gyms).get(st.gymId);
    st.gymId = "";
    st.number = storedNumber("", st.machineId);
    toast(`Aus „${name}“ genommen`);
    X.rerender();
  },
  // Wischen nach links: erst fragen, dann entfernen
  "exrm-ask": (el) => {
    const we = findWe(el.dataset.arg);
    if (!we) return;
    S.machineQuick = null;
    S.exRemove = { id: we.id, name: document.querySelector(`#ex-${CSS.escape(we.id)} .ex-head b`)?.textContent ?? "Übung" };
    X.rerender();
  },
  "exrm-no": () => {
    S.exRemove = null;
    X.rerender();
  },
  "exrm-yes": () => {
    const id = S.exRemove?.id;
    S.exRemove = null;
    if (S.active) S.active.exercises = S.active.exercises.filter((e) => e.id !== id);
    saveSoon();
    X.rerender();
  },
};
