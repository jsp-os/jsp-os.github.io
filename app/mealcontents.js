// Jumyō Stark Prinzip Mobil – Inhalt von „Wie immer“, „Oft gegessen“ und „Wie gestern“ (1.382.0).
// Am PC zeigt ihn die Maus, am Handy ein Pfeil neben dem Vorschlag.

import * as D from "./pcdomain.js";

const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ESC[c]);

/** Kennungen der aufgeklappten Listen (bleiben beim Neuzeichnen offen) */
const openContents = new Set();

/**
 * Inhalt einer Zusammenstellung zum Aufklappen (1.382.0, wie die Infoblase am PC 1.0.478):
 * jedes Lebensmittel mit Menge und Energie. Aufgeklappt wird ohne Neuzeichnen.
 */
export function contentsHtml(id, items, foods, title = "") {
  const c = D.mealBuilder.usualContents(items, (foodId) => {
    const f = foods.get(foodId);
    return f
      ? { name: f.brand ? `${f.name} (${f.brand})` : f.name, unit: f.basis_unit, kcal: f.energy_kcal ?? 0, protein: f.protein_g ?? 0, carbs: f.carbs_g ?? 0, fat: f.fat_g ?? 0 }
      : null;
  });
  const open = openContents.has(id);
  const kcal = (v) => esc(D.formatKcal(v));
  return {
    button: `<button type="button" class="meal-contents-btn" data-act="qm-contents" data-arg="${esc(id)}" aria-expanded="${open}" aria-label="Inhalt anzeigen"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>`,
    list: `<div class="meal-contents" data-contents="${esc(id)}"${open ? "" : " hidden"}>${title ? `<p><b>${esc(title)}</b></p>` : ""}<ul>${c.rows
      .map((r) => `<li><span>${esc(r.name)}</span><b>${esc(r.amount)}</b><span>${kcal(r.kcal)}</span></li>`)
      .join("")}</ul><p><b>${kcal(c.kcal)}</b> · Protein ${esc(D.formatGrams(c.protein))} · Kohlenhydrate ${esc(D.formatGrams(c.carbs))} · Fett ${esc(D.formatGrams(c.fat))}</p></div>`,
  };
}

/** Inhalt auf- oder zuklappen (alle Listen mit derselben Kennung). */
export const contentsActions = {
  "qm-contents": (el) => {
    const id = el.dataset.arg;
    const open = !openContents.has(id);
    if (open) openContents.add(id);
    else openContents.delete(id);
    el.setAttribute("aria-expanded", String(open));
    for (const list of document.querySelectorAll("[data-contents]")) if (list.dataset.contents === id) list.hidden = !open;
  },
};
