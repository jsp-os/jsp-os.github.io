// Jumyō Stark Prinzip Mobil – Mahlzeit-Foto mit KI (1.227.0, wie PC 1.0.295): Foto vom Teller geht nur nach
// Tippen auf „Mit KI erkennen“ und nur mit dem eigenen Gemini-Schlüssel (Settings → Bildersuche) an
// Google. Die Vorschläge landen in der Freitext-Liste (prüfen, Menge ändern, eintragen); fehlt ein
// eigenes Lebensmittel, lässt es sich mit den Schätzwerten der KI anlegen. Regeln: domain/geminiMeal.ts.
import * as D from "./pcdomain.js";
import * as N from "./nutrition.js";
import { geminiKey } from "./imagesearch.js";

const GM = () => D.geminiMeal;
const GS = () => D.geminiSearch;
const fetchOpts = { referrerPolicy: "no-referrer", credentials: "omit", cache: "no-store" };
const amountText = (v) => String(Math.round(v * 10) / 10).replace(".", ",");

/** Foto verkleinern (längere Seite höchstens 1024 px) → JPEG-data:-Adresse. */
export async function shrinkPhoto(file) {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, 1024 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  return canvas.toDataURL("image/jpeg", 0.85);
}

export const hasGeminiKey = () => Boolean(geminiKey());

/** Foto an Gemini; liefert die Vorschläge ({ items, summary }). */
export async function askMeal(image) {
  const key = geminiKey();
  if (!key) throw new Error("Für das Mahlzeit-Foto fehlt dein Gemini-Schlüssel (Settings → Bildersuche).");
  const resp = await fetch(GS().GEMINI_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: GS().geminiRequestBody(image, GS().GEMINI_MODEL, GM().MEAL_PROMPT),
    ...fetchOpts,
  });
  const text = await resp.text();
  if (!resp.ok) {
    let d = "";
    try {
      d = JSON.parse(text)?.error?.message ?? "";
    } catch {
      d = "";
    }
    throw new Error(`Gemini hat das Foto abgelehnt (Fehler ${resp.status}${d ? `: ${d}` : ""}). Bitte den Gemini-Schlüssel in Settings → Bildersuche prüfen.`);
  }
  return GM().parseGeminiMeal(text);
}

/** Vorschläge → Zeilen der Freitext-Liste (gleiches Format wie `qm-parse`). */
export function linesFromGuesses(items, foods, rank) {
  const list = [...foods.values()].map((f) => ({ id: f.id, name: f.name, brand: f.brand ?? null, basisUnit: f.basis_unit, portionName: f.portion_name ?? null, portionAmount: f.portion_amount ?? null }));
  return items.map((g) => {
    const m = GM().matchGuess(g, list, rank);
    const est = g.kcal100 !== null ? ` · Schätzung ${Math.round(g.kcal100)} kcal je 100 ${g.unit}` : "";
    return {
      text: `${g.amount !== null ? `${Math.round(g.amount)} ${g.unit} ` : ""}${g.name}${g.confidence !== null ? ` (KI ${Math.round(g.confidence * 100)} %)` : ""}`,
      foodId: m.foodId,
      candidates: m.candidates,
      amount: g.amount === null ? "" : amountText(g.amount),
      on: Boolean(m.foodId && g.amount !== null),
      uncertain: !m.foodId || m.ambiguous,
      note: m.foodId ? (m.ambiguous ? `Mehrere passende Lebensmittel – bitte prüfen.${est}` : null) : `Kein eigenes Lebensmittel zu „${g.name}“.${est}`,
      ai: g,
    };
  });
}

/** Lebensmittel aus den Schätzwerten anlegen (Formular wie beim Etikett). */
export function createFromGuess(catalog, local, g, opts) {
  const input = GM().guessFoodInput(g, new Date(opts.now ?? Date.now()).toISOString().slice(0, 10));
  const form = N.emptyForm();
  form.name = input.name;
  form.basis = input.basisUnit;
  form.values.energyKcal = String(input.energyKcal);
  form.values.proteinG = String(input.proteinG).replace(".", ",");
  form.values.carbsG = String(input.carbsG).replace(".", ",");
  form.values.fatG = String(input.fatG).replace(".", ",");
  form.notes = input.notes;
  return N.saveFood(catalog, local, form, opts);
}
