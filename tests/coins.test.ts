// Le gain vole jusqu'à la caisse : pièces en arc de la carte au compteur de trésorerie.
import { describe, expect, it } from 'vitest';
import { arcPoint, coinCount, flightFrames, shouldFly } from '../src/ui/coins';
import { digest } from '../src/render/emotes';

describe('pièces qui volent jusqu’à la caisse', () => {
  it('plus la recette est grosse, plus il y a de pièces (de 1 à 5)', () => {
    const n = [5, 30, 100, 300, 2000].map(coinCount);
    expect(n).toEqual([1, 2, 3, 4, 5]);
  });
  it('le vol part du gain, monte au-dessus des deux points et finit dans le compteur', () => {
    const a = { x: 200, y: 500 };
    const b = { x: 60, y: 40 };
    expect(arcPoint(a, b, 0)).toEqual(a);
    expect(arcPoint(a, b, 1)).toEqual(b);
    const ys = Array.from({ length: 21 }, (_, i) => arcPoint(a, b, i / 20).y);
    expect(Math.min(...ys)).toBeLessThan(b.y);
  });
  it('la pièce jaillit, puis rapetisse en entrant dans la caisse', () => {
    const f = flightFrames({ x: 0, y: 300 }, { x: 0, y: 0 });
    const scale = (t: string) => Number(/scale\(([\d.]+)\)/.exec(t)?.[1]);
    expect(scale(f[2]!.transform)).toBeGreaterThan(scale(f[0]!.transform));
    expect(scale(f.at(-1)!.transform)).toBeLessThan(scale(f[2]!.transform));
    expect(f.at(-1)!.transform).toContain('translate(0.0px, 0.0px)');
  });
  it('pas de vol hors écran, en pause, en avance très rapide ni en mouvements réduits', () => {
    const p = { x: 100, y: 100 };
    expect(shouldFly(p, 400, 800, 1, false)).toBe(true);
    expect(shouldFly(p, 400, 800, 3, false)).toBe(true);
    expect(shouldFly(p, 400, 800, 0, false)).toBe(false);
    expect(shouldFly(p, 400, 800, 8, false)).toBe(false);
    expect(shouldFly(p, 400, 800, 1, true)).toBe(false);
    expect(shouldFly({ x: -5, y: 100 }, 400, 800, 1, false)).toBe(false);
  });
  it('chaque pièce « +N € » garde sa somme pour le vol', () => {
    const d = digest([{ kind: 'billet', x: 5, y: 5, amount: 12 }, { kind: 'billet', x: 5.4, y: 5, amount: 30 }]);
    const coin = d.floaters.find((f) => f.text.endsWith('€'));
    expect(coin?.amount).toBe(42);
  });
});
