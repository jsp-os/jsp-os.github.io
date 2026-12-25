// Jumyō Stark Prinzip Mobil – Training → Stage → Posing (1.382.0, wie PC 1.0.478 `PosingTab.tsx` und
// `PosingRun.tsx`; Wahl des Nutzers 25.12.2026: Entwürfe A „Bühne“ + B „Durchgang“). Große Figur mit
// Nummern zu den Schritten, Kampfrichter-Blick, eigenes Check-In-Foto daneben oder darunter, geführter
// Durchgang mit Ansage und Haltezeit, Woche. Inhalte aus pcdomain.js (`posing`, `poseBody`, `posingRun`).
// Verlauf in der abgeglichenen Einstellung `ui.posing_phone` (der PC schreibt `ui.posing`).

import * as D from "./pcdomain.js";
import * as PS from "./pcsettings.js";
import * as TR from "./trainingdata.js";
import { X, buildDb, nowTime, today } from "./diary.js";
import { tone, unlockAudio, wakeLock } from "./resttimer.js";

const esc = (v) => X.esc(v);
const P = () => D.posing;
const B = () => D.poseBody;
const R = () => D.posingRun;
const SEX_KEY = "lifespan.posing.sex";
const CLASS_KEY = "lifespan.posing.klasse";
const RUN_KEY = "lifespan.posing.durchgang";

const lsGet = (k) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const lsSet = (k, v) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* ohne Speicher gilt die Wahl nur bis zum Neuladen */
  }
};

const sexNow = () => ((X.S.posingSex ?? lsGet(SEX_KEY)) === "f" ? "f" : "m");
function classNow() {
  const list = P().classesOf(sexNow());
  const id = X.S.posingClass ?? lsGet(CLASS_KEY);
  return list.find((c) => c.id === id) ?? list[0];
}
function poseNow() {
  const poses = P().posesOf(classNow());
  return poses.find((p) => p.id === X.S.posingOpen) ?? poses[0];
}
/** „Front Pose (Men’s Physique)“ → „Front Pose“ */
const shortName = (p) => p.name.replace(/\s*\(.*\)$/, "");
const figure = (pose, opt = {}) => B().poseBodySvg(pose, sexNow(), opt);

// ------------------------------------------------------------------ Verlauf (abgeglichen)

/** Eigener Stand (nur das Handy schreibt ihn) und die Summe mit dem PC */
function logs() {
  const get = (k) => buildDb().settings.get(k) ?? null;
  const own = R().parsePosingLog(get(R().POSING_KEY_PHONE));
  // Haken aus der Zeit vor 1.382.0 zählen sofort; gespeichert werden sie mit der nächsten Änderung
  const adopted = R().adoptLearned(own, lsGet(P().LEARNED_KEY)) ?? own;
  return { own: adopted, all: R().mergePosingLogs(adopted, R().parsePosingLog(get(R().POSING_KEY_PC))) };
}
async function update(change) {
  const S = X.S;
  const key = R().POSING_KEY_PHONE;
  const next = R().serializePosingLog(change(logs().own));
  S.pcsettings = PS.normSync(S.pcsettings);
  if (PS.setSetting(S.pcsettings, key, next, buildDb().settings.get(key) ?? null)) await X.store.set("pcsettings", S.pcsettings);
}

function prefs() {
  const base = { hold: 20, rounds: 2, mixed: false, voice: true };
  try {
    const o = JSON.parse(lsGet(RUN_KEY) ?? "{}");
    return {
      hold: P().HOLD_SECONDS.includes(o.hold) ? o.hold : base.hold,
      rounds: R().RUN_ROUNDS.includes(o.rounds) ? o.rounds : base.rounds,
      mixed: o.mixed === true,
      voice: o.voice !== false,
    };
  } catch {
    return base;
  }
}
const setPrefs = (change) => lsSet(RUN_KEY, JSON.stringify({ ...prefs(), ...change }));

const seg = (label, act, value, options) =>
  `<div class="segmented" role="group" aria-label="${esc(label)}">${options
    .map(([v, l]) => `<button type="button" data-act="${act}" data-arg="${esc(v)}" class="${value === v ? "is-active" : ""}" aria-pressed="${value === v}">${esc(l)}</button>`)
    .join("")}</div>`;

// ------------------------------------------------------------------ Durchgang

/** läuft außerhalb des Neuzeichnens: { run, base, since, paused, held, index, id, classId, count } */
let live = null;
const elapsed = () => live.base + (live.paused ? 0 : (Date.now() - live.since) / 1000);

function say(text, lang) {
  try {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang;
    speechSynthesis.speak(u);
  } catch {
    /* ohne Stimme bleiben Ton und Anzeige */
  }
}
const hush = () => {
  try {
    speechSynthesis.cancel();
  } catch {
    /* keine Stimme */
  }
};

/** Ansage und Ton beim Wechsel der Phase */
function announce(v) {
  hush();
  const voice = prefs().voice;
  if (v.phase.kind === "hold") {
    tone(880, 0.5);
    navigator.vibrate?.(200);
    if (voice) say("Halten", "de-DE");
  } else {
    tone(440, 0.2);
    if (voice) say(shortName(P().poseById(v.phase.poseId)).replace("&", "and"), "en-US");
  }
}

function endRun() {
  if (!live) return;
  const l = live;
  live = null;
  clearInterval(l.id);
  hush();
  void wakeLock(false);
  const holds = [...l.held]
    .sort((a, b) => a[0] - b[0])
    .map(([i, s]) => ({ poseId: l.run[i].poseId, seconds: Math.round(s) }))
    .filter((h) => h.seconds >= R().MIN_HOLD);
  const id = X.uuid();
  X.S.posingResult = { id, holds };
  if (holds.length) void update((o) => R().withSession(o, { id, date: today(), time: nowTime(), classId: l.classId, holds })).then(() => X.rerender());
  else X.rerender();
}

function tick() {
  if (!live || live.paused) return;
  const t = elapsed();
  const v = R().runView(live.run, t);
  if (v.phase.kind === "hold") live.held.set(v.index, Math.max(live.held.get(v.index) ?? 0, Math.min(v.phase.seconds, t - v.phase.from)));
  const prev = live.run[v.index - 1];
  // letzte Bruchteile der vorigen Pose; nach einer Unterbrechung (Bildschirm aus) zählt sie nicht als voll
  if (prev?.kind === "hold" && live.held.has(v.index - 1) && t - v.phase.from < 1) live.held.set(v.index - 1, Math.max(live.held.get(v.index - 1), prev.seconds));
  if (v.done) return endRun();
  const box = document.getElementById("ps-run");
  // Bereich verlassen: Gehaltenes sichern
  if (!box) return endRun();
  if (v.index !== live.index) {
    live.index = v.index;
    live.count = 0;
    announce(v);
    return X.rerender();
  }
  const count = v.phase.kind === "hold" && v.left <= 3 ? v.left : 0;
  if (count && count !== live.count) tone(560, 0.12);
  live.count = count;
  paint(box, v, t);
}

function paint(box, v, t) {
  const set = (id, text) => {
    const el = box.querySelector(id);
    if (el && el.textContent !== text) el.textContent = text;
  };
  const held = v.phase.kind === "hold" ? t - v.phase.from : 0;
  set("[data-r=left]", `${v.left} s`);
  set("[data-r=total]", `noch ${R().runTime(v.total)}`);
  set("[data-r=cue]", R().cueAt(P().poseById(v.phase.poseId), held));
  const bar = box.querySelector("[data-r=bar]");
  if (bar) bar.style.width = `${v.phase.kind === "hold" ? Math.min(100, (held / v.phase.seconds) * 100) : 0}%`;
}

function jump(t) {
  live.base = t;
  live.since = Date.now();
  const v = R().runView(live.run, t);
  if (v.done) return endRun();
  if (v.index !== live.index) announce(v);
  live.index = v.index;
  live.count = 0;
  X.rerender();
}

function runHtml() {
  const t = elapsed();
  const v = R().runView(live.run, t);
  const pose = P().poseById(v.phase.poseId);
  const kind = v.phase.kind;
  const held = kind === "hold" ? t - v.phase.from : 0;
  const rounds = live.run[live.run.length - 1].round;
  const items = live.run
    .map((p, i) => ({ p, i }))
    .filter((x) => x.p.kind === "hold" && x.p.round === v.phase.round)
    .map(({ p, i }) => {
      const now = i === v.index || i === v.index + 1;
      const s = Math.round(live.held.get(i) ?? 0);
      const x = P().poseById(p.poseId);
      const text = i < v.index ? (s >= R().MIN_HOLD ? `${s} s gehalten` : "übersprungen") : now ? "jetzt" : `${p.seconds} s`;
      return `<li class="${now ? "is-now" : ""}">${figure(x)}<span><strong>${esc(shortName(x))}</strong><span class="muted small">${text}</span></span></li>`;
    })
    .join("");
  const voice = prefs().voice;
  return `<section class="card posing-run" id="ps-run">
    <div class="posing-run__head"><strong>Durchgang · Runde ${v.phase.round} von ${rounds}</strong><span class="muted small" data-r="total">noch ${R().runTime(v.total)}</span></div>
    <div class="posing-run__now is-${kind} ${live.paused ? "is-paused" : ""}">
      <div class="posing-run__figure">${figure(pose)}</div>
      <div class="posing-run__text">
        <span class="posing-run__state" aria-live="polite">${live.paused ? "Pause" : kind === "hold" ? "Jetzt halten" : kind === "ready" ? "Gleich geht es los" : "Wechseln"}</span>
        <span class="posing-run__name">${esc(shortName(pose))}</span>
        <span class="posing-run__time" data-r="left">${v.left} s</span>
        <span class="posing-run__bar" aria-hidden="true"><span data-r="bar" style="width:${kind === "hold" ? Math.min(100, (held / v.phase.seconds) * 100) : 0}%"></span></span>
        <span class="posing-run__cue" data-r="cue">${esc(R().cueAt(pose, held))}</span>
      </div>
    </div>
    <div class="posing-run__actions">
      <button class="btn primary" data-act="ps-pause">${live.paused ? "Weiter" : "Pause"}</button>
      <button class="btn" data-act="ps-run-end">Beenden</button>
      <button class="btn" data-act="ps-skip" data-arg="-1">‹ Zurück</button>
      <button class="btn" data-act="ps-skip" data-arg="1">Nächste ›</button>
    </div>
    <button type="button" class="chip ${voice ? "on" : ""}" data-act="ps-voice" aria-pressed="${voice}">Ansage ${voice ? "an" : "aus"}</button>
    <ol class="posing-run__list">${items}</ol>
  </section>`;
}

function resultHtml() {
  const r = X.S.posingResult;
  if (!r) return "";
  const ids = [...new Set(r.holds.map((h) => h.poseId))];
  const sum = r.holds.reduce((n, h) => n + h.seconds, 0);
  return `<div class="posing-result" role="status"><strong>${r.holds.length ? `Geschafft: ${R().runTime(sum)} gehalten` : "Keine Pose lange genug gehalten, nichts gespeichert."}</strong>
    ${ids.map((id) => `<span class="small">${esc(shortName(P().poseById(id)))}: ${r.holds.filter((h) => h.poseId === id).map((h) => `${h.seconds} s`).join(" · ")}</span>`).join("")}
    <div class="row-actions"><button class="btn sm" data-act="ps-result-ok">Fertig</button>${r.holds.length ? `<button class="btn sm" data-act="ps-result-drop">Nicht speichern</button>` : ""}</div></div>`;
}

// ------------------------------------------------------------------ Bühne

function ownPhotoHtml(pose, overlay) {
  let own = null;
  if (pose.checkin) {
    try {
      const list = D.checkin.chronological(TR.checkinsOf(X.S.catalogRaw, X.S.train).filter((c) => c.pose === pose.checkin));
      own = list[list.length - 1] ?? null;
    } catch {
      own = null;
    }
  }
  if (!own) return `<p class="muted small posing-practice__empty">Noch kein eigenes Foto in dieser Pose. Unter „Check-Ins“ die passende Kachel antippen und ein Foto aufnehmen – dann steht es hier.</p>`;
  const size = X.S.posingSize ?? 90;
  const shift = X.S.posingShift ?? 0;
  return `<figure class="posing-practice__photo"><span class="posing-practice__frame"><img src="data:${esc(own.mime)};base64,${esc(own.imageData || own.thumbData)}" alt="Eigenes Check-In-Foto">
    ${overlay ? `<span class="posing-practice__overlay" style="transform:translateY(${shift}%) scale(${size / 100})">${figure(pose)}</span>` : ""}</span>
    ${
      overlay
        ? `<span class="posing-practice__fit"><button class="btn sm" data-act="ps-fit" data-arg="size:-5" aria-label="Figur kleiner">−</button><span>Größe</span><button class="btn sm" data-act="ps-fit" data-arg="size:5" aria-label="Figur größer">+</button>
      <button class="btn sm" data-act="ps-fit" data-arg="shift:-3" aria-label="Figur höher">↑</button><span>Höhe</span><button class="btn sm" data-act="ps-fit" data-arg="shift:3" aria-label="Figur tiefer">↓</button></span>`
        : ""
    }
    <figcaption class="muted small">Dein Foto vom ${esc(D.formatDate(own.date))}</figcaption></figure>`;
}

function infoHtml(cls, pose) {
  const S = X.S;
  const part = S.posingPart ?? "steps";
  const guide = D.stageGuide.poseGuideOf(pose.id);
  const ticks = new Set(S.posingTicks ?? []);
  const label = (m) => D.muscleMapAll.MUSCLE_LABELS[m] ?? m;
  const tabs = seg("Bereich", "ps-part", part, [["steps", "Ausführung"], ["judges", "Kampfrichter"], ["more", "Mehr"]]);
  if (part === "judges")
    return `${tabs}<div class="posing-text"><h4>Worauf die Kampfrichter achten</h4><p>${esc(guide?.judges ?? cls.judged)}</p>
      ${guide ? `<h4>Aufbau</h4><p>${esc(guide.setup)}</p>` : ""}<h4>Typische Fehler</h4><ul>${pose.mistakes.map((m) => `<li>${esc(m)}</li>`).join("")}</ul></div>`;
  if (part === "more")
    return `${tabs}<div class="posing-text">${guide ? `<h4>Mobilität als Voraussetzung</h4><p>${esc(guide.mobility)}</p><h4>Für Fotos</h4><p>${esc(guide.photo)}</p>` : ""}
      <h4>Muskeln</h4><p class="posing-focus">${pose.focus.map((m) => `<span class="chip is-strong">${esc(label(m))}</span>`).join("")}${pose.support.map((m) => `<span class="chip">${esc(label(m))}</span>`).join("")}</p></div>`;
  return `${tabs}<ol class="posing-points">${pose.steps
    .map((s, i) => `<li><button type="button" class="posing-point ${ticks.has(i) ? "is-done" : ""}" data-act="ps-tick" data-arg="${i}" aria-pressed="${ticks.has(i)}"><span class="posing-point__no" aria-hidden="true">${ticks.has(i) ? "✓" : i + 1}</span><span>${esc(s)}</span></button></li>`)
    .join("")}</ol>
    <p class="posing-warn small"><strong>Häufigster Fehler:</strong> ${esc(guide?.mainMistake ?? pose.mistakes[0])}</p>`;
}

function plan() {
  const pr = prefs();
  const one = X.S.posingScope === "one";
  return R().buildRun({
    poses: one ? [poseNow()] : P().posesOf(classNow()),
    hold: pr.hold,
    rounds: pr.rounds,
    shuffle: pr.mixed && !one ? Math.random : null,
  });
}

function startHtml(count) {
  const pr = prefs();
  const scope = X.S.posingScope ?? "all";
  return `<section class="posing-start"><h4>Üben</h4>
    ${seg("Welche Posen", "ps-scope", scope, [["all", `Alle ${count} Posen`], ["one", "Nur diese"]])}
    <div class="posing-start__field"><span>Halten</span>${seg("Haltezeit", "ps-hold", pr.hold, P().HOLD_SECONDS.map((s) => [s, `${s} s`]))}</div>
    <div class="posing-start__field"><span>Runden</span>${seg("Runden", "ps-rounds", pr.rounds, R().RUN_ROUNDS.map((r) => [r, String(r)]))}</div>
    <div class="chip-row"><button type="button" class="chip ${pr.mixed ? "on" : ""}" data-act="ps-mixed" aria-pressed="${pr.mixed}" ${scope === "one" ? "disabled" : ""}>gemischte Reihenfolge</button>
      <button type="button" class="chip ${pr.voice ? "on" : ""}" data-act="ps-voice" aria-pressed="${pr.voice}">Ansage</button></div>
    <button class="btn primary block" data-act="ps-start">Üben (${R().runTime(R().runSeconds(plan()))})</button></section>`;
}

function weekHtml(all, stats) {
  const w = R().posingWeek(all, today());
  return `<section class="card posing-week"><div class="wo-head"><h3>Diese Woche</h3><label class="posing-week__goal small">Ziel <select data-ps="goal">${[1, 2, 3, 4, 5, 6, 7].map((n) => `<option value="${n}" ${n === w.goalDays ? "selected" : ""}>${n} ${n === 1 ? "Tag" : "Tage"}</option>`).join("")}</select></label></div>
    <p><strong>${w.days} von ${w.goalDays}</strong> Übungstagen · ${R().runTime(w.seconds)} gehalten</p>
    <ul class="posing-week__poses">${stats
      .map((s) => `<li><span class="posing-week__name">${esc(shortName(s.pose))}</span><span class="muted small">${s.best ? `längste ${s.best} s` : "noch nicht geübt"}</span><span class="evolve-meter" aria-hidden="true"><span style="width:${Math.min(100, (s.best / R().HOLD_GOAL) * 100)}%"></span></span></li>`)
      .join("")}</ul>
    <p class="muted small">Längste Haltezeit der letzten ${R().BEST_DAYS} Tage, voller Balken ab ${R().HOLD_GOAL} s. Handy und PC zusammen.</p></section>`;
}

/** Reiter „Posing“ in Training → Stage (Leitfaden darunter aus stage.js). */
export function posingTabHtml() {
  if (live) return runHtml();
  const p = P();
  const S = X.S;
  const sex = sexNow();
  const cls = classNow();
  const poses = p.posesOf(cls);
  const pose = poseNow();
  const index = poses.indexOf(pose);
  const { all } = logs();
  const learned = R().learnedOf(all);
  const stats = R().poseStats(all, cls, poses, today());
  const chips = p
    .classesOf(sex)
    .map((c) => {
      const pr = p.classProgress(c, learned);
      return `<button type="button" class="chip ${c.id === cls.id ? "is-active" : ""}" data-act="ps-class" data-arg="${esc(c.id)}" aria-pressed="${c.id === cls.id}">${esc(c.name)}${pr.done ? ` <span class="posing-classes__count">${pr.done}/${pr.total}</span>` : ""}</button>`;
    })
    .join("");
  const rail = stats
    .map(({ pose: x, state }) => `<li><button type="button" class="posing-tile is-${state} ${x === pose ? "is-active" : ""}" data-act="ps-open" data-arg="${esc(x.id)}" aria-pressed="${x === pose}">
        <span class="posing-tile__fig">${figure(x)}</span><span class="posing-tile__name">${esc(shortName(x))}</span>${state === "neu" ? "" : `<span class="posing-tile__meta">${R().POSE_STATE_LABEL[state]}</span>`}</button></li>`)
    .join("");
  const view = S.posingView ?? "figur";
  const sits = stats[index].state === "sitzt";
  const variant = p.variantOf(pose, cls);
  const ticks = new Set(S.posingTicks ?? []);
  return `<section class="card" id="posing-top"><div class="wo-head"><h3>Posing</h3>${seg("Herren oder Damen", "ps-sex", sex, [["m", "Herren"], ["f", "Damen"]])}</div>
      <div class="posing-classes" role="group" aria-label="Klasse">${chips}</div>
      <p class="posing-judged small">${esc(cls.judged)}${cls.note ? ` <span class="muted">${esc(cls.note)}</span>` : ""}</p>
      ${resultHtml()}
      <ul class="posing-rail">${rail}</ul>
      <div class="posing-figure" id="posing-card"><div class="posing-figure__box">${view === "figur" ? figure(pose, { pins: true, ticked: ticks }) : ownPhotoHtml(pose, view === "beides")}</div>
        ${seg("Anzeige", "ps-view", view, [["figur", "Figur"], ["foto", "Mein Foto"], ["beides", "Übereinander"]])}
        <p class="posing-legend muted small"><span class="posing-legend__dot is-focus" aria-hidden="true"></span> Hauptfokus <span class="posing-legend__dot is-support" aria-hidden="true"></span> Mitspieler</p></div>
      <div class="posing-info__head"><button class="btn sm" data-act="ps-step" data-arg="-1" aria-label="Vorige Pose" ${index === 0 ? "disabled" : ""}>‹</button>
        <div><h3>${esc(shortName(pose))}</h3><p class="muted small">${esc(pose.subtitle)} · ${pose.kind === "pflicht" ? "Pflichtpose" : "Vierteldrehung"}</p></div>
        <button class="btn sm" data-act="ps-step" data-arg="1" aria-label="Nächste Pose" ${index >= poses.length - 1 ? "disabled" : ""}>›</button></div>
      ${variant ? `<p class="notice small">${esc(variant)}</p>` : ""}
      ${infoHtml(cls, pose)}
      <button class="btn block" data-act="ps-learned" data-arg="${esc(pose.id)}" aria-pressed="${sits}">${sits ? "✓ Sitzt – zurücknehmen" : "Als „sitzt“ markieren"}</button>
      ${startHtml(poses.length)}
    </section>
    ${weekHtml(all, stats)}
    <p class="muted small">${esc(p.POSING_SOURCE)}</p>`;
}

/** Ziel-Tage je Woche (Auswahlfeld); true = behandelt */
export function posingChange(el) {
  if (el.dataset?.ps !== "goal") return false;
  void update((o) => R().withGoal(o, Number(el.value), new Date().toISOString())).then(() => X.rerender());
  return true;
}

const pick = (sex, id) => {
  X.S.posingSex = sex;
  X.S.posingClass = id;
  X.S.posingOpen = null;
  X.S.posingTicks = [];
  X.S.posingResult = null;
  lsSet(SEX_KEY, sex);
  lsSet(CLASS_KEY, id);
  X.rerender();
};
const setState = (key) => (el) => {
  X.S[key] = el.dataset.arg;
  X.rerender();
};
const openPose = (id) => {
  X.S.posingOpen = id;
  X.S.posingTicks = [];
  X.rerender();
};

export const posingActions = {
  "ps-sex": (el) => pick(el.dataset.arg === "f" ? "f" : "m", P().classesOf(el.dataset.arg === "f" ? "f" : "m")[0].id),
  "ps-class": (el) => pick(sexNow(), el.dataset.arg),
  "ps-open": (el) => openPose(el.dataset.arg),
  "ps-step": (el) => {
    const poses = P().posesOf(classNow());
    const next = poses[poses.indexOf(poseNow()) + Number(el.dataset.arg)];
    if (next) openPose(next.id);
  },
  "ps-view": setState("posingView"),
  "ps-part": setState("posingPart"),
  "ps-scope": setState("posingScope"),
  "ps-fit": (el) => {
    const [what, by] = el.dataset.arg.split(":");
    if (what === "size") X.S.posingSize = Math.min(140, Math.max(40, (X.S.posingSize ?? 90) + Number(by)));
    else X.S.posingShift = Math.min(40, Math.max(-40, (X.S.posingShift ?? 0) + Number(by)));
    X.rerender();
  },
  "ps-tick": (el) => {
    const i = Number(el.dataset.arg);
    const t = new Set(X.S.posingTicks ?? []);
    if (t.has(i)) t.delete(i);
    else t.add(i);
    X.S.posingTicks = [...t];
    X.rerender();
  },
  "ps-learned": async (el) => {
    const key = P().learnedKey(classNow().id, el.dataset.arg);
    const on = !R().learnedOf(logs().all).has(key);
    await update((o) => R().withLearned(o, key, on, new Date().toISOString()));
    X.rerender();
  },
  "ps-hold": (el) => {
    setPrefs({ hold: Number(el.dataset.arg) });
    X.rerender();
  },
  "ps-rounds": (el) => {
    setPrefs({ rounds: Number(el.dataset.arg) });
    X.rerender();
  },
  "ps-mixed": () => {
    setPrefs({ mixed: !prefs().mixed });
    X.rerender();
  },
  "ps-voice": () => {
    if (prefs().voice) hush();
    setPrefs({ voice: !prefs().voice });
    X.rerender();
  },
  "ps-start": () => {
    unlockAudio();
    X.S.posingResult = null;
    live = { run: plan(), base: 0, since: Date.now(), paused: false, held: new Map(), index: 0, count: 0, classId: classNow().id, id: 0 };
    live.id = setInterval(tick, 100);
    void wakeLock(true);
    announce(R().runView(live.run, 0));
    X.rerender();
    requestAnimationFrame(() => document.getElementById("ps-run")?.scrollIntoView({ block: "start" }));
  },
  "ps-pause": () => {
    if (!live) return;
    if (live.paused) live.since = Date.now();
    else live.base = elapsed();
    live.paused = !live.paused;
    hush();
    X.rerender();
  },
  "ps-skip": (el) => {
    if (live) jump(R().skipTo(live.run, elapsed(), Number(el.dataset.arg) > 0 ? 1 : -1));
  },
  "ps-run-end": () => endRun(),
  "ps-result-ok": () => {
    X.S.posingResult = null;
    X.rerender();
  },
  "ps-result-drop": async () => {
    const id = X.S.posingResult?.id;
    X.S.posingResult = null;
    await update((o) => ({ ...o, sessions: o.sessions.filter((s) => s.id !== id) }));
    X.rerender();
  },
};
