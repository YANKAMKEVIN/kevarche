// Habillage « carnet de naturaliste » : le verbe et les entrées du menu, la police embarquée,
// les étiquettes d'herbier et le tampon qui s'imprime (coupé en mouvement réduit).
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CARNET, MOTS, VERBE, planche } from '../src/ui/carnet/vocabulaire';
import { FOUGERE } from '../src/ui/carnet/croquis';
import { contrast, hex } from './support/vision';

const lire = (chemin: string): string => readFileSync(new URL(`../${chemin}`, import.meta.url), 'utf8');
const screens = lire('src/ui/screens.ts');
const tampons = lire('src/ui/carnet/tampons.css');
const etiquettes = lire('src/ui/carnet/etiquettes.css');

describe('carnet : vocabulaire', () => {
  it('on ne « joue » pas, on part en relevé', () => {
    expect(VERBE).toBe('Partir en relevé');
    expect(MOTS.partir).toBe(VERBE);
    expect(MOTS.fonder).toBe(VERBE);
    expect(MOTS.reprendre).toBe('Reprendre le relevé');
    expect(Object.values(MOTS).some((m) => /jouer/i.test(m))).toBe(false);
  });

  it('l’accueil est construit avec ces mots : verbe, reprise, puis les étiquettes discrètes', () => {
    expect(screens).toMatch(/'data-testid': 'play'[^\n]*MOTS\.partir/);
    expect(screens).toMatch(/'data-testid': 'continue'[^\n]*MOTS\.reprendre/);
    expect(screens).toMatch(/'data-testid': 'campaign'[^\n]*MOTS\.campagne/);
    expect(screens).toMatch(/'data-testid': 'free'[^\n]*MOTS\.libre/);
    expect(screens).toMatch(/'data-testid': 'load'[^\n]*MOTS\.charger/);
    expect(screens).toMatch(/'data-testid': 'start'[^\n]*MOTS\.fonder/);
    expect(screens).not.toMatch(/'Jouer'/);
    expect([MOTS.campagne, MOTS.libre, MOTS.charger]).toEqual(['Campagne', 'Réserve libre', 'Charger']);
  });

  it('la page de garde et les planches d’herbier sont numérotées', () => {
    expect(CARNET.entete).toBe('Carnet de terrain');
    expect(planche(1)).toBe('Pl. 1');
    expect(planche(6)).toBe('Pl. 6');
  });
});

describe('carnet : lettrage', () => {
  it('Kalam est embarquée (latin et latin-ext, woff2), avec sa licence OFL, sans lien externe', () => {
    const css = lire('src/fonts/kalam.css');
    const fichiers = [...css.matchAll(/url\(\.\/kalam\/([^)]+)\)/g)].map((m) => m[1] ?? '');
    expect(fichiers).toHaveLength(4);
    for (const f of fichiers) {
      expect(f).toMatch(/^kalam-latin(-ext)?-(400|700)-normal\.woff2$/);
      expect(existsSync(new URL(`../src/fonts/kalam/${f}`, import.meta.url))).toBe(true);
    }
    expect(lire('src/fonts/kalam/OFL.txt')).toContain('SIL Open Font License');
    expect(css).not.toMatch(/https?:/);
    expect(lire('src/main.ts')).toContain("import './fonts/kalam.css';");
  });

  it('les titres sont écrits en Kalam', () => {
    expect(lire('src/style.css')).toMatch(/--main: Kalam/);
    expect(lire('src/style.css')).toMatch(/h1, h2, h3 \{ font-family: var\(--main\)/);
  });
});

describe('carnet : étiquettes et tampons', () => {
  it('les boutons sont des étiquettes à coins droits, assez grandes pour le doigt, au focus visible', () => {
    const btn = etiquettes.match(/\.btn \{([^}]*)\}/)?.[1] ?? '';
    expect(btn).toMatch(/border-radius: 2px/);
    expect(btn).toMatch(/min-height: 48px/);
    expect(btn).toMatch(/min-width: 48px/);
    expect(etiquettes).toMatch(/\.btn\.tiny \{[^}]*min-height: 44px/);
    expect(etiquettes).toMatch(/button:focus-visible[^{]*\{[^}]*outline: 3px solid/);
    // Pas de bouton doré arrondi.
    expect(etiquettes).not.toMatch(/border-radius: 999px/);
  });

  it('l’encre du tampon titre reste lisible en gros caractères (3:1) sur le papier du carnet', () => {
    expect(contrast(hex('#a0451f'), hex('#d9c7a0'))).toBeGreaterThanOrEqual(3);
    expect(contrast(hex('#3f5a32'), hex('#efe5cc'))).toBeGreaterThanOrEqual(4.5);
  });

  it('le tampon s’imprime en boucle en ne touchant que transform et opacity', () => {
    expect(tampons).toMatch(/\.tampon-titre \{[^}]*animation: imprime [^;]*infinite/);
    const images = tampons.match(/@keyframes imprime \{([\s\S]*?)\n\}/)?.[1] ?? '';
    const props = [...images.matchAll(/([a-z-]+):/g)].map((m) => m[1]);
    expect(props.length).toBeGreaterThan(0);
    expect(new Set(props)).toEqual(new Set(['transform', 'opacity']));
  });

  it('le mouvement est coupé sous prefers-reduced-motion', () => {
    const reduit = tampons.match(/@media \(prefers-reduced-motion: reduce\) \{([\s\S]*?)\n\}/)?.[1] ?? '';
    expect(reduit).toMatch(/\.tampon-titre/);
    expect(reduit).toMatch(/animation: none !important/);
  });

  it('le croquis est fait de traits d’encre décoratifs, caché aux lecteurs d’écran', () => {
    expect(FOUGERE).toContain('aria-hidden="true"');
    expect(FOUGERE).toContain('stroke="currentColor"');
    expect(FOUGERE).not.toMatch(/<text/);
  });
});
