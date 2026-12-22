// Jumyō Stark Prinzip Mobil – Start, Overview-Grundgerüst, Pläne und Hilfe (aus app.js, 1.74.0).
import { birthdayCardHtml, setupCardHtml } from "./setupparity.js";
import * as C from "./core.js";
import { barChoices, barSlots, pcOnlyHtml, SECTIONS } from "./nav.js";
import { buildDb, today as todayIso } from "./diary.js";
import { overviewCardsHtml, overviewHero } from "./overview.js";
import { quickFillBanner } from "./extras.js";
import { incompleteFoodsHtml } from "./food.js";
import { brandHeader, esc, fmtDate, fmtDateTime, fmtSec, header, S } from "./appbase.js";
import { remindersCardHtml } from "./devsettings.js";

export function viewSetup() {
  return `${brandHeader()}<main class="wrap">
    <h2>Willkommen</h2>
    <p class="muted">Jumyō Stark Prinzip läuft vollständig auf diesem Handy: Training, Ernährung, Schlaf, Erholung, Body und Health. Alles bleibt auf dem Gerät, ohne Konto in der Cloud.</p>
    <section class="card">
      <h3>Konto anlegen</h3>
      <p class="muted small">Maschinen (mit Muskelgruppen), Lebensmittel und die Übungsbibliothek sind dabei. Die Desktop-App ist optional – du kannst später jederzeit mit ihr abgleichen.</p>
      <button class="btn primary block" data-go="account-new">Neues Konto anlegen</button>
    </section>
    <section class="card">
      <h3>Weitere Wege</h3>
      <p class="muted small card-info">Sicherung: eine Datei „JSP-OS-Sicherung-…“ aus iCloud Drive oder Dateien. Desktop-App: am PC unter Import/Export „Für die Handy-App exportieren“ und hier die Datei JSP-OS-Handy-…json wählen.</p>
      <label class="btn block" for="backup-in">Sicherung wiederherstellen …</label>
      <input id="backup-in" type="file" accept=".json,application/json" hidden>
      ${fileButton("Daten aus der Desktop-App laden").replace("btn primary block", "btn block")}
    </section>
    <p class="muted small">Tipp fürs iPhone: Tippe in Safari auf „Teilen“ → „Zum Home-Bildschirm“. Nur so bleiben deine Daten dauerhaft gespeichert.</p>
  </main>`;
}

// Ohne `accept` (1.50.0): Google Drive meldet JSON-Dateien in der iPhone-App „Dateien“ nicht als JSON,
// iOS lehnt sie dann als „nicht unterstützter Dateityp“ ab. Den Inhalt prüft `C.parseExport`.
export function fileButton(label) {
  return `<label class="btn primary block" for="file-in">${esc(label)}</label>
    <input id="file-in" type="file" hidden>`;
}

/**
 * Overview wie am PC (1.6.0): oben das Training am Handy (läuft bzw. starten), darunter die Karten der
 * Desktop-App in deren Anordnung. Seit 1.66.0 ohne „Daten vom PC“, „An den PC senden“ und Tageswahl –
 * beides unter Import/Export; der Tag wechselt per Wischen (dayswipe.js), „Heute“ im Kopf springt zurück.
 */
export function viewHome() {
  const c = S.catalog;
  const a = S.active;
  const today = todayIso();
  const date = S.ovDate && S.ovDate < today ? S.ovDate : today;
  let cards;
  let hero = "";
  if (!c.pc) {
    cards = `<section class="card"><p class="warn">Für die Overview wie am PC fehlen noch Daten: Bitte am PC einen neuen Export erstellen und hier unter Import/Export „Neue Exportdatei laden“.</p></section>`;
  } else {
    try {
      const db = buildDb();
      // Quick Fill (1.54.0): Hinweis, wenn Werte fehlen
      let fill = "";
      try {
        fill = date === today ? quickFillBanner() + incompleteFoodsHtml() : "";
      } catch (e) {
        console.error(e);
      }
      cards = `${fill}${overviewCardsHtml(db, c, date, today)}`;
      try {
        hero = overviewHero(db, c, date, today);
      } catch (e) {
        console.error(e);
      }
    } catch (e) {
      console.error(e);
      cards = `<section class="card"><p class="warn">Die Overview konnte nicht berechnet werden: ${esc(e.message)}</p></section>`;
    }
  }
  return `${brandHeader(hero)}<main class="wrap" data-day-swipe="ov" data-day="${esc(date)}">
    ${
      a
        ? a.editOf
          ? `<section class="card hl"><div class="wo-head"><h3>Bearbeitung: ${esc(a.title)}</h3><span class="tag">${fmtDate(a.date)}</span></div>
            <p class="muted small">${a.exercises.length} Übungen · Änderungen noch nicht gespeichert</p>
            <button class="btn primary block" data-go="workout">Weiter bearbeiten</button></section>`
          : `<section class="card hl"><div class="wo-head"><h3>Training läuft: ${esc(a.title)}</h3><span class="clock" data-clock>${fmtSec((Date.now() - new Date(a.startedAt)) / 1000)}</span></div>
            <p class="muted small">${a.exercises.length} Übungen · gestartet ${esc(C.localTime(new Date(a.startedAt)))} Uhr</p>
            <button class="btn primary block" data-go="workout">Weiter trainieren</button></section>`
        : ""
    }
    ${date === today ? exchangeHeldHtml(c) : ""}
    ${date === today ? remindersCardHtml() : ""}
    ${date === today && c.pc ? birthdayCardHtml(today) : ""}
    ${date === today && c.pc ? setupCardHtml() : ""}
    ${cards}
    <p class="muted small ov-source">${
      c.startpaket
        ? "Konto am Handy – alle Daten liegen auf diesem Gerät. Anordnung der Karten unter Overview → Übersicht anpassen."
        : `Stand der Daten vom PC: ${fmtDateTime(c.exportedAt)} – plus alles, was du seitdem am Handy erfasst hast. Anordnung der Karten wie am PC (Overview → Übersicht anpassen).`
    }</p>
  </main>`;
}

/**
 * Hinweis (1.301.0, wie PC 1.0.361): Der PC hat eine Datei vom Handy zurückgehalten (z. B. möglicher
 * doppelter Eintrag). Bis sie am PC übernommen ist, fehlen die Einträge dort, obwohl sie hier als
 * gesendet gelten. Der Hinweis verschwindet mit der nächsten Datei vom PC.
 */
export function exchangeHeldHtml(c) {
  const held = c?.exchangeHeld ?? [];
  if (!held.length) return "";
  return `<section class="card exchange-held"><h3>⚠️ Daten vom Handy warten am PC auf Prüfung</h3>
    <p class="small">Der PC hat ${held.length === 1 ? "eine Datei" : `${held.length} Dateien`} vom Handy zurückgehalten. Bis du sie am PC übernimmst, fehlen diese Einträge dort.</p>
    <ul class="exchange-held__list">${held.map((h) => `<li><b>${esc(h.file)}</b>${h.text ? `<span class="muted small">${esc(h.text)}</span>` : ""}</li>`).join("")}</ul>
    <p class="muted small">Am PC: Overview bzw. Daten → Austausch &amp; Abgleich → „Übernehmen, Doppelte überspringen“.</p></section>`;
}

/** Untere Leiste: welche zwei Bereiche zwischen „+“ und „⋮“ stehen (Settings → Darstellung; Beschriftung seit 1.209.0). */
export function barSlotsHtml() {
  const slots = barSlots(S.prefs.barSlots);
  const opts = (sel) => barChoices().map((c) => `<option value="${c.id}" ${c.id === sel ? "selected" : ""}>${esc(c.label)}</option>`).join("");
  return `<div class="grid2">
      <div class="field"><label for="bar-left">Rechts vom „+“</label><select id="bar-left" data-bar="0">${opts(slots[0])}</select></div>
      <div class="field"><label for="bar-right">Links vom „⋮“</label><select id="bar-right" data-bar="1">${opts(slots[1])}</select></div>
    </div>
    <p class="muted small">Leiste von links: Overview · „+“ (Schnell erfassen) · deine zwei Bereiche · „⋮“ (Untermenü der Seite) · Mehr.</p>
    <button class="btn sm ghost" data-act="bar-reset">Leiste: Standard (Training, Nutrition)</button>`;
}

/** Bereich, den es bisher nur am PC gibt. */
export function viewPcOnly() {
  const sec = SECTIONS.find((x) => x.id === S.arg) ?? SECTIONS[0];
  return `${header(sec.label)}<main class="wrap">${pcOnlyHtml(sec.id, esc)}</main>`;
}

export function viewPlans() {
  const plans = S.catalog.plans;
  return `${header("Plan starten", { back: "home" })}<main class="wrap">
    ${
      plans.length
        ? plans
            .map(
              (p) => `<section class="card"><h3>${esc(p.row.name)}</h3><div class="list">
              ${p.days
                .map(
                  (d) => `<button class="item" data-act="start-plan" data-arg="${d.row.id}"><span class="main"><b>${esc(d.row.name)}</b>
                    <span class="muted small">${d.exercises.length} Übungen</span></span><span class="chev">›</span></button>`,
                )
                .join("")}</div></section>`,
            )
            .join("")
        : `<p class="empty">Noch keine Trainingspläne.</p><button class="btn primary block" data-act="plans-new-go">Neuen Plan anlegen</button>`
    }
  </main>`;
}

export function viewHelp() {
  return `${header("Hilfe", { back: S.catalog ? "home" : "setup" })}<main class="wrap">
    <section class="card"><h3>Wo sind meine Daten?</h3>
      <p class="small">Nur auf diesem Gerät, im Speicher des Browsers. Es gibt kein Konto und keinen Server (einzige Ausnahme, nur wenn du ihn einrichtest: dein eigener Polar-Vermittler, siehe unten). Die App selbst wird einmal von jsp-os.github.io geladen und läuft danach auch offline. Erstelle regelmäßig unter Import/Export eine <b>Datensicherung</b> und lege sie z. B. in iCloud Drive ab – die Overview erinnert dich daran.</p></section>
    <section class="card"><h3>iPhone: unbedingt zum Home-Bildschirm</h3>
      <p class="small">In Safari auf „Teilen“ → „Zum Home-Bildschirm“ tippen und JSP OS danach immer über das Symbol öffnen. Sonst darf Safari die gespeicherten Daten nach längerer Pause löschen.</p></section>
    <section class="card"><h3>Ablauf</h3>
      <ol class="steps small">
        <li>Im Studio: Plan starten oder freies Training, Sätze eintragen und abhaken. Der Pausentimer startet beim Abhaken.</li>
        <li>Alles andere – Ernährung, Schlaf, Erholung, Body, Health – erfasst und bearbeitest du direkt hier.</li>
        <li>Datensicherung unter Import/Export, regelmäßig in iCloud Drive oder Dateien ablegen.</li>
      </ol></section>
    <section class="card"><h3>Mit der Desktop-App (optional)</h3>
      <ol class="steps small">
        <li>PC → Handy: am PC „Für die Handy-App exportieren“, hier unter Import/Export laden.</li>
        <li>Handy → PC: „An den PC senden“, am PC mit „Abgleichen (zweites Gerät)“ importieren. Es gilt der letzte Stand: Was du am Handy änderst oder löschst, ändert bzw. löscht der PC beim Abgleich.</li>
      </ol></section>
    <section class="card" id="help-polar"><h3>Polar am Handy (optional)</h3>
      <p class="small">Polar lässt Abrufe aus einer Browser-App nicht zu. Damit „Abrufen“ auch am Handy geht, richtest du einmal einen kleinen eigenen Dienst bei Cloudflare ein (kostenloser Tarif). Er hält deinen Polar-Zugang und reicht die Daten nur durch, gespeichert werden sie dort nicht.</p>
      <ol class="steps small">
        <li>Unter admin.polaraccesslink.com einen zweiten Client „JSP OS Handy“ anlegen (der Client des PCs bleibt unverändert).</li>
        <li>Bei Cloudflare einen Worker anlegen, den Programmtext des Vermittlers einfügen, einen KV-Speicher „POLAR_KV“ verbinden und Client-ID, Secret und App-Adresse eintragen.</li>
        <li>Die Adresse des Workers + „/callback“ als Rückleitungsadresse des neuen Polar-Clients eintragen.</li>
        <li>Hier unter Import/Export → Polar die Adresse des Workers speichern, „Mit Polar verbinden“ tippen, bei Polar anmelden und zurück in die App wechseln.</li>
      </ol>
      <p class="small">Danach holst du die Daten mit „Abrufen“ unter Import/Export oder unter Training. Die ausführliche Anleitung mit allen Feldern steht in docs/POLAR-VERMITTLER.md.</p></section>
    <section class="card"><h3>Gut zu wissen</h3>
      <p class="small">Mit der Desktop-App: Neue Pläne oder Maschinen vom PC kommen erst mit einer neuen Exportdatei aufs Handy. Was du am Handy erfasst hast, bleibt beim Laden neuer Daten erhalten.</p>
      <p class="small">Jumyō Stark Prinzip Mobil ${C.MOBILE_VERSION} · ein Non-Profit-Projekt</p></section>
  </main>`;
}
