// Jumyō Stark Prinzip Mobil – Training → Datenbank (Übungsdatenbank ExercisesTab.tsx, Maschinendatenbank
// MachinesCard.tsx, Sportarten-Datenbank SportsCard.tsx) und Check-Ins (CheckinsTab.tsx) wie am
// PC (1.17.0). Übungen, Sportarten und Check-In-Fotos lassen sich am Handy anlegen, ändern und
// löschen (trainingdata.js); Maschinen-Import und Master-Editor gibt es nur am PC (Dateien dort).

import * as D from "./pcdomain.js";
import * as TR from "./trainingdata.js";
import { buildDb, today } from "./diary.js";
import { esc } from "./pcview.js";
import { exerciseModels } from "./trainingstats.js";
import { cropPhoto, MACHINE_PHOTO_FRAMES, wholePhoto } from "./photocrop.js";
import * as MI from "./machineimages.js";
import * as NM from "./newmachine.js";
import { cardOpen } from "./overview.js";
import { arrangeCards, layoutEditing, setLayoutEditing } from "./layoutedit.js";

/** Anordnung wie am PC (`TRAINING_DB_LAYOUT_KEY`, 1.74.0) */
export const DB_LAYOUT_KEY = "ui.training_db_layout";

import { machineDupHtml } from "./reviewparity.js";
import { activeGym } from "./gymsui.js";
import { autoAttrs, autoSaveHtml, autosaveNow } from "./autosave.js";
import * as BD from "./bodydata.js";
import { machineNamesOf as machineNamesRaw, patternOf } from "./focusinfo.js";
import * as MG from "./mobguide.js";
let X = null;

export function initTrainingDb(ctx) {
  X = ctx;
}

const F = (v, d = 0) => D.formatNumber(v, d);
const fmtDate = (d) => D.formatDate(d);
const norm = (s) =>
  String(s ?? "")
    .toLocaleLowerCase("de-DE")
    .replace(/ß/g, "ss")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
const fe = (errors, n) => (errors?.[n] ? `<p class="field-error">${esc(errors[n])}</p>` : "");
const notice = () => {
  const n = X.S.trainNotice;
  return n ? `<p class="${n.tone === "error" ? "warn" : "ok-note"}" role="status">${esc(n.text)}</p>` : "";
};
const PROFILE_KEYS = D.resistance.PROFILE_KEYS;

export function usageByExercise() {
  const db = buildDb();
  const m = new Map();
  for (const list of db.wexByWorkout.values()) {
    const seen = new Set();
    for (const we of list) {
      if (seen.has(we.exercise_id)) continue;
      seen.add(we.exercise_id);
      m.set(we.exercise_id, (m.get(we.exercise_id) ?? 0) + 1);
    }
  }
  return { db, usage: m };
}

/** Übung mit Änderungen speichern (am PC angelegt oder in der Datenbank am Handy). */
export async function saveExerciseRow(row, patch) {
  const S = X.S;
  const local = (S.localExercises ?? []).find((e) => e.id === row.id);
  const all = [...S.catalog.exercises, ...(S.localExercises ?? [])];
  let profiles = [];
  try {
    profiles = row.resistance_profiles ? JSON.parse(row.resistance_profiles) : [];
  } catch {
    profiles = [];
  }
  const input = {
    id: row.id,
    name: row.name,
    category: row.category ?? "strength",
    muscleGroup: row.muscle_group ?? null,
    equipment: row.equipment ?? null,
    notes: row.notes ?? null,
    discipline: row.discipline ?? null,
    archived: Boolean(row.archived),
    resistanceProfiles: profiles,
    cardioKind: row.cardio_kind ?? null,
    ...patch,
  };
  if (local) {
    // Nur am Handy angelegt: in die Datenbank am Handy übernehmen (geht mit „Körperwerte“ mit)
    TR.addExerciseRow(S.catalogRaw, S.train, local);
  }
  TR.saveExercise(S.catalogRaw, S.train, input, { uuid: X.uuid, now: new Date(), all });
  if (local) S.localExercises = S.localExercises.filter((e) => e.id !== row.id);
  await X.persistTrain();
}

// ------------------------------------------------------------------ Datenbank

export function viewDatabaseTab() {
  const S = X.S;
  if (S.trainExEdit) return exerciseEditor();
  if (S.trainSportEdit) return sportEditor();
  if (S.trainMachineEdit) return machineEditor();
  if (S.trainMachine) return machineDetail();
  // 1.74.0: Bereiche auf- und zuklappen (Zustand auf diesem Handy) und wie am PC anordnen
  const cards = [
    { id: "exercises", node: exercisesCard() },
    { id: "machines", node: machinesCard() },
    { id: "muscle-machines", node: muscleMachinesCard() },
    { id: "sports", node: sportsCard() },
  ];
  let arranged = cards;
  try {
    arranged = arrangeCards(buildDb(), DB_LAYOUT_KEY, cards, { emptyLast: false });
  } catch {
    // ohne Daten vom PC: feste Reihenfolge
  }
  const shown = arranged.map((c) => c.node).join("");
  const allHidden = arranged.length === 0 ? `<p class="muted">Alle Bereiche sind ausgeblendet. Über „Datenbank anpassen“ wieder einblenden.</p>` : "";
  return `${notice()}${shown}${allHidden}${NM.newMachineSheet()}`;
}

function exercisesCard() {
  const S = X.S;
  const { db, usage } = usageByExercise();
  const all = exerciseModels(db, S.catalog).map((e) => ({ ...e, usageCount: usage.get(e.id) ?? 0 }));
  const showArchived = Boolean(S.trainExArchived);
  const own = all.filter((e) => !e.machineId && !e.sportId && (showArchived || !e.archived));
  const atMachines = all.filter((e) => e.machineId).length;
  const disciplines = [...new Set(own.map((e) => e.discipline).filter(Boolean))].sort((a, b) => a.localeCompare(b, "de"));
  const q = S.trainExQuery ?? "";
  const disc = S.trainExDisc ?? "";
  const words = norm(q).split(/\s+/).filter(Boolean);
  const shown = own
    .filter((e) => {
      if (disc === "__none__" && e.discipline) return false;
      if (disc && disc !== "__none__" && e.discipline !== disc) return false;
      if (disc === "Mobility" && !MG.matchesFilter(e, S)) return false;
      const hay = norm([e.name, e.muscleGroup, e.discipline, e.equipment, D.labelsAll.exerciseCategoryLabel(e.category), MG.searchText(e)].filter(Boolean).join(" "));
      return words.every((w) => hay.includes(w));
    })
    .sort((a, b) => a.name.localeCompare(b.name, "de", { sensitivity: "base" }));
  const filtered = q.trim() !== "" || disc !== "";
  return `<details class="card ov-card card--training db-card" id="exercises-title" data-card="db-exercises"${cardOpen("db-exercises") ? " open" : ""}><summary class="wo-head ov-card__head"><h3>Übungsdatenbank</h3></summary>
    <div class="row-actions"><label class="toggle"><input type="checkbox" data-dbchange="exArchived" ${showArchived ? "checked" : ""}> Archivierte anzeigen</label>
      <button class="btn sm primary" data-act="train-ex-new">Neue Übung</button></div>
    ${atMachines > 0 ? `<p class="muted small">${atMachines} ${atMachines === 1 ? "Übung gehört" : "Übungen gehören"} zu einer Maschine und ${atMachines === 1 ? "steht" : "stehen"} mit Verlauf in der Maschinendatenbank.</p>` : ""}
    ${
      own.length === 0 && atMachines === 0
        ? `<div class="empty-state"><p><strong>Noch keine Übungen</strong></p><p class="muted small">Lege deine Übungen einmal an. Danach kannst du sie in Plänen und Einheiten auswählen.</p></div>`
        : ""
    }
    ${
      own.length
        ? `<div class="field"><label for="exercise-search">Übungen durchsuchen</label><input id="exercise-search" type="search" placeholder="Name, Muskelgruppe, Bereich, Gerät …" value="${esc(q)}" data-dbinput="exQuery" autocomplete="off"></div>
          <div class="field"><label for="exercise-discipline-filter">Bereich</label><select id="exercise-discipline-filter" data-dbchange="exDisc"><option value="">Alle</option>${disciplines.map((d) => `<option value="${esc(d)}" ${d === disc ? "selected" : ""}>${esc(d)}</option>`).join("")}<option value="__none__" ${disc === "__none__" ? "selected" : ""}>Ohne Bereich</option></select></div>
          ${disc === "Mobility" ? MG.filterHtml(S) : ""}
          <p class="muted small" aria-live="polite" id="ex-count">${filtered ? `${shown.length} von ${own.length}` : `${own.length} Übungen`}${filtered ? ` · <button class="linkbtn" data-act="train-ex-reset">Filter zurücksetzen</button>` : ""}</p>`
        : ""
    }
    <div id="ex-results">${exerciseRows(shown, own.length)}</div>
  </details>`;
}

function exerciseRows(shown, total) {
  if (total > 0 && shown.length === 0) return `<p class="muted">Keine Übung passt zu Suche und Filter.</p>`;
  const limit = X.S.trainExLimit ?? 30;
  return `<ul class="train-list">${shown
    .slice(0, limit)
    .map(
      (e) => `<li class="train-row"><span class="train-row__main"><strong>${esc(e.name)}</strong>${e.archived ? ' <span class="pill">Archiviert</span>' : ""}
        <span class="muted small">${esc([e.muscleGroup, e.discipline, D.labelsAll.exerciseCategoryLabel(e.category), e.equipment].filter(Boolean).join(" · "))} · ${e.usageCount} ${e.usageCount === 1 ? "Einheit" : "Einheiten"}</span>
        ${e.resistanceProfiles.length ? `<span class="muted small">Profil: ${esc(e.resistanceProfiles.filter((k) => PROFILE_KEYS.includes(k)).map((k) => D.resistance.PROFILE_SHORT[k]).join(", "))}</span>` : ""}
        ${MG.guideFoldHtml(e, true, norm(e.name) === norm(X.S.trainExQuery ?? ""))}</span>
        <span class="row-actions"><button class="linkbtn" data-act="train-ex-edit" data-arg="${esc(e.id)}">Bearbeiten</button><button class="linkbtn danger" data-act="train-ex-delete" data-arg="${esc(e.id)}">Löschen</button></span></li>`,
    )
    .join("")}</ul>${shown.length > limit ? `<button class="btn sm" data-act="train-db-more" data-arg="trainExLimit">Weitere anzeigen (${shown.length - limit})</button>` : ""}`;
}

function exerciseEditor() {
  const S = X.S;
  const d = S.trainExEdit;
  const errors = S.trainErrors ?? {};
  return `<section class="card card--training" ${autoAttrs("train-ex", d.id ? "edit" : "new")}><h3>${d.id ? "Übung bearbeiten" : "Neue Übung"}</h3>
    ${notice()}
    ${d.machineName ? `<p class="muted small">An der Maschine <b>${esc(d.machineName)}</b> – mit eigenem Verlauf und eigenen Bestleistungen, z. B. „Beinstrecker einbeinig“. Muskelgruppe leer lassen: Es gelten die der Maschine.</p>` : ""}
    <div class="field"><label for="ex-name">Name</label><input id="ex-name" type="text" maxlength="80" required value="${esc(d.name)}" data-exf="name">${fe(errors, "name")}</div>
    <div class="field"><label for="ex-category">Typ</label><select id="ex-category" data-exf="category" data-dbchange="exCategory">${D.labelsAll.EXERCISE_CATEGORIES.map((c) => `<option value="${c.value}" ${c.value === d.category ? "selected" : ""}>${esc(c.label)}</option>`).join("")}</select>${fe(errors, "category")}</div>
    ${
      d.category === "cardio"
        ? `<div class="field"><label for="ex-cardio">Cardio-Art</label><select id="ex-cardio" data-exf="cardioKind"><option value="">automatisch aus dem Namen</option>${D.cardio.CARDIO_KINDS.map((k) => `<option value="${k.value}" ${k.value === d.cardioKind ? "selected" : ""}>${esc(k.label)}</option>`).join("")}</select>${fe(errors, "cardioKind")}</div>`
        : ""
    }
    <div class="field"><label for="ex-muscle">Muskelgruppe (optional)</label><input id="ex-muscle" type="text" maxlength="60" placeholder="z. B. Brust" value="${esc(d.muscleGroup)}" data-exf="muscleGroup">${fe(errors, "muscleGroup")}</div>
    <div class="field"><label for="ex-discipline">Bereich (optional)</label><input id="ex-discipline" type="text" maxlength="60" list="ex-disciplines" placeholder="z. B. Calisthenics, Hyrox, Bodyweight, Cardio" value="${esc(d.discipline)}" data-exf="discipline"><datalist id="ex-disciplines">${D.sports.EXERCISE_DISCIPLINES.map((x) => `<option value="${esc(x)}"></option>`).join("")}</datalist>${fe(errors, "discipline")}</div>
    <div class="field"><label for="ex-equipment">Gerät / Gerät-Nr. (optional)</label><input id="ex-equipment" type="text" maxlength="60" placeholder="z. B. Langhantel" value="${esc(d.equipment)}" data-exf="equipment">${fe(errors, "equipment")}</div>
    <div class="field"><label for="ex-notes">Notizen (optional)</label><textarea id="ex-notes" rows="3" maxlength="2000" data-exf="notes">${esc(d.notes)}</textarea>${fe(errors, "notes")}</div>
    <fieldset class="fast-group"><legend>Widerstandsprofile (Standard für neue Sätze)</legend>
      ${PROFILE_KEYS.map((k) => `<label class="toggle"><input type="checkbox" data-exprofile="${k}" ${d.resistanceProfiles.includes(k) ? "checked" : ""}> ${esc(D.resistance.PROFILE_LABELS[k])}</label>`).join("")}
      ${fe(errors, "resistanceProfiles")}</fieldset>
    <label class="toggle"><input type="checkbox" data-exf="archived" ${d.archived ? "checked" : ""}> Archiviert</label>
    ${autoSaveHtml("train-ex-save", { mode: d.id ? "edit" : "new" })}
    <div class="row-actions"><button class="btn" data-act="train-ex-cancel">${d.id ? "Fertig" : "Abbrechen"}</button></div>
  </section>`;
}

function syncExercise() {
  const d = X.S.trainExEdit;
  if (!d) return;
  for (const el of document.querySelectorAll("[data-exf]")) d[el.dataset.exf] = el.type === "checkbox" ? el.checked : el.value;
  const boxes = [...document.querySelectorAll("[data-exprofile]")];
  if (boxes.length) d.resistanceProfiles = boxes.filter((b) => b.checked).map((b) => b.dataset.exprofile);
}

// ------------------------------------------------------------------ Maschinen (MachinesCard.tsx)

export function machineModels(catalog) {
  const list = (v) => {
    if (Array.isArray(v)) return v.map(String);
    try {
      const p = JSON.parse(v ?? "[]");
      return Array.isArray(p) ? p.map(String) : [];
    } catch {
      return [];
    }
  };
  return (catalog.machines ?? []).map((m) => ({
    id: m.id,
    manufacturer: m.manufacturer ?? "",
    folder: m.folder ?? "",
    articleNumber: m.article_number ?? null,
    category: m.category ?? "",
    series: m.series ?? "",
    name: m.name ?? "",
    displayName: m.display_name ?? m.name ?? "",
    machineType: m.machine_type ?? "",
    muscleGroups: list(m.muscle_groups),
    features: list(m.features),
    images: list(m.images),
    productUrl: m.product_url ?? null,
    ownNumber: m.own_number ?? null,
    gymNumber: m.gym_number ?? null,
    notes: m.notes ?? null,
    archived: Boolean(m.archived),
    origin: m.origin ?? "import",
    updatedAt: m.updated_at ?? "",
    tags: list(m.tags),
    kind: m.kind ?? undefined,
    hasOwnPhoto: String(m.own_photo ?? "").startsWith("data:image/"),
  }));
}

const machineCaption = (m) => [m.manufacturer, m.displayName].filter(Boolean).join(" · ");

/** „Weight Stack · Selektorisiert“; gleiche Angaben nur einmal („Cardio“ statt „Cardio · Cardio“). */
const kindText = (m) => [...new Set([m.category, m.machineType].filter(Boolean))].join(" · ");

// Maschinen je Muskel (1.119.0, wie PC 1.0.195 / Verbesserung 29): Maschinen des aktiven Gyms
function muscleMachinesCard() {
  const S = X.S;
  const { gym, entries } = activeGym();
  const nr = new Map(entries.map((e) => [e.machine_id, e.number?.trim() || null]));
  const park = machineModels(S.catalog)
    .filter((m) => nr.has(m.id))
    .map((m) => ({
      id: m.id,
      name: m.name,
      displayName: m.displayName,
      manufacturer: m.manufacturer,
      muscleGroups: m.muscleGroups,
      archived: m.archived,
      number: nr.get(m.id) ?? null,
      focus: (S.catalog.focus?.machines?.[m.id] ?? []).map(([muscle, percent]) => ({ muscle, percent })),
    }));
  const rows = park.length ? D.machinesByMuscle.machinesByMuscle(park) : [];
  const groups = new Map();
  for (const r of rows) groups.set(r.group, [...(groups.get(r.group) ?? []), r]);
  const item = (r) => {
    const b = r.best;
    if (!b) return `<li class="mm-item"><p class="mm-muscle">${esc(r.label)}</p><p class="muted small">Keine Maschine in diesem Gym trainiert diesen Muskel gezielt.</p></li>`;
    const more = r.equal.length - 5;
    return `<li class="mm-item ${r.low ? "is-low" : ""}"><p class="mm-muscle">${esc(r.label)}</p>
      <div class="mm-best"><span class="mm-nr">${esc(b.number ?? "–")}</span><span class="mm-text"><strong>${esc(b.name)}</strong><span class="muted small">${esc([b.manufacturer, b.pattern, b.setting].filter(Boolean).join(" · "))}</span></span><span class="mm-pct">${b.percent} %</span></div>
      ${r.equal.length ? `<p class="muted small">Gleich gut: ${esc(r.equal.slice(0, 5).map((c) => `${c.number ?? "–"} ${c.name}`).join(" · "))}${more > 0 ? ` · und ${more} weitere` : ""}</p>` : ""}
      ${r.alternative ? `<p class="muted small">Alternative: ${esc(`${r.alternative.number ?? "–"} ${r.alternative.name}${r.alternative.pattern ? ` – ${r.alternative.pattern}` : ""} · ${r.alternative.setting}, ${r.alternative.percent} %`)}</p>` : ""}
      ${r.low ? `<p class="muted small">Kein Gerät setzt hier einen klaren Schwerpunkt – der Muskel arbeitet überall nur mit.</p>` : ""}</li>`;
  };
  const body = rows.length
    ? [...groups.entries()].map(([g, list]) => `<details class="mm-group"><summary>${esc(g)} <span class="muted small">(${list.length})</span></summary><ul class="mm-list">${list.map(item).join("")}</ul></details>`).join("")
    : `<p class="muted">${gym ? "In diesem Gym sind noch keine Maschinen eingetragen." : "Noch kein Gym angelegt."}</p>`;
  return `<details class="card ov-card card--training db-card" id="muscle-machines-title" data-card="db-muscle-machines"${cardOpen("db-muscle-machines") ? " open" : ""}><summary class="wo-head ov-card__head"><h3>Maschinen je Muskel</h3></summary>
    <p class="muted small card-info">Für jeden Muskel die Maschine${gym ? ` im ${esc(gym.name)}` : ""} mit dem höchsten Anteil (Prozent = Anteil des Muskels an der ganzen Bewegung), groß links die Nummer im Gym. Grundlage: dein eigener Muskelfokus einer Maschine, sonst die Verteilung ihres Bewegungsmusters mit dem besten Griff. Gleich gut = gleicher Anteil bei gleicher Bewegung, Alternative = beste andere Bewegung. Gym wechseln: Training → Gyms.</p>
    ${body}
  </details>`;
}

/** Maschinen der Datenbank nach Suche und Filter in Anzeigereihenfolge (Liste und Blättern in den Details). */
function machineList() {
  const S = X.S;
  const M = D.machinesDomain;
  const machines = machineModels(S.catalog).filter((m) => S.trainMachineArchived || !m.archived);
  const { usage } = usageByExercise();
  const exByMachine = new Map();
  for (const e of [...S.catalog.exercises, ...(S.localExercises ?? [])]) {
    if (!e.machine_id || e.archived) continue;
    if (!exByMachine.has(e.machine_id)) exByMachine.set(e.machine_id, []);
    exByMachine.get(e.machine_id).push(e);
  }
  const used = (m) => (exByMachine.get(m.id) ?? []).reduce((a, e) => a + (usage.get(e.id) ?? 0), 0);
  const f = { ...M.EMPTY_FILTER, ...(S.trainMachineFilter ?? {}) };
  const onlyUsed = Boolean(S.trainMachineUsed);
  const found = M.searchMachines(machines, f);
  let shown = found.hits;
  if (onlyUsed) shown = shown.filter((m) => used(m) > 0);
  const qn = norm(f.query).trim();
  const exact = (m) => qn !== "" && [m.ownNumber, m.gymNumber].some((n) => n && norm(n) === qn);
  const sort = S.trainMachineSort ?? M.DEFAULT_MACHINE_SORT;
  shown = M.sortMachines(shown, sort.key, sort.direction, new Map(machines.filter((m) => exByMachine.has(m.id)).map((m) => [m.id, used(m)])));
  shown = [...shown].sort((a, b) => Number(exact(b)) - Number(exact(a)));
  return { machines, shown, loose: found.loose, exByMachine, usage, f, onlyUsed, sort };
}

/**
 * Vorige (−1) bzw. nächste (+1) Maschine zur offenen Maschine (1.217.0, Wischen in den Details): in der
 * Liste nach Suche und Filter; ist die Maschine dort nicht enthalten, in der ganzen Datenbank.
 */
export function machineNeighbor(delta) {
  const id = X.S.trainMachine;
  if (!id) return null;
  const { machines, shown } = machineList();
  const list = shown.some((m) => m.id === id) ? shown : D.machinesDomain.sortMachines(machines, "manufacturer", "asc");
  const i = list.findIndex((m) => m.id === id);
  if (i < 0) return null;
  const next = list[i + delta];
  return next ? { id: next.id, index: i + delta, total: list.length } : null;
}

/** Bild in der Liste angetippt: Wischen blättert durch dieselbe Auswahl (1.403.0) */
MI.setCatalogList(() => machineList().shown.map((m) => ({ id: m.id, caption: machineCaption(m) })));

/** Stelle der offenen Maschine in der Liste (für „12 von 176“). */
function machinePosition() {
  const id = X.S.trainMachine;
  const { machines, shown } = machineList();
  const inShown = shown.findIndex((m) => m.id === id);
  if (inShown >= 0) return { index: inShown, total: shown.length };
  const i = machines.findIndex((m) => m.id === id);
  return i >= 0 ? { index: i, total: machines.length } : null;
}

export function stepMachine(delta) {
  const n = machineNeighbor(delta);
  if (n) X.S.trainMachine = n.id;
}

function machinesCard() {
  const S = X.S;
  const M = D.machinesDomain;
  const { machines, shown, loose, exByMachine, usage, f, sort } = machineList();
  const manufacturers = M.distinct(machines, (m) => m.manufacturer);
  const categories = M.distinct(machines, (m) => m.category);
  const muscles = M.distinct(machines, (m) => m.muscleGroups);
  const sel = (id, label, key, options, extra = "") =>
    `<div class="field"><label for="${id}">${label}</label><select id="${id}" data-mfilter="${key}"><option value="">Alle</option>${options.map(([v, l]) => `<option value="${esc(v)}" ${v === (f[key] ?? "") ? "selected" : ""}>${esc(l)}</option>`).join("")}${extra}</select></div>`;
  return `<details class="card ov-card card--training db-card" id="machines-title" data-card="db-machines"${cardOpen("db-machines") ? " open" : ""}><summary class="wo-head ov-card__head"><h3>Maschinendatenbank</h3></summary>
    <p class="muted small card-info">Maschinen kommen mit der Exportdatei vom PC bzw. (Konto ohne PC) unter Import/Export → „Maschinen aktualisieren“. Eigene Maschinen legst du hier an; bei allen Maschinen pflegst du eigene Nummer, Notiz und Schlagworte. Bilder und Doppelte zusammenführen gehen am PC.</p>
    <button class="btn sm primary" data-act="nm-open">Eigene Maschine anlegen</button>
    ${NM.ownMachinesHtml()}
    <div class="field"><label for="machine-search">Maschinen durchsuchen</label><input id="machine-search" type="search" placeholder="Name, Hersteller, Nummer, Muskelgruppe …" value="${esc(f.query)}" data-dbinput="machineQuery" autocomplete="off"></div>
    <div class="machine-filters">${sel("machine-manufacturer", "Hersteller", "manufacturer", manufacturers.map((x) => [x, x]))}
    ${sel("machine-category", "Kategorie", "category", categories.map((x) => [x, x]))}
    ${sel("machine-kind", "Art", "kind", M.MACHINE_KINDS.map((k) => [k.id, k.label]))}
    ${sel("machine-muscle", "Muskelgruppe", "muscle", muscles.map((x) => [x, x]), `<option value="${M.NO_MUSCLE}" ${f.muscle === M.NO_MUSCLE ? "selected" : ""}>Ohne Muskelgruppe</option>`)}</div>
    <label class="toggle"><input type="checkbox" data-dbchange="machineUsed" ${S.trainMachineUsed ? "checked" : ""}> Nur im Training verwendete</label>
    <label class="toggle"><input type="checkbox" data-dbchange="machineArchived" ${S.trainMachineArchived ? "checked" : ""}> Archivierte anzeigen</label>
    <div class="field machine-sort"><label for="machine-sort">Sortieren nach</label><span class="machine-sort__row"><select id="machine-sort" data-dbchange="machineSort">${Object.entries(M.MACHINE_SORT_LABELS)
      .map(([k, l]) => `<option value="${k}" ${k === sort.key ? "selected" : ""}>${esc(l)}</option>`)
      .join("")}</select><button class="btn sm" data-act="train-machine-sortdir" aria-label="Reihenfolge umkehren, jetzt ${sort.direction === "asc" ? "aufsteigend" : "absteigend"}">${sort.direction === "asc" ? "↑" : "↓"}</button></span></div>
    <p class="muted small" id="machine-count" aria-live="polite">${machineCountHtml(shown.length, machines.length)}</p>
    ${machineDupHtml(machines)}
    <div id="machine-results">${machineRows(shown, exByMachine, usage, loose)}</div>
  </details>`;
}

function machineCountHtml(shown, total) {
  const f = X.S.trainMachineFilter ?? {};
  const filtered = f.query || f.own || f.manufacturer || f.category || f.muscle || f.kind || X.S.trainMachineUsed;
  return `${shown.toLocaleString("de-DE")} von ${total.toLocaleString("de-DE")}${filtered ? ` · <button class="linkbtn" data-act="train-machine-reset">Filter zurücksetzen</button>` : ""}`;
}

/** Nur Anzahl und Treffer erneuern (1.382.1): Das Suchfeld bleibt stehen, Tastatur und Schreibmarke auch. */
let searchTimer = null;
function refreshMachineResults() {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    const box = document.getElementById("machine-results");
    const count = document.getElementById("machine-count");
    if (!box || !count) return;
    const { machines, shown, loose, exByMachine, usage } = machineList();
    count.innerHTML = machineCountHtml(shown.length, machines.length);
    box.innerHTML = machineRows(shown, exByMachine, usage, loose);
  }, 150);
}

function machineRows(shown, exByMachine, usage, loose = false) {
  const M = D.machinesDomain;
  if (!shown.length) return `<p class="muted">Keine Maschine passt zu Suche und Filter.</p>`;
  const limit = X.S.trainMachineLimit ?? 30;
  const more = shown.length > limit ? `<button class="btn sm" data-act="train-db-more" data-arg="trainMachineLimit">Weitere anzeigen (${(shown.length - limit).toLocaleString("de-DE")})</button>` : "";
  const note = loose ? `<p class="muted small">Kein Gerät enthält alle Suchwörter – das sind die besten Treffer.</p>` : "";
  return `${note}<ul class="train-list">${shown
    .slice(0, limit)
    .map((m) => {
      const exs = exByMachine.get(m.id) ?? [];
      const n = exs.reduce((a, e) => a + (usage.get(e.id) ?? 0), 0);
      return `<li class="train-row" data-machine-row="${esc(m.id)}">${MI.thumbButton(m.id, machineCaption(m))}<span class="train-row__main"><strong>${esc(m.displayName)}</strong>${m.archived || m.origin === "app" ? ` <span class="muted small">${[m.archived ? "Archiviert" : "", m.origin === "app" ? "Eigene" : "", NM.missingText(m) ? "unvollständig" : ""].filter(Boolean).join(" · ")}</span>` : ""}
        <span class="muted small">${esc([m.manufacturer, m.series, kindText(m)].filter(Boolean).join(" · "))}</span>
        <span class="small">${esc(m.muscleGroups.join(", ") || "–")}${M.numberLabel(m) ? ` · <strong>${esc(M.numberLabel(m))}</strong>` : ""}</span>
        ${exs.length ? `<span class="muted small">Im Training: ${esc(exs.map((e) => `${e.name} (${usage.get(e.id) ?? 0}×)`).join(", "))}</span>` : ""}</span>
        <span class="row-actions"><span class="tag">${n} ${n === 1 ? "Einheit" : "Einheiten"}</span><button class="linkbtn" data-act="train-machine-open" data-arg="${esc(m.id)}">Details</button></span></li>`;
    })
    .join("")}</ul>${more}`;
}

function machineDetail() {
  const S = X.S;
  const m = machineModels(S.catalog).find((x) => x.id === S.trainMachine);
  if (!m) {
    S.trainMachine = null;
    return viewDatabaseTab();
  }
  const { usage } = usageByExercise();
  const exs = [...S.catalog.exercises, ...(S.localExercises ?? [])].filter((e) => e.machine_id === m.id && !e.archived);
  const focus = S.catalog.focus?.machines?.[m.id] ?? [];
  const row = (label, value) => (value ? `<div class="kv"><span class="muted small">${esc(label)}</span><span>${esc(value)}</span></div>` : "");
  const pos = machinePosition();
  const prev = machineNeighbor(-1);
  const next = machineNeighbor(1);
  // Wischen nach links = nächste, nach rechts = vorige Maschine (dayswipe.js, Schlüssel „machine“)
  return `<section class="card card--training machine-detail" data-day-swipe="machine">
    <h3>${esc(m.displayName)}</h3>
    ${MI.photoButton(m.id, [m.manufacturer, m.displayName].filter(Boolean).join(" · "))}
    <div class="machine-nav">
      <button class="linkbtn" data-act="train-machine-close">‹ Zurück zur Datenbank</button>
      ${
        pos && pos.total > 1
          ? `<span class="machine-nav__step"><button class="btn sm" data-act="train-machine-step" data-arg="-1" ${prev ? "" : "disabled"} aria-label="Vorige Maschine">‹</button><span class="muted small">${(pos.index + 1).toLocaleString("de-DE")} von ${pos.total.toLocaleString("de-DE")}</span><button class="btn sm" data-act="train-machine-step" data-arg="1" ${next ? "" : "disabled"} aria-label="Nächste Maschine">›</button></span>`
          : ""
      }
    </div>
    ${pos && pos.total > 1 ? `<p class="muted small machine-nav__hint">Nach links oder rechts wischen: nächste bzw. vorige Maschine.</p>` : ""}
    ${row("Hersteller", m.manufacturer)}${row("Serie", m.series)}${row("Kategorie · Typ", kindText(m))}${row("Art", D.machinesDomain.MACHINE_KIND_LABELS[D.machinesDomain.machineKindOf(m)])}${row("Artikelnummer", m.articleNumber)}${row("Status", m.archived ? "Archiviert" : "")}${row("Es fehlt noch", NM.missingText(m))}
    ${row("Eigene Nummer", m.ownNumber)}${row("dasGym-Nummer", m.gymNumber)}${row("Muskelgruppen", m.muscleGroups.join(", "))}${row("Besonderheiten", m.features.join(", "))}
    ${focus.length ? row("Muskelfokus", focus.map(([mu, p]) => `${D.MUSCLE_LABELS[mu] ?? mu} ${F(p)} %`).join(", ")) : ""}
    ${row("Notiz", m.notes)}${row("Schlagworte", m.tags.join(", "))}${row("Bilder", m.images.length ? `${m.images.length} am PC${MI.has(m.id) ? ` · ${MI.countOf(m.id)} auf dem Handy` : " · aufs Handy unter Import/Export → Maschinenbilder"}` : "")}
    ${m.productUrl ? `<p class="small"><a href="${esc(m.productUrl)}" target="_blank" rel="noopener">Produktseite des Herstellers</a></p>` : ""}
    <div class="row-actions"><button class="btn sm" data-act="train-machine-bio" aria-pressed="${X.S.trainBio === m.id}">${X.S.trainBio === m.id ? "Biomechanik ausblenden" : "Biomechanik-Analyse"}</button></div>
    ${X.S.trainBio === m.id ? bioHtml(m) : ""}
    <h4>Übungen an dieser Maschine</h4>
    ${
      exs.length
        ? `<ul class="train-list">${exs.map((e) => `<li class="train-row"><span class="train-row__main"><strong>${esc(e.name)}</strong><span class="muted small">${usage.get(e.id) ?? 0} ${(usage.get(e.id) ?? 0) === 1 ? "Einheit" : "Einheiten"}${e.muscle_group ? ` · ${esc(e.muscle_group)}` : ""}</span></span><button class="linkbtn" data-act="train-ex-edit" data-arg="${esc(e.id)}">Bearbeiten</button></li>`).join("")}</ul>`
        : `<p class="muted small">Noch keine Übung – sie entsteht, sobald du die Maschine im Training oder in einem Plan wählst.</p>`
    }
    <div class="row-actions"><button class="btn sm" data-act="train-machine-ex-new" data-arg="${esc(m.id)}">+ Übung an dieser Maschine</button></div>
    <div class="row-actions"><button class="btn sm primary" data-act="train-machine-edit" data-arg="${esc(m.id)}">${m.origin === "app" ? "Bearbeiten" : "Nummer, Notiz, Schlagworte"}</button>${
      m.origin === "app" && !exs.length ? `<button class="btn sm danger" data-act="train-machine-delete" data-arg="${esc(m.id)}">Löschen</button>` : ""
    }</div>
    ${m.origin === "app" ? "" : `<p class="muted small card__note">Stammdaten und Bilder dieser Maschine kommen aus der Maschinendatenbank (Master-Editor am PC).</p>`}
  </section>`;
}

// ------------------------------------------------------------ Biomechanik-Analyse (1.226.1 wie PC 1.0.294)
let bioIndex = null;
const bioIdx = () => (bioIndex ??= D.buildBiomechanicsIndex(D.biomechanicsData.maschinen));

/** Größe aus dem Profil (Settings), Gewicht = letzte Messung in Body & Longevity. */
function bioBody() {
  const db = buildDb();
  const h = Number(db.profile?.height_cm ?? X.S.catalog?.pc?.profile?.[0]?.height_cm ?? 0);
  const local = X.S.body?.local ?? { entries: {}, deleted: {} };
  const last = (BD.allValues(X.S.catalog, local).get(BD.WEIGHT_METRIC_ID) ?? []).find((v) => v.row.date <= today()) ?? null;
  const w = last ? Number(last.row.value) : 0;
  return { heightCm: h > 0 ? h : null, weightKg: w > 0 ? w : null, weightDate: last?.row.date ?? null };
}

function bioHtml(m) {
  const raw = (X.S.catalog.machines ?? []).find((x) => x.id === m.id) ?? null;
  const names = raw ? machineNamesRaw(raw) : [m.displayName];
  const target = D.biomechanicsTarget(bioIdx(), m.id, patternOf(m.id, null, names), D.isPlateLoaded(m));
  const body = bioBody();
  const modelName = target.kind === "similar" ? (machineModels(X.S.catalog).find((x) => x.id === target.modelId)?.displayName ?? null) : null;
  // relativ zur App (GitHub Pages /app/), nicht zum Wurzelpfad wie am PC
  const url = D.biomechanicsUrl(target.kind === "choose" ? "" : target.modelId, { catalog: target.kind === "choose", body }).replace(/^\//, "");
  const missing = [body.heightCm === null ? "Körpergröße (Settings → Profil)" : "", body.weightKg === null ? "Körpergewicht (Body & Longevity)" : ""].filter(Boolean);
  return `<div class="biomech-panel">
    ${target.kind === "similar" ? `<p class="biomech-note small">Für ${esc(m.displayName)} gibt es noch kein eigenes Modell. Gerechnet wird mit ${modelName ? `dem vergleichbaren Gerät <b>${esc(modelName)}</b>` : "einem vergleichbaren Gerät"} (Bewegung „${esc(D.PATTERN_LABELS[target.pattern])}“) – Hebel, Drehpunkt und Widerstandskurve deiner Maschine können abweichen.</p>` : ""}
    ${target.kind === "choose" ? `<p class="biomech-note small">Für ${esc(m.displayName)} gibt es kein passendes Bewegungsmodell. Wähle im Modul über „Maschine wählen“ ein vergleichbares Gerät, um Hebel und Kraftkurve abzuschätzen.</p>` : ""}
    ${missing.length ? `<p class="muted small">Noch nicht hinterlegt: ${esc(missing.join(", "))} – bis dahin gilt der Regler im Modul.</p>` : ""}
    ${body.weightKg !== null && body.weightDate ? `<p class="muted small">Körperdaten aus deinen Angaben${body.heightCm !== null ? `: ${F(body.heightCm, 0)} cm` : ""}, Gewicht ${F(body.weightKg, 1)} kg vom ${fmtDate(body.weightDate)}.</p>` : ""}
    <iframe class="biomech-frame" src="${esc(url)}" title="Biomechanik-Analyse: ${esc(m.displayName)}"></iframe>
    <p class="muted small card__note">Vereinfachtes 2D-Modell. Maximalkraft nach Anderson et al. 2007 (Hüfte, Knie, Sprunggelenk); Hebel, Drehpunkte und Nockenprofile der Hersteller sind geschätzt, nicht vermessen. Quellen stehen am Ende der Analyse.</p>
  </div>`;
}

/** Maschine anlegen bzw. bearbeiten (1.99.0): eigene komplett, importierte nur Nummer, Notiz, Schlagworte. */
function machineEditor() {
  const S = X.S;
  const d = S.trainMachineEdit;
  const errors = S.trainErrors ?? {};
  const all = machineModels(S.catalog);
  const cats = [...new Set(all.map((m) => m.category).filter(Boolean))].sort((a, b) => a.localeCompare(b, "de"));
  const groups = [...new Set(all.flatMap((m) => m.muscleGroups))].sort((a, b) => a.localeCompare(b, "de"));
  const txt = (key, label, opts = {}) =>
    `<div class="field"><label for="mach-${key}">${label}</label><input id="mach-${key}" type="text" maxlength="${opts.max ?? 120}" value="${esc(d[key] ?? "")}" data-mef="${key}"${opts.required ? " required" : ""}${opts.list ? ` list="${opts.list}"` : ""}${opts.placeholder ? ` placeholder="${esc(opts.placeholder)}"` : ""}>${opts.hint ? `<p class="muted small">${esc(opts.hint)}</p>` : ""}${fe(errors, key)}</div>`;
  return `<section class="card card--training" ${autoAttrs("train-machine", d.id ? "edit" : "new")}><h3>${d.id ? (d.own ? "Eigene Maschine bearbeiten" : `„${esc(d.name)}“: Nummer, Notiz, Schlagworte`) : "Eigene Maschine anlegen"}</h3>
    ${notice()}
    ${
      d.own
        ? `${txt("name", "Name", { placeholder: "z. B. Hip Thrust Maschine", required: true })}
    ${txt("manufacturer", "Hersteller", { max: 80, placeholder: "z. B. Eigene, gym80" })}
    ${txt("series", "Serie", { max: 80 })}
    ${txt("category", "Kategorie", { max: 60, list: "mach-cats", placeholder: "z. B. Plate Loaded, Cardio" })}<datalist id="mach-cats">${cats.map((c) => `<option value="${esc(c)}"></option>`).join("")}</datalist>
    ${txt("muscleGroups", "Muskelgruppen", { max: 400, list: "mach-groups", hint: "Mehrere mit Komma trennen; die erste ist der Hauptmuskel (Körperkarte)." })}<datalist id="mach-groups">${groups.map((c) => `<option value="${esc(c)}"></option>`).join("")}</datalist>`
        : ""
    }
    ${
      d.own
        ? `<div class="field"><label for="mach-kind">Art</label><select id="mach-kind" data-mef="kind">${D.machinesDomain.MACHINE_KINDS.map((k) => `<option value="${k.id}" ${k.id === d.kind ? "selected" : ""}>${esc(k.label)}</option>`).join("")}</select></div>
    ${txt("machineType", "Typ", { max: 60, placeholder: "z. B. Scheibengeladen" })}
    ${txt("articleNumber", "Artikelnummer", { max: 60 })}
    ${txt("features", "Merkmale", { max: 800, hint: "Mehrere mit Komma trennen." })}
    ${txt("productUrl", "Produktseite", { max: 500, placeholder: "https://…" })}
    <div class="field"><span class="field__label">Bild</span><label class="nm-photo${d.photo ? " has-photo" : ""}">${d.photo ? `<img src="${esc(d.photo)}" alt="Eigenes Bild">` : `<span>Foto aufnehmen oder wählen</span>`}<input type="file" accept="image/*" data-dbchange="machinePhoto" aria-label="Bild der Maschine"></label>${d.photo ? `<div class="nm-photo-acts"><button type="button" class="btn sm" data-act="train-machine-photo-crop">Zuschneiden</button><button type="button" class="linkbtn" data-act="train-machine-photo-remove">Bild entfernen</button></div>` : ""}</div>`
        : ""
    }
    ${txt("ownNumber", "Eigene Nummer", { max: 40 })}
    ${txt("tags", "Schlagworte", { max: 1200, placeholder: "z. B. Hip Thrust, OG", hint: "Eigene Suchbegriffe, mehrere mit Komma trennen – gelten in allen Suchen." })}
    <div class="field"><label for="mach-notes">Notiz</label><textarea id="mach-notes" rows="2" maxlength="2000" data-mef="notes">${esc(d.notes ?? "")}</textarea>${fe(errors, "notes")}</div>
    ${d.own ? `<label class="toggle"><input type="checkbox" data-mef="archived" ${d.archived ? "checked" : ""}> Archiviert</label>` : ""}
    ${autoSaveHtml("train-machine-save", { mode: d.id ? "edit" : "new" })}
    <div class="row-actions"><button class="btn" data-act="train-machine-cancel">${d.id ? "Fertig" : "Abbrechen"}</button></div>
    <p class="muted small">Geht mit „Körperwerte … senden“ an den PC.</p>
  </section>`;
}

/** Originaldatei des gerade gewählten Maschinenbilds (für einen erneuten Zuschnitt) */
let machineSource = null;

function syncMachine() {
  const d = X.S.trainMachineEdit;
  if (!d) return;
  for (const el of document.querySelectorAll("[data-mef]")) d[el.dataset.mef] = el.type === "checkbox" ? el.checked : el.value;
}

// ------------------------------------------------------------------ Sportarten (SportsCard.tsx)

function sportModels() {
  const S = X.S;
  const { db } = usageByExercise();
  const exBySport = new Map();
  for (const e of db.exercises.values()) if (e.sport_id) exBySport.set(e.id, e.sport_id);
  const count = new Map();
  for (const list of db.wexByWorkout.values()) {
    const seen = new Set();
    for (const we of list) {
      const sid = exBySport.get(we.exercise_id);
      if (!sid || seen.has(sid)) continue;
      seen.add(sid);
      count.set(sid, (count.get(sid) ?? 0) + 1);
    }
  }
  return (S.catalog.sports ?? []).map((s) => ({
    id: s.id,
    name: s.name,
    category: s.category ?? "",
    description: s.description ?? null,
    imageKey: s.image_key ?? null,
    image: s.image && s.image !== "None" ? s.image : null,
    archived: Boolean(Number(s.archived)),
    usageCount: count.get(s.id) ?? 0,
    createdAt: s.created_at,
    updatedAt: s.updated_at,
  }));
}

function sportsCard() {
  const S = X.S;
  const all = sportModels();
  const showArchived = Boolean(S.trainSportArchived);
  const list = all.filter((s) => showArchived || !s.archived);
  const filter = { query: S.trainSportQuery ?? "", category: S.trainSportCategory ?? "" };
  const shown = D.sports.filterSports(list, filter).sort((a, b) => a.name.localeCompare(b.name, "de"));
  const cats = D.sports.sportCategories(list);
  const filtered = filter.query.trim() !== "" || filter.category !== "";
  return `<details class="card ov-card card--training db-card" id="sports-title" data-card="db-sports"${cardOpen("db-sports") ? " open" : ""}><summary class="wo-head ov-card__head"><h3>Sportarten-Datenbank</h3></summary>
    <div class="row-actions"><label class="toggle"><input type="checkbox" data-dbchange="sportArchived" ${showArchived ? "checked" : ""}> Archivierte anzeigen</label>
      <button class="btn sm primary" data-act="train-sport-new">Neue Sportart</button></div>
    <div class="field"><label for="sport-search">Sportarten durchsuchen</label><input id="sport-search" type="search" placeholder="Name, Kategorie, Beschreibung …" value="${esc(filter.query)}" data-dbinput="sportQuery" autocomplete="off"></div>
    <div class="field"><label for="sport-category">Kategorie</label><select id="sport-category" data-dbchange="sportCategory"><option value="">Alle</option>${cats.map((c) => `<option value="${esc(c)}" ${c === filter.category ? "selected" : ""}>${esc(c)}</option>`).join("")}</select></div>
    <p class="muted small">${filtered ? `${shown.length} von ${list.length}` : `${list.length} Sportarten`}${filtered ? ` · <button class="linkbtn" data-act="train-sport-reset">Filter zurücksetzen</button>` : ""}</p>
    ${
      shown.length
        ? `<ul class="train-list sport-list">${shown
            .slice(0, X.S.trainSportLimit ?? 30)
            .map(
              (s) => `<li class="train-row">${s.image ? `<img class="sport-thumb" src="${esc(s.image)}" alt="" loading="lazy">` : ""}<span class="train-row__main"><strong>${esc(s.name)}</strong>${s.archived ? ' <span class="pill">Archiviert</span>' : ""}<span class="muted small">${esc(s.category)} · ${s.usageCount} ${s.usageCount === 1 ? "Einheit" : "Einheiten"}</span>${s.description ? `<span class="muted small sport-desc">${esc(s.description)}</span>` : ""}</span>
                <span class="row-actions"><button class="linkbtn" data-act="train-sport-edit" data-arg="${esc(s.id)}">Bearbeiten</button><button class="linkbtn danger" data-act="train-sport-delete" data-arg="${esc(s.id)}">Löschen</button></span></li>`,
            )
            .join("")}</ul>${shown.length > (X.S.trainSportLimit ?? 30) ? `<button class="btn sm" data-act="train-db-more" data-arg="trainSportLimit">Weitere anzeigen (${shown.length - (X.S.trainSportLimit ?? 30)})</button>` : ""}`
        : `<p class="muted">Keine Sportart passt zu Suche und Filter.</p>`
    }
  </details>`;
}

function sportEditor() {
  const S = X.S;
  const d = S.trainSportEdit;
  const errors = S.trainErrors ?? {};
  const cats = D.sports.sportCategories(sportModels());
  return `<section class="card card--training" ${autoAttrs("train-sport", d.id ? "edit" : "new")}><h3>${d.id ? "Sportart bearbeiten" : "Neue Sportart"}</h3>
    ${notice()}
    <div class="field"><label for="sport-name">Name</label><input id="sport-name" type="text" maxlength="80" required value="${esc(d.name)}" data-spf="name">${fe(errors, "name")}</div>
    <div class="field"><label for="sport-cat">Kategorie</label><input id="sport-cat" type="text" maxlength="60" required list="sport-cats" placeholder="z. B. Mannschaftssport, Wassersport" value="${esc(d.category)}" data-spf="category"><datalist id="sport-cats">${cats.map((c) => `<option value="${esc(c)}"></option>`).join("")}</datalist>${fe(errors, "category")}</div>
    <div class="field"><label for="sport-desc">Beschreibung (optional)</label><textarea id="sport-desc" rows="3" maxlength="2000" data-spf="description">${esc(d.description)}</textarea>${fe(errors, "description")}</div>
    <div class="field"><label>Bild (optional)</label>${d.image ? `<img class="sport-preview" src="${esc(d.image)}" alt="">` : ""}
      <div class="row-actions"><label class="btn sm">Bild wählen<input type="file" accept="image/*" hidden data-dbchange="sportImage" data-autosave-skip></label>${d.image ? `<button class="btn sm" data-act="train-sport-image-remove" data-autosave-click>Bild entfernen</button>` : ""}</div>${fe(errors, "image")}</div>
    <label class="toggle"><input type="checkbox" data-spf="archived" ${d.archived ? "checked" : ""}> Archiviert</label>
    ${autoSaveHtml("train-sport-save", { mode: d.id ? "edit" : "new" })}
    <div class="row-actions"><button class="btn" data-act="train-sport-cancel">${d.id ? "Fertig" : "Abbrechen"}</button></div>
  </section>`;
}

function syncSport() {
  const d = X.S.trainSportEdit;
  if (!d) return;
  for (const el of document.querySelectorAll("[data-spf]")) d[el.dataset.spf] = el.type === "checkbox" ? el.checked : el.value;
}

// ------------------------------------------------------------------ Bilder verkleinern (lib/imageResize.ts)

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Das Bild konnte nicht gelesen werden. Bitte ein JPEG-, PNG- oder WebP-Bild wählen."));
    };
    img.src = url;
  });
}

function draw(img, max, quality) {
  const { width, height } = D.checkin.fitSize(img.naturalWidth, img.naturalHeight, max);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Das Bild konnte nicht verarbeitet werden.");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);
  const url = canvas.toDataURL("image/jpeg", quality);
  return { mime: "image/jpeg", data: url.slice(url.indexOf(",") + 1), width, height };
}

// ------------------------------------------------------------------ Check-Ins (CheckinsTab.tsx)

const nowTime = () => {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};
const emptyCheckin = (pose = "front_relaxed") => ({ id: null, date: today(), time: nowTime(), pose, notes: "", image: null, thumb: null });
const ckLabel = (c) => `${fmtDate(c.date)}${c.time ? ` ${c.time} Uhr` : ""} · ${D.checkin.POSE_LABELS[c.pose]}`;
const dataUrl = (mime, data) => `data:${mime};base64,${data}`;

// ------------------------------------------------------------------ Check-Ins neu (1.229.0, wie PC 1.0.298: Vorschlag A + B)

/** A: Posen-Raster mit dem letzten Foto je Pose; „Ganzes Check-In aufnehmen“ führt durch alle Posen. */
function poseGridHtml(all) {
  const V = D.checkinView;
  const tiles = V.poseTiles(all);
  const t = today();
  const standard = tiles.filter((x) => !x.extra);
  const doneToday = standard.filter((x) => x.last?.date === t).length;
  const tile = (x) => `<li><button type="button" class="pose-tile ${x.last ? "" : "is-empty"}" data-act="ck-pick" data-arg="${esc(x.pose)}" aria-label="${esc(`${x.label} – neues Foto`)}">
      <span class="pose-tile__img">${x.last ? `<img src="${esc(dataUrl(x.last.mime, x.last.thumbData))}" alt="" loading="lazy">` : `<span class="pose-tile__plus" aria-hidden="true">+</span>`}<span class="pose-tile__no" aria-hidden="true">${x.number}</span></span>
      <span class="pose-tile__name">${esc(x.short)}</span>
      <span class="pose-tile__meta">${x.last ? `${esc(V.agoText(x.last.date, t))} · ${x.count}\u00a0${x.count === 1 ? "Foto" : "Fotos"}` : "noch kein Foto"}</span></button></li>`;
  return `<section class="card card--training" id="checkin-poses"><div class="wo-head"><h3>Posen</h3><span class="tag">heute ${doneToday} von ${standard.length}</span></div>
      <button class="btn primary block" data-act="ck-session" ${X.S.ckSession ? "disabled" : ""}>📷 Ganzes Check-In aufnehmen</button>
      <p class="muted small">Kachel antippen = neues Foto in dieser Pose.</p>
      <ul class="pose-grid">${standard.map(tile).join("")}</ul>
      <p class="muted small">${esc(D.checkin.EXTRA_POSES_TITLE)}</p>
      <ul class="pose-grid">${tiles.filter((x) => x.extra).map(tile).join("")}</ul>
    </section>`;
}

function sessionBannerHtml(draft) {
  const ses = X.S.ckSession;
  if (!ses || draft.id) return "";
  const step = ses.done.length + 1;
  return `<div class="checkin-session" role="status"><strong>Ganzes Check-In · Pose ${step} von ${ses.poses.length}: ${esc(D.checkinView.splitPoseLabel(D.checkin.POSE_LABELS[draft.pose]).short)}</strong>
      <span class="row-actions"><button class="btn sm" data-act="ck-session-skip">Überspringen</button><button class="btn sm" data-act="ck-session-end">Beenden</button></span></div>`;
}

/** Nächste Pose der geführten Aufnahme; null = fertig. */
function advanceSession(pose) {
  const S = X.S;
  const ses = S.ckSession;
  if (!ses) return null;
  ses.done = [...ses.done, pose];
  const next = D.checkinView.nextSessionPose(ses.poses, ses.done);
  if (!next) S.ckSession = null;
  return next;
}

const scrollToForm = () => requestAnimationFrame(() => document.getElementById("checkin-new-title")?.scrollIntoView({ block: "start", behavior: "smooth" }));

/** B: Körperwerte (Gewicht, Körperfett, Taille) neben den Fotos. */
function bodyRowsHtml(before, after) {
  if (!before || !after) return "";
  const B = X.S.catalog?.body;
  if (!B) return "";
  const vals = BD.allValues(X.S.catalog, X.S.body?.local ?? { entries: {} });
  const points = [];
  for (const id of D.appMode.PRIME_BODY_METRICS) for (const v of vals.get(id) ?? []) points.push({ metricId: id, date: v.row.date, value: Number(v.row.value) });
  const info = D.appMode.PRIME_BODY_METRICS.flatMap((id) => {
    const m = (B.metrics ?? []).find((x) => x.id === id);
    return m ? [{ id: m.id, name: m.name, unit: m.unit, decimals: Number(m.decimals ?? 1) }] : [];
  });
  const rows = D.checkinView.compareBody(points, info, before.date, after.date);
  if (!rows.length) return `<p class="muted small">Zu beiden Fotos gibt es keine Messung von Gewicht, Körperfett oder Taille (höchstens 3 Tage daneben).</p>`;
  const f = (p, m) => (p ? `${D.formatNumber(p.value, m.decimals)}\u00a0${m.unit}` : "–");
  return `<div class="table-scroll"><table class="data-table checkin-body"><thead><tr><th>Körperwert</th><th class="num">Vorher</th><th class="num">Nachher</th><th class="num">Veränderung</th></tr></thead><tbody>${rows
    .map((r) => `<tr><th scope="row">${esc(r.metric.name)}</th><td class="num">${esc(f(r.before, r.metric))}</td><td class="num">${esc(f(r.after, r.metric))}</td><td class="num">${r.diff !== null ? esc(`${D.formatSigned(r.diff, r.metric.decimals)}\u00a0${r.metric.unit}`) : "–"}</td></tr>`)
    .join("")}</tbody></table></div>`;
}

function compareImagesHtml(before, after) {
  const mode = X.S.ckMode === "slider" ? "slider" : "side";
  const seg = `<div class="segmented" role="group" aria-label="Darstellung">${[
    ["side", "Nebeneinander"],
    ["slider", "Schieber"],
  ]
    .map(([m, t]) => `<button type="button" data-act="ck-mode" data-arg="${m}" class="${mode === m ? "is-active" : ""}" aria-pressed="${mode === m}">${t}</button>`)
    .join("")}</div>`;
  if (mode === "slider" && before && after) {
    const split = D.checkinView.sliderPercent(X.S.ckSplit ?? 50);
    return `${seg}<div class="checkin-slider"><div class="checkin-slider__stage">
        <img class="checkin-slider__img" src="${esc(dataUrl(after.mime, after.imageData || after.thumbData))}" alt="Nachher: ${esc(ckLabel(after))}">
        <img class="checkin-slider__img checkin-slider__img--top" id="ck-slider-top" src="${esc(dataUrl(before.mime, before.imageData || before.thumbData))}" alt="Vorher: ${esc(ckLabel(before))}" style="clip-path: inset(0 ${100 - split}% 0 0)">
        <span class="checkin-slider__line" id="ck-slider-line" style="left: ${split}%" aria-hidden="true"></span>
        <span class="checkin-slider__tag checkin-slider__tag--left">Vorher</span><span class="checkin-slider__tag checkin-slider__tag--right">Nachher</span></div>
        <input type="range" min="0" max="100" value="${split}" data-dbinput="ckSplit" aria-label="Schieber zwischen Vorher und Nachher">
        <p class="muted small">Vorher: ${esc(ckLabel(before))} · Nachher: ${esc(ckLabel(after))}</p></div>`;
  }
  return `${seg}<div class="checkin-compare">${[before, after]
    .map((c, i) =>
      c
        ? `<figure class="checkin-compare__side"><img class="checkin-compare__img" src="${esc(dataUrl(c.mime, c.imageData || c.thumbData))}" alt="Check-In ${esc(ckLabel(c))}"><figcaption class="small"><strong>${i === 0 ? "Vorher" : "Nachher"}:</strong> ${esc(ckLabel(c))}${c.notes ? `<span class="sub">${esc(c.notes)}</span>` : ""}</figcaption></figure>`
        : "",
    )
    .join("")}</div>`;
}

export function viewCheckinsTab() {
  const S = X.S;
  if (!TR.hasTable(S.catalogRaw, "checkin_photo") && !S.train?.rows?.checkin_photo) {
    return `<section class="card"><p class="warn">Für die Check-Ins wie am PC fehlen noch Daten: Bitte am PC einen neuen Export erstellen und hier unter Import/Export „Neue Exportdatei laden“.</p></section>`;
  }
  const C = D.checkin;
  const all = TR.checkinsOf(S.catalogRaw, S.train);
  const draft = S.trainCheckin ?? emptyCheckin();
  S.trainCheckin = draft;
  const errors = S.trainErrors ?? {};
  const pair = C.defaultPair(all);
  const before = all.find((c) => c.id === S.trainBefore) ?? pair?.before ?? null;
  const after = all.find((c) => c.id === S.trainAfter) ?? pair?.after ?? null;
  const options = C.chronological(all).reverse();
  const poseFilter = S.trainPoseFilter ?? "";
  const shown = all.filter((c) => poseFilter === "" || c.pose === poseFilter);
  const poseSel = (c) => `<option value="${esc(c.id)}">${esc(ckLabel(c))}</option>`;
  const opt = (list, cur) => list.map((c) => poseSel(c).replace(`value="${esc(c.id)}"`, `value="${esc(c.id)}" ${c.id === cur ? "selected" : ""}`)).join("");
  const info = C.poseInfo(draft.pose);
  return `${poseGridHtml(all)}<section class="card card--training" id="checkin-new-title" ${autoAttrs("checkin", draft.id ? "edit" : "new")} data-autosave-ready="${draft.id || draft.image ? 1 : 0}">
      <h3>${draft.id ? "Check-In bearbeiten" : "Neues Check-In"}</h3>
      ${sessionBannerHtml(draft)}
      <p class="card__note">${esc(C.CHECKIN_INFO)}</p>
      <p class="card__note">Formbild aufnehmen oder wählen und mit Datum, Uhrzeit und Pose speichern. Für gute Vergleiche: gleiches Licht, gleiche Pose, gleicher Abstand. Das Foto wird verkleinert und bleibt auf diesem Handy, bis du es an den PC sendest.</p>
      ${notice()}
      ${
        draft.id
          ? ""
          : `<div class="field"><label>Foto</label>${draft.thumb ? `<img class="checkin-preview" src="${esc(dataUrl(draft.thumb.mime, draft.thumb.data))}" alt="Vorschau">` : ""}
          <div class="row-actions"><label class="btn sm">📷 Foto aufnehmen<input type="file" accept="image/*" capture="environment" hidden data-dbchange="checkinImage" data-autosave-skip></label><label class="btn sm">Aus Fotos wählen<input type="file" accept="image/*" hidden data-dbchange="checkinImage" data-autosave-skip></label></div>${fe(errors, "image")}</div>`
      }
      <div class="field"><label for="ck-date">Datum</label><input id="ck-date" type="date" value="${esc(draft.date)}" data-ckf="date">${fe(errors, "date")}</div>
      <div class="field"><label for="ck-time">Uhrzeit</label><input id="ck-time" type="time" value="${esc(draft.time)}" data-ckf="time">${fe(errors, "time")}</div>
      <fieldset class="pose-picker"><legend>Pose</legend>
        ${C.POSES.filter((p) => !p.extra).map((p) => `<label class="toggle"><input type="radio" name="ck-pose" value="${p.pose}" data-ckpose ${draft.pose === p.pose ? "checked" : ""}> ${esc(p.label)}</label>`).join("")}
        <p class="small"><strong>${esc(C.EXTRA_POSES_TITLE)}</strong></p>
        ${C.POSES.filter((p) => p.extra).map((p) => `<label class="toggle"><input type="radio" name="ck-pose" value="${p.pose}" data-ckpose ${draft.pose === p.pose ? "checked" : ""}> ${esc(p.label)}</label>`).join("")}
        ${C.isLegacyPose(draft.pose) ? `<label class="toggle"><input type="radio" name="ck-pose" value="${draft.pose}" data-ckpose checked> ${esc(C.POSE_LABELS[draft.pose])}</label>` : ""}
        ${info ? `<p class="muted small pose-info">${esc(info).replace(/^\* /gm, "• ").replace(/\n/g, "<br>")}</p>` : ""}
        ${fe(errors, "pose")}</fieldset>
      <div class="field"><label for="ck-notes">Notiz (optional)</label><textarea id="ck-notes" rows="2" maxlength="500" data-ckf="notes">${esc(draft.notes)}</textarea>${fe(errors, "notes")}</div>
      ${autoSaveHtml("train-checkin-save", { finish: false, mode: draft.id ? "edit" : "new", note: draft.id ? "Änderungen werden automatisch gespeichert." : "Wird automatisch gespeichert, sobald ein Foto gewählt ist." })}
      ${draft.id ? `<div class="row-actions"><button class="btn" data-act="train-checkin-cancel">Fertig</button></div>` : ""}
    </section>
    <section class="card card--training" id="checkin-compare-title"><div class="wo-head"><h3>Vorher / nachher</h3>${before && after ? `<span class="tag">${C.daysApart(before, after)} ${C.daysApart(before, after) === 1 ? "Tag" : "Tage"} dazwischen</span>` : ""}</div>
      ${
        all.length < 2
          ? `<p class="muted">Für einen Vergleich werden mindestens zwei Check-Ins benötigt.</p>`
          : `<div class="field"><label for="ck-before">Vorher</label><select id="ck-before" data-dbchange="ckBefore">${opt(options, before?.id)}</select></div>
            <button class="btn sm" data-act="train-checkin-swap">⇄ Tauschen</button>
            <div class="field"><label for="ck-after">Nachher</label><select id="ck-after" data-dbchange="ckAfter">${opt(options, after?.id)}</select></div>
            ${compareImagesHtml(before, after)}
            ${bodyRowsHtml(before, after)}
            <p class="muted small">Körperwerte: nächster Messwert höchstens 3 Tage neben dem Foto.</p>`
      }
    </section>
    <section class="card card--training"><h3>Information</h3><h4>${esc(C.PHOTO_GUIDE.title)}</h4><p class="muted small">${esc(C.PHOTO_GUIDE.subtitle)}</p>
      <dl class="guide-list">${C.PHOTO_GUIDE.rows.map(([t, v]) => `<div><dt>${esc(t)}</dt><dd class="small">${esc(v)}</dd></div>`).join("")}</dl></section>
    <section class="card card--training"><h3>Alle Check-Ins</h3>
      <div class="field"><label for="ck-filter">Pose</label><select id="ck-filter" data-dbchange="ckFilter"><option value="">Alle Posen</option>${C.poseOptions(all.map((c) => c.pose)).map((o) => `<option value="${esc(o.value)}" ${o.value === poseFilter ? "selected" : ""}>${esc(o.label)}</option>`).join("")}</select></div>
      ${
        shown.length
          ? `<ul class="checkin-grid">${shown
              .map(
                (c) => `<li class="checkin-tile"><img src="${esc(dataUrl(c.mime, c.thumbData))}" alt="Check-In ${esc(ckLabel(c))}" loading="lazy">
                <div class="checkin-tile__meta"><strong>${fmtDate(c.date)}</strong><span class="muted small">${c.time ? `${esc(c.time)} Uhr · ` : ""}${esc(C.POSE_LABELS[c.pose])}</span></div>
                <div class="checkin-tile__actions"><button class="linkbtn small" data-act="train-checkin-before" data-arg="${esc(c.id)}">Vorher</button><button class="linkbtn small" data-act="train-checkin-after" data-arg="${esc(c.id)}">Nachher</button>
                  <button class="linkbtn small" data-act="train-checkin-edit" data-arg="${esc(c.id)}">Bearbeiten</button><button class="linkbtn small danger" data-act="train-checkin-delete" data-arg="${esc(c.id)}">Löschen</button></div></li>`,
              )
              .join("")}</ul>`
          : `<p class="muted">Noch keine Check-Ins${poseFilter ? " in dieser Pose" : ""}.</p>`
      }
    </section>`;
}

function syncCheckin() {
  const d = X.S.trainCheckin;
  if (!d) return;
  for (const el of document.querySelectorAll("[data-ckf]")) d[el.dataset.ckf] = el.value;
  const pose = document.querySelector("[data-ckpose]:checked");
  if (pose) d.pose = pose.value;
}

// ------------------------------------------------------------------ Aktionen

export const dbActions = {
  /** Datenbank anpassen (1.74.0): Bereiche umsortieren und ausblenden wie am PC */
  "train-db-layout": () => {
    setLayoutEditing(layoutEditing() === DB_LAYOUT_KEY ? null : DB_LAYOUT_KEY);
    X.rerender();
  },
  // „Weitere anzeigen“ in Übungen, Maschinen, Sportarten (1.217.0 umbenannt: „train-more“ gehört dem
  // Knopf „Anderes Training, Cardio oder nachtragen“ und überdeckte diese Aktion)
  "train-db-more": (el) => {
    const k = el.dataset.arg;
    X.S[k] = (X.S[k] ?? 30) + 30;
    X.rerender();
  },
  "train-ex-new": () => {
    const S = X.S;
    S.trainExEdit = { id: null, name: "", category: "strength", cardioKind: "", muscleGroup: "", discipline: "", equipment: "", notes: "", resistanceProfiles: [], archived: false };
    S.trainNotice = null;
    S.trainErrors = {};
    X.rerender();
    window.scrollTo(0, 0);
  },
  "train-ex-edit": (el) => {
    const S = X.S;
    const row = [...S.catalog.exercises, ...(S.localExercises ?? [])].find((e) => e.id === el.dataset.arg);
    if (!row) return;
    let profiles = [];
    try {
      profiles = row.resistance_profiles ? JSON.parse(row.resistance_profiles) : [];
    } catch {
      profiles = [];
    }
    S.trainExEdit = { id: row.id, name: row.name, category: row.category ?? "strength", cardioKind: row.cardio_kind ?? "", muscleGroup: row.muscle_group ?? "", discipline: row.discipline ?? "", equipment: row.equipment ?? "", notes: row.notes ?? "", resistanceProfiles: Array.isArray(profiles) ? profiles : [], archived: Boolean(row.archived) };
    // Von der Maschine aus geöffnet: „Fertig“ führt zu ihr zurück (S.trainMachine bleibt, 1.382.1)
    if (!el.closest(".machine-detail")) S.trainMachine = null;
    S.trainNotice = null;
    S.trainErrors = {};
    X.rerender();
    window.scrollTo(0, 0);
  },
  "train-ex-cancel": () => {
    const S = X.S;
    S.trainExEdit = null;
    S.trainErrors = {};
    S.trainNotice = null;
    X.rerender();
  },
  "train-ex-save": async () => {
    const S = X.S;
    syncExercise();
    const d = S.trainExEdit;
    try {
      const patch = { name: d.name, category: d.category, cardioKind: d.cardioKind || null, muscleGroup: d.muscleGroup, discipline: d.discipline, equipment: d.equipment, notes: d.notes, resistanceProfiles: d.resistanceProfiles, archived: d.archived };
      if (d.id) {
        const row = [...S.catalog.exercises, ...(S.localExercises ?? [])].find((e) => e.id === d.id);
        if (!row) throw new Error("Die Übung gibt es nicht mehr.");
        await saveExerciseRow(row, patch);
      } else {
        const row = TR.saveExercise(S.catalogRaw, S.train, { id: null, machineId: d.machineId ?? null, ...patch }, { uuid: X.uuid, now: new Date(), all: [...S.catalog.exercises, ...(S.localExercises ?? [])] });
        await X.persistTrain();
        d.id = row?.id ?? null;
      }
      // Sofort speichern (1.131.0): Editor bleibt offen, Meldung oben mit „Rückgängig“
      if (S.autosaving && d.id) X.toast(`Übung „${d.name.trim()}“ gespeichert`);
      else {
        X.setNotice("ok", `Übung „${d.name.trim()}“ gespeichert.`);
        S.trainExEdit = null;
      }
      S.trainErrors = {};
    } catch (e) {
      X.failed(e);
    }
    X.rerender();
  },
  "train-ex-delete": async (el) => {
    const S = X.S;
    const row = [...S.catalog.exercises, ...(S.localExercises ?? [])].find((e) => e.id === el.dataset.arg);
    if (!row || !X.confirmTwice(el, `Nochmal tippen: „${row.name}“ löschen`)) return;
    const { usage } = usageByExercise();
    const inPhoneWorkouts = S.workouts.filter((w) => w.exercises.some((e) => e.exerciseId === row.id)).length;
    try {
      if ((S.localExercises ?? []).some((e) => e.id === row.id) && !S.catalog.exercises.some((e) => e.id === row.id)) {
        if (inPhoneWorkouts > 0) throw new Error(`Die Übung wird noch verwendet (${inPhoneWorkouts}× in Trainingseinheiten, 0× in Plänen) und kann nicht gelöscht werden. Du kannst sie stattdessen archivieren.`);
        S.localExercises = S.localExercises.filter((e) => e.id !== row.id);
        await X.saveNow();
      } else {
        TR.deleteExercise(S.catalogRaw, S.train, row.id, { usedInWorkouts: usage.get(row.id) ?? 0, now: new Date() });
        await X.persistTrain();
      }
      X.setNotice("ok", `„${row.name}“ gelöscht.`);
    } catch (e) {
      X.setNotice("error", e.message);
    }
    X.rerender();
  },
  "train-ex-reset": () => {
    X.S.trainExQuery = "";
    X.S.trainExDisc = "";
    X.S.trainExZone = X.S.trainExMethod = X.S.trainExTool = "";
    X.rerender();
  },
  // Zone aus Anleitung oder Technik (1.328.0): Mobilisationen dieser Zone zeigen
  "mob-zone": (el) => {
    const S = X.S;
    S.trainExQuery = "";
    S.trainExDisc = "Mobility";
    S.trainExZone = el.dataset.arg;
    S.trainExMethod = S.trainExTool = "";
    X.rerender();
    document.getElementById("exercises-title")?.scrollIntoView({ block: "start" });
  },
  "train-machine-reset": () => {
    X.S.trainMachineFilter = null;
    X.S.trainMachineUsed = false;
    X.S.trainMachineLimit = 30;
    X.rerender();
  },
  "train-machine-sortdir": () => {
    const s = X.S.trainMachineSort ?? D.machinesDomain.DEFAULT_MACHINE_SORT;
    X.S.trainMachineSort = { key: s.key, direction: s.direction === "asc" ? "desc" : "asc" };
    X.rerender();
  },
  /** Weitere Übung an der Maschine (1.382.1, wie am PC): eigener Verlauf, eigene Bestleistungen */
  "train-machine-ex-new": (el) => {
    const S = X.S;
    const m = machineModels(S.catalog).find((x) => x.id === el.dataset.arg);
    if (!m) return;
    const cardio = D.machinesDomain.machineKindOf(m) === "cardio";
    S.trainExEdit = { id: null, name: "", category: cardio ? "cardio" : "strength", cardioKind: "", muscleGroup: "", discipline: "", equipment: "", notes: "", resistanceProfiles: [], archived: false, machineId: m.id, machineName: m.displayName };
    S.trainNotice = null;
    S.trainErrors = {};
    X.rerender();
    window.scrollTo(0, 0);
  },
  "train-machine-open": (el) => {
    X.S.trainMachine = el.dataset.arg;
    X.rerender();
    window.scrollTo(0, 0);
  },
  "train-machine-close": () => {
    // Nach „Schließen“ wieder ganz nach oben (Wunsch des Nutzers 12.12.2026)
    X.S.trainMachine = null;
    X.rerender();
    requestAnimationFrame(() => window.scrollTo(0, 0));
  },
  "train-machine-bio": () => {
    X.S.trainBio = X.S.trainBio === X.S.trainMachine ? null : X.S.trainMachine;
    X.rerender();
  },
  "train-machine-step": (el) => {
    stepMachine(Number(el.dataset.arg) < 0 ? -1 : 1);
    X.rerender();
  },
  "train-machine-photo-crop": () => {
    syncMachine();
    const S = X.S;
    const d = S.trainMachineEdit;
    cropPhoto(machineSource?.id === d.id ? machineSource.file : d.photo, { title: "Bild zuschneiden", frames: MACHINE_PHOTO_FRAMES, maxSide: 900 })
      .then((url) => {
        if (!url || S.trainMachineEdit !== d) return;
        d.photo = url;
        autosaveNow("train-machine");
      })
      .catch((e) => X.toast(e.message, true))
      .finally(() => X.rerender());
  },
  "train-machine-photo-remove": () => {
    syncMachine();
    X.S.trainMachineEdit.photo = null;
    autosaveNow("train-machine");
    X.rerender();
  },
  "train-machine-edit": (el) => {
    const S = X.S;
    const m = machineModels(S.catalog).find((x) => x.id === el.dataset.arg);
    if (!m) return;
    S.trainMachineEdit = { id: m.id, own: m.origin === "app", name: m.name, manufacturer: m.manufacturer, series: m.series, category: m.category, muscleGroups: m.muscleGroups.join(", "), ownNumber: m.ownNumber ?? "", tags: m.tags.join(", "), notes: m.notes ?? "", archived: m.archived };
    // Übrige Angaben und Bild der eigenen Maschine (1.399.0)
    if (m.origin === "app") Object.assign(S.trainMachineEdit, { kind: D.machinesDomain.machineKindOf(m), machineType: m.machineType, articleNumber: m.articleNumber ?? "", features: m.features.join(", "), productUrl: m.productUrl ?? "", photo: S.catalog.machines.find((x) => x.id === m.id)?.own_photo ?? null });
    S.trainNotice = null;
    S.trainErrors = {};
    X.rerender();
    window.scrollTo(0, 0);
  },
  "train-machine-cancel": () => {
    X.S.trainMachineEdit = null;
    X.S.trainErrors = {};
    X.S.trainNotice = null;
    X.rerender();
  },
  "train-machine-save": async () => {
    const S = X.S;
    syncMachine();
    const d = S.trainMachineEdit;
    try {
      const row = TR.saveMachine(S.catalogRaw, S.train, d, { uuid: X.uuid, now: new Date() });
      await X.persistTrain();
      // Sofort speichern (1.131.0): Editor bleibt offen, Meldung oben mit „Rückgängig“
      if (S.autosaving) {
        d.id = row.id;
        X.toast(`Maschine „${row.display_name}“ gespeichert`);
      } else {
        X.setNotice("ok", `Maschine „${row.display_name}“ gespeichert.`);
        S.trainMachineEdit = null;
      }
      S.trainMachine = row.id;
      S.trainErrors = {};
    } catch (e) {
      X.failed(e);
    }
    X.rerender();
  },
  "train-machine-delete": async (el) => {
    const S = X.S;
    if (!X.confirmTwice(el, "Nochmal tippen: Maschine löschen")) return;
    try {
      TR.deleteMachine(S.catalogRaw, S.train, el.dataset.arg, { now: new Date() });
      await X.persistTrain();
      S.trainMachine = null;
      X.setNotice("ok", "Maschine gelöscht.");
    } catch (e) {
      X.setNotice("error", e.message);
    }
    X.rerender();
  },
  "train-sport-new": () => {
    const S = X.S;
    S.trainSportEdit = { id: null, name: "", category: "", description: "", image: null, imageKey: null, archived: false };
    S.trainNotice = null;
    S.trainErrors = {};
    X.rerender();
    window.scrollTo(0, 0);
  },
  "train-sport-edit": (el) => {
    const S = X.S;
    const s = sportModels().find((x) => x.id === el.dataset.arg);
    if (!s) return;
    S.trainSportEdit = { id: s.id, name: s.name, category: s.category, description: s.description ?? "", image: s.image, imageKey: s.imageKey, archived: s.archived };
    S.trainNotice = null;
    S.trainErrors = {};
    X.rerender();
    window.scrollTo(0, 0);
  },
  "train-sport-cancel": () => {
    X.S.trainSportEdit = null;
    X.S.trainErrors = {};
    X.S.trainNotice = null;
    X.rerender();
  },
  "train-sport-image-remove": () => {
    syncSport();
    X.S.trainSportEdit.image = null;
    X.rerender();
  },
  "train-sport-save": async () => {
    const S = X.S;
    syncSport();
    const d = S.trainSportEdit;
    try {
      const row = TR.saveSport(S.catalogRaw, S.train, { id: d.id, name: d.name, category: d.category, description: d.description, image: d.image, imageKey: d.imageKey, archived: d.archived }, { uuid: X.uuid, now: new Date() });
      await X.persistTrain();
      // Sofort speichern (1.131.0): Editor bleibt offen, Meldung oben mit „Rückgängig“
      if (S.autosaving) {
        d.id = row?.id ?? d.id;
        X.toast(`Sportart „${d.name.trim()}“ gespeichert`);
      } else {
        X.setNotice("ok", `Sportart „${d.name.trim()}“ gespeichert.`);
        S.trainSportEdit = null;
      }
      S.trainErrors = {};
    } catch (e) {
      X.failed(e);
    }
    X.rerender();
  },
  "train-sport-delete": async (el) => {
    const S = X.S;
    const s = sportModels().find((x) => x.id === el.dataset.arg);
    if (!s || !X.confirmTwice(el, `Nochmal tippen: „${s.name}“ löschen`)) return;
    try {
      TR.deleteSport(S.catalogRaw, S.train, s.id, { usedInWorkouts: s.usageCount, now: new Date() });
      await X.persistTrain();
      X.setNotice("ok", `Sportart „${s.name}“ gelöscht.`);
    } catch (e) {
      X.setNotice("error", e.message);
    }
    X.rerender();
  },
  "train-sport-reset": () => {
    X.S.trainSportQuery = "";
    X.S.trainSportCategory = "";
    X.rerender();
  },
  // Check-Ins
  "train-checkin-save": async () => {
    const S = X.S;
    syncCheckin();
    const d = S.trainCheckin;
    if (!d.id && !d.image) {
      S.trainErrors = { image: "Bitte ein Foto wählen." };
      return X.rerender();
    }
    try {
      const saved = TR.saveCheckin(
        S.catalogRaw,
        S.train,
        {
          id: d.id,
          date: d.date,
          time: d.time,
          pose: d.pose,
          notes: d.notes,
          ...(d.image && d.thumb ? { mime: d.image.mime, imageData: d.image.data, thumbData: d.thumb.data, width: d.image.width, height: d.image.height } : {}),
        },
        { uuid: X.uuid, now: new Date() },
      );
      await X.persistTrain();
      const msg = d.id ? "Check-In gespeichert." : `Check-In vom ${fmtDate(d.date)} gespeichert.`;
      // geführte Aufnahme (1.229.0): neues Foto gespeichert → nächste Pose
      if (!d.id && S.ckSession) {
        const next = advanceSession(d.pose);
        S.trainCheckin = emptyCheckin(next ?? "front_relaxed");
        S.trainErrors = {};
        X.toast(next ? `${msg} Weiter mit ${D.checkinView.splitPoseLabel(D.checkin.POSE_LABELS[next]).short}.` : `${msg} Ganzes Check-In fertig.`);
        X.rerender();
        if (next) scrollToForm();
        return;
      }
      // Sofort speichern (1.131.0): Formular bleibt offen und bearbeitet das gespeicherte Check-In
      const id = typeof saved === "string" ? saved : saved?.id;
      if (S.autosaving && id) {
        Object.assign(d, { id, image: null, thumb: null });
        X.toast(msg);
      } else {
        X.setNotice("ok", msg);
        S.trainCheckin = null;
      }
      S.trainErrors = {};
    } catch (e) {
      X.failed(e);
    }
    X.rerender();
  },
  // Check-Ins neu (1.229.0): Kachel = Pose fürs nächste Foto, geführte Aufnahme, Darstellung
  "ck-pick": (el) => {
    const S = X.S;
    const cur = S.trainCheckin;
    S.trainCheckin = cur && !cur.id ? { ...cur, pose: el.dataset.arg } : emptyCheckin(el.dataset.arg);
    S.trainErrors = {};
    X.rerender();
    scrollToForm();
  },
  "ck-session": () => {
    const S = X.S;
    const poses = D.checkinView.sessionPoses();
    S.ckSession = { poses, done: [] };
    S.trainCheckin = emptyCheckin(poses[0]);
    S.trainErrors = {};
    X.rerender();
    scrollToForm();
  },
  "ck-session-skip": () => {
    const S = X.S;
    const next = advanceSession(S.trainCheckin?.pose ?? "front_relaxed");
    S.trainCheckin = emptyCheckin(next ?? "front_relaxed");
    X.rerender();
  },
  "ck-session-end": () => {
    X.S.ckSession = null;
    X.rerender();
  },
  "ck-mode": (el) => {
    X.S.ckMode = el.dataset.arg === "slider" ? "slider" : "side";
    X.rerender();
  },
  "train-checkin-cancel": () => {
    X.S.trainCheckin = null;
    X.S.trainErrors = {};
    X.rerender();
  },
  "train-checkin-edit": (el) => {
    const S = X.S;
    const c = TR.checkinsOf(S.catalogRaw, S.train).find((x) => x.id === el.dataset.arg);
    if (!c) return;
    S.trainCheckin = { id: c.id, date: c.date, time: c.time ?? "", pose: c.pose, notes: c.notes ?? "", image: null, thumb: null };
    S.trainNotice = null;
    S.trainErrors = {};
    X.rerender();
    window.scrollTo(0, 0);
  },
  "train-checkin-delete": async (el) => {
    const S = X.S;
    if (!X.confirmTwice(el, "Nochmal tippen: Foto löschen")) return;
    const c = TR.checkinsOf(S.catalogRaw, S.train).find((x) => x.id === el.dataset.arg);
    if (!c) return;
    TR.deleteCheckin(S.catalogRaw, S.train, c.id, new Date());
    if (S.trainBefore === c.id) S.trainBefore = null;
    if (S.trainAfter === c.id) S.trainAfter = null;
    await X.persistTrain();
    X.setNotice("ok", `Check-In vom ${fmtDate(c.date)} gelöscht.`);
    X.rerender();
  },
  "train-checkin-before": (el) => {
    X.S.trainBefore = el.dataset.arg;
    X.rerender();
    requestAnimationFrame(() => document.getElementById("checkin-compare-title")?.scrollIntoView({ block: "start", behavior: "smooth" }));
  },
  "train-checkin-after": (el) => {
    X.S.trainAfter = el.dataset.arg;
    X.rerender();
    requestAnimationFrame(() => document.getElementById("checkin-compare-title")?.scrollIntoView({ block: "start", behavior: "smooth" }));
  },
  "train-checkin-swap": () => {
    const S = X.S;
    const C = D.checkin;
    const all = TR.checkinsOf(S.catalogRaw, S.train);
    const pair = C.defaultPair(all);
    const before = all.find((c) => c.id === S.trainBefore) ?? pair?.before ?? null;
    const after = all.find((c) => c.id === S.trainAfter) ?? pair?.after ?? null;
    S.trainBefore = after?.id ?? null;
    S.trainAfter = before?.id ?? null;
    X.rerender();
  },
};

export function dbInput(el) {
  const S = X.S;
  const k = el.dataset.dbinput;
  if (!k) return false;
  // Schieber Vorher/nachher (1.229.0): nur Ausschnitt und Linie anpassen, nicht neu zeichnen
  if (k === "ckSplit") {
    const v = D.checkinView.sliderPercent(el.value);
    S.ckSplit = v;
    const top = document.getElementById("ck-slider-top");
    const line = document.getElementById("ck-slider-line");
    if (top) top.style.clipPath = `inset(0 ${100 - v}% 0 0)`;
    if (line) line.style.left = `${v}%`;
    return true;
  }
  if (k === "exQuery") {
    S.trainExQuery = el.value;
    const box = document.getElementById("exercises-title");
    if (box) {
      const pos = el.selectionStart;
      box.outerHTML = exercisesCard();
      const again = document.getElementById("exercise-search");
      again?.focus();
      again?.setSelectionRange(pos, pos);
    }
  } else if (k === "machineQuery") {
    S.trainMachineFilter = { ...(S.trainMachineFilter ?? {}), query: el.value };
    S.trainMachineLimit = 30;
    refreshMachineResults();
  } else if (k === "sportQuery") {
    S.trainSportQuery = el.value;
    const box = document.getElementById("sports-title");
    if (box) {
      const pos = el.selectionStart;
      box.outerHTML = sportsCard();
      const again = document.getElementById("sport-search");
      again?.focus();
      again?.setSelectionRange(pos, pos);
    }
  }
  return true;
}

export function dbChange(el) {
  const S = X.S;
  if (el.dataset.mfilter) {
    S.trainMachineFilter = { ...(S.trainMachineFilter ?? {}), [el.dataset.mfilter]: el.value };
    S.trainMachineLimit = 30;
    X.rerender();
    return true;
  }
  if (el.dataset.ckpose !== undefined) {
    syncCheckin();
    X.rerender();
    return true;
  }
  const k = el.dataset.dbchange;
  if (!k) return false;
  if (k === "exArchived") S.trainExArchived = el.checked;
  else if (k === "exDisc") {
    S.trainExDisc = el.value;
    // Filter der Mobilisations-Bibliothek gelten nur im Bereich Mobility
    if (el.value !== "Mobility") S.trainExZone = S.trainExMethod = S.trainExTool = "";
  } else if (k === "exZone") S.trainExZone = el.value;
  else if (k === "exMethod") S.trainExMethod = el.value;
  else if (k === "exTool") S.trainExTool = el.value;
  else if (k === "exCategory") syncExercise();
  else if (k === "machineUsed") {
    S.trainMachineUsed = el.checked;
    S.trainMachineLimit = 30;
  } else if (k === "machineArchived") S.trainMachineArchived = el.checked;
  else if (k === "machineSort") S.trainMachineSort = { key: el.value, direction: "asc" };
  else if (k === "sportArchived") S.trainSportArchived = el.checked;
  else if (k === "sportCategory") S.trainSportCategory = el.value;
  else if (k === "ckBefore") S.trainBefore = el.value;
  else if (k === "ckAfter") S.trainAfter = el.value;
  else if (k === "ckFilter") S.trainPoseFilter = el.value;
  else if (k === "sportImage") {
    syncSport();
    const file = el.files?.[0];
    el.value = "";
    if (!file) return true;
    // Ausschnitt wählen (1.63.0), Format wie die Anzeige (8 : 5)
    cropPhoto(file, { title: "Ausschnitt für das Sportart-Bild", aspect: 8 / 5, maxSide: 1200, blob: true })
      .then((blob) => (blob ? loadImage(blob) : null))
      .then((img) => {
        if (!img) return;
        const r = draw(img, 480, 0.8);
        S.trainSportEdit.image = `data:${r.mime};base64,${r.data}`;
        S.trainErrors = {};
        autosaveNow("train-sport");
      })
      .catch((e) => {
        S.trainErrors = { image: e.message };
      })
      .finally(() => X.rerender());
    return true;
  } else if (k === "machinePhoto") {
    syncMachine();
    const file = el.files?.[0];
    el.value = "";
    if (!file) return true;
    // ganzes Bild sofort, Zuschneiden freiwillig (1.399.1)
    wholePhoto(file)
      .then((url) => {
        if (!S.trainMachineEdit) return;
        machineSource = { id: S.trainMachineEdit.id, file };
        S.trainMachineEdit.photo = url;
        autosaveNow("train-machine");
      })
      .catch((e) => X.toast(e.message, true))
      .finally(() => X.rerender());
    return true;
  } else if (k === "checkinImage") {
    syncCheckin();
    const file = el.files?.[0];
    el.value = "";
    if (!file) return true;
    // Ausschnitt wählen (1.63.0), hochkant 3 : 4 wie die Check-In-Kacheln
    cropPhoto(file, { title: "Ausschnitt für das Check-In-Foto", aspect: 3 / 4, maxSide: 2000, blob: true })
      .then((blob) => {
        if (!blob) return null;
        S.trainCheckinBusy = true;
        X.rerender();
        return loadImage(blob);
      })
      .then((img) => {
        if (!img) return;
        S.trainCheckin.image = draw(img, 1600, 0.85);
        S.trainCheckin.thumb = draw(img, 360, 0.8);
        S.trainErrors = {};
        autosaveNow("checkin");
      })
      .catch((e) => {
        S.trainErrors = { image: e.message };
      })
      .finally(() => {
        S.trainCheckinBusy = false;
        X.rerender();
      });
    return true;
  }
  X.rerender();
  return true;
}

void F;
