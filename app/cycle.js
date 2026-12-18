// Jumyō Stark Prinzip Mobil – Health → Zyklus (1.213.0 unter Superhuman, seit 1.270.0 unter Health; wie PC 1.0.280/1.0.334 `CycleTab.tsx`): Heute (Zyklustag,
// Phase, nächste Periode, fruchtbares Fenster, Verhütung), Tag erfassen (Blutung, Produkte, Schmerz,
// Symptome, Befinden, Basaltemperatur, Schleim, Tests, Notiz), Kalender, Auffälligkeiten (FIGO), Zyklen,
// Verknüpfungen je Phase, Labor mit Zyklustag, Medikamente im Zyklus und das Profil (Verhütung,
// Lebensphase, Diagnosen; Einstellung `ui.cycle_profile`). Rechnung: `D.cycle` (domain/cycle.ts).
// Daten: `cycle_day` vom PC plus Handy-Einträge (superdata.js), gehen mit „An den PC senden“ zurück.
import * as SD from "./superdata.js";
import * as D from "./pcdomain.js";
import * as B from "./bodydata.js";
import * as H from "./healthdata.js";
import * as PS from "./pcsettings.js";
import { buildDb, today } from "./diary.js";
import { X, esc, persist } from "./super.js";
import { autoAttrs, autoSaveHtml } from "./autosave.js";

const C = () => D.cycle;
const F = (v, d = 0) => (v === null || v === undefined ? "–" : D.formatNumber(v, d));
const fd = (d) => D.formatDate(d);
const RHR = "00000000-0000-7000-8000-000000000018";
const HRV = "00000000-0000-7000-8000-000000000019";
const PHASES = ["menstrual", "follicular", "ovulatory", "luteal"];

export function cycleProfile() {
  return C().parseCycleProfile(PS.effective(X.S.catalog, X.S.pcsettings, C().CYCLE_PROFILE_KEY));
}

/** Reiter sichtbar? Bei „weiblich“ im Profil, sonst nach Schalter. */
export function cycleVisible() {
  if (!D.cycle) return false;
  const sex = buildDb().profile?.sex ?? null;
  return C().cycleTabVisible(sex, cycleProfile());
}

const days = () => SD.cycleDaysOf(X.S.catalog, X.S.super);

function calc() {
  const t = today();
  const list = days();
  const profile = cycleProfile();
  const db = buildDb();
  const p = db.profile ?? {};
  const age = p.birth_date ? D.ageOn(p.birth_date, t) : p.birth_year ? Number(t.slice(0, 4)) - Number(p.birth_year) : null;
  const cs = C().cycles(list);
  const prediction = C().predictCycle(cs, profile);
  const since28 = C().addDays(t, -27);
  const workouts28 = (db.workouts ?? []).filter((w) => w.date >= since28 && w.date <= t && w.status === "done").length;
  return {
    t,
    list,
    profile,
    cs,
    prediction,
    byDate: new Map(list.map((d) => [d.date, d])),
    stats: C().cycleStats(cs),
    flags: C().cycleFlags({ days: list, cycles: cs, profile, today: t, age, pregnantOrLactating: Boolean(p.life_phase), trainingHeavy: workouts28 >= 20 }),
    contra: C().contraceptionStatus(profile, t),
    consent: D.goalAdvice.parseConsent(PS.effective(X.S.catalog, X.S.pcsettings, D.goalAdvice.AI_CONSENT_KEY)) !== null,
  };
}

const info = (c, d) => C().dayInfo(d, c.cs, c.prediction);
const phaseLabel = (i) => (i.phase ? C().PHASE_LABELS[i.phase] + (i.estimated && i.phase !== "menstrual" ? " (geschätzt)" : "") : "–");

function draftFor(c, date) {
  const S = X.S;
  if (S.cycleDraft?.date === date) return S.cycleDraft;
  const d = c.byDate.get(date);
  S.cycleDraft = d ? C().cycleToDraft(d) : C().emptyCycleDraft(date);
  S.cycleErrors = {};
  return S.cycleDraft;
}

function todayCard(c) {
  const i = info(c, c.t);
  const p = c.prediction;
  return `<section class="card"><div class="wo-head"><h3>Heute</h3><span class="muted small">${fd(c.t)}</span></div>
    ${
      i.cycleDay === null
        ? `<p class="muted">Noch keine Periode erfasst. Trage unten den ersten Tag deiner letzten Periode ein.</p>`
        : `<dl class="cycle-facts"><dt>Zyklustag</dt><dd>${i.cycleDay}</dd><dt>Phase</dt><dd>${esc(phaseLabel(i))}</dd>
          ${p ? `<dt>Nächste Periode</dt><dd>um den ${fd(p.nextStart)} (± ${p.spread} Tage)</dd>` : ""}
          ${p?.ovulation ? `<dt>Fruchtbares Fenster</dt><dd>${fd(p.fertileFrom)} – ${fd(p.fertileTo)} (geschätzt, kein Verhütungsersatz)</dd>` : ""}</dl>`
    }
    ${c.contra ? `<p class="cycle-contra ${c.contra.due ? "is-due" : ""}">${esc(c.contra.text)}${c.contra.due ? ` ${esc(c.contra.due)}` : ""}</p>` : ""}
    ${
      p
        ? `<p class="muted small">Grundlage: ${p.basis === "cycles" ? `mittlere Länge deiner letzten ${c.stats.count} Zyklen (${p.lengthUsed} Tage)` : p.basis === "profile" ? `deine Angabe ${p.lengthUsed} Tage` : "28 Tage (Standard, bis Zyklen erfasst sind)"}${p.ovulation === null && c.profile.contraception ? ". Unter hormoneller Verhütung ohne Eisprung-Vorhersage." : "."}</p>`
        : ""
    }</section>`;
}

function seg(name, value, options) {
  return `<div class="segmented cycle-flow" role="group" aria-label="${esc(name)}">${options
    .map(([v, l]) => `<button type="button" data-act="cycle-set" data-autosave-click data-arg="flow" data-val="${esc(v)}" class="${value === v ? "is-active" : ""}" aria-pressed="${value === v}">${esc(l)}</button>`)
    .join("")}</div>`;
}

function field(key, label, value, unit, mode = "numeric", err) {
  return `<div class="field"><label for="cy-${key}">${esc(label)}</label><div class="input-unit"><input id="cy-${key}" type="text" inputmode="${mode}" data-cycle="${key}" value="${esc(value)}" ${err ? 'aria-invalid="true"' : ""}>${unit ? `<span class="unit">${esc(unit)}</span>` : ""}</div>${err ? `<p class="field-error">${esc(err)}</p>` : ""}</div>`;
}

function select(key, label, value, options) {
  return `<div class="field"><label for="cy-${key}">${esc(label)}</label><select id="cy-${key}" data-cycle="${key}">${options
    .map(([v, l]) => `<option value="${esc(v)}" ${String(v) === String(value) ? "selected" : ""}>${esc(l)}</option>`)
    .join("")}</select></div>`;
}

const scale = (low, high) => [["", "–"], ["1", `1 – ${low}`], ["2", "2"], ["3", "3"], ["4", "4"], ["5", `5 – ${high}`]];
const pairs = (obj) => [["", "–"], ...Object.entries(obj)];

function entryCard(c) {
  const S = X.S;
  const date = S.cycleDate ?? c.t;
  const d = draftFor(c, date);
  const e = S.cycleErrors ?? {};
  const i = info(c, date);
  const groups = [...new Set(C().CYCLE_SYMPTOMS.map((s) => s.group))];
  return `<section class="card" id="cycle-entry" ${autoAttrs("cycle-day", "edit")}><div class="wo-head"><h3>Tag erfassen</h3><span class="muted small">${i.cycleDay ? `Zyklustag ${i.cycleDay} · ${esc(phaseLabel(i))}` : ""}</span></div>
    <div class="date-nav"><button class="btn sm" data-act="cycle-day" data-arg="-1" aria-label="Vorheriger Tag">‹</button>
      <input type="date" id="cy-date" value="${esc(date)}" max="${esc(c.t)}" data-cycle="date">
      <button class="btn sm" data-act="cycle-day" data-arg="1" ${date >= c.t ? "disabled" : ""} aria-label="Nächster Tag">›</button></div>
    <fieldset class="fast-group"><legend>Blutung</legend>
      ${seg("Stärke der Blutung", d.flow, [["", "Keine"], ...Object.entries(C().FLOW_LABELS)])}
      ${e.flow ? `<p class="field-error">${esc(e.flow)}</p>` : ""}
      <label class="cycle-check"><input type="checkbox" data-cycle="intermenstrual" ${d.intermenstrual ? "checked" : ""}> Zwischenblutung (außerhalb der Periode)</label>
      <div class="cycle-grid">${field("pads", "Binden", d.pads, "Stück", "numeric", e.pads)}${field("tampons", "Tampons", d.tampons, "Stück", "numeric", e.tampons)}${field("cupMl", "Tasse", d.cupMl, "ml", "decimal", e.cupMl)}
        ${select("clots", "Koagel (> 2,5 cm)", d.clots, [["", "–"], ["no", "Nein"], ["yes", "Ja"]])}${field("pain", "Schmerz", d.pain, "0–10", "numeric", e.pain)}</div>
    </fieldset>
    <fieldset class="fast-group"><legend>Symptome</legend><p class="muted small">Antippen: leicht → mittel → stark → aus</p>
      ${groups
        .map(
          (g) => `<div class="cycle-symptoms"><h4 class="cycle-symptoms__group">${esc(g)}</h4><div class="cycle-symptoms__chips">${C()
            .CYCLE_SYMPTOMS.filter((s) => s.group === g)
            .map((s) => {
              const lv = d.symptoms[s.key] ?? 0;
              return `<button type="button" class="chip cycle-chip ${lv ? `is-level-${lv}` : ""}" data-act="cycle-symptom" data-autosave-click data-arg="${esc(s.key)}" aria-pressed="${lv > 0}">${esc(s.label)}${lv ? `<span class="cycle-chip__level"> · ${esc(C().SYMPTOM_LEVELS[lv])}</span>` : ""}</button>`;
            })
            .join("")}</div></div>`,
        )
        .join("")}
      <div class="cycle-grid">${select("mood", "Stimmung", d.mood, scale("sehr schlecht", "sehr gut"))}${select("energy", "Energie", d.energy, scale("sehr niedrig", "sehr hoch"))}${select("libido", "Libido", d.libido, scale("sehr niedrig", "sehr hoch"))}</div>
    </fieldset>
    <fieldset class="fast-group"><legend>Fruchtbarkeitszeichen und Tests</legend>
      <div class="cycle-grid">${field("bbtC", "Basaltemperatur", d.bbtC, "°C", "decimal", e.bbtC)}${select("mucus", "Zervixschleim", d.mucus, pairs(C().MUCUS_LABELS))}${select("lhTest", "LH-Test", d.lhTest, pairs(C().LH_LABELS))}${select("pregnancyTest", "Schwangerschaftstest", d.pregnancyTest, pairs(C().PREGNANCY_LABELS))}</div>
    </fieldset>
    <div class="field"><label for="cy-notes">Notiz (optional)</label><textarea id="cy-notes" rows="2" data-cycle="notes">${esc(d.notes)}</textarea></div>
    ${autoSaveHtml("cycle-save")}
    <div class="row-actions">${d.exists ? `<button class="btn danger" data-act="cycle-delete">Eintrag löschen</button>` : ""}</div>
  </section>`;
}

function calendarCard(c) {
  const S = X.S;
  const month = S.cycleMonth ?? c.t.slice(0, 7);
  const first = `${month}-01`;
  const wd = (new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7;
  const next = C().addDays(`${month}-28`, 7).slice(0, 7);
  const prev = C().addDays(first, -1).slice(0, 7);
  const len = C().daysBetween(first, `${next}-01`);
  const p = c.prediction;
  const sel = S.cycleDate ?? c.t;
  const cells = [];
  for (let k = 0; k < wd; k++) cells.push("<span></span>");
  for (let k = 0; k < len; k++) {
    const date = C().addDays(first, k);
    const d = c.byDate.get(date);
    const i = info(c, date);
    const cls = [
      "cycle-cal__day",
      d && C().isPeriodDay(d) ? "is-period" : "",
      d?.flow === "spotting" || d?.intermenstrual ? "is-spotting" : "",
      !d && p && date >= p.nextStart && C().daysBetween(p.nextStart, date) < 5 ? "is-predicted" : "",
      p?.fertileFrom && date >= p.fertileFrom && date <= p.fertileTo ? "is-fertile" : "",
      i.phase === "ovulatory" ? "is-ovulation" : "",
      date === sel ? "is-selected" : "",
    ]
      .filter(Boolean)
      .join(" ");
    const title = [fd(date), i.cycleDay ? `Zyklustag ${i.cycleDay}` : "", i.phase ? phaseLabel(i) : ""].filter(Boolean).join(" · ");
    cells.push(`<button type="button" class="${cls}" data-act="cycle-pick" data-arg="${date}" aria-label="${esc(title)}"><span>${Number(date.slice(8))}</span>${d && Object.keys(d.symptoms).length ? '<span class="cycle-cal__dot" aria-hidden="true"></span>' : ""}</button>`);
  }
  const label = new Date(`${first}T00:00:00Z`).toLocaleDateString("de-DE", { month: "long", year: "numeric", timeZone: "UTC" });
  return `<section class="card"><div class="wo-head"><h3>Kalender</h3></div>
    <div class="cycle-cal__nav"><button class="btn sm" data-act="cycle-month" data-arg="${prev}" aria-label="Vorheriger Monat">‹</button><strong>${esc(label)}</strong><button class="btn sm" data-act="cycle-month" data-arg="${next}" aria-label="Nächster Monat">›</button></div>
    <div class="cycle-cal__grid">${["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"].map((w) => `<span class="cycle-cal__wd">${w}</span>`).join("")}${cells.join("")}</div>
    <p class="muted small cycle-cal__legend"><span class="cycle-cal__key is-period"></span> Periode <span class="cycle-cal__key is-spotting"></span> Schmier-/Zwischenblutung <span class="cycle-cal__key is-predicted"></span> erwartet <span class="cycle-cal__key is-fertile"></span> fruchtbar <span class="cycle-cal__key is-ovulation"></span> Eisprung</p>
  </section>`;
}

function flagsCard(c) {
  return `<section class="card"><div class="wo-head"><h3>Auffälligkeiten</h3><span class="muted small">${c.flags.length}</span></div>
    ${
      c.flags.length
        ? `<ul class="cycle-flags">${c.flags
            .map((f) => `<li class="${f.level === "warn" ? "is-warn" : ""}"><p>${esc(f.text)}</p>${c.consent ? `<p class="cycle-flags__advice">${esc(f.advice)}</p>` : ""}<p class="muted small">Grundlage: ${esc(f.basis)}</p></li>`)
            .join("")}</ul>${c.consent ? "" : `<p class="muted small card__note">Einordnung und Empfehlung erscheinen mit der Einwilligung (Settings → Hauptziele).</p>`}`
        : `<p class="muted">Keine Auffälligkeiten in den erfassten Zyklen (Normalbereiche nach FIGO).</p>`
    }</section>`;
}

function cyclesCard(c) {
  const st = c.stats;
  const sym = C().symptomCounts(c.list.filter((d) => d.date >= C().addDays(c.t, -90)));
  return `<section class="card"><div class="wo-head"><h3>Zyklen</h3></div>
    <p class="muted small">${st.count ? `Ø ${F(st.meanLength, 1)} Tage${st.sdLength !== null ? ` ± ${F(st.sdLength, 1)}` : ""} · Periode Ø ${F(st.meanPeriod, 1)} Tage${st.meanLuteal !== null ? ` · Lutealphase Ø ${F(st.meanLuteal, 1)} Tage` : ""}` : "Ab zwei erfassten Perioden"}</p>
    ${
      c.cs.length
        ? `<ul class="cycle-labs">${[...c.cs]
            .reverse()
            .slice(0, 12)
            .map(
              (x) => `<li><strong>${fd(x.start)}</strong> · ${x.length === null ? "läuft" : `${x.length} Tage`} · Periode ${x.period.days} Tage${x.ovulation ? ` · Eisprung ${fd(x.ovulation)}` : ""}${x.lutealDays !== null ? ` · Lutealphase ${x.lutealDays} Tage` : ""}${x.ovulationSource ? `<span class="sub">${esc(C().OVULATION_SOURCE_LABELS[x.ovulationSource])}</span>` : ""}</li>`,
            )
            .join("")}</ul>`
        : `<p class="muted">Noch keine Periode erfasst.</p>`
    }
    ${sym.length ? `<h4 class="cycle-sub">Häufigste Symptome (90 Tage)</h4><p class="small">${sym.slice(0, 8).map((s) => esc(`${s.label} (${s.days} Tage)`)).join(" · ")}</p>` : ""}
  </section>`;
}

function linksCard(c) {
  const S = X.S;
  const db = buildDb();
  const from = C().addDays(c.t, -365);
  const values = S.body?.local ? B.allValues(S.catalog, S.body.local) : new Map();
  const pts = (id) => (values.get(id) ?? []).map((x) => ({ date: x.row.date, value: Number(x.row.value) })).filter((x) => x.date >= from);
  const clock = (t) => {
    const m = /^(\d{1,2}):(\d{2})/.exec(t ?? "");
    return m ? Number(m[1]) * 60 + Number(m[2]) : null;
  };
  const sleep = (db.sleep ?? [])
    .filter((s) => s.date >= from)
    .map((s) => {
      const b = clock(s.bed_time);
      const w = clock(s.wake_time);
      if (b === null || w === null) return null;
      const inBed = (w - b + 1440) % 1440;
      return { date: s.date, value: Math.max(0, inBed - (Number(s.sleep_latency_min) || 0) - (Number(s.awake_min) || 0)) / 60 };
    })
    .filter(Boolean);
  const rec = (db.recovery ?? []).filter((r) => r.date >= from && r.readiness !== null && r.readiness !== undefined).map((r) => ({ date: r.date, value: Number(r.readiness) }));
  const series = [
    ["Ruhepuls", "Schläge/min", 0, pts(RHR)],
    ["HRV (RMSSD)", "ms", 0, pts(HRV)],
    ["Schlafdauer", "h", 1, sleep],
    ["Erholung", "von 10", 1, rec],
  ];
  return `<section class="card"><div class="wo-head"><h3>Verknüpfungen nach Zyklusphase</h3><span class="muted small">12 Monate</span></div>
    ${series
      .map(([label, unit, dec, p]) => {
        const m = C().meansByPhase(p, c.cs, c.prediction);
        return `<div class="cycle-link"><b>${esc(label)}</b> <span class="muted small">${esc(unit)}</span><div class="cycle-link__row">${PHASES.map((ph) => {
          const x = m.find((y) => y.phase === ph);
          return `<span><span class="muted small">${esc(C().PHASE_LABELS[ph])}</span> ${x?.mean === null || x?.mean === undefined ? "–" : esc(F(x.mean, dec))}${x?.n ? ` <span class="muted small">(${x.n})</span>` : ""}</span>`;
        }).join("")}</div></div>`;
      })
      .join("")}
    <p class="muted small card__note">Mittelwerte deiner eigenen Messungen je Phase. In der Lutealphase liegen Ruhepuls und Temperatur meist etwas höher und die HRV etwas niedriger – das ist normal.</p>
  </section>`;
}

function labsCard(c) {
  const S = X.S;
  const from = C().addDays(c.t, -365);
  const labs = H.drawsOf(S.catalog, S.health)
    .filter((d) => d.date >= from)
    .flatMap((d) => d.results.filter((r) => C().cycleLabHint(r.analyteName)).map((r) => ({ date: d.date, name: r.analyteName, value: r.value, unit: r.unit })))
    .sort((a, b) => b.date.localeCompare(a.date));
  const meds = SD.protocolEntriesOf(S.catalog, S.super, C().addDays(c.t, -180)).slice(0, 20);
  return `<section class="card"><div class="wo-head"><h3>Labor mit Zyklustag</h3></div>
    ${
      labs.length
        ? `<ul class="cycle-labs">${labs
            .map((l) => {
              const i = info(c, l.date);
              return `<li><strong>${esc(l.name)}</strong> ${esc(F(l.value, 2))} ${esc(l.unit)} · ${fd(l.date)}${i.cycleDay ? ` · Zyklustag ${i.cycleDay}, ${esc(phaseLabel(i))}` : ""}<span class="sub">${esc(C().cycleLabHint(l.name))}</span></li>`;
            })
            .join("")}</ul>`
        : `<p class="muted">Keine Hormon- oder Eisenwerte im letzten Jahr (Health → Blutabnahmen).</p>`
    }</section>
    <section class="card"><div class="wo-head"><h3>Medikamente im Zyklus</h3><button class="linkbtn" data-go="super">Eintragen</button></div>
    ${
      meds.length
        ? `<ul class="cycle-labs">${meds
            .map((m) => {
              const i = info(c, m.date);
              return `<li><strong>${esc(m.substanceName)}</strong> ${esc(F(m.amount, 2))} ${esc(m.unit)} · ${fd(m.date)}${m.time ? ` ${esc(m.time)}` : ""}${i.cycleDay ? ` · Zyklustag ${i.cycleDay}` : ""}</li>`;
            })
            .join("")}</ul>`
        : `<p class="muted">Keine Einträge im Protokoll der letzten 6 Monate.</p>`
    }</section>`;
}

function profileCard() {
  const S = X.S;
  const p = S.cycleProfileDraft ?? cycleProfile();
  const c = p.contraception;
  const usesPack = ["pill_combined", "pill_progestin", "ring", "patch"].includes(c);
  const date = (key, label, value) => `<div class="field"><label for="cyp-${key}">${esc(label)}</label><input id="cyp-${key}" type="date" data-cyclep="${key}" value="${esc(value)}"></div>`;
  const sel = (key, label, value, options) =>
    `<div class="field"><label for="cyp-${key}">${esc(label)}</label><select id="cyp-${key}" data-cyclep="${key}">${options.map(([v, l]) => `<option value="${esc(v)}" ${String(v) === String(value ?? "") ? "selected" : ""}>${esc(l)}</option>`).join("")}</select></div>`;
  return `<section class="card" ${autoAttrs("cycle-profile", "edit")}><div class="wo-head"><h3>Verhütung, Lebensphase und Diagnosen</h3></div>
    ${sel("lifeStage", "Lebensphase", p.lifeStage, [["", "Keine Angabe"], ...Object.entries(C().LIFE_STAGE_LABELS)])}
    ${sel("contraception", "Verhütung", c, [["", "Keine Angabe"], ...Object.entries(C().CONTRACEPTION_LABELS)])}
    ${c === "pill_combined" ? sel("scheme", "Einnahmeschema", p.scheme, [["", "Bitte wählen"], ...Object.entries(C().SCHEME_LABELS)]) : ""}
    ${usesPack ? date("packStart", c === "ring" ? "Aktueller Ring eingesetzt am" : c === "patch" ? "Erstes Pflaster dieses Zyklus am" : "Erste Pille der aktuellen Packung am", p.packStart) : ""}
    ${["injection", "implant", "iud_hormonal", "iud_copper"].includes(c) ? date("lastChange", c === "injection" ? "Letzte Spritze am" : "Eingesetzt am", p.lastChange) : ""}
    ${["implant", "iud_hormonal", "iud_copper"].includes(c) ? date("changeDue", "Wechsel fällig am", p.changeDue) : ""}
    <div class="cycle-grid">
      <div class="field"><label for="cyp-typicalCycle">Übliche Zykluslänge</label><div class="input-unit"><input id="cyp-typicalCycle" inputmode="numeric" data-cyclep="typicalCycle" value="${esc(p.typicalCycle ?? "")}"><span class="unit">Tage</span></div></div>
      <div class="field"><label for="cyp-typicalPeriod">Übliche Periodendauer</label><div class="input-unit"><input id="cyp-typicalPeriod" inputmode="numeric" data-cyclep="typicalPeriod" value="${esc(p.typicalPeriod ?? "")}"><span class="unit">Tage</span></div></div>
    </div>
    ${sel("show", "Reiter „Zyklus“", p.show, Object.entries(C().SHOW_LABELS))}
    <fieldset class="fast-group"><legend>Diagnosen</legend>${C()
      .DIAGNOSES.map((x) => `<label class="cycle-check"><input type="checkbox" data-cyclep="dx" data-arg="${esc(x.key)}" ${p.diagnoses.includes(x.key) ? "checked" : ""}> ${esc(x.label)}</label>`)
      .join("")}</fieldset>
    <p class="muted small card__note">Medikamente trägst du im Protokoll ein, Östradiol und Progesteron als Hormontherapie unter HRT. Schwangerschaft und Stillzeit stehen unter Settings → Profil.</p>
    ${autoSaveHtml("cycle-profile-save")}
  </section>`;
}

export function cycleTab() {
  if (!D.cycle) return `<section class="card"><p class="warn">Bitte die App neu laden.</p></section>`;
  const c = calc();
  return `${todayCard(c)}${entryCard(c)}${calendarCard(c)}${flagsCard(c)}${cyclesCard(c)}${linksCard(c)}${labsCard(c)}${profileCard()}`;
}

// ------------------------------------------------------------------ Aktionen und Eingaben

function draft() {
  const S = X.S;
  const c = calc();
  return draftFor(c, S.cycleDate ?? c.t);
}

export const cycleActions = {
  "cycle-set": (el) => {
    draft()[el.dataset.arg] = el.dataset.val ?? "";
    X.S.cycleErrors = {};
    X.rerender();
  },
  "cycle-symptom": (el) => {
    const d = draft();
    const k = el.dataset.arg;
    const next = ((d.symptoms[k] ?? 0) + 1) % 4;
    if (next === 0) delete d.symptoms[k];
    else d.symptoms[k] = next;
    X.rerender();
  },
  "cycle-day": (el) => {
    const S = X.S;
    const t = today();
    const cur = S.cycleDate ?? t;
    const n = C().addDays(cur, Number(el.dataset.arg));
    S.cycleDate = n > t ? t : n;
    S.cycleDraft = null;
    X.rerender();
  },
  "cycle-pick": (el) => {
    const S = X.S;
    const t = today();
    S.cycleDate = el.dataset.arg > t ? t : el.dataset.arg;
    S.cycleDraft = null;
    X.rerender();
    requestAnimationFrame(() => document.getElementById("cycle-entry")?.scrollIntoView({ block: "start" }));
  },
  "cycle-month": (el) => {
    X.S.cycleMonth = el.dataset.arg;
    X.rerender();
  },
  "cycle-save": async () => {
    const S = X.S;
    const d = draft();
    const r = C().cycleDraftToInput(d);
    if (!r.ok) {
      S.cycleErrors = r.errors;
      return X.rerender();
    }
    SD.saveCycleDay(S.catalog, S.super, r.input, { uuid: X.uuid, now: new Date() });
    await persist();
    // Sofort speichern (1.359.3, wie PC 1.0.427): Entwurf bleibt, gilt jetzt als gespeichert
    S.cycleDraft = S.autosaving ? { ...d, exists: true } : null;
    S.cycleErrors = null;
    X.toast(`Zyklus-Eintrag für ${fd(d.date)} gespeichert.`);
    X.rerender();
  },
  "cycle-delete": async (el) => {
    const S = X.S;
    if (!X.confirmTwice(el, "Nochmal tippen: löschen")) return;
    const d = draft();
    SD.deleteCycleDay(S.catalog, S.super, d.date);
    await persist();
    S.cycleDraft = null;
    X.toast(`Eintrag für ${fd(d.date)} gelöscht.`);
    X.rerender();
  },
  "cycle-profile-save": async () => {
    const S = X.S;
    const p = S.cycleProfileDraft ?? cycleProfile();
    const key = C().CYCLE_PROFILE_KEY;
    S.pcsettings = PS.normSync(S.pcsettings);
    const current = PS.effective(S.catalog, S.pcsettings, key);
    PS.setSetting(S.pcsettings, key, C().serializeCycleProfile(C().parseCycleProfile(JSON.stringify(p))), current);
    await X.store.set("pcsettings", S.pcsettings);
    S.cycleProfileDraft = null;
    X.toast("Gespeichert.");
    X.rerender();
  },
};

/** Eingaben im Formular (data-cycle, data-cyclep). Rückgabe true, wenn verarbeitet. */
export function cycleInput(el) {
  const S = X.S;
  const k = el.dataset ?? {};
  if (k.cycle) {
    if (k.cycle === "date") {
      const t = today();
      S.cycleDate = el.value && el.value <= t ? el.value : t;
      S.cycleDraft = null;
      X.rerender();
      return true;
    }
    const d = draft();
    d[k.cycle] = el.type === "checkbox" ? el.checked : el.value;
    if (S.cycleErrors?.[k.cycle]) S.cycleErrors[k.cycle] = "";
    return true;
  }
  if (k.cyclep) {
    const p = (S.cycleProfileDraft ??= { ...cycleProfile() });
    if (k.cyclep === "dx") {
      p.diagnoses = el.checked ? [...new Set([...p.diagnoses, k.arg])] : p.diagnoses.filter((x) => x !== k.arg);
    } else if (k.cyclep === "typicalCycle" || k.cyclep === "typicalPeriod") {
      p[k.cyclep] = el.value.trim() === "" ? null : Number(el.value);
    } else {
      p[k.cyclep] = el.value;
      if (k.cyclep === "contraception") X.rerender();
    }
    return true;
  }
  return false;
}
