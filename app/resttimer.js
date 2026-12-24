// Jumyō Stark Prinzip Mobil – Pausentimer, Trainingsuhr und Bildschirm anlassen (aus app.js, 1.74.0).
import { bodyLeave } from "./body.js";
import { fmtSec, restEl, S, saveNow } from "./appbase.js";

// ------------------------------------------------------------------ Pausentimer

export let audioCtx = null;

export function unlockAudio() {
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === "suspended") audioCtx.resume();
    loadRestSounds();
  } catch {
    /* ohne Ton */
  }
}

// Klänge wie am PC (RestTimerBar.tsx, seit 1.44.0 auch am Handy): reihum, gemerkt im Gerät. Über
// Web Audio abgespielt, damit sie auf dem iPhone nach dem ersten Antippen auch ohne Tippen am Ende
// der Pause laufen – nur solange die App geöffnet ist (Web-Apps dürfen im Hintergrund keinen Ton
// abspielen). Fehlt ein Klang, kommt der Signalton.
export const REST_SOUNDS = ["yeah-buddy", "light-weight-baby", "do-you-even-lift", "i-can-do-this-all-day", "skinny"].map((n) => `sounds/${n}.mp3`);

export const REST_SOUND_KEY = "lifespan.restTimer.lastSound";

export let restBuffers = null;

export function loadRestSounds() {
  if (restBuffers || !audioCtx) return;
  restBuffers = REST_SOUNDS.map(() => null);
  REST_SOUNDS.forEach((src, i) => {
    fetch(src)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((data) => new Promise((ok, fail) => audioCtx.decodeAudioData(data, ok, fail)))
      .then((buffer) => {
        restBuffers[i] = buffer;
      })
      .catch(() => {
        /* dieser Klang fehlt – dann Signalton */
      });
  });
}

export function nextSoundIndex(last, count) {
  if (count <= 0) return -1;
  if (last === null || !Number.isInteger(last) || last < 0 || last >= count) return 0;
  return (last + 1) % count;
}

/**
 * Musik während des Signals kurz absenken (Einstellung „Pausen-Signal“, 1.377.4): Audio-Session-Typ
 * „transient“ legt kurze Töne über andere Wiedergabe und kann sie leiser machen. Auf dem iPhone nicht
 * zuverlässig (WebKit-Fehler 264473) – deshalb nur als Schalter; danach zurück auf „auto“.
 */
function duckOthers(seconds) {
  const session = navigator.audioSession;
  if (!S.prefs?.restDuck || !session) return;
  try {
    session.type = "transient";
    setTimeout(() => {
      try {
        session.type = "auto";
      } catch {
        /* egal */
      }
    }, Math.max(1500, seconds * 1000 + 600));
  } catch {
    /* ohne Absenken */
  }
}

/** Ausgang mit Anheben und Begrenzer: lauter, ohne zu übersteuern (1.377.4) */
function loudOut() {
  const comp = audioCtx.createDynamicsCompressor();
  comp.threshold.value = -18;
  comp.ratio.value = 6;
  const gain = audioCtx.createGain();
  gain.gain.value = 1.8;
  gain.connect(comp).connect(audioCtx.destination);
  return gain;
}

/** Kurzer, heller Doppelton vor dem Sprachclip – setzt sich gegen Musik besser durch (1.377.4) */
function attentionTone(out) {
  for (const [t, f] of [[0, 1760], [0.16, 2093]]) {
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = "square";
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, audioCtx.currentTime + t);
    g.gain.exponentialRampToValueAtTime(0.35, audioCtx.currentTime + t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + t + 0.13);
    o.connect(g).connect(out);
    o.start(audioCtx.currentTime + t);
    o.stop(audioCtx.currentTime + t + 0.14);
  }
}

/** Pausenleiste dreimal aufblinken lassen – ohne Antippen (Wunsch des Nutzers, 1.377.4) */
let flashUntil = 0;
function flashRest() {
  flashUntil = Date.now() + 1900;
  restEl.classList.remove("flash");
  void restEl.offsetWidth;
  restEl.classList.add("flash");
}

/** Mitteilung mit Systemton am Pausenende (Einstellung, nur mit Erlaubnis; iPhone: App auf dem Home-Bildschirm) */
function notifyRest(text) {
  if (!S.prefs?.restNotify || typeof Notification === "undefined" || Notification.permission !== "granted") return;
  navigator.serviceWorker?.ready
    .then((reg) => reg.showNotification("Jumyō Stark Prinzip", { body: text, tag: "rest-end", renotify: true, silent: false }))
    .catch(() => {
      /* ohne Mitteilung */
    });
}

export function restSignal() {
  let last = null;
  try {
    const raw = localStorage.getItem(REST_SOUND_KEY);
    last = raw === null ? null : Number(raw);
  } catch {
    last = null;
  }
  const index = nextSoundIndex(last, REST_SOUNDS.length);
  try {
    localStorage.setItem(REST_SOUND_KEY, String(index));
  } catch {
    /* ohne Merken */
  }
  const buffer = restBuffers?.[index] ?? null;
  flashRest();
  notifyRest(S.rest?.label ? "Seite wechseln" : "Pause vorbei – nächster Satz!");
  if (!buffer || !audioCtx) {
    duckOthers(1);
    return beep();
  }
  try {
    if (audioCtx.state === "suspended") audioCtx.resume();
    duckOthers(buffer.duration + 0.4);
    const out = loudOut();
    attentionTone(out);
    const src = audioCtx.createBufferSource();
    src.buffer = buffer;
    src.connect(out);
    src.start(audioCtx.currentTime + 0.35);
    navigator.vibrate?.([200, 100, 200]);
  } catch {
    beep();
  }
}

export function beep() {
  try {
    if (!audioCtx) return;
    for (const [t, f] of [[0, 1320], [0.25, 1320], [0.5, 1760]]) {
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.frequency.value = f;
      g.gain.setValueAtTime(0.5, audioCtx.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + t + 0.2);
      o.connect(g).connect(audioCtx.destination);
      o.start(audioCtx.currentTime + t);
      o.stop(audioCtx.currentTime + t + 0.22);
    }
  } catch {
    /* ohne Ton */
  }
  navigator.vibrate?.([200, 100, 200]);
}

/** Einzelner kurzer Ton (Stoppuhr an Zeitfeldern, 1.380.1) */
export function tone(frequency, seconds) {
  try {
    if (!audioCtx) return;
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.frequency.value = frequency;
    g.gain.setValueAtTime(0.4, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + seconds);
    o.connect(g).connect(audioCtx.destination);
    o.start();
    o.stop(audioCtx.currentTime + seconds);
  } catch {
    /* ohne Ton */
  }
}

/** Wird einmal aufgerufen, wenn die Pause abläuft oder weggetippt wird (Bewegungssensor, 1.320.0). */
export const restHooks = { onEnd: null };

function restEnded() {
  const fn = restHooks.onEnd;
  restHooks.onEnd = null;
  fn?.();
}

/** Pause starten; `label` z. B. „Seitenwechsel“ bei unilateralen Sätzen (1.324.0), sonst „Pause“. */
export function startRest(seconds, label = null) {
  S.rest = { endsAt: Date.now() + seconds * 1000, total: seconds, beeped: false, label };
  renderRest();
}

export function adjustRest(delta) {
  if (!S.rest) return;
  S.rest.endsAt += delta * 1000;
  S.rest.total = Math.max(1, S.rest.total + delta);
  S.rest.beeped = false;
  renderRest();
}

export function stopRest() {
  S.rest = null;
  renderRest();
  restEnded();
}

export function renderRest() {
  // Ende der Pause auch melden, wenn gerade eine andere Ansicht offen ist (Sensor startet dann trotzdem)
  if (S.rest && S.view !== "workout" && S.rest.endsAt <= Date.now()) restEnded();
  if (!S.rest || S.view !== "workout") {
    restEl.hidden = true;
    return;
  }
  const left = (S.rest.endsAt - Date.now()) / 1000;
  const over = left <= 0;
  if (over && !S.rest.beeped) {
    S.rest.beeped = true;
    restSignal();
    restEnded();
  }
  if (left < -60) return stopRest();
  restEl.hidden = false;
  // Aufblinken bleibt über die Neuzeichnung alle 0,5 s erhalten (Animation am Element selbst)
  // letzte 5 Sekunden: Ring pulsiert und wird wärmer (Paket B, 1.377.5)
  const ending = !over && left <= 5;
  restEl.className = `${over ? "rest over" : "rest"}${ending ? " ending" : ""}${Date.now() < flashUntil ? " flash" : ""}`;
  const pct = Math.max(0, Math.min(100, (left / S.rest.total) * 100));
  const ringLen = 2 * Math.PI * 14;
  const ring = `<svg class="rest-ring" viewBox="0 0 34 34" aria-hidden="true"><circle class="rest-ring__track" cx="17" cy="17" r="14"/><circle class="rest-ring__fg" data-noanim cx="17" cy="17" r="14" stroke-dasharray="${((ringLen * pct) / 100).toFixed(1)} ${ringLen.toFixed(1)}" transform="rotate(-90 17 17)"/></svg>`;
  restEl.innerHTML = `<div class="box">${ring}<span class="t">${over ? "Los!" : fmtSec(left)}</span>
    <span class="lbl">${over ? (S.rest.label ? "Seite wechseln" : "Pause vorbei") : (S.rest.label ?? "Pause")}</span>
    <button data-act="rest-minus" aria-label="15 Sekunden weniger">−15</button>
    <button data-act="rest-plus" aria-label="15 Sekunden mehr">+15</button>
    <button data-act="rest-stop">✕</button>
    <span class="bar" style="width:${pct}%"></span></div>`;
}

setInterval(() => {
  if (S.rest) renderRest();
  const clock = document.querySelector("[data-clock]");
  if (clock && S.active) clock.textContent = fmtSec((Date.now() - new Date(S.active.startedAt)) / 1000);
}, 500);

// ------------------------------------------------------------------ Bildschirm anlassen

export let lock = null;

export async function wakeLock(on) {
  try {
    if (on && "wakeLock" in navigator && !lock) {
      lock = await navigator.wakeLock.request("screen");
      lock.addEventListener("release", () => (lock = null));
    } else if (!on && lock) {
      await lock.release();
      lock = null;
    }
  } catch {
    lock = null;
  }
}

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && S.active) wakeLock(true);
  if (document.visibilityState === "hidden") {
    // App in den Hintergrund: offene Körperwerte sichern (1.40.0)
    if (S.view === "body-entry") bodyLeave();
    saveNow();
  }
});
