import { shade } from './paint';

/** Segment de clôture entre deux points écran (a → b), à la hauteur donnée. */
export function drawFence(g: CanvasRenderingContext2D, ax: number, ay: number, bx: number, by: number, level: 1 | 2 | 3, z: number, gate = false): void {
  const h = (level === 3 ? 9 : level === 2 ? 13 : 10) * z;
  if (gate) {
    // Porte : deux poteaux hauts et un panneau.
    g.fillStyle = '#6b4a2e';
    for (const [x, y] of [
      [ax, ay],
      [bx, by],
    ] as const) g.fillRect(x - 1.4 * z, y - h * 1.6, 2.8 * z, h * 1.6);
    g.strokeStyle = '#8a6240';
    g.lineWidth = 2.2 * z;
    g.beginPath();
    g.moveTo(ax, ay - h * 1.5);
    g.lineTo(bx, by - h * 1.5);
    g.stroke();
    return;
  }
  if (level === 3) {
    // Muret de pierres sèches.
    g.fillStyle = '#a89c88';
    g.beginPath();
    g.moveTo(ax, ay);
    g.lineTo(bx, by);
    g.lineTo(bx, by - h);
    g.lineTo(ax, ay - h);
    g.closePath();
    g.fill();
    g.fillStyle = '#c8bca8';
    g.beginPath();
    g.moveTo(ax, ay - h);
    g.lineTo(bx, by - h);
    g.lineTo(bx, by - h - 2 * z);
    g.lineTo(ax, ay - h - 2 * z);
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(90,76,60,0.6)';
    g.lineWidth = 0.7 * z;
    for (let k = 1; k < 3; k++) {
      const t = k / 3;
      g.beginPath();
      g.moveTo(ax, ay - h * t);
      g.lineTo(bx, by - h * t);
      g.stroke();
    }
    for (let k = 1; k < 4; k++) {
      const t = k / 4;
      const x = ax + (bx - ax) * t;
      const y = ay + (by - ay) * t;
      g.beginPath();
      g.moveTo(x, y - (k % 2 ? 0 : h / 3));
      g.lineTo(x, y - h / 3 - (k % 2 ? 0 : h / 3));
      g.stroke();
    }
    return;
  }
  const post = level === 2 ? '#6a6e70' : '#6b4a2e';
  if (level === 2) {
    g.fillStyle = 'rgba(160,170,170,0.28)';
    g.beginPath();
    g.moveTo(ax, ay);
    g.lineTo(bx, by);
    g.lineTo(bx, by - h);
    g.lineTo(ax, ay - h);
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(200,205,205,0.45)';
    g.lineWidth = 0.5 * z;
    for (let k = 1; k < 6; k++) {
      const t = k / 6;
      g.beginPath();
      g.moveTo(ax + (bx - ax) * t, ay + (by - ay) * t);
      g.lineTo(ax + (bx - ax) * (t - 0.08), ay + (by - ay) * (t - 0.08) - h);
      g.stroke();
    }
  }
  g.strokeStyle = level === 2 ? '#8a9092' : '#9a7048';
  g.lineWidth = 1.6 * z;
  for (const t of level === 2 ? [0.95] : [0.45, 0.85]) {
    g.beginPath();
    g.moveTo(ax, ay - h * t);
    g.lineTo(bx, by - h * t);
    g.stroke();
  }
  g.fillStyle = post;
  g.fillRect(ax - 1.1 * z, ay - h, 2.2 * z, h);
  g.fillStyle = shade(post, 0.25);
  g.fillRect(ax - 1.1 * z, ay - h, 1 * z, h);
}
