// Jumyō Stark Prinzip Mobil – Settings wie am PC (1.48.0). Bearbeitbar am Handy (Entscheidung des Nutzers vom
// 17.11.2026):
// - mit dem PC abgeglichen (pcsettings.js, geht mit „An den PC senden“ zurück): Profil, Mahlzeiten,
//   Messmethoden, Tageswechsel, Seiten anpassen, Secret Protocols
// - nur für dieses Handy (devprefs.js): Darstellung, Erinnerungen, Schnellerfassung, Import/Export
// - Konten am Handy (anlegen, umbenennen, wechseln, löschen) stehen in app.js (`accountsCard`).
// Tagesziele haben eine eigene Ansicht (goalsui.js); Wochen- und Hauptziele: goalsparity.js (1.91.0).

import { srowHtml, switchInput } from "./rowicons.js";
import { visionSettingsCard } from "./imagesearch.js";
import * as N from "./nutrition.js";
import * as PS from "./pcsettings.js";
import * as C from "./core.js";
import { cardioSettingsCard, heartDisciplineCard } from "./parity.js";
import { mainGoalsCard, trainingProfileCard, weekGoalsCard } from "./goalsparity.js";
import * as DP from "./devprefs.js";
import * as D from "./pcdomain.js";
import * as P from "./pcdb.js";
import { buildDb, today } from "./diary.js";
import { reminderStatusText } from "./devsettings.js";
import { cropPhoto } from "./photocrop.js";
import { QUICK } from "./nav.js";
import { LAYOUT_PAGES, setLayoutEditing } from "./layoutedit.js";
import { faqCardHtml } from "./searchview.js";
import { errorLogCard } from "./safeguard.js";
import { modeSwitchHtml } from "./primemode.js";
import { sensorikSettingsCard } from "./sensorik.js";

let X = null; // { S, esc, header, toast, store, rerender, go, saveNow, accountsCard, applyPrefs, pageTitle }

export function initSettings(ctx) {
  X = ctx;
}

const esc = (v) => X.esc(v);

const json = (raw) => {
  try {
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};
const list = (raw) => (Array.isArray(json(raw)) ? json(raw).filter((x) => typeof x === "string") : []);

/** Gültige Einstellung (PC, mit Änderungen am Handy). */
const setting = (db, key) => db.settings.get(key) ?? null;

/** Offene Zeilen (Stift, 1.269.0 nach Vorschlag A wie PC 1.0.333) */
const isEdit = (key) => (X.S.setEdit ?? []).includes(key);

/** Mahlzeitenliste wie sie gerade gilt. */
function currentMeals(db) {
  const names = {};
  for (const s of PS.DEFAULT_MEALS) {
    const n = setting(db, PS.MEAL_NAME_PREFIX + s);
    if (n) names[s] = n;
  }
  // wie am PC: eigene Mahlzeit „Pre-Workout“ o. Ä. ist eine Workout-Mahlzeit (1.107.0)
  const cfg = N.setMealConfig(db.settings);
  return {
    names,
    hidden: list(setting(db, "meal_hidden")).filter((h) => PS.DEFAULT_MEALS.includes(h)),
    extras: [...cfg.extras],
    extraShow: cfg.extras.map((x) => !cfg.extraHidden.includes(x)),
    workout: [...cfg.workout],
  };
}
const mealForm = (cur) => ({ names: { ...cur.names }, hidden: [...cur.hidden], extras: [...cur.extras], extraShow: [...cur.extraShow], workout: [...cur.workout], errors: null });
const shownCount = (f) => PS.DEFAULT_MEALS.length - f.hidden.length + f.extraShow.filter(Boolean).length + f.workout.length;

/** Einstellung ändern und speichern (mit dem PC abgeglichen). */
async function putSetting(key, value) {
  const S = X.S;
  S.pcsettings = PS.normSync(S.pcsettings);
  const changed = PS.setSetting(S.pcsettings, key, value, setting(buildDb(), key));
  if (changed) await X.store.set("pcsettings", S.pcsettings);
  return changed;
}

/**
 * Tageswechsel ändern: gilt ab dem aktuellen Tag, vergangene Tage behalten ihren (1.102.0,
 * `ui.day_start_history` wie am PC). `true` = geändert.
 */
async function saveDayStart(v) {
  const db = buildDb();
  const previous = PS.validDayStart(setting(db, "ui.day_start")) ?? "00:00";
  if (previous === v) return false;
  const history = C.recordDayStartChange(C.dayStartHistory(), today(), previous, v);
  await putSetting("ui.day_start_history", JSON.stringify(history));
  const changed = await putSetting("ui.day_start", v === "00:00" ? null : v);
  buildDb();
  return changed;
}

const errOf = (errors, k) => (errors?.[k] ? `<p class="field-error">${esc(errors[k])}</p>` : "");
const segmented = (act, options, current) =>
  `<div class="segmented" role="radiogroup">${options
    .map(([v, l]) => `<button type="button" role="radio" aria-checked="${v === current}" class="${v === current ? "is-active" : ""}" data-act="${act}" data-arg="${esc(v)}">${esc(l)}</button>`)
    .join("")}</div>`;
const syncNote = `<p class="muted small card-info">Gilt für PC und Handy: geht mit „An den PC senden“ an den PC; dort gewinnt beim Abgleich der neuere Stand.</p>`;
const deviceNote = `<p class="muted small card-info">Gilt nur auf diesem Handy (am PC gibt es eine eigene Einstellung).</p>`;

// ------------------------------------------------------------------ Automatisch speichern (1.117.0, wie PC 1.0.193)
// Profil, Mahlzeiten, Workout-Richtwerte und Messmethoden speichern beim Verlassen eines Feldes bzw.
// sofort bei Auswahl und Haken. Ungültige Eingaben: rot, nicht gespeichert. Danach „Gespeichert“ mit
// „Rückgängig“ (stellt den Stand davor wieder her).

/** Hinweis unter dem Formular einer Karte */
function autoNote(card, invalid) {
  const n = X.S.autoNote;
  if (invalid) return `<p class="field-error autosave-note">Nicht gespeichert – bitte die markierten Felder prüfen.</p>`;
  if (n?.card === card) {
    return `<p class="autosave-note autosave-note--ok small" role="status">✓ ${n.undone ? "Rückgängig gemacht" : "Gespeichert"}${
      n.undo ? ` <button class="linkbtn" data-act="autosave-undo">Rückgängig</button>` : ""
    }</p>`;
  }
  return `<p class="autosave-note muted small">Änderungen werden automatisch gespeichert.</p>`;
}

/** Neu zeichnen, nachdem der Fokus zum nächsten Feld gewandert ist, und ihn dort lassen */
function rerenderKeepFocus() {
  setTimeout(() => {
    const id = document.activeElement?.id;
    X.rerender();
    if (id) document.getElementById(id)?.focus({ preventScroll: true });
  }, 0);
}

/** Gespeichert: Hinweis mit „Rückgängig“ merken */
function saved(card, undo) {
  X.S.autoNote = { card, undo, undone: false };
  rerenderKeepFocus();
}

/** Einstellungen speichern und den Stand davor für „Rückgängig“ merken */
async function saveSettings(card, entries) {
  const db = buildDb();
  const before = entries.map(([k]) => [k, setting(db, k)]);
  let n = 0;
  for (const [k, v] of entries) if (await putSetting(k, v)) n++;
  buildDb();
  if (!n) return rerenderKeepFocus();
  saved(card, async () => {
    for (const [k, v] of before) await putSetting(k, v);
    buildDb();
  });
}

async function autoProfile() {
  const S = X.S;
  const f = readProfile();
  const r = PS.validateProfile(f, today());
  if (!r.ok) {
    f.errors = r.errors;
    S.autoNote = null;
    return rerenderKeepFocus();
  }
  f.errors = null;
  const prev = buildDb()?.profile ?? null;
  // Nichts geändert (z. B. Feld nur betreten und verlassen): nicht speichern
  if (prev && Object.entries(r.value).every(([k, v]) => (prev[k] ?? null) === (v ?? null))) {
    S.setProfile = null;
    return rerenderKeepFocus();
  }
  S.pcsettings = PS.normSync(S.pcsettings);
  PS.setProfile(S.pcsettings, { ...r.value, photo: prev?.photo ?? null });
  await X.store.set("pcsettings", S.pcsettings);
  S.setProfile = null;
  await X.renameActiveAccount(r.value.name);
  saved(
    "profile",
    prev
      ? async () => {
          const { id: _id, updated_at: _u, ...row } = prev;
          S.pcsettings = PS.normSync(S.pcsettings);
          PS.setProfile(S.pcsettings, row);
          await X.store.set("pcsettings", S.pcsettings);
          await X.renameActiveAccount(prev.name ?? "");
        }
      : null,
  );
}

async function autoMeals() {
  const f = readMeals();
  // Neue eigene Mahlzeit ohne Namen: warten, bis der Name eingetragen ist
  if (f.extras.some((n) => !String(n ?? "").trim())) return;
  const r = PS.validateMealList(f);
  if (!r.ok) {
    f.errors = r.errors;
    X.S.autoNote = null;
    return rerenderKeepFocus();
  }
  X.S.setMeals = null;
  await saveSettings("meals", Object.entries(PS.mealListSettings(r.value)));
}

async function autoWt() {
  const f = readWt();
  const r = WTL().validateWorkoutTargets(f.draft);
  if (!r.ok) {
    f.errors = r.errors;
    X.S.autoNote = null;
    return rerenderKeepFocus();
  }
  X.S.setWt = null;
  await saveSettings("meals", [[WTL().WORKOUT_TARGETS_SETTING, JSON.stringify(r.value)]]);
}

async function autoMethods() {
  const f = readMethods();
  // Neue Methode ohne Bezeichnung: warten
  if (Object.values(f.list).some((l) => l.some((m) => !String(m ?? "").trim()))) return;
  const r = PS.validateMethods(f.list);
  if (!r.ok) {
    f.errors = r.errors;
    X.S.autoNote = null;
    return rerenderKeepFocus();
  }
  const empty = Object.values(r.value).every((l) => !l.length);
  X.S.setMethods = null;
  await saveSettings("methods", [["measurement_methods", empty && !setting(buildDb(), "measurement_methods") ? null : r.json]]);
}

// ------------------------------------------------------------------ Karten

function profileCard(db) {
  const S = X.S;
  const p = db.profile;
  if (!p) return `<section class="card" id="set-profile"><h3>Profil</h3><p class="muted small">Noch kein Profil – Exportdatei vom PC laden oder ein Konto am Handy anlegen.</p></section>`;
  const f = S.setProfile ?? { name: p.name ?? "", height: p.height_cm === null || p.height_cm === undefined ? "" : String(p.height_cm).replace(".", ","), birthDate: p.birth_date ?? "", sex: p.sex ?? "", lifePhase: p.sex === "female" ? (p.life_phase ?? "") : "", errors: null };
  const e = f.errors;
  const opt = (opts, cur) => opts.map((o) => `<option value="${esc(o.value)}" ${o.value === cur ? "selected" : ""}>${esc(o.label)}</option>`).join("");
  return `<section class="card" id="set-profile">
    <h3>Profil</h3>
    <div class="prof-photo"><span class="prof-photo__img">${p.photo ? `<img src="${esc(p.photo)}" alt="Profilbild">` : "👤"}</span><div>
      <button class="btn sm" data-act="prof-photo-pick">${p.photo ? "Anderes Bild" : "Profilbild aufnehmen oder wählen"}</button>
      ${p.photo ? '<button class="btn sm ghost" data-act="prof-photo-crop" aria-label="Ausschnitt ändern" title="Ausschnitt ändern">✎</button> <button class="linkbtn danger" data-act="prof-photo-remove">Entfernen</button>' : ""}
    </div></div>
    <div class="srows">
    ${srowHtml({ icon: "user", label: "Name", value: esc(f.name.trim() || "–"), key: "prof-name", open: isEdit("prof-name") || !!e?.name, editor: `<div class="field"><label for="prof-name">Name</label><input id="prof-name" data-prof="name" type="text" maxlength="60" autocomplete="off" value="${esc(f.name)}" ${e?.name ? 'aria-invalid="true"' : ""}>${errOf(e, "name")}</div>` })}
    ${srowHtml({
      icon: "calendar",
      label: "Geburtsdatum · Geschlecht",
      value: esc(`${f.birthDate ? `${D.formatDate(f.birthDate)} (${P.ageOn({ birth_date: f.birthDate }, today())} J.)` : p.birth_year ? `Jahrgang ${p.birth_year}` : "–"} · ${D.SEX_OPTIONS.find((o) => o.value === f.sex)?.label ?? "Keine Angabe"}`),
      key: "prof-birth",
      open: isEdit("prof-birth") || !!e?.birthDate || !!e?.sex,
      editor: `<div class="field"><label for="prof-birth">Geburtsdatum</label><input id="prof-birth" data-prof="birthDate" type="date" max="${esc(today())}" value="${esc(f.birthDate)}" ${e?.birthDate ? 'aria-invalid="true"' : ""}>${
        e?.birthDate ? errOf(e, "birthDate") : !f.birthDate && p.birth_year ? `<p class="muted small">Bisher nur das Geburtsjahr ${esc(String(p.birth_year))} eingetragen.</p>` : ""
      }</div><div class="field"><label for="prof-sex">Geschlecht</label><select id="prof-sex" data-prof="sex">${opt(D.SEX_OPTIONS, f.sex)}</select>${errOf(e, "sex")}</div>`,
    })}
    ${srowHtml({ icon: "ruler", label: "Körpergröße", value: esc(f.height.trim() ? `${f.height.trim()} cm` : "–"), key: "prof-height", open: isEdit("prof-height") || !!e?.height, editor: `<div class="field"><label for="prof-height">Größe (cm)</label><input id="prof-height" data-prof="height" type="text" inputmode="decimal" value="${esc(f.height)}" ${e?.height ? 'aria-invalid="true"' : ""}>${errOf(e, "height")}</div>` })}
    ${f.sex === "female" ? srowHtml({ icon: "baby", label: "Schwangerschaft/Stillzeit", value: esc(D.LIFE_PHASE_OPTIONS.find((o) => o.value === f.lifePhase)?.label ?? ""), key: "prof-phase", open: isEdit("prof-phase") || !!e?.lifePhase, editor: `<div class="field"><label for="prof-phase">Schwangerschaft/Stillzeit</label><select id="prof-phase" data-prof="lifePhase">${opt(D.LIFE_PHASE_OPTIONS, f.lifePhase)}</select>${errOf(e, "lifePhase")}</div>` }) : ""}
    ${srowHtml({ icon: "wineOff", label: "Ich lebe alkoholfrei", inline: true, control: switchInput('data-alcfree="1"', setting(db, "ui.alcohol_free") === "1", "Ich lebe alkoholfrei") })}
    </div>
    <p class="muted small card-info">Geschlecht, Alter und Größe braucht die App für Energiebedarf und Referenzwerte – wie am PC. Alkoholfrei: Die Kernwerte in Prime zeigen keine Alkohol-Kachel, jeder Tag zählt mit 0,0 g.</p>
    ${autoNote("profile", Boolean(e && Object.values(e).some(Boolean)))}
    ${syncNote}
  </section>`;
}

function mealsCard(db) {
  const S = X.S;
  const cur = currentMeals(db);
  const f = S.setMeals ?? mealForm(cur);
  const e = f.errors;
  const active = shownCount(f);
  // Zeilen nach Vorschlag A (1.269.0, wie PC 1.0.333): Mahlzeiten als Chips (an/aus) mit „+ Add“,
  // die Namen hinter dem Stift. Die Chips sind Kontrollkästchen – Speichern wie bisher.
  const full = active >= PS.MAX_MEALS;
  const chip = (attr, on, name) =>
    `<label class="meal-chip${on ? " is-on" : ""}${!on && full ? " is-blocked" : ""}"><input type="checkbox" class="sr-only" ${attr} ${on ? "checked" : ""} ${!on && full ? "disabled" : ""}><span>${on ? "✓ " : ""}${esc(name)}</span></label>`;
  const chips =
    PS.DEFAULT_MEALS.map((s) => chip(`data-meal-show="${s}"`, !f.hidden.includes(s), (f.names[s] ?? "").trim() || PS.MEAL_LABELS[s])).join("") +
    f.extras.map((n, i) => chip(`data-meal-xshow="${i}"`, f.extraShow[i] !== false, n.trim() || "(ohne Namen)")).join("") +
    `<button class="meal-chip meal-chip--add" data-act="meal-extra-add" aria-label="Eigene Mahlzeit hinzufügen" ${f.extras.length >= 2 * PS.MAX_MEALS ? "disabled" : ""}>+ Add</button>`;
  const workoutChips = N.WORKOUT_MEALS.map((w) => chip(`data-meal-wshow="${esc(w)}"`, f.workout.includes(w), w)).join("");
  const nameFields =
    PS.DEFAULT_MEALS.map(
      (s) => `<div class="field"><label for="meal-${s}" class="small muted">${esc(PS.MEAL_LABELS[s])}</label><input id="meal-${s}" data-meal-name="${s}" type="text" maxlength="60" placeholder="${esc(PS.MEAL_LABELS[s])}" value="${esc(f.names[s] ?? "")}" ${e?.[s] ? 'aria-invalid="true"' : ""}>${errOf(e, s)}</div>`,
    ).join("") +
    f.extras
      .map(
        (n, i) => `<div class="set-meal-extra"><div class="field"><label for="meal-x${i}" class="small muted">Eigene Mahlzeit ${i + 1}</label><input id="meal-x${i}" data-meal-extra="${i}" type="text" maxlength="60" value="${esc(n)}" ${e?.[`extras.${i}`] ? 'aria-invalid="true"' : ""}>${errOf(e, `extras.${i}`)}</div>
        <button class="btn sm ghost danger" data-act="meal-extra-del" data-arg="${i}" aria-label="Mahlzeit entfernen">✕</button></div>`,
      )
      .join("");
  const nameErr = Boolean(e && Object.keys(e).some((k) => k !== "hidden" && e[k]));
  const names = [...PS.DEFAULT_MEALS.map((s) => (f.names[s] ?? "").trim() || PS.MEAL_LABELS[s]), ...f.extras.map((n) => n.trim() || "(ohne Namen)")];
  return `<section class="card" id="set-meals">
    <div class="wo-head"><h3>Mahlzeiten</h3><span class="tag">${active} von ${PS.MAX_MEALS}</span></div>
    <p class="muted small card-info">Hervorgehoben = erscheint jeden Tag im Tagebuch; blass = steht nur zur Wahl (z. B. im Tagesverlauf). Tippen blendet ein oder aus. Standardmahlzeiten umbenennen (leer = Standardname), eigene Mahlzeiten mit „+ Add“ hinten anhängen. Gilt nur für künftige Einträge. Workout-Richtwerte: für die Hinweise im Tagesverlauf bei Krafttraining und intensivem Cardio; pro kg rechnet mit deinem letzten Gewicht, ohne Gewicht gelten die festen Gramm.</p>
    <div class="srows">
    ${srowHtml({ icon: "utensils", label: "Im Tagebuch", note: `${active} von ${PS.MAX_MEALS}`, control: `<div class="chip-row">${chips}</div>` })}
    ${srowHtml({ icon: "protein", label: "Workout-Mahlzeiten", note: "stehen immer zur Wahl", control: `<div class="chip-row">${workoutChips}</div>` })}
    ${srowHtml({ icon: "rows", label: "Namen", value: esc(names.join(" · ")), key: "meal-names", open: isEdit("meal-names") || nameErr, editor: nameFields })}
    </div>
    ${errOf(e, "hidden")}${errOf(e, "extras")}
    ${e ? `<div class="row-actions"><button class="btn sm ghost" data-act="meal-discard">Verwerfen</button></div>` : ""}
    ${autoNote("meals", Boolean(e && Object.values(e).some(Boolean)))}
    ${workoutTargetsHtml(db)}
    ${syncNote}
  </section>`;
}

// ------------------------------------------------------------------ Workout-Richtwerte (1.110.0, wie PC 1.0.184)

const WTL = () => D.workoutTimeline;
const WT_FIELDS = [
  ["postCarbsG", "Kohlenhydrate ab", "g", "fest"],
  ["postProteinG", "Protein ab", "g", "fest"],
  ["postCarbsPerKg", "Kohlenhydrate ab", "g/kg", "pro kg"],
  ["postProteinPerKg", "Protein ab", "g/kg", "pro kg"],
  ["postWindowMin", "Post-Workout innerhalb von", "min", "nach dem Training"],
  ["preLightFrom", "Pre-Workout ab", "min", "vor dem Training"],
  ["preLightTo", "Pre-Workout bis", "min", "vor dem Training"],
  ["preMealKcal", "Mahlzeit 1–3 Stunden vorher ab", "kcal", ""],
];

/** Richtwerte für die Hinweise im Tagesverlauf (Einstellung `ui.workout_targets`, mit dem PC abgeglichen). */
function workoutTargetsHtml(db) {
  const S = X.S;
  const f = S.setWt ?? { draft: WTL().workoutTargetsDraft(WTL().parseWorkoutTargets(setting(db, WTL().WORKOUT_TARGETS_SETTING))), errors: null };
  const d = f.draft;
  const input = (k) => {
    const [, label, unit, note] = WT_FIELDS.find(([x]) => x === k);
    return `<div class="field"><label for="wt-${k}" class="small muted">${esc(label)} (${esc(unit)})${note && note !== "fest" && note !== "pro kg" ? ` · ${esc(note)}` : ""}</label>
        <input id="wt-${k}" data-wt="${k}" type="text" inputmode="${unit === "g/kg" ? "decimal" : "numeric"}" value="${esc(d[k])}" ${f.errors?.[k] ? 'aria-invalid="true"' : ""}>${errOf(f.errors, k)}</div>`;
  };
  const v = (k, unit) => (String(d[k] ?? "").trim() ? `${String(d[k]).trim()} ${unit}` : "–");
  const perKg = d.mode === "perKg";
  const err = (...ks) => ks.some((k) => f.errors?.[k]);
  const carbs = perKg ? "postCarbsPerKg" : "postCarbsG";
  const protein = perKg ? "postProteinPerKg" : "postProteinG";
  const u = perKg ? "g/kg" : "g";
  // Zeilen nach Vorschlag A (1.269.0, wie PC 1.0.333)
  return `<div class="set-wt" id="set-workout-targets">
    <h4 class="set-wt__title">Workout-Richtwerte</h4>
    <div class="srows">
    ${srowHtml({ icon: "scale", label: "Post-Workout bemessen", control: `<div class="segmented set-wt__mode" role="radiogroup" aria-label="Post-Workout bemessen">
      <button type="button" role="radio" aria-checked="${!perKg}" class="${!perKg ? "is-active" : ""}" data-act="wt-mode" data-arg="fixed">Feste Gramm</button>
      <button type="button" role="radio" aria-checked="${perKg}" class="${perKg ? "is-active" : ""}" data-act="wt-mode" data-arg="perKg">Pro kg Körpergewicht</button>
    </div>` })}
    ${srowHtml({ icon: "wheat", label: "Kohlenhydrate ab", value: esc(v(carbs, u)), key: "wt-carbs", open: isEdit("wt-carbs") || err(carbs), editor: input(carbs) })}
    ${srowHtml({ icon: "protein", label: "Protein ab", value: esc(v(protein, u)), key: "wt-protein", open: isEdit("wt-protein") || err(protein), editor: input(protein) })}
    ${srowHtml({ icon: "clock", label: "Post-Workout innerhalb von", value: esc(`${v("postWindowMin", "min")} nach dem Training`), key: "wt-window", open: isEdit("wt-window") || err("postWindowMin"), editor: input("postWindowMin") })}
    ${srowHtml({ icon: "clock", label: "Pre-Workout", value: esc(`${String(d.preLightFrom ?? "").trim() || "–"}–${String(d.preLightTo ?? "").trim() || "–"} min vor dem Training`), key: "wt-pre", open: isEdit("wt-pre") || err("preLightFrom", "preLightTo"), editor: input("preLightFrom") + input("preLightTo") })}
    ${srowHtml({ icon: "utensils", label: "Mahlzeit 1–3 Stunden vorher ab", value: esc(v("preMealKcal", "kcal")), key: "wt-premeal", open: isEdit("wt-premeal") || err("preMealKcal"), editor: input("preMealKcal") })}
    </div>
    ${f.errors ? `<p class="field-error">Nicht gespeichert – bitte die markierten Felder prüfen.</p>` : ""}
    <div class="row-actions">
      <button class="btn sm ghost" data-act="wt-default">Standardwerte wiederherstellen</button>
      ${f.errors ? `<button class="btn sm ghost" data-act="wt-discard">Verwerfen</button>` : ""}
    </div>
  </div>`;
}

function readWt() {
  const S = X.S;
  const f = S.setWt ?? { draft: WTL().workoutTargetsDraft(WTL().parseWorkoutTargets(setting(buildDb(), WTL().WORKOUT_TARGETS_SETTING))), errors: null };
  for (const el of document.querySelectorAll("[data-wt]")) f.draft[el.dataset.wt] = el.value;
  S.setWt = f;
  return f;
}

function methodsCard(db) {
  const S = X.S;
  const cur = PS.parseMethods(setting(db, "measurement_methods"));
  const f = S.setMethods ?? { list: cur, errors: null };
  const e = f.errors;
  // 1.262.0 (wie PC 1.0.325, Vorschlag A des Nutzers): je Thema eine Zeile mit Chips und „+ Add“
  const topics = PS.METHOD_TOPICS.map(([k, label]) => {
    const items = f.list[k] ?? [];
    const chips = items
      .map((m, i) => {
        const err = e?.[`${k}.${i}`];
        if (!m || err) {
          return `<span class="method-add"><input data-method="${k}.${i}" type="text" maxlength="40" value="${esc(m)}" placeholder="Neue Methode" aria-label="${esc(label)}: neue Methode" ${err ? 'aria-invalid="true"' : ""} ${!m ? "autofocus" : ""}><button class="method-chip__del" data-act="method-del" data-arg="${k}.${i}" aria-label="${m ? `${esc(m)} entfernen` : "Abbrechen"}">✕</button></span>${errOf(e, `${k}.${i}`)}`;
        }
        return `<span class="method-chip">${esc(m)}<button class="method-chip__del" data-act="method-del" data-arg="${k}.${i}" aria-label="${esc(m)} entfernen">✕</button></span>`;
      })
      .join("");
    const adding = items.some((m) => !m);
    return `<li class="method-row"><span class="method-row__label">${esc(label)}</span><div class="method-row__values">${chips}${
      adding || items.length >= 30 ? "" : `<button class="method-add-chip" data-act="method-add" data-arg="${k}" aria-label="${esc(label)}: Methode hinzufügen">+ Add</button>`
    }${errOf(e, k)}</div></li>`;
  }).join("");
  return `<section class="card" id="set-methods">
    <h3>Messmethoden</h3>
    <p class="muted small card-info">Je Thema die Methoden, die du beim Erfassen wählst (z. B. Waage, Maßband, Polar) – höchstens 30, je bis 40 Zeichen. „+ Add“ öffnet ein kleines Feld in der Zeile; gespeichert wird beim Verlassen des Felds.</p>
    <ul class="method-rows">${topics}</ul>
    ${e ? `<div class="row-actions"><button class="btn sm ghost" data-act="method-discard">Verwerfen</button></div>` : ""}
    ${autoNote("methods", Boolean(e && Object.values(e).some(Boolean)))}
    ${syncNote}
  </section>`;
}

/** Tagesablauf: welche Punkte erscheinen (1.130.0, wie PC 1.0.204) – speichert sofort */
function flowPrefsHtml(p) {
  const hidden = new Set(p.flowHidden ?? []);
  const F = D.dayFlow;
  return srowHtml({
    icon: "rows",
    label: "Tagesablauf zeigt",
    control: `<div class="srow__switches">${F.FLOW_KEYS.map((k) => `<label class="sw-label">${switchInput(`data-flowpref="${k}"`, !hidden.has(k), F.FLOW_LABELS[k])}<span>${esc(F.FLOW_LABELS[k])}</span></label>`).join("")}</div>`,
  });
}

function appearanceCard() {
  const p = X.S.prefs;
  const ov = p.overviewMode ?? "reduced";
  return `<section class="card" id="set-appearance">
    <h3>Darstellung</h3>
    <p class="muted small card-info">Ansicht der App – Prime: ${esc(D.appMode.APP_MODE_HINTS.prime)} Charged: ${esc(D.appMode.APP_MODE_HINTS.charged)} Der Schalter steht auch oben im Menü. Animationen: „Voll“ mit gleitenden Schaltern, pulsierendem Speichern, hochzählenden Zahlen und Gummiband am Rand, „Reduziert“ ohne Bewegung, „Aus“ ganz ohne. Overview „Reduziert“: oben „Heute“ (Erholung, Kalorien und Protein, Training, offene Punkte, Wasser und Schritte), die übrigen Karten zugeklappt mit einer Kennzahl; abgewählte Punkte fehlen im Tagesablauf. Alles gilt nur auf diesem Handy.</p>
    <div class="srows">
    ${srowHtml({ icon: "sparkles", label: "Ansicht der App", control: modeSwitchHtml() })}
    ${srowHtml({ icon: "palette", label: "Design", control: segmented("pref-theme", DP.THEMES, p.theme) })}
    ${srowHtml({ icon: "sparkles", label: "Animationen", control: segmented("pref-motion", D.motion.MOTION_LEVELS, D.motion.parseMotionLevel(p.motion)) })}
    ${srowHtml({ icon: "bar", label: "Untere Leiste zeigt", control: segmented("pref-barlabels", DP.BAR_LABELS, p.barLabels) })}
    ${srowHtml({ icon: "grid", label: "Overview", control: segmented("pref-ovmode", [["reduced", "Reduziert"], ["full", "Ausführlich"]], ov) })}
    ${ov === "reduced" ? flowPrefsHtml(p) : ""}
    </div>
    ${X.barSlotsHtml()}
    ${deviceNote}
  </section>`;
}

/** Pausen-Signal (1.377.4): Musik kurz absenken (Test) und Mitteilung am Pausenende – je Gerät */
function restSignalCard() {
  const p = X.S.prefs;
  const perm = typeof Notification === "undefined" ? "unsupported" : Notification.permission;
  const notifyNote =
    perm === "unsupported"
      ? "Auf diesem Gerät nicht verfügbar (iPhone: App zum Home-Bildschirm hinzufügen)."
      : perm === "denied"
        ? "Mitteilungen sind für die App blockiert – in den Geräte-Einstellungen erlauben."
        : "Mit Systemton, solange die App geöffnet ist.";
  return `<section class="card" id="set-restsignal">
    <h3>Pausen-Signal</h3>
    <p class="muted small card-info">Am Ende einer Satzpause oder eines Seitenwechsels kommt ein heller Doppelton, dann der Klang, etwas lauter als bisher; die Pausenleiste blinkt dreimal. „Musik kurz leiser“ bittet das System, laufende Musik während des Signals abzusenken – auf dem iPhone nicht verlässlich, bitte ausprobieren.</p>
    <div class="srows">
    ${srowHtml({ icon: "bell", label: "Musik beim Signal kurz leiser (Test)", control: segmented("pref-restduck", [["off", "Aus"], ["on", "Ein"]], p.restDuck ? "on" : "off") })}
    ${srowHtml({ icon: "bell", label: "Mitteilung am Pausenende", note: notifyNote, control: segmented("pref-restnotify", [["off", "Aus"], ["on", "Ein"]], p.restNotify ? "on" : "off") })}
    </div>
  </section>`;
}

function dayStartCard(db) {
  const v = PS.validDayStart(setting(db, "ui.day_start")) ?? "00:00";
  const err = X.S.dayStartError;
  return `<section class="card" id="set-daystart">
    <h3>Tageswechsel</h3>
    <p class="muted small card-info">Bis zu dieser Uhrzeit zählt alles noch zum Vortag (Voreinstellung 00:00 Uhr, spätestens 12:00 Uhr). Tagesverlauf „Optimiert“: Die Schlafzeit aus dem Schlafprotokoll wird zusammengeklappt, solange dort nichts eingetragen ist.</p>
    <div class="srows">
    ${srowHtml({
      icon: "clock",
      label: "Neuer Tag beginnt um",
      note: `„Heute“ ist gerade der ${esc(D.formatDate(today()))}`,
      value: esc(`${v} Uhr`),
      key: "daystart",
      open: isEdit("daystart") || !!err,
      editor: `<div class="field"><label for="day-start">Neuer Tag beginnt um</label><input id="day-start" type="time" value="${esc(v)}" data-daystart="1">${err ? `<p class="field-error">${esc(err)}</p>` : ""}</div>${v !== "00:00" ? `<button class="btn sm ghost" data-act="daystart-reset">Auf 00:00 Uhr zurücksetzen</button>` : ""}`,
    })}
    ${srowHtml({ icon: "utensils", label: "Tagesverlauf der Mahlzeiten", control: segmented("mtl-foldset", [["sleep", "Optimiert (Schlafdaten)"], ["all", "Alles anzeigen"]], setting(db, "ui.meals_sleep_fold") === "all" ? "all" : "sleep") })}
    </div>
    ${syncNote}
  </section>`;
}

function statusLine(kind) {
  const text = reminderStatusText(kind);
  return text ? `<br><span class="small muted">${esc(text)}</span>` : "";
}

const REM_ICONS = { weigh: "scale", supplements: "pill", water: "water", hrt: "syringe", holiday: "calendar" };

function remindersCard(db) {
  const p = X.S.prefs;
  const secret = setting(db, "secret_protocols") === "1";
  const hints = { weigh: "wenn für heute noch kein Gewicht eingetragen ist", supplements: "wenn für heute noch keine Einnahme eingetragen ist", water: "im gewählten Abstand, bis das Trinkziel des Tages erreicht ist", hrt: "am Tag der nächsten Gabe laut bisherigem Abstand, solange sie fehlt", holiday: "am Tag vor einem Feiertag (Auswahl unter Checklisten → Wochenübersicht)" };
  const kinds = D.REMINDER_KINDS.filter((k) => k !== "hrt" || secret);
  const perm = typeof Notification === "undefined" ? "none" : Notification.permission;
  return `<section class="card" id="set-reminders">
    <h3>Erinnerungen</h3>
    <p class="muted small card-info">Höchstens einmal am Tag ab der gewählten Uhrzeit – als Hinweis oben in der Overview und, wenn erlaubt, als Benachrichtigung. Ohne Server meldet sich die App nur, solange sie geöffnet ist (auch kurz im Hintergrund), nicht bei geschlossener App.</p>
    <div class="srows">${kinds
      .map((k) => {
        const on = p.reminders[k].on;
        const status = reminderStatusText(k);
        return srowHtml({
          icon: REM_ICONS[k],
          label: D.REMINDER_LABELS[k],
          note: esc(status || hints[k]),
          inline: true,
          control: switchInput(`data-rem-on="${k}"`, on, D.REMINDER_LABELS[k]),
          value: `<span class="${on ? "" : "muted"}">${esc(k === "water" ? D.waterRuleText(p.reminders.water) : `täglich ab ${p.reminders[k].time || "–"} Uhr`)}</span>`,
          key: `rem-${k}`,
          open: isEdit(`rem-${k}`),
          editor: `<div class="field"><label for="rem-time-${k}">${k === "water" ? "Ab" : "Uhrzeit"}</label><input id="rem-time-${k}" type="time" data-rem-time="${k}" value="${esc(p.reminders[k].time)}" ${on ? "" : "disabled"}></div>${
            k === "water"
              ? `<div class="field"><label for="rem-until">Bis</label><input id="rem-until" type="time" data-rem-until="1" value="${esc(p.reminders.water.until ?? "20:00")}" ${on ? "" : "disabled"}></div>
                <div class="field"><span class="field-label">Abstand</span>${segmented("rem-every", D.WATER_EVERY_HOURS.map((h) => [String(h), `${h} Std.`]), String(p.reminders.water.everyH ?? 2))}</div>`
              : ""
          }`,
        });
      })
      .join("")}</div>
    ${
      perm === "default"
        ? `<button class="btn block" data-act="notify-permit">Benachrichtigungen erlauben</button>`
        : perm === "denied"
          ? `<p class="muted small">Benachrichtigungen sind für die App ausgeschaltet (Einstellungen des Handys). Die Hinweise erscheinen trotzdem in der Overview.</p>`
          : perm === "none"
            ? `<p class="muted small">Dieses Handy bietet der App keine Benachrichtigungen an (auf dem iPhone erst, wenn die App zum Home-Bildschirm hinzugefügt ist). Die Hinweise erscheinen in der Overview.</p>`
            : `<button class="btn sm ghost" data-act="notify-test">Probe-Benachrichtigung</button>`
    }
    ${deviceNote}
  </section>`;
}

function quickCard() {
  const p = X.S.prefs;
  const items = DP.quickItems(QUICK, p.quick, { all: true });
  return `<section class="card" id="set-quick">
    <h3>Schnellerfassung</h3>
    <p class="muted small card__note">Was das „+“ in der unteren Leiste anbietet und in welcher Reihenfolge.</p>
    <div class="srows">${items
      .map((q, i) =>
        srowHtml({
          label: q.label,
          inline: true,
          control: `<span class="row-actions"><button class="btn sm ghost" data-act="quick-move" data-arg="${q.id}|-1" ${i === 0 ? "disabled" : ""} aria-label="${esc(q.label)} nach oben">↑</button><button class="btn sm ghost" data-act="quick-move" data-arg="${q.id}|1" ${i === items.length - 1 ? "disabled" : ""} aria-label="${esc(q.label)} nach unten">↓</button></span>${switchInput(`data-quick-show="${q.id}"`, !p.quick.hidden.includes(q.id), `${q.label} anzeigen`)}`,
        }),
      )
      .join("")}</div>
    ${p.quick.order.length || p.quick.hidden.length ? `<button class="btn sm ghost" data-act="quick-reset">Standard</button>` : ""}
    ${deviceNote}
  </section>`;
}

function layoutsCard() {
  return `<section class="card" id="set-layouts">
    <h3>Bereiche anordnen</h3>
    <p class="muted small card-info">Auf jeder Seite: eine Karte 3 Sekunden halten – alle Karten klappen zu und wackeln. Dann ziehen und ablegen, mit dem Auge aus- oder einblenden, oben „Fertig“. „Standard“ stellt die Seite zurück. Gilt für dieses Handy.</p>
    <div class="srows">${srowHtml({ icon: "grid", label: "Karten anordnen", note: "eine Karte 3 Sekunden halten, dann ziehen und ablegen" })}</div>
  </section>`;
}

function secretCard(db) {
  const on = setting(db, "secret_protocols") === "1";
  return `<section class="card" id="set-secret">
    <h3>Secret Protocols</h3>
    <div class="srows">${srowHtml({ icon: "syringe", label: "Bereich „Superhuman“ anzeigen", note: "Hormontherapie, Einnahme-Protokoll", inline: true, control: switchInput('data-secret="1"', on, "Bereich Superhuman anzeigen") })}</div>
    <p class="muted small card-info">Ausgeschaltet verschwindet der Bereich aus dem Menü; gespeicherte Einträge bleiben erhalten.</p>
    ${syncNote}
  </section>`;
}

function transferCard(db) {
  const p = X.S.prefs;
  // Zeilen nach Vorschlag A (1.269.0, wie PC 1.0.333)
  return `<section class="card" id="set-transfer">
    <h3>Datensicherung</h3>
    <p class="muted small card-info">Erinnerung ans Senden: Hinweis in der Overview, wenn Daten offen sind und so lange nichts an den PC gesendet wurde. Erinnerung an die Datensicherung: Hinweis, wenn so lange keine Sicherung erstellt wurde – ohne PC ist die Sicherungsdatei (z. B. in iCloud Drive) der einzige Schutz, falls das Handy verloren geht oder die App gelöscht wird. Sicherung, Export und Import selbst stehen unter Import/Export.</p>
    <div class="srows">
    ${srowHtml({ icon: "bell", label: "Erinnerung ans Senden", control: `<select id="send-remind" data-transfer="remindDays" aria-label="Erinnerung ans Senden">${DP.SEND_REMIND_DAYS.map((d) => `<option value="${d}" ${d === p.transfer.remindDays ? "selected" : ""}>${d === 0 ? "aus" : d === 1 ? "nach 1 Tag" : `nach ${d} Tagen`}</option>`).join("")}</select>` })}
    ${srowHtml({ icon: "shield", label: "Erinnerung an die Datensicherung", control: `<select id="backup-remind" data-transfer="backupDays" aria-label="Erinnerung an die Datensicherung">${DP.BACKUP_REMIND_DAYS.map((d) => `<option value="${d}" ${d === p.transfer.backupDays ? "selected" : ""}>${d === 0 ? "aus" : d === 1 ? "täglich" : d === 7 ? "wöchentlich" : `alle ${d} Tage`}</option>`).join("")}</select>` })}
    ${srowHtml({ icon: "rows", label: "Nach dem Senden automatisch als übertragen markieren", note: "sobald die Datei weitergegeben oder gesichert ist", inline: true, control: switchInput('data-transfer="autoMark"', p.transfer.autoMark, "Automatisch als übertragen markieren") })}
    ${srowHtml({ icon: "rows", label: "Alles zu Import/Export", note: "Sicherung, Datei an den PC, Daten vom PC", inline: true, control: `<button class="btn sm" data-go="transfer">Öffnen</button>` })}
    </div>
    ${deviceNote}
  </section>`;
}

/**
 * Gruppen der Settings (1.117.0, Verbesserung 12): zuklappbar, mit Suche über alle Karten.
 * Offene Gruppen merkt sich die Sitzung (`S.setGroupsOpen`), damit sie nach dem Speichern offen bleiben.
 */
const SET_GROUPS = [
  ["ich", "Ich"],
  ["ziele", "Ziele"],
  ["erfassen", "Erfassen"],
  ["app", "App"],
  ["weiteres", "Weiteres"],
];

/** Überschriften der Karten einer Gruppe (für die Zeile unter dem Gruppennamen) */
const cardTitles = (html) => [...html.matchAll(/<h3[^>]*>([^<]+)/g)].map((m) => m[1].trim());

function groupHtml(id, title, cards, open) {
  const body = cards.filter(Boolean).join("");
  if (!body) return "";
  const names = cardTitles(body);
  return `<section class="set-group${open ? " is-open" : ""}" data-set-group="${id}">
    <button class="set-group__head" data-act="set-group" data-arg="${id}" aria-expanded="${open}">
      <span><b>${esc(title)}</b><span class="muted small set-group__names">${esc(names.join(" · "))}</span></span>
      <span class="chev" aria-hidden="true">${open ? "▾" : "▸"}</span>
    </button>
    <div class="set-group__body"${open ? "" : " hidden"}>${body}</div>
  </section>`;
}

/**
 * Settings → Quick Fill (1.269.0, wie PC `QuickFillPanel`): welche Werte gesammelt nachgetragen werden.
 * Gleiche Einstellung wie am PC (`ui.quick_fill`), geht mit „An den PC senden“ zurück.
 */
function qfMetrics() {
  return (X.S.catalog?.body?.metrics ?? []).filter((m) => !m.archived);
}

function quickFillCard(db) {
  const Q = D.quickFill;
  const raw = setting(db, Q.QUICK_FILL_KEY);
  const metrics = qfMetrics();
  const rules = new Map(Q.effectiveRules(Q.parseFillRules(raw), metrics).map((x) => [x.metricId, x]));
  const sleep = Q.parseSleepRule(raw);
  const grip = Q.parseGripRule(raw);
  const showImported = !!X.S.qfShowImported;
  const QD = D.quickFillDay;
  const day = QD.parseDayRules(raw);
  const quiet = Q.parseQuiet(raw);
  const RH = Q.FILL_RHYTHMS;
  const rhythm = (attr, value, label) =>
    `<select ${attr} aria-label="${esc(label)}">${RH.map((x) => `<option value="${x}" ${x === value ? "selected" : ""}>${esc(Q.RHYTHM_LABELS[x])}</option>`).join("")}</select>`;
  // Uhrzeit der Erinnerung (1.307.0 wie PC 1.0.370): nur mit Rhythmus, leer = Standardzeit
  const timeIn = (attr, value, on, label) => `<input type="time" class="qfs-time" ${attr} value="${esc(value ?? Q.DEFAULT_FILL_TIME)}" ${on ? "" : "disabled"} aria-label="${esc(label)}: Uhrzeit der Erinnerung">`;
  const chosen =
    [...rules.values()].filter((x) => x.withMeasurement || x.rhythm !== "off").length +
    (sleep.night ? 1 : 0) +
    sleep.fields.length +
    (grip.rhythm !== "off" ? 1 : 0) +
    Object.values(day).filter((r) => r.rhythm !== "off").length;
  const visible = metrics.filter((m) => showImported || !Q.IMPORTED_METRIC_IDS.has(m.id));
  const sections = D.metricSections(visible.map((m) => ({ ...m, category: m.category ?? "other" })))
    .filter((sec) => sec.groups.some((g) => g.metrics.length))
    .map(
      (sec) => `<h4 class="logs-sub">${esc(sec.label)}</h4><div class="srows">${sec.groups
        .flatMap((g) => g.metrics)
        .map((m) => {
          const rule = rules.get(m.id) ?? { withMeasurement: false, rhythm: "off" };
          return srowHtml({
            label: m.name,
            note: esc(`${m.unit ?? ""}${Q.IMPORTED_METRIC_IDS.has(m.id) ? " · kommt per Import" : ""}`),
            control: `<div class="qfs-ctl"><label class="sw-label">${switchInput(`data-qfs-meas="${esc(m.id)}"`, rule.withMeasurement, `${m.name}: bei Messung abfragen`)}<span>bei Messung</span></label>${rhythm(`data-qfs-rhythm="${esc(m.id)}"`, rule.rhythm, `${m.name}: Rhythmus`)}${timeIn(`data-qfs-time="${esc(m.id)}"`, rule.time, rule.rhythm !== "off", m.name)}</div>`,
          });
        })
        .join("")}</div>`,
    )
    .join("");
  return `<section class="card" id="set-quick-fill">
    <div class="wo-head"><h3>Quick Fill</h3><span class="tag">${chosen} Werte</span></div>
    <p class="muted small card-info">Werte, die nicht über Waagen-Bild, Polar, Uhr, Ring oder Laborbefund kommen, sammelt die App und fragt sie gesammelt ab – „Nachtragen“ in der Overview. Bei Messung: fehlt der Wert an der letzten Messung der Körperzusammensetzung (höchstens 30 Tage zurück). Rhythmus: der letzte Wert ist älter als gewählt.</p>
    <div class="srows">
    ${srowHtml({ icon: "rows", label: "Ausgewählt", note: `${chosen} Werte`, control: `<span class="row-actions"><button class="btn sm" data-go="quickfill">Jetzt nachtragen</button><button class="btn sm ghost" data-act="qfs-default">Standardwerte</button></span>` })}
    ${srowHtml({ icon: "rows", label: "Auch Werte zeigen, die ein Import liefert", inline: true, control: `<input type="checkbox" class="sw-input" role="switch" data-act="qfs-imported" ${showImported ? "checked" : ""} aria-label="Auch importierte Werte zeigen">` })}
    ${srowHtml({ icon: "moon", label: "Ruhezeit", note: "keine Erinnerung; was hineinfällt, kommt an ihrem Ende", control: `<div class="qfs-ctl"><input type="time" class="qfs-time" data-qfs-quiet="from" value="${esc(quiet.from)}" aria-label="Ruhezeit von"><span class="muted small">bis</span><input type="time" class="qfs-time" data-qfs-quiet="to" value="${esc(quiet.to)}" aria-label="Ruhezeit bis"></div>` })}
    </div>
    <h4 class="logs-sub">Tageswerte</h4>
    <div class="srows">
    ${QD.DAY_FILL_VALUES.map((d) => srowHtml({ icon: "calendar", label: d.label, note: esc(d.note), control: `<div class="qfs-ctl">${rhythm(`data-qfs-day="${esc(d.key)}"`, day[d.key].rhythm, `${d.label}: Rhythmus`)}${timeIn(`data-qfs-daytime="${esc(d.key)}"`, day[d.key].time, day[d.key].rhythm !== "off", d.label)}</div>` })).join("")}
    </div>
    <h4 class="logs-sub">Schlaf</h4>
    <div class="srows">
    ${srowHtml({ icon: "sleep", label: "Letzte Nacht fehlt ganz", note: "Zubettgehen und Aufstehen abfragen", inline: true, control: switchInput('data-qfs-night="1"', sleep.night, "Letzte Nacht fehlt ganz") })}
    ${Q.SLEEP_FILL_FIELDS.map((f) => srowHtml({ icon: "moon", label: `${f.label} (${f.unit})`, note: "wenn sie im Eintrag der letzten Nacht fehlt", inline: true, control: switchInput(`data-qfs-sleep="${esc(f.key)}"`, sleep.fields.includes(f.key), f.label) })).join("")}
    ${srowHtml({ icon: "moon", label: "Erinnerung an den Schlaf", control: timeIn('data-qfs-sleeptime="1"', sleep.time, sleep.night || sleep.fields.length > 0, "Schlaf") })}
    </div>
    <h4 class="logs-sub">Griffkraft</h4>
    <div class="srows">${srowHtml({ icon: "protein", label: "Griffkraft (links und rechts, kg) abfragen", control: `<div class="qfs-ctl">${rhythm('data-qfs-grip="1"', grip.rhythm, "Griffkraft: Rhythmus")}${timeIn('data-qfs-griptime="1"', grip.time, grip.rhythm !== "off", "Griffkraft")}</div>` })}</div>
    ${sections}
    ${syncNote}
  </section>`;
}

/** Auswahl aus den Feldern lesen und speichern (nicht sichtbare Werte behalten ihren Stand). */
async function saveQuickFill({ reset = false } = {}) {
  const Q = D.quickFill;
  const db = buildDb();
  const raw = setting(db, Q.QUICK_FILL_KEY);
  const metrics = qfMetrics();
  if (reset) {
    await saveSettings("quickfill", [[Q.QUICK_FILL_KEY, Q.serializeFillRules(metrics.map((m) => Q.defaultRule(m.id)), Q.DEFAULT_SLEEP_RULE, Q.DEFAULT_GRIP_RULE, { day: D.quickFillDay.storeDayRules(D.quickFillDay.defaultDayRules()), quiet: Q.DEFAULT_QUIET })]]);
    return X.rerender();
  }
  const rules = new Map(Q.effectiveRules(Q.parseFillRules(raw), metrics).map((x) => [x.metricId, { ...x }]));
  for (const el of document.querySelectorAll("[data-qfs-meas]")) {
    const r = rules.get(el.dataset.qfsMeas);
    if (r) r.withMeasurement = el.checked;
  }
  for (const el of document.querySelectorAll("[data-qfs-rhythm]")) {
    const r = rules.get(el.dataset.qfsRhythm);
    if (r) r.rhythm = el.value;
  }
  // Uhrzeiten (1.307.0)
  const timeOf = (el) => (el && Q.validFillTime(el.value) ? el.value : undefined);
  for (const el of document.querySelectorAll("[data-qfs-time]")) {
    const r = rules.get(el.dataset.qfsTime);
    const t = timeOf(el);
    if (r && t) r.time = t;
  }
  const night = document.querySelector("[data-qfs-night]")?.checked ?? Q.parseSleepRule(raw).night;
  const picked = new Set([...document.querySelectorAll("[data-qfs-sleep]")].filter((el) => el.checked).map((el) => el.dataset.qfsSleep));
  const oldSleep = Q.parseSleepRule(raw);
  const oldGrip = Q.parseGripRule(raw);
  const sleep = { night, fields: Q.SLEEP_FILL_FIELDS.map((f) => f.key).filter((k) => picked.has(k)), time: timeOf(document.querySelector("[data-qfs-sleeptime]")) ?? oldSleep.time };
  const grip = { rhythm: document.querySelector("[data-qfs-grip]")?.value ?? oldGrip.rhythm, time: timeOf(document.querySelector("[data-qfs-griptime]")) ?? oldGrip.time };
  const QD = D.quickFillDay;
  const day = QD.parseDayRules(raw);
  for (const el of document.querySelectorAll("[data-qfs-day]")) if (day[el.dataset.qfsDay]) day[el.dataset.qfsDay].rhythm = el.value;
  for (const el of document.querySelectorAll("[data-qfs-daytime]")) {
    const t = timeOf(el);
    if (t && day[el.dataset.qfsDaytime]) day[el.dataset.qfsDaytime].time = t;
  }
  const oldQuiet = Q.parseQuiet(raw);
  const quiet = { from: timeOf(document.querySelector('[data-qfs-quiet="from"]')) ?? oldQuiet.from, to: timeOf(document.querySelector('[data-qfs-quiet="to"]')) ?? oldQuiet.to };
  await saveSettings("quickfill", [[Q.QUICK_FILL_KEY, Q.serializeFillRules([...rules.values()], sleep, grip, { day: QD.storeDayRules(day), quiet })]]);
  X.rerender();
}

/** Tagesziele als Zeilen (1.269.0, Vorschlag A): aktueller Stand, der Stift öffnet die Eingabe. */
function goalsRowsCard(db) {
  const g = P.goalFor(db, today());
  const F = D.formatNumber;
  const pen = (v) => `<span class="srow__text">${v}</span><button type="button" class="srow__edit" data-act="goals-open" aria-label="Tagesziele ändern" title="Ändern">✎</button>`;
  const row = (icon, label, v) => `<div class="srow">${srowHtml({ icon, label }).replace(/^<div class="srow">|<\/div>$/g, "")}<div class="srow__value">${pen(esc(v))}</div></div>`;
  // Eiweiß je kg mit dem letzten Gewicht umgerechnet: „2,0 g/kg = 160 g“
  const kg = P.latestMeasurement(db, P.WEIGHT_METRIC_ID, today())?.value ?? null;
  const macro = (grams, pct, perKg) =>
    perKg != null ? `${F(perKg, 1)} g/kg${kg ? ` = ${F(Math.round(perKg * kg), 0)} g` : ""}` : pct != null ? `${F(pct, 0)} %${grams != null ? ` (${F(grams, 0)} g)` : ""}` : grams != null ? `${F(grams, 0)} g` : "–";
  const energy = !g
    ? "–"
    : g.energyMode === "dynamic"
      ? `Verbrauch dynamisch${g.energyAdjustKcal ? ` · ${g.energyAdjustKcal < 0 ? "Defizit" : "Überschuss"} ${F(Math.abs(g.energyAdjustKcal), 0)} kcal` : g.energyAdjustPercent ? ` · ${g.energyAdjustPercent < 0 ? "Defizit" : "Überschuss"} ${F(Math.abs(g.energyAdjustPercent), 0)} %` : " · Erhalt"}${g.calibrate ? " · kalibriert" : ""}`
      : g.energyKcal != null
        ? `${F(g.energyKcal, 0)} kcal · fester Wert`
        : "–";
  return `<section class="card" id="set-goals">
      <h3>Tagesziele</h3>
      <p class="muted small card-info">Energie (fest oder dynamisch aus dem Verbrauch), Makros, Schlaf, Gewicht, Schritte und Wasser – wie am PC. Der Stift öffnet die Eingabe.</p>
      <div class="srows">
      ${row("calendar", "Gültig ab", g ? D.formatDate(g.validFrom) : "noch kein Ziel")}
      ${row("flame", "Energie", energy)}
      ${row("protein", "Eiweiß", g ? macro(g.proteinG, g.proteinPct, g.proteinGPerKg) : "–")}
      ${row("wheat", "Kohlenhydrate", g ? macro(g.carbsG, g.carbsPct, null) : "–")}
      ${row("drop", "Fett", g ? macro(g.fatG, g.fatPct, null) : "–")}
      ${row("sleep", "Schlaf", g?.sleepMin != null ? `${F(g.sleepMin / 60, g.sleepMin % 60 ? 1 : 0)} h` : "–")}
      ${row("scale", "Zielgewicht", g?.weightKg != null ? `${F(g.weightKg, 1)} kg` : "–")}
      ${row("steps", "Tagesschrittziel", g?.steps != null ? `${F(g.steps, 0)} Schritte` : "–")}
      ${srowHtml({ icon: "steps", label: "Schrittziel zählt Cardio mit", inline: true, control: switchInput('data-stepsmode="1"', setting(db, "ui.steps_goal_mode") !== "steps", "Schrittziel zählt das Schritt-Äquivalent aus Cardio mit") })}
      ${row("water", "Trinkziel (Wasser)", g?.waterL != null ? `${F(g.waterL, 1)} l` : "–")}
      </div>
    </section>`;
}

/** Ganze Settings-Seite. */
export function viewSettings() {
  const S = X.S;
  let db = null;
  try {
    db = S.catalog ? buildDb() : null;
  } catch {
    db = null;
  }
  const open = PS.unsentSync(S.pcsettings);
  const isOpen = new Set(S.setGroupsOpen ?? []);
  const goalsCard = db ? goalsRowsCard(db) : `<section class="card"><h3>Tagesziele</h3><button class="btn block" data-act="goals-open">Tagesziele festlegen</button></section>`;
  const helpCard = `<section class="card">
      <h3>Hilfe</h3>
      <div class="srows">${srowHtml({ icon: "rows", label: "Hilfe", note: esc(`Version ${X.version} · Bedienung, Datenschutz und Datenaustausch`), inline: true, control: `<button class="btn sm" data-go="help">Öffnen</button>` })}</div>
      ${S.catalog?.startpaket && S.prefs.setup?.dismissed ? `<button class="linkbtn small" data-act="setup-show">„Erste Schritte“ wieder in der Overview zeigen</button>` : ""}
    </section>`;
  // Gruppen wie am PC (1.269.0, Vorschlag A): Ich · Ziele · Erfassen · App · Weiteres
  const groups = {
    ich: [db ? profileCard(db) : "", X.accountsCard(), db ? trainingProfileCard(db) : ""],
    ziele: [goalsCard, db ? weekGoalsCard(db) : "", db ? mainGoalsCard(db) : ""],
    erfassen: [db ? methodsCard(db) : "", db ? mealsCard(db) : "", quickCard(), db ? quickFillCard(db) : "", db ? remindersCard(db) : ""],
    app: [appearanceCard(), db ? dayStartCard(db) : "", sensorikSettingsCard(), restSignalCard(), db ? cardioSettingsCard(db) : "", db ? heartDisciplineCard(db) : "", db ? transferCard(db) : "", db ? layoutsCard(db) : ""],
    weiteres: [db ? secretCard(db) : "", visionSettingsCard(), faqCardHtml(), helpCard, errorLogCard(esc)],
  };
  // Suche bleibt nach dem Neuzeichnen aktiv
  if (String(S.setQuery ?? "").trim()) queueMicrotask(applySettingsSearch);
  return `${X.header("Settings")}<main class="wrap">
    <div class="set-search"><label for="set-q" class="sr-only">Settings durchsuchen</label>
      <input id="set-q" type="search" data-set-search="1" placeholder="Settings durchsuchen …" autocomplete="off" value="${esc(S.setQuery ?? "")}"></div>
    ${open ? `<section class="card hl"><p class="small">${open === 1 ? "1 Änderung" : `${open} Änderungen`} an den Einstellungen noch nicht am PC.</p><button class="btn block" data-go="send">An den PC senden</button></section>` : ""}
    ${SET_GROUPS.map(([id, title]) => groupHtml(id, title, groups[id], isOpen.has(id))).join("")}
    <p class="muted small set-search__none" hidden>Nichts gefunden.</p>
  </main>`;
}

/** Suche in den Settings: Karten mit Treffer zeigen, ihre Gruppen aufklappen (ohne neu zu zeichnen) */
export function applySettingsSearch() {
  const q = String(X.S.setQuery ?? "").trim().toLowerCase();
  let any = false;
  for (const g of document.querySelectorAll(".set-group")) {
    const body = g.querySelector(".set-group__body");
    const head = g.querySelector(".set-group__head");
    let hits = 0;
    for (const card of body.children) {
      const hit = !q || card.textContent.toLowerCase().includes(q);
      card.hidden = !hit;
      if (hit) hits++;
    }
    // Gruppenname passt, aber keine Karte: ganze Gruppe zeigen
    const titleHit = Boolean(q) && !hits && head.textContent.toLowerCase().includes(q);
    if (titleHit) for (const card of body.children) card.hidden = false;
    g.hidden = Boolean(q) && !hits && !titleHit;
    const open = q ? hits > 0 || titleHit : g.classList.contains("is-open");
    body.hidden = !open;
    head.setAttribute("aria-expanded", String(open));
    if (!g.hidden) any = true;
  }
  const none = document.querySelector(".set-search__none");
  if (none) none.hidden = any;
}

/** Eingabe im Suchfeld der Settings. `true` = behandelt. */
export function settingsInput(el) {
  if (!el.dataset?.setSearch) return false;
  X.S.setQuery = el.value;
  applySettingsSearch();
  return true;
}

// ------------------------------------------------------------------ Eingaben

/** Profilformular aus den Feldern lesen. */
function readProfile() {
  const S = X.S;
  const db = buildDb();
  const p = db.profile ?? {};
  const f = S.setProfile ?? { name: p.name ?? "", height: "", birthDate: p.birth_date ?? "", sex: p.sex ?? "", lifePhase: p.life_phase ?? "", errors: null };
  for (const el of document.querySelectorAll("[data-prof]")) f[el.dataset.prof] = el.value;
  S.setProfile = f;
  return f;
}

function readMeals() {
  const S = X.S;
  const cur = currentMeals(buildDb());
  const f = S.setMeals ?? mealForm(cur);
  for (const el of document.querySelectorAll("[data-meal-name]")) f.names[el.dataset.mealName] = el.value;
  for (const el of document.querySelectorAll("[data-meal-xshow]")) f.extraShow[Number(el.dataset.mealXshow)] = el.checked;
  for (const el of document.querySelectorAll("[data-meal-wshow]")) {
    const w = el.dataset.mealWshow;
    f.workout = el.checked ? [...new Set([...f.workout, w])] : f.workout.filter((x) => x !== w);
  }
  for (const el of document.querySelectorAll("[data-meal-show]")) {
    const s = el.dataset.mealShow;
    f.hidden = el.checked ? f.hidden.filter((h) => h !== s) : [...new Set([...f.hidden, s])];
  }
  for (const el of document.querySelectorAll("[data-meal-extra]")) f.extras[Number(el.dataset.mealExtra)] = el.value;
  S.setMeals = f;
  return f;
}

function readMethods() {
  const S = X.S;
  const f = S.setMethods ?? { list: PS.parseMethods(setting(buildDb(), "measurement_methods")), errors: null };
  for (const el of document.querySelectorAll("[data-method]")) {
    const [k, i] = el.dataset.method.split(".");
    if (f.list[k]) f.list[k][Number(i)] = el.value;
  }
  S.setMethods = f;
  return f;
}

async function savePrefs() {
  X.S.prefs = DP.normPrefs(X.S.prefs);
  await X.saveNow();
  X.applyPrefs();
}

/** Profilbild in die Profilzeile schreiben (geht wie das Profil mit „An den PC senden“ an den PC). */
async function saveProfilePhoto(photo) {
  const S = X.S;
  const cur = buildDb()?.profile;
  if (!cur) return X.toast("Bitte zuerst das Profil anlegen.", true);
  const { id: _id, updated_at: _u, ...row } = cur;
  S.pcsettings = PS.normSync(S.pcsettings);
  PS.setProfile(S.pcsettings, { ...row, photo });
  await X.store.set("pcsettings", S.pcsettings);
  X.toast(photo ? "Profilbild gespeichert" : "Profilbild entfernt");
  X.rerender();
}

async function chooseProfilePhoto(source) {
  try {
    const url = await cropPhoto(source, { title: "Ausschnitt für das Profilbild", maxSide: 512 });
    if (url) await saveProfilePhoto(url);
  } catch {
    X.toast("Das Bild konnte nicht gelesen werden.", true);
  }
}

export const settingsActions = {
  // Stift in einer Zeile (1.269.0, Vorschlag A): Eingabe öffnen bzw. schließen
  "qfs-default": () => void saveQuickFill({ reset: true }),
  "qfs-imported": () => {
    X.S.qfShowImported = !X.S.qfShowImported;
    rerenderKeepFocus();
  },
  // Abstand der Wasser-Erinnerung (1.269.0)
  "rem-every": async (el) => {
    DP.setReminder(X.S.prefs, "water", { everyH: Number(el.dataset.arg) });
    await savePrefs();
    rerenderKeepFocus();
  },
  "srow-edit": (el) => {
    const key = el.dataset.arg;
    const cur = new Set(X.S.setEdit ?? []);
    if (cur.has(key)) cur.delete(key);
    else cur.add(key);
    X.S.setEdit = [...cur];
    rerenderKeepFocus();
  },
  // Profilbild (1.63.0): Kamera oder Fotomediathek, quadratischer Ausschnitt, wie am PC
  "prof-photo-pick": () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.addEventListener("change", () => {
      const file = input.files?.[0];
      if (file) void chooseProfilePhoto(file);
    });
    input.click();
  },
  "prof-photo-crop": () => {
    const photo = buildDb()?.profile?.photo;
    if (photo) void chooseProfilePhoto(photo);
  },
  "prof-photo-remove": () => saveProfilePhoto(null),
  "set-group": (el) => {
    const S = X.S;
    const id = el.dataset.arg;
    const open = new Set(S.setGroupsOpen ?? []);
    if (open.has(id)) open.delete(id);
    else open.add(id);
    S.setGroupsOpen = [...open];
    X.rerender();
  },
  "autosave-undo": async () => {
    const S = X.S;
    const n = S.autoNote;
    if (!n?.undo) return;
    await n.undo();
    S.setProfile = S.setMeals = S.setWt = S.setMethods = null;
    S.autoNote = { card: n.card, undo: null, undone: true };
    buildDb();
    X.rerender();
  },
  "meal-extra-add": () => {
    const f = readMeals();
    f.extras.push("");
    f.extraShow.push(shownCount(f) < PS.MAX_MEALS);
    // Namen-Zeile öffnen, damit die neue Mahlzeit gleich einen Namen bekommt (1.269.0)
    X.S.setEdit = [...new Set([...(X.S.setEdit ?? []), "meal-names"])];
    X.rerender();
    setTimeout(() => document.getElementById(`meal-x${f.extras.length - 1}`)?.focus(), 0);
  },
  "meal-extra-del": (el) => {
    const f = readMeals();
    f.extras.splice(Number(el.dataset.arg), 1);
    f.extraShow.splice(Number(el.dataset.arg), 1);
    f.errors = null;
    void autoMeals();
  },
  "wt-mode": (el) => {
    const f = readWt();
    f.draft.mode = el.dataset.arg === "perKg" ? "perKg" : "fixed";
    f.errors = null;
    void autoWt();
  },
  "wt-discard": () => {
    X.S.setWt = null;
    X.rerender();
  },
  "wt-default": async () => {
    X.S.setWt = null;
    await saveSettings("meals", [[WTL().WORKOUT_TARGETS_SETTING, JSON.stringify(WTL().DEFAULT_WORKOUT_TARGETS)]]);
  },
  "meal-discard": () => {
    X.S.setMeals = null;
    X.rerender();
  },
  "method-add": (el) => {
    const f = readMethods();
    f.list[el.dataset.arg].push("");
    X.S.setMethodsOpen = el.dataset.arg;
    X.rerender();
  },
  "method-del": (el) => {
    const f = readMethods();
    const [k, i] = el.dataset.arg.split(".");
    f.list[k].splice(Number(i), 1);
    f.errors = null;
    X.S.setMethodsOpen = k;
    void autoMethods();
  },
  "method-discard": () => {
    X.S.setMethods = null;
    X.rerender();
  },
  "pref-theme": async (el) => {
    X.S.prefs.theme = el.dataset.arg;
    await savePrefs();
    X.rerender();
  },
  // Prime | Charged (1.219.0): Hauptmenü oben und Darstellung
  "app-mode": async (el) => {
    X.S.prefs.appMode = el.dataset.arg === "prime" ? "prime" : "charged";
    await savePrefs();
    X.rerender();
  },
  "pref-ovmode": async (el) => {
    X.S.prefs.overviewMode = el.dataset.arg === "full" ? "full" : "reduced";
    await savePrefs();
    X.rerender();
  },
  "pref-motion": async (el) => {
    X.S.prefs.motion = D.motion.parseMotionLevel(el.dataset.arg);
    await savePrefs();
    X.rerender();
  },
  "pref-restduck": async (el) => {
    X.S.prefs.restDuck = el.dataset.arg === "on";
    await savePrefs();
    X.rerender();
  },
  "pref-restnotify": async (el) => {
    const on = el.dataset.arg === "on";
    if (on && typeof Notification !== "undefined" && Notification.permission === "default") {
      try {
        await Notification.requestPermission();
      } catch {
        /* ohne Erlaubnis */
      }
    }
    X.S.prefs.restNotify = on && typeof Notification !== "undefined" && Notification.permission === "granted";
    await savePrefs();
    X.rerender();
  },
  "pref-barlabels": async (el) => {
    X.S.prefs.barLabels = el.dataset.arg;
    await savePrefs();
    X.rerender();
  },
  "mtl-foldset": async (el) => {
    await putSetting("ui.meals_sleep_fold", el.dataset.arg === "all" ? "all" : null);
    buildDb();
    X.rerender();
  },
  "daystart-reset": async () => {
    X.S.dayStartError = null;
    await saveDayStart("00:00");
    X.toast("Tageswechsel 00:00 Uhr");
    X.rerender();
  },
  "notify-permit": async () => {
    try {
      const r = await Notification.requestPermission();
      X.toast(r === "granted" ? "Benachrichtigungen erlaubt" : "Nicht erlaubt – Hinweise erscheinen in der Overview", r !== "granted");
    } catch {
      X.toast("Benachrichtigungen sind hier nicht möglich.", true);
    }
    X.rerender();
  },
  "notify-test": async () => {
    await X.notify("Jumyō Stark Prinzip", "So sehen die Erinnerungen aus.");
  },
  "quick-move": async (el) => {
    const [id, by] = el.dataset.arg.split("|");
    X.S.prefs.quick = DP.changeQuick(QUICK, X.S.prefs.quick, { move: { id, by: Number(by) } });
    await savePrefs();
    X.rerender();
  },
  "quick-reset": async () => {
    X.S.prefs.quick = { order: [], hidden: [] };
    await savePrefs();
    X.rerender();
  },
  "layout-edit": (el) => {
    const [key, view] = el.dataset.arg.split("|");
    setLayoutEditing(key);
    X.go(view);
    window.scrollTo(0, 0);
  },
};

/** Änderungen an Feldern, die sofort gelten. `true` = behandelt. */
export function settingsChange(el) {
  const S = X.S;
  // Quick Fill (1.269.0)
  if (el.dataset?.qfsMeas || el.dataset?.qfsRhythm || el.dataset?.qfsNight || el.dataset?.qfsSleep || el.dataset?.qfsGrip || el.dataset?.qfsTime || el.dataset?.qfsSleeptime || el.dataset?.qfsGriptime || el.dataset?.qfsDay || el.dataset?.qfsDaytime || el.dataset?.qfsQuiet) {
    void saveQuickFill();
    return true;
  }
  if (el.dataset?.flowpref) {
    const hidden = new Set(S.prefs.flowHidden ?? []);
    if (el.checked) hidden.delete(el.dataset.flowpref);
    else hidden.add(el.dataset.flowpref);
    S.prefs.flowHidden = [...hidden];
    void savePrefs();
    return true;
  }
  if (el.dataset?.prof) {
    void autoProfile();
    return true;
  }
  if (el.dataset?.mealName !== undefined || el.dataset?.mealShow !== undefined || el.dataset?.mealXshow !== undefined || el.dataset?.mealWshow !== undefined || el.dataset?.mealExtra !== undefined) {
    void autoMeals();
    return true;
  }
  if (el.dataset?.wt) {
    void autoWt();
    return true;
  }
  if (el.dataset?.method) {
    void autoMethods();
    return true;
  }
  if (el.dataset?.daystart) {
    const v = PS.validDayStart(el.value);
    if (!v) {
      S.dayStartError = "Bitte eine Uhrzeit zwischen 00:00 und 12:00 Uhr wählen.";
      X.rerender();
      return true;
    }
    S.dayStartError = null;
    void saveDayStart(v).then((changed) => {
      if (changed) X.toast(`Neuer Tag ab ${v} Uhr`);
      X.rerender();
    });
    return true;
  }
  if (el.dataset?.remOn) {
    DP.setReminder(S.prefs, el.dataset.remOn, { on: el.checked });
    void savePrefs().then(() => X.rerender());
    return true;
  }
  if (el.dataset?.remUntil) {
    if (!DP.setReminder(S.prefs, "water", { until: el.value })) X.toast("Bitte eine Uhrzeit angeben.", true);
    void savePrefs();
    return true;
  }
  if (el.dataset?.remTime) {
    if (!DP.setReminder(S.prefs, el.dataset.remTime, { time: el.value })) X.toast("Bitte eine Uhrzeit angeben.", true);
    void savePrefs();
    return true;
  }
  if (el.dataset?.quickShow) {
    const next = DP.changeQuick(QUICK, S.prefs.quick, { toggle: el.dataset.quickShow });
    if (next === S.prefs.quick) {
      X.toast("Mindestens ein Eintrag bleibt in der Schnellerfassung.", true);
      el.checked = true;
      return true;
    }
    S.prefs.quick = next;
    void savePrefs().then(() => X.rerender());
    return true;
  }
  if (el.dataset?.transfer === "remindDays") {
    S.prefs.transfer = { ...S.prefs.transfer, remindDays: Number(el.value) };
    void savePrefs();
    return true;
  }
  if (el.dataset?.transfer === "backupDays") {
    S.prefs.transfer = { ...S.prefs.transfer, backupDays: Number(el.value) };
    void savePrefs();
    return true;
  }
  if (el.dataset?.transfer === "autoMark") {
    S.prefs.transfer = { ...S.prefs.transfer, autoMark: el.checked };
    void savePrefs();
    return true;
  }
  if (el.dataset?.stepsmode) {
    // Settings → Tagesziele (1.292.0, wie PC 1.0.351): „Bewegung gesamt“ (Standard) oder nur echte Schritte
    void putSetting("ui.steps_goal_mode", el.checked ? null : "steps").then(() => {
      X.toast(el.checked ? "Schrittziel zählt Cardio mit" : "Schrittziel zählt nur echte Schritte");
      X.rerender();
    });
    return true;
  }
  if (el.dataset?.alcfree) {
    void putSetting("ui.alcohol_free", el.checked ? "1" : "0").then(() => {
      X.toast(el.checked ? "Alkoholfrei gespeichert" : "Alkohol wird wieder gezählt");
      X.rerender();
    });
    return true;
  }
  if (el.dataset?.secret) {
    void putSetting("secret_protocols", el.checked ? "1" : "0").then(() => {
      X.applyPrefs();
      X.toast(el.checked ? "Superhuman wird angezeigt" : "Superhuman ausgeblendet");
      X.rerender();
    });
    return true;
  }
  return false;
}

// ------------------------------------------------------------------ Seiten anpassen

/** Karten-IDs der Seite im Bearbeiten-Modus (aus den Feldern der Liste). */
const editorIds = () => [...document.querySelectorAll("[data-layout-show]")].map((el) => el.dataset.layoutShow.split("|")[1]);

async function saveLayout(key, layout) {
  const plain = { order: layout.order, hidden: layout.hidden, emptyLast: layout.emptyLast !== false };
  if (Array.isArray(layout.introduced)) plain.introduced = layout.introduced;
  await putSetting(key, JSON.stringify(plain));
}

export const layoutActions = {
  "layout-move": async (el) => {
    const [key, id, by] = el.dataset.arg.split("|");
    const layout = D.parseLayout(setting(buildDb(), key));
    await saveLayout(key, PS.layoutWith(layout, editorIds(), { move: { id, by: Number(by) } }));
    X.rerender();
  },
  "layout-reset": async (el) => {
    await putSetting(el.dataset.arg, null);
    X.toast("Standardanordnung");
    X.rerender();
  },
  "layout-done": () => {
    setLayoutEditing(null);
    X.rerender();
  },
};

/** Ausblenden im Bearbeiten-Modus. */
export function layoutChange(el) {
  if (!el.dataset?.layoutShow) return false;
  const [key, id] = el.dataset.layoutShow.split("|");
  const layout = D.parseLayout(setting(buildDb(), key));
  void saveLayout(key, PS.layoutWith(layout, editorIds(), { toggle: id })).then(() => X.rerender());
  return true;
}
