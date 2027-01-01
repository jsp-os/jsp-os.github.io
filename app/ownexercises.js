/**
 * „Gerät oder Übung?“ (1.410.0, Wunsch 01.01.2027): eigene Maschinen, die in Wahrheit Übungen sind, einer echten
 * Maschine zuordnen oder zu freien Übungen machen. Regeln gemeinsam mit dem PC (`src/domain/ownExercises.ts`);
 * gespeichert wird erst mit „Zuordnung speichern“.
 */
import * as D from "./pcdomain.js";
import * as C from "./core.js";
import * as G from "./gymsdata.js";
import * as TR from "./trainingdata.js";
import * as store from "./store.js";
import { esc, refreshCatalog, S, saveNow, toast } from "./appbase.js";
import { usageByExercise } from "./trainingdb.js";

const O = () => D.ownExercises;
const uuid = () => C.uuidv7();
// Von newmachine.js gesetzt (kein Import: navshell.js hängt selbst an den Aktionen)
let rerenderKeepScroll = () => {};
export function initOwnExercises(ctx) {
  rerenderKeepScroll = () => ctx.rerender();
}
const real = () => D.newMachine.parseDismissed(JSON.stringify(S.prefs.machineRealDevices ?? []));

/** Eingaben bis zum Speichern; `all` = auch schon Beantwortetes zeigen */
let st = { answers: {}, query: {}, all: false };

function sessionsIndex() {
  const { usage } = usageByExercise();
  const map = new Map();
  for (const e of [...S.catalog.exercises, ...(S.localExercises ?? [])]) if (e.machine_id) map.set(e.machine_id, (map.get(e.machine_id) ?? 0) + (usage.get(e.id) ?? 0));
  return (id) => map.get(id) ?? 0;
}

let last = { machines: [], questions: [], used: () => 0 };
const answer = (q) => (st.answers[q.machine.id] ??= { kind: q.suggestion, target: "" });

function targetHtml(q) {
  const id = q.machine.id;
  const a = answer(q);
  const list = O().deviceOptions(last.machines, st.query[id] ?? "", last.used, last.questions.map((x) => x.machine.id));
  const chosen = last.machines.find((m) => m.id === a.target);
  const shown = chosen && !list.includes(chosen) ? [chosen, ...list] : list;
  return `<option value="">${shown.length ? "Bitte wählen …" : "Keine Maschine gefunden"}</option>${shown.map((m) => `<option value="${esc(m.id)}"${m.id === a.target ? " selected" : ""}>${esc(`${m.manufacturer} · ${m.displayName}`)}</option>`).join("")}`;
}

function itemHtml(q) {
  const id = esc(q.machine.id);
  const a = answer(q);
  return `<fieldset class="own-ex__item"><legend><b>${esc(q.machine.displayName)}</b></legend>
    <span class="muted small">${esc(O().sessionsText(q.sessions))}${q.gear ? ` · Gerät: ${esc(q.gear)}` : ""}</span>
    <div class="own-ex__kinds">${q.kinds.map((k) => `<button type="button" class="chip${a.kind === k ? " on" : ""}" data-act="ow-kind" data-arg="${id}|${k}" aria-pressed="${a.kind === k}">${esc(O().OWN_KIND_LABELS[k])}</button>`).join("")}</div>
    ${
      a.kind === "at"
        ? `<div class="field"><label for="ow-q-${id}">Maschine suchen</label><input id="ow-q-${id}" type="search" data-ow-query="${id}" value="${esc(st.query[q.machine.id] ?? "")}" placeholder="Hersteller oder Name" autocomplete="off"></div>
    <div class="field"><label for="ow-t-${id}">Findet statt an</label><select id="ow-t-${id}" data-ow-target="${id}">${targetHtml(q)}</select></div>`
        : ""
    }</fieldset>`;
}

function footHtml() {
  const plan = O().releasePlan(last.questions, st.answers);
  const ready = plan.items.length + plan.real.filter((id) => !real().includes(id)).length;
  return `<button type="button" class="btn primary" data-act="ow-save"${ready ? "" : " disabled"}>Zuordnung speichern</button>${plan.open ? `<span class="muted small">${plan.open} noch offen – bleiben unverändert</span>` : ""}`;
}

/** Teil der Karte „Eigene Maschinen“ */
export function ownExercisesHtml(machines) {
  const used = sessionsIndex();
  const questions = O().ownQuestions(machines, used, real(), st.all);
  last = { machines, questions, used };
  if (!questions.length) return `<button type="button" class="linkbtn" data-act="ow-all">Gerät oder Übung? Zuordnung prüfen</button>`;
  return `<div class="own-ex"><h4>Gerät oder Übung?</h4><p class="muted small">Diese Einträge stehen als Maschine in der Datenbank, sind aber vermutlich Übungen. Name, Verlauf und Bestwerte bleiben.</p>${questions.map(itemHtml).join("")}<div id="ow-foot" class="row-actions">${footHtml()}</div></div>`;
}

const foot = () => {
  const el = document.getElementById("ow-foot");
  if (el) el.innerHTML = footHtml();
};

document.addEventListener("input", (ev) => {
  const id = ev.target.dataset?.owQuery;
  if (!id) return;
  st.query[id] = ev.target.value;
  const q = last.questions.find((x) => x.machine.id === id);
  const sel = document.getElementById(`ow-t-${id}`);
  if (q && sel) sel.innerHTML = targetHtml(q);
});

document.addEventListener("change", (ev) => {
  const id = ev.target.dataset?.owTarget;
  if (!id) return;
  const target = ev.target.value;
  st.answers[id] = { kind: "at", target };
  // Die erste gewählte Maschine gilt auch für die übrigen offenen Übungen am selben Gerät
  const gear = last.questions.find((q) => q.machine.id === id)?.gear;
  for (const q of last.questions) {
    const a = answer(q);
    if (!gear || q.gear !== gear || a.kind !== "at" || a.target) continue;
    a.target = target;
    const sel = document.getElementById(`ow-t-${q.machine.id}`);
    if (sel) sel.innerHTML = targetHtml(q);
  }
  foot();
});

async function save() {
  const plan = O().releasePlan(last.questions, st.answers);
  try {
    const r = TR.releaseMachines(S.catalogRaw, S.train, S.localExercises, plan.items, { uuid });
    S.localExercises = r.exercises;
    for (const { machineId } of plan.items) {
      for (const g of G.gymList(S.catalog, S.gyms)) if (G.gymEntries(S.catalog, S.gyms, g.id).some((e) => e.machine_id === machineId)) G.removeMachine(S.catalog, S.gyms, g.id, machineId);
      for (const w of [S.active, ...S.workouts.filter((x) => !x.exported)]) for (const we of w?.exercises ?? []) if (we.machineId === machineId) we.machineId = null;
    }
    const ids = new Set(last.questions.map((q) => q.machine.id));
    S.prefs.machineRealDevices = [...real().filter((id) => !ids.has(id)), ...plan.real];
    await store.set("train", S.train);
    await store.set("gyms", S.gyms);
    await saveNow();
    st = { answers: {}, query: {}, all: false };
    refreshCatalog();
    toast(O().describeRelease(r.count, plan.real.length));
  } catch (e) {
    toast(e.message, true);
  }
  rerenderKeepScroll();
}

export const ownExerciseActions = {
  "ow-show": () => {
    S.trainMachineFilter = { own: true };
    S.trainMachineUsed = false;
    rerenderKeepScroll();
  },
  "ow-all": () => {
    st.all = true;
    rerenderKeepScroll();
  },
  "ow-kind": (el) => {
    const [id, kind] = el.dataset.arg.split("|");
    st.answers[id] = { kind, target: st.answers[id]?.target ?? "" };
    rerenderKeepScroll();
  },
  "ow-save": () => void save(),
};
