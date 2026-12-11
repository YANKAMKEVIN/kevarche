import { describe, expect, it } from 'vitest';
import { cadreOuverture, CASES_EN_LARGEUR, OUVERTURE_S, travelling, zoomOuverture } from '../src/render/ouverture';
import { TW } from '../src/render/camera';

describe("plan d'ouverture", () => {
  it('garde le zoom d’avant sur grand écran', () => {
    expect(zoomOuverture(1280, 0.5)).toBeCloseTo(0.675);
  });

  it('rapproche la caméra sur téléphone (≈ 14 cases en largeur)', () => {
    const z = zoomOuverture(360, 0.3);
    expect(z).toBeGreaterThan(0.3 * 1.35);
    expect(z).toBeCloseTo(360 / (CASES_EN_LARGEUR * (TW / 2)));
  });

  it('ne dépasse jamais 1,1 et ne recule jamais sous le plan d’avant', () => {
    expect(zoomOuverture(690, 0.1)).toBeLessThanOrEqual(1.1);
    expect(zoomOuverture(360, 2)).toBeCloseTo(2.7);
  });

  it('vise l’allée de l’entrée quand la réserve est vide, portail dans le cadre sur téléphone', () => {
    expect(cadreOuverture(1280, 0.5, 12, [])).toMatchObject({ x: 7, y: 13 });
    expect(cadreOuverture(360, 0.3, 12, [])).toMatchObject({ x: 4, y: 13 });
  });

  it('vise le milieu des enclos d’une partie reprise', () => {
    const c = cadreOuverture(1280, 0.5, 12, [
      { x: 4, y: 4, w: 4, h: 4 },
      { x: 12, y: 10, w: 4, h: 2 },
    ]);
    expect(c).toMatchObject({ x: 10, y: 8 });
  });

  it('part du plan large et arrive pile sur le plan rapproché', () => {
    const de = { x: 20, y: 20, zoom: 0.3 };
    const vers = { x: 7, y: 13, zoom: 0.8 };
    expect(travelling(de, vers, 0)).toEqual(de);
    const fin = travelling(de, vers, OUVERTURE_S);
    expect(fin.x).toBeCloseTo(7);
    expect(fin.zoom).toBeCloseTo(0.8);
    expect(travelling(de, vers, 99)).toEqual(fin);
  });

  it('zoome sans à-coup ni recul', () => {
    const de = { x: 0, y: 0, zoom: 0.3 };
    const vers = { x: 5, y: 5, zoom: 0.9 };
    let avant = 0;
    for (let t = 0; t <= OUVERTURE_S; t += 0.05) {
      const z = travelling(de, vers, t).zoom;
      expect(z).toBeGreaterThanOrEqual(avant);
      avant = z;
    }
  });
});
