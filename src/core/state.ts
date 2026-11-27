import type { StaffRole } from './constants';

export interface Enclosure {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Case de porte (sur la bordure, côté allée). */
  gx: number;
  gy: number;
  name: string;
  species: string | null;
  fence: 1 | 2 | 3;
  food: number;
  clean: number;
  /** Bien-être moyen calculé (cache pour l'interface). */
  welfare: number;
  /** Visibilité : nombre de cases d'allée qui longent l'enclos. */
  view: number;
}

export interface Item {
  id: number;
  type: string;
  x: number;
  y: number;
  /** Enclos contenant l'objet (0 si dehors). */
  enc: number;
}

export interface Animal {
  id: number;
  species: string;
  enc: number;
  name: string;
  sex: 'M' | 'F';
  /** Âge en jours. */
  age: number;
  health: number;
  welfare: number;
  /** Jours de gestation restants (0 si non). */
  pregnant: number;
  bornHere: boolean;
  sick: boolean;
  x: number;
  y: number;
  tx: number;
  ty: number;
  /** Pause avant le prochain déplacement (ticks). */
  idle: number;
  facing: 1 | -1;
}

export interface Visitor {
  id: number;
  x: number;
  y: number;
  /** Case visée et chemin restant. */
  goal: number;
  next: number;
  hunger: number;
  thirst: number;
  energy: number;
  bladder: number;
  happy: number;
  cash: number;
  seen: number[];
  ttl: number;
  leaving: boolean;
  look: number;
  /** Occupé (ticks restants à regarder ou consommer). */
  busy: number;
  thought: string;
}

export interface StaffMember {
  id: number;
  role: StaffRole;
  name: string;
  x: number;
  y: number;
  goal: number;
  next: number;
  busy: number;
  task: number;
}

export interface LogEntry {
  day: number;
  text: string;
  tone: 'info' | 'bon' | 'mauvais';
}

export interface Rescue {
  species: string;
  until: number;
  count: number;
}

export interface Stats {
  visitorsTotal: number;
  births: number;
  birthsThreatened: number;
  released: number;
  deaths: number;
  income: number;
  expense: number;
  donations: number;
  rescued: number;
  bestReputation: number;
}

export interface DayFinance {
  day: number;
  income: number;
  expense: number;
  visitors: number;
}

export interface GameState {
  version: number;
  seed: number;
  scenario: string;
  parkName: string;
  tick: number;
  w: number;
  h: number;
  biome: Uint8Array;
  /** Végétation naturelle : 0 rien, 1 arbre, 2 buisson, 3 rocher. */
  flora: Uint8Array;
  path: Uint8Array;
  litter: Uint8Array;
  entrance: number;
  enclosures: Enclosure[];
  items: Item[];
  animals: Animal[];
  visitors: Visitor[];
  staff: StaffMember[];
  money: number;
  pc: number;
  reputation: number;
  ticket: number;
  research: { done: string[]; current: string | null; progress: number };
  goalsDone: boolean[];
  victory: boolean;
  victoryDay: number;
  gameOver: boolean;
  debtDays: number;
  rescue: Rescue | null;
  nextRescue: number;
  log: LogEntry[];
  finance: DayFinance[];
  today: DayFinance;
  stats: Stats;
  nextId: number;
  rng: number;
}

export const emptyStats = (): Stats => ({ visitorsTotal: 0, births: 0, birthsThreatened: 0, released: 0, deaths: 0, income: 0, expense: 0, donations: 0, rescued: 0, bestReputation: 0 });
