// Jumyō Stark Prinzip Mobil – Laufendes Training, Übungsauswahl, Maschine, Abschluss und Detail einer Einheit (aus app.js, 1.74.0).
import * as C from "./core.js";
import { icon } from "./nav.js";
import { focusInfo, machineNamesOf } from "./focusinfo.js";
import * as PDOM from "./pcdomain.js";
import { barsHtml, mountInfo, moveText, sensorOn, sensorState, sensorSubText } from "./repsensor.js";
import { exercisePanelHtml, SENSORIK_ICON, sensorikOf } from "./sensorik.js";
import { videoButtonHtml } from "./videorec.js";
import { analysisCardHtml } from "./videoanalysis.js";

/**
 * Videoaufnahme der Übung (1.335.0): Knopf nur mit eingeschalteter Kamera (Reiter „Sensorik“);
 * darunter die Karte der Videoauswertung (1.336.0).
 */
function videoLineHtml(we, name) {
  const b = videoButtonHtml(we, name);
  const card = analysisCardHtml(we);
  return b || card ? `<div class="vrec-line">${b}${card}</div>` : "";
}
import { buildDb, today as todayIso } from "./diary.js";
import { trainingHintsHtml } from "./trainingadvice.js";
import * as MI from "./machineimages.js";
import { heartOn, workoutBodyMapHtml } from "./trainingstats.js";
import * as HX from "./hyrox.js";
import * as MQ from "./machinequick.js";
import * as NM from "./newmachine.js";
import * as GY from "./gymsui.js";
import { esc, exById, fmtDate, fmtSec, go, header, machineById, S, saveNow, saveSoon, toast } from "./appbase.js";
import { wakeLock } from "./resttimer.js";
import { rpeInfoHtml, rpeZoneText } from "./rpeinfo.js";
import { effectiveKind } from "./pcdb.js";
import { cardioExtraFields, syncMet } from "./cardiofields.js";
import { viewHome } from "./homeview.js";
import { planDayNameOf } from "./training.js";
import { watchLinkedListHtml, watchLinkedTo, watchLinkHtml } from "./watchlink.js";
import { cardioLiveHtml, cardioLiveOfferHtml, cardioPickHtml } from "./cardiolive.js";
import * as MG from "./mobguide.js";

export function exLabel(ex, machines) {
  const m = ex?.machine_id ? machines.get(ex.machine_id) : null;
  const nr = m?.own_number || m?.gym_number || ex?.equipment || null;
  // Übung an einer Maschine: „Maschine | Übung“ (1.205.0, wie PC 1.0.272)
  const SI = PDOM.searchInfo;
  const machine = m && SI ? SI.machineLabel({ manufacturer: m.manufacturer ?? "", displayName: m.display_name ?? "", name: m.name ?? "" }) : null;
  const name = ex?.name ? (SI ? SI.exerciseWithMachine(ex.name, machine) : ex.name) : "Unbekannte Übung";
  return { name, nr, m };
}

export function lastText(last, cardio, mobility = false) {
  if (!last?.sets?.length) return "";
  const parts = last.sets
    .filter((s) => !s.isWarmup)
    .map((s) =>
      // Mobility (1.378.2): Haltezeit m:ss und Wiederholungen statt „Wdh. × kg“
      mobility
        ? [s.durationSeconds ? PDOM.cardio.formatDuration(s.durationSeconds) : "", s.reps ? `${s.reps} Wdh.` : ""].filter(Boolean).join(" · ")
        : cardio
        ? [s.durationSeconds ? `${Math.round(s.durationSeconds / 60)} min` : "", s.distanceM ? `${C.fmtNum(s.distanceM / 1000)} km` : ""].filter(Boolean).join(" ")
        : `${s.reps ?? "–"}×${s.weightKg !== null ? C.fmtNum(s.weightKg) : "–"}${C.usedProfiles(s.rp).length ? ` (${C.describeProfiles(s.rp)})` : ""}`,
    );
  return `<p class="last">Letztes Mal (${fmtDate(last.date)}): <b>${esc(parts.filter(Boolean).join(mobility ? " | " : " · ") || "–")}</b>${cardio || mobility ? "" : " kg"}</p>`;
}

/**
 * Zeile „Bestwerte“ (06.12.2026): die Einheit mit dem schwersten Arbeitssatz, samt Knopf zum
 * Übernehmen. Sie erscheint nur, wenn es eine andere als die letzte Einheit ist und noch kein
 * Satz abgehakt wurde – sonst würde das Übernehmen erledigte Sätze überschreiben.
 */
export function bestText(we, best, last, cardio) {
  if (cardio || !best?.sets?.length) return "";
  if (last && best.key === last.key) return "";
  const parts = best.sets
    .filter((s) => !s.isWarmup)
    .map((s) => `${s.reps ?? "–"}×${s.weightKg !== null ? C.fmtNum(s.weightKg) : "–"}`);
  const knopf = we.sets.some((x) => x.isDone)
    ? ""
    : ` <button class="btn sm ghost" data-act="ex-like-best" data-we="${we.id}">Wie Bestwerte</button>`;
  return `<p class="last">Bestwerte (${fmtDate(best.date)}): <b>${esc(parts.join(" · ") || "–")}</b> kg${knopf}</p>`;
}

/**
 * Gewichtsvorschlag nach doppelter Progression (Handy 1.117.0, wie PC 1.0.193): Regeln in
 * `trainingProgress` (pcdomain.js). Nur Kraftübungen ohne Widerstandsprofil mit früherer Einheit.
 */
export function suggestionFor(we, last, ex) {
  if (!last?.sets?.length || ex?.category !== "strength" || !we) return null;
  if (C.visibleProfiles(we, ex).length) return null;
  const TP = PDOM.trainingProgress;
  return TP.progressionSuggestion(last.sets, TP.repRangeFrom(we.repRange?.min ?? null, we.repRange?.max ?? null));
}

/** Vorschlag in die Arbeitssätze eintragen (nichts ändern, sobald ein Satz erledigt ist). */
export function applySuggestion(we, last, ex) {
  const s = suggestionFor(we, last, ex);
  if (!s || we.sets.some((x) => x.isDone)) return;
  const count = PDOM.trainingProgress.workingSetCount(last.sets);
  const only = we.sets.length === 1 ? we.sets[0] : null;
  if (only && only.reps === null && only.weightKg === null && count > 1) we.sets = Array.from({ length: count }, () => C.newSet());
  for (const x of we.sets) {
    if (x.isWarmup) continue;
    x.reps = s.reps;
    x.weightKg = s.weightKg;
  }
}

/** Stehen in allen offenen Arbeitssätzen noch die Vorschlagswerte? */
function showsSuggestion(we, s) {
  const working = we.sets.filter((x) => !x.isWarmup);
  return working.length > 0 && working.every((x) => !x.isDone && x.reps === s.reps && x.weightKg === s.weightKg);
}

function suggestionHtml(we, last, ex) {
  const s = suggestionFor(we, last, ex);
  if (!s) return "";
  return `<div class="ex-suggest">${showsSuggestion(we, s) ? '<span class="pill pill--suggest">Vorschlag eingetragen</span>' : ""}
    <p class="small"><b>Vorschlag:</b> ${esc(s.text)}</p>
    ${we.sets.some((x) => x.isDone) ? "" : `<button class="btn sm ghost" data-act="ex-like-last" data-we="${we.id}">Wie letztes Mal</button>`}</div>`;
}

/** Hinweise aus den Trainingsregeln (1.186.0); ohne Daten vom PC leer */
function ruleHints(place) {
  try {
    return S.catalog ? trainingHintsHtml(buildDb(), todayIso(), place, esc) : "";
  } catch {
    return "";
  }
}

export function viewWorkout() {
  const w = S.active;
  if (!w) return viewHome();
  const exs = exById();
  const machines = machineById();
  const numbers = MQ.gymNumbers(w.gymId);
  const edit = !!w.editOf;
  // „Cardio erfassen“ (1.257.0, wie PC 1.0.321): zuerst Übung und Art wählen
  if (w.cardioPick)
    return `${header("Cardio erfassen", { back: "home", sub: fmtDate(w.date) })}<main class="wrap">
    ${cardioPickHtml()}
    <button class="btn danger block" data-act="discard">Verwerfen</button>
  </main>`;
  const isCardio = (id) => (exs.get(id)?.category ?? "strength") === "cardio";
  const sub = w.backfill
    ? `${fmtDate(w.date)} · nachtragen`
    : edit
    ? `${fmtDate(w.date)} · bearbeiten`
    : `${fmtDate(w.date)} · seit ${C.localTime(new Date(w.startedAt))} Uhr`;
  return `${header(w.title, { back: "home", sub })}<main class="wrap">
    <div class="wo-head"><span class="muted small">${w.exercises.length} ${w.exercises.length === 1 ? "Übung" : "Übungen"} · ${Math.round(C.volumeKg(w)).toLocaleString("de-DE")} kg Volumen</span>${
      edit ? `<span class="tag">${w.backfill ? "Nachtragen" : "Bearbeitung"}</span>` : `<span class="clock" data-clock>${fmtSec((Date.now() - new Date(w.startedAt)) / 1000)}</span>`
    }</div>
    ${cardioLiveHtml(w)}
    ${cardioLiveOfferHtml(w, isCardio)}
    ${GY.workoutGymSelectHtml(w)}
    ${edit ? timeFieldsHtml(w, { id: "wo-top" }) : ""}
    ${edit ? "" : sensorToggleHtml()}
    ${ruleHints("Training")}
    ${w.competition ? competitionCard(w.competition) : ""}
    ${planDayMatchHtml(w)}
    ${w.exercises.map((we, i) => exerciseCard(we, i, exs, machines, numbers)).join("")}
    ${watchLinkHtml(w)}
    <button class="btn block" data-go="picker">+ Übung oder Maschine hinzufügen</button>
    ${workoutBodyMapHtml(w, C.allExercises(S.catalog, S.localExercises))}
    ${w.competition || !isHyroxWorkout(w) ? "" : `<button class="btn ghost block" data-act="comp-add">HYROX-Wettkampf-Angaben hinzufügen</button>`}
    <button class="btn danger block" data-act="discard">${w.backfill ? "Verwerfen" : edit ? "Änderungen verwerfen" : "Training verwerfen"}</button>
    <button class="btn block" data-act="train-as-plan" data-arg="active">Als Plan anlegen</button>
  </main>
  <div class="bottom"><div class="inner"><button class="btn primary" data-go="finish">${w.backfill || edit ? "Fertig" : "Training beenden"}</button></div></div>${MQ.machineQuickSheet()}`;
}

// Freies Training (1.120.0, wie PC 1.0.196 / Verbesserung 15): passenden Trainingstag vorschlagen
export function planDayMatchOf(w) {
  if (w.planDayId || w.editOf) return null;
  const days = (S.catalog?.plans ?? []).flatMap((p) =>
    p.days.map((d) => ({ id: d.row.id, label: `${p.row.name} – ${d.row.name}`, name: d.row.name, exerciseIds: d.exercises.map((e) => e.exerciseId) })),
  );
  const m = PDOM.planDayMatch.matchPlanDay(w.exercises.map((e) => e.exerciseId), days);
  return m && m.id !== w.matchDismissed ? m : null;
}

function planDayMatchHtml(w) {
  const m = planDayMatchOf(w);
  if (!m) return "";
  return `<section class="card plan-day-match"><p>Passt zum Trainingstag <strong>${esc(m.label)}</strong> (${m.shared} von ${m.planned} Übungen gleich).</p>
    <div class="row-actions"><button class="btn sm primary" data-act="wo-match-adopt">Als „${esc(m.name)}“ übernehmen</button><button class="linkbtn" data-act="wo-match-dismiss">Nicht passend</button></div></section>`;
}

/**
 * Nur die aktuelle Übung ist aufgeklappt (1.4.1): die erste mit offenen Sätzen bzw. die zuletzt
 * hinzugefügte; von Hand auf- oder zugeklappte Übungen bleiben so, bis die aktuelle wechselt.
 */
export const exComplete = (e) => e.sets.length > 0 && e.sets.every((x) => x.isDone);

/** Wie am PC (domain/workoutFocus.ts): zuletzt begonnene offene Übung, sonst die nächste offene danach, sonst die erste offene. */
export function focusExId(w) {
  if (w.focusEx && w.exercises.some((e) => e.id === w.focusEx)) return w.focusEx;
  const list = w.exercises;
  let started = -1;
  list.forEach((e, i) => {
    if (e.sets.some((x) => x.isDone)) started = i;
  });
  if (started >= 0 && !exComplete(list[started])) return list[started].id;
  return (list.slice(started + 1).find((e) => !exComplete(e)) ?? list.find((e) => !exComplete(e)))?.id ?? null;
}

export function isOpen(w, we) {
  const manual = S.exOpen?.[we.id];
  return manual ?? we.id === focusExId(w);
}

export function setFocus(w, id) {
  w.focusEx = id;
  S.exOpen = {};
}

/** HYROX-Einheit (1.54.0, wie am PC): „HYROX“ im Titel oder eine Übung, deren Name mit „Hyrox“ beginnt. */
export function isHyroxWorkout(w) {
  if (/hyrox/i.test(w.title ?? "")) return true;
  const exs = exById();
  return w.exercises.some((e) => /^\s*hyrox/i.test(exs.get(e.exerciseId)?.name ?? e.exerciseName ?? ""));
}

/**
 * HYROX-Wettkampf (1.46.0): Frauen/Männer, Wettkampfklasse (Division), Ort, Altersklasse,
 * Endzeit und Platzierung gesamt und in der Altersklasse – wie am PC.
 */
export function competitionCard(c) {
  const sex = c.sex ?? HX.divisionSex(c.division);
  const num = (v) => (v === null || v === undefined ? "" : String(v));
  const field = (id, label, value, attrs, cls = "field") =>
    `<div class="${cls}"><label for="${id}">${label}</label><input id="${id}" type="text" ${attrs} value="${esc(value)}"></div>`;
  return `<section class="card competition" aria-label="Wettkampf-Angaben">
    <h3>HYROX-Wettkampf</h3>
    <div class="chips" role="group" aria-label="Wettkampf">
      <button class="chip${sex === "women" ? " on" : ""}" data-act="comp-sex" data-arg="women" aria-pressed="${sex === "women"}">Wettkampf Frauen</button>
      <button class="chip${sex === "men" ? " on" : ""}" data-act="comp-sex" data-arg="men" aria-pressed="${sex === "men"}">Wettkampf Männer</button>
    </div>
    <div class="comp-grid">
      <div class="field wide"><label for="comp-division">Wettkampfklasse (Division)</label>
        <select id="comp-division" data-cfield="division">
          <option value="">–</option>
          ${HX.divisionsFor(sex).map((d) => `<option value="${d.value}"${c.division === d.value ? " selected" : ""}>${esc(d.label)}</option>`).join("")}
        </select></div>
      ${field("comp-location", "Ort", c.location ?? "", 'maxlength="120" placeholder="z. B. Wien" data-cfield="location"')}
      <div class="field"><label for="comp-age">Altersklasse</label>
        <select id="comp-age" data-cfield="ageGroup">
          <option value="">–</option>
          ${HX.HYROX_AGE_GROUPS.map((a) => `<option value="${a}"${c.ageGroup === a ? " selected" : ""}>${a}</option>`).join("")}
          ${c.ageGroup && !HX.HYROX_AGE_GROUPS.includes(c.ageGroup) ? `<option value="${esc(c.ageGroup)}" selected>${esc(c.ageGroup)}</option>` : ""}
        </select></div>
      ${field("comp-finish", "Endzeit", c.finishText ?? HX.formatFinishTime(c.finishSeconds), 'inputmode="numeric" placeholder="h:mm:ss" data-cfield="finish"', "field wide")}
      ${field("comp-rank", "Platz gesamt", num(c.rank), 'inputmode="numeric" placeholder="–" data-cfield="rank"')}
      ${field("comp-field", "von", num(c.field), 'inputmode="numeric" placeholder="–" data-cfield="field"')}
      ${field("comp-rank-age", "Platz AK", num(c.rankAge), 'inputmode="numeric" placeholder="–" data-cfield="rankAge"')}
      ${field("comp-field-age", "von", num(c.fieldAge), 'inputmode="numeric" placeholder="–" data-cfield="fieldAge"')}
    </div>
    <p class="muted small card__note">Beim Wechsel der Klasse werden die Stationsgewichte laut Regelwerk eingetragen; sie bleiben änderbar.</p>
    <button class="btn sm ghost" data-act="comp-remove">Wettkampf-Angaben entfernen</button>
  </section>`;
}

/** Stationsgewichte und -notizen der Einheit an eine Klasse anpassen (ohne Gewichte: unverändert). */
export function applyDivisionWeights(w, division) {
  if (!HX.weightsForDivision(division)) return;
  for (const we of w.exercises) {
    if (!HX.HYROX_WEIGHTED.has(we.exerciseId)) continue;
    const load = HX.loadFor(we.exerciseId, division);
    if (!load) continue;
    for (const s of we.sets) {
      s.weightKg = load.weightKg;
      if (load.notes) s.notes = load.notes;
    }
  }
}

/** Vorlage gewählt: alle 16 Abschnitte mit vorbelegten Werten anlegen. */
export function addHyrox(template) {
  const w = S.active;
  const all = C.allExercises(S.catalog, S.localExercises);
  const { found, missing } = HX.matchStations(all);
  const iso = new Date().toISOString();
  for (const station of missing) {
    const id = all.some((e) => e.id === station.exerciseId) ? C.uuidv7() : station.exerciseId;
    const ex = HX.stationExercise(station, id, iso);
    S.localExercises.push(ex);
    found.set(station.key, ex);
  }
  const race = template !== "simulation";
  const division = race && !w.planDayId ? HX.defaultDivision(template) : null;
  let first = null;
  for (const seg of HX.hyroxSegments(division)) {
    const ex = found.get(seg.station.key);
    const we = C.workoutExercise({ exerciseId: ex.id });
    const set = C.newSet({ distanceM: seg.distanceM, reps: seg.reps, weightKg: seg.weightKg });
    set.notes = seg.notes;
    we.sets = [set];
    we.restSeconds = null;
    w.exercises.push(we);
    first ??= we;
  }
  if (!w.title.trim() || w.title === "Freies Training" || w.title === "Training") {
    w.title = race ? "HYROX-Wettkampf" : "HYROX-Simulation";
  }
  if (division && !w.competition) {
    w.competition = { ...HX.emptyCompetition(division), sex: template };
  }
  return first;
}

/** Symbole der Reiter (1.289.0, wie PC 1.0.349): Geräteeinstellungen, Widerstand, Timing, Notiz */
export const EX_TAB_ICONS = {
  g: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/></svg>',
  w: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5.5" width="16" height="13" rx="1.2"/><path d="M0.5 12H4M20 12h3.5"/><path stroke-width="1.7" d="M9 12h6M9 9v6M15 9v6M7 10.3v3.4M17 10.3v3.4"/></svg>',
  t: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M9 2h6"/></svg>',
  n: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
  // Sensorik (1.334.0): Symbol nach der Vorlage des Nutzers
  s: SENSORIK_ICON,
};
const EX_TAB_NAMES = { g: "Geräteeinstellungen", w: "Widerstand", t: "Timing", n: "Notiz", s: "Sensorik" };

/**
 * Einstellungen einer Übung als vier Reiter mit Symbolen in einer Zeile (1.289.0, Entwurf B):
 * immer nur Symbole, ein Punkt zeigt eingetragene Werte. Nochmal tippen klappt den Reiter zu;
 * die Sätze stehen immer darunter.
 */
function exTabsHtml(we, ex, st, cardio) {
  const T = PDOM.setTiming;
  const tab = S.exTab?.[we.id] ?? null;
  const vis = cardio ? [] : C.visibleProfiles(we, ex);
  const raw = T ? T.parseTimingRaw(we.timing) : {};
  const filled = {
    g: Object.values(st).some((v) => v),
    w: cardio ? !!we.machineId : vis.length > 0 || raw.dropPct !== undefined,
    t: we.restSeconds != null || Object.keys(raw).some((k) => k !== "dropPct"),
    n: !!we.notes || we.sets.some((x) => x.notes),
  };
  // Fünfter Reiter „Sensorik“ (1.322.0 Bewegungssensor; ab 1.334.0 mit Kamera, Entwurf A): bei
  // Kraftübungen immer; der Sensor-Teil zeigt bei ausgeschaltetem Sensor einen Knopf zum Einschalten
  const sensor = !cardio && ex?.category !== "mobility" && !!PDOM.repSensor && !!PDOM.sensorik;
  const mount = sensor ? mountInfo(we.exerciseId) : null;
  const snk = sensor ? sensorikOf(we.exerciseId) : null;
  filled.s = !!mount?.saved || !!snk?.own.sensitivity || !!snk?.camera;
  const keys = cardio ? ["g", "w", "n"] : sensor ? ["g", "w", "t", "n", "s"] : ["g", "w", "t", "n"];
  const buttons = keys
    .map(
      (k) => `<button type="button" role="tab" class="ex-tab${tab === k ? " on" : ""}" data-act="ex-tab" data-we="${we.id}" data-arg="${k}" aria-selected="${tab === k}" aria-label="${EX_TAB_NAMES[k]}" title="${EX_TAB_NAMES[k]}">${EX_TAB_ICONS[k]}${filled[k] ? '<i class="ex-tab__dot"></i>' : ""}</button>`,
    )
    .join("");
  let panel = "";
  if (tab === "g") {
    panel = `<h4 class="ex-tabpanel__title">Geräteeinstellungen</h4>${GERAET_HTML(we, st)}`;
  } else if (tab === "w") {
    panel = cardio ? cardioMachinePicker(we, ex) : `${profilePicker(we, ex)}${
      T ? `<div class="settings-grid"><div class="field"><label for="tm-${we.id}-dropPct">Drop-Gewicht (%)</label>
        <input id="tm-${we.id}-dropPct" type="text" inputmode="numeric" placeholder="${T.TIMING_DEFAULTS.dropPct}" value="${raw.dropPct ?? ""}" data-we="${we.id}" data-timing="dropPct"></div></div>
        <p class="muted small">Vorbelegung für „+ Drop“: so viel Prozent leichter als der vorige Block, auf 2,5 kg gerundet.</p>` : ""
    }`;
  } else if (tab === "t" && T) {
    panel = `<h4 class="ex-tabpanel__title">Timing</h4><div class="settings-grid">
      <div class="field"><label for="rest-${we.id}">Satzpause (s)</label>
        <input id="rest-${we.id}" type="text" inputmode="numeric" value="${we.restSeconds ?? ""}" data-we="${we.id}" data-field="restSeconds"></div>
      ${T.TIMING_FIELDS.map(
        (f) => `<div class="field"><label for="tm-${we.id}-${f.key}">${esc(f.label)} (s)</label>
        <input id="tm-${we.id}-${f.key}" type="text" inputmode="numeric" placeholder="${T.TIMING_DEFAULTS[f.key]}" value="${raw[f.key] ?? ""}" data-we="${we.id}" data-timing="${f.key}"></div>`,
      ).join("")}
    </div>
    <p class="muted small">Satzpause startet nach jedem Abhaken den Timer. Restpause „8+3+2“, Drop „10+8+6“ mit „60+50+40“ ins Feld Wdh. bzw. kg; „+ RP“/„+ Drop“ nach dem Abhaken starten die Kurzpause. Leer = Standard (grau).</p>`;
  } else if (tab === "s" && mount) {
    const R = PDOM.repSensor;
    const hint = R.SENSOR_MOUNTS.find((x) => x.key === mount.mount)?.hint ?? "";
    const mountHtml = `<p class="snk-sub">Wo misst das Handy?</p>
      <div class="sens-mounts" role="radiogroup" aria-label="Messort des Handys">${R.SENSOR_MOUNTS.map(
        (x) => `<button type="button" class="chip${x.key === mount.mount ? " on" : ""}" role="radio" aria-checked="${x.key === mount.mount}" data-act="sensor-mount" data-we="${we.id}" data-arg="${x.key}">${esc(x.label)}</button>`,
      ).join("")}</div>
      <p class="sens-mount-hint">${esc(hint)}${mount.mount === "body" ? ` Konzentrisch ist hier die Bewegung nach ${mount.concentric === "down" ? "unten" : "oben"}.` : ""}</p>
      <p class="muted small">${mount.saved ? "Messort gilt für diese Übung und wird beim nächsten Mal übernommen." : "Vorschlag aus dem Gerät – antippen, dann merkt sich die App die Wahl für diese Übung."}</p>`;
    panel = exercisePanelHtml(we, mount, mountHtml, !!S.prefs.sensorOn, firstSideHtml(we));
  } else if (tab === "n") {
    panel = `<h4 class="ex-tabpanel__title">Notiz</h4><textarea id="note-${we.id}" rows="2" maxlength="500" placeholder="z. B. Sitz zu tief, nächstes Mal mehr Gewicht" data-we="${we.id}" data-field="notes">${esc(we.notes ?? "")}</textarea>`;
  }
  return `<div class="ex-tabs${keys.length === 5 ? " ex-tabs--5" : ""}" role="tablist" aria-label="Einstellungen der Übung">${buttons}</div>${panel ? `<div class="ex-tabpanel" role="tabpanel">${panel}</div>` : ""}`;
}

function GERAET_HTML(we, st) {
  return `<div class="settings-grid">
        ${Object.entries(C.SETTING_LABELS)
          .map(
            ([k, l]) => `<div class="field${k === "bandResistance" ? " band-field" : ""}"><label for="st-${we.id}-${k}">${l}</label>
            <input id="st-${we.id}-${k}" type="text" maxlength="40"${k === "bandCount" ? ' inputmode="numeric"' : ""} value="${esc(st[k] ?? "")}" data-we="${we.id}" data-setting="${k}">${
              // Resistanceband: Farben kombinierbar (zum An-/Abwählen antippen), eigene Angaben möglich
              k === "bandResistance"
                ? `<div class="band-colors" role="group" aria-label="Bandfarben kombinieren">${C.BAND_RESISTANCE_OPTIONS.map((o) => {
                    const on = C.hasBandColor(st.bandResistance, o);
                    return `<button type="button" class="chip${on ? " on" : ""}" aria-pressed="${on}" data-act="band-color" data-we="${we.id}" data-color="${esc(o)}">${esc(o)}</button>`;
                  }).join("")}</div>`
                : ""
            }</div>${
              // Griffstellung direkt neben der Griffbreite
              k === "gripWidth"
                ? `<div class="field"><label for="st-${we.id}-grip">Griffstellung</label>
          <select id="st-${we.id}-grip" data-we="${we.id}" data-setting="gripPosition">
            <option value="">–</option>
            ${Object.entries(C.GRIP_LABELS).map(([g, gl]) => `<option value="${g}"${st.gripPosition === g ? " selected" : ""}>${gl}</option>`).join("")}
          </select></div>`
                : ""
            }`,
          )
          .join("")}
      </div>`;
}

export function exerciseCard(we, i, exs, machines, numbers = new Map()) {
  const ex = exs.get(we.exerciseId);
  const { name, m } = exLabel(ex, machines);
  const cardio = ex?.category === "cardio";
  // Mobility (1.303.0, wie PC 1.0.363): Haltezeit, Wiederholungen, Dehngefühl 1–10 und Seite
  const mobility = ex?.category === "mobility";
  const weighted = cardio && HX.HYROX_WEIGHTED.has(we.exerciseId);
  const last = C.lastSessionFor(S.catalog, S.workouts, we.exerciseId, S.active.id);
  const best = C.bestSessionFor(S.catalog, S.workouts, we.exerciseId, S.active.id);
  const st = we.settings || C.emptySettings();
  const open = isOpen(S.active, we);
  const done = we.sets.filter((x) => x.isDone).length;
  // Gerätenummer als Kachel; Ausrüstung ohne Nummer (z. B. „Langhantel, Flachbank“) als Text unter
  // dem Namen – sonst verdrängt die breite Kachel Namen und Satzzähler (1.116.0)
  // Nummer im Gym der Einheit zuerst (1.400.0)
  const machineNr = numbers.get(m?.id) || m?.own_number || m?.gym_number || null;
  const equipment = !machineNr ? ex?.equipment || null : null;
  const head = `<button class="ex-head ex-toggle" data-act="toggle-ex" data-we="${we.id}" aria-expanded="${open}"${MQ.machineIdOf(we, ex) ? ` data-swipe-edit="mq-open|${esc(we.id)}"` : ""} data-swipe-del="exrm-ask|${esc(we.id)}">
      ${machineNr ? `<span class="num">${esc(machineNr)}</span>` : equipment ? "" : `<span class="num none">–</span>`}${m ? MI.thumbButton(m.id, m.display_name, { inner: true }) : ""}
      <span class="main"><b>${esc(name)}</b><span class="muted small">${esc([equipment, m?.manufacturer, ex?.muscle_group].filter(Boolean).join(" · "))}</span></span>
      <span class="ex-progress${we.sets.length && done === we.sets.length ? " all" : ""}">${done}/${we.sets.length}</span>
      <span class="chev" aria-hidden="true">${open ? "▾" : "▸"}</span>
    </button>`;
  if (!open) {
    return `<section class="ex collapsed" id="ex-${we.id}">${head}${we.notes ? `<p class="ex-note-line muted small">📝 ${esc(we.notes)}</p>` : ""}</section>`;
  }
  return `<section class="ex" id="ex-${we.id}">
    ${head}
    ${MG.guideFoldHtml(ex)}
    ${mobCheckHtml(we, ex)}
    ${lastText(last, cardio, mobility)}
    ${bestText(we, best, last, cardio)}
    ${cardio || mobility ? "" : suggestionHtml(we, last, ex)}
    ${exTabsHtml(we, ex, st, cardio)}
    ${cardio || mobility ? "" : videoLineHtml(we, name)}
    ${cardio || mobility ? "" : sensorWaitHtml(we)}
    <div class="set-head${cardio ? " cardio" : ""}${weighted ? " kg" : ""}"><span>#</span>${cardio ? `<span>Minuten</span><span>km</span>${weighted ? "<span>kg</span>" : ""}` : mobility ? "<span>Halten</span><span>Wdh.</span><span>Dehnung</span>" : "<span>kg</span><span>Wdh.</span><span>RPE</span>"}<span>✓</span></div>
    ${cardio ? rpeInfoHtml() : ""}
    <div class="sets">
      ${we.sets.map((s, si) => setRow(we, s, si, cardio, cardio || mobility ? [] : C.visibleProfiles(we, ex), weighted, cardio ? cardioKindOf(ex) : null, mobility)).join("")}
    </div>
    <div class="ex-foot">
      <button class="btn sm" data-act="add-set" data-we="${we.id}">+ Satz</button>
      <button class="btn sm ghost" data-act="move-up" data-we="${we.id}" ${i === 0 ? "disabled" : ""}>↑</button>
      <button class="btn sm danger" data-act="remove-ex" data-we="${we.id}">Entfernen</button>
    </div>
  </section>`;
}

const jsonList = (v) => {
  if (Array.isArray(v)) return v.map(String);
  try {
    const a = JSON.parse(v ?? "[]");
    return Array.isArray(a) ? a.map(String) : [];
  } catch {
    return [];
  }
};

/** Cardiogeräte des Katalogs in der Form von `CardioMachineInfo` (PC `cardioMachines.ts`). */
function cardioMachineInfos() {
  return (S.catalog?.machines ?? []).map((m) => ({
    id: m.id,
    manufacturer: m.manufacturer ?? "",
    name: m.name ?? "",
    displayName: m.display_name ?? "",
    category: m.category ?? "",
    features: jsonList(m.features),
    muscleGroups: C.machineMuscles(m),
    archived: Boolean(m.archived),
  }));
}

/** Zuletzt verwendete Cardiogeräte (1.97.0): aus allen Einheiten vom PC und vom Handy, neueste zuerst. */
function recentCardioMachines(CMA) {
  if (!CMA.recentMachineIds) return [];
  try {
    const db = buildDb();
    const dateOf = new Map(db.workouts.map((w) => [w.id, w.date]));
    const entries = [];
    for (const [wid, list] of db.wexByWorkout ?? []) {
      for (const we of list) if (we.machine_id) entries.push({ date: dateOf.get(wid) ?? "", machineId: we.machine_id });
    }
    return CMA.recentMachineIds(entries);
  } catch {
    return [];
  }
}

/**
 * Gerät einer Cardio-Übung (1.96.0, wie PC 1.0.174 `CardioMachineField.tsx`): passende Geräte zur
 * Cardio-Art oben, je Hersteller gruppiert; die Muskelgruppen des Geräts gelten in der Körperkarte.
 */
/** Cardio-Art einer Übung (wie PC `cardioKindEffective`) */
function cardioKindOf(ex) {
  const sport = ex?.sport_id ? (S.catalog?.sports ?? []).find((x) => x.id === ex.sport_id) : null;
  return effectiveKind("cardio", ex?.cardio_kind ?? null, ex?.name ?? "", ex?.equipment ?? null, sport?.category ?? null) ?? "other";
}

export function cardioMachinePicker(we, ex) {
  const CMA = PDOM.cardioMachines;
  if (!CMA?.cardioMachineOptions) return "";
  const kind = cardioKindOf(ex);
  const infos = cardioMachineInfos();
  // Cardiogeräte des gewählten Gyms stehen oben (1.397.1, wie PC 1.0.497)
  const gym = GY.cardioGymOf(S.active?.gymId ?? null);
  const options = CMA.cardioMachineOptions(infos, kind ?? "other", we.machineId ?? null, recentCardioMachines(CMA), gym);
  const groups = [];
  for (const o of options) {
    const g = groups.at(-1);
    if (g && g.label === o.group) g.items.push(o);
    else groups.push({ label: o.group, items: [o] });
  }
  const chosen = infos.find((m) => m.id === we.machineId);
  return `<div class="field ex-machine"><label for="mach-${we.id}">Gerät (optional)</label>
      <select id="mach-${we.id}" data-we="${we.id}" data-field="machineId">
        <option value="">ohne Gerät</option>
        ${groups
          .map(
            (g) => `<optgroup label="${esc(g.label)}">${g.items
              .map((o) => `<option value="${esc(o.value)}"${o.value === we.machineId ? " selected" : ""}>${esc(o.label)}</option>`)
              .join("")}</optgroup>`,
          )
          .join("")}
      </select>
      <p class="muted small">${esc([CMA.cardioMachineHint(chosen), CMA.noGymCardioHint(infos, gym)].filter(Boolean).join(" "))}</p>
      ${chosen ? MI.photoButton(chosen.id, chosen.displayName || chosen.name) : ""}</div>`;
}

export function profilePicker(we, ex) {
  const vis = C.visibleProfiles(we, ex);
  const locked = new Set(C.PROFILE_KEYS.filter((k) => we.sets.some((s) => s.rp?.[k] !== null && s.rp?.[k] !== undefined)));
  const both = vis.includes("conc") && vis.includes("ecc");
  return `<details class="settings resist"${vis.length ? " open" : ""}>
    <summary>Widerstand${vis.length ? `: ${esc(vis.map((k) => C.PROFILES.find((p) => p.key === k).short).join(", "))}` : ""}</summary>
    <div class="chips">${C.PROFILES.map(
      (p) => `<button class="chip${vis.includes(p.key) ? " on" : ""}" data-act="toggle-profile" data-we="${we.id}" data-arg="${p.key}" ${locked.has(p.key) ? 'data-locked="1"' : ""} title="${esc(p.label)}">${esc(p.short)}</button>`,
    ).join("")}</div>
    <p class="muted small">${vis.length ? "Sobald Profilgewichte eingetragen sind, ist das Gewicht ihre Summe." : "Profil wählen, um das Gewicht in Profile aufzuteilen."}${both ? " " + esc(C.CONC_ECC_RULE) : ""}</p>
  </details>`;
}

/**
 * Weitere Felder eines Cardio-Blocks wie am PC (1.253.0): Felder der Cardio-Art, Ø/Max. Puls,
 * kcal brutto/netto. Gespeichert in den Spalten von `workout_set` (Satz → `extra`).
 */
/** Pulszone eines Blocks in der Zone seiner Disziplin (1.254.0, wie PC 1.0.316), z. B. „Rad-Z1 unten“ */
function pulseZoneText(kind, hr) {
  const HD = PDOM.heartDiscipline;
  const CMs = PDOM.cardioMuscles;
  if (!HD || !CMs || hr === null || hr === undefined || Number.isNaN(hr) || hr <= 0) return "";
  let run = [];
  try {
    const db = buildDb();
    run = heartOn(db, S.active?.date ?? todayIso()).zones.map((z) => z.effective ?? null);
    const zones = HD.zonesForKind(kind, run, HD.parseHeartDiscipline(db.settings.get(HD.HEART_DISCIPLINE_KEY) ?? null));
    if (!zones.some((z) => z)) return "";
    const z = CMs.zoneOfPulse(hr, zones);
    const d = HD.disciplineOf(kind);
    const prefix = d === "run" ? "" : `${HD.DISCIPLINE_LABELS[d]}-`;
    return z === 0 ? `unter ${prefix}Z1` : `${prefix}Z${z} ${CMs.partOfPulse(hr, zones[z - 1])}`;
  } catch {
    return "";
  }
}

function cardioMoreHtml(we, s, kind) {
  const fields = cardioExtraFields(PDOM.cardio, kind);
  if (!fields.length) return "";
  const id = `${we.id}-${s.id}`;
  const met = syncMet(s, PDOM.metMinutes);
  return `<div class="rp-grid cardio-more">${fields
    .map((f) => {
      const v = f.col === "avg_met" ? met.avg : f.col === "device_met_min" ? met.minutes : s.extra?.[f.col];
      const zone = f.col === "hr_avg" ? pulseZoneText(kind, v) : "";
      return `<label class="rp"><span title="${esc(f.info)}">${esc(f.label)}${zone ? ` · <b>${esc(zone)}</b>` : ""}</span><input id="c-${id}-${f.col}" type="text" inputmode="${f.mode}" value="${v === null || v === undefined || Number.isNaN(v) ? "" : C.fmtNum(v, 1)}" data-we="${we.id}" data-set="${s.id}" data-f="c:${f.col}" aria-label="${esc(f.label)}"></label>`;
    })
    .join("")}</div>`;
}

const SIDES = [
  ["left", "links"],
  ["right", "rechts"],
  ["both", "beidseitig"],
];

export function setRow(we, s, si, cardio, profiles = [], weighted = false, kind = null, mobility = false) {
  const id = `${we.id}-${s.id}`;
  const T = PDOM.setTiming;
  const parts = !cardio && T ? T.parseParts(s.parts) : null;
  const warmIdx = we.sets.slice(0, si + 1).filter((x) => !x.isWarmup).length;
  const idx = s.isWarmup ? `<span class="idx w">W</span>` : `<span class="idx">${warmIdx}</span>`;
  const inputs = mobility
    ? `<input id="h-${id}" type="text" inputmode="text" placeholder="0:45" value="${s.durationSeconds ? esc(PDOM.cardio.formatDuration(s.durationSeconds)) : ""}"${Number.isNaN(s.durationSeconds) ? ' aria-invalid="true" style="border-color:var(--danger)"' : ""} data-we="${we.id}" data-set="${s.id}" data-f="holdTime" aria-label="Haltezeit (m:ss oder Minuten)">
       <input id="r-${id}" type="text" inputmode="numeric" placeholder="Wdh." value="${s.reps ?? ""}" data-we="${we.id}" data-set="${s.id}" data-f="reps" aria-label="Wiederholungen">
       <input id="p-${id}" class="rpe" type="text" inputmode="decimal" placeholder="1–10" value="${C.fmtNum(s.rpe, 1)}" data-we="${we.id}" data-set="${s.id}" data-f="rpe" aria-label="Dehngefühl 1 bis 10">`
    : cardio
    ? `<input id="d-${id}" type="text" inputmode="decimal" placeholder="min" value="${s.durationSeconds ? C.fmtNum(s.durationSeconds / 60) : ""}" data-we="${we.id}" data-set="${s.id}" data-f="durationMin" aria-label="Dauer in Minuten">
       <input id="k-${id}" type="text" inputmode="decimal" placeholder="km" value="${s.distanceM !== null ? C.fmtNum(s.distanceM / 1000, 3) : ""}" data-we="${we.id}" data-set="${s.id}" data-f="distanceKm" aria-label="Strecke in km">${
         weighted
           ? `<input id="w-${id}" type="text" inputmode="decimal" placeholder="kg" value="${C.fmtNum(s.weightKg)}" data-we="${we.id}" data-set="${s.id}" data-f="weightKg" aria-label="Gewicht in kg">`
           : ""
       }`
    : `<input id="w-${id}" type="text" inputmode="${parts && parts.k === "drop" ? "text" : "decimal"}" placeholder="kg" value="${parts && C.profileTotal(s.rp) === null ? esc(T.weightsText(parts, s.weightKg)) : C.fmtNum(C.profileTotal(s.rp) ?? s.weightKg)}" data-we="${we.id}" data-set="${s.id}" data-f="weightKg" aria-label="Gewicht in kg"${C.profileTotal(s.rp) !== null ? ' readonly class="sum" title="Summe der Profilgewichte"' : ""}>
       <input id="r-${id}" type="text" inputmode="tel" placeholder="Wdh." value="${parts ? esc(T.repsText(parts).replace(/\+0$/, "+")) : (s.reps ?? "")}" data-we="${we.id}" data-set="${s.id}" data-f="reps" aria-label="Wiederholungen (Restpause 8+3+2)">
       <input id="p-${id}" class="rpe" type="text" inputmode="decimal" placeholder="–" value="${C.fmtNum(s.rpe, 1)}" data-we="${we.id}" data-set="${s.id}" data-f="rpe" aria-label="RPE">`;
  // Abgehakte Sätze klappen ein (1.318.0, Wunsch des Nutzers); Tippen klappt sie wieder auf
  if (s.isDone && !S.setOpen?.[s.id]) {
    const kg = C.profileTotal(s.rp) ?? s.weightKg;
    const sum = mobility
      ? [s.durationSeconds ? PDOM.cardio.formatDuration(s.durationSeconds) : "", s.reps ? `${s.reps} Wdh.` : ""]
      : cardio
        ? [s.durationSeconds ? `${C.fmtNum(s.durationSeconds / 60)} min` : "", s.distanceM !== null ? `${C.fmtNum(s.distanceM / 1000, 3)} km` : "", weighted && kg !== null ? `${C.fmtNum(kg)} kg` : ""]
        : [
            parts ? `${T.weightsText(parts, s.weightKg)} kg × ${T.repsText(parts)}` : `${kg !== null ? `${C.fmtNum(kg)} kg` : "–"} × ${s.reps ?? "–"}`,
            s.rpe ? `RPE ${C.fmtNum(s.rpe, 1)}` : "",
            s.isFailure ? "Fail" : "",
            s.isUnilateral ? (PDOM.setSides?.sideRepsText(s) ?? "Unilateral") : "",
            // geschützte Bindestriche: „3-1-1“ bricht nicht um
            PDOM.repSensor?.tempoOfNote(s.notes) ? `Tempo ${PDOM.repSensor.tempoOfNote(s.notes).replace(/-/g, "\u2011")}` : "",
          ];
    return `<div class="set${cardio ? " cardio" : ""} done set--mini${S.bestFlash === s.id ? " is-best" : ""}">${idx}<button class="set-sum" data-act="set-open" data-arg="${s.id}" aria-expanded="false" aria-label="Satz aufklappen">${esc(sum.filter(Boolean).join(" · "))}</button>
      <button class="check on" data-act="toggle-done" data-we="${we.id}" data-set="${s.id}" aria-label="Satz abhaken" aria-pressed="true">✓</button>
    </div>`;
  }
  return `<div class="set${cardio ? " cardio" : ""}${cardio && weighted ? " kg" : ""}${s.isDone ? " done" : ""}${S.bestFlash === s.id ? " is-best" : ""}">${idx}${inputs}
      <button class="check${s.isDone ? " on" : ""}" data-act="toggle-done" data-we="${we.id}" data-set="${s.id}" aria-label="Satz abhaken" aria-pressed="${s.isDone}">✓</button>
    </div>
    ${sensorOn(s.id) ? sensorPanel(we, s) : ""}${sidePanel(we, s)}
    ${s.notes ? `<p class="set-note muted small">${esc(s.notes)}</p>` : ""}
    ${
      profiles.length
        ? `<div class="rp-grid">${profiles
            .map((k) => {
              const p = C.PROFILES.find((x) => x.key === k);
              return `<label class="rp"><span>${esc(p.short)}</span><input id="rp-${id}-${k}" type="text" inputmode="decimal" placeholder="kg" value="${C.fmtNum(s.rp?.[k])}" data-we="${we.id}" data-set="${s.id}" data-f="rp:${k}" aria-label="${esc(p.label)} in kg"></label>`;
            })
            .join("")}</div>`
        : ""
    }
    <div class="set-opts">
      ${!cardio && !mobility && !s.isDone && S.prefs.sensorOn && PDOM.repSensor && !sensorOn(s.id) && S.sensorEx !== we.id ? `<button class="chip chip--sensor" data-act="sensor-start" data-we="${we.id}" data-set="${s.id}" title="Wiederholungen und Tempo über den Bewegungssensor zählen">≋ Sensor</button>` : ""}
      <button class="chip${s.isWarmup ? " on" : ""}" data-act="flag" data-flag="isWarmup" data-we="${we.id}" data-set="${s.id}">Aufwärmen</button>
      ${mobility ? SIDES.map(([v, l]) => `<button class="chip${s.side === v ? " on" : ""}" data-act="set-side" data-arg="${v}" data-we="${we.id}" data-set="${s.id}" aria-pressed="${s.side === v}">${l}</button>`).join("") : ""}
      ${cardio || mobility ? "" : `<button class="chip${s.isFailure ? " on" : ""}" data-act="flag" data-flag="isFailure" data-we="${we.id}" data-set="${s.id}">Fail</button>
            <button class="chip${s.isUnilateral ? " on" : ""}" data-act="flag" data-flag="isUnilateral" data-we="${we.id}" data-set="${s.id}">Unilateral</button>${
        s.isUnilateral
          ? `<span class="side-reps" title="Wiederholungen je Seite (leer = wie Wdh.)"><label>R <input id="rr-${id}" type="text" inputmode="numeric" value="${s.repsRight ?? ""}" data-we="${we.id}" data-set="${s.id}" data-f="repsRight" aria-label="Wiederholungen rechts"></label><label>L <input id="rl-${id}" type="text" inputmode="numeric" value="${s.repsLeft ?? ""}" data-we="${we.id}" data-set="${s.id}" data-f="repsLeft" aria-label="Wiederholungen links"></label></span>`
          : ""
      }${
        parts ? `<button class="chip kind kind--${parts.k}" data-act="set-kind" data-we="${we.id}" data-set="${s.id}" title="${T.SET_KIND_NAME[parts.k]} – zum Wechseln tippen">${T.SET_KIND_LABEL[parts.k]}</button>` : ""
      }${
        T && s.isDone && !S.active?.editOf
          ? `<button class="chip add-block" data-act="set-add-block" data-arg="drop" data-we="${we.id}" data-set="${s.id}">+ Drop</button><button class="chip add-block" data-act="set-add-block" data-arg="rp" data-we="${we.id}" data-set="${s.id}">+ RP</button>`
          : ""
      }`}
${s.isDone ? `<button class="chip" data-act="set-open" data-arg="${s.id}" aria-expanded="true">Zuklappen</button>` : ""}
      <button class="chip del" data-act="del-set" data-we="${we.id}" data-set="${s.id}" aria-label="Satz löschen">✕</button>
    </div>${cardio ? `${cardioMoreHtml(we, s, kind)}${effortRow(we, s)}` : ""}`;
}

/** Schalter „Bewegungssensor“ (1.320.0): gilt auf diesem Handy, vor dem Training ein- oder ausschalten. */
function sensorToggleHtml() {
  return `<label class="toggle sens-toggle"><input id="sensor-on" type="checkbox" ${S.prefs.sensorOn ? "checked" : ""}> ≋ Bewegungssensor zählt Wiederholungen <span class="muted small">(einmal je Übung starten, nach der Pause zählt er den nächsten Satz selbst)</span></label>`;
}

/** Hinweis an der Übung, solange der Sensor auf das Ende der Pause wartet. */
export function sensorWaitHtml(we) {
  if (S.sensorEx !== we.id || !S.sensorWait) return "";
  return `<div class="sens-wait"><span>≋ Sensor zählt nach der Pause den nächsten Satz</span><button class="btn sm ghost" data-act="sensor-off">Sensor aus</button></div>`;
}

/** Live-Messung am Satz (1.319.0, Vorschlag A): Zähler, Phase, Balken je Wiederholung. */
function sensorPanel(we, s) {
  const st = sensorState() ?? { reps: 0, phase: "hold", timings: [] };
  return `<div class="sens-live" role="status" aria-live="polite">
      <div class="sens-top"><span><i class="sens-dot" aria-hidden="true"></i>Sensor misst · ${esc(mountInfo(we.exerciseId).label)}${s.isUnilateral ? ` · ${esc(sideNow(we, s))}` : ""}</span><span>Satz ${we.sets.filter((x) => !x.isWarmup).indexOf(s) + 1 || "W"}</span></div>
      <div id="sens-n" class="sens-n">${st.reps}</div>
      <div id="sens-sub" class="sens-sub">${esc(sensorSubText(st))}</div>
      <div id="sens-move" class="sens-move${st.phase === "hold" ? "" : " on"}">${moveText(st)}</div>
      <div id="sens-bars" class="sens-bars">${barsHtml(st.timings)}</div>
      <div class="sens-btns"><button class="btn sm ghost" data-act="sensor-cancel">Sensor aus</button><button class="btn sm primary" data-act="sensor-finish" data-we="${we.id}" data-set="${s.id}">${s.isUnilateral && S.sideRun?.setId !== s.id ? "Seite 1 fertig" : "Fertig · eintragen"}</button></div>
      <p class="muted small">Handy fest am Unterarm, Griff oder an der Hantel. Abhaken oder „Fertig“ startet die Pause, danach zählt der Sensor den nächsten Satz.</p>
    </div>`;
}

/** Welche Seite gerade misst (unilateral, 1.324.0): „Seite 1 · rechts“ bzw. „Seite 2 · links“. */
function sideNow(we, s) {
  const SS = PDOM.setSides;
  if (!SS) return "";
  const run = S.sideRun?.setId === s.id ? S.sideRun : null;
  const first = run ? run.first : SS.firstSideOf(S.prefs.sensorFirstSide?.[we.exerciseId]);
  return run ? `Seite 2 · ${SS.sideLabel(SS.otherSide(first))}` : `Seite 1 · ${SS.sideLabel(first)}`;
}

/** Sensor-Einstellung je Übung (1.324.0): mit welcher Seite unilaterale Sätze beginnen. */
function firstSideHtml(we) {
  const SS = PDOM.setSides;
  if (!SS) return "";
  const first = SS.firstSideOf(S.prefs.sensorFirstSide?.[we.exerciseId]);
  return `<p class="snk-sub">Unilateral – welche Seite zuerst?</p>
      <div class="sens-mounts" role="radiogroup" aria-label="Erste Seite bei unilateralen Sätzen">${SS.BODY_SIDES.map(
        (x) => `<button type="button" class="chip${x.key === first ? " on" : ""}" role="radio" aria-checked="${x.key === first}" data-act="side-first" data-we="${we.id}" data-arg="${x.key}">${esc(x.label)}</button>`,
      ).join("")}</div>
      <p class="muted small">Nach Seite 1 läuft der Seitenwechsel aus dem Timing (Seitenwechsel + Unilateral-Pause). Am Weight Stack misst der Sensor Seite 2 weiter, an Loading Pin und Body fragt die App kurz nach.</p>`;
}

/** Seitenwechsel und Seite 2 am unilateralen Satz (1.324.0). */
function sidePanel(we, s) {
  const run = S.sideRun;
  const SS = PDOM.setSides;
  if (!run || run.setId !== s.id || !SS || run.phase === "measure2") return "";
  const one = SS.sideLabel(run.first);
  const two = SS.sideLabel(SS.otherSide(run.first));
  const firstTxt = `Seite 1 · ${one}: ${run.firstReps ?? "–"} Wdh.`;
  if (run.phase === "switch") {
    const stack = mountInfo(we.exerciseId).mount === "stack";
    return `<div class="side-run" role="status" aria-live="polite"><p class="side-run__head">${esc(firstTxt)}</p>
      <p class="muted small">Seitenwechsel läuft – danach ${stack ? `misst der Sensor Seite 2 (${esc(two)})` : `fragt die App nach Seite 2 (${esc(two)})`}.</p>
      <div class="sens-btns"><button class="btn sm ghost" data-act="sensor-off">Sensor aus</button><button class="btn sm primary" data-act="rest-stop">Jetzt Seite 2</button></div></div>`;
  }
  return `<div class="side-run" role="group" aria-label="Seite 2"><p class="side-run__head">${esc(firstTxt)}</p>
      <p class="side-run__q">Seite 2 · ${esc(two)} gleich?</p>
      <div class="side-run__step"><button class="btn sm ghost" data-act="side-step" data-arg="-1" data-set="${s.id}" aria-label="Eine Wiederholung weniger">−</button><span class="side-run__n">${run.second ?? "–"}</span><button class="btn sm ghost" data-act="side-step" data-arg="1" data-set="${s.id}" aria-label="Eine Wiederholung mehr">+</button></div>
      <div class="sens-btns"><button class="btn sm ghost" data-act="side-measure" data-we="${we.id}" data-set="${s.id}">Seite 2 messen</button><button class="btn sm primary" data-act="toggle-done" data-we="${we.id}" data-set="${s.id}">✓ ${run.second ?? "–"} übernehmen</button></div></div>`;
}

/**
 * RPE 1–10 je Cardio-Block (28.11.2026, wie PC): zehn Knöpfe, daneben Zone und Lage. Ohne Puls
 * bestimmt die RPE die Zone; ohne Puls und RPE zählt der Block als Zone 1 (geschätzt).
 * Nochmal tippen hebt die Wahl auf. Werte vom PC mit Komma (z. B. 4,5) bleiben erhalten.
 */
export function effortRow(we, s) {
  const zone = rpeZoneText(s.rpe);
  const whole = s.rpe !== null && s.rpe !== undefined && Number.isInteger(s.rpe);
  return `<div class="set-opts effort" role="group" aria-label="RPE 1 bis 10"><span class="effort-label">RPE 1–10${zone ? ` · <b>${zone}</b>` : ""}</span><div class="rpe-row">${Array.from({ length: 10 }, (_, i) => i + 1)
    .map((n) => `<button data-act="cardio-effort" data-we="${we.id}" data-set="${s.id}" data-arg="${n}" class="${s.rpe === n ? "on" : ""}" aria-pressed="${s.rpe === n}">${n}</button>`)
    .join("")}</div>${
    s.rpe === null || s.rpe === undefined
      ? `<span class="effort-hint">Ohne Puls und RPE zählt der Block als Zone 1 (geschätzt).</span>`
      : whole
        ? ""
        : `<span class="muted small">eingetragen: RPE ${C.fmtNum(s.rpe, 1)}</span>`
  }</div>`;
}

export function viewPicker() {
  return `${header("Übung hinzufügen", { back: "workout" })}<main class="wrap">
    <div class="search">
      <input id="q" type="search" placeholder="Nummer oder Name, z. B. 47 oder Beinpresse" value="${esc(S.query)}" autocomplete="off" enterkeyhint="search">
      <button class="btn block nm-open" data-act="nm-open">Neue Maschine anlegen</button>
      ${GY.pickerGymNote() || `<label class="toggle"><input id="only-nr" type="checkbox" ${S.prefs.onlyNumbered ? "checked" : ""}> Nur Maschinen mit Nummer (dein Studio)</label>`}
      <div class="pick-kinds" role="group" aria-label="Anzeigen">
        <label class="toggle"><input id="pick-show-m" type="checkbox" ${S.prefs.pickHideMachines ? "" : "checked"}> Maschinen</label>
        <label class="toggle"><input id="pick-show-e" type="checkbox" ${S.prefs.pickHideExercises ? "" : "checked"}> Übungen</label>
        <label class="toggle"><input id="pick-mobility" type="checkbox" ${S.prefs.pickMobility ? "checked" : ""}> Nur Mobility</label>
      </div>
    </div>
    <div class="list" id="results">${pickerResults()}</div>
  </main>${NM.newMachineSheet()}`;
}

/** „12× benutzt · zuletzt 03.11.2026“ bzw. „noch nicht benutzt“. */
export function usageText(u) {
  return u.count ? `${u.count}× benutzt · zuletzt ${fmtDate(u.last)}` : "noch nicht benutzt";
}

export function pickerResults() {
  if (S.prefs.pickMobility) return mobilityResults();
  // Meine Gyms (1.60.0): nur die Maschinen des aktiven Gyms mit dessen Nummer (zuschaltbar)
  const gymOn = Boolean(GY.pickerGymNote());
  const catalog = gymOn ? GY.pickerCatalog() : S.catalog;
  const anyNumbered = catalog.machines.some((m) => m.own_number || m.gym_number);
  const onlyNr = !gymOn && S.prefs.onlyNumbered && anyNumbered;
  // Übungsauswahl (1.243.0): Maschinen vor Übungen, beide Arten über Kästchen ausblendbar;
  // im eigenen Gym alle seine Maschinen (ohne Obergrenze von 60 Treffern)
  const showM = !S.prefs.pickHideMachines;
  const showE = !S.prefs.pickHideExercises;
  if (!showM && !showE) return `<p class="empty">Maschinen und Übungen sind ausgeblendet. Setze oben ein Häkchen.</p>`;
  const limit = gymOn && !S.gymAll ? Math.max(60, catalog.machines.length + C.allExercises(catalog, S.localExercises).length) : 60;
  const hits = C.search(catalog, S.localExercises, S.query, {
    onlyNumbered: onlyNr,
    smart: PDOM.smartFilter,
    limit,
    machines: showM,
    exercises: showE,
    machinesFirst: true,
  });
  if (!hits.length) {
    const hidden = !showM ? " Maschinen sind ausgeblendet." : !showE ? " Übungen sind ausgeblendet." : "";
    return `<p class="empty">Nichts gefunden.${hidden}${gymOn && !S.gymAll ? " Tippe auf „Alle Maschinen zeigen“, um alle Maschinen zu durchsuchen." : onlyNr ? " Schalte „Nur Maschinen mit Nummer“ aus, um alle Maschinen zu durchsuchen." : ""}</p>`;
  }
  const similarFrom = hits.findIndex((h) => h.match === "related" || h.match === "typo");
  const typoOnly = similarFrom >= 0 && hits.slice(similarFrom).every((h) => h.match === "typo");
  return hits
    .map((h, i) => (i === similarFrom ? `<p class="pick-group">${typoOnly ? (i === 0 ? `Keine genauen Treffer – meintest du …?` : "Meintest du …?") : "Ähnlich"}</p>` : "") + hitHtml(h))
    .join("");
}

/**
 * Übungsauswahl „Nur Mobility“ (1.328.0, wie PC-Auswahl „Mobility“): alle Übungen vom Typ Mobilität,
 * nach Zonen geordnet; die Suche geht über Name, Zone, Hilfsmittel und Verbesserungen.
 */
function mobilityResults() {
  const norm = (t) => String(t ?? "").toLocaleLowerCase("de-DE");
  const words = norm(S.query).split(/\s+/).filter(Boolean);
  const list = C.allExercises(S.catalog, S.localExercises)
    .filter((e) => e.category === "mobility" && !e.archived && !e.machine_id && !e.sport_id)
    .map((e) => ({ e, mob: MG.guideOf(e).mob }))
    .filter(({ e, mob }) => {
      const hay = norm([e.name, e.muscle_group, e.equipment, MG.searchText(e), mob?.tools].filter(Boolean).join(" "));
      return words.every((w) => hay.includes(w));
    })
    .sort((a, b) => (a.mob?.zone ?? 99) - (b.mob?.zone ?? 99) || a.e.name.localeCompare(b.e.name, "de"));
  if (!list.length) return `<p class="empty">Keine Mobilisation gefunden.</p>`;
  let zone = null;
  return list
    .map(({ e, mob }) => {
      const z = mob?.zone ?? 0;
      const groupHead = z !== zone ? `<p class="pick-group">${esc(z ? PDOM.mobilityGuide.zoneLabel(z) : "Weitere")}</p>` : "";
      zone = z;
      return `${groupHead}<button class="item" data-act="pick-exercise" data-arg="${esc(e.id)}">
        <span class="num none">Mob</span>
        <span class="main"><b>${esc(e.name)}</b><span class="muted small">${esc([mob ? PDOM.mobilityGuide.doseText(mob) : null, e.equipment].filter(Boolean).join(" · "))}</span>
          <span class="usage small">${esc(usageText(C.usageOf(S.catalog, S.workouts, [e.id])))}</span></span>
        <span class="chev">+</span></button>`;
    })
    .join("");
}

/** Ein Treffer der Übungsauswahl (Maschine oder freie Übung). */
export function hitHtml(h) {
  const same = h.match === "synonym" ? ' <span class="tag">gleichbedeutend</span>' : "";
      if (h.kind === "machine") {
        const m = h.machine;
        const nr = m.own_number || m.gym_number;
        const key = `machine:${m.id}`;
        return `<div class="item-row" data-mswipe="${esc(m.id)}"><button class="item" data-act="pick-machine" data-arg="${esc(m.id)}">
          <span class="num ${nr ? "" : "none"}">${nr ? esc(nr) : "–"}</span>${MI.thumbButton(m.id, m.display_name, { inner: true })}
          <span class="main"><b>${esc(m.display_name)}</b>${same}<span class="muted small">${esc([m.manufacturer, m.series, C.machineMuscles(m).slice(0, 3).join(", ")].filter(Boolean).join(" · "))}</span>${
            h.exercises.length ? `<span class="small">Übungen: ${esc(h.exercises.map((e) => e.name).join(" · "))}</span>` : ""
          }<span class="usage small">${esc(usageText(C.usageOf(S.catalog, S.workouts, C.machineExercises(S.catalog, S.localExercises, m.id).map((e) => e.id))))}</span></span>
          <span class="chev">›</span></button>
          <button class="info-btn" data-act="focus-info" data-arg="${esc(key)}" aria-expanded="${S.focusOpen === key}" aria-label="Muskelverteilung der Maschine ${esc(m.display_name)}">${icon("info")}</button>
          ${S.focusOpen === key ? focusPanelHtml(machineFocusInfo(m)) : ""}</div>`;
      }
      const e = h.exercise;
      return `<button class="item" data-act="pick-exercise" data-arg="${esc(e.id)}">
        <span class="num none">Übung</span>${e.machine_id ? MI.thumbButton(e.machine_id, e.name, { inner: true }) : ""}
        <span class="main"><b>${esc(e.name)}</b>${same}<span class="muted small">${esc([e.muscle_group, e.equipment].filter(Boolean).join(" · "))}</span>
          <span class="usage small">${esc(usageText(C.usageOf(S.catalog, S.workouts, [e.id])))}</span></span>
        <span class="chev">+</span></button>`;
}

/** Maschine mit Übungen: eine davon wählen oder eine weitere anlegen. */
/** Muskelverteilung einer Übung (Info-Symbol), gleiche Regeln wie am PC. */
export function focusPanel(e, m) {
  return focusPanelHtml(
    focusInfo(
      {
        exerciseId: e.id,
        exerciseName: e.name,
        muscleGroup: e.muscle_group,
        machineId: m?.id ?? e.machine_id,
        machineMuscleGroups: m ? C.machineMuscles(m) : [],
        machineNames: machineNamesOf(m ?? S.catalog.machines.find((x) => x.id === e.machine_id)),
      },
      S.catalog.focus,
    ),
  );
}

/** Muskelverteilung der Maschine selbst (1.5.1): eigener Fokus der Maschine, sonst Standardverteilung, sonst Muskelgruppen. */
export function machineFocusInfo(m) {
  return focusInfo(
    { exerciseId: `machine:${m.id}`, exerciseName: m.name, muscleGroup: null, machineId: m.id, machineMuscleGroups: C.machineMuscles(m), machineNames: machineNamesOf(m) },
    S.catalog.focus,
  );
}

/** Kurztext unter „Muskelverteilung der Maschine“. */
export function machineFocusText(info) {
  if (info.source === "machine") return "Eigener Muskelfokus der Maschine";
  if (info.source === "pattern") return info.title;
  if (info.source === "text") return "Aus den Muskelgruppen der Maschine";
  return "Keine Verteilung hinterlegt";
}

export function focusPanelHtml(info) {
  return `<div class="focus-panel">
    <b>${esc(info.title)}</b>
    ${info.groups
      .map(
        (g) => `<div class="fp-group"><div class="fp-head"><span>${esc(g.label)}</span><span>Anteil ${g.total} %</span></div>
        ${g.rows.map((r) => `<div class="fp-row"><span>${esc(r.label)}</span><span>${r.relative} %<small class="fp-share"> (Anteil ${r.percent} %)</small></span></div>`).join("")}</div>`,
      )
      .join("")}
    ${info.groups.length ? `<p class="muted small card__note">Hauptmuskel = 100 %, so zählt die Körperkarte; in Klammern der eingetragene Anteil.</p>` : ""}
    ${info.terms.length ? `<div class="fp-group">${info.terms.map((t) => `<div class="fp-row"><span>${esc(t.label)}</span><span>${t.percent} %</span></div>`).join("")}</div>` : ""}
    ${info.note ? `<p class="muted small">${esc(info.note)}</p>` : ""}
    ${S.catalog.focus ? "" : `<p class="muted small">Für den eigenen Muskelfokus bitte eine neue Exportdatei vom PC laden.</p>`}
  </div>`;
}

export function viewMachine() {
  const m = S.catalog.machines.find((x) => x.id === S.arg);
  if (!m) return viewPicker();
  const nr = m.own_number || m.gym_number;
  const list = C.machineExercises(S.catalog, S.localExercises, m.id);
  return `${header(m.display_name, { back: "picker", sub: [nr ? `Nr. ${nr}` : "", m.manufacturer].filter(Boolean).join(" · ") })}<main class="wrap">
    ${MI.photoButton(m.id, [m.manufacturer, m.display_name].filter(Boolean).join(" · "))}
    ${(() => {
      const info = machineFocusInfo(m);
      const key = `machine:${m.id}`;
      return `<div class="item-row machine-focus">
        <div class="item machine-focus__text"><span class="main"><b>Muskelverteilung der Maschine</b>
          <span class="muted small">${esc(machineFocusText(info))}</span></span></div>
        <button class="info-btn" data-act="focus-info" data-arg="${esc(key)}" aria-expanded="${S.focusOpen === key}" aria-label="Muskelverteilung der Maschine ${esc(m.display_name)}">${icon("info")}</button>
        ${S.focusOpen === key ? focusPanelHtml(info) : ""}
      </div>`;
    })()}
    <p class="muted small">Übungen an dieser Maschine – der Verlauf gehört jeweils zur Übung.</p>
    ${
      list.length === 0
        ? `<p class="muted">Noch keine Übung an dieser Maschine.</p>
      <p><button class="btn primary" data-act="machine-default-ex" data-arg="${esc(m.id)}">Übung „${esc(m.display_name)}“ anlegen und hinzufügen</button></p>`
        : ""
    }
    <div class="list">${list
      .map(
        (e) => `<div class="item-row">
        <button class="item" data-act="pick-exercise" data-arg="${esc(e.id)}">
        <span class="num ${nr ? "" : "none"}">${nr ? esc(nr) : "–"}</span>
        <span class="main"><b>${esc(e.name)}</b><span class="muted small">${esc(e.muscle_group ?? "")}</span>
          <span class="usage small">${esc(usageText(C.usageOf(S.catalog, S.workouts, [e.id])))}</span></span>
        <span class="chev">+</span></button>
        <button class="info-btn" data-act="focus-info" data-arg="${esc(e.id)}" aria-expanded="${S.focusOpen === e.id}" aria-label="Muskelverteilung von ${esc(e.name)}">${icon("info")}</button>
        ${S.focusOpen === e.id ? focusPanel(e, m) : ""}
      </div>`,
      )
      .join("")}</div>
    <section class="card"><h3>Weitere Übung an dieser Maschine</h3>
      <p class="small muted card__note">Zum Beispiel „Butterfly“ und „Rear Delt“ an derselben Maschine. Die Übung wird gespeichert, steht hier beim nächsten Mal zur Auswahl und kommt mit „An den PC senden“ auch in die Desktop-App.</p>
      <p class="small muted card__note">Die Muskelfokusgruppe ergibt sich aus Schlagwörtern im Namen: „Wadenheben stehend“ (auch aufrecht, gestreckt) → Wade stehend, „Wadenheben sitzend“ (auch angewinkelt, abgeknickt, 90 Grad) → Wade sitzend.</p>
      <div class="new-ex"><input id="new-ex-name" type="text" placeholder="Name der Übung, z. B. Butterfly" autocomplete="off" enterkeyhint="done" maxlength="80">
      <button class="btn primary" data-act="new-machine-ex" data-arg="${esc(m.id)}">Übung anlegen und hinzufügen</button></div>
    </section>
  </main>`;
}

/** Frage beim Abschließen einer Einheit aus dem Plan (1.343.0, wie PC 1.0.405, Entwurf A). */
function adoptChoiceHtml(w) {
  const A = PDOM.planAdopt;
  const choice = A.isAdoptChoice(S.finishAdopt) ? S.finishAdopt : "only";
  return `<section class="card adopt-choice"><h3>Wie sollen die Werte von heute gespeichert werden?</h3>
    <div role="radiogroup" aria-label="Werte speichern">${A.adoptOptions(planDayNameOf(w.planDayId))
      .map(
        (o) => `<button type="button" class="adopt-choice__opt${o.key === choice ? " is-on" : ""}" role="radio" aria-checked="${o.key === choice}" data-act="finish-adopt" data-arg="${o.key}">
        <span class="adopt-choice__dot" aria-hidden="true"></span><span><b>${esc(o.label)}</b><span class="muted small adopt-choice__hint">${esc(o.hint)}</span></span></button>`,
      )
      .join("")}</div>
    <p class="muted small">${esc(A.ADOPT_NOTE)}</p></section>`;
}

/**
 * Startzeit und Gesamtdauer (1.399.0, Umsetzungsliste 29.12.2026): beim Beenden (`measured` = gemessene Minuten als
 * Vorbelegung) und beim Bearbeiten oben neben „Gym“.
 */
function timeFieldsHtml(w, { measured = null, id = "wo" } = {}) {
  return `<div class="grid2 wo-times"><div class="field"><label for="${id}-start">Startzeit</label><input id="${id}-start" type="time" value="${esc(w.startTime ?? "")}" data-wfield="startTime"></div>
    <div class="field"><label for="${id}-duration">Gesamtdauer (min)</label><input id="${id}-duration" type="text" inputmode="numeric" value="${w.durationMin ?? measured ?? ""}" data-wfield="durationMin"></div></div>`;
}

export function viewFinish() {
  const w = S.active;
  if (!w) return viewHome();
  const unticked = C.untickedCount(w);
  // Übung und Satz in der Meldung (1.378.2): ungültige Werte auch in zugeklappten Übungen finden
  const exs = exById();
  const machines = machineById();
  const errors = C.checkWorkout(w, { keepUnticked: S.prefs.keepUnticked, allowEmpty: watchLinkedTo(w), nameOf: (we) => exLabel(exs.get(we.exerciseId), machines).name });
  const edit = !!w.editOf;
  const durErr = C.durationError(w.durationMin);
  if (durErr) errors.push(durErr);
  return `${header(w.backfill ? "Einheit nachtragen" : edit ? "Einheit bearbeiten" : "Training beenden", { back: "workout" })}<main class="wrap">
    ${
      edit
        ? `<section class="card"><div class="field"><label for="wo-date">Datum</label><input id="wo-date" type="date" value="${esc(w.date ?? "")}" max="${esc(todayIso())}" data-wfield="date"></div>
           <div class="field"><label for="wo-start">Uhrzeit (optional)</label><input id="wo-start" type="time" value="${esc(w.startTime ?? "")}" data-wfield="startTime"></div>
           <div class="field"><label for="wo-duration">Dauer in Minuten${w.backfill ? " (optional)" : ""}</label><input id="wo-duration" type="text" inputmode="numeric" value="${w.durationMin ?? ""}" data-wfield="durationMin"></div>
           <p class="muted small">${w.exercises.length} ${w.exercises.length === 1 ? "Übung" : "Übungen"} · ${Math.round(C.volumeKg(w)).toLocaleString("de-DE")} kg Volumen. ${
             w.backfill
               ? "Nach dem Speichern steht die Einheit unter Training → Einheiten; mit „An den PC senden“ und „Abgleichen (zweites Gerät)“ kommt sie an den PC."
               : "Nach dem Speichern zählt das Training wieder als „offen“ – mit „An den PC senden“ und „Abgleichen (zweites Gerät)“ übernimmt der PC die Änderungen, auch entfernte Sätze und Übungen."
           }</p></section>`
        : ""
    }
    <section class="card"${edit ? " hidden" : ""}>
      <div class="stat">
        <div><b>${fmtSec((Date.now() - new Date(w.startedAt)) / 1000)}</b><span>Dauer</span></div>
        <div><b>${w.exercises.length}</b><span>Übungen</span></div>
        <div><b>${Math.round(C.volumeKg(w)).toLocaleString("de-DE")}</b><span>kg Volumen</span></div>
      </div>
      ${edit ? "" : `${timeFieldsHtml(w, { measured: C.measuredMinutes(w) })}
      <p class="muted small">Gemessen: ${C.measuredMinutes(w)} min seit ${C.localTime(new Date(w.startedAt))} Uhr. Hast du das Training nachträglich ausgefüllt, trage hier die echte Zeit ein.</p>`}
    </section>
    <section class="card">
      <h3>Wie anstrengend war es? (1&#8288;–&#8288;10)</h3>
      <div class="rpe-row">${Array.from({ length: 10 }, (_, i) => i + 1)
        .map((n) => `<button data-act="exertion" data-arg="${n}" class="${w.perceivedExertion === n ? "on" : ""}">${n}</button>`)
        .join("")}</div>
      <div class="field"><label for="wo-notes">Notiz (optional)</label><textarea id="wo-notes" maxlength="2000" data-wfield="notes">${esc(w.notes ?? "")}</textarea></div>
      <div class="field"><label for="wo-title">Titel</label><input id="wo-title" type="text" maxlength="80" value="${esc(w.title)}" data-wfield="title"></div>
    </section>
    ${
      unticked
        ? `<section class="card"><p class="warn">${unticked === 1 ? "1 Satz ist" : `${unticked} Sätze sind`} eingetragen, aber nicht abgehakt.</p>
           <label class="toggle"><input id="keep-unticked" type="checkbox" ${S.prefs.keepUnticked ? "checked" : ""}> Nicht abgehakte Sätze trotzdem speichern</label></section>`
        : ""
    }
    ${!edit && w.planDayId ? adoptChoiceHtml(w) : ""}
    ${errors.length ? `<div class="errors">${errors.map((e) => `<p>${esc(e)}</p>`).join("")}</div>` : ""}
  </main>
  <div class="bottom"><div class="inner"><button class="btn primary" data-act="finish" ${errors.length ? "disabled" : ""}>${w.backfill || edit ? "Fertig" : "Training beenden"}</button></div></div>`;
}

/** „HYROX · Männer Open · Wien · AK 30-34 · 1:28:12 · Platz 120. von 1.500 · AK 12. von 210“ */
export function competitionText(c) {
  return [
    "HYROX",
    c.division ? HX.divisionLabel(c.division) : null,
    c.location,
    c.ageGroup ? `AK ${c.ageGroup}` : null,
    c.finishSeconds ? HX.formatFinishTime(c.finishSeconds) : null,
    c.rank ? `Platz ${HX.placementText(c.rank, c.field)}` : null,
    c.rankAge ? `AK ${HX.placementText(c.rankAge, c.fieldAge)}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

/** Am Handy entfernte Übungen, die der PC noch hat (1.400.2) */
export function removedExercisesOf(own) {
  const pc = S.catalogRaw?.pc;
  const row = (pc?.workout ?? []).find((r) => r.id === own.id);
  if (!row || !own.tombstones?.length) return [];
  const wex = (pc.workout_exercise ?? []).filter((r) => r.workout_id === own.id);
  const sets = new Map(wex.map((e) => [e.id, (pc.workout_set ?? []).filter((x) => x.workout_exercise_id === e.id)]));
  return C.removedHereExercises(own, row, wex, sets);
}

function removedHtml(own, exs, machines) {
  const list = removedExercisesOf(own);
  if (!list.length) return "";
  return `<section class="card"><p class="small"><b>Am Handy entfernt, am PC noch vorhanden</b></p>${list
    .map(
      (e) => `<div class="row"><span style="flex:1">${esc(exLabel(exs.get(e.exerciseId), machines).name)} · ${e.sets.length} ${e.sets.length === 1 ? "Satz" : "Sätze"}</span>
        <button class="btn" data-act="restore-exercise" data-arg="${esc(own.id)}|${esc(e.id)}">Zurückholen</button></div>`,
    )
    .join("")}<p class="muted small card__note">Beim nächsten Senden werden sie auch am PC entfernt.</p></section>`;
}

export function viewDetail() {
  const own = S.workouts.find((x) => x.id === S.arg);
  const w = own ?? pcWorkout(S.arg);
  if (!w) return viewHome();
  const exs = exById();
  const machines = machineById();
  return `${header(w.title, { back: "training", sub: `${fmtDate(w.date)}${w.startTime ? ` · ${w.startTime} Uhr` : ""}` })}<main class="wrap">
    ${S.trainNotice ? `<p class="${S.trainNotice.tone === "error" ? "warn" : "ok-note"}" role="status">${esc(S.trainNotice.text)}</p>` : ""}
    <section class="card"><div class="stat">
      <div><b>${w.durationMin ?? "–"}</b><span>Minuten</span></div>
      <div><b>${w.perceivedExertion ?? "–"}</b><span>Anstrengung</span></div>
      <div><b>${Math.round(C.volumeKg(w)).toLocaleString("de-DE")}</b><span>kg Volumen</span></div>
    </div>${w.competition ? `<p class="small"><b>${esc(competitionText(w.competition))}</b></p>` : ""}${w.notes ? `<p class="small">${esc(w.notes)}</p>` : ""}
    <p class="muted small">${!own ? "Einheit vom PC." : w.exported ? "An den PC gesendet." : "Noch nicht an den PC gesendet."}</p></section>
    ${own ? removedHtml(own, exs, machines) : ""}
    ${w.exercises
      .map((we) => {
        const { name, nr } = exLabel(exs.get(we.exerciseId), machines);
        return `<section class="card"><div class="row"><span class="num ${nr ? "" : "none"}">${nr ? esc(nr) : "–"}</span><h3 style="flex:1">${esc(name)}</h3></div>
          <p class="small">${we.sets
            .map((s) =>
              s.durationSeconds != null || s.distanceM != null
                ? `${s.isWarmup ? "W " : ""}${s.durationSeconds != null ? C.durationText(s.durationSeconds) : "–"}${s.distanceM != null ? ` · ${C.fmtNum(s.distanceM / 1000)} km` : ""}${s.weightKg != null ? ` · ${C.fmtNum(s.weightKg)} kg` : ""}${s.rpe ? ` @${C.fmtNum(s.rpe, 1)}` : ""}`
                : `${s.isWarmup ? "W " : ""}${s.reps ?? "–"} × ${s.weightKg != null ? C.fmtNum(s.weightKg) + " kg" : "–"}${s.rpe ? ` @${C.fmtNum(s.rpe, 1)}` : ""}${s.isFailure ? " (Fail)" : ""}`,
            )
            .map(esc)
            .join("<br>")}</p></section>`;
      })
      .join("")}
    ${watchLinkedListHtml(w.id, w.date)}
    ${workoutBodyMapHtml(w, C.allExercises(S.catalog, S.localExercises), { finished: true })}
    <button class="btn block" data-act="edit-workout" data-arg="${w.id}">Training bearbeiten</button>
    <button class="btn block" data-act="train-as-plan" data-arg="${w.id}">Als Plan anlegen</button>
    <button class="btn danger block" data-act="delete-workout" data-arg="${esc(w.id)}">Training löschen</button>
  </main>`;
}

// ------------------------------------------------------------------ Aktionen

export function findWe(id) {
  return S.active?.exercises.find((e) => e.id === id) || null;
}

export function findSet(weId, setId) {
  return findWe(weId)?.sets.find((s) => s.id === setId) || null;
}

/** Trainingstag (ID) aus einem Plan starten (wie „Tag starten“ am PC). */
export function startPlanDay(dayId, light = false) {
  for (const p of S.catalog.plans) {
    const d = p.days.find((x) => x.row.id === dayId);
    if (d) return startWorkout(d.row.name, d, p.row.gym_id ?? null, light);
  }
  toast("Den Trainingstag gibt es nicht mehr.", true);
}

/**
 * Einheit nachtragen bzw. Cardio erfassen (wie „Nachtragen“ und „Cardio erfassen“ am PC): ein
 * Eintrag mit Datum, Uhrzeit und Dauer, kein laufendes Training. Intern eine Bearbeitung ohne
 * Vorlage (`pcOriginal` leer), gespeichert wird mit „Speichern“.
 */
export async function startBackfill(date, exerciseId = null, opts = {}) {
  if (S.active) return go("workout");
  const ex = exerciseId ? C.allExercises(S.catalog, S.localExercises).find((e) => e.id === exerciseId) : null;
  // 1.287.0: Trainingstag aus dem Plan, Beginn, Dauer und Anstrengung aus dem Formular „Nachtragen“
  let planDay = null;
  let planGymId = null;
  if (opts.planDayId) {
    for (const p of S.catalog.plans ?? []) {
      const d = p.days.find((x) => x.row.id === opts.planDayId);
      if (d) {
        planDay = d;
        planGymId = p.row.gym_id ?? null;
        break;
      }
    }
  }
  const w = C.newWorkout({ title: ex ? ex.name : planDay ? planDay.row.name : "Training", planDayId: planDay?.row.id ?? null, gymId: planGymId || GY.activeGymIdNow() });
  w.date = date;
  w.startTime = opts.startTime || null;
  w.status = "done";
  const dur = opts.durationMin === undefined || opts.durationMin === null || String(opts.durationMin).trim() === "" ? null : Number(String(opts.durationMin).replace(",", "."));
  w.durationMin = Number.isFinite(dur) ? dur : null;
  if (opts.rpe) w.perceivedExertion = opts.rpe;
  w.exported = false;
  const original = { ...w, exercises: [] };
  if (ex) w.exercises.push(C.workoutExercise({ exerciseId: ex.id, last: C.lastSessionFor(S.catalog, S.workouts, ex.id) }));
  // Übungen des Trainingstags mit den Werten der letzten Einheit (wie am PC: Richtwerte, danach anpassen)
  if (planDay)
    for (const pe of planDay.exercises) {
      const we = C.workoutExercise({ exerciseId: pe.exerciseId, planExercise: pe, last: C.lastSessionFor(S.catalog, S.workouts, pe.exerciseId) });
      if (pe.targetRepsMin != null || pe.targetRepsMax != null) we.repRange = { min: pe.targetRepsMin ?? null, max: pe.targetRepsMax ?? null };
      w.exercises.push(we);
    }
  S.active = { ...C.startEdit(w), pcOriginal: original, before: null, backfill: true };
  if (w.durationMin !== null) S.active.autoDur = false;
  if (w.startTime) S.active.autoStart = false;
  await saveNow();
  go(ex || planDay ? "workout" : "picker");
}

/** „Cardio erfassen“ (1.257.0, wie PC 1.0.321): leere Einheit, in der Übung und Art gewählt werden. */
export async function startCardioPick(date) {
  if (S.active) return go("workout");
  const w = C.newWorkout({ title: "Cardio", gymId: GY.activeGymIdNow() });
  w.date = date;
  w.startTime = null;
  w.status = "done";
  w.durationMin = null;
  w.exported = false;
  const original = { ...w, exercises: [] };
  S.active = { ...C.startEdit(w), pcOriginal: original, before: null, backfill: true, cardioPick: true };
  await saveNow();
  go("workout");
}

/** Einheit vom PC (Zeilen der Exportdatei) als Handy-Training. */
export function pcWorkout(id) {
  const db = buildDb();
  const w = db.workouts.find((x) => x.id === id);
  if (!w) return null;
  const wex = db.wexByWorkout.get(id) ?? [];
  return C.workoutFromPc(w, wex, db.setsByWex);
}

/**
 * `light` (HRV-Regel wie am PC, seit 1.185.0): Gewicht der Arbeitssätze × 0,8, auf 0,5 kg gerundet;
 * Wiederholungen und Aufwärmsätze bleiben, der Titel bekommt „(leicht)“.
 */
export async function startWorkout(title, planDay = null, planGymId = null, light = false) {
  if (S.active) return go("workout");
  // Gym (1.65.0): das des Plans, sonst das aktive Gym
  const w = C.newWorkout({ title, planDayId: planDay?.row.id ?? null, gymId: planGymId || GY.activeGymIdNow() });
  if (planDay) {
    const exs = exById();
    for (const pe of planDay.exercises) {
      const last = C.lastSessionFor(S.catalog, S.workouts, pe.exerciseId);
      const we = C.workoutExercise({ exerciseId: pe.exerciseId, planExercise: pe, last });
      // Wiederholungsspanne des Plans für den Gewichtsvorschlag (1.117.0)
      if (pe.targetRepsMin != null || pe.targetRepsMax != null) we.repRange = { min: pe.targetRepsMin ?? null, max: pe.targetRepsMax ?? null };
      applySuggestion(we, last, exs.get(pe.exerciseId));
      w.exercises.push(we);
    }
  }
  if (light) {
    const factor = PDOM.workoutDraft.LIGHT_FACTOR;
    for (const we of w.exercises)
      for (const s of we.sets) if (!s.isWarmup && typeof s.weightKg === "number" && s.weightKg > 0) s.weightKg = Math.round(s.weightKg * factor * 2) / 2;
    if (!w.title.endsWith(" (leicht)")) w.title = `${w.title} (leicht)`;
  }
  S.active = w;
  await saveNow();
  wakeLock(true);
  go(planDay ? "workout" : "picker");
}

export function addExercise(exerciseId) {
  const template = HX.hyroxTemplate(exerciseId);
  if (template) {
    const first = addHyrox(template);
    setFocus(S.active, first.id);
    saveSoon();
    S.query = "";
    go("workout");
    requestAnimationFrame(() => document.getElementById(`ex-${first.id}`)?.scrollIntoView({ block: "start", behavior: "smooth" }));
    return;
  }
  const last = C.lastSessionFor(S.catalog, S.workouts, exerciseId, S.active.id);
  const we = C.workoutExercise({ exerciseId, last });
  // Cardio-Übung einer Maschine: das Gerät gleich vorwählen (1.399.0, wie am PC; Körperkarte nach dem Gerät)
  const picked = exById().get(exerciseId);
  if (!we.machineId && picked?.category === "cardio" && picked.machine_id) we.machineId = picked.machine_id;
  // Laufendes Training: Gewichtsvorschlag eintragen (beim Nachtragen die Werte wie letztes Mal)
  if (S.active.status === "active") applySuggestion(we, last, exById().get(exerciseId));
  S.active.exercises.push(we);
  setFocus(S.active, we.id);
  saveSoon();
  S.query = "";
  go("workout");
  requestAnimationFrame(() => document.getElementById(`ex-${we.id}`)?.scrollIntoView({ block: "start", behavior: "smooth" }));
}

/**
 * Nachtest nach einer Mobilisation (1.331.0, wie PC 1.0.393): „besser / gleich / schlechter“ als Zeile
 * in der Notiz der Übung; nochmal tippen löscht. Ausgewertet unter Training → Auswertung („Was wirkt bei dir“).
 */
function mobCheckHtml(we, ex) {
  if (!MG.guideOf(ex).mob) return "";
  const MP = PDOM.mobilityPrograms;
  const cur = MP.checkOf(we.notes);
  return `<div class="mob-check"><span class="mob-check__label">Nachtest:</span><div class="segmented" role="radiogroup" aria-label="Nachtest nach der Mobilisation">${["better", "same", "worse"]
    .map((c) => `<button type="button" role="radio" aria-checked="${cur === c}" class="${cur === c ? "is-active" : ""}" data-act="mob-check" data-we="${esc(we.id)}" data-arg="${c}">${esc(MP.CHECK_LABELS[c])}</button>`)
    .join("")}</div></div>`;
}
