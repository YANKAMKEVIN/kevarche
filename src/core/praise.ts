/**
 * Mots de fin de partie. Module pur : il choisit le titre de victoire (qui varie), nomme la
 * performance, annonce ce qui attend le joueur ensuite, et explique une faillite en chiffres.
 */
import { BANKRUPT_DAYS, BANKRUPT_LIMIT } from './constants';
import { scenarioAfter } from './campaign';
import type { Medal } from './objectives';
import type { DayFinance, Stats } from './state';

export const TITRES_VICTOIRE = [
  'Réserve accomplie !',
  'Mission réussie !',
  'Quel beau refuge !',
  'La nature te dit merci !',
  'Une réserve modèle !',
  'Pari gagné !',
  'Chapeau bas !',
] as const;

const MEDAILLE: Record<Medal, string> = { or: 'Médaille d’or', argent: 'Médaille d’argent', bronze: 'Médaille de bronze' };

const nb = (n: number): string => Math.round(n).toLocaleString('fr-FR');
const euros = (n: number): string => `${nb(n)} €`;

export interface FinDePartie {
  scenario: { id: string; name: string; goldDays: number; species: string[] };
  parkName: string;
  /** Jour de la victoire (0 = premier jour). */
  victoryDay: number;
  medal: Medal | null;
  stats: Stats;
  reputation: number;
}

export interface Victoire {
  titre: string;
  /** Espèce mise à l'honneur sur le médaillon (elle change avec le titre). */
  vedette: string | null;
  /** La phrase qui nomme la performance. */
  exploit: string;
  chiffres: { label: string; value: string }[];
  /** Ce qui attend le joueur ensuite (affiché en dernier). */
  suite: { texte: string; scenario: string | null };
}

/** Le fait marquant de la partie : ce que le joueur a fait de plus beau, dans cet ordre. */
function faitMarquant(st: Stats): string {
  if (st.released > 0) return `${nb(st.released)} ${st.released > 1 ? 'animaux rendus' : 'animal rendu'} à la nature`;
  if (st.births > 0) return `${nb(st.births)} naissance${st.births > 1 ? 's' : ''} dans la réserve`;
  return `${nb(st.visitorsTotal)} visiteurs accueillis`;
}

export function victoire(f: FinDePartie): Victoire {
  const jour = f.victoryDay + 1;
  // Le titre dépend de la partie jouée : il change d'une victoire à l'autre, sans hasard caché.
  const tirage = f.victoryDay + f.stats.visitorsTotal + f.stats.births * 3 + f.scenario.id.length;
  const titre = TITRES_VICTOIRE[tirage % TITRES_VICTOIRE.length] as string;
  const vedette = f.scenario.species.length ? (f.scenario.species[tirage % f.scenario.species.length] as string) : null;
  const gold = f.scenario.goldDays;
  let exploit: string;
  if (f.medal === 'or') exploit = `${MEDAILLE.or} : objectifs atteints au jour ${jour}, dans les ${gold} jours du défi. ${faitMarquant(f.stats)}.`;
  else if (f.medal) exploit = `${MEDAILLE[f.medal]} : objectifs atteints au jour ${jour}. ${faitMarquant(f.stats)}.`;
  else exploit = `Objectifs atteints au jour ${jour}. ${faitMarquant(f.stats)}.`;
  const next = scenarioAfter(f.scenario.id);
  let suite: Victoire['suite'];
  if (next) suite = { texte: `Nouvelle réserve ouverte : ${next.name}.`, scenario: next.id };
  else if (f.medal && f.medal !== 'or') suite = { texte: `L’or se décroche en ${gold} jours : la réserve t’attend pour une revanche.`, scenario: null };
  else suite = { texte: 'Campagne bouclée ! La réserve libre t’attend, avec toutes les espèces.', scenario: 'libre' };
  return {
    titre,
    vedette,
    exploit,
    chiffres: [
      { label: 'Visiteurs', value: nb(f.stats.visitorsTotal) },
      { label: 'Naissances', value: nb(f.stats.births) },
      { label: 'Relâchés', value: nb(f.stats.released) },
      { label: 'Réputation', value: `${f.reputation.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} ★` },
    ],
    suite,
  };
}

export interface Echec {
  titre: string;
  /** La règle enfreinte, en une phrase. */
  pourquoi: string;
  /** Le conflit, en chiffres : ce qui rentrait et ce qui sortait. */
  constat: string;
  conseil: string;
}

/** Faillite : courte, chiffrée, avec une piste pour la prochaine tentative. */
export function echec(money: number, finance: readonly DayFinance[]): Echec {
  const jours = finance.slice(-BANKRUPT_DAYS);
  const n = Math.max(1, jours.length);
  const recettes = jours.reduce((s, d) => s + d.income, 0) / n;
  const depenses = jours.reduce((s, d) => s + d.expense, 0) / n;
  return {
    titre: 'La réserve a fermé',
    pourquoi: `La caisse est restée sous ${euros(BANKRUPT_LIMIT).replace('-', '−')} pendant ${BANKRUPT_DAYS} jours de suite.`,
    constat: jours.length ? `Ces derniers jours : ${euros(recettes)} de recettes pour ${euros(depenses)} de dépenses par jour. Caisse finale : ${euros(money).replace('-', '−')}.` : `Caisse finale : ${euros(money).replace('-', '−')}.`,
    conseil: depenses > recettes ? 'Piste : ouvre d’abord un enclos visible depuis une allée pour faire venir les visiteurs, et n’embauche que le nécessaire.' : 'Piste : garde une réserve d’argent avant chaque grand chantier.',
  };
}
