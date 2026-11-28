import { BIOMES, type BiomeId } from '../data/biomes';
import { ITEMS } from '../data/items';
import * as C from '../core/commands';
import { PATH_COST } from '../core/constants';
import type { World } from '../core/world';
import type { Ghost } from '../render/overlay';

export type Tool =
  | { kind: 'inspect' }
  | { kind: 'path' }
  | { kind: 'demolish' }
  | { kind: 'enclos'; fence: 1 | 2 | 3 }
  | { kind: 'terrain'; biome: BiomeId; brush: 1 | 3 }
  | { kind: 'flora'; code: 1 | 2 | 3 }
  | { kind: 'item'; type: string };

export const toolKey = (t: Tool): string => (t.kind === 'enclos' ? `enclos:${t.fence}` : t.kind === 'terrain' ? `terrain:${t.biome}` : t.kind === 'flora' ? `flora:${t.code}` : t.kind === 'item' ? `item:${t.type}` : t.kind);

type Cell = [number, number];

/** Traduit les gestes (appui, glisser, relâcher) en commandes de jeu, avec aperçu. */
export class ToolController {
  tool: Tool = { kind: 'inspect' };
  private start: Cell | null = null;
  private last: Cell | null = null;
  private painted = new Set<number>();
  ghost: Ghost | null = null;
  onError: (msg: string) => void = () => {};
  onDone: (msg?: string) => void = () => {};

  constructor(private world: () => World) {}

  set(t: Tool): void {
    this.tool = t;
    this.cancel();
  }

  cancel(): void {
    this.start = null;
    this.last = null;
    this.painted.clear();
    this.ghost = null;
  }

  get active(): boolean {
    return this.tool.kind !== 'inspect';
  }

  /** Survol sans appui : aperçu de la case. */
  hover(c: Cell): void {
    if (this.start) return;
    const w = this.world();
    const t = this.tool;
    if (t.kind === 'item') this.ghost = { kind: 'item', x: c[0], y: c[1], ok: C.canPlaceItem(w, t.type, c[0], c[1]).ok };
    else if (t.kind === 'terrain') this.ghost = { kind: 'tiles', tiles: brushCells(c, t.brush), ok: true, color: 'rgba(255,250,220,0.3)' };
    else if (t.kind === 'path' || t.kind === 'demolish' || t.kind === 'flora') this.ghost = { kind: 'tiles', tiles: [c], ok: true, color: t.kind === 'demolish' ? 'rgba(220,80,60,0.35)' : 'rgba(255,250,220,0.35)' };
    else if (t.kind === 'enclos') this.ghost = { kind: 'tiles', tiles: [c], ok: true, color: 'rgba(255,250,220,0.35)' };
    else this.ghost = null;
  }

  down(c: Cell): void {
    this.start = c;
    this.last = c;
    this.painted.clear();
    this.applyStroke(c);
    this.preview(c);
  }

  move(c: Cell): void {
    if (!this.start) return this.hover(c);
    if (this.last && this.last[0] === c[0] && this.last[1] === c[1]) return;
    // Interpolation pour ne pas sauter de case quand on glisse vite.
    if (this.last) for (const p of line(this.last, c)) this.applyStroke(p);
    this.last = c;
    this.preview(c);
  }

  up(c: Cell): void {
    if (!this.start) return;
    const w = this.world();
    const t = this.tool;
    if (t.kind === 'enclos') {
      const r = rect(this.start, c);
      const res = C.createEnclosure(w, r.x, r.y, r.w, r.h, t.fence);
      if (!res.ok) this.onError(res.reason);
      else this.onDone('enclos');
    } else if (this.painted.size) this.onDone(t.kind);
    this.start = null;
    this.last = null;
    this.painted.clear();
    this.hover(c);
  }

  private preview(c: Cell): void {
    const w = this.world();
    const t = this.tool;
    if (t.kind === 'enclos' && this.start) {
      const r = rect(this.start, c);
      const can = C.canPlaceEnclosure(w, r.x, r.y, r.w, r.h);
      const cost = C.enclosureCost(r.w, r.h, t.fence);
      this.ghost = { kind: 'rect', ...r, ok: can.ok && w.canAfford(cost), label: can.ok ? `${r.w} × ${r.h} · ${cost.toLocaleString('fr-FR')} €` : can.reason };
    } else this.hover(c);
  }

  private applyStroke(c: Cell): void {
    const w = this.world();
    const t = this.tool;
    const key = c[1] * w.s.w + c[0];
    if (this.painted.has(key) && t.kind !== 'terrain') return;
    let res: C.Result | null = null;
    switch (t.kind) {
      case 'path':
        if (!w.isPath(c[0], c[1])) res = C.buildPath(w, c[0], c[1]);
        break;
      case 'demolish':
        res = C.demolish(w, c[0], c[1]);
        break;
      case 'terrain':
        for (const p of brushCells(c, t.brush)) {
          const k = p[1] * w.s.w + p[0];
          if (this.painted.has(k) || !w.inside(p[0], p[1])) continue;
          this.painted.add(k);
          const r = C.paint(w, p[0], p[1], t.biome);
          if (!r.ok && r.reason.startsWith('Pas assez')) res = r;
        }
        return void (res && this.onError(res.reason));
      case 'flora':
        res = C.plantFlora(w, c[0], c[1], t.code);
        break;
      case 'item':
        if (this.painted.size && !['banc', 'poubelle', 'fleurs', 'lanterne', 'rocher', 'tronc', 'buisson', 'arbre', 'arbre_deco'].includes(t.type)) return;
        res = C.placeItem(w, t.type, c[0], c[1]);
        break;
      default:
        return;
    }
    this.painted.add(key);
    if (res && !res.ok && (this.painted.size === 1 || res.reason.startsWith('Pas assez'))) this.onError(res.reason);
  }
}

export function rect(a: Cell, b: Cell): { x: number; y: number; w: number; h: number } {
  const x = Math.min(a[0], b[0]);
  const y = Math.min(a[1], b[1]);
  return { x, y, w: Math.abs(a[0] - b[0]) + 1, h: Math.abs(a[1] - b[1]) + 1 };
}

export function brushCells(c: Cell, brush: 1 | 3): Cell[] {
  if (brush === 1) return [c];
  const out: Cell[] = [];
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) out.push([c[0] + dx, c[1] + dy]);
  return out;
}

/** Cases traversées entre deux cases (Bresenham, pas en croix pour les allées). */
export function line(a: Cell, b: Cell): Cell[] {
  const out: Cell[] = [];
  let [x, y] = a;
  const [x1, y1] = b;
  const sx = Math.sign(x1 - x);
  const sy = Math.sign(y1 - y);
  let guard = 0;
  while ((x !== x1 || y !== y1) && guard++ < 200) {
    if (Math.abs(x1 - x) >= Math.abs(y1 - y)) x += sx;
    else y += sy;
    out.push([x, y]);
  }
  return out;
}

export function toolCost(t: Tool): number {
  if (t.kind === 'path') return PATH_COST;
  if (t.kind === 'terrain') return BIOMES[t.biome].cost;
  if (t.kind === 'item') return ITEMS[t.type]?.cost ?? 0;
  if (t.kind === 'flora') return 30;
  return 0;
}
