// Jumyō Stark Prinzip Mobil – Menü, untere Leiste, Tastatur und Neuzeichnen mit Bildlauf (aus app.js, 1.74.0).
import { resetTransientState } from "./tabreset.js";
import { appMode, modeSwitchHtml } from "./primemode.js";
import * as D from "./pcdomain.js";
import * as N from "./nutrition.js";
import { bodyOpenEntry } from "./body.js";
import { drawerHtml, QUICK, quickSheetHtml, SECTIONS, setPrimeHidden, tabbarHtml } from "./nav.js";
import { oneInputHtml, oneInputInput, usualHtml } from "./oneinput.js";
import { newGutDraft } from "./microbiome.js";
import { newCaffeineToday, today as todayIso } from "./diary.js";
import * as DP from "./devprefs.js";
import { app, esc, go, render, S, toast } from "./appbase.js";
import * as ND from "./nutridraft.js";
import { actions } from "./appactions.js";
import { applyPageMarks, hrtAlarmHtml, hrtStateNow, openHrtAlarms, markTitle, marksOf, openItemsNow, phoneTab, resetOpenItems } from "./openitems.js";

// ------------------------------------------------------------------ Menü (wie die linke Leiste am PC)

export const navRoot = document.createElement("div");

navRoot.id = "nav-root";

document.body.appendChild(navRoot);

/** Ansichten mit eigener Leiste unten (Training läuft, Speichern): dort keine Hauptleiste. */
export const NO_TABBAR = new Set(["setup", "workout", "picker", "machine", "finish", "supp-intake", "fast-entry", "account-new"]);

/**
 * Offene Punkte des Tages je Bereich (1.109.0): Map Bereich → { count, title, tab } für die orangen
 * Punkte in Menü und unterer Leiste.
 */
function navMarks() {
  const items = openItemsNow();
  const out = new Map();
  for (const id of new Set(items.map((i) => i.section))) {
    const list = marksOf(items, id);
    if (list.length) out.set(id, { count: list.length, title: markTitle(list), tab: phoneTab(list[0]) });
  }
  // Hormongabe seit 6 Stunden überfällig: „Superhuman“ leuchtet orange (1.113.0)
  const stage = hrtStateNow().stage;
  const sh = out.get("superhuman");
  if (sh && (stage === "glow" || stage === "alarm")) sh.alert = true;
  return out;
}

let lastMarks = "";
const marksKey = (m) => `${[...m.entries()].map(([id, x]) => `${id}:${x.count}${x.alert ? "!" : ""}`).join("|")}#${openHrtAlarms().length}`;

export function renderNav() {
  if (!S.catalog) {
    navRoot.innerHTML = "";
    document.body.classList.remove("has-tabbar");
    return;
  }
  const bar = !NO_TABBAR.has(S.view) && !app.querySelector(".bottom");
  // Nach jeder Änderung (Neuzeichnen) neu berechnen
  resetOpenItems();
  const marks = navMarks();
  lastMarks = marksKey(marks);
  // Prime: Bereiche aus dem Menü nehmen (Superhuman bleibt bei fälliger HRT), wie die PC-Leiste
  const hrtStage = hrtStateNow().stage;
  setPrimeHidden(D.appMode.primeHiddenAreas(appMode(), hrtStage === "glow" || hrtStage === "alarm"));
  navRoot.innerHTML =
    drawerHtml({ view: S.view, arg: S.arg, open: S.menuOpen, esc, back: S.logEdit?.back ?? null, marks, mode: modeSwitchHtml() }) +
    (bar ? tabbarHtml({ view: S.view, arg: S.arg, back: S.logEdit?.back ?? null, quickOpen: Boolean(S.quickOpen), slots: S.prefs.barSlots, sub: S.subMenu, marks }) + quickSheetHtml(Boolean(S.quickOpen), DP.quickItems(QUICK, S.prefs.quick), (S.quickOpen ? usualHtml() : "") + oneInputHtml() + (S.quickOpen ? ND.draftBarHtml(true) : "")) : "") +
    // Warnung: Hormongabe seit 12 Stunden überfällig (1.113.0)
    hrtAlarmHtml(esc);
  document.body.classList.toggle("has-tabbar", bar);
  // Mit Knopf unten entfällt der Reiter-Knopf oben links
  document.body.classList.toggle("has-submenu", Boolean(bar && S.subMenu));
  document.body.classList.toggle("menu-open", Boolean(S.menuOpen || (bar && S.quickOpen)));
  // Orange Punkte auch auf der Seite (1.143.0): Knöpfe/Überschriften, wo heute noch etwas fehlt
  applyPageMarks(app, openItemsNow());
}

/** Schnell erfassen (Design C): Ziel je Eintrag. */
/** Springt zu einem Bereich, sobald er gezeichnet ist (bis ca. 1 s nach dem Wechsel) */
function scrollToWhenReady(elementId, tries = 60) {
  const el = document.getElementById(elementId);
  if (el) {
    el.scrollIntoView({ block: "start" });
    // die Kopfleiste wird beim Scrollen kleiner: danach genau unter sie setzen
    requestAnimationFrame(() => {
      const head = document.querySelector(".top")?.getBoundingClientRect().bottom ?? 0;
      const gap = el.getBoundingClientRect().top - head - 8;
      if (Math.abs(gap) > 2) window.scrollBy(0, gap);
    });
    return;
  }
  if (tries > 0) requestAnimationFrame(() => scrollToWhenReady(elementId, tries - 1));
}

/**
 * Schnell-erfassen-Blatt schließen (1.376.3): Wasser, Koffein und Supplements aus dem Blatt speichert
 * der Nutzer selbst – sind dort Änderungen offen (und die Seite dahinter gehört nicht zu Nutrition),
 * fragt die App: speichern, verwerfen oder im Blatt bleiben.
 */
function closeQuick() {
  if (!ND.leavesDraftArea(S.view)) {
    S.quickOpen = false;
    return renderNav();
  }
  void ND.leaveDraft((q) => window.confirm(q), "in der Schnellerfassung").then((r) => {
    if (r !== "stay") {
      S.quickOpen = false;
      toast(r === "saved" ? "Gespeichert." : "Änderungen verworfen.");
    }
    render();
  });
}

export function quickGo(id) {
  S.quickOpen = false;
  S.menuOpen = false;
  const t = todayIso();
  if (id === "meal") {
    const f = S.food;
    if (f) {
      f.mealType = N.suggestMealType(new Date().getHours());
      f.trackDate = t;
      f.returnTo = "diary";
    }
    S.diaryDate = t;
    return go(f ? "food" : "diary");
  }
  if (id === "water") {
    // 1.207.0: direkt zur Karte „Wasserhaushalt“ springen, ohne zu scrollen
    S.diaryDate = t;
    go("diary");
    scrollToWhenReady("water-card");
    return;
  }
  if (id === "training") S.trainTab = "workouts";
  if (id === "checkin") {
    // seit 1.230.0 unter Training → Stage (wie PC 1.0.299)
    S.trainTab = "checkins";
    return go("training");
  }
  if (id === "body") return bodyOpenEntry(null);
  if (id === "gut") {
    // Verdauung (1.270.0): Health → Mikrobiom mit offenem Eintrag
    S.healthTab = "microbiome";
    S.gutEdit = newGutDraft("digestion");
    go("health");
    scrollToWhenReady("gut-form");
    return;
  }
  if (id === "caffeine") {
    // 1.382.1: direkt ins Formular „Koffein“ im Tagebuch (führte zur Koffein-Simulation, die nichts einträgt)
    newCaffeineToday();
    go("diary");
    scrollToWhenReady("dcf-form");
    return;
  }
  if (id === "todo") {
    // To-do (1.145.0): Checklisten mit der To-do-Liste oben, Feld „Neue Aufgabe“ im Blick
    S.todoDate = t;
    go("todos");
    requestAnimationFrame(() => document.getElementById("todos-card")?.scrollIntoView({ block: "start" }));
    return;
  }
  const view = { body: "body", training: "training", sleep: "sleep", recovery: "recovery", todo: "todos" }[id];
  return go(view ?? "home");
}

export function setMenu(open) {
  S.menuOpen = open;
  const drawer = navRoot.querySelector(".drawer");
  if (!drawer) renderNav();
  else {
    // Klassen umschalten statt neu zeichnen – so gleitet das Menü herein
    drawer.classList.toggle("open", open);
    navRoot.querySelector(".drawer-backdrop")?.classList.toggle("open", open);
    drawer.toggleAttribute("inert", !open);
    if (open) drawer.removeAttribute("aria-hidden");
    else drawer.setAttribute("aria-hidden", "true");
    document.body.classList.toggle("menu-open", open);
  }
  document.querySelector(".menu-btn")?.setAttribute("aria-expanded", open ? "true" : "false");
  if (open) navRoot.querySelector(".drawer__item.active, .drawer__item")?.focus();
}

navRoot.addEventListener("click", (ev) => {
  const el = ev.target.closest("[data-act]");
  if (!el) return;
  if (el.dataset.act === "menu-close") return setMenu(false);
  if (el.dataset.act === "menu-open-bar") {
    S.quickOpen = false;
    return setMenu(true);
  }
  if (el.dataset.act === "quick-close" || (el.dataset.act === "quick-open" && S.quickOpen)) return closeQuick();
  if (el.dataset.act === "quick-open") {
    S.quickOpen = true;
    return renderNav();
  }
  // Speichern-Leiste im Schnellblatt (1.376.3)
  if (el.dataset.act === "nd-save" || el.dataset.act === "nd-discard") return actions[el.dataset.act](el);
  if (el.dataset.act === "quick-go") return quickGo(el.dataset.arg);
  // Suchfeld im Menü (1.207.0): öffnet die Suche – vorher kam der Tipp hier nicht an
  if (el.dataset.act === "gs-open") return actions["gs-open"](el);
  // „Eingabe für alles“ in der Schnellerfassung (1.141.0)
  if (el.dataset.act === "one-save") return actions["one-save"](el);
  if (el.dataset.act === "usual-add") return actions["usual-add"](el);
  // Untermenü-Knopf (1.32.0): Fach mit den Reitern der Seite
  if (el.dataset.act === "tabs-fold") {
    S.quickOpen = false;
    return actions["tabs-fold"](el);
  }
  // Regel 1.265.0: Bereich, der schon offen ist → Offenes abbrechen (Startreiter wie bisher)
  if ((el.dataset.act === "tabbar-go" || el.dataset.act === "menu-go") && SECTIONS.find((x) => x.id === el.dataset.arg)?.view === S.view) resetTransientState(S);
  if (el.dataset.act === "tabbar-go") {
    S.menuOpen = false;
    S.quickOpen = false;
    S.pageView = "entry";
    // Mit orangem Punkt direkt zum Reiter zum Eintragen (wie im Menü)
    if (el.dataset.tab) return actions["menu-go"](el);
    const id = el.dataset.arg;
    if (id === "training") S.trainTab = "workouts";
    if (id === "nutrition") S.diaryDate = S.diaryDate ?? todayIso();
    const sec = SECTIONS.find((x) => x.id === id);
    return go(sec?.view ?? "home");
  }
  // Prime | Charged im Menü (1.219.0): Ansicht wechseln, das Menü bleibt offen und zeigt die neue Wahl
  if (el.dataset.act === "app-mode") return actions["app-mode"](el);
  // Warnung „Hormongabe überfällig“ (1.113.0)
  if (el.dataset.act === "hrt-alarm-ok" || el.dataset.act === "hrt-alarm-go") return actions[el.dataset.act](el);
  if (el.dataset.act === "menu-go") {
    S.menuOpen = false;
    if (!el.dataset.tab) S.pageView = "entry";
    // Mit orangem Punkt direkt zum Reiter zum Eintragen (z. B. Superhuman → HRT)
    if (el.dataset.tab) return actions["menu-go"](el);
    const sec = SECTIONS.find((x) => x.id === el.dataset.arg);
    return sec?.view ? go(sec.view) : go("pc-only", el.dataset.arg);
  }
});

navRoot.addEventListener("input", (ev) => oneInputInput(ev.target));
navRoot.addEventListener("keydown", (ev) => {
  if (ev.key === "Enter" && ev.target?.dataset?.one === "text") {
    ev.preventDefault();
    if (!navRoot.querySelector('[data-act="one-save"]')?.disabled) void actions["one-save"]();
  }
});

document.addEventListener("keydown", (ev) => {
  if (ev.key === "Escape" && S.menuOpen) setMenu(false);
  if (ev.key === "Escape" && S.quickOpen) closeQuick();
});

/**
 * Grundansicht (1.40.0): Die App vergrößert nie (index.html: „maximum-scale=1“ – iOS zoomt beim
 * Antippen eines Felds nicht mehr hinein, das nächste Feld ist direkt antippbar). Nach dem Schließen
 * der Tastatur bzw. dem Verlassen eines Felds rastet die Ansicht wieder ein: keine seitliche
 * Verschiebung, Kopf und untere Leiste an ihrem Platz (iOS lässt sonst manchmal einen Versatz stehen).
 */
export const isField = (el) => el?.matches?.("input, textarea, select");

export function settleViewport() {
  if (isField(document.activeElement)) return;
  const max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  const y = Math.min(window.scrollY, max);
  // iOS lässt nach der Tastatur manchmal einen Versatz stehen (Video 27.12.2026: Pause und „Training beenden“ hingen
  // oben statt unten). Dieselbe Stelle noch einmal anzusteuern ändert nichts, erst ein Pixel hin und zurück löst ihn.
  if ((window.visualViewport?.offsetTop ?? 0) > 1) window.scrollTo(0, y > 0 ? y - 1 : y + 1);
  window.scrollTo(0, y);
}

/**
 * Beim Tippen bleibt die Seite stehen (1.393.0, Video 27.12.2026): Mit stehengebliebenem Versatz scrollte iOS nach der
 * ersten Ziffer ans Seitenende. Ist das Feld nach einer Eingabe plötzlich nicht mehr zu sehen und hat niemand selbst
 * gescrollt, geht es zurück an die Stelle von vorher.
 */
const pageTop = () => window.scrollY + (window.visualViewport?.offsetTop ?? 0);
const fieldSeen = (el) => {
  const vv = window.visualViewport;
  const top = el.getBoundingClientRect().top - (vv?.offsetTop ?? 0);
  return top > -4 && top < (vv?.height ?? window.innerHeight) - 8;
};
let halt = null;
const holdField = (ev) => {
  if (!typingField(ev.target) || !fieldSeen(ev.target)) return;
  halt = { el: ev.target, top: pageTop(), until: Date.now() + 700, tries: 4 };
};
const backToField = () => {
  if (!halt || Date.now() > halt.until || halt.tries <= 0) return;
  const { el, top } = halt;
  if (!el.isConnected || document.activeElement !== el || fieldSeen(el)) return;
  halt.tries -= 1;
  window.scrollBy(0, top - pageTop());
  if (!fieldSeen(el)) el.scrollIntoView({ block: "center" });
};
document.addEventListener("beforeinput", holdField, true);
document.addEventListener("input", () => [0, 60, 160, 320, 600].forEach((ms) => setTimeout(backToField, ms)), true);
window.addEventListener("scroll", backToField, { passive: true });
window.visualViewport?.addEventListener("scroll", backToField);
// eigenes Scrollen geht immer vor
for (const name of ["touchmove", "wheel", "pointerdown"]) window.addEventListener(name, () => (halt = null), { passive: true, capture: true });

/** Der Versatz bleibt oft erst nach der Bewegung der Tastatur stehen: später noch einmal nachsehen, sonst nichts tun. */
const settleLater = () => {
  for (const ms of [300, 700]) setTimeout(() => (window.visualViewport?.offsetTop ?? 0) > 1 && settleViewport(), ms);
};

document.addEventListener("focusout", (ev) => {
  if (!isField(ev.target)) return;
  setTimeout(settleViewport, 80);
  settleLater();
});

{
  // Tastatur zu: sichtbare Höhe wächst wieder auf die volle Höhe
  let lastH = window.visualViewport?.height ?? window.innerHeight;
  window.visualViewport?.addEventListener("resize", () => {
    const h = window.visualViewport.height;
    if (h > lastH + 80) {
      setTimeout(settleViewport, 50);
      settleLater();
    }
    lastH = h;
  });
}

/**
 * Tastatur offen (1.59.0, Wunsch des Nutzers): Solange ein Eingabefeld den Fokus hat, bleibt die
 * untere Menüleiste ausgeblendet – sie würde sonst über der Tastatur stehen und der Auswahl Platz
 * nehmen. Die Lebensmittelsuche springt beim Antippen ganz nach oben (unter den Kopf), darunter ist
 * genug Platz, damit das auch am Seitenende geht.
 */
export const TYPING = /^(text|search|number|email|tel|url|password)$/;

export const typingField = (el) => el?.matches?.("textarea") || (el?.matches?.("input") && TYPING.test(el.type || "text"));

document.addEventListener("focusin", (ev) => {
  if (!typingField(ev.target)) return;
  document.body.classList.add("is-typing");
  // Mahlzeit erfassen (1.182.0): das Suchfeld selbst nach oben (Kopf der Karte wird im Suchmodus ausgeblendet)
  const search = ev.target.id === "food-q" || ev.target.id === "dish-q" ? (ev.target.closest(".plt-searchbar") ?? ev.target.closest(".card")) : null;
  if (search) {
    document.body.classList.add("is-searching");
    // nach dem Aufgehen der Tastatur (Ansicht wird kleiner) ausrichten
    const align = () => search.scrollIntoView({ block: "start" });
    requestAnimationFrame(align);
    setTimeout(align, 320);
  }
});

/**
 * Leiste wieder zeigen, wenn kein Eingabefeld mehr den Fokus hat (1.209.1, Fehler aus dem Video
 * 01.12.2026): Wird ein Feld mit Fokus beim Neuzeichnen entfernt (z. B. Menge in der Mahlzeitliste
 * gespeichert), meldet iOS kein „focusout“ – dann blieb die Menüleiste verschwunden.
 */
export function clearStaleTyping() {
  if (!document.body.classList.contains("is-typing")) return;
  if (typingField(document.activeElement)) return;
  document.body.classList.remove("is-typing");
}
// nach jedem Neuzeichnen, beim Schließen der Tastatur und beim nächsten Tippen auf die Seite
new MutationObserver(() => {
  if (document.body.classList.contains("is-typing") && !document.activeElement?.isConnected) clearStaleTyping();
  else if (document.body.classList.contains("is-typing") && document.activeElement === document.body) clearStaleTyping();
}).observe(document.getElementById("app") ?? document.body, { childList: true, subtree: true });
window.visualViewport?.addEventListener("resize", () => setTimeout(clearStaleTyping, 120));
document.addEventListener("pointerdown", () => setTimeout(clearStaleTyping, 120), true);

document.addEventListener("focusout", (ev) => {
  if (!typingField(ev.target)) return;
  setTimeout(() => {
    if (typingField(document.activeElement)) return;
    document.body.classList.remove("is-typing");
    if (!(ev.target.value ?? "").trim()) document.body.classList.remove("is-searching");
  }, 60);
});

/** Höhe des Kopfs als CSS-Variable – Sprungziele landen darunter statt dahinter (1.40.0). */
export function measureHead() {
  const h = document.querySelector(".top")?.offsetHeight ?? 0;
  document.documentElement.style.setProperty("--head-h", `${h}px`);
}

window.addEventListener("resize", measureHead);

/** Oberste Karte, die gerade zu sehen ist, mit ihrem Abstand zum oberen Rand. */
function topCardAnchor() {
  const head = document.querySelector(".top")?.getBoundingClientRect().bottom ?? 0;
  for (const el of document.querySelectorAll("[data-card]")) {
    const r = el.getBoundingClientRect();
    if (r.bottom > head + 4) return { key: el.getAttribute("data-card"), top: r.top };
  }
  return null;
}

/**
 * Neu zeichnen, ohne dass die Seite springt.
 *
 * Die gemerkte Pixelzahl allein reicht nicht (06.12.2026): beim Neuzeichnen wachsen oder
 * schrumpfen Karten über der sichtbaren – eine Legende mit anderer Zeilenzahl, ein eingeblendeter
 * Editor, ein Diagramm, das erst nachträglich seine Höhe bekommt. Danach zeigt dieselbe Pixelzahl
 * auf eine andere Stelle, und die Karte, auf die man gerade getippt hat, ist weg. Deshalb wird
 * zusätzlich die oberste sichtbare Karte als Anker genommen und ihr Abstand zum oberen Rand
 * wiederhergestellt, auch noch kurz danach. Eigenes Scrollen bricht das sofort ab.
 */
export function rerenderKeepScroll() {
  const y = window.scrollY;
  const anchor = topCardAnchor();
  render();
  window.scrollTo(0, y);
  if (!anchor) return;
  let stopped = false;
  const stop = () => {
    stopped = true;
  };
  const fix = () => {
    if (stopped) return;
    const sel = `[data-card="${anchor.key.replace(/"/g, '\\"')}"]`;
    const el = document.querySelector(sel);
    if (!el) return;
    const diff = el.getBoundingClientRect().top - anchor.top;
    if (Math.abs(diff) > 1) window.scrollBy(0, diff);
  };
  fix();
  const timers = [30, 80, 160, 320].map((ms) => setTimeout(fix, ms));
  const events = ["wheel", "touchstart", "keydown", "pointerdown"];
  for (const name of events) window.addEventListener(name, stop, { once: true, passive: true });
  setTimeout(() => {
    stopped = true;
    for (const id of timers) clearTimeout(id);
    for (const name of events) window.removeEventListener(name, stop);
  }, 400);
}

// Offene Punkte (1.109.0): auch ohne Neuzeichnen (z. B. Uhrzeit, Daten vom PC) alle 30 Sekunden
// prüfen; die Leisten werden nur neu gezeichnet, wenn sich etwas geändert hat.
setInterval(() => {
  if (document.hidden || !S.catalog || S.menuOpen || S.quickOpen) return;
  resetOpenItems();
  if (marksKey(navMarks()) !== lastMarks) renderNav();
  else applyPageMarks(app, openItemsNow());
}, 30_000);
