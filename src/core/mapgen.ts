import { BIOMES, biomeAt, biomeIndex, type BiomeId } from '../data/biomes';
import type { ScenarioDef } from '../data/scenarios';
import { fbm } from './noise';
import { Rng } from './rng';

export interface GeneratedMap {
  w: number;
  h: number;
  biome: Uint8Array;
  flora: Uint8Array;
  path: Uint8Array;
  entrance: number;
}

const FLORA_CODE: Record<string, number> = { arbre: 1, sapin: 1, palmier: 1, acacia: 1, roseau: 2, buisson: 2, rocher: 3 };

/** Génère la carte d'une réserve : terrains, rivière, lacs, végétation, entrée. */
export function generateMap(sc: ScenarioDef, seed: number): GeneratedMap {
  const w = sc.size;
  const h = sc.size;
  const rng = new Rng(seed ^ 0x5eed);
  const biome = new Uint8Array(w * h).fill(biomeIndex(sc.base));
  const flora = new Uint8Array(w * h);
  const path = new Uint8Array(w * h);
  const set = (x: number, y: number, b: BiomeId): void => {
    if (x >= 0 && y >= 0 && x < w && y < h) biome[y * w + x] = biomeIndex(b);
  };

  sc.layers.forEach((layer, li) => {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (fbm(seed + li * 977, x, y, layer.scale) > layer.threshold) set(x, y, layer.biome);
      }
    }
  });

  // Lacs : disques bruités.
  for (let l = 0; l < sc.lakes; l++) {
    const cx = rng.int(6, w - 4);
    const cy = rng.int(4, h - 4);
    const r = rng.range(1.8, 3.6);
    for (let y = Math.floor(cy - r - 2); y <= cy + r + 2; y++) {
      for (let x = Math.floor(cx - r - 2); x <= cx + r + 2; x++) {
        const d = Math.hypot(x - cx, y - cy) + (fbm(seed + 31 * l, x, y, 3) - 0.5) * 2;
        if (d < r) set(x, y, sc.base === 'neige' ? 'glace' : 'eau');
        else if (d < r + 1.2 && sc.base !== 'neige' && rng.chance(0.6)) set(x, y, sc.base === 'savane' ? 'marais' : sc.base === 'marais' ? 'marais' : 'sable');
      }
    }
  }

  // Rivière : du haut vers le bas, en serpentant, dans la moitié droite.
  if (sc.river) {
    let x = Math.floor(w * rng.range(0.55, 0.75));
    for (let y = 0; y < h; y++) {
      set(x, y, 'eau');
      set(x + 1, y, 'eau');
      if (rng.chance(0.5)) set(x - 1, y, 'marais');
      if (rng.chance(0.5)) set(x + 2, y, 'marais');
      if (rng.chance(0.35)) x += rng.chance(0.5) ? 1 : -1;
      x = Math.max(Math.floor(w * 0.4), Math.min(w - 4, x));
    }
  }

  // Entrée : bord gauche, au milieu, avec un parvis praticable.
  const ey = Math.floor(h / 2);
  for (let y = ey - 2; y <= ey + 2; y++) for (let x = 0; x < 6; x++) set(x, y, sc.base === 'neige' ? 'neige' : sc.base === 'marais' ? 'prairie' : sc.base);
  for (let x = 0; x < 4; x++) path[ey * w + x] = 1;
  const entrance = ey * w;

  // Végétation naturelle.
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (path[i] || (x < 6 && Math.abs(y - ey) <= 2)) continue;
      const def = BIOMES[biomeAt(biome[i] as number)];
      if (!def.flora) continue;
      const dens = sc.floraDensity * (fbm(seed + 555, x, y, 5) * 1.6);
      if (rng.chance(dens)) flora[i] = FLORA_CODE[def.flora] ?? 0;
      else if (rng.chance(0.015)) flora[i] = 3;
    }
  }
  return { w, h, biome, flora, path, entrance };
}
