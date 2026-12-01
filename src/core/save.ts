import { isItemId } from '../data/items';
import { RESEARCH } from '../data/research';
import { scenarioById } from '../data/scenarios';
import { isSpeciesId } from '../data/species';
import { STAFF_ROLES } from './constants';
import { hashString } from './rng';
import { SAVE_VERSION } from './sim';
import { emptyStats, type Animal, type Enclosure, type GameState, type Item, type StaffMember } from './state';
import { World } from './world';

export class SaveError extends Error {}

interface Envelope {
  app: 'kevarche';
  v: number;
  sum: string;
  savedAt: number;
  data: Record<string, unknown>;
}

const GRIDS = ['biome', 'flora', 'path', 'litter'] as const;

function bytesToB64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

function b64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function checksum(text: string): string {
  return hashString(text).toString(16).padStart(8, '0');
}

export function serialize(w: World, now = Date.now()): string {
  w.syncRng();
  const data: Record<string, unknown> = { ...w.s };
  for (const k of GRIDS) data[k] = bytesToB64(w.s[k]);
  const json = JSON.stringify(data);
  const env: Envelope = { app: 'kevarche', v: SAVE_VERSION, sum: checksum(json), savedAt: now, data: JSON.parse(json) as Record<string, unknown> };
  return JSON.stringify(env);
}

export function deserialize(raw: string): World {
  let env: Envelope;
  try {
    env = JSON.parse(raw) as Envelope;
  } catch {
    throw new SaveError('Sauvegarde illisible');
  }
  if (!env || typeof env !== 'object' || env.app !== 'kevarche' || typeof env.data !== 'object' || env.data === null) throw new SaveError('Ce fichier n’est pas une sauvegarde de Kevarche');
  if (env.sum !== checksum(JSON.stringify(env.data))) throw new SaveError('Sauvegarde corrompue (somme de contrôle)');
  if (typeof env.v !== 'number' || env.v > SAVE_VERSION) throw new SaveError('Sauvegarde d’une version plus récente du jeu');
  return new World(sanitize(migrate(env.data, env.v)));
}

type Migration = (d: Record<string, unknown>) => void;

/** MIGRATIONS[n] fait passer une sauvegarde de la version n à n + 1. */
export const MIGRATIONS: Record<number, Migration> = {
  1: (d) => {
    // v1 → v2 : déchets dans les allées, dette, statistiques de sauvetage.
    d.litter ??= bytesToB64(new Uint8Array((d.w as number) * (d.h as number)));
    d.debtDays ??= 0;
    const st = (d.stats ?? {}) as Record<string, unknown>;
    st.rescued ??= 0;
    d.stats = st;
  },
};

export function migrate(d: Record<string, unknown>, from: number): Record<string, unknown> {
  let v = from;
  while (v < SAVE_VERSION) {
    const m = MIGRATIONS[v];
    if (!m) throw new SaveError(`Aucune migration depuis la version ${v}`);
    m(d);
    v++;
  }
  d.version = SAVE_VERSION;
  return d;
}

const num = (v: unknown, def: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : def);
const arr = <T>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);

function sanitize(d: Record<string, unknown>): GameState {
  const w = num(d.w, 34);
  const h = num(d.h, 34);
  const grids = {} as Record<(typeof GRIDS)[number], Uint8Array>;
  for (const k of GRIDS) {
    if (typeof d[k] !== 'string') throw new SaveError(`Grille ${k} manquante`);
    const g = b64ToBytes(d[k] as string);
    if (g.length !== w * h) throw new SaveError(`Grille ${k} de taille inattendue`);
    grids[k] = g;
  }
  const sc = scenarioById(typeof d.scenario === 'string' ? d.scenario : '');
  const enclosures = arr<Enclosure>(d.enclosures).filter((e) => e && Number.isInteger(e.id) && Number.isInteger(e.x) && Number.isInteger(e.w) && e.w >= 3 && e.h >= 3);
  for (const e of enclosures) {
    e.species = isSpeciesId(e.species) ? e.species : null;
    e.fence = e.fence === 2 || e.fence === 3 ? e.fence : 1;
    e.food = num(e.food, 50);
    e.clean = num(e.clean, 80);
    e.welfare = num(e.welfare, 0);
    e.view = num(e.view, 0);
    e.name = typeof e.name === 'string' ? e.name.slice(0, 28) : 'Enclos';
  }
  const encIds = new Set(enclosures.map((e) => e.id));
  const items = arr<Item>(d.items).filter((i) => i && isItemId(i.type) && Number.isInteger(i.x) && Number.isInteger(i.y) && (i.enc === 0 || encIds.has(i.enc)));
  const animals = arr<Animal>(d.animals).filter((a) => a && isSpeciesId(a.species) && encIds.has(a.enc));
  for (const a of animals) {
    a.health = Math.max(1, Math.min(100, num(a.health, 80)));
    a.welfare = num(a.welfare, 50);
    a.age = num(a.age, 10);
    a.pregnant = num(a.pregnant, 0);
    a.idle = num(a.idle, 0);
    a.facing = a.facing === -1 ? -1 : 1;
  }
  const staff = arr<StaffMember>(d.staff).filter((m) => m && STAFF_ROLES.includes(m.role));
  for (const m of staff) {
    m.goal = num(m.goal, -1);
    m.next = num(m.next, -1);
    m.task = num(m.task, 0);
    m.busy = num(m.busy, 0);
  }
  const visitors = arr<GameState['visitors'][number]>(d.visitors).filter((v) => v && Number.isFinite(v.x) && Number.isFinite(v.y) && Array.isArray(v.seen));
  const research = (d.research ?? {}) as { current?: unknown; progress?: unknown; done?: unknown };
  const done = arr<string>(research.done).filter((r) => r in RESEARCH);
  const goalsDone = sc.goals.map((_, i) => arr<boolean>(d.goalsDone)[i] === true);
  const ids = [num(d.nextId, 1), ...enclosures.map((e) => e.id + 1), ...items.map((i) => i.id + 1), ...animals.map((a) => a.id + 1), ...staff.map((m) => m.id + 1)];
  const today = (d.today ?? {}) as GameState['today'];
  return {
    version: SAVE_VERSION,
    seed: num(d.seed, 1),
    scenario: sc.id,
    parkName: typeof d.parkName === 'string' ? d.parkName.slice(0, 32) : 'Kevarche',
    tick: num(d.tick, 0),
    w,
    h,
    biome: grids.biome,
    flora: grids.flora,
    path: grids.path,
    litter: grids.litter,
    entrance: num(d.entrance, Math.floor(h / 2) * w),
    enclosures,
    items,
    animals,
    visitors,
    staff,
    money: num(d.money, 0),
    pc: num(d.pc, 0),
    reputation: Math.max(0, Math.min(5, num(d.reputation, 2))),
    ticket: Math.max(0, Math.min(60, num(d.ticket, 14))),
    research: { current: typeof research.current === 'string' && research.current in RESEARCH ? research.current : null, progress: num(research.progress, 0), done },
    goalsDone,
    victory: d.victory === true,
    victoryDay: num(d.victoryDay, 0),
    gameOver: d.gameOver === true,
    debtDays: num(d.debtDays, 0),
    rescue: (d.rescue as GameState['rescue']) && isSpeciesId((d.rescue as { species?: unknown }).species) ? (d.rescue as GameState['rescue']) : null,
    nextRescue: num(d.nextRescue, 5),
    log: arr<GameState['log'][number]>(d.log).slice(-150),
    finance: arr<GameState['finance'][number]>(d.finance).slice(-60),
    today: { day: num(today.day, 0), income: num(today.income, 0), expense: num(today.expense, 0), visitors: num(today.visitors, 0) },
    stats: { ...emptyStats(), ...((d.stats ?? {}) as object) },
    nextId: Math.max(...ids),
    rng: num(d.rng, 1),
  };
}

/* ------------------------------------------------------------------ */
/* Emplacements (localStorage) avec copie de secours                    */
/* ------------------------------------------------------------------ */

export type Slot = 'auto' | '1' | '2' | '3';
export const SLOTS: Slot[] = ['auto', '1', '2', '3'];

export interface SlotStore {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}

export interface SlotInfo {
  slot: Slot;
  park: string;
  scenario: string;
  day: number;
  animals: number;
  savedAt: number;
}

const key = (slot: Slot): string => `kevarche.save.${slot}`;

export function saveToSlot(store: SlotStore, slot: Slot, w: World): void {
  const raw = serialize(w);
  const prev = store.getItem(key(slot));
  if (prev) store.setItem(`${key(slot)}.bak`, prev);
  store.setItem(key(slot), raw);
  const meta: SlotInfo = { slot, park: w.s.parkName, scenario: w.scenario.name, day: w.day, animals: w.s.animals.length, savedAt: Date.now() };
  store.setItem(`${key(slot)}.meta`, JSON.stringify(meta));
}

/** Charge un emplacement ; si la sauvegarde principale est abîmée, tente la copie de secours. */
export function loadFromSlot(store: SlotStore, slot: Slot): { world: World; fromBackup: boolean } | null {
  const raw = store.getItem(key(slot));
  if (!raw) return null;
  try {
    return { world: deserialize(raw), fromBackup: false };
  } catch (err) {
    const bak = store.getItem(`${key(slot)}.bak`);
    if (!bak) throw err;
    return { world: deserialize(bak), fromBackup: true };
  }
}

export function slotInfo(store: SlotStore, slot: Slot): SlotInfo | null {
  const raw = store.getItem(`${key(slot)}.meta`);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as SlotInfo;
  } catch {
    return null;
  }
}

export function deleteSlot(store: SlotStore, slot: Slot): void {
  for (const suffix of ['', '.bak', '.meta']) store.removeItem(`${key(slot)}${suffix}`);
}

/**
 * Progression du joueur, commune à toutes les réserves : médailles de campagne et premier geste
 * guidé. Format versionné : la v1 (1.2 et avant) ne contenait que `done`.
 */
export interface Progress {
  v: number;
  done: Record<string, string>;
  /** Le premier geste guidé (tracer une allée) a été fait : la main ne revient plus. */
  guide: boolean;
}
export const PROGRESS_VERSION = 2;

/**
 * Relit une progression de n'importe quelle version. En v1 le guidage n'existait pas : un joueur
 * qui a déjà une médaille ou une partie sauvegardée connaît le geste, on ne le lui remontre pas.
 */
export function migrateProgress(raw: unknown, hasSave: boolean): Progress {
  const p = (raw && typeof raw === 'object' ? raw : {}) as Partial<Progress>;
  const done: Record<string, string> = {};
  if (p.done && typeof p.done === 'object') for (const [k, v] of Object.entries(p.done)) if (typeof v === 'string') done[k] = v;
  const v = typeof p.v === 'number' ? p.v : 1;
  const guide = v >= 2 && typeof p.guide === 'boolean' ? p.guide : Object.keys(done).length > 0 || hasSave;
  return { v: PROGRESS_VERSION, done, guide };
}

export function loadProgress(store: SlotStore): Progress {
  const hasSave = SLOTS.some((slot) => store.getItem(key(slot)) !== null);
  try {
    return migrateProgress(JSON.parse(store.getItem('kevarche.progress') ?? '{}'), hasSave);
  } catch {
    return migrateProgress({}, hasSave);
  }
}
/** `v` et `guide` sont facultatifs à l'écriture : une progression sans eux est relue comme une v1. */
export function saveProgress(store: SlotStore, p: Pick<Progress, 'done'> & Partial<Progress>): void {
  store.setItem('kevarche.progress', JSON.stringify({ ...p, v: PROGRESS_VERSION }));
}
