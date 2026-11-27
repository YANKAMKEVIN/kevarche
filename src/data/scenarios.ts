import type { BiomeId } from './biomes';

export type Goal =
  | { kind: 'enclos'; n: number; label?: string }
  | { kind: 'especes'; n: number }
  | { kind: 'animaux'; n: number }
  | { kind: 'visiteurs'; n: number }
  | { kind: 'reputation'; n: number }
  | { kind: 'bienetre'; n: number }
  | { kind: 'naissances'; n: number; status?: 'menacees' }
  | { kind: 'relaches'; n: number }
  | { kind: 'recherches'; n: number }
  | { kind: 'argent'; n: number }
  | { kind: 'espece_bienetre'; species: string; n: number; count: number };

export interface MapLayer {
  biome: BiomeId;
  /** Seuil du bruit au-dessus duquel le terrain apparaît. */
  threshold: number;
  scale: number;
}

export interface ScenarioDef {
  id: string;
  name: string;
  region: string;
  pitch: string;
  size: number;
  base: BiomeId;
  layers: MapLayer[];
  river: boolean;
  lakes: number;
  floraDensity: number;
  money: number;
  pc: number;
  species: string[];
  goals: Goal[];
  /** Jours visés pour la médaille d'or (argent : x1,5). */
  goldDays: number;
  /** Climat : décale les saisons (froid = hivers longs). */
  climate: 'chaud' | 'tempere' | 'froid';
  accent: string;
}

export const SCENARIOS: ScenarioDef[] = [
  {
    id: 'lunebrise', name: 'Les Prés de Lunebrise', region: 'Collines tempérées', accent: '#8fb35a',
    pitch: 'Un ancien domaine agricole à rendre à la nature. Apprends le métier avec les animaux de chez nous.',
    size: 34, base: 'prairie', layers: [{ biome: 'foret', threshold: 0.58, scale: 9 }, { biome: 'roche', threshold: 0.8, scale: 6 }], river: true, lakes: 1, floraDensity: 0.16,
    money: 30000, pc: 30, species: ['cerf', 'bison', 'loup', 'castor'], climate: 'tempere', goldDays: 18,
    goals: [{ kind: 'enclos', n: 2 }, { kind: 'visiteurs', n: 150 }, { kind: 'bienetre', n: 65 }, { kind: 'naissances', n: 1 }],
  },
  {
    id: 'okavi', name: 'La Savane d’Okavi', region: 'Plaines d’Afrique australe', accent: '#d2b25e',
    pitch: 'Une concession au bord du grand fleuve. Les visiteurs viennent de loin pour voir les géants.',
    size: 38, base: 'savane', layers: [{ biome: 'prairie', threshold: 0.6, scale: 10 }, { biome: 'sable', threshold: 0.72, scale: 7 }, { biome: 'roche', threshold: 0.82, scale: 5 }], river: true, lakes: 2, floraDensity: 0.07,
    money: 40000, pc: 70, species: ['zebre', 'girafe', 'lion', 'rhino', 'elephant', 'suricate'], climate: 'chaud', goldDays: 26,
    goals: [{ kind: 'especes', n: 4 }, { kind: 'reputation', n: 3 }, { kind: 'visiteurs', n: 600 }, { kind: 'naissances', n: 2 }],
  },
  {
    id: 'roseaux', name: 'Le Delta des Roseaux', region: 'Delta intérieur', accent: '#4b9bb5',
    pitch: 'Des chenaux, des îles de papyrus et des crues saisonnières. Ta première réintroduction t’attend.',
    size: 38, base: 'marais', layers: [{ biome: 'eau', threshold: 0.6, scale: 8 }, { biome: 'prairie', threshold: 0.66, scale: 11 }, { biome: 'sable', threshold: 0.8, scale: 6 }], river: true, lakes: 3, floraDensity: 0.12,
    money: 38000, pc: 70, species: ['hippo', 'flamant', 'crocodile', 'loutre', 'castor'], climate: 'chaud', goldDays: 30,
    goals: [{ kind: 'especes', n: 4 }, { kind: 'bienetre', n: 70 }, { kind: 'visiteurs', n: 1000 }, { kind: 'relaches', n: 1 }],
  },
  {
    id: 'nuages', name: 'La Forêt des Nuages', region: 'Montagnes tropicales', accent: '#3f8a58',
    pitch: 'Une forêt humide où vivent des espèces en danger. Fais-les naître et rends-les à la forêt.',
    size: 40, base: 'jungle', layers: [{ biome: 'foret', threshold: 0.56, scale: 9 }, { biome: 'roche', threshold: 0.78, scale: 6 }, { biome: 'marais', threshold: 0.8, scale: 8 }], river: true, lakes: 1, floraDensity: 0.2,
    money: 42000, pc: 90, species: ['okapi', 'panda_roux', 'lemurien', 'tapir', 'loutre'], climate: 'chaud', goldDays: 36,
    goals: [{ kind: 'naissances', n: 3, status: 'menacees' }, { kind: 'relaches', n: 2 }, { kind: 'recherches', n: 3 }, { kind: 'reputation', n: 3.5 }],
  },
  {
    id: 'givre', name: 'Le Cap Givré', region: 'Côte arctique', accent: '#94c9d9',
    pitch: 'Le bout du monde, ses hivers longs et ses visiteurs rares. Rends la réserve rentable.',
    size: 38, base: 'neige', layers: [{ biome: 'roche', threshold: 0.6, scale: 8 }, { biome: 'glace', threshold: 0.7, scale: 9 }, { biome: 'foret', threshold: 0.8, scale: 7 }], river: false, lakes: 2, floraDensity: 0.08,
    money: 45000, pc: 90, species: ['ours_polaire', 'manchot', 'renard_polaire', 'boeuf_musque', 'loup'], climate: 'froid', goldDays: 36,
    goals: [{ kind: 'argent', n: 70000 }, { kind: 'espece_bienetre', species: 'ours_polaire', n: 80, count: 2 }, { kind: 'relaches', n: 3 }, { kind: 'visiteurs', n: 1500 }],
  },
  {
    id: 'arche', name: 'L’Arche des Vents', region: 'Le grand plateau', accent: '#c4552a',
    pitch: 'Un plateau où se rencontrent tous les climats. Bâtis la réserve dont on parlera dans le monde entier.',
    size: 46, base: 'prairie', layers: [{ biome: 'savane', threshold: 0.55, scale: 12 }, { biome: 'jungle', threshold: 0.66, scale: 10 }, { biome: 'neige', threshold: 0.74, scale: 9 }, { biome: 'marais', threshold: 0.76, scale: 8 }, { biome: 'roche', threshold: 0.86, scale: 6 }], river: true, lakes: 3, floraDensity: 0.1,
    money: 60000, pc: 140, species: ['cerf', 'bison', 'loup', 'castor', 'zebre', 'girafe', 'lion', 'rhino', 'elephant', 'suricate', 'hippo', 'flamant', 'crocodile', 'loutre', 'okapi', 'panda_roux', 'lemurien', 'tapir', 'ours_polaire', 'manchot', 'renard_polaire', 'boeuf_musque'], climate: 'tempere', goldDays: 50,
    goals: [{ kind: 'especes', n: 9 }, { kind: 'relaches', n: 5 }, { kind: 'reputation', n: 4.3 }, { kind: 'visiteurs', n: 4000 }],
  },
];

export const FREE_PLAY: ScenarioDef = {
  ...(SCENARIOS[5] as ScenarioDef), id: 'libre', name: 'Réserve libre', region: 'Bac à sable', pitch: 'Toutes les espèces, un budget confortable, aucun objectif imposé.', money: 120000, pc: 300, goals: [], goldDays: 0,
};

export const ALL_SCENARIOS = [...SCENARIOS, FREE_PLAY];
export const scenarioById = (id: string): ScenarioDef => ALL_SCENARIOS.find((s) => s.id === id) ?? (SCENARIOS[0] as ScenarioDef);
