import { BIOMES, biomeIndex, type BiomeId } from '../data/biomes';
import { ITEMS } from '../data/items';
import { RESEARCH } from '../data/research';
import { RELEASE_VALUE, SPECIES } from '../data/species';
import { DEMOLISH_REFUND, FENCE_COST, PATH_COST, STAFF, type StaffRole } from './constants';
import { animalName, staffName } from './names';
import type { Animal, Enclosure } from './state';
import { evaluate } from './welfare';
import type { World } from './world';

export type Result = { ok: true; id?: number } | { ok: false; reason: string };
const fail = (reason: string): Result => ({ ok: false, reason });
const OK: Result = { ok: true };

const N4 = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

export function touchesPath(w: World, x: number, y: number): boolean {
  return N4.some(([dx, dy]) => w.isPath(x + dx, y + dy));
}

/* ------------------------------ Allées ------------------------------ */

export function buildPath(w: World, x: number, y: number): Result {
  if (!w.inside(x, y)) return fail('Hors de la réserve.');
  if (w.isPath(x, y)) return OK;
  if (!w.free(x, y)) return fail('Case occupée.');
  if (!w.walkable(x, y)) return fail('Impossible de construire sur l’eau ou la banquise.');
  if (!w.canAfford(PATH_COST)) return fail('Pas assez d’argent.');
  w.spend(PATH_COST);
  const i = w.idx(x, y);
  w.s.path[i] = 1;
  w.s.flora[i] = 0;
  w.pathRev++;
  refreshGates(w);
  return OK;
}

export function demolish(w: World, x: number, y: number): Result {
  if (!w.inside(x, y)) return fail('Hors de la réserve.');
  const i = w.idx(x, y);
  const it = w.itemAt(x, y);
  if (it) {
    w.s.items = w.s.items.filter((o) => o.id !== it.id);
    w.earn(Math.round((ITEMS[it.type]?.cost ?? 0) * DEMOLISH_REFUND));
    w.reindex();
    w.pathRev++;
    return OK;
  }
  if (w.s.path[i]) {
    if (y === Math.floor(w.s.entrance / w.s.w) && x < 2) return fail('L’entrée ne peut pas être détruite.');
    w.s.path[i] = 0;
    w.s.litter[i] = 0;
    w.pathRev++;
    refreshGates(w);
    return OK;
  }
  const e = w.encAt(x, y);
  if (e) return removeEnclosure(w, e.id);
  if (w.s.flora[i]) {
    if (!w.canAfford(15)) return fail('Pas assez d’argent.');
    w.spend(15);
    w.s.flora[i] = 0;
    w.terrainRev++;
    return OK;
  }
  return fail('Rien à démolir ici.');
}

/* ------------------------------ Terrain ------------------------------ */

export function paint(w: World, x: number, y: number, b: BiomeId): Result {
  if (!w.inside(x, y)) return fail('Hors de la réserve.');
  if (w.biome(x, y) === b) return OK;
  const i = w.idx(x, y);
  if (w.s.path[i]) return fail('Il y a une allée ici.');
  const it = w.itemAt(x, y);
  if (it && !BIOMES[b].walkable) return fail('Un aménagement occupe la case.');
  const cost = BIOMES[b].cost;
  if (!w.canAfford(cost)) return fail('Pas assez d’argent.');
  w.spend(cost);
  w.s.biome[i] = biomeIndex(b);
  if (!BIOMES[b].walkable) w.s.flora[i] = 0;
  w.terrainRev++;
  return OK;
}

/** Ajoute de la végétation naturelle sur une case (arbre 1, buisson 2, rocher 3). */
export function plantFlora(w: World, x: number, y: number, kind: 1 | 2 | 3): Result {
  if (!w.inside(x, y) || !w.walkable(x, y)) return fail('Impossible ici.');
  const i = w.idx(x, y);
  if (w.s.path[i] || w.itemGrid[i]) return fail('Case occupée.');
  if (!w.canAfford(30)) return fail('Pas assez d’argent.');
  w.spend(30);
  w.s.flora[i] = kind;
  w.terrainRev++;
  return OK;
}

/* ------------------------------ Enclos ------------------------------ */

export function enclosureCost(wd: number, ht: number, fence: 1 | 2 | 3): number {
  return (2 * (wd + ht)) * FENCE_COST[fence];
}

export function canPlaceEnclosure(w: World, x: number, y: number, wd: number, ht: number): Result {
  if (wd < 3 || ht < 3) return fail('Un enclos fait au moins 3 × 3 cases.');
  if (wd > 16 || ht > 16) return fail('Un enclos fait au plus 16 × 16 cases.');
  for (let yy = y; yy < y + ht; yy++) {
    for (let xx = x; xx < x + wd; xx++) {
      if (!w.inside(xx, yy)) return fail('L’enclos dépasse de la réserve.');
      const i = w.idx(xx, yy);
      if (w.s.path[i]) return fail('Une allée traverse cet emplacement.');
      if (w.encGrid[i]) return fail('Chevauche un autre enclos.');
      if (w.itemGrid[i]) return fail('Un aménagement gêne.');
    }
  }
  return OK;
}

export function createEnclosure(w: World, x: number, y: number, wd: number, ht: number, fence: 1 | 2 | 3 = 1): Result {
  const can = canPlaceEnclosure(w, x, y, wd, ht);
  if (!can.ok) return can;
  const cost = enclosureCost(wd, ht, fence);
  if (!w.canAfford(cost)) return fail(`Il faut ${cost} € pour cet enclos.`);
  w.spend(cost);
  const id = w.newId();
  const e: Enclosure = { id, x, y, w: wd, h: ht, gx: x, gy: y, name: `Enclos ${w.s.enclosures.length + 1}`, species: null, fence, food: 60, clean: 100, welfare: 0, view: 0 };
  w.s.enclosures.push(e);
  w.reindex();
  refreshGates(w);
  w.pathRev++;
  return { ok: true, id };
}

export function removeEnclosure(w: World, id: number): Result {
  const e = w.enc(id);
  if (!e) return fail('Enclos introuvable.');
  if (w.animalsIn(id).length) return fail('Déplace ou relâche d’abord les animaux.');
  w.earn(Math.round(enclosureCost(e.w, e.h, e.fence) * DEMOLISH_REFUND));
  w.s.items = w.s.items.filter((i) => i.enc !== id);
  w.s.enclosures = w.s.enclosures.filter((o) => o.id !== id);
  w.reindex();
  w.pathRev++;
  return OK;
}

export function upgradeFence(w: World, id: number): Result {
  const e = w.enc(id);
  if (!e) return fail('Enclos introuvable.');
  if (e.fence >= 3) return fail('Clôture déjà au maximum.');
  const next = (e.fence + 1) as 2 | 3;
  const cost = enclosureCost(e.w, e.h, next) - Math.round(enclosureCost(e.w, e.h, e.fence) * 0.5);
  if (!w.canAfford(cost)) return fail(`Il faut ${cost} €.`);
  w.spend(cost);
  e.fence = next;
  return OK;
}

/** Place la porte de chaque enclos sur la bordure, face à une allée si possible. */
export function refreshGates(w: World): void {
  for (const e of w.s.enclosures) {
    let best: [number, number] | null = null;
    let view = 0;
    for (let y = e.y; y < e.y + e.h; y++) {
      for (let x = e.x; x < e.x + e.w; x++) {
        if (x !== e.x && x !== e.x + e.w - 1 && y !== e.y && y !== e.y + e.h - 1) continue;
        for (const [dx, dy] of N4) {
          const ox = x + dx;
          const oy = y + dy;
          if (ox >= e.x && ox < e.x + e.w && oy >= e.y && oy < e.y + e.h) continue;
          if (w.isPath(ox, oy)) {
            view++;
            best ??= [x, y];
          }
        }
      }
    }
    e.view = view;
    if (best) [e.gx, e.gy] = best;
    else [e.gx, e.gy] = [e.x + Math.floor(e.w / 2), e.y + e.h - 1];
  }
}

export function gateReachable(w: World, e: Enclosure): boolean {
  return touchesPath(w, e.gx, e.gy);
}

export function setSpecies(w: World, id: number, species: string | null): Result {
  const e = w.enc(id);
  if (!e) return fail('Enclos introuvable.');
  if (species && !w.scenario.species.includes(species)) return fail('Espèce indisponible dans cette réserve.');
  if (w.animalsIn(id).length && species !== e.species) return fail('L’enclos est déjà habité.');
  e.species = species;
  if (species) e.name = SPECIES[species]?.plural ?? e.name;
  return OK;
}

export function renameEnclosure(w: World, id: number, name: string): Result {
  const e = w.enc(id);
  if (!e) return fail('Enclos introuvable.');
  e.name = name.trim().slice(0, 28) || e.name;
  return OK;
}

/* ------------------------------ Aménagements ------------------------------ */

export function canPlaceItem(w: World, type: string, x: number, y: number): Result {
  const def = ITEMS[type];
  if (!def) return fail('Aménagement inconnu.');
  if (!w.hasResearch(def.research)) return fail('Recherche nécessaire.');
  if (!w.inside(x, y)) return fail('Hors de la réserve.');
  const i = w.idx(x, y);
  if (w.s.path[i] || w.itemGrid[i]) return fail('Case occupée.');
  const e = w.encAt(x, y);
  if (def.cat === 'habitat') {
    if (!e) return fail('À placer dans un enclos.');
    if (!w.walkable(x, y) && type !== 'bassin') return fail('Pas sur l’eau.');
    return OK;
  }
  if (e) return fail('Pas dans un enclos.');
  if (!w.walkable(x, y)) return fail('Pas sur l’eau.');
  if ((def.cat === 'visiteurs' || def.cat === 'service') && !touchesPath(w, x, y)) return fail('Doit longer une allée.');
  return OK;
}

export function placeItem(w: World, type: string, x: number, y: number): Result {
  const can = canPlaceItem(w, type, x, y);
  if (!can.ok) return can;
  const def = ITEMS[type];
  if (!def || !w.canAfford(def.cost)) return fail('Pas assez d’argent.');
  w.spend(def.cost);
  const id = w.newId();
  const e = w.encAt(x, y);
  w.s.items.push({ id, type, x, y, enc: e?.id ?? 0 });
  w.s.flora[w.idx(x, y)] = 0;
  w.reindex();
  w.pathRev++;
  return { ok: true, id };
}

/* ------------------------------ Animaux ------------------------------ */

export function animalCost(species: string): { pc: number; money: number } {
  const sp = SPECIES[species];
  if (!sp) return { pc: 0, money: 0 };
  return { pc: sp.cost, money: Math.round(250 * sp.look.size + sp.cost * 20) };
}

export function spawnAnimal(w: World, e: Enclosure, species: string, opts: Partial<Animal> = {}): Animal {
  const sp = SPECIES[species];
  const x = e.x + 0.5 + w.rng.next() * (e.w - 1);
  const y = e.y + 0.5 + w.rng.next() * (e.h - 1);
  const same = w.animalsIn(e.id);
  const males = same.filter((a) => a.sex === 'M').length;
  const a: Animal = {
    id: w.newId(),
    species,
    enc: e.id,
    name: animalName(w.rng, species),
    sex: males <= same.length - males ? 'M' : 'F',
    age: (sp?.maturity ?? 10) + w.rng.int(0, 10),
    health: 100,
    welfare: e.welfare || 60,
    pregnant: 0,
    bornHere: false,
    sick: false,
    x,
    y,
    tx: x,
    ty: y,
    idle: w.rng.int(0, 40),
    facing: w.rng.chance(0.5) ? 1 : -1,
    ...opts,
  };
  w.s.animals.push(a);
  return a;
}

export function buyAnimal(w: World, encId: number): Result {
  const e = w.enc(encId);
  if (!e) return fail('Enclos introuvable.');
  if (!e.species) return fail('Choisis d’abord une espèce.');
  const sp = SPECIES[e.species];
  if (!sp) return fail('Espèce inconnue.');
  const cost = animalCost(e.species);
  if (w.s.pc < cost.pc) return fail(`Il faut ${cost.pc} points de conservation.`);
  if (!w.canAfford(cost.money)) return fail(`Il faut ${cost.money} € de transport.`);
  if (w.animalsIn(encId).length >= sp.group[1] + 4) return fail('Enclos plein.');
  w.s.pc -= cost.pc;
  w.spend(cost.money);
  const a = spawnAnimal(w, e, e.species);
  w.emit({ kind: 'arrivee', x: a.x, y: a.y });
  w.log(`${a.name} (${sp.name.toLowerCase()}) arrive dans la réserve.`, 'bon');
  return { ok: true, id: a.id };
}

export function releaseValue(w: World, a: Animal): number {
  const sp = SPECIES[a.species];
  if (!sp) return 0;
  return Math.round(RELEASE_VALUE[sp.status] * (w.hasResearch('reintroduction') ? 1.5 : 1));
}

export function canRelease(_w: World, a: Animal): Result {
  const sp = SPECIES[a.species];
  if (!sp) return fail('Espèce inconnue.');
  if (!a.bornHere) return fail('Seuls les animaux nés ici peuvent être relâchés.');
  if (a.age < sp.maturity) return fail('Trop jeune pour être relâché.');
  if (a.health < 70 || a.sick) return fail('Doit être en bonne santé.');
  if (a.welfare < 55) return fail('Doit être épanoui (bien-être ≥ 55).');
  return OK;
}

export function releaseAnimal(w: World, id: number): Result {
  const a = w.s.animals.find((o) => o.id === id);
  if (!a) return fail('Animal introuvable.');
  const can = canRelease(w, a);
  if (!can.ok) return can;
  const v = releaseValue(w, a);
  w.s.animals = w.s.animals.filter((o) => o.id !== id);
  w.s.pc += v;
  w.s.reputation = Math.min(5, w.s.reputation + 0.12);
  w.s.stats.released++;
  w.emit({ kind: 'liberte', x: a.x, y: a.y, amount: v });
  w.log(`${a.name} retrouve la vie sauvage ! +${v} points de conservation.`, 'bon');
  return OK;
}

/** Envoie un animal vers une autre réserve partenaire (récupère un peu de points). */
export function transferAnimal(w: World, id: number): Result {
  const a = w.s.animals.find((o) => o.id === id);
  if (!a) return fail('Animal introuvable.');
  const sp = SPECIES[a.species];
  w.s.animals = w.s.animals.filter((o) => o.id !== id);
  const back = Math.floor((sp?.cost ?? 0) / 3);
  w.s.pc += back;
  w.log(`${a.name} part pour une réserve partenaire${back ? ` (+${back} points)` : ''}.`);
  return OK;
}

/** Déplace un animal vers un autre enclos de la même espèce (ou vide). */
export function moveAnimal(w: World, id: number, encId: number): Result {
  const a = w.s.animals.find((o) => o.id === id);
  const e = w.enc(encId);
  if (!a || !e) return fail('Introuvable.');
  if (e.species && e.species !== a.species) return fail('Cet enclos accueille une autre espèce.');
  e.species ??= a.species;
  a.enc = e.id;
  a.x = a.tx = e.x + e.w / 2;
  a.y = a.ty = e.y + e.h / 2;
  return OK;
}

/* ------------------------------ Sauvetages ------------------------------ */

export function acceptRescue(w: World, encId: number): Result {
  const r = w.s.rescue;
  if (!r) return fail('Aucun sauvetage en cours.');
  const e = w.enc(encId);
  if (!e) return fail('Enclos introuvable.');
  if (e.species && e.species !== r.species) return fail('Cet enclos accueille une autre espèce.');
  e.species ??= r.species;
  if (e.name.startsWith('Enclos')) e.name = SPECIES[r.species]?.plural ?? e.name;
  for (let k = 0; k < r.count; k++) {
    const a = spawnAnimal(w, e, r.species, { health: 45 + w.rng.int(0, 20), sick: true });
    w.log(`${a.name} est recueilli et confié aux soigneurs.`, 'bon');
  }
  w.s.stats.rescued += r.count;
  w.s.reputation = Math.min(5, w.s.reputation + 0.05);
  w.s.rescue = null;
  return OK;
}

export function declineRescue(w: World): Result {
  if (!w.s.rescue) return fail('Aucun sauvetage en cours.');
  w.s.rescue = null;
  return OK;
}

/* ------------------------------ Personnel ------------------------------ */

export function hire(w: World, role: StaffRole): Result {
  const def = STAFF[role];
  if (def.needs && !w.hasItem(def.needs)) return fail(`Construis d’abord : ${def.needs === 'veterinaire' ? 'clinique vétérinaire' : 'station de recherche'}.`);
  if (!w.canAfford(def.hire)) return fail('Pas assez d’argent.');
  w.spend(def.hire);
  const ex = w.s.entrance % w.s.w;
  const ey = Math.floor(w.s.entrance / w.s.w);
  const id = w.newId();
  w.s.staff.push({ id, role, name: staffName(w.rng), x: ex + 0.5, y: ey + 0.5, goal: -1, next: -1, busy: 0, task: 0 });
  return { ok: true, id };
}

export function fire(w: World, role: StaffRole): Result {
  const idx = w.s.staff.map((s) => s.role).lastIndexOf(role);
  if (idx < 0) return fail('Personne à ce poste.');
  w.s.staff.splice(idx, 1);
  return OK;
}

export function setTicket(w: World, price: number): Result {
  w.s.ticket = Math.max(0, Math.min(60, Math.round(price)));
  return OK;
}

export function startResearch(w: World, id: string): Result {
  const r = RESEARCH[id];
  if (!r) return fail('Recherche inconnue.');
  if (w.s.research.done.includes(id)) return fail('Déjà acquise.');
  if (r.requires && !w.s.research.done.includes(r.requires)) return fail('Recherche préalable nécessaire.');
  if (w.s.research.current === id) return OK;
  if (w.s.pc < r.cost) return fail(`Il faut ${r.cost} points de conservation.`);
  w.s.pc -= r.cost;
  w.s.research.current = id;
  w.s.research.progress = 0;
  return OK;
}

/** Recalcule tout de suite le bien-être affiché d'un enclos. */
export function refreshWelfare(w: World, e: Enclosure): void {
  e.welfare = evaluate(w, e).total;
}
