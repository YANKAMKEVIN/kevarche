import { SPECIES } from '../data/species';
import type { Goal } from '../data/scenarios';
import type { World } from './world';

export interface GoalProgress {
  label: string;
  value: number;
  target: number;
  done: boolean;
  /** Valeur affichée (ex. « 3,2 ★ »). */
  text: string;
}

export function speciesCount(w: World): number {
  return new Set(w.s.animals.map((a) => a.species)).size;
}

export function populatedEnclosures(w: World): number {
  return w.s.enclosures.filter((e) => w.animalsIn(e.id).length > 0).length;
}

/** Bien-être moyen pondéré par le nombre d'animaux. */
export function averageWelfare(w: World): number {
  if (!w.s.animals.length) return 0;
  let sum = 0;
  for (const e of w.s.enclosures) sum += e.welfare * w.animalsIn(e.id).length;
  return Math.round(sum / w.s.animals.length);
}

const fmt = (n: number): string => n.toLocaleString('fr-FR', { maximumFractionDigits: 1 });

export function goalProgress(w: World, g: Goal): GoalProgress {
  const s = w.s;
  const mk = (label: string, value: number, target: number, text?: string): GoalProgress => ({ label, value, target, done: value >= target, text: text ?? `${fmt(Math.min(value, target))} / ${fmt(target)}` });
  switch (g.kind) {
    case 'enclos':
      return mk(`Ouvrir ${g.n} enclos habités`, populatedEnclosures(w), g.n);
    case 'especes':
      return mk(`Accueillir ${g.n} espèces`, speciesCount(w), g.n);
    case 'animaux':
      return mk(`Héberger ${g.n} animaux`, s.animals.length, g.n);
    case 'visiteurs':
      return mk(`Recevoir ${fmt(g.n)} visiteurs`, s.stats.visitorsTotal, g.n);
    case 'reputation':
      return mk(`Atteindre ${fmt(g.n)} ★ de réputation`, Math.round(s.reputation * 10) / 10, g.n, `${fmt(s.reputation)} / ${fmt(g.n)} ★`);
    case 'bienetre':
      return mk(`Bien-être moyen de ${g.n} %`, s.animals.length ? averageWelfare(w) : 0, g.n, `${averageWelfare(w)} / ${g.n} %`);
    case 'naissances':
      return g.status ? mk(`${g.n} naissances d’espèces menacées`, s.stats.birthsThreatened, g.n) : mk(`Célébrer ${g.n} naissance${g.n > 1 ? 's' : ''}`, s.stats.births, g.n);
    case 'relaches':
      return mk(`Relâcher ${g.n} ${g.n > 1 ? 'animaux' : 'animal'} dans la nature`, s.stats.released, g.n);
    case 'recherches':
      return mk(`Mener ${g.n} recherches`, s.research.done.length, g.n);
    case 'argent':
      return mk(`Disposer de ${fmt(g.n)} €`, Math.max(0, Math.round(s.money)), g.n, `${fmt(Math.round(s.money))} / ${fmt(g.n)} €`);
    case 'espece_bienetre': {
      const sp = SPECIES[g.species];
      const ok = s.animals.filter((a) => a.species === g.species && (w.enc(a.enc)?.welfare ?? 0) >= g.n).length;
      return mk(`${g.count} ${sp?.plural.toLowerCase() ?? g.species} à ${g.n} % de bien-être`, ok, g.count);
    }
  }
}

/** Met à jour les objectifs atteints (définitivement) et la victoire. */
export function checkObjectives(w: World): void {
  const goals = w.scenario.goals;
  if (!goals.length) return;
  goals.forEach((g, i) => {
    if (w.s.goalsDone[i]) return;
    const p = goalProgress(w, g);
    if (p.done) {
      w.s.goalsDone[i] = true;
      w.log(`Objectif atteint : ${p.label}.`, 'bon');
    }
  });
  if (!w.s.victory && goals.every((_, i) => w.s.goalsDone[i])) {
    w.s.victory = true;
    w.s.victoryDay = w.day;
    w.log('Tous les objectifs sont atteints : la réserve est un succès !', 'bon');
  }
}

export type Medal = 'or' | 'argent' | 'bronze';
export function medalFor(goldDays: number, day: number): Medal {
  if (day <= goldDays) return 'or';
  if (day <= goldDays * 1.5) return 'argent';
  return 'bronze';
}
