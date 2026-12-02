import { ITEMS, type Need } from '../data/items';
import { SPECIES } from '../data/species';
import { MAX_VISITORS, TICKS_PER_DAY } from './constants';
import { auraAt, binDistance, distance, pois, stepToward, type Poi } from './nav';
import type { Visitor } from './state';
import { appeal } from './welfare';
import type { World } from './world';

const SPEED = 0.11;
const NEEDS: Need[] = ['faim', 'soif', 'fatigue', 'toilettes'];
const needValue = (v: Visitor, n: Need): number => (n === 'faim' ? v.hunger : n === 'soif' ? v.thirst : n === 'fatigue' ? 100 - v.energy : v.bladder);

/** Attrait total de la réserve (somme des enclos habités). */
export function parkAttraction(w: World): number {
  let sum = 0;
  for (const e of w.s.enclosures) sum += appeal(w, e);
  return sum;
}

/** Prix « juste » d'un billet selon la réputation et l'attrait. */
export function fairPrice(w: World): number {
  return Math.round(8 + w.s.reputation * 3 + Math.min(20, parkAttraction(w) / 6));
}

/** Visiteurs attendus par jour (avant aléa). */
export function expectedDaily(w: World): number {
  const attr = parkAttraction(w);
  if (attr <= 0) return 0;
  const seasonF = [1.1, 1.35, 0.9, w.scenario.climate === 'froid' ? 0.45 : 0.6][w.seasonIndex] ?? 1;
  const fair = fairPrice(w);
  const priceF = w.s.ticket <= fair ? 1 + (fair - w.s.ticket) * 0.012 : Math.max(0.1, 1 - (w.s.ticket - fair) * 0.07);
  const repF = 0.4 + w.s.reputation * 0.45;
  return 14 * Math.min(6, 0.6 + attr / 14) * repF * seasonF * priceF;
}

function entranceTile(w: World): number {
  return w.s.entrance;
}

/** Arrivées : appelé à chaque tick pendant les heures d'ouverture. */
export function spawnVisitors(w: World, rainy: boolean): void {
  if (!w.open || w.hour >= 17) return;
  const openTicks = (9 / 24) * TICKS_PER_DAY;
  const p = (expectedDaily(w) * (rainy ? 0.6 : 1)) / openTicks;
  let n = Math.floor(p) + (w.rng.chance(p - Math.floor(p)) ? 1 : 0);
  while (n-- > 0) admit(w);
}

function admit(w: World): void {
  w.earn(w.s.ticket);
  w.s.stats.visitorsTotal++;
  w.s.today.visitors++;
  if (w.s.visitors.length >= MAX_VISITORS) {
    // Foule : visiteur « virtuel » qui dépense la moyenne sans être simulé.
    w.earn(6);
    return;
  }
  const t = entranceTile(w);
  const x = t % w.s.w;
  const y = Math.floor(t / w.s.w);
  if (w.s.ticket > 0) w.emit({ kind: 'billet', x: x + 0.5, y: y + 0.5, amount: w.s.ticket });
  w.s.visitors.push({
    id: w.newId(),
    x: x + 0.5,
    y: y + 0.3 + w.rng.next() * 0.4,
    goal: -1,
    next: t,
    hunger: w.rng.int(0, 40),
    thirst: w.rng.int(0, 40),
    energy: 80 + w.rng.int(0, 20),
    bladder: w.rng.int(0, 30),
    happy: 30,
    cash: 20 + w.rng.int(0, 50),
    seen: [],
    ttl: 260 + w.rng.int(0, 160),
    leaving: false,
    look: w.rng.int(0, 1000),
    busy: 0,
    thought: '',
  });
}

function choose(w: World, v: Visitor, cur: number): void {
  if (v.leaving) {
    v.goal = entranceTile(w);
    return;
  }
  const list = pois(w);
  // Besoins pressants.
  let worst: Need | null = null;
  let worstV = 65;
  for (const n of NEEDS) {
    const val = needValue(v, n);
    if (val > worstV) {
      worstV = val;
      worst = n;
    }
  }
  if (worst) {
    const target = nearest(w, list.filter((p) => p.need === worst), cur);
    if (target) {
      v.goal = target.tile;
      return;
    }
    v.happy -= 4;
    v.thought = worst === 'toilettes' ? 'Pas de toilettes ?!' : worst === 'faim' ? 'J’ai faim…' : worst === 'soif' ? 'J’ai soif…' : 'Pas un banc…';
    if (worst === 'toilettes') v.bladder = 40;
    if (worst === 'faim') v.hunger = 40;
    if (worst === 'soif') v.thirst = 40;
    if (worst === 'fatigue') v.energy = 40;
  }
  // Enclos pas encore vus, pondérés par leur attrait et la distance.
  const options = list.filter((p) => p.kind === 'enc' && !v.seen.includes(p.id));
  let pick: Poi | null = null;
  let best = 0;
  for (const p of options) {
    const e = w.enc(p.id);
    const d = distance(w, cur, p.tile);
    if (!e || d < 0) continue;
    const score = (appeal(w, e) + 0.5) / (4 + d) * (0.7 + w.rng.next() * 0.6);
    if (score > best) {
      best = score;
      pick = p;
    }
  }
  if (pick) {
    v.goal = pick.tile;
    return;
  }
  // Une boutique en passant, sinon on rentre.
  const shop = nearest(w, list.filter((p) => p.kind === 'item' && w.s.items.find((i) => i.id === p.id)?.type === 'boutique'), cur);
  if (shop && v.cash > 15 && !v.seen.includes(-shop.id)) {
    v.goal = shop.tile;
    return;
  }
  v.leaving = true;
  v.goal = entranceTile(w);
}

function nearest(w: World, list: Poi[], cur: number): Poi | null {
  let best: Poi | null = null;
  let bd = Infinity;
  for (const p of list) {
    const d = distance(w, cur, p.tile);
    if (d >= 0 && d < bd) {
      bd = d;
      best = p;
    }
  }
  return best;
}

function arrive(w: World, v: Visitor, tile: number): void {
  if (v.leaving && tile === entranceTile(w)) {
    exit(w, v);
    return;
  }
  const here = pois(w).filter((p) => p.tile === tile);
  for (const p of here) {
    if (p.kind === 'enc' && !v.seen.includes(p.id)) {
      const e = w.enc(p.id);
      if (!e) continue;
      const a = appeal(w, e);
      v.seen.push(p.id);
      v.happy += a * 0.9 - (a === 0 ? 4 : 0);
      v.busy = 30 + Math.round(a * 4);
      const sp = e.species ? SPECIES[e.species] : undefined;
      v.thought = !sp || a === 0 ? 'Il n’y a rien à voir…' : e.welfare > 75 ? `Les ${sp.plural.toLowerCase()} ont l’air si heureux !` : e.welfare < 45 ? `Les ${sp.plural.toLowerCase()} ont l’air tristes.` : `Regarde, des ${sp.plural.toLowerCase()} !`;
      if (e.welfare < 45 && a > 0) v.happy -= 6;
      if (a > 0 && e.welfare > 75) w.emit({ kind: 'ravi', x: v.x, y: v.y, who: v.id });
      else if (a === 0 || e.welfare < 45) w.emit({ kind: 'decu', x: v.x, y: v.y, who: v.id });
      const signs = w.s.items.some((i) => i.type === 'panneau' && Math.abs(i.x - (tile % w.s.w)) + Math.abs(i.y - Math.floor(tile / w.s.w)) <= 3);
      if (signs) v.happy += 2;
    } else if (p.kind === 'item') {
      const it = w.s.items.find((i) => i.id === p.id);
      const def = it ? ITEMS[it.type] : undefined;
      if (!it || !def) continue;
      const price = def.price ?? 0;
      if (def.need && needValue(v, def.need) < 30) continue;
      if (price > v.cash) {
        v.thought = 'Trop cher pour moi.';
        continue;
      }
      v.cash -= price;
      if (price) {
        w.earn(price);
        w.emit({ kind: 'achat', x: v.x, y: v.y, amount: price });
      }
      v.busy = 25;
      v.happy += 3 + (def.aura ?? 0);
      if (def.need === 'faim') v.hunger = 0;
      if (def.need === 'soif') v.thirst = 0;
      if (def.need === 'fatigue') v.energy = 100;
      if (def.need === 'toilettes') v.bladder = 0;
      if (it.type === 'boutique') {
        v.seen.push(-it.id);
        v.thought = 'Une peluche pour la maison !';
      }
      if ((def.need === 'faim' || def.need === 'soif') && w.rng.chance(binDistance(w, tile) <= 3 ? 0.05 : 0.45)) {
        w.s.litter[tile] = Math.min(9, (w.s.litter[tile] as number) + 1);
      }
    }
  }
  v.goal = -1;
}

function exit(w: World, v: Visitor): void {
  const satisfaction = Math.max(0, Math.min(100, v.happy));
  const target = satisfaction / 20;
  w.s.reputation += (target - w.s.reputation) * 0.006;
  w.s.reputation = Math.max(0, Math.min(5, w.s.reputation));
  const guides = w.s.staff.filter((s) => s.role === 'guide').length;
  const donation = Math.max(0, (satisfaction - 50) / 10) * (w.hasResearch('pedagogie') ? 1.5 : 1) * (1 + Math.min(4, guides) * 0.15);
  if (donation > 0) {
    const d = Math.round(donation);
    w.earn(d);
    w.s.stats.donations += d;
    w.emit({ kind: 'don', x: v.x, y: v.y, amount: d });
  }
  w.s.visitors = w.s.visitors.filter((o) => o !== v);
}

/** Avancement de tous les visiteurs (chaque tick). */
export function moveVisitors(w: World): void {
  const W = w.s.w;
  for (const v of [...w.s.visitors]) {
    v.hunger += 0.12;
    v.thirst += 0.16;
    v.energy -= 0.1;
    v.bladder += 0.1;
    v.ttl--;
    if (v.ttl <= 0 && !v.leaving) {
      v.leaving = true;
      v.goal = -1;
    }
    if (v.busy > 0) {
      v.busy--;
      continue;
    }
    const tx = (v.next % W) + 0.5;
    const ty = Math.floor(v.next / W) + 0.5;
    const dx = tx - v.x;
    const dy = ty - v.y;
    const d = Math.hypot(dx, dy);
    if (d > SPEED) {
      v.x += (dx / d) * SPEED;
      v.y += (dy / d) * SPEED;
      continue;
    }
    v.x = tx;
    v.y = ty;
    const cur = v.next;
    if (!w.s.path[cur]) {
      exit(w, v);
      continue;
    }
    // Sur la case : déchets et décor.
    if ((w.s.litter[cur] as number) > 2) v.happy -= 0.4;
    v.happy += Math.min(1.5, auraAt(w, cur) * 0.08);
    if (v.goal < 0) choose(w, v, cur);
    if (cur === v.goal) {
      arrive(w, v, cur);
      continue;
    }
    const nxt = stepToward(w, cur, v.goal);
    if (nxt < 0) {
      // Cible inaccessible : on abandonne celle-ci.
      const p = pois(w).find((o) => o.tile === v.goal && o.kind === 'enc');
      if (p) v.seen.push(p.id);
      v.goal = -1;
      if (v.leaving) exit(w, v);
      continue;
    }
    v.next = nxt;
  }
}
