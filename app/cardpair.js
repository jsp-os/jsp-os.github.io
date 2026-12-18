// Jumyō Stark Prinzip Mobil – zwei Karten direkt untereinander (1.354.0, wie arrangeRunsPaired am
// PC 1.0.416): Mahlzeiten über dem Wasserhaushalt. Das Paar steht an der Stelle der früheren der
// beiden Karten; fehlt eine, bleibt die Liste unverändert.

/** @template {{id: string}} T @param {T[]} list @param {string} first @param {string} second @returns {T[]} */
export function pairCards(list, first, second) {
  const a = list.find((c) => c.id === first);
  const b = list.find((c) => c.id === second);
  if (!a || !b) return list;
  const at = Math.min(list.indexOf(a), list.indexOf(b));
  const rest = list.filter((c) => c !== a && c !== b);
  return [...rest.slice(0, at), a, b, ...rest.slice(at)];
}
