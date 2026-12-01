import { SCENARIOS, type ScenarioDef } from '../data/scenarios';

/** Rang d'une réserve dans la campagne (1 à 6), ou 0 hors campagne (réserve libre). */
export function scenarioRank(id: string): number {
  return SCENARIOS.findIndex((s) => s.id === id) + 1;
}

/** La réserve à jouer maintenant : la première sans médaille, sinon la dernière de la campagne. */
export function nextScenario(done: Record<string, string>): ScenarioDef {
  return SCENARIOS.find((s) => !done[s.id]) ?? (SCENARIOS[SCENARIOS.length - 1] as ScenarioDef);
}

/** La réserve qui suit `id` dans la campagne, s'il y en a une. */
export function scenarioAfter(id: string): ScenarioDef | null {
  const i = SCENARIOS.findIndex((s) => s.id === id);
  return i >= 0 ? (SCENARIOS[i + 1] ?? null) : null;
}
