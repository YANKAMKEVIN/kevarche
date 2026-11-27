import { ITEMS } from '../data/items';
import { SPECIES, type SpeciesDef } from '../data/species';
import type { Enclosure } from './state';
import type { World } from './world';

/** Détail du bien-être d'un enclos, chaque critère dans [0, 1]. */
export interface WelfareReport {
  habitat: number;
  space: number;
  group: number;
  food: number;
  water: number;
  shelter: number;
  enrich: number;
  clean: number;
  climate: number;
  fence: number;
  total: number;
  advice: string[];
}

export const CRITERIA: { key: keyof Omit<WelfareReport, 'total' | 'advice'>; label: string; weight: number }[] = [
  { key: 'habitat', label: 'Terrain', weight: 0.2 },
  { key: 'food', label: 'Nourriture', weight: 0.17 },
  { key: 'space', label: 'Espace', weight: 0.12 },
  { key: 'group', label: 'Groupe', weight: 0.1 },
  { key: 'shelter', label: 'Abris', weight: 0.1 },
  { key: 'enrich', label: 'Enrichissement', weight: 0.1 },
  { key: 'water', label: 'Eau', weight: 0.08 },
  { key: 'clean', label: 'Propreté', weight: 0.07 },
  { key: 'climate', label: 'Climat', weight: 0.06 },
];

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

/** Qualité du terrain d'un enclos pour une espèce (moyenne des préférences par case). */
export function habitatScore(w: World, e: Enclosure, sp: SpeciesDef): number {
  let sum = 0;
  let n = 0;
  for (let y = e.y; y < e.y + e.h; y++) {
    for (let x = e.x; x < e.x + e.w; x++) {
      const it = w.itemAt(x, y);
      const b = it?.type === 'bassin' ? 'eau' : w.biome(x, y);
      sum += sp.biomes[b] ?? 0.05;
      n++;
    }
  }
  return n ? sum / n : 0;
}

/** Cases utilisables par les animaux (l'eau ne compte que pour les nageurs). */
export function usableArea(w: World, e: Enclosure, sp: SpeciesDef): number {
  let n = 0;
  for (let y = e.y; y < e.y + e.h; y++) {
    for (let x = e.x; x < e.x + e.w; x++) {
      const b = w.biome(x, y);
      if (sp.swims || (b !== 'eau' && b !== 'glace') || sp.biomes[b]) n++;
    }
  }
  return n;
}

export function hasWater(w: World, e: Enclosure): boolean {
  for (let y = e.y; y < e.y + e.h; y++) for (let x = e.x; x < e.x + e.w; x++) if (w.biome(x, y) === 'eau') return true;
  return w.itemsIn(e.id).some((i) => i.type === 'abreuvoir' || i.type === 'bassin');
}

/** Évalue le bien-être d'un enclos pour son espèce et sa population actuelle. */
export function evaluate(w: World, e: Enclosure, countOverride?: number): WelfareReport {
  const sp = e.species ? SPECIES[e.species] : undefined;
  const advice: string[] = [];
  if (!sp) return { habitat: 0, space: 0, group: 0, food: 0, water: 0, shelter: 0, enrich: 0, clean: 0, climate: 0, fence: 0, total: 0, advice: ['Choisis une espèce pour cet enclos.'] };
  const n = countOverride ?? w.animalsIn(e.id).length;
  const items = w.itemsIn(e.id);
  const count = (t: string): number => items.filter((i) => i.type === t).length;

  const habitat = clamp01(habitatScore(w, e, sp) / 0.8);
  if (habitat < 0.7) advice.push(`Terrain peu adapté : ${sp.plural.toLowerCase()} aiment ${Object.keys(sp.biomes).slice(0, 2).join(' et ')}.`);

  const area = usableArea(w, e, sp);
  const space = n === 0 ? 1 : clamp01(area / (n * sp.space));
  if (space < 0.9 && n > 0) advice.push('Enclos trop petit pour autant d’animaux.');

  const [gmin, gmax] = sp.group;
  let group = 1;
  if (n > 0 && n < gmin) group = 0.45 + 0.55 * ((n - 1) / Math.max(1, gmin - 1));
  if (n > gmax) group = Math.max(0.3, 1 - (n - gmax) * 0.15);
  if (n > 0 && n < gmin) advice.push(`Ils se sentent seuls : un groupe de ${gmin} à ${gmax} est idéal.`);
  if (n > gmax) advice.push('Groupe trop nombreux : relâche ou transfère des animaux.');

  const feeders = count('mangeoire');
  const food = feeders === 0 ? 0 : clamp01(e.food / 100) * clamp01((feeders * 8) / Math.max(1, n));
  if (feeders === 0) advice.push('Pose une mangeoire.');
  else if (e.food < 40) advice.push('La mangeoire est presque vide : embauche des soigneurs.');

  const water = hasWater(w, e) ? 1 : 0.2;
  if (water < 1) advice.push('Ajoute un abreuvoir ou un bassin.');

  const shelters = count('abri');
  const shelter = n === 0 ? 1 : clamp01(shelters / Math.ceil(n / 3));
  if (shelter < 1) advice.push('Il manque des abris.');

  let liked = 0;
  for (const it of items) {
    const en = ITEMS[it.type]?.enrich;
    if (en && sp.enrich.includes(en)) liked++;
  }
  for (let y = e.y; y < e.y + e.h; y++) {
    for (let x = e.x; x < e.x + e.w; x++) {
      const f = w.s.flora[w.idx(x, y)];
      if ((f === 1 && sp.enrich.includes('arbre')) || (f === 3 && sp.enrich.includes('rocher')) || (f === 2 && sp.enrich.includes('buisson'))) liked += 0.5;
    }
  }
  const enrich = clamp01(liked / (1.5 + n * 0.4));
  if (enrich < 0.6) advice.push(`Ils s’ennuient : ils aiment ${sp.enrich.slice(0, 3).join(', ')}.`);

  const clean = clamp01(e.clean / 100);

  let climate = 1;
  const season = w.season;
  if (sp.climate === 'chaud' && season === 'Hiver') climate = count('lampe') > 0 ? 1 : shelters > 0 ? 0.6 : 0.25;
  if (sp.climate === 'froid' && season === 'Été') climate = count('glace') > 0 || count('bassin') > 0 || hasWater(w, e) ? 1 : 0.35;
  if (sp.climate === 'froid' && w.scenario.climate === 'chaud') climate = Math.min(climate, count('glace') > 0 ? 0.9 : 0.4);
  if (climate < 0.7) advice.push(sp.climate === 'chaud' ? 'Ils ont froid : lampe chauffante ou abri.' : 'Ils ont chaud : bloc de glace ou bassin.');

  const fence = e.fence >= sp.fence ? 1 : 0;
  if (!fence) advice.push(`Clôture trop faible : il faut au moins « ${['', 'bois', 'grillage', 'mur'][sp.fence]} ».`);

  const r = { habitat, space, group, food, water, shelter, enrich, clean, climate, fence };
  let total = 0;
  for (const c of CRITERIA) total += r[c.key] * c.weight;
  total = Math.round(total * 100 * (fence ? 1 : 0.7));
  return { ...r, total, advice };
}

/** Attrait d'un enclos pour les visiteurs (0 si vide). */
export function appeal(w: World, e: Enclosure): number {
  const sp = e.species ? SPECIES[e.species] : undefined;
  if (!sp) return 0;
  const animals = w.animalsIn(e.id);
  if (animals.length === 0) return 0;
  const babies = animals.filter((a) => a.age < sp.maturity).length;
  const mood = 0.35 + 0.65 * (e.welfare / 100);
  const crowd = Math.min(1.4, 0.6 + animals.length * 0.15);
  return sp.appeal * mood * crowd * (1 + babies * 0.08) * (1 + Math.min(4, e.view) * 0.06);
}
