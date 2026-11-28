import type { BiomeId } from '../data/biomes';
import { hash2, mix, shade, softShadow } from './paint';

export type FloraKind = 'arbre' | 'sapin' | 'sapin_neige' | 'palmier' | 'acacia' | 'tropical' | 'saule' | 'roseau' | 'buisson' | 'rocher' | 'rocher_neige';

/** Végétation affichée selon le code de flore et le terrain. */
export function floraKind(code: number, b: BiomeId): FloraKind | null {
  if (code === 3) return b === 'neige' || b === 'glace' ? 'rocher_neige' : 'rocher';
  if (code === 2) return b === 'marais' || b === 'eau' ? 'roseau' : 'buisson';
  if (code !== 1) return null;
  switch (b) {
    case 'savane':
      return 'acacia';
    case 'foret':
    case 'roche':
      return 'sapin';
    case 'neige':
    case 'glace':
      return 'sapin_neige';
    case 'jungle':
      return 'tropical';
    case 'sable':
      return 'palmier';
    case 'marais':
    case 'eau':
      return 'saule';
    default:
      return 'arbre';
  }
}

function blob(g: CanvasRenderingContext2D, x: number, y: number, r: number, col: string): void {
  const gr = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  gr.addColorStop(0, shade(col, 0.25));
  gr.addColorStop(0.7, col);
  gr.addColorStop(1, shade(col, -0.25));
  g.fillStyle = gr;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
}

function trunk(g: CanvasRenderingContext2D, h: number, w = 3, col = '#6b4a2e'): void {
  g.fillStyle = col;
  g.beginPath();
  g.moveTo(-w, 0);
  g.lineTo(-w * 0.6, -h);
  g.lineTo(w * 0.6, -h);
  g.lineTo(w, 0);
  g.closePath();
  g.fill();
  g.fillStyle = 'rgba(0,0,0,0.18)';
  g.fillRect(0, -h, w * 0.6, h);
}

/** Dessine une plante ou un rocher, origine au sol. v ∈ [0, 1) fait varier la forme. */
export function drawFlora(g: CanvasRenderingContext2D, kind: FloraKind, v: number): void {
  const s = 0.85 + v * 0.35;
  g.save();
  g.scale(s, s);
  switch (kind) {
    case 'arbre': {
      softShadow(g, 6, 2, 20, 8);
      trunk(g, 22);
      const base = mix('#5f9a45', '#7fae4c', v);
      blob(g, -9, -26, 11, shade(base, -0.1));
      blob(g, 9, -27, 11, shade(base, -0.05));
      blob(g, 0, -36, 13, base);
      blob(g, -3, -31, 9, shade(base, 0.08));
      if (v > 0.7) {
        g.fillStyle = '#e46a4a';
        for (let k = 0; k < 4; k++) {
          g.beginPath();
          g.arc(-8 + k * 5, -30 + (k % 2) * 6, 1.6, 0, 7);
          g.fill();
        }
      }
      break;
    }
    case 'sapin':
    case 'sapin_neige': {
      softShadow(g, 5, 2, 14, 6);
      trunk(g, 8, 2.4);
      const col = mix('#2f6a45', '#3f7a4a', v);
      for (let k = 0; k < 4; k++) {
        const y = -8 - k * 11;
        const wd = 15 - k * 3;
        g.fillStyle = shade(col, k * 0.05);
        g.beginPath();
        g.moveTo(-wd, y);
        g.lineTo(0, y - 18);
        g.lineTo(wd, y);
        g.quadraticCurveTo(0, y + 3, -wd, y);
        g.fill();
        g.fillStyle = 'rgba(0,0,0,0.15)';
        g.beginPath();
        g.moveTo(0, y - 18);
        g.lineTo(wd, y);
        g.quadraticCurveTo(wd * 0.5, y + 2, 0, y + 2);
        g.fill();
        if (kind === 'sapin_neige') {
          g.fillStyle = '#f6fbfc';
          g.beginPath();
          g.moveTo(-wd * 0.7, y - 4);
          g.lineTo(0, y - 18);
          g.lineTo(wd * 0.5, y - 6);
          g.quadraticCurveTo(0, y - 9, -wd * 0.7, y - 4);
          g.fill();
        }
      }
      break;
    }
    case 'palmier':
    case 'tropical': {
      softShadow(g, 6, 2, 16, 6);
      g.strokeStyle = '#7d5a38';
      g.lineWidth = 3.5;
      g.lineCap = 'round';
      const lean = (v - 0.5) * 12;
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(lean * 0.3, -20, lean, -40);
      g.stroke();
      const leaf = kind === 'tropical' ? '#2f8a50' : '#4c9a48';
      for (let k = 0; k < 7; k++) {
        const a = (k / 7) * Math.PI * 2 + v;
        g.strokeStyle = shade(leaf, (k % 3) * 0.08 - 0.08);
        g.lineWidth = kind === 'tropical' ? 6 : 4;
        g.beginPath();
        g.moveTo(lean, -40);
        g.quadraticCurveTo(lean + Math.cos(a) * 14, -46 + Math.sin(a) * 5, lean + Math.cos(a) * 22, -36 + Math.sin(a) * 8 + 6);
        g.stroke();
      }
      if (kind === 'tropical') {
        blob(g, lean - 6, -22, 9, '#2c7a48');
        blob(g, lean + 7, -18, 8, '#36905a');
      }
      break;
    }
    case 'acacia': {
      softShadow(g, 6, 2, 24, 7);
      g.strokeStyle = '#6f4d30';
      g.lineWidth = 3;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(-2, -18);
      g.lineTo(-10, -28);
      g.moveTo(-2, -18);
      g.lineTo(8, -30);
      g.stroke();
      const c = mix('#7a9a3e', '#8fa848', v);
      g.fillStyle = shade(c, -0.15);
      g.beginPath();
      g.ellipse(0, -30, 24, 6, 0, 0, 7);
      g.fill();
      g.fillStyle = c;
      g.beginPath();
      g.ellipse(-2, -33, 21, 5, 0, 0, 7);
      g.fill();
      g.fillStyle = shade(c, 0.2);
      g.beginPath();
      g.ellipse(-6, -35, 10, 2.5, 0, 0, 7);
      g.fill();
      break;
    }
    case 'saule': {
      softShadow(g, 6, 2, 18, 7);
      trunk(g, 20, 3, '#5d4630');
      const c = '#7aa85a';
      blob(g, 0, -30, 14, c);
      g.strokeStyle = shade(c, -0.1);
      g.lineWidth = 2;
      for (let k = -3; k <= 3; k++) {
        g.beginPath();
        g.moveTo(k * 4, -30);
        g.quadraticCurveTo(k * 5, -18, k * 6, -10);
        g.stroke();
      }
      break;
    }
    case 'roseau': {
      g.lineCap = 'round';
      for (let k = 0; k < 7; k++) {
        const x = -8 + k * 2.6 + hash2(k, 1, Math.floor(v * 99)) * 2;
        g.strokeStyle = k % 2 ? '#6f8f4a' : '#86a356';
        g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(x, 2);
        g.quadraticCurveTo(x + 1, -8, x + (k - 3) * 0.8, -16 - (k % 3) * 3);
        g.stroke();
        if (k % 2 === 0) {
          g.fillStyle = '#7a5a3a';
          g.beginPath();
          g.ellipse(x + (k - 3) * 0.8, -16 - (k % 3) * 3, 1.5, 3.5, 0, 0, 7);
          g.fill();
        }
      }
      break;
    }
    case 'buisson': {
      softShadow(g, 4, 2, 12, 5);
      const c = mix('#5e8f42', '#6f9a48', v);
      blob(g, -5, -6, 7, shade(c, -0.08));
      blob(g, 5, -6, 7, c);
      blob(g, 0, -10, 7, shade(c, 0.08));
      break;
    }
    case 'rocher':
    case 'rocher_neige': {
      softShadow(g, 3, 2, 14, 5);
      g.fillStyle = '#9b9183';
      g.beginPath();
      g.moveTo(-12, 0);
      g.lineTo(-9, -9);
      g.lineTo(-2, -14);
      g.lineTo(7, -11);
      g.lineTo(12, -2);
      g.lineTo(8, 3);
      g.lineTo(-6, 3);
      g.closePath();
      g.fill();
      g.fillStyle = '#7d7366';
      g.beginPath();
      g.moveTo(-2, -14);
      g.lineTo(7, -11);
      g.lineTo(12, -2);
      g.lineTo(8, 3);
      g.lineTo(1, -4);
      g.closePath();
      g.fill();
      g.fillStyle = kind === 'rocher_neige' ? '#f4f9fb' : '#bdb3a3';
      g.beginPath();
      g.moveTo(-9, -9);
      g.lineTo(-2, -14);
      g.lineTo(4, -12);
      g.lineTo(-4, -8);
      g.closePath();
      g.fill();
      break;
    }
  }
  g.restore();
}
