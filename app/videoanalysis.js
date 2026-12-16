// Videoauswertung am Handy (1.336.0, wie PC 1.0.398, Entwurf A): Nach dem Beenden einer Aufnahme
// erkennt die App die Körperpunkte im Video (MediaPipe Pose, Ordner pose/, Apache 2.0, nur auf dem
// Handy) und rechnet für die 15 Grundübungen Wiederholungen, Tempo und Bewegungsumfang aus
// (`pcdomain.js` → `videoAnalysis`). Das Ergebnis steht als Karte in der Übung; „In Satz übernehmen“
// trägt Wiederholungen und Tempo in den nächsten offenen Satz ein. Die Pose-Dateien (~12 MB) lädt
// die App erst bei der ersten Auswertung.

import * as PDOM from "./pcdomain.js";
import { esc } from "./appbase.js";

const BASE = new URL("pose/", import.meta.url).href;
const V = () => PDOM.videoAnalysis;

/** Auswertung je Übung im Training: { weId, status, progress | result | message } */
let state = null;
let rerender = null;

export const setAnalysisRerender = (fn) => {
  rerender = fn;
};

let loading = null;
function loadPose() {
  loading ??= new Promise((resolve, reject) => {
    if (window.Pose) return resolve(window.Pose);
    const s = document.createElement("script");
    s.src = `${BASE}pose.js`;
    s.onload = () => (window.Pose ? resolve(window.Pose) : reject(new Error("Pose-Erkennung nicht gefunden.")));
    s.onerror = () => reject(new Error("Die Pose-Erkennung lässt sich nicht laden (beim ersten Mal ist Internet nötig)."));
    document.head.appendChild(s);
  }).catch((e) => {
    loading = null;
    throw e;
  });
  return loading;
}

function seek(v, t) {
  return new Promise((resolve) => {
    const done = () => {
      v.removeEventListener("seeked", done);
      resolve();
    };
    v.addEventListener("seeked", done);
    v.currentTime = t;
  });
}

async function poseFrames(blob, durationS, onProgress) {
  const Pose = await loadPose();
  const pose = new Pose({ locateFile: (f) => `${BASE}${f}` });
  pose.setOptions({ modelComplexity: 0, smoothLandmarks: true, minDetectionConfidence: 0.5, minTrackingConfidence: 0.5 });
  let last = [];
  pose.onResults((r) => {
    last = r.poseLandmarks ?? [];
  });
  await pose.initialize();
  const url = URL.createObjectURL(blob);
  const v = document.createElement("video");
  v.muted = true;
  v.playsInline = true;
  v.setAttribute("playsinline", "");
  v.preload = "auto";
  v.src = url;
  try {
    await new Promise((resolve, reject) => {
      v.onloadeddata = () => resolve();
      v.onerror = () => reject(new Error("Das Video lässt sich nicht öffnen."));
    });
    const len = Number.isFinite(v.duration) && v.duration > 0 ? v.duration : durationS;
    const times = V().sampleTimes(len);
    const frames = [];
    for (let i = 0; i < times.length; i += 1) {
      await seek(v, times[i]);
      last = [];
      await pose.send({ image: v });
      frames.push({ t: times[i], points: last });
      onProgress?.((i + 1) / times.length);
    }
    return frames;
  } finally {
    URL.revokeObjectURL(url);
    v.removeAttribute("src");
    pose.close?.().catch?.(() => {});
  }
}

function paintProgress() {
  if (state?.status !== "running") return;
  const el = document.getElementById(`vana-p-${state.weId}`);
  if (el) el.value = state.progress;
  const t = document.getElementById(`vana-t-${state.weId}`);
  if (t) t.textContent = `${Math.round(state.progress * 100)} %`;
}

/** Nach dem Beenden der Aufnahme aufrufen (aus videorec.js). */
export async function analyzeRecording(weId, exName, blob, durationS) {
  if (!V()) return;
  const ex = V().basicExerciseOf(exName);
  if (!ex) {
    state = { weId, status: "unsupported" };
    rerender?.();
    return;
  }
  state = { weId, status: "running", progress: 0 };
  rerender?.();
  try {
    let painted = 0;
    const frames = await poseFrames(blob, durationS, (p) => {
      if (state?.weId !== weId) return;
      state.progress = p;
      const now = Date.now();
      if (now - painted > 250) {
        painted = now;
        paintProgress();
      }
    });
    state = { weId, status: "done", result: V().analyzeVideo(frames, ex), durationS };
  } catch (err) {
    state = { weId, status: "error", message: err?.message ?? String(err) };
  }
  rerender?.();
}

/** Karte der Auswertung in der Übung (oder leer). */
export function analysisCardHtml(we) {
  if (!state || state.weId !== we.id) return "";
  if (state.status === "running") {
    return `<div class="vana" role="status"><b>Video wird ausgewertet … <span id="vana-t-${we.id}">${Math.round(state.progress * 100)} %</span></b><progress class="vana__progress" id="vana-p-${we.id}" max="1" value="${state.progress}"></progress></div>`;
  }
  if (state.status === "unsupported" || state.status === "error") {
    const text = state.status === "unsupported" ? "Für diese Übung gibt es noch keine Videoauswertung (bisher 15 Grundübungen)." : `Auswertung nicht möglich: ${state.message}`;
    return `<div class="vana" role="status"><span class="muted small">${esc(text)}</span><div class="vana__actions"><button type="button" class="btn sm" data-act="vana-drop">Schließen</button></div></div>`;
  }
  const r = state.result;
  const A = V();
  const K = PDOM.sensorik;
  const dur = (x) => x.eccentricS + x.holdS + x.concentricS;
  const maxDur = Math.max(1, ...r.reps.map(dur));
  const bars = r.reps.length
    ? `<div class="vana__bars" aria-label="Dauer je Wiederholung">${r.reps.map((x) => `<span class="vana__bar" style="height:${Math.max(12, Math.round((dur(x) / maxDur) * 100))}%"></span>`).join("")}</div>`
    : "";
  return `<div class="vana" role="region" aria-label="Videoauswertung">
    <b class="vana__title">Video ${esc(K.recordingClock(state.durationS * 1000))} ausgewertet · ${esc(r.exercise.label)}</b>
    <div class="vana__kpis">
      <div class="vana__kpi"><b>${r.reps.length}</b><span>Wdh.</span></div>
      <div class="vana__kpi"><b>${esc(A.videoTempoText(r.reps))}</b><span>Tempo exz. · halten · konz.</span></div>
      <div class="vana__kpi"><b>${r.romDeg === null ? "–" : `${r.romDeg}°`}</b><span>Bewegungsumfang ${esc(A.JOINT_LABEL[r.exercise.joint])}</span></div>
    </div>
    ${bars}
    ${r.note ? `<p class="muted small vana__note">${esc(r.note)}</p>` : ""}
    <div class="vana__actions">${r.reps.length ? `<button type="button" class="btn sm primary" data-act="vana-apply" data-we="${we.id}">In Satz übernehmen</button>` : ""}<button type="button" class="btn sm" data-act="vana-drop">Verwerfen</button></div>
  </div>`;
}

/** Knöpfe der Karte. `findWe` sucht die Übung im laufenden Training, `save` speichert. */
export const analysisActions = (findWe, save, redraw) => ({
  "vana-apply": (el) => {
    const we = findWe(el.dataset.we);
    if (!we || state?.status !== "done" || state.weId !== we.id) return;
    const i = V().targetSetIndex(we.sets);
    const s = we.sets[i];
    if (!s) return;
    s.reps = state.result.reps.length;
    s.notes = PDOM.repSensor.sensorNote(s.notes, V().analysisTimings(state.result.reps)) || null;
    state = null;
    save();
    redraw();
  },
  "vana-drop": () => {
    state = null;
    redraw();
  },
});
