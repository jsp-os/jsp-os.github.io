// Jumyō Stark Prinzip Mobil – Mobilisations-Bibliothek (A1) und Technik der Grundübungen (A2), 1.328.0.
// Gleiche Daten und Regeln wie am PC (`src/domain/mobilityGuide.ts` über pcdomain.js); Darstellung wie
// `src/ui/pages/training/MobilityGuide.tsx`. Zonen sind in der Übungsdatenbank Knöpfe (`mob-zone`).

import * as D from "./pcdomain.js";
import { esc } from "./pcview.js";

const G = () => D.mobilityGuide;

/** Mobilisation bzw. Technik einer Übung (`{ id, name }`) */
export function guideOf(ex) {
  if (!ex || !G()) return { mob: null, tech: null };
  const mob = G().mobilisationFor({ id: ex.id, name: ex.name });
  return { mob, tech: mob ? null : G().techniqueFor(ex.name) };
}

function zoneBtn(z, clickable) {
  const label = esc(G().zoneLabel(z));
  return clickable
    ? `<button class="chip mob-zone" data-act="mob-zone" data-arg="${z}" title="Mobilisationen dieser Zone zeigen">${label}</button>`
    : `<span class="tag">${label}</span>`;
}

/** Grundregeln als aufklappbarer Hinweis */
export function rulesHtml() {
  const g = G();
  if (!g) return "";
  return `<details class="mob-rules"><summary>ⓘ So mobilisierst du</summary><ul>${g.MOBILITY_RULES.map((r) => `<li><b>${esc(r.title)}:</b> ${esc(r.text)}</li>`).join("")}<li><b>Sicherheit:</b> ${esc(g.MOBILITY_SAFETY)}</li></ul></details>`;
}

export function mobHtml(m, clickable = false) {
  const g = G();
  const zone = g.zoneOf(m.zone);
  const methods = m.methods
    .map((k) => {
      const x = g.methodOf(k);
      return x ? `<details class="mob-method"><summary>${esc(x.label)}</summary><p class="small">${esc(x.text)} <b>Belege: ${esc(x.evidence)}.</b> ${esc(x.evidenceText)}</p></details>` : "";
    })
    .join("");
  return `<div class="mob-guide">
    <div class="mob-guide__head">${zoneBtn(m.zone, clickable)}<span class="tag">${esc(g.doseText(m))}</span></div>
    <ol class="mob-guide__steps">${m.steps.map((s) => `<li>${esc(s)}</li>`).join("")}</ol>
    ${m.caution ? `<p class="warn small" role="note">${esc(m.caution)}</p>` : ""}
    <p class="small"><span class="muted">Hilfsmittel:</span> ${esc(m.tools)}</p>
    <p class="small"><span class="muted">Verbessert:</span> ${esc(m.improves.join(" · "))}</p>
    ${zone ? `<p class="small"><span class="muted">Prüfen mit:</span> ${esc(zone.checks.join(" · "))}</p>` : ""}
    <div class="mob-methods"><span class="muted small">Methode:</span>${methods}</div>
    ${rulesHtml()}
  </div>`;
}

export function techHtml(t, clickable = false) {
  const g = G();
  const cat = g.categoryOf(t.category);
  return `<div class="mob-guide">
    <details class="mob-method"><summary><span class="tag mob-cat${t.category}">${esc(cat.label)}</span></summary><p class="small">${esc(cat.text)}</p></details>
    <p class="mob-guide__sub">Aufbau</p>
    <ol class="mob-guide__steps">${t.setup.map((s) => `<li>${esc(s)}</li>`).join("")}</ol>
    ${t.note ? `<p class="muted small">${esc(t.note)}</p>` : ""}
    <p class="mob-guide__sub">Fehlerbilder (${t.faults.length})</p>
    ${t.faults
      .map(
        (f) => `<details class="mob-fault"><summary>${esc(f.name)}</summary>
        <p class="small"><span class="muted">Erkennen:</span> ${esc(f.sign)}</p>
        <p class="small"><span class="muted">Korrektur:</span> ${esc(f.fix)}</p>
        <div class="mob-fault__zones"><span class="muted small">Mobilisieren:</span> ${f.zones.map((z) => zoneBtn(z, clickable)).join("")}</div></details>`,
      )
      .join("")}
  </div>`;
}

/**
 * Aufklappbare Anleitung unter einer Übung (Übungsdatenbank und laufendes Training); leer, wenn es
 * weder Mobilisation noch Technik gibt.
 */
export function guideFoldHtml(ex, clickable = false, open = false) {
  const { mob, tech } = guideOf(ex);
  if (!mob && !tech) return "";
  return `<details class="exercise-guide"${open ? " open" : ""}><summary>${mob ? "Anleitung" : "Technik und Fehlerbilder"}</summary>${mob ? mobHtml(mob, clickable) : techHtml(tech, clickable)}</details>`;
}

/** Filter der Übungsdatenbank im Bereich Mobility (Zone, Methode, Hilfsmittel) */
export function filterHtml(S) {
  const g = G();
  if (!g) return "";
  const opt = (v, l, cur) => `<option value="${esc(v)}" ${String(v) === String(cur ?? "") ? "selected" : ""}>${esc(l)}</option>`;
  return `<div class="mob-filters">
    <div class="field"><label for="ex-zone-filter">Zone</label><select id="ex-zone-filter" data-dbchange="exZone"><option value="">Alle Zonen</option>${g.MOBILITY_ZONES.map((z) => opt(z.id, g.zoneLabel(z.id), S.trainExZone)).join("")}</select></div>
    <div class="field"><label for="ex-method-filter">Methode</label><select id="ex-method-filter" data-dbchange="exMethod"><option value="">Alle</option>${g.MOBILITY_METHODS.map((m) => opt(m.key, m.label, S.trainExMethod)).join("")}</select></div>
    <div class="field"><label for="ex-tool-filter">Hilfsmittel</label><select id="ex-tool-filter" data-dbchange="exTool"><option value="">Alle</option>${g.TOOL_GROUPS.map((t) => opt(t.key, t.label, S.trainExTool)).join("")}</select></div>
    ${rulesHtml()}
  </div>`;
}

/** Passt eine Übung zu den Mobility-Filtern? */
export function matchesFilter(ex, S) {
  if (!S.trainExZone && !S.trainExMethod && !S.trainExTool) return true;
  const { mob } = guideOf(ex);
  if (!mob) return false;
  if (S.trainExZone && String(mob.zone) !== String(S.trainExZone)) return false;
  if (S.trainExMethod && !mob.methods.includes(S.trainExMethod)) return false;
  if (S.trainExTool && !G().toolKeys(mob).includes(S.trainExTool)) return false;
  return true;
}

/** Zusatz für Suche und Trefferliste: Zone und Verbesserungen */
export function searchText(ex) {
  const { mob } = guideOf(ex);
  return mob ? `${G().zoneLabel(mob.zone)} ${mob.improves.join(" ")}` : "";
}
