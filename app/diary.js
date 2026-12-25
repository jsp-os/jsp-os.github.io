// Jumyō Stark Prinzip Mobil – Nutrition wie am PC (1.5.0): Reiter „Tagebuch“ (Tagessumme gegen Ziele,
// Wasserhaushalt, Mahlzeiten, Supplements, Fasttracking, Mikronährstoffe – Anordnung wie am PC)
// und „Verlauf“ (Energie je Tag). Rechnung: pcdb.js (wie der Rust-Kern) und pcdomain.js (wie
// src/domain). Wasser kann am Handy bearbeitet werden und geht mit der Ernährung an den PC.
// Seit 1.75.0 aufgeteilt: Supplements und Fasttracking in diarysupp.js, Aktionen und Eingaben in diaryactions.js.
import { primeCardList, primeTabList, viewHasTab } from "./primemode.js";
import { pairCards } from "./cardpair.js";
import * as P from "./pcdb.js";
import * as C from "./core.js";
import * as PS from "./pcsettings.js";
import { arrangeCards } from "./layoutedit.js";
import * as D from "./pcdomain.js";
import * as N from "./nutrition.js";
import * as RC from "./recipes.js";
import * as SP from "./supplements.js";
import * as GL from "./goals.js";
import { phoneLogs } from "./logsdata.js";
import { CATALOG, GROUPS } from "./nutrientcatalog.js";
import { COLOR, compareHtml, dayGoalHtml, infoMark, macroBreakdownHtml } from "./pcview.js";
import * as FT from "./fastdata.js";
import * as QM from "./quickmeal.js";
import { contentsHtml } from "./mealcontents.js";
import * as GLD from "./glucosedata.js";
import { fastCard, supplementsCard } from "./diarysupp.js";
import { addonSlotHtml, caffeineSlotHtml } from "./diarycaffeine.js";
import { diaryCaffeineCardHtml } from "./icoach.js";
import { diaryAlcoholCardHtml } from "./alcoholview.js";
import * as AL from "./alcoholdata.js";
import { timelineHtml } from "./mealtimeline.js";
import { withCarbCycle } from "./carbcycle.js";
export { initTimelineDrag, timelineActions, timelineChange, timelineInput } from "./mealtimeline.js";
export { diaryCaffeineActions, diaryCaffeineChange, newCaffeineToday } from "./diarycaffeine.js";
export { viewFastEntry, viewSuppIntake } from "./diarysupp.js";
export { diaryActions, diaryChange, diaryInput } from "./diaryactions.js";

import { diaryExportHtml } from "./pdfparity.js";
import { extrasCard, veg800CardHtml } from "./diaryextras.js";
import { macroDetailsHtml } from "./diarymacros.js";
import * as BL from "./bls.js";
import { fitList, fitRestHtml } from "./connections.js";
import { ensureBls } from "./blsui.js";
import * as TR from "./trainingdata.js";
export let X = null; // { S, esc, header, toast, store, uuid, rerender, go, confirmTwice, buildReturnTables }

export function initDiary(ctx) {
  X = ctx;
}

export const esc = (v) => X.esc(v);

export const pad = (n) => String(n).padStart(2, "0");

/** „Heute“ mit dem Tageswechsel wie am PC (1.48.0). */
export const today = () => C.appDay();

/**
 * Nach Supplement bzw. Koffein aus dem Tagesverlauf (1.123.0, wie PC 1.0.199): Tagesverlauf auf die
 * aktuelle Uhrzeit (sonst den Griff) zentrieren – nur, wenn der Eintrag von dort kam.
 */
export function backToNowIfFromTimeline() {
  if (!X.S.fromTimeline) return;
  X.S.fromTimeline = false;
  setTimeout(() => (document.querySelector(".mtl-now") ?? document.querySelector(".mtl-handle"))?.scrollIntoView({ block: "center", behavior: "smooth" }), 120);
}

export const nowTime = () => {
  const d = new Date();
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export const WEEKDAYS = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];

// ------------------------------------------------------------------ Daten (PC + Handy)

/**
 * Zusammengeführte Daten für die Ansichten wie am PC: Export vom PC plus alles, was am Handy
 * erfasst und noch nicht wieder vom PC geladen wurde (Mahlzeiten, Lebensmittel, Wasser,
 * Körperwerte, Trainings).
 */
export function buildDb() {
  const S = X.S;
  const food = S.food?.local;
  const water = P.phoneWater(S.water);
  // Einstellungen und Profil, am Handy geändert (1.48.0)
  const pcs = PS.phoneSettings(S.pcsettings);
  let workouts = {};
  try {
    workouts = X.buildReturnTables();
  } catch {
    workouts = {};
  }
  const db = P.makeDb(S.catalog, {
    foods: food ? Object.values(food.foods).map((f) => [f.row.id, f.row]) : [],
    meals: food ? Object.values(food.meals) : [],
    deletedMeals: food ? N.deletedMealIds(food) : [],
    water: water.water,
    settings: { ...water.settings, ...pcs.settings },
    deletedSettings: pcs.deletedSettings,
    profile: pcs.profile,
    body: Object.values(S.body?.local.entries ?? {}).map((e) => e.row),
    deletedBody: Object.keys(S.body?.local.deleted ?? {}),
    deletedWorkouts: S.train ? TR.deletedWorkoutIds(S.train) : [],
    workouts,
    exercises: S.localExercises ?? [],
    logs: phoneLogs(S.logs),
    supp: SP.phoneSupp(S.supp),
    goals: GL.phoneGoals(S.goals),
    fast: FT.phoneFast(S.fast),
    // Vorlagen & Rezepte am Handy bearbeitet (1.147.0)
    recipes: food ? RC.phoneRecipes(food) : null,
    // Koffein vom Handy, damit seine ml im Wasserhaushalt zählen (1.219.0)
    caffeine: {
      rows: Object.values(S.caffeine?.rows ?? {}).map((e) => e.row),
      deleted: Object.keys(S.caffeine?.deleted ?? {}),
    },
    // Alkohol vom Handy (1.266.0): kcal in der Tagessumme
    alcohol: {
      rows: Object.values(S.alcohol?.rows ?? {}).map((e) => e.row),
      deleted: Object.keys(S.alcohol?.deleted ?? {}),
    },
  });
  // Mahlzeitenliste wie am PC (Settings → Mahlzeiten: meal_name.*, meal_hidden, meal_extra)
  D.setMealList(N.setMealConfig(db.settings));
  // Tageswechsel wie am PC (ui.day_start, 1.48.0)
  C.setDayStart(db.settings.get("ui.day_start") ?? null);
  C.setDayStartHistory(db.settings.get("ui.day_start_history") ?? null);
  return db;
}

/** Geplante Mahlzeiten eines Tages für die Tagessumme (nach Uhrzeit ab Tageswechsel, 1.102.0). */
function plannedMealsForSum(date) {
  const S = X.S;
  if (!S.food?.local || !S.catalog) return [];
  const start = C.dayStartMinutesOn(date);
  const ax = (t) => {
    const m = /^(\d{2}):(\d{2})$/.exec(t ?? "");
    const v = m ? Number(m[1]) * 60 + Number(m[2]) : 0;
    return v < start ? v + 1440 : v;
  };
  try {
    return N.plannedOn(S.catalog, S.food.local, date).sort((a, b) => ax(a.time) - ax(b.time));
  } catch {
    return [];
  }
}

/** Nährstoffkatalog wie `fasttrack::catalog` (eingebaute Felder, eigene Felder je Gruppe am Ende). */
export function nutrientCatalog(db) {
  const stored = db.nutrientFields ?? [];
  const nutrients = [];
  for (const g of GROUPS) {
    for (const d of CATALOG.filter((x) => x.group === g.key)) {
      const over = g.key !== "macros" ? stored.find((s) => s.builtin && s.key === d.key) : null;
      nutrients.push({ key: d.key, label: over?.label ?? d.label, unit: over?.unit ?? d.unit, group: d.group, sub: d.sub, custom: false });
    }
    for (const s of stored.filter((x) => !x.builtin && x.group_key === g.key)) {
      const clash = CATALOG.some((d) => d.label.toLowerCase() === String(s.label).toLowerCase());
      nutrients.push({ key: s.key, label: clash ? `${s.label} (eigenes Feld)` : s.label, unit: s.unit, group: s.group_key, sub: "", custom: true });
    }
  }
  return { groups: GROUPS, nutrients };
}

// ------------------------------------------------------------------ Kopf mit Reitern

/**
 * Reiter wie am PC (`NutritionPage.tsx`, 1.147.0): fünf Gruppen, „Gerichte & Planen“ und
 * „Datenbanken“ mit Unterreitern. Jeder Unterreiter ist eine Ansicht (data-go).
 */
export const GROUPS_N = [
  ["diary", "Tagebuch", [["diary", "Tagebuch"]]],
  ["scanner", "Scanner & Tracken", [["food", "Scanner & Tracken"]]],
  ["recipes", "Gerichte & Planen", [["recipes", "Vorlagen & Rezepte"], ["meal-plan", "Planen"]]],
  // Aus dem Tagebuch in die Auswertung (1.338.0, wie PC 1.0.400)
  ["totals", "Tagessumme", [["food-totals", "Tagessumme"]]],
  ["fiber", "Ballaststoffe", [["food-fiber", "Ballaststoffe"]]],
  ["micros", "Mikronährstoffe", [["food-micros", "Mikronährstoffe"]]],
  // Auswertung Wasserhaushalt (1.332.0, wie PC 1.0.394), seit 1.380.1 vor dem Verlauf
  ["water", "Wasserhaushalt", [["water-review", "Wasserhaushalt"]]],
  ["history", "Verlauf", [["food-history", "Verlauf"]]],
  [
    "databases",
    "Datenbanken",
    [
      ["food-db", "Lebensmitteldatenbank"],
      ["bls-db", "BLS-Datenbank"],
      ["off-db", "Open Food Facts"],
      ["supp-db", "Supplementdatenbank"],
    ],
  ],
];

/** Reiter-Kennung am PC je Gruppe (für Erfassen | Auswerten, `domain/pageView.ts`) */
const PC_TAB_OF_GROUP = { diary: "diary", scanner: "scanner", recipes: "recipes", totals: "totals", fiber: "fiber", micros: "micros", history: "history", water: "water", databases: "foods" };

/** Auswerten → Nutrition (1.338.0): Ansicht → Karte des Tagebuchs */
export const REVIEW_VIEWS = { "food-totals": ["totals"], "food-fiber": ["extras", "veg800"], "food-micros": ["micro"] };
const REVIEW_CARD_IDS = new Set(Object.values(REVIEW_VIEWS).flat());

/** Bisherige Liste (Ansicht → Name) für Verweise. */
export const TABS = GROUPS_N.flatMap(([, , subs]) => subs);

/** Ansichten, die zu einem Unterreiter gehören (Bearbeiten-Formulare). */
const VIEW_OF = { "recipe-edit": "recipes", "supp-db-edit": "supp-db", "stack-edit": "supp-db" };

// Orange Punkte je Reiter (wie Training): app.js meldet die Quelle an – so bleibt diary.js ohne
// Abhängigkeit von der Oberfläche (Tests mit node)
let tabMarks = () => new Set();
export function setNutritionMarks(fn) {
  tabMarks = fn;
}
const dotHtml = () => `<i class="tab__dot" aria-label="offen" title="Offen – Tippen springt zum nächsten offenen Eintrag"></i>`;

export function nutritionTabs(active) {
  const view = VIEW_OF[active] ?? active;
  const group = GROUPS_N.find(([, , subs]) => subs.some(([v]) => v === view)) ?? GROUPS_N[0];
  let marks = new Set();
  try {
    marks = tabMarks() ?? new Set();
  } catch {
    marks = new Set();
  }
  const marked = (subs) => subs.some(([v]) => marks.has(v));
  const subs = group[2];
  // Erfassen | Auswerten (1.323.0, wie PC 1.0.385): „Verlauf“ unter Auswerten, der Rest unter Erfassen
  const inView = GROUPS_N.filter(([g]) => viewHasTab("nutrition", PC_TAB_OF_GROUP[g] ?? g));
  return `<nav class="tabs" aria-label="Nutrition">${primeTabList("nutrition", inView, group[0]).map(
    ([g, l, list]) =>
      `<button class="tab ${g === group[0] ? "active" : ""}" data-go="${list[0][0]}" ${g === group[0] ? 'aria-current="page"' : ""}>${l}${marked(list) ? dotHtml() : ""}</button>`,
  ).join("")}</nav>${
    subs.length > 1
      ? `<div class="subtabs-row"><div class="segmented subtabs" role="radiogroup" aria-label="${group[1]}">${subs
          .map(([v, l]) => `<button type="button" role="radio" aria-checked="${v === view}" class="${v === view ? "is-active" : ""}" data-go="${v}">${l}${marks.has(v) ? dotHtml() : ""}</button>`)
          .join("")}</div></div>`
      : ""
  }`;
}

export function dayNav(date, act) {
  const wd = WEEKDAYS[new Date(`${date}T12:00:00`).getDay()];
  return `<section class="card day-nav">
    <button class="btn sm" data-act="${act}" data-arg="-1" aria-label="Vortag">‹</button>
    <label class="day-nav__date"><span class="muted small">${date === today() ? "Heute" : `${wd} ${D.formatDate(date)}`}</span>
      <input type="date" data-diary="date" value="${esc(date)}" max="${today()}" aria-label="Tag"></label>
    <button class="btn sm" data-act="${act}" data-arg="1" aria-label="Folgetag" ${date >= today() ? "disabled" : ""}>›</button>
  </section>`;
}

// ------------------------------------------------------------------ Tagebuch

export const OPTIONALS = ["fiberG", "sugarG", "saturatedFatG", "saltG"];

export const withFast = (t, value) => (value === undefined ? t : { ...t, value: (t.value ?? 0) + value });

/** Auswerten → Nutrition → Tagessumme / Ballaststoffe / Mikronährstoffe (1.338.0, wie PC 1.0.400) */
export const viewFoodTotals = () => viewDiary("food-totals");
export const viewFoodFiber = () => viewDiary("food-fiber");
export const viewFoodMicros = () => viewDiary("food-micros");

export function viewDiary(review = null) {
  const S = X.S;
  const tabView = review ?? "diary";
  if (!S.catalog?.pc) {
    return `${X.header("Nutrition")}<main class="wrap">${nutritionTabs(tabView)}
      <section class="card"><p class="warn">Für das Tagebuch wie am PC fehlen noch Daten: Bitte am PC einen neuen Export erstellen und hier unter Import/Export „Neue Exportdatei laden“.</p></section></main>`;
  }
  if (!S.diaryDate) S.diaryDate = today();
  const date = S.diaryDate;
  const db = buildDb();
  const day = P.mealDay(db, date);
  const meals = day.meals;
  const slots = D.daySlots(day);
  const fast = P.fastDay(db, date);
  const intakes = P.intakesOn(db, date);
  const energy = P.energyFor(db, date);
  const catalog = nutrientCatalog(db);
  const profile = db.profile;

  const supps = D.addNutrientValues(intakes.map((i) => i.nutrients));
  const suppMacros = D.macrosOf(supps);
  const mealValues = D.addNutrientValues(meals.map((m) => m.values ?? {}));
  const hasMealValues = Object.keys(mealValues).length > 0;
  // Stoffe aus Lebensmitteln des BLS (1.119.0, wie PC 1.0.195): nur wenn der BLS auf dem Handy liegt
  const fromFoods = blsFoodMicro(db, meals);
  const micro = D.microValues(catalog, [fromFoods.values, supps, fast?.values ?? {}, mealValues]);
  const microGroups = D.groupedValues(catalog, { values: micro });
  const refGroup = D.referenceGroup(
    profile ? { sex: profile.sex, birthDate: profile.birth_date, birthYear: profile.birth_year, lifePhase: profile.life_phase } : null,
    date,
  );
  const hasSuppMacros = Object.values(suppMacros).some((v) => v > 0);
  // Seit 1.266.0 (wie PC 1.0.329) zählen auch die kcal der eingetragenen Getränke (7 kcal je g Alkohol)
  const alcoholKcal = AL.alcoholOn(S.catalog, S.alcohol, date).reduce((sum, a) => sum + a.grams * D.alcohol.KCAL_PER_GRAM, 0);
  const totals = D.sumNutrients([...meals, D.fastNutrients(fast), suppMacros, { energyKcal: alcoholKcal, proteinG: 0, carbsG: 0, fatG: 0 }]);
  // Geplante Mahlzeiten hellgrau hinter der Tagessumme, nach Uhrzeit (1.102.0)
  const plannedForSum = plannedMealsForSum(date);
  const weightKg = energy.step.weightKg;
  // Carb-Cycling (1.119.0, wie PC 1.0.195): KH-Ziel nach Trainings- bzw. Ruhetag
  const rawGoal = withCarbCycle(P.goalFor(db, date), db, X.S.catalog, date, energy.trainings?.length ?? 0);
  const goal = rawGoal ? D.withProteinFromWeight(rawGoal, weightKg) : null;
  const proteinNote = D.describeProteinPerKg(goal?.proteinGPerKg, weightKg);
  const dayMacros = goal ? D.dayMacroGoals(goal, D.dailyNeed(goal, energy.step.kcal, energy), energy) : null;
  const goalBased =
    goal !== null &&
    (goal.energyMode === "dynamic" || goal.proteinGPerKg !== null || [goal.energyKcal, goal.proteinG, goal.carbsG, goal.fatG].some((v) => v !== null));
  const energyWithoutGoal = goal !== null && (goal.energyMode === "dynamic" ? energy.totalKcal === null : goal.energyKcal === null);
  const allItems = meals.flatMap((m) => m.items);
  // Salz seit 1.255.0 auch aus direkt eingetragenen Werten (wie PC 1.0.317)
  const optional = (key) =>
    withFast(withFast(withFast(D.sumOptional(allItems, key), fast?.values[D.OPTIONAL_KEYS[key]]), D.optionalOf(supps, key)), mealValues[D.OPTIONAL_KEYS[key]]);

  // ---------------- Karten
  const macroOpen = Boolean(S.macroOpen);
  // „Weitere Nährwerte“ rechts neben „Details“ (1.166.0, wie PC 1.0.231)
  const moreOpen = Boolean(S.sumMoreOpen);
  const hasMore = allItems.length > 0 || Boolean(fast) || hasSuppMacros || hasMealValues;
  const moreToggle = hasMore
    ? `<button type="button" class="sum-card__more" data-act="sum-more-toggle" aria-expanded="${moreOpen}"><span class="sum-card__more-icon" aria-hidden="true">▸</span> Weitere Nährwerte</button>`
    : "";
  const macro = totals.energyKcal + totals.fatG + totals.proteinG + totals.carbsG > 0 ? macroInputFor(db, date, slots, supps, fast, mealValues, totals, weightKg) : null;
  const totalsCard = `<section class="card card--nutrition${macroOpen ? " extras-card--open" : ""}"><div class="card__head"><h3>Tagessumme</h3>
      <span class="card__meta">${goal ? `Ziele gültig ab ${esc(D.formatDate(goal.validFrom))}` : `<button class="linkbtn" data-act="goals-open">Tagesziele festlegen</button>`}</span></div>
    ${
      goalBased && goal
        ? `${dayGoalHtml({ totals, goal, stepKcal: energy.step.kcal, expenditure: energy, planned: plannedForSum })}
          ${proteinNote ? `<p class="muted small">${esc(proteinNote)}</p>` : ""}
          ${
            energyWithoutGoal || dayMacros?.proteinG == null || dayMacros.carbsG === null || dayMacros.fatG === null
              ? `<dl class="compare-list">${energyWithoutGoal ? compareHtml("Energie", totals.energyKcal, null, "kcal") : ""}${
                  dayMacros?.proteinG == null ? compareHtml("Protein", totals.proteinG, null, "g") : ""
                }${dayMacros?.carbsG == null ? compareHtml("Kohlenhydrate", totals.carbsG, null, "g") : ""}${dayMacros?.fatG == null ? compareHtml("Fett", totals.fatG, null, "g") : ""}</dl>`
              : ""
          }`
        : `<dl class="compare-list">${compareHtml("Energie", totals.energyKcal, null, "kcal")}${compareHtml("Protein", totals.proteinG, null, "g")}${compareHtml("Kohlenhydrate", totals.carbsG, null, "g")}${compareHtml("Fett", totals.fatG, null, "g")}</dl>
          ${totals.energyKcal > 0 ? macroBreakdownHtml(totals, "shares") : ""}
          ${plannedForSum.length ? `<p class="muted small">Geplant: ${esc(D.formatKcal(plannedForSum.reduce((x, p) => x + p.energyKcal, 0)))} (${plannedForSum.length === 1 ? "1 Mahlzeit" : `${plannedForSum.length} Mahlzeiten`}, zählt erst nach „Gegessen“)</p>` : ""}
          <p class="card__note">Mit Tageszielen für Energie und Makronährstoffe (Settings → Tagesziele) zeigt die Tagessumme, wie viel noch offen ist (Defizit) oder darüber liegt (Überschuss).</p>`
    }
    ${macro ? macroDetailsHtml(macro.input, macro.days, date, macroOpen, moreToggle) : moreToggle ? `<div class="sum-card__toggles">${moreToggle}</div>` : ""}
    ${
      hasMore && moreOpen
        ? `<div class="optional-nutrients"><dl>${OPTIONALS.map(
            (k) => `<div><dt>${esc(D.OPTIONAL_LABELS[k])}${infoMark(D.OPTIONAL_INFO?.[k])}</dt><dd>${esc(D.describeOptional(optional(k)))}</dd></div>`,
          ).join("")}</dl><p class="card__note">Fehlende Angaben werden nicht als 0 g gezählt.</p></div>`
        : ""
    }
    ${fitRestHtml(slots, fitList(db, date, slots, dayMacros, totals))}
    <p class="card__note">Summen aus ungerundeten Werten; angezeigt auf ganze kcal und 0,1 g gerundet.${fast || hasMealValues ? " Enthält die Fasttracking-Werte dieses Tages." : ""}${hasSuppMacros ? " Enthält Energie und Makronährstoffe aus Supplements." : ""}</p>
  </section>`;

  const cards = [
    { id: "totals", node: totalsCard },
    { id: "water", node: waterCard(db, date, goal, foodWaterOf(db, allItems, (mealValues.water ?? 0) + (fast?.values.water ?? 0), D.addonItemIds(P.waterDay(db, date)))) },
    // Im Reiter „Ballaststoffe“ anfangs mit Details
    { id: "extras", node: extrasCard(db, date, review === "food-fiber" ? S.extrasOpen !== false : Boolean(S.extrasOpen)) },
    // Obst & Gemüse (1.340.0, wie PC 1.0.402) unter Auswerten → Ballaststoffe
    { id: "veg800", node: review === "food-fiber" ? veg800CardHtml(db, date) : "" },
    { id: "micro", node: microCard(catalog, microGroups, micro, refGroup, fast || hasMealValues, fromFoods, db) },
    { id: "fasttrack", empty: !fast, node: fast ? fastCard(catalog, fast, date) : "" },
    { id: "meals", node: mealsCard(slots, fast, date, db) },
    // Koffein im Körper unter den Mahlzeiten (1.256.0, wie PC 1.0.319)
    { id: "caffeine", node: diaryCaffeineCardHtml(date, date === today() ? D.caffeine.minuteOfDay(date, new Date()) : null) },
    // Alkohol (1.266.0, wie PC 1.0.329); mit „Ich lebe alkoholfrei“ ausgeblendet
    { id: "alcohol", node: diaryAlcoholCardHtml(date, date === today() ? D.caffeine.minuteOfDay(date, new Date()) : null) },
    { id: "supplements", node: supplementsCard(intakes, suppMacros, hasSuppMacros) },
  ];
  if (review) {
    const shown = REVIEW_VIEWS[review].map((id) => cards.find((c) => c.id === id)?.node ?? "").join("");
    return `${X.header("Nutrition")}<main class="wrap diary diary-review">
    ${nutritionTabs(review)}
    ${dayNav(date, "diary-shift")}
    ${shown}
    <div class="row-actions"><button type="button" class="btn" data-go="diary">Im Tagebuch erfassen</button></div>
  </main>`;
  }

  // Prime (1.219.0, wie PC 1.0.285): Tagebuch ohne Mikronährstoffe, auch im Anpassen-Fenster.
  // Tagessumme, Ballaststoffe und Mikronährstoffe stehen unter Auswerten (1.338.0)
  // 1.354.0: Mahlzeiten direkt über dem Wasserhaushalt (am PC daneben, 1.0.416)
  const ordered = pairCards(
    arrangeCards(db, "ui.diary_layout", primeCardList("diary", cards).filter((c) => !REVIEW_CARD_IDS.has(c.id))).filter((c) => c.node),
    "meals",
    "water",
  );

  return `${X.header("Nutrition")}<main class="wrap diary">
    ${nutritionTabs("diary")}
    ${dayNav(date, "diary-shift")}
    <div class="row-actions diary-review-link"><button type="button" class="btn sm" data-go="food-totals">Σ Tageswerte</button></div>
    ${ordered.map((c) => c.node).join("")}
    ${diaryExportHtml(date)}
    <p class="muted small">Stand vom PC: Export vom ${esc(S.catalog.exportedAt ? D.formatDate(S.catalog.exportedAt.slice(0, 10)) : "–")}. Am Handy Erfasstes ist schon eingerechnet; Anordnung der Karten wie am PC (Tagebuch anpassen).</p>
  </main>`;
}

// ---------------- Wasserhaushalt (WaterCard.tsx)

export function glassSvg(g) {
  const cup = "M4 6 L36 6 L32.5 44 Q32.2 46 30 46 L10 46 Q7.8 46 7.5 44 Z";
  const id = `wc${g.index}`;
  return `<svg viewBox="0 0 40 50" class="water-glass__svg" aria-hidden="true" focusable="false">
    <defs><clipPath id="${id}"><path d="${cup}"/></clipPath></defs>
    <path d="${cup}" class="water-glass__body"/>
    ${g.filled ? `<g clip-path="url(#${id})"><rect x="0" y="15" width="40" height="35" class="water-glass__water"/><ellipse cx="20" cy="15" rx="15.2" ry="2.2" class="water-glass__surface"/></g>` : ""}
    <ellipse cx="20" cy="6" rx="16" ry="2.6" class="water-glass__rim"/>
    ${g.next ? `<path d="M20 21 V33 M14 27 H26" class="water-glass__plus" stroke-linecap="round"/>` : ""}
  </svg>`;
}

export function glassLabel(g, filledCount) {
  const amount = D.formatLiters(g.amountMl);
  if (g.filled) {
    const at = g.time ? ` um ${g.time} Uhr` : "";
    return g.index === filledCount - 1
      ? `Glas ${g.index + 1} (${amount}${at}) getrunken – tippen zum Entfernen`
      : `Glas ${g.index + 1} (${amount}${at}) getrunken – tippen entfernt dieses und alle späteren`;
  }
  const add = g.index - filledCount + 1;
  return add === 1 ? `Ein Glas (${amount}) als getrunken eintragen` : `${add} Gläser (je ${amount}) als getrunken eintragen`;
}

export function waterCard(db, date, goal, food = null) {
  const day = P.waterDay(db, date);
  // Schweiß aus Sauna/Wärme (Recovery → Anwendungen, 1.293.0 wie PC 1.0.352) kommt zum Trinkziel dazu
  const RSx = D.recoverySessions;
  const sweatMl = RSx.sweatOnDay((db.sessions ?? []).filter((r) => r.date === date).map((r) => RSx.sessionFromRow(r)), date).ml;
  const baseGoalL = goal?.waterL ?? null;
  const goalL = baseGoalL !== null ? baseGoalL + sweatMl / 1000 : null;
  const glasses = D.waterGlasses(day, goalL);
  // Wasser aus Lebensmitteln (1.164.0, wie PC 1.0.229): getrennt; zählt nur mit Schalter (je Gerät, Standard aus)
  const foodInGoal = X.S.prefs?.waterFoodInGoal === true;
  const forGoalMl = D.waterForGoal(day.totalMl, food, foodInGoal);
  const hasFood = food !== null && (food.ml > 0 || food.missing.length > 0);
  const percent = D.waterPercent(forGoalMl, goalL);
  const target = D.goalGlasses(goalL, day.glassMl);
  const unsent = P.unsentWater(X.S.water);
  // Koffein-Getränke, Wasser aus Lebensmitteln und Hinweise hinter „Details“ (1.166.0, wie PC 1.0.231)
  const detailsOpen = Boolean(X.S.waterDetailsOpen);
  const detailsHtml = `
    ${day.drinks.length ? `<p class="muted small">Aus der Koffein-Erfassung: ${esc(day.drinks.map(D.drinkText).join(", "))}</p>` : ""}
    ${
      hasFood
        ? `<div class="water-card__food"><p class="small">Aus Lebensmitteln: <strong>${esc(D.formatLiters(food.ml))}</strong> · Getränke ${esc(D.formatLiters(day.totalMl))} + Lebensmittel ${esc(D.formatLiters(food.ml))} = <strong>${esc(D.formatLiters(day.totalMl + food.ml))}</strong>${foodInGoal && goalL !== null ? " (zählt zum Trinkziel)" : ""}</p>
          ${food.missing.length ? `<p class="muted small">Geschätzt aus den Nährwerten: ${esc(food.missing.slice(0, 4).join(", "))}${food.missing.length > 4 ? ` und ${food.missing.length - 4} weitere` : ""}</p>` : ""}
          <label class="check-row"><input type="checkbox" data-act="water-food-goal" ${foodInGoal ? "checked" : ""}> Wasser aus Lebensmitteln zum Trinkziel zählen</label>
          <p class="muted small card__note">Die DGE-Empfehlung von etwa 1,5 l gilt für Getränke; rund 0,9 l kommen zusätzlich über das Essen. Deshalb ist der Schalter anfangs aus (gilt für dieses Handy).</p></div>`
        : ""
    }
    <p class="card__note card__note--keep">Tippen auf ein leeres Glas trägt es als getrunken ein, Tippen auf ein volles Glas nimmt es wieder heraus. Getränke unter Nutrition (Milch, Haferdrink, Saft …) zählen mit ihrem Wasser zum Trinkziel; ob ein Lebensmittel als Getränk zählt, stellst du beim Lebensmittel ein.</p>
`;
  return `<section class="card card--nutrition water-card" id="water-card"><div class="card__head"><h3>Wasserhaushalt</h3>
      <span class="card__meta">${goalL !== null ? `Ziel ${esc(D.formatLiters(goalL * 1000))}${sweatMl > 0 && baseGoalL !== null ? ` (${esc(D.formatLiters(baseGoalL * 1000))} + ${esc(D.formatLiters(sweatMl))} Sauna)` : ""}` : `<button class="linkbtn" data-act="goals-open">Trinkziel festlegen</button>`}</span></div>
    <div class="water-card__summary">
      <p class="water-card__amount"><strong>${esc(D.formatLiters(forGoalMl))}</strong>${goalL !== null ? `<span class="of">von ${esc(D.formatLiters(goalL * 1000))}</span>` : ""}
        <span class="muted small">${esc(D.waterSummary(day))}${target !== null ? ` · Ziel ≈ ${target} ${target === 1 ? "Glas" : "Gläser"} à ${esc(D.formatLiters(day.glassMl))}` : ""}</span></p>
      <label class="field water-card__size"><span>Menge je Glas</span>
        <select data-diary="glass">${D.GLASS_SIZES_ML.map((ml) => `<option value="${ml}" ${ml === day.glassMl ? "selected" : ""}>${esc(D.formatLiters(ml))}</option>`).join("")}</select></label>
    </div>
    ${percent !== null ? `<div class="water-card__bar" role="progressbar" aria-label="Trinkziel" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent}"><span style="width:${percent}%"></span></div>` : ""}
    ${(day.foodDrinks ?? []).length ? `<p class="muted small water-card__food-drinks">Aus Nutrition: ${esc(day.foodDrinks.map(D.foodDrinkLine).join(", "))}</p>` : ""}
    <ul class="water-glasses" aria-label="Gläser des Tages">${glasses
      .map(
        (g) => `<li><button type="button" class="water-glass ${g.filled ? "is-filled" : ""} ${g.next ? "is-next" : ""}" data-act="water-glass" data-arg="${g.index}"
          aria-pressed="${g.filled}" aria-label="${esc(glassLabel(g, day.glasses.length))}">${glassSvg(g)}<span class="water-glass__amount">${esc(D.formatLiters(g.amountMl))}</span></button></li>`,
      )
      .join("")}</ul>
    <button type="button" class="btn sm ghost extras-card__toggle water-card__toggle" data-act="water-details-toggle" aria-expanded="${detailsOpen}">Details <span class="extras-card__chev" aria-hidden="true">▾</span></button>
    ${detailsOpen ? `<div class="water-card__details">${detailsHtml}</div>` : ""}
    ${unsent ? `<p class="muted small">${unsent} ${unsent === 1 ? "Änderung geht" : "Änderungen gehen"} mit „Alles senden“ an den PC.</p>` : ""}
  </section>`;
}

// ---------------- Mahlzeiten

/** Schlüssel einer Mahlzeit für Auswahl und Aktionen: gespeicherte Mahlzeit oder leerer Platz. */
export const pickKey = (slot) => slot.meal?.id ?? `slot-${slot.ref.mealType}`;

/**
 * Leiste unter den Lebensmitteln (1.19.0): „Eintragen zu Datum“ (ganze Mahlzeit oder Auswahl),
 * bei Auswahl zusätzlich „Als Gericht speichern“ und „In andere Mahlzeit kopieren“.
 */
export function pickBarHtml(pk, count, act) {
  if (act) return actFormHtml(act, count);
  return `<div class="meal-pick-bar">
    ${count ? `<span class="muted small"><b>${count}</b> ausgewählt</span>` : ""}
    ${count ? `<button class="linkbtn" data-act="meal-act-open" data-arg="${esc(pk)}|dish">Als Gericht speichern</button>` : ""}
    ${count ? `<button class="linkbtn" data-act="meal-act-open" data-arg="${esc(pk)}|copy">In andere Mahlzeit kopieren</button>` : ""}
    <button class="linkbtn" data-act="meal-act-open" data-arg="${esc(pk)}|date">Eintragen zu Datum</button>
    ${count ? `<button class="linkbtn muted" data-act="meal-pick-clear" data-arg="${esc(pk)}">Auswahl aufheben</button>` : ""}
  </div>`;
}

export function actFormHtml(a, count) {
  const what = a.ids ? `${a.ids.length} ${a.ids.length === 1 ? "Lebensmittel" : "Lebensmittel"}` : "alle Lebensmittel";
  const title = a.kind === "dish" ? `Gericht aus ${what}` : a.kind === "copy" ? `${what} kopieren` : `Mahlzeit eintragen zu Datum (${what})`;
  return `<div class="meal-act" role="group" aria-label="${esc(title)}">
    <p class="small"><b>${esc(title)}</b></p>
    ${
      a.kind === "dish"
        ? `<div class="field"><label for="meal-act-name">Name des Gerichts</label><input id="meal-act-name" type="text" data-diary="act-name" value="${esc(a.name)}" maxlength="80" placeholder="z. B. Skyr-Bowl" autocomplete="off"></div>
           <p class="muted small card__note">Wird als Vorlage gespeichert (Mengen wie eingetragen) und geht mit „Alles senden“ an den PC – dort unter „Aus Vorlage einfügen“.</p>`
        : `<div class="meal-act__row"><div class="field"><label for="meal-act-date">Tag</label><input id="meal-act-date" type="date" data-diary="act-date" value="${esc(a.date)}"></div>
           <div class="field"><label for="meal-act-meal">Mahlzeit</label><select id="meal-act-meal" data-diary="act-meal">${N.MEAL_TYPES.map(
             (t) => `<option value="${t.value}" ${t.value === a.mealType ? "selected" : ""}>${esc(D.mealTypeLabel(t.value))}</option>`,
           ).join("")}</select></div></div>`
    }
    ${a.error ? `<p class="field-error">${esc(a.error)}</p>` : ""}
    <div class="row-actions"><button class="btn sm primary" data-act="meal-act-save">${a.kind === "dish" ? "Gericht speichern" : "Eintragen"}</button>
      <button class="btn sm" data-act="meal-act-cancel">Abbrechen</button></div>
  </div>`;
}

/** Lebensmittel der Mahlzeit `pk` am Tag des Tagebuchs (nur die ausgewählten, falls `ids`). */
export function itemsOf(pk, ids) {
  const db = buildDb();
  const slot = D.daySlots(P.mealDay(db, X.S.diaryDate ?? today())).find((s) => pickKey(s) === pk);
  const items = slot?.meal?.items ?? [];
  return { slot, items: ids ? items.filter((i) => ids.includes(i.id)) : items };
}

/**
 * Schnell eintragen an einer Mahlzeit (1.55.0): „Wie gestern“ / „Wie letzten <Wochentag>“ (nur
 * solange die Mahlzeit leer ist) und Vorschläge – je ein Tipp trägt ein, danach „Rückgängig“.
 */
export function quickSlotHtml(quick, key, filled, current) {
  const { history, foods, date } = quick;
  const repeat = filled ? [] : QM.Q.repeatChoices(history, date, key).map((c) => ({ ...c, items: QM.onlyKnown(c.items, foods) })).filter((c) => c.items.length);
  const have = new Set(current.map((i) => i.foodId));
  const sugg = QM.Q.mealSuggestions(history, key, date, { limit: 5 })
    .map((x, i) => ({ ...x, i, items: QM.onlyKnown(x.items, foods) }))
    .filter((x) => x.items.length && !x.items.every((it) => have.has(it.foodId)));
  if (!repeat.length && !sugg.length) return "";
  return `<div class="quick-meal">
    ${repeat
      .map(
        (c) => {
          const inh = contentsHtml(`qm|${key}|${c.kind}`, c.items, foods);
          return `<div class="quick-meal__row"><button type="button" class="btn sm quick-meal__repeat" data-act="qm-repeat" data-arg="${esc(key)}|${c.kind}" title="${esc(QM.itemsName(c.items, foods))}">${esc(c.label)} <span class="muted">· ${c.items.length} Lebensmittel, ${esc(D.formatKcal(QM.itemsKcal(c.items, foods)))}</span></button>${inh.button}${inh.list}</div>`;
        },
      )
      .join("")}
    ${
      sugg.length
        ? `<div class="quick-meal__row"><p class="quick-meal__label muted small">Vorschläge (oft gegessen):</p>${sugg.map((x, n) => { const inh = contentsHtml(`qm|${key}|oft`, x.items, foods, `An ${x.count} Tagen`); return (n ? "" : inh.button) + inh.list; }).join("")}</div><div class="chip-row">${sugg
            .map(
              (x) => `<button type="button" class="chip" data-act="qm-suggest" data-arg="${esc(key)}|${x.i}">+ ${esc(QM.itemsName(x.items, foods))} <span class="muted">· ${esc(D.formatKcal(QM.itemsKcal(x.items, foods)))}</span></button>`,
            )
            .join("")}</div>`
        : ""
    }
  </div>`;
}

/** Wochenplan (Nutrition → Planen am PC): geplante Gerichte des Tages mit „Gegessen“ (1.55.0). */
export function planCardHtml(db, date, slots) {
  const entries = (db.pc.meal_plan_entry ?? []).filter((e) => e.date === date);
  if (!entries.length) return "";
  const recipes = new Map((db.pc.recipe ?? []).map((r) => [r.id, r]));
  const itemsBy = new Map();
  for (const it of db.pc.recipe_item ?? []) itemsBy.set(it.recipe_id, [...(itemsBy.get(it.recipe_id) ?? []), it]);
  const withItems = (db.pc.recipe_item ?? null) !== null;
  const dayMeals = slots.filter((s) => s.meal).map((s) => s.meal);
  return `<div class="plan-today"><p class="small"><b>Geplant</b></p><ul class="plain-list">${entries
    .map((e) => {
      const r = recipes.get(e.recipe_id);
      const items = itemsBy.get(e.recipe_id) ?? [];
      const eaten = QM.Q.planEaten(items.map((i) => i.food_id), dayMeals);
      const portions = `${String(e.servings).replace(".", ",")} ${e.servings === 1 ? "Portion" : "Portionen"}`;
      return `<li class="plan-today__item"><span><span class="muted small">${esc(e.slot)}</span> ${esc(r?.name ?? "Rezept")} · ${esc(portions)}</span>
        ${
          eaten
            ? `<span class="tag">✓ eingetragen</span>`
            : withItems && items.length
              ? `<button type="button" class="btn sm" data-act="qm-plan" data-arg="${esc(e.id)}">✓ Gegessen</button>`
              : ""
        }</li>`;
    })
    .join("")}</ul>${withItems ? "" : `<p class="muted small">Zum Eintragen am Handy bitte am PC neu exportieren und hier laden.</p>`}</div>`;
}

export function mealsCard(slots, fast, date, db) {
  const local = X.S.food?.local;
  const foodsActive = local ? N.allFoods(X.S.catalog, local) : new Map();
  const quick = { history: QM.pastMeals(db), foods: foodsActive, date };
  const unsentItems = new Set(Object.values(local?.meals ?? {}).flatMap((m) => m.items.filter((i) => !i.sent).map((i) => i.id)));
  const sentItems = new Set(Object.values(local?.meals ?? {}).flatMap((m) => m.items.filter((i) => i.sent).map((i) => i.id)));
  const itemMeal = new Map(Object.values(local?.meals ?? {}).flatMap((m) => m.items.map((i) => [i.id, m.row.id])));
  const slotHtml = (slot, focus = false, free = false) => {
    const m = slot.meal;
    const has = m && D.mealHasContent(m);
    // Auswahl der Lebensmittel (1.19.0): Schlüssel der Mahlzeit, angehakte Einträge, offene Aktion
    const pk = pickKey(slot);
    const picked = new Set(X.S.mealPick?.[pk] ?? []);
    const act = X.S.mealAct?.pk === pk ? X.S.mealAct : null;
    const key = slot.ref.name ? N.extraKey(slot.ref.name) : slot.ref.mealType;
    // Voreinstellung (1.150.0, Wunsch des Nutzers): alle Mahlzeiten zugeklappt, auch leere
    const expanded = X.S.mealOpen?.[key] ?? false;
    return `<div class="meal-slot ${has ? "" : "is-empty"} ${expanded ? "" : "meal-slot--collapsed"}${focus ? " is-focus" : ""}${free ? " is-free" : ""}" data-meal-key="${esc(key)}">
      <div class="meal-slot__head"><button type="button" class="meal-slot__toggle" data-act="meal-toggle" data-arg="${esc(key)}|${expanded ? 0 : 1}" aria-expanded="${expanded}" title="${expanded ? "Zuklappen" : "Aufklappen"}"><span class="meal-slot__chevron" aria-hidden="true">${expanded ? "▾" : "▸"}</span><b>${esc(slot.title)}</b>${m?.time ? ` <span class="muted small">${esc(m.time)}</span>` : ""}</button>
        ${has ? `<span class="meal-slot__kcal">${esc(D.formatKcal(m.energyKcal))}</span>` : ""}</div>
      ${has ? `<p class="muted small">Protein ${esc(D.formatGrams(m.proteinG))} · KH ${esc(D.formatGrams(m.carbsG))} · Fett ${esc(D.formatGrams(m.fatG))}</p>` : ""}
      ${has && m.time && D.glucoseMeal ? (() => { const g = D.glucoseMeal.mealGlucose(date, m.time, GLD.allReadings(X.S.catalog, X.S.glucose)); return g ? `<p class="muted small meal-glucose">${esc(g.text)}</p>` : ""; })() : ""}
      ${
        !expanded
          ? ""
          : `${
        m && m.items.length
          ? `${m.items.length > 1 ? `<label class="meal-pick-all"><input type="checkbox" data-diary="pickall" data-arg="${esc(pk)}" ${picked.size === m.items.length ? "checked" : ""}> Alle auswählen</label>` : ""}
            <ul class="meal-items">${m.items
              .map((i) => {
                const phone = unsentItems.has(i.id);
                return `<li class="${picked.has(i.id) ? "is-picked" : ""}"><input type="checkbox" class="meal-pick" data-diary="pick" data-arg="${esc(pk)}|${esc(i.id)}" ${picked.has(i.id) ? "checked" : ""} aria-label="${esc(i.foodName)} auswählen"><span class="meal-items__name">${esc(i.foodName)}${i.foodBrand ? ` <span class="muted">(${esc(i.foodBrand)})</span>` : ""}
                  <span class="meal-items__amount muted small"><span class="meal-items__qtywrap"><input type="text" inputmode="decimal" class="meal-items__qty" data-diary="item-amount" data-arg="${esc(i.id)}" value="${esc(String(i.amount).replace(".", ","))}" aria-label="Menge ${esc(i.foodName)} in ${esc(i.basisUnit)}"> ${esc(i.basisUnit)}</span>${phone ? " · am Handy" : sentItems.has(i.id) ? " · gesendet" : ""}</span></span>
                  <span class="meal-items__kcal">${esc(D.formatKcal(i.energyKcal))}${
                    ` <button class="btn sm ghost" data-act="diary-remove" data-arg="${esc(itemMeal.get(i.id) ?? "")}|${esc(i.id)}" aria-label="Eintrag entfernen">✕</button>`
                  }</span></li>`;
              })
              .join("")}</ul>`
          : ""
      }
      ${m && has ? `<label class="meal-slot__time small"><span class="muted">Uhrzeit</span><input type="time" data-diary="meal-time" data-arg="${esc(m.id)}" value="${esc(m.time ?? "")}"></label>` : ""}
      ${m && Object.keys(m.values ?? {}).length ? `<p class="muted small">Mit Fasttracking-Werten an dieser Mahlzeit.</p>` : ""}
      ${m && m.items.length ? pickBarHtml(pk, picked.size, act) : ""}
      ${local ? quickSlotHtml(quick, key, has, m?.items ?? []) : ""}
      <div class="meal-actions"><button class="btn sm" data-act="diary-add" data-arg="${esc(key)}" aria-label="Lebensmittel eintragen">+ Lebensmittel</button>
        <button class="btn sm ghost" data-act="fast-open" data-arg="${esc(key)}">Fasttracking</button>${has ? `
        <button class="btn sm ghost danger" data-act="diary-meal-delete" data-arg="${esc(m.id)}|${esc(slot.title)}">Mahlzeit löschen</button>` : ""}</div>`
      }
    </div>`;
  };
  // Liste (1.368.0, wie PC 1.0.443): angetippte Mahlzeit oben, ausgefüllte nach Uhrzeit, freie unter „Noch frei“
  const slotKey = (slot) => (slot.ref.name ? N.extraKey(slot.ref.name) : slot.ref.mealType);
  const listHtml = () => {
    const focusKey = X.S.mealFocus?.date === date ? X.S.mealFocus.key : null;
    const g = D.slotGroups(slots, (s) => slotKey(s) === focusKey);
    return (
      g.filled.map((s) => slotHtml(s, slotKey(s) === focusKey)).join("") +
      (g.free.length ? `<p class="meal-free-head">Noch frei</p>${g.free.map((s) => slotHtml(s, false, true)).join("")}` : "")
    );
  };
  const anyContent = slots.some((s) => s.meal && D.mealHasContent(s.meal));
  if (!X.S.mealsView) {
    try {
      X.S.mealsView = localStorage.getItem("lifespan.mealsView") === "list" ? "list" : "timeline";
    } catch {
      X.S.mealsView = "timeline";
    }
  }
  const timeline = X.S.mealsView !== "list";
  const glucoseText = (m) => {
    if (!m.time || !D.glucoseMeal) return "";
    const g = D.glucoseMeal.mealGlucose(date, m.time, GLD.allReadings(X.S.catalog, X.S.glucose));
    return g ? g.text : "";
  };
  return `<section class="card card--nutrition meals-card"><div class="card__head"><h3>Mahlzeiten</h3>
      <span class="segmented" role="group" aria-label="Darstellung"><button class="${timeline ? "is-active" : ""}" data-act="meals-view" data-arg="timeline" aria-pressed="${timeline}">Tagesverlauf (beta)</button><button class="${timeline ? "" : "is-active"}" data-act="meals-view" data-arg="list" aria-pressed="${!timeline}">Liste</button></span></div>
    ${!anyContent && fast ? `<p class="muted">Keine einzelnen Mahlzeiten – die Tageswerte stehen unter „Fasttracking“.</p>` : ""}
    ${planCardHtml(db, date, slots)}
    ${timeline ? timelineHtml(db, date, slots, glucoseText) : listHtml()}
    ${!timeline && slots.length === 0 ? `<p class="muted small">An diesem Tag sind keine Mahlzeiten angelegt.</p>` : ""}
    ${caffeineSlotHtml(date, today())}
    ${addonSlotHtml(date)}
    ${fast ? "" : `<button class="btn sm ghost" data-act="fast-open" data-arg="">Fasttracking für den ganzen Tag</button>`}
    <p class="card__note">Menge und Uhrzeit lassen sich hier direkt ändern (auch bei Einträgen vom PC – der neuere Stand geht beim nächsten Senden an den PC); ✕ entfernt einen Eintrag. Alle Änderungen in Nutrition gelten erst nach „Speichern“ in der Leiste unten.${
      date !== today() ? " „+ Lebensmittel“ trägt in diesen Tag ein." : ""
    }</p>
  </section>`;
}

// ---------------- Schnell eintragen (1.55.0)

export async function quickAdd(key, items, label) {
  const date = X.S.diaryDate ?? today();
  const local = X.S.food.local;
  let res;
  try {
    res = QM.addItems(X.S.catalog, local, { date, mealKey: key, items, today: today(), uuid: X.uuid });
  } catch (e) {
    return X.toast(e.message, true);
  }
  try {
    await X.store.set("nutrition", local);
  } catch (e) {
    X.toast("Speichern auf dem Gerät fehlgeschlagen: " + e.message, true);
  }
  // Die Mahlzeit bleibt aufgeklappt, damit das Eingetragene zu sehen ist (1.70.1)
  X.S.mealOpen = { ...(X.S.mealOpen ?? {}), [key]: true };
  X.rerender();
  X.toast(`Eingetragen: ${label} bei ${N.mealLabel(key)}`, false, async () => {
    QM.undoItems(X.S.food.local, res.mealId, res.added);
    await X.store.set("nutrition", X.S.food.local);
    X.rerender();
  });  return res;
}

/** BLS-Einträge der Lebensmittel als `BlsFood` (wie am PC `bls_food`); `b` = geladener BLS oder null */
export function blsEntries(db, items, b = ensureBls()) {
  // isDrink (1.330.0): Getränke zählen im Wasserhaushalt, nicht beim Wasser aus Lebensmitteln
  const foods = new Map([...db.foods.values()].map((f) => [f.id, { name: f.name, brand: f.brand, notes: f.notes, isDrink: P.drinkFoodOf(f).isDrink }]));
  const bls = new Map();
  if (b) {
    for (const it of items) {
      const f = foods.get(it.foodId);
      const code = f ? D.blsMicro.blsCodeOf(f) : null;
      if (!code || bls.has(code)) continue;
      const row = BL.foodByCode(b, code);
      if (!row) continue;
      bls.set(code, {
        code,
        name: row[1],
        nameEn: row[2],
        hint: row[3],
        values: b.data.nutrients.map((n, i) => {
          const raw = row[4][i];
          return { code: n.code, amount: typeof raw === "number" ? raw : null, flag: typeof raw === "string" ? raw : null, origin: null };
        }),
      });
    }
  }
  return { foods, bls };
}

/**
 * Zufuhr eines Tages je Nährstoff-Schlüssel (Lebensmittel mit BLS, Supplements, Fasttracking, Werte an
 * Mahlzeiten) für „Blutwerte und Zufuhr“ (1.175.0, wie PC 1.0.240); null ohne erfasste Ernährung.
 */
export function dayIntakeValues(db, date) {
  const meals = P.mealDay(db, date).meals;
  const items = meals.flatMap((m) => m.items).filter((i) => i.amount > 0);
  const supps = D.addNutrientValues(P.intakesOn(db, date).map((i) => i.nutrients));
  const fast = P.fastDay(db, date);
  if (!items.length && !Object.values(supps).some((v) => v > 0) && !fast) return null;
  const values = {};
  const add = (rec) => {
    for (const [k, v] of Object.entries(rec ?? {})) if (Number.isFinite(v)) values[k] = (values[k] ?? 0) + v;
  };
  add(blsFoodMicro(db, meals).values);
  add(supps);
  add(fast?.values);
  for (const m of meals) add(m.values);
  return values;
}

/**
 * Verbindungen (1.185.0): Stoffe je Tag samt Alkohol aus den BLS-Lebensmitteln und die eigenen
 * Lebensmittel mit BLS-Bezug mit ihren Stoffen je üblicher Menge (Median der eingetragenen Mengen).
 * Ohne BLS auf dem Handy zählen nur Supplements, Fasttracking und Werte an Mahlzeiten.
 */
export function connMicro(db, dates) {
  const micro = [];
  const amounts = new Map();
  for (const date of dates) {
    const meals = P.mealDay(db, date).meals;
    const items = meals.flatMap((m) => m.items).filter((i) => i.amount > 0);
    for (const i of items) amounts.set(i.foodId, [...(amounts.get(i.foodId) ?? []), i.amount]);
    const supps = D.addNutrientValues(P.intakesOn(db, date).map((i) => i.nutrients));
    const fast = P.fastDay(db, date);
    // eingetragene Getränke mit Alkohol (1.266.0, wie PC 1.0.329)
    const drinkG = (db.alcohol ?? []).filter((a) => a.date === date).reduce((sum, a) => sum + Number(a.grams), 0);
    const hasDrinks = (db.alcohol ?? []).some((a) => a.date === date);
    if (!items.length && !Object.values(supps).some((v) => v > 0) && !fast) {
      // nur Getränke eingetragen: Tag trotzdem mit seinem Alkohol
      if (hasDrinks) micro.push({ date, values: {}, alcoholG: drinkG, coverage: 1 });
      continue;
    }
    const values = {};
    const add = (rec) => {
      for (const [k, v] of Object.entries(rec ?? {})) if (Number.isFinite(v)) values[k] = (values[k] ?? 0) + v;
    };
    const fm = blsFoodMicro(db, meals);
    add(fm.values);
    add(supps);
    add(fast?.values);
    for (const m of meals) add(m.values);
    // Anteil der Energie aus Lebensmitteln mit BLS-Werten (ohne Lebensmittel: 1)
    const { foods, bls } = blsEntries(db, items);
    let total = 0;
    let covered = 0;
    for (const i of items) {
      total += i.energyKcal ?? 0;
      const f = foods.get(i.foodId);
      const code = f ? D.blsMicro.blsCodeOf(f) : null;
      if (code && bls.has(code)) covered += i.energyKcal ?? 0;
    }
    micro.push({ date, values, alcoholG: (fm.extra?.ALC ?? 0) + drinkG, coverage: total > 0 ? covered / total : 1 });
  }
  const ownFoods = [];
  const b = ensureBls();
  if (b) {
    const K = D.connections;
    for (const [foodId, list] of amounts) {
      const f = db.foods.get(foodId);
      const amount = K.med(list);
      if (!f || f.archived || !amount || !D.blsMicro.blsCodeOf(f)) continue;
      const item = [{ foodId, amount }];
      const { foods, bls } = blsEntries(db, item, b);
      const values = D.blsMicro.foodMicro(item, foods, bls).values;
      if (Object.keys(values).length) ownFoods.push({ name: f.name, amount: Math.round(amount), unit: f.basis_unit === "ml" ? "ml" : "g", values });
    }
  }
  return { micro, ownFoods };
}

/** Stoffe aus den BLS-Lebensmitteln eines Tages */
function blsFoodMicro(db, meals) {
  const empty = { values: {}, extra: {}, withData: 0, without: [], missing: {}, noBls: true };
  const items = meals.flatMap((m) => m.items.map((i) => ({ foodId: i.foodId, amount: i.amount })));
  if (!items.length) return empty;
  const b = ensureBls();
  const { foods, bls } = blsEntries(db, items, b);
  return { ...D.blsMicro.foodMicro(items, foods, bls), noBls: !b };
}

/** Wasser aus den Lebensmitteln eines Tages (1.164.0): eigenes Feld, sonst BLS (wenn er auf dem Handy liegt) */
function foodWaterOf(db, items, directG = 0, skip = new Set()) {
  const { foods, bls } = blsEntries(db, items);
  return D.foodWater(items, foods, bls, directG, skip);
}

/** Eingabe für die Details der Tagessumme (1.164.0, wie DiaryTab am PC 1.0.229) */
function macroInputFor(db, date, slots, supps, fast, mealValues, totals, weightKg) {
  const days = Array.from({ length: D.macroDetails.MACRO_HISTORY_DAYS }, (_, i) => P.mealDay(db, D.trends.shiftDays(date, -i)));
  const items = days.flatMap((d) => d.meals.flatMap((m) => m.items.map((i) => ({ foodId: i.foodId, amount: i.amount }))));
  const { foods, bls } = blsEntries(db, items);
  const fastN = D.fastNutrients(fast);
  const direct = D.macrosOf(mealValues);
  const input = {
    meals: slots.filter((x) => x.meal).map((x) => ({ id: x.meal.id, label: x.title, time: x.meal.time ?? null, items: x.meal.items })),
    foods,
    bls,
    supplements: supps,
    other: { fatG: fastN.fatG + direct.fatG, proteinG: fastN.proteinG + direct.proteinG, carbsG: fastN.carbsG + direct.carbsG },
    energyKcal: totals.energyKcal,
    weightKg: weightKg ?? null,
  };
  return { input, days };
}

// 1.207.0: Einnahmen je Supplement – der 70-%-Hinweis nennt nur schon genommene Supplements
const suppList = (db) => {
  const count = new Map();
  for (const items of db.intakeItems?.values() ?? []) for (const it of items) count.set(it.supplement_id, (count.get(it.supplement_id) ?? 0) + 1);
  return [...db.supplements.values()].map((s) => ({
    name: s.name,
    archived: !!s.archived,
    intakeCount: count.get(s.id) ?? 0,
    values: Object.fromEntries((db.supValues.get(s.id) ?? []).map((v) => [v.nutrient, v.amount])),
  }));
};

export function microCard(catalog, groups, micro, refGroup, withFast, fromFoods = null, db = null) {
  const n = Object.keys(micro).length;
  const supps = db ? suppList(db) : [];
  const names = new Map((ensureBls()?.data.nutrients ?? []).map((x) => [x.code, x]));
  return `<section class="card card--nutrition micro-card"><div class="card__head"><h3>Mikronährstoffe und weitere Stoffe</h3>
      <span class="card__meta">${groups.length ? `${n} ${n === 1 ? "Stoff" : "Stoffe"} aufgenommen` : "aus Supplements und Fasttracking"}</span></div>
    ${
      groups.length
        ? groups
            .map(
              (g) => `<div class="fast-values"><p class="fast-values__title">${esc(g.label)}</p>
          <div class="table-scroll"><table class="data-table micro-table"><thead><tr><th>Stoff</th><th class="tnum">Menge</th><th class="tnum">% Ref. DGE</th><th class="tnum">% Max. EFSA</th></tr></thead>
          <tbody>${g.items
            .map(({ def, value }) => {
              const p = D.nutrientPercents(def.key, value, def.unit, refGroup);
              const miss = fromFoods?.missing?.[def.key] ?? 0;
              const low = D.blsMicro.lowReferenceHint(p.reference.percent, D.blsMicro.supplementsWith(def.key, supps));
              return `<tr><td>${esc(def.label)}${miss ? `<span class="sub">${miss} Lebensmittel ohne Angabe</span>` : ""}${low ? `<span class="sub micro-low">${esc(low)}</span>` : ""}</td><td class="tnum">${esc(D.formatNutrient(value, def.unit))}</td>
                <td class="tnum" title="${esc(p.reference.title)}">${esc(D.formatPercent(p.reference.percent))}</td>
                <td class="tnum" title="${esc(p.limit.title)}">${esc(D.formatPercent(p.limit.percent))}</td></tr>`;
            })
            .join("")}</tbody></table></div></div>`,
            )
            .join("")
        : `<p class="muted small">An diesem Tag noch keine Vitamine, Mineralstoffe oder weitere Stoffe erfasst. Sie kommen aus den eingetragenen Supplements und dem Fasttracking.</p>`
    }
    ${
      groups.length
        ? `<p class="card__note">${esc(refGroup.ok ? `Referenzwerte für: ${D.GROUP_LABELS[refGroup.group]} (aus dem Profil am PC). ` : `${refGroup.reason} `)}„% Ref. DGE“ = Anteil am Referenzwert der DGE/ÖGE, „% Max. EFSA“ = Anteil an der tolerierbaren Höchstmenge der EFSA. „-“ = kein Wert festgelegt.</p>`
        : ""
    }
    ${
      fromFoods && Object.keys(fromFoods.extra).length
        ? `<details class="micro-extra"><summary>Weitere Stoffe aus dem BLS (${Object.keys(fromFoods.extra).length})</summary>
          <table class="data-table micro-table"><tbody>${Object.entries(fromFoods.extra)
            .map(([code, v]) => `<tr><td>${esc(names.get(code)?.name ?? code)}</td><td class="tnum">${esc(`${D.formatNumber(v, v < 10 ? 2 : 0)} ${names.get(code)?.unit ?? ""}`)}</td></tr>`)
            .join("")}</tbody></table></details>`
        : ""
    }
    ${
      fromFoods
        ? `<p class="card__note card__note--keep">${
            fromFoods.noBls
              ? "Für Stoffe aus Lebensmitteln den BLS auf dem Handy laden (Nutrition → BLS)."
              : fromFoods.withData
                ? `Aus ${fromFoods.withData} ${fromFoods.withData === 1 ? "Lebensmittel" : "Lebensmitteln"} des BLS (alle Stoffe je Menge)`
                : "Noch kein Lebensmittel aus dem BLS an diesem Tag"
          }${!fromFoods.noBls && fromFoods.without.length ? ` · ohne Angabe (zählt nicht als 0): ${esc(fromFoods.without.join(", "))}` : ""}</p>`
        : ""
    }
    <p class="card__note">Summe aus Lebensmitteln des BLS, Supplements${withFast ? " und Fasttracking" : ""} dieses Tages. Andere Lebensmittel liefern nur Makronährstoffe, Ballaststoffe, Zucker und Salz. Unter 70 % des Referenzwerts steht ein Hinweis – mit deinen eigenen Supplements, die den Stoff enthalten.</p>
  </section>`;
}

// ------------------------------------------------------------------ Verlauf (NutritionHistoryTab.tsx)

// Energiebilanz (1.300.0, wie PC 1.0.360 domain/energyBalance.ts): Zufuhr − Verbrauch je Tag
const KCAL_PER_KG = 7700;
const signedKcal = (v) => {
  const r = Math.round(v);
  return r > 0 ? `+${D.formatNumber(r, 0)}` : r < 0 ? `−${D.formatNumber(-r, 0)}` : "±0";
};
function expenditureOf(e, calibrate = true) {
  if (!e) return null;
  const v = calibrate && e.calibratedTotalKcal != null ? e.calibratedTotalKcal : e.totalKcal;
  return v != null && Number.isFinite(v) && v > 0 ? Math.round(v) : null;
}
/** Säulen wie EnergyBalanceChart.tsx: Strich = Verbrauch, rot = Überschuss, grün gestrichelt = Defizit */
function balanceSvg(days, { label = "" } = {}) {
  const W = 340, H = 220, L = 38, R = 6, B = 22;
  const max = Math.max(1, ...days.map((d) => Math.max(d.intake, d.need ?? 0)));
  const mag = 10 ** Math.floor(Math.log10(max));
  const nice = Math.ceil(max / (mag / 2)) * (mag / 2);
  const step = (W - L - R) / Math.max(1, days.length);
  const bw = Math.max(0.4, step * 0.66);
  const y = (v) => top + (1 - v / nice) * (H - top - B);
  const every = Math.ceil(days.length / 7);
  const last = days.length - 1;
  const labels = days.length <= 14;
  // Bei 14 Säulen sind die Zahlen breiter als die Säule – dann stehen sie senkrecht (statt übereinander)
  const upright = step < 34;
  const top = labels && upright ? 40 : 18;
  const short = (iso) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.`;
  return `<svg class="pc-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">
    ${[0, nice / 2, nice].map((v) => `<line x1="${L}" x2="${W - R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" class="grid"/><text x="${L - 4}" y="${(y(v) + 3).toFixed(1)}" text-anchor="end">${esc(D.formatNumber(v, 0))}</text>`).join("")}
    ${days
      .map((d, i) => {
        const x = L + i * step + (step - bw) / 2;
        const op = i === last ? 1 : 0.35;
        const tip = `${D.formatDate(d.date)}: ${D.formatNumber(d.intake, 0)} kcal${d.need != null ? ` · Verbrauch ${D.formatNumber(d.need, 0)} kcal` : ""}${d.balance != null ? ` · ${signedKcal(d.balance)} kcal` : ""}`;
        const known = d.balance != null && d.need != null;
        const base = known ? Math.min(d.intake, d.need) : d.intake;
        let out = base > 0 ? `<rect x="${x.toFixed(1)}" y="${y(base).toFixed(1)}" width="${bw.toFixed(1)}" height="${(H - B - y(base)).toFixed(1)}" fill="${COLOR.nutrition}" fill-opacity="${op}"><title>${esc(tip)}</title></rect>` : "";
        if (known) {
          const yTop = y(Math.max(d.intake, d.need));
          const yNeed = y(d.need);
          const h = Math.max(0, y(base) - yTop);
          out += d.balance > 0
            ? `<rect x="${x.toFixed(1)}" y="${yTop.toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" fill="${COLOR.danger}" fill-opacity=".55"><title>${esc(tip)}</title></rect>`
            : `<rect x="${(x + 0.75).toFixed(1)}" y="${(yTop + 0.75).toFixed(1)}" width="${Math.max(0, bw - 1.5).toFixed(1)}" height="${Math.max(0, h - 1.5).toFixed(1)}" fill="${COLOR.success}" fill-opacity=".12" stroke="${COLOR.success}" stroke-width="1.3" stroke-dasharray="3 2"><title>${esc(tip)}</title></rect>`;
          out += `<line x1="${(x - 2).toFixed(1)}" x2="${(x + bw + 2).toFixed(1)}" y1="${yNeed.toFixed(1)}" y2="${yNeed.toFixed(1)}" stroke="currentColor" stroke-width="2" stroke-linecap="round" class="pc-chart__need"/>`;
          if (labels) out += `<text ${upright ? `transform="translate(${(x + bw / 2 + 3).toFixed(1)} ${(yTop - 4).toFixed(1)}) rotate(-90)" text-anchor="start"` : `x="${(x + bw / 2).toFixed(1)}" y="${(yTop - 4).toFixed(1)}" text-anchor="middle"`} fill="${d.balance > 0 ? COLOR.danger : COLOR.success}" class="pc-chart__bal">${esc(signedKcal(d.balance))}</text>`;
        }
        return `${out}${i % every === 0 ? `<text x="${(x + bw / 2).toFixed(1)}" y="${H - 6}" text-anchor="middle">${short(d.date)}</text>` : ""}`;
      })
      .join("")}
  </svg>`;
}

export function viewNutritionHistory() {
  const S = X.S;
  if (!S.catalog?.pc) return viewDiary();
  const days = S.historyDays ?? 14;
  const end = today();
  const from = P.addDays(end, -(days - 1));
  const db = buildDb();
  const totals = P.dailyTotals(db, from, end);
  const series = Array.from({ length: days }, (_, i) => {
    const date = P.addDays(from, i);
    return { date, value: totals.find((t) => t.date === date)?.energyKcal ?? 0 };
  });
  const logged = totals.filter((t) => t.energyKcal > 0);
  const avg = logged.length ? logged.reduce((s, t) => s + t.energyKcal, 0) / logged.length : null;
  // Spalte „Ziel kcal“ nur mit festem kcal-Ziel im Zeitraum (1.52.0)
  const hasGoal = totals.some((t) => P.goalFor(db, t.date)?.energyKcal != null);
  // Bilanz je Tag (1.300.0): nur Tage mit Einträgen und berechnetem Verbrauch
  const cache = new Map();
  const balance = series.map(({ date, value }) => {
    let need = null;
    if (value > 0) {
      try {
        need = expenditureOf(P.energyFor(db, date, cache), P.goalFor(db, date)?.calibrate ?? true);
      } catch {
        need = null;
      }
    }
    return { date, intake: value, need, balance: value > 0 && need !== null ? Math.round(value - need) : null };
  });
  const balOf = new Map(balance.map((b) => [b.date, b]));
  const known = balance.filter((b) => b.balance !== null);
  const sum = known.reduce((s, b) => s + b.balance, 0);
  const hasBal = known.length > 0;
  const maxAbs = Math.max(1, ...known.map((b) => Math.abs(b.balance)));
  return `${X.header("Nutrition")}<main class="wrap">
    ${nutritionTabs("food-history")}
    <section class="card card--nutrition">
      <div class="wo-head"><h3>Energie je Tag</h3>
        <select data-diary="days" aria-label="Zeitraum">${[7, 14, 30].map((d) => `<option value="${d}" ${d === days ? "selected" : ""}>${d} Tage</option>`).join("")}</select></div>
      ${
        logged.length === 0
          ? `<p class="muted">In diesem Zeitraum gibt es keine erfassten Mahlzeiten.</p>`
          : `${balanceSvg(balance, { label: `Energie und Bilanz je Tag der letzten ${days} Tage` })}
        ${hasBal ? `<p class="energy-balance__legend" aria-hidden="true"><span class="energy-balance__key energy-balance__key--need"></span> Verbrauch <span class="energy-balance__key energy-balance__key--plus"></span> Überschuss <span class="energy-balance__key energy-balance__key--minus"></span> Defizit</p>` : ""}
        <p class="card__note">Mittel über ${logged.length} Tage mit Einträgen: ${avg !== null ? `${esc(D.formatNumber(avg, 0))} kcal` : "–"}. Tage ohne Einträge zählen nicht mit.${hasBal ? ` Bilanz über ${known.length} Tage: ${esc(signedKcal(sum))} kcal (Ø ${esc(signedKcal(sum / known.length))} kcal je Tag, rechnerisch ${sum > 0 ? "+" : sum < 0 ? "−" : "±"}${esc(D.formatNumber(Math.abs(sum / KCAL_PER_KG), 2))} kg).` : ""}</p>
        <div class="table-scroll table-scroll--slim table-scroll--date"><table class="data-table"><thead><tr><th>Datum</th><th class="tnum">kcal</th>${hasGoal ? `<th class="tnum">Ziel kcal</th>` : ""}${hasBal ? `<th class="tnum">Verbrauch</th><th class="tnum">Bilanz</th>` : ""}<th class="tnum">Protein</th><th class="tnum">KH</th><th class="tnum">Fett</th></tr></thead>
        <tbody>${[...totals]
          .reverse()
          .map((t) => {
            const g = P.goalFor(db, t.date);
            const b = balOf.get(t.date);
            const bal = b?.balance ?? null;
            return `<tr><td title="${esc(D.formatDate(t.date))}">${t.date.slice(8, 10)}.${t.date.slice(5, 7)}.</td><td class="tnum">${esc(D.formatNumber(t.energyKcal, 0))}</td>
              ${hasGoal ? `<td class="tnum">${g?.energyKcal != null ? esc(D.formatNumber(g.energyKcal, 0)) : "–"}</td>` : ""}
              ${hasBal ? `<td class="tnum">${b?.need != null ? esc(D.formatNumber(b.need, 0)) : "–"}</td><td class="tnum">${bal === null ? "–" : `<span class="energy-balance__cell ${bal > 0 ? "is-plus" : bal < 0 ? "is-minus" : ""}"><span class="energy-balance__bar" style="width:${Math.round((Math.abs(bal) / maxAbs) * 100)}%" aria-hidden="true"></span><span class="energy-balance__val">${esc(signedKcal(bal))} ${bal > 0 ? "▲" : bal < 0 ? "▼" : ""}</span></span>`}</td>` : ""}
              <td class="tnum">${esc(D.formatNumber(t.proteinG, 0))} g</td><td class="tnum">${esc(D.formatNumber(t.carbsG, 0))} g</td><td class="tnum">${esc(D.formatNumber(t.fatG, 0))} g</td></tr>`;
          })
          .join("")}</tbody></table></div>`
      }
    </section>
  </main>`;
}
