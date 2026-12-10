import { describe, expect, it } from 'vitest';
import { Camera } from '../src/render/camera';
import { FETE_S, FEU_S, MAX_SALVES, MIN_SALVES, VOL_S, cadreFete, etincelle, glisse, salves } from '../src/render/fete';

const enclos = [
  { x: 6, y: 10, w: 6, h: 5 },
  { x: 14, y: 10, w: 5, h: 5 },
  { x: 6, y: 18, w: 8, h: 6 },
];

describe('la fête de la réserve', () => {
  it('la caméra cadre tous les enclos dans la vue du téléphone, sous la banderole', () => {
    const cam = new Camera();
    Object.assign(cam, { vw: 412, vh: 915, mapW: 40, mapH: 40 });
    const c = cadreFete(enclos, cam);
    Object.assign(cam, c);
    for (const e of enclos) {
      for (const [x, y] of [[e.x, e.y], [e.x + e.w, e.y], [e.x, e.y + e.h], [e.x + e.w, e.y + e.h]] as const) {
        const p = cam.toScreen(x, y);
        expect(p.x).toBeGreaterThanOrEqual(0);
        expect(p.x).toBeLessThanOrEqual(412);
        expect(p.y).toBeGreaterThan(915 * 0.2);
        expect(p.y).toBeLessThan(915);
      }
    }
    expect(c.zoom).toBeGreaterThanOrEqual(0.35);
    expect(c.zoom).toBeLessThanOrEqual(1.6);
  });

  it('sans enclos, elle cadre toute la carte, un peu plus bas que le centre pour laisser la place à la banderole', () => {
    const c = cadreFete([], { vw: 1280, vh: 800, mapW: 32, mapH: 32 });
    expect(c.x).toBeCloseTo(c.y);
    expect(c.x).toBeLessThan(16);
    expect(c.x).toBeGreaterThan(4);
  });

  it('le glissement part de la caméra du joueur, arrive au cadre, et reste doux aux extrémités', () => {
    const de = { x: 0, y: 0, zoom: 1 };
    const vers = { x: 10, y: 20, zoom: 0.5 };
    expect(glisse(de, vers, 0)).toEqual(de);
    expect(glisse(de, vers, VOL_S)).toEqual(vers);
    expect(glisse(de, vers, VOL_S * 2)).toEqual(vers);
    expect(glisse(de, vers, VOL_S * 0.1).x).toBeLessThan(1);
    expect(glisse(de, vers, VOL_S / 2).x).toBeCloseTo(5);
  });

  it('les feux partent de l’entrée, puis d’enclos en enclos du plus proche au plus loin, en file', () => {
    const tirs = salves(enclos, { x: 0.5, y: 12.5 });
    expect(tirs).toHaveLength(MIN_SALVES);
    expect(tirs[0]).toMatchObject({ x: 0.5, y: 12.5 });
    expect(tirs[1]).toMatchObject({ x: 9, y: 12.5 });
    expect(tirs.slice(0, 4).map((t) => t.delay)).toEqual([0.25, 0.41, 0.57, 0.73].map((d) => expect.closeTo(d, 5)));
    // Petite réserve : un second tour, décalé, pour que la fête dure jusqu'à la carte.
    expect(tirs[4]).toMatchObject({ x: 2, y: 11 });
    expect(new Set(tirs.map((t) => t.col)).size).toBe(5);
    const beaucoup = Array.from({ length: 30 }, (_, i) => ({ x: i, y: i, w: 2, h: 2 }));
    const max = salves(beaucoup, { x: 0, y: 0 });
    expect(max).toHaveLength(MAX_SALVES);
    // Tous les feux ont fini d'éclater avant l'arrivée de la carte… à peu près : le dernier s'éteint pendant qu'elle glisse.
    expect(max.at(-1)!.delay).toBeLessThan(FETE_S);
  });

  it('une fusée monte seule, puis s’ouvre en couronne qui s’éteint', () => {
    expect(etincelle(0, 16, 0.2).alpha).toBe(1);
    expect(etincelle(3, 16, 0.2).alpha).toBe(0);
    const ouverts = Array.from({ length: 16 }, (_, i) => etincelle(i, 16, 0.9));
    expect(ouverts.every((p) => p.alpha > 0)).toBe(true);
    const rayons = ouverts.map((p) => Math.hypot(p.dx, p.dy + 70));
    expect(Math.max(...rayons)).toBeGreaterThan(25);
    expect(etincelle(0, 16, FEU_S).alpha).toBe(0);
    expect(etincelle(0, 16, -0.1).alpha).toBe(0);
  });
});
