// Jumyō Stark Prinzip Mobil – Health → Mikrobiom (1.270.0, wie PC 1.0.334 MicrobiomeTab.tsx, Vorschlag A „Score-Cockpit“):
// Darm-Score der letzten 7 Tage aus dem Ernährungstagebuch, Pflanzen der Woche nach Gruppen, „Neu ausprobieren“,
// Monats-Heatmap, Verdauungstagebuch mit Stuhltests (Befund im Speicher dieses Handys) und die Zusammensetzung
// des Scores; „Pflanzen heute“ (1.281.0). Rechnung aus src/domain/microbiome.ts über pcdomain.js; Einträge in healthdata.js (Tabelle gut_log,
// gehen mit „An den PC senden“ an den PC).

import * as D from "./pcdomain.js";
import * as H from "./healthdata.js";
import * as AL from "./alcoholdata.js";
import * as PS from "./pcsettings.js";
import { mealDay } from "./pcdb.js";
import { buildDb, today } from "./diary.js";
import { pageView } from "./primemode.js";
import { infoMark } from "./pcview.js";
import { magazineLinkHtml } from "./icoach.js";
import { allergyState } from "./allergydata.js";
import { autoAttrs, autoSaveHtml } from "./autosave.js";

let X = null; // { S, esc, toast, store, uuid, rerender, confirmTwice }
export function initMicrobiome(ctx) {
  X = ctx;
}

const M = () => D.microbiome;
const esc = (v) => X.esc(v);
const fileKey = (id) => `gutFile:${id}`;
const WEEKDAYS = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
const SHORT_DAY = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
const MONTHS = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
const PART_CLASS = { variety: "veg", breadth: "veg", fiber: "grain", fermented: "nut", prebiotic: "herb", polyphenol: "fruit", new: "herb", regular: "herb", digestion: "veg" };
const pts = (n) => D.formatNumber(n, Math.abs(n - Math.round(n)) < 0.05 ? 0 : 1);
const weightMark = (w) => (w < 1 ? ` <span class="gut-chip__w">${w === 0.25 ? "¼" : "½"}</span>` : "");
const shiftMonth = (month, n) => {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
};

/** Einträge wie am PC (neueste zuerst). */
export const gutEntries = () => H.gutOf(X.S.catalog, X.S.health);

function view() {
  const S = X.S;
  if (!S.gutView) S.gutView = { date: today(), month: today().slice(0, 7) };
  return S.gutView;
}

function spicePoint(db) {
  return M().parseSpicePoint(db.settings.get(M().SPICE_POINT_KEY) ?? null);
}

/** Tage mit Lebensmitteln (Rubrik und Zutaten aus der Lebensmitteldatenbank) und Alkohol. */
export function gutDays(db, catalog, alcohol, dates) {
  return dates.map((date) => {
    const day = mealDay(db, date);
    const grams = AL.alcoholOn(catalog, alcohol, date).reduce((a, i) => a + (i.grams ?? 0), 0);
    return {
      date,
      alcoholG: grams,
      items: day.meals.flatMap((m) =>
        m.items.map((it) => {
          const f = db.foods.get(it.foodId);
          return {
            food: f ? { name: f.name, brand: f.brand ?? null, category: f.category ?? null, notes: f.notes ?? null } : { name: it.foodName },
            amount: it.amount,
            fiberG: it.fiberG,
          };
        }),
      ),
    };
  });
}

function datesFor(date, month) {
  const set = new Set();
  for (let i = 0; i < 2 * M().WINDOW_DAYS + M().NEW_LOOKBACK_DAYS; i++) set.add(D.addDaysIso(date, -i));
  for (let d = `${month}-01`; d.slice(0, 7) === month && d <= date; d = D.addDaysIso(d, 1)) set.add(d);
  return [...set].sort();
}

// ------------------------------------------------------------------ Karten

function ringHtml(score) {
  const r = 70;
  const len = 2 * Math.PI * r;
  return `<div class="gut-ring"><svg viewBox="0 0 170 170" role="img" aria-label="Darm-Score ${score} von 100">
    <circle class="gut-ring__track" cx="85" cy="85" r="${r}"/>
    <circle class="gut-ring__value is-${M().scoreTone(score)}" cx="85" cy="85" r="${r}" stroke-dasharray="${((len * score) / 100).toFixed(1)} ${len.toFixed(1)}" transform="rotate(-90 85 85)"/>
  </svg><div class="gut-ring__label"><strong>${score}</strong><span>Darm-<wbr>Score</span></div></div>`;
}

/** Die neun Teilwerte (Pflanzenvielfalt … Verdauung) mit Balken */
function partsHtml(week) {
  return week.parts
    .map((p) => {
      const off = p.key === "digestion" && !week.digestionCounted;
      // „i“ je Teilwert, Ballaststoffe führen zu Auswerten → Nutrition → Ballaststoffe (1.338.0, wie PC 1.0.400)
      const label = p.key === "fiber" ? `<button type="button" class="linkbtn gut-part__link" data-go="food-fiber">${esc(p.label)}</button>` : esc(p.label);
      return `<div class="gut-part${off ? " is-off" : ""}"><div class="gut-part__head"><strong class="gut-part__label">${label}${infoMark(M().GUT_PART_INFO?.[p.key])}</strong><span>${off ? "nicht gewertet" : `${pts(p.points)} / ${p.max}`}</span></div>
        <div class="gut-bar" aria-hidden="true"><span class="gut-bar--${PART_CLASS[p.key]}" style="width:${Math.round(p.share * 100)}%"></span></div>
        <p class="gut-part__sub">${esc(p.value)}</p></div>`;
    })
    .join("");
}

function scoreCardHtml(week, previous, date) {
  const diff = week.score - previous.score;
  const parts = partsHtml(week);
  return `<section class="card gut-hero" id="gut-score">
    <h3>Darmgesundheit</h3>
    <div class="gut-tools"><div class="gut-datenav"><button class="btn sm ghost" data-act="gut-date" data-arg="-1" aria-label="Vortag">‹</button>
        <input type="date" data-gut-date value="${esc(date)}" max="${today()}" aria-label="Tag">
        <button class="btn sm ghost" data-act="gut-date" data-arg="1" aria-label="Folgetag" ${date >= today() ? "disabled" : ""}>›</button></div></div>
    <div class="gut-hero__ring">${ringHtml(week.score)}
      <p class="muted small">${esc(D.formatDate(week.from))} – ${esc(D.formatDate(week.to))} · Vorwoche ${previous.score}${diff ? ` <span class="gut-delta ${diff > 0 ? "is-up" : "is-down"}">${diff > 0 ? "+" : ""}${diff}</span>` : ""}</p>
      <p class="muted small">Heute ${week.today.plants} ${week.today.plants === 1 ? "Pflanze" : "Pflanzen"} · ${D.formatNumber(week.today.fiberG, 0)} g Ballaststoffe</p></div>
    <div class="gut-parts">${parts}
      <div class="gut-part gut-part--marker"><div class="gut-part__head"><strong>Marker (neutral)</strong><span>${week.penalty > 0 ? `−${week.penalty}` : "0"}</span></div>
        <p class="gut-part__sub">Alkohol an ${week.alcoholDays} ${week.alcoholDays === 1 ? "Tag" : "Tagen"} · Hochverarbeitetes an ${week.upfDays} ${week.upfDays === 1 ? "Tag" : "Tagen"} · Antibiotika: ${week.antibiotics ? "in den letzten 30 Tagen vermerkt" : "keine"}</p></div>
      ${magazineLinkHtml(M().GUT_MAGAZINE_ID ?? "darm-mikrobiom", "gut-parts__magazine")}</div>
    ${week.daysWithFood === 0 ? `<p class="muted">In diesen 7 Tagen steht nichts im Ernährungstagebuch – trag unter Nutrition → Tagebuch ein, was du isst, dann füllt sich der Score.</p>` : ""}
    <p class="card__note">Darm-Score 0–100 aus deinem Ernährungstagebuch der letzten 7 Tage: Pflanzenvielfalt (Ziel 30 Pflanzenpunkte, Kräuter und Gewürze je ¼, Mischungen nach Bestandteilen), Breite über 6 Gruppen, Ballaststoffe (Ø 30 g), Fermentiertes, Präbiotika und Polyphenole (je an 5 Tagen), neue Pflanzen, Regelmäßigkeit und – mit Tagebuch – deine Verdauung. Alkohol und Hochverarbeitetes ziehen bis zu 10 Punkte ab; Antibiotika stehen nur als Hinweis da.</p>
  </section>`;
}

function todayCardHtml(day) {
  const title = day.date === today() ? "Pflanzen heute" : `Pflanzen am ${SHORT_DAY[new Date(`${day.date}T12:00:00`).getDay()]} ${D.formatDateShort(day.date)}`;
  const groups = day.groups.filter((g) => g.plants.length);
  const body = groups.length
    ? groups
        .map((g) => {
          const sum = g.plants.reduce((a, p) => a + p.weight, 0);
          return `<div class="gut-group"><h4 class="gut-group__title gut-c--${g.group}">${esc(g.label)} · ${esc(M().pointsText(sum))} P.</h4><ul class="gut-chips">${g.plants.map((p) => `<li class="gut-chip gut-chip--${g.group}${p.isNew ? " is-new" : ""}">${esc(p.plant.name)}${weightMark(p.weight)}</li>`).join("")}</ul></div>`;
        })
        .join("")
    : `<p class="muted">${day.hasFood ? "An diesem Tag keine Pflanzen im Tagebuch." : "An diesem Tag steht noch nichts im Ernährungstagebuch."}</p>`;
  const marks = [["Fermentiert", day.fermented], ["Präbiotisch", day.prebiotic], ["Polyphenole", day.polyphenol]].filter(([, l]) => l.length);
  return `<section class="card gut-plants gut-today"><h3>${esc(title)}</h3>
    <p class="muted small">${day.plants} ${day.plants === 1 ? "Pflanze" : "Pflanzen"} · ${esc(M().pointsText(day.points))} Pflanzenpunkte · ${D.formatNumber(day.fiberG, 0)} g Ballaststoffe</p>
    ${body}
    ${marks.length ? `<ul class="gut-today__marks">${marks.map(([l, list]) => `<li><strong>${l}:</strong> ${esc(list.join(", "))}</li>`).join("")}</ul>` : ""}
    <p class="card__note">Alle Pflanzen des gewählten Tages aus dem Ernährungstagebuch, nach Gruppen. Kräftig umrandet = an diesem Tag zum ersten Mal seit 5 Wochen. Darunter die Lebensmittel, die als fermentiert, präbiotisch oder polyphenolreich zählen.</p>
  </section>`;
}

function plantsCardHtml(week) {
  const groups = week.plants.length
    ? week.groups
        .map((g) => {
          const sum = g.plants.reduce((a, p) => a + p.weight, 0);
          const chips = g.plants.length
            ? `<ul class="gut-chips">${g.plants.map((p) => `<li class="gut-chip gut-chip--${g.group}${p.isNew ? " is-new" : ""}">${esc(p.plant.name)}${weightMark(p.weight)}</li>`).join("")}</ul>`
            : `<p class="muted small">diese Woche keine</p>`;
          return `<div class="gut-group"><h4 class="gut-group__title gut-c--${g.group}">${esc(g.label)} · ${esc(M().pointsText(sum))} P.</h4>${chips}</div>`;
        })
        .join("")
    : `<p class="muted">Noch keine Pflanzen in diesen 7 Tagen.</p>`;
  return `<section class="card gut-plants"><h3>Pflanzen dieser Woche</h3>
    <p class="muted small">${esc(M().pointsText(week.plantPoints))} von ${M().PLANT_TARGET} Pflanzenpunkten · ${week.plants.length} Pflanzen</p>
    ${groups}
    <p class="card__note">Jede verschiedene Pflanze der 7 Tage zählt einmal: 1 Punkt, Kräuter, Gewürze, Kaffee und Tee je ¼ (einstellbar unten). Gewürzmischungen zählen nach ihren Bestandteilen. Kräftig umrandet = neu gegenüber den 4 Wochen davor.</p>
  </section>`;
}

/** So holst du mehr Punkte (1.342.0, wie PC 1.0.404 `MicrobiomeTab.StepsCard`) */
function stepsCardHtml(week) {
  const steps = D.microbiomeSteps.gutNextSteps(week);
  const num = (n) => n.toLocaleString("de-DE", { maximumFractionDigits: 1 });
  return `<section class="card gut-steps"><h3>So holst du mehr Punkte</h3>
    ${
      steps.length
        ? `<ul class="gut-tiles">${steps
            .map((s) => {
              const tile = D.microbiomeSteps.stepTile(s);
              const go = (attrs, text) => `<button class="linkbtn gut-steps__go" ${attrs}>${text}</button>`;
              return `<li class="gut-tile"><div class="gut-tile__head"><strong>${esc(s.label)}</strong>${tile.tips.length ? `<button type="button" class="gut-tile__info" data-act="gut-tip" data-arg="${esc(s.key)}" aria-expanded="${X.S.gutTip === s.key}" aria-label="Tipps: ${esc(s.label)}">ⓘ</button>` : ""}${s.gain ? `<span class="gut-steps__gain">+${num(s.gain)}</span>` : ""}</div>
              <p class="muted small">${esc(s.status)}</p>
              ${tile.lead ? `<p class="small">${esc(tile.lead)}</p>` : ""}
              ${
                s.eaten
                  ? `<p class="small">${s.eaten.date === today() ? "Heute schon" : esc(D.formatDate(s.eaten.date))} <strong>${num(Math.round(s.eaten.fiberG))} g</strong></p>${go(`data-act="menu-go" data-arg="nutrition" data-tab="fiber" data-page="analysis" data-diary-date="${esc(s.eaten.date)}"`, "Zu den Ballaststoffen →")}`
                  : ""
              }
              ${tile.triggers ? go('data-act="gut-triggers"', "Auslöser prüfen →") : ""}
              ${X.S.gutTip === s.key && tile.tips.length ? `<p class="small gut-tile__tip">${esc(tile.tips.join(" "))}</p>` : ""}</li>`;
            })
            .join("")}</ul>`
        : `<p class="muted">Alle Bausteine sind voll – halte die Woche so.</p>`
    }
  </section>`;
}

function tryCardHtml(week) {
  const items = [...week.suggestions.map((p) => p.name), ...week.tips];
  return `<section class="card gut-try"><h3>Neu ausprobieren</h3>
    ${items.length ? `<ul class="gut-chips">${items.map((n) => `<li class="gut-chip gut-chip--try">+ ${esc(n)}</li>`).join("")}</ul>` : `<p class="muted">Alles dabei – weiter so.</p>`}
    <p class="card__note">Pflanzen, die du in den letzten 5 Wochen nicht gegessen hast – zuerst aus den Gruppen, in denen diese Woche am wenigsten war –, dazu Tipps für fehlende Bausteine.</p>
  </section>`;
}

function monthCardHtml(days, month, spice) {
  const t = today();
  const m = M().gutMonth(days, month, t, spice);
  const shown = m.weeks.flat().filter((d) => d.inMonth && d.hasFood);
  const avg = shown.length ? shown.reduce((a, d) => a + d.plants, 0) / shown.length : null;
  const rows = m.weeks
    .filter((w) => w[0].date <= t)
    .map(
      (w) =>
        `<tr><th scope="row">KW${D.trends.isoWeek(w[0].date).week}</th>${w
          .map((d) => `<td>${d.inMonth && d.date <= t ? `<span class="gut-heat__cell is-l${M().heatLevel(d.plants)}" title="${esc(D.formatDate(d.date))}: ${d.plants}">${d.hasFood ? d.plants : ""}</span>` : ""}</td>`)
          .join("")}</tr>`,
    )
    .join("");
  return `<section class="card gut-month"><h3>Monat</h3>
      <div class="gut-tools"><div class="gut-datenav"><button class="btn sm ghost" data-act="gut-month" data-arg="-1" aria-label="Vormonat">‹</button>
        <span class="small">${MONTHS[Number(month.slice(5, 7)) - 1]} ${month.slice(0, 4)}</span>
        <button class="btn sm ghost" data-act="gut-month" data-arg="1" aria-label="Folgemonat" ${month >= t.slice(0, 7) ? "disabled" : ""}>›</button></div></div>
    <table class="gut-heat"><thead><tr><th scope="col"><span class="visually-hidden">Woche</span></th>${WEEKDAYS.map((w) => `<th scope="col">${w}</th>`).join("")}</tr></thead><tbody>${rows}</tbody></table>
    <p class="muted small">Verschiedene Pflanzen je Tag${avg !== null ? ` · Ø ${D.formatNumber(avg, 1)}` : ""} · ${m.distinct} verschiedene im Monat${m.best ? ` · bester Tag ${esc(D.formatDate(m.best.date))} (${m.best.plants})` : ""}</p>
  </section>`;
}

function formHtml(f) {
  const e = f.errors ?? {};
  const digestion = f.kind === "digestion";
  const err = (k) => (e[k] ? `<p class="field-error">${esc(e[k])}</p>` : "");
  const bloatSeg = `<div class="field"><span class="field-label">Blähungen</span><div class="segmented" role="radiogroup" aria-label="Blähungen">${M()
    .BLOATING_LABELS.map((l, i) => `<button type="button" role="radio" aria-checked="${f.bloating === i}" class="${f.bloating === i ? "is-active" : ""}" data-act="gut-bloat" data-autosave-click data-arg="${i}">${esc(l)}</button>`)
    .join("")}</div>${err("bloating")}</div>`;
  // „+ Blähungen“ (1.344.0, wie PC 1.0.406): Kurzform ohne Stuhlform
  const bristol = digestion && f.bloatOnly
    ? `${bloatSeg}<div class="field gut-form__checks"><span class="field-label">Beschwerden</span><label class="gut-check"><input type="checkbox" data-gf="pain" ${f.pain ? "checked" : ""}> Bauchschmerz</label></div>`
    : digestion
    ? `<fieldset class="gut-bristol"><legend>Stuhlform (Bristol)</legend><div class="gut-bristol__list">${M()
        .BRISTOL.map(
          (b) =>
            `<button type="button" class="gut-bristol__btn${f.bristol === b.type ? " is-active" : ""}" aria-pressed="${f.bristol === b.type}" data-act="gut-bristol" data-autosave-click data-arg="${b.type}" title="${esc(b.hint)}"><span class="gut-bristol__img">${M().bristolIcon(b.type)}</span><span class="gut-bristol__type">Typ ${b.type}</span><span class="gut-bristol__label">${esc(b.label)}</span></button>`,
        )
        .join("")}</div>${err("bristol")}</fieldset>
      ${bloatSeg}
      <div class="field gut-form__checks"><span class="field-label">Beschwerden</span>${[
        ["pain", "Bauchschmerz"],
        ["urgency", "Drang"],
        ["incomplete", "unvollständig"],
        ["antibiotics", "Antibiotika"],
      ]
        .map(([k, l]) => `<label class="gut-check"><input type="checkbox" data-gf="${k}" ${f[k] ? "checked" : ""}> ${l}</label>`)
        .join("")}</div>`
    : "";
  const mode = f.id ? "edit" : "new";
  return `<div class="gut-form" id="gut-form" ${autoAttrs("gut", mode)}>
    <div class="gut-form__row">
      <div class="field"><label for="gf-date">Tag</label><input id="gf-date" type="date" data-gf="date" value="${esc(f.date)}" max="${today()}">${err("date")}</div>
      <div class="field"><label for="gf-time">Uhrzeit</label><input id="gf-time" type="time" data-gf="time" value="${esc(f.time)}">${err("time")}</div>
      ${digestion ? "" : `<div class="field"><label for="gf-lab">Labor</label><input id="gf-lab" data-gf="lab" value="${esc(f.lab ?? "")}">${err("lab")}</div>`}
    </div>
    ${bristol}
    <div class="field"><label for="gf-notes">Notiz</label><textarea id="gf-notes" rows="2" data-gf="notes">${esc(f.notes ?? "")}</textarea>${err("notes")}</div>
    ${f.message ? `<p class="warn">${esc(f.message)}</p>` : ""}
    ${autoSaveHtml("gut-save", { mode })}
    <div class="row"><button class="btn ghost" data-act="gut-cancel">${f.id ? "Fertig" : "Abbrechen"}</button></div>
  </div>`;
}

function diaryCardHtml(entries, date) {
  const S = X.S;
  const f = S.gutEdit;
  const digestion = entries.filter((e) => e.kind === "digestion");
  const tests = entries.filter((e) => e.kind === "stool_test");
  const from30 = D.addDaysIso(date, -29);
  const shown = S.gutAll ? digestion : digestion.filter((e) => e.date >= from30);
  const rows = shown
    .map((e) => {
      const b = M().BRISTOL.find((x) => x.type === e.bristol);
      const issues = [e.pain && "Bauchschmerz", e.urgency && "Drang", e.incomplete && "unvollständig", e.antibiotics && "Antibiotika"].filter(Boolean).join(", ");
      const more = [issues, e.notes].filter(Boolean).join(" · ");
      return `<li class="gut-entry${M().goodDigestion(e) ? "" : " is-flag"}">
        <div class="gut-entry__main"><strong>${SHORT_DAY[new Date(`${e.date}T12:00:00`).getDay()]} ${esc(D.formatDateShort(e.date))}</strong> <span class="muted">${esc(e.time)}</span>
          <span class="gut-entry__form">${b ? `Typ ${b.type} · ${esc(b.label)}` : M().isBloatingOnly(e) ? "nur Blähungen" : "ohne Stuhlform"}${e.bloating !== null ? ` · Blähungen ${esc(M().BLOATING_LABELS[e.bloating])}` : ""}</span>
          ${more ? `<span class="muted small">${esc(more)}</span>` : ""}</div>
        <div class="gut-entry__act"><button class="btn sm ghost" data-act="gut-edit" data-arg="${esc(e.id)}">Bearbeiten</button><button class="btn sm ghost danger" data-act="gut-del" data-arg="${esc(e.id)}">Löschen</button></div>
      </li>`;
    })
    .join("");
  const testRows = tests
    .map((e) => {
      const local = S.gutFiles?.[e.id];
      const file = e.fileName
        ? local
          ? `<button class="btn sm ghost" data-act="gut-file-open" data-arg="${esc(e.id)}">Befund öffnen</button>`
          : `<span class="muted small">Befund „${esc(e.fileName)}“ liegt am PC.</span>`
        : `<label class="btn sm ghost">Befund anhängen (PDF, Bild)<input type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" data-gut-attach="${esc(e.id)}" hidden></label>`;
      return `<li class="gut-entry"><div class="gut-entry__main"><strong>${esc(D.formatDate(e.date))}</strong>${e.lab ? ` · ${esc(e.lab)}` : ""}${e.notes ? ` <span class="muted small">· ${esc(e.notes)}</span>` : ""}</div>
        <div class="gut-entry__act">${file}<button class="btn sm ghost" data-act="gut-edit" data-arg="${esc(e.id)}">Bearbeiten</button><button class="btn sm ghost danger" data-act="gut-del" data-arg="${esc(e.id)}">Löschen</button></div></li>`;
    })
    .join("");
  return `<section class="card gut-diary" id="gut-diary"><h3>Verdauungstagebuch</h3>
      ${f ? "" : `<div class="gut-tools"><button class="btn sm" data-act="gut-new" data-arg="digestion">+ Eintrag</button><button class="btn sm ghost" data-act="gut-new" data-arg="bloating">+ Blähungen</button><button class="btn sm ghost" data-act="gut-new" data-arg="stool_test">+ Stuhltest</button></div>`}
    ${f ? formHtml(f) : ""}
    ${rows ? `<ul class="gut-entries">${rows}</ul>` : `<p class="muted">Noch keine Einträge${S.gutAll ? "" : " in den letzten 30 Tagen"}.</p>`}
    ${digestion.some((e) => e.date < from30) ? `<button class="linkbtn" data-act="gut-all">${S.gutAll ? "Nur die letzten 30 Tage" : "Ältere Einträge zeigen"}</button>` : ""}
    <h4 class="gut-diary__sub">Stuhltests</h4>
    ${testRows ? `<ul class="gut-entries">${testRows}</ul>` : `<p class="muted small">Noch kein Stuhltest – „+ Stuhltest“ legt einen an, danach hängst du den Befund an.</p>`}
    <p class="card__note">Stuhlform nach der Bristol-Skala (Typ 3–5 gilt als normal), Blähungen 0–3, Beschwerden und Notiz. Gut ist ein Eintrag mit Typ 3–5, höchstens leichten Blähungen und ohne Bauchschmerz – der Anteil guter Einträge der 7 Tage ergibt den Baustein „Verdauung“. Befunde bleiben auf diesem Handy, am PC liegen sie unter Dokumente\\LIFESPAN OS\\Befunde\\Darm.</p>
  </section>`;
}

function tableCardHtml(week, spice) {
  const rows = week.parts
    .map((p) => `<tr><td>${esc(p.label)}</td><td class="tnum">${p.key === "digestion" && !week.digestionCounted ? "–" : pts(p.points)}</td><td class="tnum">${p.max}</td><td>${esc(p.target)}</td></tr>`)
    .join("");
  const opts = M()
    .SPICE_POINTS.map((v) => `<button type="button" role="radio" aria-checked="${v === spice}" class="${v === spice ? "is-active" : ""}" data-act="gut-spice" data-arg="${v}">${v === 0.25 ? "¼" : v === 0.5 ? "½" : "1"}</button>`)
    .join("");
  return `<section class="card gut-score-table"><h3>So setzt sich der Score zusammen</h3>
    <div class="table-scroll"><table class="data-table gut-table"><thead><tr><th>Teil</th><th class="tnum">Erreicht</th><th class="tnum">Punkte</th><th>Ziel</th></tr></thead>
    <tbody>${rows}
      <tr><td>Marker Alkohol / hochverarbeitet</td><td class="tnum">${week.penalty > 0 ? `−${week.penalty}` : "0"}</td><td class="tnum">bis −10</td><td>je Tag −1, jeweils höchstens −5</td></tr>
      <tr class="gut-table__sum"><td>Gesamt</td><td class="tnum">${week.score}</td><td class="tnum">100</td><td>${week.digestionCounted ? "rollierend 7 Tage" : "rollierend 7 Tage · ohne Tagebuch hochgerechnet"}</td></tr>
    </tbody></table></div>
    <div class="gut-spice"><span>Kräuter, Gewürze, Kaffee und Tee zählen</span><div class="segmented" role="radiogroup" aria-label="Punkte je Gewürz">${opts}</div></div>
  </section>`;
}

/**
 * Overview-Karte „Mikrobiom“ (1.277.0, wie PC 1.0.341, Wunsch 10.12.2026 18:02): Darm-Score mit Vorwoche
 * und heutigen Pflanzen, Link zu Health → Mikrobiom, unter „Details“ die neun Teilwerte.
 */
export function overviewGutBody(date) {
  const S = X.S;
  const db = buildDb();
  const spice = spicePoint(db);
  const days = gutDays(db, S.catalog, S.alcohol, datesFor(date, date.slice(0, 7)));
  const entries = gutEntries();
  const week = M().gutWeek(days, entries, date, spice);
  const previous = M().gutWeek(days, entries, D.addDaysIso(date, -7), spice);
  const diff = week.score - previous.score;
  const body = `<div class="ov-gut__top">${ringHtml(week.score)}
      <div class="ov-gut__facts"><p class="muted small">${esc(D.formatDate(week.from))} – ${esc(D.formatDate(week.to))}</p>
        <p>Vorwoche ${previous.score}${diff ? ` <span class="gut-delta ${diff > 0 ? "is-up" : "is-down"}">${diff > 0 ? "+" : ""}${diff}</span>` : ""}</p>
        <p>Heute ${week.today.plants} ${week.today.plants === 1 ? "Pflanze" : "Pflanzen"} · ${D.formatNumber(week.today.fiberG, 0)} g Ballaststoffe</p>
        <button class="linkbtn ov-gut__link" data-act="menu-go" data-arg="health" data-tab="microbiome">Zur Darmgesundheit →</button></div></div>
    ${week.daysWithFood === 0 ? `<p class="muted small">In diesen 7 Tagen steht nichts im Ernährungstagebuch.</p>` : ""}
    <details class="ov-gut__details"><summary>Details</summary><div class="ov-gut__parts">${partsHtml(week)}</div></details>`;
  return { empty: week.daysWithFood === 0, body };
}

/** Inhalt des Reiters Health → Mikrobiom */
export function microbiomeTabHtml() {
  const S = X.S;
  const v = view();
  const db = buildDb();
  const spice = spicePoint(db);
  const days = gutDays(db, S.catalog, S.alcohol, datesFor(v.date, v.month));
  const entries = gutEntries();
  if (!S.gutFiles && entries.some((e) => e.fileName)) void loadGutFiles().then(() => X.rerender());
  // Health → Allergien (1.349.0, wie PC 1.0.411): Gemiedenes nicht vorschlagen, Tipps ersetzen
  const avoid = D.allergyProfile.gutAvoid(allergyState());
  const week = M().gutWeek(days, entries, v.date, spice, avoid);
  const previous = M().gutWeek(days, entries, D.addDaysIso(v.date, -7), spice, avoid);
  // Erfassen (1.330.0, wie PC 1.0.392): Verdauungstagebuch, „Neu ausprobieren“, Zusammensetzung des Scores
  if (pageView() === "entry") {
    return `${stepsCardHtml(week)}
    ${diaryCardHtml(entries, v.date)}
    ${tryCardHtml(week)}
    ${tableCardHtml(week, spice)}`;
  }
  return `${scoreCardHtml(week, previous, v.date)}
    ${stepsCardHtml(week)}
    ${todayCardHtml(week.today)}
    ${plantsCardHtml(week)}
    ${tryCardHtml(week)}
    ${monthCardHtml(days, v.month, spice)}
    ${diaryCardHtml(entries, v.date)}
    ${tableCardHtml(week, spice)}
    ${triggersCardHtml(days, entries, spice)}`;
}

/** Mögliche Auslöser (wie PC 1.0.374, `MicrobiomeTab.TriggersCard`) */
function triggersCardHtml(days, entries, spice) {
  // Eingetragene Allergene gezielt prüfen; Auffälliges als „vielleicht eintragen?“ (1.349.0, wie PC 1.0.411)
  const allergies = allergyState();
  const t = M().gutTriggers(days, entries, spice, D.allergyProfile.profileAllergens(allergies));
  const rows = [...t.factors, ...t.foods];
  const suspects = D.allergyProfile.suspectSuggestions(allergies, t.foods);
  const suspectHtml = suspects.length
    ? `<ul class="allergy-cross__list gut-trig__suspects">${suspects
        .map((x) => `<li><span>${esc(x.label)} <span class="muted small">· vielleicht eintragen?</span></span><span class="allergy-cross__btns"><button class="btn sm" data-act="al-suspect-add" data-label="${esc(x.label)}">Eintragen</button><button class="btn sm ghost" data-act="al-suspect-no" data-arg="${esc(x.key)}">Nein</button></span></li>`)
        .join("")}</ul>`
    : "";
  const pct = (n, of) => (of ? `${n} von ${of} (${Math.round((n / of) * 100)} %)` : "–");
  const body =
    t.complaintDays === 0 || rows.length === 0
      ? `<p class="muted">${t.days === 0 ? "Noch keine Tage mit Eintrag im Verdauungstagebuch und Essen am Vortag." : `Für einen Vergleich braucht es je Gruppe mindestens ${M().TRIGGER_MIN_DAYS} Tage – und Tage mit und ohne Beschwerden.`}</p>`
      : `<ul class="plain-list gut-trig">${rows
          .map((r) => `<li class="${r.notable ? "is-notable" : ""}"><strong>${esc(r.label)}</strong><span class="muted small">danach Beschwerden: ${pct(r.withComplaints, r.withDays)} · ohne: ${pct(r.withoutComplaints, r.withoutDays)}</span></li>`)
          .join("")}</ul>`;
  return `<section class="card" id="gut-triggers"><h3>Mögliche Auslöser</h3><p class="muted small">${t.days} Tage mit Eintrag · ${t.complaintDays} mit Beschwerden</p>${body}${suspectHtml}
    <details class="info-more"><summary>ⓘ So wird verglichen</summary><p class="small">${esc(M().TRIGGER_METHOD)}</p></details></section>`;
}

// ------------------------------------------------------------------ Aktionen

async function persist() {
  try {
    await X.store.set("health", X.S.health);
  } catch (e) {
    X.toast("Speichern auf dem Gerät fehlgeschlagen: " + e.message, true);
  }
}

export async function loadGutFiles() {
  const S = X.S;
  if (S.gutFiles) return;
  S.gutFiles = {};
  for (const e of gutEntries()) {
    if (!e.fileName) continue;
    try {
      const f = await X.store.get(fileKey(e.id));
      if (f?.bytes) S.gutFiles[e.id] = f;
    } catch {
      /* nicht lesbar */
    }
  }
}

const nowClock = () => new Date().toTimeString().slice(0, 5);

/** Leerer Eintrag (auch für „Schnell erfassen“ → Verdauung) */
export function newGutDraft(kind, date = today()) {
  return { id: null, date, time: nowClock(), kind, bristol: kind === "digestion" ? 4 : null, bloating: kind === "digestion" ? 0 : null, pain: false, urgency: false, incomplete: false, antibiotics: false, lab: null, notes: null, errors: null, message: null };
}

/** Felder aus dem Formular übernehmen (vor jedem Neuzeichnen). */
function readForm() {
  const f = X.S.gutEdit;
  if (!f) return;
  for (const el of document.querySelectorAll("[data-gf]")) {
    const k = el.dataset.gf;
    if (el.type === "checkbox") f[k] = el.checked;
    else f[k] = k === "lab" || k === "notes" ? (el.value.trim() === "" ? null : el.value) : el.value;
  }
}

/** Datumsfeld oben und Datei-Anhang */
export function microbiomeChange(el) {
  if (el.dataset?.gutDate !== undefined && el.matches?.("[data-gut-date]")) {
    if (!el.value) return true;
    const v = view();
    v.date = el.value > today() ? today() : el.value;
    v.month = v.date.slice(0, 7);
    X.rerender();
    return true;
  }
  if (el.dataset?.gutAttach) {
    const id = el.dataset.gutAttach;
    const file = el.files?.[0];
    el.value = "";
    if (!file) return true;
    void file.arrayBuffer().then(async (buf) => {
      const bytes = new Uint8Array(buf);
      const head = String.fromCharCode(...bytes.subarray(0, 4));
      const ok = head === "%PDF" || (bytes[0] === 0xff && bytes[1] === 0xd8) || head.slice(1) === "PNG";
      if (!ok) return X.toast("Bitte eine PDF-Datei oder ein Bild (JPG, PNG) wählen.", true);
      await X.store.set(fileKey(id), { name: file.name, bytes, type: file.type });
      X.S.gutFiles = { ...(X.S.gutFiles ?? {}), [id]: { name: file.name, bytes, type: file.type } };
      H.setGutFile(X.S.catalog, X.S.health, id, file.name);
      await persist();
      X.toast("Befund angehängt");
      X.rerender();
    });
    return true;
  }
  return false;
}

export const microbiomeActions = {
  // ⓘ an einer Kachel „So holst du mehr Punkte“ (1.410.0)
  "gut-tip": (el) => {
    X.S.gutTip = X.S.gutTip === el.dataset.arg ? null : el.dataset.arg;
    X.rerender();
  },
  // „Zur Karte →“ in „So holst du mehr Punkte“ (1.344.0, wie PC 1.0.406): Auswerten, Karte zeigen
  "gut-triggers": () => {
    X.S.healthTab = "microbiome";
    X.S.pageView = "analysis";
    X.rerender();
    setTimeout(() => {
      const el = document.getElementById("gut-triggers");
      if (!el) return;
      el.scrollIntoView({ block: "start", behavior: "smooth" });
      el.classList.remove("open-jump");
      void el.offsetWidth;
      el.classList.add("open-jump");
      setTimeout(() => el.classList.remove("open-jump"), 1600);
    }, 80);
  },
  "gut-date": (el) => {
    const v = view();
    const next = D.addDaysIso(v.date, Number(el.dataset.arg));
    v.date = next > today() ? today() : next;
    v.month = v.date.slice(0, 7);
    X.rerender();
  },
  "gut-month": (el) => {
    const v = view();
    const next = shiftMonth(v.month, Number(el.dataset.arg));
    if (next > today().slice(0, 7)) return;
    v.month = next;
    X.rerender();
  },
  "gut-new": (el) => {
    const bloatOnly = el.dataset.arg === "bloating";
    const draft = newGutDraft(el.dataset.arg === "stool_test" ? "stool_test" : "digestion", view().date);
    // „+ Blähungen“: ohne Stuhlform und ohne vorgewählte Stärke
    X.S.gutEdit = bloatOnly ? { ...draft, bristol: null, bloating: null, bloatOnly } : { ...draft, bloatOnly };
    X.rerender();
    requestAnimationFrame(() => document.getElementById("gut-form")?.scrollIntoView({ block: "start" }));
  },
  "gut-edit": (el) => {
    const e = gutEntries().find((x) => x.id === el.dataset.arg);
    if (!e) return;
    X.S.gutEdit = { ...e, errors: null, message: null, bloatOnly: M().isBloatingOnly(e) };
    X.rerender();
    requestAnimationFrame(() => document.getElementById("gut-form")?.scrollIntoView({ block: "start" }));
  },
  "gut-cancel": () => {
    X.S.gutEdit = null;
    X.rerender();
  },
  "gut-bristol": (el) => {
    readForm();
    const f = X.S.gutEdit;
    if (!f) return;
    const t = Number(el.dataset.arg);
    f.bristol = f.bristol === t ? null : t;
    X.rerender();
  },
  "gut-bloat": (el) => {
    readForm();
    const f = X.S.gutEdit;
    if (!f) return;
    const b = Number(el.dataset.arg);
    f.bloating = f.bloating === b ? null : b;
    X.rerender();
  },
  "gut-save": async () => {
    readForm();
    const S = X.S;
    const f = S.gutEdit;
    if (!f) return;
    const input = { id: f.id, date: f.date, time: f.time, kind: f.kind, bristol: f.bristol, bloating: f.bloating, pain: !!f.pain, urgency: !!f.urgency, incomplete: !!f.incomplete, antibiotics: !!f.antibiotics, lab: f.lab ?? null, notes: f.notes ?? null };
    const errors = f.bloatOnly ? M().bloatingInputErrors(input) : M().gutInputErrors(input);
    if (Object.keys(errors).length) {
      // Sofort speichern (1.359.3, wie PC 1.0.427): neuer Eintrag still, bis er vollständig ist
      if (S.autosaving && !f.id) return;
      f.errors = errors;
      X.rerender();
      return;
    }
    let id;
    try {
      id = H.saveGut(S.catalog, S.health, input, { uuid: X.uuid });
    } catch (e) {
      f.message = e.message;
      X.rerender();
      return;
    }
    S.gutEdit = S.autosaving ? { ...f, id, errors: {}, message: null } : null;
    await persist();
    X.toast(input.kind === "digestion" ? "Verdauung gespeichert" : "Stuhltest gespeichert");
    X.rerender();
  },
  "gut-del": async (el) => {
    if (!X.confirmTwice(el, "Nochmal tippen: Eintrag löschen")) return;
    const S = X.S;
    const id = el.dataset.arg;
    H.deleteGut(S.catalog, S.health, id);
    await X.store.set(fileKey(id), null);
    if (S.gutFiles) delete S.gutFiles[id];
    if (S.gutEdit?.id === id) S.gutEdit = null;
    await persist();
    X.toast("Eintrag gelöscht");
    X.rerender();
  },
  "gut-all": () => {
    X.S.gutAll = !X.S.gutAll;
    X.rerender();
  },
  "gut-spice": async (el) => {
    const S = X.S;
    S.pcsettings = PS.normSync(S.pcsettings);
    const key = M().SPICE_POINT_KEY;
    const changed = PS.setSetting(S.pcsettings, key, el.dataset.arg, buildDb().settings.get(key) ?? null);
    if (changed) await X.store.set("pcsettings", S.pcsettings);
    X.rerender();
  },
  "gut-file-open": (el) => {
    const f = X.S.gutFiles?.[el.dataset.arg];
    if (!f) return X.toast("Der Befund liegt nicht auf diesem Handy.", true);
    const type = f.type || (String(f.name).toLowerCase().endsWith(".pdf") ? "application/pdf" : "image/jpeg");
    const url = URL.createObjectURL(new Blob([f.bytes], { type }));
    window.open(url, "_blank");
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  },
};
