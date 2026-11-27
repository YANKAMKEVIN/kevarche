/** Rythme de la simulation. */
export const TICKS_PER_DAY = 480;
export const TICKS_PER_SECOND = 16;
export const DAYS_PER_SEASON = 7;
export const SEASONS = ['Printemps', 'Été', 'Automne', 'Hiver'] as const;
export type Season = (typeof SEASONS)[number];

export const PATH_COST = 12;
export const FENCE_COST = [0, 18, 34, 60] as const;
export const DEMOLISH_REFUND = 0.4;
export const MAX_VISITORS = 140;
export const BANKRUPT_DAYS = 10;
export const BANKRUPT_LIMIT = -8000;

export type StaffRole = 'soigneur' | 'veterinaire' | 'entretien' | 'guide' | 'chercheur';
export const STAFF: Record<StaffRole, { name: string; plural: string; salary: number; hire: number; desc: string; needs?: string }> = {
  soigneur: { name: 'Soigneur', plural: 'Soigneurs', salary: 70, hire: 300, desc: 'Nourrit et nettoie jusqu’à 3 enclos par jour.' },
  veterinaire: { name: 'Vétérinaire', plural: 'Vétérinaires', salary: 130, hire: 600, desc: 'Soigne les animaux malades ou blessés.', needs: 'veterinaire' },
  entretien: { name: 'Agent d’entretien', plural: 'Agents d’entretien', salary: 45, hire: 150, desc: 'Ramasse les déchets dans les allées.' },
  guide: { name: 'Guide', plural: 'Guides', salary: 60, hire: 250, desc: 'Raconte les animaux : visiteurs plus heureux et plus de dons.' },
  chercheur: { name: 'Chercheur', plural: 'Chercheurs', salary: 110, hire: 500, desc: 'Fait avancer la recherche.', needs: 'recherche' },
};
export const STAFF_ROLES = Object.keys(STAFF) as StaffRole[];
export const KEEPER_CAPACITY = 3;
