import { drawFlora } from './flora';
import { shade, softShadow } from './paint';
import { gableRoof, isoBox, P3 } from './shapes';

function awning(g: CanvasRenderingContext2D, a: string, b: string, base: number): void {
  // Store rayé au-dessus d'un comptoir.
  for (let k = 0; k < 6; k++) {
    const t0 = -0.38 + k * 0.13;
    const [x1, y1] = P3(t0, 0.42, base);
    const [x2, y2] = P3(t0 + 0.13, 0.42, base);
    const [x3, y3] = P3(t0 + 0.13, 0.62, base - 6);
    const [x4, y4] = P3(t0, 0.62, base - 6);
    g.fillStyle = k % 2 ? a : b;
    g.beginPath();
    g.moveTo(x1, y1);
    g.lineTo(x2, y2);
    g.lineTo(x3, y3);
    g.lineTo(x4, y4);
    g.closePath();
    g.fill();
  }
}

function sign(g: CanvasRenderingContext2D, x: number, y: number, col: string, glyph: string): void {
  g.fillStyle = '#5a3e26';
  g.fillRect(x - 0.8, y, 1.6, 10);
  g.fillStyle = col;
  g.beginPath();
  g.roundRect(x - 7, y - 9, 14, 10, 2);
  g.fill();
  g.fillStyle = '#fff8e8';
  g.font = 'bold 7px Nunito, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(glyph, x, y - 4);
}

function person(g: CanvasRenderingContext2D, x: number, y: number, shirt: string): void {
  g.fillStyle = '#3a2c22';
  g.fillRect(x - 1.6, y - 5, 1.4, 5);
  g.fillRect(x + 0.4, y - 5, 1.4, 5);
  g.fillStyle = shirt;
  g.beginPath();
  g.roundRect(x - 2.6, y - 11, 5.2, 7, 2);
  g.fill();
  g.fillStyle = '#e0b48c';
  g.beginPath();
  g.arc(x, y - 13, 2.2, 0, 7);
  g.fill();
}

/** Dessine un aménagement, origine au sol au centre de la case. */
export function drawItem(g: CanvasRenderingContext2D, type: string, t = 0): void {
  switch (type) {
    case 'mangeoire': {
      softShadow(g, 0, 2, 14, 5);
      isoBox(g, 0.28, 0.14, 7, '#8a6240');
      g.fillStyle = '#c9a84e';
      const [x, y] = P3(0, 0, 8);
      g.beginPath();
      g.ellipse(x, y, 14, 4, 0, 0, 7);
      g.fill();
      g.fillStyle = '#e0c46a';
      for (let k = 0; k < 6; k++) g.fillRect(x - 10 + k * 3.5, y - 3 - (k % 2), 1.2, 3);
      break;
    }
    case 'abreuvoir': {
      softShadow(g, 0, 2, 13, 5);
      isoBox(g, 0.24, 0.18, 6, '#8d8478');
      const [x, y] = P3(0, 0, 6.5);
      g.fillStyle = '#5fb0c8';
      g.beginPath();
      g.ellipse(x, y, 11, 4.5, 0, 0, 7);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.5)';
      g.beginPath();
      g.ellipse(x - 3, y - 1, 4, 1.2, 0, 0, 7);
      g.fill();
      break;
    }
    case 'abri': {
      softShadow(g, 4, 3, 26, 9);
      isoBox(g, 0.36, 0.3, 16, '#a07850');
      const [dx, dy] = P3(-0.05, 0.3, 0);
      g.fillStyle = '#3a2618';
      g.beginPath();
      g.moveTo(dx - 5, dy - 2);
      g.lineTo(dx + 5, dy + 2);
      g.lineTo(dx + 5, dy - 10);
      g.quadraticCurveTo(dx, dy - 16, dx - 5, dy - 13);
      g.closePath();
      g.fill();
      gableRoof(g, 0.4, 0.34, 16, 13, '#7a8a4a');
      break;
    }
    case 'bassin': {
      const pts = [P3(-0.46, -0.3), P3(0.3, -0.46), P3(0.46, 0.3), P3(-0.3, 0.46)];
      g.fillStyle = '#8d8478';
      g.beginPath();
      pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.closePath();
      g.fill();
      g.fillStyle = '#4a9dbb';
      g.beginPath();
      g.ellipse(0, 1, 22, 10, 0, 0, 7);
      g.fill();
      g.strokeStyle = `rgba(255,255,255,${0.35 + Math.sin(t * 2) * 0.15})`;
      g.lineWidth = 1.2;
      g.beginPath();
      g.ellipse(-4, -1, 9, 3, 0, Math.PI * 1.1, Math.PI * 1.9);
      g.stroke();
      break;
    }
    case 'rocher':
      drawFlora(g, 'rocher', 0.6);
      g.translate(8, 4);
      drawFlora(g, 'rocher', 0.1);
      break;
    case 'tronc': {
      softShadow(g, 0, 2, 16, 5);
      const [x1, y1] = P3(-0.35, 0.1, 4);
      const [x2, y2] = P3(0.35, -0.1, 4);
      g.strokeStyle = '#6b4a2e';
      g.lineWidth = 8;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(x1, y1);
      g.lineTo(x2, y2);
      g.stroke();
      g.strokeStyle = '#8a6440';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(x1, y1 - 2);
      g.lineTo(x2, y2 - 2);
      g.stroke();
      g.fillStyle = '#d6b483';
      g.beginPath();
      g.ellipse(x2 + 2, y2, 3, 4, 0, 0, 7);
      g.fill();
      break;
    }
    case 'arbre':
      drawFlora(g, 'arbre', 0.4);
      break;
    case 'arbre_deco':
      drawFlora(g, 'arbre', 0.85);
      break;
    case 'buisson':
      drawFlora(g, 'buisson', 0.3);
      break;
    case 'plateforme': {
      softShadow(g, 0, 2, 18, 6);
      g.strokeStyle = '#6b4a2e';
      g.lineWidth = 2.5;
      for (const [x, y] of [P3(-0.25, -0.25), P3(0.25, -0.25), P3(0.25, 0.25), P3(-0.25, 0.25)]) {
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x, y - 22);
        g.stroke();
      }
      g.save();
      g.translate(0, -22);
      isoBox(g, 0.3, 0.3, 3, '#a07850');
      g.restore();
      g.strokeStyle = '#c9a070';
      g.lineWidth = 1.5;
      const [lx, ly] = P3(0.3, 0.3);
      g.beginPath();
      g.moveTo(lx + 6, ly + 2);
      g.lineTo(lx - 2, ly - 22);
      g.stroke();
      break;
    }
    case 'jouet': {
      softShadow(g, 0, 2, 14, 5);
      g.strokeStyle = '#6b4a2e';
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(-10, 0);
      g.lineTo(-8, -24);
      g.lineTo(9, -24);
      g.lineTo(10, 0);
      g.stroke();
      g.strokeStyle = '#d8c090';
      g.lineWidth = 1.2;
      const sw = Math.sin(t * 2.5) * 3;
      g.beginPath();
      g.moveTo(0, -24);
      g.lineTo(sw, -10);
      g.stroke();
      g.fillStyle = '#e0583c';
      g.beginPath();
      g.arc(sw, -8, 4, 0, 7);
      g.fill();
      g.fillStyle = '#3c8fd0';
      g.beginPath();
      g.arc(-12, -2, 4, 0, 7);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.6)';
      g.beginPath();
      g.arc(-13, -3.5, 1.4, 0, 7);
      g.fill();
      break;
    }
    case 'glace': {
      softShadow(g, 0, 2, 14, 5);
      g.globalAlpha = 0.92;
      isoBox(g, 0.22, 0.2, 14, '#bfe6f2', { top: '#eefaff' });
      g.save();
      g.translate(9, 3);
      isoBox(g, 0.12, 0.12, 8, '#a8dcec', { top: '#e6f8ff' });
      g.restore();
      g.globalAlpha = 1;
      break;
    }
    case 'lampe': {
      softShadow(g, 0, 2, 10, 4);
      g.fillStyle = '#4a4440';
      g.fillRect(-1.2, -26, 2.4, 26);
      g.fillStyle = '#5a5450';
      g.beginPath();
      g.moveTo(-7, -26);
      g.lineTo(7, -26);
      g.lineTo(4, -32);
      g.lineTo(-4, -32);
      g.closePath();
      g.fill();
      const glow = g.createRadialGradient(0, -22, 1, 0, -22, 16);
      glow.addColorStop(0, 'rgba(255,170,80,0.85)');
      glow.addColorStop(1, 'rgba(255,170,80,0)');
      g.fillStyle = glow;
      g.beginPath();
      g.arc(0, -22, 16, 0, 7);
      g.fill();
      break;
    }
    case 'kiosque': {
      softShadow(g, 4, 3, 22, 8);
      isoBox(g, 0.3, 0.3, 15, '#e8d8b8');
      awning(g, '#e0583c', '#fff4e0', 22);
      g.save();
      g.translate(0, -15);
      isoBox(g, 0.32, 0.32, 4, '#c94c34');
      g.restore();
      sign(g, 0, -34, '#3c8fd0', 'JUS');
      break;
    }
    case 'snack': {
      softShadow(g, 4, 3, 24, 8);
      isoBox(g, 0.34, 0.3, 16, '#f0e2c4');
      awning(g, '#e8a93c', '#fff4e0', 23);
      g.save();
      g.translate(0, -16);
      isoBox(g, 0.36, 0.32, 4, '#d48a2c');
      g.restore();
      sign(g, 0, -36, '#e0583c', 'SNACK');
      break;
    }
    case 'restaurant': {
      softShadow(g, 4, 4, 30, 10);
      isoBox(g, 0.44, 0.4, 20, '#f2e6cc');
      for (let k = 0; k < 3; k++) {
        const [x, y] = P3(-0.3 + k * 0.28, 0.4, 7);
        g.fillStyle = '#7ab8d0';
        g.fillRect(x - 3, y - 7, 6, 8);
      }
      gableRoof(g, 0.48, 0.44, 20, 15, '#b8553a');
      sign(g, 0, -46, '#3f6a3a', 'RESTO');
      break;
    }
    case 'toilettes': {
      softShadow(g, 3, 3, 18, 7);
      isoBox(g, 0.26, 0.24, 15, '#cfe2e8');
      gableRoof(g, 0.3, 0.28, 15, 9, '#5a7f96');
      sign(g, 0, -30, '#5a7f96', 'WC');
      break;
    }
    case 'banc': {
      softShadow(g, 0, 2, 12, 4);
      const [x1, y1] = P3(-0.3, 0.1, 5);
      const [x2, y2] = P3(0.3, -0.1, 5);
      g.strokeStyle = '#8a6240';
      g.lineWidth = 4;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(x1, y1);
      g.lineTo(x2, y2);
      g.stroke();
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(x1, y1 - 6);
      g.lineTo(x2, y2 - 6);
      g.moveTo(x1, y1);
      g.lineTo(x1, y1 + 5);
      g.moveTo(x2, y2);
      g.lineTo(x2, y2 + 5);
      g.stroke();
      break;
    }
    case 'boutique': {
      softShadow(g, 4, 3, 26, 9);
      isoBox(g, 0.38, 0.34, 18, '#e9d2e0');
      const [x, y] = P3(0, 0.34, 8);
      g.fillStyle = '#9ad0e0';
      g.fillRect(x - 7, y - 9, 14, 9);
      g.fillStyle = '#f2c94c';
      g.beginPath();
      g.arc(x - 3, y - 3, 2.5, 0, 7);
      g.fill();
      g.fillStyle = '#c4552a';
      g.beginPath();
      g.arc(x + 3, y - 3, 2.5, 0, 7);
      g.fill();
      gableRoof(g, 0.42, 0.38, 18, 12, '#8a4a7a');
      sign(g, 0, -40, '#8a4a7a', 'CADEAUX');
      break;
    }
    case 'poubelle': {
      softShadow(g, 0, 1, 6, 3);
      g.fillStyle = '#4f7a46';
      g.beginPath();
      g.roundRect(-4, -11, 8, 11, 2);
      g.fill();
      g.fillStyle = '#3c5e35';
      g.fillRect(-4.5, -12, 9, 2.5);
      g.fillStyle = 'rgba(255,255,255,0.3)';
      g.fillRect(-2.5, -9, 1.2, 7);
      break;
    }
    case 'panneau': {
      softShadow(g, 0, 1, 8, 3);
      g.fillStyle = '#6b4a2e';
      g.fillRect(-5, -14, 1.6, 14);
      g.fillRect(3.4, -14, 1.6, 14);
      g.fillStyle = '#f2e6c8';
      g.beginPath();
      g.roundRect(-8, -24, 16, 12, 2);
      g.fill();
      g.strokeStyle = '#6b4a2e';
      g.lineWidth = 1;
      g.stroke();
      g.fillStyle = '#4f7a46';
      g.beginPath();
      g.arc(-3, -18, 2.5, 0, 7);
      g.fill();
      g.fillStyle = '#8a7a62';
      g.fillRect(1, -20, 5, 1);
      g.fillRect(1, -17.5, 5, 1);
      break;
    }
    case 'belvedere': {
      softShadow(g, 4, 3, 26, 9);
      g.strokeStyle = '#7a5a3a';
      g.lineWidth = 3;
      for (const [x, y] of [P3(-0.35, -0.35), P3(0.35, -0.35), P3(0.35, 0.35), P3(-0.35, 0.35)]) {
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x, y - 30);
        g.stroke();
      }
      g.save();
      g.translate(0, -30);
      isoBox(g, 0.4, 0.4, 4, '#a98058');
      g.restore();
      g.strokeStyle = '#d8b88a';
      g.lineWidth = 1.5;
      const r = [P3(-0.4, 0.4, 40), P3(0.4, 0.4, 40), P3(0.4, -0.4, 40)];
      g.beginPath();
      r.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.stroke();
      gableRoof(g, 0.42, 0.42, 44, 12, '#4f7a46');
      person(g, -4, -34, '#e0583c');
      break;
    }
    case 'aire_jeux': {
      softShadow(g, 2, 2, 24, 8);
      g.fillStyle = '#e8c48a';
      g.beginPath();
      g.ellipse(0, 0, 24, 11, 0, 0, 7);
      g.fill();
      g.strokeStyle = '#c94c34';
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(-14, 2);
      g.lineTo(-10, -22);
      g.lineTo(-2, 2);
      g.stroke();
      g.strokeStyle = '#3c8fd0';
      g.beginPath();
      g.moveTo(-10, -22);
      g.quadraticCurveTo(6, -14, 16, 0);
      g.stroke();
      g.fillStyle = '#f2c94c';
      g.beginPath();
      g.arc(8, -4, 4, 0, 7);
      g.fill();
      break;
    }
    case 'veterinaire':
    case 'recherche':
    case 'sauvetage': {
      const wall = type === 'veterinaire' ? '#f4f0e6' : type === 'recherche' ? '#e6ecdc' : '#f0e2cc';
      const roof = type === 'veterinaire' ? '#5a8aa8' : type === 'recherche' ? '#4f7a46' : '#c4552a';
      softShadow(g, 4, 4, 30, 10);
      isoBox(g, 0.44, 0.4, 22, wall);
      for (let k = 0; k < 2; k++) {
        const [x, y] = P3(-0.2 + k * 0.4, 0.4, 8);
        g.fillStyle = '#7ab8d0';
        g.fillRect(x - 3, y - 8, 6, 8);
      }
      gableRoof(g, 0.48, 0.44, 22, 14, roof);
      const glyph = type === 'veterinaire' ? '+' : type === 'recherche' ? '⚗' : '♥';
      const [sx, sy] = P3(0.44, 0, 14);
      g.fillStyle = type === 'veterinaire' ? '#d04a3a' : roof;
      g.beginPath();
      g.arc(sx - 6, sy, 5, 0, 7);
      g.fill();
      g.fillStyle = '#fff';
      g.font = 'bold 8px Nunito, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(glyph, sx - 6, sy + 0.5);
      break;
    }
    case 'fleurs': {
      const cols = ['#f2b8c6', '#f4e6a0', '#e46a4a', '#c8a8e8', '#ffffff'];
      g.fillStyle = '#5e8f42';
      g.beginPath();
      g.ellipse(0, 0, 13, 6, 0, 0, 7);
      g.fill();
      for (let k = 0; k < 14; k++) {
        const a = k * 2.4;
        const r = (k % 4) * 3;
        g.fillStyle = cols[k % cols.length] as string;
        g.beginPath();
        g.arc(Math.cos(a) * r, Math.sin(a) * r * 0.45 - 3, 2, 0, 7);
        g.fill();
      }
      break;
    }
    case 'fontaine': {
      softShadow(g, 0, 2, 22, 8);
      g.fillStyle = '#b8ad9a';
      g.beginPath();
      g.ellipse(0, 0, 20, 9, 0, 0, 7);
      g.fill();
      g.fillStyle = '#5fb0c8';
      g.beginPath();
      g.ellipse(0, -1, 16, 7, 0, 0, 7);
      g.fill();
      g.fillStyle = '#a89d8a';
      g.fillRect(-2, -18, 4, 17);
      g.strokeStyle = 'rgba(220,245,255,0.85)';
      g.lineWidth = 1.5;
      for (let k = -1; k <= 1; k++) {
        const h = 6 + Math.sin(t * 6 + k) * 2;
        g.beginPath();
        g.moveTo(0, -18);
        g.quadraticCurveTo(k * 8, -18 - h, k * 12, -4);
        g.stroke();
      }
      break;
    }
    case 'lanterne': {
      softShadow(g, 0, 1, 6, 3);
      g.fillStyle = '#3a3430';
      g.fillRect(-1, -24, 2, 24);
      g.fillStyle = '#f2d27a';
      g.beginPath();
      g.roundRect(-3.5, -31, 7, 8, 1.5);
      g.fill();
      g.fillStyle = '#3a3430';
      g.fillRect(-4.5, -32, 9, 1.8);
      break;
    }
    default:
      isoBox(g, 0.3, 0.3, 10, shade('#a08060', 0));
  }
}
