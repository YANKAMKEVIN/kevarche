// Couleurs : contraste des encres sur le papier, et règles jamais portées par la couleur seule.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GHOST } from '../src/render/overlay';
import { TON } from '../src/ui/hud';
import { type Deficiency, type Rgb, contrast, deltaE, hex, simulate } from './support/vision';

// Le style de base, puis l'habillage « carnet de naturaliste » (un fichier par composant).
const CARNET = ['matiere', 'etiquettes', 'tampons', 'hud', 'ecrans', 'titre'];
const css = [new URL('../src/style.css', import.meta.url), ...CARNET.map((f) => new URL(`../src/ui/carnet/${f}.css`, import.meta.url))].map((u) => readFileSync(u, 'utf8')).join('\n');
const token = (name: string): Rgb => {
  const m = css.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`));
  if (!m) throw new Error(`jeton introuvable : ${name}`);
  return hex(m[1]!);
};
const CVD: Deficiency[] = ['protanopie', 'deutéranopie', 'tritanopie'];

describe('palette : lisibilité', () => {
  it('les encres tiennent 4,5:1 sur le papier (sépia sur papier de carnet, jamais noir sur blanc)', () => {
    for (const bg of ['paper', 'paper2', 'carnet', 'label'] as const) {
      for (const fg of ['ink', 'ink2', 'terra-ink', 'bon-ink', 'mauvais-ink'] as const) {
        expect(contrast(token(fg), token(bg)), `${fg} sur ${bg}`).toBeGreaterThanOrEqual(4.5);
      }
    }
    expect(css).not.toMatch(/--paper:\s*#fff(fff)?\b/i);
    expect(css).not.toMatch(/--ink:\s*#000(000)?\b/i);
  });

  it('une seule couleur d’action : le texte crème tient 4,5:1 sur le vert herbier', () => {
    expect(contrast(hex('#fbf3e0'), token('sage'))).toBeGreaterThanOrEqual(4.5);
    expect(css).toMatch(/\.btn \{[^}]*background: var\(--sage\)[^}]*color: #fbf3e0/);
    expect(css).toMatch(/\.btn\.hero \{[^}]*font-size: 1\.3rem[^}]*text-shadow/);
  });

  it('les messages d’alerte tiennent 4,5:1 sur leur fond rosé', () => {
    expect(contrast(token('mauvais-ink'), hex('#fde4dc'))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(token('terra-ink'), hex('#fff3ea'))).toBeGreaterThanOrEqual(4.5);
  });
});

describe('palette : daltonisme', () => {
  it('bon, moyen et mauvais restent distincts dans chaque simulation (ΔE ≥ 10)', () => {
    for (const d of CVD) {
      for (const [a, b] of [['bon', 'mauvais'], ['bon', 'moyen'], ['moyen', 'mauvais']] as const) {
        expect(deltaE(simulate(token(a), d), simulate(token(b), d)), `${a} / ${b} en ${d}`).toBeGreaterThanOrEqual(10);
      }
    }
  });

  it('l’aperçu « on peut construire / on ne peut pas » reste distinct (ΔE ≥ 10), et le refus porte une croix', () => {
    for (const d of CVD) expect(deltaE(simulate(hex(GHOST.ok), d), simulate(hex(GHOST.bad), d)), d).toBeGreaterThanOrEqual(10);
    const overlay = readFileSync(new URL('../src/render/overlay.ts', import.meta.url), 'utf8');
    expect(overlay.match(/if \(!gh\.ok\) cross\(/g)?.length).toBe(3);
  });

  it('jamais la couleur seule : symbole sur les messages, les objectifs, les médailles et les verrous', () => {
    expect(TON.bon).toBe('✓');
    expect(TON.mauvais).toBe('⚠');
    const hud = readFileSync(new URL('../src/ui/hud.ts', import.meta.url), 'utf8');
    expect(hud).toContain("ok ? '✓' : '○'");
    const screens = readFileSync(new URL('../src/ui/screens.ts', import.meta.url), 'utf8');
    expect(screens).toContain('🔒 Verrouillée');
    expect(screens).toContain('★ Médaille d’or');
  });
});
