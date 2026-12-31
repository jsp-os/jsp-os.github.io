// Jumyō Stark Prinzip Mobil – Import/Export: Übersicht, Senden an den PC, offene Einträge, Dateien bauen (aus app.js, 1.74.0).
import { activityImportHtml } from "./watchparity.js";
import { polarExportHtml, wearableImportHtml } from "./wearableui.js";
import { polarPullButton, polarRelayHtml, polarRelayReady, polarRelayStatus } from "./polarrelay.js";
import * as C from "./core.js";
import * as PR from "./paritydata.js";
import * as store from "./store.js";
import * as PF from "./pcfile.js";
import * as N from "./nutrition.js";
import * as BD from "./bodydata.js";
import * as P from "./pcdb.js";
import { buildDb } from "./diary.js";
import * as FT from "./fastdata.js";
import * as SP from "./supplements.js";
import * as MI from "./machineimages.js";
import { catalogCard } from "./catalogui.js";
import * as GL from "./goals.js";
import * as AX from "./accountexport.js";
import { blsCard } from "./blsui.js";
import { offCard } from "./offui.js";
import * as LG from "./logsdata.js";
import * as TD from "./todosdata.js";
import * as HD from "./healthdata.js";
import * as SD from "./superdata.js";
import * as CD from "./checklistdata.js";
import * as CF from "./caffeinedata.js";
import * as AL from "./alcoholdata.js";
import * as GLD from "./glucosedata.js";
import { arrangeCards } from "./layoutedit.js";
import * as PS from "./pcsettings.js";
import * as TR from "./trainingdata.js";
import * as PD from "./pending.js";
import * as GD from "./gymsdata.js";
import { esc, exById, fmtDate, fmtDateTime, go, header, S, saveNow, toast, unsent, unsentBodyCount, unsentFood } from "./appbase.js";
import { accountName, loadStartPackage } from "./accounts.js";
import { fileButton } from "./homeview.js";
import * as BK from "./backup.js";
import * as MS from "./machinesync.js";
import { refreshCatalog } from "./appbase.js";
import * as D from "./pcdomain.js";

/**
 * Import/Export (1.45.6): alles zum Datenaustausch an einer Stelle (vorher unter Settings) – An den PC
 * senden, Exportdatei vom PC laden, ganzes Konto an den PC, Herstellerpakete, BLS 4.0 und der Weg zu
 * den Blutzucker-Dateien. Erreichbar über den Knopf im Menükopf.
 */
export function viewTransfer() {
  const c = S.catalog;
  if (!c) return `${header("Import/Export")}<main class="wrap">${backupCard()}<section class="card"><h3>Daten aus der Desktop-App</h3>${fileButton("Exportdatei laden")}</section></main>`;
  // offene Daten nach Dingen gezählt (1.276.0): ein gespeicherter Plan ist 1, nicht Hunderte Zeilen
  const bodyThings = unsentBodyCount() ? PD.pendingItems(S).length || unsentBodyCount() : 0;
  const total = unsent().length + unsentFood() + bodyThings;
  const now = new Date();
  const TS = D.transferStatus;
  // Vorschlag A (1.268.0, wie PC 1.0.332): Statusleiste mit vier Kacheln, darunter je Aufgabe eine Zeile
  // (Beschriftung, Stand, Knopf); der Inhalt klappt erst beim Öffnen auf.
  const tiles = [
    { row: "backup", label: "Letzte Sicherung", tile: TS.backupTile(S.prefs.lastBackupAt ? [S.prefs.lastBackupAt] : [], now, 7) },
    { row: "import", label: "An den PC", tile: TS.sendTile(S.prefs.lastSentAt ?? null, total, now) },
    { row: "phone", label: "Daten vom PC", tile: TS.pcDataTile(c.exportedAt ?? null, Boolean(c.startpaket), now) },
    {
      row: "mimages",
      label: "Maschinenbilder",
      tile: MI.imageCount()
        ? { value: `${MI.imageCount().toLocaleString("de-DE")} mit Bild`, note: "auf dem Gerät", tone: "ok" }
        : { value: "noch keine", note: "laden", tone: "muted" },
    },
  ];
  const statusBar = `<ul class="xstat" aria-label="Stand von Sicherung, Senden, Daten vom PC und Bildern">${tiles
    .map(
      (t) => `<li><button class="xstat__tile" data-act="xrow-pick" data-arg="${t.row}"><span class="xstat__label">${esc(t.label)}</span><span class="xstat__value">${esc(t.tile.value)}</span><span class="xstat__note xstat__note--${t.tile.tone}">${t.tile.tone === "ok" ? "✓" : t.tile.tone === "warn" ? "!" : "○"} ${esc(t.tile.note)}</span></button></li>`,
    )
    .join("")}</ul>`;
  const b = S.backupUi ?? {};
  // Reihenfolge und ausgeblendete Zeilen wie am PC (Import/Export → Seite anpassen, 1.47.0);
  // Zeilen ohne Gegenstück am PC folgen ihrem Vorgänger
  const rows = [
    {
      id: "import",
      label: "An den PC senden",
      status: total ? `${total} offen` : "keine offenen Daten",
      action: `<button class="btn primary xrow__action" data-go="send">An den PC senden</button>`,
      body: `<p class="muted small card-info">Alles in einer Datei für den Import am PC (Import/Export → Daten importieren → „Abgleichen“).</p>
      <button class="btn block" data-go="pending" ${total ? "" : "disabled"}>${total ? "Offene Daten ansehen und bearbeiten" : "Keine offenen Daten"}</button>`,
    },
    {
      id: "phone",
      label: c.startpaket ? "Grunddaten" : "Daten vom PC",
      status: `${fmtDateTime(c.exportedAt)} · ${c.machines.length.toLocaleString("de-DE")} Maschinen · ${c.exercises.length} Übungen · ${c.plans.length} Pläne`,
      action: c.startpaket
        ? `<button class="btn primary xrow__action" data-act="machines-update" ${S.machinesBusy ? "disabled" : ""}>${S.machinesBusy ? "Wird geladen …" : "Maschinen aktualisieren"}</button>`
        : fileButton("Neue Exportdatei laden").replace('class="btn', 'class="btn xrow__action'),
      extra: c.startpaket && S.machinesReport ? `<p class="ok-note small">${esc(S.machinesReport)}</p>` : "",
      body: `${
        c.startpaket
          ? `<label class="btn block" for="master-in" title="maschinen_master.json importieren">Maschinen-Datei importieren …</label>
      <input id="master-in" type="file" accept=".json,application/json" hidden>
      <p class="muted small card-info">„Maschinen aktualisieren“ holt die aktuelle Maschinendatenbank von der Website (bei jedem Release neu). Mit „Maschinen-Datei importieren“ liest du eine eigene maschinen_master.json wie am PC ein (fehlende Maschinen werden archiviert). Eigene Nummern, Notizen, Schlagworte und Fotos bleiben erhalten.</p>`
          : ""
      }
      <p class="muted small card-info">Am PC unter Import/Export <b>„Exportieren“</b> wählen – eine Datei mit allem. Ältere Handy-Dateien vom PC lassen sich hier weiter laden.</p>`,
    },
    c.startpaket
      ? {
          id: "account",
          label: "Ganzes Konto an den PC",
          status: "eine Datei mit allem aus diesem Konto",
          action: `<button class="btn xrow__action" data-act="account-export">Datei erstellen</button>`,
          extra: `<div id="account-result"></div>`,
          body: `<p class="muted small card-info">Am PC als neuer Benutzer („Ersetzen“) oder zum Abgleich mit einem bestehenden Benutzer.</p>`,
        }
      : null,
    {
      id: "vendor",
      label: "Herstellerpakete",
      status: "PEAK, GymBeam, IronMaxx, WIBERG …",
      action: `<button class="btn xrow__action" data-act="vendor-open">Öffnen</button>`,
      body: `<p class="muted small card-info">Lebensmittel und Supplements von Herstellern mit einem Tipp installieren – wie am PC.</p>`,
    },
    {
      id: "mimages",
      label: "Maschinenbilder",
      status: MI.imageCount() ? `${MI.imageCount().toLocaleString("de-DE")} Maschinen mit Bild` : "noch keine Bilder",
      action: `<button class="btn xrow__action" data-act="mimg-open">Öffnen</button>`,
      body: `<p class="muted small card-info">Alle Maschinenbilder (auch deine eigenen Fotos) in einem Paket von der Website laden – für Maschinensuche, Training, Verlauf und Datenbank.</p>`,
    },
    { id: "catalog", label: "Lebensmittel- und Supplementdatenbank", status: "nur die Datenbanken", action: openBtn("catalog"), body: catalogCard() },
    { id: "bls", label: "BLS 4.0", status: S.blsInfo ? "auf dem Gerät" : "Bundeslebensmittelschlüssel", action: openBtn("bls"), body: blsCard() },
    { id: "off", label: "Open Food Facts", status: "Produkte mit Strichcode", action: openBtn("off"), body: offCard() },
    {
      id: "glucose",
      label: "Blutzucker-Dateien",
      status: "LibreView, Dexcom Clarity, CSV",
      action: `<button class="btn xrow__action" data-act="transfer-glucose">Zu Blutzucker</button>`,
      body: `<p class="muted small card-info">Dateien von LibreView, Dexcom Clarity oder eine eigene CSV liest du unter Health → Blutzucker ein. Die Werte gehen mit „Körperwerte … senden“ an den PC.</p>`,
    },
  ]
    .filter(Boolean)
    .map((r) => ({ ...r, node: `<h3>${esc(r.label)}</h3>` }));
  let arranged = rows;
  try {
    arranged = arrangeCards(buildDb(), "ui.transfer_layout", rows, { emptyLast: false });
  } catch {
    // ohne Daten vom PC: feste Reihenfolge
  }
  const more = [
    { id: "wearable", label: "Uhr, Ring oder Waage", status: "Apple Health, Garmin, Oura, Withings …", action: openBtn("wearable", "Datei wählen"), body: wearableImportHtml() },
    // Polar direkt abrufen über den eigenen Vermittler (1.355.0, wie „Abrufen“ am PC)
    { id: "polar", label: "Polar", status: polarRelayStatus(), action: polarRelayReady() ? polarPullButton("btn xrow__action") : openBtn("polar", "Einrichten"), body: polarRelayHtml(), forceOpen: Boolean(S.polarRelay?.busy || S.polarRelay?.done) },
    { id: "polarzip", label: "Polar-Datenexport", status: "ZIP aus account.polar.com", action: openBtn("polarzip", "ZIP wählen"), body: polarExportHtml() },
    { id: "activity", label: "Aktivitäten (FIT/TCX)", status: "Trainings aus Dateien", action: openBtn("activity", "Datei wählen"), body: activityImportHtml() },
    {
      id: "backup",
      label: "Datensicherung",
      status: S.prefs.lastBackupAt ? `zuletzt ${fmtDateTime(S.prefs.lastBackupAt)}` : "noch keine Sicherung",
      action: `<button class="btn primary xrow__action" data-act="backup-create" ${b.busy ? "disabled" : ""}>${b.busy === "create" ? "Wird erstellt …" : "Jetzt sichern"}</button>`,
      extra: `<div id="backup-result">${b.result ?? ""}</div>`,
      body: backupCard({ inRow: true }),
      forceOpen: Boolean(b.pending),
    },
  ];
  // Seite anpassen: der Editor ersetzt die Zeilen
  if (arranged[0]?.id === "__layout") return `${header("Import/Export")}<main class="wrap transfer-page">${arranged[0].node}</main>`;
  // Reihenfolge ändern (1.345.0, wie PC 1.0.407 Entwurf A)
  return `${header("Import/Export")}<main class="wrap transfer-page">
    <div class="transfer-tools"><button class="btn sm ghost" data-act="layout-edit" data-arg="ui.transfer_layout|transfer">↕ Reihenfolge ändern</button></div>
    ${statusBar}
    <section class="xrows" aria-label="Aufgaben von Import/Export">${[...arranged, ...more].map(xrow).join("")}</section>
  </main>`;
}

/** Offene Zeilen (1.268.0); ein Tipp auf eine Kachel oder den Pfeil öffnet eine Zeile. */
function isOpen(id) {
  return (S.transferOpen ?? []).includes(id);
}

function openBtn(id, label = "Öffnen") {
  return `<button class="btn xrow__action" data-act="xrow-toggle" data-arg="${id}">${esc(label)}</button>`;
}

/** Eine Zeile: Beschriftung und Pfeil, Stand, Knopf; darunter der Inhalt, wenn offen. */
function xrow(r) {
  const open = isOpen(r.id) || r.forceOpen;
  return `<div class="xrow${open ? " is-open" : ""}" id="xrow-${r.id}">
    <div class="xrow__head">
      <button class="xrow__name" data-act="xrow-toggle" data-arg="${r.id}" aria-expanded="${open}">${esc(r.label)}</button>
      <button class="xrow__chev" data-act="xrow-toggle" data-arg="${r.id}" aria-expanded="${open}" aria-label="${esc(r.label)} ${open ? "zuklappen" : "öffnen"}">▾</button>
      <span class="xrow__status muted small">${esc(r.status)}</span>
      ${open && r.action.includes('data-act="xrow-toggle"') ? "" : r.action}
    </div>
    ${r.extra ?? ""}
    ${open ? `<div class="xrow__body">${r.body}</div>` : ""}
  </div>`;
}

/** Aktionen der Zeilen (1.268.0) */
export const transferRowActions = {
  "xrow-toggle": (el) => {
    const id = el.dataset.arg;
    const cur = new Set(S.transferOpen ?? []);
    if (cur.has(id)) cur.delete(id);
    else cur.add(id);
    S.transferOpen = [...cur];
    X_rerender();
  },
  "xrow-pick": (el) => {
    const id = el.dataset.arg;
    S.transferOpen = [...new Set([...(S.transferOpen ?? []), id])];
    X_rerender();
    requestAnimationFrame(() => document.getElementById(`xrow-${id}`)?.scrollIntoView({ block: "start" }));
  },
};

// ------------------------------------------------------------------ Datensicherung (1.99.0)

/** Karte ganz unten: Sicherung erstellen, wiederherstellen (mit Rückfrage), rückgängig machen. */
function backupCard({ inRow = false } = {}) {
  const b = S.backupUi ?? {};
  if (b.undo === undefined && !b.undoLoading) {
    b.undoLoading = true;
    S.backupUi = b;
    void BK.undoInfo(S.accountId).then((u) => {
      b.undo = u;
      b.undoLoading = false;
      if (S.view === "transfer") X_rerender();
    });
  }
  const pending = b.pending;
  const last = S.prefs.lastBackupAt;
  return `<section class="${inRow ? "xrow__plain" : "card"}" id="backup-card">
    ${inRow ? "" : `<h3>Datensicherung</h3>
    <p class="small">${last ? `Letzte Sicherung: <b>${esc(fmtDateTime(last))}</b>` : "<b>Noch keine Sicherung erstellt.</b>"}</p>`}
    <p class="muted small card-info">Alles, was in diesem Konto auf dem Handy gespeichert ist – Trainings, Ernährung, Supplements, Schlaf und Erholung, Body, Gyms, Checklisten, Einstellungen und die Daten vom PC – als eine Datei. Sichere sie z. B. in iCloud Drive oder Dateien. Maschinenbilder gehören nicht dazu (sie kommen aus den Bilderpaketen).</p>
    ${inRow ? "" : `<button class="btn primary block" data-act="backup-create" ${b.busy ? "disabled" : ""}>${b.busy === "create" ? "Sicherung wird erstellt …" : "Sicherung erstellen"}</button>
    <div id="backup-result">${b.result ?? ""}</div>`}
    <label class="btn block" for="backup-in">Sicherung wiederherstellen …</label>
    <input id="backup-in" type="file" accept=".json,application/json" hidden>
    ${
      pending
        ? `<div class="confirm-box">
      <p class="small"><b>${esc(pending.name)}</b> vom ${esc(fmtDateTime(pending.createdAt))}${pending.account ? ` · Konto „${esc(pending.account)}“` : ""}${pending.appVersion ? ` · App ${esc(pending.appVersion)}` : ""}</p>
      <p class="small">${pending.summary.workouts} ${pending.summary.workouts === 1 ? "Training" : "Trainings"} am Handy · ${pending.summary.pcExportedAt ? `Daten vom PC vom ${esc(fmtDateTime(pending.summary.pcExportedAt))}` : pending.summary.startpaket ? "Konto ohne PC" : "ohne Daten vom PC"} · ${pending.summary.keys} Bereiche</p>
      <p class="warn small">Der jetzige Stand dieses Kontos wird ersetzt. Er wird vorher gemerkt – „Wiederherstellung rückgängig machen“ holt ihn zurück.</p>
      <div class="row-actions"><button class="btn danger sm" data-act="backup-restore" ${b.busy ? "disabled" : ""}>Jetzt wiederherstellen</button><button class="btn sm" data-act="backup-cancel">Abbrechen</button></div>
    </div>`
        : ""
    }
    ${b.undo ? `<button class="btn block" data-act="backup-undo">Wiederherstellung vom ${esc(fmtDateTime(b.undo.at))} rückgängig machen</button>` : ""}
  </section>`;
}

let X_rerender = () => {};
/** Neu zeichnen (von app.js gesetzt). */
export function setBackupRerender(fn) {
  X_rerender = fn;
}

/** Datei für die Wiederherstellung gewählt: prüfen und Rückfrage zeigen. */
export async function readBackupFile(file) {
  const b = (S.backupUi ??= {});
  let parsed;
  try {
    parsed = BK.parseBackup(await file.text());
  } catch {
    parsed = { error: "Die Datei konnte nicht gelesen werden." };
  }
  if (parsed.error) {
    b.pending = null;
    toast(parsed.error, true);
    return X_rerender();
  }
  b.pending = {
    name: file.name,
    values: parsed.values,
    createdAt: parsed.backup.createdAt,
    account: parsed.backup.account?.name ?? "",
    appVersion: parsed.backup.appVersion ?? "",
    summary: parsed.summary,
  };
  // vom Startbildschirm (1.193.0): Rückfrage steht unter Import/Export
  if (S.view !== "transfer") go("transfer");
  else X_rerender();
  requestAnimationFrame(() => document.getElementById("backup-card")?.scrollIntoView({ block: "start", behavior: "smooth" }));
}

/** Neue Maschinenliste übernehmen und speichern. */
async function applyMachines(result, skipped = []) {
  const cat = S.catalogRaw;
  if (cat.exercises) cat.exercises = MS.followMuscles(cat.machines, result.machines, cat.exercises);
  S.localExercises = MS.followMuscles(cat.machines, result.machines, S.localExercises ?? []);
  await store.set("localExercises", S.localExercises);
  cat.machines = result.machines;
  // Doppelte Maschinen (1.402.0): Übungen und Gym-Einträge ziehen zur bleibenden um
  S.localExercises = TR.followMergedMachines(cat, S.train, S.localExercises, S.gyms?.entries, MS.MERGED_MACHINES);
  await store.set("localExercises", S.localExercises);
  await store.set("train", S.train);
  if (S.gyms) await store.set("gyms", S.gyms);
  const cols = new Set([...(cat.columns?.machine ?? []), ...MS.MACHINE_COLUMNS]);
  cat.columns = { ...(cat.columns ?? {}), machine: [...cols] };
  await store.set("catalog", cat);
  refreshCatalog();
  S.machinesReport = MS.describeMerge(result, skipped);
  toast(S.machinesReport);
}

/** maschinen_master.json gewählt (Konto am Handy). */
export async function readMasterFile(file) {
  const r = MS.parseMaster(await file.text());
  if (r.error) return toast(r.error, true);
  if (!r.machines.length) return toast("In der Datei stehen keine Maschinen.", true);
  await applyMachines(MS.mergeMachines(S.catalogRaw.machines, r.machines, { archiveMissing: true }), r.skipped);
  X_rerender();
}

export const backupActions = {
  "machines-update": async () => {
    S.machinesBusy = true;
    X_rerender();
    try {
      const res = await fetch("startpaket.json", { cache: "no-cache" });
      if (!res.ok) throw new Error("Die Maschinenliste ist gerade nicht erreichbar (offline?).");
      const list = MS.machinesFromStartpaket(await res.json());
      if (!list.length) throw new Error("Die Maschinenliste der Website ist leer.");
      await applyMachines(MS.mergeMachines(S.catalogRaw.machines, list));
    } catch (e) {
      toast(e.message ?? String(e), true);
    }
    S.machinesBusy = false;
    X_rerender();
  },
  "backup-create": async () => {
    const b = (S.backupUi ??= {});
    b.busy = "create";
    X_rerender();
    try {
      await saveNow();
      const now = new Date();
      const doc = await BK.createBackup({ accountId: S.accountId ?? "", accountName: accountName(), appVersion: C.MOBILE_VERSION, now });
      const name = BK.backupFileName(accountName(), now);
      const blob = new Blob([JSON.stringify(doc)], { type: "application/json" });
      const file = new File([blob], name, { type: "application/json" });
      const size = `${(blob.size / 1024 / 1024).toLocaleString("de-DE", { maximumFractionDigits: 1 })} MB`;
      let shared = false;
      if (navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: name });
          shared = true;
        } catch (e) {
          if (e.name === "AbortError") {
            b.busy = null;
            X_rerender();
            return toast("Abgebrochen");
          }
        }
      }
      // Zeitpunkt merken (Erinnerung an die Sicherung, 1.193.0): weitergegeben oder als Datei bereitgestellt
      S.prefs.lastBackupAt = now.toISOString();
      await saveNow();
      if (S.view !== "transfer" && shared) toast(`Sicherung „${name}“ weitergegeben.`);
      b.result = shared
        ? `<p class="ok-note small">„${esc(name)}“ weitergegeben (${size}).</p>`
        : `<p class="small">Die Sicherung ist bereit (${size}). Tippe darauf und lege sie z. B. in iCloud Drive ab:</p><a class="btn blue block" href="${URL.createObjectURL(blob)}" download="${esc(name)}">${esc(name)}</a>`;
    } catch (e) {
      toast(`Sicherung fehlgeschlagen: ${e.message ?? e}`, true);
    }
    b.busy = null;
    // ohne Teilen-Menü liegt der Link unter Import/Export (aus der Overview dorthin)
    if (S.view !== "transfer" && b.result && !b.result.includes("ok-note")) {
      go("transfer");
      requestAnimationFrame(() => document.getElementById("backup-card")?.scrollIntoView({ block: "start" }));
      return;
    }
    X_rerender();
  },
  "backup-cancel": () => {
    if (S.backupUi) S.backupUi.pending = null;
    X_rerender();
  },
  "backup-restore": async () => {
    const b = S.backupUi;
    if (!b?.pending) return;
    b.busy = "restore";
    X_rerender();
    try {
      await saveNow();
      await BK.restoreBackup(b.pending.values, S.accountId ?? "");
      toast("Sicherung wiederhergestellt – die App lädt neu");
      setTimeout(() => location.reload(), 600);
    } catch (e) {
      b.busy = null;
      toast(`Wiederherstellen fehlgeschlagen: ${e.message ?? e}`, true);
      X_rerender();
    }
  },
  "backup-undo": async () => {
    try {
      if (await BK.undoRestore(S.accountId ?? "")) {
        toast("Vorheriger Stand zurückgeholt – die App lädt neu");
        setTimeout(() => location.reload(), 600);
      }
    } catch (e) {
      toast(`Rückgängig fehlgeschlagen: ${e.message ?? e}`, true);
    }
  },
};

export function viewSend() {
  const open = unsent();
  const all = S.workouts.filter((w) => w.status === "done");
  const food = unsentFood();
  const body = unsentBodyCount();
  // 1.276.0: nach Dingen zählen („1 Trainingsplan, 1 To-do, 1 Einstellung“) statt nach Zeilen
  const things = body ? PD.pendingItems(S) : [];
  const ready = [
    open.length ? `${open.length} ${open.length === 1 ? "Training" : "Trainings"}` : "",
    food ? `${food} Ernährungseinträge` : "",
    body ? (things.length ? PD.pendingSummary(things) : `${body} Einträge`) : "",
  ].filter(Boolean);
  return `${header("An den PC senden", { back: "transfer" })}<main class="wrap">
    <section class="card">
      <h3>${ready.length ? `${ready.join(" und ")} bereit` : "Alles übertragen"}</h3>
      ${ready.length ? `<button class="btn block" data-go="pending">Vorher offene Daten ansehen und bearbeiten</button>` : ""}
      <ol class="steps small">
        <li>Auf <b>„Alles senden“</b> tippen und die Datei in <b>Google Drive</b> sichern („In Drive sichern“ bzw. „In Dateien sichern“ → Google Drive).</li>
        <li>Am PC in Jumyō Stark Prinzip: <b>Import/Export → Daten importieren → Exportdatei auswählen …</b> und die Datei aus Google Drive wählen.</li>
        <li>Als Art <b>„Abgleichen (zweites Gerät)“</b> wählen und bestätigen.</li>
      </ol>
      <p class="warn">Bitte nie „Ersetzen“ wählen: Dann würden am PC alle anderen Daten gelöscht. „Abgleichen“ ist sicher, vorher legt die App automatisch ein Backup an.</p>
      <p class="muted small card__note">Alles kommt in eine Datei „JSP OS Handy-Daten …“: Trainings, Ernährung, Körperwerte, Schlaf, Nickerchen, Regeneration, To-dos, Health, Superhuman und die Änderungen im Training wie Pläne, NEAT, Übungen und Check-Ins.</p>
      <button class="btn primary block" data-act="send" data-arg="all" ${ready.length ? "" : "disabled"}>${ready.length ? "Alles senden" : "Nichts Neues zu senden"}</button>
      ${food ? `<button class="btn block" data-go="food-review">Vorher Ernährungseinträge prüfen und bearbeiten</button>` : ""}
    </section>
    ${
      all.length || Object.keys(S.food?.local.meals ?? {}).length || Object.keys(S.food?.local.foods ?? {}).length || Object.keys(S.body?.local.entries ?? {}).length || Object.keys(LG.logTables(S.logs, { all: true })).length || Object.keys(TD.todoTables(S.todos, { all: true })).length || Object.keys(HD.healthTables(S.health, { all: true })).length || Object.keys(SD.superTables(S.super, { all: true })).length || Object.keys(CD.checklistTables(S.checklists, { all: true })).length || (Object.keys(CF.caffeineTables(S.caffeine, { all: true })).length || Object.keys(AL.alcoholTables(S.alcohol, { all: true })).length || Object.keys(GLD.glucoseTables(S.glucose, { all: true })).length || Object.keys(TR.trainTables(S.train, { all: true })).length || Object.keys(GD.gymTables(S.gyms, { all: true })).length)
        ? `<section class="card"><h3>Alles vom Handy</h3>
            <p class="muted small">Falls eine Datei verloren ging: Du kannst alles noch einmal senden – alle ${all.length} Trainings, die Ernährung und die übrigen Einträge in einer Datei. Am PC entstehen dabei keine doppelten Einträge.</p>
            <button class="btn block" data-act="send" data-arg="all|all">Alles erneut senden</button></section>`
        : ""
    }
    <div id="send-result"></div>
  </main>`;
}

/**
 * Offene Daten (1.18.0): alles, was noch nicht am PC ist – je Bereich, mit Details, Sprung zum
 * Bearbeiten im jeweiligen Bereich und „Verwerfen“ (dann gilt wieder der Stand vom PC).
 */
export function viewPending() {
  const items = PD.pendingItems(S);
  const wos = unsent();
  const foodN = S.food ? N.unsentCount(S.food.local) : 0;
  const total = wos.length + foodN + items.length;
  const ex = exById();
  const open = S.pendingOpen;
  const detailsHtml = (it) =>
    `<div class="pending-details">
      ${it.fields.length ? `<dl class="pending-fields">${it.fields.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("")}</dl>` : ""}
      ${
        it.details.length
          ? `<ul class="pending-parts">${it.details
              .map(
                (d) => `<li><b>${esc(d.label)}${d.op === "del" ? " – wird gelöscht" : ""}:</b> ${esc(d.title)}${
                  d.fields.length ? `<span class="muted small"> · ${d.fields.map(([k, v]) => `${esc(k)} ${esc(v)}`).join(" · ")}</span>` : ""
                }</li>`,
              )
              .join("")}</ul>`
          : ""
      }
      ${!it.fields.length && !it.details.length ? `<p class="muted small">${it.status === "Löschung" ? "Wird am PC gelöscht." : "Keine weiteren Angaben."}</p>` : ""}
    </div>`;
  const itemHtml = (it) => `<li class="pending-item swipe-row" data-swipe-left="pending-discard" data-swipe-arg="${esc(it.key)}" data-swipe-label="${it.status === "Löschung" ? "Wiederherstellen" : "Verwerfen"}">
      <div class="swipe-row__body">
      <div class="pending-item__head" data-act="pending-toggle" data-arg="${esc(it.key)}" role="button" tabindex="0" aria-expanded="${open === it.key}">
        <span class="pending-item__main"><b>${esc(it.title)}</b>
          <span class="muted small">${esc([it.label, it.date ? fmtDate(it.date) : "", ...it.parts].filter(Boolean).join(" · "))}</span></span>
        <span class="tag ${it.status === "Löschung" ? "tag--del" : it.status === "Neu" ? "tag--new" : ""}">${esc(it.status)}</span>
      </div>
      ${open === it.key ? `${detailsHtml(it)}${it.edit ? `<button class="btn sm" data-act="pending-edit" data-arg="${esc(it.key)}">Bearbeiten</button>` : ""}` : ""}
      </div></li>`;
  const byArea = new Map();
  for (const it of items) {
    if (!byArea.has(it.area)) byArea.set(it.area, []);
    byArea.get(it.area).push(it);
  }
  const woHtml = (w) => {
    const sets = w.exercises.reduce((a, e) => a + e.sets.length, 0);
    const names = w.exercises.map((e) => ex.get(e.exerciseId)?.name).filter(Boolean);
    return `<li class="pending-item swipe-row" data-swipe-left="pending-wo-discard" data-swipe-arg="${esc(w.id)}" data-swipe-label="Verwerfen">
      <div class="swipe-row__body">
      <div class="pending-item__head" data-go="detail" data-arg="${esc(w.id)}" role="button" tabindex="0">
        <span class="pending-item__main"><b>${esc(w.title)}</b>
          <span class="muted small">${esc([`Training`, fmtDate(w.date), `${w.exercises.length} Übungen`, `${sets} Sätze`, w.durationMin ? `${w.durationMin} min` : ""].filter(Boolean).join(" · "))}</span>
          ${names.length ? `<span class="muted small">${esc(names.slice(0, 6).join(", "))}${names.length > 6 ? " …" : ""}</span>` : ""}</span>
        <span class="tag ${w.extra ? "" : "tag--new"}">${w.extra ? "Geändert" : "Neu"}</span>
      </div>
      </div></li>`;
  };
  const areaCards = PD.AREAS.map(([area, label]) => {
    const list = byArea.get(area) ?? [];
    const extraWo = area === "training" ? wos : [];
    const extraFood = area === "nutrition" ? foodN : 0;
    if (!list.length && !extraWo.length && !extraFood) return "";
    const count = list.length + extraWo.length + extraFood;
    const confirm = S.pendingAreaConfirm === area;
    return `<section class="card pending-area${confirm ? " is-confirm" : ""}" data-swipe-area="${area}"><div class="wo-head"><h3>${esc(label)}</h3><span class="tag">${count} offen</span></div>
      ${
        confirm
          ? `<div class="pending-confirm" role="alertdialog" aria-label="${esc(`Alle ${count} aus ${label} verwerfen?`)}"><p class="small"><b>Alle ${count} aus „${esc(label)}“ verwerfen?</b> Es gilt dann wieder der Stand vom PC.</p>
              <div class="row-actions"><button class="btn danger sm" data-act="pending-area-discard" data-arg="${area}">Alle verwerfen</button><button class="btn sm" data-act="pending-area-cancel">Abbrechen</button></div></div>`
          : ""
      }
      ${
        extraFood
          ? `<p class="muted small">${extraFood} ${extraFood === 1 ? "Ernährungseintrag" : "Ernährungseinträge"} (Mahlzeiten, Lebensmittel, Rezepte, Strichcodes).</p>
             <button class="btn block" data-go="food-review">Ernährung prüfen und bearbeiten</button>`
          : ""
      }
      ${extraWo.length || list.length ? `<ul class="pending-list">${extraWo.map(woHtml).join("")}${list.map(itemHtml).join("")}</ul>` : ""}
    </section>`;
  }).join("");
  return `${header("Offene Daten", { back: "transfer" })}<main class="wrap">
    <section class="card">
      <p class="small card-info">Alles, was du am Handy erfasst oder geändert hast und noch nicht an den PC gesendet ist. <b>Antippen</b> zeigt den Eintrag mit „Bearbeiten“. <b>Nach links wischen</b> verwirft den Eintrag, <b>nach rechts wischen</b> die ganze Rubrik (mit Rückfrage) – dann gilt wieder der Stand vom PC.</p>
      ${total ? `<button class="btn primary block" data-go="send">An den PC senden</button>` : `<p class="empty">Alles übertragen – keine offenen Daten.</p>`}
    </section>
    ${areaCards}
  </main>`;
}

/** Tabellen zweier Teile zusammenlegen (z. B. `settings` aus Strichcodes und Glasgröße). */
export function mergeTables(a, b) {
  const out = { ...a };
  for (const [name, list] of Object.entries(b)) out[name] = [...(out[name] ?? []), ...list];
  return out;
}

/**
 * Tabellen für „Lebensmittel senden“: Ernährung, Wasser und Supplement-Einnahmen (1.26.0). Eine
 * Einnahme nimmt ihre Mahlzeit und ihren Stack mit, wenn sie sonst fehlen würden.
 */
export function foodTables(all) {
  const db = buildDb();
  // Supplemente in Gerichten gehen mit, wenn sie sonst in der Datei fehlen (1.147.0)
  const out = SP.withRecipeSupplements(mergeTables(mergeTables(N.nutritionTables(S.catalog, S.food.local, { all }), P.waterTables(S.water, { all })), SP.suppTables(S.supp, db, { all, withSupplements: Boolean(S.catalog?.startpaket) })), db);
  // Verwendeter Stack (vom PC) und Mahlzeit gehen mit – sonst lehnt der PC die Datei ab (1.45.1)
  const pcMeals = S.catalog?.pc?.meal ?? [];
  // Fasttracking (1.55.0): Werte an einer Mahlzeit nehmen ihre Mahlzeit mit, wenn sie sonst fehlt
  const fast = FT.fastTables(S.fast, {
    all,
    have: new Set((out.meal ?? []).map((m) => m.id)),
    mealOf: (id) => S.food.local.meals[id]?.row ?? pcMeals.find((m) => m.id === id) ?? null,
  });
  Object.assign(out, mergeTables(out, fast));
  return SP.withIntakeParents(out, {
    stacks: SP.withPhoneStacks(S.catalog?.pc, S.supp).supplement_stack ?? [],
    mealOf: (id) => S.food.local.meals[id]?.row ?? pcMeals.find((m) => m.id === id) ?? null,
  });
}

/** Tabellen für „Körperwerte … senden“: Körperwerte, Schlaf, To-dos, Health, Superhuman, Checklisten, Koffein, Training am Handy, Ziele. */
export function bodyPartTables(all) {
  // Verweise mitnehmen (1.68.1): sonst lehnt der PC z. B. eine geänderte Übung ab, deren Maschine nicht in der Datei steht
  return TR.withReferences(bodyPartTablesRaw(all), referencedRow);
}

/** Zeile vom Stand des Handys (PC-Daten plus Änderungen am Handy) für `TR.withReferences`. */
export function referencedRow(table, id) {
  if (table === "machine") return S.catalog?.machines?.find((m) => m.id === id) ?? null;
  if (table === "gym") return GD.gymRowsFor(S.catalog, S.gyms, [id])[0] ?? null;
  if (table === "todo_list") return TD.todoLists(S.catalog, S.todos).find((r) => r.id === id) ?? null;
  if (table === "exercise") return TR.rowsOf(S.catalog, S.train, "exercise").find((r) => r.id === id) ?? (S.localExercises ?? []).find((r) => r.id === id) ?? null;
  return TR.rowsOf(S.catalog, S.train, table).find((r) => r.id === id) ?? null;
}

export function bodyPartTablesRaw(all) {
  return mergeTables(mergeTables(BD.bodyTables(S.catalog, S.body.local, { all }), LG.logTables(S.logs, { all })), mergeTables(TD.todoTables(S.todos, { all }), mergeTables(HD.healthTables(S.health, { all }), mergeTables(SD.superTables(S.super, { all }), mergeTables(mergeTables(CD.checklistTables(S.checklists, { all }), mergeTables(mergeTables(CF.caffeineTables(S.caffeine, { all }), AL.alcoholTables(S.alcohol, { all })), GLD.glucoseTables(S.glucose, { all }))), mergeTables(TR.trainTables(S.train, { all }), mergeTables(GL.goalTables(S.goals, { all }), mergeTables(PS.syncTables(S.pcsettings, { all }), mergeTables(GD.gymTables(S.gyms, { all }), PR.parityTables(S.parity, { all }))))))))));
}

/**
 * Ganzes Konto am Handy als Exportdatei für den PC (1.29.0): Startpaket + Profil + alles Erfasste.
 * Am PC: neuer Benutzer → „Ersetzen“, bestehender Benutzer → „Abgleichen (zweites Gerät)“.
 */
export async function exportAccount(el) {
  const result = document.getElementById("account-result");
  if (!S.catalog?.startpaket) return toast("Nur für ein Konto am Handy – Daten vom PC gehen über „An den PC senden“.", true);
  if (S.active) return toast("Erst das laufende Training beenden.", true);
  el.disabled = true;
  let doc;
  try {
    await saveNow();
    const start = await loadStartPackage();
    const now = new Date();
    let training = {};
    const done = S.workouts.filter((w) => w.status === "done");
    if (done.length) training = C.buildReturnFile(S.catalog, S.localExercises, done, now, { gym: GD.gymRowsFor(S.catalog, S.gyms, done.map((w) => w.gymId)) }).tables;
    const parts = [training, S.food ? foodTables(true) : {}, S.body ? bodyPartTables(true) : {}];
    doc = AX.fullAccountDoc(start, S.catalog.pc.profile[0], parts, { now, appVersion: `mobil ${C.MOBILE_VERSION}` });
  } catch (e) {
    el.disabled = false;
    return toast(e.message || "Die Kontodatei konnte nicht erstellt werden.", true);
  }
  el.disabled = false;
  const name = AX.accountFileName(accountName());
  const blob = new Blob([JSON.stringify(doc)], { type: "application/json" });
  const file = new File([blob], name, { type: "application/json" });
  result.innerHTML = "";
  let shared = false;
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: name });
      shared = true;
    } catch (e) {
      if (e.name === "AbortError") return toast("Abgebrochen");
    }
  }
  const rows = Object.values(doc.tables).reduce((n, l) => n + l.length, 0);
  result.innerHTML = `<section class="card">
    ${shared ? `<p class="small">„${esc(name)}“ weitergegeben (${rows.toLocaleString("de-DE")} Einträge).</p>` : `<p class="small">Die Datei ist bereit (${rows.toLocaleString("de-DE")} Einträge). Tippe darauf und sichere sie in Google Drive:</p>
      <a class="btn blue block" href="${URL.createObjectURL(blob)}" download="${esc(name)}">${esc(name)}</a>`}
    <ol class="steps small">
      <li><b>Neuer Benutzer am PC:</b> Jumyō Stark Prinzip → Settings → Benutzer → neuen Benutzer anlegen und zu ihm wechseln. Dann Import/Export → Daten importieren → die Datei wählen → <b>„Ersetzen“</b>.</li>
      <li><b>Bestehender Benutzer:</b> Import/Export → Daten importieren → die Datei wählen → <b>„Abgleichen (zweites Gerät)“</b>.</li>
    </ol>
    <p class="small">Danach kannst du alles als übertragen markieren – die Daten bleiben am Handy, „An den PC senden“ zeigt dann nur noch Neues.</p>
    <button class="btn primary block" data-act="mark-sent" data-arg="all">Alles als übertragen markieren</button>
  </section>`;
  result.scrollIntoView({ block: "start", behavior: "smooth" });
}

/** Gesendetes als übertragen markieren (`arg` „training|ids“, „food“, „body“ oder „all“). */
export async function markSent(arg) {
  const [kind, idList = ""] = arg.split("|");
  const ids = idList.split(",");
  // „all“ (ganzes Konto, 1.29.0): alle Trainings und alle Bereiche
  if (kind === "training" || kind === "sent-all") for (const w of S.workouts) if (ids.includes(w.id)) w.exported = true;
  if (kind === "all") for (const w of S.workouts) if (w.status === "done") w.exported = true;
  if ((kind === "body" || kind === "all" || kind === "sent-all") && S.body) {
    BD.markBodySent(S.body.local);
    await store.set("body", S.body.local);
    LG.markLogsSent(S.logs);
    await store.set("logs", S.logs);
    TD.markTodosSent(S.todos);
    await store.set("todos", S.todos);
    CD.markChecklistsSent(S.checklists);
    await store.set("checklists", S.checklists);
    CF.markCaffeineSent(S.caffeine);
    await store.set("caffeine", S.caffeine);
    AL.markAlcoholSent(S.alcohol);
    await store.set("alcohol", S.alcohol);
    GLD.markGlucoseSent(S.glucose);
    await store.set("glucose", S.glucose);
    HD.markHealthSent(S.health);
    await store.set("health", S.health);
    SD.markSuperSent(S.super);
    await store.set("super", S.super);
    TR.markTrainSent(S.train);
    await store.set("train", S.train);
    GD.markGymsSent(S.gyms);
    await store.set("gyms", S.gyms);
    GL.markGoalsSent(S.goals);
    await store.set("goals", S.goals);
    PS.markSyncSent(S.pcsettings);
    await store.set("pcsettings", S.pcsettings);
    PR.markParitySent(S.parity);
    await store.set("parity", S.parity);
  }
  if ((kind === "food" || kind === "all" || kind === "sent-all") && S.food) {
    N.markNutritionSent(S.food.local);
    await store.set("nutrition", S.food.local);
    P.markWaterSent(S.water);
    await store.set("water", S.water);
    FT.markFastSent(S.fast);
    await store.set("fast", S.fast);
    SP.markSuppSent(S.supp);
    await store.set("supp", S.supp);
  }
  S.prefs.lastSentAt = new Date().toISOString();
  await saveNow();
}

/**
 * Rückgabedatei erstellen (1.2.4): Trainings und Ernährung getrennt – `kind` „training“ oder „food“,
 * `all` = auch schon gesendete.
 */
export async function sendFile(kind, all) {
  // 1.342.0: „all“ = eine Datei mit Trainings, Ernährung, Körperwerten und allem Übrigen
  const withTraining = kind === "training" || kind === "all";
  const list = withTraining ? S.workouts.filter((w) => w.status === "done" && (all || !w.exported)) : [];
  let doc;
  try {
    const food =
      kind === "all"
        ? mergeTables(S.food ? foodTables(all) : {}, S.body ? bodyPartTables(all) : {})
        : kind === "food" && S.food
          ? foodTables(all)
          : kind === "body" && S.body
            ? bodyPartTables(all)
            : {};
    if (kind === "all" && !list.length && !Object.keys(food).length) return toast("Es gibt nichts Neues zu senden.", true);
    if (kind === "food" && !Object.keys(food).length) return toast("Keine Ernährungseinträge zum Senden.", true);
    if (kind === "body" && !Object.keys(food).length) return toast("Keine Körperwerte, Schlaf-, Regenerations-, To-do-, Training-, Health- oder Superhuman-Einträge zum Senden.", true);
    if (kind === "training" && !list.length) return toast("Keine Trainings zum Senden.", true);
    // Gyms, auf die die Trainings verweisen, gehen mit (der PC braucht sie für die Zuordnung, 1.65.0)
    if (withTraining && list.length) food.gym = [...(food.gym ?? []), ...GD.gymRowsFor(S.catalog, S.gyms, list.map((w) => w.gymId))];
    doc = C.buildReturnFile(S.catalog, S.localExercises, list, new Date(), food);
    if (kind === "all") doc.tables = C.dedupeTables(doc.tables);
  } catch (e) {
    return toast(e.message, true);
  }
  // Kleinere Dateien (1.395.0): ohne das, was der PC schon hat, und gepackt – sobald der PC das kann (seine Dateien
  // haben dann eine Kennung). „Alles erneut senden“ schickt weiter alles.
  const receipt = PF.receipt(S.catalogRaw);
  if (receipt) {
    doc.phone = receipt;
    if (!all) doc.tables = PF.withoutKnown(doc.tables, S.catalogRaw);
  }
  const arg = kind === "training" ? `training|${list.map((w) => w.id).join(",")}` : kind === "all" ? `sent-all|${list.map((w) => w.id).join(",")}` : kind;
  if (!Object.keys(doc.tables).length) {
    await markSent(arg);
    go("transfer");
    return toast("Der PC hat schon alles – keine Datei nötig.");
  }
  const text = JSON.stringify(doc);
  const name = C.returnFileName(new Date(), kind);
  const blob = receipt ? await PF.pack(text) : new Blob([text], { type: "application/json" });
  const file = new File([blob], name, { type: "application/json" });
  const result = document.getElementById("send-result");
  result.innerHTML = "";
  let shared = false;
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: name });
      shared = true;
    } catch (e) {
      if (e.name === "AbortError") return toast("Abgebrochen");
    }
  }
  const auto = S.prefs.transfer.autoMark;
  const size = PF.sizeText(blob.size);
  if (!shared) {
    const url = URL.createObjectURL(blob);
    result.innerHTML = `<section class="card"><p class="small">Die Datei ist bereit (${size}). Tippe darauf und sichere sie in Google Drive:</p>
      <a class="btn blue block" href="${url}" download="${esc(name)}" ${auto ? `data-act="sent-auto" data-arg="${esc(arg)}"` : ""}>${esc(name)}</a>
      ${auto ? `<p class="muted small" id="send-auto-note">Wird beim Tippen auf die Datei als übertragen markiert (Settings → Import/Export).</p>` : ""}</section>`;
  } else if (auto) {
    await markSent(arg);
  }
  if (!auto)
    result.insertAdjacentHTML(
      "beforeend",
      `<section class="card"><p class="small">${shared ? `„${esc(name)}“ (${size}) weitergegeben.` : ""} Sobald die Datei in Google Drive liegt:</p>
       <button class="btn primary block" data-act="mark-sent" data-arg="${esc(arg)}">Als übertragen markieren</button></section>`,
    );
  else if (shared) result.innerHTML = `<section class="card"><p class="small">„${esc(name)}“ (${size}) weitergegeben und als übertragen markiert.</p></section>`;
  result.scrollIntoView({ block: "start", behavior: "smooth" });
}
