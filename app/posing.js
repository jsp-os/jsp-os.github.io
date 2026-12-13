// Jumyō Stark Prinzip Mobil – Training → Stage → Posing (seit 1.230.0, vorher Body & Longevity) (1.229.0, wie PC 1.0.298 `PosingTab.tsx`; Wahl des
// Nutzers 04.12.2026: A + B + C). Klassen-Bibliothek für Herren und Damen, Lernkarte mit Ausführung,
// typischen Fehlern, Muskelkarte und „Gelernt“, Üben neben dem eigenen Check-In-Foto mit Checkliste
// und Halte-Timer. Inhalte, Figuren und Regeln aus pcdomain.js (`D.posing` = src/domain/posing.ts).

import * as D from "./pcdomain.js";
import * as TR from "./trainingdata.js";
import { X } from "./diary.js";
import { heatmapHtml } from "./overview.js";
import { poseGuideParts } from "./stage.js";

const esc = (v) => X.esc(v);
const P = () => D.posing;
const SEX_KEY = "lifespan.posing.sex";
const CLASS_KEY = "lifespan.posing.klasse";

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

const learnedSet = () => P().parseLearned(lsGet(P().LEARNED_KEY));
const sexNow = () => (X.S.posingSex ?? lsGet(SEX_KEY)) === "f" ? "f" : "m";
function classNow() {
  const list = P().classesOf(sexNow());
  const id = X.S.posingClass ?? lsGet(CLASS_KEY);
  return list.find((c) => c.id === id) ?? list[0];
}

// Halte-Timer: läuft außerhalb des Neuzeichnens und schreibt nur die Anzeige
let timer = null;
function stopTimer() {
  if (timer) clearInterval(timer.id);
  timer = null;
}
function timerText(left) {
  return left === 0 ? "Geschafft" : `${left} s`;
}

function cardHtml(cls, pose, index, count, sex) {
  const S = X.S;
  const p = P();
  const learned = learnedSet().has(p.learnedKey(cls.id, pose.id));
  const variant = p.variantOf(pose, cls);
  const lv = p.focusLevels(pose);
  const levels = Object.fromEntries(D.muscleMapAll.MUSCLE_IDS.map((m) => [m, lv[m] ?? 0]));
  const label = (m) => D.muscleMapAll.MUSCLE_LABELS[m] ?? m;
  const practice = S.posingPractice === pose.id;
  const ticks = new Set(S.posingTicks ?? []);
  let own = null;
  if (practice && pose.checkin) {
    try {
      const list = D.checkin.chronological(TR.checkinsOf(S.catalogRaw, S.train).filter((c) => c.pose === pose.checkin));
      own = list[list.length - 1] ?? null;
    } catch {
      own = null;
    }
  }
  const hold = S.posingHold ?? 30;
  // 1.230.0: Bewertung, Aufbau, Mobilität und Foto-Tipp je Pflichtpose (wie PC 1.0.299)
  const guide = poseGuideParts(pose.id);
  return `<section class="card posing-card" id="posing-card">
    <div class="wo-head"><h3>${esc(pose.name)}</h3><button class="btn sm" data-act="ps-open" data-arg="">Schließen</button></div>
    <p class="muted small">${esc(pose.subtitle)} · ${pose.kind === "pflicht" ? "Pflichtpose" : "Vierteldrehung"} · ${esc(cls.name)}</p>
    ${variant ? `<p class="notice small">${esc(variant)}</p>` : ""}
    <div class="posing-card__figure">${p.poseFigureSvg(pose, sex, `Figur: ${pose.name}`)}</div>
    ${guide.before}<h4>Ausführung</h4><ol class="posing-steps">${pose.steps.map((s) => `<li>${esc(s)}</li>`).join("")}</ol>
    <h4>Typische Fehler</h4><ul class="posing-mistakes">${guide.mistake}${pose.mistakes.map((s) => `<li>${esc(s)}</li>`).join("")}</ul>${guide.after}
    <h4>Fokus</h4><p class="posing-focus">${pose.focus.map((m) => `<span class="chip is-strong">${esc(label(m))}</span>`).join("")}${pose.support.map((m) => `<span class="chip">${esc(label(m))}</span>`).join("")}</p>
    <details class="posing-card__map"><summary>Muskelkarte: Fokus dieser Pose</summary>
      ${heatmapHtml({ levels, describe: (m) => `${label(m)}${levels[m] === 5 ? " · Hauptfokus" : levels[m] === 3 ? " · Mitspieler" : ""}`, sex: sex === "f" ? "female" : "male", act: "ps-muscle", legend: ["", "", "Mitspieler", "", "Hauptfokus"], soreness: null })}</details>
    <div class="row-actions posing-card__actions">
      <button class="btn ${learned ? "" : "primary"}" data-act="ps-learned" data-arg="${esc(pose.id)}">${learned ? "✓ Gelernt – zurücknehmen" : "Als gelernt markieren"}</button>
      <button class="btn" data-act="ps-practice" data-arg="${esc(pose.id)}">${practice ? "Üben schließen" : "Mit meinem Foto üben"}</button>
    </div>
    <div class="row-actions posing-card__nav">
      <button class="btn sm" data-act="ps-step" data-arg="-1" ${index === 0 ? "disabled" : ""}>‹ Vorige Pose</button>
      <span class="muted small">${index + 1} von ${count}</span>
      <button class="btn sm" data-act="ps-step" data-arg="1" ${index >= count - 1 ? "disabled" : ""}>Nächste Pose ›</button>
    </div>
    ${
      practice
        ? `<div class="posing-practice">
        <div class="posing-practice__compare">
          <figure class="posing-practice__ref">${p.poseFigureSvg(pose, sex, "Vorlage")}<figcaption class="muted small">Vorlage</figcaption></figure>
          ${
            own
              ? `<figure class="posing-practice__photo"><img src="data:${esc(own.mime)};base64,${esc(own.imageData || own.thumbData)}" alt="Eigenes Check-In-Foto"><figcaption class="muted small">Dein Foto vom ${esc(D.formatDate(own.date))}</figcaption></figure>`
              : `<p class="muted small">Noch kein eigenes Foto in dieser Pose. Unter „Check-Ins“ die passende Kachel antippen und ein Foto aufnehmen – dann steht es hier neben der Vorlage.</p>`
          }
        </div>
        <h4>Checkliste</h4>
        <div class="posing-checklist">${pose.steps
          .map((s, i) => `<button type="button" class="posing-check ${ticks.has(i) ? "is-on" : ""}" data-act="ps-tick" data-arg="${i}" aria-pressed="${ticks.has(i)}"><span class="posing-check__box" aria-hidden="true">${ticks.has(i) ? "✓" : ""}</span><span>${esc(s)}</span></button>`)
          .join("")}</div>
        <p class="muted small">${ticks.size} von ${pose.steps.length} Punkten sitzen.</p>
        <div class="posing-timer"><span class="posing-timer__label">Halten</span>
          <div class="segmented" role="group" aria-label="Haltedauer">${p.HOLD_SECONDS.map((s) => `<button type="button" data-act="ps-hold" data-arg="${s}" class="${hold === s ? "is-active" : ""}" aria-pressed="${hold === s}">${s} s</button>`).join("")}</div>
          <span class="posing-timer__time" id="ps-timer" aria-live="polite">${timerText(timer ? timer.left : hold)}</span>
          <button type="button" class="btn sm" data-act="ps-timer" id="ps-timer-btn">${timer?.running ? "Anhalten" : "Start"}</button></div>
      </div>`
        : ""
    }
  </section>`;
}

/** Reiter „Posing“ in Training → Stage (Leitfaden darunter aus stage.js). */
export function posingTabHtml() {
  const p = P();
  const S = X.S;
  const sex = sexNow();
  const cls = classNow();
  const poses = p.posesOf(cls);
  const learned = learnedSet();
  const prog = p.classProgress(cls, learned);
  const openIndex = poses.findIndex((x) => x.id === S.posingOpen);
  const open = openIndex >= 0 ? poses[openIndex] : null;
  const seg = `<div class="segmented" role="group" aria-label="Herren oder Damen">${[
    ["m", "Herren"],
    ["f", "Damen"],
  ]
    .map(([s, l]) => `<button type="button" data-act="ps-sex" data-arg="${s}" class="${sex === s ? "is-active" : ""}" aria-pressed="${sex === s}">${l}</button>`)
    .join("")}</div>`;
  const chips = p
    .classesOf(sex)
    .map((c) => {
      const pr = p.classProgress(c, learned);
      return `<button type="button" class="chip ${c.id === cls.id ? "is-active" : ""}" data-act="ps-class" data-arg="${esc(c.id)}" aria-pressed="${c.id === cls.id}">${esc(c.name)}${pr.done ? ` <span class="posing-classes__count">${pr.done}/${pr.total}</span>` : ""}</button>`;
    })
    .join("");
  const tiles = poses
    .map((x, i) => {
      const done = learned.has(p.learnedKey(cls.id, x.id));
      return `<li><button type="button" class="posing-tile ${done ? "is-learned" : ""} ${open?.id === x.id ? "is-active" : ""}" data-act="ps-open" data-arg="${esc(x.id)}" aria-pressed="${open?.id === x.id}">
        <span class="posing-tile__fig">${p.poseFigureSvg(x, sex)}<span class="pose-tile__no" aria-hidden="true">${i + 1}</span>${done ? `<span class="posing-tile__done" aria-label="gelernt">✓</span>` : ""}</span>
        <span class="posing-tile__name">${esc(x.name)}</span><span class="posing-tile__meta">${x.kind === "pflicht" ? "Pflichtpose" : "Vierteldrehung"}</span></button></li>`;
    })
    .join("");
  return `<section class="card" id="posing-top"><div class="wo-head"><h3>Posing</h3>${seg}</div>
      <div class="posing-classes" role="group" aria-label="Klasse">${chips}</div>
      <p class="posing-judged small">${esc(cls.judged)}</p>
      ${cls.note ? `<p class="muted small">${esc(cls.note)}</p>` : ""}
      <div class="evolve-progress"><span class="small">Gelernt: <strong>${prog.done}/${prog.total}</strong></span><span class="evolve-meter" role="progressbar" aria-label="Gelernte Posen ${esc(cls.name)}" aria-valuemin="0" aria-valuemax="${prog.total}" aria-valuenow="${prog.done}"><span style="width:${prog.percent}%"></span></span></div>
      <ul class="posing-grid">${tiles}</ul>
      <p class="muted small">${esc(p.POSING_SOURCE)}</p>
    </section>
    ${open ? cardHtml(cls, open, openIndex, poses.length, sex) : ""}`;
}

const scrollToCard = () => requestAnimationFrame(() => document.getElementById("posing-card")?.scrollIntoView({ block: "start", behavior: "smooth" }));

export const posingActions = {
  "ps-sex": (el) => {
    const s = el.dataset.arg === "f" ? "f" : "m";
    X.S.posingSex = s;
    lsSet(SEX_KEY, s);
    const first = P().classesOf(s)[0];
    X.S.posingClass = first?.id ?? null;
    if (first) lsSet(CLASS_KEY, first.id);
    X.S.posingOpen = null;
    stopTimer();
    X.rerender();
  },
  "ps-class": (el) => {
    X.S.posingClass = el.dataset.arg;
    lsSet(CLASS_KEY, el.dataset.arg);
    X.S.posingOpen = null;
    stopTimer();
    X.rerender();
  },
  "ps-open": (el) => {
    const id = el.dataset.arg || null;
    X.S.posingOpen = X.S.posingOpen === id ? null : id;
    X.S.posingPractice = null;
    X.S.posingTicks = [];
    stopTimer();
    X.rerender();
    if (X.S.posingOpen) scrollToCard();
  },
  "ps-step": (el) => {
    const poses = P().posesOf(classNow());
    const i = poses.findIndex((x) => x.id === X.S.posingOpen);
    const next = poses[i + Number(el.dataset.arg)];
    if (!next) return;
    X.S.posingOpen = next.id;
    X.S.posingPractice = null;
    X.S.posingTicks = [];
    stopTimer();
    X.rerender();
    scrollToCard();
  },
  "ps-learned": (el) => {
    const next = P().toggleLearned(learnedSet(), classNow().id, el.dataset.arg);
    lsSet(P().LEARNED_KEY, P().serializeLearned(next));
    X.rerender();
  },
  "ps-practice": (el) => {
    X.S.posingPractice = X.S.posingPractice === el.dataset.arg ? null : el.dataset.arg;
    X.S.posingTicks = [];
    stopTimer();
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
  "ps-hold": (el) => {
    X.S.posingHold = Number(el.dataset.arg) || 30;
    stopTimer();
    X.rerender();
  },
  "ps-timer": () => {
    const show = () => {
      const out = document.getElementById("ps-timer");
      const btn = document.getElementById("ps-timer-btn");
      if (out && timer) out.textContent = timerText(timer.left);
      if (btn) btn.textContent = timer?.running ? "Anhalten" : "Start";
    };
    if (timer?.running) {
      clearInterval(timer.id);
      timer.running = false;
      return show();
    }
    const left = timer && timer.left > 0 ? timer.left : (X.S.posingHold ?? 30);
    timer = { left, running: true, id: 0 };
    timer.id = setInterval(() => {
      if (!timer) return;
      timer.left = Math.max(0, timer.left - 1);
      if (timer.left === 0) {
        clearInterval(timer.id);
        timer.running = false;
        navigator.vibrate?.(200);
      }
      show();
    }, 1000);
    show();
  },
  // Antippen eines Muskels in der Karte: nur Anzeige, keine weitere Aktion
  "ps-muscle": () => {},
};
