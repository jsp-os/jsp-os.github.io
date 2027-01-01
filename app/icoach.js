// Jumyō Stark Prinzip Mobil – iCoach.me wie am PC (1.16.0, ICoachPage.tsx): Evolve (Module mit Lerngrafiken seit
// 1.228.0 – Pakete, Katalog und Text-Quiz unter `evolve/`, Rechnung `D.evolve`; Videos aus dem Video-Ordner gibt es nur am PC), Ask iCoach.me (Fragen & Antworten zu den fünf Büchern mit Suche,
// AskTab.tsx), Downloads (die Bücher als PDF – mit Passwort geschützt), Magazin (Magazine und
// Reports als PDF, MagazineTab.tsx) und Widgets (Koffein-Zeitstrahl, CaffeineWidget.tsx).
// Inhalte liegen unter `icoach/` und werden erst beim Öffnen geladen; Rechnung aus pcdomain.js
// (src/domain/icoach.ts, magazines.ts, caffeine.ts). Koffein-Einnahmen: caffeinedata.js.

import * as D from "./pcdomain.js";
import * as CF from "./caffeinedata.js";
import { alcoholWidgetHtml } from "./alcoholview.js";
import { buildDb, today } from "./diary.js";
import * as P from "./pcdb.js";

let X = null; // { S, esc, header, toast, store, uuid, rerender, go, confirmTwice }

export function initICoach(ctx) {
  X = ctx;
}

const esc = (v) => X.esc(v);
const C = () => D.caffeine;
const M = () => D.magazines;

const TABS = [
  ["evolve", "Evolve"],
  ["ask", "Ask iCoach.me"],
  ["downloads", "Downloads"],
  ["magazin", "Magazin"],
  ["widgets", "Widgets"],
];

/**
 * PDFs liegen außerhalb des App-Bereichs (`/media/icoach/` statt `/app/`): So öffnet die
 * installierte App sie im Browserfenster mit „Fertig“ bzw. X – man kommt jederzeit zurück, auch
 * wenn man das Passwort eines Buchs nicht eingibt (1.16.1).
 */
const MEDIA = "../media/icoach/";
/** PDF-Dateien der Bände 1–7 und 9 der Ultima-Edition (mit Passwort verschlüsselt, seit 1.0.304). */
const BOOK_FILES = {
  ultima1: `${MEDIA}books/iCoachMe_Die_Masterclass_Ultima_Band1_Fundament.pdf`,
  ultima2: `${MEDIA}books/iCoachMe_Die_Masterclass_Ultima_Band2_Bewegung_und_Koerper.pdf`,
  ultima3: `${MEDIA}books/iCoachMe_Die_Masterclass_Ultima_Band3_Ernaehrung_und_Stoffwechsel.pdf`,
  ultima4: `${MEDIA}books/iCoachMe_Die_Masterclass_Ultima_Band4_Hormone_und_Blut.pdf`,
  ultima5: `${MEDIA}books/iCoachMe_Die_Masterclass_Ultima_Band5_Schlaf_Nervensystem_und_Geist.pdf`,
  ultima6: `${MEDIA}books/iCoachMe_Die_Masterclass_Ultima_Band6_Organe_Abwehr_und_Substanzen.pdf`,
  ultima7: `${MEDIA}books/iCoachMe_Die_Masterclass_Ultima_Band7_Praxis_und_Nachschlagen.pdf`,
  ultima9: `${MEDIA}books/iCoachMe_Die_Masterclass_Ultima_Band9_Stoffwechsel_im_Bodybuilding.pdf`,
};
const magazinePdf = (id) => `${MEDIA}magazin/${encodeURIComponent(id)}.pdf`;

/** Link zum Magazin (1.338.0, wie PC MagazineLink): öffnet das PDF zum Weiterlesen */
export function magazineLinkHtml(id, cls = "") {
  const m = M().MAGAZINES.find((x) => x.id === id);
  if (!m) return "";
  return `<a class="magazine-link${cls ? ` ${cls}` : ""}" href="${esc(magazinePdf(id))}" target="_blank" rel="noopener"><span aria-hidden="true">📖</span><span>Weiterlesen im Magazin <strong>„${esc(m.title)}“</strong></span></a>`;
}
/**
 * Magazine eines Reiters unten auf der Seite (1.339.0, wie PC 1.0.401, Variante A). Gleiche Liste
 * wie am PC (`magazineLinks.ts`); Schlüssel „Bereich:Reiter“.
 */
export function magazineLinksHtml(area, tab) {
  const ids = D.magazineLinks?.magazinesFor(area, tab) ?? [];
  return ids.length ? `<div class="magazine-links">${ids.map((id) => magazineLinkHtml(id)).join("")}</div>` : "";
}

const FAQ_FILES = [
  ["ultima1", "icoach/icoachme-faq-ultima1.json"],
  ["ultima2", "icoach/icoachme-faq-ultima2.json"],
  ["ultima3", "icoach/icoachme-faq-ultima3.json"],
  ["ultima4", "icoach/icoachme-faq-ultima4.json"],
  ["ultima5", "icoach/icoachme-faq-ultima5.json"],
  ["ultima6", "icoach/icoachme-faq-ultima6.json"],
  ["ultima7", "icoach/icoachme-faq-ultima7.json"],
  // Band 8 (1.339.0, wie PC 1.0.401): nur Fragen & Antworten, kein PDF
  ["ultima8", "icoach/icoachme-faq-ultima8.json"],
  ["ultima9", "icoach/icoachme-faq-ultima9.json"],
];
const PAGE = 40;

const bookHref = (book, page = null) => `${BOOK_FILES[book]}${page ? `#page=${page}` : ""}`;

/**
 * Buch-Link (1.399.0, Wunsch 29.12.2026): öffnet die genannte Seite im PDF. Ohne Seite oder ohne PDF (Band 8)
 * führt er wie bisher zur Frage. `text`: fertig maskierter Linktext ohne Seitenangabe.
 */
export function bookSourceLink(s, text, cls = "linkbtn small") {
  const page = D.sourcePage(s);
  const pages = D.describePages(s.pages);
  const label = `${text}${pages ? ` · ${esc(pages)}` : ""}`;
  return page === null
    ? `<button type="button" class="${cls}" data-act="icoach-ask" data-arg="${esc(`${s.book}|${s.question}`)}">${label}</button>`
    : `<a class="${cls}" href="${esc(bookHref(s.book, page))}" target="_blank" rel="noopener" title="Diese Stelle im Buch öffnen (Passwort nötig)">${label}</a>`;
}

// ------------------------------------------------------------------ Hauptansicht

export function viewICoach() {
  const S = X.S;
  const tab = S.icTab ?? "evolve";
  const views = { evolve: evolveTab, ask: askTab, downloads: downloadsTab, magazin: magazineTab, widgets: widgetsTab };
  return `${X.header("iCoach.me")}<main class="wrap icoach">
    <p class="icoach__brand">iCoach.Me · Ultima Edition</p>
    <nav class="tabs" aria-label="iCoach.me">${TABS.map(
      ([v, l]) => `<button class="tab ${v === tab ? "active" : ""}" data-act="ic-tab" data-arg="${v}" ${v === tab ? 'aria-current="page"' : ""}>${l}</button>`,
    ).join("")}</nav>
    ${(views[tab] ?? evolveTab)()}
  </main>`;
}

// ------------------------------------------------------------------ Evolve

/**
 * Lerngrafiken (1.228.0, wie PC 1.0.297): 9:16-Grafiken (WebP, 1080 × 1920) kommen als Pakete wie die
 * Herstellerpakete – `evolve/index.json` und `evolve/Evolve-<Modul>-<n>.json` (Base64, je
 * höchstens 3,5 MB). „Modul laden“ bzw. „Alle Module laden“ legt die Grafiken im Speicher
 * „lifespan-evolve“ ab; danach zeigt sie der Service Worker ohne Internet und ohne Wartezeit.
 * Katalog `evolve/evolve.json`; das Quiz ist Text (`evolve/quiz.json`, Fortschritt im Browser).
 */
const EVOLVE_DIR = "evolve/";
const EVOLVE_PAKETE = EVOLVE_DIR; // Pakete liegen neben Katalog und Quiz
const EVOLVE_CACHE = "lifespan-evolve";
const EVOLVE_VERSION_KEY = "lifespan.evolve.version";
const EVOLVE_LOADED_KEY = "lifespan.evolve.pakete"; // geladene Paketdateien (Liste)
const QUIZ_KEY = "lifespan.evolve.quiz";
const QUIZ_SOURCE_KEY = "lifespan.evolve.quiz.source";
let evCatalog = null;
let evIndex = null; // Paketliste (D.evolve.parsePackageIndex)
let evLoading = null;
let evError = null;
let evBusy = null; // { label, done, total } während Pakete geladen werden
// eigene Videos je Lerneinheit (1.229.0): im Speicher „lifespan-evolve“ unter evolve/videos/<Nummer>
const VIDEO_DIR = EVOLVE_DIR + "videos/";
let evVideos = null; // Set der Nummern mit Video (null = noch nicht gelesen)
let evVideosLoading = null;

const lsGet = (k) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const lsSet = (k, v) => {
  try {
    if (v === null) localStorage.removeItem(k);
    else localStorage.setItem(k, v);
  } catch {
    /* Speicher des Browsers nicht verfügbar */
  }
};
function loadedParts() {
  try {
    const a = JSON.parse(lsGet(EVOLVE_LOADED_KEY) ?? "[]");
    return new Set(Array.isArray(a) ? a.filter((x) => typeof x === "string") : []);
  } catch {
    return new Set();
  }
}
const saveLoadedParts = (set) => lsSet(EVOLVE_LOADED_KEY, JSON.stringify([...set]));

const evolveSrc = (file) => EVOLVE_DIR + file.split("/").map(encodeURIComponent).join("/");

// ------------------------------------------------------------------ Fortschritt (1.229.0, wie PC 1.0.298)

const seenSet = () => D.evolve.parseSeen(lsGet(D.evolve.SEEN_KEY));
/** Einheit als gesehen speichern; true, wenn sie neu war. */
function markUnitSeen(nr) {
  const s = seenSet();
  const n = D.evolve.markSeen(s, nr);
  if (n === s) return false;
  lsSet(D.evolve.SEEN_KEY, D.evolve.serializeSeen(n));
  return true;
}
const meter = (p, cls = "") => `<span class="evolve-meter ${cls}" aria-hidden="true"><span style="width:${p.percent}%"></span></span>`;
const progressText = (p) => `${p.done}/${p.total} · ${p.percent}\u00a0%`;

// ------------------------------------------------------------------ eigene Videos (1.229.0)

const videoKey = (nr) => VIDEO_DIR + encodeURIComponent(nr);

/** Liest, zu welchen Einheiten ein Video gespeichert ist. */
function loadVideoList() {
  if (evVideos || evVideosLoading) return;
  evVideosLoading = (async () => {
    const out = new Set();
    try {
      if ("caches" in self) {
        const cache = await caches.open(EVOLVE_CACHE);
        for (const req of await cache.keys()) {
          const m = /\/evolve\/videos\/([^/?#]+)$/.exec(req.url);
          const nr = m ? decodeURIComponent(m[1]) : "";
          if (D.evolve.isUnitNr(nr)) out.add(nr);
        }
      }
    } catch {
      /* kein Speicher – dann ohne Videos */
    }
    evVideos = out;
    evVideosLoading = null;
    if (X.S.icTab === "evolve" || !X.S.icTab) X.rerender();
  })();
}

async function saveUnitVideo(nr, file) {
  const problem = D.evolve.checkVideo(file.name, file.type, file.size);
  const ext = D.evolve.videoExtension(file.name, file.type);
  if (problem || !ext) throw new Error(problem ?? "Dieses Videoformat wird nicht unterstützt.");
  if (!("caches" in self)) throw new Error("Dieser Browser kann keine Videos speichern.");
  await X.store.persist?.();
  const type = D.evolve.VIDEO_TYPES[ext];
  const cache = await caches.open(EVOLVE_CACHE);
  await cache.put(videoKey(nr), new Response(file, { headers: { "Content-Type": type, "Content-Length": String(file.size) } }));
  (evVideos ??= new Set()).add(nr);
}

async function deleteUnitVideo(nr) {
  if ("caches" in self) await (await caches.open(EVOLVE_CACHE)).delete(videoKey(nr));
  evVideos?.delete(nr);
}

async function videoBlobUrl(nr) {
  try {
    if (!("caches" in self)) return null;
    const hit = await (await caches.open(EVOLVE_CACHE)).match(videoKey(nr));
    return hit ? URL.createObjectURL(await hit.blob()) : null;
  } catch {
    return null;
  }
}

/** Alle Grafiken aus dem Speicher „lifespan-evolve“ löschen, eigene Videos behalten. */
async function clearGraphics() {
  const cache = await caches.open(EVOLVE_CACHE);
  for (const req of await cache.keys()) {
    if (!/\/evolve\/videos\//.test(req.url)) await cache.delete(req);
  }
}

function loadEvolve() {
  if (evCatalog || evLoading) return;
  evError = null;
  evLoading = fetch(`${EVOLVE_DIR}evolve.json`, { cache: "no-cache" })
    .then(async (res) => {
      if (!res.ok) throw new Error(`Die Lerngrafiken konnten nicht geladen werden (${res.status}). Bitte mit Internet einmal öffnen.`);
      const cat = D.evolve.parseCatalog(await res.text());
      // Neuer Stand der Grafiken: alten Speicher leeren, damit keine veralteten Bilder bleiben
      const v = String(cat.version);
      if (lsGet(EVOLVE_VERSION_KEY) !== v) {
        // eigene Videos (evolve/videos/…) bleiben dabei erhalten (1.229.0)
        if (lsGet(EVOLVE_VERSION_KEY) !== null && "caches" in self) await clearGraphics().catch(() => false);
        lsSet(EVOLVE_LOADED_KEY, null);
        lsSet(EVOLVE_VERSION_KEY, v);
      }
      evCatalog = cat;
      // Paketliste (klein); fehlt sie (offline, noch nie geladen), bleiben die Knöpfe zum Laden aus
      try {
        const ri = await fetch(`${EVOLVE_PAKETE}index.json`, { cache: "no-cache" });
        if (ri.ok) evIndex = D.evolve.parsePackageIndex(await ri.text());
      } catch {
        /* ohne Paketliste weiter */
      }
    })
    .catch((e) => {
      evError = e.message;
    })
    .finally(() => {
      evLoading = null;
      if (X.S.icTab === "evolve" || !X.S.icTab) X.rerender();
    });
}

// geschütztes Leerzeichen: Zahl und Wort brechen nie um
const unitWord = (n) => `${n}\u00a0${n === 1 ? "Lerneinheit" : "Lerneinheiten"}`;

/** Gruppen der Liste: Stufen 1–3, das Quiz (ohne Stufe) nach Band. */
function evolveGroups(mod) {
  const E = D.evolve;
  const out = [];
  for (const g of E.byLevel(E.entriesOf(mod))) {
    if (g.level) {
      out.push({ label: E.LEVEL_LABELS[g.level], entries: g.entries });
      continue;
    }
    const by = new Map();
    for (const e of g.entries) {
      const src = mod.units[e.start]?.source ?? "Weitere";
      by.set(src, [...(by.get(src) ?? []), e]);
    }
    for (const [label, entries] of by) out.push({ label, entries });
  }
  return out;
}

const entryButton = (modId, e, extra = "", seen = null) => {
  const done = seen?.has(e.nr);
  const video = evVideos?.has(e.nr) ? `<span class="evolve-item__video" aria-label="mit Video">▶︎</span> ` : "";
  return `<button class="evolve-item ${done ? "is-seen" : ""}" data-act="ic-ev-open" data-arg="${esc(modId)}|${e.start}"><span class="evolve-item__nr">${done ? `<span aria-label="gesehen">✓</span> ` : ""}${esc(e.nr)}</span><span class="evolve-item__title">${esc(e.title)}</span><span class="evolve-item__type">${video}${esc(extra || e.type)}</span></button>`;
};

/** Laden-Knopf bzw. Stand eines Moduls (Pakete). */
function modulePackageLine(mod) {
  if (!evIndex) return "";
  const E = D.evolve;
  const parts = E.partsOf(evIndex, mod.id);
  if (!parts.length) return "";
  const mb = E.formatMb(parts.reduce((n, p) => n + p.bytes, 0));
  if (E.moduleLoaded(evIndex, mod.id, loadedParts())) return `<span class="muted small evolve-learn__state">✓ Auf dem Handy gespeichert</span>`;
  if (evBusy) return `<span class="muted small evolve-learn__state">${esc(evBusy.label)}</span>`;
  return `<button class="btn sm primary" data-act="ic-ev-load" data-arg="${esc(mod.id)}">Modul laden (${mb})</button>`;
}

function evolveGraphics(open) {
  if (evError) return `<p class="muted small">${esc(evError)}</p><button class="btn sm" data-act="ic-ev-retry">Erneut laden</button>`;
  if (!evCatalog) return `<p class="muted small">Lerngrafiken werden geladen …</p>`;
  if (open.id === "quiz") return quizSection();
  const mod = D.evolve.findModule(evCatalog, open.id);
  if (!mod) return "";
  const groups = evolveGroups(mod);
  const entries = groups.reduce((n, g) => n + g.entries.length, 0);
  const seen = seenSet();
  const total = D.evolve.moduleProgress(mod, seen);
  const nextOpen = groups.flatMap((g) => g.entries).find((e) => !seen.has(e.nr));
  return `<div class="evolve-learn">
      <p class="evolve-learn__head"><strong>Lerngrafiken</strong> <span class="muted small">· ${unitWord(entries)} · ${mod.units.length}\u00a0Grafiken</span></p>
      <div class="evolve-progress">
        <span class="small">Fortschritt: <strong>${progressText(total)}</strong> gesehen</span>
        <span class="evolve-meter" role="progressbar" aria-label="Fortschritt ${esc(mod.title)}" aria-valuemin="0" aria-valuemax="${total.total}" aria-valuenow="${total.done}"><span style="width:${total.percent}%"></span></span>
      </div>
      <div class="evolve-learn__actions">
        ${nextOpen && total.done > 0 ? `<button class="btn sm primary" data-act="ic-ev-open" data-arg="${esc(mod.id)}|${nextOpen.start}">Weiter mit ${esc(nextOpen.nr)}</button>` : ""}
        <button class="btn sm" data-act="ic-ev-open" data-arg="${esc(mod.id)}|0">Von vorn ansehen</button>
        ${modulePackageLine(mod)}
        ${total.done > 0 ? `<button class="btn sm" data-act="ic-ev-reset" data-arg="${esc(mod.id)}">Fortschritt zurücksetzen</button>` : ""}
      </div>
      ${groups
        .map((g, i) => {
          const p = D.evolve.progressOf(g.entries, seen);
          return `<details class="evolve-group" ${i === 0 ? "open" : ""}><summary><span class="evolve-group__label">${esc(g.label)}</span><span class="evolve-group__progress">${meter(p, "evolve-meter--group")}<span class="muted small">${p.done}/${p.total}</span></span></summary>
        <div class="evolve-list">${g.entries.map((e) => entryButton(mod.id, e, "", seen)).join("")}</div></details>`;
        })
        .join("")}
    </div>`;
}

function evolveSearch() {
  if (!evCatalog) return "";
  const q = X.S.icEvQ ?? "";
  const hits = q.trim().length > 1 ? D.evolve.searchCatalog(evCatalog, q, 40) : null;
  return `<label class="field evolve-search"><span>Lerngrafiken durchsuchen</span>
      <input id="ic-evq" type="search" data-ic="evq" value="${esc(q)}" placeholder="z. B. Kreatin, Tiefschlaf, LON-012" autocomplete="off"></label>
    ${
      hits === null
        ? `<p class="muted small">${D.evolve.totalFrames(evCatalog)}\u00a0Grafiken in ${evCatalog.modules.length}\u00a0Modulen</p>`
        : hits.length
          ? `<div class="evolve-list evolve-search__hits">${hits.map(({ module, entry }) => entryButton(module.id, entry, module.title)).join("")}</div>`
          : `<p class="muted small">Keine Lerngrafik gefunden.</p>`
    }`;
}

function evolveTab() {
  const S = X.S;
  loadEvolve();
  loadQuiz(); // klein (Text) – für die Zahl der Fragen auf der Kachel
  loadVideoList();
  const open = D.COACH_MODULES.find((m) => m.id === S.icModule) ?? null;
  const count = (id) => {
    const m = evCatalog ? D.evolve.findModule(evCatalog, id) : null;
    return m ? D.evolve.entriesOf(m).length : 0;
  };
  const tileMeta = (id) => (id === "quiz" ? (quizData ? questionWord(quizData.length) : "") : count(id) ? unitWord(count(id)) : "");
  // Fortschritt je Kachel (1.229.0)
  const seen = seenSet();
  const tileProgress = (id) => {
    if (id === "quiz") return quizData ? D.evolve.quizProgress(quizData, quizProgress()) : null;
    const m = evCatalog ? D.evolve.findModule(evCatalog, id) : null;
    return m ? D.evolve.moduleProgress(m, seen) : null;
  };
  const tileExtra = (id) => {
    const p = tileProgress(id);
    if (!p || !p.total) return "";
    return `${p.done ? `<span class="icoach-tile__pct">${p.percent}\u00a0%</span>` : ""}${meter(p, "evolve-meter--tile")}`;
  };
  return `${
    open
      ? `<section class="card icoach-module" data-sheet-panel="${esc(open.title)}" data-close="ic-module|">
      <div class="wo-head"><h3>${esc(open.title)}</h3><button class="btn sm" data-act="ic-module" data-arg="">Schließen</button></div>
      <p class="muted small">${esc(open.description)}</p>
      ${evolveGraphics(open)}
      ${open.videos === false ? "" : `<p class="muted small card__note">Die Videos zu den Modulen liegen in einem Ordner auf dem PC und werden dort abgespielt (iCoach.me → Evolve).</p>`}
      ${open.ask ? `<button class="btn block" data-act="ic-ask-module" data-arg="${esc(open.id)}">Fragen &amp; Antworten zu „${esc(open.title)}“ in Ask iCoach.me</button>` : ""}
    </section>`
      : ""
  }
    <section class="card"><h3>Module</h3>
      <div class="icoach-tiles">${D.COACH_MODULES.map(
        (m) => `<button class="icoach-tile ${open?.id === m.id ? "is-active" : ""}" data-act="ic-module" data-arg="${esc(m.id)}"><strong>${esc(m.title)}</strong><span class="muted small">${esc(m.description)}</span>${tileMeta(m.id) ? `<span class="icoach-tile__count">${tileMeta(m.id)}</span>` : ""}${tileExtra(m.id)}</button>`,
      ).join("")}</div>
      ${allPackagesLine()}
      ${evolveSearch()}
    </section>`;
}

/**
 * Betrachter (wie die Galerie der Maschinenbilder): Wischen oder ‹ › blättern, Zähler, ✕ oder Antippen
 * außerhalb schließt. Bei Coach-Check und Quiz folgt auf die Frage die Auflösung („Auflösung zeigen“).
 */
function openEvolveViewer(mod, start) {
  const E = D.evolve;
  let at = E.step(mod, start, 0);
  const box = document.createElement("div");
  box.className = "lightbox lightbox--gallery evolve-viewer";
  box.setAttribute("role", "dialog");
  box.setAttribute("aria-modal", "true");
  box.setAttribute("aria-label", mod.title);
  box.innerHTML = `<button class="lightbox__close" aria-label="Grafik schließen">✕</button>
    <button class="lightbox__nav lightbox__nav--prev" aria-label="Vorige Grafik">‹</button>
    <figure class="lightbox__figure"><img class="lightbox__img evolve-viewer__img" alt=""><video class="evolve-viewer__video" controls playsinline hidden></video><figcaption class="lightbox__caption"><span class="evolve-viewer__title"></span><span class="evolve-viewer__meta"></span><button class="btn sm evolve-viewer__answer" hidden>Auflösung zeigen</button>
      <span class="evolve-viewer__tools"><button class="btn sm evolve-viewer__play" hidden>▶︎ Video abspielen</button><button class="btn sm evolve-viewer__add">Video hinzufügen</button><button class="btn sm evolve-viewer__del" hidden>Video entfernen</button><input type="file" accept="video/mp4,video/webm,video/quicktime,.mp4,.m4v,.webm,.mov" hidden></span>
      <span class="evolve-viewer__status small" hidden></span></figcaption></figure>
    <button class="lightbox__nav lightbox__nav--next" aria-label="Nächste Grafik">›</button>`;
  const img = box.querySelector("img");
  const title = box.querySelector(".evolve-viewer__title");
  const meta = box.querySelector(".evolve-viewer__meta");
  const answer = box.querySelector(".evolve-viewer__answer");
  const video = box.querySelector("video");
  const playBtn = box.querySelector(".evolve-viewer__play");
  const addBtn = box.querySelector(".evolve-viewer__add");
  const delBtn = box.querySelector(".evolve-viewer__del");
  const fileInput = box.querySelector("input[type=file]");
  const status = box.querySelector(".evolve-viewer__status");
  let blobUrl = null;
  let videoUrl = null;
  let changed = false; // Fortschritt oder Videos geändert → Liste beim Schließen neu zeichnen
  const say = (text, bad = false) => {
    status.hidden = !text;
    status.textContent = text ?? "";
    status.classList.toggle("is-bad", bad);
  };
  const hideVideo = () => {
    video.pause();
    video.hidden = true;
    img.hidden = false;
    video.removeAttribute("src");
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    videoUrl = null;
    playBtn.textContent = "▶︎ Video abspielen";
  };
  const videoTools = () => {
    const has = !!evVideos?.has(mod.units[at].nr);
    playBtn.hidden = !has;
    delBtn.hidden = !has;
    delBtn.dataset.armed = "";
    delBtn.textContent = "Video entfernen";
    addBtn.textContent = has ? "Video ersetzen" : "Video hinzufügen";
  };
  const show = () => {
    const u = mod.units[at];
    hideVideo();
    say(null);
    if (markUnitSeen(u.nr)) changed = true;
    videoTools();
    // Grafik direkt aus dem Speicher „lifespan-evolve“ (auch ohne Service Worker); sonst aus dem Netz
    const want = at;
    cachedBlobUrl(u.file).then((url) => {
      if (want !== at) {
        if (url) URL.revokeObjectURL(url);
        return;
      }
      if (blobUrl) URL.revokeObjectURL(blobUrl);
      blobUrl = url;
      img.src = url ?? evolveSrc(u.file);
    });
    img.alt = u.title;
    title.textContent = u.title;
    meta.textContent = `${E.caption(u)} · ${E.position(mod, at)}`;
    const next = mod.units[at + 1];
    answer.hidden = !(u.part === "Frage" && next?.nr === u.nr);
  };
  const step = (d) => {
    at = E.step(mod, at, d);
    show();
  };
  const close = () => {
    hideVideo();
    if (blobUrl) URL.revokeObjectURL(blobUrl);
    box.remove();
    document.removeEventListener("keydown", onKey);
    if (changed) X.rerender();
  };
  const onKey = (e) => {
    if (e.target instanceof HTMLVideoElement && e.key !== "Escape") return;
    if (e.key === "Escape") close();
    else if (e.key === "ArrowLeft") step(-1);
    else if (e.key === "ArrowRight") step(1);
  };
  img.addEventListener("error", () => {
    meta.textContent = "Grafik noch nicht auf dem Handy – bitte mit Internet „Modul laden“ antippen.";
  });
  box.querySelector(".lightbox__nav--prev").addEventListener("click", (e) => (e.stopPropagation(), step(-1)));
  box.querySelector(".lightbox__nav--next").addEventListener("click", (e) => (e.stopPropagation(), step(1)));
  answer.addEventListener("click", (e) => (e.stopPropagation(), step(1)));
  // eigenes Video (1.229.0): bleibt nur auf diesem Handy
  playBtn.addEventListener("click", async (e) => {
    e.stopPropagation();
    if (!video.hidden) return hideVideo();
    const url = await videoBlobUrl(mod.units[at].nr);
    if (!url) return say("Das Video ist nicht mehr gespeichert.", true);
    videoUrl = url;
    video.src = url;
    img.hidden = true;
    video.hidden = false;
    playBtn.textContent = "Grafik zeigen";
    video.play().catch(() => {});
  });
  addBtn.addEventListener("click", (e) => (e.stopPropagation(), fileInput.click()));
  fileInput.addEventListener("change", async () => {
    const file = fileInput.files?.[0];
    fileInput.value = "";
    if (!file) return;
    const nr = mod.units[at].nr;
    say("Video wird gespeichert …");
    try {
      await saveUnitVideo(nr, file);
      changed = true;
      if (mod.units[at].nr === nr) {
        videoTools();
        say("Video gespeichert (nur auf diesem Handy).");
      }
    } catch (err) {
      say(err.message, true);
    }
  });
  delBtn.addEventListener("click", async (e) => {
    e.stopPropagation();
    if (delBtn.dataset.armed !== "1") {
      delBtn.dataset.armed = "1";
      delBtn.textContent = "Wirklich entfernen?";
      return;
    }
    const nr = mod.units[at].nr;
    hideVideo();
    await deleteUnitVideo(nr);
    changed = true;
    videoTools();
    say("Video entfernt.");
  });
  let x0 = null;
  box.addEventListener("touchstart", (e) => (x0 = e.touches.length === 1 && e.target !== video ? e.touches[0].clientX : null), { passive: true });
  box.addEventListener("touchend", (e) => {
    const dx = x0 === null ? 0 : (e.changedTouches[0]?.clientX ?? x0) - x0;
    x0 = null;
    if (Math.abs(dx) > 40) {
      step(dx < 0 ? 1 : -1);
      box.dataset.swiped = "1";
    }
  });
  box.addEventListener("click", (e) => {
    if (box.dataset.swiped) return void delete box.dataset.swiped;
    if (e.target === img) return step(1);
    if (e.target === video || e.target.closest(".lightbox__caption")) return;
    close();
  });
  document.addEventListener("keydown", onKey);
  document.body.appendChild(box);
  show();
  box.querySelector(".lightbox__close").focus();
}

/** Grafik aus dem Speicher als Blob-Adresse (null: nicht gespeichert bzw. kein Speicher). */
async function cachedBlobUrl(file) {
  try {
    if (!("caches" in self)) return null;
    const hit = await (await caches.open(EVOLVE_CACHE)).match(evolveSrc(file), { ignoreSearch: true });
    return hit ? URL.createObjectURL(await hit.blob()) : null;
  } catch {
    return null;
  }
}

/** „Alle Module laden“ bzw. Stand aller Pakete. */
function allPackagesLine() {
  if (!evIndex) return "";
  const E = D.evolve;
  const done = loadedParts();
  const open = evIndex.parts.filter((p) => !done.has(p.file));
  if (evBusy) {
    return `<div class="evolve-all"><p class="muted small">${esc(evBusy.label)}</p><div class="evolve-meter" role="img" aria-label="${evBusy.done} von ${evBusy.total}"><span style="width:${evBusy.total ? Math.round((evBusy.done / evBusy.total) * 100) : 0}%"></span></div></div>`;
  }
  if (!open.length) return `<p class="muted small evolve-all">✓ Alle Lerngrafiken auf dem Handy gespeichert (${D.formatNumber(evIndex.files, 0)} Grafiken).</p>`;
  const mb = E.formatMb(open.reduce((n, p) => n + p.bytes, 0));
  return `<div class="evolve-all"><button class="btn block" data-act="ic-ev-load" data-arg="">Alle Module laden (${mb})</button>
    <p class="muted small">${open.length} von ${evIndex.parts.length} Paketen fehlen noch. Am besten im WLAN; danach geht alles ohne Internet.</p></div>`;
}

/** Base64 → Bytes. */
function fromBase64(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** Ein Paket laden und seine Grafiken im Speicher „lifespan-evolve“ ablegen. */
async function installPart(cache, part) {
  const res = await fetch(EVOLVE_PAKETE + encodeURIComponent(part.file), { cache: "no-cache" });
  if (!res.ok) throw new Error(`${part.file}: nicht erreichbar (${res.status}).`);
  const pkg = D.evolve.parsePackage(await res.text());
  for (const f of pkg.files) {
    const body = new Blob([fromBase64(f.data)], { type: "image/webp" });
    await cache.put(evolveSrc(f.file), new Response(body, { headers: { "Content-Type": "image/webp", "Content-Length": String(body.size) } }));
  }
  return pkg.files.length;
}

/** Pakete eines Moduls (oder alle fehlenden) laden, eins nach dem anderen. */
async function loadPackages(moduleId) {
  if (!("caches" in self)) throw new Error("Dieser Browser kann keine Dateien offline speichern.");
  if (!evIndex) throw new Error("Die Paketliste fehlt – bitte mit Internet erneut öffnen.");
  await X.store.persist?.();
  const done = loadedParts();
  const todo = D.evolve.partsOf(evIndex, moduleId || null).filter((p) => !done.has(p.file));
  const cache = await caches.open(EVOLVE_CACHE);
  let files = 0;
  for (const [i, part] of todo.entries()) {
    evBusy = { label: `Paket ${i + 1} von ${todo.length}: ${part.title} (${D.evolve.formatMb(part.bytes)}) …`, done: i, total: todo.length };
    X.rerender();
    files += await installPart(cache, part);
    done.add(part.file);
    saveLoadedParts(done);
  }
  return { parts: todo.length, files };
}

// ------------------------------------------------------------------ Quiz als Text (1.228.0)

let quizData = null; // Fragen (D.evolve.parseQuiz)
let quizLoading = null;
let quizError = null;
const quiz = { current: null, shown: false, q: "" };

const questionWord = (n) => `${D.formatNumber(n, 0)} ${n === 1 ? "Frage" : "Fragen"}`;
const quizProgress = () => D.evolve.parseQuizProgress(lsGet(QUIZ_KEY));
const quizSource = () => {
  const s = lsGet(QUIZ_SOURCE_KEY) ?? "";
  return quizData && D.evolve.quizSources(quizData).some((x) => x.source === s) ? s : "";
};

function loadQuiz() {
  if (quizData || quizLoading) return;
  quizError = null;
  quizLoading = fetch(`${EVOLVE_DIR}quiz.json`, { cache: "no-cache" })
    .then(async (res) => {
      if (!res.ok) throw new Error(`Das Quiz konnte nicht geladen werden (${res.status}). Bitte mit Internet einmal öffnen.`);
      quizData = D.evolve.parseQuiz(await res.text());
      quiz.current = D.evolve.nextQuestion(quizData, quizProgress(), quizSource(), Math.random());
    })
    .catch((e) => {
      quizError = e.message;
    })
    .finally(() => {
      quizLoading = null;
      X.rerender();
    });
}

function nextQuiz(skip = null) {
  quiz.current = D.evolve.nextQuestion(quizData, quizProgress(), quizSource(), Math.random(), skip);
  quiz.shown = false;
}

/** Echtes Quiz: Frage lesen, „Auflösung zeigen“, selbst bewerten („Gewusst“ / „Nochmal“). */
function quizSection() {
  loadQuiz();
  if (quizError) return `<p class="muted small">${esc(quizError)}</p><button class="btn sm" data-act="ic-qz-retry">Erneut laden</button>`;
  if (!quizData) return `<p class="muted small">Quiz wird geladen …</p>`;
  const E = D.evolve;
  const src = quizSource();
  const p = quizProgress();
  const st = E.quizStats(quizData, p, src);
  const c = quiz.current;
  const hits = quiz.q.trim().length > 1 ? E.searchQuiz(quizData, quiz.q, 30) : null;
  const card = c
    ? `<article class="evolve-quiz__card" aria-live="polite">
        <p class="muted small">${esc(c.nr)} · ${esc(c.source)}${p[c.nr] === "again" ? " · nochmal" : ""}</p>
        <p class="evolve-quiz__question">${esc(c.question)}</p>
        ${
          quiz.shown
            ? `<p class="evolve-quiz__answer">${esc(c.answer)}</p>
        <div class="evolve-quiz__actions"><button class="btn primary" data-act="ic-qz-mark" data-arg="ok">Gewusst</button><button class="btn" data-act="ic-qz-mark" data-arg="again">Nochmal</button></div>`
            : `<div class="evolve-quiz__actions"><button class="btn primary" data-act="ic-qz-show">Auflösung zeigen</button><button class="btn" data-act="ic-qz-skip">Überspringen</button></div>`
        }
      </article>`
    : `<div class="evolve-quiz__card"><p><strong>Alles gewusst</strong> – ${questionWord(st.total)}${src ? ` aus „${esc(src)}“` : ""}.</p>
        <button class="btn" data-act="ic-qz-reset">Von vorn beginnen</button></div>`;
  return `<div class="evolve-quiz">
      <label class="field"><span>Band</span>
        <select data-ic="qzsrc"><option value="">Alle (${questionWord(quizData.length)})</option>${E.quizSources(quizData)
          .map((x) => `<option value="${esc(x.source)}" ${x.source === src ? "selected" : ""}>${esc(x.source)} (${questionWord(x.count)})</option>`)
          .join("")}</select></label>
      <p class="muted small evolve-quiz__stats">Gewusst ${D.formatNumber(st.ok, 0)} · Nochmal ${D.formatNumber(st.again, 0)} · Offen ${D.formatNumber(st.open, 0)}</p>
      <div class="evolve-meter" role="img" aria-label="${st.ok} von ${st.total} gewusst"><span style="width:${st.total ? Math.round((st.ok / st.total) * 100) : 0}%"></span></div>
      ${card}
      <label class="field evolve-search"><span>Im Quiz suchen</span>
        <input id="ic-qzq" type="search" data-ic="qzq" value="${esc(quiz.q)}" placeholder="z. B. Kreatin, Tiefschlaf, QZ-0012" autocomplete="off"></label>
      ${
        hits === null
          ? ""
          : hits.length
            ? `<div class="evolve-list evolve-search__hits">${hits.map((q) => `<button class="evolve-item" data-act="ic-qz-pick" data-arg="${esc(q.nr)}"><span class="evolve-item__nr">${esc(q.nr)}</span><span class="evolve-item__title">${esc(q.question)}</span><span class="evolve-item__type">${esc(q.source)}</span></button>`).join("")}</div>`
            : `<p class="muted small">Keine Frage gefunden.</p>`
      }
    </div>`;
}

// ------------------------------------------------------------------ Ask iCoach.me

let library = null; // geladene Fragen (FaqLibrary)
let loading = null;

async function loadLibrary() {
  if (library) return library;
  if (!loading) {
    loading = Promise.all(
      FAQ_FILES.map(async ([book, url]) => {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`Die Fragen konnten nicht geladen werden (${res.status}). Bitte mit Internet einmal öffnen.`);
        return { book, data: D.parseFaq(await res.text()) };
      }),
    )
      .then((sets) => {
        library = D.buildLibrary(sets);
        return library;
      })
      .catch((e) => {
        loading = null;
        throw e;
      });
  }
  return loading;
}

function askState() {
  if (!X.S.ask) X.S.ask = { q: "", group: null, part: null, chapter: null, question: null, shown: PAGE, error: null };
  return X.S.ask;
}

/** Text mit hervorgehobenen Suchtreffern. */
const marked = (text, query) => (query ? D.highlight(text, query).map((p) => (p.hit ? `<mark>${esc(p.text)}</mark>` : esc(p.text))).join("") : esc(text));

function questionItem(q, st, query, notices, showWhere) {
  const open = st.question === q.id;
  const book = D.bookOf(q);
  const page = D.firstPage(q.seiten, book);
  return `<li class="faq-q ${open ? "is-open" : ""}" id="faq-${esc(q.id)}">
    <button class="faq-q__button" data-act="ic-q" data-arg="${esc(q.id)}" aria-expanded="${open}">
      ${showWhere ? `<span class="faq-q__where muted small">${esc(D.BOOKS[book].collection)} · Teil ${esc(D.roman(q.teil))} · ${esc(q.thema)} › ${esc(q.kapitel)}</span>` : ""}
      <span>${marked(q.frage, query)}</span></button>
    ${
      open
        ? `<div class="faq-q__answer">
      <p>${marked(q.antwort, query)}</p>
      ${q.sicherheitshinweis ? `<p class="warn small">${esc(notices.get(book) ?? "")}</p>` : ""}
      <div class="faq-meta">
        ${page !== null ? `<a class="chip" href="${bookHref(book, page)}" target="_blank" rel="noopener" title="Diese Stelle im Buch öffnen (Passwort nötig)">📖 ${esc(D.describePages(q.seiten))}</a>` : ""}
        ${q.stichworte.map((s) => `<span class="chip">${marked(s, query)}</span>`).join("")}
      </div>
      ${q.auch_relevant_fuer.length ? `<p class="muted small">Auch relevant für: ${esc(q.auch_relevant_fuer.join(", "))}</p>` : ""}
    </div>`
        : ""
    }
  </li>`;
}

function askTab() {
  const st = askState();
  if (!library) {
    loadLibrary()
      .then(() => X.rerender())
      .catch((e) => {
        st.error = e.message;
        X.rerender();
      });
    return st.error ? `<section class="card"><p class="field-error">${esc(st.error)}</p></section>` : `<section class="card"><p class="muted">Fragen werden geladen …</p></section>`;
  }
  const lib = library;
  const query = st.q;
  const active = D.searchTerms(query).length > 0;
  const notices = new Map(lib.collections.map((c) => [c.book, c.data.meta.hinweistext_sicherheit]));
  const sources = lib.collections.map((c) => c.data.meta.quelle).join(" · ");
  let body;
  if (active) {
    const hits = D.searchFaq(lib.fragen, query);
    body = `<p class="muted small" aria-live="polite">${hits.length ? `${D.formatNumber(hits.length, 0)} ${hits.length === 1 ? "Frage" : "Fragen"} gefunden` : "Keine Frage gefunden – anderes Wort versuchen."}</p>
      <ul class="faq-list">${hits
        .slice(0, st.shown)
        .map((h) => questionItem(h.question, st, query, notices, true))
        .join("")}</ul>
      ${hits.length > st.shown ? `<button class="btn block" data-act="ic-more">Weitere anzeigen (${D.formatNumber(hits.length - st.shown, 0)})</button>` : ""}`;
  } else {
    body = `<ul class="faq-groups">${lib.collections
      .map((g) => {
        const gOpen = st.group === g.book;
        return `<li class="faq-group ${gOpen ? "is-open" : ""}">
        <button class="faq-row faq-row--group" data-act="ic-group" data-arg="${g.book}" aria-expanded="${gOpen}"><strong>${esc(g.label)}</strong><span class="muted small">${D.formatNumber(g.data.fragen.length, 0)} Fragen · ${g.parts.length} Teile ${gOpen ? "▴" : "▾"}</span></button>
        ${
          gOpen
            ? `<ul class="faq-parts">${g.parts
                .map((p) => {
                  const pk = `${g.book}|${p.teil}`;
                  const pOpen = st.part === pk;
                  return `<li class="faq-part ${pOpen ? "is-open" : ""}">
            <button class="faq-row" data-act="ic-part" data-arg="${esc(pk)}" aria-expanded="${pOpen}"><span><span class="muted small">Teil ${esc(D.roman(p.teil))}</span><br><strong>${esc(p.thema)}</strong></span><span class="muted small">${p.count} Fragen · ${p.chapters.length} Kapitel ${pOpen ? "▴" : "▾"}</span></button>
            ${
              pOpen
                ? `<ul class="faq-chapters">${p.chapters
                    .map((c) => {
                      const ck = `${pk}|${c.name}`;
                      const cOpen = st.chapter === ck;
                      return `<li class="faq-chapter ${cOpen ? "is-open" : ""}">
                <button class="faq-row faq-row--chapter" data-act="ic-chapter" data-arg="${esc(ck)}" aria-expanded="${cOpen}"><span>${esc(c.name)}</span><span class="muted small">${c.questions.length} ${cOpen ? "▴" : "▾"}</span></button>
                ${cOpen ? `<ul class="faq-list">${c.questions.map((q) => questionItem(q, st, "", notices, false)).join("")}</ul>` : ""}
              </li>`;
                    })
                    .join("")}</ul>`
                : ""
            }
          </li>`;
                })
                .join("")}</ul>`
            : ""
        }
      </li>`;
      })
      .join("")}</ul>`;
  }
  return `<section class="card faq">
    <div class="wo-head"><h3>Ask iCoach.me</h3></div>
    <details class="lw-info faq-sources"><summary aria-label="Welche Bücher">ⓘ ${D.formatNumber(lib.fragen.length, 0)} Fragen aus ${lib.collections.length} ${lib.collections.length === 1 ? "Buch" : "Büchern"}</summary><span class="small">${esc(sources)}</span></details>
    <div class="field"><input type="search" id="ic-q" data-ic="q" value="${esc(query)}" placeholder="Schlagwort, z. B. Kreatin, Schlaf, Ferritin …" autocomplete="off" aria-label="Fragen durchsuchen"></div>
    ${active ? "" : `<p class="muted small">Sucht in allen Büchern: Fragen, Antworten, Stichworte und Kapitel.</p>`}
    ${body}
    <p class="muted small">${esc(lib.collections[0]?.data.meta.hinweistext_sicherheit ?? "")}</p>
  </section>`;
}

/** Ziel aus einem Modul: Buch und Teil (Thema) aufklappen. */
/** Ask mit Suchwort öffnen – Buch-Symbol am Messwert (1.89.0, wie PC `MasterclassLink`, Parameter `suche`). */
export function openAskSearch(query) {
  const st = askState();
  Object.assign(st, { q: String(query ?? ""), group: null, part: null, chapter: null, question: null, shown: PAGE });
  X.S.icTab = "ask";
  X.go("icoach");
  window.scrollTo(0, 0);
}

function openTarget(target) {
  const st = askState();
  Object.assign(st, { q: "", group: null, part: null, chapter: null, question: null, shown: PAGE });
  if (!target || target.kind !== "book") return;
  st.group = target.book;
  const apply = () => {
    const c = library?.collections.find((x) => x.book === target.book);
    // 1.54.0: Ziel mit Frage (Empfehlungen unter Insights) – Teil, Kapitel und Frage aufklappen
    const q = target.question ? c?.data.fragen.find((f) => f.id === target.question) : null;
    const p = c?.parts.find((x) => (q ? x.teil === q.teil : x.thema === target.thema));
    if (p) st.part = `${c.book}|${p.teil}`;
    if (q && p) {
      st.chapter = `${c.book}|${p.teil}|${q.kapitel}`;
      st.question = q.id;
    }
  };
  if (library) apply();
  else
    loadLibrary()
      .then(() => {
        apply();
        X.rerender();
      })
      // ohne Internet: die Ansicht „Ask“ zeigt den Hinweis selbst (1.391.0, vorher Programmfehler)
      .catch(() => {});
}

// ------------------------------------------------------------------ Downloads

function downloadsTab() {
  return `<section class="card">
      <h3>Downloads</h3>
      <p class="muted small card__note">Die Bücher als PDF. Sie sind mit einem Passwort geschützt – beim Öffnen fragt das PDF-Programm danach. Das Buch öffnet sich in einem eigenen Fenster; mit „Fertig“ bzw. ✕ oben kommst du zurück in die App.</p>
    </section>
    ${D.DOWNLOAD_BOOKS.map((id) => {
      const b = D.BOOKS[id];
      return `<section class="card icoach-book">
        <div class="icoach-book__cover" aria-hidden="true"><span class="icoach-book__brand">${esc(b.brand)}</span><span class="icoach-book__title">${esc(b.title)}</span><span class="icoach-book__sub">${esc(b.subtitle)}</span></div>
        <h3>${esc(b.brand)} – ${esc(b.title)}</h3>
        <p class="small">${esc(b.subtitle)}. ${esc(b.description)}</p>
        <p class="muted small">PDF · ${b.pages} Seiten · ${esc(b.edition)} · mit Passwort</p>
        <div class="row-actions"><a class="btn primary" href="${bookHref(id)}" target="_blank" rel="noopener">Im Buch lesen</a><a class="btn" href="${bookHref(id)}" download>Herunterladen</a></div>
      </section>`;
    }).join("")}`;
}

// ------------------------------------------------------------------ Magazin

function magazineTab() {
  const S = X.S;
  const filter = S.icMagFilter ?? "alle";
  const list = M().magazinesIn(filter);
  const chips = [["alle", "Alle"], ...M().MAGAZINE_CATEGORY_ORDER.map((c) => [c, M().MAGAZINE_CATEGORY_LABELS[c]])];
  return `<section class="card"><h3>Magazin</h3>
      <p class="muted small card__note">Magazine und Reports von iCoach.Me und Jumyō Stark Prinzip als PDF – zu jedem Heft, worum es geht und was du daraus lernst.</p>
      <div class="chip-row" data-sheet="Kategorie">${chips.map(([v, l]) => `<button class="chip ${v === filter ? "on" : ""}" data-act="ic-mag-filter" data-arg="${v}">${esc(l)}</button>`).join("")}</div>
    </section>
    ${list
      .map(
        (m) => `<section class="card magazine">
      <a class="magazine__cover" href="${esc(magazinePdf(m.id))}" target="_blank" rel="noopener" title="„${esc(m.title)}“ lesen"><img src="icoach/magazin/${esc(m.id)}.jpg" alt="" loading="lazy" width="112" height="158"></a>
      <div class="magazine__body">
        <p class="muted small">${esc(m.series)} · ${esc(m.issued)}</p>
        <h3>${esc(D.softHyphenate(m.title))}</h3>
        <p class="small">${esc(m.summary)}</p>
        <p class="small"><strong>Das lernst du</strong></p>
        <ul class="small">${m.learn.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>
        <p class="muted small">${esc(M().magazineMeta(m))}</p>
        <div class="row-actions"><a class="btn primary" href="${esc(magazinePdf(m.id))}" target="_blank" rel="noopener">Lesen</a><a class="btn" href="${esc(magazinePdf(m.id))}" download>Herunterladen</a></div>
      </div>
    </section>`,
      )
      .join("")}`;
}

// ------------------------------------------------------------------ Widgets: Koffein

/**
 * Einschlafzeit und Halbwertszeit des Widgets (1.47.0): am Handy gespeichert, sonst die am PC
 * gespeicherten (`ui.caffeine` aus dem Export), sonst 22:00 Uhr und 5 Stunden.
 */
export function caffeineSettings() {
  const S = X.S;
  if (S.caffeineSettings) return C().parseCaffeineSettings(JSON.stringify(S.caffeineSettings));
  let raw = null;
  try {
    raw = buildDb().settings.get(C().CAFFEINE_SETTINGS_KEY) ?? null;
  } catch {
    raw = null;
  }
  return C().parseCaffeineSettings(raw);
}

async function saveCaffeineSettings(f) {
  const hl = D.parseDecimal(f.halfLife);
  if (C().parseClock(f.bedtime) === null || C().halfLifeError(hl) !== null) return;
  X.S.caffeineSettings = { bedtime: f.bedtime, halfLifeH: hl };
  try {
    await X.store.set("caffeineSettings", X.S.caffeineSettings);
  } catch (e) {
    X.toast("Speichern auf dem Gerät fehlgeschlagen: " + e.message, true);
  }
}

function caffeineForm() {
  const S = X.S;
  if (!S.cf) {
    const d = new Date();
    const saved = caffeineSettings();
    S.cf = { bedtime: saved.bedtime, halfLife: String(saved.halfLifeH).replace(".", ","), drinkId: "filter", time: `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`, amount: "200", errors: {} };
  }
  return S.cf;
}

const defaultAmount = (id) => {
  const ml = C().findDrink(id)?.portionMl;
  return ml === null || ml === undefined ? "" : String(ml);
};

/**
 * Einnahmen eines Tages für den Zeitstrahl: gespeicherte Portionen plus Koffein aus Nutrition
 * (Supplemente, Mahlzeiten, Fasttracking) wie am PC – auch für Sleep (1.45.5).
 */
export function caffeineIntakesOn(date, prebuilt = null) {
  const S = X.S;
  let nutritionDay = { date, intakes: [], meals: [], fast: null };
  try {
    const db = prebuilt ?? buildDb();
    nutritionDay = {
      date,
      intakes: P.intakesOn(db, date),
      meals: P.mealDay(db, date).meals,
      fast: P.fastDay(db, date),
      glasses: P.waterDay(db, date).glasses,
    };
  } catch {
    // ohne Daten vom PC nur die gespeicherten Portionen
  }
  return CF.dayIntakes(CF.intakesOn(S.catalog, S.caffeine, date), nutritionDay);
}

/** Einnahme im Format des Zeitstrahls */
const toTl = (i) => ({ id: i.id, drinkId: i.drinkId, time: i.time, mg: i.mg, ml: i.ml, label: i.label, source: i.source, timeEstimated: i.timeEstimated });

/**
 * Einnahmen des Tages plus die der Vortage (1.256.0, wie PC 1.0.319): Der Rest vom Vortag läuft
 * über Mitternacht weiter (Overview, Tagebuch, Koffein-Simulation).
 */
export function caffeineWithCarry(date) {
  let db = null;
  try {
    db = buildDb();
  } catch {
    db = null;
  }
  const previous = Array.from({ length: C().CARRY_DAYS }, (_, k) => caffeineIntakesOn(D.addDaysIso(date, -(k + 1)), db).map(toTl));
  return C().withPreviousDays(caffeineIntakesOn(date, db).map(toTl), previous);
}

/**
 * Sleep → „Koffein vor dem Schlafen“ (1.45.5, wie SleepCaffeineCard am PC): Zeitstrahl aus dem
 * Widget für den Abend vor der letzten erfassten Nacht. Einschlafzeit = Zubettgehen plus
 * Einschlafdauer, ohne Eintrag 22:00 Uhr; Halbwertszeit 5 Stunden. `logs` neueste zuerst.
 */
export function sleepCaffeineHtml(logs, todayIso) {
  const log = logs[0] ?? null;
  const night = log?.date ?? todayIso;
  const evening = D.addDaysIso(night, -1);
  const bed = log ? CF.fallAsleepClock(log.bedTime, Number(log.sleepLatencyMin)) : null;
  const saved = caffeineSettings();
  const bedtime = bed ?? saved.bedtime;
  const intakes = caffeineIntakesOn(evening);
  const t = C().caffeineTimeline(
    intakes.map((i) => ({ id: i.id, drinkId: i.drinkId, time: i.time, mg: i.mg, ml: i.ml, label: i.label, source: i.source, timeEstimated: i.timeEstimated })),
    bedtime,
    saved.halfLifeH,
  );
  const fmg = C().formatMg;
  const body = intakes.length
    ? `<div class="level-metrics">
      <div><span class="muted small">Koffein im Körper beim Einschlafen (${esc(bedtime)} Uhr)</span><strong class="level-big">${esc(fmg(t.bedtimeMg))} mg</strong></div>
      <div><span class="muted small">Aufgenommen am ${esc(D.formatDate(evening))}</span><strong>${esc(fmg(t.totalMg))} mg</strong></div>
      ${t.bedtimeShare !== null ? `<div><span class="muted small">davon beim Einschlafen noch vorhanden</span><strong>${esc(D.formatNumber(t.bedtimeShare * 100, 0))} %</strong></div>` : ""}
      ${t.clearedOffset !== null ? `<div><span class="muted small">vollständig abgebaut (höchstens ${C().CLEARED_BELOW_MG} mg)</span><strong>${esc(C().formatDayTime(t.clearedOffset).replace(/^./, (c) => c.toUpperCase()))}</strong></div>` : ""}
    </div>
    ${caffeineChart(t)}`
    : `<p class="muted">Am ${esc(D.formatDate(evening))} ist kein Koffein eingetragen – weder im Koffein-Widget noch unter Nutrition (Supplemente, Mahlzeiten, Fasttracking).</p>`;
  return `<section class="card card--sleep"><div class="wo-head"><h3>Koffein vor dem Schlafen</h3><span class="tag">${log ? `Nacht zum ${esc(D.formatDate(night))}` : "Letzte Nacht"}</span></div>
    ${body}
    <p class="muted small card-info">Zeitstrahl wie im Koffein-Widget (iCoach.me → Widgets): vollständige Aufnahme zur eingetragenen Uhrzeit, Abbau mit fester Halbwertszeit von ${esc(D.formatNumber(saved.halfLifeH, saved.halfLifeH % 1 === 0 ? 0 : 1))} Stunden (im Widget einstellbar). Einschlafzeit aus dem Schlafeintrag (Zubettgehen plus Einschlafdauer)${bed ? "" : `, ohne Eintrag ${esc(saved.bedtime)} Uhr (Einschlafzeit im Widget)`}. Vereinfachte Modellrechnung, keine Messung.</p>
  </section>`;
}

/**
 * Overview-Kachel „Koffein“ (1.69.0, wie am PC): Kennzahlen und Zeitstrahl des Tages; am heutigen
 * Tag zeigt eine senkrechte Linie den Stand jetzt (`nowOffset` = Minute ab 00:00). Gibt
 * { empty, body } zurück – die Karte baut overview.js.
 */
export function overviewCaffeine(date, nowOffset = null) {
  const saved = caffeineSettings();
  const t = C().caffeineTimeline(caffeineWithCarry(date), saved.bedtime, saved.halfLifeH);
  if (!t.all.length) return { empty: true, body: `<p class="muted">${nowOffset !== null ? "Heute" : "An diesem Tag"} ist kein Koffein im Körper – weder eingetragen (Tagebuch, Schnellerfassung, Supplemente, Mahlzeiten) noch vom Vortag übrig.</p>` };
  return {
    empty: false,
    body: `${caffeineMetrics(t)}${caffeineChart(t, nowOffset)}
    <p class="muted small">Einschlafen ${esc(saved.bedtime)} Uhr, Halbwertszeit ${esc(D.formatNumber(saved.halfLifeH, saved.halfLifeH % 1 === 0 ? 0 : 1))} Stunden (Werte aus dem Koffein-Widget). Der Rest vom Vortag läuft über Mitternacht weiter.${nowOffset !== null ? " Die senkrechte Linie zeigt den Stand jetzt." : ""}</p>`,
  };
}

/**
 * Nutrition → Tagebuch: Karte „Koffein“ unter den Mahlzeiten (1.256.0, wie PC 1.0.319).
 * `nowOffset` = Minute ab 00:00 am heutigen Tag, sonst null.
 */
export function diaryCaffeineCardHtml(date, nowOffset = null) {
  const c = overviewCaffeine(date, nowOffset);
  return `<section class="card card--nutrition"><div class="card__head"><h3>Koffein</h3><span class="tag">Modellrechnung</span></div>${c.body}</section>`;
}

/** Kennzahlen zum Zeitstrahl (Widget und Overview). */
function caffeineMetrics(t) {
  const fmg = C().formatMg;
  return `<div class="level-metrics">
      <div><span class="muted small">Koffein im Körper ${esc(C().formatDayTime(t.bedtimeOffset))}</span><strong class="level-big">${esc(fmg(t.bedtimeMg))} mg</strong></div>
      ${t.totalMg > 0 || t.carryMg === 0 ? `<div><span class="muted small">Aufgenommen</span><strong>${esc(fmg(t.totalMg))} mg</strong></div>` : ""}
      ${t.carryMg > 0 ? `<div><span class="muted small">vom Vortag um 00:00 Uhr</span><strong>${esc(fmg(t.carryMg))} mg</strong></div>` : ""}
      ${t.bedtimeShare !== null ? `<div><span class="muted small">davon zur Einschlafzeit noch vorhanden</span><strong>${esc(D.formatNumber(t.bedtimeShare * 100, 0))} %</strong></div>` : ""}
      ${t.peak && (t.peak.offset > 0 || t.carryMg === 0) ? `<div><span class="muted small">Höchstwert ${esc(C().formatDayTime(t.peak.offset))}</span><strong>${esc(fmg(t.peak.mg))} mg</strong></div>` : ""}
      ${t.clearedOffset !== null ? `<div><span class="muted small">vollständig abgebaut (höchstens ${C().CLEARED_BELOW_MG} mg)</span><strong>${esc(C().formatDayTime(t.clearedOffset).replace(/^./, (c) => c.toUpperCase()))}</strong></div>` : ""}
    </div>`;
}

function caffeineChart(t, nowOffset = null) {
  const W = 340;
  const H = 170;
  const L = 34;
  const R = 8;
  const T = 10;
  const B = 22;
  const DAY = 1440;
  const steps = [50, 100, 150, 200, 300, 400, 500, 750, 1000, 1500, 2000];
  const peak = t.peak?.mg ?? 0;
  const max = steps.find((s) => s >= peak) ?? Math.ceil(peak / 500) * 500;
  const x = (o) => L + (o / DAY) * (W - L - R);
  const y = (mg) => T + (1 - mg / max) * (H - T - B);
  const pts = C().chartPoints(t);
  const line = pts.map((p, k) => `${k ? "L" : "M"}${x(p.offset).toFixed(1)},${y(p.mg).toFixed(1)}`).join(" ");
  const bed = Math.min(t.bedtimeOffset, DAY);
  return `<svg class="pc-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Koffein im Körper über den Tag">
    ${[0, max / 2, max].map((v) => `<line x1="${L}" x2="${W - R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" class="grid"/><text x="${L - 4}" y="${(y(v) + 3).toFixed(1)}" text-anchor="end">${D.formatNumber(v, 0)}</text>`).join("")}
    <path d="${line} L${x(DAY).toFixed(1)},${y(0)} L${x(0)},${y(0)} Z" fill="var(--orange)" fill-opacity=".15"/>
    <path d="${line}" fill="none" stroke="var(--orange)" stroke-width="2"/>
    ${t.bedtimeOffset <= DAY ? `<line x1="${x(bed).toFixed(1)}" x2="${x(bed).toFixed(1)}" y1="${T}" y2="${H - B}" class="level-now"/><text x="${x(bed).toFixed(1)}" y="${T + 8}" text-anchor="middle" class="level-now__label">Schlaf</text>` : ""}
    ${nowLine(t, nowOffset, x, y, T, H - B, W)}
    ${[0, 360, 720, 1080, 1440].map((o) => `<text x="${x(o).toFixed(1)}" y="${H - 6}" text-anchor="${o === 0 ? "start" : o === 1440 ? "end" : "middle"}">${o === 1440 ? "24:00" : C().formatClock(o)}</text>`).join("")}
  </svg>`;
}

/** Senkrechte Linie „Jetzt“ mit Punkt und Wert (nur innerhalb des Tages). */
function nowLine(t, now, x, y, top, bottom, width) {
  if (now === null || now < 0 || now > 1440) return "";
  const mg = C().levelAt(t.all, now, t.halfLifeH);
  const nx = x(now);
  const right = nx < width * 0.62;
  return `<line x1="${nx.toFixed(1)}" x2="${nx.toFixed(1)}" y1="${top}" y2="${bottom}" class="cf-now"/>
    <circle cx="${nx.toFixed(1)}" cy="${y(mg).toFixed(1)}" r="3.5" class="cf-now__dot"/>
    <text x="${(right ? nx + 5 : nx - 5).toFixed(1)}" y="${top + 22}" text-anchor="${right ? "start" : "end"}" class="cf-now__label">Jetzt ${esc(C().formatClock(now))} · ${esc(C().formatMg(mg))} mg</text>`;
}

/**
 * iCoach.me → Widgets: Koffein-Simulation (1.256.0, wie PC 1.0.319, Wunsch 08.12.2026). Hier wird
 * nichts eingetragen; per Häkchen laufen die echten Werte von heute samt Rest vom Vortag mit.
 */
/** Widgets: Koffein-Simulation und darunter die Alkohol-Simulation (1.266.0, wie PC 1.0.329; seit 1.303.4 immer) */
function widgetsTab() {
  return `${caffeineWidgetHtml()}${alcoholWidgetHtml() ?? ""}`;
}

function caffeineWidgetHtml() {
  const S = X.S;
  const f = caffeineForm();
  const date = today();
  const sim = S.cfSim ?? [];
  const real = S.cfReal ? caffeineWithCarry(date) : [];
  const hl = D.parseDecimal(f.halfLife);
  const hlMsg = C().halfLifeError(hl);
  const bedOk = C().parseClock(f.bedtime) !== null;
  const t = C().caffeineTimeline([...real, ...sim], bedOk ? f.bedtime : C().DEFAULT_BEDTIME, hlMsg === null ? hl : C().DEFAULT_HALF_LIFE_H);
  const saved = caffeineSettings();
  const changed = bedOk && hlMsg === null && (saved.bedtime !== f.bedtime || saved.halfLifeH !== hl);
  const drink = C().findDrink(f.drinkId);
  const free = drink?.portionMl === null;
  const preview = C().buildIntake({ drinkId: f.drinkId, time: "12:00", amount: D.parseDecimal(f.amount) });
  const e = f.errors ?? {};
  const fmg = C().formatMg;
  const isSim = (i) => String(i.id).startsWith("sim-");
  const d = new Date();
  const nowOffset = S.cfReal ? D.caffeine.minuteOfDay(today(), d) : null;
  const drinkText = (x) => (x.portionMl === null ? `${x.label} (mg selbst eintragen)` : `${x.label} · ${x.portionMl} ml · ${x.portionMg} mg`);
  const hint = e.amount ? `<p class="field-error">${esc(e.amount)}</p>` : !free && preview.ok ? `<p class="cf-hint">entspricht <strong>${esc(fmg(preview.intake.mg))} mg</strong> Koffein</p>` : "";
  return `<section class="card cf-card">
    <div class="wo-head"><h3>Koffein-Simulation</h3><span class="tag">nichts wird eingetragen</span></div>
    <p class="muted small card__note">Nur zum Ausprobieren: Was du hier simulierst, wird nicht gespeichert. Echtes Koffein trägst du unter Nutrition → Tagebuch (Zeile „Koffein“) oder mit der Schnellerfassung ein.</p>
    <label class="check-row"><input type="checkbox" data-act="cf-real" ${S.cfReal ? "checked" : ""}> Meine aktuellen Werte übernehmen (heute eingetragen und Rest vom Vortag)</label>
    <div class="cf-block">
      <h4 class="cf-block__title">Dein Abbau</h4>
      <div class="cf-pair">
        <div class="field ${bedOk ? "" : "has-error"}"><label for="cf-bed">Einschlafzeit</label><input id="cf-bed" class="cf-input" type="time" data-cf="bedtime" value="${esc(f.bedtime)}">${bedOk ? "" : `<p class="field-error">Uhrzeit als HH:MM eingeben.</p>`}</div>
        <div class="field ${hlMsg ? "has-error" : ""}"><label for="cf-hl">Halbwertszeit</label><div class="cf-suffix"><input id="cf-hl" class="cf-input" type="text" inputmode="decimal" data-cf="halfLife" value="${esc(f.halfLife)}"><span aria-hidden="true">h</span></div>${hlMsg ? `<p class="field-error">${esc(hlMsg)}</p>` : ""}</div>
      </div>
      ${hlMsg ? "" : `<p class="cf-hint">Halbwertszeit im Durchschnitt etwa 5 Stunden, individuell sehr verschieden.</p>`}
      ${changed ? `<div class="cf-save"><button class="btn sm" data-act="cf-save-settings">Als meine Einstellung speichern</button><span class="muted small">bisher ${esc(saved.bedtime)} Uhr · ${esc(D.formatNumber(saved.halfLifeH, saved.halfLifeH % 1 === 0 ? 0 : 1))} h</span></div>` : ""}
    </div>
    <div class="cf-block">
      <h4 class="cf-block__title">Einnahme simulieren</h4>
      <div class="field ${e.drinkId ? "has-error" : ""}"><label for="cf-drink">Getränk</label><select id="cf-drink" class="cf-input" data-cf="drinkId">${C()
        .CAFFEINE_DRINKS.map((x) => `<option value="${esc(x.id)}" ${x.id === f.drinkId ? "selected" : ""}>${esc(drinkText(x))}</option>`)
        .join("")}</select></div>
      <div class="cf-pair">
        <div class="field ${e.time ? "has-error" : ""}"><label for="cf-time">Uhrzeit</label><input id="cf-time" class="cf-input" type="time" data-cf="time" value="${esc(f.time)}">${e.time ? `<p class="field-error">${esc(e.time)}</p>` : ""}</div>
        <div class="field ${e.amount ? "has-error" : ""}"><label for="cf-amount">${free ? "Koffein" : "Menge"}</label><div class="cf-suffix"><input id="cf-amount" class="cf-input" type="text" inputmode="decimal" data-cf="amount" value="${esc(f.amount)}" ${free ? 'placeholder="z. B. 200"' : ""}><span aria-hidden="true">${free ? "mg" : "ml"}</span></div></div>
      </div>
      ${hint}
      <button class="btn primary block" data-act="cf-add">Simulieren</button>
    </div>
  </section>
  ${
    t.all.length
      ? `<section class="card">
    ${caffeineMetrics(t)}
    ${caffeineChart(t, nowOffset)}
    ${
      t.intakes.length
        ? `<ul class="lab-results">${t.intakes
            .map(
              (i) => `<li><span><strong>${esc(i.time)}</strong>${i.timeEstimated ? ` <span class="muted small">(angenommen)</span>` : ""} ${esc(i.label)}<br><span class="muted small">${i.ml === null ? "" : `${D.formatNumber(i.ml, 0)} ml · `}${esc(fmg(i.mg))} mg · Rest um ${esc(f.bedtime)}: ${esc(fmg(i.atBedtimeMg))} mg · ${isSim(i) ? "Simulation" : `eingetragen${i.source && i.source !== "calculator" ? ` (${esc(C().CAFFEINE_SOURCE_LABELS[i.source] ?? i.source)})` : ""}`}</span></span>
        ${isSim(i) ? `<button class="btn sm ghost" data-act="cf-delete" data-arg="${esc(i.id)}" aria-label="Aus der Simulation entfernen">✕</button>` : ""}</li>`,
            )
            .join("")}</ul>`
        : ""
    }
    ${sim.length ? `<button class="btn sm ghost" data-act="cf-clear">Simulation leeren</button>` : ""}
    <p class="muted small card__note">Vereinfachte Modellrechnung (vollständige Aufnahme, Abbau mit fester Halbwertszeit) – keine Messung.</p>
  </section>`
      : `<section class="card"><p class="muted">${S.cfReal ? "Heute ist noch kein Koffein im Körper. " : ""}Wähle Getränk, Uhrzeit und Menge und tippe auf „Simulieren“.</p></section>`
  }`;
}

// ------------------------------------------------------------------ Aktionen

export const icoachActions = {
  "ic-tab": (el) => {
    X.S.icTab = el.dataset.arg;
    X.rerender();
  },
  "ic-module": (el) => {
    // Modul öffnet sich als Fach von unten (1.31.0) – die Seite bleibt, wo sie ist
    X.S.icModule = el.dataset.arg || null;
    X.rerender();
  },
  // Lerngrafik im Betrachter öffnen (1.228.0), Argument „modul|index“
  "ic-ev-open": (el) => {
    const [id, index] = String(el.dataset.arg).split("|");
    const mod = evCatalog ? D.evolve.findModule(evCatalog, id) : null;
    if (mod) openEvolveViewer(mod, Number(index) || 0);
  },
  // Fortschritt eines Moduls zurücksetzen (1.229.0), zweimal tippen
  "ic-ev-reset": (el) => {
    const mod = evCatalog ? D.evolve.findModule(evCatalog, el.dataset.arg) : null;
    if (!mod || !X.confirmTwice(el, "Wirklich zurücksetzen?")) return;
    lsSet(D.evolve.SEEN_KEY, D.evolve.serializeSeen(D.evolve.resetSeen(seenSet(), mod)));
    X.rerender();
  },
  "ic-ev-retry": () => {
    evError = null;
    loadEvolve();
    X.rerender();
  },
  // Pakete laden (1.228.0), Argument Modul-ID; leer = alle fehlenden
  "ic-ev-load": async (el) => {
    if (evBusy) return;
    const id = el.dataset.arg || "";
    try {
      const r = await loadPackages(id);
      evBusy = null;
      X.toast(r.parts ? `${D.formatNumber(r.files, 0)}\u00a0Grafiken aus ${r.parts}\u00a0${r.parts === 1 ? "Paket" : "Paketen"} gespeichert.` : "Schon alles gespeichert.");
    } catch (e) {
      evBusy = null;
      X.toast(`${e.message} Bereits geladene Pakete bleiben gespeichert – einfach erneut antippen.`, true);
    }
    X.rerender();
  },
  "ic-qz-retry": () => {
    quizError = null;
    loadQuiz();
    X.rerender();
  },
  "ic-qz-show": () => {
    quiz.shown = true;
    X.rerender();
  },
  "ic-qz-skip": () => {
    nextQuiz(quiz.current?.nr ?? null);
    X.rerender();
  },
  "ic-qz-mark": (el) => {
    const c = quiz.current;
    if (!c || !quizData) return;
    lsSet(QUIZ_KEY, JSON.stringify(D.evolve.markQuestion(quizProgress(), c.nr, el.dataset.arg === "ok" ? "ok" : "again")));
    nextQuiz(c.nr);
    X.rerender();
  },
  "ic-qz-reset": () => {
    if (!quizData) return;
    const src = quizSource();
    lsSet(QUIZ_KEY, JSON.stringify(D.evolve.resetQuiz(quizData, quizProgress(), src || null)));
    nextQuiz();
    X.rerender();
  },
  "ic-qz-pick": (el) => {
    const q = quizData?.find((x) => x.nr === el.dataset.arg);
    if (!q) return;
    quiz.current = q;
    quiz.shown = false;
    quiz.q = "";
    X.rerender();
  },
  // Frage aus „Empfehlungen zu deinen Hauptzielen“ öffnen (1.54.0), Argument „buch|frage“
  "icoach-ask": (el) => {
    const [book, question] = String(el.dataset.arg).split("|");
    openTarget({ kind: "book", book, thema: null, question });
    X.S.icTab = "ask";
    X.go("icoach");
    window.scrollTo(0, 0);
  },
  "ic-ask-module": (el) => {
    const m = D.COACH_MODULES.find((x) => x.id === el.dataset.arg);
    openTarget(m?.ask ?? null);
    X.S.icTab = "ask";
    X.rerender();
    window.scrollTo(0, 0);
  },
  "ic-group": (el) => {
    const st = askState();
    st.group = st.group === el.dataset.arg ? null : el.dataset.arg;
    st.part = st.chapter = st.question = null;
    X.rerender();
  },
  "ic-part": (el) => {
    const st = askState();
    st.part = st.part === el.dataset.arg ? null : el.dataset.arg;
    st.chapter = st.question = null;
    X.rerender();
  },
  "ic-chapter": (el) => {
    const st = askState();
    st.chapter = st.chapter === el.dataset.arg ? null : el.dataset.arg;
    st.question = null;
    X.rerender();
  },
  "ic-q": (el) => {
    const st = askState();
    st.question = st.question === el.dataset.arg ? null : el.dataset.arg;
    X.rerender();
    if (st.question) requestAnimationFrame(() => document.getElementById(`faq-${st.question}`)?.scrollIntoView({ block: "nearest" }));
  },
  "ic-more": () => {
    askState().shown += PAGE;
    X.rerender();
  },
  "ic-mag-filter": (el) => {
    X.S.icMagFilter = el.dataset.arg;
    X.rerender();
  },
  // Koffein-Simulation (1.256.0): nichts wird gespeichert
  "cf-add": () => {
    const S = X.S;
    const f = caffeineForm();
    const r = C().buildIntake({ drinkId: f.drinkId, time: f.time, amount: D.parseDecimal(f.amount) });
    if (!r.ok) {
      f.errors = r.errors;
      return X.rerender();
    }
    f.errors = {};
    S.cfSimNext = (S.cfSimNext ?? 0) + 1;
    S.cfSim = [...(S.cfSim ?? []), { id: `sim-${S.cfSimNext}`, ...r.intake, mg: Math.round(r.intake.mg * 10) / 10 }];
    X.rerender();
  },
  "cf-delete": (el) => {
    X.S.cfSim = (X.S.cfSim ?? []).filter((i) => i.id !== el.dataset.arg);
    X.rerender();
  },
  "cf-clear": () => {
    X.S.cfSim = [];
    X.rerender();
  },
  "cf-real": (el) => {
    X.S.cfReal = el.checked ?? !X.S.cfReal;
    X.rerender();
  },
  "cf-save-settings": async () => {
    await saveCaffeineSettings(caffeineForm());
    X.toast("Einschlaf- und Halbwertszeit gespeichert – gilt jetzt auch für Overview, Tagebuch und Sleep.");
    X.rerender();
  },
};

let searchTimer = null;

/** Eingaben; true = behandelt. */
export function icoachInput(el) {
  const S = X.S;
  if (el.dataset?.ic === "qzsrc") {
    lsSet(QUIZ_SOURCE_KEY, el.value || null);
    if (quizData) nextQuiz();
    X.rerender();
    return true;
  }
  if (el.dataset?.ic === "qzq") {
    quiz.q = el.value;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      const pos = el.selectionStart;
      X.rerender();
      const box = document.getElementById("ic-qzq");
      if (box) {
        box.focus();
        try {
          box.setSelectionRange(pos, pos);
        } catch {
          /* type=search ohne Auswahl */
        }
      }
    }, 250);
    return true;
  }
  if (el.dataset?.ic === "evq") {
    S.icEvQ = el.value;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      const pos = el.selectionStart;
      X.rerender();
      const box = document.getElementById("ic-evq");
      if (box) {
        box.focus();
        try {
          box.setSelectionRange(pos, pos);
        } catch {
          /* type=search ohne Auswahl */
        }
      }
    }, 250);
    return true;
  }
  if (el.dataset?.ic === "q") {
    const st = askState();
    st.q = el.value;
    st.shown = PAGE;
    st.question = null;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      const pos = el.selectionStart;
      X.rerender();
      const box = document.getElementById("ic-q");
      if (box) {
        box.focus();
        try {
          box.setSelectionRange(pos, pos);
        } catch {
          /* type=search ohne Auswahl */
        }
      }
    }, 250);
    return true;
  }
  const k = el.dataset?.cf;
  if (k) {
    const f = caffeineForm();
    f[k] = el.value;
    if (f.errors?.[k]) f.errors[k] = "";
    return true;
  }
  return false;
}

/** Auswahlfelder und verlassene Felder; true = behandelt. */
export function icoachChange(el) {
  const k = el.dataset?.cf;
  if (k) {
    const f = caffeineForm();
    f[k] = el.value;
    if (k === "drinkId") {
      f.amount = defaultAmount(el.value);
      f.errors = {};
    }
    const id = document.activeElement?.id;
    setTimeout(() => {
      X.rerender();
      if (id) document.getElementById(id)?.focus();
    }, 0);
    return true;
  }
  if (el.dataset?.ic) return icoachInput(el);
  return false;
}
