import { describe, expect, it } from 'vitest';
import { generateMap } from '../src/core/mapgen';
import { ALL_SCENARIOS } from '../src/data/scenarios';
import { BIOMES, biomeAt } from '../src/data/biomes';

describe('génération des cartes', () => {
  for (const sc of ALL_SCENARIOS) {
    it(`${sc.name} : taille, entrée praticable, déterministe`, () => {
      const a = generateMap(sc, 11);
      const b = generateMap(sc, 11);
      expect(a.w).toBe(sc.size);
      expect(a.biome).toEqual(b.biome);
      expect(a.flora).toEqual(b.flora);
      const ey = Math.floor(a.entrance / a.w);
      for (let x = 0; x < 4; x++) {
        expect(a.path[ey * a.w + x]).toBe(1);
        expect(BIOMES[biomeAt(a.biome[ey * a.w + x] ?? 0)].walkable).toBe(true);
      }
    });
  }
  it('graines différentes, cartes différentes', () => {
    const sc = ALL_SCENARIOS[1]!;
    expect(generateMap(sc, 1).biome).not.toEqual(generateMap(sc, 2).biome);
  });
  it('le terrain de base domine', () => {
    const sc = ALL_SCENARIOS[0]!;
    const m = generateMap(sc, 5);
    const base = [...m.biome].filter((b) => biomeAt(b) === sc.base).length;
    expect(base / m.biome.length).toBeGreaterThan(0.3);
  });
});
