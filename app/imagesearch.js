// Jumyō Stark Prinzip Mobil – Bildersuche für Maschinen (1.206.0, wie PC 1.0.273).
// Foto wählen bzw. aufnehmen → verkleinern → nur auf Tippen an Google Cloud Vision „Web Detection“
// (eigener Schlüssel des Nutzers, nur auf diesem Handy im Browser-Speicher, nie in einer Exportdatei)
// → Begriffe und passende Maschinen aus der eigenen Datenbank. Auswertung in pcdomain `imageSearch`.
// Seit 1.207.0 zwei Orte (wie PC 1.0.274): globale Suche („search“) und Gym → Maschine hinzufügen
// („gym“). Im Gym zeigt die Trefferliste des Gyms die Vorschläge mit Bild und „Zum Gym“.
// Seit 1.210.0 (wie PC 1.0.276): zusätzlich Gemini mit Google-Suche (kommt Google Lens am nächsten,
// eigener Schlüssel „lifespan.gemini.key“) und der Knopf „In Google Lens öffnen“.
import { srowHtml } from "./rowicons.js";
import * as D from "./pcdomain.js";
import { X } from "./diary.js";
import { autoAttrs, autoSaveHtml } from "./autosave.js";

const esc = (v) => X.esc(v);
const IS = () => D.imageSearch;
const GS = () => D.geminiSearch;
/** Schlüssel nur auf diesem Gerät (nicht in IndexedDB-Sicherungen, nicht in Rückgabedateien) */
const KEY_STORE = "lifespan.vision.key";
const GEMINI_STORE = "lifespan.gemini.key";

function readKey(store) {
  try {
    return localStorage.getItem(store) ?? "";
  } catch {
    return "";
  }
}

function writeKey(store, v) {
  try {
    if (v) localStorage.setItem(store, v);
    else localStorage.removeItem(store);
    return true;
  } catch {
    return false;
  }
}

export const visionKey = () => readKey(KEY_STORE);
export const geminiKey = () => readKey(GEMINI_STORE);
const anyKey = () => Boolean(visionKey() || geminiKey());

const blank = () => ({ open: false, image: null, busy: false, error: null, result: null, gemini: null, notes: [] });
/** Zustand je Ort: „search“ (globale Suche) oder „gym“ (Maschine hinzufügen) */
const state = (ctx = "search") => {
  X.S.imgSearchBy ??= {};
  if (ctx === "search") return (X.S.imgSearch ??= blank());
  return (X.S.imgSearchBy[ctx] ??= blank());
};
const BOX = { search: "gs-image", gym: "gym-image" };
/** Rückruf je Ort, wenn ein Ergebnis kommt (das Gym zeichnet seine Trefferliste neu) */
export const imageSearchHooks = { gym: null };

/** Kennungen der Vorschläge im Gym (beste zuerst), null = keine Bildersuche gelaufen */
export function imageSearchIds(ctx) {
  const st = state(ctx);
  if (!st.open || !st.result) return null;
  return IS().matchMachines(st.result, matchList()).map((h) => h.machine.id);
}

/** Maschinen des Katalogs für den Abgleich */
function matchList() {
  return (X.S.catalog?.machines ?? [])
    .filter((m) => !m.archived)
    .map((m) => ({ id: m.id, manufacturer: m.manufacturer ?? "", series: m.series ?? "", name: m.name ?? "", displayName: m.display_name ?? "", articleNumber: m.article_number ?? null }));
}

/** Foto verkleinern (längere Seite höchstens 1024 px) → JPEG-data:-Adresse */
async function shrink(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error("Das Bild konnte nicht geöffnet werden."));
      i.src = url;
    });
    const { width, height } = IS().scaledSize(img.naturalWidth, img.naturalHeight);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    canvas.getContext("2d").drawImage(img, 0, 0, width, height);
    return canvas.toDataURL("image/jpeg", IS().IMAGE_QUALITY);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Bildersuche unter dem Suchfeld (nur wenn aufgeklappt); `ctx` = Ort */
export function imageSearchHtml(ctx = "search") {
  const st = state(ctx);
  const c = `data-ctx="${ctx}"`;
  const toggle = `<button class="btn sm${st.open ? " is-on" : ""} gs-camera" data-act="is-toggle" ${c} aria-expanded="${st.open}" aria-label="Bildersuche: Maschine per Foto finden">📷 Bildersuche</button>`;
  if (!st.open) return toggle;
  const key = anyKey();
  const res = st.result;
  const g = st.gemini;
  let results = "";
  if (res) {
    const terms = IS().searchTerms(res);
    const hits = ctx === "search" ? IS().matchMachines(res, matchList()) : [];
    const I = D.searchInfo;
    const gem =
      g && (g.label || g.machine.summary)
        ? `<div class="is-gemini">${g.label ? `<p class="small">Gemini erkennt: <b>${esc(g.label)}</b>${g.machine.confidence !== null ? ` (Sicherheit ${Math.round(g.machine.confidence * 100)} %)` : ""}</p>` : ""}${g.machine.summary ? `<p class="small">${esc(g.machine.summary)}</p>` : ""}${g.machine.movement || g.machine.muscles.length ? `<p class="muted small">${esc([g.machine.movement, g.machine.muscles.join(", ")].filter(Boolean).join(" · "))}</p>` : ""}</div>`
        : "";
    results = `<div class="is-result" aria-live="polite">${gem}
      ${terms.length ? `<p class="small">${g?.label ? "Begriffe zum Suchen:" : `Google vermutet: <b>${esc(res.bestGuess[0] ?? terms[0])}</b>`}</p><div class="is-terms">${terms.map((t) => `<button class="chip" data-act="is-term" ${c} data-arg="${esc(t)}">${esc(t)}</button>`).join("")}</div>` : `<p class="muted small">Google hat zu diesem Foto keine Begriffe gefunden.</p>`}
      ${
        ctx !== "search"
          ? `<p class="muted small card__note">Passende Maschinen stehen unten mit Bild – „Zum Gym“ nimmt sie sofort auf.</p>`
          : hits.length
          ? `<b class="small">Passende Maschinen in deiner Datenbank</b><ul class="plain-list is-machines">${hits.map((h) => `<li><button class="is-machine" data-act="gs-go" data-arg="${esc(`mach|${h.machine.id}`)}"><b>${esc(I.machineLabel(h.machine))}</b><span class="muted small">${esc([h.machine.series, h.terms[0] ? `passt zu „${h.terms[0]}“` : ""].filter(Boolean).join(" · "))}</span></button></li>`).join("")}</ul>`
          : `<b class="small">Passende Maschinen in deiner Datenbank</b><p class="muted small">Keine Maschine passt sicher. Tippe einen der Begriffe an, um danach zu suchen.</p>`
      }

      ${res.pages.length ? `<details class="is-pages"><summary class="small">Quellen und Seiten mit diesem Bild (${res.pages.length})</summary><ul class="plain-list">${res.pages.slice(0, 10).map((p) => `<li><a class="small" href="${esc(p.url)}" target="_blank" rel="noreferrer noopener">↗ ${esc(p.title || p.url)}</a></li>`).join("")}</ul></details>` : ""}
      <p class="muted small card__note">Vorschläge von Google (Gemini bzw. Cloud Vision), keine sichere Erkennung.</p>
    </div>`;
  }
  return `${toggle}<div class="is-panel">
    <p class="muted small">${esc(geminiKey() ? GS().GEMINI_PRIVACY : IS().VISION_PRIVACY)}</p>
    ${key ? "" : `<p class="small">Für die Bildersuche fehlt noch dein Google-Schlüssel (Gemini oder Cloud Vision). <button class="linkbtn" data-act="is-settings" ${c}>In Settings → Bildersuche eintragen</button></p>`}
    <label class="btn block">📷 Foto aufnehmen oder wählen<input type="file" accept="image/*" data-is-file="${ctx}" hidden></label>
    <a class="btn block ghost" href="${esc(GS().LENS_URL)}" target="_blank" rel="noreferrer noopener">↗ In Google Lens öffnen</a>
    ${st.image ? `<div class="is-preview"><img src="${st.image}" alt="Gewähltes Foto"><div class="is-send"><button class="btn primary" data-act="is-send" ${c} ${st.busy || !key ? "disabled" : ""}>${st.busy ? "Google sucht …" : "Bei Google suchen"}</button><span class="muted small">${esc([geminiKey() ? GS().GEMINI_COST : "", visionKey() ? IS().VISION_COST : ""].filter(Boolean).join(" ") || IS().VISION_COST)}</span></div></div>` : ""}
    ${st.error ? `<p class="warn" role="alert">${esc(st.error)}</p>` : ""}
    ${(st.notes ?? []).map((n) => `<p class="muted small">${esc(n)}</p>`).join("")}
    ${results}
  </div>`;
}

function redraw(ctx = "search") {
  const box = document.getElementById(BOX[ctx] ?? BOX.search);
  if (box) box.innerHTML = imageSearchHtml(ctx);
  else X.rerender();
  imageSearchHooks[ctx]?.();
}

const ctxOf = (el) => (el?.dataset?.ctx === "gym" ? "gym" : "search");

/** Dateiauswahl; true = behandelt */
export function imageSearchChange(el) {
  if (el.dataset?.isFile === undefined) return false;
  const ctx = el.dataset.isFile === "gym" ? "gym" : "search";
  const file = el.files?.[0];
  el.value = "";
  if (!file) return true;
  const st = state(ctx);
  st.error = null;
  st.result = null;
  st.gemini = null;
  st.notes = [];
  if (!String(file.type).startsWith("image/")) {
    st.error = "Bitte ein Bild wählen.";
    redraw(ctx);
    return true;
  }
  shrink(file)
    .then((img) => {
      st.image = img;
      redraw(ctx);
    })
    .catch((e) => {
      st.error = e.message;
      redraw(ctx);
    });
  return true;
}

async function send(ctx = "search") {
  const st = state(ctx);
  if (!st.image || !anyKey()) return;
  st.busy = true;
  st.error = null;
  st.notes = [];
  redraw(ctx);
  const vKey = visionKey();
  const gKey = geminiKey();
  const [gem, vis] = await Promise.allSettled([gKey ? askGemini(st.image, gKey) : Promise.resolve(null), vKey ? askVision(st.image, vKey) : Promise.resolve(null)]);
  const g = gem.status === "fulfilled" ? gem.value : null;
  const v = vis.status === "fulfilled" ? vis.value : null;
  const failed = [gem, vis].filter((r) => r.status === "rejected").map((r) => (r.reason instanceof TypeError ? "Keine Verbindung zu Google. Bitte die Internetverbindung prüfen." : r.reason?.message ?? String(r.reason)));
  st.gemini = g;
  st.result = GS().mergeDetections(g ? GS().geminiDetection(g) : null, v);
  if (!st.result && failed.length) st.error = failed.join(" ");
  else st.notes = failed;
  st.busy = false;
  redraw(ctx);
}

const fetchOpts = { referrerPolicy: "no-referrer", credentials: "omit", cache: "no-store" };
const errDetail = (text) => {
  try {
    return JSON.parse(text)?.error?.message ?? "";
  } catch {
    return "";
  }
};

async function askVision(image, key) {
  const resp = await fetch(`${IS().VISION_URL}?key=${encodeURIComponent(key)}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: IS().visionRequestBody(image), ...fetchOpts });
  const text = await resp.text();
  if (!resp.ok) {
    const d = errDetail(text);
    throw new Error(`Cloud Vision hat die Bildersuche abgelehnt (Fehler ${resp.status}${d ? `: ${d}` : ""}). Bitte den Schlüssel in Settings → Bildersuche prüfen und ob die Cloud Vision API aktiviert ist.`);
  }
  return IS().parseWebDetection(text);
}

// Gemini mit Google-Suche (1.210.0): Schlüssel im Kopf, nicht in der Adresse
async function askGemini(image, key) {
  const resp = await fetch(GS().GEMINI_URL, { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key }, body: GS().geminiRequestBody(image), ...fetchOpts });
  const text = await resp.text();
  if (!resp.ok) {
    const d = errDetail(text);
    throw new Error(`Gemini hat die Bildersuche abgelehnt (Fehler ${resp.status}${d ? `: ${d}` : ""}). Bitte den Gemini-Schlüssel in Settings → Bildersuche prüfen.`);
  }
  return GS().parseGemini(text);
}

export const imageSearchActions = {
  "is-toggle": (el) => {
    const ctx = ctxOf(el);
    const st = state(ctx);
    st.open = !st.open;
    redraw(ctx);
  },
  "is-send": (el) => void send(ctxOf(el)),
  "is-term": (el) => {
    const q = el.dataset.arg ?? "";
    if (ctxOf(el) === "gym") {
      // Begriff ins Feld „Maschine hinzufügen“: die Trefferliste sucht danach
      const input = document.getElementById("gym-q");
      if (input) {
        input.value = q;
        input.dispatchEvent(new Event("input", { bubbles: true }));
        input.scrollIntoView({ block: "start", behavior: "smooth" });
      }
      return;
    }
    X.S.gsQuery = q;
    X.S.gsOpen = null;
    const input = document.getElementById("gs-q");
    if (input) {
      input.value = q;
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.scrollIntoView({ block: "start", behavior: "smooth" });
    }
  },
  "is-settings": () => {
    X.S.setGroupsOpen = [...new Set([...(X.S.setGroupsOpen ?? []), "weiteres"])];
    X.go("settings");
    setTimeout(() => document.getElementById("set-vision")?.scrollIntoView({ block: "start" }), 80);
  },
  // data-arg „gemini“ = Gemini-Schlüssel, sonst Cloud Vision
  "vision-key-save": (el) => {
    const gem = el?.dataset?.arg === "gemini";
    const v = String(document.getElementById(gem ? "gemini-key" : "vision-key")?.value ?? "").trim();
    if (!IS().validVisionKey(v)) return X.toast("Das sieht nicht wie ein Google-API-Schlüssel aus (20–200 Zeichen, nur Buchstaben, Ziffern, „-“, „_“ und „.“).", true);
    if (!writeKey(gem ? GEMINI_STORE : KEY_STORE, v)) return X.toast("Speichern auf diesem Gerät nicht möglich.", true);
    X.toast("Schlüssel gespeichert.");
    X.rerender();
  },
  "vision-key-delete": (el) => {
    writeKey(el?.dataset?.arg === "gemini" ? GEMINI_STORE : KEY_STORE, "");
    X.toast("Schlüssel gelöscht.");
    X.rerender();
  },
};

/** Settings → Daten und Datenschutz → Bildersuche (Gemini seit 1.210.0) */
export function visionSettingsCard() {
  // Zeilen nach Vorschlag A (1.269.0, wie PC 1.0.333): Stand rechts, der Stift öffnet die Eingabe
  const open = (k) => (X.S.setEdit ?? []).includes(k);
  const block = (arg, id, title, note, has, hint) =>
    srowHtml({
      icon: "shield",
      label: title,
      note: esc(note),
      value: has ? "Schlüssel hinterlegt" : "kein Schlüssel",
      key: `vision-${arg}`,
      open: open(`vision-${arg}`),
      // Sofort speichern (1.359.5, wie PC 1.0.428): Schlüssel beim Verlassen des Feldes
      editor: `<div class="vision-key" ${autoAttrs(`vision-${arg}`, "new")}><label class="field"><span class="muted small">${has ? "Neuen Schlüssel eintragen (ersetzt den alten)" : "API-Schlüssel"}</span><input id="${id}" type="password" autocomplete="off" required placeholder="AIza… oder AQ.…"></label>
        <p class="muted small">${esc(hint)}</p>
        ${autoSaveHtml("vision-key-save", { finish: false, mode: "new", attrs: `data-arg="${arg}"`, note: "" })}${has ? `<div class="row-actions"><button class="btn" data-act="vision-key-delete" data-arg="${arg}">Schlüssel löschen</button></div>` : ""}</div>`,
    });
  return `<section class="card" id="set-vision">
    <h3>Bildersuche (Google)</h3>
    <p class="muted small card-info">In der Suche und im Gym unter „Maschine hinzufügen“ öffnet „📷 Bildersuche“ die Suche per Foto. Ein Schlüssel reicht; mit beiden ist das Ergebnis am besten. „In Google Lens öffnen“ geht ohne Schlüssel. Die Schlüssel bleiben nur auf diesem Handy und gehen in keine Exportdatei. Gemini: ${esc(GS().GEMINI_PRIVACY)} ${esc(GS().GEMINI_COST)} Cloud Vision: ${esc(IS().VISION_PRIVACY)} ${esc(IS().VISION_COST)}</p>
    <div class="srows">
    ${block("gemini", "gemini-key", "Gemini mit Google-Suche", "empfohlen, ähnlich wie Google Lens", Boolean(geminiKey()), "Google AI Studio (aistudio.google.com) → Get API key → Schlüssel erstellen.")}
    ${block("vision", "vision-key", "Cloud Vision", "Seiten mit dem gleichen Bild", Boolean(visionKey()), "Google Cloud Console → Cloud Vision API aktivieren → API-Schlüssel erstellen.")}
    </div>
  </section>`;
}
