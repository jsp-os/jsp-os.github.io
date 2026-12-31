// Jumyō Stark Prinzip Mobil – doppelte Lebensmittel und Supplements zusammenführen (1.402.0, wie PC 1.0.508
// `repo/item_merge.rs`). Reine Logik ohne Oberfläche.
//
// - Am PC zusammengeführt: Die Datei vom PC nennt in den Einstellungen `vereint.<food|supplement>.<frühere ID>` die
//   bleibende ID. Was am Handy noch auf die frühere zeigt (Mahlzeiten, Rezepte, Pläne, Einnahmen, Stacks,
//   Strichcodes), wird beim Laden umgestellt.
// - Am Handy: Herstellerpakete nennen unter `merged` dieselben Paare; siehe `planInstall` in vendor.js.

const PREFIX = "vereint.";

/** Zusammenführungen aus der PC-Datei: { food: {frühere: bleibende}, supplement: {…} }. */
export function mergesFromPc(pc) {
  const out = { food: {}, supplement: {} };
  for (const s of pc?.settings ?? []) {
    const key = String(s.key ?? "");
    if (!key.startsWith(PREFIX)) continue;
    const [kind, ...id] = key.slice(PREFIX.length).split(".");
    if (out[kind] && id.length) out[kind][id.join(".")] = s.value;
  }
  return out;
}

/**
 * Alle Verweise am Handy umstellen und die früheren Einträge entfernen. `food` = `S.food.local`, `supp` = `S.supp`.
 * „Gesendet“ bleibt, wie es ist: Der PC stellt Übertragenes selbst um. Ergebnis: Zahl der geänderten Stellen.
 */
export function remapLocal(food, supp, merges) {
  let n = 0;
  const swap = (obj, key, map) => {
    const into = obj ? map?.[obj[key]] : null;
    if (!into) return;
    obj[key] = into;
    n += 1;
  };
  const f = merges?.food ?? {};
  const s = merges?.supplement ?? {};
  for (const m of Object.values(food?.meals ?? {})) for (const i of m.items ?? []) swap(i, "food_id", f);
  for (const p of Object.values(food?.planned ?? {})) for (const i of p.items ?? []) swap(i, "food_id", f);
  for (const r of Object.values(food?.recipes ?? {})) {
    for (const i of r.items ?? []) swap(i, "food_id", f);
    for (const i of r.supplements ?? []) swap(i, "supplement_id", s);
  }
  for (const i of food?.dish?.items ?? []) swap(i, "foodId", f);
  for (const b of Object.values(food?.barcodes ?? {})) swap(b, "foodId", f);
  for (const e of Object.values(supp?.items ?? {})) swap(e.row, "supplement_id", s);
  for (const e of Object.values(supp?.stacks ?? {})) for (const i of e.items ?? []) swap(i, "supplement_id", s);
  for (const p of Object.values(supp?.packages ?? {})) {
    const have = new Set();
    p.items = (p.items ?? []).filter((i) => {
      swap(i, "item_id", i.kind === "food" ? f : s);
      const key = `${i.kind}|${i.item_id}`;
      return have.has(key) ? false : have.add(key);
    });
  }
  for (const id of Object.keys(f)) if (food?.foods?.[id]) delete food.foods[id];
  for (const id of Object.keys(s)) if (supp?.supplements?.[id]) delete supp.supplements[id];
  return n;
}

const close = (a, b, floor, share) => Math.abs(a - b) <= Math.max(floor, share * Math.max(Math.abs(a), Math.abs(b))) + 1e-9;

/** Gleiche Grenzen wie am PC: Weichen die Werte ab (von Hand geändert), bleiben beide Einträge. */
export function sameFood(a, b) {
  return close(a.energy_kcal, b.energy_kcal, 2, 0.05) && ["protein_g", "carbs_g", "fat_g"].every((k) => close(a[k], b[k], 0.5, 0.08));
}

/** Je Einheit gleiche Werte, soweit beide sie angeben. `values`: { Nährstoff: Menge }. */
export function sameSupplement(a, aValues, b, bValues) {
  if (a.unit !== b.unit) return false;
  return Object.entries(aValues).every(([k, v]) => !(k in bValues) || close(v / (a.serving_amount || 1), bValues[k] / (b.serving_amount || 1), 0, 0.05));
}
