// Jumyō Stark Prinzip Mobil – Powernap-Kachel im Recovery-Cockpit (1.359.0, wie PC 1.0.424 NapTile.tsx):
// Empfehlung mit Anlass, Nap-Fenster auf der Tagesachse, Dauer wählen, Brustgurt vorher messen, Wecker
// starten; nach dem Aufwachen nachher messen, Gefühl 1–5, speichern (Sleep → Nickerchen). Regeln aus
// pcdomain.js (src/domain/napAdvice.ts). Der Wecker klingelt nur, solange die App offen ist – Web-Apps
// dürfen im Hintergrund keinen Ton abspielen; die Kachel sagt das.

import * as D from "./pcdomain.js";
import * as L from "./logsdata.js";
import * as O from "./pcoverview.js";
import { buildDb, today } from "./diary.js";
import { verdictData } from "./connections.js";
import { magazineLinkHtml } from "./icoach.js";
import { strapFor, strapOpen, strapPanelHtml } from "./cheststrap.js";
import { audioCtx, unlockAudio } from "./resttimer.js";

let X = null; // { S, esc, rerender, toast, store, uuid }

export const NAP_MAGAZINE_ID = "powernap";
const KEY = "lifespan.nap.session";
const RING_MS = 2 * 60_000;

export function initNapTile(ctx) {
  X = ctx;
}

const A = () => D.napAdvice;
const esc = (v) => X.esc(v);
const F = (v, d = 0) => D.formatNumber(v, d);
const pad = (n) => String(n).padStart(2, "0");
const clockOf = (ms) => {
  const d = new Date(ms);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const mmss = (sec) => {
  const s = Math.max(0, Math.ceil(sec));
  return `${Math.floor(s / 60)}:${pad(s % 60)}`;
};

function ui() {
  X.S.napTile ??= { minutes: null, before: null, strap: null, feel: null };
  return X.S.napTile;
}

/** Laufender Nap (im Gerät gemerkt): { date, startedAt, plannedMin, before, endedAt, after } */
export function napSession() {
  try {
    const raw = localStorage.getItem(KEY);
    const s = raw ? JSON.parse(raw) : null;
    return s && typeof s.startedAt === "number" ? s : null;
  } catch {
    return null;
  }
}

function setSession(s) {
  try {
    if (s) localStorage.setItem(KEY, JSON.stringify(s));
    else localStorage.removeItem(KEY);
  } catch {
    /* ohne Merken */
  }
  renderNapBar();
}

const due = (s) => s.startedAt + s.plannedMin * 60_000;
const valuesOf = (r) => ({ rmssd: r.rmssdMs, pnn50: r.pnn50Pct ?? null, hr: r.restingHr });
const valuesText = (v) =>
  [v.rmssd !== null ? `RMSSD ${F(v.rmssd)} ms` : null, v.pnn50 !== null ? `pNN50 ${F(v.pnn50)} %` : null, v.hr !== null ? `Puls ${F(v.hr)}` : null]
    .filter(Boolean)
    .join(" · ");

function windowBar(a, nowMin) {
  const N = A();
  const from = 8 * 60;
  const span = 16 * 60;
  const pos = (m) => (m === null ? null : Math.min(100, Math.max(0, ((m - from) / span) * 100)));
  const wf = pos(N.toMin(a.windowFrom)) ?? 0;
  const wt = pos(N.toMin(a.windowTo)) ?? 0;
  const latest = pos(N.toMin(a.latestEnd));
  const t = a.training ? pos(N.toMin(a.training.time)) : null;
  let bedMin = N.toMin(a.usualBed) ?? 1380;
  if (bedMin < 720) bedMin += 1440;
  const bed = pos(Math.min(bedMin, 1440));
  const now = nowMin >= from ? pos(nowMin) : null;
  return `<div class="nap-window"><div class="nap-window__track" role="img" aria-label="Nap-Fenster ${esc(a.windowFrom)} bis ${esc(a.windowTo)}, Ende spätestens ${esc(a.latestEnd)}">
      ${wt > wf ? `<span class="nap-window__band" style="left:${wf}%;width:${wt - wf}%"></span>` : ""}
      ${latest !== null ? `<span class="nap-window__mark nap-window__mark--latest" style="left:${latest}%"></span>` : ""}
      ${t !== null ? `<span class="nap-window__train" style="left:${t}%"></span>` : ""}
      ${bed !== null ? `<span class="nap-window__mark nap-window__mark--bed" style="left:${bed}%"></span>` : ""}
      ${now !== null ? `<span class="nap-window__now" style="left:${now}%"></span>` : ""}
    </div><div class="nap-window__legend small"><span>8</span><span class="nap-window__key nap-window__key--band">Nap ${esc(a.windowFrom)}–${esc(a.windowTo)}</span>${
      a.training ? `<span class="nap-window__key nap-window__key--train">Training ${esc(a.training.time)}</span>` : ""
    }<span class="nap-window__key nap-window__key--bed">Bett ${esc(a.usualBed)}</span><span>24</span></div></div>`;
}

const seg = (label, act, items, current) =>
  `<div class="segmented nap-tile__seg" role="radiogroup" aria-label="${esc(label)}">${items
    .map(([v, l]) => `<button type="button" role="radio" aria-checked="${v === current}" class="${v === current ? "is-active" : ""}" data-act="${act}" data-arg="${v}">${esc(l)}</button>`)
    .join("")}</div>`;

/** Karte „Powernap“ für das Recovery-Cockpit */
export function napCardHtml(db, t, given) {
  const u = ui();
  const s = napSession();
  let advice = given ?? null;
  try {
    advice ??= verdictData(db, t).nap;
  } catch {
    advice = null;
  }
  const naps = (db.naps ?? []).filter((r) => r.date === t).map(O.sleepNap).sort((a, b) => a.startTime.localeCompare(b.startTime));
  const last = naps[naps.length - 1] ?? null;
  const chosen = u.minutes ?? advice?.recommendMin ?? 30;
  const nowD = new Date();
  const nowMin = D.caffeine.minuteOfDay(t, nowD); // nach Mitternacht über 1440
  const strap = strapOpen() && u.strap ? strapPanelHtml() : "";
  let body = "";
  if (!s) {
    const reasons = advice?.reasons.length
      ? advice.reasons.map((r) => (r.key === "short" ? "Nacht kurz" : r.key === "hrv" ? "HRV tief" : `Training ${advice.training?.time ?? ""}`)).join(" · ")
      : "kein besonderer Anlass";
    const warn = advice ? A().napStartWarnings(advice, nowMin, chosen) : [];
    body = `<div class="nap-tile__row"><span class="nap-tile__icon" aria-hidden="true">☾</span><div class="nap-tile__head"><b>Nap ${chosen} min</b><span class="muted small">bis ${esc(advice?.latestEnd ?? "–")} · ${esc(reasons)}</span></div>
        <button type="button" class="btn primary nap-tile__start" data-act="nap-start">Start</button></div>
      ${advice ? `<p class="small">${esc(advice.text)}</p>${windowBar(advice, nowMin)}` : ""}
      ${seg("Dauer", "nap-min", A().NAP_DURATIONS.map((m) => [String(m), `${m} min`]), String(chosen))}
      ${warn.map((w) => `<p class="nap-tile__warn small" role="status">${esc(w)}</p>`).join("")}
      ${
        u.before
          ? `<p class="small"><strong>Vorher:</strong> ${esc(valuesText(u.before))} <button type="button" class="linkbtn small" data-act="nap-before-drop">verwerfen</button></p>`
          : u.strap === "before" && strap
            ? strap
            : `<button type="button" class="btn small nap-tile__measure" data-act="nap-strap" data-arg="before">Vorher messen (Brustgurt)</button>`
      }`;
  } else if (s.endedAt === null) {
    const left = (due(s) - Date.now()) / 1000;
    const pct = Math.min(100, ((Date.now() - s.startedAt) / (due(s) - s.startedAt)) * 100);
    body = `<p class="nap-tile__title">⏰ ${left <= 0 ? "Wecker klingelt" : `Läuft · <span data-nap-left>${mmss(left)}</span> übrig`}</p>
      <span class="nap-tile__bar" aria-hidden="true"><span data-nap-bar style="width:${pct}%"></span></span>
      <p class="muted small">Wecker ${clockOf(due(s))}${advice?.training ? ` · Training ${esc(advice.training.time)}` : ""}${s.before ? ` · vorher ${esc(valuesText(s.before))}` : ""}</p>
      <p class="muted small">Der Wecker klingelt nur, solange die App offen ist – zur Sicherheit zusätzlich den Handywecker stellen.</p>
      <div class="nap-tile__actions"><button type="button" class="btn primary" data-act="nap-wake">Aufwachen</button><button type="button" class="btn" data-act="nap-cancel">Abbrechen</button></div>`;
  } else {
    body = `<p class="nap-tile__title">Nach dem Aufwachen (${clockOf(s.startedAt)}–${clockOf(s.endedAt)})</p>
      <p class="muted small">Gib dir ${A().NAP_INERTIA_MIN} min, bevor du trainierst. Messen am besten wieder im Liegen, wie vorher.</p>
      ${
        s.after
          ? `<p class="small"><strong>Nachher:</strong> ${esc(valuesText(s.after))}</p>`
          : u.strap === "after" && strap
            ? strap
            : `<button type="button" class="btn small nap-tile__measure" data-act="nap-strap" data-arg="after">Nachher messen (Brustgurt)</button>`
      }
      <p class="small">Wie erholt fühlst du dich?</p>
      ${seg("Gefühl nach dem Nap", "nap-feel", [1, 2, 3, 4, 5].map((f) => [String(f), String(f)]), u.feel === null ? "" : String(u.feel))}
      <p class="autosave-note muted small">${s.savedId ? "✓ Gespeichert" : ""}</p>
      <div class="nap-tile__actions"><button type="button" class="btn primary" data-act="nap-save">Fertig</button><button type="button" class="btn" data-act="nap-cancel">Verwerfen</button></div>`;
  }
  const result =
    !s && last
      ? `<div class="nap-tile__result"><p class="nap-tile__title">Heute ${esc(last.startTime)}–${esc(last.endTime)} · ${F(last.durationMin)} min${last.feel ? ` · Gefühl ${last.feel}/5` : ""}</p>${
          last.rmssdBefore != null || last.pnn50Before != null
            ? `<div class="nap-tile__grid"><div><span class="muted small">RMSSD</span><b>${last.rmssdBefore != null ? F(last.rmssdBefore) : "–"} → ${last.rmssdAfter != null ? F(last.rmssdAfter) : "–"} ms</b></div><div><span class="muted small">pNN50</span><b>${last.pnn50Before != null ? F(last.pnn50Before) : "–"} → ${last.pnn50After != null ? F(last.pnn50After) : "–"} %</b></div></div>`
            : `<p class="muted small">Ohne Brustgurt-Messung. Eingetragen unter Sleep.</p>`
        }</div>`
      : "";
  return `<section class="card card--recovery nap-tile" id="nap-tile" aria-labelledby="nap-tile-title"><div class="card__head"><h3 class="card__title" id="nap-tile-title">Powernap</h3></div>
    ${body}${result}
    <details class="ov-more"><summary>Nach Studienlage</summary><p class="muted small">20–30 min zwischen 13 und 15 Uhr; nach sehr kurzer Nacht bis 90 min. Ende spätestens 7 h vor der üblichen Schlafenszeit, 30 min Abstand zum Training (Schlafträgheit). Mit Brustgurt misst die Kachel RMSSD und pNN50 vorher und nachher – im Liegen, je 3 Minuten.</p></details>
    ${magazineLinkHtml(NAP_MAGAZINE_ID)}</section>`;
}

async function persistLogs() {
  try {
    await X.store.set("logs", X.S.logs);
  } catch (e) {
    X.toast("Speichern auf dem Gerät fehlgeschlagen: " + e.message, true);
  }
}

function chime() {
  try {
    unlockAudio();
    const ctx = audioCtx;
    if (!ctx) return;
    [0, 0.25, 0.5].forEach((at, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = i === 2 ? 988 : 784;
      gain.gain.value = 0.2;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + at);
      osc.stop(ctx.currentTime + at + 0.18);
    });
    navigator.vibrate?.([300, 150, 300]);
  } catch {
    /* ohne Ton */
  }
}

let barEl = null;
let lastChime = 0;

/** Wecker-Leiste unten auf jeder Ansicht, solange ein Nap läuft; klingelt zur Weckzeit. */
export function renderNapBar() {
  if (typeof document === "undefined") return;
  const s = napSession();
  if (!barEl) {
    barEl = document.getElementById("napbar");
    if (!barEl) {
      barEl = document.createElement("div");
      barEl.id = "napbar";
      barEl.className = "napbar";
      document.body.appendChild(barEl);
      // Die Leiste liegt außerhalb von #app: Klicks selbst behandeln
      barEl.addEventListener("click", (e) => {
        if (e.target.closest?.('[data-act="nap-wake"]')) napActions["nap-wake"]();
      });
    }
  }
  if (!s || s.endedAt !== null) {
    barEl.hidden = true;
    barEl.innerHTML = "";
    return;
  }
  const left = (due(s) - Date.now()) / 1000;
  const ringing = left <= 0;
  if (ringing && Date.now() - due(s) < RING_MS && Date.now() - lastChime > 1900) {
    lastChime = Date.now();
    chime();
  }
  barEl.hidden = false;
  barEl.className = ringing ? "napbar is-over" : "napbar";
  barEl.innerHTML = `<span class="napbar__t">${ringing ? "Aufwachen – dein Powernap ist vorbei" : `Powernap ${mmss(left)}`}</span><span class="muted small">Wecker ${clockOf(due(s))}</span><button type="button" class="btn small${ringing ? " primary" : ""}" data-act="nap-wake">${ringing ? "Ich bin wach" : "Aufwachen"}</button>`;
  // Kachel mitlaufen lassen, ohne die Ansicht neu zu zeichnen
  const l = document.querySelector("[data-nap-left]");
  if (l) l.textContent = mmss(left);
  const b = document.querySelector("[data-nap-bar]");
  if (b) b.style.width = `${Math.min(100, ((Date.now() - s.startedAt) / (due(s) - s.startedAt)) * 100)}%`;
}

if (typeof window !== "undefined") setInterval(renderNapBar, 1000);

export const napActions = {
  // Aus Sleep (1.359.1): zur Powernap-Kachel unter Recovery → Erfassen springen
  "nap-goto": () => {
    X.S.pageView = "entry";
    X.go("recovery");
    setTimeout(() => document.getElementById("nap-tile")?.scrollIntoView({ behavior: "smooth", block: "start" }), 150);
  },
  "nap-min": (el) => {
    ui().minutes = Number(el.dataset.arg);
    X.rerender();
  },
  "nap-feel": async (el) => {
    ui().feel = Number(el.dataset.arg);
    X.rerender();
    // Sofort speichern (1.359.3, wie PC 1.0.427): gespeicherten Nap gleich ändern
    if (napSession()?.savedId) await storeNap(false);
  },
  "nap-strap": (el) => {
    const which = el.dataset.arg;
    ui().strap = which;
    strapFor(
      (r) => {
        const u = ui();
        u.strap = null;
        if (which === "before") u.before = valuesOf(r);
        else {
          const s = napSession();
          if (s) setSession({ ...s, after: valuesOf(r) });
          if (s?.savedId) void storeNap(false);
        }
        X.rerender();
      },
      { vo2: false },
    );
    X.rerender();
  },
  "nap-before-drop": () => {
    ui().before = null;
    X.rerender();
  },
  "nap-start": () => {
    unlockAudio();
    const u = ui();
    let advice = null;
    try {
      advice = verdictData(buildDb(), today()).nap;
    } catch {
      advice = null;
    }
    const minutes = u.minutes ?? advice?.recommendMin ?? 30;
    setSession({ date: today(), startedAt: Date.now(), plannedMin: minutes, before: u.before, endedAt: null, after: null });
    u.strap = null;
    X.rerender();
  },
  "nap-wake": async () => {
    const s = napSession();
    if (!s) return;
    setSession({ ...s, endedAt: Math.min(Date.now(), due(s)) });
    X.rerender();
    // Sofort speichern (1.359.3, wie PC 1.0.427): Nap gleich nach dem Aufwachen speichern
    if (!s.savedId) await storeNap(false);
  },
  "nap-cancel": async () => {
    const s = napSession();
    // Verwerfen nach dem Aufwachen: schon gespeicherten Nap wieder entfernen
    if (s?.savedId) {
      L.removeEntry(X.S.catalog, X.S.logs, "naps", s.savedId);
      await persistLogs();
    }
    setSession(null);
    const u = ui();
    u.strap = null;
    u.feel = null;
    X.rerender();
  },
  "nap-save": () => storeNap(true),
};

/** Nap speichern; `close`: Kachel danach zurücksetzen („Fertig“), sonst ID merken (1.359.3). */
async function storeNap(close) {
  {
    const s = napSession();
    if (!s) return;
    const u = ui();
    const end = s.endedAt ?? Math.min(Date.now(), due(s));
    const startTime = clockOf(s.startedAt);
    let endTime = clockOf(end);
    if (startTime === endTime) endTime = clockOf(end + 60_000);
    const res = L.saveNap(
      buildDb(),
      X.S.logs,
      {
        id: s.savedId ?? null,
        date: s.date,
        startTime,
        endTime,
        notes: "Powernap",
        plannedMin: s.plannedMin,
        feel: u.feel,
        rmssdBefore: s.before?.rmssd ?? null,
        pnn50Before: s.before?.pnn50 ?? null,
        hrBefore: s.before?.hr ?? null,
        rmssdAfter: s.after?.rmssd ?? null,
        pnn50After: s.after?.pnn50 ?? null,
        hrAfter: s.after?.hr ?? null,
      },
      { uuid: X.uuid, now: new Date() },
    );
    if (res.errors) return X.toast(`Nap nicht gespeichert: ${Object.values(res.errors).join(" ")}`, true);
    await persistLogs();
    if (!close) {
      const now = napSession();
      if (now && now.startedAt === s.startedAt) setSession({ ...now, savedId: res.row.id });
      X.toast("Nap gespeichert.");
      return X.rerender();
    }
    setSession(null);
    X.S.napTile = { minutes: null, before: null, strap: null, feel: null };
    X.toast("Nap gespeichert.");
    X.rerender();
  }
}

/**
 * Schlafträgheit (1.359.0, wie PC `useNapInertia`): Nap endete vor weniger als 30 min → { endTime, left }
 * für den Hinweis in der Startkarte unter Training.
 */
export function napInertia(db, t) {
  const ends = (db.naps ?? []).filter((r) => r.date === t).map((r) => r.end_time);
  const s = napSession();
  if (s?.endedAt) ends.push(clockOf(s.endedAt));
  const d = new Date();
  return A().inertiaLeft(
    ends.map((endTime) => ({ endTime })),
    d.getHours() * 60 + d.getMinutes(),
  );
}
