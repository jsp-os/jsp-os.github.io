// Jumyō Stark Prinzip Mobil – Training → Stage (1.230.0, wie PC 1.0.299; Wunsch des Nutzers 04.12.2026):
// Posing-Leitfaden unter der Posen-Bibliothek (PosingGuide.tsx) und Reiter „Peak Week“ (PeakWeekTab.tsx).
// Inhalte und Rechenregeln aus pcdomain.js (`D.stageGuide` = src/domain/stageGuide.ts,
// `D.peakWeek` = src/domain/peakWeek.ts) – PC und Handy rechnen gleich.

import * as D from "./pcdomain.js";
import { X, today as todayIso } from "./diary.js";

const esc = (v) => X.esc(v);
const G = () => D.stageGuide;
const PW = () => D.peakWeek;

const SHOW_KEY = "lifespan.stage.termin";
const INPUT_KEY = "lifespan.peakweek.eingabe";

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
    /* ohne Speicher gilt die Eingabe nur bis zum Neuladen */
  }
};
const num = (v) => {
  const s = String(v ?? "").trim();
  const n = Number(s.replace(",", "."));
  return s && Number.isFinite(n) ? n : null;
};
const fmt = (v, d = 0) => D.formatNumber(v, d);
const span = (r, unit, d = 0) => (r[0] === r[1] ? `${fmt(r[0], d)} ${unit}` : `${fmt(r[0], d)}–${fmt(r[1], d)} ${unit}`);

// ------------------------------------------------------------------ Bausteine

const fold = (title, hint, body) => `<details class="card stage-fold"><summary class="stage-fold__head"><span class="stage-fold__title">${esc(title)}</span>${hint ? `<span class="muted small">${esc(hint)}</span>` : ""}</summary><div class="stage-fold__body">${body}</div></details>`;
const defs = (items) => `<dl class="stage-defs">${items.map(([k, v]) => `<div class="stage-defs__row"><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>`;
const list = (items, tag = "ul") => `<${tag} class="stage-list">${items.map((t) => `<li>${esc(t)}</li>`).join("")}</${tag}>`;
const seg = (label, act, key, value, options) =>
  `<div class="segmented stage-seg" role="group" aria-label="${esc(label)}">${options
    .map(([v, l]) => `<button type="button" data-act="${act}" data-arg="${esc(`${key}:${v}`)}" class="${String(v) === String(value) ? "is-active" : ""}" aria-pressed="${String(v) === String(value)}">${esc(l)}</button>`)
    .join("")}</div>`;
const table = (head, rows) =>
  `<div class="table-scroll"><table class="data-table stage-table"><thead><tr>${head.map(([h, cls]) => `<th scope="col"${cls ? ` class="${cls}"` : ""}>${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table></div>`;

function ticksOf(key) {
  return PW().parseTicks(lsGet(key));
}
function tickButtons(storeKey, groups) {
  const t = ticksOf(storeKey);
  return `<div class="stage-ticks">${groups
    .map(
      ([g, items]) => `${groups.length > 1 ? `<h4 class="stage-h">${esc(g)}</h4>` : ""}${items
        .map((it, i) => {
          const k = `${g}/${i}`;
          const on = t.has(k);
          return `<button type="button" class="posing-check ${on ? "is-on" : ""}" data-act="st-tick" data-arg="${esc(`${storeKey}|${k}`)}" aria-pressed="${on}"><span class="posing-check__box" aria-hidden="true">${on ? "✓" : ""}</span><span>${esc(it)}</span></button>`;
        })
        .join("")}`,
    )
    .join("")}</div>`;
}

// ------------------------------------------------------------------ Posing: Zusatz je Pose

/** Bewertung, Aufbau, Hauptfehler, Mobilität, Foto – für die Lernkarte (posing.js). */
export function poseGuideParts(poseId) {
  const g = G().poseGuideOf(poseId);
  if (!g) return { before: "", mistake: "", after: "" };
  return {
    before: `<h4>Worauf die Kampfrichter achten</h4><p>${esc(g.judges)}</p><h4>Aufbau</h4><p>${esc(g.setup)}</p>`,
    mistake: `<li><strong>Häufigster Fehler:</strong> ${esc(g.mainMistake)}</li>`,
    after: `<h4>Mobilität als Voraussetzung</h4><p>${esc(g.mobility)}</p><h4>Für Fotos</h4><p>${esc(g.photo)}</p>`,
  };
}

// ------------------------------------------------------------------ Posing-Leitfaden

function kuerHtml() {
  const S = X.S;
  const len = S.stKuerLen ?? 60;
  const bpm = S.stKuerBpm ?? "100";
  const plan = G().kuerPlan(len, num(bpm) ?? 100);
  return `${seg("Länge der Kür", "st-set", "kuerLen", len, G().KUER_LENGTHS.map((l) => [l, `${l} s`]))}
    <label class="field stage-field"><span>Tempo der Musik (BPM)</span><input inputmode="numeric" data-st="kuerBpm" value="${esc(bpm)}"></label>
    <div class="stage-timeline" aria-hidden="true">${plan.map((s) => `<span class="stage-timeline__seg stage-timeline__seg--${s.id}" style="flex-grow:${s.seconds}">${s.seconds} s</span>`).join("")}</div>
    <ol class="stage-list">${plan.map((s) => `<li><strong>${esc(s.name)} · ${s.start}–${s.end} s</strong> <span class="muted small">(≈ ${s.beats} Schläge)</span><br>${esc(s.text)}</li>`).join("")}</ol>
    ${list(G().KUER_TIPS)}`;
}

function practiceHtml() {
  const S = X.S;
  const show = lsGet(SHOW_KEY) ?? "";
  const weeks = show ? G().weeksUntil(show, todayIso()) : null;
  const phase = weeks === null ? null : G().practicePhase(weeks);
  const verdict = phase ? G().holdVerdict(phase, num(S.stHold)) : null;
  return `<div class="stage-inputs">
      <label class="field stage-field"><span>Termin (Wettkampf oder Shooting)</span><input type="date" data-st="show" value="${esc(show)}"></label>
      <label class="field stage-field"><span>Längste saubere Haltedauer (s)</span><input inputmode="numeric" data-st="hold" value="${esc(S.stHold ?? "")}"></label>
    </div>
    ${show && weeks === null ? `<p class="muted small">Der Termin liegt in der Vergangenheit.</p>` : ""}
    ${
      phase
        ? `<div class="stage-result"><p><strong>${weeks === 0 ? "Heute ist Wettkampftag" : `Noch ${weeks} ${weeks === 1 ? "Woche" : "Wochen"}`}</strong> – Phase „${esc(phase.label)}“: ${esc(phase.sessions)}, ${esc(phase.minutes)}, Halten ${esc(phase.hold)}.</p><p class="small">${esc(phase.goal)}</p>${verdict ? `<p class="small${verdict.tone === "ok" ? " ok-note" : ""}">${esc(verdict.text)}</p>` : ""}</div>`
        : ""
    }
    ${table(
      [["Wochen vorher"], ["Einheiten"], ["Dauer"], ["Halten"], ["Ziel", "col-wide"]],
      G().PRACTICE_PHASES.map((p) => `<tr${phase?.id === p.id ? ' class="is-current"' : ""}><td>${esc(p.label)}</td><td>${esc(p.sessions)}</td><td>${esc(p.minutes)}</td><td>${esc(p.hold)}</td><td class="col-wide">${esc(p.goal)}</td></tr>`),
    )}
    <p class="small">Nach 12 Wochen sollte jede Pflichtpose 60 s ohne Zittern sitzen. Wer nach 10 s einbricht, verliert jeden Vergleich gegen jemanden, der 25 s stabil steht.</p>`;
}

/** Leitfaden unter der Posen-Bibliothek (Training → Stage → Posing). */
export function posingGuideHtml() {
  const S = X.S;
  const g = G();
  const turn = g.QUARTER_TURNS.find((t) => t.id === S.stTurn) ?? g.QUARTER_TURNS[0];
  const diag = g.DIAGNOSIS.find((d) => d.id === S.stDiag) ?? null;
  const mental = g.MENTAL.find((m) => m.id === S.stMental) ?? g.MENTAL[0];
  const fed = g.FEDERATIONS.find((f) => f.id === S.stFed) ?? g.FEDERATIONS[0];
  return [
    fold(
      "Vierteldrehungen",
      "Symmetrierunde – bewertet wird die ganze Zeit",
      `${seg("Drehung", "st-set", "turn", turn.id, g.QUARTER_TURNS.map((t) => [t.id, t.name]))}<p>${esc(turn.text)}</p><p class="small">Der häufigste Fehler: zwischen den Posen locker lassen. Eine angespannte „Relaxed“-Pose schlägt eine wirklich entspannte jedes Mal.</p>`,
    ),
    fold("Kür-Planer", "Länge und Tempo wählen – Zeiten je Abschnitt", kuerHtml()),
    fold(
      "Wie bewertet wird",
      "Vier Runden und ihr Gewicht",
      `<ul class="stage-bars">${g.JUDGING_ROUNDS.map((r) => `<li><div class="stage-bars__head"><strong>Runde ${r.round}: ${esc(r.name)}</strong><span class="small">${r.share[0]}–${r.share[1]} %</span></div><span class="stage-bars__track" aria-hidden="true"><span style="width:${r.share[1]}%"></span></span><p class="small">${esc(r.text)}</p></li>`).join("")}</ul><h4 class="stage-h">Was regelmäßig Plätze kostet</h4>${list(g.COSTS_PLACES)}`,
    ),
    fold("Übungsplan bis zum Termin", "Termin eintragen – deine Phase heute", practiceHtml()),
    fold(
      "Klassen im Vergleich",
      "Für die richtige Klasse üben",
      `${table(
        [["Klasse", "col-mid"], ["Posen", "col-wide"], ["Kür"], ["Kleidung", "col-mid"], ["Bewertet", "col-wide"]],
        g.CLASS_COMPARISON.map((c) => `<tr><td class="col-mid">${esc(c.name)}</td><td class="col-wide">${esc(c.poses)}</td><td>${esc(c.kuer)}</td><td class="col-mid">${esc(c.outfit)}</td><td class="col-wide">${esc(c.focus)}</td></tr>`),
      )}<h4 class="stage-h">Damenklassen</h4>${list(g.WOMEN_NOTES)}`,
    ),
    fold("Isometrie, Vakuum und Kontrolle", "Posing ist Krafttraining", `${defs(g.ISOMETRIC_PROTOCOL)}${list(g.ISOMETRIC_NOTES)}`),
    fold("Pump und Shrink-Wrap", "Wie Muskeln größer wirken", `<p>${esc(g.SHRINK_WRAP)}</p>${defs(g.PUMP_METHODS)}`),
    fold(
      "Fehler finden",
      "Symptom antippen – Ursache und Lösung",
      `<p class="small">Tippe an, was du in deinem eigenen Video siehst:</p><div class="chip-row" role="group" aria-label="Symptom">${g.DIAGNOSIS.map((d) => `<button type="button" class="chip ${d.id === diag?.id ? "on" : ""}" data-act="st-set" data-arg="${esc(`diag:${d.id}`)}" aria-pressed="${d.id === diag?.id}">${esc(d.symptom)}</button>`).join("")}</div>${diag ? `<div class="stage-result"><p class="small">${esc(diag.sign)}</p><p><strong>Lösung:</strong> ${esc(diag.fix)}</p></div>` : ""}`,
    ),
    fold(
      "Kopfsache",
      "Vor, auf und nach der Bühne",
      `${seg("Zeitpunkt", "st-set", "mental", mental.id, g.MENTAL.map((m) => [m.id, m.name]))}${defs(mental.items)}${mental.id === "after" ? `<p class="notice small">${esc(g.MENTAL_HELP)}</p>` : ""}`,
    ),
    fold(
      "Posing für Fotos",
      "8 Regeln für die Kamera",
      `<ol class="stage-list">${g.PHOTO_RULES.map(([k, v]) => `<li><strong>${esc(k)}.</strong> ${esc(v)}</li>`).join("")}</ol><p class="small">${esc(g.PHOTO_BEST)}</p>`,
    ),
    fold(
      "Verbände",
      "Regeln zu Beginn kennen, nicht am Ende",
      `${seg("Verband", "st-set", "fed", fed.id, g.FEDERATIONS.map((f) => [f.id, f.name]))}<p><strong>${esc(fed.short)}.</strong> ${esc(fed.text)}</p><p class="notice small">${esc(g.REPUTATION)}</p>`,
    ),
    fold("Posing ohne Wettkampf", "Als Trainingswerkzeug", `${defs(g.NON_COMPETITOR)}<p class="notice small">${esc(g.NON_COMPETITOR_PLAN)}</p>`),
    fold("Häufige Fragen", "", defs(g.POSING_FAQ)),
    `<p class="muted small">${esc(g.POSING_GUIDE_SOURCE)}</p>`,
  ].join("");
}

// ------------------------------------------------------------------ Peak Week

const DEFAULTS = { weight: "", unit: "kg", bf: "", sex: "m", context: "stage", cls: "bikini", luteal: false, call: "09:00" };

function inputs() {
  try {
    const v = JSON.parse(lsGet(INPUT_KEY) ?? "null");
    return v && typeof v === "object" ? { ...DEFAULTS, ...v } : { ...DEFAULTS };
  } catch {
    return { ...DEFAULTS };
  }
}
function saveInputs(patch) {
  lsSet(INPUT_KEY, JSON.stringify({ ...inputs(), ...patch }));
}

/** Reiter „Peak Week“ (Training → Stage). */
export function peakWeekTabHtml() {
  const pw = PW();
  const v = inputs();
  const raw = num(v.weight);
  const weightKg = raw === null ? null : v.unit === "lb" ? raw * pw.LB_TO_KG : raw;
  const bf = num(v.bf);
  const input = { weightKg: weightKg ?? Number.NaN, bodyFat: bf, sex: v.sex, context: v.context, femaleClass: v.cls, luteal: Boolean(v.luteal) };
  const plan = pw.peakWeekPlan(input);
  const target = pw.targetBodyFat(v.sex, v.context, v.cls);
  const status = pw.bodyFatStatus(bf, target);
  const lbm = weightKg === null ? null : pw.leanMass(weightKg, bf);
  const notes = pw.peakWeekNotes(input);
  const schedule = pw.showDaySchedule(v.call, weightKg ?? Number.NaN);
  const spill = weightKg === null ? null : pw.spilloverPlan(weightKg);
  const reverse = weightKg === null ? [] : pw.reverseDiet(weightKg);
  const stack = pw.pumpStack(weightKg ?? Number.NaN);
  const ready = ticksOf(pw.READINESS_KEY);
  const verdict = pw.readinessVerdict(ready.size);

  const calc = `<section class="card" id="pw-calc">
    <h3>Deine Peak Week in Zahlen</h3>
    <p class="small card-info">Alle Mengen sind Werte pro kg Körpergewicht – Gewicht eintragen, und der ganze Plan rechnet sich auf dich um.</p>
    <div class="stage-inputs">
      <label class="field stage-field"><span>Körpergewicht</span><input inputmode="decimal" data-pw="weight" value="${esc(v.weight)}"></label>
      ${seg("Einheit", "pw-set", "unit", v.unit, [["kg", "kg"], ["lb", "lb"]])}
      <label class="field stage-field"><span>Körperfett in % (freiwillig)</span><input inputmode="decimal" data-pw="bf" value="${esc(v.bf)}"></label>
    </div>
    <p class="field-label-row muted small">Wettkampf als</p>${seg("Wettkampf als", "pw-set", "sex", v.sex, [["m", "Herren"], ["f", "Damen"]])}
    <p class="field-label-row muted small">Anlass</p>${seg("Anlass", "pw-set", "context", v.context, pw.PW_CONTEXTS)}
    ${v.sex === "f" ? `<p class="field-label-row muted small">Klasse</p>${seg("Klasse", "pw-set", "cls", v.cls, pw.PW_FEMALE_CLASSES)}<label class="stage-check"><input type="checkbox" data-pw="luteal" ${v.luteal ? "checked" : ""}> Termin fällt in die Lutealphase</label>` : ""}
    <div class="stage-kpis">
      <div><span class="muted small">Zielbereich Körperfett</span><strong>${target[0]}–${target[1]} %</strong><span class="small">${esc(pw.BODY_FAT_TEXT[status])}</span></div>
      <div><span class="muted small">Fettfreie Masse</span><strong>${lbm === null ? "—" : `${fmt(lbm, 1)} kg`}</strong><span class="small">Glykogen wird in der fettfreien Masse gespeichert – je trockener, desto mehr landet im Muskel.</span></div>
    </div>
    ${
      plan.length === 0
        ? `<p class="muted">Körpergewicht eintragen (30–250 kg), um den Plan zu sehen.</p>`
        : table(
            [["Tage vorher"], ["Kohlenhydrate", "col-mid"], ["Wasser"], ["Natrium"], ["Protein"], ["Training", "col-wide"]],
            plan.map(
              (r) =>
                `<tr><td><strong>${esc(r.days)}</strong><span class="sub">${esc(r.phase)}</span></td><td class="col-mid">${span(r.carbsG, "g")}<span class="sub">${esc(r.carbFoods)}</span></td><td>${span(r.waterL, "L", 1)}</td><td>${span(r.sodiumG, "g")}</td><td>${r.proteinG ? span(r.proteinG, "g") : "—"}</td><td class="col-wide">${r.volumeCut === null ? "" : `−${r.volumeCut} % Volumen · `}${esc(r.training)}</td></tr>`,
            ),
          )
    }
    ${notes.length ? list(notes) : ""}
    ${bf === null && plan.length ? `<p class="muted small">Protein (2,5–3,0 g/kg fettfreie Masse) erscheint mit Körperfett.</p>` : ""}
    <div class="notice">${pw.PW_SAFETY.map((s) => `<p class="small">${esc(s)}</p>`).join("")}</div>
  </section>`;

  return [
    calc,
    fold("Warum diese Zahlen", "Reihenfolge vor Menge", `${defs(pw.PW_WHY)}<h4 class="stage-h">Klingt falsch, stimmt aber</h4>${list(pw.PW_COUNTERINTUITIVE)}${defs(pw.PW_BASICS)}`),
    fold(
      "Bist du bereit?",
      "Ehrlicher Selbsttest vor der Peak Week",
      `<div class="stage-ticks">${pw.READINESS.map((r, i) => {
        const on = ready.has(String(i));
        return `<button type="button" class="posing-check ${on ? "is-on" : ""}" data-act="st-tick" data-arg="${esc(`${pw.READINESS_KEY}|${i}`)}" aria-pressed="${on}"><span class="posing-check__box" aria-hidden="true">${on ? "✓" : ""}</span><span>${esc(r)}</span></button>`;
      }).join("")}</div><p class="${verdict.tone === "ok" ? "ok-note" : verdict.tone === "warn" ? "warn" : "small"}">${ready.size}/${pw.READINESS.length}: ${esc(verdict.text)}</p>`,
    ),
    fold("Peak Week für Frauen", "Gleiche Hebel, andere Zahlen", defs(pw.PW_FEMALE)),
    fold(
      "Wettkampftag nach Uhr",
      "Aufrufzeit eintragen – Plan rückwärts",
      `<label class="field stage-field"><span>Aufruf (Prejudging)</span><input type="time" data-pw="call" value="${esc(v.call)}"></label>
      ${schedule ? `<ol class="stage-schedule">${schedule.map((s) => `<li><span class="stage-schedule__time">${esc(s.clock)}</span><span><strong>${esc(s.label)}</strong><br>${esc(s.text)}</span></li>`).join("")}</ol>` : `<p class="muted">Uhrzeit wie 09:00 eintragen.</p>`}
      <p class="small">${esc(pw.SHOW_DAY_NOTE)}</p>${tickButtons("lifespan.peakweek.tagx", pw.SHOW_CHECKLIST)}`,
    ),
    fold(
      "Spillover – zu weich?",
      "Korrektur 24–48 h vorher",
      `${pw.SPILLOVER_TEXT.map((t) => `<p class="small">${esc(t)}</p>`).join("")}${
        spill
          ? `<ol class="stage-list"><li>Kohlenhydrate für 12–18 h auf <strong>${span(spill.carbsG, "g")}</strong> senken.</li><li>Wasser bei <strong>${span(spill.waterL, "L", 1)}</strong> halten – nicht weiter kürzen, kein aggressives Entwässern.</li><li>Am nächsten Morgen 30–45 min nüchtern gehen.</li><li>Nach 12 h neu ansehen: straffer → am Vorabend klein nachladen (<strong>${span(spill.reloadG, "g")}</strong>); noch weich → niedrig bleiben bis zum Tag X.</li></ol>`
          : `<p class="muted small">Mit Körpergewicht erscheinen die Mengen.</p>`
      }`,
    ),
    fold(
      "Pump-Stack und Vorsicht",
      "Supplements am Tag X",
      `${table([["Mittel", "col-mid"], ["Menge"], ["Wirkung", "col-wide"]], stack.map(([n, d, e]) => `<tr><td class="col-mid">${esc(n)}</td><td>${esc(d)}</td><td class="col-wide">${esc(e)}</td></tr>`))}<p class="small">${esc(pw.PUMP_NOTE)}</p>${defs(pw.PUMP_TECHNIQUE)}<h4 class="stage-h">Mit Vorsicht oder gar nicht</h4>${defs(pw.PW_CAUTION)}`,
    ),
    fold(
      "Darm und Blähbauch",
      "Ballaststoffe 72 h vorher senken",
      `<p>${esc(pw.GUT_FIBER)}</p><h4 class="stage-h">Weglassen</h4>${list(pw.GUT_DROP)}<h4 class="stage-h">Beibehalten</h4>${list(pw.GUT_KEEP)}<h4 class="stage-h">Im Notfall</h4>${list(pw.GUT_EMERGENCY)}`,
    ),
    fold("Licht, Bräune, Öl, Pflege", "Alles vorher testen", `${defs(pw.PRESENTATION)}<h4 class="stage-h">Testplan</h4>${defs(pw.TEST_PROTOCOL)}`),
    fold(
      "Packliste",
      "Am Vorabend und vor der Abfahrt abhaken",
      `${tickButtons(pw.PACKING_KEY, pw.PACKING)}<h4 class="stage-h">Was Erfahrene zusätzlich dabeihaben</h4>${list(pw.PACKING_EXTRAS)}`,
    ),
    fold(
      "Nach der Show: Reverse-Diet",
      "Woche für Woche zurück",
      `${
        reverse.length
          ? table(
              [["Zeitraum"], ["Kohlenhydrate"], ["Wasser"], ["Fokus", "col-wide"]],
              reverse.map((r) => `<tr><td>${esc(r.label)}</td><td>${span(r.carbsG, "g")}${r.plus ? `<span class="sub">+${r.plus[0]}–${r.plus[1]} g</span>` : ""}</td><td>${span(r.waterL, "L", 1)}</td><td class="col-wide">${esc(r.focus)}</td></tr>`),
            )
          : `<p class="muted small">Mit Körpergewicht erscheinen die Werte.</p>`
      }${list(pw.AFTER_NOTES)}`,
    ),
    fold("Häufige Fragen", "", defs(pw.PW_FAQ)),
    `<p class="muted small">${esc(pw.PW_SOURCE)}</p>`,
  ].join("");
}

// ------------------------------------------------------------------ Ereignisse

/** Offene Klappkarten über das Neuzeichnen hinweg behalten (Titel als Schlüssel). */
function keepOpen(fn) {
  const open = new Set([...document.querySelectorAll("details.stage-fold[open] .stage-fold__title")].map((e) => e.textContent));
  fn();
  for (const el of document.querySelectorAll("details.stage-fold")) {
    if (open.has(el.querySelector(".stage-fold__title")?.textContent)) el.open = true;
  }
}
const rerender = () => keepOpen(() => X.rerender());

export const stageActions = {
  "st-set": (el) => {
    const [key, value] = String(el.dataset.arg).split(":");
    const S = X.S;
    if (key === "kuerLen") S.stKuerLen = Number(value) || 60;
    if (key === "turn") S.stTurn = value;
    if (key === "diag") S.stDiag = S.stDiag === value ? null : value;
    if (key === "mental") S.stMental = value;
    if (key === "fed") S.stFed = value;
    rerender();
  },
  "pw-set": (el) => {
    const [key, value] = String(el.dataset.arg).split(":");
    if (["unit", "sex", "context", "cls"].includes(key)) saveInputs({ [key]: value });
    rerender();
  },
  "st-tick": (el) => {
    const arg = String(el.dataset.arg);
    const cut = arg.indexOf("|");
    const storeKey = arg.slice(0, cut);
    const k = arg.slice(cut + 1);
    lsSet(storeKey, PW().serializeTicks(PW().toggleTick(ticksOf(storeKey), k)));
    rerender();
  },
};

/** Eingaben (change): Termin, Haltedauer, Tempo, Gewicht, Körperfett, Aufruf, Lutealphase. */
export function stageChange(el) {
  const st = el.dataset?.st;
  const pw = el.dataset?.pw;
  if (!st && !pw) return false;
  if (st === "show") lsSet(SHOW_KEY, el.value);
  if (st === "hold") X.S.stHold = el.value;
  if (st === "kuerBpm") X.S.stKuerBpm = el.value;
  if (pw === "luteal") saveInputs({ luteal: el.checked });
  else if (pw) saveInputs({ [pw]: el.value });
  rerender();
  return true;
}
