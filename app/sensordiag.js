// Diagnosemodus des Bewegungssensors (1.343.0, wie PC 1.0.405; Wunsch des Nutzers 17.12.2026):
// Ist er an, speichert das Handy je gemessenem Satz die echten Sensordaten (`repsensor.js` liefert sie
// beim Ende der Messung). Gespeichert wird nur auf diesem Handy im Speicher des Kontos (Schlüssel
// `sensorDiag`, höchstens 40 Sätze). Unter Settings → Sensorik lassen sie sich als Datei teilen.
// Rechnung in `pcdomain.js` → `sensorDiag`.

import * as PDOM from "./pcdomain.js";
import * as store from "./store.js";
import { MOBILE_VERSION } from "./core.js";
import { esc, S, saveSoon, toast } from "./appbase.js";
import { setDiagnosis } from "./repsensor.js";

const G = () => PDOM.sensorDiag;
const KEY = "sensorDiag";
let cache = null;

/** Liste laden; schlägt das Lesen fehl, wird nichts zwischengespeichert (nichts überschreiben). */
async function load() {
  if (cache === null) cache = G().parseDiagSets(await store.get(KEY));
  return cache;
}

async function save(list) {
  cache = list;
  await store.set(KEY, list);
}

export const diagEnabled = () => !!S.prefs.sensorDiag;

// Beim Ende jeder Messung mit Diagnose: Satz speichern
setDiagnosis(diagEnabled, (d) => {
  const samples = d.samples;
  const set = {
    id: `${d.setId}-${Date.now()}`,
    at: new Date().toISOString(),
    workoutExerciseId: d.workoutExerciseId,
    setId: d.setId,
    exerciseId: d.exerciseId ?? null,
    exerciseName: d.exerciseName ?? null,
    mount: d.mount,
    concentric: d.concentric,
    sensitivity: d.sensitivity,
    appReps: d.appReps,
    trueReps: null,
    timings: d.timings,
    hz: G().sampleRate(samples),
    samples,
  };
  void load()
    .then((list) => save(G().addDiagSet(list, set)))
    .catch(() => toast("Diagnose: Der Satz konnte nicht gespeichert werden.", true));
});

/** Im Training eingetragene Wiederholungen eines Satzes (laufendes oder abgeschlossenes Training). */
function repsOf(setId) {
  for (const w of [S.active, ...(S.workouts ?? [])]) {
    for (const we of w?.exercises ?? []) {
      const s = we.sets?.find((x) => x.id === setId);
      if (s && typeof s.reps === "number") return s.reps;
    }
  }
  return null;
}

const fmtDate = (iso) => {
  const d = new Date(iso);
  const p = (n) => String(n).padStart(2, "0");
  return `${p(d.getDate())}.${p(d.getMonth() + 1)}. ${p(d.getHours())}:${p(d.getMinutes())}`;
};
const MOUNT = { stack: "Weight Stack", pin: "Loading Pin", body: "Body" };

/** Abschnitt „Diagnose“ in Settings → Sensorik. */
export function diagSectionHtml() {
  const on = diagEnabled();
  const list = cache ?? [];
  if (cache === null)
    void load()
      .then(() => {
        const el = document.getElementById("snk-diag");
        if (el) el.outerHTML = diagSectionHtml();
      })
      .catch(() => {});
  const kb = Math.round(G().diagBytes(list) / 1024);
  return `<section class="snk-sec" id="snk-diag" aria-label="Diagnose">
    <h5 class="snk-head">Diagnose</h5>
    <label class="toggle"><input type="checkbox" data-snk-diag="on" ${on ? "checked" : ""}> Diagnosemodus: Sensordaten je Satz speichern</label>
    <p class="muted small snk-note">Speichert bei jedem gemessenen Satz die echten Sensordaten. Trag die Wiederholungen im Satz wie gewohnt ein – die Zahl kommt mit in die Datei. Mit „Als Datei teilen“ geht die Datei weiter – damit lässt sich die Zählung auf deine echten Bewegungen einstellen.</p>
    ${
      list.length
        ? `<p class="small">${list.length} ${list.length === 1 ? "Satz" : "Sätze"} gespeichert · etwa ${kb.toLocaleString("de-DE")} KB</p>
      <ul class="snk-diag-list">${list
        .slice(0, 12)
        .map((d) => {
          const entered = d.trueReps ?? repsOf(d.setId);
          return `<li><span class="snk-diag-what">${esc(d.exerciseName ?? "Übung")} · ${esc(MOUNT[d.mount] ?? d.mount)}<br><span class="muted small">${fmtDate(d.at)} · App ${d.appReps} Wdh.</span></span>
            <label class="snk-diag-true small">echt <input type="number" inputmode="numeric" min="0" max="200" data-snk-diag="reps" data-arg="${esc(d.id)}" value="${entered ?? ""}"></label></li>`;
        })
        .join("")}</ul>
      <div class="snk-diag-btns"><button class="btn primary" data-act="snk-diag-share">Als Datei teilen</button><button class="btn" data-act="snk-diag-clear">Alle löschen</button></div>`
        : `<p class="muted small">${on ? "Noch keine Sätze gespeichert – starte im Training „≋ Sensor“." : ""}</p>`
    }
  </section>`;
}

/** Schalter und Eingaben; true, wenn das Feld zur Diagnose gehört. */
export function diagChange(el, rerender) {
  const k = el.dataset?.snkDiag;
  if (!k) return false;
  if (k === "on") {
    S.prefs.sensorDiag = el.checked;
    saveSoon();
    rerender();
  } else if (k === "reps") {
    const v = el.value === "" ? null : Number(el.value);
    void load().then((list) => save(G().setTrueReps(list, el.dataset.arg, v)));
  }
  return true;
}

let clearArmed = 0;
export const diagActions = (rerender) => ({
  "snk-diag-share": async () => {
    const list = await load();
    if (!list.length) return toast("Noch keine Sätze gespeichert.", true);
    const { name, json } = G().diagExport(list, new Date(), MOBILE_VERSION, repsOf);
    const file = new File([json], name, { type: "application/json" });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: name });
        return;
      } catch (e) {
        if (e.name === "AbortError") return;
      }
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(file);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30_000);
  },
  "snk-diag-clear": async (el) => {
    if (Date.now() - clearArmed > 4000) {
      clearArmed = Date.now();
      el.textContent = "Wirklich alle löschen?";
      return;
    }
    clearArmed = 0;
    await save([]);
    toast("Diagnosedaten gelöscht.");
    rerender();
  },
});
