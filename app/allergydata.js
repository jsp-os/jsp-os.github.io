// Jumyō Stark Prinzip Mobil – Allergene für die Hinweise bei Lebensmitteln und Supplements: aus
// „Once in a Lifetime“ (1.313.0, wie PC 1.0.375) und aus Health → Allergien (1.349.0, wie PC 1.0.411
// `allergyStore.ts`, Einstellung `ui.allergies`).
import * as D from "./pcdomain.js";
import * as PS from "./pcsettings.js";
import { lifetimeOf } from "./healthdata.js";
import { X } from "./diary.js";

const AP = () => D.allergyProfile;

/** Einträge aus Health → Allergien. */
export function allergyState() {
  try {
    return AP().parseAllergyState(PS.effective(X.S.catalog, X.S.pcsettings, AP().ALLERGIES_SETTING));
  } catch {
    return AP().emptyAllergyState();
  }
}

function lifeAllergens() {
  try {
    return D.allergy.activeAllergens(lifetimeOf(X.S.catalog, X.S.health));
  } catch {
    return [];
  }
}

/** Allergene, die im Lebensmittel (Name, Marke, Notizen/Zutaten) vorkommen. */
export function allergyLabels(food) {
  if (!food) return [];
  try {
    const allergens = D.allergy.mergeAllergens(AP().profileAllergens(allergyState()), lifeAllergens());
    return D.allergy.allergyHits(`${food.name ?? ""} ${food.brand ?? ""} ${food.notes ?? ""}`, allergens);
  } catch {
    return [];
  }
}

/** Allergene und Medikamente, die in einem Supplement (Name, Hersteller, Notiz) vorkommen. */
export function supplementAllergyLabels(s) {
  if (!s) return [];
  try {
    const allergens = D.allergy.mergeAllergens(AP().supplementAllergens(allergyState()), lifeAllergens());
    return D.allergy.allergyHits(`${s.name ?? ""} ${s.manufacturer ?? ""} ${s.notes ?? ""}`, allergens);
  } catch {
    return [];
  }
}
