// Jumyō Stark Prinzip Mobil – Mahlzeit erfassen wie am PC (Handy 1.125.0, Entwurf A+ / PC 1.0.200):
// „Wie immer?“, Suche über alle Datenbanken (Lebensmittel, BLS, Open Food Facts, Gerichte,
// Supplemente, Stacks, Koffein) oder Schnelleintrag (Nährwerte), dazu „Wird eingetragen“ mit
// Etikett je Spalte im Tagesverlauf, Summen und „Aus den Zutaten ein Gericht anlegen“.
// Speichern: Lebensmittel in die Mahlzeit, Schnelleintrag als Nährwerte der Mahlzeit, Supplemente
// als Einnahme zur Mahlzeit, Koffein zur Uhrzeit der Mahlzeit. Regeln: `mealBuilder` in pcdomain.js.
// 1.265.0 (wie PC 1.0.328): Kästchen je Zeile (alle angehakt) für „Gericht anlegen“ und „Split Meal“;
// Split Meal nimmt einen Anteil (Hauptregler, je Zeile nachziehbar) heraus und trägt ihn als neue Mahlzeit
// „Split Meal (N)“ an einem wählbaren Tag zu einer wählbaren Uhrzeit ein (`D.mealSplit`).

import * as D from "./pcdomain.js";
import { matches, parseQuery } from "./textsearch.js";
import * as N from "./nutrition.js";
import * as ND from "./nutridraft.js";
import * as SP from "./supplements.js";
import * as FT from "./fastdata.js";
import * as CF from "./caffeinedata.js";
import * as QM from "./quickmeal.js";
import { contentsHtml } from "./mealcontents.js";
import * as RS from "./recipeshare.js";
import { buildDb, nutrientCatalog } from "./diary.js";
import { allergyLabels } from "./allergydata.js";
import { initValuesImport, valuesImportActions, valuesImportHtml } from "./nutriimport.js";

let H = null; // Helfer aus food.js: X, F, esc, today, trackDate, persist, quickData, startAmount, timeFieldHtml, mealOptions, freeMealKey, foodResults

/** Wird einmal von food.js aufgerufen. */
export function initPlate(helpers) {
  H = helpers;
  // Nährwerte aus Bild oder Video (1.255.0): Werte wie ein Schnelleintrag auf den Teller
  initValuesImport({
    ...helpers,
    addValues: (values) => {
      const p = P();
      for (const [k, v] of Object.entries(values)) p.quickValues[k] = Math.round(((p.quickValues[k] ?? 0) + v) * 1000) / 1000;
      if (!p.quickNames.includes("Aus Bild")) p.quickNames.push("Aus Bild");
    },
  });
}

const MB = () => D.mealBuilder;
const C = () => D.caffeine;
const esc = (v) => H.esc(v);
const num = (t) => {
  const v = N.parseNum(String(t ?? ""));
  return Number.isFinite(v) && v > 0 ? v : 0;
};
const r1 = (v) => String(Math.round(v * 10) / 10).replace(".", ",");
const r0 = (v) => Math.round(v).toLocaleString("de-DE");
const norm = (s) =>
  String(s ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/ß/g, "ss");

export function emptyPlate() {
  return { items: [], extras: [], quick: MB().emptyQuickForm(), quickValues: {}, quickNames: [], tab: "search", tried: false, taken: null, takenIds: {}, recipeOpen: false, recipeName: "", recipePortions: "1", recipeDone: "", quickOff: false, splitOpen: false, splitMaster: 50, splitOver: {}, splitDate: "", splitTime: "", dishOpen: {}, dishText: {} };
}

const P = () => {
  const s = H.F();
  if (!s.plate) s.plate = emptyPlate();
  return s.plate;
};

/** Ist der Teller leer (nichts zum Eintragen)? */
const plateEmpty = (p) => !p.items.length && !p.extras.length && !Object.keys(p.quickValues).length;

// ------------------------------------------------------------------ Etiketten

const TAGS = { meal: "Mahlzeit", dish: "Gericht · Mahlzeit", recipe: "Gericht · Mahlzeit", quick: "⚡ Schnelleintrag", supplement: "Supplement", stack: "Supplemente", caffeine: "Koffein" };
const tagCls = { meal: "meal", dish: "dish", recipe: "meal", quick: "quick", supplement: "supplement", stack: "supplement", caffeine: "caffeine" };
export const tagHtml = (kind) => `<span class="plt-tag plt-tag--${tagCls[kind]}">${esc(TAGS[kind])}</span>`;

// ------------------------------------------------------------------ Weitere Treffer der Suche

/** Gerichte (PC und Handy), Supplemente, Stacks, Koffein – einmal je Anzeige. */
function extraIndex() {
  const s = H.F();
  if (s._pltIdx && s._pltIdx.at === s._pltRender) return s._pltIdx;
  const db = buildDb();
  const pc = db.pc ?? {};
  const recipes = [];
  for (const r of pc.recipe ?? []) {
    if (r.archived) continue;
    recipes.push({
      id: r.id,
      name: r.name,
      kind: r.kind,
      servings: r.servings,
      items: (pc.recipe_item ?? []).filter((i) => i.recipe_id === r.id).map((i) => ({ foodId: i.food_id, amount: i.amount })),
      supplements: (pc.recipe_supplement ?? []).filter((i) => i.recipe_id === r.id).map((i) => ({ supplementId: i.supplement_id, amount: i.amount })),
    });
  }
  for (const r of Object.values(s.local.recipes ?? {})) {
    if (recipes.some((x) => x.id === r.row.id)) continue;
    recipes.push({
      id: r.row.id,
      name: r.row.name,
      kind: r.row.kind,
      servings: r.row.servings,
      items: r.items.map((i) => ({ foodId: i.food_id, amount: i.amount })),
      supplements: (r.supplements ?? []).map((i) => ({ supplementId: i.supplement_id, amount: i.amount })),
    });
  }
  const idx = {
    at: s._pltRender,
    db,
    recipes,
    supplements: db.supplements ?? new Map(),
    stacks: SP.stackChoices(pc),
    drinks: C().CAFFEINE_DRINKS.filter((d) => d.portionMg !== null),
  };
  s._pltIdx = idx;
  return idx;
}

// Suche wie am PC (1.304.0): Schreibweisen, andere Wörter, Einzahl/Mehrzahl
const hit = (q, text) => matches({ name: text }, q);

/** Gerichte, Supplemente, Stacks und Koffein zur Suche (unter den Lebensmitteln). */
export function extraResultsHtml(query) {
  const words = parseQuery(query);
  if (!words.terms.length) return "";
  const planned = Boolean(H.F().planAt);
  const ix = extraIndex();
  const out = [];
  for (const r of ix.recipes) {
    if (!hit(words, r.name)) continue;
    const sups = r.supplements.length ? ` · + ${r.supplements.length} Supplement${r.supplements.length === 1 ? "" : "e"}` : "";
    out.push(row("r", r.id, "recipe", r.name, `${r.kind === "recipe" ? `Rezept · ${r1(r.servings)} Portionen` : "Gericht"}${sups}`));
  }
  if (!planned) {
    for (const sp of ix.supplements.values()) {
      if (sp.archived || !hit(words, `${sp.name} ${sp.manufacturer ?? ""}`)) continue;
      out.push(row("s", sp.id, "supplement", sp.name, [sp.manufacturer, sp.unit].filter(Boolean).join(" · ")));
    }
    for (const st of ix.stacks) {
      if (!hit(words, `stack ${st.name}`)) continue;
      const names = st.items.map((i) => ix.supplements.get(i.supplementId)?.name).filter(Boolean).join(", ");
      out.push(row("k", st.id, "stack", `Stack „${st.name}“`, names));
    }
    for (const d of ix.drinks) {
      if (!hit(words, `${d.label} koffein`)) continue;
      out.push(row("c", d.id, "caffeine", d.label, `${d.portionMg} mg Koffein je Portion${d.portionMl !== null ? ` (${d.portionMl} ml)` : ""}`));
    }
  }
  return out.length ? `<p class="list-head small"><b>Gerichte, Supplemente, Koffein</b></p>${out.slice(0, 20).join("")}` : "";
}

const row = (kind, id, tag, name, detail) =>
  `<button class="item plt-hit" data-act="plt-extra" data-arg="${kind}:${esc(id)}"><span class="main">${tagHtml(tag)}<b>${esc(name)}</b><span class="muted small">${esc(detail)}</span></span><span class="chev">+</span></button>`;

// ------------------------------------------------------------------ Karte

function quickFormHtml(p) {
  const check = MB().checkQuick(p.quick, p.tried);
  const names = { fat: "Fett", carbs: "Kohlenhydrate", protein: "Protein" };
  let hint = "Leere Energie wird aus Fett, Kohlenhydraten, Protein und Ballaststoffen berechnet.";
  if (check.missing.length) hint = `Noch eintragen: ${check.missing.map((f) => names[f] ?? f).join(", ")} (0 ist erlaubt).`;
  else if (Object.keys(check.errors).length) hint = "Bitte die markierten Felder prüfen.";
  const blocked = !check.ok;
  const fields = MB()
    .QUICK_FIELDS.map((d) => {
      const err = check.errors[d.field];
      let ph = d.required ? "Pflicht" : "optional";
      if (d.field === "kcal" && !p.quick.kcal.trim() && check.kcal !== null) ph = `≈ ${r0(check.kcal)} (berechnet)`;
      if (d.field === "kj" && !p.quick.kj.trim() && check.kj !== null) ph = `≈ ${r0(check.kj)} (berechnet)`;
      return `<div class="plt-q__field"><label for="pltq-${d.field}"><span>${esc(d.label)}${d.required ? `<span class="plt-q__star"> *</span>` : ""}</span>${err ? `<span class="plt-q__err">${esc(err)}</span>` : ""}</label>
        <div class="plt-q__box${d.required ? " is-req" : ""}${err ? " is-err" : ""}"><input id="pltq-${d.field}" type="text" inputmode="decimal" data-pltq="${d.field}" value="${esc(p.quick[d.field])}" placeholder="${esc(ph)}"><span>${esc(d.unit)}</span></div></div>`;
    })
    .join("");
  return `<p class="muted small card__note">Werte wie auf der Packung oder vom Restaurant. Pflicht sind nur <b>Fett, Kohlenhydrate und Protein</b> – 0 ist erlaubt.</p>
    <div class="field"><label for="pltq-name">Bezeichnung (optional)</label><input id="pltq-name" type="text" data-pltq="name" maxlength="60" value="${esc(p.quick.name)}" placeholder="z. B. Pizza im Restaurant"></div>
    <div class="plt-q__grid">${fields}</div>
    <p class="small ${blocked ? "plt-q__warn" : "muted"}" id="plt-q-hint">${esc(hint)}</p>
    <button class="btn block ${blocked ? "" : "primary"}" data-act="plt-quick-add">Auf den Teller</button>`;
}

function stepper(i, kind, value, unit) {
  return `<div class="plt-step"><button type="button" data-act="plt-step" data-arg="${kind}|${i}|-1" aria-label="weniger">−</button><input type="text" inputmode="decimal" data-plta="${kind}|${i}" value="${esc(value)}" aria-label="Menge in ${esc(unit)}"><span>${esc(unit)}</span><button type="button" data-act="plt-step" data-arg="${kind}|${i}|1" aria-label="mehr">+</button></div>`;
}

/** Summen des Tellers (Lebensmittel, Schnelleintrag, Supplemente; Koffein in mg). */
function totals(p, foods) {
  const t = { kcal: 0, protein: 0, carbs: 0, fat: 0, sat: 0, sugar: 0, fiber: 0, mg: 0, supps: 0 };
  for (const it of p.items) {
    const f = foods.get(it.foodId);
    const a = num(it.amount);
    if (!f || !a) continue;
    t.kcal += (f.energy_kcal * a) / 100;
    t.protein += (f.protein_g * a) / 100;
    t.carbs += (f.carbs_g * a) / 100;
    t.fat += (f.fat_g * a) / 100;
    t.sat += ((f.saturated_fat_g ?? 0) * a) / 100;
    t.sugar += ((f.sugar_g ?? 0) * a) / 100;
    t.fiber += ((f.fiber_g ?? 0) * a) / 100;
    t.mg += foodMg(f, a);
  }
  const q = p.quickValues;
  t.kcal += q.energy ?? 0;
  t.protein += q.protein ?? 0;
  t.carbs += q.carbs ?? 0;
  t.fat += q.fat ?? 0;
  t.sat += q.saturated_fat ?? 0;
  t.sugar += q.sugar ?? 0;
  t.fiber += q.fiber ?? 0;
  for (const x of p.extras) {
    if (x.kind === "caffeine") t.mg += caffeineOf(x)?.mg ?? 0;
    else t.supps += 1;
  }
  return t;
}

/** Koffein einer Menge eines Lebensmittels (mg je 100 g/ml, 1.126.0) – 0 ohne Angabe. */
const foodMg = (f, a) => (f && Number(f.caffeine_mg) > 0 && a > 0 ? (Number(f.caffeine_mg) * a) / 100 : 0);

function caffeineOf(x) {
  const d = C().findDrink(x.drinkId);
  if (!d || d.portionMg === null) return null;
  const n = num(x.portions);
  return { label: d.label, mg: Math.round(d.portionMg * n), ml: d.portionMl !== null ? Math.round(d.portionMl * n) : null };
}

function plateHtml(p) {
  const { foods } = H.quickData();
  const ix = extraIndex();
  const rows = [];
  const itemRow = (it, i, sub = false) => {
    const f = foods.get(it.foodId);
    const a = num(it.amount);
    const kcal = f && a ? (f.energy_kcal * a) / 100 : null;
    const mg = foodMg(f, a);
    return `<li class="plt-row${sub ? " plt-row--sub" : ""}">${checkHtml(`i|${i}`, !it.off, f ? N.foodLabel(f) : "Lebensmittel")}<div class="plt-row__main"><b>${esc(f ? N.foodLabel(f) : "Unbekannt")}</b>${sub ? "" : tagHtml("meal")}${mg > 0 ? tagHtml("caffeine") : ""}${(() => {
      // Allergie-Hinweis (1.313.0, wie PC 1.0.375)
      const al = allergyLabels(f);
      return al.length ? `<span class="tag tag--allergy" title="Aus Health → Allergien und deinen Allergietests – bitte die Zutaten prüfen">Allergie: ${esc(al.join(", "))}</span>` : "";
    })()}
      <span class="muted small">${f && a ? `E ${r1((f.protein_g * a) / 100)} g · KH ${r1((f.carbs_g * a) / 100)} g · F ${r1((f.fat_g * a) / 100)} g${mg > 0 ? ` · ${r0(mg)} mg Koffein` : ""}` : "Menge fehlt"}</span></div>
      ${stepper(i, "i", it.amount, f?.basis_unit ?? "g")}<span class="plt-row__right">${kcal === null ? "–" : `${r0(kcal)} kcal`}</span>
      <button class="plt-row__x" data-act="plt-del" data-arg="i|${i}" aria-label="Entfernen">✕</button></li>`;
  };
  const suppRow = (x, i, sub = false) => {
    const sp = ix.supplements.get(x.supplementId);
    return `<li class="plt-row${sub ? " plt-row--sub" : ""}">${checkHtml(`x|${i}`, !x.off, sp?.name ?? "Supplement")}<div class="plt-row__main"><b>${esc(sp?.name ?? "Supplement")}</b>${tagHtml("supplement")}
      <span class="muted small">${esc(sp?.manufacturer ?? "")}</span></div>
      ${stepper(i, "s", x.amount, sp?.unit ?? "")}<span class="plt-row__right"></span>
      <button class="plt-row__x" data-act="plt-del" data-arg="x|${i}" aria-label="Entfernen">✕</button></li>`;
  };
  // Gericht: eine Zeile an der Stelle des ersten Eintrags, Zutaten zugeklappt (1.266.1)
  const dishRow = (key) => {
    const members = p.items.map((it, i) => ({ it, i })).filter((m) => sameDish(m.it.dish, key));
    const supps = p.extras.map((x, i) => ({ x, i })).filter((m) => sameDish(m.x.dish, key));
    const dish = members[0]?.it.dish ?? supps[0]?.x.dish;
    const t = totals({ items: members.map((m) => m.it), extras: [], quickValues: {} }, foods);
    const open = Boolean(p.dishOpen?.[key]);
    const on = [...members.map((m) => m.it), ...supps.map((m) => m.x)].every((y) => !y.off);
    const text = p.dishText?.[key] ?? String(dish.portions).replace(".", ",");
    const info = [`${members.length} ${members.length === 1 ? "Zutat" : "Zutaten"}`, ...(supps.length ? [`${supps.length} Supplement${supps.length === 1 ? "" : "e"}`] : []), `E ${r1(t.protein)} g · KH ${r1(t.carbs)} g · F ${r1(t.fat)} g`].join(" · ");
    return `<li class="plt-dishrow"><div class="plt-row plt-row--dish">${checkHtml(`d|${key}`, on, dish.name)}<div class="plt-row__main"><button type="button" class="plt-dish__toggle" data-act="plt-dish-toggle" data-arg="${esc(key)}" aria-expanded="${open}"><span class="plt-dish__chev" aria-hidden="true">▸</span><b>${esc(dish.name)}</b></button>${tagHtml("dish")}
      <span class="muted small">${esc(info)}</span></div>
      ${stepper(key, "d", text, "Port.")}<span class="plt-row__right">${r0(t.kcal)} kcal</span>
      <button class="plt-row__x" data-act="plt-del" data-arg="d|${esc(key)}" aria-label="${esc(dish.name)} entfernen">✕</button></div>
      ${open ? `<ul class="plt-dish__members">${members.map((m) => itemRow(m.it, m.i, true)).join("")}${supps.map((m) => suppRow(m.x, m.i, true)).join("")}<li class="plt-dish__actions"><button type="button" class="btn sm" data-act="plt-dish-loose" data-arg="${esc(key)}">Als einzelne Zeilen eintragen</button></li></ul>` : ""}</li>`;
  };
  const shown = new Set();
  p.items.forEach((it, i) => {
    if (it.dish) {
      if (!shown.has(it.dish.key)) {
        shown.add(it.dish.key);
        rows.push(dishRow(it.dish.key));
      }
      return;
    }
    rows.push(itemRow(it, i));
  });
  if (Object.keys(p.quickValues).length) {
    const q = p.quickValues;
    rows.push(`<li class="plt-row">${checkHtml("q|0", !p.quickOff, p.quickNames.join(", ") || "Schnelleintrag")}<div class="plt-row__main"><b>${esc(p.quickNames.join(", ") || "Schnelleintrag")}</b>${tagHtml("quick")}
      <span class="muted small">E ${r1(q.protein ?? 0)} g · KH ${r1(q.carbs ?? 0)} g · F ${r1(q.fat ?? 0)} g</span></div>
      <button class="btn sm plt-row__edit" data-act="plt-quick-edit">Bearbeiten</button><span class="plt-row__right">${r0(q.energy ?? 0)} kcal</span>
      <button class="plt-row__x" data-act="plt-del" data-arg="q|0" aria-label="Entfernen">✕</button></li>`);
  }
  p.extras.forEach((x, i) => {
    if (x.kind === "caffeine") {
      const c = caffeineOf(x);
      rows.push(`<li class="plt-row">${checkHtml(`x|${i}`, !x.off, c?.label ?? "Getränk")}<div class="plt-row__main"><b>${esc(c?.label ?? "Getränk")}</b>${tagHtml("caffeine")}
        <span class="muted small">${c ? `${c.mg} mg Koffein${c.ml !== null ? ` · ${c.ml} ml` : ""}` : "–"}</span></div>
        ${stepper(i, "c", x.portions, "Port.")}<span class="plt-row__right">${c ? `${c.mg} mg` : "–"}</span>
        <button class="plt-row__x" data-act="plt-del" data-arg="x|${i}" aria-label="Entfernen">✕</button></li>`);
      return;
    }
    if (x.dish) {
      // Supplement eines Gerichts: steht in dessen Zeile (eigene Zeile nur ohne Zutaten)
      if (!shown.has(x.dish.key)) {
        shown.add(x.dish.key);
        rows.push(dishRow(x.dish.key));
      }
      return;
    }
    rows.push(suppRow(x, i));
  });
  const t = totals(p, foods);
  // nur angehakte Zeilen kommen ins Gericht (1.265.0)
  const dItems = p.items.filter((x) => !x.off);
  const dExtras = p.extras.filter((x) => !x.off);
  const dQuick = p.quickOff ? {} : p.quickValues;
  const canDish = dItems.length > 0 || dExtras.some((x) => x.kind === "supplement");
  let dish = "";
  if (!H.F().planAt && canDish) {
    if (p.recipeDone && !p.recipeOpen) dish = `<p class="ok small">${esc(p.recipeDone)}</p>`;
    else if (!p.recipeOpen) dish = `<button class="btn block plt-dish-open" data-act="plt-dish-open">📖 Aus den Zutaten ein Gericht anlegen</button>`;
    else {
      const n = num(p.recipePortions) || 1;
      const sups = dExtras.filter((x) => x.kind === "supplement").length;
      const other = Object.keys(dQuick).length || dExtras.some((x) => x.kind === "caffeine");
      const dt = totals({ ...p, items: dItems, extras: dExtras, quickValues: dQuick }, foods);
      dish = `<div class="plt-dish"><div class="plt-dish__grid"><label for="plt-dish-name">Name des Gerichts</label><label for="plt-dish-port">Portionen</label>
        <input id="plt-dish-name" type="text" maxlength="80" data-pltd="recipeName" value="${esc(p.recipeName)}"><input id="plt-dish-port" type="text" inputmode="decimal" data-pltd="recipePortions" value="${esc(p.recipePortions)}"></div>
        <p class="muted small">${dItems.length} Zutat${dItems.length === 1 ? "" : "en"}${sups ? ` + ${sups} Supplement${sups === 1 ? "" : "e"}` : ""} · ${r0(dt.kcal / n)} kcal je Portion${other ? " · Schnelleintrag und Koffein kommen nicht ins Gericht" : ""}</p>
        <div class="row"><button class="btn sm" data-act="plt-dish-cancel">Abbrechen</button><button class="btn sm primary" data-act="plt-dish-save">Unter Gerichte speichern</button></div></div>`;
    }
  }
  // „Auswahl aufheben“ / „Alle auswählen“ (1.276.0, wie PC 1.0.340)
  const rowCount = p.items.filter((x) => x.foodId).length + p.extras.length + (Object.keys(p.quickValues).length ? 1 : 0);
  const noneOn = rowCount > 0 && p.items.filter((x) => x.foodId).every((x) => x.off) && p.extras.every((x) => x.off) && (!Object.keys(p.quickValues).length || p.quickOff);
  // Praxistest 21.12.2026 (wie PC 1.0.457): Häkchen gelten nur für Gericht/Split
  const bulk = rowCount > 1 ? `<div class="plt-bulk"><span class="muted small">Häkchen nur für Gericht/Split – eingetragen wird jede Zeile.</span><button type="button" class="linkbtn small" data-act="plt-check-all" data-arg="${noneOn ? "on" : "off"}">${noneOn ? "Alle anhaken" : "Häkchen entfernen"}</button></div>` : "";
  return `${bulk}<ul class="plt-list">${rows.join("") || `<li class="muted small plt-empty">Noch leer – oben suchen, „Wie immer?“ oder einen Favoriten antippen oder den Schnelleintrag nutzen.</li>`}</ul>
    ${!H.F().planAt ? splitHtml(p) : ""}
    ${dish}
    <div class="plt-sum"><div><span>kcal</span><b>${r0(t.kcal)}</b></div><div><span>Protein</span><b>${r1(t.protein)} g</b></div><div><span>KH</span><b>${r1(t.carbs)} g</b></div><div><span>Fett</span><b>${r1(t.fat)} g</b></div></div>
    <p class="muted small">davon ges. Fettsäuren ${r1(t.sat)} g · Zucker ${r1(t.sugar)} g · Ballaststoffe ${r1(t.fiber)} g · ${r0(t.kcal * 4.184)} kJ${t.mg ? ` · Koffein ${r0(t.mg)} mg` : ""}${t.supps ? ` · ${t.supps} Supplement${t.supps === 1 ? "" : "e"}` : ""}</p>`;
}

/** Karte „Mahlzeit erfassen“ (ersetzt „Schnell eintragen“ und die Suche). */
export function plateCardHtml() {
  const s = H.F();
  s._pltRender = (s._pltRender ?? 0) + 1;
  const p = P();
  const planned = Boolean(s.planAt);
  // Leerer Teller, Mahlzeit nicht selbst gewählt: nicht die schon belegte Mahlzeit vorschlagen,
  // sondern die nächste freie (Praxistest 21.12.2026, wie PC 1.0.457)
  if (!planned && !s.mealTypeTouched && plateEmpty(p)) s.mealType = H.freeMealKey(s.mealType);
  const { history, foods } = H.quickData();
  const usual = MB().usualMeals(history, s.mealType, H.today());
  const favs = QM.Q.favoriteFoods(history, H.today(), { limit: 10, key: s.mealType }).filter((x) => foods.has(x.foodId));
  const usualHtml = usual.length
    ? `<div class="plt-usual"><h4>Wie immer?</h4>${usual
        .map((u) => {
          const names = u.items.map((i) => foods.get(i.foodId)).filter(Boolean).map((f) => QM.Q.shortFoodName(f.name, 18));
          const kcal = u.items.reduce((a, i) => a + ((foods.get(i.foodId)?.energy_kcal ?? 0) * i.amount) / 100, 0);
          const on = Boolean(p.takenIds?.[u.key]) || p.taken === u.key;
          const inh = contentsHtml(`plt|${s.mealType}|${u.key}`, u.items, foods);
          return `<div class="plt-usual__item"><button class="plt-usual__card${on ? " is-taken" : ""}" data-act="plt-usual" data-arg="${esc(u.key)}"><span><b>${esc(u.label)}</b>${u.note ? ` <span class="muted">· ${esc(u.note)}</span>` : ""}<span class="muted small plt-usual__detail">${esc(names.join(", "))} · ${r0(kcal)} kcal</span></span><span class="plt-usual__act">${on ? "✓ Entfernen" : "+ Übernehmen"}</span></button>${inh.button}${inh.list}</div>`;
        })
        .join("")}</div>`
    : "";
  const favHtml = favs.length
    ? `<div class="chip-row">${favs
        .map((x) => {
          const f = foods.get(x.foodId);
          return `<button type="button" class="chip quick-fav" data-act="plt-fav" data-arg="${esc(f.id)}" data-hold="1" title="${esc(f.name)}">+ ${esc(QM.Q.shortFoodName(f.name))} <span class="muted">${esc(r1(x.amount))} ${esc(f.basis_unit)}</span></button>`;
        })
        .join("")}</div>`
    : "";
  const tab = planned ? "search" : p.tab;
  const tabs = planned
    ? ""
    : `<div class="plt-tabs" role="group" aria-label="Hinzufügen über"><button type="button" class="${tab === "search" ? "is-active" : ""}" aria-pressed="${tab === "search"}" data-act="plt-tab" data-arg="search">🔍 Suche</button><button type="button" class="${tab === "quick" ? "is-active" : ""}" aria-pressed="${tab === "quick"}" data-act="plt-tab" data-arg="quick">⚡ Schnelleintrag</button></div>`;
  // Suche (1.182.0): Suchfeld mit „Fertig“ und Teller-Zeile in einer Leiste, die im Suchmodus
  // oben unter dem Kopf stehen bleibt; Favoriten nur ohne Suchbegriff.
  const search = `<div class="plt-searchbar"><div class="plt-searchbar__row"><input id="food-q" type="search" placeholder="${planned ? "Lebensmittel oder Gericht suchen" : "Lebensmittel, Gericht, Supplement, Koffein …"}" value="${esc(s.query)}" autocomplete="off" enterkeyhint="search"><button type="button" class="btn sm plt-scan plt-newfood ${s.quickFood ? "is-active" : ""}" data-act="pqf-open" aria-expanded="${!!s.quickFood}" aria-label="Neues Lebensmittel anlegen (nicht in der Datenbank)" title="Neues Lebensmittel"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 8v8"/><path d="M8 12h8"/></svg></button>${planned ? "" : `<button type="button" class="btn sm plt-scan ${s.scanMenu ? "is-active" : ""}" data-act="plt-scan" aria-expanded="${!!s.scanMenu}" aria-label="Scannen: Strichcode, Mahlzeit-Foto mit KI oder Etikett" title="Scannen"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M7 12h10"/></svg></button>`}<button type="button" class="btn sm plt-searchbar__done" data-act="plt-search-done">Fertig</button></div>
      ${s.quickFood ? quickFoodHtml(s.quickFood) : ""}
      ${!planned && s.scanMenu ? scanMenuHtml() : ""}
      <div id="plt-mini" class="plt-mini" data-act="plt-search-done" role="button" aria-label="Zu den Mengen springen">${miniHtml(p)}</div></div>
      ${!planned ? valuesImportHtml(N.parseMealKey(s.mealType).name ?? N.mealLabel(s.mealType)) : ""}
      <div id="plt-favs" ${String(s.query ?? "").trim() ? "hidden" : ""}>${favHtml}</div>
      <div class="list" id="food-results">${H.foodResults(s.query, "plt-add")}</div>
      <div class="plt-search-extra">${H.foodDupHtml()}</div>`;
  queueMicrotask(syncSearchMode);
  return `<section class="card hl" id="quick-meal">
    <h3>${planned ? "Mahlzeit planen" : "Mahlzeit erfassen"}</h3>
    <div class="nf-grid plt-when"><div class="field"><label for="qm-meal">Mahlzeit (${esc(H.trackDayLabel())})</label><select id="qm-meal" data-ft="mealType">${H.mealOptions(s.mealType)}</select></div>
      ${planned || s.selected ? "" : H.timeFieldHtml("track", H.trackDate(), s.mealType)}</div>
    ${tabs}
    <div id="food-search" class="food-search">${tab === "search" ? search : quickFormHtml(p)}</div>
    ${usualHtml}
    <div class="plt-head" id="plt-head"><h4>${planned ? "Wird geplant" : "Wird eingetragen"}</h4></div>
    <div id="plt-plate">${plateHtml(p)}</div>
    ${H.timeHintHtml("plate")}
    <button class="btn primary block" data-act="plt-save" ${plateEmpty(p) ? "disabled" : ""}>${planned ? "Planen" : "Mahlzeit eintragen"}</button>
    ${plateEmpty(p) ? "" : `<button class="btn ghost block" data-act="plt-clear">Leeren</button>`}
  </section>`;
}

/**
 * Kurzmaske „Neues Lebensmittel“ unter der Suche (1.347.0, wie PC 1.0.409 Entwurf C): Name aus der
 * Suche, Marke, Werte je 100 g/ml, Zutaten, Portion, EAN. Ohne Werte als unvollständig gespeichert.
 */
function quickFoodHtml(q) {
  const d = q.draft;
  const e = q.errors ?? {};
  const err = (k) => (e[k] ? `<p class="err small">${esc(e[k])}</p>` : "");
  const field = (key, label, value, attrs = "") =>
    `<div class="field"><label for="pqf-${esc(key.replace(".", "-"))}">${esc(label)}</label><input id="pqf-${esc(key.replace(".", "-"))}" data-pqf="${esc(key)}" value="${esc(value)}" autocomplete="off" ${attrs}>${err(key.startsWith("v.") ? key.slice(2) : key)}</div>`;
  const values = D.quickFood.QUICK_FOOD_VALUES.map((f) => field(`v.${f.key}`, f.unit === f.label ? f.label : `${f.label} (${f.unit})`, d.values[f.key], 'inputmode="decimal"')).join("");
  return `<div class="pqf" id="pqf">
    <div class="pqf__head"><strong>Neues Lebensmittel</strong><button type="button" class="btn sm ghost" data-act="pqf-close" aria-label="Neues Lebensmittel schließen">✕</button></div>
    <p class="muted small">Werte je 100 ${esc(d.basisUnit)} – ohne Werte wird es zum Vervollständigen gemerkt.</p>
    <div class="nf-grid">${field("name", "Name", d.name)}${field("brand", "Marke", d.brand)}</div>
    <div class="plt-tabs pqf__basis" role="group" aria-label="Je 100"><button type="button" class="${d.basisUnit === "g" ? "is-active" : ""}" aria-pressed="${d.basisUnit === "g"}" data-act="pqf-basis" data-arg="g">je 100 g</button><button type="button" class="${d.basisUnit === "ml" ? "is-active" : ""}" aria-pressed="${d.basisUnit === "ml"}" data-act="pqf-basis" data-arg="ml">je 100 ml</button></div>
    <div class="nf-grid">${values}</div>
    <div class="field"><label for="pqf-ingredients">Zutaten</label><textarea id="pqf-ingredients" data-pqf="ingredients" rows="2">${esc(d.ingredients)}</textarea>${err("ingredients")}</div>
    <div class="nf-grid">${field("portionName", "Portion", d.portionName, 'placeholder="1 Riegel"')}${field("portionAmount", `Menge (${d.basisUnit})`, d.portionAmount, 'inputmode="decimal"')}</div>
    ${field("ean", "EAN (Strichcode)", d.ean, 'inputmode="numeric"')}
    ${q.message ? `<p class="err small">${esc(q.message)}</p>` : ""}
    <button type="button" class="btn primary block" data-act="pqf-save">Auf den Teller</button>
  </div>`;
}

/** Kurzzeile „Auf dem Teller“ in der Suchleiste (ohne Neuzeichnen aktualisiert). */
function miniHtml(p) {
  const { foods } = H.quickData();
  const n = p.items.length + p.extras.length + (Object.keys(p.quickValues).length ? 1 : 0);
  if (!n) return `<span class="muted small">Teller leer – Treffer antippen legt sie auf den Teller.</span>`;
  const t = totals(p, foods);
  const last = p.items.length ? p.items[p.items.length - 1] : null;
  const lf = last ? foods.get(last.foodId) : null;
  return `<span class="plt-mini__count">🍽 ${n}</span><span class="small plt-mini__text">${lf ? `${esc(QM.Q.shortFoodName(lf.name, 22))} ${esc(r1(num(last.amount)))} ${esc(lf.basis_unit)} · ` : ""}<b>${r0(t.kcal)} kcal</b> · E ${r1(t.protein)} g</span>`;
}

/** Suchmodus (body.is-searching) nur, solange gesucht wird. */
function syncSearchMode() {
  const q = document.getElementById("food-q");
  if (!q || (document.activeElement !== q && !q.value.trim())) document.body.classList.remove("is-searching");
}

/** Suche beenden: Feld leeren, Tastatur zu, zum Teller. */
function endSearch() {
  const s = H.F();
  s.query = "";
  document.getElementById("food-q")?.blur();
  document.body.classList.remove("is-searching", "is-typing");
  H.X.rerender();
  requestAnimationFrame(() => document.getElementById("plt-head")?.scrollIntoView({ block: "start", behavior: "smooth" }));
  // Schließt dabei die Tastatur, bricht iOS das Gleiten ab: danach einmal nachsetzen (1.388.0)
  setTimeout(() => {
    const head = document.getElementById("plt-head");
    const y = head?.getBoundingClientRect().top;
    if (y !== undefined && (y < 0 || y > window.innerHeight * 0.5) && !document.body.classList.contains("is-typing")) head.scrollIntoView({ block: "start" });
  }, 700);
}

// Antippen in der Suche lässt das Suchfeld (und die Tastatur) offen und markiert den Treffer kurz.
// Unter Node (Tests) gibt es kein Dokument – dann werden keine Ereignisse angemeldet (1.185.0)
const DOC = typeof document !== "undefined" ? document : null;
const KEEP_FOCUS = "#quick-meal .plt-searchbar button, #quick-meal #food-results .item, #quick-meal #plt-favs .chip";
for (const type of ["mousedown", "pointerdown"]) {
  DOC?.addEventListener(type, (ev) => {
    if (document.activeElement?.id === "food-q" && ev.target.closest?.(KEEP_FOCUS)) ev.preventDefault();
  });
}
// „Suchen“ auf der Tastatur: Tastatur zu, die Treffer bekommen den ganzen Bildschirm
DOC?.addEventListener("keydown", (ev) => {
  if (ev.key === "Enter" && ev.target?.id === "food-q" && ev.target.closest("#quick-meal")) {
    ev.preventDefault();
    ev.target.blur();
  }
});
DOC?.addEventListener(
  "click",
  (ev) => {
    const hit = ev.target.closest?.("#quick-meal #food-results .item, #quick-meal #plt-favs .chip");
    if (!hit) return;
    hit.classList.add("is-added");
    setTimeout(() => hit.classList.remove("is-added"), 900);
  },
  true,
);

const refreshPlate = () => {
  const box = document.getElementById("plt-plate");
  if (!box) return H.X.rerender();
  box.innerHTML = plateHtml(P());
  const mini = document.getElementById("plt-mini");
  if (mini) mini.innerHTML = miniHtml(P());
  const btn = document.querySelector('[data-act="plt-save"]');
  if (btn) btn.disabled = plateEmpty(P());
};

/**
 * Neuen Stand in die vorhandenen Elemente übertragen, ohne das Feld zu ersetzen, in dem gerade getippt
 * wird (sonst schließt die Tastatur). Nur Texte, Feldwerte und geänderte Teile (1.388.0).
 */
function syncNodes(old, next) {
  const a = [...old.childNodes];
  const b = [...next.childNodes];
  if (a.length !== b.length || a.some((x, i) => x.nodeName !== b[i].nodeName)) {
    if (!old.contains(document.activeElement)) old.replaceChildren(...b);
    return;
  }
  a.forEach((x, i) => {
    const y = b[i];
    if (x.nodeType === 3) {
      if (x.nodeValue !== y.nodeValue) x.nodeValue = y.nodeValue;
    } else if (x.nodeName === "INPUT") {
      if (x !== document.activeElement && x.type === "text" && x.value !== y.value) x.value = y.value;
    } else syncNodes(x, y);
  });
}

/** Mengen getippt: kcal, Nährwerte und Summe sofort neu, das Feld behält den Fokus (1.388.0). */
function refreshValues() {
  const box = document.getElementById("plt-plate");
  if (!box) return;
  const next = document.createElement("div");
  next.innerHTML = plateHtml(P());
  syncNodes(box, next);
  const mini = document.getElementById("plt-mini");
  if (mini) mini.innerHTML = miniHtml(P());
}

// ------------------------------------------------------------------ Teller füllen

/** Lebensmittel mit Startmenge (übliche Menge) hinzufügen bzw. erhöhen. */
export function addFood(foodId, amount = null) {
  const { history, foods } = H.quickData();
  const f = foods.get(foodId);
  if (!f) return;
  const p = P();
  const a = amount ?? H.startAmount(f, history);
  const same = p.items.find((i) => i.foodId === foodId && !i.dish);
  if (same) same.amount = r1(num(same.amount) + a);
  else p.items.push({ foodId, amount: r1(a) });
  p.recipeDone = "";
}

function addExtras(list) {
  const p = P();
  for (const x of list) {
    const same = x.dish ? null : p.extras.find((y) => y.kind === x.kind && !y.dish && (x.kind === "supplement" ? y.supplementId === x.supplementId : y.drinkId === x.drinkId));
    if (same && x.kind === "supplement") same.amount = r1(num(same.amount) + num(x.amount));
    else if (same) same.portions = r1(num(same.portions) + num(x.portions));
    else p.extras.push(x);
  }
}

function addRecipe(r) {
  const factor = r.servings > 0 ? 1 / r.servings : 1;
  const { foods } = H.quickData();
  const p = P();
  // 1.266.1 (wie PC 1.0.330): als ein Gericht – eine Zeile unter „Wird eingetragen“, Zutaten aufklappbar
  const dish = { key: H.X.uuid(), name: r.name, portions: 1 };
  for (const i of r.items) if (foods.has(i.foodId)) p.items.push({ foodId: i.foodId, amount: r1(i.amount * factor), dish });
  if (!H.F().planAt) addExtras(r.supplements.map((x) => ({ kind: "supplement", supplementId: x.supplementId, amount: r1(x.amount * factor), dish })));
  p.recipeDone = "";
  H.X.toast(`„${r.name}“ (1 Portion) auf den Teller gelegt.`);
}

// ------------------------------------------------------------------ Gericht als eine Zeile (1.266.1, wie PC 1.0.330)

const sameDish = (d, key) => Boolean(d) && d.key === key;
/** Portionen eines Gerichts ändern: alle Mengen im Verhältnis neu / alt umrechnen. */
function scaleDish(p, key, portions) {
  const old = p.items.find((i) => sameDish(i.dish, key))?.dish ?? p.extras.find((x) => sameDish(x.dish, key))?.dish;
  if (!old || !(portions > 0) || !(old.portions > 0) || portions > 1000) return false;
  const f = portions / old.portions;
  const dish = { ...old, portions: Math.round(portions * 1000) / 1000 };
  const sc = (t, d) => String(Math.round(num(t) * f * 10 ** d) / 10 ** d).replace(".", ",");
  for (const it of p.items) if (sameDish(it.dish, key)) Object.assign(it, { dish, amount: sc(it.amount, 1) });
  for (const x of p.extras) if (sameDish(x.dish, key)) Object.assign(x, { dish, amount: sc(x.amount, 3) });
  return true;
}
/** Gericht entfernen bzw. in einzelne Zeilen auflösen. */
function dropDish(p, key, keepRows = false) {
  if (keepRows) {
    for (const it of p.items) if (sameDish(it.dish, key)) it.dish = null;
    for (const x of p.extras) if (sameDish(x.dish, key)) x.dish = null;
  } else {
    p.items = p.items.filter((i) => !sameDish(i.dish, key));
    p.extras = p.extras.filter((x) => !sameDish(x.dish, key));
  }
  delete p.dishOpen?.[key];
  delete p.dishText?.[key];
}

/** Schnelleintrag übernehmen; false = Pflichtfelder fehlen. */
function takeQuick() {
  const p = P();
  const c = MB().checkQuick(p.quick, true);
  if (!c.ok) {
    p.tried = true;
    return false;
  }
  for (const [k, v] of Object.entries(c.values)) p.quickValues[k] = Math.round(((p.quickValues[k] ?? 0) + v) * 1000) / 1000;
  if (p.quick.name.trim()) p.quickNames.push(p.quick.name.trim());
  p.quick = MB().emptyQuickForm();
  p.tried = false;
  return true;
}

// ------------------------------------------------------------------ Speichern

/**
 * Teller-Inhalt in eine Mahlzeit eintragen (Lebensmittel, Schnelleintrag, Supplemente, Koffein). Gemeinsam für
 * „Eintragen“ und „Split Meal“ (1.265.0). Gibt die Teile für die Meldung zurück (ohne Lebensmittel).
 */
async function storePlate({ date, mealKey, time, items, quickValues, extras }) {
  const s = H.F();
  const X = H.X;
  const caffeine = extras.filter((x) => x.kind === "caffeine");
  const opts = { uuid: () => X.uuid(), now: new Date() };
  let mealId;
  if (items.length) {
    const meal = N.addToMeal(X.S.catalog, s.local, { date, mealType: mealKey, items, time: time || null }, opts);
    mealId = meal.row.id;
  } else {
    mealId = N.ensureMeal(X.S.catalog, s.local, date, mealKey, opts);
    const row = s.local.meals[mealId]?.row;
    if (row && time && !row.time) row.time = time;
  }
  await H.persist();
  let db = buildDb();
  const parts = [];
  // Schnelleintrag: Nährwerte der Mahlzeit (zu vorhandenen addiert)
  if (Object.keys(quickValues).length) {
    const target = { kind: "meal", mealId };
    const values = { ...FT.currentValues(db, target).values };
    for (const [k, v] of Object.entries(quickValues)) values[k] = Math.round(((values[k] ?? 0) + v) * 1000) / 1000;
    X.S.fast = FT.normFast(X.S.fast);
    FT.saveFast(db, X.S.fast, target, values, "", { ...opts, knownKeys: new Set(nutrientCatalog(db).nutrients.map((n) => n.key)), pcIds: FT.pcFastIds(X.S.catalog) });
    await X.store.set("fast", X.S.fast);
    parts.push("Schnelleintrag");
  }
  // Supplemente als Einnahme zur Mahlzeit
  const supps = extras.filter((x) => x.kind === "supplement");
  if (supps.length) {
    db = buildDb();
    const draft = { ...SP.emptyDraft(date, `meal:${mealId}`, time), items: supps.map((x) => ({ id: null, supplementId: x.supplementId, amount: x.amount, ...(x.dish ? { dish: x.dish } : {}) })) };
    SP.saveIntake(db, X.S.supp, draft, { ...opts, timingLabel: N.mealLabel(mealKey), ensureMeal: (d, t) => N.ensureMeal(X.S.catalog, s.local, d, t, opts) });
    await X.store.set("supp", X.S.supp);
    parts.push(`${supps.length} Supplement${supps.length === 1 ? "" : "e"}`);
  }
  // Koffein zur Uhrzeit der Mahlzeit
  let mg = 0;
  for (const x of caffeine) {
    const c = caffeineOf(x);
    if (!c || c.mg < 1) continue;
    CF.addIntake(X.S.catalog, X.S.caffeine, { date, time, drinkId: x.drinkId, label: c.label, ml: c.ml, mg: c.mg }, opts);
    mg += c.mg;
  }
  if (mg) {
    await X.store.set("caffeine", X.S.caffeine);
    parts.push(`${mg} mg Koffein`);
  }
  await H.persist();
  return parts;
}

async function save(skipTime = false, lead = "") {
  const s = H.F();
  const X = H.X;
  const p = P();
  if (!s.planAt && !MB().quickIsEmpty(p.quick) && !takeQuick()) {
    p.tab = "quick";
    X.toast("Schnelleintrag: bitte Fett, Kohlenhydrate und Protein eintragen (0 ist erlaubt) oder die Felder leeren.", true);
    return X.rerender();
  }
  const { foods } = H.quickData();
  const items = [];
  for (const it of p.items) {
    const a = num(it.amount);
    if (!(a > 0 && a <= 10000)) return X.toast(`${foods.get(it.foodId)?.name ?? "Eintrag"}: bitte eine Menge zwischen 0 und 10.000 eingeben.`, true);
    items.push(it.dish ? { foodId: it.foodId, amount: a, dish: it.dish } : { foodId: it.foodId, amount: a });
  }
  if (s.planAt) {
    if (!items.length) return X.toast("Bitte mindestens ein Lebensmittel wählen.", true);
    const ok = await H.planItems(items, s.mealType, `${items.length} Lebensmittel`);
    s.plate = emptyPlate();
    return ok;
  }
  const date = H.trackDate();
  const known = N.mealTimeFor(X.S.catalog, s.local, date, s.mealType);
  let time = String(s.time ?? "").trim() || known || H.defaultTime(date);
  const caffeine = p.extras.filter((x) => x.kind === "caffeine");
  if (!time && !skipTime) {
    s.askTime = "plate";
    return X.rerender();
  }
  if (!time && caffeine.length) return X.toast("Für Koffein bitte eine Uhrzeit angeben.", true);
  s.askTime = null;
  try {
    const parts = await storePlate({ date, mealKey: s.mealType, time, items, quickValues: p.quickValues, extras: p.extras });
    // „Mahlzeit eintragen“ speichert (1.373.0, wie PC 1.0.449): offenen Nutrition-Entwurf mit übernehmen
    await ND.saveDraft();
    const label = [items.length ? `${items.length} Lebensmittel` : "", ...parts].filter(Boolean).join(" · ");
    X.toast(`${lead ? `${lead} · ` : ""}Eingetragen bei ${N.mealLabel(s.mealType)}: ${label}`);
  } catch (e) {
    X.toast(e.message, true);
    return X.rerender();
  }
  s.plate = emptyPlate();
  s.query = "";
  if (s.returnTo) {
    const to = s.returnTo;
    if (to === "diary") {
      X.S.diaryFocus = s.mealType;
      X.S.mealOpen = { ...(X.S.mealOpen ?? {}), [s.mealType]: true };
    }
    s.returnTo = null;
    s.trackDate = null;
    return X.go(to);
  }
  X.rerender();
}

// ------------------------------------------------------------------ Aktionen und Eingaben

/**
 * Scanner direkt aus dem Suchfeld (1.229.0, wie PC 1.0.298): Strichcode, Mahlzeit-Foto mit KI und
 * Etikett an einer Stelle. Was gefunden oder angelegt wird, steht danach zum Eintragen bereit.
 */
function scanMenuHtml() {
  return `<div class="plt-scanmenu" role="group" aria-label="Scannen">
      <button type="button" class="btn" data-act="food-barcode-live">Strichcode scannen</button>
      <label class="btn" for="scan-ai">Mahlzeit-Foto mit KI</label><input id="scan-ai" type="file" accept="image/*" capture="environment" hidden>
      <label class="btn" for="scan-label">Etikett scannen</label><input id="scan-label" type="file" accept="image/*" capture="environment" hidden>
      <label class="btn" for="scan-values">Nährwerte aus Bild oder Video (Y-Tracking)</label><input id="scan-values" type="file" accept="image/*,video/*" multiple hidden>
      <p class="muted small card__note">Gefunden oder neu angelegt → Menge wählen → eintragen. Das Mahlzeit-Foto geht erst nach „Mit KI erkennen“ an Google (eigener Gemini-Schlüssel).</p>
    </div>`;
}

// ------------------------------------------------------------------ Kästchen und Split Meal (1.265.0)

const SPL = () => D.mealSplit;
const checkHtml = (key, on, label) =>
  `<input type="checkbox" class="plt-row__check" data-pltc="${key}" ${on ? "checked" : ""} aria-label="${esc(label)} auswählen (Gericht, Split Meal)">`;

/** Angehakte Zeilen mit Schlüssel (wie data-arg), Name und kcal der ganzen Zeile. */
function chosenRows(p) {
  const { foods } = H.quickData();
  const ix = extraIndex();
  const rows = [];
  p.items.forEach((it, i) => {
    if (it.off) return;
    const f = foods.get(it.foodId);
    const a = num(it.amount);
    rows.push({ key: `i|${i}`, label: f ? N.foodLabel(f) : "Lebensmittel", kcal: f && a ? (f.energy_kcal * a) / 100 : 0 });
  });
  if (Object.keys(p.quickValues).length && !p.quickOff) rows.push({ key: "q|0", label: p.quickNames.join(", ") || "Schnelleintrag", kcal: p.quickValues.energy ?? 0 });
  p.extras.forEach((x, i) => {
    if (x.off) return;
    if (x.kind === "caffeine") rows.push({ key: `x|${i}`, label: caffeineOf(x)?.label ?? "Getränk", kcal: 0 });
    else rows.push({ key: `x|${i}`, label: ix.supplements.get(x.supplementId)?.name ?? "Supplement", kcal: 0 });
  });
  return rows;
}

function splitShares(p, rows) {
  const keys = rows.map((r) => r.key);
  return SPL().splitShares(keys, new Set(keys), p.splitMaster, p.splitOver);
}

function splitSummary(p, rows) {
  const sh = splitShares(p, rows);
  const part = rows.reduce((s, r) => s + (r.kcal * (sh[r.key] ?? 0)) / 100, 0);
  const all = rows.reduce((s, r) => s + r.kcal, 0);
  const when = `${p.splitDate ? ` am ${D.formatDate(p.splitDate)}` : ""}${SPL().validSplitTime(p.splitTime ?? "") ? ` um ${p.splitTime} Uhr` : ""}`;
  return `Split Meal${when}: ${r0(part)} kcal · hier bleiben ${r0(Math.max(0, all - part))} kcal`;
}

function splitHtml(p) {
  const rows = chosenRows(p);
  if (!rows.length) return "";
  // 1.358.0 (wie PC 1.0.421): Split Meal halb so breit, daneben „Meal teilen“
  if (!p.splitOpen)
    return `<div class="plt-pair"><button class="btn plt-dish-open" data-act="plt-split-open">✂️ Split Meal</button><button class="btn plt-dish-open" data-act="plt-share-open" ${shareRows(p).length ? "" : "disabled"}>↗ Meal teilen</button></div>${shareHtml(p)}`;
  const sh = splitShares(p, rows);
  return `<div class="plt-dish plt-split">
    <div class="plt-split__row plt-split__row--master"><label for="plt-split-master">Anteil fürs Split Meal</label><input id="plt-split-master" type="range" min="0" max="100" step="${SPL().SPLIT_STEP}" value="${p.splitMaster}" data-plts="master"><b id="plt-split-pm">${p.splitMaster} %</b></div>
    ${rows
      .map(
        (r, n) => `<div class="plt-split__row"><label for="plt-split-${n}" class="plt-split__name">${esc(r.label)}</label><input id="plt-split-${n}" type="range" min="0" max="100" step="${SPL().SPLIT_STEP}" value="${sh[r.key]}" data-plts="${r.key}"><span class="plt-split__pct" data-plts-pct="${r.key}">${sh[r.key]} %</span></div>`,
      )
      .join("")}
    <div class="plt-dish__grid"><label for="plt-split-date">Tag</label><label for="plt-split-time">Uhrzeit</label>
      <input id="plt-split-date" type="date" data-pltd="splitDate" value="${esc(p.splitDate)}"><input id="plt-split-time" type="time" data-pltd="splitTime" value="${esc(p.splitTime)}"></div>
    <p class="muted small" id="plt-split-sum">${esc(splitSummary(p, rows))}</p>
    <div class="row"><button class="btn sm" data-act="plt-split-cancel">Abbrechen</button><button class="btn sm primary" data-act="plt-split-run">Split Meal anlegen und eintragen</button></div></div>`;
}

// ------------------------------------------------------------------ Meal teilen / Geteilte Mahlzeit öffnen (1.358.0, wie PC 1.0.421)

/** Angehakte Lebensmittel mit Menge in g/ml */
function shareRows(p) {
  const { foods } = H.quickData();
  return p.items.filter((i) => !i.off).flatMap((i) => {
    const food = foods.get(i.foodId);
    const amount = num(i.amount);
    return food && amount > 0 ? [{ food, amount }] : [];
  });
}

const shareName = () => `${N.mealLabel(H.F().mealType)} ${D.formatDate(H.trackDate())}`;
const sharePayload = (p) => RS.buildMealShare(shareRows(p), shareName(), H.today());

/** Fenster „Meal teilen“: Datei oder Text */
function shareHtml(p) {
  if (!p.shareOpen) return "";
  const n = shareRows(p).length;
  const skipped = (Object.keys(p.quickValues).length && !p.quickOff ? 1 : 0) + p.extras.filter((x) => !x.off).length;
  return `<section class="card dialog-card meal-share" role="dialog" aria-labelledby="meal-share-title"><h3 id="meal-share-title">Meal teilen</h3>
    <p class="small muted">${n === 1 ? "1 Lebensmittel" : `${n} Lebensmittel`} aus „${esc(shareName())}“ mit Mengen und Nährwerten.${skipped ? ` ${skipped === 1 ? "1 angehakte Zeile" : `${skipped} angehakte Zeilen`} (Schnelleintrag, Supplemente oder Koffein) ${skipped === 1 ? "geht" : "gehen"} nicht mit.` : ""}</p>
    <button class="btn block meal-share__choice" data-act="plt-share-file"><b>Als Datei teilen</b><small>genau: alle Nährwerte gehen mit – für JSP OS</small></button>
    <button class="btn block meal-share__choice" data-act="plt-share-text"><b>Als Text kopieren</b><small>für jede App – Werte kommen aus der Datenbank des Empfängers</small></button>
    ${p.shareMsg ? `<p class="ok-note small" role="status">${p.shareMsg}</p>` : ""}
    <button class="btn block ghost" data-act="plt-share-close">Schließen</button></section>`;
}

/** Knopf „Geteilte Mahlzeit öffnen“ und die Vorschau (Freitext-Karte) */
export function sharedOpenHtml() {
  const o = H.F().sharedMeal;
  const btn = `<label class="btn block" for="qm-shared-file">⇩ Geteilte Mahlzeit öffnen</label><input id="qm-shared-file" type="file" hidden>`;
  if (!o) return btn;
  const rows = o.payload.recipes.flatMap((r) =>
    r.items.map((i) => {
      const f = o.payload.foods[i.food];
      const per = r.kind === "recipe" && r.servings > 0 ? r.servings : 1;
      return `<li><span>${esc(f.name)}${f.brand ? ` (${esc(f.brand)})` : ""}</span><span class="muted">${r1(i.amount / per)} ${esc(f.basisUnit)} · ${r0((f.energyKcal * i.amount) / 100 / per)} kcal</span></li>`;
    }),
  );
  const plan = o.plan;
  return `${btn}<section class="card dialog-card meal-share" role="dialog" aria-labelledby="shared-meal-title"><h3 id="shared-meal-title">Geteilte Mahlzeit</h3>
    <p><strong>${esc(o.payload.recipes.map((r) => r.name).join(", "))}</strong>${o.payload.createdAt ? `<span class="muted small"> · geteilt am ${esc(o.payload.createdAt)}</span>` : ""}</p>
    <ul class="meal-share__rows">${rows.join("")}</ul>
    <p class="muted small">${plan.neueLebensmittel.length ? `Neu angelegt mit den mitgeschickten Nährwerten: ${esc(plan.neueLebensmittel.map((f) => f.name).join(", "))}.` : "Alle Lebensmittel sind schon in deiner Datenbank."}${plan.bekannteLebensmittel ? ` ${plan.bekannteLebensmittel} vorhandene ${plan.bekannteLebensmittel === 1 ? "wird" : "werden"} nur verknüpft.` : ""}</p>
    <button class="btn block primary" data-act="qm-shared-take">In diese Mahlzeit übernehmen</button>
    <button class="btn block" data-act="qm-shared-recipe">Als Gericht speichern</button>
    <button class="btn block ghost" data-act="qm-shared-cancel">Abbrechen</button></section>`;
}

/** Datei gewählt (Change-Ereignis) */
export function sharedFileChange(el) {
  if (el.id !== "qm-shared-file") return false;
  const file = el.files?.[0];
  el.value = "";
  if (file) void readSharedMeal(file);
  return true;
}

async function readSharedMeal(file) {
  const s = H.F();
  try {
    const payload = RS.parseShare(await file.text());
    const db = buildDb();
    const names = [...Object.values(s.local.recipes ?? {}).map((r) => r.row?.name ?? ""), ...(H.X.S.catalog?.nutrition?.recipeNames ?? [])];
    s.sharedMeal = { payload, plan: RS.planImport(payload, N.allFoods(H.X.S.catalog, s.local).values(), names, (db.supplements ?? new Map()).values()) };
  } catch (e) {
    s.sharedMeal = null;
    H.X.toast(e.message, true);
  }
  H.X.rerender();
  requestAnimationFrame(() => document.getElementById("shared-meal-title")?.closest("section")?.scrollIntoView({ block: "center", behavior: "smooth" }));
}

const sharedActions = {
  "plt-share-open": () => {
    const p = P();
    p.shareOpen = true;
    p.shareMsg = "";
    refreshPlate();
  },
  "plt-share-close": () => {
    P().shareOpen = false;
    refreshPlate();
  },
  "plt-share-text": async () => {
    const p = P();
    try {
      await navigator.clipboard.writeText(RS.shareText(sharePayload(p)));
      p.shareMsg = "Text kopiert – in jede App einfügen. In JSP OS ins Freitext-Feld einfügen und „Erkennen“.";
    } catch (e) {
      p.shareMsg = esc(`Kopieren nicht möglich: ${e.message}`);
    }
    refreshPlate();
  },
  "plt-share-file": async () => {
    const p = P();
    const name = RS.shareFileName([{ name: shareName() }]);
    const blob = new Blob([JSON.stringify(sharePayload(p), null, 2)], { type: "application/json" });
    const file = new File([blob], name, { type: "application/json" });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: name });
        p.shareMsg = "Datei weitergegeben. In JSP OS unter Nutrition → „Geteilte Mahlzeit öffnen“.";
        return refreshPlate();
      } catch (e) {
        if (e.name === "AbortError") {
          p.shareMsg = "Abgebrochen.";
          return refreshPlate();
        }
      }
    }
    p.shareMsg = `Die Datei ist bereit – zum Öffnen oder Sichern antippen: <a href="${URL.createObjectURL(blob)}" download="${esc(name)}">${esc(name)}</a>`;
    refreshPlate();
  },
  "qm-shared-cancel": () => {
    H.F().sharedMeal = null;
    H.X.rerender();
  },
  "qm-shared-take": async () => {
    const s = H.F();
    const o = s.sharedMeal;
    if (!o) return;
    try {
      const { idOf, newFoods } = RS.ensureFoods(H.X.S.catalog, s.local, o.payload, { uuid: () => H.X.uuid(), now: new Date() });
      await H.persist();
      let n = 0;
      for (const r of o.payload.recipes) {
        const per = r.kind === "recipe" && r.servings > 0 ? r.servings : 1;
        for (const i of r.items) {
          const id = idOf(i.food);
          if (!id) throw new Error(`„${o.payload.foods[i.food].name}“ konnte nicht angelegt werden.`);
          P().items.push({ foodId: id, amount: r1(i.amount / per) });
          n += 1;
        }
      }
      s.sharedMeal = null;
      H.X.toast(`${n} Lebensmittel übernommen – Mengen kannst du im Teller anpassen.${newFoods ? ` ${newFoods} neu angelegt.` : ""}`);
    } catch (e) {
      H.X.toast(e.message, true);
    }
    H.X.rerender();
  },
  "qm-shared-recipe": async () => {
    const s = H.F();
    const o = s.sharedMeal;
    if (!o) return;
    try {
      const res = RS.importShare(H.X.S.catalog, s.local, o.payload, buildDb().supplements ?? new Map(), { uuid: () => H.X.uuid(), now: new Date() });
      await H.persist();
      s.sharedMeal = null;
      H.X.toast(`„${res.names[0] ?? ""}“ unter Gerichte gespeichert${res.newFoods ? `, ${res.newFoods} Lebensmittel neu angelegt` : ""}.`);
    } catch (e) {
      H.X.toast(e.message, true);
    }
    H.X.rerender();
  },
};

/** Namen der Mahlzeiten eines Tages (Handy und PC) – für die Nummer des nächsten Split Meal. */
function mealNamesOn(date) {
  const s = H.F();
  const own = Object.values(s.local.meals).filter((m) => m.row.date === date).map((m) => m.row.name);
  const pc = (H.X.S.catalog?.nutrition?.meals ?? []).filter((m) => m.date === date).map((m) => m.name);
  return [...own, ...pc];
}

/** Split Meal anlegen: Anteil in die neue Mahlzeit, der Rest wird wie gewohnt eingetragen. */
async function runSplit() {
  const p = P();
  const s = H.F();
  const X = H.X;
  const rows = chosenRows(p);
  const sh = splitShares(p, rows);
  const date = String(p.splitDate ?? "").trim();
  const time = String(p.splitTime ?? "").trim();
  if (!date) return X.toast("Bitte einen Tag fürs Split Meal wählen.", true);
  if (!SPL().validSplitTime(time)) return X.toast("Bitte eine Uhrzeit fürs Split Meal wählen.", true);
  if (!Object.values(sh).some((v) => v > 0)) return X.toast("Bitte mindestens bei einer Zeile mehr als 0 % wählen.", true);
  if (!MB().quickIsEmpty(p.quick)) return X.toast("Bitte den Schnelleintrag zuerst übernehmen oder leeren, dann Split Meal.", true);
  const partItems = [];
  const restItems = [];
  for (const [i, it] of p.items.entries()) {
    const pct = sh[`i|${i}`] ?? 0;
    if (pct <= 0) {
      restItems.push(it);
      continue;
    }
    const a = num(it.amount);
    if (!a) return X.toast("Bitte zuerst bei allen Lebensmitteln eine Menge eingeben.", true);
    const sp = SPL().splitAmount(a, pct, 1);
    const dd = SPL().splitDish(it.dish, pct);
    if (sp.part >= SPL().MIN_FOOD_AMOUNT) partItems.push(dd.part ? { foodId: it.foodId, amount: sp.part, dish: dd.part } : { foodId: it.foodId, amount: sp.part });
    if (sp.rest >= SPL().MIN_FOOD_AMOUNT) restItems.push({ ...it, amount: r1(sp.rest), dish: dd.rest });
  }
  const qpct = sh["q|0"] ?? 0;
  const qs = SPL().splitValues(p.quickValues, qpct);
  const partQuick = qpct > 0 ? qs.part : {};
  const restQuick = qpct > 0 ? qs.rest : p.quickValues;
  const partExtras = [];
  const restExtras = [];
  for (const [i, x] of p.extras.entries()) {
    const pct = sh[`x|${i}`] ?? 0;
    if (pct <= 0) {
      restExtras.push(x);
      continue;
    }
    const sp = SPL().splitAmount(num(x.kind === "caffeine" ? x.portions : x.amount), pct, 2);
    const txt = (v) => String(v).replace(".", ",");
    if (x.kind === "caffeine") {
      if (sp.part > 0) partExtras.push({ ...x, portions: txt(sp.part) });
      if (sp.rest > 0) restExtras.push({ ...x, portions: txt(sp.rest) });
    } else {
      const dd = SPL().splitDish(x.dish, pct);
      if (sp.part > 0) partExtras.push({ ...x, amount: txt(sp.part), dish: dd.part });
      if (sp.rest > 0) restExtras.push({ ...x, amount: txt(sp.rest), dish: dd.rest });
    }
  }
  if (!partItems.length && !Object.keys(partQuick).length && !partExtras.length) return X.toast("Der Anteil ist zu klein – bitte mehr Prozent wählen.", true);
  const name = SPL().nextSplitMealName(mealNamesOn(date));
  let label;
  try {
    const parts = await storePlate({ date, mealKey: N.extraKey(name), time, items: partItems, quickValues: partQuick, extras: partExtras });
    label = `${name} am ${D.formatDate(date)} um ${time} Uhr: ${[partItems.length ? `${partItems.length} Lebensmittel` : "", ...parts].filter(Boolean).join(" · ") || "eingetragen"}`;
  } catch (e) {
    X.toast(`Split Meal nicht angelegt: ${e.message}`, true);
    return X.rerender();
  }
  p.items = restItems;
  p.quickValues = restQuick;
  if (!Object.keys(restQuick).length) p.quickNames = [];
  p.extras = restExtras;
  p.splitOpen = false;
  p.splitOver = {};
  if (plateEmpty(p)) {
    X.toast(`${label} · hier blieb nichts übrig.`);
    s.plate = emptyPlate();
    return X.rerender();
  }
  return save(true, label);
}

export const plateActions = {
  ...sharedActions,
  ...valuesImportActions,
  // Neues Lebensmittel aus der Suche (1.347.0, wie PC 1.0.409)
  "pqf-open": () => {
    const s = H.F();
    s.quickFood = s.quickFood ? null : { draft: D.quickFood.emptyQuickFood(String(s.query ?? "")), errors: {}, message: "" };
    H.X.rerender();
    if (s.quickFood) requestAnimationFrame(() => document.getElementById("pqf-name")?.focus());
  },
  "pqf-close": () => {
    H.F().quickFood = null;
    H.X.rerender();
  },
  "pqf-basis": (el) => {
    const q = H.F().quickFood;
    if (!q) return;
    q.draft.basisUnit = el.dataset.arg === "ml" ? "ml" : "g";
    H.X.rerender();
  },
  "pqf-save": async () => {
    const s = H.F();
    const q = s.quickFood;
    if (!q) return;
    const r = N.quickFoodForm(q.draft, D.quickFood);
    if (!r.ok) {
      q.errors = r.errors;
      q.message = "Bitte die markierten Felder prüfen.";
      return H.X.rerender();
    }
    const res = N.saveFood(H.X.S.catalog, s.local, r.form, { uuid: () => H.X.uuid(), now: new Date() });
    if (!res.ok) {
      q.errors = res.errors;
      q.message = "Bitte die markierten Felder prüfen.";
      return H.X.rerender();
    }
    await H.persist();
    s.quickFood = null;
    addFood(res.food.id);
    H.X.toast(r.incomplete ? `„${res.food.name}“ angelegt – die Nährwerte fehlen noch (Hinweis unter Nutrition und in der Overview).` : `„${res.food.name}“ angelegt und auf den Teller gelegt.`);
    H.X.rerender();
  },
  "plt-scan": () => {
    const s = H.F();
    s.scanMenu = !s.scanMenu;
    H.X.rerender();
  },
  "plt-add": (el, amount) => {
    addFood(el.dataset.arg, typeof amount === "number" ? amount : null);
    refreshPlate();
  },
  "plt-fav": (el) => {
    if (el.dataset.held) {
      delete el.dataset.held; // lange gedrückt: Menge ist schon geöffnet
      return;
    }
    addFood(el.dataset.arg);
    refreshPlate();
  },
  "plt-extra": (el) => {
    const [kind, ...rest] = el.dataset.arg.split(":");
    const id = rest.join(":");
    const ix = extraIndex();
    if (kind === "r") {
      const r = ix.recipes.find((x) => x.id === id);
      if (r) addRecipe(r);
    } else if (kind === "s") {
      const sp = ix.supplements.get(id);
      if (sp) addExtras([{ kind: "supplement", supplementId: sp.id, amount: r1(SP.startAmount(sp)) }]);
    } else if (kind === "k") {
      const st = ix.stacks.find((x) => x.id === id);
      if (st) addExtras(st.items.map((i) => ({ kind: "supplement", supplementId: i.supplementId, amount: r1(i.amount) })));
    } else if (kind === "c") addExtras([{ kind: "caffeine", drinkId: id, portions: "1" }]);
    refreshPlate();
  },
  "plt-tab": (el) => {
    P().tab = el.dataset.arg === "quick" ? "quick" : "search";
    H.X.rerender();
  },
  "plt-usual": (el) => {
    const p = P();
    const key = el.dataset.arg;
    p.takenIds = p.takenIds ?? {};
    // Nochmal antippen nimmt den Vorschlag wieder vom Teller (1.182.0)
    if (p.taken === key || p.takenIds[key]) {
      const ids = new Set(p.takenIds[key] ?? []);
      p.items = p.items.filter((x) => !ids.has(x.foodId));
      delete p.takenIds[key];
      if (p.taken === key) p.taken = null;
    } else {
      const { history, foods } = H.quickData();
      const u = MB().usualMeals(history, H.F().mealType, H.today()).find((x) => x.key === key);
      if (!u) return;
      const added = [];
      for (const i of u.items)
        if (foods.has(i.foodId) && !p.items.some((x) => x.foodId === i.foodId)) {
          p.items.push({ foodId: i.foodId, amount: r1(i.amount) });
          added.push(i.foodId);
        }
      p.takenIds[key] = added;
      p.taken = key;
    }
    // ohne Neuzeichnen: Seite springt nicht
    for (const card of document.querySelectorAll(".plt-usual__card")) {
      const on = Boolean(p.takenIds[card.dataset.arg]);
      card.classList.toggle("is-taken", on);
      const act = card.querySelector(".plt-usual__act");
      if (act) act.textContent = on ? "✓ Entfernen" : "+ Übernehmen";
    }
    refreshPlate();
  },
  "plt-search-done": () => endSearch(),
  "plt-check-all": (el) => {
    const p = P();
    const off = el.dataset.arg === "off";
    for (const y of [...p.items, ...p.extras]) y.off = off;
    p.quickOff = off;
    refreshPlate();
  },
  "plt-dish-toggle": (el) => {
    const p = P();
    p.dishOpen = p.dishOpen ?? {};
    p.dishOpen[el.dataset.arg] = !p.dishOpen[el.dataset.arg];
    refreshPlate();
  },
  "plt-dish-loose": (el) => {
    dropDish(P(), el.dataset.arg, true);
    refreshPlate();
  },
  "plt-step": (el) => {
    const [kind, i, d] = el.dataset.arg.split("|");
    const p = P();
    const dir = Number(d);
    if (kind === "d") {
      const cur = num(p.dishText?.[i] ?? p.items.find((x) => sameDish(x.dish, i))?.dish.portions ?? p.extras.find((x) => sameDish(x.dish, i))?.dish.portions ?? 1);
      const next = Math.max(0.5, Math.round((cur + dir * 0.5) * 1000) / 1000);
      if (scaleDish(p, i, next)) {
        p.dishText = p.dishText ?? {};
        p.dishText[i] = String(next).replace(".", ",");
      }
    } else if (kind === "i") {
      const it = p.items[Number(i)];
      if (it) it.amount = r1(QM.Q.stepAmount(num(it.amount), dir * 10));
    } else {
      const x = p.extras[Number(i)];
      if (x?.kind === "caffeine") x.portions = r1(Math.max(1, num(x.portions) + dir));
      else if (x) x.amount = r1(Math.max(1, num(x.amount) + dir));
    }
    refreshPlate();
  },
  "plt-del": (el) => {
    const [kind, i] = el.dataset.arg.split("|");
    const p = P();
    if (kind === "d") dropDish(p, i);
    else if (kind === "i") p.items.splice(Number(i), 1);
    else if (kind === "x") p.extras.splice(Number(i), 1);
    else {
      p.quickValues = {};
      p.quickNames = [];
    }
    refreshPlate();
  },
  "plt-quick-add": () => {
    if (!takeQuick()) H.X.toast("Bitte Fett, Kohlenhydrate und Protein eintragen (0 ist erlaubt).", true);
    H.X.rerender();
  },
  "plt-quick-edit": () => {
    const p = P();
    const form = MB().emptyQuickForm();
    for (const d of MB().QUICK_FIELDS) if (d.key && p.quickValues[d.key] !== undefined) form[d.field] = r1(p.quickValues[d.key]);
    form.name = p.quickNames.join(", ");
    p.quick = form;
    p.quickValues = {};
    p.quickNames = [];
    p.tab = "quick";
    H.X.rerender();
  },
  "plt-dish-open": () => {
    const p = P();
    p.recipeOpen = true;
    if (!p.recipeName) p.recipeName = N.mealLabel(H.F().mealType);
    H.X.rerender();
  },
  "plt-dish-cancel": () => {
    P().recipeOpen = false;
    H.X.rerender();
  },
  "plt-dish-save": async () => {
    const p = P();
    const s = H.F();
    const X = H.X;
    try {
      const dish = {
        name: p.recipeName,
        servings: p.recipePortions,
        items: p.items.filter((i) => !i.off).map((i) => ({ foodId: i.foodId, amount: i.amount, unit: "base" })),
        supplements: p.extras.filter((x) => x.kind === "supplement" && !x.off).map((x) => ({ supplementId: x.supplementId, amount: num(x.amount) })),
      };
      const row = N.saveDishAsRecipe(X.S.catalog, s.local, dish, { uuid: () => X.uuid(), now: new Date() });
      await H.persist();
      p.recipeOpen = false;
      p.recipeDone = `„${row.name}“ unter Gerichte gespeichert – findest du ab jetzt in der Suche.`;
    } catch (e) {
      X.toast(e.message, true);
    }
    X.rerender();
  },
  "plt-split-open": () => {
    const p = P();
    p.splitOpen = true;
    p.splitOver = {};
    const date = H.trackDate();
    p.splitDate = date;
    p.splitTime = String(H.F().time ?? "").trim() || N.mealTimeFor(H.X.S.catalog, H.F().local, date, H.F().mealType) || H.defaultTime(date) || "";
    refreshPlate();
  },
  "plt-split-cancel": () => {
    P().splitOpen = false;
    refreshPlate();
  },
  "plt-split-run": () => runSplit(),
  "plt-save": () => save(false),
  "plt-clear": (el) => {
    if (!H.X.confirmTwice(el, "Nochmal tippen: Teller leeren")) return;
    H.F().plate = emptyPlate();
    H.X.rerender();
  },
};

/** Eingaben der Karte; true = behandelt. */
export function plateInput(el) {
  // Kurzmaske „Neues Lebensmittel“ (1.347.0)
  if (el.dataset.pqf) {
    const q = H.F()?.quickFood;
    if (!q) return true;
    const k = el.dataset.pqf;
    if (k.startsWith("v.")) q.draft.values[k.slice(2)] = el.value;
    else q.draft[k] = el.value;
    return true;
  }
  const p = H.F()?.plate;
  if (!p) return false;
  if (el.dataset.pltq) {
    p.quick[el.dataset.pltq] = el.value;
    const hint = document.getElementById("plt-q-hint");
    if (hint) {
      const c = MB().checkQuick(p.quick, p.tried);
      hint.textContent = c.missing.length ? `Noch eintragen: ${c.missing.map((f) => ({ fat: "Fett", carbs: "Kohlenhydrate", protein: "Protein" })[f]).join(", ")} (0 ist erlaubt).` : Object.keys(c.errors).length ? "Bitte die markierten Felder prüfen." : "Leere Energie wird aus Fett, Kohlenhydraten, Protein und Ballaststoffen berechnet.";
    }
    return true;
  }
  if (el.dataset.plta) {
    const [kind, i] = el.dataset.plta.split("|");
    if (kind === "d") {
      p.dishText = p.dishText ?? {};
      p.dishText[i] = el.value;
      scaleDish(p, i, num(el.value));
    } else if (kind === "i" && p.items[Number(i)]) p.items[Number(i)].amount = el.value;
    else if (kind === "c" && p.extras[Number(i)]) p.extras[Number(i)].portions = el.value;
    else if (kind === "s" && p.extras[Number(i)]) p.extras[Number(i)].amount = el.value;
    // Fehler aus dem Video 26.12.2026: kcal und Summe blieben beim Tippen stehen
    refreshValues();
    return true;
  }
  if (el.dataset.pltc) {
    const [kind, i] = el.dataset.pltc.split("|");
    if (kind === "d") {
      for (const y of [...p.items, ...p.extras]) if (sameDish(y.dish, i)) y.off = !el.checked;
    } else if (kind === "i" && p.items[Number(i)]) p.items[Number(i)].off = !el.checked;
    else if (kind === "x" && p.extras[Number(i)]) p.extras[Number(i)].off = !el.checked;
    else if (kind === "q") p.quickOff = !el.checked;
    refreshPlate();
    return true;
  }
  if (el.dataset.plts) {
    // Regler ohne Neuzeichnen (sonst bricht das Ziehen ab)
    const v = SPL().clampPct(Number(el.value));
    const rows = chosenRows(p);
    if (el.dataset.plts === "master") {
      p.splitMaster = v;
      p.splitOver = {};
      const pm = document.getElementById("plt-split-pm");
      if (pm) pm.textContent = `${v} %`;
      for (const r of document.querySelectorAll("[data-plts]")) if (r !== el) r.value = String(v);
      for (const t of document.querySelectorAll("[data-plts-pct]")) t.textContent = `${v} %`;
    } else {
      p.splitOver = { ...p.splitOver, [el.dataset.plts]: v };
      for (const t of document.querySelectorAll("[data-plts-pct]")) if (t.dataset.pltsPct === el.dataset.plts) t.textContent = `${v} %`;
    }
    const sum = document.getElementById("plt-split-sum");
    if (sum) sum.textContent = splitSummary(p, rows);
    return true;
  }
  if (el.dataset.pltd) {
    p[el.dataset.pltd] = el.value;
    if (el.dataset.pltd === "splitDate" || el.dataset.pltd === "splitTime") {
      const sum = document.getElementById("plt-split-sum");
      if (sum) sum.textContent = splitSummary(p, chosenRows(p));
    }
    return true;
  }
  return false;
}

/** Uhrzeit-Hinweis „Ohne Uhrzeit eintragen“ für den Teller. */
export const saveWithoutTime = () => save(true);

/** Änderung abgeschlossen (Feld verlassen): Portionen eines Gerichts → Teller neu zeichnen (1.266.1). */
export function plateChange(el) {
  if (sharedFileChange(el)) return true;
  if (!String(el.dataset?.plta ?? "").startsWith("d|")) return false;
  const p = H.F()?.plate;
  if (p) delete p.dishText?.[el.dataset.plta.slice(2)];
  refreshPlate();
  return true;
}
