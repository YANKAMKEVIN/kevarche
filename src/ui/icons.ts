/** Icônes vectorielles maison (trait 1,8, coins arrondis). */
const P: Record<string, string> = {
  main: '<path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V12m0-7.5a1.5 1.5 0 0 1 3 0V12m0-6a1.5 1.5 0 0 1 3 0v6m0-3.5a1.5 1.5 0 0 1 3 0V15a7 7 0 0 1-7 7h-1a7 7 0 0 1-5.6-2.8L4.6 15.6a1.6 1.6 0 0 1 2.4-2l1 1"/>',
  allee: '<path d="M6 21c2-6 3-12 4-18M18 21c-2-6-3-12-4-18M12 5v2m0 4v2m0 4v3"/>',
  enclos: '<path d="M3 20V9m6 11V9m6 11V9m6 11V9M3 12h18M3 17h18M3 9l0-3m6 3V6m6 3V6m6 3V6"/>',
  terrain: '<path d="M12 22a8 8 0 0 1-8-8c0-4 3-7 4-10 2 3 2 4 4 4 1-2 1-4 0-6 4 2 8 6 8 12a8 8 0 0 1-8 8z"/>',
  habitat: '<path d="M4 20h16M7 20v-5l5-4 5 4v5M10 20v-3h4v3M17 8a3 3 0 1 0-6 0"/>',
  visiteurs: '<circle cx="9" cy="7" r="3"/><path d="M3 21v-1a6 6 0 0 1 12 0v1M16 3.5a3 3 0 0 1 0 6M18 14a5 5 0 0 1 3 5v2"/>',
  deco: '<path d="M12 22V12M12 12c-4 0-6-3-6-6 3 0 6 2 6 6zm0 0c4 0 6-3 6-6-3 0-6 2-6 6zM8 22h8"/>',
  personnel: '<circle cx="12" cy="7" r="4"/><path d="M5 21v-1a7 7 0 0 1 14 0v1M9 4.5h6"/>',
  recherche: '<path d="M9 3h6M10 3v6L4.5 18.5A2 2 0 0 0 6.2 21.5h11.6a2 2 0 0 0 1.7-3L14 9V3M7.5 15h9"/>',
  journal: '<path d="M4 4h12a4 4 0 0 1 4 4v12H8a4 4 0 0 1-4-4zM8 9h8M8 13h8M8 17h5"/>',
  finances: '<path d="M3 3v18h18M7 15l4-4 3 3 6-7"/>',
  demolir: '<path d="M3 6h18M8 6V4h8v2M6 6l1 15h10l1-15M10 10v7M14 10v7"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  play: '<path d="M7 4l13 8-13 8z"/>',
  ff: '<path d="M3 5l9 7-9 7zM12 5l9 7-9 7z"/>',
  fff: '<path d="M2 6l6 6-6 6zM9 6l6 6-6 6zM16 6l6 6-6 6z"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  fermer: '<path d="M6 6l12 12M18 6L6 18"/>',
  coeur: '<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/>',
  feuille: '<path d="M5 19c0-9 6-14 15-14 0 9-5 15-14 15M5 19l8-8"/>',
  etoile: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
  argent: '<circle cx="12" cy="12" r="9"/><path d="M15 9a3 3 0 0 0-3-1.5c-1.7 0-3 .9-3 2.2 0 3 6 1.6 6 4.6 0 1.3-1.3 2.2-3 2.2A3.4 3.4 0 0 1 9 15M12 6v1.5m0 9V18"/>',
  calendrier: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  cible: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  sauver: '<path d="M5 3h11l3 3v15H5zM8 3v5h7V3M8 21v-7h8v7"/>',
  patte: '<circle cx="7" cy="10" r="2"/><circle cx="11" cy="6" r="2"/><circle cx="16" cy="7" r="2"/><circle cx="18.5" cy="12" r="2"/><path d="M8 18c0-3 2-5 4.5-5s4.5 2.5 4.5 5-2 3-4.5 2-4.5 1-4.5-2z"/>',
  son: '<path d="M4 9v6h4l5 4V5L8 9zM16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/>',
  muet: '<path d="M4 9v6h4l5 4V5L8 9zM17 9l5 6m0-6l-5 6"/>',
  fleche: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  ticket: '<path d="M3 8a2 2 0 0 0 0 4v0a2 2 0 0 1 0 4v2h18v-2a2 2 0 0 1 0-4 2 2 0 0 0 0-4V6H3z M14 6v12" />',
};

export function icon(name: string, cls = ''): string {
  return `<svg class="ico ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] ?? ''}</svg>`;
}
