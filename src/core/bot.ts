import { BIOMES, type BiomeId } from '../data/biomes';
import { ITEMS } from '../data/items';
import { RESEARCH_LIST } from '../data/research';
import { SPECIES, type SpeciesDef } from '../data/species';
import { STAFF, type StaffRole } from './constants';
import * as C from './commands';
import { fairPrice } from './visitors';
import type { Enclosure } from './state';
import type { World } from './world';

/**
 * Directeur automatique : joue une réserve comme un joueur, uniquement via les
 * commandes publiques (mêmes règles, mêmes coûts). Sert au parcours complet automatisé.
 */
const EW = 7;
const EH = 7;
const RESERVE = 2500;

interface Slot {
  x: number;
  y: number;
}

function spineRow(w: World): number {
  return Math.floor(w.s.entrance / w.s.w);
}

/** Emplacements d'enclos de part et d'autre de l'allée principale. */
export function slots(w: World): Slot[] {
  const ey = spineRow(w);
  const out: Slot[] = [];
  for (let x = 4; x + EW <= w.s.w - 1; x += EW + 1) {
    if (ey - EH >= 1) out.push({ x, y: ey - EH });
    if (ey + 1 + EH <= w.s.h - 1) out.push({ x, y: ey + 1 });
  }
  return out;
}

function bestWalkableBiome(sp: SpeciesDef): BiomeId {
  let best: BiomeId = 'prairie';
  let bv = -1;
  for (const [b, v] of Object.entries(sp.biomes) as [BiomeId, number][]) {
    if (BIOMES[b].walkable && v > bv) {
      bv = v;
      best = b;
    }
  }
  return best;
}

/** Prolonge l'allée principale jusqu'à la colonne voulue (en asséchant l'eau si besoin). */
function extendSpine(w: World, toX: number): boolean {
  const ey = spineRow(w);
  for (let x = 0; x <= Math.min(toX, w.s.w - 1); x++) {
    if (w.isPath(x, ey)) continue;
    if (!w.walkable(x, ey)) {
      const r = C.paint(w, x, ey, w.scenario.base === 'neige' ? 'neige' : 'prairie');
      if (!r.ok) return false;
    }
    if (w.s.flora[w.idx(x, ey)] || w.itemAt(x, ey)) C.demolish(w, x, ey);
    if (!C.buildPath(w, x, ey).ok) return false;
  }
  return true;
}

function interiorCells(e: Enclosure): [number, number][] {
  const cells: [number, number][] = [];
  for (let y = e.y + 1; y < e.y + e.h - 1; y++) for (let x = e.x + 1; x < e.x + e.w - 1; x++) cells.push([x, y]);
  return cells;
}

function placeInside(w: World, e: Enclosure, type: string): boolean {
  for (const [x, y] of interiorCells(e)) {
    if (!w.walkable(x, y) && type !== 'bassin') continue;
    if (C.placeItem(w, type, x, y).ok) return true;
  }
  return false;
}

function countItems(w: World, e: Enclosure, type: string): number {
  return w.itemsIn(e.id).filter((i) => i.type === type).length;
}

/** Aménage un enclos pour son espèce : terrain, mangeoire, eau, abris, jeux. */
function furnish(w: World, e: Enclosure): void {
  const sp = e.species ? SPECIES[e.species] : undefined;
  if (!sp) return;
  const b = bestWalkableBiome(sp);
  for (let y = e.y; y < e.y + e.h; y++) {
    for (let x = e.x; x < e.x + e.w; x++) {
      if (w.biome(x, y) === b) continue;
      const cur = sp.biomes[w.biome(x, y)] ?? 0;
      if (cur >= 0.85 && (BIOMES[w.biome(x, y)].walkable || sp.swims)) continue;
      if (w.money() < RESERVE) return;
      C.paint(w, x, y, b);
    }
  }
  if (e.fence < sp.fence && w.money() > RESERVE) C.upgradeFence(w, e.id);
  const n = Math.max(sp.group[0], w.animalsIn(e.id).length);
  const want: [string, number][] = [
    ['mangeoire', 1],
    [sp.swims || sp.enrich.includes('bassin') ? 'bassin' : 'abreuvoir', 1],
    ['abri', Math.ceil(n / 3)],
  ];
  for (const en of sp.enrich) if (ITEMS[en] && w.hasResearch(ITEMS[en]?.research)) want.push([en, en === sp.enrich[0] ? 2 : 1]);
  if (sp.climate === 'chaud' && w.scenario.climate !== 'chaud' && w.hasResearch('climat')) want.push(['lampe', 1]);
  if (sp.climate === 'froid' && w.hasResearch('climat')) want.push(['glace', 1]);
  for (const [type, k] of want) {
    while (countItems(w, e, type) < k && w.money() > RESERVE + (ITEMS[type]?.cost ?? 0)) {
      if (!placeInside(w, e, type)) break;
    }
  }
}

/** Ordre de préférence des espèces : attrait par point dépensé, menacées en tête si besoin. */
function speciesPlan(w: World): string[] {
  const goals = w.scenario.goals;
  const wantThreatened = goals.some((g) => g.kind === 'naissances' && g.status);
  const forced = goals.flatMap((g) => (g.kind === 'espece_bienetre' ? [g.species] : []));
  const list = [...w.scenario.species].sort((a, b) => {
    const A = SPECIES[a] as SpeciesDef;
    const B = SPECIES[b] as SpeciesDef;
    const score = (s: SpeciesDef): number => s.appeal / (8 + s.cost) + (wantThreatened && s.status !== 'LC' && s.status !== 'NT' ? 0.3 : 0) + (forced.includes(s.id) ? 1 : 0) + (s.status !== 'LC' ? 0.05 : 0);
    return score(B) - score(A);
  });
  return list;
}

function findFacilitySpot(w: World, type: string): [number, number] | null {
  const ey = spineRow(w);
  let best: [number, number] | null = null;
  let bd = Infinity;
  for (let y = Math.max(0, ey - 2); y <= Math.min(w.s.h - 1, ey + 2); y++) {
    for (let x = 0; x < w.s.w; x++) {
      if (!C.canPlaceItem(w, type, x, y).ok) continue;
      // Ne pas bloquer les futurs enclos : seulement les colonnes d'intervalle ou le parvis.
      const inSlot = slots(w).some((s) => x >= s.x && x < s.x + EW && y >= s.y && y < s.y + EH);
      if (inSlot) continue;
      const crowd = w.s.items.filter((i) => i.type === type && Math.abs(i.x - x) < 6).length;
      const d = x + crowd * 30;
      if (d < bd) {
        bd = d;
        best = [x, y];
      }
    }
  }
  return best;
}

function ensureFacility(w: World, type: string, count: number): void {
  const def = ITEMS[type];
  if (!def || !w.hasResearch(def.research)) return;
  while (w.s.items.filter((i) => i.type === type).length < count && w.money() > RESERVE + def.cost) {
    const spot = findFacilitySpot(w, type);
    if (!spot || !C.placeItem(w, type, spot[0], spot[1]).ok) return;
  }
}

function ensureStaff(w: World, role: StaffRole, n: number): void {
  let have = w.s.staff.filter((s) => s.role === role).length;
  while (have < n && w.money() > RESERVE + STAFF[role].hire + STAFF[role].salary * 10) {
    if (!C.hire(w, role).ok) return;
    have++;
  }
  while (have > n) {
    C.fire(w, role);
    have--;
  }
}

/** Un tour de décision (une fois par jour de jeu suffit). */
export function botStep(w: World): void {
  if (w.s.gameOver) return;
  const plan = speciesPlan(w);
  const all = slots(w);
  const goals = w.scenario.goals;
  const speciesGoal = Math.max(2, ...goals.map((g) => (g.kind === 'especes' ? g.n : g.kind === 'enclos' ? g.n : 0)));
  const wantEnclosures = Math.min(all.length, Math.max(speciesGoal + 1, 3), plan.length);

  // 1. Enclos : on en ouvre un nouveau quand les précédents sont habités.
  const populated = w.s.enclosures.filter((e) => w.animalsIn(e.id).length > 0).length;
  if (w.s.enclosures.length < wantEnclosures && populated >= w.s.enclosures.length - 1) {
    const slot = all[w.s.enclosures.length];
    const used = new Set(w.s.enclosures.map((e) => e.species));
    const next = plan.find((sp) => !used.has(sp));
    if (slot && next) {
      const sp = SPECIES[next] as SpeciesDef;
      const cost = C.enclosureCost(EW, EH, sp.fence) + EW * EH * 14 + 1500;
      if (w.money() > cost + RESERVE && extendSpine(w, slot.x + EW)) {
        clearSlot(w, slot);
        const r = C.createEnclosure(w, slot.x, slot.y, EW, EH, sp.fence);
        if (r.ok && r.id) C.setSpecies(w, r.id, next);
      }
    }
  }

  // 2. Aménagement et peuplement.
  for (const e of w.s.enclosures) {
    furnish(w, e);
    const sp = e.species ? SPECIES[e.species] : undefined;
    if (!sp) continue;
    const n = w.animalsIn(e.id).length;
    const target = sp.cost >= 20 && n < 2 ? 2 : sp.group[0];
    if (n < target && e.welfare >= 0) {
      const ready = countItems(w, e, 'mangeoire') > 0;
      if (ready) C.buyAnimal(w, e.id);
    }
  }

  // 3. Sauvetages.
  const r = w.s.rescue;
  if (r) {
    const sp = SPECIES[r.species];
    const home = w.s.enclosures.find((e) => e.species === r.species && sp && w.animalsIn(e.id).length + r.count <= sp.group[1] + 1);
    if (home) C.acceptRescue(w, home.id);
  }

  // 4. Relâchers et surpopulation.
  const releasesWanted = goals.some((g) => g.kind === 'relaches' && w.s.stats.released < g.n);
  for (const e of w.s.enclosures) {
    const sp = e.species ? SPECIES[e.species] : undefined;
    if (!sp) continue;
    const group = w.animalsIn(e.id);
    const keep = sp.group[0];
    for (const a of group) {
      if (group.length <= keep && !releasesWanted) break;
      if (group.length <= 2) break;
      if (!C.canRelease(w, a).ok) continue;
      const adults = group.filter((o) => o !== a && o.age >= sp.maturity);
      if (!adults.some((o) => o.sex === 'M') || !adults.some((o) => o.sex === 'F')) continue;
      C.releaseAnimal(w, a.id);
      group.splice(group.indexOf(a), 1);
    }
    while (group.length > sp.group[1] + 1) {
      const extra = group.find((a) => !a.bornHere) ?? group[group.length - 1];
      if (!extra) break;
      C.transferAnimal(w, extra.id);
      group.splice(group.indexOf(extra), 1);
    }
  }

  // 5. Services aux visiteurs (au fil de la croissance).
  const visitorsDay = w.s.finance.at(-1)?.visitors ?? 0;
  if (populated > 0) {
    ensureFacility(w, 'toilettes', 1 + Math.floor(visitorsDay / 120));
    ensureFacility(w, 'kiosque', 1 + Math.floor(visitorsDay / 140));
    ensureFacility(w, 'snack', 1 + Math.floor(visitorsDay / 160));
    ensureFacility(w, 'banc', 3 + Math.floor(visitorsDay / 60));
    ensureFacility(w, 'poubelle', 2 + Math.floor(visitorsDay / 70));
    ensureFacility(w, 'panneau', Math.min(4, populated));
  }
  if (populated >= 2) {
    ensureFacility(w, 'boutique', 1);
    ensureFacility(w, 'fleurs', 4);
    ensureFacility(w, 'restaurant', visitorsDay > 120 ? 1 : 0);
    ensureFacility(w, 'aire_jeux', visitorsDay > 150 ? 1 : 0);
  }

  // 6. Personnel.
  ensureStaff(w, 'soigneur', Math.ceil(populated / 2.5));
  ensureStaff(w, 'entretien', populated ? 1 + Math.floor(visitorsDay / 120) : 0);
  if (w.s.animals.length >= 8 && !w.hasItem('veterinaire') && w.money() > 9000) ensureFacility(w, 'veterinaire', 1);
  ensureStaff(w, 'veterinaire', w.hasItem('veterinaire') ? Math.ceil(w.s.animals.length / 25) : 0);
  ensureStaff(w, 'guide', w.s.reputation > 2.5 && visitorsDay > 80 ? 1 : 0);
  const wantsResearch = goals.some((g) => g.kind === 'recherches') || w.s.animals.length >= 12;
  if (wantsResearch && !w.hasItem('recherche') && w.money() > 9000) ensureFacility(w, 'recherche', 1);
  ensureStaff(w, 'chercheur', w.hasItem('recherche') && w.s.research.current ? 1 : 0);

  // 7. Recherche.
  if (!w.s.research.current) {
    const order = ['enrichissement', 'reproduction', 'climat', 'accueil', 'nutrition', 'pedagogie', 'reintroduction', 'medecine'];
    const keepPc = plan.some((id) => !w.s.enclosures.some((e) => e.species === id)) ? 25 : 5;
    for (const id of order) {
      const def = RESEARCH_LIST.find((r2) => r2.id === id);
      if (!def || w.s.research.done.includes(id)) continue;
      if (def.requires && !w.s.research.done.includes(def.requires)) continue;
      if (w.s.pc - def.cost < keepPc) break;
      C.startResearch(w, id);
      break;
    }
  }

  // 8. Billet au juste prix.
  C.setTicket(w, Math.max(6, fairPrice(w) - 1));
}

function clearSlot(w: World, slot: Slot): void {
  for (let y = slot.y; y < slot.y + EH; y++) {
    for (let x = slot.x; x < slot.x + EW; x++) {
      if (w.itemAt(x, y) && !w.encAt(x, y)) C.demolish(w, x, y);
    }
  }
}

