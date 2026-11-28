import { describe, expect, it } from 'vitest';
import * as C from '../src/core/commands';
import { evaluate, appeal } from '../src/core/welfare';
import { game, goodEnclosure, spine } from './helpers';

describe('bien-être', () => {
  it('un enclos bien aménagé dépasse 80', () => {
    const w = game();
    const id = goodEnclosure(w, 'cerf');
    for (let k = 0; k < 4; k++) C.buyAnimal(w, id);
    const e = w.enc(id)!;
    e.food = 100;
    const r = evaluate(w, e);
    expect(r.total).toBeGreaterThan(80);
    expect(r.advice.length).toBeLessThanOrEqual(1);
  });
  it('sans mangeoire ni eau, le bien-être s’effondre', () => {
    const w = game();
    const ey = spine(w, 12);
    const r = C.createEnclosure(w, 4, ey - 6, 6, 6, 1);
    const id = r.ok ? r.id! : 0;
    C.setSpecies(w, id, 'cerf');
    const e0 = w.enc(id)!;
    for (let y = e0.y; y < e0.y + e0.h; y++) for (let x = e0.x; x < e0.x + e0.w; x++) C.paint(w, x, y, 'prairie');
    C.buyAnimal(w, id);
    const rep = evaluate(w, w.enc(id)!);
    expect(rep.food).toBe(0);
    expect(rep.water).toBeLessThan(1);
    expect(rep.total).toBeLessThan(60);
    expect(rep.advice.join(' ')).toContain('mangeoire');
  });
  it('clôture trop faible : pénalité', () => {
    const w = game();
    const id = goodEnclosure(w, 'bison');
    w.enc(id)!.fence = 1;
    const rep = evaluate(w, w.enc(id)!);
    expect(rep.fence).toBe(0);
    expect(rep.advice.some((a) => a.includes('Clôture'))).toBe(true);
  });
  it('trop d’animaux : espace et groupe en baisse', () => {
    const w = game();
    const id = goodEnclosure(w, 'cerf');
    const ok = evaluate(w, w.enc(id)!, 4);
    const crowded = evaluate(w, w.enc(id)!, 14);
    expect(crowded.space).toBeLessThan(ok.space);
    expect(crowded.group).toBeLessThan(ok.group);
  });
  it('le mauvais terrain se voit', () => {
    const w = game();
    const id = goodEnclosure(w, 'cerf');
    const e = w.enc(id)!;
    for (let y = e.y; y < e.y + e.h; y++) for (let x = e.x; x < e.x + e.w; x++) C.paint(w, x, y, 'sable');
    expect(evaluate(w, e).habitat).toBeLessThan(0.2);
  });
  it('un enclos vide n’attire personne, un enclos heureux attire', () => {
    const w = game();
    const id = goodEnclosure(w, 'loup');
    expect(appeal(w, w.enc(id)!)).toBe(0);
    for (let k = 0; k < 3; k++) C.buyAnimal(w, id);
    w.enc(id)!.welfare = 90;
    expect(appeal(w, w.enc(id)!)).toBeGreaterThan(5);
  });
});
