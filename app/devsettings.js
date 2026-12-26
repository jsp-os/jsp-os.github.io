// Jumyō Stark Prinzip Mobil – Einstellungen je Gerät und Erinnerungen (aus app.js, 1.74.0).
import * as C from "./core.js";
import { setHiddenSections } from "./nav.js";
import * as P from "./pcdb.js";
import * as SB from "./suppdb.js";
import { buildDb, today as todayIso } from "./diary.js";
import { weeklyReportNoticeHtml } from "./weeklyreports.js";
import * as SD from "./superdata.js";
import * as PS from "./pcsettings.js";
import * as DP from "./devprefs.js";
import * as D from "./pcdomain.js";
import * as store from "./store.js";
import { esc, S, saveSoon, toast, unsent, unsentBodyCount, unsentFood } from "./appbase.js";
import { renderNav, rerenderKeepScroll } from "./navshell.js";
import { missingAll } from "./extras.js";

// ------------------------------------------------------------------ Einstellungen je Gerät (1.48.0)

/** Design, Beschriftung der unteren Leiste und sichtbare Bereiche anwenden. */
export function applyPrefs() {
  const sysDark = window.matchMedia?.("(prefers-color-scheme: dark)")?.matches ?? false;
  document.documentElement.dataset.theme = DP.resolvedTheme(S.prefs.theme, sysDark);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", document.documentElement.dataset.theme === "dark" ? "#0b1622" : "#0b2a4a");
  document.body.classList.toggle("bar-icons", S.prefs.barLabels === "icons");
  // Animationen voll/reduziert/aus (Paket B, 1.377.5 wie PC 1.0.466)
  D.motion.applyMotionLevel(D.motion.parseMotionLevel(S.prefs.motion));
  syncSections();
  if (S.catalog) renderNav();
}

/** „Superhuman“ nur mit Secret Protocols (wie am PC). */
export function syncSections() {
  const secret = !S.catalog || String(PS.effective(S.catalog, S.pcsettings, "secret_protocols")) === "1";
  setHiddenSections(secret ? [] : ["superhuman"]);
}

window.matchMedia?.("(prefers-color-scheme: dark)")?.addEventListener?.("change", () => {
  if (S.prefs.theme === "system") applyPrefs();
});

/** Benachrichtigung zeigen (wenn erlaubt), sonst Hinweis in der App. */
export async function notify(title, body) {
  try {
    if (typeof Notification !== "undefined" && Notification.permission === "granted") {
      const reg = await navigator.serviceWorker?.getRegistration?.();
      if (reg?.showNotification) await reg.showNotification(title, { body, icon: "icons/icon-192.png", tag: title });
      else new Notification(title, { body, icon: "icons/icon-192.png" });
      return true;
    }
  } catch {
    // weiter mit dem Hinweis in der App
  }
  toast(`${title}: ${body}`);
  return false;
}

/** Fällige Erinnerungen (Settings → Erinnerungen) mit dem Stand der Daten. */
export function reminderState() {
  if (!S.catalog) return { due: [], fresh: [] };
  const db = buildDb();
  const t = todayIso();
  const secret = db.settings.get("secret_protocols") === "1";
  let hrt = [];
  if (secret && S.prefs.reminders.hrt.on) {
    try {
      hrt = SD.hrtEntriesOf(S.catalog, S.super);
    } catch {
      hrt = [];
    }
  }
  // Wasser (1.269.0): getrunken heute und Trinkziel
  let water = null;
  try {
    const goal = P.goalFor(db, t);
    water = { drunkMl: P.waterDay(db, t).totalMl, targetMl: goal?.waterL != null ? Math.round(goal.waterL * 1000) : null };
  } catch {
    water = null;
  }
  const status = DP.reminderStatus(db, t, P.WEIGHT_METRIC_ID, hrt, water);
  // Feiertag morgen (1.257.0, wie PC 1.0.321): Auswahl unter Checklisten → Wochenübersicht
  status.holidayTomorrow = holidayTomorrowText(t);
  return DP.remindersDue(S.prefs, t, C.localTime(new Date()), status, secret);
}

/** „Mariä Empfängnis (AT)“, wenn morgen ein Feiertag ist (Einstellung dieses Handys), sonst null. */
export function holidayTomorrowText(today) {
  const H = D.holidays;
  const h = H.holidayTomorrow(today, H.parseHolidaySettings(S.prefs?.holidays ? JSON.stringify(S.prefs.holidays) : null));
  return h ? H.holidayLabel(h) : null;
}

/** Stand unter den Erinnerungen in Settings (wie PC 1.0.322): nächste Hormongabe, nächster Feiertag. */
export function reminderStatusText(kind) {
  try {
    const t = todayIso();
    if (kind === "holiday" && S.prefs.reminders.holiday.on) {
      const H = D.holidays;
      const hs = H.parseHolidaySettings(S.prefs?.holidays ? JSON.stringify(S.prefs.holidays) : null);
      const h = H.holidaysBetween(D.addDaysIso(t, 1), D.addDaysIso(t, 366), hs)[0];
      return h ? `Nächster Feiertag: ${H.holidayLabel(h)} am ${D.formatDate(h.date)}` : null;
    }
    if (kind === "hrt" && S.prefs.reminders.hrt.on && S.catalog) {
      const from = D.addDaysIso(t, -180);
      const next = D.nextHrtDoses(SD.hrtEntriesOf(S.catalog, S.super).filter((e) => e.date >= from && e.date <= t));
      if (!next.length) return "Für einen Termin braucht es mindestens zwei Gaben eines Präparats in den letzten 180 Tagen.";
      return next.map((d) => `${d.hormone}: nächste Gabe am ${D.formatDate(d.next)} (Abstand ${d.intervalDays} ${d.intervalDays === 1 ? "Tag" : "Tage"})`).join(" · ");
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Stack-Erinnerungen (1.300.0, wie PC 1.0.360 domain/stackReminder.ts): Stacks mit „spätestens
 * einnehmen bis“, die heute ab dieser Uhrzeit noch nicht im Tagebuch stehen – einmal am Tag.
 */
export function stackRemindersDue() {
  if (!S.catalog) return [];
  const t = todayIso();
  const now = C.localTime(new Date());
  const shown = new Set((S.prefs?.remShown ?? []).filter((k) => k.endsWith(t)));
  const db = buildDb();
  const stacks = SB.stackModels(db, S.supp);
  // auch in einer Mahlzeit eingetragene Stacks zählen (1.387.0, wie PC 1.0.483)
  const taken = new Set(D.stacksTakenOn(P.intakesOn(db, t), stacks).keys());
  return stacks
    // nur an fälligen Tagen (Rhythmus, 1.302.0 wie PC 1.0.362)
    .filter((st) => !st.archived && /^\d\d:\d\d$/.test(st.remindBy ?? "") && now >= st.remindBy && !taken.has(st.id))
    .filter((st) => (D.stackReminder ? D.stackReminder.stackDueOn(st, t) : true))
    .map((st) => ({ key: `stack:${st.id}:${t}`, title: `Stack „${st.name}“`, body: `Noch nicht eingenommen – geplant spätestens bis ${st.remindBy} Uhr.` }))
    .filter((n) => !shown.has(n.key));
}

/**
 * Quick Fill (1.307.0, wie PC 1.0.370): fällige Werte gebündelt je Uhrzeit – nicht in der Ruhezeit,
 * nicht während „Später“, einmal am Tag je Uhrzeit. Liefert Meldungen mit allen Zeiten bis jetzt zum Merken.
 */
export function fillRemindersDue() {
  if (!S.catalog || !D.quickFillDay) return [];
  const Q = D.quickFill;
  const QD = D.quickFillDay;
  const t = todayIso();
  const now = C.localTime(new Date());
  const db = buildDb();
  const raw = db.settings.get(Q.QUICK_FILL_KEY) ?? null;
  const quiet = Q.parseQuiet(raw);
  const sleepRule = Q.parseSleepRule(raw);
  const gripRule = Q.parseGripRule(raw);
  const stored = Q.parseFillRules(raw);
  // Während der 21-Tage-Challenge die Sitzstunden um 21 Uhr (1.350.0, wie PC 1.0.412)
  const BC = D.btmChallenge;
  const running = BC.challengeRunning(D.protocols.parseProtocolState(PS.effective(S.catalog, S.pcsettings, D.protocols.PROTOCOLS_SETTING)).challenge, t);
  const timeOf = (id) => {
    if (running && id === BC.SITTING_HOURS_METRIC && !stored?.some((x) => x.metricId === id && x.rhythm !== "off")) return BC.SITTING_FILL_TIME;
    const r = stored ? stored.find((x) => x.metricId === id) : Q.defaultRule(id);
    return r?.time ?? Q.DEFAULT_FILL_TIME;
  };
  const shown = new Set((S.prefs?.remShown ?? []).filter((k) => k.startsWith("fill|") && k.endsWith(t)).map((k) => k.slice(0, -(t.length + 1))));
  const snooze = S.prefs?.fillSnooze?.d === t ? S.prefs.fillSnooze.u : null;
  if (snooze && now < snooze) return [];
  const m = missingAll(db);
  const items = [
    ...m.values.filter((v) => v.reason === "due").map((v) => ({ key: v.metricId, label: v.name, time: timeOf(v.metricId) })),
    ...(m.sleep.length ? [{ key: "sleep", label: "Schlaf", time: sleepRule.time ?? Q.DEFAULT_FILL_TIME }] : []),
    ...(m.grip ? [{ key: "grip", label: "Griffkraft", time: gripRule.time ?? Q.DEFAULT_FILL_TIME }] : []),
    ...m.day.map((d) => ({ key: d.key, label: d.label, time: d.time })),
  ];
  const marks = QD.fillSlotsUpTo(items, now, quiet).map((k) => `${k}:${t}`);
  return QD.fillNotices({ items, now, quiet, shown }).map((n) => ({
    key: `${n.key}:${t}`,
    title: n.title,
    body: n.body.replace("über „Werte nachtragen“", "über „Nachtragen“ in der Overview"),
    marks,
  }));
}

export async function checkReminders() {
  let fresh = [];
  try {
    fresh = reminderState().fresh;
  } catch {
    return;
  }
  try {
    fresh = [...fresh, ...stackRemindersDue()];
  } catch {
    // ohne Stack-Erinnerung weiter
  }
  try {
    fresh = [...fresh, ...fillRemindersDue()];
  } catch {
    // ohne Quick-Fill-Erinnerung weiter
  }
  if (!fresh.length) return;
  DP.markShown(S.prefs, fresh.flatMap((n) => [n.key, ...(n.marks ?? [])]), todayIso());
  saveSoon();
  for (const n of fresh) await notify(n.title, n.body);
  if (S.view === "home") rerenderKeepScroll();
}

export let reminderTimer = null;

export function startReminders() {
  if (reminderTimer) return;
  void checkReminders();
  reminderTimer = setInterval(() => void checkReminders(), 60_000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) void checkReminders();
  });
}

/** Overview: fällige Erinnerungen und Erinnerung ans Senden. */
export function remindersCardHtml() {
  let due = [];
  try {
    due = reminderState().due;
  } catch {
    due = [];
  }
  const open = unsent().length + unsentFood() + unsentBodyCount();
  const sendDays = DP.sendReminder(S.prefs, open, S.prefs.lastSentAt ?? null, S.catalog?.exportedAt ?? null);
  // Neuer Weekly Report vom PC (1.51.0)
  const wr = weeklyReportNoticeHtml();
  // Datensicherung (1.193.0): ohne PC ist die Sicherungsdatei der einzige Schutz der Daten
  if (!S.prefs.firstUseAt) {
    S.prefs.firstUseAt = new Date().toISOString();
    void store.set("prefs", S.prefs);
  }
  const bk = DP.backupReminder(S.prefs);
  // Feiertag morgen (1.257.0): den ganzen Tag als Hinweis, nicht erst ab der Uhrzeit der Erinnerung
  let hol = null;
  try {
    hol = holidayTomorrowText(todayIso());
  } catch {
    hol = null;
  }
  due = due.filter((n) => n.kind !== "holiday");
  if (!due.length && sendDays === null && !wr && !bk && !hol) return "";
  const label = { weigh: "Gewicht eintragen", supplements: "Supplements eintragen", hrt: "Zu Superhuman" };
  const holLine = hol ? `<li class="meal-item"><span><b>Morgen ist Feiertag</b><br><span class="muted small">${esc(hol)}</span></span><button class="btn sm" data-go="todos">Wochenübersicht</button></li>` : "";
  return `<section class="card hl ov-reminders"><h3>Erinnerungen</h3><ul class="list">${holLine}${wr}${due
    .map((n) => `<li class="meal-item"><span><b>${esc(n.title)}</b><br><span class="muted small">${esc(n.body)}</span></span><button class="btn sm" data-act="rem-go" data-arg="${esc(n.kind)}">${esc(label[n.kind] ?? "Öffnen")}</button></li>`)
    .join("")}${
    sendDays !== null
      ? `<li class="meal-item"><span><b>An den PC senden</b><br><span class="muted small">Seit ${sendDays === 1 ? "1 Tag" : `${sendDays} Tagen`} nichts gesendet – ${open === 1 ? "1 Eintrag ist" : `${open} Einträge sind`} offen.</span></span><button class="btn sm" data-go="send">Senden</button></li>`
      : ""
  }${
    bk
      ? `<li class="meal-item"><span><b>Daten sichern</b><br><span class="muted small">${bk.never ? "Noch keine Sicherung erstellt." : `Letzte Sicherung vor ${bk.days === 1 ? "1 Tag" : `${bk.days} Tagen`}.`} Die Daten liegen nur auf diesem Handy.</span></span><button class="btn sm" data-act="backup-create">Sichern</button></li>`
      : ""
  }</ul></section>`;
}
