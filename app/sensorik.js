// Sensorik (1.334.0, wie PC 1.0.396, Entwurf A; Wünsche des Nutzers 16.12.2026 13:04–14:44):
// Bewegungssensor und Kamera als eine Einstellungsebene. Je Übung im Reiter „Sensorik“ (Symbol nach
// der Vorlage des Nutzers): oben der Bewegungssensor mit Messort, Schieberegler für die
// Empfindlichkeit und Live-Test, ein Trennstrich, darunter die Kamera (an/aus, Hochkant oder
// Querformat, Live-Vorschau). Vorgaben unter Settings → App → Sensorik. Gespeichert nur auf diesem
// Handy in `S.prefs.sensorik` (Regeln in `pcdomain.js` → `sensorik`).

import * as PDOM from "./pcdomain.js";
import { esc, S, saveSoon, toast } from "./appbase.js";
import { diagActions, diagChange, diagSectionHtml } from "./sensordiag.js";

/** Symbol „Sensorik“: abgerundetes Quadrat mit zwei Lücken, Linse aus drei Ringen (Vorlage des Nutzers). */
export const SENSORIK_ICON =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.75 10.8v7.45a2 2 0 0 0 2 2h12.5a2 2 0 0 0 2-2V16.8M20.25 13.3V5.75a2 2 0 0 0-2-2H5.75a2 2 0 0 0-2 2V7.6"/><circle cx="12" cy="12" r="5.2"/><circle cx="12" cy="12" r="2.6"/><circle cx="12" cy="12" r="0.6"/></svg>';

const K = () => PDOM.sensorik;
const store = () => K().parseSensorik(S.prefs.sensorik ?? null);
const saveStore = (s) => {
  S.prefs.sensorik = s;
  saveSoon();
};

/** Einstellungen einer Übung (eigene Werte, sonst Vorgaben). */
export const sensorikOf = (exerciseId) => K().resolveSensorik(store(), exerciseId);

/** Empfindlichkeit für den Zähler einer Übung. */
export const sensitivityOf = (exerciseId) => sensorikOf(exerciseId).sensitivity;

/** Kamera bei dieser Übung eingeschaltet? */
export const cameraOn = (exerciseId) => sensorikOf(exerciseId).camera;

// ------------------------------------------------------------------ Schieberegler

function sliderHtml(id, level, attrs) {
  const R = PDOM.repSensor;
  return `<div class="snk-sens">
      <label for="${id}" class="snk-sens__label">Empfindlichkeit <b id="${id}-t">${esc(R.sensitivityLabel(level))}</b></label>
      <input id="${id}" type="range" min="1" max="5" step="1" value="${level}" ${attrs} aria-valuetext="${esc(R.sensitivityLabel(level))}">
      <div class="snk-sens__scale" aria-hidden="true"><span>Grob</span><span>Normal</span><span>Fein</span></div>
    </div>`;
}

// ------------------------------------------------------------------ Live-Test des Sensors

let probe = null;

/** Live-Test läuft (für dieses Feld)? */
export const probeOn = (key) => probe !== null && probe.key === key;

function probeHtml(key, mount, level) {
  const on = probeOn(key);
  return `<div class="snk-live${on ? " on" : ""}" id="snk-live-${key}">
      <button type="button" class="btn sm${on ? " primary" : ""}" data-act="snk-probe" data-arg="${key}" data-mount="${mount}" data-level="${level}">${on ? "Live-Test beenden" : "Live testen"}</button>
      <span class="snk-live__out" aria-live="polite"><b id="snk-live-n-${key}">${on ? probe.state.reps : "–"}</b> Wdh. · <span id="snk-live-m-${key}" class="snk-live__move${on && probe.state.phase !== "hold" ? " on" : ""}">${on ? (probe.state.phase === "hold" ? "Ruhe" : "Bewegung") : "aus"}</span></span>
    </div>`;
}

function stopProbe() {
  if (!probe) return;
  window.removeEventListener("devicemotion", probe.handler);
  probe = null;
}

function startProbe(key, mount, level) {
  stopProbe();
  if (typeof window === "undefined" || !("DeviceMotionEvent" in window)) {
    toast("Dieses Gerät hat keinen Bewegungssensor.", true);
    return;
  }
  const ask = typeof DeviceMotionEvent.requestPermission === "function" ? DeviceMotionEvent.requestPermission() : Promise.resolve("granted");
  void ask
    .then((answer) => {
      if (answer !== "granted") {
        toast("Ohne Zugriff auf „Bewegung und Ausrichtung“ kann die App nicht zählen.", true);
        return;
      }
      const counter = new PDOM.repSensor.RepCounter({ mount, sensitivity: level, concentric: "up" });
      const run = { key, counter, state: counter.state(), painted: 0, handler: null };
      run.handler = (e) => {
        const a = e.acceleration;
        const g = e.accelerationIncludingGravity;
        const r = e.rotationRate;
        if (!g || g.x === null) return;
        run.state = counter.push({
          t: e.timeStamp,
          ax: a?.x ?? 0,
          ay: a?.y ?? 0,
          az: a?.z ?? 0,
          gx: g.x,
          gy: g.y,
          gz: g.z,
          ...(r && r.alpha !== null ? { rx: r.alpha ?? 0, ry: r.beta ?? 0, rz: r.gamma ?? 0 } : {}),
        });
        if (e.timeStamp - run.painted > 100) {
          run.painted = e.timeStamp;
          paintProbe(run);
        }
      };
      window.addEventListener("devicemotion", run.handler);
      probe = run;
      paintProbe(run, true);
    })
    .catch(() => toast("Der Zugriff auf den Bewegungssensor wurde nicht erlaubt.", true));
}

function paintProbe(run, full = false) {
  const box = document.getElementById(`snk-live-${run.key}`);
  // Feld nicht mehr da (anderer Reiter, andere Ansicht): Test beenden
  if (!box) return stopProbe();
  if (full) {
    box.classList.add("on");
    const b = box.querySelector("button");
    if (b) {
      b.textContent = "Live-Test beenden";
      b.classList.add("primary");
    }
  }
  const n = document.getElementById(`snk-live-n-${run.key}`);
  if (n) n.textContent = String(run.state.reps);
  const m = document.getElementById(`snk-live-m-${run.key}`);
  if (m) {
    m.textContent = run.state.phase === "hold" ? "Ruhe" : "Bewegung";
    m.classList.toggle("on", run.state.phase !== "hold");
  }
}

// ------------------------------------------------------------------ Kamera-Vorschau

let cam = null;

export const camPreviewOn = (key) => cam !== null && cam.key === key;

function camHtml(key, format, facing) {
  const on = camPreviewOn(key);
  // Frontkamera gespiegelt wie ein Spiegel (nur die Vorschau, die Aufnahme bleibt richtig herum)
  return `<div class="snk-cam snk-cam--${on ? format : "off"}">
      <video id="snk-video-${key}" class="snk-cam__video${facing === "user" ? " is-mirror" : ""}" playsinline muted autoplay${on ? "" : " hidden"}></video>
      ${on ? "" : `<span class="snk-cam__empty">${esc(K().cameraFacingLabel(facing))} · ${esc(K().cameraFormatLabel(format))} · Vorschau aus</span>`}
    </div>
    <button type="button" class="btn sm${on ? " primary" : ""}" data-act="snk-cam" data-arg="${key}" data-format="${format}" data-facing="${facing}">${on ? "Vorschau beenden" : "Live-Vorschau"}</button>`;
}

/** Wahl Rück- oder Frontkamera (1.337.0). */
function facingChips(value, act, extra) {
  return `<div class="snk-formats" role="radiogroup" aria-label="Kamera">${K()
    .CAMERA_FACINGS.map(
      (f) => `<button type="button" class="chip${f.key === value ? " on" : ""}" role="radio" aria-checked="${f.key === value}" data-act="${act}" ${extra} data-arg="${f.key}">${esc(f.label)}</button>`,
    )
    .join("")}</div>`;
}

export function stopCam() {
  if (!cam) return;
  for (const t of cam.stream?.getTracks?.() ?? []) t.stop();
  cam = null;
}

async function startCam(key, format, facing = "environment") {
  stopCam();
  if (!navigator.mediaDevices?.getUserMedia) {
    toast("Die Kamera ist in diesem Browser nicht verfügbar.", true);
    return;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: K().videoConstraints(format, facing) });
    cam = { key, format, facing, stream };
  } catch (err) {
    toast(err?.name === "NotAllowedError" ? "Der Zugriff auf die Kamera wurde nicht erlaubt." : "Die Kamera lässt sich nicht starten.", true);
    cam = null;
  }
}

/**
 * Nach jedem Zeichnen: laufende Kamera an das neue Video-Element hängen, Live-Test und Kamera
 * beenden, wenn ihr Feld nicht mehr angezeigt wird.
 */
export function afterRenderSensorik() {
  if (cam) {
    const v = document.getElementById(`snk-video-${cam.key}`);
    if (!v) stopCam();
    else if (v.srcObject !== cam.stream) {
      v.classList.toggle("is-mirror", cam.facing === "user");
      v.srcObject = cam.stream;
      v.hidden = false;
      void v.play?.().catch(() => {});
    }
  }
  if (probe && !document.getElementById(`snk-live-${probe.key}`)) stopProbe();
  else if (probe) paintProbe(probe, true);
}

// ------------------------------------------------------------------ Reiter „Sensorik“ der Übung

/**
 * Inhalt des Reiters: Bewegungssensor (Messort, Empfindlichkeit, Live-Test) – Trennstrich – Kamera.
 * `mount` aus `mountInfo`, `mountHtml` die Messort-Wahl (bleibt in workoutview.js).
 */
export function exercisePanelHtml(we, mount, mountHtml, sensorEnabled, afterHtml = "") {
  const r = sensorikOf(we.exerciseId);
  const key = `we-${we.id}`;
  const sensor = sensorEnabled
    ? `${mountHtml}
      ${sliderHtml(`snk-sens-${we.id}`, r.sensitivity, `data-snk="sens" data-ex="${esc(we.exerciseId)}"`)}
      <p class="muted small snk-note">${r.own.sensitivity ? "Gilt für diese Übung." : "Vorgabe aus Settings → Sensorik – verschieben, dann gilt der Wert für diese Übung."} Feiner zählt auch sehr kleine Bewegungen, kann aber eher eine zu viel zählen.</p>
      ${probeHtml(key, mount.mount, r.sensitivity)}
      ${afterHtml}`
    : `<p class="muted small">Der Bewegungssensor ist auf diesem Handy aus.</p><button type="button" class="btn sm" data-act="snk-sensor-on">Bewegungssensor einschalten</button>`;
  return `<h4 class="ex-tabpanel__title snk-title">${SENSORIK_ICON}<span>Sensorik</span></h4>
    <section class="snk-sec" aria-label="Bewegungssensor">
      <h5 class="snk-head">≋ Bewegungssensor</h5>
      ${sensor}
    </section>
    <hr class="snk-divider">
    <section class="snk-sec" aria-label="Kamera">
      <h5 class="snk-head">Kamera</h5>
      <div class="snk-row">
        <button type="button" class="chip${r.camera ? " on" : ""}" aria-pressed="${r.camera}" data-act="snk-camera" data-ex="${esc(we.exerciseId)}">${r.camera ? "Kamera an" : "Kamera aus"}</button>
        <div class="snk-formats" role="radiogroup" aria-label="Format der Kamera">${K()
          .CAMERA_FORMATS.map(
            (f) => `<button type="button" class="chip${f.key === r.format ? " on" : ""}" role="radio" aria-checked="${f.key === r.format}" data-act="snk-format" data-ex="${esc(we.exerciseId)}" data-key="${key}" data-arg="${f.key}">${esc(f.label)}</button>`,
          )
          .join("")}</div>
      </div>
      ${facingChips(r.facing, "snk-facing", `data-ex="${esc(we.exerciseId)}" data-key="${key}"`)}
      <p class="muted small snk-note">${r.camera ? "Kamera für diese Übung eingeschaltet." : "Kamera für diese Übung ausgeschaltet."} ${r.own.camera || r.own.format || r.own.facing ? "Gilt für diese Übung." : "Vorgabe aus Settings → Sensorik."}</p>
      ${camHtml(key, r.format, r.facing)}
    </section>`;
}

// ------------------------------------------------------------------ Settings → Sensorik (Vorgaben)

export function sensorikSettingsCard() {
  const d = store().defaults;
  return `<section class="card" id="set-sensorik">
    <h3>Sensorik <span class="snk-ico">${SENSORIK_ICON}</span></h3>
    <p class="muted small">Vorgaben für alle Übungen. In der Übung (Reiter „Sensorik“) lässt sich jeder Wert eigens einstellen.</p>
    <section class="snk-sec" aria-label="Bewegungssensor">
      <h5 class="snk-head">≋ Bewegungssensor</h5>
      <label class="toggle"><input type="checkbox" data-snk-def="sensorOn" ${S.prefs.sensorOn ? "checked" : ""}> Bewegungssensor im Training</label>
      ${sliderHtml("snk-def-sens", d.sensitivity, 'data-snk-def="sensitivity"')}
      ${probeHtml("def", "body", d.sensitivity)}
    </section>
    <hr class="snk-divider">
    ${diagSectionHtml()}
    <hr class="snk-divider">
    <section class="snk-sec" aria-label="Kamera">
      <h5 class="snk-head">Kamera</h5>
      <label class="toggle"><input type="checkbox" data-snk-def="camera" ${d.camera ? "checked" : ""}> Kamera bei Kraftübungen vorschlagen</label>
      <div class="snk-formats" role="radiogroup" aria-label="Format der Kamera">${K()
        .CAMERA_FORMATS.map(
          (f) => `<button type="button" class="chip${f.key === d.format ? " on" : ""}" role="radio" aria-checked="${f.key === d.format}" data-act="snk-def-format" data-key="def" data-arg="${f.key}">${esc(f.label)}</button>`,
        )
        .join("")}</div>
      <p class="snk-sub">Front- oder Rückkamera</p>
      ${facingChips(d.facing, "snk-def-facing", 'data-key="def"')}
      ${camHtml("def", d.format, d.facing)}
      <p class="snk-sub">Vorschau während der Aufnahme</p>
      <div class="snk-formats" role="radiogroup" aria-label="Vorschau während der Aufnahme">${K()
        .PREVIEW_STYLES.map(
          (f) => `<button type="button" class="chip${f.key === d.preview ? " on" : ""}" role="radio" aria-checked="${f.key === d.preview}" data-act="snk-def-preview" data-arg="${f.key}">${esc(f.label)}</button>`,
        )
        .join("")}</div>
      <p class="muted small snk-note">Kachel und Kreis zeigen das Bild klein unten rechts, Punkt nur Aufnahme und Zeit. Aufgenommen wird, solange die App offen und der Bildschirm an ist.</p>
    </section>
  </section>`;
}

// ------------------------------------------------------------------ Eingaben

/** Schieberegler: Text sofort, Speichern ohne neu zu zeichnen (Kamera und Live-Test laufen weiter). */
export function sensorikInput(el) {
  const R = PDOM.repSensor;
  if (el.dataset?.snk === "sens" || el.dataset?.snkDef === "sensitivity") {
    const level = R.sensitivityLevel(Number(el.value));
    const t = document.getElementById(`${el.id}-t`);
    if (t) t.textContent = R.sensitivityLabel(level);
    el.setAttribute("aria-valuetext", R.sensitivityLabel(level));
    return true;
  }
  return false;
}

/** Änderungen speichern; liefert true, wenn das Feld zur Sensorik gehört. `rerender` zeichnet neu. */
export function sensorikChange(el, rerender) {
  if (diagChange(el, rerender)) return true;
  const R = PDOM.repSensor;
  if (el.dataset?.snk === "sens") {
    const level = R.sensitivityLevel(Number(el.value));
    saveStore(K().withExercise(store(), el.dataset.ex, { sensitivity: level }));
    restartProbe(level);
    onSensitivity?.(el.dataset.ex);
    return true;
  }
  const def = el.dataset?.snkDef;
  if (!def) return false;
  if (def === "sensitivity") {
    const level = R.sensitivityLevel(Number(el.value));
    saveStore(K().withDefaults(store(), { sensitivity: level }));
    restartProbe(level);
  } else if (def === "camera") {
    saveStore(K().withDefaults(store(), { camera: el.checked }));
  } else if (def === "sensorOn") {
    S.prefs.sensorOn = el.checked;
    saveSoon();
    rerender();
  }
  return true;
}

function restartProbe(level) {
  if (!probe) return;
  const { key } = probe;
  const btn = document.querySelector(`#snk-live-${key} button`);
  const mount = btn?.dataset.mount ?? "body";
  if (btn) btn.dataset.level = String(level);
  startProbe(key, mount, level);
}

/** Wird aufgerufen, wenn sich die Empfindlichkeit einer Übung ändert (laufende Messung neu starten). */
let onSensitivity = null;
export const setOnSensitivity = (fn) => {
  onSensitivity = fn;
};

/** Knöpfe des Reiters und der Settings-Karte. */
export const sensorikActions = (rerender) => ({
  ...diagActions(rerender),
  "snk-probe": (el) => {
    const key = el.dataset.arg;
    if (probeOn(key)) {
      stopProbe();
      rerender();
    } else startProbe(key, el.dataset.mount, Number(el.dataset.level));
  },
  "snk-cam": async (el) => {
    const key = el.dataset.arg;
    if (camPreviewOn(key)) stopCam();
    else await startCam(key, el.dataset.format, el.dataset.facing);
    rerender();
  },
  "snk-camera": (el) => {
    const ex = el.dataset.ex;
    saveStore(K().withExercise(store(), ex, { camera: !sensorikOf(ex).camera }));
    rerender();
  },
  "snk-format": async (el) => {
    const ex = el.dataset.ex;
    saveStore(K().withExercise(store(), ex, { format: el.dataset.arg }));
    await restartCamFormat(el.dataset.key, el.dataset.arg);
    rerender();
  },
  "snk-def-format": async (el) => {
    saveStore(K().withDefaults(store(), { format: el.dataset.arg }));
    await restartCamFormat(el.dataset.key, el.dataset.arg);
    rerender();
  },
  // Front- oder Rückkamera (1.337.0): läuft die Vorschau, wechselt sie sofort
  "snk-facing": async (el) => {
    saveStore(K().withExercise(store(), el.dataset.ex, { facing: el.dataset.arg }));
    await restartCamFacing(el.dataset.key, el.dataset.arg);
    rerender();
  },
  "snk-def-facing": async (el) => {
    saveStore(K().withDefaults(store(), { facing: el.dataset.arg }));
    await restartCamFacing(el.dataset.key, el.dataset.arg);
    rerender();
  },
  "snk-def-preview": (el) => {
    saveStore(K().withDefaults(store(), { preview: el.dataset.arg }));
    rerender();
  },
  "snk-sensor-on": () => {
    S.prefs.sensorOn = true;
    saveSoon();
    rerender();
  },
});

/** Läuft die Vorschau, startet sie im neuen Format neu (Hochkant ↔ Querformat). */
async function restartCamFormat(key, format) {
  if (!cam || cam.key !== key || cam.format === format) return;
  await startCam(key, format, cam.facing);
}

/** Läuft die Vorschau, startet sie mit der anderen Kamera neu. */
async function restartCamFacing(key, facing) {
  if (!cam || cam.key !== key || cam.facing === facing) return;
  await startCam(key, cam.format, facing);
}
