import { existsSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PLANCHES, plancheUrl } from '../src/data/planches';
import { SPECIES } from '../src/data/species';

describe('planches de naturaliste', () => {
  it('chaque planche peinte correspond à une espèce et existe, légère pour le téléphone', () => {
    for (const id of PLANCHES) {
      expect(SPECIES[id], id).toBeDefined();
      const file = `public/${plancheUrl('', id)}`;
      expect(existsSync(file), file).toBe(true);
      expect(statSync(file).size).toBeLessThan(120_000);
    }
  });

  it('les 22 espèces ont leur planche', () => {
    expect([...PLANCHES].sort()).toEqual(Object.keys(SPECIES).sort());
  });
});
