import { mix, shade } from './paint';

/** Boîte isométrique posée au sol, centrée en (0, 0). l = demi-largeur en x de carte, d en y, h hauteur. */
export function isoBox(g: CanvasRenderingContext2D, l: number, d: number, h: number, color: string, opts: { top?: string; outline?: boolean } = {}): void {
  const corners = [
    { x: (-l - -d) * 32, y: (-l + -d) * 16 }, // (−l, −d) → nord
    { x: (l - -d) * 32, y: (l + -d) * 16 }, // (+l, −d) → est
    { x: (l - d) * 32, y: (l + d) * 16 }, // (+l, +d) → sud
    { x: (-l - d) * 32, y: (-l + d) * 16 }, // (−l, +d) → ouest
  ] as const;
  const [n, e, s, o] = corners;
  // Face gauche (ouest → sud).
  g.fillStyle = shade(color, -0.12);
  g.beginPath();
  g.moveTo(o.x, o.y);
  g.lineTo(s.x, s.y);
  g.lineTo(s.x, s.y - h);
  g.lineTo(o.x, o.y - h);
  g.closePath();
  g.fill();
  // Face droite (sud → est).
  g.fillStyle = shade(color, -0.3);
  g.beginPath();
  g.moveTo(s.x, s.y);
  g.lineTo(e.x, e.y);
  g.lineTo(e.x, e.y - h);
  g.lineTo(s.x, s.y - h);
  g.closePath();
  g.fill();
  // Dessus.
  g.fillStyle = opts.top ?? shade(color, 0.12);
  g.beginPath();
  g.moveTo(n.x, n.y - h);
  g.lineTo(e.x, e.y - h);
  g.lineTo(s.x, s.y - h);
  g.lineTo(o.x, o.y - h);
  g.closePath();
  g.fill();
  if (opts.outline !== false) {
    g.strokeStyle = mix(color, '#2a1c10', 0.55);
    g.lineWidth = 0.8;
    g.beginPath();
    g.moveTo(o.x, o.y - h);
    g.lineTo(s.x, s.y - h);
    g.lineTo(e.x, e.y - h);
    g.moveTo(s.x, s.y - h);
    g.lineTo(s.x, s.y);
    g.stroke();
  }
}

/** Toit à deux pans au-dessus d'une boîte (faîtage selon x de carte). */
export function gableRoof(g: CanvasRenderingContext2D, l: number, d: number, base: number, rise: number, color: string): void {
  const P = (x: number, y: number, z: number): [number, number] => [(x - y) * 32, (x + y) * 16 - z];
  const o = 0.08;
  const [ax, ay] = P(-l - o, -d - o, base);
  const [bx, by] = P(l + o, -d - o, base);
  const [cx, cy] = P(l + o, d + o, base);
  const [dx, dy] = P(-l - o, d + o, base);
  const [r1x, r1y] = P(-l - o, 0, base + rise);
  const [r2x, r2y] = P(l + o, 0, base + rise);
  // Pan arrière (peu visible) puis pan avant.
  g.fillStyle = shade(color, 0.08);
  g.beginPath();
  g.moveTo(ax, ay);
  g.lineTo(bx, by);
  g.lineTo(r2x, r2y);
  g.lineTo(r1x, r1y);
  g.closePath();
  g.fill();
  g.fillStyle = shade(color, -0.18);
  g.beginPath();
  g.moveTo(r1x, r1y);
  g.lineTo(r2x, r2y);
  g.lineTo(cx, cy);
  g.lineTo(dx, dy);
  g.closePath();
  g.fill();
  // Pignon droit.
  g.fillStyle = shade(color, -0.35);
  g.beginPath();
  g.moveTo(bx, by);
  g.lineTo(cx, cy);
  g.lineTo(r2x, r2y);
  g.closePath();
  g.fill();
  g.strokeStyle = shade(color, -0.5);
  g.lineWidth = 0.8;
  g.beginPath();
  g.moveTo(r1x, r1y);
  g.lineTo(r2x, r2y);
  g.stroke();
  // Tuiles peintes.
  g.strokeStyle = 'rgba(255,240,210,0.18)';
  for (let k = 1; k < 4; k++) {
    const t = k / 4;
    g.beginPath();
    g.moveTo(r1x + (dx - r1x) * t, r1y + (dy - r1y) * t);
    g.lineTo(r2x + (cx - r2x) * t, r2y + (cy - r2y) * t);
    g.stroke();
  }
}

/** Projette un point 3D local (x, y en cases, z en px) à l'écran. */
export const P3 = (x: number, y: number, z = 0): [number, number] => [(x - y) * 32, (x + y) * 16 - z];
