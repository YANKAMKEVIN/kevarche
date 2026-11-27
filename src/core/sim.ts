import { ITEMS } from '../data/items';
import { RESEARCH } from '../data/research';
import { FOOD_COST, SPECIES } from '../data/species';
import { dailyAnimals, moveAnimals } from './animals';
import { BANKRUPT_DAYS, BANKRUPT_LIMIT, STAFF, TICKS_PER_DAY } from './constants';
import { generateMap } from './mapgen';
import { checkObjectives } from './objectives';
import { hashString } from './rng';
import { dailyEnclosures, moveStaff } from './staff';
import { emptyStats, type GameState } from './state';
import { moveVisitors, spawnVisitors } from './visitors';
import { World } from './world';
import { scenarioById } from '../data/scenarios';

export const SAVE_VERSION = 2;

export function newGame(scenarioId: string, seed: number, parkName = 'Kevarche'): World {
  const sc = scenarioById(scenarioId);
  const map = generateMap(sc, seed);
  const s: GameState = {
    version: SAVE_VERSION,
    seed,
    scenario: sc.id,
    parkName,
    tick: Math.round(TICKS_PER_DAY * (7 / 24)),
    w: map.w,
    h: map.h,
    biome: map.biome,
    flora: map.flora,
    path: map.path,
    litter: new Uint8Array(map.w * map.h),
    entrance: map.entrance,
    enclosures: [],
    items: [],
    animals: [],
    visitors: [],
    staff: [],
    money: sc.money,
    pc: sc.pc,
    reputation: 2,
    ticket: 14,
    research: { done: [], current: null, progress: 0 },
    goalsDone: sc.goals.map(() => false),
    victory: false,
    victoryDay: 0,
    gameOver: false,
    debtDays: 0,
    rescue: null,
    nextRescue: 5,
    log: [],
    finance: [],
    today: { day: 0, income: 0, expense: 0, visitors: 0 },
    stats: emptyStats(),
    nextId: 1,
    rng: hashString(`kevarche:${seed}:${sc.id}`),
  };
  const w = new World(s);
  w.log(`Bienvenue à ${sc.name} ! Trace une allée depuis l’entrée, puis ton premier enclos.`, 'info');
  return w;
}

/** Météo du jour : pluie déterministe selon la graine et le jour. */
export function isRainy(w: World): boolean {
  const h = hashString(`pluie:${w.s.seed}:${w.day}`) % 100;
  const chance = w.scenario.climate === 'chaud' ? (w.seasonIndex === 1 ? 10 : 22) : 28;
  return h < chance;
}

/** Un pas de simulation. */
export function tick(w: World): void {
  if (w.s.gameOver) return;
  const rainy = isRainy(w);
  spawnVisitors(w, rainy);
  moveVisitors(w);
  moveStaff(w);
  moveAnimals(w);
  w.s.tick++;
  if (w.s.tick % TICKS_PER_DAY === 0) endOfDay(w);
  else if (w.s.tick % 60 === 0) checkObjectives(w);
}

function endOfDay(w: World): void {
  const s = w.s;
  // Dépenses quotidiennes.
  let salaries = 0;
  for (const m of s.staff) salaries += STAFF[m.role].salary;
  let upkeep = 0;
  for (const it of s.items) upkeep += ITEMS[it.type]?.upkeep ?? 0;
  let food = 0;
  const foodF = w.hasResearch('nutrition') ? 0.75 : 1;
  for (const a of s.animals) {
    const sp = SPECIES[a.species];
    if (sp) food += FOOD_COST[sp.food] * (0.5 + sp.look.size) * foodF;
  }
  w.spend(Math.round(salaries + upkeep + food));

  dailyEnclosures(w);
  dailyAnimals(w);
  dailyResearch(w);
  dailyEvents(w);
  // Dons fléchés vers la conservation : proportionnels à la fréquentation et à la réputation.
  const gift = Math.round(s.today.visitors * 0.025 + Math.max(0, s.reputation - 1) * 0.5);
  if (gift > 0) s.pc += gift;

  s.finance.push({ ...s.today });
  if (s.finance.length > 60) s.finance.shift();
  s.today = { day: w.day, income: 0, expense: 0, visitors: 0 };
  s.stats.bestReputation = Math.max(s.stats.bestReputation, s.reputation);

  if (s.money < BANKRUPT_LIMIT) {
    s.debtDays++;
    if (s.debtDays === 1) w.log('La réserve est très endettée ! Redresse les comptes avant la faillite.', 'mauvais');
    if (s.debtDays >= BANKRUPT_DAYS) {
      s.gameOver = true;
      w.log('Faillite : la banque reprend la réserve.', 'mauvais');
    }
  } else s.debtDays = 0;
  checkObjectives(w);
}

function dailyResearch(w: World): void {
  const r = w.s.research;
  if (!r.current) return;
  const def = RESEARCH[r.current];
  if (!def) {
    r.current = null;
    return;
  }
  const n = w.s.staff.filter((m) => m.role === 'chercheur').length;
  r.progress += n > 0 ? n : 0.34;
  if (r.progress >= def.days) {
    r.done.push(def.id);
    w.log(`Recherche terminée : ${def.name}. ${def.desc}`, 'bon');
    r.current = null;
    r.progress = 0;
  }
}

function dailyEvents(w: World): void {
  const s = w.s;
  if (s.rescue && w.day >= s.rescue.until) {
    w.log('Faute de place, les animaux sauvés sont partis vers une autre réserve.', 'mauvais');
    s.rescue = null;
  }
  if (!s.rescue && w.day >= s.nextRescue && s.enclosures.length > 0) {
    const species = w.rng.pick(w.scenario.species);
    const sp = SPECIES[species];
    const count = sp && sp.group[0] >= 4 ? 2 : 1;
    s.rescue = { species, until: w.day + 4, count };
    w.log(`Appel à l’aide : ${count > 1 ? `${count} ${sp?.plural.toLowerCase()}` : `un ${sp?.name.toLowerCase()}`} ${count > 1 ? 'ont' : 'a'} besoin d’un refuge.`, 'info');
    s.nextRescue = w.day + (w.hasItem('sauvetage') ? w.rng.int(3, 6) : w.rng.int(7, 12));
  }
}

/** Avance la simulation de plusieurs jours (tests, bot). */
export function runDays(w: World, days: number, perDay?: (w: World) => void): void {
  for (let d = 0; d < days && !w.s.gameOver; d++) {
    for (let t = 0; t < TICKS_PER_DAY; t++) tick(w);
    perDay?.(w);
  }
}
