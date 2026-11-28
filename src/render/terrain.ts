import { BIOMES, biomeAt, type BiomeId } from '../data/biomes';
import type { World } from '../core/world';
import { TH, TW } from './camera';
import { ctx2d, hash2, makeCanvas, mix, rgba } from './paint';

export const PAD = 24;
export const CLIFF = 56;

/** Coordonnées dans le canevas du terrain pour un point de carte. */
export function terrainPoint(h: number, tx: number, ty: number): { x: number; y: number } {
  return { x: PAD + (h * TW) / 2 + (tx - ty) * (TW / 2), y: PAD + (tx + ty) * (TH / 2) };
}

function diamond(g: CanvasRenderingContext2D, h: number, x: number, y: number, grow = 0): void {
  const n = terrainPoint(h, x, y);
  g.beginPath();
  g.moveTo(n.x, n.y - grow);
  g.lineTo(n.x + TW / 2 + grow, n.y + TH / 2);
  g.lineTo(n.x, n.y + TH + grow);
  g.lineTo(n.x - TW / 2 - grow, n.y + TH / 2);
  g.closePath();
}

const PATH_BASE = '#d8c093';
const PATH_EDGE = '#a98c5e';

/** Peint toute la carte (terrain, rives, allées, falaises du diorama) dans un canevas. */
export function paintTerrain(w: World, out?: HTMLCanvasElement): HTMLCanvasElement {
  const { w: W, h: H } = w.s;
  const cw = ((W + H) * TW) / 2 + PAD * 2;
  const ch = ((W + H) * TH) / 2 + PAD * 2 + CLIFF;
  const c = out && out.width === Math.ceil(cw) && out.height === Math.ceil(ch) ? out : makeCanvas(cw, ch);
  const g = ctx2d(c);
  g.clearRect(0, 0, c.width, c.height);
  const B = (x: number, y: number): BiomeId => biomeAt(w.s.biome[y * W + x] ?? 0);

  paintCliffs(g, w);

  // Clip au losange de la carte.
  g.save();
  const top = terrainPoint(H, 0, 0);
  const right = terrainPoint(H, W, 0);
  const bottom = terrainPoint(H, W, H);
  const left = terrainPoint(H, 0, H);
  g.beginPath();
  g.moveTo(top.x, top.y);
  g.lineTo(right.x, right.y);
  g.lineTo(bottom.x, bottom.y);
  g.lineTo(left.x, left.y);
  g.closePath();
  g.clip();

  // 1. Aplats.
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const b = BIOMES[B(x, y)];
      g.fillStyle = mix(b.base, hash2(x, y) > 0.5 ? b.light : b.shade, hash2(x, y, 3) * 0.35);
      diamond(g, H, x, y, 0.8);
      g.fill();
    }
  }
  // 2. Fondu doux entre terrains (taches de couleur qui débordent).
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const b = BIOMES[B(x, y)];
      const p = terrainPoint(H, x + 0.5, y + 0.5);
      const r = TW * (0.55 + hash2(x, y, 9) * 0.25);
      const grad = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
      grad.addColorStop(0, rgba(b.base, 0.55));
      grad.addColorStop(1, rgba(b.base, 0));
      g.fillStyle = grad;
      g.save();
      g.translate(p.x, p.y);
      g.scale(1, 0.5);
      g.translate(-p.x, -p.y);
      g.beginPath();
      g.arc(p.x, p.y, r, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
  }
  // 3. Détails peints.
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) details(g, H, x, y, B(x, y), W, B);
  // 4. Allées.
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (w.s.path[y * W + x]) paintPath(g, w, x, y);
  g.restore();

  // Liseré lumineux sur les bords hauts.
  g.strokeStyle = 'rgba(255,248,225,0.45)';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(left.x, left.y);
  g.lineTo(top.x, top.y);
  g.lineTo(right.x, right.y);
  g.stroke();
  return c;
}

function details(g: CanvasRenderingContext2D, H: number, x: number, y: number, b: BiomeId, W: number, B: (x: number, y: number) => BiomeId): void {
  const def = BIOMES[b];
  const p = terrainPoint(H, x + 0.5, y + 0.5);
  const r = (k: number): number => hash2(x, y, k);
  const at = (k: number): [number, number] => {
    const u = r(k) - 0.5;
    const v = r(k + 50) - 0.5;
    return [p.x + (u - v) * TW * 0.8, p.y + (u + v) * TH * 0.8];
  };
  g.lineCap = 'round';
  switch (b) {
    case 'prairie':
    case 'savane':
    case 'foret':
    case 'jungle': {
      const n = b === 'savane' ? 7 : 5;
      for (let k = 0; k < n; k++) {
        const [sx, sy] = at(k);
        g.strokeStyle = r(k + 7) > 0.5 ? rgba(def.light, 0.8) : rgba(def.shade, 0.75);
        g.lineWidth = b === 'savane' ? 1.2 : 1.6;
        const hgt = b === 'savane' ? 5 : 3.5;
        g.beginPath();
        g.moveTo(sx - 2, sy);
        g.quadraticCurveTo(sx - 1, sy - hgt * 0.6, sx - 2.5, sy - hgt);
        g.moveTo(sx, sy);
        g.lineTo(sx + 0.5, sy - hgt * 1.1);
        g.moveTo(sx + 2, sy);
        g.quadraticCurveTo(sx + 1, sy - hgt * 0.6, sx + 3, sy - hgt * 0.9);
        g.stroke();
      }
      if (b === 'prairie' && r(30) > 0.8) {
        const [fx, fy] = at(31);
        g.fillStyle = r(32) > 0.5 ? '#f4e6a0' : '#f2b8c6';
        for (let k = 0; k < 3; k++) {
          g.beginPath();
          g.arc(fx + k * 3 - 3, fy - (k % 2) * 2, 1.4, 0, 7);
          g.fill();
        }
      }
      if ((b === 'foret' || b === 'jungle') && r(40) > 0.5) {
        const [mx, my] = at(41);
        g.fillStyle = rgba(def.shade, 0.5);
        g.beginPath();
        g.ellipse(mx, my, 7, 3, 0, 0, 7);
        g.fill();
      }
      break;
    }
    case 'marais': {
      if (r(1) > 0.45) {
        const [mx, my] = at(2);
        g.fillStyle = rgba('#5d93a6', 0.55);
        g.beginPath();
        g.ellipse(mx, my, 6 + r(3) * 6, 2.5 + r(4) * 2, 0, 0, 7);
        g.fill();
        g.strokeStyle = 'rgba(220,240,240,0.45)';
        g.lineWidth = 1;
        g.beginPath();
        g.ellipse(mx - 1, my - 0.5, 3, 1, 0, Math.PI, Math.PI * 2);
        g.stroke();
      }
      for (let k = 0; k < 3; k++) {
        const [sx, sy] = at(10 + k);
        g.strokeStyle = rgba('#4f7a46', 0.8);
        g.lineWidth = 1.3;
        g.beginPath();
        g.moveTo(sx, sy);
        g.lineTo(sx - 1, sy - 6);
        g.moveTo(sx + 2, sy);
        g.lineTo(sx + 3, sy - 5);
        g.stroke();
      }
      break;
    }
    case 'eau': {
      for (let k = 0; k < 2; k++) {
        const [sx, sy] = at(k);
        g.strokeStyle = 'rgba(225,245,250,0.35)';
        g.lineWidth = 1.2;
        g.beginPath();
        g.moveTo(sx - 5, sy);
        g.quadraticCurveTo(sx, sy - 2, sx + 5, sy);
        g.stroke();
      }
      shore(g, H, x, y, W, B);
      break;
    }
    case 'sable': {
      g.strokeStyle = rgba(def.shade, 0.6);
      g.lineWidth = 1;
      for (let k = 0; k < 3; k++) {
        const [sx, sy] = at(k);
        g.beginPath();
        g.moveTo(sx - 6, sy);
        g.quadraticCurveTo(sx, sy - 2.5, sx + 6, sy);
        g.stroke();
      }
      break;
    }
    case 'roche': {
      g.strokeStyle = rgba(def.shade, 0.8);
      g.lineWidth = 1;
      const [sx, sy] = at(1);
      g.beginPath();
      g.moveTo(sx - 6, sy - 1);
      g.lineTo(sx - 1, sy + 1);
      g.lineTo(sx + 2, sy - 1);
      g.lineTo(sx + 7, sy + 1);
      g.stroke();
      for (let k = 0; k < 3; k++) {
        const [px, py] = at(5 + k);
        g.fillStyle = r(k + 9) > 0.5 ? def.light : def.shade;
        g.beginPath();
        g.ellipse(px, py, 2, 1.2, 0, 0, 7);
        g.fill();
      }
      break;
    }
    case 'neige': {
      const [sx, sy] = at(1);
      g.fillStyle = 'rgba(150,180,200,0.22)';
      g.beginPath();
      g.ellipse(sx, sy, 9, 3.5, 0, 0, 7);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.8)';
      g.beginPath();
      g.ellipse(sx - 1, sy - 1, 6, 2, 0, 0, 7);
      g.fill();
      break;
    }
    case 'glace': {
      g.strokeStyle = 'rgba(255,255,255,0.75)';
      g.lineWidth = 1;
      const [sx, sy] = at(1);
      g.beginPath();
      g.moveTo(sx - 8, sy);
      g.lineTo(sx - 2, sy - 2);
      g.lineTo(sx + 1, sy + 2);
      g.lineTo(sx + 8, sy - 1);
      g.stroke();
      shore(g, H, x, y, W, B);
      break;
    }
  }
}

/** Écume le long des rives. */
function shore(g: CanvasRenderingContext2D, H: number, x: number, y: number, W: number, B: (x: number, y: number) => BiomeId): void {
  const wet = (b: BiomeId): boolean => b === 'eau' || b === 'glace';
  const edges: [number, number, number, number, number, number][] = [
    [0, -1, 0, 0, 1, 0],
    [1, 0, 1, 0, 1, 1],
    [0, 1, 1, 1, 0, 1],
    [-1, 0, 0, 1, 0, 0],
  ];
  g.strokeStyle = 'rgba(240,250,245,0.7)';
  g.lineWidth = 2;
  for (const [dx, dy, ax, ay, bx, by] of edges) {
    const nx = x + dx;
    const ny = y + dy;
    if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
    if (wet(B(nx, ny))) continue;
    const a = terrainPoint(H, x + ax, y + ay);
    const b2 = terrainPoint(H, x + bx, y + by);
    g.beginPath();
    g.moveTo(a.x + (b2.x - a.x) * 0.1, a.y + (b2.y - a.y) * 0.1);
    g.lineTo(a.x + (b2.x - a.x) * 0.9, a.y + (b2.y - a.y) * 0.9);
    g.stroke();
  }
}

function paintPath(g: CanvasRenderingContext2D, w: World, x: number, y: number): void {
  const H = w.s.h;
  diamond(g, H, x, y, 0.5);
  g.fillStyle = mix(PATH_BASE, '#e8d5ad', hash2(x, y, 4) * 0.5);
  g.fill();
  // Bordures là où l'allée s'arrête.
  const edges: [number, number, number, number, number, number][] = [
    [0, -1, 0, 0, 1, 0],
    [1, 0, 1, 0, 1, 1],
    [0, 1, 1, 1, 0, 1],
    [-1, 0, 0, 1, 0, 0],
  ];
  for (const [dx, dy, ax, ay, bx, by] of edges) {
    if (w.isPath(x + dx, y + dy)) continue;
    const a = terrainPoint(H, x + ax, y + ay);
    const b = terrainPoint(H, x + bx, y + by);
    g.strokeStyle = rgba(PATH_EDGE, 0.85);
    g.lineWidth = 2.2;
    g.beginPath();
    g.moveTo(a.x, a.y);
    g.lineTo(b.x, b.y);
    g.stroke();
    g.strokeStyle = 'rgba(110,140,70,0.35)';
    g.lineWidth = 3;
    g.beginPath();
    const ox = (a.x + b.x) / 2 - terrainPoint(H, x + 0.5, y + 0.5).x;
    const oy = (a.y + b.y) / 2 - terrainPoint(H, x + 0.5, y + 0.5).y;
    g.moveTo(a.x + ox * 0.08, a.y + oy * 0.08);
    g.lineTo(b.x + ox * 0.08, b.y + oy * 0.08);
    g.stroke();
  }
  // Gravillons.
  const c = terrainPoint(H, x + 0.5, y + 0.5);
  for (let k = 0; k < 5; k++) {
    const u = hash2(x, y, k + 20) - 0.5;
    const v = hash2(x, y, k + 40) - 0.5;
    g.fillStyle = k % 2 ? 'rgba(150,120,80,0.5)' : 'rgba(255,245,220,0.6)';
    g.beginPath();
    g.arc(c.x + (u - v) * TW * 0.7, c.y + (u + v) * TH * 0.7, 1.1, 0, 7);
    g.fill();
  }
}

/** Les flancs de terre du diorama (sous les bords avant de la carte). */
function paintCliffs(g: CanvasRenderingContext2D, w: World): void {
  const { w: W, h: H } = w.s;
  const layers = ['#7a5a3c', '#8d6a46', '#6b4c32', '#5a3f2a'];
  const side = (ax: number, ay: number, bx: number, by: number, b: BiomeId, dark: number): void => {
    const a = terrainPoint(H, ax, ay);
    const c = terrainPoint(H, bx, by);
    let y0 = 0;
    layers.forEach((col, i) => {
      const hgt = i === 0 ? 10 : CLIFF / layers.length + (i === 1 ? 2 : 0);
      g.fillStyle = mix(i === 0 ? mix(BIOMES[b].shade, col, 0.4) : col, '#1a120c', dark);
      g.beginPath();
      g.moveTo(a.x, a.y + y0);
      g.lineTo(c.x, c.y + y0);
      g.lineTo(c.x, c.y + y0 + hgt + 0.5);
      g.lineTo(a.x, a.y + y0 + hgt + 0.5);
      g.closePath();
      g.fill();
      y0 += hgt;
    });
    // Pierres et racines.
    for (let k = 0; k < 3; k++) {
      const t = hash2(ax * 7 + bx, ay * 5 + by, k);
      const px = a.x + (c.x - a.x) * t;
      const py = a.y + (c.y - a.y) * t + 16 + hash2(ax, ay, k + 9) * (CLIFF - 24);
      g.fillStyle = 'rgba(40,26,16,0.35)';
      g.beginPath();
      g.ellipse(px, py, 3 + t * 3, 2, 0, 0, 7);
      g.fill();
    }
  };
  for (let x = 0; x < W; x++) side(x, H, x + 1, H, biomeAt(w.s.biome[(H - 1) * W + x] ?? 0), 0.12);
  for (let y = 0; y < H; y++) side(W, y, W, y + 1, biomeAt(w.s.biome[y * W + W - 1] ?? 0), 0.32);
  // Ombre portée du diorama.
  const bottom = terrainPoint(H, W, H);
  const grad = g.createRadialGradient(bottom.x, bottom.y + CLIFF, 10, bottom.x, bottom.y + CLIFF, ((W + H) * TW) / 3);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
}
