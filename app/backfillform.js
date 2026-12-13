// Jumyō Stark Prinzip Mobil – „Nachtragen“ wie am PC (1.287.0, Wunsch 11.12.2026 15:50).
//
// Vorher sprang „Nachtragen“ sofort in ein freies Training (Übungsauswahl), als wäre es ein Live-Training.
// Jetzt kommt zuerst wie am PC (WorkoutEditor beim Nachtragen) die Frage, was an dem Tag war:
// Trainingstag aus einem Plan, freies Training, Restday oder Krankheit – dazu Datum, Beginn, Dauer und
// Anstrengung. Restday/Krankheit werden direkt eingetragen; bei einem Training entsteht eine nachgetragene
// Einheit (kein laufendes Training) mit den Übungen des Trainingstags bzw. leer zum Hinzufügen.

import { esc, fmtDate, go, header, S } from "./appbase.js";
import { today as todayIso } from "./diary.js";
import { backfillWeeks } from "./training.js";

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Trainingstage aller nicht archivierten Pläne */
export function backfillPlanDays() {
  return (S.catalog?.plans ?? [])
    .filter((p) => !p.row?.archived)
    .flatMap((p) => (p.days ?? []).map((d) => ({ id: d.row.id, label: `${p.row.name} – ${d.row.name}`, name: d.row.name })));
}

/**
 * Formular öffnen (statt direkt ein freies Training anzulegen). `dayId` wählt einen Trainingstag vor
 * („Training nachtragen“ in der Startkarte, 1.295.0).
 */
export function openBackfill(date, dayId = "") {
  if (S.active) return go("workout");
  const days = backfillPlanDays();
  S.backfillForm = {
    date: DATE_RE.test(date ?? "") ? date : todayIso(),
    kind: days.length ? "plan" : "free",
    dayId: days.some((d) => d.id === dayId) ? dayId : "",
    startTime: "",
    durationMin: "",
    rpe: null,
    error: null,
    // Kalender (1.288.0): 0 = die letzten vier Wochen bis heute, -1 = vier Wochen davor …
    page: 0,
  };
  go("backfill");
}

/** Prüfung wie am PC: Datum nicht in der Zukunft, Uhrzeit HH:MM, Dauer 1–1440 min, Anstrengung 1–10 */
export function checkBackfill(f, today = todayIso()) {
  const errors = [];
  if (!DATE_RE.test(f.date ?? "")) errors.push("Bitte ein Datum wählen.");
  else if (f.date > today) errors.push("Nachtragen geht nur für heute oder frühere Tage.");
  const training = f.kind === "plan" || f.kind === "free";
  if (f.kind === "plan" && !f.dayId) errors.push("Bitte einen Trainingstag aus dem Plan wählen.");
  if (training && f.startTime && !TIME_RE.test(f.startTime)) errors.push("Beginn: bitte eine Uhrzeit wie 18:30.");
  if (training && String(f.durationMin ?? "").trim() !== "") {
    const n = Number(String(f.durationMin).replace(",", "."));
    if (!Number.isInteger(n) || n < 1 || n > 1440) errors.push("Dauer: bitte 1 bis 1440 Minuten.");
  }
  if (training && f.rpe !== null && !(f.rpe >= 1 && f.rpe <= 10)) errors.push("Anstrengung: 1 bis 10.");
  return errors;
}

/** Eingaben ins Formular übernehmen (`data-bf`); true = erledigt */
export function backfillInput(el) {
  const f = S.backfillForm;
  const key = el?.dataset?.bf;
  if (!f || !key) return false;
  f[key] = el.value;
  f.error = null;
  return true;
}

const KINDS = [
  ["plan", "Trainingstag aus Plan"],
  ["free", "Freies Training"],
  ["rest", "Restday"],
  ["sick", "Krankheit"],
];

export function viewBackfill() {
  const f = S.backfillForm;
  if (!f) {
    S.view = "training";
    return "";
  }
  const days = backfillPlanDays();
  const training = f.kind === "plan" || f.kind === "free";
  const kinds = KINDS.filter(([k]) => k !== "plan" || days.length);
  return `${header("Nachtragen", { back: "training", sub: f.date ? fmtDate(f.date) : "" })}<main class="wrap">
    <section class="card bf">
      <h3>Was war an diesem Tag?</h3>
      <div class="bf-kinds" role="radiogroup" aria-label="Art des Eintrags">${kinds
        .map(([k, label]) => `<button type="button" role="radio" aria-checked="${f.kind === k}" class="bf-kind${f.kind === k ? " is-on" : ""}" data-act="bf-kind" data-arg="${k}">${esc(label)}</button>`)
        .join("")}</div>
      ${calendarHtml(f)}
      ${
        f.kind === "plan"
          ? `<div class="field"><label for="bf-day">Trainingstag</label><select id="bf-day" data-bf="dayId"><option value="">Bitte wählen …</option>${days
              .map((d) => `<option value="${esc(d.id)}"${d.id === f.dayId ? " selected" : ""}>${esc(d.label)}</option>`)
              .join("")}</select><p class="muted small">Übernimmt Titel, Übungen und Richtwerte des Trainingstags – die Werte passt du danach an.</p></div>`
          : ""
      }
      ${
        training
          ? `<div class="bf-row">
              <div class="field"><label for="bf-start">Beginn (optional)</label><input id="bf-start" type="time" value="${esc(f.startTime)}" data-bf="startTime"></div>
              <div class="field"><label for="bf-dur">Dauer in Minuten (optional)</label><input id="bf-dur" type="text" inputmode="numeric" value="${esc(f.durationMin)}" data-bf="durationMin"></div>
            </div>
            <h4 class="bf-sub">Anstrengung gesamt (optional, 1–10)</h4>
            <div class="rpe-row">${Array.from({ length: 10 }, (_, i) => i + 1)
              .map((n) => `<button type="button" data-act="bf-rpe" data-arg="${n}" class="${f.rpe === n ? "on" : ""}" aria-pressed="${f.rpe === n}">${n}</button>`)
              .join("")}</div>
            <p class="muted small">1 = sehr leicht, 10 = maximal. Kein laufendes Training: Sätze trägst du danach ein, gespeichert wird mit „Weiter zum Speichern“.</p>`
          : `<p class="muted small">${f.kind === "rest" ? "Kein Training – Regeneration." : "Kein Training wegen Krankheit."} Wird direkt für den gewählten Tag eingetragen.</p>`
      }
      ${f.error ? `<div class="errors">${f.error.map((e) => `<p>${esc(e)}</p>`).join("")}</div>` : ""}
    </section>
    <button class="btn block" data-act="bf-cancel">Abbrechen</button>
  </main>
  <div class="bottom"><div class="inner"><button class="btn primary" data-act="bf-go">${training ? (f.kind === "plan" ? "Weiter zu den Übungen" : "Weiter – Übungen hinzufügen") : f.kind === "rest" ? "Restday eintragen" : "Krankheit eintragen"}</button></div></div>`;
}

const WD = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
const KIND_TEXT = { strength: "Kraft", cardio: "Cardio", mobility: "Mobilität", mixed: "Kraft + Cardio" };

/**
 * Kalender statt Datumsfeld (1.288.0, Wunsch 11.12.2026 16:18): vier Wochen mit Einheiten (Farbpunkt je
 * Einheit), Restdays und Krankheit; Tag antippen wählt das Datum. Zukünftige Tage sind gesperrt.
 */
function calendarHtml(f) {
  const t = todayIso();
  let weeks = [];
  try {
    weeks = backfillWeeks(4, (f.page ?? 0) * 4);
  } catch {
    weeks = [];
  }
  if (!weeks.length)
    return `<div class="field"><label for="bf-date">Datum</label><input id="bf-date" type="date" value="${esc(f.date)}" max="${esc(t)}" data-bf="date"></div>`;
  const days = weeks.flatMap((w) => w.days);
  const first = days[0].date;
  const lastDay = days[days.length - 1].date;
  const cell = (d) => {
    const main = d.entries.find((e) => e.source !== "recovery") ?? null;
    const tone = main ? main.kind : d.entries.length ? "mobility" : (d.status ?? "empty");
    const dots = [
      ...d.entries.map((e) => `<i class="wk-dot wk-dot--${e.source === "recovery" ? "mobility" : e.kind}"></i>`),
      ...(d.status && d.entries.length ? [`<i class="wk-dot wk-dot--${d.status}"></i>`] : []),
    ].join("");
    const future = d.date > t;
    const on = d.date === f.date;
    const label = `${d.weekday} ${fmtDate(d.date)}: ${d.entries.length ? `${d.entries.length} ${d.entries.length === 1 ? "Einheit" : "Einheiten"}` : "kein Training"}${d.status === "rest" ? ", Restday" : d.status === "sick" ? ", Krankheit" : ""}`;
    return `<button type="button" class="wk-day bf-cal__day wk-day--${tone}${d.date === t ? " is-today" : ""}${on ? " is-selected" : ""}" data-act="bf-day" data-arg="${d.date}" aria-pressed="${on}" aria-label="${esc(label)}"${future ? " disabled" : ""}><b>${d.day}</b><span class="wk-day__dots" aria-hidden="true">${dots}</span></button>`;
  };
  const sel = days.find((d) => d.date === f.date) ?? null;
  const info = sel
    ? [
        ...sel.entries.map((e) => `${e.title}${e.source === "recovery" ? " (Recovery)" : ` · ${KIND_TEXT[e.kind] ?? e.label ?? ""}`}${e.minutes ? ` · ${e.minutes} min` : ""}`),
        ...(sel.status === "rest" ? ["Restday"] : sel.status === "sick" ? ["Krankheit"] : []),
      ]
    : [];
  return `<div class="bf-cal" role="group" aria-label="Tag wählen">
      <div class="bf-cal__nav"><button type="button" class="btn sm" data-act="bf-page" data-arg="-1" aria-label="Vier Wochen früher">‹</button>
        <span class="small"><b>${esc(fmtDate(first))} – ${esc(fmtDate(lastDay))}</b></span>
        <button type="button" class="btn sm" data-act="bf-page" data-arg="1" aria-label="Vier Wochen später" ${(f.page ?? 0) >= 0 ? "disabled" : ""}>›</button></div>
      <div class="bf-cal__grid">${WD.map((w) => `<span class="bf-cal__wd">${w}</span>`).join("")}${days.map(cell).join("")}</div>
      <p class="small bf-cal__sel"><b>${esc(f.date ? fmtDate(f.date) : "Kein Tag gewählt")}</b>${f.date ? ` – ${info.length ? esc(info.join(" · ")) : "noch nichts eingetragen"}` : ""}</p>
      <p class="muted small bf-cal__legend"><span><i class="wk-dot wk-dot--strength"></i> Kraft</span><span><i class="wk-dot wk-dot--cardio"></i> Cardio</span><span><i class="wk-dot wk-dot--mobility"></i> Mobilität</span><span><i class="wk-dot wk-dot--rest"></i> Restday</span><span><i class="wk-dot wk-dot--sick"></i> Krankheit</span></p>
    </div>`;
}
