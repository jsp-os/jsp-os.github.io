// Jumyō Stark Prinzip Mobil – Nutrition → Auswerten → Wasserhaushalt (1.332.0, wie PC 1.0.394,
// WaterReviewTab.tsx): Kennzahlen, Tagesmengen, Trinkrhythmus ab dem Tagesbeginn mit dem Fenster vor
// dem Schlafen, Körperwasser, Natrium und weitere Einflüsse, Monatskalender. Rechenregeln aus
// `pcdomain.js` → `hydration` (gleich wie am PC).
import * as D from "./pcdomain.js";
import * as P from "./pcdb.js";
import * as C from "./core.js";
import { blsEntries, buildDb, dayIntakeValues, nutritionTabs, today, X } from "./diary.js";

const H = () => D.hydration;
const esc = (v) => X.esc(v);
const fmt = (v, d = 0) => D.formatNumber(v, d);
const pct = (v) => (v === null || v === undefined ? "–" : `${fmt(v * 100, 0)} %`);
/** Mit Vorzeichen; auf null Gerundetes bekommt „±“ (nicht „−0,0“) */
const signed = (v, d) => {
  const r = Math.round(v * 10 ** d) / 10 ** d;
  return `${r > 0 ? "+" : r < 0 ? "−" : "±"}${fmt(Math.abs(r), d)}`;
};
const WEEKDAY = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
const weekday = (iso) => WEEKDAY[new Date(`${iso}T00:00:00Z`).getUTCDay()];
const short = (iso) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.`;

function dayStartText() {
  const m = C.dayStartMinutes();
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

/** Tage, Nächte und Messwerte wie `waterReviewLoader.ts` am PC. */
export function hydrationData(db, from, to, prefs = {}) {
  const Hy = H();
  const dayStart = dayStartText();
  const foodInGoal = prefs.waterFoodInGoal === true;
  const days = [];
  for (let date = from; date <= to; date = P.addDays(date, 1)) {
    const w = P.waterDay(db, date);
    const meals = P.mealDay(db, date).meals;
    const items = meals.flatMap((m) => m.items).filter((i) => i.amount > 0);
    const fast = P.fastDay(db, date);
    const mealWater = meals.reduce((s, m) => s + (m.values?.water ?? 0), 0);
    const { foods, bls } = blsEntries(db, items);
    const fw = D.foodWater(items, foods, bls, mealWater + (fast?.values?.water ?? 0), D.addonItemIds(w));
    const values = dayIntakeValues(db, date);
    let sodium = values?.sodium ?? 0;
    for (const i of items) {
      const f = foods.get(i.foodId);
      const code = f ? D.blsMicro.blsCodeOf(f) : null;
      if (!(code && bls.has(code))) sodium += (i.saltG ?? 0) * Hy.SODIUM_PER_SALT_G;
    }
    const sips = [];
    const push = (time, ml, kind) => {
      const min = Hy.relMin(time, dayStart);
      if (min !== null && ml > 0) sips.push({ min, ml, kind });
    };
    for (const g of w.glasses) push(g.time, g.amountMl, "water");
    for (const c of w.drinks) push(c.time, c.amountMl, "drink");
    for (const f of w.foodDrinks ?? []) push(f.time, f.amountMl, "food");
    const goal = P.goalFor(db, date);
    const trainingMin = P.workoutsBetween(db, date, date)
      .filter((x) => (x.status ?? "done") === "done")
      .reduce((s, x) => s + (Number(x.duration_min) || 0), 0);
    const wd = (db.pc?.wearable_day ?? []).find((x) => x.date === date);
    days.push({
      date,
      waterMl: w.glasses.reduce((s, g) => s + g.amountMl, 0),
      caffeineMl: w.drinks.reduce((s, c) => s + c.amountMl, 0),
      foodDrinkMl: (w.foodDrinks ?? []).reduce((s, c) => s + c.amountMl, 0),
      foodWaterMl: Math.round(fw.ml),
      foodInGoal,
      goalMl: goal?.waterL ? Math.round(goal.waterL * 1000) : null,
      sips,
      sodiumMg: values ? Math.round(sodium) : null,
      potassiumMg: values ? Math.round(values.potassium ?? 0) : null,
      alcoholMl: (db.alcohol ?? []).filter((a) => a.date === date).reduce((s, a) => s + (Number(a.ml) || 0), 0),
      trainingMin,
      activeKcal: wd?.active_calories ?? null,
      // Zusätze zum Wasser (1.362.0, wie PC 1.0.436)
      addons: D.waterAddon.addonRows(meals, w.glasses).map((r) => ({ name: r.name, kcal: r.kcal, sugarG: r.sugarG })),
    });
  }
  const nightsFrom = P.addDays(from, -Hy.BED_NIGHTS);
  const nightsTo = P.addDays(to, 1);
  const nights = (db.sleep ?? [])
    .filter((s) => s.date >= nightsFrom && s.date <= nightsTo)
    .map((s) => ({ date: s.date, bedTime: s.bed_time, awakenings: s.awakenings ?? null }));
  const series = (id) =>
    (db.bodyByMetric?.get(id) ?? [])
      .filter((r) => typeof r.value === "number" && r.date >= from && r.date <= nightsTo)
      .map((r) => ({ date: r.date, value: r.value }));
  return {
    days,
    nights,
    icw: series(Hy.ICW_METRIC_ID),
    ecw: series(Hy.ECW_METRIC_ID),
    weight: series(P.WEIGHT_METRIC_ID),
    dayStart,
    sleepGoalMin: P.goalFor(db, to)?.sleepMin ?? null,
    hours: Hy.parseWindowHours(prefs.hydraHours),
  };
}

// ------------------------------------------------------------------ Diagramme (feste Breite 340)

const W = 340;

function dayBarsSvg(days) {
  const Hgt = 130;
  const top = 6;
  const bottom = 16;
  const goal = Math.max(0, ...days.map((d) => d.goalMl ?? 0));
  const max = Math.max(1000, goal, ...days.map((d) => H().drunkMl(d) + d.foodWaterMl)) * 1.08;
  const y = (ml) => top + (Hgt - top - bottom) * (1 - ml / max);
  const slot = W / days.length;
  const bw = Math.min(14, slot * 0.7);
  const every = days.length > 30 ? 30 : days.length > 7 ? 10 : 1;
  const bars = days
    .map((d, i) => {
      const x = i * slot + (slot - bw) / 2;
      let acc = 0;
      const parts = [
        [d.waterMl, "water"],
        [d.caffeineMl + d.foodDrinkMl, "drink"],
        [d.foodWaterMl, "food"],
      ]
        .map(([ml, cls]) => {
          if (ml <= 0) return "";
          const y1 = y(acc + ml);
          const h = Math.max(0, y(acc) - y1 - 1);
          acc += ml;
          return `<rect class="hydra-bar hydra-bar--${cls}" x="${x.toFixed(1)}" y="${y1.toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="1.5"/>`;
        })
        .join("");
      const last = i === days.length - 1;
      const label =
        (days.length - 1 - i) % every === 0
          ? `<text class="hydra-axis" x="${last ? W : (x + bw / 2).toFixed(1)}" y="${Hgt - 3}" text-anchor="${last ? "end" : "middle"}">${short(d.date)}</text>`
          : "";
      return `<g><title>${esc(`${D.formatDate(d.date)}: ${H().litersText(H().drunkMl(d))} getrunken, ${H().litersText(d.foodWaterMl)} aus Lebensmitteln`)}</title>${parts}${label}</g>`;
    })
    .join("");
  const goalLine = goal > 0 ? `<line class="hydra-goal" x1="0" x2="${W}" y1="${y(goal).toFixed(1)}" y2="${y(goal).toFixed(1)}"/>` : "";
  return `<svg class="hydra-chart" viewBox="0 0 ${W} ${Hgt}" role="img" aria-label="Tagesmengen">${bars}${goalLine}</svg>`;
}

function rhythmSvg(data) {
  const Hy = H();
  const rows = Hy.rhythmRows(data.days, data.nights, data.dayStart, data.sleepGoalMin, data.hours);
  const ticks = Hy.rhythmTicks(data.dayStart);
  const left = 40;
  const rowH = rows.length > 10 ? 13 : 20;
  const head = 13;
  const Hgt = head + rows.length * rowH + 4;
  const x = (min) => left + ((W - left - 4) * min) / 1440;
  const maxMl = Math.max(250, ...rows.flatMap((r) => r.sips.map((s) => s.ml)));
  const grid = ticks
    .map(
      (t, ti) =>
        `<line class="hydra-gridline" x1="${x(t.min).toFixed(1)}" x2="${x(t.min).toFixed(1)}" y1="${head - 2}" y2="${Hgt}"/><text class="hydra-axis" x="${x(t.min).toFixed(1)}" y="9" text-anchor="${ti === ticks.length - 1 ? "end" : "middle"}">${esc(t.label)}</text>`,
    )
    .join("");
  const body = rows
    .map((r, j) => {
      const base = head + j * rowH + rowH - 3;
      const tip = `${weekday(r.date)} ${D.formatDate(r.date)} · vor dem Schlafen ab ${Hy.clockOf(r.windowFrom, data.dayStart)}${r.gap ? ` · längste Pause ${Hy.clockOf(r.gap.from, data.dayStart)}–${Hy.clockOf(r.gap.to, data.dayStart)}` : ""}`;
      const win = `<rect class="hydra-window" x="${x(r.windowFrom).toFixed(1)}" y="${head + j * rowH + 1}" width="${Math.max(0, x(r.windowTo) - x(r.windowFrom)).toFixed(1)}" height="${rowH - 2}"/>`;
      const gap = r.gap ? `<line class="hydra-gap" x1="${x(r.gap.from).toFixed(1)}" x2="${x(r.gap.to).toFixed(1)}" y1="${base - 1}" y2="${base - 1}"/>` : "";
      const sips = r.sips
        .map((s) => {
          const h = Math.max(3, ((rowH - 4) * s.ml) / maxMl);
          return `<rect class="hydra-sip hydra-sip--${s.kind}" x="${(x(s.min) - 1.5).toFixed(1)}" y="${(base - h).toFixed(1)}" width="3" height="${h.toFixed(1)}" rx="1"/>`;
        })
        .join("");
      const label = rows.length > 10 ? short(r.date).slice(0, 5) : weekday(r.date);
      return `<g><title>${esc(tip)}</title>${win}<text class="hydra-axis hydra-axis--day" x="0" y="${base}">${esc(label)}</text>${gap}${sips}</g>`;
    })
    .join("");
  return `<svg class="hydra-chart" viewBox="0 0 ${W} ${Hgt}" role="img" aria-label="Trinkrhythmus je Tag">${grid}${body}</svg>`;
}

function miniLinesSvg(series) {
  const all = series.flatMap((s) => s.values);
  if (all.length < 2) return `<p class="muted small">Noch zu wenige Messungen für einen Verlauf.</p>`;
  const w = 300;
  const h = 60;
  const dates = [...new Set(all.map((v) => v.date))].sort();
  const lo = Math.min(...all.map((v) => v.value));
  const hi = Math.max(...all.map((v) => v.value));
  const span = hi - lo || 1;
  const x = (d) => 4 + ((w - 8) * dates.indexOf(d)) / Math.max(1, dates.length - 1);
  const y = (v) => 5 + (h - 10) * (1 - (v - lo) / span);
  return `<svg class="hydra-chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="Verlauf ICW und ECW">${series
    .map(
      (s) =>
        `<polyline class="hydra-mini hydra-mini--${s.cls}" points="${[...s.values]
          .sort((a, b) => a.date.localeCompare(b.date))
          .map((v) => `${x(v.date).toFixed(1)},${y(v.value).toFixed(1)}`)
          .join(" ")}"/>`,
    )
    .join("")}</svg>`;
}

function sodiumSvg(days) {
  const Hy = H();
  const list = days.filter((d) => d.sodiumMg !== null && d.sodiumMg > 0).slice(-14);
  if (!list.length) return `<p class="muted small">Noch keine Mahlzeiten mit Natrium.</p>`;
  const w = 300;
  const h = 60;
  const max = Math.max(Hy.SODIUM_LIMIT_MG * 1.3, ...list.map((d) => d.sodiumMg));
  const slot = w / 14;
  const y = (mg) => 4 + (h - 8) * (1 - mg / max);
  return `<svg class="hydra-chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="Natrium je Tag">${list
    .map(
      (d, i) =>
        `<rect class="hydra-na${d.sodiumMg > Hy.SODIUM_LIMIT_MG ? " hydra-na--high" : ""}" x="${(i * slot + 2).toFixed(1)}" y="${y(d.sodiumMg).toFixed(1)}" width="${(slot - 4).toFixed(1)}" height="${(h - 4 - y(d.sodiumMg)).toFixed(1)}" rx="1.5"><title>${esc(`${D.formatDate(d.date)}: ${fmt(d.sodiumMg / 1000, 1)} g Natrium`)}</title></rect>`,
    )
    .join("")}<line class="hydra-goal" x1="0" x2="${w}" y1="${y(Hy.SODIUM_LIMIT_MG).toFixed(1)}" y2="${y(Hy.SODIUM_LIMIT_MG).toFixed(1)}"/></svg>`;
}

// ------------------------------------------------------------------ Ansicht

const info = (text) => `<details class="hydra-info"><summary aria-label="Erklärung">i</summary><p class="small">${esc(text)}</p></details>`;
const card = (title, body, { meta = "", infoText = "", cls = "" } = {}) =>
  `<section class="card card--nutrition hydra-card ${cls}"><div class="hydra-head"><h3>${esc(title)}</h3>${meta ? `<span class="muted small hydra-meta">${esc(meta)}</span>` : ""}</div>${infoText ? info(infoText) : ""}${body}</section>`;

export function viewWaterReview() {
  const S = X.S;
  if (!S.catalog?.pc) return `${X.header("Nutrition")}<main class="wrap">${nutritionTabs("water-review")}<section class="card"><p class="muted">Für den Wasserhaushalt bitte einmal eine neue Exportdatei vom PC laden.</p></section></main>`;
  const Hy = H();
  const range = S.hydraRange ?? 30;
  const end = today();
  const from = P.addDays(end, -(range - 1));
  const db = buildDb();
  const data = hydrationData(db, from, end, S.prefs ?? {});
  const { days, nights, dayStart, sleepGoalMin, hours } = data;
  const k = Hy.hydrationKpis(days, nights, dayStart, sleepGoalMin, hours);
  const inf = Hy.influences(days, nights, dayStart, sleepGoalMin, hours);
  const ad = Hy.addonStats(days);
  const bw = Hy.bodyWater(data.icw, data.ecw, data.weight);
  const byDate = new Map(days.map((d) => [d.date, d]));
  const cal = Hy.monthCalendar(end, byDate);
  const ecwSalt = Hy.nextDayEffect(days, Hy.highSodium, data.ecw);
  const wSalt = Hy.nextDayEffect(days, Hy.highSodium, data.weight);
  const kpi = (label, value) => `<div class="hydra-kpi"><span class="hydra-kpi__label">${esc(label)}</span><strong class="hydra-kpi__value">${esc(value)}</strong></div>`;
  const line = (text, muted = false) => `<p class="hydra-line${muted ? " muted" : ""}">${esc(text)}</p>`;
  const controls = `<div class="hydra-controls">
      <select data-hydra="range" aria-label="Zeitraum">${Hy.RANGE_DAYS.map((d) => `<option value="${d}" ${d === range ? "selected" : ""}>${d} Tage</option>`).join("")}</select>
      <select data-hydra="hours" aria-label="Fenster vor dem Schlafen">${Hy.WINDOW_HOURS.map((h) => `<option value="${h}" ${h === hours ? "selected" : ""}>${h} h vor dem Schlafen</option>`).join("")}</select>
    </div>`;
  const kpis =
    k.loggedDays === 0
      ? `<p class="muted">In diesem Zeitraum ist nichts getrunken eingetragen.</p>`
      : `<div class="hydra-kpis">${kpi("Ø pro Tag", k.avgMl !== null ? Hy.litersText(k.avgMl) : "–")}${kpi("Ziel erreicht", k.goalTotal ? `${k.goalDays} / ${k.goalTotal}` : "kein Ziel")}${kpi("Längste Pause Ø", k.avgGapMin !== null ? Hy.durationText(k.avgGapMin) : "–")}${kpi("Vor dem Schlafen", `${pct(k.lateShare)}${k.lateFrom ? ` · ab ${k.lateFrom}` : ""}`)}</div>`;
  const calHtml = `<div class="hydra-cal" role="grid" aria-label="${esc(`Trinkziel im ${cal.label}`)}">${["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"].map((d) => `<span class="hydra-cal__head">${d}</span>`).join("")}${cal.cells
    .map((c) =>
      c.date
        ? `<span class="hydra-cal__day hydra-cal__day--${c.future ? "future" : c.status}"${c.future ? "" : ` title="${esc(Hy.DAY_STATUS_LABELS[c.status])}"`}>${c.day}</span>`
        : `<span aria-hidden="true"></span>`,
    )
    .join("")}</div>`;
  return `${X.header("Nutrition")}<main class="wrap hydra">
    ${nutritionTabs("water-review")}
    ${card("Wasserhaushalt", `${controls}${kpis}`, { infoText: "Getrunken zählt: Gläser Wasser, Getränke aus der Koffein-Erfassung und Getränke unter Nutrition. Wasser aus Lebensmitteln steht getrennt und zählt nur zum Ziel, wenn der Schalter in der Wasser-Karte an ist." })}
    ${card(
      "Tagesmenge",
      `${dayBarsSvg(days)}<p class="hydra-legend" aria-hidden="true"><span class="hydra-key hydra-key--water"></span>Wasser <span class="hydra-key hydra-key--drink"></span>Getränke <span class="hydra-key hydra-key--food"></span>Lebensmittel <span class="hydra-key hydra-key--goal"></span>Ziel</p>`,
      { meta: `${range} Tage`, infoText: "Je Tag gestapelt: Wasser (Gläser), Getränke (Koffein-Erfassung und Nutrition) und Wasser aus Lebensmitteln. Die gestrichelte Linie ist dein Trinkziel." },
    )}
    ${card(
      "Trinkrhythmus",
      `${rhythmSvg(data)}${line(`Vor 12 Uhr: ${pct(k.morningShare)} · vor dem Schlafen: ${pct(k.lateShare)}${range === 90 ? " · letzte 30 Tage" : ""}`, true)}`,
      { meta: `ab ${dayStart}`, infoText: `Jeder Strich ein Getränk, die Höhe zeigt die Menge. Hinterlegt ist das Fenster ${hours} Stunde${hours === 1 ? "" : "n"} vor dem Schlafen (echte Zubettgehzeit der Nacht, sonst Mittel der letzten 14 Nächte, sonst Tagesbeginn minus Schlafziel). Die dünne Linie zeigt die längste Pause des Tages.` },
    )}
    ${card(
      "Körperwasser",
      `${miniLinesSvg([
        { values: data.icw, cls: "icw" },
        { values: data.ecw, cls: "ecw" },
      ])}${line(`ICW ${bw.icw ? `${fmt(bw.icw.value, 1)} l` : "–"} · ECW ${bw.ecw ? `${fmt(bw.ecw.value, 1)} l` : "–"}`)}${line(bw.ratio ? `ECW/TBW ${fmt(bw.ratio.value, 3)} · ${bw.ratio.level === "normal" ? "im üblichen Bereich" : bw.ratio.level === "high" ? "erhöht" : "niedrig"}` : "Noch keine Werte für ICW und ECW", true)}`,
      { infoText: `Intrazelluläres (ICW) und extrazelluläres Wasser (ECW) aus Body & Longevity. ECW/TBW = ECW geteilt durch das gesamte Körperwasser; Waagen mit Bioimpedanz nennen ${fmt(Hy.ECW_RATIO_RANGE[0], 2)}–${fmt(Hy.ECW_RATIO_RANGE[1], 2)} als üblich, darüber kann Wasser eingelagert sein.` },
    )}
    ${card(
      "Natrium",
      `${sodiumSvg(days)}${line(`Ø ${inf.sodiumAvgMg !== null ? `${fmt(inf.sodiumAvgMg / 1000, 1)} g` : "–"} · ${inf.sodiumHighDays} von ${inf.sodiumDays} Tagen über ${fmt(Hy.SODIUM_LIMIT_MG / 1000, 0)} g`)}${line(ecwSalt || wSalt ? `Folgetag: ${[ecwSalt ? `ECW ${signed(ecwSalt.diff, 1)} l` : "", wSalt ? `Gewicht ${signed(wSalt.diff, 1)} kg` : ""].filter(Boolean).join(" · ")}` : "Folgetag: zu wenige Messungen", true)}`,
      { infoText: `Natrium aus Lebensmitteln (BLS, sonst über das Salz: 1 g Salz = 400 mg Natrium), Supplements und Fasttracking. Richtwert der WHO: unter 2 g Natrium (5 g Salz) am Tag. Folgetag: mittlere Änderung von ECW und Gewicht nach salzreichen Tagen im Vergleich zu den übrigen.` },
    )}
    <div class="hydra-grid">
      ${card("Kalium : Natrium", `<p class="hydra-big">${inf.kNa !== null ? esc(fmt(inf.kNa, 2)) : "–"}</p>${line(`Ziel ≥ ${fmt(Hy.K_NA_TARGET, 2)}`, true)}`, { infoText: `Verhältnis nach Gewicht über den Zeitraum. Die WHO empfiehlt mindestens 3,5 g Kalium und höchstens 2 g Natrium – das entspricht ${fmt(Hy.K_NA_TARGET, 2)} oder mehr.` })}
      ${card("Zusätze (Tee, Sirups)", `<p class="hydra-big">${esc(ad.dayShare !== null ? pct(ad.dayShare) : "–")}</p>${line(`${ad.withAddon} ${ad.withAddon === 1 ? "Glas" : "Gläser"} mit Zusatz${ad.avgKcal !== null ? ` · Ø ${D.formatNumber(ad.avgKcal, 0)} kcal je Tag` : ""}${ad.avgSugarG !== null ? ` · ${D.formatNumber(ad.avgSugarG, 1)} g Zucker` : ""}`, true)}${ad.top.length ? line(ad.top.map((t) => `${t.name} (${t.count}×)`).join(" · "), true) : ""}`, { infoText: "Gläser Wasser mit Zusatz (Tee, Sirup, Getränkepulver …). Gezeigt: an wie vielen Tagen mit Wasser du einen Zusatz hattest, was die Zusätze an diesen Tagen im Mittel an Kalorien und Zucker brachten, und die häufigsten Zusätze. Das Wasser zählt voll zum Trinkziel." })}
      ${card("Koffein & Alkohol", `<p class="hydra-big">${esc(pct(inf.stimShare))}</p>${line(`Koffein ${Hy.litersText(inf.caffeineMl)} · Alkohol ${Hy.litersText(inf.alcoholMl)}`, true)}`, { infoText: "Anteil von Kaffee, Tee und anderen Getränken der Koffein-Erfassung sowie eingetragenem Alkohol an allem Getrunkenen. Alkohol zählt nicht zum Trinkziel." })}
      ${card("Training", `<p class="hydra-big">${inf.trainingExtraMl !== null ? esc(`${signed(inf.trainingExtraMl / 1000, 1)} l`) : "–"}</p>${line(`${inf.trainingDays} Trainingstage${inf.trainingAvgMin !== null ? ` · Ø ${fmt(inf.trainingAvgMin, 0)} min` : ""}`, true)}${line("Empfohlen: +0,5–1 l", true)}`, { infoText: `Trainingstage: mindestens ${Hy.TRAINING_MIN} Minuten abgeschlossenes Training. Verglichen wird, was du an Trainingstagen und an den übrigen Tagen getrunken hast.` })}
      ${card("Schlaf", `<p class="hydra-big">${inf.sleep ? esc(`${fmt(inf.sleep.lateAwake, 1)}×`) : "–"}</p>${line(inf.sleep ? `wach nach spätem Trinken (sonst ${fmt(inf.sleep.normalAwake, 1)}×)` : inf.lateEvenings === 0 ? `Kein Abend über ${Hy.LATE_ML} ml` : "Zu wenige Nächte zum Vergleich", true)}`, { infoText: `Wachphasen in Nächten nach Abenden mit mehr als ${Hy.LATE_ML} ml im Fenster vor dem Schlafen, verglichen mit den übrigen Nächten.` })}
    </div>
    ${card("Monatskalender", `<p class="muted small hydra-month">${esc(cal.label)}</p>${calHtml}`, { infoText: "Grün: Ziel erreicht · Gelb: mindestens 80 % · Rot: darunter · Grau: keine Einträge." })}
  </main>`;
}

/** Auswahl Zeitraum und Fenster (change-Ereignis) */
export async function hydraChange(el) {
  const k = el?.dataset?.hydra;
  if (!k) return false;
  if (k === "range") X.S.hydraRange = Number(el.value);
  if (k === "hours") {
    X.S.prefs = { ...(X.S.prefs ?? {}), hydraHours: String(Number(el.value)) };
    await X.store.set("prefs", X.S.prefs);
  }
  X.rerender();
  return true;
}
