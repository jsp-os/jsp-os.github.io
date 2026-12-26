// Jumyō Stark Prinzip Mobil – Alkohol (1.266.0, wie PC 1.0.329, Wunsch des Nutzers 09.12.2026).
//
// Karte „Alkohol“ in Overview und Tagebuch: Getränke des Tages eintragen, ändern und löschen, dazu der Verlauf des
// Blutalkohols als Modellrechnung (D.alcohol). Sleep: „Alkohol vor dem Schlafen“. iCoach.me → Widgets: reine
// Simulation. Mit „Ich lebe alkoholfrei“ (Settings → Profil) bleibt alles ausgeblendet. Daten: alcoholdata.js.

import * as D from "./pcdomain.js";
import * as P from "./pcdb.js";
import * as AL from "./alcoholdata.js";
import * as PS from "./pcsettings.js";
import { X, buildDb, today } from "./diary.js";
import { autoAttrs, autoSaveHtml } from "./autosave.js";

const A = () => D.alcohol;
const esc = (v) => X.esc(v);
const F = (v, d = 0) => D.formatNumber(v, d);
const nowClock = () => {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

/** „Ich lebe alkoholfrei“ gesetzt? */
export function alcoholFree(db = null) {
  try {
    const d = db ?? buildDb();
    return D.coreValues.isAlcoholFree(d.settings.get(D.coreValues.ALCOHOL_FREE_KEY) ?? null);
  } catch {
    return false;
  }
}

function settings(db) {
  return A().parseAlcoholSettings(db?.settings?.get(A().ALCOHOL_SETTINGS_KEY) ?? null);
}

/** Körperwerte: Profil und letztes Gewicht bis zum Tag */
export function alcoholBody(db, date) {
  const p = db?.profile ?? null;
  const w = db ? P.latestMeasurement(db, P.WEIGHT_METRIC_ID, date) : null;
  const birth = p?.birth_date ?? (p?.birth_year ? `${p.birth_year}-07-01` : null);
  return {
    weightKg: w ? Number(w.value) : null,
    heightCm: p?.height_cm ? Number(p.height_cm) : null,
    ageYears: A().ageOn(birth, date),
    sex: p?.sex ?? null,
  };
}

const dayList = (date) => AL.alcoholOn(X.S.catalog, X.S.alcohol, date);

/** Getränke des Tages plus Vortage (Rest vom Vortag) */
export function alcoholWithCarry(date) {
  const previous = Array.from({ length: A().CARRY_DAYS }, (_, k) => dayList(D.addDaysIso(date, -(k + 1))));
  return A().withPreviousAlcohol(dayList(date), previous);
}

// ------------------------------------------------------------------ Diagramm

export function alcoholChart(t, { now = null, marker = null } = {}) {
  const W = 340;
  const H = 170;
  const L = 34;
  const R = 8;
  const T = 10;
  const B = 22;
  const end = Math.max(t.clearedOffset ?? 0, marker?.offset ?? 0);
  const span = Math.min(36 * 60, Math.max(1440, Math.ceil((end + 60) / 180) * 180));
  const peak = Math.max(t.peak?.perMille ?? 0, t.carryPerMille);
  const max = [0.6, 0.8, 1, 1.5, 2, 2.5, 3, 4].find((s) => s >= peak) ?? Math.ceil(peak);
  const x = (o) => L + (o / span) * (W - L - R);
  const y = (v) => T + (1 - Math.min(v, max) / max) * (H - T - B);
  const pts = [];
  for (let m = 0; m <= span; m += 5) pts.push(`${x(m).toFixed(1)},${y(A().perMilleAt(t, m)).toFixed(1)}`);
  const line = `M${pts.join(" L")}`;
  const ticks = [];
  for (let o = 0; o <= span; o += span > 1440 ? 540 : 360) ticks.push(o);
  const clock = (o) => (o > 0 && o % 1440 === 0 ? "24:00" : D.caffeine.formatClock(o));
  const nowV = now !== null && now >= 0 && now <= span ? A().perMilleAt(t, now) : null;
  return `<svg class="pc-chart alc-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Blutalkohol über den Tag (Modellrechnung)">
    ${[0, max / 2, max].map((v) => `<line x1="${L}" x2="${W - R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" class="grid"/><text x="${L - 4}" y="${(y(v) + 3).toFixed(1)}" text-anchor="end">${F(v, v < 1 ? 1 : 0)}</text>`).join("")}
    ${A().LIMIT_PER_MILLE <= max ? `<line x1="${L}" x2="${W - R}" y1="${y(0.5).toFixed(1)}" y2="${y(0.5).toFixed(1)}" class="alc-chart__limit"/><text x="${W - R}" y="${(y(0.5) - 3).toFixed(1)}" text-anchor="end" class="alc-chart__limit-label">0,5 ‰</text>` : ""}
    <path d="${line} L${x(span).toFixed(1)},${y(0)} L${x(0)},${y(0)} Z" class="alc-chart__area"/>
    <path d="${line}" class="alc-chart__line"/>
    ${marker && marker.offset <= span ? `<line x1="${x(marker.offset).toFixed(1)}" x2="${x(marker.offset).toFixed(1)}" y1="${T}" y2="${H - B}" class="level-now"/><text x="${x(marker.offset).toFixed(1)}" y="${T + 8}" text-anchor="middle" class="level-now__label">${esc(marker.label)}</text>` : ""}
    ${nowV !== null ? `<line x1="${x(now).toFixed(1)}" x2="${x(now).toFixed(1)}" y1="${T}" y2="${H - B}" class="cf-now"/><circle cx="${x(now).toFixed(1)}" cy="${y(nowV).toFixed(1)}" r="3.5" class="cf-now__dot"/>` : ""}
    ${ticks.map((o) => `<text x="${x(o).toFixed(1)}" y="${H - 6}" text-anchor="${o === 0 ? "start" : o === span ? "end" : "middle"}">${clock(o)}</text>`).join("")}
  </svg>`;
}

const cap = (s) => s.replace(/^./, (c) => c.toUpperCase());

function metricsHtml(t, now = null) {
  return `<div class="level-metrics">
    ${now !== null ? `<div><span class="muted small">Jetzt (Modell)</span><strong class="level-big">${esc(F(A().perMilleAt(t, now), 2))} ‰</strong></div>` : ""}
    ${t.peak ? `<div><span class="muted small">Höchstwert ${esc(A().formatAlcoholTime(t.peak.offset))}</span><strong${now === null ? ' class="level-big"' : ""}>${esc(F(t.peak.perMille, 2))} ‰</strong></div>` : ""}
    <div><span class="muted small">Getrunken</span><strong>${esc(A().formatGrams(t.totalGrams))} Alkohol</strong></div>
    ${t.totalGrams > 0 ? `<div><span class="muted small">Energie</span><strong>${esc(F(t.kcal, 0))} kcal</strong></div>` : ""}
    ${t.carryPerMille > 0 ? `<div><span class="muted small">vom Vortag um 00:00 Uhr</span><strong>${esc(F(t.carryPerMille, 2))} ‰</strong></div>` : ""}
    ${t.belowLimitOffset !== null ? `<div><span class="muted small">unter 0,5 ‰</span><strong>${esc(cap(A().formatAlcoholTime(t.belowLimitOffset)))}</strong></div>` : ""}
    ${t.clearedOffset !== null ? `<div><span class="muted small">wieder bei 0,0 ‰</span><strong>${esc(cap(A().formatAlcoholTime(t.clearedOffset)))}</strong></div>` : ""}
  </div>`;
}

/** Erklärung (hinter dem ⓘ) wie `alcoholNote` am PC */
function noteText(t) {
  const d = t.distribution;
  const how =
    d.method === "watson"
      ? `Körperwasser nach Watson aus Gewicht (${F(d.weightKg, 1)} kg), Größe, Alter und Geschlecht (Faktor ${F(d.r, 2)})`
      : d.method === "widmark"
        ? `Widmark-Faktor ${F(d.r, 2)} mit ${F(d.weightKg, 1)} kg (für Watson fehlen Größe oder Geburtsdatum im Profil)`
        : `Widmark-Faktor ${F(d.r, 2)} mit angenommenen 75 kg (kein Gewicht erfasst)`;
  return `Modellrechnung, keine Messung und keine Aussage zur Fahrtüchtigkeit. ${how}. Aufnahme über 40 Minuten (nüchtern) bzw. 90 Minuten (zum Essen), davon kommen 90 % bzw. 80 % im Blut an. Abbau ${F(t.betaPerHour, 2)} ‰ je Stunde. Gramm Alkohol = ml × Vol-% × 0,789 / 100, 7 kcal je Gramm.`;
}

function effectsHtml() {
  return `<div class="muted small card-info alc-effects"><strong>Was Alkohol bewirkt:</strong><ul>${A()
    .ALCOHOL_EFFECTS.map((e) => `<li><b>${esc(e.area)}:</b> ${esc(e.text)}</li>`)
    .join("")}</ul><p>${esc(A().ALCOHOL_SOURCES)}</p></div>`;
}

// ------------------------------------------------------------------ Karte (Overview und Tagebuch)

const drinkOptions = (sel) =>
  A()
    .ALCOHOL_DRINKS.map((d) => `<option value="${esc(d.id)}" ${d.id === sel ? "selected" : ""}>${esc(d.id === "custom" ? d.label : `${d.label} · ${F(d.abv, 1)} %`)}</option>`)
    .join("");

function formHtml(f) {
  // Sofort speichern (1.359.5, wie PC 1.0.428): neuer Eintrag, sobald er vollständig ist
  const mode = f.id ? "edit" : "new";
  return `<div class="alc-form" ${autoAttrs("alc", mode)}>
    <div class="field"><label for="alc-drink">Getränk</label><select id="alc-drink" data-alcf="drinkId">${drinkOptions(f.drinkId)}</select></div>
    ${f.drinkId === "custom" ? `<div class="field"><label for="alc-label">Bezeichnung</label><input id="alc-label" data-alcf="label" value="${esc(f.label)}"></div>` : ""}
    <div class="alc-form__grid">
      <div class="field"><label for="alc-time">Uhrzeit</label><input id="alc-time" type="time" data-alcf="time" value="${esc(f.time)}"></div>
      <div class="field"><label for="alc-ml">Menge (ml)</label><input id="alc-ml" inputmode="decimal" data-alcf="ml" required value="${esc(f.ml)}"></div>
      <div class="field"><label for="alc-abv">Vol-%</label><input id="alc-abv" inputmode="decimal" data-alcf="abv" required value="${esc(f.abv)}"></div>
    </div>
    <label class="check-row"><input type="checkbox" data-alcf="withFood" ${f.withFood ? "checked" : ""}> zum Essen getrunken</label>
    ${f.error ? `<p class="field-error">${esc(f.error)}</p>` : ""}
    ${autoSaveHtml("alc-save", { finish: false, mode, note: f.id ? null : "Wird beim Ändern eines Feldes automatisch eingetragen – oder gleich so:" })}
    <div class="row">${f.id ? `<button class="btn sm primary" data-act="alc-done">Fertig</button>` : `<button class="btn sm primary" data-act="alc-save">Eintragen</button><button class="btn sm" data-act="alc-cancel">Abbrechen</button>`}</div>
  </div>`;
}

/**
 * Inhalt der Karte „Alkohol“ für einen Tag: { body, empty } oder null bei „alkoholfrei“.
 * `now` = Minute ab 00:00 am heutigen Tag, sonst null.
 */
export function alcoholDayBody(date, now = null) {
  let db = null;
  try {
    db = buildDb();
  } catch {
    db = null;
  }
  if (alcoholFree(db)) return null;
  const list = dayList(date);
  const t = A().alcoholTimeline(alcoholWithCarry(date), alcoholBody(db, date), settings(db).betaPerHour);
  const f = X.S.alcForm?.date === date ? X.S.alcForm : null;
  const has = Boolean(t.peak) || t.carryPerMille > 0;
  let workouts = [];
  try {
    workouts = (db?.workouts ?? []).filter((w) => w.date === date).map((w) => ({ title: w.title, startTime: w.start_time ?? null, durationMin: w.duration_min ?? null }));
  } catch {
    workouts = [];
  }
  const train = A().afterTrainingNote(list, workouts);
  const rows = list
    .map(
      (i) => `<li class="alc-row"><span class="alc-row__time">${esc(i.time)}</span><span class="alc-row__name">${esc(i.label)}${i.withFood ? " · zum Essen" : ""}<span class="muted small">${esc(F(i.ml, 0))} ml · ${esc(F(i.abv, 1))} % · ${esc(A().formatGrams(i.grams))}</span></span>
        <button class="btn sm ghost" data-act="alc-edit" data-arg="${esc(i.id)}" aria-label="${esc(i.label)} bearbeiten">Ändern</button><button class="btn sm ghost" data-act="alc-del" data-arg="${esc(i.id)}" aria-label="${esc(i.label)} löschen">✕</button></li>`,
    )
    .join("");
  const body = `<div class="alc-day" data-alc-date="${esc(date)}">
    ${rows ? `<ul class="alc-list">${rows}</ul>` : ""}
    ${f ? formHtml(f) : `<button class="btn sm" data-act="alc-open" data-arg="${esc(date)}">＋ Getränk eintragen</button>`}
    ${train ? `<p class="alc-train small" role="note">${esc(train)}</p>` : ""}
    ${has ? `${metricsHtml(t, now)}${alcoholChart(t, { now })}` : `<p class="muted">${now !== null ? "Heute" : "An diesem Tag"} kein Alkohol – weder eingetragen noch vom Vortag übrig.</p>`}
    <p class="muted small card-info">${esc(noteText(t))}</p>
    ${effectsHtml()}
  </div>`;
  return { body, empty: !has && !f };
}

/** Nutrition → Tagebuch: Karte „Alkohol“ unter Koffein; null bei „alkoholfrei“. */
export function diaryAlcoholCardHtml(date, now = null) {
  const c = alcoholDayBody(date, now);
  if (!c) return null;
  return `<section class="card card--nutrition alc-card"><div class="card__head"><h3>Alkohol</h3><span class="tag">Modellrechnung</span></div>${c.body}</section>`;
}

// ------------------------------------------------------------------ Sleep

/** Sleep → „Alkohol vor dem Schlafen“ für die letzte erfasste Nacht (`logs` neueste zuerst); null bei „alkoholfrei“. */
export function sleepAlcoholHtml(logs, todayIso) {
  let db = null;
  try {
    db = buildDb();
  } catch {
    db = null;
  }
  if (alcoholFree(db)) return null;
  const log = logs[0] ?? null;
  const night = log?.date ?? todayIso;
  const evening = D.addDaysIso(night, -1);
  const late = dayList(night)
    .filter((i) => (D.caffeine.parseClock(i.time) ?? 9999) < 6 * 60)
    .map((i) => ({ ...i, dayOffset: 1 }));
  const t = A().alcoholTimeline([...alcoholWithCarry(evening), ...late], alcoholBody(db, evening), settings(db).betaPerHour);
  const bed = log ? (D.caffeine.fallAsleepClock(log.bedTime, Number(log.sleepLatencyMin)) ?? "23:00") : "23:00";
  const clock = D.caffeine.parseClock(bed) ?? 23 * 60;
  const sleepAt = clock < 12 * 60 ? clock + 1440 : clock;
  const at = A().perMilleAt(t, sleepAt);
  const body =
    t.peak || t.carryPerMille > 0
      ? `<div class="level-metrics">
      <div><span class="muted small">beim Einschlafen (${esc(bed)} Uhr)</span><strong class="level-big">${esc(F(at, 2))} ‰</strong></div>
      ${t.peak ? `<div><span class="muted small">Höchstwert ${esc(A().formatAlcoholTime(t.peak.offset))}</span><strong>${esc(F(t.peak.perMille, 2))} ‰</strong></div>` : ""}
      ${t.clearedOffset !== null ? `<div><span class="muted small">${t.clearedOffset > sleepAt ? "abgebaut erst im Schlaf" : "abgebaut vor dem Einschlafen"}</span><strong>${esc(A().formatAlcoholTime(t.clearedOffset).replace(/^um /, ""))}</strong></div>` : ""}
    </div>${alcoholChart(t, { marker: { offset: sleepAt, label: "Schlaf" } })}`
      : `<p class="muted">Am Abend vor dieser Nacht kein Alkohol eingetragen.</p>`;
  return `<section class="card card--sleep"><div class="wo-head"><h3>Alkohol vor dem Schlafen</h3><span class="tag">${log ? `Nacht zum ${esc(D.formatDate(night))}` : "Letzte Nacht"}</span></div>
    ${body}
    <p class="muted small card-info">Alkohol im Blut beim Einschlafen verkürzt vor allem den REM-Schlaf in der ersten Nachthälfte und hebt den Ruhepuls. ${esc(noteText(t))}</p>
  </section>`;
}

// ------------------------------------------------------------------ iCoach.me → Widgets (Simulation)

/** Alkohol-Simulation: nichts wird gespeichert; null bei „alkoholfrei“. */
export function alcoholWidgetHtml() {
  let db = null;
  try {
    db = buildDb();
  } catch {
    db = null;
  }
  // Seit 1.303.4 (wie PC 1.0.364) auch mit „Ich lebe alkoholfrei“: reines Simulationstool unter iCoach.me → Widgets
  const free = alcoholFree(db);
  const S = X.S;
  const f = S.alcSimForm ?? { drinkId: "beer-500", label: "", time: nowClock(), ml: "500", abv: "5", withFood: false };
  S.alcSimForm = f;
  const sim = S.alcSim ?? [];
  const body = alcoholBody(db, today());
  const w = D.parseDecimal(S.alcSimWeight ?? "");
  const used = { ...body, weightKg: w >= 30 && w <= 300 ? w : body.weightKg };
  const beta = settings(db).betaPerHour;
  const t = A().alcoholTimeline(sim, used, beta);
  const betas = [];
  for (let k = 0; k <= 10; k++) betas.push(Math.round((0.1 + k / 100) * 100) / 100);
  return `<section class="card cf-card alc-widget">
    <div class="wo-head"><h3>Alkohol-Simulation</h3><span class="tag">nichts wird gespeichert</span></div>
    <p class="muted small card__note">Nur zum Ausprobieren. Echte Getränke trägst du im Tagebuch oder in der Overview (Karte „Alkohol“) ein.</p>
    ${free ? `<p class="muted small card__note">Du lebst alkoholfrei – deshalb bleibt Alkohol in Overview, Tagebuch und Sleep ausgeblendet. Diese Simulation steht trotzdem zum Ausprobieren bereit.</p>` : ""}
    <div class="alc-form">
      <div class="field"><label for="alc-sim-drink">Getränk</label><select id="alc-sim-drink" data-alcs="drinkId">${drinkOptions(f.drinkId)}</select></div>
      <div class="alc-form__grid">
        <div class="field"><label for="alc-sim-time">Uhrzeit</label><input id="alc-sim-time" type="time" data-alcs="time" value="${esc(f.time)}"></div>
        <div class="field"><label for="alc-sim-ml">Menge (ml)</label><input id="alc-sim-ml" inputmode="decimal" data-alcs="ml" value="${esc(f.ml)}"></div>
        <div class="field"><label for="alc-sim-abv">Vol-%</label><input id="alc-sim-abv" inputmode="decimal" data-alcs="abv" value="${esc(f.abv)}"></div>
      </div>
      <label class="check-row"><input type="checkbox" data-alcs="withFood" ${f.withFood ? "checked" : ""}> zum Essen</label>
      ${f.error ? `<p class="field-error">${esc(f.error)}</p>` : ""}
      <button class="btn block" data-act="alc-sim-add">Hinzufügen</button>
    </div>
    <div class="alc-form__grid">
      <div class="field"><label for="alc-sim-weight">Gewicht (kg)</label><input id="alc-sim-weight" inputmode="decimal" data-alcs="weight" placeholder="75 (angenommen)" value="${esc(S.alcSimWeight ?? (body.weightKg !== null ? String(body.weightKg).replace(".", ",") : ""))}"></div>
      <div class="field"><label for="alc-sim-beta">Abbau je Stunde</label><select id="alc-sim-beta" data-alcs="beta">${betas.map((b) => `<option value="${b}" ${b === beta ? "selected" : ""}>${F(b, 2)} ‰</option>`).join("")}</select></div>
    </div>
    ${sim.length ? `<ul class="alc-list">${sim.map((d, k) => `<li class="alc-row"><span class="alc-row__time">${esc(d.time)}</span><span class="alc-row__name">${esc(d.label)}${d.withFood ? " · zum Essen" : ""}<span class="muted small">${esc(F(d.ml, 0))} ml · ${esc(F(d.abv, 1))} % · ${esc(A().formatGrams(d.grams))}</span></span><button class="btn sm ghost" data-act="alc-sim-del" data-arg="${k}" aria-label="Aus der Simulation entfernen">✕</button></li>`).join("")}</ul>` : ""}
    ${metricsHtml(t)}${alcoholChart(t)}
    <p class="muted small card-info">${esc(noteText(t))}</p>
    ${effectsHtml()}
  </section>`;
}

// ------------------------------------------------------------------ Aktionen und Eingaben

/** Einstellung speichern (geht mit dem Abgleich an den PC, wie goalsparity.js) */
async function putSetting(key, value) {
  X.S.pcsettings = PS.normSync(X.S.pcsettings);
  const changed = PS.setSetting(X.S.pcsettings, key, value, buildDb().settings.get(key) ?? null);
  if (changed) await X.store.set("pcsettings", X.S.pcsettings);
  return changed;
}

async function persist() {
  try {
    await X.store.set("alcohol", X.S.alcohol);
  } catch (e) {
    X.toast("Speichern auf dem Gerät fehlgeschlagen: " + e.message, true);
  }
}

const defaultForm = (date) => ({ date, id: null, drinkId: "beer-500", label: "", time: date === today() ? nowClock() : "20:00", ml: "500", abv: "5", withFood: false, error: "" });

export const alcoholActions = {
  "alc-open": (el) => {
    X.S.alcForm = defaultForm(el.dataset.arg);
    X.rerender();
  },
  "alc-cancel": () => {
    X.S.alcForm = null;
    X.rerender();
  },
  "alc-edit": (el) => {
    const date = el.closest("[data-alc-date]")?.dataset.alcDate ?? today();
    const i = dayList(date).find((x) => x.id === el.dataset.arg);
    if (!i) return;
    X.S.alcForm = { date, id: i.id, drinkId: i.drinkId, label: i.label, time: i.time, ml: String(i.ml).replace(".", ","), abv: String(i.abv).replace(".", ","), withFood: i.withFood, error: "" };
    X.rerender();
  },
  "alc-del": async (el) => {
    const date = el.closest("[data-alc-date]")?.dataset.alcDate ?? today();
    const i = dayList(date).find((x) => x.id === el.dataset.arg);
    if (!i || !X.confirmTwice(el, "Wirklich löschen?")) return;
    AL.deleteAlcohol(X.S.catalog, X.S.alcohol, i.id);
    await persist();
    X.toast(`${i.label} um ${i.time} Uhr gelöscht.`);
    X.rerender();
  },
  "alc-save": async () => {
    const f = X.S.alcForm;
    if (!f) return;
    const drink = A().findAlcoholDrink(f.drinkId);
    const input = { date: f.date, time: f.time, drinkId: f.drinkId, label: f.drinkId === "custom" ? f.label : f.label || drink?.label || "", ml: D.parseDecimal(f.ml), abv: D.parseDecimal(f.abv), withFood: f.withFood };
    let id = f.id;
    try {
      if (f.id) AL.updateAlcohol(X.S.catalog, X.S.alcohol, f.id, input);
      else id = AL.addAlcohol(X.S.alcohol, input, { uuid: () => X.uuid() });
    } catch (e) {
      // Neuer Eintrag: still warten, bis er vollständig ist
      if (X.S.autosaving && !f.id) return;
      f.error = e.message;
      return X.rerender();
    }
    await persist();
    if (X.S.autosaving) {
      // Offen bleiben; ab jetzt bearbeitet das Formular den Eintrag
      f.id = id;
      f.error = "";
      return X.rerender();
    }
    X.S.alcForm = null;
    X.toast(`${input.label} um ${input.time} Uhr gespeichert (${A().formatGrams(AL.gramsOf(input.ml, input.abv))} Alkohol).`);
    X.rerender();
  },
  "alc-done": () => {
    X.S.alcForm = null;
    X.rerender();
  },
  "alc-sim-add": () => {
    const f = X.S.alcSimForm;
    if (!f) return;
    const r = A().buildAlcoholIntake({ drinkId: f.drinkId, label: f.label, time: f.time, ml: f.ml, abv: f.abv, withFood: f.withFood });
    if (!r.ok) {
      f.error = Object.values(r.errors)[0] ?? "Bitte die Eingaben prüfen.";
      return X.rerender();
    }
    f.error = "";
    X.S.alcSim = [...(X.S.alcSim ?? []), r.intake].sort((a, b) => a.time.localeCompare(b.time));
    X.rerender();
  },
  "alc-sim-del": (el) => {
    X.S.alcSim = (X.S.alcSim ?? []).filter((_, k) => k !== Number(el.dataset.arg));
    X.rerender();
  },
};

/** Änderungen in Formularfeldern; true = behandelt. */
export function alcoholChange(el) {
  const k = el.dataset?.alcf;
  if (k && X.S.alcForm) {
    const f = X.S.alcForm;
    f[k] = k === "withFood" ? el.checked : el.value;
    if (k === "drinkId") {
      const d = A().findAlcoholDrink(el.value);
      if (d) {
        f.ml = String(d.ml);
        f.abv = String(d.abv).replace(".", ",");
        f.label = "";
      }
      X.rerender();
    }
    return true;
  }
  const s = el.dataset?.alcs;
  if (s) {
    if (s === "weight") X.S.alcSimWeight = el.value;
    else if (s === "beta") {
      const v = Number(el.value);
      void putSetting(A().ALCOHOL_SETTINGS_KEY, A().serializeAlcoholSettings({ betaPerHour: v })).then(() => X.rerender());
      return true;
    } else {
      const f = X.S.alcSimForm;
      f[s] = s === "withFood" ? el.checked : el.value;
      if (s === "drinkId") {
        const d = A().findAlcoholDrink(el.value);
        if (d) {
          f.ml = String(d.ml);
          f.abv = String(d.abv).replace(".", ",");
        }
      }
    }
    X.rerender();
    return true;
  }
  return false;
}
