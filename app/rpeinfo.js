// RPE → Herzfrequenzzone beim Cardio (wie PC `ui/components/RpeZoneInfo.tsx`, 28.11.2026):
// links RPE, Zone und Lage in der Zone, rechts die Regeln. Inhalt aus `RPE_ZONE_TABLE`
// (pcdomain.js `cardioMuscles`), damit Anzeige und Rechnung nie auseinanderlaufen.
import * as PDOM from "./pcdomain.js";
import { icon } from "./nav.js";

const PARTS = ["unten", "Mitte", "oben"];

/** Zone und Lage zu einer RPE, z. B. „Z4 unten“ (leer ohne gültige RPE 1–10). */
export function rpeZoneText(rpe) {
  if (rpe === null || rpe === undefined || !Number.isFinite(rpe) || rpe < 1 || rpe > 10) return "";
  const CM = PDOM.cardioMuscles;
  return `Z${CM.zoneOfRpe(rpe)} ${CM.partOfRpe(rpe)}`;
}

/** Aufklappbare Übersicht (eingeklappt), einmal je Cardio-Übung. */
export function rpeInfoHtml() {
  const rows = PDOM.cardioMuscles.RPE_ZONE_TABLE;
  const body = rows
    .map((r, i) => {
      const start = i > 0 && rows[i - 1].zone !== r.zone ? ' class="rpe-info__zone-start"' : "";
      const bar = PARTS.map((p) => `<span class="rpe-info__seg${p === r.part ? ` z${r.zone}` : ""}"></span>`).join("");
      return `<tr${start}><td class="rpe-info__rpe">${r.rpe}</td><td><span class="rpe-info__zone z${r.zone}">Zone ${r.zone}</span></td><td><span class="rpe-info__part"><span class="rpe-info__bar" aria-hidden="true">${bar}</span>${r.part}</span></td></tr>`;
    })
    .join("");
  return `<details class="rpe-info">
    <summary>${icon("info")}<span>RPE 1–10 und Herzfrequenzzone</span></summary>
    <div class="rpe-info__body">
      <table class="rpe-info__table"><thead><tr><th scope="col">RPE</th><th scope="col">Zone</th><th scope="col">Lage in der Zone</th></tr></thead><tbody>${body}</tbody></table>
      <div class="rpe-info__notes">
        <div class="rpe-info__note"><h4>So liest du die Tabelle</h4><p>Jede RPE gehört zu einer Zone. Teilen sich mehrere Werte eine Zone, zählt der niedrigere mit dem unteren, der höhere mit dem oberen Bereich der Zone.</p></div>
        <div class="rpe-info__note dark"><h4>Puls hat Vorrang</h4><p>Ist ein Durchschnittspuls gemessen, zählt die Zone deines Pulses – im unteren, mittleren oder oberen Drittel. Die RPE zählt nur ohne Puls.</p></div>
        <div class="rpe-info__note"><h4>Ohne Angabe</h4><p>Ohne Puls und ohne RPE zählt die Einheit als Zone 1 und ist als „geschätzt“ markiert.</p></div>
        <p class="rpe-info__foot">RPE = Rating of Perceived Exertion, die wahrgenommene Anstrengung von 1 (sehr leicht) bis 10 (maximal). Deine Zonen stellst du unter Body &amp; Longevity → Vitalwerte ein.</p>
      </div>
    </div>
  </details>`;
}
