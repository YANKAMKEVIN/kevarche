import { describe, expect, it } from 'vitest';
import * as C from '../src/core/commands';
import { runDays } from '../src/core/sim';
import { dailyAnimals } from '../src/core/animals';
import { game, goodEnclosure, spine } from './helpers';

describe('la vie de la réserve', () => {
  it('soigneurs : la mangeoire est remplie chaque jour', () => {
    const w = game();
    const id = goodEnclosure(w, 'cerf');
    for (let k = 0; k < 4; k++) C.buyAnimal(w, id);
    C.hire(w, 'soigneur');
    runDays(w, 3);
    expect(w.enc(id)!.food).toBeGreaterThan(40);
  });
  it('sans soigneur, la nourriture manque', () => {
    const w = game();
    const id = goodEnclosure(w, 'cerf');
    for (let k = 0; k < 4; k++) C.buyAnimal(w, id);
    runDays(w, 3);
    expect(w.enc(id)!.food).toBe(0);
  });
  it('des animaux heureux font des petits', () => {
    const w = game();
    const id = goodEnclosure(w, 'cerf');
    for (let k = 0; k < 4; k++) C.buyAnimal(w, id);
    C.hire(w, 'soigneur');
    C.hire(w, 'soigneur');
    runDays(w, 30);
    expect(w.s.stats.births).toBeGreaterThan(0);
    expect(w.animalsIn(id).some((a) => a.bornHere)).toBe(true);
  });
  it('un animal négligé tombe malade et peut mourir', () => {
    const w = game();
    const id = goodEnclosure(w, 'cerf');
    C.buyAnimal(w, id);
    const a = w.animalsIn(id)[0]!;
    a.health = 5;
    a.sick = true;
    w.enc(id)!.food = 0;
    for (let d = 0; d < 5; d++) dailyAnimals(w);
    expect(w.s.animals.find((o) => o.id === a.id)).toBeUndefined();
    expect(w.s.stats.deaths).toBe(1);
  });
  it('les vétérinaires guérissent', () => {
    const w = game();
    const id = goodEnclosure(w, 'cerf');
    const ey = Math.floor(w.s.entrance / w.s.w);
    w.s.flora[w.idx(12, ey + 1)] = 0;
    expect(C.placeItem(w, 'veterinaire', 12, ey + 1).ok).toBe(true);
    C.hire(w, 'veterinaire');
    C.buyAnimal(w, id);
    const a = w.animalsIn(id)[0]!;
    a.sick = true;
    a.health = 40;
    dailyAnimals(w);
    dailyAnimals(w);
    expect(a.sick).toBe(false);
  });
  it('visiteurs : ils viennent, paient et repartent', () => {
    const w = game();
    const id = goodEnclosure(w, 'loup');
    for (let k = 0; k < 3; k++) C.buyAnimal(w, id);
    C.hire(w, 'soigneur');
    const m = w.s.money;
    runDays(w, 3);
    expect(w.s.stats.visitorsTotal).toBeGreaterThan(20);
    expect(w.s.finance.length).toBe(3);
    expect(w.s.finance.some((f) => f.income > 0)).toBe(true);
    expect(w.s.money).not.toBe(m);
  });
  it('sans animaux, pas de visiteurs', () => {
    const w = game();
    spine(w, 10);
    runDays(w, 2);
    expect(w.s.stats.visitorsTotal).toBe(0);
  });
  it('agents d’entretien : les déchets disparaissent', () => {
    const w = game();
    const ey = spine(w, 10);
    w.s.litter[w.idx(6, ey)] = 5;
    C.hire(w, 'entretien');
    runDays(w, 1);
    expect(w.s.litter[w.idx(6, ey)]).toBe(0);
  });
  it('recherche : progresse avec des chercheurs', () => {
    const w = game();
    w.s.pc = 50;
    C.startResearch(w, 'enrichissement');
    runDays(w, 9);
    expect(w.s.research.done).toContain('enrichissement');
  });
  it('faillite après une longue dette', () => {
    const w = game();
    w.s.money = -50000;
    for (let k = 0; k < 6; k++) C.hire(w, 'soigneur');
    w.s.money = -50000;
    runDays(w, 12);
    expect(w.s.gameOver).toBe(true);
  });
  it('appel à l’aide après quelques jours', () => {
    const w = game();
    goodEnclosure(w, 'cerf');
    runDays(w, 14);
    expect(w.s.log.some((l) => l.text.startsWith('Appel à l’aide'))).toBe(true);
  });
});
