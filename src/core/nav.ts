import { ITEMS, type Need } from '../data/items';
import type { World } from './world';

/** Point d'intérêt accessible depuis une case d'allée. */
export interface Poi {
  kind: 'enc' | 'item';
  id: number;
  /** Case d'allée d'où l'on en profite. */
  tile: number;
  need?: Need;
}

interface NavCache {
  rev: number;
  fields: Map<number, Int16Array>;
  pois: Poi[];
  aura: Float32Array;
  bins: Int16Array;
}

const caches = new WeakMap<World, NavCache>();
const N4 = [1, -1, 0, 0];
const N4Y = [0, 0, 1, -1];

function cache(w: World): NavCache {
  const rev = w.pathRev;
  let c = caches.get(w);
  if (!c || c.rev !== rev) {
    c = { rev, fields: new Map(), pois: [], aura: new Float32Array(w.s.w * w.s.h), bins: new Int16Array(w.s.w * w.s.h).fill(99) };
    buildPois(w, c);
    caches.set(w, c);
  }
  return c;
}

/** Distances (en cases d'allée) jusqu'à la case cible ; -1 si inaccessible. */
export function field(w: World, target: number): Int16Array {
  const c = cache(w);
  let f = c.fields.get(target);
  if (f) return f;
  const { w: W, h: H } = w.s;
  f = new Int16Array(W * H).fill(-1);
  if (w.s.path[target]) {
    const q = new Int32Array(W * H);
    let qh = 0;
    let qt = 0;
    q[qt++] = target;
    f[target] = 0;
    while (qh < qt) {
      const i = q[qh++] as number;
      const x = i % W;
      const y = (i - x) / W;
      const d = (f[i] as number) + 1;
      for (let k = 0; k < 4; k++) {
        const nx = x + (N4[k] as number);
        const ny = y + (N4Y[k] as number);
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const ni = ny * W + nx;
        if (f[ni] !== -1 || !w.s.path[ni]) continue;
        f[ni] = d;
        q[qt++] = ni;
      }
    }
  }
  c.fields.set(target, f);
  return f;
}

/** Case voisine suivante pour rejoindre la cible (ou -1). */
export function stepToward(w: World, from: number, target: number): number {
  const f = field(w, target);
  const d = f[from] ?? -1;
  if (d <= 0) return d === 0 ? from : -1;
  const W = w.s.w;
  const x = from % W;
  const y = (from - x) / W;
  for (let k = 0; k < 4; k++) {
    const nx = x + (N4[k] as number);
    const ny = y + (N4Y[k] as number);
    if (nx < 0 || ny < 0 || nx >= W || ny >= w.s.h) continue;
    const ni = ny * W + nx;
    if (f[ni] === d - 1) return ni;
  }
  return -1;
}

export function distance(w: World, from: number, target: number): number {
  return field(w, target)[from] ?? -1;
}

export function pois(w: World): Poi[] {
  return cache(w).pois;
}

/** Agrément du décor autour d'une case d'allée. */
export function auraAt(w: World, i: number): number {
  return cache(w).aura[i] ?? 0;
}

/** Distance à la poubelle la plus proche. */
export function binDistance(w: World, i: number): number {
  return cache(w).bins[i] ?? 99;
}

function adjacentPath(w: World, x: number, y: number): number {
  for (let k = 0; k < 4; k++) {
    const nx = x + (N4[k] as number);
    const ny = y + (N4Y[k] as number);
    if (w.isPath(nx, ny)) return w.idx(nx, ny);
  }
  return -1;
}

function buildPois(w: World, c: NavCache): void {
  for (const e of w.s.enclosures) {
    // Point de vue : la case d'allée la plus centrale le long de l'enclos.
    let best = -1;
    let bestD = Infinity;
    const cx = e.x + e.w / 2;
    const cy = e.y + e.h / 2;
    for (let y = e.y - 1; y <= e.y + e.h; y++) {
      for (let x = e.x - 1; x <= e.x + e.w; x++) {
        const border = x === e.x - 1 || x === e.x + e.w || y === e.y - 1 || y === e.y + e.h;
        const corner = (x === e.x - 1 || x === e.x + e.w) && (y === e.y - 1 || y === e.y + e.h);
        if (!border || corner || !w.isPath(x, y)) continue;
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
        if (d < bestD) {
          bestD = d;
          best = w.idx(x, y);
        }
      }
    }
    if (best >= 0) c.pois.push({ kind: 'enc', id: e.id, tile: best });
  }
  for (const it of w.s.items) {
    const def = ITEMS[it.type];
    if (!def || it.enc) continue;
    if (def.aura) {
      const r = def.aura + 1;
      for (let y = it.y - r; y <= it.y + r; y++) for (let x = it.x - r; x <= it.x + r; x++) if (w.inside(x, y)) c.aura[w.idx(x, y)] = (c.aura[w.idx(x, y)] as number) + def.aura * 0.5;
    }
    if (it.type === 'poubelle') {
      for (let y = it.y - 4; y <= it.y + 4; y++) {
        for (let x = it.x - 4; x <= it.x + 4; x++) {
          if (!w.inside(x, y)) continue;
          const d = Math.abs(x - it.x) + Math.abs(y - it.y);
          const i = w.idx(x, y);
          if (d < (c.bins[i] as number)) c.bins[i] = d;
        }
      }
    }
    if (def.need || it.type === 'boutique') {
      const tile = adjacentPath(w, it.x, it.y);
      if (tile >= 0) c.pois.push({ kind: 'item', id: it.id, tile, ...(def.need ? { need: def.need } : {}) });
    }
  }
}
