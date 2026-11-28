import { softShadow } from './paint';
import { P3 } from './shapes';

/** Grande arche d'entrée de la réserve, au bord gauche de la carte. */
export function drawEntrance(g: CanvasRenderingContext2D, x: number, y: number, z: number, name: string): void {
  g.save();
  g.translate(x, y);
  g.scale(z, z);
  softShadow(g, 0, 6, 40, 12, 0.25);
  const [lx, ly] = P3(0, -0.75);
  const [rx, ry] = P3(0, 0.75);
  // Piliers en rondins.
  for (const [px, py] of [
    [lx, ly],
    [rx, ry],
  ] as const) {
    const gr = g.createLinearGradient(px - 5, 0, px + 5, 0);
    gr.addColorStop(0, '#9a7048');
    gr.addColorStop(1, '#5a3c22');
    g.fillStyle = gr;
    g.beginPath();
    g.roundRect(px - 4.5, py - 58, 9, 58, 3);
    g.fill();
    g.fillStyle = '#4f7a46';
    g.beginPath();
    g.ellipse(px, py - 58, 8, 4, 0, 0, 7);
    g.fill();
  }
  // Fronton en forme de coque d'arche.
  g.fillStyle = '#7a5434';
  g.beginPath();
  g.moveTo(lx - 10, ly - 52);
  g.quadraticCurveTo((lx + rx) / 2, (ly + ry) / 2 - 40, rx + 10, ry - 52);
  g.lineTo(rx + 8, ry - 66);
  g.quadraticCurveTo((lx + rx) / 2, (ly + ry) / 2 - 58, lx - 8, ly - 66);
  g.closePath();
  g.fill();
  g.strokeStyle = '#c99a5c';
  g.lineWidth = 1.2;
  g.stroke();
  // Nom de la réserve.
  g.save();
  const cx = (lx + rx) / 2;
  const cy = (ly + ry) / 2 - 56;
  g.translate(cx, cy);
  g.rotate(Math.atan2(ry - ly, rx - lx));
  g.fillStyle = '#fff1d0';
  g.font = '700 9px Fraunces, Georgia, serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(name.toUpperCase().slice(0, 18), 0, 0);
  g.restore();
  // Fanions.
  const cols = ['#e0583c', '#f2c94c', '#4f9a6a', '#3c8fd0'];
  for (let k = 0; k < 6; k++) {
    const t = (k + 0.5) / 6;
    const fx = lx + (rx - lx) * t;
    const fy = ly + (ry - ly) * t - 46 - Math.sin(t * Math.PI) * 6;
    g.fillStyle = cols[k % 4] as string;
    g.beginPath();
    g.moveTo(fx - 3, fy);
    g.lineTo(fx + 3, fy);
    g.lineTo(fx, fy + 6);
    g.closePath();
    g.fill();
  }
  g.restore();
}
