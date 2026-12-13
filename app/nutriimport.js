// Jumyō Stark Prinzip Mobil – Nährwerte aus Bild oder Video (1.255.0, wie PC 1.0.317).
// Screenshots oder eine Bildschirmaufnahme einer anderen App lesen (Texterkennung offline mit Tesseract),
// prüfen und als direkt eingetragene Nährwerte in die Mahlzeit übernehmen – oder als ganzen Tag
// (Mahlzeit „Tagesimport“ ohne Uhrzeit; „Ausgleich“ = nur die Differenz, „Ersetzen“ = Mahlzeiten des
// Tages löschen, danach „Rückgängig“). Die Regeln stehen in `pcdomain.nutritionImport`.

import * as D from "./pcdomain.js";
import * as N from "./nutrition.js";
import * as FT from "./fastdata.js";
import * as P from "./pcdb.js";
import { loadImage, recognizeRows } from "./ocr.js";
import { blsEntries, buildDb, nutrientCatalog } from "./diary.js";

let H = null; // Helfer aus mealplate.js: X, F, esc, trackDate, persist, addValues
export function initValuesImport(helpers) {
  H = helpers;
}

const NI = () => D.nutritionImport;
const S = () => (H.F().vimp ??= {});
const MAX_FRAMES = 15;

/** Bildquelle hochskaliert in Graustufen (dunkler Hintergrund umgekehrt) für die Texterkennung. */
function grayCanvas(source, w0, h0) {
  const f = w0 < 1000 ? Math.min(3, 1400 / w0) : 1;
  const w = Math.round(w0 * f);
  const h = Math.round(h0 * f);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, 0, 0, w, h);
  const img = ctx.getImageData(0, 0, w, h);
  const gray = D.scaleScan.prepareGray(img.data);
  for (let i = 0, j = 0; j < gray.length; i += 4, j++) {
    img.data[i] = img.data[i + 1] = img.data[i + 2] = gray[j];
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

const isVideo = (f) => f.type.startsWith("video/") || /\.(mp4|mov|m4v|webm)$/i.test(f.name);
const isImage = (f) => f.type.startsWith("image/");

async function videoFrames(file, onFrame) {
  const url = URL.createObjectURL(file);
  const v = document.createElement("video");
  v.muted = true;
  v.playsInline = true;
  v.preload = "auto";
  v.src = url;
  try {
    await new Promise((resolve, reject) => {
      v.onloadedmetadata = resolve;
      v.onerror = () => reject(new Error("Das Video lässt sich hier nicht öffnen. Bitte Screenshots wählen."));
    });
    const dur = Number.isFinite(v.duration) ? v.duration : 0;
    const step = Math.max(0.3, dur / MAX_FRAMES);
    const times = [];
    for (let t = 0; t <= dur; t += step) times.push(Math.min(t + 0.05, Math.max(0, dur - 0.05)));
    if (!times.length) times.push(0);
    for (const [i, t] of times.entries()) {
      await new Promise((resolve) => {
        v.onseeked = resolve;
        v.currentTime = t;
      });
      await onFrame(grayCanvas(v, v.videoWidth, v.videoHeight), i, times.length);
    }
  } finally {
    v.removeAttribute("src");
    v.load();
    URL.revokeObjectURL(url);
  }
}

/** Gewählte Bilder bzw. ein Video lesen. */
export async function startValuesImport(fileList) {
  const files = [...(fileList ?? [])].filter((f) => isImage(f) || isVideo(f));
  const s = S();
  Object.assign(s, { rows: null, day: false, unknown: [], mode: null, plan: null, confirm: false, msg: null, undo: null });
  if (!files.length) {
    s.msg = { error: true, text: "Bitte Bilder (PNG, JPEG) oder ein Video wählen." };
    return H.X.rerender();
  }
  const catalog = nutrientCatalog(buildDb()).nutrients;
  const readings = [];
  const busy = (text) => {
    s.busy = text;
    const el = document.getElementById("vimp-busy");
    if (el) el.textContent = text;
    else H.X.rerender();
  };
  try {
    for (const [n, file] of files.entries()) {
      if (isVideo(file)) {
        let last = "";
        await videoFrames(file, async (canvas, i, total) => {
          busy(`Standbild ${i + 1} von ${total} …`);
          const rows = await recognizeRows([canvas], null, "6");
          const key = rows.join("\n");
          if (key !== last) readings.push(NI().readNutritionRows(rows, catalog));
          last = key;
        });
      } else {
        busy(files.length > 1 ? `Bild ${n + 1} von ${files.length} …` : "Bild wird gelesen …");
        const img = await loadImage(file);
        const rows = await recognizeRows([grayCanvas(img, img.naturalWidth, img.naturalHeight)], (t) => busy(t), "6");
        readings.push(NI().readNutritionRows(rows, catalog));
      }
    }
    const r = NI().mergeReadings(readings, catalog);
    s.rows = r.lines.map((l) => ({ ...l, text: l.value === null ? "" : String(l.value).replace(".", ","), use: l.ok && l.value !== null }));
    s.day = r.day;
    s.unknown = r.unknown;
    s.dayDate = H.trackDate();
    const found = r.lines.filter((l) => l.value !== null).length;
    s.msg = found ? { text: `${found} Nährwerte erkannt – bitte prüfen.` } : { error: true, text: "Keine Nährwerte erkannt. Bitte einen Screenshot der Nährwerttabelle wählen." };
  } catch (e) {
    s.msg = { error: true, text: e.message || "Das Lesen ist fehlgeschlagen." };
  }
  s.busy = null;
  H.X.rerender();
  // Ergebnis steht im Teller oben – dorthin springen (Scanner-Seite: Kachel Y-Tracking)
  setTimeout(() => {
    const el = document.getElementById("vimp");
    if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 110, behavior: "auto" });
  }, 60);
}

function chosen() {
  const s = S();
  return NI().importValues(
    (s.rows ?? []).map((r) => {
      const v = Number(String(r.text).replace(",", "."));
      return { ...r, ok: r.use, value: String(r.text).trim() === "" || !Number.isFinite(v) ? null : v };
    }),
  );
}

const esc = (v) => H.esc(v);

/** Bereich im Teller (unter dem Scan-Menü). */
export function valuesImportHtml(mealTitle) {
  const s = H.F().vimp;
  if (!s || (!s.busy && !s.rows && !s.msg)) return "";
  const msg = s.msg ? `<p class="${s.msg.error ? "warn" : "ok"} small">${esc(s.msg.text)}</p>` : "";
  const undo = s.undo ? `<button class="btn sm" data-act="vimp-undo">↺ Rückgängig</button>` : "";
  let body = "";
  if (s.busy) body = `<p class="muted small" id="vimp-busy">${esc(s.busy)}</p>`;
  else if (s.rows?.length) {
    const rows = s.rows
      .map(
        (r, i) => `<tr class="${r.use ? "" : "is-muted"}"><td><input type="checkbox" data-vimp-use="${i}" ${r.use ? "checked" : ""} aria-label="${esc(r.label)} übernehmen"></td>
        <td>${esc(r.seen)}<span class="sub">${esc(r.label)}${r.note ? ` · ${esc(r.note)}` : ""}</span></td>
        <td class="vimp__val"><input type="text" inputmode="decimal" data-vimp-val="${i}" value="${esc(r.text)}" placeholder="–" aria-label="Wert ${esc(r.label)}"> ${esc(r.unit)}</td></tr>`,
      )
      .join("");
    const dayNote = s.day && s.mode !== "day" ? `<p class="warn small">Oben steht „Heute“ – das sieht nach der Tagessumme aus. Als kompletten Tag übernehmen? Dann gelten die Werte für alle Mahlzeiten des Tages.</p>` : "";
    const unknown = s.unknown?.length ? `<p class="muted small">Nicht zugeordnet: ${esc(s.unknown.join(" · "))}</p>` : "";
    let actions;
    if (s.mode !== "day") {
      actions = `<div class="row"><button class="btn sm primary" data-act="vimp-meal">In ${esc(mealTitle)} übernehmen</button><button class="btn sm${s.day ? " primary" : ""}" data-act="vimp-day">📅 Als kompletten Tag</button><button class="btn sm ghost" data-act="vimp-cancel">Verwerfen</button></div>`;
    } else {
      const plan = s.plan;
      const others = plan?.meals ?? [];
      const head = `<label class="field"><span>Tag</span><input type="date" id="vimp-date" value="${esc(s.dayDate)}"></label>${plan?.importMeal ? `<p class="muted small">Für diesen Tag gibt es schon einen Tagesimport – er wird durch den neuen ersetzt.</p>` : ""}`;
      if (!others.length) actions = `${head}<div class="row"><button class="btn sm primary" data-act="vimp-save" data-arg="plain">Tag übernehmen</button><button class="btn sm ghost" data-act="vimp-day-cancel">Abbrechen</button></div>`;
      else if (!s.confirm)
        actions = `${head}<p class="small">Schon eingetragen: ${others.length} ${others.length === 1 ? "Mahlzeit" : "Mahlzeiten"} (${esc(others.map((m) => `${m.title} ${Math.round(m.energyKcal)} kcal`).join(", "))}).</p>
          <ul class="muted small vimp__choices"><li><b>Ausgleich:</b> Die Mahlzeiten bleiben, nur die Differenz zum Bild kommt als „${NI().DAY_IMPORT_NAME}“ dazu.</li><li><b>Ersetzen:</b> Die Mahlzeiten des Tages werden gelöscht, der Tag zählt nur aus dem Bild (danach „Rückgängig“ möglich).</li></ul>
          <div class="row"><button class="btn sm primary" data-act="vimp-save" data-arg="balance">Ausgleich</button><button class="btn sm" data-act="vimp-confirm">Ersetzen …</button><button class="btn sm ghost" data-act="vimp-day-cancel">Abbrechen</button></div>`;
      else
        actions = `${head}<div class="mtl-ask" role="alertdialog" aria-label="Löschen bestätigen"><b>${others.length} ${others.length === 1 ? "Mahlzeit" : "Mahlzeiten"} am ${esc(D.formatDate(s.dayDate))} löschen und den Tag aus dem Bild übernehmen?</b><div class="row"><button class="btn sm danger" data-act="vimp-save" data-arg="replace">Ja, löschen und übernehmen</button><button class="btn sm ghost" data-act="vimp-confirm-no">Abbrechen</button></div></div>`;
    }
    body = `${dayNote}<div class="vimp__scroll"><table class="vimp__table"><tbody>${rows}</tbody></table></div>${unknown}${actions}`;
  }
  return `<div class="vimp" id="vimp"><h4>Nährwerte aus Bild oder Video (Y-Tracking)</h4>${msg}${undo}${body}</div>`;
}

/** Eingaben in der Tabelle; true = erledigt. */
export function valuesImportInput(el) {
  const s = H.F().vimp;
  if (!s?.rows) return false;
  if (el.dataset.vimpUse !== undefined) {
    const r = s.rows[Number(el.dataset.vimpUse)];
    if (r) r.use = el.checked;
    el.closest("tr")?.classList.toggle("is-muted", !el.checked);
    return true;
  }
  if (el.dataset.vimpVal !== undefined) {
    const r = s.rows[Number(el.dataset.vimpVal)];
    if (r) {
      r.text = el.value;
      r.use = el.value.trim() !== "";
      const box = el.closest("tr")?.querySelector("[data-vimp-use]");
      if (box) box.checked = r.use;
    }
    return true;
  }
  if (el.id === "vimp-date") {
    s.dayDate = el.value || H.trackDate();
    loadPlan();
    H.X.rerender();
    return true;
  }
  return false;
}

function loadPlan() {
  const s = S();
  const db = buildDb();
  const meals = P.mealDay(db, s.dayDate).meals;
  const name = NI().DAY_IMPORT_NAME;
  const importMeal = meals.find((m) => m.mealType === "other" && m.name === name) ?? null;
  s.plan = {
    importMeal,
    meals: meals
      .filter((m) => m !== importMeal && (m.items.length > 0 || Object.keys(m.values ?? {}).length > 0))
      .map((m) => ({ ...m, title: m.name ?? N.mealLabel(m.mealType) })),
  };
}

async function saveDay(mode) {
  const s = S();
  const X = H.X;
  const imported = chosen();
  if (!Object.keys(imported).length) return X.toast("Keine Werte gewählt.", true);
  const plan = s.plan;
  const local = X.S.food.local;
  const before = { food: JSON.parse(JSON.stringify(local)), fast: JSON.parse(JSON.stringify(X.S.fast ?? {})) };
  const opts = { uuid: () => X.uuid(), now: new Date() };
  try {
    let values = imported;
    let over = [];
    if (mode === "balance") {
      const items = plan.meals.flatMap((m) => m.items);
      const { foods, bls } = blsEntries(buildDb(), items);
      const b = NI().balanceDay(imported, NI().existingDayValues(plan.meals, foods, bls));
      values = b.values;
      over = b.over;
    } else if (mode === "replace") {
      X.S.fast = FT.normFast(X.S.fast);
      for (const m of plan.meals) {
        FT.dropMealValues(X.S.fast, m.id);
        N.deleteMeal(X.S.catalog, local, m.id, opts.now);
      }
    }
    if (mode === "balance" && !Object.keys(values).length && !plan.importMeal) {
      Object.assign(s, { rows: null, mode: null, plan: null, confirm: false, msg: { text: "Nichts zu ergänzen – die eingetragenen Mahlzeiten liegen bei allen gewählten Werten schon auf oder über dem Bild." } });
      return X.rerender();
    }
    let mealId = plan.importMeal?.id;
    if (!mealId) {
      // neue Mahlzeit „Tagesimport“ ohne Uhrzeit (ensureMeal setzt sonst die aktuelle Uhrzeit)
      mealId = N.ensureMeal(X.S.catalog, local, s.dayDate, N.extraKey(NI().DAY_IMPORT_NAME), opts);
      const row = local.meals[mealId]?.row;
      if (row) row.time = null;
    }
    await H.persist();
    const db = buildDb();
    X.S.fast = FT.normFast(X.S.fast);
    FT.saveFast(db, X.S.fast, { kind: "meal", mealId }, values, "", { ...opts, knownKeys: new Set(nutrientCatalog(db).nutrients.map((n) => n.key)), pcIds: FT.pcFastIds(X.S.catalog) });
    await X.store.set("fast", X.S.fast);
    const labels = new Map(s.rows.map((r) => [r.key, r.label]));
    const label = (k) => labels.get(k) ?? k;
    const text =
      `Tag ${D.formatDate(s.dayDate)} übernommen (Mahlzeit „${NI().DAY_IMPORT_NAME}“, ohne Uhrzeit)` +
        (mode === "balance" ? " – nur die Differenz zu den eingetragenen Mahlzeiten." : ".") +
        (mode === "replace" ? ` ${plan.meals.length} ${plan.meals.length === 1 ? "Mahlzeit" : "Mahlzeiten"} gelöscht.` : "") +
      (over.length ? ` Schon mehr eingetragen als im Bild: ${over.map(label).join(", ")}.` : "");
    Object.assign(s, { rows: null, mode: null, plan: null, confirm: false, undo: before, msg: { text } });
  } catch (e) {
    X.S.food.local = before.food;
    X.S.fast = before.fast;
    await H.persist();
    await X.store.set("fast", X.S.fast);
    s.msg = { error: true, text: e.message || "Übernehmen fehlgeschlagen." };
  }
  X.rerender();
}

export const valuesImportActions = {
  "vimp-cancel": () => {
    H.F().vimp = null;
    H.X.rerender();
  },
  "vimp-meal": () => {
    const values = chosen();
    const n = Object.keys(values).length;
    if (!n) return H.X.toast("Keine Werte gewählt.", true);
    H.addValues(values);
    H.F().vimp = { msg: { text: `${n} Nährwerte übernommen – sie stehen im Teller unter „Aus Bild“; „Eintragen“ speichert die Mahlzeit.` } };
    H.X.rerender();
  },
  "vimp-day": () => {
    const s = S();
    s.mode = "day";
    s.confirm = false;
    loadPlan();
    H.X.rerender();
  },
  "vimp-day-cancel": () => {
    Object.assign(S(), { mode: null, plan: null, confirm: false });
    H.X.rerender();
  },
  "vimp-confirm": () => {
    S().confirm = true;
    H.X.rerender();
  },
  "vimp-confirm-no": () => {
    S().confirm = false;
    H.X.rerender();
  },
  "vimp-save": (el) => void saveDay(el.dataset.arg),
  "vimp-undo": async () => {
    const s = S();
    const X = H.X;
    if (!s.undo) return;
    X.S.food.local = s.undo.food;
    X.S.fast = s.undo.fast;
    await H.persist();
    await X.store.set("fast", X.S.fast);
    H.F().vimp = { msg: { text: "Zurückgenommen – der Tag ist wieder wie vorher." } };
    X.rerender();
  },
};
