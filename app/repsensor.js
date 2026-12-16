// Bewegungssensor im Training (1.319.0, wie PC 1.0.381, Vorschlag A „Sensor-Knopf am Satz“).
// Zählt Wiederholungen und misst das Tempo über `devicemotion`; die Rechnung steht in
// `pcdomain.js` (`repSensor`, aus src/domain/repSensor.ts). Gemessen wird nur, solange die App
// offen und der Bildschirm an ist.

import * as PDOM from "./pcdomain.js";
import { wakeLock } from "./resttimer.js";
import { exById, machineById, S } from "./appbase.js";

/** Messort des Handys je Übung (1.322.0, wie PC 1.0.384): gemerkt in `S.prefs.sensorMount`. */
export function mountInfo(exerciseId) {
  const R = PDOM.repSensor;
  const ex = exById().get(exerciseId);
  const m = ex?.machine_id ? machineById().get(ex.machine_id) : null;
  const saved = S.prefs.sensorMount?.[exerciseId];
  const mount = R.isSensorMount(saved) ? saved : R.defaultMount(m ? { category: m.category, machineType: m.machine_type } : null);
  const concentric = mount === "body" ? R.concentricDirOf(ex?.name) : "up";
  return { mount, saved: R.isSensorMount(saved), concentric, label: R.SENSOR_MOUNTS.find((x) => x.key === mount)?.label ?? "" };
}

let live = null;

/** Läuft gerade eine Messung für diesen Satz? */
export const sensorOn = (setId) => live !== null && live.setId === setId;

/** Stand der laufenden Messung (oder null). */
export const sensorState = () => (live ? live.state : null);

/** Sensor im Browser vorhanden? */
export const sensorAvailable = () => typeof window !== "undefined" && "DeviceMotionEvent" in window;

/**
 * Messung starten. Muss direkt aus dem Tippen heraus aufgerufen werden: das iPhone fragt
 * dann einmal nach „Bewegung und Ausrichtung“.
 * @returns Promise<string|null> Fehlertext oder null
 */
export function startSensor(weId, setId, onStart, { ask: askUser = true, mount = "body", concentric = "up", sensitivity = 3 } = {}) {
  stopSensor();
  if (!sensorAvailable()) return Promise.resolve("Dieses Gerät hat keinen Bewegungssensor.");
  // Nach dem ersten Start (Erlaubnis erteilt) startet die App den nächsten Satz selbst – ohne
  // erneute Frage, die das iPhone nur direkt nach einem Tippen zulässt.
  const ask =
    askUser && typeof DeviceMotionEvent.requestPermission === "function" ? DeviceMotionEvent.requestPermission() : Promise.resolve("granted");
  return ask
    .then((answer) => {
      if (answer !== "granted") return "Ohne Zugriff auf „Bewegung und Ausrichtung“ kann die App nicht zählen. Das iPhone merkt sich die Antwort, bis die App ganz geschlossen wird: App schließen (aus der App-Übersicht wegwischen), wieder öffnen, auf „≋ Sensor“ tippen und „Erlauben“ wählen.";
      const counter = new PDOM.repSensor.RepCounter({ mount, concentric, sensitivity });
      const run = { weId, setId, counter, state: counter.state(), samples: 0, painted: 0, handler: null, check: 0 };
      run.handler = (e) => {
        const a = e.acceleration;
        const g = e.accelerationIncludingGravity;
        const r = e.rotationRate;
        if (!g || g.x === null) return;
        run.samples += 1;
        run.state = counter.push({
          t: e.timeStamp,
          ax: a?.x ?? 0,
          ay: a?.y ?? 0,
          az: a?.z ?? 0,
          gx: g.x,
          gy: g.y,
          gz: g.z,
          // Drehrate (°/s) für die Ruhe-Erkennung im Halten (1.320.0)
          ...(r && r.alpha !== null ? { rx: r.alpha ?? 0, ry: r.beta ?? 0, rz: r.gamma ?? 0 } : {}),
        });
        if (e.timeStamp - run.painted > 100) {
          run.painted = e.timeStamp;
          paint(run.state);
        }
      };
      window.addEventListener("devicemotion", run.handler);
      live = run;
      // „Schütteln zum Widerrufen“ (iPhone, Meldung des Nutzers 16.12.2026): Stößt das Handy am
      // Weight Stack, fragt iOS „Eingeben widerrufen“, solange ein Eingabefeld aktiv ist – das Fenster
      // blockiert die Zählung. Darum während der Messung kein Feld aktiv lassen (1.325.0).
      releaseFocus();
      void wakeLock(true);
      onStart?.();
      return new Promise((resolve) => {
        run.check = window.setTimeout(() => {
          if (live === run && run.samples === 0) {
            stopSensor();
            resolve("Vom Bewegungssensor kommen keine Werte. Die Messung geht nur am Handy.");
          } else resolve(null);
        }, 1500);
      });
    })
    .catch(() => "Der Zugriff auf den Bewegungssensor wurde nicht erlaubt.");
}

/** Aktives Eingabefeld verlassen (Tastatur zu, nichts mehr zum Widerrufen). */
export function releaseFocus() {
  const el = typeof document !== "undefined" ? document.activeElement : null;
  if (el && el !== document.body && typeof el.blur === "function") el.blur();
}

/** Messung beenden; liefert den letzten Stand. */
export function stopSensor() {
  if (!live) return null;
  window.removeEventListener("devicemotion", live.handler);
  window.clearTimeout(live.check);
  const st = live.counter.finish();
  live = null;
  return st;
}

/** Live-Anzeige ohne neu zu zeichnen (Zähler, Bewegung/Ruhe, Balken). */
function paint(st) {
  const n = document.getElementById("sens-n");
  if (n) n.textContent = String(st.reps);
  const sub = document.getElementById("sens-sub");
  if (sub) sub.textContent = sensorSubText(st);
  const mv = document.getElementById("sens-move");
  if (mv) {
    mv.classList.toggle("on", st.phase !== "hold");
    mv.textContent = moveText(st);
  }
  const bars = document.getElementById("sens-bars");
  if (bars && bars.childElementCount !== st.timings.length) bars.innerHTML = barsHtml(st.timings);
  const reps = live ? document.getElementById(`r-${live.weId}-${live.setId}`) : null;
  if (reps && st.reps > 0) reps.value = String(st.reps);
}

/** Live nur „Bewegung“ oder „Ruhe“: ab, halten, hoch wertet die App nach jeder Wiederholung aus. */
export const moveText = (st) => (st.phase === "hold" ? "Ruhe" : "Bewegung");

/** Zeile unter dem Zähler. */
export function sensorSubText(st) {
  const last = st.timings[st.timings.length - 1];
  const f = (v) => String(v).replace(".", ",");
  return last
    ? `Wiederholungen · letzte: exzentrisch ${f(last.downS)} s · halten ${f(last.holdS)} s · konzentrisch ${f(last.upS)} s`
    : "Wiederholungen · Bewegung starten";
}

/** Ein Balken je Wiederholung; gelb, wenn sie deutlich länger dauert als die erste. */
export function barsHtml(timings) {
  if (!timings.length) return "";
  const dur = timings.map((t) => t.downS + t.holdS + t.upS);
  const max = Math.max(...dur, 0.1);
  return dur.map((d) => `<span class="${d > dur[0] * 1.15 ? "slow" : ""}" style="height:${Math.max(12, Math.round((d / max) * 100))}%"></span>`).join("");
}
