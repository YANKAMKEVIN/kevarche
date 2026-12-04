/**
 * Le vocabulaire du carnet de naturaliste : on ne « joue » pas, on part en relevé.
 * Module pur (testé dans tests/carnet.test.ts) : tous les libellés d'action du menu viennent d'ici.
 */
export const VERBE = 'Partir en relevé';

export const MOTS = {
  /** Gros bouton de l'accueil, pour un nouveau joueur. */
  partir: VERBE,
  /** Gros bouton de l'accueil quand une partie est sauvegardée. */
  reprendre: 'Reprendre le relevé',
  /** Bouton de la fiche de fondation d'une réserve. */
  fonder: VERBE,
  /** Pause : retour sur le terrain. */
  retour: 'Reprendre le relevé',
  /** Entrées discrètes de l'accueil. */
  campagne: 'Campagne',
  libre: 'Réserve libre',
  charger: 'Charger',
} as const;

/** En-tête de la page de garde du carnet. */
export const CARNET = {
  entete: 'Carnet de terrain',
  numero: 'N° 7',
  observateur: 'Kevin',
} as const;

/** Libellé de planche d'herbier (numérotation des réserves de la campagne). */
export const planche = (n: number): string => `Pl. ${n}`;
