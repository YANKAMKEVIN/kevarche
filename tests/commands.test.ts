import { describe, expect, it } from 'vitest';
import * as C from '../src/core/commands';
import { PATH_COST } from '../src/core/constants';
import { game, goodEnclosure, spine } from './helpers';

describe('allées', () => {
  it('coûte et se pose sur la terre ferme', () => {
    const w = game();
    const m = w.s.money;
    const ey = Math.floor(w.s.entrance / w.s.w);
    w.s.flora[w.idx(5, ey)] = 0;
    expect(C.buildPath(w, 5, ey).ok).toBe(true);
    expect(w.s.money).toBe(m - PATH_COST);
    expect(w.isPath(5, ey)).toBe(true);
  });
  it('refuse l’eau et les cases hors carte', () => {
    const w = game();
    C.paint(w, 10, 3, 'eau');
    expect(C.buildPath(w, 10, 3).ok).toBe(false);
    expect(C.buildPath(w, -1, 3).ok).toBe(false);
  });
  it('l’entrée est indestructible', () => {
    const w = game();
    const ey = Math.floor(w.s.entrance / w.s.w);
    expect(C.demolish(w, 0, ey).ok).toBe(false);
  });
  it('refuse faute d’argent', () => {
    const w = game();
    w.s.money = 0;
    const r = C.buildPath(w, 6, 2);
    expect(r.ok).toBe(false);
  });
});

describe('enclos', () => {
  it('taille minimale et maximale', () => {
    const w = game();
    expect(C.createEnclosure(w, 4, 2, 2, 5).ok).toBe(false);
    expect(C.createEnclosure(w, 1, 1, 17, 4).ok).toBe(false);
  });
  it('ne chevauche ni enclos ni allée', () => {
    const w = game();
    const ey = spine(w, 12);
    expect(C.createEnclosure(w, 4, ey - 5, 5, 5).ok).toBe(true);
    expect(C.createEnclosure(w, 6, ey - 7, 5, 5).ok).toBe(false);
    expect(C.createEnclosure(w, 10, ey - 2, 4, 4).ok).toBe(false);
  });
  it('porte placée face à l’allée', () => {
    const w = game();
    const ey = spine(w, 12);
    const r = C.createEnclosure(w, 4, ey - 5, 5, 5);
    const e = r.ok && r.id ? w.enc(r.id)! : null;
    expect(e).toBeTruthy();
    expect(e!.gy).toBe(ey - 1);
    expect(C.gateReachable(w, e!)).toBe(true);
    expect(e!.view).toBeGreaterThan(3);
  });
  it('clôture : coût par mètre et renforcement', () => {
    const w = game();
    const m = w.s.money;
    const ey = spine(w, 12);
    const r = C.createEnclosure(w, 4, ey - 5, 5, 5, 1);
    expect(m - w.s.money).toBeGreaterThanOrEqual(C.enclosureCost(5, 5, 1));
    const id = r.ok ? r.id! : 0;
    expect(C.upgradeFence(w, id).ok).toBe(true);
    expect(w.enc(id)!.fence).toBe(2);
    C.upgradeFence(w, id);
    expect(C.upgradeFence(w, id).ok).toBe(false);
  });
  it('ne se démolit pas avec des animaux dedans', () => {
    const w = game();
    const id = goodEnclosure(w, 'cerf');
    C.buyAnimal(w, id);
    expect(C.removeEnclosure(w, id).ok).toBe(false);
  });
  it('espèce hors réserve refusée', () => {
    const w = game();
    const id = goodEnclosure(w, 'cerf');
    expect(C.setSpecies(w, id, 'lion').ok).toBe(false);
  });
});

describe('aménagements', () => {
  it('habitat seulement dans un enclos, services au bord d’une allée', () => {
    const w = game();
    const ey = spine(w, 14);
    expect(C.placeItem(w, 'mangeoire', 6, ey + 4).ok).toBe(false);
    expect(C.placeItem(w, 'kiosque', 6, ey + 4).ok).toBe(false);
    w.s.flora[w.idx(6, ey + 1)] = 0;
    expect(C.placeItem(w, 'kiosque', 6, ey + 1).ok).toBe(true);
    expect(C.placeItem(w, 'kiosque', 6, ey + 1).ok).toBe(false);
  });
  it('recherche requise', () => {
    const w = game();
    const id = goodEnclosure(w, 'loup');
    const e = w.enc(id)!;
    expect(C.placeItem(w, 'jouet', e.x + 1, e.y + 4).ok).toBe(false);
    w.s.research.done.push('enrichissement');
    expect(C.canPlaceItem(w, 'jouet', e.x + 4, e.y + 4).ok).toBe(true);
  });
  it('démolir rembourse 40 %', () => {
    const w = game();
    const ey = spine(w, 14);
    w.s.flora[w.idx(7, ey + 1)] = 0;
    C.placeItem(w, 'snack', 7, ey + 1);
    const m = w.s.money;
    C.demolish(w, 7, ey + 1);
    expect(w.s.money - m).toBe(360);
  });
});

describe('animaux', () => {
  it('acheter coûte des points et de l’argent, sexes équilibrés', () => {
    const w = game();
    const id = goodEnclosure(w, 'bison');
    const pc = w.s.pc;
    expect(C.buyAnimal(w, id).ok).toBe(true);
    expect(w.s.pc).toBe(pc - 15);
    w.s.pc = 100;
    C.buyAnimal(w, id);
    const sexes = w.animalsIn(id).map((a) => a.sex).sort();
    expect(sexes).toEqual(['F', 'M']);
  });
  it('points insuffisants', () => {
    const w = game();
    const id = goodEnclosure(w, 'bison');
    w.s.pc = 0;
    expect(C.buyAnimal(w, id).ok).toBe(false);
  });
  it('relâcher : seulement les adultes nés ici, en forme', () => {
    const w = game();
    const id = goodEnclosure(w, 'cerf');
    C.buyAnimal(w, id);
    const a = w.animalsIn(id)[0]!;
    expect(C.canRelease(w, a).ok).toBe(false);
    a.bornHere = true;
    a.welfare = 80;
    const pc = w.s.pc;
    expect(C.releaseAnimal(w, a.id).ok).toBe(true);
    expect(w.s.pc).toBeGreaterThan(pc);
    expect(w.s.stats.released).toBe(1);
  });
  it('un petit ne peut pas être relâché', () => {
    const w = game();
    const id = goodEnclosure(w, 'cerf');
    const a = C.spawnAnimal(w, w.enc(id)!, 'cerf', { age: 1, bornHere: true, welfare: 90 });
    expect(C.canRelease(w, a).ok).toBe(false);
  });
  it('sauvetage : accueil gratuit dans un enclos compatible', () => {
    const w = game();
    const id = goodEnclosure(w, 'cerf');
    w.s.rescue = { species: 'cerf', until: 10, count: 2 };
    expect(C.acceptRescue(w, id).ok).toBe(true);
    expect(w.animalsIn(id).length).toBe(2);
    expect(w.animalsIn(id).every((a) => a.sick)).toBe(true);
    w.s.rescue = { species: 'loup', until: 10, count: 1 };
    expect(C.acceptRescue(w, id).ok).toBe(false);
  });
});

describe('personnel et recherche', () => {
  it('vétérinaire : clinique requise', () => {
    const w = game();
    expect(C.hire(w, 'veterinaire').ok).toBe(false);
    expect(C.hire(w, 'soigneur').ok).toBe(true);
    expect(C.fire(w, 'soigneur').ok).toBe(true);
    expect(C.fire(w, 'soigneur').ok).toBe(false);
  });
  it('recherche : prérequis et coût', () => {
    const w = game();
    w.s.pc = 100;
    expect(C.startResearch(w, 'reproduction').ok).toBe(false);
    expect(C.startResearch(w, 'enrichissement').ok).toBe(true);
    expect(w.s.pc).toBe(92);
  });
  it('prix du billet borné', () => {
    const w = game();
    C.setTicket(w, 500);
    expect(w.s.ticket).toBe(60);
    C.setTicket(w, -3);
    expect(w.s.ticket).toBe(0);
  });
});
