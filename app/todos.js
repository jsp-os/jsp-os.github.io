// Jumyō Stark Prinzip Mobil – Checklisten wie am PC (1.9.0, ab 1.15.0 vollständig): Tageswahl mit
// Wochenstreifen, Wochen-/Monatsübersicht (Training geplant/erfasst, To-dos, Alarme, Hinweise
// Restday/Krank wie ScheduleOverview.tsx), „Heute noch einzutragen“ (DayStatusCard.tsx), die To-dos
// des Tages (TodosCard.tsx) und die Checklisten-Bibliothek (ChecklistLibrary.tsx: anlegen,
// bearbeiten, importieren aus Excel/CSV/Text/Apple Notizen, als To-dos übernehmen, PDF/Excel).
// Logik: todosdata.js und checklistdata.js (wie checklist.rs, day_status.rs). Änderungen gehen
// mit der Datei „Körperwerte“ an den PC.

import * as PS from "./pcsettings.js";
import { allergyState } from "./allergydata.js";
import * as T from "./todosdata.js";
import * as O from "./pcoverview.js";
import * as P from "./pcdb.js";
import * as D from "./pcdomain.js";
import * as CD from "./checklistdata.js";
import * as SD from "./superdata.js";
import * as TR from "./trainingdata.js";
import { buildDb, today } from "./diary.js";
import { autoAttrs, autoSaveHtml } from "./autosave.js";
import { dailyThoughtHtml } from "./bodyparity.js";

let X = null; // { S, esc, header, toast, store, uuid, rerender, go, confirmTwice }

export function initTodos(ctx) {
  X = ctx;
}

const esc = (v) => X.esc(v);
const WEEKDAYS = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
const SECTION_OF = { body: "body", sleep: "sleep", recovery: "recovery", nutrition: "nutrition", training: "training" };

async function persist() {
  try {
    await X.store.set("todos", X.S.todos);
    await X.store.set("checklists", X.S.checklists);
  } catch (e) {
    X.toast("Speichern auf dem Gerät fehlgeschlagen: " + e.message, true);
  }
}

const dateOf = () => X.S.todoDate ?? today();

function weekStrip(date) {
  const S = X.S;
  const monday = D.trends.weekStart(date);
  const days = Array.from({ length: 7 }, (_, i) => D.trends.shiftDays(monday, i));
  const counts = new Map(T.openCounts(S.catalog, S.todos, days[0], days[6]).map((c) => [c.date, c]));
  const t = today();
  // Vorschlag A „Tagesfokus“ (1.248.0): ‹ Woche › mit dem Tag als Leiste oben
  return `<div class="todo-weekbar"><button class="btn sm" data-act="todo-shift" data-arg="-7" aria-label="Vorwoche">‹</button><div class="todo-week">${days
    .map((d) => {
      const c = counts.get(d);
      const wd = WEEKDAYS[new Date(`${d}T12:00:00`).getDay()];
      return `<button class="todo-week__day ${d === date ? "is-active" : ""} ${d === t ? "is-today" : ""}" data-act="todo-day" data-arg="${d}">
        <span>${wd}</span><strong>${d.slice(8, 10)}.</strong>
        <small>${c ? (c.open ? `${c.open} offen` : "✓") : "&nbsp;"}</small></button>`;
    })
    .join("")}</div><button class="btn sm" data-act="todo-shift" data-arg="7" aria-label="Folgewoche">›</button></div>`;
}

function dayStatusCard(date) {
  const S = X.S;
  const db = buildDb();
  const o = O.overviewFor(db, date);
  const base = D.dayStatus(o, P.intakesOn(db, date).length);
  // Geplante Trainings stehen seit 1.260.x (wie PC 1.0.324) in den To-dos des Tages (plannedTodosFor)
  // Punkt „HRT“ bei eingestelltem Injektionsintervall (1.126.0, wie PC 1.0.201)
  const hrt = hrtItemsFor(date);
  const hOpen = hrt.filter((h) => !h.done).length;
  const st = { ...base, done: base.done + hrt.length - hOpen, open: base.open + hOpen };
  const isToday = date === today();
  // Aufklappbar (Vorschlag A, 1.248.0): zu, solange alles eingetragen ist
  return `<details class="card day-status" ${st.open ? "open" : ""}><summary class="wo-head"><h3>${isToday ? "Heute einzutragen" : `Einträge am ${esc(D.formatDate(date))}`}</h3>
      <span class="tag ${st.open ? "" : "tag--ok"}">${st.open === 0 ? `${st.done} von ${st.done} ✓` : `${st.done} von ${st.done + st.open} eingetragen`}</span></summary>
    <ul class="status-grid">${st.rows
      .map(
        (r) => `<li class="${r.done ? "is-done" : ""}"><span class="status-icon ${r.done ? "" : "status-icon--open"}" aria-label="${r.done ? "eingetragen" : "offen"}">${r.done ? "✓" : ""}</span>
        <span><button class="linkbtn" data-act="menu-go" data-arg="${SECTION_OF[r.section] ?? "overview"}">${esc(r.label)}</button>${r.optional ? ` <span class="muted small">(optional)</span>` : ""}
        <span class="muted small">${r.value ? esc(r.value) : esc(r.where)}</span></span></li>`,
      )
      .join("")}${hrt
      .map(
        (h) => `<li class="${h.done ? "is-done" : ""}"><span class="status-icon ${h.done ? "" : "status-icon--open"}" aria-label="${h.done ? "erledigt" : "offen"}">${h.done ? "✓" : ""}</span>
        <span><button class="linkbtn" data-act="menu-go" data-arg="superhuman" data-tab="hrt">${esc(D.hrtSchedule.HRT_ITEM_TITLE)} · ${esc(h.hormone)}</button>
        <span class="muted small">${esc(h.detail)}</span></span></li>`,
      )
      .join("")}</ul>
    </details>`;
}

/**
 * HRT-Gaben eines Tages im Injektionsintervall (1.126.0; seit 1.231.0 wie PC 1.0.300 auch die Gaben bis 60 Tage im
 * Voraus und direkt in den To-dos des Tages).
 */
function hrtItemsFor(date) {
  const S = X.S;
  try {
    if (!secretOn()) return [];
    const HS = D.hrtSchedule;
    const intervals = HS.parseHrtIntervals(PS.effective(S.catalog, S.pcsettings, HS.HRT_INTERVALS_SETTING));
    const entries = SD.hrtEntriesOf(S.catalog, S.super).filter((e) => e.date <= date);
    return HS.hrtDayItems(entries, intervals, [date], today());
  } catch (e) {
    console.error(e);
    return [];
  }
}

/**
 * Geplante Trainings des Tages in den To-dos (1.260.x, wie PC 1.0.324 `PlannedTodoRows.tsx`): haken
 * sich ab, sobald die Einheit erfasst ist; von Hand abhaken geht auch (`ui.training_checked`).
 */
export function plannedTodosFor(date) {
  const S = X.S;
  try {
    const db = buildDb();
    const WT = D.workoutTimeline;
    const PT = D.plannedTodos;
    const plans = TR.plansOf(S.catalogRaw, S.train, S.catalog?.exercises ?? []);
    const skips = WT.parseSkips(db.settings?.get?.(WT.TRAINING_SKIPS_SETTING) ?? null);
    const done = P.workoutsBetween(db, date, date).map((w) => ({ id: w.id, date: w.date, title: w.title ?? "", planDayId: w.plan_day_id ?? null }));
    const checks = PT.parsePlannedChecks(db.settings?.get?.(PT.PLANNED_CHECKS_SETTING) ?? null);
    return PT.plannedTodos(WT.plannedEntries(plans, date, date, { skips }), done, checks, date);
  } catch (e) {
    console.error(e);
    return [];
  }
}

const plannedTodoRows = (items) =>
  items
    .map(
      (p) => `<li class="todo-item todo-item--hrt ${p.done ? "is-done" : ""}">
        ${
          p.auto
            ? `<span class="todo-check is-done" aria-label="erledigt durch die erfasste Einheit">✓</span>`
            : `<button class="todo-check ${p.done ? "is-done" : ""}" data-act="todo-plan-toggle" data-arg="${esc(p.key)}|${p.done ? 0 : 1}" aria-label="Training ${esc(p.dayName)} ${p.done ? "wieder öffnen" : "abhaken"}">${p.done ? "✓" : ""}</button>`
        }
        <button class="linkbtn todo-item__text" data-act="menu-go" data-arg="training" data-tab="plans">🏋 Training „${esc(p.dayName)}“ <span class="muted small">· ${esc(D.plannedTodos.plannedTodoDetail(p))}</span></button></li>`,
    )
    .join("");

/** HRT-Zeilen in den To-dos: Haken zeigt nur den Stand, Antippen öffnet Superhuman → HRT. */
const hrtTodoRows = (hrt) =>
  hrt
    .map(
      (h) => `<li class="todo-item todo-item--hrt ${h.done ? "is-done" : ""}">
        <span class="todo-check ${h.done ? "is-done" : ""}" aria-label="${h.done ? "eingetragen" : "offen"}">${h.done ? "✓" : ""}</span>
        <button class="linkbtn todo-item__text" data-act="menu-go" data-arg="superhuman" data-tab="hrt">${esc(D.hrtSchedule.HRT_ITEM_TITLE)} · ${esc(h.hormone)} <span class="muted small">· ${esc(h.detail)}</span></button></li>`,
    )
    .join("");

/** Challenge-Tag der 21-Tage-Built-to-Move-Challenge (aus `ui.protocols`), sonst leer. */
function challengeTodoFor(date) {
  const raw = PS.effective(X.S.catalog, X.S.pcsettings, D.protocols.PROTOCOLS_SETTING);
  const item = D.btmChallenge.challengeTodo(D.protocols.parseProtocolState(raw).challenge, date);
  return item ? [item] : [];
}

/** „Happy Life – Tag N: Frage“ (1.351.0, wie PC 1.0.413), solange das Protokoll läuft; abgehakt bei erledigter Übung oder (1.367.0) beantworteter Abendfrage. */
function happyTodoFor(date) {
  const raw = PS.effective(X.S.catalog, X.S.pcsettings, D.protocols.PROTOCOLS_SETTING);
  const item = D.happyLife.happyTodo(D.protocols.parseProtocolState(raw).happyLife, date);
  return item ? [item] : [];
}

/** „Besser – Tag N: Frage“ (1.378.0, wie PC 1.0.467), solange „50 Tage Besser“ läuft; abgehakt bei erledigter Übung oder beantworteter Abendfrage. */
function besserTodoFor(date) {
  const raw = PS.effective(X.S.catalog, X.S.pcsettings, D.protocols.PROTOCOLS_SETTING);
  const item = D.besser.besserTodo(D.protocols.parseProtocolState(raw).besser, date);
  return item ? [item] : [];
}

const happyTodoRows = (items, act = "hl-go") =>
  items
    .map(
      (c) => `<li class="todo-item todo-item--hrt ${c.done ? "is-done" : ""}">
        <span class="todo-check ${c.done ? "is-done" : ""}" aria-label="${c.done ? "erledigt" : "offen"}">${c.done ? "✓" : ""}</span>
        <button class="linkbtn todo-item__text" data-act="${act}" data-arg="${c.day}">${esc(c.title)}</button></li>`,
    )
    .join("");

/** Erinnerungen aus Health → Allergien (1.349.0, wie PC 1.0.411): Notfall-Pen, Hyposensibilisierung. */
function allergyTodosFor(date) {
  try {
    return D.allergyProfile.allergyTodos(allergyState(), date);
  } catch {
    return [];
  }
}

const allergyTodoRows = (items) =>
  items
    .map(
      (t) => `<li class="todo-item todo-item--hrt">
        <span class="todo-check" aria-label="offen"></span>
        <button class="linkbtn todo-item__text" data-act="menu-go" data-arg="health" data-tab="allergies">${esc(t.title)} <span class="muted small">· ${esc(t.detail)}</span></button></li>`,
    )
    .join("");

/** Zeile „Built to Move – Tag N“: Haken zeigt nur den Stand, Antippen öffnet die Tageskachel. */
const challengeTodoRows = (items) =>
  items
    .map(
      (c) => `<li class="todo-item todo-item--hrt ${c.done ? "is-done" : ""}">
        <span class="todo-check ${c.done ? "is-done" : ""}" aria-label="${c.done ? "erledigt" : "offen"}">${c.done ? "✓" : ""}</span>
        <button class="linkbtn todo-item__text" data-act="btm-go" data-arg="${c.day}">${esc(c.title)} <span class="muted small">· ${esc(c.detail)}</span></button></li>`,
    )
    .join("");

/**
 * Zeilen einer To-do-Liste (Tag oder eigene Liste): Haken, Text, ↑ ↓, ✎ bearbeiten, ✕ löschen.
 * `shift` (1.378.5, offene To-dos des Tages): 📅 verschieben; während des Verschiebens wählt der
 * Haken aus, die Knöpfe sind ausgeblendet.
 */
function todoRows(list, { shift = false } = {}) {
  const editing = X.S.todoEdit;
  const picking = shift && X.S.todoShift ? new Set(X.S.todoShift.ids) : null;
  return list
    .map((t, i) => {
      if (editing?.id === t.id && editing.where !== "review") {
        return `<li class="todo-item is-editing" ${autoAttrs("todo-edit")}><input type="text" data-todo="edit" value="${esc(editing.text)}" maxlength="${T.TEXT_MAX_CHARS}" aria-label="Aufgabe">
          ${autoSaveHtml("todo-edit-save", { note: "" })}<div class="todo-item__actions"><button class="btn sm" data-act="todo-edit-cancel">Fertig</button></div></li>`;
      }
      if (picking) {
        const on = picking.has(t.id);
        return `<li class="todo-item ${on ? "is-picked" : ""}">
        <button class="todo-check ${on ? "is-done" : ""}" data-act="todo-mv-pick" data-arg="${esc(t.id)}" aria-pressed="${on}" aria-label="„${esc(t.text)}“ zum Verschieben auswählen">${on ? "✓" : ""}</button>
        <span class="todo-item__text" data-act="todo-mv-pick" data-arg="${esc(t.id)}">${esc(t.text)}</span></li>`;
      }
      return `<li class="todo-item ${t.done ? "is-done" : ""}">
        <button class="todo-check ${t.done ? "is-done" : ""}" data-act="todo-toggle" data-arg="${esc(t.id)}" aria-label="${t.done ? "Als offen markieren" : "Abhaken"}">${t.done ? "✓" : ""}</button>
        <span class="todo-item__text" data-act="todo-edit" data-arg="${esc(t.id)}">${esc(t.text)}${unsent(t.id) ? ` <span class="tag">noch nicht am PC</span>` : ""}</span>
        <span class="todo-item__move">
          ${shift && !Number(t.done) ? `<button class="btn sm" data-act="todo-mv" data-arg="${esc(t.id)}" aria-label="Auf anderen Tag verschieben" title="Auf anderen Tag verschieben">📅</button>` : ""}
          <button class="btn sm" data-act="todo-move" data-arg="${esc(t.id)}|-1" ${i === 0 ? "disabled" : ""} aria-label="Nach oben">↑</button>
          <button class="btn sm" data-act="todo-move" data-arg="${esc(t.id)}|1" ${i === list.length - 1 ? "disabled" : ""} aria-label="Nach unten">↓</button>
          <button class="btn sm" data-act="todo-edit" data-arg="${esc(t.id)}" aria-label="Bearbeiten" title="Bearbeiten">✎</button>
          <button class="btn sm danger" data-act="todo-delete" data-arg="${esc(t.id)}" aria-label="Löschen" title="Löschen">✕</button>
        </span></li>`;
    })
    .join("");
}

/** Verschieben auf einen anderen Tag (1.378.5, wie TodoShiftPanel.tsx): Schnellwahl und Monatskalender mit Auslastung. */
function shiftPanel(date) {
  const S = X.S;
  const sh = S.todoShift;
  if (!sh) return "";
  const TS = D.todoShift;
  const t = today();
  const month = sh.month ?? (date < t ? t : date).slice(0, 7);
  const [a, b] = TS.monthRange(month);
  const counts = TS.openCountsByDate(T.allTodos(S.catalog, S.todos).filter((x) => x.date >= a && x.date <= b).map((x) => ({ date: x.date, done: x.done, listId: x.list_id ?? null })));
  const n = sh.ids.length;
  const off = n === 0;
  const days = D.monthGrid(month)
    .map(
      (week) =>
        `<tr>${week
          .map((d) => {
            if (!d) return "<td></td>";
            const c = counts.get(d) ?? 0;
            const ok = TS.canShiftTo(d, t, date);
            return `<td><button class="todo-shift__day ${d === t ? "is-today" : ""} ${d === date ? "is-from" : ""}" data-act="todo-mv-to" data-arg="${d}" ${off || !ok ? "disabled" : ""} aria-label="${esc(TS.shortDayLabel(d))}${c ? `, ${c} offen` : ""}">${Number(d.slice(8, 10))}<span class="todo-shift__dots" aria-hidden="true">${c ? "•".repeat(Math.min(c, 4)) + (c > 4 ? "+" : "") : ""}</span></button></td>`;
          })
          .join("")}</tr>`,
    )
    .join("");
  return `<div class="todo-shift" role="group" aria-label="Auf anderen Tag verschieben">
    <div class="todo-shift__head"><strong>${off ? "To-dos zum Verschieben antippen" : `${n} ${n === 1 ? "To-do" : "To-dos"} verschieben auf …`}</strong><button class="linkbtn" data-act="todo-mv-cancel">Abbrechen</button></div>
    <div class="todo-when">${TS.quickTargets(t, date)
      .map((q) => `<button data-act="todo-mv-to" data-arg="${q.date}" ${off ? "disabled" : ""}>${esc(q.label)}</button>`)
      .join("")}</div>
    <div class="todo-shift__cal"><div class="todo-shift__month"><button class="btn sm" data-act="todo-mv-month" data-arg="-1" ${month <= t.slice(0, 7) ? "disabled" : ""} aria-label="Vorheriger Monat">‹</button><strong>${esc(D.monthLabel(month))}</strong><button class="btn sm" data-act="todo-mv-month" data-arg="1" aria-label="Nächster Monat">›</button></div>
      <table><thead><tr>${["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"].map((w) => `<th>${w}</th>`).join("")}</tr></thead><tbody>${days}</tbody></table></div>
    <p class="muted small">Weitere To-dos oben antippen · Punkte = offene To-dos an dem Tag</p></div>`;
}

function todosCard(date) {
  const S = X.S;
  // Nur die To-dos des Tages; Punkte eigener Listen stehen in der Karte „Listen“ (1.156.0)
  const list = T.todosFor(S.catalog, S.todos, date, null);
  // HRT-Gaben des Tages im Intervall (1.231.0, wie PC 1.0.300) zählen mit
  const hrt = hrtItemsFor(date);
  // Geplante Trainings (1.260.x, wie PC 1.0.324) zählen ebenfalls mit
  const planned = plannedTodosFor(date);
  // „Built to Move – Tag N“ während der 21-Tage-Challenge (1.341.0, wie PC 1.0.403)
  const btm = challengeTodoFor(date);
  const happy = happyTodoFor(date);
  const besser = besserTodoFor(date);
  const allergy = allergyTodosFor(date);
  const total = list.length + hrt.length + planned.length + btm.length + happy.length + besser.length;
  const open =
    list.filter((t) => !Number(t.done)).length + hrt.filter((h) => !h.done).length + planned.filter((p) => !p.done).length + btm.filter((c) => !c.done).length + happy.filter((c) => !c.done).length + besser.filter((c) => !c.done).length;
  const add = S.todoAdd ?? { text: "", when: "day", end: "" };
  const repeating = add.when === "daily" || add.when === "weekly" || add.when === "monthly";
  const doneN = total - open;
  const pct = total ? Math.round((doneN / total) * 100) : 0;
  const openList = list.filter((t) => !Number(t.done));
  const doneList = list.filter((t) => Number(t.done));
  const whenOpts = [
    ["day", date === today() ? "Nur heute" : "Nur an diesem Tag"],
    ["daily", D.REPEAT_LABEL.daily],
    ["weekly", D.REPEAT_LABEL.weekly],
    ["monthly", D.REPEAT_LABEL.monthly],
  ];
  // Vorschlag A „Tagesfokus“ (1.248.0): Fortschrittsring, Wann als Knöpfe, Offen / Automatisch / Erledigt getrennt
  // Gedanke des Tages über „Heute“ (1.303.2, wie PC 1.0.364); die Flamme legt nur die Lebensstil-Notiz an
  return `<section class="card" id="todos-card">${date === today() ? dailyThoughtHtml() : ""}<div class="todo-focus__head">
      <div><h3>${date === today() ? "Heute" : esc(D.weekdayName(date))}</h3><span class="muted small">${esc(D.formatWeekdayDate(date))}</span></div>
      ${total ? `<span class="todo-ring" style="--pct:${pct}" role="img" aria-label="${doneN} von ${total} erledigt"><span>${pct} %</span></span>` : `<span class="tag">keine</span>`}
    </div>
    ${total ? `<p class="muted small">${doneN} von ${total} erledigt</p>` : ""}
    <div class="todo-add">
      <input type="text" data-todo="text" value="${esc(add.text)}" placeholder="Neue Aufgabe" maxlength="${T.TEXT_MAX_CHARS}" aria-label="Neue Aufgabe">
      <div class="todo-when" role="radiogroup" aria-label="Wann">${whenOpts
        .map(([v, l]) => `<button class="${add.when === v ? "is-on" : ""}" role="radio" aria-checked="${add.when === v}" data-act="todo-when" data-arg="${v}">${esc(l)}</button>`)
        .join("")}</div>
      ${repeating ? `<label class="todo-add__end"><span class="muted small">bis</span><input type="date" data-todo="end" value="${esc(add.end || D.defaultRepeatEnd(date, add.when))}" min="${date}"></label>` : ""}
      <button class="btn primary block" data-act="todo-add">Hinzufügen</button>
    </div>
    ${S.todoUndo && S.todoUndo.date === date ? `<p class="todo-undo small">${esc(S.todoUndo.text)} <button class="linkbtn" data-act="todo-mv-undo">Rückgängig</button></p>` : ""}
    ${openList.length ? `<p class="todo-section">Offen · ${openList.length}</p><ul class="todo-list">${todoRows(openList, { shift: true })}</ul>${shiftPanel(date)}` : ""}
    ${hrt.length || planned.length || btm.length || happy.length || besser.length || allergy.length ? `<p class="todo-section">Automatisch aus der App</p><ul class="todo-list">${plannedTodoRows(planned)}${hrtTodoRows(hrt)}${challengeTodoRows(btm)}${happyTodoRows(happy)}${happyTodoRows(besser, "bs-go")}${allergyTodoRows(allergy)}</ul>` : ""}
    ${total && !open ? `<p class="todo-all-done">Alles erledigt.</p>` : ""}
    ${!total ? `<p class="muted">Für diesen Tag sind keine To-dos eingetragen.</p>` : ""}
    ${doneList.length ? `<details class="todo-done"><summary class="todo-section">Erledigt · ${doneList.length}</summary><ul class="todo-list">${todoRows(doneList)}</ul></details>` : ""}
    ${doneList.length ? `<div class="todo-tools"><button class="btn" data-act="todo-clear">Erledigte entfernen</button></div>` : ""}
    <p class="card__note">Offene To-dos wandern automatisch auf den nächsten Tag. ✎ oder Antippen ändert den Text.</p></section>`;
}

// ------------------------------------------------------------------ Eigene To-do-Listen (1.156.0, wie TodoListsCard.tsx)

const LIST_PREF = "lifespan.todoList";

function chosenList(lists) {
  let id = X.S.tlSel;
  if (id === undefined) {
    try {
      id = localStorage.getItem(LIST_PREF);
    } catch {
      id = null;
    }
  }
  return lists.find((l) => l.id === id) ?? lists[0] ?? null;
}

function chooseList(id) {
  X.S.tlSel = id;
  try {
    if (id) localStorage.setItem(LIST_PREF, id);
    else localStorage.removeItem(LIST_PREF);
  } catch {
    /* nur Komfort */
  }
}

function listsCard(date) {
  const S = X.S;
  const lists = T.todoLists(S.catalog, S.todos);
  const cur = chosenList(lists);
  const form = S.tlForm;
  const items = cur ? T.todosFor(S.catalog, S.todos, date, cur.id) : [];
  const open = items.filter((t) => !Number(t.done)).length;
  const head = `<div class="wo-head"><h3>Listen</h3><span class="tag">${cur ? (items.length ? `${open} offen von ${items.length}` : "leer") : `${lists.length} von ${T.MAX_TODO_LISTS}`}</span></div>`;
  const nameForm = form
    ? `<div class="todo-add"><input type="text" data-tl="name" value="${esc(form.name)}" placeholder="Name der Liste" maxlength="${T.LIST_NAME_MAX_CHARS}" aria-label="Name der Liste">
      <div class="todo-lists__tools"><button class="btn primary" data-act="tl-name-save">${form.id ? "Umbenennen" : "Anlegen"}</button><button class="btn" data-act="tl-name-cancel">Abbrechen</button></div></div>`
    : "";
  const pick = lists.length
    ? `<div class="todo-lists__pick"><select data-tl="pick" aria-label="Liste wählen">${lists.map((l) => `<option value="${esc(l.id)}" ${cur?.id === l.id ? "selected" : ""}>${esc(l.name)}</option>`).join("")}</select>
      <button class="btn sm" data-act="tl-rename" aria-label="Liste umbenennen" title="Umbenennen">✎</button>
      <button class="btn sm danger" data-act="tl-delete" aria-label="Liste löschen" title="Liste löschen">✕</button>
      <button class="btn sm" data-act="tl-new" ${lists.length >= T.MAX_TODO_LISTS ? "disabled" : ""} aria-label="Neue Liste" title="${lists.length >= T.MAX_TODO_LISTS ? `Höchstens ${T.MAX_TODO_LISTS} Listen` : "Neue Liste"}">+</button></div>`
    : form
      ? ""
      : `<p class="muted">Noch keine eigenen Listen (bis zu ${T.MAX_TODO_LISTS}, z. B. Einkauf, Arbeit, Haushalt).</p><button class="btn block" data-act="tl-new">Neue Liste</button>`;
  if (!cur) return `<section class="card todo-lists" id="todo-lists-card">${head}${pick}${nameForm}</section>`;
  return `<section class="card todo-lists" id="todo-lists-card">${head}${pick}${nameForm}
    ${items.length ? `<ul class="todo-list">${todoRows(items)}</ul>` : `<p class="muted">In „${esc(cur.name)}“ steht für diesen Tag nichts.</p>`}
    <div class="todo-add"><input type="text" data-tl="text" value="${esc(S.tlAdd ?? "")}" placeholder="Neuer Punkt in „${esc(cur.name)}“" maxlength="${T.TEXT_MAX_CHARS}" aria-label="Neuer Punkt">
      <button class="btn primary block" data-act="tl-add">Hinzufügen</button></div>
    ${items.some((t) => Number(t.done)) ? `<div class="todo-tools"><button class="btn" data-act="tl-clear">Erledigte entfernen</button></div>` : ""}</section>`;
}

// ------------------------------------------------------------------ Wochenabschluss am Sonntag (1.47.0, WeekReviewCard.tsx)

/** Quittierte To-dos der Woche: am Handy gespeicherte plus die vom PC (`ui.week_review`). */
function weekAck(from) {
  const own = X.S.weekAck?.week === from ? X.S.weekAck.ids : [];
  const pcRaw = (X.S.catalog?.pc?.settings ?? []).find((s) => s.key === D.weekReview.WEEK_REVIEW_KEY)?.value ?? null;
  return [...new Set([...D.weekReview.parseWeekAck(pcRaw, from), ...own])];
}

function weekReviewCard(date) {
  const S = X.S;
  const { from, to } = D.weekReview.reviewWeek(date);
  const lists = new Map(CD.checklistsOf(S.catalog, S.checklists).map((c) => [c.id, c.name]));
  const todos = T.allTodos(S.catalog, S.todos).map((t) => ({ id: t.id, date: t.date, text: t.text, done: !!Number(t.done), checklistName: t.checklist_id ? (lists.get(t.checklist_id) ?? null) : null }));
  const r = D.weekReview.weekReview(todos, date, weekAck(from));
  const kw = D.trends.isoWeek(from).week;
  const editing = S.todoEdit?.where === "review" ? S.todoEdit : null;
  const items = r.open
    .map((t) => {
      if (editing?.id === t.id) {
        return `<li class="todo-item is-editing" ${autoAttrs("todo-edit")}><input type="text" data-todo="edit" value="${esc(editing.text)}" maxlength="${T.TEXT_MAX_CHARS}" aria-label="Aufgabe am ${esc(D.formatWeekdayDate(t.date))}">
          ${autoSaveHtml("todo-edit-save", { note: "" })}<div class="todo-item__actions"><button class="btn sm" data-act="todo-edit-cancel">Fertig</button></div></li>`;
      }
      return `<li class="todo-item week-review__item"><span class="todo-item__text"><span class="muted small">${esc(D.formatWeekdayDate(t.date))}</span><br>${esc(t.text)}${t.checklistName ? ` <span class="muted small">· aus „${esc(t.checklistName)}“</span>` : ""}</span>
        <span class="week-review__actions">
          <button class="btn sm primary" data-act="todo-toggle" data-arg="${esc(t.id)}">Abhaken</button>
          <button class="btn sm" data-act="review-edit" data-arg="${esc(t.id)}">Bearbeiten</button>
          <button class="btn sm" data-act="review-ack" data-arg="${esc(t.id)}" title="Bleibt offen, erscheint im Wochenabschluss aber nicht mehr">Quittieren</button>
          <button class="btn sm danger" data-act="todo-delete" data-arg="${esc(t.id)}">Löschen</button>
        </span></li>`;
    })
    .join("");
  return `<section class="card"><div class="wo-head"><h3>Wochenabschluss KW ${kw}</h3><span class="tag">${r.done} von ${r.total} erledigt</span></div>
    <p class="muted small">${esc(D.formatDate(from))}–${esc(D.formatDate(to))}${r.open.length ? " · Offene Punkte der Woche abhaken, bearbeiten, löschen oder quittieren (bleibt offen, erscheint hier aber nicht mehr)." : ""}</p>
    ${
      r.open.length
        ? `<ul class="todo-list">${items}</ul>`
        : `<p class="muted">${r.total === 0 ? "In dieser Woche waren keine To-dos eingetragen." : "Keine offenen Punkte mehr in dieser Woche."}${r.acknowledged ? ` ${r.acknowledged} offene ${r.acknowledged === 1 ? "Punkt ist" : "Punkte sind"} quittiert.` : ""}</p>`
    }
  </section>`;
}

const unsent = (id) => {
  const e = X.S.todos.rows[id];
  return e && !e.sent;
};

export function viewTodos() {
  const S = X.S;
  if (!S.catalog?.pc) return `${X.header("Checklisten")}<main class="wrap"><section class="card"><p class="warn">Für die Checklisten fehlen noch Daten: Bitte am PC einen neuen Export erstellen und hier unter Import/Export „Neue Exportdatei laden“.</p></section></main>`;
  const date = dateOf();
  const t = today();
  const wd = WEEKDAYS[new Date(`${date}T12:00:00`).getDay()];
  // Offene To-dos und Listenpunkte der letzten Tage wandern automatisch auf heute (1.156.0)
  if (date === t && T.carryForward(S.catalog, S.todos, t)) persist();
  const pending = T.unsentTodos(S.todos) + CD.unsentChecklists(S.checklists);
  // Vorschlag A „Tagesfokus“ (1.248.0): Woche oben, dann To-dos, „Heute einzutragen“, Listen, Überblick
  return `${X.header("Checklisten")}<main class="wrap">
    ${weekStrip(date)}
    <label class="todo-datepick"><span class="muted small">${date === t ? `Heute · ${esc(D.weekdayName(date))}` : esc(D.formatWeekdayDate(date))}</span>
      <input type="date" data-todo="date" value="${esc(date)}" aria-label="Tag wählen"></label>
    ${todosCard(date)}
    ${dayStatusCard(date)}
    ${listsCard(date)}
    ${scheduleCard(date)}
    ${pending ? `<p class="muted small">${pending} ${pending === 1 ? "Änderung" : "Änderungen"} an To-dos und Checklisten noch nicht am PC · <button class="linkbtn" data-go="send">An den PC senden</button></p>` : ""}
    ${D.weekReview.isWeekReviewDay(date) ? weekReviewCard(date) : ""}
    ${libraryCard(date)}
  </main>`;
}

async function change(fn, ok) {
  try {
    const r = fn();
    await persist();
    if (ok) X.toast(typeof ok === "function" ? ok(r) : ok);
  } catch (e) {
    X.toast(e.message, true);
  }
  X.rerender();
}

const opts = () => ({ uuid: X.uuid, now: new Date() });

// ------------------------------------------------------------------ Wochen-/Monatsübersicht (ScheduleOverview.tsx)

const SC = () => D.schedule;
const HRT_LOOKBACK_DAYS = 180;
const KIND_ICON = { note: "ℹ", training: "🏋", workout: "✓", alarm: "⏰", todo: "☐" };

/** Schalter „Secret Protocols“ vom PC (für die fällige Hormongabe als Alarm). */
const secretOn = () => String(PS.effective(X.S.catalog, X.S.pcsettings, "secret_protocols")) === "1";

/** Pläne in der Form `TrainingPlan` (Tage mit Terminen) für `plannedTrainings`. */
function plansWithSlots(db) {
  const slots = db.pc.training_plan_slot ?? [];
  return (X.S.catalog.plans ?? []).map((p) => ({
    id: p.row.id,
    name: p.row.name,
    archived: !!p.row.archived,
    days: p.days.map((d) => ({
      id: d.row.id,
      name: d.row.name,
      slots: slots
        .filter((s) => s.plan_day_id === d.row.id)
        .map((s) => ({ weekday: s.weekday ?? null, date: s.date ?? null, time: s.time ?? null })),
    })),
  }));
}

function scheduleData(date, mode) {
  const S = X.S;
  const { from, to } = SC().periodRange(date, mode);
  const db = buildDb();
  const lists = new Map(CD.checklistsOf(S.catalog, S.checklists).map((c) => [c.id, c.name]));
  const todos = T.allTodos(S.catalog, S.todos)
    .filter((t) => t.date >= from && t.date <= to)
    .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
    .map((t) => ({ id: t.id, date: t.date, position: t.position ?? 0, text: t.text, done: !!Number(t.done), checklistId: t.checklist_id ?? null, checklistName: t.checklist_id ? (lists.get(t.checklist_id) ?? null) : null }));
  const workouts = P.workoutsBetween(db, from, to).map((w) => O.workoutSummary(db, w));
  const dayStatus = CD.dayStatusOf(S.catalog, S.checklists, from, to);
  const hrt = secretOn() ? SD.hrtEntriesOf(S.catalog, S.super).filter((e) => e.date >= D.trends.shiftDays(from, -HRT_LOOKBACK_DAYS) && e.date <= to) : [];
  // Präparate mit Injektionsintervall: Punkt „HRT“ am fälligen Tag (1.126.0, wie PC 1.0.201)
  const HS = D.hrtSchedule;
  const intervals = secretOn() ? HS.parseHrtIntervals(PS.effective(S.catalog, S.pcsettings, HS.HRT_INTERVALS_SETTING)) : {};
  const days = SC().periodDays(date, mode);
  const hrtFixed = HS.hrtDayItems(hrt, intervals, days, today());
  const hrtDue = D.nextHrtDoses(hrt).filter((d) => !intervals[HS.hrtKey(d.hormone)]);
  return { days, todos, workouts, plans: plansWithSlots(db), dayStatus, hrtDue, hrtFixed };
}

function scheduleItem(item) {
  const todo = item.todo;
  if (todo) {
    const ed = X.S.schedEdit;
    if (ed?.id === todo.id) {
      return `<li class="schedule__item is-todo"><div class="schedule__edit" ${autoAttrs("sched-edit")}><input type="text" data-sched="edit" value="${esc(ed.text)}" aria-label="Aufgabe bearbeiten">
        ${autoSaveHtml("sched-edit-save", { note: "" })}<button class="btn sm" data-act="sched-edit-cancel">Fertig</button></div></li>`;
    }
    return `<li class="schedule__item is-todo ${todo.done ? "is-done" : ""}">
      <button class="todo-check ${todo.done ? "is-done" : ""}" data-act="todo-toggle" data-arg="${esc(todo.id)}" aria-label="${esc(todo.text)} ${todo.done ? "wieder öffnen" : "abhaken"}">${todo.done ? "✓" : ""}</button>
      <span class="schedule__text">${esc(todo.text)}${item.detail ? ` <span class="muted small">· ${esc(item.detail)}</span>` : ""}</span>
      <span class="schedule__actions"><button class="btn sm" data-act="sched-edit" data-arg="${esc(todo.id)}" aria-label="Bearbeiten">✎</button><button class="btn sm danger" data-act="todo-delete" data-arg="${esc(todo.id)}" aria-label="Löschen">✕</button></span>
    </li>`;
  }
  const action =
    item.kind === "note"
      ? `<select data-sched="status" data-date="${item.date}" aria-label="Hinweis am ${esc(SC().dayLabel(item.date))}">${[["", "Kein Hinweis"], ["rest", "Restday"], ["sick", "Krank"]]
          .map(([v, l]) => `<option value="${v}" ${v === (item.status ?? "") ? "selected" : ""}>${l}</option>`)
          .join("")}</select>`
      : item.kind === "training"
        ? `<button class="linkbtn small" data-go="plans">Plan öffnen</button>`
        : "";
  return `<li class="schedule__item is-${item.kind}">
    <span class="schedule__icon" aria-hidden="true">${KIND_ICON[item.kind]}</span>
    <span class="schedule__text">${item.time ? `<strong class="schedule__time">${esc(item.time)}</strong> ` : ""}<span class="visually-hidden">${esc(SC().SCHEDULE_KIND_LABELS[item.kind])}: </span>${esc(item.title)}${item.detail ? ` <span class="muted small">· ${esc(item.detail)}</span>` : ""}</span>
    ${action ? `<span class="schedule__actions">${action}</span>` : ""}
  </li>`;
}

/** Feiertage dieses Handys (1.257.0, wie PC 1.0.321): Österreich, Deutschland, Bundesland. */
export function holidaySettings() {
  return D.holidays.parseHolidaySettings(X.S.prefs?.holidays ? JSON.stringify(X.S.prefs.holidays) : null);
}

function holidayEditHtml(hs) {
  return `<div class="schedule__hol-edit">
    <label class="hrt-check__item"><input type="checkbox" data-sched="hol-at" ${hs.at ? "checked" : ""}><span>Österreich (13 bundesweite Feiertage)</span></label>
    <label class="hrt-check__item"><input type="checkbox" data-sched="hol-de" ${hs.de ? "checked" : ""}><span>Deutschland (9 bundesweite Feiertage)</span></label>
    <div class="field"><label for="hol-state">Bundesland (weitere deutsche Feiertage)</label><select id="hol-state" data-sched="hol-state" ${hs.de ? "" : "disabled"}><option value="">ohne Bundesland</option>${D.holidays.GERMAN_STATES.map(([c, n]) => `<option value="${c}" ${c === hs.state ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></div>
    <p class="muted small card-info">Am Vortag erscheint ein Hinweis in der Overview und – unter Settings → Erinnerungen „Feiertag morgen“ – eine Benachrichtigung.</p>
  </div>`;
}

function scheduleCard(date) {
  const S = X.S;
  const mode = S.schedMode ?? "week";
  const open = !!S.schedOpen;
  const t = today();
  const schedule = SC().buildSchedule(scheduleData(date, mode));
  const c = SC().scheduleCounts(schedule);
  // Gesetzliche Feiertage (1.257.0, wie PC 1.0.321)
  const hs = holidaySettings();
  const { from, to } = SC().periodRange(date, mode);
  const holidays = new Map(D.holidays.holidaysBetween(from, to, hs).map((h) => [h.date, D.holidays.holidayLabel(h)]));
  const shown = mode === "week" || S.schedEmpty ? schedule : schedule.filter((d) => d.items.length > 0 || holidays.has(d.date) || d.date === date || d.date === t);
  const body = open
    ? `<div class="segmented" role="group" aria-label="Ansicht">${[["week", "Woche"], ["month", "Monat"]]
        .map(([v, l]) => `<button class="${v === mode ? "is-active" : ""}" aria-pressed="${v === mode}" data-act="sched-mode" data-arg="${v}">${l}</button>`)
        .join("")}</div>
      <div class="schedule__nav"><button class="btn sm" data-act="sched-shift" data-arg="-1" aria-label="${mode === "week" ? "Vorige Woche" : "Voriger Monat"}">‹</button>
        <strong>${esc(SC().periodLabel(date, mode))}</strong>
        <button class="btn sm" data-act="sched-shift" data-arg="1" aria-label="${mode === "week" ? "Nächste Woche" : "Nächster Monat"}">›</button></div>
      <div class="schedule__alarms"><span class="small">🎉 Feiertage: ${esc(D.holidays.holidaySettingsText(hs))}</span><button class="linkbtn" data-act="sched-hol" aria-expanded="${!!S.schedHol}">${S.schedHol ? "Fertig" : "Ändern"}</button></div>
      ${S.schedHol ? holidayEditHtml(hs) : ""}
      <ol class="schedule__days">${shown
        .map((day) => {
          const adding = S.schedAdd?.date === day.date;
          const hol = holidays.get(day.date) ?? null;
          return `<li class="schedule__day ${hol ? "is-holiday" : ""} ${day.date === t ? "is-today" : ""} ${day.date === date ? "is-selected" : ""}">
          <div class="schedule__day-head">
            <button class="linkbtn schedule__day-label" data-act="todo-day" data-arg="${day.date}">${esc(SC().dayLabel(day.date))}${day.date === t ? ` <span class="tag">heute</span>` : ""}</button>
            <span class="schedule__day-tools">
              ${day.items.some((i) => i.kind === "note") ? "" : `<select data-sched="status" data-date="${day.date}" aria-label="Hinweis am ${esc(SC().dayLabel(day.date))} setzen"><option value="">+ Hinweis</option><option value="rest">Restday</option><option value="sick">Krank</option></select>`}
              <button class="btn sm" data-act="sched-add" data-arg="${day.date}" aria-label="To-do am ${esc(SC().dayLabel(day.date))} hinzufügen">+</button>
            </span>
          </div>
          ${hol ? `<p class="schedule__holiday">🎉 Feiertag: ${esc(hol)}</p>` : ""}
          ${day.items.length ? `<ul class="schedule__items">${day.items.map(scheduleItem).join("")}</ul>` : adding || hol ? "" : `<p class="muted small">Keine Termine</p>`}
          ${adding ? `<div class="schedule__edit"><input type="text" data-sched="add" value="${esc(S.schedAdd.text)}" placeholder="Neue Aufgabe" aria-label="Neue Aufgabe"><button class="btn sm primary" data-act="sched-add-save">Hinzufügen</button><button class="btn sm" data-act="sched-add-cancel">Abbrechen</button></div>` : ""}
        </li>`;
        })
        .join("")}</ol>
      ${mode === "month" ? `<label class="hrt-check__item"><input type="checkbox" data-sched="empty" ${S.schedEmpty ? "checked" : ""}><span>Auch Tage ohne Termine zeigen</span></label>` : ""}
      <p class="muted small card__note">Erinnerungen (Wiegen, Supplements, Feiertag morgen) stellst du unter Settings → Erinnerungen ein; hier erscheinen Alarme mit eigenem Termin (nächste Hormongabe).</p>`
    : "";
  return `<section class="card schedule">
    <button class="lab-group__toggle" data-act="sched-open" aria-expanded="${open}"><strong>${mode === "week" ? "Wochenübersicht" : "Monatsübersicht"}</strong><span class="muted small">${open ? "▴" : "▾"}</span></button>
    <p class="muted small">${c.trainings} Training · ${c.todosOpen} von ${c.todos} To-dos offen · ${c.alarms} ${c.alarms === 1 ? "Alarm" : "Alarme"} · ${c.notes} ${c.notes === 1 ? "Hinweis" : "Hinweise"}${holidays.size ? ` · ${holidays.size} ${holidays.size === 1 ? "Feiertag" : "Feiertage"}` : ""}</p>
    ${body}
  </section>`;
}

// ------------------------------------------------------------------ Checklisten-Bibliothek (ChecklistLibrary.tsx)

let keyCounter = 0;
const newKey = () => `k${(keyCounter += 1)}`;

function toDraft(c) {
  return { id: c.id, name: c.name, source: c.source, items: c.items.map((i) => ({ key: newKey(), id: i.id, text: i.text, done: i.done })), notes: [], importing: false };
}

function importedDraft(list, source) {
  return { id: null, name: [...list.name].slice(0, CD.NAME_MAX).join(""), source, items: list.items.map((i) => ({ key: newKey(), id: null, text: i.text, done: i.done })), notes: list.notes ?? [], importing: true };
}

function libraryCard(date) {
  const S = X.S;
  const lists = CD.checklistsOf(S.catalog, S.checklists);
  const selected = lists.find((c) => c.id === S.clSelected) ?? lists[0] ?? null;
  const msg = S.clMessage;
  return `<section class="card">
    <div class="wo-head"><h3>Checklisten</h3>
      <span class="row-actions"><button class="btn sm" data-act="cl-import">Importieren</button><button class="btn sm primary" data-act="cl-new">+ Neue Checkliste</button></span></div>
    ${
      lists.length
        ? `<div class="chip-row" role="tablist" aria-label="Checklisten" data-sheet="Checklisten">${lists
            .map((c) => `<button class="chip ${selected?.id === c.id ? "on" : ""}" role="tab" aria-selected="${selected?.id === c.id}" data-act="cl-select" data-arg="${esc(c.id)}">${esc(c.name)} <span class="small">(${c.items.filter((i) => !i.done).length}/${c.items.length})</span></button>`)
            .join("")}</div>`
        : `<p class="muted">Noch keine Checklisten. Lege eine eigene an (z. B. Morgenroutine, Packliste) oder importiere eine aus Excel oder Apple Notizen.</p>`
    }
    ${
      selected
        ? `<p class="muted small">${esc(D.SOURCE_LABEL[selected.source] ?? selected.source)} · ${selected.items.filter((i) => i.done).length} von ${selected.items.length} abgehakt · geändert am ${esc(D.formatDate(D.localDateOf(String(selected.updatedAt))))}</p>
      ${
        selected.items.length
          ? `<ul class="todo-list">${selected.items
              .map(
                (it) => `<li class="todo-item ${it.done ? "is-done" : ""}"><button class="todo-check ${it.done ? "is-done" : ""}" data-act="cl-toggle" data-arg="${esc(it.id)}|${it.done ? 0 : 1}" aria-label="${it.done ? "Als offen markieren" : "Abhaken"}">${it.done ? "✓" : ""}</button><span class="todo-item__text">${esc(it.text)}</span></li>`,
              )
              .join("")}</ul>`
          : `<p class="muted">Diese Checkliste hat keine Punkte.</p>`
      }
      ${msg ? `<p class="${msg.tone === "error" ? "field-error" : "ok-note"}">${esc(msg.text)}</p>` : ""}
      <div class="row-actions">
        <button class="btn primary" data-act="cl-todos" data-arg="${esc(selected.id)}" ${selected.items.length ? "" : "disabled"}>Als To-dos für ${esc(D.formatDate(date))} übernehmen</button>
        <button class="btn" data-act="cl-edit" data-arg="${esc(selected.id)}">Bearbeiten</button>
        <button class="btn" data-act="cl-reset" data-arg="${esc(selected.id)}" ${selected.items.some((i) => i.done) ? "" : "disabled"}>Haken zurücksetzen</button>
        <button class="btn" data-act="cl-export" data-arg="pdf|${esc(selected.id)}">Als PDF</button>
        <button class="btn" data-act="cl-export" data-arg="xlsx|${esc(selected.id)}">Als Excel</button>
        <button class="btn danger" data-act="cl-delete" data-arg="${esc(selected.id)}">Löschen</button>
      </div>
      <div id="cl-file-result"></div>`
        : msg
          ? `<p class="${msg.tone === "error" ? "field-error" : "ok-note"}">${esc(msg.text)}</p>`
          : ""
    }
  </section>`;
}

/** Bearbeiten, neue Checkliste und Import (Datei oder eingefügter Text) wie ChecklistEditor/ImportPanel. */
export function viewChecklistEdit() {
  const S = X.S;
  const f = S.clEdit;
  if (!f) return viewTodos();
  if (f.mode === "import") {
    return `${X.header("Checkliste importieren", { back: "todos" })}<main class="wrap"><section class="card">
      <div class="field"><label>Aus einer Datei (Excel .xlsx, .csv, .txt, .md)</label>
        <label class="btn block">Datei auswählen …<input type="file" data-cl="file" accept=".xlsx,.xlsm,.xls,.csv,.txt,.md,.text" hidden></label>
        <p class="muted small card__note">Excel: erstes Tabellenblatt; die Spalte „Aufgabe“/„To-do“ (sonst die Spalte mit den meisten Texten) wird übernommen, eine Spalte „Erledigt“/„Status“ mit x, ✓ oder „ja“ setzt Haken.</p></div>
      <div class="field"><label for="cl-text">Aus Apple Notizen (Text einfügen)</label><textarea id="cl-text" data-cl="text" rows="6">${esc(f.text ?? "")}</textarea>
        <p class="muted small card__note">In Notizen die Notiz markieren, kopieren und hier einfügen. Die erste Zeile wird zum Namen; Kästchen ☐/☑ und - [ ]/- [x] werden erkannt.</p></div>
      <div class="row-actions"><button class="btn primary" data-act="cl-from-text">Text übernehmen</button><button class="btn" data-go="todos">Abbrechen</button></div>
      ${f.error ? `<p class="field-error">${esc(f.error)}</p>` : ""}
    </section></main>`;
  }
  const d = f.draft;
  const e = f.errors ?? {};
  // Sofort speichern (1.131.0): nicht beim Import (dort bleibt „Importieren“)
  const auto = !d.importing;
  return `${X.header(d.importing ? "Vorschau des Imports" : d.id ? "Checkliste bearbeiten" : "Neue Checkliste", { back: "todos" })}<main class="wrap"><section class="card" ${auto ? autoAttrs("cl", d.id ? "edit" : "new") : ""}>
    ${d.importing ? `<p class="muted small">${esc(D.SOURCE_LABEL[d.source] ?? "")}: ${d.items.length} ${d.items.length === 1 ? "Punkt" : "Punkte"} erkannt. Prüfe Name und Punkte und speichere dann. Ist der Name schon vergeben, wird „(2)“ angehängt.</p>` : ""}
    ${d.notes.map((n) => `<p class="muted small">${esc(n)}</p>`).join("")}
    <div class="field ${e.name ? "has-error" : ""}"><label for="cl-name">Name</label><input id="cl-name" type="text" data-cl="name" required value="${esc(d.name)}" maxlength="${CD.NAME_MAX}">${e.name ? `<p class="field-error">${esc(e.name)}</p>` : ""}</div>
    ${
      d.items.length
        ? `<ul class="check-edit">${d.items
            .map(
              (it, i) => `<li><input type="checkbox" data-cl="done" data-key="${it.key}" ${it.done ? "checked" : ""} aria-label="Punkt ${i + 1} erledigt">
          <input type="text" id="cl-item-${i}" data-cl="item" data-key="${it.key}" value="${esc(it.text)}" aria-label="Punkt ${i + 1}" maxlength="${CD.TEXT_MAX}">
          <span class="row-actions"><button class="btn sm" data-act="cl-move" data-autosave-click data-arg="${it.key}|-1" ${i === 0 ? "disabled" : ""} aria-label="Nach oben">↑</button><button class="btn sm" data-act="cl-move" data-autosave-click data-arg="${it.key}|1" ${i === d.items.length - 1 ? "disabled" : ""} aria-label="Nach unten">↓</button><button class="btn sm danger" data-act="cl-item-remove" data-autosave-click data-arg="${it.key}" aria-label="Entfernen">✕</button></span></li>`,
            )
            .join("")}</ul>`
        : `<p class="muted">Noch keine Punkte.</p>`
    }
    <div class="field"><label for="cl-new">Punkte hinzufügen (eine Zeile je Punkt)</label><textarea id="cl-new" data-cl="new" data-autosave-skip rows="2">${esc(f.newText ?? "")}</textarea></div>
    <div class="row-actions"><button class="btn sm" data-act="cl-item-add" data-autosave-click>+ Hinzufügen</button></div>
    ${f.message ? `<p class="field-error">${esc(f.message)}</p>` : ""}
    ${
      auto
        ? `${autoSaveHtml("cl-save", { mode: d.id ? "edit" : "new", note: d.id ? "Änderungen werden automatisch gespeichert." : "Wird automatisch gespeichert, sobald ein Name eingetragen ist." })}<div class="row-actions"><button class="btn" data-go="todos">${d.id ? "Fertig" : "Abbrechen"}</button></div>`
        : `<div class="row-actions"><button class="btn primary" data-act="cl-save">Importieren</button><button class="btn" data-go="todos">Abbrechen</button></div>`
    }
  </section></main>`;
}

async function readChecklistFile(file) {
  const f = X.S.clEdit;
  f.error = null;
  try {
    const name = file.name.toLowerCase();
    const stem = D.fileStem(file.name);
    let draft;
    if (name.endsWith(".xlsx") || name.endsWith(".xlsm")) {
      const sheet = await D.readXlsx(new Uint8Array(await file.arrayBuffer()), D.browserInflateRaw);
      const list = D.rowsToChecklist(sheet.rows, stem || sheet.name);
      if (!list.items.length) throw new Error(list.notes[0] ?? "In der Datei wurden keine Punkte gefunden.");
      draft = importedDraft(list, "excel");
    } else if (name.endsWith(".xls")) {
      throw new Error("Das alte Excel-Format (.xls) wird nicht unterstützt. Bitte in Excel als .xlsx oder .csv speichern.");
    } else if (name.endsWith(".csv")) {
      const list = D.rowsToChecklist(D.parseCsv(await file.text()), stem);
      if (!list.items.length) throw new Error(list.notes[0] ?? "In der Datei wurden keine Punkte gefunden.");
      draft = importedDraft(list, "excel");
    } else if (name.endsWith(".txt") || name.endsWith(".md") || name.endsWith(".text")) {
      const list = D.parseChecklistText(await file.text(), stem);
      if (!list.items.length) throw new Error("In der Datei wurden keine Punkte gefunden.");
      draft = importedDraft(list, "notes");
    } else {
      throw new Error("Bitte eine Excel-Datei (.xlsx), eine CSV-Datei oder eine Text-Datei (.txt, .md) wählen.");
    }
    X.S.clEdit = { mode: "edit", draft, errors: {}, message: "", newText: "" };
  } catch (e) {
    f.error = e.message;
  }
  X.rerender();
}

/** Datei teilen oder als Link anbieten (wie beim Senden). */
async function offerFile(bytes, name, type) {
  const blob = new Blob([bytes], { type });
  const file = new File([blob], name, { type });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: name });
      return `„${name}“ weitergegeben.`;
    } catch (e) {
      if (e.name === "AbortError") return "Abgebrochen.";
    }
  }
  const url = URL.createObjectURL(blob);
  requestAnimationFrame(() => {
    const box = document.getElementById("cl-file-result");
    if (box) box.innerHTML = `<a class="btn blue block" href="${url}" download="${esc(name)}">${esc(name)}</a>`;
  });
  return "Die Datei ist bereit – zum Öffnen oder Sichern antippen:";
}

/** Dateiname wie am PC: Name ohne unerlaubte Zeichen. */
const safeName = (s) => String(s).replace(/[\\/:*?"<>|]+/g, "_").trim() || "Checkliste";

export const todoActions = {
  "todo-shift": (el) => {
    X.S.todoDate = D.trends.shiftDays(dateOf(), Number(el.dataset.arg));
    X.S.todoEdit = null;
    X.rerender();
  },
  "todo-when": (el) => {
    X.S.todoAdd = { ...(X.S.todoAdd ?? { text: "" }), when: el.dataset.arg, end: "" };
    X.rerender();
  },
  "todo-day": (el) => {
    X.S.todoDate = el.dataset.arg;
    X.S.todoEdit = null;
    X.rerender();
  },
  "todo-plan-toggle": async (el) => {
    const [key, on] = String(el.dataset.arg).split("|");
    const PT = D.plannedTodos;
    const db = buildDb();
    const next = PT.togglePlannedCheck(PT.parsePlannedChecks(db.settings?.get?.(PT.PLANNED_CHECKS_SETTING) ?? null), dateOf(), key, on === "1", today());
    X.S.pcsettings = PS.normSync(X.S.pcsettings);
    if (PS.setSetting(X.S.pcsettings, PT.PLANNED_CHECKS_SETTING, PT.serializePlannedChecks(next) ?? "{}", db.settings?.get?.(PT.PLANNED_CHECKS_SETTING) ?? null)) await X.store.set("pcsettings", X.S.pcsettings);
    X.rerender();
  },
  "todo-toggle": (el) => {
    const S = X.S;
    const t = T.allTodos(S.catalog, S.todos).find((x) => x.id === el.dataset.arg);
    if (t) change(() => T.updateTodo(S.catalog, S.todos, t.id, { done: !t.done }));
  },
  "todo-edit": (el) => {
    const S = X.S;
    const t = T.allTodos(S.catalog, S.todos).find((x) => x.id === el.dataset.arg);
    if (!t) return;
    S.todoEdit = { id: t.id, text: t.text };
    X.rerender();
    requestAnimationFrame(() => document.querySelector("[data-todo=edit]")?.focus());
  },
  "todo-edit-cancel": () => {
    X.S.todoEdit = null;
    X.rerender();
  },
  "todo-edit-save": () => {
    const S = X.S;
    const e = S.todoEdit;
    if (!e) return;
    change(() => {
      T.updateTodo(S.catalog, S.todos, e.id, { text: e.text });
      S.todoEdit = null;
    });
  },
  "todo-move": (el) => {
    const [id, step] = el.dataset.arg.split("|");
    change(() => T.moveTodo(X.S.catalog, X.S.todos, id, Number(step)));
  },
  "review-edit": (el) => {
    const S = X.S;
    const t = T.allTodos(S.catalog, S.todos).find((x) => x.id === el.dataset.arg);
    if (!t) return;
    S.todoEdit = { id: t.id, text: t.text, where: "review" };
    X.rerender();
    requestAnimationFrame(() => document.querySelector("[data-todo=edit]")?.focus());
  },
  "review-ack": async (el) => {
    const S = X.S;
    const { from } = D.weekReview.reviewWeek(dateOf());
    S.weekAck = { week: from, ids: [...weekAck(from), el.dataset.arg] };
    try {
      await X.store.set("weekReview", S.weekAck);
    } catch (e) {
      X.toast("Speichern auf dem Gerät fehlgeschlagen: " + e.message, true);
    }
    X.toast("Quittiert – bleibt offen.");
    X.rerender();
  },
  "todo-mv": (el) => {
    X.S.todoShift = { ids: [el.dataset.arg], month: null };
    X.S.todoUndo = null;
    X.S.todoEdit = null;
    X.rerender();
  },
  "todo-mv-pick": (el) => {
    const sh = X.S.todoShift;
    if (!sh) return;
    const id = el.dataset.arg;
    sh.ids = sh.ids.includes(id) ? sh.ids.filter((x) => x !== id) : [...sh.ids, id];
    X.rerender();
  },
  "todo-mv-cancel": () => {
    X.S.todoShift = null;
    X.rerender();
  },
  "todo-mv-month": (el) => {
    const sh = X.S.todoShift;
    if (!sh) return;
    const date = dateOf();
    const t = today();
    sh.month = D.shiftMonth(sh.month ?? (date < t ? t : date).slice(0, 7), Number(el.dataset.arg));
    X.rerender();
  },
  "todo-mv-to": (el) => {
    const S = X.S;
    const sh = S.todoShift;
    if (!sh?.ids.length) return;
    const target = el.dataset.arg;
    const from = dateOf();
    if (!D.todoShift.canShiftTo(target, today(), from)) return;
    const ids = sh.ids;
    change(() => {
      const r = T.moveTodosToDate(S.catalog, S.todos, ids, target, new Date());
      S.todoShift = null;
      const text = D.todoShift.shiftMessage(r.moved, r.merged, target);
      S.todoUndo = r.moved ? { ids, to: target, date: from, text } : null;
      return text;
    }, (text) => text);
  },
  "todo-mv-undo": () => {
    const S = X.S;
    const u = S.todoUndo;
    if (!u) return;
    change(() => {
      T.moveTodosToDate(S.catalog, S.todos, u.ids, u.date, new Date());
      S.todoUndo = null;
    }, "Verschieben rückgängig gemacht.");
  },
  "todo-delete": (el) => {
    if (!X.confirmTwice(el, "Löschen?")) return;
    change(() => T.deleteTodo(X.S.catalog, X.S.todos, el.dataset.arg), "To-do gelöscht.");
  },
  "todo-clear": (el) => {
    if (!X.confirmTwice(el, "Nochmal tippen: Erledigte entfernen")) return;
    change(() => T.clearDone(X.S.catalog, X.S.todos, dateOf(), new Date(), null), (n) => `${n} erledigte entfernt.`);
  },
  "tl-new": () => {
    X.S.tlForm = { id: null, name: "" };
    X.rerender();
    requestAnimationFrame(() => document.querySelector("[data-tl=name]")?.focus());
  },
  "tl-rename": () => {
    const cur = chosenList(T.todoLists(X.S.catalog, X.S.todos));
    if (!cur) return;
    X.S.tlForm = { id: cur.id, name: cur.name };
    X.rerender();
    requestAnimationFrame(() => document.querySelector("[data-tl=name]")?.focus());
  },
  "tl-name-cancel": () => {
    X.S.tlForm = null;
    X.rerender();
  },
  "tl-name-save": () => {
    const S = X.S;
    const f = S.tlForm;
    if (!f) return;
    change(
      () => {
        const id = T.saveList(S.catalog, S.todos, f.id, f.name, opts());
        chooseList(id);
        S.tlForm = null;
        return f.id;
      },
      (wasRename) => (wasRename ? "Liste umbenannt." : "Liste angelegt."),
    );
  },
  "tl-delete": (el) => {
    const S = X.S;
    const cur = chosenList(T.todoLists(S.catalog, S.todos));
    if (!cur || !X.confirmTwice(el, `Nochmal tippen: „${cur.name}“ samt Punkten löschen`)) return;
    change(() => {
      T.deleteList(S.catalog, S.todos, cur.id);
      chooseList(null);
      S.tlForm = null;
    }, `„${cur.name}“ gelöscht.`);
  },
  "tl-add": () => {
    const S = X.S;
    const cur = chosenList(T.todoLists(S.catalog, S.todos));
    if (!cur) return;
    change(() => {
      T.addTodo(S.catalog, S.todos, dateOf(), S.tlAdd ?? "", { ...opts(), listId: cur.id });
      S.tlAdd = "";
    });
  },
  "tl-clear": (el) => {
    const S = X.S;
    const cur = chosenList(T.todoLists(S.catalog, S.todos));
    if (!cur || !X.confirmTwice(el, "Nochmal tippen: Erledigte entfernen")) return;
    change(() => T.clearDone(S.catalog, S.todos, dateOf(), new Date(), cur.id), (n) => `${n} erledigte entfernt.`);
  },
  "sched-hol": () => {
    X.S.schedHol = !X.S.schedHol;
    X.rerender();
  },
  "sched-open": () => {
    X.S.schedOpen = !X.S.schedOpen;
    X.rerender();
  },
  "sched-mode": (el) => {
    X.S.schedMode = el.dataset.arg;
    X.rerender();
  },
  "sched-shift": (el) => {
    X.S.todoDate = SC().shiftPeriod(dateOf(), X.S.schedMode ?? "week", Number(el.dataset.arg));
    X.rerender();
  },
  "sched-add": (el) => {
    X.S.schedAdd = X.S.schedAdd?.date === el.dataset.arg ? null : { date: el.dataset.arg, text: "" };
    X.rerender();
    requestAnimationFrame(() => document.querySelector("[data-sched=add]")?.focus());
  },
  "sched-add-cancel": () => {
    X.S.schedAdd = null;
    X.rerender();
  },
  "sched-add-save": () => {
    const S = X.S;
    const a = S.schedAdd;
    if (!a) return;
    if (a.text.trim() === "") return X.toast("Bitte eine Aufgabe eingeben.", true);
    change(() => {
      T.addTodo(S.catalog, S.todos, a.date, a.text, opts());
      S.schedAdd = null;
    });
  },
  "sched-edit": (el) => {
    const t = T.allTodos(X.S.catalog, X.S.todos).find((x) => x.id === el.dataset.arg);
    if (!t) return;
    X.S.schedEdit = { id: t.id, text: t.text };
    X.rerender();
    requestAnimationFrame(() => document.querySelector("[data-sched=edit]")?.focus());
  },
  "sched-edit-cancel": () => {
    X.S.schedEdit = null;
    X.rerender();
  },
  "sched-edit-save": () => {
    const S = X.S;
    const e = S.schedEdit;
    if (!e) return;
    change(() => {
      T.updateTodo(S.catalog, S.todos, e.id, { text: e.text });
      S.schedEdit = null;
    });
  },
  "cl-select": (el) => {
    X.S.clSelected = el.dataset.arg;
    X.S.clMessage = null;
    X.rerender();
  },
  "cl-toggle": (el) => {
    const [id, done] = el.dataset.arg.split("|");
    change(() => CD.setItemDone(X.S.catalog, X.S.checklists, id, done === "1"));
  },
  "cl-new": () => {
    X.S.clMessage = null;
    X.S.clEdit = { mode: "edit", draft: { id: null, name: "", source: "own", items: [], notes: [], importing: false }, errors: {}, message: "", newText: "" };
    X.go("checklist-edit");
  },
  "cl-import": () => {
    X.S.clMessage = null;
    X.S.clEdit = { mode: "import", text: "", error: null };
    X.go("checklist-edit");
  },
  "cl-edit": (el) => {
    const c = CD.checklistsOf(X.S.catalog, X.S.checklists).find((x) => x.id === el.dataset.arg);
    if (!c) return;
    X.S.clEdit = { mode: "edit", draft: toDraft(c), errors: {}, message: "", newText: "" };
    X.go("checklist-edit");
  },
  "cl-from-text": () => {
    const f = X.S.clEdit;
    const list = D.parseChecklistText(f.text ?? "", "Importierte Checkliste");
    if (!list.items.length) {
      f.error = "Im Text wurden keine Punkte gefunden.";
      return X.rerender();
    }
    X.S.clEdit = { mode: "edit", draft: importedDraft(list, "notes"), errors: {}, message: "", newText: "" };
    X.rerender();
  },
  "cl-move": (el) => {
    const [key, step] = el.dataset.arg.split("|");
    const items = X.S.clEdit.draft.items;
    const i = items.findIndex((x) => x.key === key);
    const j = i + Number(step);
    if (i < 0 || j < 0 || j >= items.length) return;
    [items[i], items[j]] = [items[j], items[i]];
    X.rerender();
  },
  "cl-item-remove": (el) => {
    const d = X.S.clEdit.draft;
    d.items = d.items.filter((x) => x.key !== el.dataset.arg);
    X.rerender();
  },
  "cl-item-add": () => {
    const f = X.S.clEdit;
    const lines = String(f.newText ?? "")
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (!lines.length) return;
    f.draft.items.push(...lines.map((text) => ({ key: newKey(), id: null, text, done: false })));
    f.newText = "";
    X.rerender();
  },
  "cl-save": async () => {
    const S = X.S;
    const f = S.clEdit;
    const d = f.draft;
    f.message = "";
    f.errors = {};
    if (d.items.length > CD.MAX_ITEMS) {
      f.message = `Eine Checkliste darf höchstens ${CD.MAX_ITEMS} Punkte haben.`;
      return X.rerender();
    }
    try {
      const id = CD.saveChecklist(S.catalog, S.checklists, { id: d.id, name: d.name, source: d.source, items: d.items.map((i) => ({ id: i.id, text: i.text, done: i.done })) }, d.importing, opts());
      await persist();
      const saved = CD.checklistsOf(S.catalog, S.checklists).find((c) => c.id === id);
      S.clSelected = id;
      // Sofort speichern (1.131.0): Editor bleibt offen und bearbeitet die gespeicherte Checkliste
      if (S.autosaving && saved) {
        S.clEdit = { ...f, draft: toDraft(saved), errors: {}, message: "" };
        X.toast("Checkliste gespeichert.");
        return X.rerender();
      }
      S.clMessage = { tone: "ok", text: d.importing ? `Checkliste „${saved?.name ?? d.name}“ importiert.` : "Checkliste gespeichert." };
      S.clEdit = null;
      X.go("todos");
    } catch (e) {
      if (e.field === "name") f.errors = { name: e.message };
      else f.message = e.message;
      X.rerender();
    }
  },
  "cl-todos": (el) => {
    const S = X.S;
    const c = CD.checklistsOf(S.catalog, S.checklists).find((x) => x.id === el.dataset.arg);
    if (!c) return;
    const date = dateOf();
    change(() => {
      const n = T.addFromChecklist(S.catalog, S.todos, date, c.id, c.items, false, opts());
      S.clMessage = { tone: "ok", text: n === 0 ? `Alle Punkte stehen schon bei den To-dos am ${D.formatDate(date)}.` : `${n} ${n === 1 ? "Punkt" : "Punkte"} als To-dos für ${D.formatDate(date)} übernommen.` };
    });
  },
  "cl-reset": (el) => {
    change(() => {
      CD.resetChecklist(X.S.catalog, X.S.checklists, el.dataset.arg);
      X.S.clMessage = { tone: "ok", text: "Alle Haken entfernt." };
    });
  },
  "cl-delete": (el) => {
    const S = X.S;
    const c = CD.checklistsOf(S.catalog, S.checklists).find((x) => x.id === el.dataset.arg);
    if (!c || !X.confirmTwice(el, `Nochmal tippen: „${c.name}“ löschen`)) return;
    change(() => {
      CD.deleteChecklist(S.catalog, S.checklists, c.id);
      S.clSelected = null;
      S.clMessage = { tone: "ok", text: `„${c.name}“ gelöscht.` };
    });
  },
  "cl-export": async (el) => {
    const S = X.S;
    const [kind, id] = el.dataset.arg.split("|");
    const c = CD.checklistsOf(S.catalog, S.checklists).find((x) => x.id === id);
    if (!c) return;
    const items = c.items.map((i) => ({ text: i.text, done: i.done }));
    const subtitle = D.progressText(items);
    const bytes = kind === "pdf" ? D.checklistToPdf(c.name, items, subtitle) : D.checklistToXlsx(c.name, items);
    const name = `${safeName(c.name)}.${kind}`;
    const type = kind === "pdf" ? "application/pdf" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    const text = await offerFile(bytes, name, type);
    S.clMessage = { tone: "ok", text };
    X.rerender();
  },
  "todo-add": () => {
    const S = X.S;
    const date = dateOf();
    const add = S.todoAdd ?? { text: "", when: "day", end: "" };
    change(
      () => {
        if (add.when === "day") {
          T.addTodo(S.catalog, S.todos, date, add.text, opts());
          S.todoAdd = { ...add, text: "" };
          return null;
        }
        const end = add.end || D.defaultRepeatEnd(date, add.when);
        if (end < date) throw new Error("Das Enddatum muss am oder nach dem Startdatum liegen.");
        const dates = D.repeatDates(date, end, add.when);
        if (dates.length > D.MAX_DATES) throw new Error(`Das wären mehr als ${D.MAX_DATES} Tage. Bitte ein früheres Enddatum wählen.`);
        const r = T.addTodoDates(S.catalog, S.todos, dates, add.text, opts());
        S.todoAdd = { ...add, text: "" };
        return r;
      },
      (r) => (r ? `An ${r.added} ${r.added === 1 ? "Tag" : "Tagen"} eingetragen${r.skipped ? `, ${r.skipped} schon vorhanden` : ""}.` : null),
    );
  },
};

/** Eingaben (ohne neu zu zeichnen); true = behandelt. */
export function todoInput(el) {
  const S = X.S;
  const sc = el.dataset?.sched;
  if (sc === "edit" && S.schedEdit) {
    S.schedEdit.text = el.value;
    return true;
  }
  if (sc === "add" && S.schedAdd) {
    S.schedAdd.text = el.value;
    return true;
  }
  const cl = el.dataset?.cl;
  if (cl && S.clEdit) {
    const f = S.clEdit;
    if (cl === "text") f.text = el.value;
    else if (cl === "new") f.newText = el.value;
    else if (cl === "name" && f.draft) {
      f.draft.name = el.value;
      if (f.errors?.name) f.errors.name = "";
    } else if ((cl === "item" || cl === "done") && f.draft) {
      const it = f.draft.items.find((x) => x.key === el.dataset.key);
      if (it) {
        if (cl === "item") it.text = el.value;
        else it.done = el.checked;
      }
    } else return false;
    return true;
  }
  const tl = el.dataset?.tl;
  if (tl === "name" && S.tlForm) {
    S.tlForm.name = el.value;
    return true;
  }
  if (tl === "text") {
    S.tlAdd = el.value;
    return true;
  }
  const k = el.dataset?.todo;
  if (!k) return false;
  if (k === "edit" && S.todoEdit) S.todoEdit.text = el.value;
  else if (k === "text") S.todoAdd = { ...(S.todoAdd ?? { when: "day", end: "" }), text: el.value };
  else if (k === "end") S.todoAdd = { ...(S.todoAdd ?? { text: "", when: "day" }), end: el.value };
  else return false;
  return true;
}

/** Auswahlfelder; true = behandelt. */
export function todoChange(el) {
  const S = X.S;
  if (el.dataset?.sched === "status") {
    const kind = el.value || null;
    change(() => CD.setDayStatus(S.catalog, S.checklists, el.dataset.date, kind, opts()));
    return true;
  }
  if (el.dataset?.sched === "empty") {
    S.schedEmpty = el.checked;
    X.rerender();
    return true;
  }
  // Feiertage (1.257.0): Einstellung nur für dieses Handy
  if (["hol-at", "hol-de", "hol-state"].includes(el.dataset?.sched)) {
    const hs = holidaySettings();
    if (el.dataset.sched === "hol-at") hs.at = el.checked;
    else if (el.dataset.sched === "hol-de") hs.de = el.checked;
    else hs.state = el.value || null;
    S.prefs.holidays = hs;
    void X.store.set("prefs", S.prefs);
    X.rerender();
    return true;
  }
  if (el.dataset?.cl === "file" && S.clEdit) {
    const file = el.files?.[0];
    el.value = "";
    if (file) readChecklistFile(file);
    return true;
  }
  if (el.dataset?.sched || el.dataset?.cl) return todoInput(el);
  if (el.dataset?.tl === "pick") {
    chooseList(el.value);
    S.tlForm = null;
    X.rerender();
    return true;
  }
  if (el.dataset?.tl) return todoInput(el);
  const k = el.dataset?.todo;
  if (!k) return false;
  if (k === "date") {
    if (/^\d{4}-\d{2}-\d{2}$/.test(el.value)) S.todoDate = el.value;
    S.todoEdit = null;
    X.rerender();
    return true;
  }
  if (k === "when") {
    S.todoAdd = { ...(S.todoAdd ?? { text: "" }), when: el.value, end: "" };
    X.rerender();
    return true;
  }
  return todoInput(el);
}
