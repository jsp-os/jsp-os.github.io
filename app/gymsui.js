// Jumyō Stark Prinzip Mobil – Meine Gyms (1.60.0): Training → „Meine Gyms“, Gymauswahl vor „Freies Training“
// und die Maschinenauswahl im Training nur mit den Maschinen des aktiven Gyms (wie am PC 1.0.159).
// Logik in gymsdata.js; Änderungen gehen mit der Rückgabedatei an den PC.
// Seit 1.78.0 je Gym ein Zutrittscode (Foto mit der Kamera oder Screenshot), antippen vergrößert ihn.
// Seit 1.80.0 (wie PC 1.0.166): Ausschnitt wählen vor dem Speichern und Knopf „Zutrittscode“ im Training.
// Seit 1.82.0 (wie PC 1.0.168): Vorder- und Rückseite, Antippen dreht die Karte um.

import * as G from "./gymsdata.js";
import * as D from "./pcdomain.js";
import { appDay, allExercises, lastSessionFor, machineMuscles, usageOf } from "./core.js";
import { buildDb } from "./diary.js";
import * as O from "./pcoverview.js";
import { cropPhoto } from "./photocrop.js";
import { thumbButton, has as hasImage, imageUrl } from "./machineimages.js";
import * as TR from "./trainingdata.js";
import { openImageZoom } from "./mapzoom.js";
import { autoAttrs, autoSaveHtml, autosaveNow } from "./autosave.js";
import { imageSearchHooks, imageSearchHtml, imageSearchIds } from "./imagesearch.js";

let X = null; // { S, esc, header, toast, store, uuid, rerender, go, confirmTwice }

export function initGyms(ctx) {
  X = ctx;
  // Bildersuche im Feld „Maschine hinzufügen“ (1.207.0): Ergebnis → Trefferliste neu zeichnen
  imageSearchHooks.gym = () => {
    const box = document.getElementById("gym-hits");
    if (box && X.S.gymSel) box.innerHTML = hitsHtml(machineHits(X.S, X.S.gymQuery));
  };
  // Suche (1.146.0): beim Hineintippen springt das Feld nach oben – mehr Platz für die Treffer
  document.addEventListener("focusin", (ev) => {
    if (ev.target?.id === "gym-q") setTimeout(() => ev.target.closest(".gym-pick__search")?.scrollIntoView({ block: "start", behavior: "smooth" }), 250);
  });
}

const esc = (v) => X.esc(v);
const pcActive = () => (X.S.catalog?.pc?.settings ?? []).find((s) => s.key === "training.active_gym")?.value ?? null;

export async function gymsBoot() {
  X.S.gyms = G.gymsState(await X.store.get("gyms").catch(() => null));
}

async function persist() {
  try {
    await X.store.set("gyms", X.S.gyms);
  } catch (e) {
    X.toast("Speichern auf dem Gerät fehlgeschlagen: " + e.message, true);
  }
}

export const unsentGyms = () => G.unsentGyms(X.S.gyms);

/** Mitgelieferte Studios (1.97.0, z. B. „Grünblick Private Gym“) einmal anlegen. */
function ensureBuiltin() {
  const S = X.S;
  if (!S.catalog || !S.gyms) return;
  if (G.ensureBuiltin(S.catalog, S.gyms)) void persist();
}

/** Aktives Gym (ID) und seine Maschinenliste; im Training das Gym der Einheit (Handy 1.65.0). */
export function activeGym() {
  const S = X.S;
  ensureBuiltin();
  const list = G.gymList(S.catalog, S.gyms);
  const own = S.active?.gymId && list.some((g) => g.id === S.active.gymId) ? S.active.gymId : null;
  const id = own ?? G.activeGymId(S.catalog, S.gyms, pcActive());
  const gym = list.find((g) => g.id === id) ?? null;
  return { gym, entries: gym ? G.gymEntries(S.catalog, S.gyms, gym.id) : [] };
}

/** Katalog für die Maschinensuche im Training (nur Maschinen des aktiven Gyms, Nummer des Gyms). */
export function pickerCatalog() {
  const { entries } = activeGym();
  return G.gymCatalog(X.S.catalog, entries, { all: Boolean(X.S.gymAll) });
}

/** Hinweis unter der Maschinensuche mit Umschalter „Alle Maschinen“. */
export function pickerGymNote() {
  const { gym, entries } = activeGym();
  if (!gym || !entries.length) return "";
  return `<p class="muted small">${
    X.S.gymAll ? `Alle Maschinen – die aus „${esc(gym.name)}“ haben ihre Nummer.` : `Nur Maschinen aus „${esc(gym.name)}“ (${entries.length}).`
  } <button class="linkbtn" data-act="gym-all">${X.S.gymAll ? `Nur ${esc(gym.name)}` : "Alle Maschinen zeigen"}</button></p>`;
}

/**
 * Knopf „Zutrittscode“ neben einer Gym-Auswahl im Training (1.80.0). `selectId`: die Auswahl, deren
 * aktueller Wert beim Tippen gilt; sichtbar, wenn das gewählte Gym einen Code hat.
 */
function gymCodeButtonHtml(gymId, selectId) {
  const g = G.gymList(X.S.catalog, X.S.gyms).find((x) => x.id === gymId);
  if (!G.accessCodeImages(g).front) return "";
  return `<button class="btn sm gym-code-btn" data-act="gym-code-show" data-arg="${esc(selectId)}" aria-label="Zutrittscode von ${esc(g.name)} zeigen">Zutrittscode</button>`;
}

/** Auswahl „Gym“ vor „Freies Training“. */
/**
 * Vorgewähltes Gym (Handy 1.117.0, wie PC 1.0.193): Auswahl von heute, sonst das Gym mit den meisten
 * Einheiten der letzten 30 Tage (PC und Handy), sonst das bisher aktive Gym. Das Plan-Gym setzt der Plan.
 */
function preselectedGymId() {
  const S = X.S;
  const list = G.gymList(S.catalog, S.gyms);
  const today = appDay();
  const seen = new Set();
  const workouts = [];
  for (const w of S.workouts ?? []) {
    seen.add(w.id);
    workouts.push({ date: w.date, gymId: w.gymId ?? null });
  }
  for (const w of S.catalog?.pc?.workout ?? []) if (!seen.has(w.id)) workouts.push({ date: w.date, gymId: w.gym_id ?? null });
  const choice = S.gyms.choiceDate && S.gyms.active ? { date: S.gyms.choiceDate, gymId: S.gyms.active } : null;
  return D.gymPreselect.preselectGym({
    today,
    manual: choice,
    workouts,
    active: G.activeGymId(S.catalog, S.gyms, pcActive()),
    valid: new Set(list.map((g) => g.id)),
  });
}

export function activeGymSelectHtml(blocked) {
  const S = X.S;
  const list = G.gymList(S.catalog, S.gyms);
  if (!list.length) return "";
  const id = preselectedGymId();
  return `<div class="field"><label for="w-gym">Gym</label>
    <div class="gym-pick"><select id="w-gym" data-gym="active" ${blocked ? "disabled" : ""}>${list
      .map((g) => `<option value="${esc(g.id)}" ${g.id === id ? "selected" : ""}>${esc(g.name)}</option>`)
      .join("")}</select>${gymCodeButtonHtml(id, "w-gym")}</div></div>`;
}

/** Gym einer Einheit mit seinen Maschinen für die Geräteauswahl beim Cardio (1.397.1). */
export function cardioGymOf(gymId) {
  const S = X.S;
  const name = gymId ? G.gymNames(S.catalog, S.gyms).get(gymId) : null;
  if (!name) return null;
  return { name, numbers: new Map(G.gymEntries(S.catalog, S.gyms, gymId).map((e) => [e.machine_id, e.number ?? null])) };
}

/** ID des aktiven Gyms (für neue Einheiten). */
export function activeGymIdNow() {
  return preselectedGymId();
}

/** Auswahl „Gym“ einer Einheit (im Training, beim Bearbeiten und Nachtragen, Handy 1.65.0). */
export function workoutGymSelectHtml(w) {
  const S = X.S;
  const list = G.gymList(S.catalog, S.gyms);
  const names = G.gymNames(S.catalog, S.gyms);
  if (!list.length && !w.gymId) return "";
  const options = [...list.map((g) => [g.id, g.name])];
  if (w.gymId && !list.some((g) => g.id === w.gymId)) options.push([w.gymId, names.get(w.gymId) ?? "Gym (entfernt)"]);
  return `<div class="field wo-gym"><label for="wo-gym">Gym</label>
    <div class="gym-pick"><select id="wo-gym" data-wfield="gymId"><option value="">Ohne Gym</option>${options
      .map(([id, name]) => `<option value="${esc(id)}" ${id === w.gymId ? "selected" : ""}>${esc(name)}</option>`)
      .join("")}</select>${w.editOf || w.backfill ? "" : gymCodeButtonHtml(w.gymId, "wo-gym")}</div></div>`;
}

/** Auswahl „Gym“ eines Plans im Plan-Editor (optional). */
export function planGymSelectHtml(draft) {
  const S = X.S;
  const list = G.gymList(S.catalog, S.gyms);
  const names = G.gymNames(S.catalog, S.gyms);
  const value = draft.gymId ?? "";
  const options = list.map((g) => [g.id, g.name]);
  if (value && !list.some((g) => g.id === value)) options.push([value, names.get(value) ?? "Gym (entfernt)"]);
  return `<div class="field"><label for="plan-gym">Gym</label>
    <select id="plan-gym" data-plan="gymId"><option value="">Ohne festes Gym</option>${options
      .map(([id, name]) => `<option value="${esc(id)}" ${id === value ? "selected" : ""}>${esc(name)}</option>`)
      .join("")}</select><p class="muted small card__note">Beim Start eines Trainingstags wird dieses Gym für die Einheit vorgewählt.</p></div>`;
}

// ------------------------------------------------------------------ Reiter „Meine Gyms“

const photoHtml = (g, cls = "gym-photo") => `<span class="${cls}">${g?.photo ? `<img src="${esc(g.photo)}" alt="">` : "🏋️"}</span>`;

export function viewGymsTab() {
  ensureBuiltin();
  const S = X.S;
  if (S.gymEdit) return editorHtml(S.gymEdit);
  const list = G.gymList(S.catalog, S.gyms);
  const active = G.activeGymId(S.catalog, S.gyms, pcActive());
  const sel = list.find((g) => g.id === S.gymSel) ?? null;
  if (sel) return detailHtml(sel, active);
  const open = G.unsentGyms(S.gyms);
  return `<section class="card">
    <div class="wo-head"><h3>Meine Gyms</h3><button class="btn sm primary" data-act="gym-new">+ Neues Gym</button></div>
    <p class="card__note">Im Training wählst du unter „Einheiten“ das Gym – dann stehen nur dessen Maschinen mit der Nummer im Studio zur Auswahl.</p>
    ${open ? `<p class="muted small">${open} ${open === 1 ? "Änderung" : "Änderungen"} noch nicht am PC · <button class="linkbtn" data-go="send">An den PC senden</button></p>` : ""}
    ${amenityFilterHtml(list)}
    ${(() => {
      const wanted = S.gymAmenWanted ?? [];
      return wanted.length && !list.some((g) => D.gymAmenities.hasAmenities(G.amenitiesOf(g), wanted)) ? '<p class="muted small">Kein Gym hat alles Gewählte.</p>' : "";
    })()}
    <div class="list">${list
      .filter((g) => D.gymAmenities.hasAmenities(G.amenitiesOf(g), S.gymAmenWanted ?? []))
      .map(
        (g) => `<button class="item gym-item" data-act="gym-open" data-arg="${esc(g.id)}">${photoHtml(g)}<span class="main"><b>${esc(g.name)}</b>
          <span class="muted small">${G.gymEntries(S.catalog, S.gyms, g.id).length} Maschinen${g.address ? ` · ${esc(g.address)}` : ""}</span>
          <span>${g.id === active ? '<span class="tag">Aktiv</span> ' : ""}${g.package_id === G.REFERENCE_PACKAGE ? '<span class="tag">Referenz</span>' : ""}</span></span><span class="chev">›</span></button>`,
      )
      .join("")}</div>
  </section>
  ${reviewHtml()}
  ${shareHtml(list)}
  ${packagesHtml(list)}`;
}

// ------------------------------------------------------------------ Gyms teilen (1.137.0, wie PC 1.0.208)

/** Gewählte Gyms zum Teilen; ohne eigene Wahl alle außer dem Referenz-Studio. */
function shareSelection(list) {
  const S = X.S;
  if (!S.gymShare) S.gymShare = list.filter((g) => g.package_id !== G.REFERENCE_PACKAGE).map((g) => g.id);
  return new Set(S.gymShare.filter((id) => list.some((g) => g.id === id)));
}

const machinesText = (n) => `${n} ${n === 1 ? "Maschine" : "Maschinen"}`;

function shareHtml(list) {
  if (!list.length) return "";
  const picked = shareSelection(list);
  return `<section class="card">
    <h3>Gyms teilen</h3>
    <p class="card__note">Eine Datei mit den gewählten Gyms: Name, Anschrift, Kontakt, Telefon, E-Mail, Social Media, Website, Foto und die Maschinen mit Nummer und Notiz. Nicht enthalten: Mitgliedsnummer und Zutrittscode (Vorder- und Rückseite). Andere übernehmen sie mit „Paketdatei wählen …“ unter Studio-Pakete bzw. am PC mit „Studio-Paket installieren …“ – ihre eigenen Angaben bleiben dabei erhalten.</p>
    <div class="gym-share">${list
      .map(
        (g) => `<label class="toggle"><input type="checkbox" data-gym="share" value="${esc(g.id)}" ${picked.has(g.id) ? "checked" : ""}> ${esc(g.name)} <span class="muted small">(${machinesText(G.gymEntries(X.S.catalog, X.S.gyms, g.id).length)})</span></label>`,
      )
      .join("")}</div>
    <button class="btn block primary" data-act="gym-share" ${picked.size ? "" : "disabled"}>Exportieren</button>
    <div id="gym-share-result"></div>
  </section>`;
}

/** Bild (URL) als verkleinertes JPEG (data-URL) wie am PC: Längsseite ≤ 480 px. */
function scaledPhoto(url) {
  return new Promise((resolve, reject) => {
    if (!url) return reject(new Error("kein Bild"));
    const img = new Image();
    img.onload = () => {
      const max = D.gymShare.PHOTO_MAX_SIDE;
      const f = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(img.naturalWidth * f));
      c.height = Math.max(1, Math.round(img.naturalHeight * f));
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      resolve(c.toDataURL("image/jpeg", D.gymShare.PHOTO_QUALITY));
    };
    img.onerror = () => reject(new Error("Bild nicht lesbar"));
    img.src = url;
  });
}

async function shareGyms() {
  const S = X.S;
  const list = G.gymList(S.catalog, S.gyms);
  const ids = list.filter((g) => shareSelection(list).has(g.id)).map((g) => g.id);
  const r = G.shareBundle(S.catalog, S.gyms, ids);
  if (r.error) return X.toast(r.error, true);
  // eigene Maschinen ohne eigenes Foto: erstes Bild verkleinert mitgeben (1.138.0, wie PC 1.0.209)
  const byId = new Map(S.catalog.machines.map((m) => [m.id, m]));
  for (const sm of r.bundle.machines) {
    const m = byId.get(sm.id);
    if (sm.photo || !m || !D.gymShare.needsPhoto({ id: m.id, origin: m.origin, hasOwnPhoto: Boolean(m.own_photo) }) || !hasImage(m.id)) continue;
    try {
      sm.photo = await scaledPhoto(await imageUrl(m.id));
    } catch {
      // ohne Foto weiter
    }
  }
  const name = G.shareFileName();
  const blob = new Blob([JSON.stringify(r.bundle, null, 2)], { type: "application/json" });
  const file = new File([blob], name, { type: "application/json" });
  const what = ids.length === 1 ? "1 Gym" : `${ids.length} Gyms`;
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: name });
      return X.toast(`${what} weitergegeben.`);
    } catch (e) {
      if (e.name === "AbortError") return X.toast("Abgebrochen");
    }
  }
  const box = document.getElementById("gym-share-result");
  if (box) {
    box.innerHTML = `<p class="small">Die Datei mit ${what} ist bereit – zum Öffnen oder Sichern antippen:</p>
      <a class="btn blue block" href="${URL.createObjectURL(blob)}" download="${esc(name)}">${esc(name)}</a>`;
  }
}

// ------------------------------------------------------------------ Studio-Pakete (1.61.0)

/** Liste der Studio-Pakete (studios/index.json, wie pakete/index.json bei den Herstellerpaketen) einmal laden. */
async function loadStudioIndex() {
  const S = X.S;
  if (S.studioIndex !== undefined || S.studioIndexLoading) return;
  S.studioIndexLoading = true;
  try {
    const res = await fetch("studios/index.json", { cache: "no-cache" });
    if (!res.ok) throw new Error();
    S.studioIndex = (await res.json()).studios ?? [];
  } catch {
    S.studioIndex = [];
    S.studioIndexError = "Die Liste der Studio-Pakete ist gerade nicht erreichbar (offline?). Eine Paketdatei kannst du trotzdem wählen.";
  }
  S.studioIndexLoading = false;
  if (S.view === "training") X.rerender();
}

function packagesHtml(list) {
  const S = X.S;
  void loadStudioIndex();
  const installed = new Map(list.filter((g) => g.package_id).map((g) => [g.package_id, g]));
  const idx = S.studioIndex;
  return `<section class="card">
    <h3>Studio-Pakete</h3>
    <p class="card__note">Ein Studio mit seiner Maschinenliste und den Nummern im Studio auf einmal übernehmen. Deine Mitgliedsnummer, Fotos und Notizen bleiben unverändert; fehlende Maschinen werden genannt.</p>
    ${S.gymPkgReport ? `<p class="ok-note">${esc(S.gymPkgReport)}</p>` : ""}
    ${
      idx === undefined
        ? `<p class="muted small">Liste wird geladen …</p>`
        : idx.length
          ? `<ul class="vendor-list">${idx
              .map((p) => {
                const have = installed.get(p.id);
                return `<li><span><b>${esc(p.name)}</b><small class="muted">${p.address ? `${esc(p.address)} · ` : ""}${Number(p.machines ?? 0).toLocaleString("de-DE")} Maschinen · Stand ${esc(String(p.created ?? "").split("-").reverse().join("."))}${have ? " · installiert" : ""}</small></span>
                  <button class="btn sm" data-act="gym-pkg" data-arg="${esc(p.file)}" ${S.gymPkgBusy ? "disabled" : ""}>${have ? "Aktualisieren" : "Installieren"}</button></li>`;
              })
              .join("")}</ul>`
          : `<p class="muted small">${esc(S.studioIndexError ?? "Noch keine Studio-Pakete in der Liste.")}</p>`
    }
    <label class="btn block" for="gym-pkg-file">Paketdatei wählen …</label>
    <input id="gym-pkg-file" type="file" data-gym="package" hidden>
  </section>`;
}

async function installFromText(textValue) {
  const S = X.S;
  // Studio-Paket oder Gym-Datei mit mehreren Studios (1.137.0)
  const parsed = G.parseGymFile(textValue);
  if (parsed.error) {
    X.toast(parsed.error, true);
    return;
  }
  // fremde Maschinen (1.138.0, wie PC 1.0.209): erst prüfen lassen
  if (parsed.machines?.length) {
    const mine = S.catalog.machines
      .filter((m) => !m.archived)
      .map((m) => ({ id: m.id, manufacturer: m.manufacturer ?? "", series: m.series ?? "", name: m.name ?? m.display_name ?? "", displayName: m.display_name ?? "", articleNumber: m.article_number ?? null }));
    const numberOf = (studioId, machineId) => G.gymEntries(S.catalog, S.gyms, G.stableId(`gym:${studioId}`)).find((e) => e.machine_id === machineId)?.number ?? null;
    const bundle = { format: G.BUNDLE_FORMAT, version: 1, studios: parsed.pkgs, machines: parsed.machines };
    const items = D.gymShare.reviewItems(bundle, mine, S.gyms.aliases ?? {}, numberOf);
    if (items.length) {
      S.gymReview = { pkgs: parsed.pkgs, machines: parsed.machines, items };
      S.gymPkgReport = null;
      X.rerender();
      setTimeout(() => document.getElementById("gym-review")?.scrollIntoView({ block: "start", behavior: "smooth" }), 50);
      return;
    }
  }
  await finishInstall(parsed.pkgs, []);
}

/** Entscheidungen anwenden (neu anlegen bzw. zusammenführen), merken und die Gyms installieren. */
async function finishInstall(pkgs, items) {
  const S = X.S;
  if (items.length) {
    const muscles = new Set(D.muscleMapAll.MUSCLE_IDS);
    const opts = { uuid: X.uuid, now: new Date(), muscles };
    for (const it of items) {
      if (it.action === "new") TR.addSharedMachine(S.catalogRaw, S.train, it.machine, opts);
      else if (it.action === "map" && it.target) TR.fillFromShared(S.catalogRaw, S.train, it.target, it.machine, opts);
    }
    await X.store.set("train", S.train);
    X.refreshCatalog?.();
    G.rememberDecisions(S.gyms, D.gymShare.decisionsOf(items));
  }
  const reports = pkgs.map((pkg) => G.installPackage(S.catalog, S.gyms, pkg));
  await persist();
  S.gymReview = null;
  S.gymPkgReport = [...reports.map(G.describeInstall), D.gymShare.describeDecisions(items)].filter(Boolean).join(" ");
  X.toast(reports.length === 1 ? `„${reports[0].name}“ installiert` : `${reports.length} Gyms installiert`);
  X.rerender();
}

const reviewValue = (it) => (it.action === "map" ? `map:${it.target}` : it.action);

/** Prüfliste fremder Maschinen (1.138.0, wie PC 1.0.209). */
function reviewHtml() {
  const S = X.S;
  const r = S.gymReview;
  if (!r) return "";
  const byId = new Map(S.catalog.machines.map((m) => [m.id, m]));
  const n = r.items.length;
  return `<section class="card" id="gym-review">
    <h3>${n === 1 ? "1 neue Maschine" : `${n} neue Maschinen`} aus der Datei</h3>
    <p class="card__note">Diese Maschinen gibt es in deiner Maschinendatenbank noch nicht. „Zusammenführen“ ordnet sie einer ähnlichen eigenen Maschine zu – fehlender Muskelfokus und, ohne eigene Bilder, das Foto werden ergänzt. „Als neu übernehmen“ legt sie als eigene Maschine mit Muskelfokus und Foto an (geht mit den Trainingsdaten an den PC). „Weglassen“ übernimmt sie nicht. Deine Wahl gilt auch für spätere Dateien.</p>
    <div class="list">${r.items
      .map((it, i) => {
        const m = it.machine;
        const opts = [
          ...it.candidates.map((c) => {
            const own = byId.get(c.id);
            return [`map:${c.id}`, `Zusammenführen mit ${own ? `${own.display_name} (${own.manufacturer})` : c.id} – ${c.score} %`];
          }),
          ["new", "Als neue Maschine übernehmen"],
          ["skip", "Weglassen"],
        ];
        const sub = [m.manufacturer, it.number ? `Nr. ${it.number} in ${it.studio}` : it.studio].filter(Boolean).join(" · ") + (m.focus?.length ? " · mit Muskelfokus" : "");
        return `<div class="gym-review">
          ${m.photo ? `<img class="gym-review__img" src="${esc(m.photo)}" alt="">` : ""}
          <div class="gym-review__main"><b>${esc(m.displayName || m.name)}</b><span class="muted small">${esc(sub)}</span>${it.candidates[0] ? `<span class="muted small">Ähnlich: ${esc(it.candidates[0].reason)}</span>` : ""}
          <select data-gym="review" data-arg="${i}" aria-label="Übernehmen: ${esc(m.displayName || m.name)}">${opts
            .map(([v, label]) => `<option value="${esc(v)}" ${v === reviewValue(it) ? "selected" : ""}>${esc(label)}</option>`)
            .join("")}</select></div>
        </div>`;
      })
      .join("")}</div>
    <button class="btn block primary" data-act="gym-review-ok">Gym installieren</button>
    <button class="btn block" data-act="gym-review-cancel">Abbrechen</button>
  </section>`;
}

function detailHtml(g, active) {
  const S = X.S;
  const href = G.websiteHref(g.website);
  const hits = machineHits(S, S.gymQuery);
  const fact = (label, value) => `<p class="small"><span class="muted">${label}:</span> ${value}</p>`;
  const link = (text, url, external = false) =>
    url ? `<a href="${esc(url)}"${external ? ' target="_blank" rel="noopener noreferrer"' : ""}>${esc(text)}</a>` : esc(text);
  return `<section class="card">
    <div class="wo-head"><h3>${esc(g.name)}</h3><button class="linkbtn" data-act="gym-back">‹ Alle Gyms</button></div>
    <div class="gym-head">${photoHtml(g, "gym-photo gym-photo--large")}<div>
      ${g.address ? fact("Anschrift", esc(g.address)) : ""}
      ${g.contact ? fact("Kontakt", esc(g.contact)) : ""}
      ${g.phone ? fact("Telefon", link(g.phone, G.phoneHref(g.phone))) : ""}
      ${g.email ? fact("E-Mail", link(g.email, G.emailHref(g.email))) : ""}
      ${g.social ? fact("Social Media", link(g.social, G.socialHref(g.social), true)) : ""}
      ${g.member_number ? fact("Mitgliedsnummer", esc(g.member_number)) : ""}
      ${g.website ? fact("Website", href ? `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(g.website)}</a>` : esc(g.website)) : ""}
    </div></div>
    ${amenitiesViewHtml(g)}
    <div class="row-actions">
      ${g.id !== active ? `<button class="btn sm primary" data-act="gym-activate" data-arg="${esc(g.id)}">Aktiv setzen</button>` : '<span class="tag">Aktiv</span>'}
      <button class="btn sm" data-act="gym-edit" data-arg="${esc(g.id)}">Bearbeiten</button>
      ${g.package_id === G.REFERENCE_PACKAGE ? "" : `<button class="btn sm ghost danger" data-act="gym-delete" data-arg="${esc(g.id)}">Löschen</button>`}
    </div>
  </section>
  ${accessHtml(g)}
  <section class="card">
    ${filtersHtml(S)}
    <div class="field gym-pick__search"><label for="gym-q">Maschine hinzufügen</label>
      <input id="gym-q" type="search" data-gym="query" placeholder="Name, Hersteller, Muskel oder Nummer …" value="${esc(S.gymQuery ?? "")}" autocomplete="off">
      <p class="muted small card__note">Bereits trainierte Maschinen stehen oben. Bild antippen = Großansicht, Zeile antippen = auswählen, „Zum Gym“ = sofort aufnehmen. 📷 = Maschine per Foto finden.</p></div>
    <div id="gym-image" class="gs-image">${imageSearchHtml("gym")}</div>
    <div id="gym-hits">${hitsHtml(hits)}</div>
    <div id="gym-rows">${gymRowsHtml(S, g)}</div>
  </section>`;
}

/** Karte „Zutrittscode“ (1.78.0): Bild des Barcodes bzw. QR-Codes, antippen vergrößert.
 *  Seit 1.82.0 Vorder- und Rückseite: angezeigt wird die Vorderseite, Antippen dreht die Karte um;
 *  „Vergrößern“ zeigt die sichtbare Seite (mit „Umdrehen“). */
function accessHtml(g) {
  const err = X.S.gymCodeError;
  const { front, back } = G.accessCodeImages(g);
  const flipped = Boolean(back && X.S.gymCodeFlip === g.id);
  const sideHtml = (side, label, stored) => `<div class="gym-code__side">
      <b>${label}</b>
      <div class="row-actions">
        <label class="btn sm" for="gym-code-cam-${side}">Kamera</label>
        <input id="gym-code-cam-${side}" type="file" accept="image/*" capture="environment" data-gym="code" data-side="${side}" hidden>
        <label class="btn sm" for="gym-code-pick-${side}">${stored ? "Anderes Bild" : "Bild wählen"}</label>
        <input id="gym-code-pick-${side}" type="file" accept="image/*" data-gym="code" data-side="${side}" hidden>
        ${stored ? `<button class="btn sm" data-act="gym-code-crop" data-arg="${esc(g.id)}" data-side="${side}">Ausschnitt</button>` : ""}
        ${stored ? `<button class="btn sm ghost danger" data-act="gym-code-remove" data-arg="${esc(g.id)}" data-side="${side}">Entfernen</button>` : ""}
      </div>
    </div>`;
  return `<section class="card gym-code">
    <div class="wo-head"><h3>Zutrittscode</h3></div>
    ${
      front
        ? `<button class="gym-code__card${flipped ? " is-flipped" : ""}" data-act="${back ? "gym-code-flip" : "gym-code-zoom"}" data-arg="${esc(g.id)}" aria-label="${back ? (flipped ? "Karte umdrehen – Vorderseite zeigen" : "Karte umdrehen – Rückseite zeigen") : "Zutrittscode vergrößern"}">
            <span class="gym-code__inner">
              <span class="gym-code__face"><img src="${esc(front)}" alt="Zutrittscode ${esc(g.name)}"></span>
              ${back ? `<span class="gym-code__face gym-code__face--back"><img src="${esc(back)}" alt="Zutrittscode ${esc(g.name)}, Rückseite"></span>` : ""}
            </span>
          </button>
          <div class="gym-code__hint"><span class="muted small">${back ? `${flipped ? "Rückseite" : "Vorderseite"} – antippen dreht die Karte um.` : "Antippen vergrößert den Code."}</span>
            ${back ? `<button class="btn sm" data-act="gym-code-zoom" data-arg="${esc(g.id)}">Vergrößern</button>` : ""}</div>`
        : `<p class="muted small">Noch kein Zutrittscode. Fotografiere deine Mitgliedskarte bzw. den Barcode oder QR-Code oder wähle einen Screenshot aus der Studio-App – auf Wunsch Vorder- und Rückseite.</p>`
    }
    <div class="gym-code__sides">
      ${sideHtml("front", "Vorderseite", g.access_code)}
      ${sideHtml("back", "Rückseite", g.access_code_back)}
    </div>
    ${err ? `<p class="warn small">${esc(err)}</p>` : ""}
    <p class="muted small card-info">Vorderseite z. B. die Mitgliedskarte, Rückseite der Barcode – oder nur ein Bild. Vor dem Speichern wählst du den Ausschnitt (ganzes Bild, Barcode, Karte oder QR-Code). Die Bilder werden verkleinert gespeichert (längste Seite 1.600 px) und gehen mit „An den PC senden“ an den PC – nie in Studio-Pakete. Im Training öffnest du sie mit „Zutrittscode“ neben der Gym-Auswahl. Am Eingang: vergrößern und die Bildschirmhelligkeit hochdrehen.</p>
  </section>`;
}

const SIDE_LABEL = { front: "Vorderseite", back: "Rückseite" };

/** Ausschnitt wählen (neue Datei oder das gespeicherte Bild) und als Vorder- bzw. Rückseite speichern. */
async function cropAccessCode(gymId, source, side = "front") {
  const S = X.S;
  let data;
  try {
    data = await cropPhoto(source, {
      title: `Ausschnitt für den Zutrittscode – ${SIDE_LABEL[side] ?? "Vorderseite"}`,
      frames: G.ACCESS_CODE_FRAMES,
      hint: "Am besten den Code mit etwas weißem Rand.",
      maxSide: G.ACCESS_CODE_MAX_SIDE,
      maxChars: G.MAX_ACCESS_CODE_CHARS,
    });
  } catch {
    S.gymCodeError = "Das Bild konnte nicht gelesen werden.";
    return X.rerender();
  }
  if (!data) return;
  if (data.length > G.MAX_ACCESS_CODE_CHARS) {
    S.gymCodeError = "Das Bild ist zu groß – bitte einen engeren Ausschnitt wählen.";
    return X.rerender();
  }
  await storeAccessCode(gymId, data, side);
}

async function storeAccessCode(gymId, dataUrl, side = "front") {
  const S = X.S;
  const r = G.setAccessCode(S.catalog, S.gyms, gymId, dataUrl, X.uuid, new Date(), side);
  if (r.errors) {
    S.gymCodeError = Object.values(r.errors)[0];
    return X.rerender();
  }
  S.gymCodeError = null;
  if (side === "back" && !dataUrl) S.gymCodeFlip = null;
  await persist();
  X.toast(dataUrl ? `${SIDE_LABEL[side]} gespeichert.` : `${SIDE_LABEL[side]} entfernt.`);
  X.rerender();
}

/** Zutrittscode vergrößert zeigen (mit „Umdrehen“, wenn es eine Rückseite gibt). */
function zoomAccessCode(g, startBack = false) {
  const { front, back } = G.accessCodeImages(g);
  if (front) openImageZoom(front, `Zutrittscode ${g.name}`, undefined, { back, startBack });
  return Boolean(front);
}

/**
 * Maschinen für „Maschine hinzufügen“ (seit 1.146.0 wie am PC 1.0.216, `D.gymMachinePick`):
 * Filter nach Hersteller und Muskelgruppe, alle Treffer, bereits trainierte zuerst, Maschinen im
 * Gym markiert. Daten je Katalog einmal aufbereitet.
 */
let pickCache = { catalog: null, workouts: null, local: null, pick: [], trained: new Map() };
function pickData(S) {
  if (pickCache.catalog === S.catalog && pickCache.workouts === S.workouts && pickCache.local === S.localExercises) return pickCache;
  const active = S.catalog.machines.filter((m) => !m.archived);
  const exByMachine = new Map();
  for (const e of allExercises(S.catalog, S.localExercises ?? [])) {
    if (!e.machine_id || e.archived) continue;
    exByMachine.set(e.machine_id, [...(exByMachine.get(e.machine_id) ?? []), e.id]);
  }
  const trained = new Map();
  for (const [id, ids] of exByMachine) {
    const n = usageOf(S.catalog, S.workouts ?? [], ids).count;
    if (n > 0) trained.set(id, n);
  }
  const pick = active.map((m) => ({
    id: m.id,
    displayName: String(m.display_name ?? ""),
    name: String(m.name ?? ""),
    manufacturer: String(m.manufacturer ?? ""),
    series: String(m.series ?? ""),
    muscleGroups: machineMuscles(m).map(String),
    keywords: [],
    exact: [m.gym_number, m.article_number].map((x) => String(x ?? "").trim()).filter(Boolean),
    // für die Filter Art, Bauart und Bewegungsmuster (1.188.0, wie PC 1.0.257)
    category: String(m.category ?? ""),
    machineType: String(m.machine_type ?? ""),
  }));
  pickCache = { catalog: S.catalog, workouts: S.workouts, local: S.localExercises, pick, trained };
  return pickCache;
}

/** Filter der Maschinenauswahl: Kennung im Feld → Schlüssel im Zustand (1.146.0; Art, Bauart, Muster, Nutzung seit 1.188.0). */
const FILTER_KEYS = { maker: "gymMaker", muscle: "gymMuscle", kind: "gymKind", build: "gymBuild", pattern: "gymPattern", usage: "gymUsage" };

/** Gesetzte Filter (ohne Suchtext) im Format von `D.gymMachinePick.PickFilter`. */
function currentFilter(S, query = "") {
  return {
    query,
    manufacturer: S.gymMaker ?? "",
    muscle: S.gymMuscle ?? "",
    kind: S.gymKind ?? "",
    build: S.gymBuild ?? "",
    pattern: S.gymPattern ?? "",
    usage: S.gymUsage ?? "",
  };
}

function filtersHtml(S) {
  const P = D.gymMachinePick;
  const { manufacturers, muscles, builds, patterns } = P.pickChoices(pickData(S).pick);
  const opt = (x, value) => (typeof x === "string" ? [x, x] : x);
  const sel = (key, label, all, list, value) => `<label class="field"><span class="muted small">${label}</span><select data-gym="${key}">
    <option value="">${all}</option>${list
      .map((x) => {
        const [v, text] = opt(x, value);
        return `<option value="${esc(v)}" ${v === value ? "selected" : ""}>${esc(text)}</option>`;
      })
      .join("")}</select></label>`;
  const kinds = Object.entries(P.KIND_LABELS);
  const usage = [
    ["used", "Schon trainiert"],
    ["unused", "Noch nie trainiert"],
  ];
  const any = P.hasFilter(currentFilter(S));
  return `<div class="grid2 gym-pick__filters">
    ${sel("kind", "Cardio / Kraft", "Cardio und Kraft", kinds, S.gymKind ?? "")}
    ${sel("build", "Bauart", "Alle Bauarten", builds, S.gymBuild ?? "")}
    ${sel("muscle", "Muskelgruppe", "Alle Muskelgruppen", muscles, S.gymMuscle ?? "")}
    ${sel("pattern", "Bewegungsmuster", "Alle Bewegungen", patterns, S.gymPattern ?? "")}
    ${sel("maker", "Hersteller", "Alle Hersteller", manufacturers, S.gymMaker ?? "")}
    ${sel("usage", "Nutzung", "Alle", usage, S.gymUsage ?? "")}
  </div><div id="gym-filter-reset">${resetHtml(any)}</div>`;
}

const resetHtml = (any) => (any ? `<button class="linkbtn small" data-act="gym-filter-reset">Filter zurücksetzen</button>` : "");

/** Nach einer Änderung von Suche oder Filter: Treffer, Liste des Gyms und „Filter zurücksetzen“ neu zeichnen. */
function refreshPick(S) {
  const set = (id, html) => {
    const box = document.getElementById(id);
    if (box) box.innerHTML = html;
  };
  set("gym-hits", hitsHtml(machineHits(S, S.gymQuery)));
  const g = G.gymList(S.catalog, S.gyms).find((x) => x.id === S.gymSel);
  if (g) set("gym-rows", gymRowsHtml(S, g));
  set("gym-filter-reset", resetHtml(D.gymMachinePick.hasFilter(currentFilter(S))));
}

function machineHits(S, query) {
  const q = String(query ?? "").trim();
  // Vorschläge der Bildersuche (1.207.0), solange nichts ins Feld getippt ist
  const fromImage = q ? null : imageSearchIds("gym");
  if (fromImage) {
    const numbers = new Map(G.gymEntries(S.catalog, S.gyms, S.gymSel).map((e) => [e.machine_id, String(e.number ?? "").trim() || null]));
    const { pick, trained } = pickData(S);
    const byId = new Map(S.catalog.machines.map((m) => [m.id, m]));
    return D.gymMachinePick.pickByIds(pick, fromImage, trained, numbers).map((o) => ({ ...o, m: byId.get(o.id), here: o.inGym, fromImage: true }));
  }
  const filter = currentFilter(S, q);
  // ein einzelnes Zeichen (außer Ziffern) wäre fast die ganze Datenbank – „Po“ (zwei Zeichen) geht
  if (!D.gymMachinePick.hasFilter(filter) && q.length < 2 && !/^\d+$/.test(q)) return [];
  const numbers = new Map(G.gymEntries(S.catalog, S.gyms, S.gymSel).map((e) => [e.machine_id, String(e.number ?? "").trim() || null]));
  const { pick, trained } = pickData(S);
  const byId = new Map(S.catalog.machines.map((m) => [m.id, m]));
  return D.gymMachinePick.pickList(pick, filter, trained, numbers).map((o) => ({ ...o, m: byId.get(o.id), here: o.inGym }));
}

/** Maschinen des Gyms, mit denselben Filtern wie die Auswahl (1.188.0). */
function gymRows(S, g) {
  const byId = new Map(S.catalog.machines.map((m) => [m.id, m]));
  const all = G.gymEntries(S.catalog, S.gyms, g.id)
    .map((e) => ({ e, m: byId.get(e.machine_id) }))
    .filter((r) => r.m && !r.m.archived)
    .sort((a, b) => G.numberCompare(a.e.number, b.e.number) || String(a.m.display_name).localeCompare(String(b.m.display_name), "de"));
  const filter = currentFilter(S);
  if (!D.gymMachinePick.hasFilter(filter)) return { all, rows: all };
  const { pick, trained } = pickData(S);
  const pickById = new Map(pick.map((p) => [p.id, p]));
  const rows = all.filter((r) => {
    const p = pickById.get(r.m.id);
    return p && D.gymMachinePick.matchesFilter(p, filter, trained);
  });
  return { all, rows };
}

/** Sortierung der Gym-Maschinen (seit 1.211.0 wie PC 1.0.278): Muskelgruppe, A–Z oder Nr. */
const SORT_KEY = "lifespan.gymSort";
function gymSort() {
  try {
    const v = localStorage.getItem(SORT_KEY);
    return v === "alpha" || v === "number" ? v : "muscle";
  } catch {
    return "muscle";
  }
}

const orderMachine = (S, e, m) => ({
  id: m.id,
  name: m.name ?? m.display_name,
  displayName: m.display_name,
  manufacturer: m.manufacturer ?? "",
  muscleGroups: machineMuscles(m),
  number: String(e.number ?? "").trim() || null,
  focus: (S.catalog.focus?.machines?.[m.id] ?? []).map(([muscle, percent]) => ({ muscle, percent })),
  category: m.category ?? "",
  machineType: m.machine_type ?? "",
});

function gymTileHtml(S, e, m) {
  const note = String(e.note ?? "").trim();
  const open = S.gymNoteOpen === m.id;
  const maker = [m.manufacturer, m.series].filter(Boolean).join(" · ");
  return `<div class="gym-mtile${note ? " has-note" : ""}">
            <span class="gym-mtile__img">${thumbButton(m.id, m.display_name)}</span>
            <span class="gym-mtile__body"><b>${esc(m.display_name)}</b>${maker ? `<span class="muted small">${esc(maker)}</span>` : ""}
              <label class="gym-mtile__no"><span class="muted small">Nr.</span><input aria-label="Nummer ${esc(m.display_name)}" data-gym="number" data-arg="${esc(m.id)}" value="${esc(e.number ?? "")}" maxlength="40"></label></span>
            <span class="gym-mtile__acts">
              <button class="linkbtn gym-mtile__notebtn${note ? " is-set" : ""}" data-act="gym-note-toggle" data-arg="${esc(m.id)}" aria-expanded="${open}" aria-label="Notiz ${esc(m.display_name)} ${note ? "anzeigen und bearbeiten" : "hinzufügen"}">📝</button>
              <button class="linkbtn" data-act="gym-remove" data-arg="${esc(m.id)}" aria-label="${esc(m.display_name)} aus dem Gym nehmen">✕</button>
            </span>
            ${open ? `<input class="gym-mtile__noteinput" aria-label="Notiz ${esc(m.display_name)}" data-gym="note" data-arg="${esc(m.id)}" value="${esc(e.note ?? "")}" maxlength="500" placeholder="Notiz, z. B. OG hinten links">` : ""}
          </div>`;
}

// ------------------------------------------------------------------ Maschinenliste als PDF (1.229.0, wie PC 1.0.298)

const PDF_BESTS_KEY = "lifespan.gymPdf.bests";
const pdfBests = () => {
  try {
    return localStorage.getItem(PDF_BESTS_KEY) === "1";
  } catch {
    return false;
  }
};
// Auswahl der Angaben (1.300.0, wie PC 1.0.360): gleiche Schlüssel wie am PC
const PDF_FIELDS_KEY = "lifespan.gymPdf.fields";
const pdfFields = () => {
  const P = D.gymMachinePdf;
  try {
    const raw = localStorage.getItem(PDF_FIELDS_KEY);
    if (raw) return P.parseGymPdfFields(raw);
    return { ...P.parseGymPdfFields(null), bests: pdfBests() };
  } catch {
    return P.parseGymPdfFields(null);
  }
};
// Sortierung nur fürs PDF (1.396.3, wie PC 1.0.495)
const PDF_SORT_KEY = "lifespan.gymPdf.sort";
const pdfSort = () => {
  try {
    return D.gymMachineOrder.parseGymPdfSort(localStorage.getItem(PDF_SORT_KEY));
  } catch {
    return "list";
  }
};
const pdfState = () => (X.S.gymPdf ??= { busy: null, message: null, pdf: null, gymId: null });

function gymPdfHtml(g, count) {
  if (!count) return "";
  const st = pdfState();
  const mine = st.gymId === g.id;
  return `<div class="gym-pdf">
      <div class="gym-pdf__row"><button class="btn sm" data-act="gym-pdf" data-arg="${esc(g.id)}" ${st.busy ? "disabled" : ""}>Maschinenliste als PDF</button></div>
      <label class="field gym-pdf__sort"><span>Sortierung im PDF</span><select data-gym="pdfsort">${D.gymMachineOrder.GYM_PDF_SORTS.map((s) => `<option value="${esc(s.id)}" ${s.id === pdfSort() ? "selected" : ""}>${esc(s.label)}</option>`).join("")}</select></label>
      <fieldset class="gym-pdf__fields"><legend>Im PDF anzeigen</legend>${(() => {
        const f = pdfFields();
        return D.gymMachinePdf.GYM_PDF_FIELDS.map(({ key, label }) => `<label class="toggle"><input type="checkbox" data-gym="pdffield" data-arg="${esc(key)}" ${f[key] ? "checked" : ""}> ${esc(label)}</label>`).join("");
      })()}</fieldset>
      ${mine && st.busy ? `<p class="muted small">${esc(st.busy)}</p>` : ""}
      ${mine && st.message ? `<p class="${st.message.tone === "error" ? "warn" : "muted"} small">${esc(st.message.text)}</p>` : ""}
      ${mine && st.pdf ? `<a class="btn blue block" href="${st.pdf.url}" download="${esc(st.pdf.name)}">${esc(st.pdf.name)}</a>` : ""}
    </div>`;
}

/** Bild (Objekt-URL) als JPEG fürs PDF, höchstens 360 px; null, wenn es nicht geht. */
export async function jpegPdfImage(url, max = 360) {
  try {
    const blob = await (await fetch(url)).blob();
    const bmp = await createImageBitmap(blob);
    const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const width = Math.max(1, Math.round(bmp.width * scale));
    const height = Math.max(1, Math.round(bmp.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(bmp, 0, 0, width, height);
    bmp.close?.();
    const jpeg = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.82));
    return jpeg ? { width, height, data: new Uint8Array(await jpeg.arrayBuffer()), format: "jpeg" } : null;
  } catch {
    return null;
  }
}

async function createGymPdf(gymId) {
  const S = X.S;
  const g = G.gymList(S.catalog, S.gyms).find((x) => x.id === gymId);
  const st = pdfState();
  if (st.pdf) URL.revokeObjectURL(st.pdf.url);
  Object.assign(st, { gymId, pdf: null, message: null, busy: "Einstellungen und Bestwerte werden gesammelt …" });
  X.rerender();
  try {
    if (!g) throw new Error("Das Gym wurde nicht gefunden.");
    const { all } = gymRows(S, g);
    const sort = D.gymMachineOrder.resolveGymPdfSort(pdfSort(), gymSort());
    const groups = D.gymMachineOrder.orderGymMachines(all, ({ e, m }) => orderMachine(S, e, m), sort);
    const fields = pdfFields();
    const withBests = fields.bests;
    if (!D.gymMachinePdf.GYM_PDF_FIELDS.some(({ key }) => fields[key])) throw new Error("Bitte mindestens eine Angabe für das PDF anhaken.");
    const ids = new Set(all.map((r) => r.m.id));
    const atMachine = new Map();
    for (const e of allExercises(S.catalog, S.localExercises ?? [])) {
      if (!e.machine_id || e.archived || !ids.has(e.machine_id)) continue;
      atMachine.set(e.machine_id, [...(atMachine.get(e.machine_id) ?? []), { id: e.id, name: String(e.name ?? ""), category: e.category ?? "strength" }]);
    }
    const logBy = new Map();
    if (withBests) for (const s of O.setLog(buildDb())) logBy.set(s.exerciseId, [...(logBy.get(s.exerciseId) ?? []), s]);
    const images = new Map();
    let n = 0;
    for (const id of fields.image ? ids : []) {
      n += 1;
      st.busy = `Bilder werden vorbereitet (${n} von ${ids.size}) …`;
      if (n % 10 === 1) X.rerender();
      const url = await imageUrl(id);
      images.set(id, url ? await jpegPdfImage(url) : null);
    }
    st.busy = "PDF wird erstellt …";
    X.rerender();
    const P = D.gymMachinePdf;
    const now = new Date();
    const bytes = P.gymMachinesToPdf({
      gymName: g.name,
      address: String(g.address ?? "").trim() || null,
      createdAt: `${D.formatDate(appDay())}, ${now.toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" })}`,
      withBests,
      fields,
      sortText: D.gymMachineOrder.gymPdfSortText(sort),
      groups: groups.map((gr) => ({
        label: gr.label,
        entries: gr.items.map(({ e, m }) => {
          const d = P.machineDetails(
            atMachine.get(m.id) ?? [],
            (id) => {
              const l = lastSessionFor(S.catalog, S.workouts ?? [], id);
              return l ? { date: l.date, settings: l.settings } : null;
            },
            (id) => logBy.get(id) ?? [],
          );
          return {
            number: String(e.number ?? "").trim() || null,
            name: String(m.display_name ?? m.name ?? ""),
            maker: [m.manufacturer, m.series].filter(Boolean).join(" · "),
            machineNote: String(m.notes ?? "").trim() || null,
            gymNote: String(e.note ?? "").trim() || null,
            settings: d.settings,
            bests: d.bests,
            image: images.get(m.id) ?? null,
          };
        }),
      })),
    });
    const name = `${P.gymPdfFileName(g.name, appDay())}.pdf`;
    const blob = new Blob([bytes], { type: "application/pdf" });
    const file = new File([blob], name, { type: "application/pdf" });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: name });
        st.message = { tone: "ok", text: `„${name}“ weitergegeben.` };
        return;
      } catch (e) {
        if (e.name === "AbortError") {
          st.message = { tone: "ok", text: "Abgebrochen." };
          return;
        }
      }
    }
    st.pdf = { url: URL.createObjectURL(blob), name };
    st.message = { tone: "ok", text: "Das PDF ist bereit – zum Öffnen oder Sichern antippen:" };
  } catch (e) {
    st.message = { tone: "error", text: e?.message ?? String(e) };
  } finally {
    st.busy = null;
    X.rerender();
  }
}

function gymRowsHtml(S, g) {
  const { all, rows } = gymRows(S, g);
  const head = `<div class="wo-head"><h3>Maschinen (${rows.length === all.length ? all.length : `${rows.length} von ${all.length}`})</h3></div>${gymPdfHtml(g, all.length)}`;
  if (!all.length) return `${head}<p class="empty">Noch keine Maschinen – unten suchen und antippen.</p>`;
  if (!rows.length) return `${head}<p class="muted small">Keine Maschine dieses Gyms passt zu den Filtern.</p>`;
  const sort = gymSort();
  const seg = `<div class="segmented gym-sort" role="group" aria-label="Sortierung der Maschinen">${D.gymMachineOrder.GYM_SORTS.map(
    (o) => `<button data-act="gym-sort" data-arg="${o.id}" class="${sort === o.id ? "is-active" : ""}" aria-pressed="${sort === o.id}">${esc(o.label)}</button>`,
  ).join("")}</div>`;
  const groups = D.gymMachineOrder.orderGymMachines(rows, ({ e, m }) => orderMachine(S, e, m), sort);
  return `${head}${seg}${groups
    .map(
      (gr) => `${gr.label ? `<h4 class="gym-grid-title">${esc(gr.label)} <span class="muted small">${gr.items.length}</span></h4>` : ""}<div class="gym-grid">${gr.items
        .map(({ e, m }) => gymTileHtml(S, e, m))
        .join("")}</div>`,
    )
    .join("")}`;
}

function hitsHtml(hits) {
  const S = X.S;
  const image = !String(S.gymQuery ?? "").trim() ? imageSearchIds("gym") : null;
  if (!hits.length) {
    if (image) return `<p class="muted small">Keine Maschine passt sicher – tippe oben einen Begriff von Google an.</p>`;
    return String(S.gymQuery ?? "").trim() || D.gymMachinePick.hasFilter(currentFilter(S)) ? `<p class="muted small">Keine Treffer.</p>` : "";
  }
  const picked = new Set(S.gymPicked ?? []);
  const bar = `<div class="gym-pick__bar"><span class="muted small">${image ? "Vorschläge aus der Bildersuche · " : ""}${hits.length} Treffer${picked.size ? ` · ${picked.size} ausgewählt` : ""}</span>
    <button class="btn sm primary" data-act="gym-add-picked" ${picked.size ? "" : "disabled"}>${picked.size ? `${picked.size} hinzufügen` : "Antippen zum Auswählen"}</button></div>`;
  const rows = hits
    .map(({ m, here, number, trained, id }) => {
      const sub = [m.manufacturer, m.series].filter(Boolean).join(" · ");
      const on = picked.has(id);
      const leave = here && S.gymLeave === id;
      const tags = `${trained > 0 ? `<span class="gym-pick__tag gym-pick__tag--trained">✓ ${trained}× trainiert</span>` : `<span class="gym-pick__tag">noch nicht trainiert</span>`}${here ? `<span class="gym-pick__tag gym-pick__tag--in">steht schon im Gym${number ? ` (Nr. ${esc(number)})` : ""}</span>` : ""}`;
      return `<div class="gym-pick__row${here && !leave ? " is-here" : ""}${on ? " is-checked" : ""}"><span class="gym-pick__img">${thumbButton(m.id, m.display_name)}</span>
        <button class="gym-pick__main" data-act="${here ? "gym-has" : "gym-pick"}" data-arg="${esc(id)}" aria-pressed="${on || (here && !leave)}">
          <span class="gym-pick__box" aria-hidden="true">${(here && !leave) || on ? "✓" : ""}</span>
          <span class="main"><b>${esc(m.display_name)}</b><span class="muted small">${esc(sub)}</span><span class="gym-pick__tags">${tags}</span></span></button>
        ${leave ? `<div class="gym-pick__leave"><p class="small">Aus dem Gym nehmen?${number ? ` Die Nummer ${esc(number)} geht verloren.` : ""}</p><button class="btn sm danger" data-act="gym-leave-yes" data-arg="${esc(id)}">Herausnehmen</button> <button class="btn sm" data-act="gym-has" data-arg="${esc(id)}">Abbrechen</button></div>` : ""}
        ${here ? "" : `<button class="btn sm gym-pick__add-one" data-act="gym-add" data-arg="${esc(id)}" aria-label="${esc(m.display_name)} zum Gym hinzufügen">+ Zum Gym</button>`}</div>`;
    })
    .join("");
  return `${bar}<div class="gym-pick__list">${rows}</div>`;
}

function editorHtml(d) {
  const err = X.S.gymErrors ?? {};
  const f = (key, label, extra = "") => `<div class="field"><label for="ge-${key}">${label}</label>
    <input id="ge-${key}" data-gymf="${key}" value="${esc(d[key] ?? "")}" ${extra}>${err[key] ? `<p class="warn small">${esc(err[key])}</p>` : ""}</div>`;
  return `<section class="card" ${autoAttrs("gym", d.id ? "edit" : "new")}>
    <div class="wo-head"><h3>${d.id ? "Gym bearbeiten" : "Neues Gym"}</h3></div>
    ${f("name", "Name", 'maxlength="120" required placeholder="z. B. John Reed Wien Mitte"')}
    ${f("address", "Anschrift", 'maxlength="300"')}
    ${f("contact", "Kontakt", 'maxlength="300" placeholder="Ansprechperson, Öffnungszeiten …"')}
    ${f("phone", "Telefon", 'maxlength="40" type="tel" inputmode="tel" placeholder="z. B. +43 1 234 56 78"')}
    ${f("email", "E-Mail", 'maxlength="200" type="email" inputmode="email" placeholder="z. B. info@studio.at"')}
    ${f("social", "Social Media", 'maxlength="300" placeholder="z. B. instagram.com/studio oder @studio"')}
    ${f("member_number", "Mitgliedsnummer", 'maxlength="60"')}
    ${f("website", "Website", 'maxlength="300" inputmode="url" placeholder="z. B. dasgym.at"')}
    <div class="gym-head">${photoHtml(d, "gym-photo gym-photo--large")}<div>
      <label class="btn sm" for="ge-photo">${d.photo ? "Anderes Foto" : "Foto aufnehmen oder wählen"}</label>
      <input id="ge-photo" type="file" accept="image/*" data-gym="photo" data-autosave-skip hidden>
      ${d.photo ? '<button class="btn sm ghost" data-act="gym-photo-crop" aria-label="Ausschnitt ändern" title="Ausschnitt ändern">✎</button> <button class="linkbtn" data-act="gym-photo-remove" data-autosave-click>Foto entfernen</button>' : ""}
      <p class="muted small">Du wählst den Ausschnitt; das Bild wird verkleinert gespeichert.</p>
      ${err.photo ? `<p class="warn small">${esc(err.photo)}</p>` : ""}
    </div></div>
    ${amenitiesEditorHtml(d, err)}
    ${autoSaveHtml("gym-save", { mode: d.id ? "edit" : "new", note: d.id ? "Änderungen werden automatisch gespeichert." : "Wird automatisch gespeichert, sobald ein Name eingetragen ist." })}
    <div class="row-actions">
      <button class="btn" data-act="gym-cancel">${d.id ? "Fertig" : "Abbrechen"}</button>
    </div>
  </section>`;
}

// ------------------------------------------------------------------ Ausstattung (1.189.0, wie PC 1.0.257)

/** Formularteil „Ausstattung“: Gruppen mit Häkchen (eingeklappt, mit Anzahl) und „Sonstiges“. */
function amenitiesEditorHtml(d, err) {
  const A = D.gymAmenities;
  const value = d.amenities ?? [];
  const known = new Set(A.AMENITY_GROUPS.flatMap((g) => g.items.map((i) => i.key)));
  const box = (key, label) => `<label class="gym-amen__item"><input type="checkbox" data-gymam="${esc(key)}" ${value.includes(key) ? "checked" : ""}><span>${esc(label)}</span></label>`;
  const groups = A.AMENITY_GROUPS.map((g) => `<fieldset class="gym-amen__group"><legend>${esc(g.label)}</legend>${g.items.map((i) => box(i.key, i.label)).join("")}</fieldset>`);
  const unknown = value.filter((k) => !known.has(k));
  if (unknown.length) groups.push(`<fieldset class="gym-amen__group"><legend>Weitere</legend>${unknown.map((k) => box(k, A.amenityLabel(k))).join("")}</fieldset>`);
  const open = value.length > 0 || String(d.amenities_note ?? "").trim() !== "";
  return `<details class="gym-amen"${open ? " open" : ""}>
    <summary><b>Ausstattung</b> <span class="muted small">${value.length ? `${value.length} abgehakt` : "noch nichts abgehakt"}</span></summary>
    ${err.amenities ? `<p class="warn small">${esc(err.amenities)}</p>` : ""}
    ${groups.join("")}
    <div class="field"><label for="ge-amenities_note">Sonstiges</label>
      <textarea id="ge-amenities_note" data-gymf="amenities_note" maxlength="500" rows="2" placeholder="z. B. Sauna nur bis 21 Uhr">${esc(d.amenities_note ?? "")}</textarea>
      ${err.amenities_note ? `<p class="warn small">${esc(err.amenities_note)}</p>` : ""}</div>
  </details>`;
}

/** Abgehakte Ausstattung in der Gym-Ansicht (nichts, wenn nichts abgehakt ist). */
function amenitiesViewHtml(g) {
  const groups = D.gymAmenities.amenitiesByGroup(G.amenitiesOf(g));
  if (!groups.length && !g.amenities_note) return "";
  return `<div class="gym-amen-view"><b>Ausstattung</b>${groups
    .map((x) => `<div class="gym-amen-view__group"><span class="muted small">${esc(x.label)}</span><div class="gym-amen-view__chips">${x.items.map((i) => `<span class="tag">${esc(i.label)}</span>`).join("")}</div></div>`)
    .join("")}${g.amenities_note ? `<p class="small">Sonstiges: ${esc(g.amenities_note)}</p>` : ""}</div>`;
}

/** Filter der Gym-Liste nach Ausstattung (Punkte, die bei mindestens einem Gym abgehakt sind). */
function amenityFilterHtml(list) {
  const A = D.gymAmenities;
  const choices = A.amenityChoices(list.map((g) => ({ amenities: G.amenitiesOf(g) })));
  if (!choices.length) return "";
  const wanted = X.S.gymAmenWanted ?? [];
  return `<details class="gym-amen-filter"${wanted.length ? " open" : ""}><summary>Nach Ausstattung filtern${wanted.length ? ` <span class="muted small">(${wanted.length} gewählt)</span>` : ""}</summary>
    <div class="gym-amen-view__chips">${choices
      .map((c) => `<button class="chip${wanted.includes(c.key) ? " on" : ""}" data-act="gym-amen-filter" data-arg="${esc(c.key)}" aria-pressed="${wanted.includes(c.key)}">${esc(c.label)}</button>`)
      .join("")}${wanted.length ? `<button class="linkbtn small" data-act="gym-amen-filter-reset">Filter zurücksetzen</button>` : ""}</div></details>`;
}

/** Ausschnitt wählen (Datei oder vorhandenes Foto) und ins Formular übernehmen. */
async function choosePhoto(source) {
  const S = X.S;
  try {
    const url = await cropPhoto(source, { title: "Ausschnitt für das Gym-Foto" });
    if (!url || !S.gymEdit) return;
    S.gymEdit.photo = url;
    autosaveNow("gym");
    S.gymErrors = { ...(S.gymErrors ?? {}), photo: undefined };
    X.rerender();
  } catch {
    X.toast("Das Bild konnte nicht gelesen werden.", true);
  }
}

const toDraft = (g) => ({
  id: g?.id ?? null,
  name: g?.name ?? "",
  address: g?.address ?? "",
  contact: g?.contact ?? "",
  phone: g?.phone ?? "",
  email: g?.email ?? "",
  social: g?.social ?? "",
  member_number: g?.member_number ?? "",
  website: g?.website ?? "",
  photo: g?.photo ?? null,
  // Zutrittscode (1.78.0): bleibt beim Bearbeiten erhalten, geändert wird er in seiner Karte
  access_code: g?.access_code ?? null,
  // Rückseite (1.82.0): bleibt beim Bearbeiten ebenfalls erhalten
  access_code_back: g?.access_code_back ?? null,
  // Ausstattung (1.189.0, wie PC 1.0.257)
  amenities: G.amenitiesOf(g),
  amenities_note: g?.amenities_note ?? "",
});

export const gymsActions = {
  "gym-share": () => void shareGyms(),
  "gym-review-ok": async () => {
    const r = X.S.gymReview;
    if (!r) return;
    try {
      await finishInstall(r.pkgs, r.items);
    } catch (e) {
      X.toast(e.message || "Installieren ging nicht.", true);
    }
  },
  "gym-review-cancel": () => {
    X.S.gymReview = null;
    X.rerender();
  },
  "gym-pkg": async (el) => {
    const S = X.S;
    const file = el.dataset.arg;
    if (!/^[a-z0-9-]+\.json$/.test(file ?? "")) return;
    S.gymPkgBusy = true;
    X.rerender();
    try {
      const res = await fetch(`studios/${file}`, { cache: "no-cache" });
      if (!res.ok) throw new Error();
      await installFromText(await res.text());
    } catch {
      X.toast("Das Studio-Paket konnte nicht geladen werden (offline?).", true);
    } finally {
      S.gymPkgBusy = false;
      X.rerender();
    }
  },
  "gym-new": () => {
    X.S.gymEdit = toDraft(null);
    X.S.gymErrors = {};
    X.rerender();
  },
  "gym-open": (el) => {
    X.S.gymSel = el.dataset.arg;
    X.S.gymQuery = "";
    X.S.gymCodeError = null;
    X.rerender();
  },
  "gym-back": () => {
    X.S.gymSel = null;
    X.rerender();
  },
  "gym-amen-filter": (el) => {
    X.S.gymAmenWanted = D.gymAmenities.toggleAmenity(X.S.gymAmenWanted ?? [], el.dataset.arg);
    X.rerender();
  },
  "gym-amen-filter-reset": () => {
    X.S.gymAmenWanted = [];
    X.rerender();
  },
  "gym-filter-reset": () => {
    for (const k of Object.values(FILTER_KEYS)) X.S[k] = "";
    X.rerender();
  },
  "gym-edit": (el) => {
    const g = G.gymList(X.S.catalog, X.S.gyms).find((x) => x.id === el.dataset.arg);
    X.S.gymEdit = toDraft(g);
    X.S.gymErrors = {};
    X.rerender();
  },
  "gym-cancel": () => {
    X.S.gymEdit = null;
    X.rerender();
  },
  "gym-photo-crop": () => {
    if (X.S.gymEdit?.photo) void choosePhoto(X.S.gymEdit.photo);
  },
  "gym-photo-remove": () => {
    X.S.gymEdit.photo = null;
    X.rerender();
  },
  "gym-save": async () => {
    const S = X.S;
    const r = G.saveGym(S.catalog, S.gyms, S.gymEdit, X.uuid);
    if (r.errors) {
      S.gymErrors = r.errors;
      return X.rerender();
    }
    await persist();
    // Sofort speichern (1.131.0): Editor bleibt offen und bearbeitet das gespeicherte Gym
    S.gymEdit = S.autosaving ? { ...S.gymEdit, id: r.row.id } : null;
    S.gymErrors = null;
    S.gymSel = r.row.id;
    X.toast(`„${r.row.name}“ gespeichert.`);
    X.rerender();
  },
  "gym-delete": async (el) => {
    if (!X.confirmTwice(el, "Nochmal tippen: löschen")) return;
    const r = G.removeGym(X.S.catalog, X.S.gyms, el.dataset.arg);
    if (r.error) return X.toast(r.error, true);
    await persist();
    X.S.gymSel = null;
    X.toast("Gym gelöscht.");
    X.rerender();
  },
  "gym-activate": async (el) => {
    X.S.gyms.active = el.dataset.arg;
    await persist();
    X.rerender();
  },
  "gym-add": async (el) => {
    const S = X.S;
    const m = S.catalog.machines.find((x) => x.id === el.dataset.arg);
    G.addMachines(S.catalog, S.gyms, S.gymSel, [el.dataset.arg], X.uuid);
    await persist();
    S.gymPicked = (S.gymPicked ?? []).filter((id) => id !== el.dataset.arg);
    X.toast(`„${m?.display_name ?? "Maschine"}“ aufgenommen.`);
    // gesuchte Liste bleibt stehen, damit gleich die nächste Maschine dazukommen kann
    refreshPick(S);
  },
  // Mehrfachauswahl (1.146.0): antippen merkt die Maschine, „N hinzufügen“ nimmt alle auf
  "gym-pick": (el) => {
    const S = X.S;
    const set = new Set(S.gymPicked ?? []);
    if (set.has(el.dataset.arg)) set.delete(el.dataset.arg);
    else set.add(el.dataset.arg);
    S.gymPicked = [...set];
    const box = document.getElementById("gym-hits");
    if (box) box.innerHTML = hitsHtml(machineHits(S, S.gymQuery));
    else X.rerender();
  },
  "gym-add-picked": async () => {
    const S = X.S;
    const ids = (S.gymPicked ?? []).filter((id) => !G.gymEntries(S.catalog, S.gyms, S.gymSel).some((e) => e.machine_id === id));
    if (!ids.length) return;
    G.addMachines(S.catalog, S.gyms, S.gymSel, ids, X.uuid);
    await persist();
    S.gymPicked = [];
    X.toast(`${ids.length} ${ids.length === 1 ? "Maschine" : "Maschinen"} aufgenommen.`);
    X.rerender();
  },
  // Treffer, der schon im Gym steht: Haken weg = Rückfrage zum Herausnehmen (1.400.0), nochmal tippen = doch nicht
  "gym-has": (el) => {
    const S = X.S;
    S.gymLeave = S.gymLeave === el.dataset.arg ? null : el.dataset.arg;
    const box = document.getElementById("gym-hits");
    if (box) box.innerHTML = hitsHtml(machineHits(S, S.gymQuery));
    else X.rerender();
  },
  "gym-leave-yes": async (el) => {
    const S = X.S;
    const m = S.catalog.machines.find((x) => x.id === el.dataset.arg);
    G.removeMachine(S.catalog, S.gyms, S.gymSel, el.dataset.arg);
    S.gymLeave = null;
    await persist();
    X.toast(`„${m?.display_name ?? "Maschine"}“ aus dem Gym genommen.`);
    refreshPick(S);
  },
  "gym-pdf": (el) => {
    if (pdfState().busy) return;
    void createGymPdf(el.dataset.arg);
  },
  "gym-sort": (el) => {
    try {
      localStorage.setItem(SORT_KEY, el.dataset.arg);
    } catch {
      // nur für diese Sitzung
    }
    X.rerender();
  },
  "gym-note-toggle": (el) => {
    X.S.gymNoteOpen = X.S.gymNoteOpen === el.dataset.arg ? null : el.dataset.arg;
    X.rerender();
    if (X.S.gymNoteOpen) document.querySelector(`.gym-mtile__noteinput[data-arg="${CSS.escape(el.dataset.arg)}"]`)?.focus();
  },
  "gym-remove": async (el) => {
    G.removeMachine(X.S.catalog, X.S.gyms, X.S.gymSel, el.dataset.arg);
    await persist();
    X.rerender();
  },
  "gym-code-zoom": (el) => {
    const g = G.gymList(X.S.catalog, X.S.gyms).find((x) => x.id === el.dataset.arg);
    if (g) zoomAccessCode(g, X.S.gymCodeFlip === g.id);
  },
  "gym-code-flip": (el) => {
    X.S.gymCodeFlip = X.S.gymCodeFlip === el.dataset.arg ? null : el.dataset.arg;
    // ohne Neuzeichnen, damit die Drehung sichtbar abläuft
    el.classList.toggle("is-flipped", X.S.gymCodeFlip === el.dataset.arg);
    const on = X.S.gymCodeFlip === el.dataset.arg;
    el.setAttribute("aria-label", on ? "Karte umdrehen – Vorderseite zeigen" : "Karte umdrehen – Rückseite zeigen");
    const hint = el.parentElement?.querySelector(".gym-code__hint .muted");
    if (hint) hint.textContent = `${on ? "Rückseite" : "Vorderseite"} – antippen dreht die Karte um.`;
  },
  "gym-code-crop": async (el) => {
    const g = G.gymList(X.S.catalog, X.S.gyms).find((x) => x.id === el.dataset.arg);
    const side = el.dataset.side === "back" ? "back" : "front";
    const img = side === "back" ? g?.access_code_back : g?.access_code;
    if (img) await cropAccessCode(g.id, img, side);
  },
  // Training (1.80.0): Code des in der Auswahl gewählten Gyms zeigen
  "gym-code-show": (el) => {
    const id = document.getElementById(el.dataset.arg)?.value ?? "";
    const g = G.gymList(X.S.catalog, X.S.gyms).find((x) => x.id === id);
    if (g && zoomAccessCode(g)) return;
    X.toast(g ? `Für „${g.name}“ ist kein Zutrittscode hinterlegt (Training → Meine Gyms).` : "Kein Gym gewählt.", true);
  },
  "gym-code-remove": async (el) => {
    if (!X.confirmTwice(el, "Nochmal tippen: entfernen")) return;
    await storeAccessCode(el.dataset.arg, null, el.dataset.side === "back" ? "back" : "front");
  },
  "gym-all": () => {
    X.S.gymAll = !X.S.gymAll;
    X.rerender();
  },
};

/** Eingaben (Suche, Formularfelder). true = behandelt. */
export function gymsInput(el) {
  const S = X.S;
  if (el.dataset?.gymf && S.gymEdit) {
    S.gymEdit[el.dataset.gymf] = el.value;
    return true;
  }
  // Ausstattung abhaken (1.189.0): gespeichert wird beim „change“ (Sofort speichern)
  if (el.dataset?.gymam && S.gymEdit) {
    const key = el.dataset.gymam;
    const list = (S.gymEdit.amenities ?? []).filter((k) => k !== key);
    S.gymEdit.amenities = el.checked ? D.gymAmenities.sortAmenities([...list, key]) : list;
    return true;
  }
  // Filter (Hersteller/Muskelgruppe seit 1.146.0; Art, Bauart, Muster, Nutzung seit 1.188.0)
  const key = FILTER_KEYS[el.dataset?.gym];
  if (key) {
    S[key] = el.value;
    refreshPick(S);
    return true;
  }
  if (el.dataset?.gym === "query") {
    S.gymQuery = el.value;
    refreshPick(S);
    return true;
  }
  return false;
}

/** Änderungen (Auswahl, Nummer/Notiz beim Verlassen, Foto). true = behandelt. */
export function gymsChange(el) {
  const S = X.S;
  const kind = el.dataset?.gym;
  if (!kind || kind === "query") return false;
  if (kind === "active") {
    S.gyms.active = el.value;
    // Auswahl von Hand gilt heute vor dem meistgenutzten Gym (1.117.0)
    S.gyms.choiceDate = appDay();
    void persist().then(() => X.rerender());
    return true;
  }
  if (kind === "review") {
    const it = S.gymReview?.items?.[Number(el.dataset.arg)];
    if (!it) return true;
    if (el.value.startsWith("map:")) {
      it.action = "map";
      it.target = el.value.slice(4);
    } else {
      it.action = el.value;
      it.target = null;
    }
    return true;
  }
  // Maschinenliste als PDF: Bestwerte mitnehmen (1.229.0)
  if (kind === "pdffield") {
    const next = { ...pdfFields(), [el.dataset.arg]: el.checked };
    try {
      localStorage.setItem(PDF_FIELDS_KEY, JSON.stringify(next));
    } catch {
      /* ohne Speicher gilt die Wahl nur bis zum Neuladen */
    }
    return true;
  }
  if (kind === "pdfsort") {
    try {
      localStorage.setItem(PDF_SORT_KEY, el.value);
    } catch {
      /* ohne Speicher gilt die Wahl nur bis zum Neuladen */
    }
    return true;
  }
  if (kind === "pdfbests") {
    try {
      localStorage.setItem(PDF_BESTS_KEY, el.checked ? "1" : "0");
    } catch {
      /* ohne Speicher gilt die Wahl nur bis zum Neuladen */
    }
    return true;
  }
  if (kind === "share") {
    const list = G.gymList(S.catalog, S.gyms);
    const picked = shareSelection(list);
    if (el.checked) picked.add(el.value);
    else picked.delete(el.value);
    S.gymShare = [...picked];
    X.rerender();
    return true;
  }
  if (kind === "package") {
    const file = el.files?.[0];
    el.value = "";
    if (file) file.text().then(installFromText).catch(() => X.toast("Die Datei konnte nicht gelesen werden.", true));
    return true;
  }
  if (kind === "code") {
    const file = el.files?.[0];
    el.value = "";
    const gymId = S.gymSel;
    if (!file || !gymId) return true;
    if (!file.type.startsWith("image/")) {
      S.gymCodeError = "Bitte ein Bild wählen (Foto oder Screenshot des Codes).";
      X.rerender();
      return true;
    }
    S.gymCodeError = null;
    void cropAccessCode(gymId, file, el.dataset.side === "back" ? "back" : "front");
    return true;
  }
  if (kind === "photo") {
    const file = el.files?.[0];
    el.value = "";
    if (!file || !S.gymEdit) return true;
    void choosePhoto(file);
    return true;
  }
  if (kind === "number" || kind === "note") {
    const mid = el.dataset.arg;
    const e = G.gymEntries(S.catalog, S.gyms, S.gymSel).find((x) => x.machine_id === mid);
    const number = kind === "number" ? el.value : e?.number;
    const note = kind === "note" ? el.value : e?.note;
    if ((number ?? "") === (e?.number ?? "") && (note ?? "") === (e?.note ?? "")) return true;
    const r = G.setEntry(S.catalog, S.gyms, S.gymSel, mid, number, note, X.uuid);
    if (r.error) {
      X.toast(r.error, true);
      el.value = kind === "number" ? e?.number ?? "" : e?.note ?? "";
      return true;
    }
    void persist();
    return true;
  }
  return false;
}
