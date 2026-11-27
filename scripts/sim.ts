import { botStep } from '../src/core/bot';
import { goalProgress, averageWelfare } from '../src/core/objectives';
import { newGame, runDays } from '../src/core/sim';
import { SCENARIOS } from '../src/data/scenarios';

const only = process.argv[2];
const seed = Number(process.argv[3] ?? 7);
for (const sc of SCENARIOS) {
  if (only && sc.id !== only) continue;
  const w = newGame(sc.id, seed);
  let d = 0;
  for (; d < 160 && !w.s.victory && !w.s.gameOver; d++) {
    runDays(w, 1, botStep);
    if (process.env.V && d % 5 === 0) console.log(`  j${d} €${Math.round(w.s.money)} pc${w.s.pc} rep${w.s.reputation.toFixed(2)} enc${w.s.enclosures.length} an${w.s.animals.length} vis${w.s.stats.visitorsTotal} wel${averageWelfare(w)} staff${w.s.staff.length} rel${w.s.stats.released} b${w.s.stats.births}`);
  }
  const g = sc.goals.map((x) => goalProgress(w, x)).map((p) => `${p.done ? '✓' : '✗'} ${p.label} (${p.text})`);
  console.log(`${sc.id}: ${w.s.victory ? 'VICTOIRE' : w.s.gameOver ? 'FAILLITE' : 'échec'} jour ${w.day} — €${Math.round(w.s.money)} — ${g.join(' | ')}`);
}
