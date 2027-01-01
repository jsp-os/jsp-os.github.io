// Jumyō Stark Prinzip Mobil – Muskelkater je Region: Körper antippen (1.410.0, wie PC 1.0.518 `SorenessRegions.tsx`).
// Regeln, Stufen und Regionen kommen aus `src/domain/soreness.ts` (pcdomain.js `D.soreness`).

import * as D from "./pcdomain.js";
import { esc } from "./pcview.js";
import { REGIONS } from "./musclemap/regions.js";

const VIEWS = [
  ["front", "Vorne", "Vorderansicht"],
  ["back", "Hinten", "Rückansicht"],
];

function bodyHtml(regions, open, sex) {
  const SR = D.soreness;
  const model = REGIONS[sex] ?? REGIONS.male;
  return `<div class="sore-map">${VIEWS.map(([v, short, long]) => {
    const vd = model.views[v];
    const areas = vd.regions
      .map((r) => {
        const a = SR.sorenessArea(regions, r.muscle, r.side);
        if (!a) return "";
        const cls = ["sore-map__area", a.level ? `is-l${a.level}` : "", a.pain ? "is-pain" : "", a.region === open ? "is-open" : ""].filter(Boolean).join(" ");
        return `<path d="${r.d}" class="${cls}" data-act="sore-pick" data-arg="${a.region}"><title>${esc(SR.regionLabel(a.region))}</title></path>`;
      })
      .join("");
    return `<figure><svg viewBox="0 0 ${vd.width} ${vd.height}" role="img" aria-label="${long}: Muskel antippen">
      <rect class="muscle-map__backdrop" x="0" y="0" width="${vd.width}" height="${vd.height}"/>
      <image class="muscle-map__image" href="musclemap/${sex}.webp" x="${-vd.x0}" y="0" width="${model.width}" height="${model.height}"/>
      <g>${areas}</g></svg><figcaption class="muted small">${short}</figcaption></figure>`;
  }).join("")}</div>`;
}

const radio = (act, arg, on, label, cls = "") => `<button type="button" role="radio" aria-checked="${on}" class="${cls}${on && !cls ? "is-active" : ""}" data-act="${act}" data-arg="${esc(arg)}">${esc(label)}</button>`;

function rowHtml(reg, cur, isOpen) {
  const SR = D.soreness;
  const level = cur ? SR.sorenessLevel(cur.value) : null;
  const head = `<div class="sore-row__head"><button type="button" class="sore-row__toggle" data-act="sore-pick" data-arg="${reg.id}" aria-expanded="${isOpen}"><strong>${esc(reg.label)}</strong>${
    cur ? ` <span class="sore-badge is-l${level}">${cur.value}</span>` : ""
  }${cur && !isOpen ? ` <span class="muted small">${esc(SR.SORENESS_KIND_LABELS[cur.kind])}${cur.side ? ` · ${SR.SORENESS_SIDE_LABELS[cur.side]}` : ""}</span>` : ""}${isOpen ? "" : `<span class="sore-row__more" aria-hidden="true">›</span>`}</button>${
    isOpen ? `<button type="button" class="sore-row__remove" data-act="sore-remove" data-arg="${reg.id}" aria-label="${esc(reg.label)} entfernen">×</button>` : ""
  }</div>`;
  if (!isOpen) return `<li class="sore-row">${head}</li>`;
  const scale = Array.from({ length: 10 }, (_, i) => i + 1)
    .map((v) => radio("sore-value", `${reg.id}|${v}`, cur?.value === v, String(v), `sore-scale__step${cur && v <= cur.value ? ` is-l${level}` : ""}${cur?.value === v ? " is-current" : ""}`))
    .join("");
  const options = cur
    ? `<div class="sore-row__options"><div class="segmented" role="radiogroup" aria-label="Art">${Object.entries(SR.SORENESS_KIND_SHORT)
        .map(([k, l]) => radio("sore-kind", `${reg.id}|${k}`, cur.kind === k, l))
        .join("")}</div><div class="segmented" role="radiogroup" aria-label="Seite">${[["", "beide"], ...Object.entries(SR.SORENESS_SIDE_LABELS)]
        .map(([k, l]) => radio("sore-side", `${reg.id}|${k}`, (cur.side ?? "") === k, l))
        .join("")}</div></div>`
    : `<p class="muted small sore__hint">Wähle die Stärke.</p>`;
  return `<li class="sore-row is-open">${head}<div class="sore-scale" role="radiogroup" aria-label="Stärke ${esc(reg.label)}">${scale}</div>${options}</li>`;
}

/** Karte, Liste der gewählten Regionen, Auswahl aus der Liste und Farben. `open` = aufgeklappte Region. */
export function sorenessPickerHtml({ regions, open, sex }) {
  const SR = D.soreness;
  const byId = new Map(regions.map((r) => [r.region, r]));
  const rows = SR.SORENESS_REGIONS.filter((r) => byId.has(r.id) || r.id === open);
  const rest = SR.SORENESS_REGIONS.filter((r) => !byId.has(r.id) && r.id !== open);
  return `<div class="sore">${bodyHtml(regions, open, sex)}<div class="sore__side">
    <p class="muted small sore__hint">${rows.length ? "Weitere Muskeln antippen – in der Liste steht nur, was du spürst." : "Tippe auf einen Muskel, den du spürst."}</p>
    <ul class="sore__list">${rows.map((r) => rowHtml(r, byId.get(r.id), r.id === open)).join("")}</ul>
    ${rest.length ? `<select class="sore__pick" data-sore-pick aria-label="Region aus Liste wählen"><option value="">Region aus Liste wählen …</option>${rest.map((r) => `<option value="${r.id}">${esc(r.label)}</option>`).join("")}</select>` : ""}
    <ul class="sore__legend muted small" aria-label="Farben">${[1, 2, 3].map((l) => `<li><span class="sore-dot is-l${l}" aria-hidden="true"></span>${esc(SR.SORENESS_LEVEL_LABELS[l])}</li>`).join("")}</ul></div></div>`;
}
