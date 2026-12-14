// Jumyō Stark Prinzip Mobil – Open Food Facts herunterladen, mit durchsuchen und Produkte übernehmen (1.58.0).
// Die Liste liegt einmal je Gerät (für alle Konten) im Speicher „global:off“, wie der BLS.
// Seit 1.209.0 (Wunsch 01.12.2026, wie am PC): Ein Treffer wird sofort als normales eigenes
// Lebensmittel angelegt (mit Strichcode) und gleich eingetragen – kein Formular dazwischen. Die Werte
// lassen sich danach jederzeit unter Datenbanken → Lebensmittel bearbeiten. Nur wenn Pflichtwerte
// fehlen, öffnet sich das Formular zum Ergänzen.

import * as O from "./off.js";
import * as TS from "./textsearch.js";
import * as N from "./nutrition.js";
import { foodActions, foodResults } from "./food.js";

let X = null; // { S, esc, header, toast, store, rerender, go, confirmTwice }

export function initOff(ctx) {
  X = ctx;
}

const esc = (v) => X.esc(v);
const fmt = (v, d = 1) => (v === null || v === undefined ? "–" : Number(v).toLocaleString("de-DE", { maximumFractionDigits: d }));

/** Beim Start: nur die kleine Kennung lesen (die Daten selbst erst bei Bedarf). */
export async function offBoot() {
  X.S.offInfo = (await X.store.getGlobal("offInfo").catch(() => null)) ?? null;
}

let loading = null;
/** Liste aus dem Gerätespeicher holen und prüfen (einmal je Sitzung); danach neu zeichnen. */
export function ensureOff({ rerender = true } = {}) {
  const S = X.S;
  if (S.off || !S.offInfo) return S.off ?? null;
  if (!loading) {
    loading = X.store
      .getGlobal("off")
      .then((text) => {
        S.off = text ? O.prepare(text) : null;
        if (!text) S.offInfo = null;
      })
      .catch(() => {
        S.off = null;
      })
      .finally(() => {
        loading = null;
        if (rerender) X.rerender();
      });
  }
  return null;
}

/** Wartet, bis die Liste bereit ist (oder null, wenn sie nicht gespeichert ist). */
export async function offReady() {
  const S = X.S;
  if (!S.offInfo) return null;
  if (S.off) return S.off;
  ensureOff({ rerender: false });
  if (loading) await loading;
  return S.off ?? null;
}

const kcalNote = (p) => {
  const d = O.kcalDeviation(p);
  return d === null ? "" : ` · kcal ↔ Makros ${d > 0 ? "+" : ""}${d} %`;
};

function hitHtml(p, act, query = "") {
  const meta = [p.brand, p.quantity, `EAN ${p.code}`].filter(Boolean).map(esc).join(" · ");
  return `<button class="item" data-act="off-use" data-arg="${esc(p.code)}|${esc(act)}"><span class="main"><span class="src-tag src-tag--off">Open Food Facts</span><b>${TS.highlightHtml(p.name, query, esc)}</b>
      <span class="muted small">${meta}</span>
      <span class="muted small">${fmt(p.energyKcal, 0)} kcal · E ${fmt(p.proteinG)} g · KH ${fmt(p.carbsG)} g · F ${fmt(p.fatG)} g je 100 ${esc(p.basisUnit)}${kcalNote(p)}</span></span><span class="chev">+</span></button>`;
}

/**
 * Treffer aus Open Food Facts unter den eigenen Lebensmitteln (und BLS). Schon übernommene
 * Produkte (gleicher Strichcode bei den eigenen Lebensmitteln) werden nicht noch einmal gezeigt.
 */
export function offResultsHtml(query, act) {
  const q = String(query ?? "").trim();
  if (!X.S.offInfo || q.length < 2) return "";
  const c = ensureOff();
  if (!c) return `<p class="muted small">Open Food Facts wird geladen …</p>`;
  const own = (code) => N.foodByBarcode(X.S.catalog, X.S.food.local, code);
  const hits = O.searchOff(c, q, 15).filter((p) => !own(p.code));
  if (!hits.length) return "";
  return `<p class="list-head small"><b>Open Food Facts</b> <span class="muted">– Tippen legt es an und trägt es ein</span></p>${hits
    .map((p) => hitHtml(p, act, q))
    .join("")}`;
}

/**
 * Nutrition → Datenbanken → Open Food Facts (1.147.0, wie OffTab.tsx am PC): Suche mit bis zu 40
 * Treffern; schon übernommene Produkte sind markiert und öffnen das eigene Lebensmittel.
 */
export function offSearchHtml(query) {
  const q = String(query ?? "").trim();
  if (!X.S.offInfo) return "";
  if (q.length < 2) return `<p class="muted small">Mindestens 2 Zeichen: Name, Marke oder Strichcode (EAN).</p>`;
  const c = ensureOff();
  if (!c) return `<p class="muted small">Open Food Facts wird geladen …</p>`;
  const hits = O.searchOff(c, q, 40);
  if (!hits.length) return `<p class="empty">Nichts gefunden.</p>`;
  return hits
    .map((p) => {
      const own = N.foodByBarcode(X.S.catalog, X.S.food.local, p.code);
      if (!own) return hitHtml(p, "food-pick", q);
      return `<button class="item" data-act="fdb-edit" data-arg="${esc(own.id)}"><span class="main"><b>${esc(p.name)}</b> <span class="tag">schon übernommen</span>
      <span class="muted small">${esc([p.brand, p.quantity, `EAN ${p.code}`].filter(Boolean).join(" · "))}</span></span><span class="chev">›</span></button>`;
    })
    .join("");
}

/** Settings-Karte (Import/Export, neben BLS 4.0). */
export function offCard() {
  const S = X.S;
  const info = S.offInfo;
  return `<section class="card">
    <h3>Open Food Facts</h3>
    <p class="small"><b>Markenprodukte</b> aus Supermärkten in Deutschland und Österreich</p>
    ${
      info
        ? `<p class="small">${fmt(info.products, 0)} geprüfte Produkte – auf diesem Gerät gespeichert (für alle Konten). Sie erscheinen bei der Lebensmittelsuche und beim Scannen (Strichcode).</p>
          <button class="btn block" data-act="off-download" ${S.offBusy ? "disabled" : ""}>${S.offBusy ? "Wird geladen …" : "Neu herunterladen"}</button>
          <button class="btn block ghost danger" data-act="off-remove">Vom Gerät entfernen</button>`
        : `<p class="muted small card-info">Optional: rund 240.000 Markenprodukte mit Nährwerten je 100 g/ml. Übernommen werden nur geprüfte Produkte (Pflichtwerte vorhanden, kcal höchstens 15 % neben der Rechnung aus den Makros). Download ca. 10 MB, auf dem Gerät ca. 25 MB. Vor dem Speichern lässt sich jedes Produkt bearbeiten; danach ist es ein normales eigenes Lebensmittel.</p>
          <button class="btn block" data-act="off-download" ${S.offBusy ? "disabled" : ""}>${S.offBusy ? "Wird geladen …" : "Open Food Facts herunterladen"}</button>`
    }
    <p class="card__note bls-source">${esc(O.OFF_LICENSE_NOTE)}, Inhalte Database Contents License (DbCL).</p>
  </section>`;
}

/** Datei laden: gepackt (gzip) oder – falls der Server schon entpackt hat – als Text. */
async function download() {
  const res = await fetch(O.OFF_FILE, { cache: "no-cache" });
  if (!res.ok) throw new Error("Open Food Facts ist gerade nicht erreichbar. Bitte mit Internet erneut versuchen.");
  const buf = await res.arrayBuffer();
  const head = new Uint8Array(buf, 0, Math.min(2, buf.byteLength));
  if (head[0] === 0x1f && head[1] === 0x8b) {
    if (typeof DecompressionStream === "undefined") throw new Error("Dieses Gerät kann die gepackte Datei nicht entpacken (iOS 16.4 oder neuer nötig).");
    const stream = new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"));
    return await new Response(stream).text();
  }
  return new TextDecoder("utf-8").decode(buf);
}

/**
 * Produkt sofort als eigenes Lebensmittel anlegen (1.209.0). Schon vorhanden (gleicher Strichcode
 * oder gleicher Name und Marke): das vorhandene nehmen, nichts überschreiben. Liefert die Zeile oder
 * null, wenn Pflichtwerte fehlen.
 */
export function takeOff(p) {
  const S = X.S;
  const local = S.food.local;
  const byCode = N.foodByBarcode(S.catalog, local, p.code);
  if (byCode) return byCode;
  const norm = (v) => String(v ?? "").trim().toLowerCase();
  const same = [...N.allFoods(S.catalog, local).values()].find((f) => !f.archived && norm(f.name) === norm(p.name) && norm(f.brand) === norm(p.brand));
  if (same) return same;
  const r = N.saveFood(S.catalog, local, O.offToForm(p, N.emptyForm()), { uuid: () => X.uuid(), now: new Date() });
  if (!r.ok) return null;
  X.store.set("nutrition", local).catch((e) => X.toast("Speichern auf dem Gerät fehlgeschlagen: " + e.message, true));
  return r.food;
}

/** Produkt ins Formular „Neues Lebensmittel“ übernehmen (alle Felder bearbeitbar). */
export function openOffForm(p, status) {
  const s = X.S.food;
  s.selected = null;
  s.known = false;
  s.scan = null;
  s.form = O.offToForm(p, N.emptyForm());
  s.offHint = true;
  s.errors = {};
  s.status = status ?? `Aus Open Food Facts: „${p.name}“. Bitte mit der Packung vergleichen, bei Bedarf ändern und speichern.`;
}

export const offActions = {
  "off-download": async () => {
    const S = X.S;
    if (S.offBusy) return;
    S.offBusy = true;
    X.rerender();
    try {
      const text = await download();
      const c = O.prepare(text);
      if (!O.count(c)) throw new Error("Die Datei enthält keine gültigen Produkte.");
      await X.store.setGlobal("off", text);
      S.offInfo = { products: O.count(c), skipped: c.skipped, at: new Date().toISOString() };
      await X.store.setGlobal("offInfo", S.offInfo);
      S.off = c;
      X.toast(`Open Food Facts gespeichert: ${fmt(O.count(c), 0)} Produkte.`);
    } catch (e) {
      X.toast(e.message || "Download fehlgeschlagen.", true);
    }
    S.offBusy = false;
    X.rerender();
  },
  "off-remove": async (el) => {
    if (!X.confirmTwice(el, "Nochmal tippen: entfernen")) return;
    const S = X.S;
    await X.store.setGlobal("off", null);
    await X.store.setGlobal("offInfo", null);
    S.off = null;
    S.offInfo = null;
    X.toast("Open Food Facts vom Gerät entfernt. Schon übernommene Lebensmittel bleiben.");
    X.rerender();
  },
  "off-use": async (el) => {
    const [code, act] = el.dataset.arg.split("|");
    const c = await offReady();
    const p = c ? O.byCode(c, code) : null;
    if (!p) return X.toast("Produkt nicht gefunden.", true);
    // 1.209.0: sofort anlegen und eintragen (wie BLS und PC)
    const food = takeOff(p);
    const fn = act ? foodActions[act] : null;
    if (food && fn) {
      if (act === "food-pick" && X.S.view !== "food") {
        X.S.food.query = "";
        X.go("food");
      }
      fn({ dataset: { arg: food.id } });
      // Trefferliste neu: das Produkt steht jetzt bei den eigenen Lebensmitteln
      const box = document.getElementById("food-results");
      if (box && act === "plt-add") box.innerHTML = foodResults(X.S.food.query ?? "", "plt-add");
      X.toast(`„${food.name}“ aus Open Food Facts angelegt.`);
      return;
    }
    X.S.food.query = "";
    openOffForm(p, food ? undefined : `Bei „${p.name}“ fehlen Pflichtwerte – bitte ergänzen und speichern.`);
    if (X.S.view !== "food") X.go("food");
    else X.rerender();
    requestAnimationFrame(() => document.getElementById("food-form")?.scrollIntoView({ block: "start", behavior: "smooth" }));
  },
};
