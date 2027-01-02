// Jumyō Stark Prinzip Mobil – Auswahl im Wochenblick (1.417.0): Kachel, geöffnete Karte und Woche je Seite, nur
// bis zum Neuladen der App. Ohne Importe, damit auch Module ohne Oberfläche eine Auswertung öffnen können.

const state = {};
export const boardState = (page) => (state[page] ??= { tile: null, open: null, from: null, week: null });

/** Karte einer Seite öffnen (Sprung von einer anderen Seite), samt der Kachel, in der sie steht. */
export function openBoardCard(page, card, tile = null) {
  const s = boardState(page);
  s.open = card;
  s.from = tile ? "rows" : "more";
  if (tile) s.tile = tile;
}
