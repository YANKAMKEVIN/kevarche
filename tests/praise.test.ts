// Fin de partie : titres de victoire qui varient, performance nommée, suite annoncée, faillite expliquée.
import { describe, expect, it } from 'vitest';
import { BANKRUPT_DAYS, BANKRUPT_LIMIT } from '../src/core/constants';
import { echec, TITRES_VICTOIRE, victoire, type FinDePartie } from '../src/core/praise';
import { emptyStats } from '../src/core/state';
import { SCENARIOS } from '../src/data/scenarios';
import { readFileSync } from 'node:fs';

const sc = (id: string) => SCENARIOS.find((s) => s.id === id)!;
const fin = (over: Partial<FinDePartie> = {}): FinDePartie => ({ scenario: sc('lunebrise'), parkName: 'Les Prés de Kev', victoryDay: 15, medal: 'or', stats: { ...emptyStats(), visitorsTotal: 527, births: 1 }, reputation: 2.5, ...over });

describe('victoire', () => {
  it('6 à 8 titres, tous différents, et le titre change d’une partie à l’autre', () => {
    expect(TITRES_VICTOIRE.length).toBeGreaterThanOrEqual(6);
    expect(TITRES_VICTOIRE.length).toBeLessThanOrEqual(8);
    expect(new Set(TITRES_VICTOIRE).size).toBe(TITRES_VICTOIRE.length);
    const vus = new Set<string>();
    for (let day = 10; day < 40; day++) vus.add(victoire(fin({ victoryDay: day })).titre);
    expect(vus.size).toBe(TITRES_VICTOIRE.length);
    expect(victoire(fin()).titre).toBe(victoire(fin()).titre);
  });

  it('la phrase nomme la performance : médaille, jour, et le plus beau fait de la partie', () => {
    expect(victoire(fin()).exploit).toBe('Médaille d’or : objectifs atteints au jour 16, dans les 18 jours du défi. 1 naissance dans la réserve.');
    expect(victoire(fin({ medal: 'argent', victoryDay: 22, stats: { ...emptyStats(), visitorsTotal: 800, births: 3, released: 2 } })).exploit).toBe('Médaille d’argent : objectifs atteints au jour 23. 2 animaux rendus à la nature.');
    expect(victoire(fin({ medal: 'bronze', victoryDay: 40, stats: { ...emptyStats(), visitorsTotal: 1234 } })).exploit).toMatch(/^Médaille de bronze : objectifs atteints au jour 41\. 1\s234 visiteurs accueillis\.$/);
  });

  it('quatre chiffres, et une vedette tirée des espèces de la réserve', () => {
    const v = victoire(fin());
    expect(v.chiffres.map((c) => c.label)).toEqual(['Visiteurs', 'Naissances', 'Relâchés', 'Réputation']);
    expect(v.chiffres[3]?.value).toBe('2,5 ★');
    expect(sc('lunebrise').species).toContain(v.vedette);
  });

  it('la suite annonce la prochaine récompense : réserve ouverte, revanche pour l’or, ou réserve libre', () => {
    expect(victoire(fin()).suite).toEqual({ texte: 'Nouvelle réserve ouverte : La Savane d’Okavi.', scenario: 'okavi' });
    const derniere = victoire(fin({ scenario: sc('arche'), medal: 'argent' })).suite;
    expect(derniere.scenario).toBeNull();
    expect(derniere.texte).toContain('50 jours');
    expect(victoire(fin({ scenario: sc('arche'), medal: 'or' })).suite.scenario).toBe('libre');
  });
});

describe('faillite', () => {
  it('courte, dit la règle enfreinte et montre les chiffres', () => {
    const jours = Array.from({ length: 14 }, (_, day) => ({ day, income: 400, expense: 1500, visitors: 20 }));
    const e = echec(-12345, jours);
    expect(e.titre).toBe('La réserve a fermé');
    expect(e.pourquoi).toContain(`${BANKRUPT_DAYS} jours de suite`);
    expect(e.pourquoi.replace(/\s/g, '')).toContain(`−${Math.abs(BANKRUPT_LIMIT)}€`);
    expect(e.constat.replace(/\s/g, '')).toContain('400€derecettespour1500€dedépenses');
    expect(e.constat.replace(/\s/g, '')).toContain('−12345€');
    expect(e.conseil).toMatch(/^Piste : /);
    expect(`${e.pourquoi} ${e.constat} ${e.conseil}`.length).toBeLessThan(420);
  });

  it('sans historique, s’en tient à la caisse', () => {
    expect(echec(-9000, []).constat.replace(/\s/g, '')).toBe('Caissefinale:−9000€.');
  });
});

describe('écran de fin', () => {
  const screens = readFileSync(new URL('../src/ui/screens.ts', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');
  it('les éléments arrivent en file toutes les 300 ms, sans délai en mouvement réduit', () => {
    expect(screens).toContain("el.style.setProperty('--i', String(i))");
    expect(css).toMatch(/\.file \[style\*='--i'\] \{[^}]*animation-delay: calc\(var\(--i\) \* 0\.3s\)/);
    expect(css).toMatch(/prefers-reduced-motion: reduce\) \{[^}]*\{[^}]*animation-delay: 0s !important/);
  });
  it('la faillite se relance en un toucher', () => {
    expect(screens).toContain("'data-testid': 'retry', onclick: () => this.onNew(sc.id, s.parkName)");
  });
});
