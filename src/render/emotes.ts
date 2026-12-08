/**
 * La réserve vit : ce que le jeu montre au-dessus des têtes. Pièces qui montent à l'entrée et aux
 * boutiques, gerbes de naissance ou de libération, bulles d'humeur des animaux et des visiteurs.
 * Fonctions pures, testées ; le rendu (renderer.ts) ne fait que les dessiner.
 */
import type { FxEvent } from '../core/world';

export type Emote = 'coeur' | 'alerte';
export type BurstKind = 'coeurs' | 'etoiles' | 'feuilles';

export interface FloaterSpec {
  x: number;
  y: number;
  text: string;
  col: string;
  /** Plus gros pour les moments rares (naissance, libération). */
  big: boolean;
  /** Somme gagnée, pour les pièces « +N € » (elles volent ensuite jusqu'à la caisse). */
  amount?: number;
}

export interface BurstSpec {
  x: number;
  y: number;
  kind: BurstKind;
}

export const GOLD = '#ffd35a';
export const LEAF = '#9be08a';
export const PINK = '#ffb3c7';

/** Humeur affichée au-dessus d'un animal : cœur s'il est heureux, « ! » s'il va mal, rien entre les deux. */
export function emoteFor(welfare: number, sick: boolean): Emote | null {
  if (sick || welfare < 40) return 'alerte';
  if (welfare >= 80) return 'coeur';
  return null;
}

/**
 * Chaque animal montre sa bulle par intermittence (pas tous en même temps) : fenêtre de `dur` secondes
 * toutes les `period` secondes, décalée selon son identifiant.
 */
export function bubbleAge(time: number, id: number, period = 7, dur = 1.6): number {
  const off = (id * 2.399) % period;
  const t = (((time + off) % period) + period) % period;
  return t < dur ? t : -1;
}

/** Échelle d'une bulle selon son âge : rebond à l'apparition (0,35 s), puis retombe à la fin. */
export function popScale(age: number, dur = 1.6): number {
  if (age < 0 || age >= dur) return 0;
  if (age < 0.35) {
    const k = age / 0.35;
    // easeOutBack : dépassement léger (≈ 1,1) puis retour à 1.
    const c1 = 1.70158;
    return 1 + (c1 + 1) * (k - 1) ** 3 + c1 * (k - 1) ** 2;
  }
  const tail = dur - age;
  return tail < 0.25 ? tail / 0.25 : 1;
}

const money = (k: FxEvent['kind']): boolean => k === 'billet' || k === 'achat' || k === 'don';

/** Texte d'un gain : « +12 € ». */
export function moneyText(amount: number): string {
  return `+${Math.round(amount)} €`;
}

/**
 * Transforme les évènements d'un pas de rendu en bulles et gerbes. Les gains proches (moins d'une case
 * et demie) sont regroupés en une seule pièce « +N € », pour qu'une foule à l'entrée ou une avance rapide
 * ne couvre pas l'écran. Au plus `max` bulles par appel.
 */
export function digest(events: readonly FxEvent[], max = 10): { floaters: FloaterSpec[]; bursts: BurstSpec[]; moods: { who: number; mood: 'ravi' | 'decu' }[] } {
  const floaters: FloaterSpec[] = [];
  const bursts: BurstSpec[] = [];
  const moods: { who: number; mood: 'ravi' | 'decu' }[] = [];
  const pots: { x: number; y: number; sum: number }[] = [];
  const born = new Map<string, { x: number; y: number; n: number }>();
  for (const e of events) {
    if (money(e.kind)) {
      const amt = e.amount ?? 0;
      if (amt <= 0) continue;
      const pot = pots.find((p) => Math.hypot(p.x - e.x, p.y - e.y) < 1.5);
      if (pot) pot.sum += amt;
      else pots.push({ x: e.x, y: e.y, sum: amt });
    } else if (e.kind === 'naissance') {
      const key = `${Math.round(e.x)}:${Math.round(e.y)}`;
      const b = born.get(key);
      if (b) b.n++;
      else born.set(key, { x: e.x, y: e.y, n: 1 });
    } else if (e.kind === 'arrivee') {
      floaters.push({ x: e.x, y: e.y, text: 'Bienvenue !', col: '#fff4c8', big: false });
      bursts.push({ x: e.x, y: e.y, kind: 'etoiles' });
    } else if (e.kind === 'liberte') {
      floaters.push({ x: e.x, y: e.y, text: e.amount ? `Liberté ! +${Math.round(e.amount)}` : 'Liberté !', col: LEAF, big: true });
      bursts.push({ x: e.x, y: e.y, kind: 'feuilles' });
    } else if ((e.kind === 'ravi' || e.kind === 'decu') && e.who !== undefined) {
      if (!moods.some((m) => m.who === e.who)) moods.push({ who: e.who, mood: e.kind });
    }
  }
  for (const b of born.values()) {
    floaters.push({ x: b.x, y: b.y, text: b.n > 1 ? `${b.n} naissances !` : 'Naissance !', col: PINK, big: true });
    bursts.push({ x: b.x, y: b.y, kind: 'coeurs' });
  }
  for (const p of pots) floaters.push({ x: p.x, y: p.y, text: moneyText(p.sum), col: GOLD, big: false, amount: p.sum });
  // Les moments rares d'abord : on coupe les pièces si la place manque.
  return { floaters: floaters.slice(0, max), bursts: bursts.slice(0, 6), moods: moods.slice(0, 8) };
}

/** Position (décalage écran, unités de zoom 1) d'une particule `i` sur `n` d'une gerbe d'âge `age` (s). */
export function burstParticle(i: number, n: number, age: number): { dx: number; dy: number; alpha: number; size: number } {
  const dur = 1.1;
  if (age < 0 || age >= dur) return { dx: 0, dy: 0, alpha: 0, size: 0 };
  const k = age / dur;
  const ang = (i / n) * Math.PI * 2 + i * 0.7;
  const r = 10 + 26 * (1 - (1 - k) * (1 - k));
  return { dx: Math.cos(ang) * r, dy: Math.sin(ang) * r * 0.6 - 30 * k, alpha: 1 - k, size: 1 - k * 0.4 };
}
