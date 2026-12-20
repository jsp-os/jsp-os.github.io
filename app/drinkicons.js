// Jumyō Stark Prinzip Mobil – Symbole vor „Koffein“ (Kaffeebohne) und „Zusätze (Tee, Sirups)“ (Teebeutel),
// 1.362.0, gleiche Formen wie am PC (src/ui/components/DrinkIcons.tsx), Vorlagen des Nutzers 20.12.2026.

const SVG = (body) =>
  `<svg class="meal-slot__icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

export const BEAN_ICON = SVG(
  '<path d="M17.37 15.1A6.2 8.6 30 1 0 6.63 8.9A6.2 8.6 30 1 0 17.37 15.1ZM15.5 5.9C12.3 8.1 15 12.6 12 14.4C10.6 15.3 9.2 16.4 8.5 18.1C9.9 16.9 11.9 16.7 13.3 15.4C16.3 13.2 13.4 8.4 15.5 5.9Z" fill="currentColor" fill-rule="evenodd" stroke="none"/>',
);

export const TEA_BAG_ICON = SVG(
  '<path d="M5.5 8.5h5.5l2.5 2.5V20a1.5 1.5 0 0 1-1.5 1.5H4.5A1.5 1.5 0 0 1 3 20v-9Z"/><path d="M6.8 10.6h2.9"/><path d="M8.25 10.6V6.5a5 5 0 0 1 10 0v6"/><rect x="16.5" y="12.5" width="3.5" height="5" rx="0.8" fill="currentColor"/><rect x="5" y="16.4" width="6.5" height="3.1" rx="0.6" fill="currentColor" stroke="none"/>',
);
