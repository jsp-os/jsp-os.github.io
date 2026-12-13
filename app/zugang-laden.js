// Jumyō Stark Prinzip Mobil – Freischaltung (1.284.0, Wunsch 11.12.2026). Nur in der hochgeladenen App (app/index.html,
// erzeugt von scripts/tools/zugang/app-verschluesseln.mjs): Das Programm liegt dort verschlüsselt als
// app.bundle.enc. Beim ersten Öffnen auf einem Gerät gibt der Nutzer E-Mail und persönlichen Code ein (oder den
// gemeinsamen Website-Code); danach merkt sich das Gerät den App-Schlüssel dauerhaft (einmalige Freischaltung).
// Lokal (mobile/index.html) lädt die App wie bisher app.bundle.js direkt – diese Datei wird dort nicht benutzt.

import * as Z from "./zugangkrypto.js";

const KEY = "lsp-app-key";
const root = document.getElementById("app");

const stored = () => {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
};
const store = (raw) => {
  try {
    localStorage.setItem(KEY, Z.b64(raw));
  } catch {
    // privates Fenster: gilt nur bis zum Schließen
  }
};
const forget = () => {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // nichts zu tun
  }
};

async function run(appRaw) {
  const res = await fetch("app.bundle.enc");
  if (!res.ok) throw new Error("netz");
  let code = await Z.openBundle(appRaw, new Uint8Array(await res.arrayBuffer()));
  const url = URL.createObjectURL(new Blob([code], { type: "text/javascript" }));
  code = null;
  await import(url);
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

function form(message = "", email = "") {
  root.innerHTML = `<section class="gate">
    <img class="gate__figur" src="icons/figur.png" alt="" width="84" height="133">
    <p class="gate__kicker">Jumyō Stark Prinzip · Freischaltung</p>
    <h1 class="gate__title">Willkommen.</h1>
    <p class="gate__lead">Gib einmalig deine E-Mail und deinen persönlichen Code ein. Danach öffnet sich die App auf diesem Gerät direkt.</p>
    <form class="gate__form" novalidate>
      <label for="gate-mail">E-Mail</label>
      <input id="gate-mail" type="email" inputmode="email" autocomplete="email" autocapitalize="off" spellcheck="false" value="${esc(email)}" placeholder="name@beispiel.at">
      <label for="gate-code">Code</label>
      <input id="gate-code" type="text" autocomplete="one-time-code" autocapitalize="characters" spellcheck="false" placeholder="XXXX-XXXX">
      <button class="btn primary block" type="submit">Freischalten</button>
      <p class="gate__msg" role="status" aria-live="polite">${esc(message)}</p>
    </form>
    <p class="gate__hint">Noch keinen Code? Schreib an <a href="mailto:jumyostarkprinzip@phinance.family">jumyostarkprinzip@phinance.family</a>.</p>
  </section>`;
  const f = root.querySelector("form");
  const msg = root.querySelector(".gate__msg");
  root.querySelector(email ? "#gate-code" : "#gate-mail").focus();
  f.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const mail = f.querySelector("#gate-mail").value;
    const code = f.querySelector("#gate-code").value;
    const btn = f.querySelector("button");
    btn.disabled = true;
    msg.textContent = "Wird geprüft …";
    try {
      const res = await fetch("../zugang.json", { cache: "no-store" });
      if (!res.ok) throw new Error("netz");
      const pub = await res.json();
      // Mit E-Mail: persönlicher Code; ohne E-Mail: gemeinsamer Website-Code (läuft parallel)
      const siteRaw = mail.trim()
        ? await Z.siteFromPersonal(pub, mail, code)
        : await Z.siteKeyFromShared(code, pub.site.s, pub.site.n);
      const appRaw = await Z.appFromSite(pub, siteRaw);
      msg.textContent = "Freigeschaltet – die App startet …";
      store(appRaw);
      await run(appRaw);
    } catch (e) {
      btn.disabled = false;
      msg.textContent =
        e?.message === "netz"
          ? "Keine Verbindung – für die Freischaltung braucht es einmal Internet."
          : "E-Mail oder Code stimmen nicht. Bitte prüf beides noch einmal.";
    }
  });
}

(async () => {
  const saved = stored();
  if (!saved) return form();
  try {
    await run(Z.unb64(saved));
  } catch (e) {
    if (e?.message === "netz") {
      root.innerHTML = `<p class="boot">Keine Verbindung – bitte später noch einmal öffnen.</p>`;
      return;
    }
    // Schlüssel passt nicht mehr (z. B. neu vergeben): noch einmal freischalten
    forget();
    form("Bitte schalte die App noch einmal frei.");
  }
})();
