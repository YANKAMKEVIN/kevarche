/** Petits outils de peinture procédurale (couleurs, coups de pinceau). */
export function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function mix(a: string, b: string, t: number): string {
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  const r = Math.round(r1 + (r2 - r1) * t);
  const g = Math.round(g1 + (g2 - g1) * t);
  const bl = Math.round(b1 + (b2 - b1) * t);
  return `#${((1 << 24) | (r << 16) | (g << 8) | bl).toString(16).slice(1)}`;
}

export function rgba(hex: string, a: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}

export const shade = (hex: string, t: number): string => (t < 0 ? mix(hex, '#1a1410', -t) : mix(hex, '#fff8e8', t));

/** Générateur déterministe très léger pour la décoration. */
export function hash2(x: number, y: number, s = 0): number {
  let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}

export function ctx2d(c: HTMLCanvasElement): CanvasRenderingContext2D {
  const x = c.getContext('2d');
  if (!x) throw new Error('Canvas 2D indisponible');
  return x;
}

/** Ellipse d'ombre portée douce. */
export function softShadow(g: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, alpha = 0.28): void {
  const grad = g.createRadialGradient(x, y, 0, x, y, rx);
  grad.addColorStop(0, `rgba(40,28,16,${alpha})`);
  grad.addColorStop(1, 'rgba(40,28,16,0)');
  g.save();
  g.translate(x, y);
  g.scale(1, ry / rx);
  g.translate(-x, -y);
  g.fillStyle = grad;
  g.beginPath();
  g.arc(x, y, rx, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

/** Remplissage dégradé vertical, façon gouache (lumière en haut). */
export function vgrad(g: CanvasRenderingContext2D, y0: number, y1: number, top: string, bottom: string): CanvasGradient {
  const gr = g.createLinearGradient(0, y0, 0, y1);
  gr.addColorStop(0, top);
  gr.addColorStop(1, bottom);
  return gr;
}
