// Umzugshinweis (13.12.2026): Die Website zieht von lifespan-os.github.io nach jsp-os.github.io.
// Diese Datei liegt auf beiden Seiten; sichtbar wird der Hinweis nur unter der alten Adresse.
// Script 65 kopiert sie in die Wurzel der Website (umzug.js), die Seiten und die Handy-App laden sie.
(function () {
  if (location.hostname !== "lifespan-os.github.io") return;
  var ziel = "https://jsp-os.github.io" + location.pathname + location.search + location.hash;
  var app = /\/app(\/|$)/.test(location.pathname);
  function zeigen() {
    if (document.getElementById("jsp-umzug")) return;
    var bar = document.createElement("div");
    bar.id = "jsp-umzug";
    bar.setAttribute("role", "status");
    bar.style.cssText =
      "position:fixed;left:0;right:0;top:0;z-index:2147483647;background:#0e385c;color:#fff;" +
      "font:500 14px/1.4 Inter,system-ui,-apple-system,Segoe UI,Roboto,sans-serif;" +
      "padding:calc(10px + env(safe-area-inset-top)) 44px 10px 16px;box-shadow:0 2px 10px rgba(0,0,0,.25)";
    var text = app
      ? "Neue Adresse: jsp-os.github.io/app. Deine Daten nimmst du mit: Settings → Datensicherung → Sicherung erstellen, dann unter der neuen Adresse wiederherstellen."
      : "Jumyō Stark Prinzip ist umgezogen – neue Adresse: jsp-os.github.io";
    var span = document.createElement("span");
    span.textContent = text + " ";
    var link = document.createElement("a");
    link.href = ziel;
    link.textContent = app ? "Zur neuen App →" : "Zur neuen Seite →";
    link.style.cssText = "color:#ffb11d;font-weight:700;text-decoration:underline;white-space:nowrap";
    var zu = document.createElement("button");
    zu.type = "button";
    zu.setAttribute("aria-label", "Hinweis schließen");
    zu.textContent = "×";
    zu.style.cssText =
      "position:absolute;right:8px;top:calc(6px + env(safe-area-inset-top));width:32px;height:32px;border:0;" +
      "background:transparent;color:#fff;font-size:22px;line-height:32px;cursor:pointer";
    zu.onclick = function () { bar.remove(); };
    bar.appendChild(span);
    bar.appendChild(link);
    bar.appendChild(zu);
    document.body.appendChild(bar);
  }
  if (document.body) zeigen();
  else document.addEventListener("DOMContentLoaded", zeigen);
  // Die Startseite ersetzt sich nach der Freischaltung per document.write – danach erneut zeigen.
  addEventListener("load", function () { setTimeout(zeigen, 300); });
})();
