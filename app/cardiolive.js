// Jumyō Stark Prinzip Mobil – Cardio erfassen (1.257.0, wie PC 1.0.321): in der Einheit die Cardio-Übung wählen,
// dann live aufzeichnen oder nachtragen. Live liest den Puls über Web Bluetooth (Pulsdienst wie
// cheststrap.js) von einem Brustgurt, einer Uhr im Puls-Übertragungsmodus oder einem Armband; gerechnet wird
// mit `cardioLive` (pcdomain.js, dieselben Regeln wie am PC). Beim Beenden kommen Dauer, Ø und max. Puls in den
// ersten Block der Übung. Web Bluetooth gibt es in Chrome (Android) – Safari auf dem iPhone bietet es Web-Apps
// nicht an; dort ist „Live aufzeichnen“ ausgegraut mit Hinweis, Nachtragen und die Zuordnung eines
// Trainings der Uhr gehen wie gewohnt. Es wird nichts ins Internet gesendet.

import * as C from "./core.js";
import * as D from "./pcdomain.js";
import * as GY from "./gymsui.js";
import { X } from "./diary.js";
import { go, saveNow } from "./appbase.js";
import { wakeLock } from "./resttimer.js";
import { strapSupported } from "./cheststrap.js";

const esc = (v) => X.esc(v);
const CL = () => D.cardioLive;

/** Laufende Verbindung: { device, ch, onValue, onLost, timer, wake } */
let session = null;

function st() {
  X.S.cardioRec ??= { weId: null, name: "", step: "idle", packets: [], error: null, device: "" };
  return X.S.cardioRec;
}

/** Cardio-Übungen zur Auswahl (wie `cardioChoices` am PC: nicht archiviert, häufig genutzte zuerst). */
export function cardioOptions() {
  const S = X.S;
  const usage = (id) => C.usageOf(S.catalog, S.workouts ?? [], [id]).count;
  return D.workoutDraft.cardioChoices(
    C.allExercises(S.catalog, S.localExercises ?? [])
      .filter((e) => (e.category ?? "strength") === "cardio")
      .map((e) => ({ id: e.id, name: e.name, category: "cardio", archived: Boolean(e.archived), usageCount: usage(e.id) })),
  );
}

/** Auswahl am Anfang der Einheit „Cardio erfassen“. */
export function cardioPickHtml() {
  const list = cardioOptions();
  const S = X.S;
  if (!list.length)
    return `<section class="card cardio-pick"><p class="muted">Es gibt noch keine Cardio-Übung. Lege unter Training → Datenbank eine an (z. B. „Laufen“ oder „Ergometer“) und erfasse das Cardio dann.</p></section>`;
  const sel = list.some((e) => e.id === S.cardioPickId) ? S.cardioPickId : list[0].id;
  const live = strapSupported();
  return `<section class="card cardio-pick">
    <div class="field"><label for="cp-ex">Cardio-Übung</label><select id="cp-ex" data-cpick="ex">${list
      .map((e) => `<option value="${esc(e.id)}" ${e.id === sel ? "selected" : ""}>${esc(e.name)}</option>`)
      .join("")}</select></div>
    <div class="row-actions"><button class="btn primary" data-act="cp-live" ${live ? "" : "disabled"}>Live aufzeichnen</button><button class="btn" data-act="cp-backfill">Nachtragen</button></div>
    <p class="muted small">${
      live
        ? esc(CL().LIVE_DEVICES)
        : "Live aufzeichnen geht hier nicht: Safari auf dem iPhone bietet Web-Apps kein Bluetooth an (mit Chrome auf Android und am PC geht es). Trag die Einheit nach oder ordne danach das Training deiner Uhr zu."
    }</p></section>`;
}

/** Auswahl der Übung; true = behandelt. */
export function cardioPickChange(el) {
  if (el.dataset?.cpick !== "ex") return false;
  X.S.cardioPickId = el.value;
  return true;
}

function body() {
  const s = st();
  const err = s.error ? `<p class="warn" role="alert">${esc(s.error)}</p>` : "";
  if (s.step === "connecting") return `<p class="strap__phase" role="status">Verbinde mit ${esc(s.device || "dem Gerät")} …</p>${err}`;
  if (s.step === "recording" || s.packets.length) {
    const l = CL().liveCardio(s.packets);
    return `<dl class="cardio-live__stats" aria-live="polite"><div><dt>Zeit</dt><dd>${esc(CL().liveClock(l.elapsedS))}</dd></div><div><dt>Puls</dt><dd>${l.bpm ?? "–"}</dd></div><div><dt>Ø Puls</dt><dd>${l.avg ?? "–"}</dd></div><div><dt>Max</dt><dd>${l.max ?? "–"}</dd></div></dl>
      ${l.contact === false ? `<p class="strap__warn">Kein Hautkontakt</p>` : ""}${err}
      <div class="row-actions"><button class="btn primary" data-act="cl-stop">Aufzeichnung beenden</button></div>`;
  }
  return `${err}<div class="row-actions"><button class="btn" data-act="cl-connect">Pulssender verbinden</button><button class="linkbtn" data-act="cl-close">Schließen</button></div>`;
}

/** Feld der Live-Aufzeichnung in der laufenden Einheit (leer, wenn keine läuft). */
export function cardioLiveHtml(w) {
  const s = st();
  if (!w || !s.weId || !w.exercises.some((e) => e.id === s.weId)) return "";
  return `<section class="card strap cardio-live" data-autosave-skip><div class="strap__head"><strong>Live aufzeichnen: ${esc(s.name)}</strong></div><div id="cl-panel">${body()}</div></section>`;
}

/** „Puls live aufzeichnen“ in einer laufenden Einheit mit Cardio-Übung (nur mit Bluetooth). */
export function cardioLiveOfferHtml(w, isCardio) {
  if (!w || w.editOf || !strapSupported() || st().weId) return "";
  const we = w.exercises.find((e) => isCardio(e.exerciseId));
  return we ? `<p class="small"><button class="linkbtn" data-act="cl-offer" data-arg="${esc(we.id)}">Puls live aufzeichnen</button> <span class="muted">(Brustgurt, Uhr oder Armband per Bluetooth)</span></p>` : "";
}

function refresh() {
  const el = typeof document !== "undefined" ? document.getElementById("cl-panel") : null;
  if (el) el.innerHTML = body();
}

async function stopSession() {
  const cur = session;
  session = null;
  if (!cur) return;
  clearInterval(cur.timer);
  try {
    cur.ch?.removeEventListener("characteristicvaluechanged", cur.onValue);
    cur.device?.removeEventListener("gattserverdisconnected", cur.onLost);
    if (cur.device?.gatt?.connected) {
      await cur.ch?.stopNotifications().catch(() => undefined);
      cur.device.gatt.disconnect();
    }
  } catch {
    // Gerät schon weg
  }
  try {
    await cur.wake?.release();
  } catch {
    // Bildschirmsperre war schon frei
  }
}

/** Gerät verbinden (muss direkt aus dem Tippen kommen: der Browser zeigt seine Auswahl). */
async function connect(devicePromise) {
  const s = st();
  await stopSession();
  s.error = null;
  s.packets = [];
  let device;
  try {
    device = await devicePromise;
  } catch (e) {
    s.step = "idle";
    if (e?.name !== "NotFoundError") s.error = `Bluetooth lässt sich nicht nutzen: ${e?.message ?? e}`;
    X.rerender();
    return;
  }
  s.device = device.name ?? "";
  s.step = "connecting";
  X.rerender();
  const cur = { device, ch: null, onValue: null, onLost: null, timer: null, wake: null };
  session = cur;
  try {
    const server = await device.gatt.connect();
    const service = await server.getPrimaryService("heart_rate");
    cur.ch = await service.getCharacteristic("heart_rate_measurement");
    let t0 = null;
    const limitMs = CL().LIVE_MAX_MINUTES * 60_000;
    cur.onValue = (ev) => {
      const v = ev.target.value;
      const now = performance.now();
      if (t0 === null) t0 = now;
      if (now - t0 > limitMs) return;
      s.packets.push({ tMs: Math.round(now - t0), bytes: Array.from(new Uint8Array(v.buffer, v.byteOffset, v.byteLength)) });
    };
    cur.onLost = () => {
      if (session !== cur) return;
      void stopSession();
      s.error = "Die Verbindung ist abgebrochen. Das Bisherige bleibt – „Aufzeichnung beenden“ übernimmt es, „Pulssender verbinden“ zeichnet neu auf.";
      s.step = s.packets.length ? "recording" : "idle";
      X.rerender();
    };
    cur.ch.addEventListener("characteristicvaluechanged", cur.onValue);
    device.addEventListener("gattserverdisconnected", cur.onLost);
    await cur.ch.startNotifications();
    if (session !== cur) return;
    cur.wake = await navigator.wakeLock?.request("screen").catch(() => null);
    s.step = "recording";
    cur.timer = setInterval(refresh, 1000);
    X.rerender();
  } catch (e) {
    if (session === cur) {
      await stopSession();
      s.step = "idle";
      s.error = `Das Gerät lässt sich nicht verbinden: ${e?.message ?? e}. Gurt anfeuchten bzw. an der Uhr die Puls-Übertragung einschalten.`;
      X.rerender();
    }
  }
}

const requestDevice = () => navigator.bluetooth.requestDevice({ filters: [{ services: ["heart_rate"] }] });

/** Ergebnis in den ersten Block der Übung (Handy-Satz: Puls in `extra` wie cardiofields.js). */
export function applyLiveToWorkout(w, weId, live) {
  const we = w?.exercises.find((e) => e.id === weId);
  if (!we) return false;
  if (!we.sets.length) we.sets.push(C.newSet());
  const set = we.sets[0];
  set.durationSeconds = live.elapsedS > 0 ? live.elapsedS : set.durationSeconds;
  set.extra = { ...(set.extra ?? {}), ...(live.avg !== null ? { hr_avg: live.avg } : {}), ...(live.max !== null ? { hr_max: live.max } : {}) };
  set.isDone = true;
  return true;
}

export const cardioLiveActions = {
  "cp-backfill": async () => {
    const S = X.S;
    const w = S.active;
    const ex = cardioOptions().find((e) => e.id === (S.cardioPickId || cardioOptions()[0]?.id));
    if (!w || !ex) return;
    w.cardioPick = false;
    w.title = ex.name;
    w.exercises.push({ ...C.workoutExercise({ exerciseId: ex.id }), sets: [C.newSet()] });
    await saveNow();
    X.rerender();
  },
  "cp-live": async () => {
    const S = X.S;
    const ex = cardioOptions().find((e) => e.id === (S.cardioPickId || cardioOptions()[0]?.id));
    if (!ex || !strapSupported()) return;
    // Auswahl des Geräts sofort öffnen (der Browser verlangt das direkt nach dem Tippen)
    const devicePromise = requestDevice();
    // Die nachgetragene Vorlage wird zum laufenden Training
    const w = C.newWorkout({ title: ex.name, gymId: GY.activeGymIdNow() });
    const we = { ...C.workoutExercise({ exerciseId: ex.id }), sets: [C.newSet()] };
    w.exercises.push(we);
    S.active = w;
    const s = st();
    Object.assign(s, { weId: we.id, name: ex.name, step: "idle", packets: [], error: null, device: "" });
    await saveNow();
    wakeLock(true);
    go("workout");
    await connect(devicePromise);
  },
  "cl-offer": (el) => {
    const w = X.S.active;
    const we = w?.exercises.find((e) => e.id === el.dataset.arg);
    if (!we) return;
    const name = C.allExercises(X.S.catalog, X.S.localExercises).find((e) => e.id === we.exerciseId)?.name ?? "Cardio";
    Object.assign(st(), { weId: we.id, name, step: "idle", packets: [], error: null, device: "" });
    X.rerender();
  },
  "cl-connect": () => void connect(requestDevice()),
  "cl-close": async () => {
    await stopSession();
    Object.assign(st(), { weId: null, step: "idle", packets: [], error: null });
    X.rerender();
  },
  "cl-stop": async () => {
    const s = st();
    await stopSession();
    const live = CL().liveCardio(s.packets);
    if (applyLiveToWorkout(X.S.active, s.weId, live)) {
      await saveNow();
      X.toast(`Aufgezeichnet: ${CL().liveClock(live.elapsedS)}${live.avg !== null ? ` · Ø ${live.avg} bpm` : ""}${live.max !== null ? ` · max ${live.max} bpm` : ""}`);
    }
    Object.assign(s, { weId: null, step: "idle", packets: [], error: null });
    X.rerender();
  },
};

/** Einheit verworfen oder gespeichert: laufende Aufzeichnung trennen (ohne zu übernehmen). */
export async function endLive() {
  await stopSession();
  if (X?.S?.cardioRec) Object.assign(X.S.cardioRec, { weId: null, step: "idle", packets: [], error: null });
}
