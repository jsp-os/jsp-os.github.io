// Jumyō Stark Prinzip Mobil – Einrichtung für Konten am Handy (1.93.0, wie der Einrichtungs-Assistent am PC,
// `SetupCard.tsx` / `domain/onboarding.ts`): erste Schritte mit Fortschritt in der Overview, nur für
// Konten ohne PC (Startpaket). Erledigt ist ein Schritt, wenn die App ihn erkennt oder er von Hand
// abgehakt wurde. Stand je Konto in den Geräte-Einstellungen (`S.prefs.setup`).

import { X, buildDb } from "./diary.js";
import * as D from "./pcdomain.js";

const esc = (v) => X.esc(v);

export const PHONE_SETUP_STEPS = [
  { id: "profile", title: "Profil vervollständigen", text: "Genaues Geburtsdatum, Größe und Geschlecht – Grundlage für Alter, Bedarf und Referenzwerte.", go: ["settings"], label: "Zu Settings", auto: true },
  { id: "goals", title: "Tagesziele festlegen", text: "Kalorien, Makros, Schlaf und Schritte als eigene Ziele (optional).", go: ["goals"], label: "Zu den Tageszielen", auto: true },
  { id: "meal", title: "Erste Mahlzeit eintragen", text: "Unter Nutrition Lebensmittel suchen oder scannen und Mengen eintragen.", go: ["food"], label: "Zur Ernährung", auto: true },
  { id: "measure", title: "Erste Körpermessung", text: "Unter Body Gewicht und weitere Werte eintragen oder die Auswertung der Waage hochladen.", go: ["body"], label: "Zu Body", auto: true },
  { id: "workout", title: "Erste Trainingseinheit erfassen", text: "Unter Training eine Einheit starten, Maschinen oder Übungen wählen, Sätze eintragen.", go: ["training"], label: "Zum Training", auto: true },
  { id: "home", title: "Zum Home-Bildschirm hinzufügen", text: "Im Browser „Teilen“ bzw. Menü → „Zum Home-Bildschirm“: Dann startet Jumyō Stark Prinzip wie eine App und funktioniert auch ohne Netz.", go: ["help"], label: "Hilfe öffnen", auto: true },
  { id: "backup", title: "Konto sichern", text: "Unter Import/Export „Ganzes Konto an den PC“ eine Kontodatei erstellen und sicher ablegen – deine Daten liegen nur auf diesem Handy.", go: ["transfer"], label: "Zu Import/Export", auto: false },
];

/** Seiten des Assistenten (1.377.0, wie PC 1.0.461 Entwurf A). */
export const PHONE_SETUP_PAGES = [
  { id: "welcome", title: "Willkommen", steps: [] },
  { id: "profile", title: "Profil", steps: ["profile"] },
  { id: "goals", title: "Ziele", steps: ["goals", "meal"] },
  { id: "measure", title: "Messen", steps: ["measure"] },
  { id: "training", title: "Training", steps: ["workout"] },
  { id: "done", title: "Fertig", steps: ["home", "backup"] },
];

const clampPage = (n) => Math.min(PHONE_SETUP_PAGES.length - 1, Math.max(0, Number.isInteger(n) ? n : 0));

const standalone = () => {
  try {
    return window.matchMedia?.("(display-mode: standalone)")?.matches === true || navigator.standalone === true;
  } catch {
    return false;
  }
};

/** Was die App selbst erkennt. */
export function setupStatus(db) {
  const p = db.profile ?? null;
  const done = (X.S.workouts ?? []).some((w) => w.status === "done") || (db.workouts ?? []).length > 0;
  const meals = [...(db.mealsByDate?.values() ?? [])].some((list) => list.length > 0);
  return {
    // genaues Geburtsdatum (1.377.0): Alter taggenau
    profile: Boolean(p && p.height_cm && p.birth_date && p.sex),
    measure: (db.body ?? []).length > 0,
    goals: (db.goals ?? []).length > 0,
    workout: done,
    meal: meals,
    home: standalone(),
    backup: false,
  };
}

const state = () => {
  const s = X.S.prefs.setup ?? {};
  return {
    dismissed: s.dismissed === true,
    manual: Array.isArray(s.manual) ? s.manual.filter((m) => PHONE_SETUP_STEPS.some((x) => x.id === m)) : [],
    page: typeof s.page === "number" ? clampPage(s.page) : undefined,
    paused: s.paused === true,
  };
};

export function setupProgress(status, st) {
  const steps = PHONE_SETUP_STEPS.map((s) => ({ ...s, detected: Boolean(status[s.id]), done: Boolean(status[s.id]) || st.manual.includes(s.id) }));
  const done = steps.filter((s) => s.done).length;
  return { steps, done, total: steps.length, complete: done === steps.length, visible: !st.dismissed && done < steps.length };
}

/** Karte für die Overview (nur Konten ohne PC). */
export function setupCardHtml() {
  if (!X.S.catalog?.startpaket) return "";
  let db;
  try {
    db = buildDb();
  } catch {
    return "";
  }
  const st = state();
  const p = setupProgress(setupStatus(db), st);
  if (!p.visible) return "";
  const pct = Math.round((p.done / p.total) * 100);
  const bar = `<div class="goal-bar" role="img" aria-label="${p.done} von ${p.total} Schritten erledigt"><span class="goal-bar__fill" style="width:${pct}%;background:var(--orange)"></span></div>`;
  if (st.paused) {
    return `<section class="card setup-card setup-card--paused" aria-label="Erste Schritte"><div class="wo-head"><h3>Erste Schritte</h3><span class="tag">${p.done} von ${p.total}</span></div>${bar}
      <button class="btn sm" data-act="setup-resume">Fortsetzen</button></section>`;
  }
  const firstOpen = () => {
    const open = new Set(p.steps.filter((s) => !s.done).map((s) => s.id));
    const i = PHONE_SETUP_PAGES.findIndex((pg) => pg.steps.some((id) => open.has(id)));
    return i < 0 ? PHONE_SETUP_PAGES.length - 1 : i;
  };
  const idx = st.page === undefined ? (p.done === 0 ? 0 : firstOpen()) : st.page;
  const page = PHONE_SETUP_PAGES[idx];
  const steps = p.steps.filter((s) => page.steps.includes(s.id));
  const last = idx === PHONE_SETUP_PAGES.length - 1;
  return `<section class="card setup-card" aria-labelledby="setup-title">
    <div class="wo-head"><h3 id="setup-title">Erste Schritte</h3><span class="tag">${p.done} von ${p.total}</span></div>
    ${bar}
    <ol class="setup-pages" aria-label="Seiten">${PHONE_SETUP_PAGES.map((pg, i) => {
      const own = p.steps.filter((s) => pg.steps.includes(s.id));
      const done = own.length > 0 && own.every((s) => s.done);
      return `<li><button class="setup-page${i === idx ? " is-active" : ""}${done ? " is-done" : ""}" data-act="setup-page" data-arg="${i}" ${i === idx ? 'aria-current="step"' : ""}><span class="setup-page__num" aria-hidden="true">${done ? "✓" : i + 1}</span>${esc(pg.title)}</button></li>`;
    }).join("")}</ol>
    ${
      page.id === "welcome"
        ? `<p>Willkommen bei Jumyō Stark Prinzip! In ein paar Minuten ist alles eingerichtet: Profil mit genauem Geburtsdatum, Ziele, die erste Messung und das erste Training. Du kannst jederzeit unterbrechen und später weitermachen.</p>`
        : page.id === "profile"
          ? `<p class="muted small">Das genaue Geburtsdatum ist Pflicht: Daraus berechnet die App dein Alter taggenau – und gratuliert dir am Geburtstag.</p>`
          : ""
    }
    ${
      steps.length
        ? `<ol class="plain-list setup-steps">${steps
            .map(
              (s) => `<li class="setup-step${s.done ? " is-done" : ""}">
        <button class="setup-step__check" data-act="setup-toggle" data-arg="${s.id}" ${s.detected ? "disabled" : ""} aria-pressed="${s.done}" aria-label="${esc(`${s.title}: ${s.done ? "erledigt" : "offen"}`)}">${s.done ? "✓" : ""}</button>
        <span class="setup-step__text"><strong>${esc(s.title)}</strong><span class="muted small">${esc(s.text)}</span>${s.done ? "" : `<button class="linkbtn small" data-act="setup-go" data-arg="${s.go[0]}">${esc(s.label)}</button>`}</span>
      </li>`,
            )
            .join("")}</ol>`
        : ""
    }
    <div class="setup-nav"><button class="linkbtn small" data-act="setup-pause" data-arg="${idx}">Später fortsetzen</button><span class="setup-nav__btns">${
      idx > 0 ? `<button class="btn sm" data-act="setup-page" data-arg="${idx - 1}">Zurück</button>` : ""
    }${last ? "" : `<button class="btn sm primary" data-act="setup-page" data-arg="${idx + 1}">${idx === 0 ? "Los geht’s" : "Weiter"}</button>`}</span></div>
    <p class="card__note">Automatisch erkannte Schritte haken sich selbst ab; die übrigen tippst du an, wenn sie erledigt sind oder du sie nicht brauchst. <button class="linkbtn small" data-act="setup-dismiss">Ausblenden</button></p>
  </section>`;
}

/**
 * Geburtstag (1.377.0, wie PC 1.0.461): am Geburtstag lebensfrohe Wünsche in der Overview (bis zum nächsten
 * Jahr wegtippbar); Profil nur mit Jahrgang → Bitte um das genaue Datum.
 */
export function birthdayCardHtml(todayIso) {
  let p;
  try {
    p = buildDb().profile ?? null;
  } catch {
    return "";
  }
  const B = D.birthday;
  if (!p || !B) return "";
  const profile = { birthDate: p.birth_date ?? null, birthYear: p.birth_year ?? null };
  if (B.needsExactBirthDate(profile)) {
    return `<p class="notice" role="status">Bitte trage dein genaues Geburtsdatum ein – dann stimmt dein Alter taggenau. <button class="linkbtn" data-act="setup-go" data-arg="settings">Zum Profil</button></p>`;
  }
  if (!B.showBirthday(profile.birthDate, X.S.prefs.birthdaySeen ?? null, todayIso)) return "";
  const g = B.birthdayGreeting(p.name ?? "", profile.birthDate, todayIso);
  return `<section class="card birthday-card" role="status" aria-labelledby="birthday-title"><span class="birthday-card__icon" aria-hidden="true">🎉</span>
    <div class="birthday-card__text"><h3 id="birthday-title">${esc(g.title)}</h3><p>${esc(g.text)}</p></div>
    <button class="btn sm" data-act="birthday-thanks" data-arg="${esc(todayIso.slice(0, 4))}">Danke!</button></section>`;
}

async function saveSetup(next) {
  X.S.prefs.setup = next;
  await X.store.set("prefs", X.S.prefs);
}

export const setupActions = {
  "setup-toggle": async (el) => {
    const st = state();
    const id = el.dataset.arg;
    const manual = st.manual.includes(id) ? st.manual.filter((m) => m !== id) : [...st.manual, id];
    await saveSetup({ ...st, manual });
    X.rerender();
  },
  "setup-dismiss": async () => {
    await saveSetup({ ...state(), dismissed: true });
    X.toast("Ausgeblendet – unter Settings → Hilfe lässt sich die Liste wieder einblenden.");
    X.rerender();
  },
  "setup-show": async () => {
    await saveSetup({ ...state(), dismissed: false });
    X.toast("„Erste Schritte“ steht wieder in der Overview.");
    X.rerender();
  },
  "setup-go": (el) => X.go(el.dataset.arg),
  "birthday-thanks": async (el) => {
    X.S.prefs.birthdaySeen = String(el.dataset.arg ?? "");
    await X.store.set("prefs", X.S.prefs);
    X.rerender();
  },
  "setup-page": async (el) => {
    await saveSetup({ ...state(), page: clampPage(Number(el.dataset.arg)) });
    X.rerender();
  },
  "setup-pause": async (el) => {
    await saveSetup({ ...state(), page: clampPage(Number(el.dataset.arg)), paused: true });
    X.toast("Du kannst die Einrichtung jederzeit in der Overview fortsetzen.");
    X.rerender();
  },
  "setup-resume": async () => {
    await saveSetup({ ...state(), paused: false });
    X.rerender();
  },
};
