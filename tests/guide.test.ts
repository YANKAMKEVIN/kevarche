// Premier geste guidé : quoi désigner selon l'état, tracé proposé, drapeau dans la progression.
import { describe, expect, it } from 'vitest';
import { nextScenario, scenarioAfter, scenarioRank } from '../src/core/campaign';
import { buildPath } from '../src/core/commands';
import { loadProgress, migrateProgress, PROGRESS_VERSION, saveProgress, saveToSlot, type SlotStore } from '../src/core/save';
import { newGame } from '../src/core/sim';
import type { World } from '../src/core/world';
import { SCENARIOS } from '../src/data/scenarios';
import { GUIDE_CIBLE, GUIDE_LONGUEUR, GUIDE_TEXTE, guideAccompli, guideStep, guideTrace, type GuideMap, type GuideState } from '../src/game/guide';

const memory = (): SlotStore => {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
};
const mapOf = (w: World): GuideMap => ({ w: w.s.w, h: w.s.h, entrance: w.s.entrance, isPath: (x, y) => w.isPath(x, y), buildable: (x, y) => w.free(x, y) && w.walkable(x, y) });
const jeu: GuideState = { fait: false, ecran: 'jeu', panneau: false, cat: 'main', outil: 'inspect' };

describe('guide : quoi désigner', () => {
  it('enchaîne onglet Allées, outil Allée, puis le tracé sur la carte', () => {
    expect(guideStep(jeu)).toBe('onglet');
    expect(guideStep({ ...jeu, cat: 'allee' })).toBe('outil');
    expect(guideStep({ ...jeu, cat: 'allee', outil: 'demolish' })).toBe('outil');
    expect(guideStep({ ...jeu, cat: 'allee', outil: 'path' })).toBe('tracer');
  });

  it('revient à l’onglet si le joueur part ailleurs, sans jamais bloquer', () => {
    expect(guideStep({ ...jeu, cat: 'enclos', outil: 'enclos' })).toBe('onglet');
    expect(guideStep({ ...jeu, cat: 'terrain', outil: 'terrain' })).toBe('onglet');
  });

  it('se retire devant une fiche, hors de la partie, et pour de bon une fois le geste fait', () => {
    expect(guideStep({ ...jeu, panneau: true })).toBeNull();
    for (const ecran of ['title', 'campaign', 'found', 'load', 'pause', 'end'] as const) expect(guideStep({ ...jeu, ecran })).toBeNull();
    for (const cat of ['main', 'allee', 'enclos']) for (const outil of ['inspect', 'path', 'enclos']) expect(guideStep({ ...jeu, fait: true, cat, outil })).toBeNull();
  });

  it('chaque étape a une consigne courte, et une cible quand elle est dans l’interface', () => {
    for (const step of ['onglet', 'outil', 'tracer'] as const) {
      expect(GUIDE_TEXTE[step].length).toBeGreaterThan(10);
      expect(GUIDE_TEXTE[step].length).toBeLessThanOrEqual(64);
    }
    expect(GUIDE_CIBLE.onglet).toContain('cat-allee');
    expect(GUIDE_CIBLE.outil).toContain('tool-path');
    expect(GUIDE_CIBLE.tracer).toBeNull();
  });
});

describe('guide : tracé proposé', () => {
  it('prolonge l’allée d’entrée sur des cases où l’on peut vraiment construire, dans chaque réserve', () => {
    for (const sc of SCENARIOS) {
      for (const seed of [1, 7, 2026, 99999]) {
        const w = newGame(sc.id, seed);
        const tr = guideTrace(mapOf(w));
        expect(tr, `${sc.id} graine ${seed}`).not.toBeNull();
        if (!tr) continue;
        expect(w.isPath(tr.from[0], tr.from[1])).toBe(true);
        expect(tr.cells.length).toBeGreaterThanOrEqual(2);
        expect(tr.cells.length).toBeLessThanOrEqual(GUIDE_LONGUEUR);
        const first = tr.cells[0] as [number, number];
        expect(Math.abs(first[0] - tr.from[0]) + Math.abs(first[1] - tr.from[1])).toBe(1);
        const avant = w.s.path.reduce((n, p) => n + p, 0);
        for (const [x, y] of tr.cells) expect(buildPath(w, x, y).ok, `${sc.id} case ${x},${y}`).toBe(true);
        expect(w.s.path.reduce((n, p) => n + p, 0)).toBe(avant + tr.cells.length);
      }
    }
  });

  it('contourne un obstacle, et se tait s’il n’y a nulle part où aller', () => {
    const base: GuideMap = { w: 10, h: 9, entrance: 4 * 10, isPath: (x, y) => y === 4 && x < 4, buildable: () => true };
    expect(guideTrace(base)).toEqual({ from: [3, 4], cells: [[4, 4], [5, 4], [6, 4], [7, 4]] });
    const mur = guideTrace({ ...base, buildable: (x) => x < 4 });
    expect(mur?.cells[0]).toEqual([3, 5]);
    expect(guideTrace({ ...base, buildable: () => false })).toBeNull();
    expect(guideTrace({ ...base, isPath: () => false })).toBeNull();
  });

  it('le geste est fait dès qu’une allée ou un enclos s’ajoute', () => {
    const depart = { allees: 4, enclos: 0 };
    expect(guideAccompli(depart, depart)).toBe(false);
    expect(guideAccompli(depart, { allees: 5, enclos: 0 })).toBe(true);
    expect(guideAccompli(depart, { allees: 4, enclos: 1 })).toBe(true);
    expect(guideAccompli(depart, { allees: 3, enclos: 0 })).toBe(false);
  });
});

describe('progression versionnée', () => {
  it('nouveau joueur : guidage à faire ; il est enregistré une fois fait', () => {
    const store = memory();
    expect(loadProgress(store)).toEqual({ v: PROGRESS_VERSION, done: {}, guide: false });
    saveProgress(store, { ...loadProgress(store), guide: true });
    expect(loadProgress(store).guide).toBe(true);
    expect(JSON.parse(store.getItem('kevarche.progress') ?? '{}').v).toBe(PROGRESS_VERSION);
  });

  it('migration de la v1 : un joueur qui a une médaille ou une partie ne revoit pas la main', () => {
    expect(migrateProgress({ done: { lunebrise: 'or' } }, false)).toEqual({ v: PROGRESS_VERSION, done: { lunebrise: 'or' }, guide: true });
    expect(migrateProgress({ done: {} }, true).guide).toBe(true);
    expect(migrateProgress({ done: {} }, false).guide).toBe(false);
    const store = memory();
    saveToSlot(store, 'auto', newGame('lunebrise', 3));
    expect(loadProgress(store).guide).toBe(true);
  });

  it('une progression abîmée repart proprement', () => {
    expect(migrateProgress(null, false)).toEqual({ v: PROGRESS_VERSION, done: {}, guide: false });
    expect(migrateProgress({ v: 2, done: { a: 3, okavi: 'argent' }, guide: 'oui' }, false)).toEqual({ v: PROGRESS_VERSION, done: { okavi: 'argent' }, guide: true });
    const store = memory();
    store.setItem('kevarche.progress', '{pas du json');
    expect(loadProgress(store).guide).toBe(false);
  });
});

describe('campagne : la réserve du gros bouton', () => {
  it('propose la première réserve sans médaille', () => {
    expect(nextScenario({}).id).toBe('lunebrise');
    expect(nextScenario({ lunebrise: 'bronze' }).id).toBe('okavi');
    expect(nextScenario(Object.fromEntries(SCENARIOS.map((s) => [s.id, 'or']))).id).toBe('arche');
    expect(scenarioRank('lunebrise')).toBe(1);
    expect(scenarioRank('arche')).toBe(6);
    expect(scenarioRank('libre')).toBe(0);
    expect(scenarioAfter('lunebrise')?.id).toBe('okavi');
    expect(scenarioAfter('arche')).toBeNull();
    expect(scenarioAfter('libre')).toBeNull();
  });
});
