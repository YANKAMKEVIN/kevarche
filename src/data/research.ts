export interface ResearchDef {
  id: string;
  name: string;
  desc: string;
  /** Coût en points de conservation. */
  cost: number;
  /** Jours de travail pour un chercheur. */
  days: number;
  requires?: string;
}

export const RESEARCH_LIST: ResearchDef[] = [
  { id: 'enrichissement', name: 'Enrichissement', desc: 'Débloque plateformes et jeux d’enrichissement.', cost: 8, days: 3 },
  { id: 'accueil', name: 'Accueil des visiteurs', desc: 'Débloque restaurant, belvédère et aire de jeux.', cost: 10, days: 4 },
  { id: 'climat', name: 'Confort climatique', desc: 'Débloque blocs de glace et lampes chauffantes.', cost: 10, days: 4 },
  { id: 'nutrition', name: 'Nutrition', desc: 'La nourriture coûte 25 % de moins.', cost: 14, days: 5, requires: 'enrichissement' },
  { id: 'reproduction', name: 'Programme d’élevage', desc: 'Les naissances sont deux fois plus fréquentes.', cost: 20, days: 6, requires: 'enrichissement' },
  { id: 'medecine', name: 'Médecine vétérinaire', desc: 'Les animaux guérissent plus vite et vivent plus longtemps.', cost: 18, days: 6, requires: 'nutrition' },
  { id: 'pedagogie', name: 'Pédagogie', desc: 'Les visiteurs font plus de dons (+50 %).', cost: 16, days: 5, requires: 'accueil' },
  { id: 'reintroduction', name: 'Réintroduction', desc: 'Relâcher un animal rapporte 50 % de points en plus.', cost: 24, days: 7, requires: 'reproduction' },
];

export const RESEARCH: Record<string, ResearchDef> = Object.fromEntries(RESEARCH_LIST.map((r) => [r.id, r]));
