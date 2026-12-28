// Jumyō Stark Prinzip Mobil – Mobility-Programme unter Training → Pläne (1.331.0, wie PC 1.0.393,
// MobilityProgramsCard.tsx): Vorlagen; „Übernehmen“ legt einen eigenen Plan „Mobility · …“ an,
// „Starten“ beginnt eine Einheit daraus, „Fortschritt“ zeigt Wochenbalken und Vorher-nachher der Tests.
import * as D from "./pcdomain.js";
import * as TR from "./trainingdata.js";
import { buildDb, today } from "./diary.js";
import { esc, persistTrain, setNotice, X } from "./training.js";

const MP = () => D.mobilityPrograms;
const NO_EXERCISES = "Keine Übung dieses Programms ist in der Übungsdatenbank. Bitte am PC unter Training → Datenbank die Mobilisationen ergänzen und neu exportieren.";

function allExercises() {
  const S = X.S;
  return [...S.catalog.exercises, ...(S.localExercises ?? [])];
}

function planOf(plans, p) {
  return plans.find((pl) => !pl.archived && pl.name === MP().programPlanName(p)) ?? null;
}

/** Bester Wert je Tag einer Messgröße (wie die Funktionstests). */
function bestSeries(db, metricId) {
  const byDate = new Map();
  for (const r of db.bodyByMetric?.get(metricId) ?? []) if (typeof r.value === "number") byDate.set(r.date, Math.max(byDate.get(r.date) ?? -Infinity, r.value));
  return [...byDate.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, value]) => ({ date, value }));
}

function progressHtml(p, plan) {
  const db = buildDb();
  const start = D.localDateOf(String(plan.createdAt ?? today()));
  const day = today();
  const dayIds = new Set(plan.days.map((d) => d.id));
  const done = db.workouts.filter((w) => (w.status ?? "done") === "done" && w.plan_day_id && dayIds.has(w.plan_day_id) && w.date >= start && w.date <= day).map((w) => w.date);
  const series = new Map(p.tests.flatMap((k) => [...MP().mobilityTest(k).metrics]).map((id) => [id, bestSeries(db, id)]));
  const bars = MP().weekBars(p, start, done, day);
  const ba = MP().beforeAfter(p, start, series);
  const finished = MP().programFinished(p, start, day);
  const weeks = `<h4 class="mob-progress__title">${esc(p.weeks ? `Wochen seit ${D.formatDate(start)}` : "Letzte Wochen")}${finished ? ' <span class="pill">abgeschlossen</span>' : ""}</h4>
    <ol class="mob-weeks" aria-label="Einheiten je Woche">${bars
      .map(
        (b) => `<li class="mob-week${b.current ? " is-current" : ""}${b.future ? " is-future" : ""}" title="${esc(`${b.done} von ${b.target}`)}">
        <span class="mob-week__bar" aria-hidden="true"><span style="height:${Math.min(100, (b.done / b.target) * 100)}%"></span></span>
        <span class="mob-week__label">W${b.week}</span><span class="mob-week__count">${b.done}/${b.target}</span></li>`,
      )
      .join("")}</ol>`;
  const rows = ba
    .map((r) => {
      const t = MP().testOfMetric(r.metricId)?.test ?? MP().mobilityTest("squatHold");
      const max = Math.max(t.target, r.before?.value ?? 0, r.after?.value ?? 0) || 1;
      const pct = (v) => `${Math.round(((v ?? 0) / max) * 100)}%`;
      const text = (v) => (v ? MP().testValueText(t, v.value) : "–");
      const better = r.before && r.after && t.key !== "wallArms" ? r.after.value - r.before.value : null;
      const delta = better ? ` <span class="mob-ba__delta ${better > 0 ? "is-better" : "is-worse"}">(${better > 0 ? "+" : "−"}${esc(MP().testValueText(t, Math.abs(better)))})</span>` : "";
      return `<li class="mob-ba__row"><span class="mob-ba__label">${esc(r.label)}</span>
        <span class="mob-ba__bars" aria-hidden="true"><span class="mob-ba__bar mob-ba__bar--before" style="width:${pct(r.before?.value)}"></span><span class="mob-ba__bar mob-ba__bar--after" style="width:${pct(r.after?.value)}"></span><span class="mob-ba__target" style="left:min(${pct(t.target)}, calc(100% - 2px))"></span></span>
        <span class="mob-ba__values small">${esc(text(r.before))} → ${esc(text(r.after))}${delta}</span></li>`;
    })
    .join("");
  return `<div class="mob-progress">${weeks}${
    rows
      ? `<h4 class="mob-progress__title">Vorher – nachher</h4><ul class="mob-ba">${rows}</ul>
    <p class="muted small">Vorher = letzter Test bis zum Start (sonst der erste in der ersten Woche), nachher = dein letzter Test danach. Eintragen unter Body &amp; Longevity → Erfassen.</p>`
      : ""
  }</div>`;
}

/** Karte „Mobility-Programme“ (Listenansicht der Pläne). */
export function mobilityProgramsHtml(plans) {
  const S = X.S;
  const open = S.mobProgramOpen ?? null;
  return `<section class="card card--training mob-programs">
    <h3>Mobility-Programme</h3>
    <p class="muted small card__note">Vorlagen aus dem Leopard-Buch. „Übernehmen“ legt einen eigenen Plan an – deine anderen Pläne bleiben unberührt. Nach jeder Mobilisation kurz nachtesten (besser, gleich, schlechter); die Tests trägst du unter Body &amp; Longevity → Erfassen ein.</p>
    <ul class="plain-list mob-programs__list">${MP()
      .MOBILITY_PROGRAMS.map((p) => {
        const plan = planOf(plans, p);
        const tests = p.tests.map((k) => MP().mobilityTest(k).label).join(", ");
        return `<li class="mob-programs__item">
          <div class="mob-programs__head"><strong>${esc(p.name)}</strong>${plan ? '<span class="pill">übernommen</span>' : ""}</div>
          <p class="muted small mob-programs__goal">${esc(p.goal)}</p>
          <p class="small mob-programs__meta">${esc(p.weeks ? `${p.weeks} Wochen · ${p.when}` : p.when)}</p>
          <p class="small mob-programs__meta">${p.items.length} Übungen${tests ? ` · Tests: ${esc(tests)}` : ""}</p>
          <div class="mob-programs__actions">${
            plan
              ? `<button type="button" class="btn sm" data-act="mob-progress" data-arg="${esc(p.id)}" aria-expanded="${open === p.id}">Fortschritt ${open === p.id ? "▾" : "▸"}</button>`
              : `<button type="button" class="btn sm" data-act="mob-adopt" data-arg="${esc(p.id)}">+ Übernehmen</button>`
          }<button type="button" class="btn primary sm" data-act="mob-start" data-arg="${esc(p.id)}" ${S.active ? "disabled" : ""}>▶ Starten</button></div>
          ${open === p.id && plan ? progressHtml(p, plan) : ""}
        </li>`;
      })
      .join("")}</ul>
  </section>`;
}

async function adopt(id) {
  const S = X.S;
  const p = MP().MOBILITY_PROGRAMS.find((x) => x.id === id);
  if (!p) return null;
  const all = allExercises();
  const byName = new Map(all.filter((e) => !e.archived).map((e) => [e.name, e.id]));
  const input = MP().programPlanInput(p, byName, () => ({ settings: {} }));
  if (!input.days[0]?.exercises.length) throw new Error(NO_EXERCISES);
  // Übungen, die nur am Handy angelegt wurden, gehen mit dem Plan an den PC
  for (const ex of input.days[0]?.exercises ?? []) {
    const local = (S.localExercises ?? []).find((e) => e.id === ex.exerciseId);
    if (local) TR.addExerciseRow(S.catalogRaw, S.train, local);
  }
  const planId = TR.savePlan(S.catalogRaw, S.train, input, { uuid: X.uuid, now: new Date(), exercises: all });
  await persistTrain();
  const missing = p.items.length - (input.days[0]?.exercises.length ?? 0);
  setNotice("success", `Plan „${MP().programPlanName(p)}“ angelegt${missing ? ` (${missing} Übung${missing === 1 ? "" : "en"} nicht in der Übungsdatenbank)` : ""}.`);
  return TR.plansOf(S.catalogRaw, S.train, S.catalog.exercises).find((x) => x.id === planId) ?? null;
}

export const mobilityProgramActions = {
  "mob-adopt": async (el) => {
    try {
      await adopt(el.dataset.arg);
    } catch (e) {
      setNotice("error", e?.message ?? String(e));
      X.toast(e?.message ?? String(e), true);
    }
    X.rerender();
  },
  "mob-progress": (el) => {
    X.S.mobProgramOpen = X.S.mobProgramOpen === el.dataset.arg ? null : el.dataset.arg;
    X.rerender();
  },
  "mob-start": async (el) => {
    const S = X.S;
    const p = MP().MOBILITY_PROGRAMS.find((x) => x.id === el.dataset.arg);
    if (!p || S.active) return;
    try {
      const plan = planOf(TR.plansOf(S.catalogRaw, S.train, S.catalog.exercises), p) ?? (await adopt(p.id));
      const day = plan?.days[0];
      if (day?.exercises.length) return X.startPlanDay(day.id);
      setNotice("error", NO_EXERCISES);
      X.toast(NO_EXERCISES, true); // die Meldung oben ist beim Antippen weiter unten nicht zu sehen
    } catch (e) {
      setNotice("error", e?.message ?? String(e));
      X.toast(e?.message ?? String(e), true);
    }
    X.rerender();
  },
};
