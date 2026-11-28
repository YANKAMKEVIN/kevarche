import { newGame } from '../src/core/sim';
import type { SlotStore } from '../src/core/save';
import type { World } from '../src/core/world';
import * as C from '../src/core/commands';

export function memStore(): SlotStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
}

export function game(scenario = 'lunebrise', seed = 7): World {
  const w = newGame(scenario, seed);
  w.s.money = 1_000_000;
  return w;
}

/** Ligne d'allée sur la rangée de l'entrée jusqu'à la colonne x1 (assèche si besoin). */
export function spine(w: World, x1: number): number {
  const ey = Math.floor(w.s.entrance / w.s.w);
  for (let x = 0; x <= x1; x++) {
    if (!w.walkable(x, ey)) C.paint(w, x, ey, 'prairie');
    if (w.s.flora[w.idx(x, ey)]) w.s.flora[w.idx(x, ey)] = 0;
    C.buildPath(w, x, ey);
  }
  return ey;
}

/** Enclos 6×6 au-dessus de l'allée, entièrement adapté à l'espèce, avec mangeoire, eau, abris et jeux. */
export function goodEnclosure(w: World, species: string, x = 4): number {
  const ey = spine(w, x + 8);
  const r = C.createEnclosure(w, x, ey - 6, 6, 6, 3);
  if (!r.ok || !r.id) throw new Error(`enclos impossible : ${r.ok ? '' : r.reason}`);
  C.setSpecies(w, r.id, species);
  const e = w.enc(r.id);
  if (!e) throw new Error('enclos');
  for (let y = e.y; y < e.y + e.h; y++) for (let xx = e.x; xx < e.x + e.w; xx++) C.paint(w, xx, y, 'prairie');
  const inner: [number, number][] = [];
  for (let y = e.y + 1; y < e.y + e.h - 1; y++) for (let xx = e.x + 1; xx < e.x + e.w - 1; xx++) inner.push([xx, y]);
  const place = (t: string): void => {
    for (const [a, b] of inner) if (C.placeItem(w, t, a, b).ok) return;
  };
  for (const t of ['mangeoire', 'abreuvoir', 'abri', 'abri', 'abri', 'arbre', 'arbre', 'tronc', 'tronc', 'rocher']) place(t);
  return r.id;
}
