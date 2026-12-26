// Jumyō Stark Prinzip Mobil – Kernwerte-Raster in Prime (1.260.0, wie PrimeCoreGrid.tsx am PC 1.0.323, Entwurf C):
// zehn Kacheln oben auf Prime „Heute“, grün = vorhanden, orange = fehlt heute. Gewicht, Blutdruck und Erholung
// direkt in der Kachel eintragen (Antippen klappt die Eingabe darunter auf), die übrigen öffnen ihre Seite.
// Regeln in `src/domain/coreValues.ts` (über pcdomain.js).

import * as D from "./pcdomain.js";
import * as P from "./pcdb.js";
import * as B from "./bodydata.js";
import * as L from "./logsdata.js";
import { blsEntries, buildDb } from "./diary.js";
import { esc } from "./pcview.js";
import { autoAttrs, autoSaveHtml } from "./autosave.js";

let X = null; // { S, store, uuid, toast, rerender, go }

export function initPrimeCore(ctx) {
  X = ctx;
}

const C = () => D.coreValues;
const F = (v, d = 0) => D.formatNumber(v, d);

/** g Alkohol des Tages aus den BLS-Lebensmitteln und den eingetragenen Getränken (null = weder Mahlzeit noch Getränk). */
function alcoholOn(db, date) {
  const day = P.mealDay(db, date);
  const meals = day?.meals ?? [];
  // eingetragene Getränke (1.266.0, wie PC 1.0.329)
  const drinks = (db.alcohol ?? []).filter((a) => a.date === date);
  const drinkG = drinks.reduce((sum, a) => sum + Number(a.grams), 0);
  if (!meals.length) return drinks.length ? drinkG : null;
  const items = meals.flatMap((m) => m.items.map((i) => ({ foodId: i.foodId, amount: i.amount }))).filter((i) => i.amount > 0);
  if (!items.length) return drinkG;
  try {
    const { foods, bls } = blsEntries(db, items);
    return (D.blsMicro.foodMicro(items, foods, bls).extra?.ALC ?? 0) + drinkG;
  } catch {
    return drinkG;
  }
}

/** Letzter Blutdruck mit beiden Werten am selben Tag (30 Tage zurück). */
function bpOf(db, date) {
  const from = P.addDays(date, -30);
  const sys = (db.bodyByMetric.get(C().BP_SYS_METRIC_ID) ?? []).filter((r) => r.date <= date && r.date >= from);
  const dia = db.bodyByMetric.get(C().BP_DIA_METRIC_ID) ?? [];
  for (const s of [...sys].sort((a, b) => b.date.localeCompare(a.date))) {
    const d = dia.find((x) => x.date === s.date);
    if (d) return { sys: s.value, dia: d.value, date: s.date };
  }
  return null;
}

/** Raster für Prime „Heute“ (nur für heute). `todayInput` wie in overview.js. */
export function primeCoreHtml(db, data, todayInput) {
  const st = X.S.primeCore ?? { open: null };
  const lastWeight = data.weightLast30Days?.at(-1) ?? null;
  const next = todayInput.training.next;
  // Settings → Profil „Ich lebe alkoholfrei“ (1.260.x, wie PC 1.0.324): keine Kachel, 0,0 g
  const alcoholFree = C().isAlcoholFree(db.settings.get(C().ALCOHOL_FREE_KEY) ?? null);
  const result = C().coreValues({
    date: data.date,
    sleepMin: todayInput.sleepMin,
    hrvMs: todayInput.hrvMs,
    restingHr: todayInput.restingHr,
    steps: data.neatToday?.steps ?? null,
    stepGoal: data.goal?.steps ?? null,
    weight: lastWeight ? { value: lastWeight.value, date: lastWeight.date } : null,
    readiness: data.recoveryToday?.readiness ?? null,
    proteinG: data.nutritionToday?.proteinG ?? null,
    proteinTarget: todayInput.proteinTarget,
    mealCount: data.nutritionToday?.mealCount ?? 0,
    training: { done: data.workoutsToday.map((w) => w.title), plannedToday: next && next.date === data.date ? next.name : null },
    bp: bpOf(db, data.date),
    alcoholG: alcoholFree ? 0 : alcoholOn(db, data.date),
    alcoholFree,
  });
  const tile = (t) => {
    const cls = `prime-core__tile ${t.ok ? (t.partial ? "is-ok is-partial" : "is-ok") : "is-open"}${t.edit && st.open === t.edit ? " is-selected" : ""}`;
    const body = `<span class="prime-core__label">${esc(t.label)}</span><span class="prime-core__value">${esc(t.value)}</span><span class="prime-core__meta">${esc(t.meta)}</span>`;
    return t.edit
      ? `<li><button type="button" class="${cls}" data-act="pc-open" data-arg="${t.edit}" aria-expanded="${st.open === t.edit}">${body}</button></li>`
      : `<li><button type="button" class="${cls}" data-act="menu-go" data-arg="${esc(t.link.section)}"${t.link.tab ? ` data-tab="${esc(t.link.tab)}"` : ""}>${body}</button></li>`;
  };
  let edit = "";
  if (st.open === "weight") {
    // Sofort speichern (1.359.3, wie PC 1.0.427): beim Verlassen des Feldes
    edit = `<div class="prime-core__edit" ${autoAttrs("pc-weight", "new")}><label for="pc-weight">Gewicht heute (kg)</label><input id="pc-weight" inputmode="decimal" required value="${esc(st.weight ?? "")}">${autoSaveHtml("pc-save-weight", { finish: false, mode: "new", note: "" })}</div>`;
  } else if (st.open === "bp") {
    edit = `<div class="prime-core__edit" ${autoAttrs("pc-bp", "new")}><label for="pc-sys">Systolisch</label><input id="pc-sys" inputmode="numeric" required value="${esc(st.sys ?? "")}"><label for="pc-dia">Diastolisch</label><input id="pc-dia" inputmode="numeric" required value="${esc(st.dia ?? "")}">${autoSaveHtml("pc-save-bp", { finish: false, mode: "new", note: "" })}</div>`;
  } else if (st.open === "readiness") {
    const cur = data.recoveryToday?.readiness ?? null;
    edit = `<div class="prime-core__edit" role="group" aria-label="Erholung heute, 1 bis 10"><span class="prime-core__scale-label">Wie erholt fühlst du dich? (1–10)</span><div class="prime-core__scale">${Array.from({ length: 10 }, (_, i) => i + 1)
      .map((n) => `<button type="button" class="btn sm${cur === n ? " is-on" : ""}" data-act="pc-readiness" data-arg="${n}" aria-pressed="${cur === n}">${n}</button>`)
      .join("")}</div></div>`;
  }
  const share = result.done / result.total;
  return `<section class="card prime-core"><div class="prime-core__head"><h3>Kernwerte</h3><span class="prime-core__count" role="img" aria-label="${result.done} von ${result.total} Kernwerten vorhanden"><span class="prime-core__bar" style="--share:${share}"></span>${result.done}/${result.total}</span></div>
    <ul class="prime-core__grid">${result.tiles.map(tile).join("")}</ul>${edit}${st.error ? `<p class="prime-core__error" role="alert">${esc(st.error)}</p>` : ""}</section>`;
}

async function persistBody() {
  await X.store.set("body", X.S.body.local);
}
async function persistLogs() {
  await X.store.set("logs", X.S.logs);
}

function done(msg) {
  X.S.primeCore = { open: null };
  X.toast(msg);
  X.rerender();
}

function fail(msg) {
  X.S.primeCore = { ...(X.S.primeCore ?? {}), error: msg };
  X.rerender();
}

const nowTime = () => {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

export const primeCoreActions = {
  "pc-open": (el) => {
    const key = el.dataset.arg;
    const cur = X.S.primeCore ?? { open: null };
    if (cur.open === key) {
      X.S.primeCore = { open: null };
      return X.rerender();
    }
    const db = buildDb();
    const today = X.today();
    const w = P.latestMeasurement(db, C().WEIGHT_METRIC_ID, today);
    const bp = bpOf(db, today);
    X.S.primeCore = {
      open: key,
      weight: w ? F(w.value, 1) : "",
      sys: bp ? String(bp.sys) : "",
      dia: bp ? String(bp.dia) : "",
    };
    X.rerender();
    requestAnimationFrame(() => document.getElementById(key === "bp" ? "pc-sys" : "pc-weight")?.focus());
  },
  "pc-save-weight": async () => {
    const raw = (document.getElementById("pc-weight")?.value ?? "").trim().replace(",", ".");
    const value = raw === "" ? null : Number(raw);
    try {
      B.saveValue(X.S.catalog, X.S.body.local, { metricId: C().WEIGHT_METRIC_ID, date: X.today(), value: Number.isFinite(value) ? value : null, time: nowTime(), method: "", notes: "" }, { uuid: () => X.uuid(), now: new Date() });
      await persistBody();
      done("Gewicht gespeichert.");
    } catch (e) {
      fail(e.message);
    }
  },
  "pc-save-bp": async () => {
    const num = (id) => {
      const t = (document.getElementById(id)?.value ?? "").trim();
      return /^\d+$/.test(t) ? Number(t) : null;
    };
    const sys = num("pc-sys");
    const dia = num("pc-dia");
    const problem = C().checkBloodPressure(sys, dia);
    if (problem) return fail(problem);
    try {
      const time = nowTime();
      const opt = { uuid: () => X.uuid(), now: new Date() };
      B.saveValue(X.S.catalog, X.S.body.local, { metricId: C().BP_SYS_METRIC_ID, date: X.today(), value: sys, time, method: "", notes: "" }, opt);
      B.saveValue(X.S.catalog, X.S.body.local, { metricId: C().BP_DIA_METRIC_ID, date: X.today(), value: dia, time, method: "", notes: "" }, opt);
      await persistBody();
      done("Blutdruck gespeichert.");
    } catch (e) {
      fail(e.message);
    }
  },
  "pc-readiness": async (el) => {
    const db = buildDb();
    const date = X.today();
    const r = (db.recovery ?? []).find((x) => x.date === date) ?? null;
    let regions = [];
    try {
      regions = r?.soreness_regions ? JSON.parse(r.soreness_regions) : [];
    } catch {
      regions = [];
    }
    const s = (v) => (v === null || v === undefined ? "" : String(v));
    const res = L.saveRecovery(
      db,
      X.S.logs,
      { id: r?.id ?? null, date, readiness: el.dataset.arg, fatigue: s(r?.fatigue), soreness: s(r?.soreness), stress: s(r?.stress), notes: r?.notes ?? "", regions },
      { uuid: () => X.uuid(), now: new Date() },
    );
    if (res.errors) return fail(Object.values(res.errors)[0]);
    await persistLogs();
    done("Erholung gespeichert.");
  },
};
