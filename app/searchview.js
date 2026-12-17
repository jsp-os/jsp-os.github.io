// Jumyō Stark Prinzip Mobil – Globale Suche wie am PC (`GlobalSearch.tsx`, Strg+K; 1.92.0, Paket E):
// Bereiche und Reiter, Übungen, Lebensmittel, Laborwerte, Einheiten, Lebensstil-Notizen, Ziele und
// Termine – dazu Tage („17.11.“, „heute“, „gestern“). Rechnung aus pcdomain.js (`globalSearch`).
// Die Sprungziele sind die Ansichten am Handy (statt der Hash-Adressen des PCs).
// Seit 1.201.0 (wie PC 1.0.267): auch Messwerte, Nährstoffe, Supplemente, Substanzen/Medikamente
// und Maschinen – mit Infokarte (`domain/searchInfo.ts`) und Direktlink zum Eintragen.

import { newGutDraft } from "./microbiome.js";
import { newAllergy } from "./allergyview.js";
import * as D from "./pcdomain.js";
import * as N from "./nutrition.js";
import * as SP from "./supplements.js";
import * as O from "./pcoverview.js";
import { SECTIONS, sectionHidden } from "./nav.js";
import { TRAINING_TABS } from "./training.js";
import { BODY_TABS, bodyActions } from "./body.js";
import { TABS as SUPER_TABS, substances } from "./super.js";
import { TABS as NUTRITION_TABS, X, buildDb, nutrientCatalog, today } from "./diary.js";
import * as B from "./bodydata.js";
import * as H from "./healthdata.js";
import { machineModels } from "./trainingdb.js";
import { diaryActions } from "./diaryactions.js";
import { healthActions } from "./health.js";
import { superActions } from "./superactions.js";
import { imageSearchHtml } from "./imagesearch.js";
import { logsActions } from "./logs.js";
import { bodyParityActions } from "./bodyparity.js";

const esc = (v) => X.esc(v);
const G = () => D.globalSearch;
const I = () => D.searchInfo;

const HEALTH_TABS = [
  ["draws", "Blutabnahmen"],
  ["trend", "Labor → Verlauf"],
  ["appointments", "Labor → Termine"],
  ["import", "Labor → Import"],
  ["analytes", "Labor → Parameter"],
  ["report", "Arztbericht"],
  ["heart", "Heart"],
  ["microbiome", "Mikrobiom"],
  ["glucose", "Blutzucker"],
  ["allergies", "Allergien"],
  ["lifetime", "Once in a Lifetime"],
];

let cache = null;

/** Alle Einträge der Suche (einmal je Öffnen der Ansicht berechnet). */
export function searchEntries(db) {
  const S = X.S;
  const e = G().entry;
  const out = [];
  for (const s of SECTIONS) if (s.view && !sectionHidden(s.id)) out.push(e("section", s.id, s.label, `sec|${s.id}`));
  const tabs = (section, label, list) => {
    for (const t of list) out.push(e("section", `${section}:${t[0]}`, `${label} → ${t[1]}`, `tab|${section}|${t[0]}`));
  };
  tabs("training", "Training", TRAINING_TABS);
  tabs("nutrition", "Nutrition", NUTRITION_TABS);
  tabs("body", "Body & Longevity", BODY_TABS);
  tabs("health", "Health", HEALTH_TABS);
  if (!sectionHidden("superhuman")) tabs("superhuman", "Superhuman", SUPER_TABS.filter((t) => typeof t[0] === "string" && Number.isNaN(Number(t[0]))));

  // Feste Eingabefelder (1.212.0, wie PC 1.0.279): Schritte, Alltagsbewegung, Schlaf, Tageseinschätzung …
  for (const f of D.entryFields.ENTRY_FIELDS) {
    out.push(e("field", f.id, f.label, `field|${f.id}`, `${f.where} · ${f.detail}`, undefined, { keywords: f.keywords, actions: [{ label: "Eintragen", href: `field|${f.id}` }] }));
  }

  const used = new Map();
  for (const s of O.setLog(db)) used.set(s.exerciseId, (used.get(s.exerciseId) ?? 0) + 1);
  const t = today();
  const profileRow = db.profile;
  const profile = profileRow ? { sex: profileRow.sex, birthDate: profileRow.birth_date, birthYear: profileRow.birth_year, lifePhase: profileRow.life_phase } : null;
  const cat = nutrientCatalog(db);
  const groupLabel = new Map(cat.groups.map((g) => [g.key, g.label]));

  // Messwerte (1.201.0, wie PC 1.0.267): Infokarte und „Eintragen“
  const values = S.body?.local ? B.allValues(S.catalog, S.body.local) : new Map();
  for (const m of S.catalog?.body?.metrics ?? []) {
    if (m.archived) continue;
    const list = values.get(m.id) ?? [];
    const last = list[0]?.row ?? null;
    const metric = {
      name: m.name,
      unit: m.unit ?? "",
      minValue: m.min_value ?? 0,
      maxValue: m.max_value ?? 0,
      decimals: m.decimals ?? 1,
      measurementCount: list.length,
      latestValue: last ? Number(last.value) : null,
      latestDate: last?.date ?? null,
    };
    out.push(
      e("metric", m.id, m.name, `metric|${m.id}`, m.unit ?? null, list.length, {
        info: I().metricInfo(metric, D.metricHelpText(m.id, m.description ?? null)),
        actions: [
          { label: "Eintragen", href: `metric|${m.id}` },
          { label: "Verlauf", href: "tab|body|history" },
        ],
      }),
    );
  }

  // Laborwerte mit Referenzbereich und letztem Ergebnis
  let latest = new Map();
  try {
    latest = D.lab.latestResults(H.drawsOf(S.catalog, S.health));
  } catch {
    latest = new Map();
  }
  let analytes = [];
  try {
    analytes = H.analytesOf(S.catalog, S.health, t);
  } catch {
    analytes = [];
  }
  for (const a of analytes) {
    if (a.archived) continue;
    const l = latest.get(a.id);
    out.push(
      e("analyte", a.id, a.name, `lab|${a.id}`, a.unit || null, a.resultCount, {
        info: I().analyteInfo(a, l ? { value: l.result.value, date: l.draw.date, comparator: l.result.comparator } : null),
        actions: [
          { label: "Eintragen", href: `lab-new|${a.id}` },
          { label: "Verlauf", href: `lab|${a.id}` },
        ],
      }),
    );
  }

  // Nährstoffe und Stoffe aus dem Fasttracking-Katalog
  for (const n of cat.nutrients) {
    const g = groupLabel.get(n.group) ?? null;
    out.push(
      e("nutrient", n.key, n.label, `nut|${n.key}`, g, 0, {
        info: I().nutrientInfo({ key: n.key, label: n.label, unit: n.unit, groupLabel: g }, profile, t),
        actions: [{ label: "Heute eintragen (Fasttracking)", href: `nut|${n.key}` }],
        keywords: n.sub ? [n.sub] : undefined,
      }),
    );
  }

  // Supplemente mit Inhalt je Portion
  const intakeCount = new Map();
  const lastUsed = new Map();
  for (const [date, list] of db.intakesByDate ?? new Map()) {
    for (const intake of list) {
      for (const it of db.intakeItems?.get(intake.id) ?? []) {
        intakeCount.set(it.supplement_id, (intakeCount.get(it.supplement_id) ?? 0) + 1);
        if (!lastUsed.has(it.supplement_id) || date > lastUsed.get(it.supplement_id)) lastUsed.set(it.supplement_id, date);
      }
    }
  }
  for (const s of db.supplements?.values?.() ?? []) {
    if (s.archived) continue;
    const vals = {};
    for (const v of db.supValues?.get(s.id) ?? []) vals[v.nutrient] = Number(v.amount);
    const model = {
      name: s.name,
      manufacturer: s.manufacturer ?? null,
      unit: s.unit ?? "",
      servingAmount: Number(s.serving_amount) > 0 ? Number(s.serving_amount) : 1,
      dailyDose: Boolean(s.daily_dose),
      notes: s.notes ?? null,
      intakeCount: intakeCount.get(s.id) ?? 0,
      lastUsed: lastUsed.get(s.id) ?? null,
      values: vals,
    };
    out.push(
      e("supplement", s.id, s.name, `supp-db|${s.id}`, s.manufacturer ?? null, model.intakeCount, {
        info: I().supplementInfo(model, cat.nutrients),
        actions: [
          { label: "Einnahme eintragen", href: `supp-in|${s.id}` },
          { label: "In der Supplementdatenbank", href: `supp-db|${s.id}` },
        ],
      }),
    );
  }

  // Substanzen und Medikamente (Superhuman, nur wenn eingeblendet)
  if (!sectionHidden("superhuman")) {
    let subs = [];
    try {
      subs = substances(false);
    } catch {
      subs = [];
    }
    for (const s of subs) {
      const label = D.protocol.CATEGORY_LABELS[s.category] ?? s.category;
      out.push(
        e("substance", s.id, s.name, `sub|${s.id}`, label, s.entryCount, {
          info: I().substanceInfo({ ...s, categoryLabel: label, routeLabel: s.defaultRoute ? (D.ROUTE_LABELS[s.defaultRoute] ?? s.defaultRoute) : null }),
          actions: [
            { label: "Eintragen", href: `sub|${s.id}` },
            { label: "Substanzen", href: "tab|superhuman|substances" },
          ],
        }),
      );
    }
  }

  let machines = [];
  try {
    machines = machineModels(S.catalog ?? {}).filter((m) => !m.archived);
  } catch {
    machines = [];
  }
  const machineName = new Map(machines.map((m) => [m.id, I().machineLabel(m)]));
  // Übungen je Maschine (wie PC): „Prime Butterfly“ findet auch die Maschine dazu
  const exercisesOf = new Map();
  for (const x of db.exercises.values()) if (x.machine_id && !x.archived) exercisesOf.set(x.machine_id, [...(exercisesOf.get(x.machine_id) ?? []), x.name]);
  // In wie vielen Einheiten eine Übung vorkommt (wie `usage_count` am PC)
  const inWorkouts = new Map();
  for (const list of db.wexByWorkout?.values?.() ?? []) {
    for (const id of new Set(list.map((w) => w.exercise_id))) inWorkouts.set(id, (inWorkouts.get(id) ?? 0) + 1);
  }
  const machineUses = new Map();
  for (const x of db.exercises.values()) if (x.machine_id) machineUses.set(x.machine_id, (machineUses.get(x.machine_id) ?? 0) + (inWorkouts.get(x.id) ?? 0));
  for (const x of db.exercises.values()) {
    if (x.archived) continue;
    const mName = x.machine_id ? (machineName.get(x.machine_id) ?? null) : null;
    out.push(
      e("exercise", x.id, x.name, `ex|${x.id}`, [x.muscle_group, x.equipment].filter(Boolean).join(" · ") || null, used.get(x.id) ?? 0, {
        info: I().exerciseInfo({
          name: x.name,
          muscleGroup: x.muscle_group ?? null,
          equipment: x.equipment ?? null,
          discipline: x.discipline ?? null,
          notes: x.notes ?? null,
          usageCount: inWorkouts.get(x.id) ?? 0,
          machineName: mName,
        }),
        actions: [
          { label: "Verlauf", href: `ex|${x.id}` },
          x.machine_id ? { label: "In der Maschinendatenbank", href: `mach|${x.machine_id}` } : { label: "In der Übungsdatenbank", href: `ex-db|${x.id}` },
        ],
      }),
    );
  }
  for (const m of machines) {
    const linked = exercisesOf.get(m.id) ?? [];
    const uses = machineUses.get(m.id) ?? 0;
    out.push(
      e("machine", m.id, I().machineLabel(m), `mach|${m.id}`, m.manufacturer || null, uses, {
        info: I().machineInfo(m),
        actions: [{ label: "In der Maschinendatenbank", href: `mach|${m.id}` }],
        keywords: I().machineKeywords(m, linked),
      }),
    );
  }

  const foods = S.food?.local ? N.allFoods(S.catalog, S.food.local) : new Map((S.catalog?.nutrition?.foods ?? []).map((f) => [f.id, f]));
  for (const f of foods.values()) {
    if (f.archived) continue;
    out.push(
      e("food", f.id, f.name, `food|${f.id}`, f.brand ?? null, 0, {
        info: I().foodInfo({
          brand: f.brand ?? null,
          basisUnit: f.basis_unit ?? "g",
          energyKcal: Number(f.energy_kcal ?? 0),
          proteinG: Number(f.protein_g ?? 0),
          carbsG: Number(f.carbs_g ?? 0),
          fatG: Number(f.fat_g ?? 0),
          fiberG: f.fiber_g ?? null,
          portionName: f.portion_name ?? null,
          portionAmount: f.portion_amount ?? null,
          notes: f.notes ?? null,
        }),
        actions: [
          { label: "In der Lebensmitteldatenbank", href: `food|${f.id}` },
          { label: "Zum Tagebuch", href: `day|${t}|nutrition` },
        ],
      }),
    );
  }
  for (const w of db.workouts ?? []) {
    if ((w.status ?? "done") !== "done") continue;
    out.push(e("workout", w.id, w.title || "Einheit", `wo|${w.id}`, D.formatDate(w.date)));
  }
  for (const n of db.pc.lifestyle_note ?? []) out.push(e("note", n.id, String(n.text ?? "").slice(0, 80), `note|${n.id}`, D.formatDate(n.date)));
  for (const g of db.pc.goal ?? []) out.push(e("goal", g.id, g.title, `goal|${g.id}`, g.archived ? "archiviert" : null));
  for (const a of db.pc.appointment ?? []) out.push(e("appointment", a.id, a.title, `appt|${a.id}`, D.formatDate(a.date)));
  return out;
}

export function viewSearch() {
  const S = X.S;
  if (!cache) {
    try {
      cache = searchEntries(buildDb());
    } catch {
      cache = [];
    }
  }
  const q = S.gsQuery ?? "";
  return `${X.header("Suchen")}<main class="wrap">
    <section class="card gs-card">
      <label class="sr-only" for="gs-q">Suchen</label>
      <input id="gs-q" type="search" placeholder="Wert, Nährstoff, Supplement, Übung, Datum …" value="${esc(q)}" autocomplete="off" enterkeyhint="search">
      <div id="gs-image" class="gs-image">${imageSearchHtml()}</div>
      <div id="gs-results">${resultsHtml(q)}</div>
      <p class="muted small card-info">Sucht in Bereichen und Reitern, Messwerten, Laborwerten, Nährstoffen, Supplementen, Substanzen und Medikamenten, Übungen, Maschinen, Lebensmitteln, Einheiten, Notizen, Zielen und Terminen. Ein Treffer zeigt seine Angaben und führt mit „Eintragen“ direkt zum Feld. Ein Datum („17.11.“, „heute“, „gestern“) führt zu Ernährung, Schlaf, Körperwerten und Alltagsbewegung dieses Tages.</p>
    </section>
  </main>`;
}

/** Antworten aus den FAQ (1.103.0, wie PC 1.0.177): z. B. „Gym anlegen“ zeigt die Anleitung. */
export function faqHtml(list, openFirst = true) {
  const F = D.appFaq;
  return list
    .map(
      (it, i) =>
        `<details class="faq-item" ${openFirst && i === 0 ? "open" : ""}><summary><span class="faq-item__q">${esc(it.question)}</span><span class="tag">${esc(F.FAQ_DEVICE_LABELS[it.device])}</span></summary><p class="faq-item__a">${esc(it.answer)}</p></details>`,
    )
    .join("");
}

function resultsHtml(q) {
  if (!String(q).trim()) return "";
  const hits = G().searchAll(cache ?? [], q, today(), 20);
  const faq = String(q).trim().length >= 3 ? D.appFaq.searchFaq(q, undefined, 3).map((h) => h.item) : [];
  const answers = faq.length
    ? `<div class="gs-faq"><b class="small">Antwort aus den FAQ</b>${faqHtml(faq, !hits[0]?.info)}<button class="linkbtn small" data-act="faq-open" data-arg="${esc(String(q).trim())}">Alle passenden Antworten unter Settings → FAQ</button></div>`
    : "";
  if (!hits.length) return answers || `<p class="muted">Keine Treffer.</p>`;
  // Infokarte (1.201.0, wie PC 1.0.267): angetippter Treffer, sonst der erste mit Angaben
  const open = hits.find((h) => h.id === X.S.gsOpen && h.info) ?? (hits[0]?.info ? hits[0] : null);
  return `${answers}<ul class="plain-list gs-list">${hits
    .map((h) => {
      const go = h.kind === "day" ? `day|${h.id.slice(4)}` : h.href;
      const isOpen = open && h.id === open.id;
      const act = h.info ? `data-act="gs-info" data-arg="${esc(h.id)}" aria-expanded="${isOpen ? "true" : "false"}"` : `data-act="gs-go" data-arg="${esc(go)}"`;
      return `<li><button class="gs-hit${isOpen ? " is-open" : ""}" ${act}><span class="tag">${esc(G().HIT_KIND_LABELS[h.kind])}</span><span class="gs-hit__text"><strong>${esc(h.label)}</strong>${h.detail ? `<span class="muted small">${esc(h.detail)}</span>` : ""}</span></button>${isOpen ? infoHtml(h) : ""}</li>`;
    })
    .join("")}</ul>`;
}

/** Infokarte eines Treffers: Angaben (Name über dem Wert) und Direktlinks. */
function infoHtml(h) {
  const info = h.info;
  const rows = info.rows.length ? `<dl class="gs-info__rows">${info.rows.map((r) => `<div><dt>${esc(r.label)}</dt><dd>${esc(r.value)}</dd></div>`).join("")}</dl>` : "";
  const text = info.text ? `<p class="muted small gs-info__text">${esc(info.text)}</p>` : "";
  const actions = (h.actions ?? []).length
    ? `<div class="gs-info__actions">${h.actions.map((a, i) => `<button class="btn sm${i === 0 ? " primary" : ""}" data-act="gs-go" data-arg="${esc(a.href)}">${esc(a.label)}</button>`).join("")}</div>`
    : "";
  const mc = info.masterclass ? `<button class="linkbtn small" data-act="mc-search" data-arg="${esc(info.masterclass)}">Ultima Edition: Fragen und Antworten zu ${esc(info.masterclass)}</button>` : "";
  return `<div class="gs-info">${rows}${text}${actions}${mc}</div>`;
}

/** Eingabe in der Suche; true = behandelt. */
export function searchInput(el) {
  if (el.id === "faq-q") {
    X.S.faqQuery = el.value;
    const box = document.getElementById("faq-results");
    if (box) box.innerHTML = faqListHtml(el.value);
    return true;
  }
  if (el.id !== "gs-q") return false;
  X.S.gsQuery = el.value;
  X.S.gsOpen = null;
  const box = document.getElementById("gs-results");
  if (box) box.innerHTML = resultsHtml(el.value);
  return true;
}

/** CSS-sichere ID (für querySelector). */
const cssId = (v) => (typeof CSS !== "undefined" && CSS.escape ? CSS.escape(String(v)) : String(v).replace(/[^A-Za-z0-9_-]/g, "\\$&"));

/** Nach dem Zeichnen zum Feld springen: zugeklappte Abschnitte öffnen, Feld fokussieren. */
function focusLater(selector) {
  let tries = 0;
  const run = () => {
    const el = document.querySelector(selector);
    if (!el) {
      if ((tries += 1) < 6) setTimeout(run, 80);
      return;
    }
    for (let p = el.parentElement; p; p = p.parentElement) if (p.tagName === "DETAILS" && !p.open) p.open = true;
    el.scrollIntoView({ block: "center" });
    if (el.matches("input, select, textarea")) el.focus({ preventScroll: true });
  };
  setTimeout(run, 60);
}

function openSection(id) {
  const s = SECTIONS.find((x) => x.id === id);
  if (s?.view) X.go(s.view);
}

/** Felder der Schlaf-Erfassung am Handy (Name im Formular `lf-…`) */
const SLEEP_FIELD = {
  "sleep-bed": "bedTime",
  "sleep-wake": "wakeTime",
  "sleep-latency": "sleepLatencyMin",
  "sleep-awake": "awakeMin",
  "sleep-awakenings": "awakenings",
  "sleep-awakenings-long": "awakeningsLong",
  "sleep-quality": "quality",
  "sleep-efficiency": "efficiencyPct",
};
const nowClock = () => {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

/** Eingabefeld aus `D.entryFields` öffnen (1.212.0): Formular aufmachen, Cursor ins Feld. */
function openField(id) {
  const S = X.S;
  if (id === "steps" || id.startsWith("neat-")) {
    S.trainTab = "neat";
    S.trainNeatDate = null;
    X.go("training");
    return focusLater(`#${cssId(id === "steps" ? "neat-steps" : id)}`);
  }
  if (SLEEP_FIELD[id]) {
    logsActions["sleep-new"]();
    return focusLater(`#lf-${SLEEP_FIELD[id]}`);
  }
  if (id === "nap") {
    logsActions["nap-new"]();
    return focusLater("#lf-startTime");
  }
  if (id.startsWith("rec-")) {
    logsActions["rec-today"]();
    return focusLater(`#lf-${cssId(id.slice(4))}`);
  }
  if (id === "glucose") {
    S.healthTab = "glucose";
    X.go("health");
    return focusLater("#gl-mg");
  }
  if (id === "gut") {
    // Verdauung (1.270.0): Health → Mikrobiom mit neuem Eintrag
    S.healthTab = "microbiome";
    S.gutEdit = newGutDraft("digestion");
    X.go("health");
    return focusLater("#gf-time");
  }
  if (id === "allergy") {
    // Allergie (1.349.0, wie PC 1.0.411): Health → Allergien mit neuem Eintrag
    S.healthTab = "allergies";
    newAllergy();
    X.go("health");
    return focusLater("#al-trigger");
  }
  if (id === "grip") {
    S.bodyTab = "entry";
    bodyActions["body-day-open"]();
    return focusLater("#grip-right");
  }
  if (id === "note") {
    S.bodyTab = "lifestyle";
    X.go("body");
    bodyParityActions["bp-note-new"]();
    return focusLater("#bp-n-text");
  }
  if (id === "water") {
    S.diaryDate = today();
    X.go("diary");
    return focusLater("#water-card");
  }
  if (id === "caffeine") {
    S.diaryDate = today();
    S.diaryCf = { id: null, date: today(), drinkId: "espresso", amount: "30", time: nowClock(), errors: {} };
    X.go("diary");
    return focusLater("#dcf-drink");
  }
  if (id === "meal") {
    S.diaryDate = today();
    return X.go("diary");
  }
  return undefined;
}

/** Sprungziel ausführen (Ansichten und Zustand am Handy). */
export function goTarget(target) {
  const S = X.S;
  const [kind, a, b] = target.split("|");
  cache = null;
  if (kind === "sec") return openSection(a);
  if (kind === "tab") {
    if (a === "training") S.trainTab = b;
    else if (a === "body") S.bodyTab = b;
    else if (a === "health") S.healthTab = b;
    else if (a === "superhuman") S.superTab = b;
    else if (a === "nutrition") return X.go(b);
    return openSection(a);
  }
  if (kind === "field") return openField(a);
  if (kind === "metric") {
    // Wie „Werte erfassen“: alle Messgrößen von heute, Cursor im Feld dieses Werts
    S.bodyTab = "entry";
    bodyActions["body-day-open"]();
    return focusLater(`input[data-bd="value"][data-id="${cssId(a)}"]`);
  }
  if (kind === "lab-new") {
    healthActions["lab-new"]();
    const an = (S.catalog?.pc?.lab_analyte ?? []).find((x) => x.id === a) ?? H.analytesOf(S.catalog, S.health, today()).find((x) => x.id === a);
    const f = S.labEdit;
    if (f && an) {
      const r = D.lab.emptyResultDraft({ id: an.id, unit: an.unit ?? "", refLow: an.refLow ?? an.ref_low ?? null, refHigh: an.refHigh ?? an.ref_high ?? null });
      f.draft.results = [r];
      X.rerender();
      return focusLater(`#labr-${cssId(r.key)}-value`);
    }
    return undefined;
  }
  if (kind === "nut") {
    diaryActions["fast-open"]({ dataset: { arg: "", date: today() } });
    return focusLater(`#fe-${cssId(a)}`);
  }
  if (kind === "supp-in") {
    S.diaryDate = today();
    diaryActions["supp-new"]();
    const sup = buildDb().supplements.get(a);
    const st = S.suppEdit;
    if (st && sup && !st.draft.items.some((i) => i.supplementId === sup.id)) {
      st.draft.items.push({ id: null, supplementId: sup.id, amount: SP.fmtAmount(SP.startAmount(sup)) });
      X.rerender();
    }
    return undefined;
  }
  if (kind === "supp-db") {
    const sup = buildDb().supplements.get(a);
    S.suppDb = { ...(S.suppDb ?? {}), query: sup?.name ?? "", archived: false };
    return X.go("supp-db");
  }
  if (kind === "sub") {
    superActions["proto-new"]();
    const sub = substances(true).find((x) => x.id === a);
    const f = S.protoEdit;
    if (f && sub) {
      f.draft.substanceId = sub.id;
      if (!f.draft.route && sub.defaultRoute) f.draft.route = sub.defaultRoute;
      X.rerender();
    }
    return focusLater("#pf-amount");
  }
  if (kind === "mach") {
    S.trainTab = "exercises";
    S.trainMachine = a;
    X.go("training");
    window.scrollTo(0, 0);
    return undefined;
  }
  if (kind === "ex-db") {
    S.trainTab = "exercises";
    S.trainExQuery = buildDb().exercises.get(a)?.name ?? "";
    X.go("training");
    return focusLater("#exercises-title");
  }
  if (kind === "ex") {
    const db = buildDb();
    if (O.setLog(db).some((s) => s.exerciseId === a && !s.isWarmup)) {
      S.trainTab = "progress";
      S.trainProgEx = a;
      S.trainProgMetric = null;
    } else {
      S.trainTab = "exercises";
      S.trainExQuery = db.exercises.get(a)?.name ?? "";
    }
    return X.go("training");
  }
  if (kind === "food") {
    const foods = S.food?.local ? N.allFoods(S.catalog, S.food.local) : new Map();
    if (S.food) S.food.query = foods.get(a)?.name ?? "";
    return X.go("food");
  }
  if (kind === "lab") {
    S.healthTab = "trend";
    S.healthTrend = a;
    return X.go("health");
  }
  if (kind === "wo") return X.go("detail", a);
  if (kind === "note") {
    const n = (buildDb().pc.lifestyle_note ?? []).find((x) => x.id === a);
    S.bodyTab = "lifestyle";
    S.bpNote = n ? { id: n.id, date: n.date, category: n.category, text: n.text } : null;
    return X.go("body");
  }
  if (kind === "goal") {
    X.go("insights");
    requestAnimationFrame(() => document.querySelector('[data-card="goals"]')?.scrollIntoView({ block: "start" }));
    return;
  }
  if (kind === "appt") {
    S.healthTab = "appointments";
    return X.go("health");
  }
  if (kind === "day") {
    const [date, part] = a.includes(":") ? a.split(":") : [a, b];
    const t = today();
    const d = date > t ? t : date;
    if (part === "nutrition") {
      S.diaryDate = d;
      return X.go("diary");
    }
    if (part === "sleep") return X.go("sleep");
    if (part === "body") {
      S.bodyTab = "entry";
      return X.go("body");
    }
    if (part === "neat") {
      S.trainTab = "neat";
      S.trainNeatDate = d === t ? null : d;
      return X.go("training");
    }
  }
  return undefined;
}

export const searchActions = {
  "gs-open": () => {
    X.S.menuOpen = false;
    cache = null;
    X.go("search");
    // sofort im selben Tipp fokussieren – nur so öffnet iOS die Tastatur (1.207.0)
    document.getElementById("gs-q")?.focus();
    setTimeout(() => {
      const q = document.getElementById("gs-q");
      if (q && document.activeElement !== q) q.focus();
    }, 60);
  },
  "gs-go": (el) => goTarget(el.dataset.arg ?? ""),
  // Treffer antippen: Infokarte auf- bzw. zuklappen (1.201.0)
  "gs-info": (el) => {
    const id = el.dataset.arg ?? "";
    X.S.gsOpen = X.S.gsOpen === id ? "-" : id;
    const box = document.getElementById("gs-results");
    if (box) box.innerHTML = resultsHtml(X.S.gsQuery ?? "");
  },

  // Aus der Suche zu Settings → FAQ mit derselben Frage (1.103.0)
  "faq-open": (el) => {
    X.S.faqQuery = el.dataset.arg ?? "";
    // Gruppe „Hilfe und FAQ“ aufklappen (Settings-Gruppen seit 1.117.0)
    X.S.setGroupsOpen = [...new Set([...(X.S.setGroupsOpen ?? []), "weiteres"])];
    X.go("settings");
    setTimeout(() => document.getElementById("set-faq")?.scrollIntoView({ block: "start" }), 80);
  },
};

/** Settings → FAQ: Liste nach Bereichen bzw. Treffer zur Eingabe. */
export function faqListHtml(q) {
  const F = D.appFaq;
  if (String(q ?? "").trim()) {
    const hits = F.searchFaq(q, undefined, 25).map((h) => h.item);
    return hits.length
      ? `<p class="muted small">${hits.length} ${hits.length === 1 ? "Antwort" : "Antworten"}</p>${faqHtml(hits)}`
      : `<p class="muted small">Keine passende Antwort. Versuche ein anderes Wort – z. B. „Studio“ statt „Gym“ wird ebenfalls erkannt.</p>`;
  }
  return `<p class="muted small">${F.APP_FAQ.length} Fragen in ${F.FAQ_AREAS.length} Bereichen – antippen zum Aufklappen.</p>${F.FAQ_AREAS.map(
    (a) => `<h4 class="faq-area__title">${esc(a)}</h4>${faqHtml(F.APP_FAQ.filter((f) => f.area === a), false)}`,
  ).join("")}`;
}

/** Karte „FAQ“ in Settings (1.103.0). */
export function faqCardHtml() {
  const q = X.S.faqQuery ?? "";
  return `<section class="card" id="set-faq"><h3>FAQ – Fragen zur App</h3>
    <label class="sr-only" for="faq-q">FAQ durchsuchen</label>
    <input id="faq-q" type="search" placeholder="Frage oder Stichwort, z. B. Gym anlegen" value="${esc(q)}" autocomplete="off" enterkeyhint="search">
    <div id="faq-results" class="faq-list">${faqListHtml(q)}</div>
  </section>`;
}
