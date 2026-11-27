/** Les terrains de la réserve. L'ordre fixe l'identifiant stocké dans la grille. */
export const BIOME_IDS = ['prairie', 'savane', 'foret', 'jungle', 'marais', 'eau', 'sable', 'roche', 'neige', 'glace'] as const;
export type BiomeId = (typeof BIOME_IDS)[number];

export interface BiomeDef {
  id: BiomeId;
  name: string;
  /** Couleurs peintes : base, ombre, lumière. */
  base: string;
  shade: string;
  light: string;
  /** Coût pour repeindre une case avec ce terrain. */
  cost: number;
  /** Peut-on y poser une allée ou un bâtiment ? */
  walkable: boolean;
  /** Végétation naturelle typique (pour la génération). */
  flora: 'arbre' | 'sapin' | 'palmier' | 'acacia' | 'roseau' | 'buisson' | 'rocher' | null;
}

export const BIOMES: Record<BiomeId, BiomeDef> = {
  prairie: { id: 'prairie', name: 'Prairie', base: '#8fb35a', shade: '#6f9444', light: '#b8cf7a', cost: 8, walkable: true, flora: 'arbre' },
  savane: { id: 'savane', name: 'Savane', base: '#d2b25e', shade: '#b18f45', light: '#e8cf86', cost: 10, walkable: true, flora: 'acacia' },
  foret: { id: 'foret', name: 'Forêt', base: '#5d8a48', shade: '#456d36', light: '#82a95f', cost: 12, walkable: true, flora: 'sapin' },
  jungle: { id: 'jungle', name: 'Forêt humide', base: '#3f8a58', shade: '#2c6c45', light: '#64a874', cost: 16, walkable: true, flora: 'palmier' },
  marais: { id: 'marais', name: 'Marais', base: '#6f9a6a', shade: '#557f55', light: '#93b98a', cost: 12, walkable: true, flora: 'roseau' },
  eau: { id: 'eau', name: 'Eau', base: '#4b9bb5', shade: '#357f99', light: '#7cc2d4', cost: 25, walkable: false, flora: null },
  sable: { id: 'sable', name: 'Sable', base: '#e3cf98', shade: '#c9b27a', light: '#f3e4b8', cost: 8, walkable: true, flora: 'buisson' },
  roche: { id: 'roche', name: 'Roche', base: '#a39684', shade: '#857a6b', light: '#c3b8a6', cost: 14, walkable: true, flora: 'rocher' },
  neige: { id: 'neige', name: 'Neige', base: '#e9f0f2', shade: '#c7d5db', light: '#ffffff', cost: 18, walkable: true, flora: 'sapin' },
  glace: { id: 'glace', name: 'Banquise', base: '#bfe3ee', shade: '#94c9d9', light: '#e4f6fb', cost: 22, walkable: false, flora: null },
};

export const biomeAt = (i: number): BiomeId => BIOME_IDS[i] ?? 'prairie';
export const biomeIndex = (b: BiomeId): number => BIOME_IDS.indexOf(b);
export const isBiomeId = (v: unknown): v is BiomeId => typeof v === 'string' && (BIOME_IDS as readonly string[]).includes(v);
