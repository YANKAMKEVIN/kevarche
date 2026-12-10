/**
 * La fête de la réserve : à la victoire, la caméra glisse pour cadrer tous les enclos, des feux
 * d'artifice partent de l'entrée puis d'enclos en enclos, une banderole « Réserve recensée ! »
 * s'imprime en haut, et la carte de victoire n'arrive qu'ensuite (grille top 10, points 8 et 9).
 * Les calculs sont purs et testés ; drawFeu ne fait que dessiner.
 */
import { TH, TW } from './camera';

/** Durée de la fête avant la carte de victoire (un toucher l'abrège). */
export const FETE_S = 2.4;
/** Durée de la fête en mouvements réduits : banderole seule, sans caméra ni feux. */
export const FETE_CALME_S = 1.1;
/** Glissement de la caméra vers le cadre de la réserve. */
export const VOL_S = 0.9;
/** Vie d'un feu d'artifice (montée puis éclatement). */
export const FEU_S = 1.7;
/** Feux tirés au plus (le premier à l'entrée, puis un par enclos, du plus proche au plus loin). */
export const MAX_SALVES = 10;
/** Feux tirés au moins, même dans une réserve de deux enclos. */
export const MIN_SALVES = 7;

export interface Cadre {
  x: number;
  y: number;
  zoom: number;
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Vue {
  vw: number;
  vh: number;
  mapW: number;
  mapH: number;
}

/** Cadre qui montre tous les enclos (ou toute la carte s'il n'y en a pas), avec de la marge pour les feux. */
export function cadreFete(encs: readonly Rect[], vue: Vue): Cadre {
  let x0 = 0;
  let y0 = 0;
  let x1 = vue.mapW;
  let y1 = vue.mapH;
  if (encs.length) {
    x0 = Math.min(...encs.map((e) => e.x));
    y0 = Math.min(...encs.map((e) => e.y));
    x1 = Math.max(...encs.map((e) => e.x + e.w));
    y1 = Math.max(...encs.map((e) => e.y + e.h));
  }
  const span = Math.max(6, x1 - x0 + (y1 - y0));
  // Largeur en losange : (w + h) demi-cases ; on garde ~35 % de la hauteur pour la banderole et les feux.
  const zx = vue.vw / (span * (TW / 2) * 1.2);
  const zy = (vue.vh * 0.62) / (span * (TH / 2) * 1.2);
  const zoom = Math.max(0.35, Math.min(1.6, zx, zy));
  // La réserve descend de 12 % de l'écran : la banderole et les feux tiennent au-dessus d'elle.
  const bas = (vue.vh * 0.12) / ((TH / 2) * zoom) / 2;
  return { x: (x0 + x1) / 2 - bas, y: (y0 + y1) / 2 - bas, zoom };
}

const lisse = (k: number): number => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);

/** Caméra au temps `t` (secondes) du glissement. */
export function glisse(de: Cadre, vers: Cadre, t: number): Cadre {
  const k = lisse(Math.max(0, Math.min(1, t / VOL_S)));
  return { x: de.x + (vers.x - de.x) * k, y: de.y + (vers.y - de.y) * k, zoom: de.zoom + (vers.zoom - de.zoom) * k };
}

export const COULEURS_FEU = ['#ffd35a', '#ff8aa6', '#9be08a', '#8fc8ff', '#ffb26b'];

export interface Salve {
  x: number;
  y: number;
  /** Départ, en secondes après le début de la fête. */
  delay: number;
  col: string;
}

/** Les feux : l'entrée d'abord, puis chaque enclos du plus proche au plus loin, toutes les 0,16 s. */
export function salves(encs: readonly Rect[], entree: { x: number; y: number }): Salve[] {
  const centres = encs
    .map((e) => ({ x: e.x + e.w / 2, y: e.y + e.h / 2 }))
    .sort((a, b) => Math.hypot(a.x - entree.x, a.y - entree.y) - Math.hypot(b.x - entree.x, b.y - entree.y));
  const points = [entree, ...centres];
  // Petite réserve : on refait un tour, un peu décalé, pour que la fête dure jusqu'à la carte.
  for (let k = 0; points.length < MIN_SALVES; k++) {
    const p = points[k % (centres.length + 1)]!;
    points.push({ x: p.x + 1.5, y: p.y - 1.5 });
  }
  return points.slice(0, MAX_SALVES).map((p, i) => ({ x: p.x, y: p.y, delay: 0.25 + i * 0.16, col: COULEURS_FEU[i % COULEURS_FEU.length] as string }));
}

export interface Etincelle {
  dx: number;
  dy: number;
  alpha: number;
  size: number;
}

/** Fusée qui monte (0,35 s) puis s'ouvre en couronne qui retombe et s'éteint. */
export function etincelle(i: number, n: number, age: number): Etincelle {
  const MONTEE = 0.35;
  if (age < 0 || age >= FEU_S) return { dx: 0, dy: 0, alpha: 0, size: 0 };
  if (age < MONTEE) {
    // Une seule étincelle (la fusée) pendant la montée.
    const k = age / MONTEE;
    return i === 0 ? { dx: 0, dy: -70 * (1 - (1 - k) ** 2), alpha: 1, size: 0.8 } : { dx: 0, dy: 0, alpha: 0, size: 0 };
  }
  const t = age - MONTEE;
  const a = (i / n) * Math.PI * 2 + (i % 2) * 0.12;
  const r = 58 * (1 - Math.exp(-t * 4.2)) * (i % 2 ? 0.72 : 1);
  return { dx: Math.cos(a) * r, dy: -70 + Math.sin(a) * r + 22 * t * t, alpha: Math.max(0, 1 - t / (FEU_S - MONTEE)), size: 1 - t * 0.35 };
}

/** Dessine un feu d'artifice au-dessus du point écran (x, y) : traînées colorées, cœur clair et contour d'encre (lisible sur l'herbe claire). */
export function drawFeu(g: CanvasRenderingContext2D, x: number, y: number, z: number, col: string, age: number): void {
  const n = 18;
  const zz = Math.max(0.9, z) * 1.25;
  g.save();
  g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const p = etincelle(i, n, age);
    if (p.alpha <= 0) continue;
    const q = etincelle(i, n, age - 0.09);
    const px = x + p.dx * zz;
    const py = y + p.dy * zz;
    const r = 3.4 * zz * p.size;
    g.globalAlpha = p.alpha;
    // Traînée fine : de la position d'il y a un instant jusqu'à l'étincelle.
    if (q.alpha > 0) {
      g.strokeStyle = 'rgba(46,33,20,0.5)';
      g.lineWidth = r * 1.15 + 2;
      g.beginPath();
      g.moveTo(x + q.dx * zz, y + q.dy * zz);
      g.lineTo(px, py);
      g.stroke();
      g.strokeStyle = col;
      g.lineWidth = r * 1.15;
      g.stroke();
    }
    g.fillStyle = '#fffbe8';
    g.beginPath();
    g.arc(px, py, r * 0.75, 0, Math.PI * 2);
    g.fill();
  }
  // Éclair au moment où la fusée s'ouvre.
  const flash = age - 0.35;
  if (flash >= 0 && flash < 0.25) {
    g.globalAlpha = 1 - flash / 0.25;
    g.fillStyle = '#fffbe8';
    g.beginPath();
    g.arc(x, y - 70 * zz, (10 + flash * 90) * zz, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}
