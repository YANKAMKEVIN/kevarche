/**
 * Premier geste guidé : la toute première réserve sert de tutoriel. Module pur : il dit quoi
 * désigner selon l'état du jeu ; l'affichage (main fantôme, cible éclairée) est dans ui/coach.ts.
 * Une seule règle, apprise en jouant : « glisse pour tracer une allée depuis l'entrée ».
 */
import type { Ecran } from '../native/retour';

/** Ce que la main désigne : l'onglet Allées, puis l'outil Allée, puis le glissement sur la carte. */
export type GuideStep = 'onglet' | 'outil' | 'tracer';

export interface GuideState {
  /** Le premier geste a déjà été fait (drapeau de la progression sauvegardée). */
  fait: boolean;
  ecran: Ecran;
  /** Une fiche est ouverte : elle passe devant, la main se retire. */
  panneau: boolean;
  /** Onglet ouvert dans la barre d'outils. */
  cat: string;
  /** Outil en main (`Tool['kind']`). */
  outil: string;
}

/** Étape à montrer, ou null quand il n'y a rien à guider. */
export function guideStep(s: GuideState): GuideStep | null {
  if (s.fait || s.ecran !== 'jeu' || s.panneau) return null;
  if (s.outil === 'path') return 'tracer';
  return s.cat === 'allee' ? 'outil' : 'onglet';
}

/** Élément de l'interface à éclairer (les étapes sur la carte n'en ont pas). */
export const GUIDE_CIBLE: Record<GuideStep, string | null> = {
  onglet: '[data-testid=cat-allee]',
  outil: '[data-testid=tool-path]',
  tracer: null,
};

export const GUIDE_TEXTE: Record<GuideStep, string> = {
  onglet: 'Touche « Allées » pour commencer.',
  outil: 'Prends l’outil « Allée ».',
  tracer: 'Glisse le doigt depuis l’entrée pour tracer ta première allée.',
};

export type Cell = [number, number];

/** Ce qu'il faut savoir de la carte pour proposer un tracé. */
export interface GuideMap {
  w: number;
  h: number;
  /** Case d'entrée (index y * w + x). */
  entrance: number;
  isPath(x: number, y: number): boolean;
  /** Une allée peut être posée ici (case libre et praticable). */
  buildable(x: number, y: number): boolean;
}

/** Longueur du glissement montré par la main, en cases. */
export const GUIDE_LONGUEUR = 4;

/**
 * Tracé proposé : il part du bout de l'allée d'entrée et la prolonge tout droit, tant que le
 * terrain s'y prête. `cells` = les cases à poser (éclairées), `from` = le bout d'allée existant.
 */
export function guideTrace(m: GuideMap): { from: Cell; cells: Cell[] } | null {
  const ey = Math.floor(m.entrance / m.w);
  let x = m.entrance % m.w;
  if (!m.isPath(x, ey)) return null;
  while (x + 1 < m.w && m.isPath(x + 1, ey)) x++;
  const from: Cell = [x, ey];
  let best: Cell[] = [];
  for (const [dx, dy] of [[1, 0], [0, 1], [0, -1]] as const) {
    const run: Cell[] = [];
    for (let k = 1; k <= GUIDE_LONGUEUR; k++) {
      const cx = x + dx * k;
      const cy = ey + dy * k;
      if (cx < 0 || cy < 0 || cx >= m.w || cy >= m.h || !m.buildable(cx, cy)) break;
      run.push([cx, cy]);
    }
    if (run.length > best.length) best = run;
  }
  return best.length ? { from, cells: best } : null;
}

/** Le joueur a-t-il fait le geste ? Une allée de plus qu'au départ, ou un premier enclos dessiné. */
export function guideAccompli(avant: { allees: number; enclos: number }, apres: { allees: number; enclos: number }): boolean {
  return apres.allees > avant.allees || apres.enclos > avant.enclos;
}
