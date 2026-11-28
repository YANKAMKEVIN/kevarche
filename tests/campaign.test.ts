import { describe, expect, it } from 'vitest';
import { botStep } from '../src/core/bot';
import { goalProgress, medalFor } from '../src/core/objectives';
import { newGame, runDays } from '../src/core/sim';
import { SCENARIOS } from '../src/data/scenarios';

/** Le directeur automatique joue chaque réserve avec les mêmes règles qu'un joueur. */
describe('campagne complète jouée par le bot', () => {
  for (const sc of SCENARIOS) {
    for (const seed of [7, 31]) {
      it(`${sc.name} (graine ${seed}) : victoire sans faillite`, () => {
        const w = newGame(sc.id, seed);
        let d = 0;
        for (; d < 140 && !w.s.victory && !w.s.gameOver; d++) runDays(w, 1, botStep);
        const missing = sc.goals.filter((_, i) => !w.s.goalsDone[i]).map((g) => goalProgress(w, g).label);
        expect(missing).toEqual([]);
        expect(w.s.gameOver).toBe(false);
        expect(w.s.victory).toBe(true);
        expect(['or', 'argent', 'bronze']).toContain(medalFor(sc.goldDays, w.s.victoryDay));
      });
    }
  }
});
