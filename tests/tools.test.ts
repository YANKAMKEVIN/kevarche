import { describe, expect, it } from 'vitest';
import { brushCells, line, rect } from '../src/game/tools';
import { Camera } from '../src/render/camera';

describe('outils et caméra', () => {
  it('rectangle normalisé quel que soit le sens', () => {
    expect(rect([5, 5], [2, 8])).toEqual({ x: 2, y: 5, w: 4, h: 4 });
  });
  it('ligne continue sans diagonale', () => {
    const l = line([0, 0], [3, 2]);
    expect(l.at(-1)).toEqual([3, 2]);
    expect(l.length).toBe(5);
  });
  it('pinceau 3 × 3', () => {
    expect(brushCells([4, 4], 3)).toHaveLength(9);
    expect(brushCells([4, 4], 1)).toEqual([[4, 4]]);
  });
  it('projection isométrique réversible', () => {
    const c = new Camera();
    c.mapW = c.mapH = 40;
    c.x = 12;
    c.y = 20;
    c.zoom = 1.3;
    const p = c.toScreen(7.25, 3.5);
    const t = c.toTile(p.x, p.y);
    expect(t.x).toBeCloseTo(7.25);
    expect(t.y).toBeCloseTo(3.5);
  });
  it('zoom borné et ancré sous le curseur', () => {
    const c = new Camera();
    c.mapW = c.mapH = 40;
    c.x = c.y = 20;
    const before = c.toTile(100, 100);
    c.zoomAt(1.5, 100, 100);
    const after = c.toTile(100, 100);
    expect(after.x).toBeCloseTo(before.x);
    c.zoomAt(100, 0, 0);
    expect(c.zoom).toBeLessThanOrEqual(2.6);
  });
});
