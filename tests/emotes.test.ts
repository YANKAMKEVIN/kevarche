// La réserve vit : pièces qui montent, gerbes de naissance, bulles d'humeur au-dessus des têtes.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import * as C from '../src/core/commands';
import { tick } from '../src/core/sim';
import { TICKS_PER_DAY } from '../src/core/constants';
import type { FxEvent } from '../src/core/world';
import { bubbleAge, burstParticle, digest, emoteFor, GOLD, LEAF, moneyText, PINK, popScale } from '../src/render/emotes';
import { game, goodEnclosure } from './helpers';

const ev = (kind: FxEvent['kind'], x = 5, y = 5, extra: Partial<FxEvent> = {}): FxEvent => ({ kind, x, y, ...extra });

describe('humeur des animaux', () => {
  it('cœur quand l’animal est heureux, « ! » quand il va mal ou est malade, rien entre les deux', () => {
    expect(emoteFor(95, false)).toBe('coeur');
    expect(emoteFor(80, false)).toBe('coeur');
    expect(emoteFor(79, false)).toBeNull();
    expect(emoteFor(60, false)).toBeNull();
    expect(emoteFor(40, false)).toBeNull();
    expect(emoteFor(39, false)).toBe('alerte');
    expect(emoteFor(0, false)).toBe('alerte');
    expect(emoteFor(95, true)).toBe('alerte');
  });

  it('chaque bulle apparaît par intermittence : 1,6 s toutes les 7 s', () => {
    for (const id of [1, 2, 17, 403]) {
      let on = 0;
      const steps = 700;
      for (let i = 0; i < steps; i++) if (bubbleAge(i * 0.1, id) >= 0) on++;
      // 70 s de jeu : 10 fenêtres de 1,6 s ≈ 160 pas.
      expect(on).toBeGreaterThanOrEqual(150);
      expect(on).toBeLessThanOrEqual(170);
    }
  });

  it('les animaux ne parlent pas tous en même temps', () => {
    const at = 3;
    const shown = Array.from({ length: 40 }, (_, i) => bubbleAge(at, i + 1) >= 0).filter(Boolean).length;
    expect(shown).toBeGreaterThan(0);
    expect(shown).toBeLessThan(20);
  });

  it('l’âge de la bulle va de 0 à la durée, jamais négatif pendant la fenêtre', () => {
    for (let t = 0; t < 14; t += 0.05) {
      const a = bubbleAge(t, 9);
      expect(a === -1 || (a >= 0 && a < 1.6)).toBe(true);
    }
    expect(bubbleAge(-3, 9)).toBeGreaterThanOrEqual(-1);
  });
});

describe('rebond des bulles', () => {
  it('part de 0, dépasse légèrement 1 (rebond), se pose à 1, puis s’éteint', () => {
    expect(popScale(0)).toBeCloseTo(0, 5);
    let peak = 0;
    for (let a = 0; a < 0.35; a += 0.01) peak = Math.max(peak, popScale(a));
    expect(peak).toBeGreaterThan(1.03);
    expect(peak).toBeLessThan(1.2);
    expect(popScale(0.35)).toBe(1);
    expect(popScale(1)).toBe(1);
    expect(popScale(1.5)).toBeGreaterThan(0);
    expect(popScale(1.5)).toBeLessThan(1);
    expect(popScale(1.6)).toBe(0);
    expect(popScale(-0.1)).toBe(0);
  });

  it('respecte une durée personnalisée', () => {
    expect(popScale(1.7, 1.8)).toBeGreaterThan(0);
    expect(popScale(1.8, 1.8)).toBe(0);
  });
});

describe('évènements → bulles', () => {
  it('texte d’un gain', () => {
    expect(moneyText(12)).toBe('+12 €');
    expect(moneyText(3.6)).toBe('+4 €');
  });

  it('les gains proches sont regroupés en une seule pièce', () => {
    const d = digest([ev('billet', 1, 9, { amount: 12 }), ev('billet', 1.2, 9.3, { amount: 12 }), ev('billet', 1.1, 8.9, { amount: 12 })]);
    expect(d.floaters).toHaveLength(1);
    expect(d.floaters[0]).toMatchObject({ text: '+36 €', col: GOLD, big: false });
  });

  it('les gains éloignés restent séparés (entrée, boutique, don)', () => {
    const d = digest([ev('billet', 1, 9, { amount: 10 }), ev('achat', 12, 4, { amount: 3 }), ev('don', 20, 20, { amount: 5 })]);
    expect(d.floaters.map((f) => f.text).sort()).toEqual(['+10 €', '+3 €', '+5 €']);
  });

  it('les gains nuls ou sans montant ne s’affichent pas', () => {
    expect(digest([ev('billet', 1, 1, { amount: 0 }), ev('don', 2, 2)]).floaters).toHaveLength(0);
  });

  it('naissance : grosse bulle rose et gerbe de cœurs ; jumeaux regroupés', () => {
    const one = digest([ev('naissance', 4, 4)]);
    expect(one.floaters[0]).toMatchObject({ text: 'Naissance !', col: PINK, big: true });
    expect(one.bursts[0]).toMatchObject({ kind: 'coeurs' });
    const twins = digest([ev('naissance', 4, 4), ev('naissance', 4.2, 3.9)]);
    expect(twins.floaters).toHaveLength(1);
    expect(twins.floaters[0]?.text).toBe('2 naissances !');
  });

  it('arrivée : « Bienvenue ! » et étoiles ; libération : feuilles et points de conservation', () => {
    const d = digest([ev('arrivee'), ev('liberte', 8, 8, { amount: 6 })]);
    expect(d.floaters.map((f) => f.text)).toEqual(['Bienvenue !', 'Liberté ! +6']);
    expect(d.floaters[1]?.col).toBe(LEAF);
    expect(d.bursts.map((b) => b.kind)).toEqual(['etoiles', 'feuilles']);
    expect(digest([ev('liberte')]).floaters[0]?.text).toBe('Liberté !');
  });

  it('humeur des visiteurs : une seule par visiteur, sans identifiant on ignore', () => {
    const d = digest([ev('ravi', 1, 1, { who: 3 }), ev('decu', 1, 1, { who: 3 }), ev('decu', 2, 2, { who: 4 }), ev('ravi', 1, 1)]);
    expect(d.moods).toEqual([
      { who: 3, mood: 'ravi' },
      { who: 4, mood: 'decu' },
    ]);
  });

  it('une avance rapide ne couvre pas l’écran : au plus 10 bulles, les moments rares d’abord', () => {
    const many: FxEvent[] = [];
    for (let i = 0; i < 40; i++) many.push(ev('achat', i * 3, 0, { amount: 2 }));
    many.push(ev('naissance', 50, 50));
    const d = digest(many);
    expect(d.floaters.length).toBeLessThanOrEqual(10);
    expect(d.floaters[0]?.text).toBe('Naissance !');
    const bursts = digest(Array.from({ length: 20 }, (_, i) => ev('arrivee', i * 5, 0))).bursts;
    expect(bursts.length).toBeLessThanOrEqual(6);
  });
});

describe('gerbes', () => {
  it('les particules s’écartent, montent et s’effacent en 1,1 s', () => {
    const a = burstParticle(0, 9, 0.05);
    const b = burstParticle(0, 9, 0.8);
    expect(Math.hypot(b.dx, b.dy)).toBeGreaterThan(Math.hypot(a.dx, a.dy));
    expect(b.alpha).toBeLessThan(a.alpha);
    expect(b.dy).toBeLessThan(a.dy + 1);
    expect(burstParticle(0, 9, 1.1).alpha).toBe(0);
    expect(burstParticle(0, 9, -0.1).alpha).toBe(0);
  });

  it('les particules partent dans des directions différentes', () => {
    const dirs = new Set(Array.from({ length: 9 }, (_, i) => Math.sign(burstParticle(i, 9, 0.3).dx)));
    expect(dirs.size).toBeGreaterThan(1);
  });
});

describe('le monde émet ses évènements', () => {
  it('achat d’un animal : « arrivée » à sa position', () => {
    const w = game();
    const id = goodEnclosure(w, 'cerf');
    w.fx.length = 0;
    expect(C.buyAnimal(w, id).ok).toBe(true);
    const a = w.s.animals.at(-1)!;
    expect(w.fx).toContainEqual({ kind: 'arrivee', x: a.x, y: a.y });
  });

  it('une journée ouverte produit des billets à l’entrée et des réactions de visiteurs', () => {
    const w = game();
    const id = goodEnclosure(w, 'cerf');
    for (let k = 0; k < 4; k++) C.buyAnimal(w, id);
    const kinds = new Set<string>();
    let entranceBillet = false;
    const ex = (w.s.entrance % w.s.w) + 0.5;
    for (let t = 0; t < TICKS_PER_DAY * 2; t++) {
      tick(w);
      for (const e of w.fx) {
        kinds.add(e.kind);
        if (e.kind === 'billet' && e.x === ex && (e.amount ?? 0) === w.s.ticket) entranceBillet = true;
      }
      w.fx.length = 0;
    }
    expect(entranceBillet).toBe(true);
    expect(kinds.has('ravi') || kinds.has('decu')).toBe(true);
  });

  it('la file est bornée (80) même si personne ne la vide', () => {
    const w = game();
    for (let i = 0; i < 200; i++) w.emit(ev('don', i, 0, { amount: 1 }));
    expect(w.fx).toHaveLength(80);
    expect(w.fx[0]?.x).toBe(120);
  });

  it('la file n’est pas sauvegardée (le cœur reste sans navigateur)', () => {
    const src = readFileSync('src/core/world.ts', 'utf8');
    expect(src).not.toMatch(/document|window|canvas/i);
    const w = game();
    w.emit(ev('don', 1, 1, { amount: 3 }));
    expect(JSON.stringify(w.s)).not.toContain('"fx"');
  });
});
