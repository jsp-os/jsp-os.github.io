// Videoaufnahme im Training (1.335.0, wie PC 1.0.397; Wunsch des Nutzers 16.12.2026 12:54–13:00):
// Ist für eine Übung die Kamera eingeschaltet (Reiter „Sensorik“), steht in der Übung „● Video“.
// Während der Aufnahme zeigt ein kleines Vorschaubild unten rechts – Kachel, Kreis oder nur ein
// Punkt mit Zeit (Settings → Sensorik) –, damit die Trainingsübersicht frei bleibt. Aufgenommen wird
// nur, solange die App offen und der Bildschirm an ist (im Hintergrund erlaubt das Handy es nicht).
// Das Video bleibt auf dem Handy: „Sichern“ öffnet das Teilen-Menü (z. B. „Video sichern“ in Fotos).

import * as PDOM from "./pcdomain.js";
import { esc, S, toast } from "./appbase.js";
import { wakeLock } from "./resttimer.js";
import { sensorikOf, stopCam } from "./sensorik.js";
import { analyzeRecording } from "./videoanalysis.js";

const K = () => PDOM.sensorik;

let rec = null;
/** fertige Aufnahme, die noch gesichert oder verworfen werden will */
let done = null;
let tick = 0;

/** Läuft eine Aufnahme für diese Übung (Workout-Übung)? */
export const recordingFor = (weId) => rec !== null && rec.weId === weId;

/** Knopf in der Übung (nur mit eingeschalteter Kamera). */
export function videoButtonHtml(we, exName) {
  if (!K() || !sensorikOf(we.exerciseId).camera) return "";
  const on = recordingFor(we.id);
  return `<button type="button" class="chip chip--video${on ? " on" : ""}" data-act="${on ? "vrec-stop" : "vrec-start"}" data-we="${we.id}" data-name="${esc(exName)}" aria-pressed="${on}" title="${on ? "Aufnahme beenden" : "Video dieser Übung aufnehmen"}">${on ? "■ Aufnahme beenden" : "● Video"}</button>`;
}

function previewStyle() {
  return K().parseSensorik(S.prefs.sensorik ?? null).defaults.preview;
}

function floatEl() {
  let el = document.getElementById("vrec");
  if (!el) {
    el = document.createElement("div");
    el.id = "vrec";
    el.setAttribute("role", "status");
    el.addEventListener("click", (ev) => {
      const b = ev.target.closest("[data-vrec]");
      if (!b) return;
      const a = b.dataset.vrec;
      if (a === "stop") void stopRecording();
      else if (a === "save") void saveDone();
      else if (a === "drop") dropDone();
    });
    document.body.appendChild(el);
  }
  return el;
}

function paintFloat() {
  const el = floatEl();
  if (rec) {
    const style = previewStyle();
    el.className = `vrec vrec--${style} vrec--${rec.format}`;
    const clock = K().recordingClock(Date.now() - rec.start.getTime());
    if (!el.querySelector("video") && style !== "dot") {
      el.innerHTML = `<video class="vrec__video" playsinline muted autoplay></video><span class="vrec__bar"><i class="vrec__dot" aria-hidden="true"></i><b class="vrec__time">${clock}</b><button type="button" class="vrec__stop" data-vrec="stop" aria-label="Aufnahme beenden">■</button></span>`;
      const v = el.querySelector("video");
      v.srcObject = rec.stream;
      void v.play?.().catch(() => {});
    } else if (style === "dot" && !el.querySelector(".vrec__time")) {
      el.innerHTML = `<span class="vrec__bar"><i class="vrec__dot" aria-hidden="true"></i><b class="vrec__time">${clock}</b><button type="button" class="vrec__stop" data-vrec="stop" aria-label="Aufnahme beenden">■</button></span>`;
    } else {
      const t = el.querySelector(".vrec__time");
      if (t) t.textContent = clock;
    }
    el.hidden = false;
    return;
  }
  if (done) {
    el.className = "vrec vrec--done";
    el.innerHTML = `<span class="vrec__done"><b>Video ${esc(K().recordingClock(done.ms))}</b><span class="muted small">${esc(done.exName)}</span></span>
      <span class="vrec__actions"><button type="button" class="btn sm primary" data-vrec="save">Sichern</button><button type="button" class="btn sm" data-vrec="drop">Verwerfen</button></span>`;
    el.hidden = false;
    return;
  }
  el.hidden = true;
  el.innerHTML = "";
}

/** Aufnahme starten (direkt aus dem Tippen heraus: das Handy fragt einmal nach der Kamera). */
export async function startRecording(we, exName, rerender) {
  if (rec) await stopRecording();
  if (done) dropDone();
  // Live-Vorschau der Einstellungen freigeben (das Handy gibt die Kamera nur einmal her)
  stopCam();
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
    toast("Videoaufnahme ist in diesem Browser nicht möglich.", true);
    return;
  }
  const format = sensorikOf(we.exerciseId).format;
  const size = K().cameraConstraints(format);
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: "environment" }, width: { ideal: size.width }, height: { ideal: size.height } },
    });
  } catch (err) {
    toast(err?.name === "NotAllowedError" ? "Der Zugriff auf die Kamera wurde nicht erlaubt." : "Die Kamera lässt sich nicht starten.", true);
    return;
  }
  const mime = K().recordingType((t) => MediaRecorder.isTypeSupported?.(t) ?? false);
  let recorder;
  try {
    recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
  } catch {
    for (const t of stream.getTracks()) t.stop();
    toast("Die Aufnahme lässt sich nicht starten.", true);
    return;
  }
  const chunks = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };
  rec = { weId: we.id, exName, stream, recorder, chunks, start: new Date(), format, mime: recorder.mimeType || mime };
  recorder.start(1000);
  void wakeLock(true);
  window.clearInterval(tick);
  tick = window.setInterval(paintFloat, 500);
  paintFloat();
  rerender?.();
}

/** Aufnahme beenden; das Video wartet unten rechts auf „Sichern“ oder „Verwerfen“. */
export function stopRecording(rerender) {
  if (!rec) return Promise.resolve();
  const r = rec;
  rec = null;
  window.clearInterval(tick);
  return new Promise((resolve) => {
    r.recorder.onstop = () => {
      for (const t of r.stream.getTracks()) t.stop();
      const type = r.mime || r.chunks[0]?.type || "video/webm";
      const blob = new Blob(r.chunks, { type });
      const name = K().recordingName(r.start, r.exName, type);
      done = blob.size > 0 ? { blob, fileName: name.fileName, exName: r.exName, ms: Date.now() - r.start.getTime() } : null;
      if (!done) toast("Die Aufnahme ist leer.", true);
      paintFloat();
      rerender?.();
      // Videoauswertung (1.336.0, Entwurf A): Karte in der Übung
      if (done) void analyzeRecording(r.weId, r.exName, blob, done.ms / 1000);
      resolve();
    };
    try {
      r.recorder.stop();
    } catch {
      r.recorder.onstop?.();
    }
  });
}

/** Video sichern: Teilen-Menü (iPhone „Video sichern“), sonst als Datei herunterladen. */
async function saveDone() {
  if (!done) return;
  const file = new File([done.blob], done.fileName, { type: done.blob.type });
  try {
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: done.fileName });
      dropDone();
      return;
    }
  } catch (err) {
    if (err?.name === "AbortError") return;
  }
  const url = URL.createObjectURL(done.blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = done.fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  dropDone();
}

function dropDone() {
  done = null;
  paintFloat();
}

/** Training beendet oder verlassen: laufende Aufnahme beenden (das Video bleibt zum Sichern). */
export function stopRecordingIfLeft(activeWorkout) {
  if (!rec) return;
  const still = activeWorkout?.exercises?.some((x) => x.id === rec.weId);
  if (!still) void stopRecording();
}

/** Knöpfe in der Übung. */
export const videoActions = (findWe, rerender) => ({
  "vrec-start": (el) => {
    const we = findWe(el.dataset.we);
    if (we) void startRecording(we, el.dataset.name ?? "", rerender);
  },
  "vrec-stop": () => void stopRecording(rerender),
});
