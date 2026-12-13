// Jumyō Stark Prinzip Mobil – Tabellen mit höchstens N sichtbaren Zeilen (1.229.0, wie `ui/components/ScrollRows.tsx` am PC).
//
// `<div class="table-scroll" data-rows="10">` mit einer Tabelle: Ist sie länger als N Zeilen, bekommt der Rahmen die
// Höhe von Kopfzeile + N Zeilen; der Rest ist per Bildlaufleiste erreichbar, die Kopfzeile bleibt stehen.
// Seit 1.231.0 auch für Listen: `<div class="table-scroll" data-rows="7"><ul>…</ul></div>` (Lücke zwischen Einträgen
// wird mitgezählt).

export function limitRows(root) {
  for (const el of root.querySelectorAll(".table-scroll[data-rows]")) {
    const rows = Number(el.dataset.rows) || 10;
    // Tabellen: Zeilen im tbody; Listen (1.231.0, z. B. HRT-Protokoll): Einträge `ul > li`
    const body = el.querySelector("tbody") ? [...el.querySelectorAll("tbody > tr")] : [...el.querySelectorAll(":scope > ul > li")];
    el.style.maxHeight = "";
    el.classList.remove("table-scroll--rows");
    if (body.length <= rows) continue;
    if (!el.querySelector("tbody")) {
      // Liste: bis zur Unterkante des N-ten Eintrags (Abstände zwischen den Einträgen inklusive)
      const top = el.getBoundingClientRect().top;
      el.style.maxHeight = `${Math.ceil(body[rows - 1].getBoundingClientRect().bottom - top + 2)}px`;
      el.classList.add("table-scroll--rows");
      continue;
    }
    const head = el.querySelector("thead")?.getBoundingClientRect().height ?? 0;
    const height = body.slice(0, rows).reduce((s, r) => s + r.getBoundingClientRect().height, 0);
    el.style.maxHeight = `${Math.ceil(head + height + 2)}px`;
    el.classList.add("table-scroll--rows");
  }
}
