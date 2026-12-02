import { BIOMES, biomeAt, type BiomeId } from '../data/biomes';
import { scenarioById, type ScenarioDef } from '../data/scenarios';
import { DAYS_PER_SEASON, SEASONS, TICKS_PER_DAY, type Season } from './constants';
import { rngFromState, type Rng } from './rng';
import type { Animal, Enclosure, GameState, Item, LogEntry } from './state';

/** Un moment à mettre en scène : position en cases, montant éventuel, visiteur concerné. */
export interface FxEvent {
  kind: 'billet' | 'achat' | 'don' | 'naissance' | 'arrivee' | 'liberte' | 'ravi' | 'decu';
  x: number;
  y: number;
  amount?: number;
  /** Visiteur qui réagit (ravi, déçu). */
  who?: number;
}

/** Façade autour de l'état : index spatiaux, calendrier, argent, journal. */
export class World {
  readonly s: GameState;
  readonly rng: Rng;
  readonly scenario: ScenarioDef;
  /** Grille : identifiant d'enclos par case (0 = aucun). */
  encGrid: Int32Array;
  /** Grille : identifiant d'objet par case (0 = aucun). */
  itemGrid: Int32Array;
  /** Incrémenté à chaque changement de terrain (pour le rendu). */
  terrainRev = 0;
  pathRev = 0;
  listeners: ((e: LogEntry) => void)[] = [];
  /** Moments à montrer à l'écran (pièces, naissances, réactions) ; vidé par le rendu, jamais sauvegardé. */
  fx: FxEvent[] = [];

  constructor(s: GameState) {
    this.s = s;
    this.rng = rngFromState(s.rng);
    this.scenario = scenarioById(s.scenario);
    this.encGrid = new Int32Array(s.w * s.h);
    this.itemGrid = new Int32Array(s.w * s.h);
    this.reindex();
  }

  syncRng(): void {
    this.s.rng = this.rng.getState();
  }

  /* ------------------------- Grille ------------------------- */

  idx(x: number, y: number): number {
    return y * this.s.w + x;
  }
  inside(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.s.w && y < this.s.h;
  }
  biome(x: number, y: number): BiomeId {
    return biomeAt(this.s.biome[this.idx(x, y)] ?? 0);
  }
  walkable(x: number, y: number): boolean {
    return this.inside(x, y) && BIOMES[this.biome(x, y)].walkable;
  }
  isPath(x: number, y: number): boolean {
    return this.inside(x, y) && this.s.path[this.idx(x, y)] === 1;
  }
  encAt(x: number, y: number): Enclosure | undefined {
    if (!this.inside(x, y)) return undefined;
    const id = this.encGrid[this.idx(x, y)];
    return id ? this.enc(id) : undefined;
  }
  enc(id: number): Enclosure | undefined {
    return this.s.enclosures.find((e) => e.id === id);
  }
  itemAt(x: number, y: number): Item | undefined {
    if (!this.inside(x, y)) return undefined;
    const id = this.itemGrid[this.idx(x, y)];
    return id ? this.s.items.find((i) => i.id === id) : undefined;
  }
  /** Case libre de toute construction (ni allée, ni enclos, ni objet). */
  free(x: number, y: number): boolean {
    if (!this.inside(x, y)) return false;
    const i = this.idx(x, y);
    return this.s.path[i] === 0 && this.encGrid[i] === 0 && this.itemGrid[i] === 0;
  }

  reindex(): void {
    this.encGrid.fill(0);
    this.itemGrid.fill(0);
    for (const e of this.s.enclosures) {
      for (let y = e.y; y < e.y + e.h; y++) for (let x = e.x; x < e.x + e.w; x++) if (this.inside(x, y)) this.encGrid[this.idx(x, y)] = e.id;
    }
    for (const it of this.s.items) if (this.inside(it.x, it.y)) this.itemGrid[this.idx(it.x, it.y)] = it.id;
  }

  animalsIn(encId: number): Animal[] {
    return this.s.animals.filter((a) => a.enc === encId);
  }
  itemsIn(encId: number): Item[] {
    return this.s.items.filter((i) => i.enc === encId);
  }

  /* ------------------------- Calendrier ------------------------- */

  get day(): number {
    return Math.floor(this.s.tick / TICKS_PER_DAY);
  }
  get dayFrac(): number {
    return (this.s.tick % TICKS_PER_DAY) / TICKS_PER_DAY;
  }
  get seasonIndex(): number {
    const shift = this.scenario.climate === 'froid' ? 2 : 0;
    const raw = Math.floor(this.day / DAYS_PER_SEASON) % 4;
    // Climat froid : l'hiver revient deux fois plus souvent (printemps → hiver → automne → hiver).
    if (shift) return [0, 3, 2, 3][raw] as number;
    return raw;
  }
  get season(): Season {
    return SEASONS[this.seasonIndex] as Season;
  }
  get year(): number {
    return Math.floor(this.day / (DAYS_PER_SEASON * 4)) + 1;
  }
  /** Ouverture au public : de 8 h à 19 h. */
  get open(): boolean {
    const h = this.dayFrac * 24;
    return h >= 8 && h < 19;
  }
  get hour(): number {
    return this.dayFrac * 24;
  }

  /* ------------------------- Argent & journal ------------------------- */

  money(): number {
    return this.s.money;
  }
  canAfford(cost: number): boolean {
    return this.s.money >= cost;
  }
  spend(amount: number): void {
    this.s.money -= amount;
    this.s.today.expense += amount;
    this.s.stats.expense += amount;
  }
  earn(amount: number): void {
    this.s.money += amount;
    this.s.today.income += amount;
    this.s.stats.income += amount;
  }
  newId(): number {
    return this.s.nextId++;
  }
  /** Signale un moment visible (sans effet sur la partie). */
  emit(e: FxEvent): void {
    this.fx.push(e);
    if (this.fx.length > 80) this.fx.splice(0, this.fx.length - 80);
  }
  log(text: string, tone: LogEntry['tone'] = 'info'): void {
    const e: LogEntry = { day: this.day, text, tone };
    this.s.log.push(e);
    if (this.s.log.length > 150) this.s.log.splice(0, this.s.log.length - 150);
    for (const l of this.listeners) l(e);
  }
  hasResearch(id: string | undefined): boolean {
    return !id || this.s.research.done.includes(id);
  }
  hasItem(type: string): boolean {
    return this.s.items.some((i) => i.type === type);
  }
}

