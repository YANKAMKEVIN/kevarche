/** Dessin des bulles d'humeur et des gerbes (les calculs sont dans emotes.ts). */
import { burstParticle, type BurstKind } from './emotes';

export type BubbleKind = 'coeur' | 'alerte' | 'ravi' | 'decu';

function heart(g: CanvasRenderingContext2D, x: number, y: number, r: number, col: string): void {
  g.fillStyle = col;
  g.beginPath();
  g.moveTo(x, y + r * 0.9);
  g.bezierCurveTo(x - r * 1.3, y, x - r * 0.9, y - r * 1.1, x, y - r * 0.35);
  g.bezierCurveTo(x + r * 0.9, y - r * 1.1, x + r * 1.3, y, x, y + r * 0.9);
  g.fill();
}

function star(g: CanvasRenderingContext2D, x: number, y: number, r: number, col: string): void {
  g.fillStyle = col;
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 - Math.PI / 2;
    const rr = i % 2 ? r * 0.38 : r;
    g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  g.closePath();
  g.fill();
}

function leaf(g: CanvasRenderingContext2D, x: number, y: number, r: number, col: string, rot: number): void {
  g.fillStyle = col;
  g.beginPath();
  g.ellipse(x, y, r, r * 0.45, rot, 0, Math.PI * 2);
  g.fill();
}

/**
 * Bulle de bande dessinée au-dessus d'une tête : fond crème, contour brun, petite queue vers le bas,
 * et un symbole (jamais la couleur seule : cœur, « ! », étoile ou « … »).
 */
export function drawBubble(g: CanvasRenderingContext2D, x: number, y: number, z: number, scale: number, kind: BubbleKind): void {
  if (scale <= 0) return;
  const r = 8.5 * Math.max(0.75, z) * scale;
  const cy = y - r;
  g.save();
  g.fillStyle = '#fff8ea';
  g.strokeStyle = 'rgba(70,48,28,0.75)';
  g.lineWidth = Math.max(1, 1.4 * scale);
  g.beginPath();
  g.arc(x, cy, r, Math.PI * 0.62, Math.PI * 0.38 + Math.PI * 2);
  g.lineTo(x, y + r * 0.35);
  g.closePath();
  g.fill();
  g.stroke();
  if (kind === 'coeur') heart(g, x, cy + r * 0.05, r * 0.55, '#e2506a');
  else if (kind === 'ravi') star(g, x, cy, r * 0.62, '#f0a81c');
  else {
    g.fillStyle = kind === 'alerte' ? '#d0582a' : '#7a6a58';
    g.font = `900 ${Math.round(r * (kind === 'alerte' ? 1.45 : 1.1))}px Nunito, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(kind === 'alerte' ? '!' : '…', x, cy + r * (kind === 'alerte' ? 0.06 : -0.12));
  }
  g.restore();
}

const BURST_COL: Record<BurstKind, string[]> = {
  coeurs: ['#ff8aa6', '#e2506a', '#ffc2d1'],
  etoiles: ['#ffd35a', '#fff1a8', '#f0a81c'],
  feuilles: ['#8fd16a', '#5fb04a', '#c7ea8c'],
};

/** Gerbe de particules (naissance, arrivée, libération), âge en secondes. */
export function drawBurst(g: CanvasRenderingContext2D, x: number, y: number, z: number, kind: BurstKind, age: number): void {
  const n = 9;
  const cols = BURST_COL[kind];
  const zz = Math.max(0.7, z);
  for (let i = 0; i < n; i++) {
    const p = burstParticle(i, n, age);
    if (p.alpha <= 0) continue;
    g.globalAlpha = p.alpha;
    const px = x + p.dx * zz;
    const py = y - 18 * zz + p.dy * zz;
    const r = 4.5 * zz * p.size;
    const col = cols[i % cols.length] as string;
    if (kind === 'coeurs') heart(g, px, py, r, col);
    else if (kind === 'etoiles') star(g, px, py, r * 1.1, col);
    else leaf(g, px, py, r, col, i + age * 4);
  }
  g.globalAlpha = 1;
}
