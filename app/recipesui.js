// Jumyō Stark Prinzip Mobil – Nutrition → Gerichte & Planen → Vorlagen & Rezepte wie am PC (1.147.0,
// `RecipesTab.tsx`): Liste (archivierte auf Wunsch), anlegen und bearbeiten mit Zutaten und
// Supplementen, eintragen (Tag, Mahlzeit, Portionen – Supplemente anteilig als Einnahme zur
// Mahlzeit), löschen. Logik in recipes.js; geht mit „An den PC senden“ zurück.

import * as D from "./pcdomain.js";
import * as N from "./nutrition.js";
import * as RC from "./recipes.js";
import * as RS from "./recipeshare.js";
import * as SP from "./supplements.js";
import * as PR from "./paritydata.js";
import { X, buildDb, today, nutritionTabs } from "./diary.js";
import { refreshCatalog } from "./appbase.js";
import { mealOptionsFor } from "./food.js";
import { blsResultsHtml, blsUseTargets } from "./blsui.js";
import { autoAttrs, autoSaveHtml } from "./autosave.js";

const esc = (v) => X.esc(v);
const F = (v, d = 0) => D.formatNumber(v, d);
const kcal = (v) => `${F(Math.round(v ?? 0), 0)} kcal`;
const grams = (v) => `${F(v ?? 0, 1)} g`;
const amountText = (v, unit) => `${F(v, Number.isInteger(v) ? 0 : 1)} ${unit}`;

/** Lebensmittel (auch archivierte, soweit bekannt) und Supplemente für die Rechnung. */
function lookups(db) {
  const foods = new Map(db.foods);
  for (const [id, f] of N.allFoods(X.S.catalog, X.S.food.local)) foods.set(id, f);
  return { foods, supplements: db.supplements ?? new Map() };
}

function models(db = buildDb()) {
  const { foods, supplements } = lookups(db);
  return { db, foods, supplements, list: RC.recipeModels(db, foods, supplements, X.S.food.local) };
}

async function persistFood() {
  try {
    await X.store.set("nutrition", X.S.food.local);
  } catch (e) {
    X.toast("Speichern auf dem Gerät fehlgeschlagen: " + e.message, true);
  }
}

// ------------------------------------------------------------------ Liste

function sumLine(r) {
  const each = RC.perServing(r);
  const fiber = r.fiber.known ? `${grams(r.fiber.value)}${r.fiber.known < r.fiber.total ? ` (${r.fiber.known} von ${r.fiber.total} Zutaten mit Angabe)` : ""}` : "keine Angabe";
  return `<p class="sum-line small">${r.kind === "recipe" ? "Je Portion: " : ""}<b>${kcal(each.energyKcal)}</b> · Protein ${grams(each.proteinG)} · KH ${grams(each.carbsG)} · Fett ${grams(each.fatG)}${
    r.kind === "recipe" ? ` <span class="muted">(gesamt ${kcal(r.energyKcal)})</span>` : ""
  } <span class="muted">· Ballaststoffe gesamt: ${esc(fiber)}</span></p>`;
}

function logFormHtml(r) {
  const l = X.S.recipeLog ?? {};
  const e = l.errors ?? {};
  return `<div class="rcp-log" id="rcp-log">
    <div class="nf-grid">
      <div class="field"><label for="rcp-log-date">Datum</label><input id="rcp-log-date" type="date" data-rcplog="date" value="${esc(l.date)}" max="${esc(today())}">${e.date ? `<p class="err small">${esc(e.date)}</p>` : ""}</div>
      <div class="field"><label for="rcp-log-meal">Mahlzeit</label><select id="rcp-log-meal" data-rcplog="mealType">${mealOptionsFor(l.date, l.mealType)}</select></div>
      <div class="field"><label for="rcp-log-servings">Portionen</label><input id="rcp-log-servings" type="text" inputmode="decimal" data-rcplog="servings" value="${esc(l.servings)}" autocomplete="off">${e.servings ? `<p class="err small">${esc(e.servings)}</p>` : ""}</div>
    </div>
    <div class="row"><button class="btn primary" data-act="rcp-log-save" data-arg="${esc(r.id)}">Eintragen</button><button class="btn ghost" data-act="rcp-log-cancel">Abbrechen</button></div>
  </div>`;
}

function recipeCard(r) {
  const logging = X.S.recipeLog?.id === r.id;
  const rows = [
    ...r.items.map(
      (i) => `<tr><td>${esc(i.foodName)}${i.foodBrand ? ` <span class="muted small">${esc(i.foodBrand)}</span>` : ""}</td><td class="num">${esc(amountText(i.amount, i.basisUnit))}</td><td class="num">${esc(kcal(i.energyKcal))}</td></tr>`,
    ),
    ...r.supplements.map((x) => `<tr><td>${esc(x.name)} <span class="tag">Supplement</span></td><td class="num">${esc(`${F(x.amount, Number.isInteger(x.amount) ? 0 : 3)} ${x.unit}`)}</td><td></td></tr>`),
  ];
  const picked = Boolean(X.S.recipePick?.[r.id]);
  return `<section class="card rcp-card" id="rcp-${esc(r.id)}">
    <div class="wo-head"><h3 class="rcp-title"><input type="checkbox" data-rcp-pick="${esc(r.id)}" ${picked ? "checked" : ""} aria-label="„${esc(r.name)}“ zum Teilen auswählen"><span>${esc(r.name)}</span></h3><span class="tag">${r.kind === "meal" ? "Vorlage" : `Rezept · ${F(r.servings, Number.isInteger(r.servings) ? 0 : 1)} Portionen`}</span>${r.archived ? `<span class="tag">Archiviert</span>` : ""}${
      r.onPhone ? `<span class="tag tag--phone">noch nicht am PC</span>` : ""
    }</div>
    ${sumLine(r)}
    ${rows.length ? `<div class="table-scroll"><table class="data-table rcp-table"><tbody>${rows.join("")}</tbody></table></div>` : ""}
    ${r.notes ? `<p class="card__note">${esc(r.notes)}</p>` : ""}
    ${
      logging
        ? logFormHtml(r)
        : `<div class="row rcp-actions">${r.archived ? "" : `<button class="btn sm" data-act="rcp-log" data-arg="${esc(r.id)}">Eintragen …</button>`}<button class="btn sm ghost" data-act="rcp-share" data-arg="${esc(r.id)}" aria-expanded="${X.S.recipeShare?.id === r.id ? "true" : "false"}">Teilen</button><button class="btn sm ghost" data-act="rcp-edit" data-arg="${esc(r.id)}">Bearbeiten</button><button class="btn sm ghost danger" data-act="rcp-delete" data-arg="${esc(r.id)}">Löschen</button></div>${
            X.S.recipeShare?.id === r.id ? shareMenuHtml([r], r.id) : ""
          }`
    }
  </section>`;
}

/** Nutrition → Gerichte & Planen → Vorlagen & Rezepte. */
export function viewRecipes() {
  const S = X.S;
  const { list } = models();
  const archived = Boolean(S.recipesArchived);
  const shown = RC.sortedRecipes(list, { archived });
  const notice = S.recipeNotice ?? null;
  const pickedCount = list.filter((r) => S.recipePick?.[r.id]).length;
  return `${X.header("Nutrition")}<main class="wrap">
    ${nutritionTabs("recipes")}
    <section class="card">
      <p class="small card-info">Vorlagen und Rezepte sparen Tipparbeit. Beim Eintragen werden die Zutaten anteilig in die Mahlzeit übernommen.</p>
      <label class="goal-check"><input type="checkbox" data-rcp-list="archived" ${archived ? "checked" : ""}> Archivierte anzeigen</label>
      <div class="row"><button class="btn" data-act="rcp-new" data-arg="meal">Neue Vorlage</button><button class="btn primary" data-act="rcp-new" data-arg="recipe">Neues Rezept</button>${
        pickedCount ? `<button class="btn blue" data-act="rcp-share-picked">${pickedCount} teilen</button>` : ""
      }</div>
    </section>
    ${notice ? `<p class="${notice.tone === "error" ? "warn" : "ok"} small" role="status">${esc(notice.text)}</p>` : ""}
    <div id="rcp-share-result">${
      S.recipeShare?.id === "picked" && pickedCount ? shareMenuHtml(list.filter((r) => S.recipePick?.[r.id]), "picked") : ""
    }</div>
    ${
      shown.length
        ? shown.map(recipeCard).join("")
        : `<section class="card"><h3>Noch keine Vorlagen oder Rezepte</h3><p class="muted small">Lege eine Vorlage oder ein Rezept an – oder speichere im Tagebuch eine gegessene Mahlzeit als Gericht.</p></section>`
    }
    ${importCardHtml()}
  </main>`;
}

// ------------------------------------------------------------------ Teilen und übernehmen (1.244.0, wie PC)

/** Karte „Rezepte übernehmen“: Datei wählen, Vorschau, übernehmen. */
function importCardHtml() {
  const imp = X.S.recipeImport ?? null;
  const p = imp?.plan;
  return `<section class="card" id="rcp-import">
    <h3>Rezepte übernehmen</h3>
    <p class="muted small card__note">Eine geteilte Rezeptdatei (.lsrezept) vom PC oder von einem anderen Handy übernehmen. Zutaten, die es schon gibt, werden verknüpft; nur Fehlendes wird angelegt. Ein Rezept mit gleichem Namen wird nie überschrieben, es bekommt eine Nummer.</p>
    ${
      p
        ? `<p><b>${esc(imp.fileName)}</b>${imp.payload.createdAt ? ` <span class="muted small">· geteilt am ${esc(D.formatDate ? D.formatDate(imp.payload.createdAt) : imp.payload.createdAt)}</span>` : ""}</p>
      <ul class="plain-list">${p.rezepte
        .map((r) => `<li>${esc(r.name)}${r.nameVergeben ? ` <span class="muted small">· Name schon vergeben, kommt mit Nummer dazu</span>` : ""}</li>`)
        .join("")}</ul>
      <p class="muted small">${
        p.neueLebensmittel.length === 0
          ? "Alle Zutaten sind schon in deiner Datenbank."
          : `${p.neueLebensmittel.length === 1 ? "1 Zutat wird" : `${p.neueLebensmittel.length} Zutaten werden`} neu angelegt: ${esc(p.neueLebensmittel.map((f) => f.name).join(", "))}.`
      }${p.bekannteLebensmittel > 0 ? ` ${p.bekannteLebensmittel === 1 ? "1 vorhandene Zutat wird" : `${p.bekannteLebensmittel} vorhandene Zutaten werden`} verknüpft.` : ""}</p>
      ${p.fehlendeSupplemente.length ? `<p class="muted small">Nicht übernommen werden diese Supplemente, weil es sie bei dir nicht gibt: ${esc(p.fehlendeSupplemente.join(", "))}.</p>` : ""}
      <div class="row"><button class="btn primary" data-act="rcp-import-save">Übernehmen</button><button class="btn ghost" data-act="rcp-import-cancel">Abbrechen</button></div>`
        : `<label class="btn block" for="rcp-import-file">Datei wählen …</label>`
    }
    <input id="rcp-import-file" type="file" hidden>
  </section>`;
}

/**
 * Teilen-Auswahl (1.305.0, wie PC 1.0.367 – Wunsch des Nutzers vom 14.12.2026): WhatsApp, E-Mail,
 * das Teilen-Menü des Handys, Text kopieren oder die Datei für JSP OS.
 */
function shareMenuHtml(list, key) {
  const what = list.length === 1 ? `„${list[0].name}“` : `${list.length} Rezepte`;
  const msg = X.S.recipeShare?.msg;
  const k = esc(key);
  return `<div class="rcp-share-menu" role="group" aria-label="${esc(what)} teilen">
    <p class="small"><b>${esc(what)} teilen</b></p>
    <div class="rcp-share-grid">
      <button class="btn sm" data-act="rcp-share-wa" data-arg="${k}">WhatsApp</button>
      <button class="btn sm" data-act="rcp-share-mail" data-arg="${k}">E-Mail</button>
      ${navigator.share ? `<button class="btn sm" data-act="rcp-share-system" data-arg="${k}">Weitere Apps …</button>` : ""}
      <button class="btn sm" data-act="rcp-share-copy" data-arg="${k}">Text kopieren</button>
      <button class="btn sm" data-act="rcp-share-file" data-arg="${k}">Datei für JSP OS</button>
      <button class="btn sm ghost" data-act="rcp-share-close">Schließen</button>
    </div>
    ${msg ? `<p class="${msg.tone === "error" ? "warn" : "ok"} small" role="status">${msg.html ?? esc(msg.text)}</p>` : ""}
  </div>`;
}

/** Gerichte zu einem Teilen-Schlüssel („picked“ oder Rezept-ID). */
function shareList(key) {
  const { list } = models();
  return key === "picked" ? list.filter((r) => X.S.recipePick?.[r.id]) : list.filter((r) => r.id === key);
}

function sharePayload(list) {
  const { foods } = lookups(buildDb());
  return RS.buildShare(list, foods, today());
}

function shareMsg(tone, text, html) {
  if (X.S.recipeShare) X.S.recipeShare.msg = { tone, text, html };
  X.rerender();
}

const shortNote = (text) => (text.length > RS.SHARE_LINK_MAX ? " Der Text ist lang und wurde gekürzt – ganz geht es als Datei." : "");

/** Link öffnen (WhatsApp bzw. Mail-App); in der installierten App über ein Ankerelement. */
function openLink(url) {
  const a = document.createElement("a");
  a.href = url;
  a.target = url.startsWith("mailto:") ? "_self" : "_blank";
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
}

/** Datei für JSP OS: über das Teilen-Menü (mit Datei), sonst als Link zum Sichern. */
async function shareFile(list) {
  if (!list.length) return;
  const name = RS.shareFileName(list);
  const blob = new Blob([JSON.stringify(sharePayload(list), null, 2)], { type: "application/json" });
  const file = new File([blob], name, { type: "application/json" });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: name });
      return shareMsg("ok", "Datei weitergegeben. JSP OS übernimmt sie unter „Rezepte übernehmen“.");
    } catch (e) {
      if (e.name === "AbortError") return shareMsg("ok", "Abgebrochen.");
    }
  }
  shareMsg(
    "ok",
    "",
    `Die Datei ist bereit – zum Öffnen oder Sichern antippen: <a href="${URL.createObjectURL(blob)}" download="${esc(name)}">${esc(name)}</a>`,
  );
}

/** Gewählte Datei lesen und die Vorschau zeigen. */
async function readImportFile(file) {
  const S = X.S;
  try {
    const payload = RS.parseShare(await file.text());
    const db = buildDb();
    const { list } = models(db);
    const names = [...list.map((r) => r.name), ...(S.catalog?.nutrition?.recipeNames ?? [])];
    const plan = RS.planImport(payload, N.allFoods(S.catalog, S.food.local).values(), names, (db.supplements ?? new Map()).values());
    S.recipeImport = { fileName: file.name, payload, plan };
    S.recipeNotice = null;
  } catch (e) {
    S.recipeImport = null;
    S.recipeNotice = { tone: "error", text: e.message };
  }
  X.rerender();
  requestAnimationFrame(() => document.getElementById("rcp-import")?.scrollIntoView({ block: "center", behavior: "smooth" }));
}

async function saveImport() {
  const S = X.S;
  const imp = S.recipeImport;
  if (!imp) return;
  try {
    const res = RS.importShare(S.catalog, S.food.local, imp.payload, buildDb().supplements ?? new Map(), { uuid: () => X.uuid(), now: new Date() });
    await persistFood();
    S.recipeImport = null;
    S.recipeNotice = {
      tone: "ok",
      text: `${res.recipes === 1 ? "1 Rezept" : `${res.recipes} Rezepte`} übernommen${res.newFoods ? `, ${res.newFoods === 1 ? "1 Lebensmittel" : `${res.newFoods} Lebensmittel`} neu angelegt` : ""} – geht mit „An den PC senden“ an den PC.`,
    };
  } catch (e) {
    S.recipeNotice = { tone: "error", text: e.message };
  }
  X.rerender();
}

// ------------------------------------------------------------------ Bearbeiten

function itemRowsHtml(ed, foods) {
  const e = ed.errors ?? {};
  if (!ed.draft.items.length) return `<p class="muted small">Noch keine Zutaten. Unten suchen und antippen.</p>`;
  return ed.draft.items
    .map((it, i) => {
      const f = foods.get(it.foodId);
      const portion = f?.portion_amount ? `<option value="portion" ${it.unit === "portion" ? "selected" : ""}>${esc(f.portion_name)} (${F(f.portion_amount, 1)} ${esc(f.basis_unit)})</option>` : "";
      const err = e[`items.${i}.amount`] || e[`items.${i}.foodId`];
      return `<div class="dish-item"><b>${esc(f ? N.foodLabel(f) : "Unbekanntes Lebensmittel")}</b>
        <div class="row"><input type="text" inputmode="decimal" data-rcp-item="${i}" value="${esc(it.amount)}" aria-label="Menge" ${err ? 'aria-invalid="true"' : ""}>
        <select data-rcp-unit="${i}" aria-label="Einheit"><option value="base" ${it.unit !== "portion" ? "selected" : ""}>${esc(f?.basis_unit ?? "g")}</option>${portion}</select>
        <button class="btn sm ghost" data-act="rcp-item-remove" data-autosave-click data-arg="${i}" aria-label="Zutat entfernen">✕</button></div>${err ? `<p class="err small">${esc(err)}</p>` : ""}</div>`;
    })
    .join("");
}

function supRowsHtml(ed, supplements) {
  const e = ed.errors ?? {};
  if (!ed.draft.supplements.length) return "";
  return ed.draft.supplements
    .map((x, i) => {
      const s = supplements.get(x.supplementId);
      const err = e[`supplements.${i}.amount`] || e[`supplements.${i}.supplementId`];
      return `<div class="dish-item"><b>${esc(s?.name ?? "Unbekanntes Supplement")}</b>
        <div class="row"><input type="text" inputmode="decimal" data-rcp-sup="${i}" value="${esc(x.amount)}" aria-label="Menge ${esc(s?.name ?? "")} in ${esc(s?.unit ?? "")}" ${err ? 'aria-invalid="true"' : ""}><span class="unit">${esc(s?.unit ?? "")}</span>
        <button class="btn sm ghost" data-act="rcp-sup-remove" data-arg="${i}" aria-label="Supplement entfernen">✕</button></div>${err ? `<p class="err small">${esc(err)}</p>` : ""}</div>`;
    })
    .join("");
}

function foodHits(query) {
  const q = String(query ?? "");
  if (!q.trim()) return `<p class="muted small">Name, Marke oder Strichcode eingeben.</p>`;
  const list = N.searchFoods(X.S.catalog, X.S.food.local, q, 30);
  // Supplemente und BLS 4.0 (z. B. „Salz“) in derselben Suche (1.305.0, wie PC 1.0.367)
  const supps = /^\d{8,14}$/.test(q.trim())
    ? []
    : SP.searchSupplements(buildDb(), q, 8).filter((s) => !s.archived);
  const suppHtml = supps
    .map(
      (s) => `<button class="item" data-act="rcp-add-sup" data-autosave-click data-arg="${esc(s.id)}"><span class="main"><span class="plt-tag plt-tag--supplement">Supplement</span><b>${esc(s.name)}</b>
      <span class="muted small">${esc([s.manufacturer, s.unit].filter(Boolean).join(" · "))} – kommt unten zu „Supplemente“</span></span><span class="chev">+</span></button>`,
    )
    .join("");
  const blsHtml = blsResultsHtml(q, "rcp-add-food");
  if (!list.length && !suppHtml && !blsHtml)
    return `<p class="empty">Nichts gefunden. Neue Lebensmittel legst du im Scanner oder unter Datenbanken an.</p>`;
  return (
    list
      .map(
        (f) => `<button class="item" data-act="rcp-add-food" data-autosave-click data-arg="${esc(f.id)}"><span class="main"><b>${esc(N.foodLabel(f))}</b>
      <span class="muted small">${F(f.energy_kcal, 0)} kcal · E ${F(f.protein_g, 1)} g je 100 ${esc(f.basis_unit)}${f.portion_amount ? ` · ${esc(f.portion_name)} ${F(f.portion_amount, 1)} ${esc(f.basis_unit)}` : ""}</span></span><span class="chev">+</span></button>`,
      )
      .join("") +
    suppHtml +
    blsHtml
  );
}

function supHits(db, query) {
  const q = String(query ?? "");
  if (!q.trim()) return "";
  const list = SP.searchSupplements(db, q, 30);
  if (!list.length) return `<p class="empty">Kein Supplement gefunden. Supplemente legst du unter Datenbanken → Supplementdatenbank an.</p>`;
  return list
    .map(
      (s) => `<button class="item" data-act="rcp-add-sup" data-autosave-click data-arg="${esc(s.id)}"><span class="main"><b>${esc(s.name)}</b>
      <span class="muted small">${esc([s.manufacturer, s.unit].filter(Boolean).join(" · "))}</span></span><span class="chev">+</span></button>`,
    )
    .join("");
}

function totalHtml(ed, foods) {
  const d = ed.draft;
  if (!d.items.length) return "";
  const t = RC.draftTotal(d, foods);
  const n = d.kind === "recipe" ? RC.parseNum(d.servings) : 1;
  const each = n > 0 ? { energyKcal: t.energyKcal / n, proteinG: t.proteinG / n, carbsG: t.carbsG / n, fatG: t.fatG / n } : null;
  return `Gesamt: <b>${kcal(t.energyKcal)}</b> · Protein ${grams(t.proteinG)} · KH ${grams(t.carbsG)} · Fett ${grams(t.fatG)}${
    d.kind === "recipe" && each ? `<br>Je Portion (${esc(d.servings)} Portionen): <b>${kcal(each.energyKcal)}</b> · Protein ${grams(each.proteinG)} · KH ${grams(each.carbsG)} · Fett ${grams(each.fatG)}` : ""
  }`;
}

/** Vorlage bzw. Rezept anlegen oder bearbeiten. */
export function viewRecipeEdit() {
  const S = X.S;
  const ed = S.recipeEdit;
  if (!ed) {
    S.view = "recipes";
    return viewRecipes();
  }
  const db = buildDb();
  const { foods, supplements } = lookups(db);
  const d = ed.draft;
  const e = ed.errors ?? {};
  const err = (k) => (e[k] ? `<p class="err small">${esc(e[k])}</p>` : "");
  const title = d.id ? "Bearbeiten" : d.kind === "meal" ? "Neue Vorlage" : "Neues Rezept";
  return `${X.header("Nutrition")}<main class="wrap" ${autoAttrs("rcp", ed.draft.id ? "edit" : "new")}>
    ${nutritionTabs("recipe-edit")}
    <section class="card" id="rcp-editor">
      <h3>${esc(title)}</h3>
      <div class="nf-grid">
        <div class="field wide"><label for="rcp-name">Name</label><input id="rcp-name" type="text" maxlength="80" data-rcp="name" value="${esc(d.name)}" placeholder="z. B. Porridge mit Beeren" autocomplete="off" ${e.name ? 'aria-invalid="true"' : ""}>${err("name")}</div>
        <div class="field wide"><label for="rcp-kind">Art</label><select id="rcp-kind" data-rcp="kind">${RC.KIND_OPTIONS.map((o) => `<option value="${o.value}" ${o.value === d.kind ? "selected" : ""}>${esc(o.label)}</option>`).join("")}</select>${err("kind")}</div>
        ${
          d.kind === "recipe"
            ? `<div class="field"><label for="rcp-servings">Ergibt Portionen</label><input id="rcp-servings" type="text" inputmode="decimal" data-rcp="servings" value="${esc(d.servings)}" ${e.servings ? 'aria-invalid="true"' : ""}><p class="muted small">Mengen unten gelten für das ganze Rezept.</p>${err("servings")}</div>`
            : ""
        }
      </div>
      <label class="goal-check"><input type="checkbox" data-rcp="archived" ${d.archived ? "checked" : ""}> Archiviert</label>
      <p class="muted small">Archivierte erscheinen nicht mehr in der Auswahl beim Erfassen.</p>
    </section>
    <section class="card">
      <h3>Zutaten</h3>
      ${err("items")}
      <div id="rcp-items">${itemRowsHtml(ed, foods)}</div>
      <p class="small" id="rcp-total">${totalHtml(ed, foods)}</p>
      <div class="field"><label for="rcp-q">Zutat hinzufügen</label><input id="rcp-q" type="search" placeholder="Name, Marke oder Strichcode" value="${esc(ed.query ?? "")}" autocomplete="off" data-autosave-skip></div>
      <div class="list" id="rcp-food-hits">${foodHits(ed.query)}</div>
    </section>
    <section class="card">
      <h3>Supplemente (optional)</h3>
      <p class="muted small card__note">Kommen beim Eintragen anteilig als Einnahme zur Mahlzeit dazu. Mengen gelten wie die Zutaten für das ganze Gericht.</p>
      ${err("supplements")}
      <div id="rcp-sups">${supRowsHtml(ed, supplements)}</div>
      <div class="field"><label for="rcp-sq">Supplement hinzufügen</label><input id="rcp-sq" type="search" placeholder="Supplement suchen, z. B. Vitamin D3 …" value="${esc(ed.supQuery ?? "")}" autocomplete="off" data-autosave-skip></div>
      <div class="list" id="rcp-sup-hits">${supHits(db, ed.supQuery)}</div>
    </section>
    <section class="card">
      <div class="field"><label for="rcp-notes">Notizen / Zubereitung (optional)</label><textarea id="rcp-notes" rows="3" maxlength="2000" data-rcp="notes">${esc(d.notes)}</textarea>${err("notes")}</div>
      ${ed.message ? `<p class="warn small" role="alert">${esc(ed.message)}</p>` : ""}
      ${autoSaveHtml("rcp-save", { mode: ed.draft.id ? "edit" : "new" })}
      <div class="row"><button class="btn ${ed.draft.id ? "primary" : "ghost"}" data-act="rcp-cancel">${ed.draft.id ? "Fertig" : "Abbrechen"}</button></div>
      ${d.id ? `<button class="btn ghost danger block" data-act="rcp-delete" data-arg="${esc(d.id)}">Löschen</button>` : ""}
    </section>
  </main>`;
}

function refreshTotal() {
  const ed = X.S.recipeEdit;
  const el = document.getElementById("rcp-total");
  if (!ed || !el) return;
  const { foods } = lookups(buildDb());
  el.innerHTML = totalHtml(ed, foods);
}

// ------------------------------------------------------------------ Aktionen

function openEditor(draft) {
  X.S.recipeEdit = { draft, errors: {}, message: null, query: "", supQuery: "" };
  X.S.recipeNotice = null;
  X.go("recipe-edit");
}

async function saveEditor() {
  const S = X.S;
  const ed = S.recipeEdit;
  if (!ed) return;
  const { list, foods, supplements } = models();
  const checked = RC.checkDraft(ed.draft, { foods, supplements, names: list.map((r) => ({ id: r.id, name: r.name, kind: r.kind })) });
  if (!checked.ok) {
    // Sofort speichern (1.359.5, wie PC 1.0.428): neues Rezept still, bis es vollständig ist
    if (S.autosaving && !ed.draft.id) return;
    ed.errors = checked.errors;
    ed.message = "Bitte die markierten Felder prüfen.";
    X.rerender();
    return;
  }
  const current = ed.draft.id ? list.find((r) => r.id === ed.draft.id) ?? null : null;
  const onPc = Boolean(ed.draft.id && (S.catalog?.pc?.recipe ?? []).some((x) => x.id === ed.draft.id));
  const row = RC.saveRecipe(S.food.local, checked.value, current, { uuid: () => X.uuid(), now: new Date(), onPc });
  await persistFood();
  if (S.autosaving) {
    // Offen bleiben; ab jetzt bearbeitet der Editor das gespeicherte Gericht
    ed.draft = { ...ed.draft, id: row.id };
    ed.errors = {};
    ed.message = null;
    X.rerender();
    return;
  }
  S.recipeEdit = null;
  S.recipeNotice = { tone: "ok", text: `${row.kind === "meal" ? "Vorlage" : "Rezept"} „${row.name}“ gespeichert – geht mit „An den PC senden“ an den PC.` };
  X.go("recipes");
}

async function removeRecipe(id) {
  const S = X.S;
  const db = buildDb();
  const r = (db.pc.recipe ?? []).find((x) => x.id === id);
  if (!r) return X.toast("Gericht nicht gefunden.", true);
  const onPc = (S.catalog?.pc?.recipe ?? []).some((x) => x.id === id);
  RC.deleteRecipe(S.food.local, id, { onPc, now: new Date() });
  // Einträge im Wochenplan mit diesem Gericht entfallen (am PC löscht sie die Datenbank mit)
  const plans = (db.pc.meal_plan_entry ?? []).filter((e) => e.recipe_id === id);
  if (plans.length && S.parity) {
    for (const e of plans) PR.deleteRow(S.parity, "meal_plan_entry", e.id);
    await X.store.set("parity", S.parity);
    refreshCatalog();
  }
  await persistFood();
  S.recipeEdit = null;
  S.recipeLog = null;
  S.recipeNotice = { tone: "ok", text: `„${r.name}“ gelöscht. Bereits eingetragene Mahlzeiten bleiben unverändert.` };
  X.go("recipes");
}

async function logRecipe(id) {
  const S = X.S;
  const l = S.recipeLog;
  const { list } = models();
  const r = list.find((x) => x.id === id);
  if (!r || !l) return;
  const errors = {};
  if (!/^\d{4}-\d{2}-\d{2}$/.test(l.date ?? "")) errors.date = "Bitte ein Datum wählen.";
  else if (l.date > today()) errors.date = "Das Datum liegt in der Zukunft.";
  let portion = null;
  try {
    portion = RC.portionItems(r, l.servings);
  } catch (e) {
    errors.servings = e.message;
  }
  if (Object.keys(errors).length) {
    l.errors = errors;
    return X.rerender();
  }
  const opts = { uuid: () => X.uuid(), now: new Date() };
  try {
    let mealId = null;
    // als ein Gericht (1.266.1, wie PC 1.0.330): eine Zeile im Mahlzeit-Editor
    const dish = { key: X.uuid(), name: r.name, portions: Number(portion.count) > 0 ? Number(portion.count) : 1 };
    if (portion.items.length) {
      const meal = N.addToMeal(S.catalog, S.food.local, { date: l.date, mealType: l.mealType, items: portion.items.map((i) => ({ ...i, dish })) }, opts);
      mealId = meal.row.id;
    } else {
      mealId = N.ensureMeal(S.catalog, S.food.local, l.date, l.mealType, opts);
    }
    await persistFood();
    // Supplemente des Gerichts als Einnahme zur Mahlzeit (wie PC 1.0.200)
    let withSupps = false;
    if (portion.supplements.length && mealId) {
      const draft = { ...SP.emptyDraft(l.date, `meal:${mealId}`, ""), items: portion.supplements.map((x) => ({ id: null, supplementId: x.supplementId, amount: x.amount, dish })) };
      SP.saveIntake(buildDb(), S.supp, draft, { ...opts, timingLabel: N.mealLabel(l.mealType), ensureMeal: (d, t) => N.ensureMeal(S.catalog, S.food.local, d, t, opts) });
      await X.store.set("supp", S.supp);
      withSupps = true;
    }
    const n = portion.count;
    S.recipeLog = null;
    S.recipeNotice = {
      tone: "ok",
      text: `„${r.name}“ (${F(n, Number.isInteger(n) ? 0 : 1)} ${n === 1 ? "Portion" : "Portionen"}) am ${D.formatDate ? D.formatDate(l.date) : l.date} eingetragen: ${kcal(RC.perServing(r).energyKcal * n)}${withSupps ? " – mit Supplementen" : ""}.`,
    };
    X.rerender();
  } catch (e) {
    l.errors = { servings: e.message };
    X.rerender();
  }
}

export const recipeActions = {
  "rcp-new": (el) => openEditor(RC.emptyDraft(el.dataset.arg === "recipe" ? "recipe" : "meal")),
  "rcp-edit": (el) => {
    const r = models().list.find((x) => x.id === el.dataset.arg);
    if (!r) return X.toast("Gericht nicht gefunden.", true);
    openEditor(RC.draftFromModel(r));
  },
  "rcp-cancel": () => {
    X.S.recipeEdit = null;
    X.go("recipes");
  },
  "rcp-save": () => saveEditor(),
  "rcp-delete": (el) => {
    const r = models().list.find((x) => x.id === el.dataset.arg);
    if (!X.confirmTwice(el, `Nochmal tippen: „${r?.name ?? "Gericht"}“ löschen`)) return;
    return removeRecipe(el.dataset.arg);
  },
  "rcp-add-food": (el) => {
    const ed = X.S.recipeEdit;
    const f = N.allFoods(X.S.catalog, X.S.food.local).get(el.dataset.arg);
    if (!ed || !f) return;
    const portion = Boolean(f.portion_amount);
    ed.draft.items.push({ ...RC.draftItem(f.id, portion ? "1" : "100"), unit: portion ? "portion" : "base" });
    ed.query = "";
    X.rerender();
    requestAnimationFrame(() => document.getElementById("rcp-q")?.focus());
  },
  "rcp-item-remove": (el) => {
    const ed = X.S.recipeEdit;
    if (!ed) return;
    ed.draft.items.splice(Number(el.dataset.arg), 1);
    ed.errors = {};
    X.rerender();
  },
  "rcp-add-sup": (el) => {
    const ed = X.S.recipeEdit;
    const s = buildDb().supplements?.get(el.dataset.arg);
    if (!ed || !s) return;
    const start = SP.startAmount(s);
    ed.draft.supplements.push(RC.draftSupplement(s.id, String(start).replace(".", ",")));
    ed.supQuery = "";
    ed.query = "";
    X.rerender();
  },
  "rcp-sup-remove": (el) => {
    const ed = X.S.recipeEdit;
    if (!ed) return;
    ed.draft.supplements.splice(Number(el.dataset.arg), 1);
    ed.errors = {};
    X.rerender();
  },
  "rcp-log": (el) => {
    X.S.recipeLog = { id: el.dataset.arg, date: today(), mealType: N.suggestMealType(new Date().getHours()), servings: "1", errors: {} };
    X.S.recipeNotice = null;
    X.rerender();
    requestAnimationFrame(() => document.getElementById("rcp-log")?.scrollIntoView({ block: "center", behavior: "smooth" }));
  },
  "rcp-log-cancel": () => {
    X.S.recipeLog = null;
    X.rerender();
  },
  "rcp-log-save": (el) => logRecipe(el.dataset.arg),
  // Teilen und übernehmen (1.244.0, wie PC)
  "rcp-share": (el) => {
    const id = el.dataset.arg;
    if (!models().list.some((x) => x.id === id)) return X.toast("Gericht nicht gefunden.", true);
    X.S.recipeShare = X.S.recipeShare?.id === id ? null : { id, msg: null };
    X.rerender();
  },
  "rcp-share-picked": () => {
    X.S.recipeShare = X.S.recipeShare?.id === "picked" ? null : { id: "picked", msg: null };
    X.rerender();
    requestAnimationFrame(() => document.getElementById("rcp-share-result")?.scrollIntoView({ block: "center", behavior: "smooth" }));
  },
  "rcp-share-close": () => {
    X.S.recipeShare = null;
    X.rerender();
  },
  "rcp-share-wa": (el) => {
    const text = RS.shareText(sharePayload(shareList(el.dataset.arg)));
    openLink(RS.whatsappUrl(text));
    shareMsg("ok", `WhatsApp wird geöffnet – Kontakt wählen und senden.${shortNote(text)}`);
  },
  "rcp-share-mail": (el) => {
    const p = sharePayload(shareList(el.dataset.arg));
    const text = RS.shareText(p);
    openLink(RS.mailtoUrl(RS.shareSubject(p), text));
    shareMsg("ok", `Die Mail-App wird geöffnet – Empfänger eintragen und senden.${shortNote(text)}`);
  },
  "rcp-share-system": async (el) => {
    const p = sharePayload(shareList(el.dataset.arg));
    try {
      await navigator.share({ title: RS.shareSubject(p), text: RS.shareText(p) });
      shareMsg("ok", "Weitergegeben.");
    } catch (e) {
      shareMsg(e.name === "AbortError" ? "ok" : "error", e.name === "AbortError" ? "Abgebrochen." : "Teilen ist hier nicht möglich – nimm „Text kopieren“.");
    }
  },
  "rcp-share-copy": async (el) => {
    try {
      await navigator.clipboard.writeText(RS.shareText(sharePayload(shareList(el.dataset.arg))));
      shareMsg("ok", "Text kopiert – in jede App einfügen.");
    } catch {
      shareMsg("error", "Kopieren ist hier nicht möglich – nimm „Weitere Apps …“.");
    }
  },
  "rcp-share-file": (el) => shareFile(shareList(el.dataset.arg)),
  "rcp-import-save": () => saveImport(),
  "rcp-import-cancel": () => {
    X.S.recipeImport = null;
    X.rerender();
  },
};

/** Eingaben (input-Ereignis). Rückgabe true = behandelt. */
export function recipeInput(el) {
  const S = X.S;
  if (el.dataset?.rcplog && S.recipeLog) {
    S.recipeLog[el.dataset.rcplog] = el.value;
    return true;
  }
  const ed = S.recipeEdit;
  if (!ed) return false;
  if (el.id === "rcp-q") {
    ed.query = el.value;
    const box = document.getElementById("rcp-food-hits");
    if (box) box.innerHTML = foodHits(ed.query);
    return true;
  }
  if (el.id === "rcp-sq") {
    ed.supQuery = el.value;
    const box = document.getElementById("rcp-sup-hits");
    if (box) box.innerHTML = supHits(buildDb(), ed.supQuery);
    return true;
  }
  const f = el.dataset?.rcp;
  if (f === "name" || f === "servings" || f === "notes") {
    ed.draft[f] = el.value;
    if (f === "servings") refreshTotal();
    return true;
  }
  if (el.dataset?.rcpItem !== undefined) {
    const it = ed.draft.items[Number(el.dataset.rcpItem)];
    if (it) it.amount = el.value;
    refreshTotal();
    return true;
  }
  if (el.dataset?.rcpSup !== undefined) {
    const it = ed.draft.supplements[Number(el.dataset.rcpSup)];
    if (it) it.amount = el.value;
    return true;
  }
  return false;
}

/** Auswahlfelder (change-Ereignis). Rückgabe true = behandelt. */
export function recipeChange(el) {
  const S = X.S;
  if (el.dataset?.rcpList === "archived") {
    S.recipesArchived = el.checked;
    X.rerender();
    return true;
  }
  if (el.dataset?.rcpPick) {
    S.recipePick = { ...(S.recipePick ?? {}), [el.dataset.rcpPick]: el.checked };
    if (!el.checked) delete S.recipePick[el.dataset.rcpPick];
    X.rerender();
    return true;
  }
  if (el.id === "rcp-import-file") {
    const file = el.files?.[0];
    el.value = "";
    if (file) void readImportFile(file);
    return true;
  }
  if (el.dataset?.rcplog && S.recipeLog) {
    S.recipeLog[el.dataset.rcplog] = el.value;
    // anderer Tag: belegt/frei mit Uhrzeit neu (1.305.0)
    if (el.dataset.rcplog === "date") {
      const sel = document.getElementById("rcp-log-meal");
      if (sel) sel.innerHTML = mealOptionsFor(S.recipeLog.date, S.recipeLog.mealType);
    }
    return true;
  }
  const ed = S.recipeEdit;
  if (!ed) return false;
  if (el.dataset?.rcp === "kind") {
    ed.draft = RC.setKind(ed.draft, el.value);
    X.rerender();
    return true;
  }
  if (el.dataset?.rcp === "archived") {
    ed.draft.archived = el.checked;
    return true;
  }
  if (el.dataset?.rcpUnit !== undefined) {
    const it = ed.draft.items[Number(el.dataset.rcpUnit)];
    if (it) it.unit = el.value === "portion" ? "portion" : "base";
    refreshTotal();
    return true;
  }
  return false;
}

// BLS-Treffer im Rezept-Editor übernehmen und als Zutat einfügen (1.305.0)
blsUseTargets["rcp-add-food"] = (el) => recipeActions["rcp-add-food"](el);
