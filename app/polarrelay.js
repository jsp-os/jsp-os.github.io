// Jumyō Stark Prinzip Mobil – Polar direkt am Handy abrufen (1.355.0, wie PC 1.0.417).
//
// Wunsch des Nutzers 18.12.2026: „Abrufen“ wie am PC, unter Import/Export und unter Training. Polar lässt Abrufe aus
// dem Browser nicht zu; deshalb läuft der Abruf über den eigenen Vermittler des Nutzers (Cloudflare Worker,
// scripts/tools/polar-vermittler/worker.mjs, Anleitung docs/POLAR-VERMITTLER.md). Der Vermittler hält Client-Secret und
// Polar-Zugang; das Handy kennt nur seine Adresse und einen eigenen Geräteschlüssel.
//
// Abgerufen wird dasselbe wie am PC (`polar::sync::fetch`): Puls je Minute, Nächte, Nightly Recharge, Trainings mit
// Pulsverlauf und Zonen, Tagesaktivität, Cardio Load. Die Antworten wandelt der geteilte Rechenkern um
// (`polarV3Rows` = src/domain/polarV3Rows.ts, Regeln wie `polar/parse.rs`); übernommen wird wie beim Polar-Datenexport
// (polarexport.js: nur Fehlendes ergänzen), neue Trainings bekommen eine Einheit unter Training (watchlink.js).
// Gespeichert wird im Konto-Speicher „polarRelay“ = { url, key, pair, lastSynced, lastAt } – geht nicht an den PC.
// Koppeln: Die App erzeugt eine Kopplungs-ID, öffnet damit die Polar-Anmeldung (am iPhone in Safari) und holt den
// Geräteschlüssel danach selbst beim Vermittler ab – Safari und die App vom Home-Bildschirm haben getrennte Speicher.

import * as D from "./pcdomain.js";
import { newPairId, normRelayUrl as normRelayUrlCore, pullParts } from "./polarrelaycore.js";

export { newPairId, normRelayUrl, pullParts } from "./polarrelaycore.js";
import * as PR from "./paritydata.js";
import * as PX from "./polarexport.js";
import { X, buildDb, today } from "./diary.js";
import { refreshCatalog } from "./appbase.js";
import { autoAdoptNew, autoAdoptText } from "./watchlink.js";

const esc = (v) => X.esc(v);
const V3 = () => D.polarV3Rows;
const KEY = "polarRelay";

let state = null; // { url, key, pair, lastSynced, lastAt }

export function relayState() {
  return state ?? { url: null, key: null, pair: null, lastSynced: null, lastAt: null };
}

async function save(next) {
  state = { ...relayState(), ...next };
  await X.store.set(KEY, state);
}

/** Beim Start: Zustand laden; läuft eine Kopplung, beim Zurückkehren in die App abschließen. */
export async function polarRelayBoot(store) {
  try {
    state = (await store.get(KEY)) ?? null;
  } catch {
    state = null;
  }
  if (typeof document !== "undefined") {
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible" && relayState().pair) finishPair(true);
    });
  }
  if (relayState().pair) finishPair(true);
}

/** Geräteschlüssel mit der Kopplungs-ID abholen. `quiet`: ohne Meldung, solange Polar noch nicht bestätigt ist. */
async function finishPair(quiet = false) {
  const s = relayState();
  if (!s.url || !s.pair) return;
  try {
    const r = await fetch(`${s.url}/pair?id=${encodeURIComponent(s.pair)}`);
    const b = await r.json().catch(() => ({}));
    if (r.ok && typeof b.key === "string") {
      await save({ key: b.key, pair: null });
      X.toast("Mit Polar verbunden. Jetzt „Abrufen“ tippen.");
      return X.rerender();
    }
    if (!quiet) X.toast(b.message ?? "Die Anmeldung bei Polar ist noch nicht abgeschlossen.", true);
  } catch {
    if (!quiet) X.toast("Der Vermittler ist nicht erreichbar.", true);
  }
}

// Gespeichert ist UTC, gezeigt wird Ortszeit (1.396.1, wie PC 1.0.493)
const fmt = (iso) => (iso ? `${D.formatDate(D.localDateOf(iso))} ${D.localDateTimeOf(iso).slice(11, 16)} Uhr` : "noch nie");

/** Kurzstand für die Zeile unter Import/Export. */
export function polarRelayStatus() {
  const s = relayState();
  if (!s.url) return "über den eigenen Vermittler (einrichten)";
  if (!s.key) return s.pair ? "Anmeldung bei Polar läuft" : "Vermittler eingetragen · noch nicht verbunden";
  return `verbunden · zuletzt ${fmt(s.lastAt)}`;
}

export function polarRelayReady() {
  const s = relayState();
  return Boolean(s.url && s.key);
}

/** Knopf „Abrufen“ (Import/Export-Zeile, Training) */
export function polarPullButton(cls = "btn sm") {
  const busy = X.S.polarRelay?.busy;
  return `<button class="${cls}" data-act="polar-relay-pull" ${busy ? "disabled" : ""}>${busy ? "Ruft ab …" : "Abrufen"}</button>`;
}

/** Inhalt der Zeile „Polar“ unter Import/Export. */
export function polarRelayHtml() {
  const s = relayState();
  const st = X.S.polarRelay ?? {};
  const urlField = `<div class="field"><label for="polar-relay-url">Adresse deines Vermittlers</label>
      <input id="polar-relay-url" type="url" inputmode="url" autocomplete="off" placeholder="https://jsp-polar.dein-name.workers.dev" value="${esc(s.url ?? "")}">
    </div>
    <div class="row-actions"><button class="btn sm" data-act="polar-relay-url">Adresse speichern</button>${s.url ? `<button class="btn sm" data-act="polar-relay-check">Verbindung prüfen</button>` : ""}</div>`;
  const connect = s.url
    ? `<p class="row-actions"><button class="btn ${s.key ? "" : "primary "}sm" data-act="polar-relay-connect">${s.key ? "Neu mit Polar verbinden" : "Mit Polar verbinden"}</button>${s.pair ? `<button class="btn sm" data-act="polar-relay-finish">Verbindung abschließen</button>` : ""}${s.key ? `<button class="btn sm danger" data-act="polar-relay-disconnect">Trennen</button>` : ""}</p>${s.pair ? `<p class="muted small">Melde dich im geöffneten Fenster bei Polar an und stimme zu. Danach hierher zurückkehren – die Verbindung wird von selbst abgeschlossen.</p>` : ""}`
    : "";
  return `<p class="muted small card-info">Holt Puls, Nächte, Erholung, Trainings und Tagesaktivität direkt von Polar – wie „Abrufen“ am PC. Polar lässt Abrufe aus einer Browser-App nicht zu; deshalb läuft der Abruf über deinen eigenen Vermittler bei Cloudflare (einmal einrichten, Anleitung in der Hilfe „Polar am Handy“). Dabei laufen deine Polar-Daten über diesen Vermittler; gespeichert werden sie dort nicht. Polar hält die Daten 28 Tage vor.</p>
    ${st.progress ? `<p class="small">${esc(st.progress)}</p>` : ""}
    ${st.done ? `<p class="small"><b>${esc(st.done)}</b></p>` : ""}
    ${(st.errors ?? []).length ? `<p class="muted small">${esc(st.errors.slice(0, 6).join(" · "))}</p>` : ""}
    ${urlField}
    ${connect}
    ${s.key ? `<p class="muted small">Zuletzt abgerufen: ${esc(fmt(s.lastAt))}</p>` : ""}`;
}

/** Zeile unter Training → Einheiten */
export function polarTrainingHtml() {
  const s = relayState();
  const st = X.S.polarRelay ?? {};
  if (!s.url || !s.key) return "";
  const msg = st.done ? `<span class="small">${esc(st.done)}</span>` : st.progress ? `<span class="small">${esc(st.progress)}</span>` : `<span class="muted small">Polar · zuletzt ${esc(fmt(s.lastAt))}</span>`;
  return `<div class="polar-pull">${msg}${polarPullButton()}</div>`;
}

async function relayFetch(path, init = {}) {
  const s = relayState();
  const r = await fetch(`${s.url}${path}`, { ...init, headers: { Authorization: `Bearer ${s.key}`, ...(init.headers ?? {}) } });
  if (r.status === 204) return { ok: true, body: null };
  let body = null;
  try {
    body = await r.json();
  } catch {
    body = null;
  }
  return { ok: r.ok, status: r.status, body };
}

async function pull() {
  const S = X.S;
  if (!polarRelayReady() || S.polarRelay?.busy) return;
  const st = (S.polarRelay = { busy: true, progress: "Verbinde …", done: null, errors: [] });
  X.rerender();
  const { from, to } = V3().relayWindow(today(), relayState().lastSynced);
  const res = await pullParts(from, to, (p) => relayFetch(p), (label) => {
    st.progress = `Ruft ab: ${label} …`;
    const el = document.querySelector("[data-act='polar-relay-pull']");
    if (el) el.textContent = "Ruft ab …";
  });
  st.errors = res.errors;
  if (res.stop && !res.parts.length) {
    st.busy = false;
    st.progress = null;
    st.done = res.errors[0] ?? "Abruf fehlgeschlagen.";
    X.toast(st.done, true);
    return X.rerender();
  }
  try {
    S.parity = PR.normParity(S.parity);
    const ctx = { db: buildDb(), catalog: S.catalog, raw: S.catalogRaw, body: S.body.local, logs: S.logs, train: S.train, glucose: S.glucose, parity: S.parity };
    const rep = PX.applyPolarExport(ctx, res.parts, { uuid: X.uuid, now: new Date() });
    let text = PX.polarReportText(rep);
    await X.store.set("parity", S.parity);
    await X.store.set("body", S.body.local);
    await X.store.set("logs", S.logs);
    await X.store.set("train", S.train);
    const auto = autoAdoptText(await autoAdoptNew(rep.newExerciseIds));
    if (auto) text = `${text} ${auto}`;
    if (!res.stop) await save({ lastSynced: to, lastAt: new Date().toISOString() });
    st.done = res.stop ? `${text} Abruf unvollständig: ${res.errors.at(-1)}` : text;
    X.toast(st.done, res.stop);
  } catch (e) {
    st.done = `Übernahme fehlgeschlagen: ${e.message ?? e}`;
    X.toast(st.done, true);
  }
  st.busy = false;
  st.progress = null;
  refreshCatalog();
  X.rerender();
}

export const polarRelayActions = {
  "polar-relay-pull": () => pull(),
  "polar-relay-url": async () => {
    const raw = document.getElementById("polar-relay-url")?.value ?? "";
    const url = normRelayUrlCore(raw);
    if (raw.trim() && !url) return X.toast("Bitte die Adresse des Vermittlers eingeben, z. B. https://jsp-polar.dein-name.workers.dev", true);
    const changed = url !== relayState().url;
    await save({ url, ...(changed ? { key: null, pair: null } : {}) });
    X.toast(url ? "Adresse gespeichert. Jetzt „Mit Polar verbinden“." : "Adresse entfernt.");
    X.rerender();
  },
  "polar-relay-connect": () => {
    const s = relayState();
    if (!s.url) return;
    const pair = newPairId();
    const target = `${s.url}/connect?pair=${encodeURIComponent(pair)}`;
    // 1.355.1: Fenster sofort im Klick öffnen – nach einem `await` blockiert Safari es ohne Meldung.
    // Kopplung zuerst im Speicher der Seite merken, dann sichern.
    state = { ...relayState(), pair };
    const w = window.open(target, "_blank");
    const done = save({ pair }).catch(() => {});
    if (w) {
      try {
        w.opener = null;
      } catch {
        // fremdes Fenster
      }
      X.rerender();
      return;
    }
    // Fenster gesperrt: Polar-Seite in der App öffnen (am iPhone mit „Fertig“ zurück in die App)
    done.then(() => {
      location.href = target;
    });
  },
  "polar-relay-finish": () => finishPair(false),
  "polar-relay-check": async () => {
    const s = relayState();
    if (!s.url) return;
    try {
      const r = await fetch(`${s.url}/status`);
      const b = await r.json().catch(() => ({}));
      if (!r.ok) return X.toast(b.message ?? `Vermittler antwortet mit HTTP ${r.status}.`, true);
      X.toast(b.connected ? `Vermittler ${b.version ?? ""} ist eingerichtet und mit Polar verbunden.` : `Vermittler ${b.version ?? ""} ist eingerichtet, aber noch nicht mit Polar verbunden.`);
    } catch {
      X.toast("Der Vermittler ist nicht erreichbar. Adresse prüfen.", true);
    }
  },
  "polar-relay-disconnect": async (el) => {
    if (!X.confirmTwice(el, "Wirklich trennen?")) return;
    try {
      await relayFetch("/disconnect", { method: "POST" });
    } catch {
      // Vermittler nicht erreichbar: am Handy trotzdem trennen
    }
    await save({ key: null });
    X.S.polarRelay = null;
    X.toast("Vom Polar-Vermittler getrennt.");
    X.rerender();
  },
};
