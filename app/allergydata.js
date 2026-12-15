// Jumyō Stark Prinzip Mobil – Allergene aus „Once in a Lifetime“ für den Hinweis bei Lebensmitteln
// (1.313.0, wie PC 1.0.375 `allergyStore.ts`). Leer ohne positive Allergietests.
import * as D from "./pcdomain.js";
import { lifetimeOf } from "./healthdata.js";
import { X } from "./diary.js";

/** Allergene, die im Lebensmittel (Name, Marke, Notizen/Zutaten) vorkommen. */
export function allergyLabels(food) {
  if (!food) return [];
  try {
    const allergens = D.allergy.activeAllergens(lifetimeOf(X.S.catalog, X.S.health));
    return D.allergy.allergyHits(`${food.name ?? ""} ${food.brand ?? ""} ${food.notes ?? ""}`, allergens);
  } catch {
    return [];
  }
}
