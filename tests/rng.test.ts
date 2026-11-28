import { describe, expect, it } from 'vitest';
import { Rng, hashString, rngFromState } from '../src/core/rng';
import { fbm } from '../src/core/noise';

describe('aléatoire déterministe', () => {
  it('même graine, même suite', () => {
    const a = new Rng(42);
    const b = new Rng(42);
    for (let i = 0; i < 50; i++) expect(a.next()).toBe(b.next());
  });
  it('reprend depuis un état sauvegardé', () => {
    const a = new Rng(9);
    a.next();
    const b = rngFromState(a.getState());
    expect(b.next()).toBe(a.next());
  });
  it('bornes respectées', () => {
    const r = new Rng(1);
    for (let i = 0; i < 500; i++) {
      const v = r.int(3, 7);
      expect(v).toBeGreaterThanOrEqual(3);
      expect(v).toBeLessThan(7);
    }
  });
  it('hash stable et bruit dans [0, 1]', () => {
    expect(hashString('kev')).toBe(hashString('kev'));
    for (let i = 0; i < 100; i++) {
      const v = fbm(3, i * 0.7, i * 1.3, 6);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
    }
  });
});
