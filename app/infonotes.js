// Jumyō Stark Prinzip Mobil – Zusatzinfos hinter dem Info-Symbol und Einleitung über „Pro“ (1.64.0).
// Gleiche Regeln wie am PC (`src/ui/cardInfo.ts`): Kleingedrucktes einer Karte (`.card__note`, Blöcke mit
// `.card-info`) wird ausgeblendet; neben der Überschrift steht ein kleines ⓘ. Antippen klappt die Texte
// an ihrer Stelle auf (Knöpfe und Links darin funktionieren wie bisher), erneutes Antippen schließt sie.
// Sichtbar bleiben `.card__note--keep` (echte Werte, eigene Notizen), Hinweise mit Eingabefeldern,
// Hinweise in aufklappbaren Unterbereichen (`<details>` in der Karte) und Karten ohne Überschrift.
// Einleitung: Antippen der Figur „Pro“ im Kopf zeigt bzw. verbirgt den Text zur Seite (`PAGE_INTROS`).

const NOTE_SELECTOR = ".card__note:not(.card__note--keep), .card-info";
const HEADING_SELECTOR = [
  ":scope > summary h3",
  ":scope > summary h2",
  ":scope > .wo-head h3",
  ":scope > .card__head h3",
  ":scope > header h3",
  ":scope > h2",
  ":scope > h3",
].join(", ");
const SKIP_SELECTOR = "details, dialog, [role='dialog']";
const INTERACTIVE = "input, select, textarea";
const HIDDEN = "is-in-info";
const BTN = "card-info__btn";
const PAGE_BTN = "card-info__btn--page";

const ICON = `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>`;

/** Einleitung je Seite (Titel im Kopf), sinngemäß wie am PC. */
export const PAGE_INTROS = {
  Overview: "Der Tag auf einen Blick: Training, Ernährung, Schlaf, Regeneration, Körperwerte und deine Ziele – nur aus deinen erfassten Daten.",
  Checklisten: "To-dos für den Tag und deine Checklisten vom PC – dazu ein Überblick, welche Werte heute noch einzutragen sind.",
  Training: "Einheiten mit Übungen und Sätzen, Alltagsbewegung (NEAT), Trainingspläne sowie deine Übungs-, Maschinen- und Sportarten-Datenbank.",
  Nutrition: "Mahlzeiten, Lebensmittel mit Nährwerten, Supplements und deine Tagessummen.",
  Sleep: "Schlafzeiten, Schlafdauer, Schlafphasen, Nickerchen und deine eigene Einschätzung der Schlafqualität – ergänzt um die gemessenen Nächte deiner Uhr.",
  Recovery: "Deine tägliche Selbsteinschätzung (Erholung, Müdigkeit, Muskelkater, Stress) sowie optional die ANS-Werte (Ruhepuls, HRV, Atemfrequenz, Schlag-zu-Schlag-Intervall, ANS-Status) – im Vergleich mit Schlaf und Trainingsbelastung.",
  "Body & Longevity": "Körpergewicht, Umfänge, Körperfett mit Messmethode, Vitalwerte und eigene Gesundheitsmarker – dazu langfristige Trends und Check-Ins.",
  Health: "Laborwerte mit Referenzbereichen, Verläufe mit Normbereich und markierten Ausreißern, Termine, dazu unter „Heart“ die Herzdaten deiner Uhr und unter „Blutzucker“ die Werte deines Sensors – alles lokal auf diesem Gerät.",
  Superhuman: "PEDs (Performance Enhancing Drugs), Medikamente und Peptide erfassen, protokollieren und auswerten; Hormongaben (HRT) mit Charge, Injektionsort und Präparat dokumentieren. Hier stehen deine Einträge und Rechnungen daraus; Bewertungen und Dosierungsempfehlungen gibt es in diesem Bereich noch nicht.",
  Insights: "Wochenrückblick und vorsichtige Beobachtungen – ausschließlich aus deinen tatsächlich erfassten Daten. Die Auswertungen ersetzen keine ärztliche Beratung. Empfehlungen und Bewertungen gibt es nur in „Empfehlungen zu deinen Hauptzielen“ – mit deiner Einwilligung (Settings → Hauptziele), aus festen Regeln mit Fundstelle in der Ultima Edition.",
  "iCoach.me": "Wissen für Training, Ernährung und Gesundheit: Module, Antworten auf deine Fragen, die sieben Bände der Ultima Edition und Magazine zum Lesen.",
  "Import/Export": "Alle Daten bleiben auf diesem Gerät. Dateien verlassen es nur, wenn du sie selbst weitergibst (z. B. über Google Drive an den PC).",
  Settings: "Profil, Tagesziele, Darstellung, Erinnerungen und weitere Einstellungen dieses Geräts.",
};

/** Figur „Pro“ als Knopf für den Kopf; leer, wenn es zur Seite keinen Text gibt. */
export function proButton(title, { hero = false, intro = "" } = {}) {
  const text = intro || PAGE_INTROS[title];
  if (!text) return "";
  return `<button type="button" class="top__pro${hero ? " top__pro--hero" : ""}" data-pro aria-expanded="false" aria-controls="page-intro" aria-label="Pro: Worum geht es auf dieser Seite?"></button>`;
}

/** Einleitungstext unter dem Kopf (zunächst verborgen). */
export function introPanel(title, intro = "") {
  // 1.95.0: Seiten und Reiter können einen eigenen Text mitgeben (statt Absatz über dem Inhalt)
  const text = intro || PAGE_INTROS[title];
  if (!text) return "";
  const esc = (v) => String(v).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  return `<div class="top__intro" id="page-intro" hidden><div class="wrap">${esc(text)}</div></div>`;
}

/** Hinweise einer Karte, die hinter das Info-Symbol wandern. */
export function infoNotesOf(card) {
  const result = [];
  card.querySelectorAll(NOTE_SELECTOR).forEach((el) => {
    if (el.closest(".card") !== card) return;
    const skip = el.closest(SKIP_SELECTOR);
    if (skip && skip !== card && card.contains(skip)) return;
    if (el.querySelector(INTERACTIVE)) return;
    if (result.some((r) => r.contains(el))) return;
    result.push(el);
  });
  return result;
}

/**
 * Hinweise außerhalb von Karten (1.260.0, wie PC 1.0.323): eigenes ⓘ an ihrer Stelle; Antippen klappt den
 * Text dort auf. Gleiche Ausnahmen wie in Karten.
 */
export function pageNotesOf(root) {
  const result = [];
  root.querySelectorAll(NOTE_SELECTOR).forEach((el) => {
    if (el.closest(".card")) return;
    if (el.closest(SKIP_SELECTOR)) return;
    if (el.querySelector(INTERACTIVE)) return;
    if (el.parentElement?.closest(NOTE_SELECTOR)) return;
    result.push(el);
  });
  return result;
}

/**
 * Lange Listen mit `data-limit-rows="20"` (1.65.0, z. B. Training → Einheiten): Die ersten 20 Einträge
 * sind sichtbar, der Rest liegt in einem eigenen Rollbereich.
 */
export function limitRows(root) {
  for (const list of root.querySelectorAll("[data-limit-rows]")) {
    const n = Number(list.dataset.limitRows) || 20;
    // `data-limit-sel` (1.265.0): Einträge tiefer in der Liste zählen (Einheiten nach Tagen gruppiert)
    const pool = list.dataset.limitSel ? [...list.querySelectorAll(list.dataset.limitSel)] : [...list.children];
    const items = pool.filter((c) => c.offsetParent !== null || c.getClientRects().length);
    if (items.length <= n) {
      list.classList.remove("is-limited");
      list.style.maxHeight = "";
      continue;
    }
    list.classList.add("is-limited");
    const top = list.getBoundingClientRect().top - list.scrollTop;
    const cut = items[n].getBoundingClientRect().top - top;
    list.style.maxHeight = `${Math.round(cut)}px`;
  }
}

/** Karten unter `root` mit Info-Symbol versehen (nach jedem Neuzeichnen aufrufen). */
export function enhanceInfo(root) {
  if (!root) return;
  const keep = new Set();
  root.querySelectorAll(".card").forEach((card) => {
    const heading = card.querySelector(HEADING_SELECTOR);
    const notes = heading ? infoNotesOf(card) : [];
    let button = heading?.querySelector(`:scope > .${BTN}`) ?? null;
    if (!heading || notes.length === 0) {
      button?.remove();
      return;
    }
    notes.forEach((n) => {
      keep.add(n);
      if (!n.classList.contains(HIDDEN)) n.classList.add(HIDDEN);
    });
    if (!button) {
      button = document.createElement("button");
      button.type = "button";
      button.className = BTN;
      button.setAttribute("aria-expanded", String(card.classList.contains("info-open")));
      button.setAttribute("aria-label", `Zusatzinformationen zu ${heading.textContent.trim()}`);
      button.innerHTML = ICON;
      heading.append(button);
    }
  });
  pageNotesOf(root).forEach((note) => {
    keep.add(note);
    if (!note.classList.contains(HIDDEN)) note.classList.add(HIDDEN);
    const prev = note.previousElementSibling;
    if (prev?.classList.contains(PAGE_BTN)) return;
    const button = document.createElement("button");
    button.type = "button";
    button.className = `${BTN} ${PAGE_BTN}`;
    button.setAttribute("aria-expanded", "false");
    button.setAttribute("aria-label", "Zusatzinformationen");
    button.innerHTML = ICON;
    note.before(button);
  });
  root.querySelectorAll(`.${HIDDEN}`).forEach((el) => {
    if (!keep.has(el)) el.classList.remove(HIDDEN);
  });
  root.querySelectorAll(`.${PAGE_BTN}`).forEach((b) => {
    if (!keep.has(b.nextElementSibling)) b.remove();
  });
  limitRows(root);
}

let started = false;

/** Beobachtet `root` (Neuzeichnen) und bedient Info-Symbole und „Pro“. Einmal beim Start aufrufen. */
export function initInfoNotes(root) {
  if (started || !root) return;
  started = true;
  let pending = false;
  const observer = new MutationObserver(() => {
    if (pending) return;
    pending = true;
    queueMicrotask(() => {
      pending = false;
      enhanceInfo(root);
    });
  });
  observer.observe(root, { childList: true, subtree: true });
  enhanceInfo(root);

  // Vor den übrigen Klick-Handlern der App: Info-Symbol in einer <summary> soll die Karte nicht zuklappen
  document.addEventListener(
    "click",
    (e) => {
      const target = e.target instanceof Element ? e.target : null;
      const btn = target?.closest(`.${BTN}`);
      if (btn) {
        e.preventDefault();
        e.stopPropagation();
        if (btn.classList.contains(PAGE_BTN)) {
          const note = btn.nextElementSibling;
          const open = btn.getAttribute("aria-expanded") !== "true";
          note?.classList.toggle("is-open-info", open);
          btn.setAttribute("aria-expanded", String(open));
          return;
        }
        const card = btn.closest(".card");
        const open = !card.classList.contains("info-open");
        card.classList.toggle("info-open", open);
        btn.setAttribute("aria-expanded", String(open));
        if (open && card.tagName === "DETAILS" && !card.open) card.open = true;
        return;
      }
      const pro = target?.closest("[data-pro]");
      if (pro) {
        e.preventDefault();
        e.stopPropagation();
        const panel = document.getElementById("page-intro");
        if (!panel) return;
        const open = panel.hidden;
        panel.hidden = !open;
        pro.setAttribute("aria-expanded", String(open));
      }
    },
    true,
  );
}
