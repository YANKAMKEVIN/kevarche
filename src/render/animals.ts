export const ANIMAL_SCALE = 1.75;
import type { Look } from '../data/species';
import { mix, shade, softShadow } from './paint';

/**
 * Dessin procédural des animaux, de profil (tourné vers la droite), origine au sol.
 * phase ∈ [0, 1) anime la marche ; swim dessine l'animal à moitié immergé.
 */
export function drawAnimal(g: CanvasRenderingContext2D, look: Look, phase: number, swim: boolean, baby: boolean): void {
  const s = look.size * (baby ? 0.6 : 1) * ANIMAL_SCALE;
  g.save();
  if (swim) {
    g.save();
    g.fillStyle = 'rgba(40,110,140,0.35)';
    g.beginPath();
    g.ellipse(0, 0, 16 * s, 5 * s, 0, 0, 7);
    g.fill();
    g.strokeStyle = 'rgba(230,248,255,0.7)';
    g.lineWidth = 1;
    g.beginPath();
    g.ellipse(0, 0, 18 * s, 6 * s, 0, 0.2, Math.PI - 0.2);
    g.stroke();
    g.restore();
    g.beginPath();
    g.rect(-80, -200, 160, 200 + 0.5);
    g.clip();
    g.translate(0, (look.legs * 9 + look.bodyH * 5) * s);
  } else softShadow(g, 0, 0, 14 * s * look.bodyLen, 4.5 * s, 0.3);
  g.scale(s, s);
  if (baby) g.scale(1, 1.05);
  switch (look.body) {
    case 'quadrupede':
      quadruped(g, look, phase, baby);
      break;
    case 'echassier':
      wader(g, look, phase);
      break;
    case 'manchot':
      penguin(g, look, phase);
      break;
    case 'primate':
      primate(g, look, phase);
      break;
    case 'reptile':
      reptile(g, look, phase);
      break;
    case 'debout':
      upright(g, look, phase);
      break;
    case 'loutre':
      otter(g, look, phase);
      break;
  }
  g.restore();
}

function bodyFill(g: CanvasRenderingContext2D, look: Look, y0: number, y1: number): CanvasGradient {
  const gr = g.createLinearGradient(0, y0, 0, y1);
  gr.addColorStop(0, shade(look.fur, 0.18));
  gr.addColorStop(0.55, look.fur);
  gr.addColorStop(1, mix(look.fur, look.belly, 0.6));
  return gr;
}

const outline = (look: Look): string => mix(look.dark, '#1a120c', 0.4);

function leg(g: CanvasRenderingContext2D, x: number, top: number, len: number, swing: number, col: string, w: number): void {
  // Patte effilée : cuisse pleine, canon fin, sabot sombre.
  const kx = x + swing * 0.45;
  const ky = top + len * 0.5;
  const fx = x + swing;
  const fy = top + len;
  g.fillStyle = col;
  g.beginPath();
  g.ellipse(x, top + len * 0.12, w * 0.95, len * 0.26, swing * 0.03, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = col;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.lineWidth = w * 0.95;
  g.beginPath();
  g.moveTo(x, top + len * 0.15);
  g.lineTo(kx, ky);
  g.stroke();
  g.lineWidth = w * 0.62;
  g.beginPath();
  g.moveTo(kx, ky);
  g.lineTo(fx, fy - w * 0.3);
  g.stroke();
  g.fillStyle = shade(col, -0.35);
  g.beginPath();
  g.ellipse(fx + w * 0.12, fy - w * 0.22, w * 0.42, w * 0.3, 0, 0, Math.PI * 2);
  g.fill();
}

/** Silhouette du tronc : garrot, poitrail, ventre rentré, croupe. */
function torso(g: CanvasRenderingContext2D, bl: number, bh: number, cy: number): void {
  const top = cy - bh;
  g.beginPath();
  g.moveTo(-bl * 0.98, cy - bh * 0.15);
  g.bezierCurveTo(-bl * 1.02, top - bh * 0.05, -bl * 0.55, top - bh * 0.02, -bl * 0.1, top + bh * 0.12);
  g.bezierCurveTo(bl * 0.3, top + bh * 0.2, bl * 0.55, top - bh * 0.18, bl * 0.82, top + bh * 0.05);
  g.bezierCurveTo(bl * 1.08, top + bh * 0.3, bl * 1.08, cy + bh * 0.55, bl * 0.72, cy + bh * 0.9);
  g.bezierCurveTo(bl * 0.35, cy + bh * 1.05, -bl * 0.2, cy + bh * 0.72, -bl * 0.55, cy + bh * 0.92);
  g.bezierCurveTo(-bl * 0.95, cy + bh * 1.05, -bl * 1.05, cy + bh * 0.35, -bl * 0.98, cy - bh * 0.15);
  g.closePath();
}

function quadruped(g: CanvasRenderingContext2D, L: Look, phase: number, baby: boolean): void {
  const bl = 13 * L.bodyLen;
  const bh = 6 * L.bodyH;
  const legLen = 10 * L.legs;
  const top = -legLen - bh; // haut du dos
  const cy = top + bh; // centre du corps
  const sw = Math.sin(phase * Math.PI * 2) * 3.2 * L.legs;
  const legW = Math.max(2.2, bh * 0.52) * (L.extra === 'trompe' ? 1.25 : 1) * (L.legs > 1.4 ? 0.7 : 1);
  const farCol = shade(L.fur, -0.25);
  const legCol = L.pattern === 'pattes_rayees' ? L.fur : mix(L.fur, L.dark, 0.25);
  // Pattes du fond.
  leg(g, bl * 0.6, cy + bh * 0.4, legLen + bh * 0.6, -sw, farCol, legW);
  leg(g, -bl * 0.6, cy + bh * 0.4, legLen + bh * 0.6, sw, farCol, legW);
  // Queue.
  tail(g, L, -bl, cy - bh * 0.4, phase);
  // Corps.
  g.fillStyle = bodyFill(g, L, top, cy + bh);
  torso(g, bl, bh, cy);
  g.fill();
  g.strokeStyle = 'rgba(40,26,16,0.3)';
  g.lineWidth = 0.8;
  g.stroke();
  if (L.extra === 'bosse') {
    g.beginPath();
    g.ellipse(bl * 0.35, top + 1, bl * 0.5, bh * 0.7, -0.2, 0, Math.PI * 2);
    g.fill();
  }
  // Motifs.
  g.save();
  torso(g, bl, bh, cy);
  g.clip();
  pattern(g, L, -bl, top, bl * 2, bh * 2);
  // Ombre du ventre pour le volume.
  const sh = g.createLinearGradient(0, cy, 0, cy + bh);
  sh.addColorStop(0, 'rgba(30,20,10,0)');
  sh.addColorStop(1, 'rgba(30,20,10,0.22)');
  g.fillStyle = sh;
  g.fillRect(-bl * 1.1, cy, bl * 2.2, bh * 1.2);
  g.restore();
  // Cou et tête.
  const neckLen = 7 * L.neck;
  const hx = bl * 0.85 + neckLen * 0.45;
  const hy = cy - bh * 0.4 - neckLen * 0.85;
  g.strokeStyle = L.fur;
  g.lineCap = 'round';
  g.lineWidth = Math.max(4, bh * 1.1 * (L.neck > 2 ? 0.5 : 1));
  g.beginPath();
  g.moveTo(bl * 0.6, cy - bh * 0.2);
  g.lineTo(hx - 2, hy + 2);
  g.stroke();
  if (L.neck > 2) {
    g.save();
    g.lineWidth *= 0.9;
    g.strokeStyle = 'rgba(0,0,0,0)';
    g.restore();
    // Réseau de la girafe sur le cou.
    g.fillStyle = L.dark;
    for (let k = 1; k < 4; k++) {
      const t = k / 4;
      g.beginPath();
      g.ellipse(bl * 0.6 + (hx - bl * 0.6) * t, cy + (hy - cy) * t, 1.6, 2, 0, 0, 7);
      g.fill();
    }
  }
  if (L.extra === 'criniere') {
    g.fillStyle = L.fur === '#f4f1ea' ? L.dark : mix(L.dark, L.fur, 0.35);
    if (L.fur === '#f4f1ea') {
      g.lineWidth = 2;
      g.strokeStyle = L.dark;
      g.beginPath();
      g.moveTo(bl * 0.55, top);
      g.lineTo(hx - 3, hy - 3);
      g.stroke();
    } else if (!baby) {
      g.beginPath();
      g.ellipse(hx - 2, hy + 1, 7.5 * L.head, 7.5 * L.head, 0, 0, 7);
      g.fill();
    }
  }
  head(g, L, hx, hy);
  // Pattes de devant.
  leg(g, bl * 0.55, cy + bh * 0.3, legLen + bh * 0.7, sw, legCol, legW);
  leg(g, -bl * 0.55, cy + bh * 0.3, legLen + bh * 0.7, -sw, legCol, legW);
  if (L.pattern === 'pattes_rayees') {
    g.strokeStyle = L.dark;
    g.lineWidth = 1;
    for (const x of [bl * 0.55, -bl * 0.55, -bl * 0.62]) {
      for (let k = 0; k < 3; k++) {
        g.beginPath();
        g.moveTo(x - 1.5, cy + bh * 0.6 + k * 2.4);
        g.lineTo(x + 1.5, cy + bh * 0.6 + k * 2.4 + 0.8);
        g.stroke();
      }
    }
  }
  // Liseré de lumière sur le dos.
  g.strokeStyle = 'rgba(255,248,230,0.3)';
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(-bl * 0.75, top + bh * 0.2);
  g.quadraticCurveTo(-bl * 0.1, top + bh * 0.25, bl * 0.6, top + bh * 0.12);
  g.stroke();
}

function head(g: CanvasRenderingContext2D, L: Look, hx: number, hy: number): void {
  const hr = 4.2 * L.head;
  // Oreilles.
  g.fillStyle = shade(L.fur, -0.1);
  if (L.ears === 'grandes' && L.extra === 'trompe') {
    g.fillStyle = shade(L.fur, -0.08);
    g.beginPath();
    g.ellipse(hx - hr * 0.6, hy + hr * 0.4, hr * 1.2, hr * 1.5, -0.2, 0, 7);
    g.fill();
    g.strokeStyle = shade(L.fur, -0.3);
    g.lineWidth = 0.8;
    g.stroke();
  } else if (L.ears === 'pointues' || L.ears === 'grandes') {
    const e = L.ears === 'grandes' ? 1.6 : 1;
    g.beginPath();
    g.moveTo(hx - hr * 0.6, hy - hr * 0.5);
    g.lineTo(hx - hr * 0.9, hy - hr * 1.6 * e);
    g.lineTo(hx - hr * 0.1, hy - hr * 0.8);
    g.fill();
  } else if (L.ears === 'rondes' || L.ears === 'petites') {
    g.beginPath();
    g.arc(hx - hr * 0.5, hy - hr * 0.8, hr * (L.ears === 'rondes' ? 0.45 : 0.3), 0, 7);
    g.fill();
  }
  if (L.extra === 'bois') {
    g.strokeStyle = '#d8c4a0';
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(hx - 1, hy - hr * 0.8);
    g.lineTo(hx - 4, hy - hr * 3);
    g.moveTo(hx - 3, hy - hr * 2);
    g.lineTo(hx + 1, hy - hr * 2.8);
    g.moveTo(hx - 2.5, hy - hr * 1.4);
    g.lineTo(hx - 6, hy - hr * 2);
    g.stroke();
  }
  if (L.extra === 'ossicones') {
    g.strokeStyle = L.dark;
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(hx - 1, hy - hr * 0.7);
    g.lineTo(hx - 1.5, hy - hr * 1.6);
    g.stroke();
    g.fillStyle = L.dark;
    g.beginPath();
    g.arc(hx - 1.5, hy - hr * 1.6, 1.1, 0, 7);
    g.fill();
  }
  // Crâne + museau.
  g.fillStyle = L.fur;
  g.beginPath();
  g.ellipse(hx, hy, hr, hr * 0.85, 0, 0, 7);
  g.fill();
  const mlen = L.extra === 'museau_long' ? 1.5 : L.extra === 'trompe' ? 0.6 : 1;
  g.fillStyle = L.pattern === 'masque' && L.body === 'quadrupede' && L.fur === '#222020' ? L.fur : mix(L.fur, L.belly, 0.35);
  g.beginPath();
  g.ellipse(hx + hr * 0.75 * mlen, hy + hr * 0.25, hr * 0.7 * mlen, hr * 0.55, 0.15, 0, 7);
  g.fill();
  if (L.pattern === 'masque') {
    g.fillStyle = L.dark === '#efece6' ? L.fur : L.belly;
    if (L.fur === '#c4552a') {
      g.fillStyle = '#f4ece0';
      g.beginPath();
      g.ellipse(hx + hr * 0.4, hy + hr * 0.15, hr * 0.5, hr * 0.4, 0, 0, 7);
      g.fill();
    }
  }
  g.fillStyle = outline(L);
  g.beginPath();
  g.arc(hx + hr * (1.25 * mlen), hy + hr * 0.15, 0.9, 0, 7);
  g.fill();
  // Œil.
  g.fillStyle = '#1a120c';
  g.beginPath();
  g.arc(hx + hr * 0.25, hy - hr * 0.2, Math.max(0.9, hr * 0.17), 0, 7);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,0.8)';
  g.beginPath();
  g.arc(hx + hr * 0.3, hy - hr * 0.28, 0.4, 0, 7);
  g.fill();
  if (L.extra === 'corne') {
    g.fillStyle = '#d6cbb8';
    g.beginPath();
    g.moveTo(hx + hr * 1.1, hy - hr * 0.1);
    g.lineTo(hx + hr * 1.3, hy - hr * 1.5);
    g.lineTo(hx + hr * 0.6, hy - hr * 0.3);
    g.fill();
  }
  if (L.extra === 'trompe') {
    g.strokeStyle = L.fur;
    g.lineWidth = hr * 0.55;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(hx + hr * 0.8, hy + hr * 0.2);
    g.quadraticCurveTo(hx + hr * 1.6, hy + hr * 1.6, hx + hr * 1.2, hy + hr * 3);
    g.stroke();
    g.strokeStyle = '#f2ead8';
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(hx + hr * 0.6, hy + hr * 0.6);
    g.quadraticCurveTo(hx + hr * 1.3, hy + hr * 1.1, hx + hr * 1.5, hy + hr * 0.6);
    g.stroke();
  }
}

function tail(g: CanvasRenderingContext2D, L: Look, x: number, y: number, phase: number): void {
  const wag = Math.sin(phase * Math.PI * 4) * 1.5;
  g.strokeStyle = L.tail === 'annele' ? L.fur : mix(L.fur, L.dark, 0.2);
  g.lineCap = 'round';
  switch (L.tail) {
    case 'court':
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(x + 1, y);
      g.lineTo(x - 2, y + 3 + wag);
      g.stroke();
      break;
    case 'long':
      g.lineWidth = 2.6;
      g.beginPath();
      g.moveTo(x + 1, y);
      g.quadraticCurveTo(x - 7, y + 2, x - 10, y + 7 + wag);
      g.stroke();
      break;
    case 'touffe':
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(x + 1, y);
      g.quadraticCurveTo(x - 4, y + 4, x - 4, y + 10 + wag);
      g.stroke();
      g.fillStyle = L.dark;
      g.beginPath();
      g.ellipse(x - 4, y + 11 + wag, 1.6, 2.6, 0, 0, 7);
      g.fill();
      break;
    case 'annele': {
      g.lineWidth = 3.4;
      g.beginPath();
      g.moveTo(x + 1, y);
      g.quadraticCurveTo(x - 10, y - 2, x - 9, y - 14 + wag);
      g.stroke();
      g.strokeStyle = L.dark;
      g.lineWidth = 3.6;
      g.setLineDash([2, 2.4]);
      g.beginPath();
      g.moveTo(x - 3, y - 1);
      g.quadraticCurveTo(x - 10, y - 2, x - 9, y - 14 + wag);
      g.stroke();
      g.setLineDash([]);
      break;
    }
    case 'large':
      g.fillStyle = mix(L.dark, '#2a2018', 0.3);
      g.beginPath();
      g.ellipse(x - 5, y + 4, 6, 2.6, 0.3, 0, 7);
      g.fill();
      break;
    default:
  }
}

function pattern(g: CanvasRenderingContext2D, L: Look, x: number, y: number, w: number, h: number): void {
  g.fillStyle = L.dark;
  g.strokeStyle = L.dark;
  switch (L.pattern) {
    case 'rayures':
      g.lineWidth = 1.6;
      for (let k = 0; k < 9; k++) {
        const sx = x + (k + 0.5) * (w / 9);
        g.beginPath();
        g.moveTo(sx - 1, y);
        g.quadraticCurveTo(sx + 2, y + h * 0.5, sx - 1, y + h);
        g.stroke();
      }
      break;
    case 'taches':
      for (let k = 0; k < 10; k++) {
        g.beginPath();
        g.ellipse(x + ((k * 37) % 100) / 100 * w, y + ((k * 53) % 70) / 100 * h, 1.4, 1, 0, 0, 7);
        g.fill();
      }
      break;
    case 'reseau':
      g.strokeStyle = mix(L.belly, '#ffffff', 0.3);
      g.lineWidth = 0.9;
      g.fillStyle = L.dark;
      for (let k = 0; k < 14; k++) {
        const px = x + ((k * 29) % 100) / 100 * w;
        const py = y + ((k * 47) % 100) / 100 * h * 0.8;
        g.beginPath();
        g.rect(px - 2, py - 1.6, 3.6, 3);
        g.fill();
      }
      break;
    case 'masque':
      if (L.dark === '#efece6') {
        // Selle blanche du tapir.
        g.fillStyle = L.dark;
        g.beginPath();
        g.ellipse(x + w * 0.42, y + h * 0.55, w * 0.3, h * 0.75, 0, 0, 7);
        g.fill();
      }
      break;
    default:
  }
}

function wader(g: CanvasRenderingContext2D, L: Look, phase: number): void {
  const legLen = 16 * L.legs;
  const sw = Math.sin(phase * Math.PI * 2) * 2.5;
  g.strokeStyle = shade(L.fur, -0.15);
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(-1, -legLen);
  g.lineTo(-1 + sw, 0);
  g.moveTo(1, -legLen);
  g.lineTo(2 - sw * 0.6, -legLen * 0.5);
  g.lineTo(1 - sw, 0);
  g.stroke();
  g.fillStyle = bodyFill(g, L, -legLen - 9, -legLen + 2);
  g.beginPath();
  g.ellipse(0, -legLen - 4, 8, 5, -0.15, 0, 7);
  g.fill();
  g.fillStyle = shade(L.fur, -0.2);
  g.beginPath();
  g.ellipse(-3, -legLen - 5, 5, 2.5, -0.2, 0, 7);
  g.fill();
  g.strokeStyle = L.fur;
  g.lineWidth = 2.2;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(5, -legLen - 6);
  g.bezierCurveTo(12, -legLen - 12, 2, -legLen - 18, 8, -legLen - 24);
  g.stroke();
  g.fillStyle = L.fur;
  g.beginPath();
  g.arc(8.5, -legLen - 25, 2.6, 0, 7);
  g.fill();
  g.fillStyle = '#f4ece0';
  g.beginPath();
  g.moveTo(10, -legLen - 26);
  g.lineTo(14, -legLen - 23);
  g.lineTo(10, -legLen - 23.5);
  g.fill();
  g.fillStyle = L.dark;
  g.beginPath();
  g.moveTo(13, -legLen - 24);
  g.lineTo(14.5, -legLen - 22);
  g.lineTo(12.5, -legLen - 22.8);
  g.fill();
}

function penguin(g: CanvasRenderingContext2D, L: Look, phase: number): void {
  const tilt = Math.sin(phase * Math.PI * 2) * 0.12;
  g.rotate(tilt);
  g.fillStyle = '#e8a03a';
  g.beginPath();
  g.ellipse(-2, 0, 3, 1.2, 0, 0, 7);
  g.ellipse(3, 0, 3, 1.2, 0, 0, 7);
  g.fill();
  g.fillStyle = L.fur;
  g.beginPath();
  g.ellipse(0, -10, 6.5, 10, 0, 0, 7);
  g.fill();
  g.fillStyle = L.belly;
  g.beginPath();
  g.ellipse(2, -9, 4.4, 8.5, 0, 0, 7);
  g.fill();
  g.fillStyle = L.fur;
  g.beginPath();
  g.ellipse(-4, -10, 2, 6, 0.3, 0, 7);
  g.fill();
  g.beginPath();
  g.arc(1.5, -20, 4.2, 0, 7);
  g.fill();
  g.fillStyle = L.dark;
  g.beginPath();
  g.ellipse(-0.5, -18.5, 1.6, 2.6, 0.4, 0, 7);
  g.fill();
  g.fillStyle = '#1a120c';
  g.beginPath();
  g.moveTo(5, -20.5);
  g.lineTo(9, -19);
  g.lineTo(5, -18.5);
  g.fill();
  g.fillStyle = '#fff';
  g.beginPath();
  g.arc(3, -21, 0.7, 0, 7);
  g.fill();
}

function primate(g: CanvasRenderingContext2D, L: Look, phase: number): void {
  const sw = Math.sin(phase * Math.PI * 2) * 2;
  tail(g, L, -6, -10, phase);
  leg(g, -4, -8, 8, sw, shade(L.fur, -0.2), 2.4);
  leg(g, 4, -8, 8, -sw, shade(L.fur, -0.2), 2.4);
  g.fillStyle = bodyFill(g, L, -16, -6);
  g.beginPath();
  g.ellipse(0, -11, 7, 5, -0.2, 0, 7);
  g.fill();
  g.fillStyle = L.belly;
  g.beginPath();
  g.arc(8, -16, 4.2, 0, 7);
  g.fill();
  g.fillStyle = L.dark;
  g.beginPath();
  g.ellipse(10.5, -15, 2.2, 1.6, 0, 0, 7);
  g.fill();
  g.fillStyle = '#f2b23a';
  g.beginPath();
  g.arc(8.8, -17, 1.1, 0, 7);
  g.fill();
  g.fillStyle = '#1a120c';
  g.beginPath();
  g.arc(9, -17, 0.5, 0, 7);
  g.fill();
  g.fillStyle = L.fur;
  g.beginPath();
  g.moveTo(5.5, -19);
  g.lineTo(5, -23);
  g.lineTo(7.5, -19.5);
  g.fill();
}

function reptile(g: CanvasRenderingContext2D, L: Look, phase: number): void {
  const sw = Math.sin(phase * Math.PI * 2) * 2;
  const wig = Math.sin(phase * Math.PI * 2) * 1.5;
  g.fillStyle = shade(L.fur, -0.15);
  g.beginPath();
  g.moveTo(-10, -3);
  g.quadraticCurveTo(-20, -2 + wig, -28, 0);
  g.quadraticCurveTo(-20, 0 + wig, -10, 0);
  g.fill();
  for (const [x, s] of [
    [6, sw],
    [-6, -sw],
  ] as const) {
    g.strokeStyle = shade(L.fur, -0.2);
    g.lineWidth = 2.4;
    g.beginPath();
    g.moveTo(x, -3);
    g.lineTo(x + 3 + s, 0);
    g.stroke();
  }
  g.fillStyle = bodyFill(g, L, -7, 0);
  g.beginPath();
  g.ellipse(0, -3.5, 13, 3.6, 0, 0, 7);
  g.fill();
  g.fillStyle = L.dark;
  for (let k = -3; k <= 3; k++) {
    g.beginPath();
    g.moveTo(k * 3.2 - 1, -6.6);
    g.lineTo(k * 3.2, -8.4);
    g.lineTo(k * 3.2 + 1, -6.6);
    g.fill();
  }
  g.fillStyle = L.fur;
  g.beginPath();
  g.moveTo(10, -6);
  g.lineTo(23, -3.5);
  g.lineTo(23, -1.5);
  g.lineTo(10, -1);
  g.closePath();
  g.fill();
  g.fillStyle = '#f2e6a0';
  g.beginPath();
  g.arc(12.5, -6.2, 1.2, 0, 7);
  g.fill();
  g.fillStyle = '#1a120c';
  g.fillRect(12.2, -6.8, 0.6, 1.2);
}

function upright(g: CanvasRenderingContext2D, L: Look, phase: number): void {
  const bob = Math.abs(Math.sin(phase * Math.PI * 2)) * 1.5;
  g.translate(0, -bob);
  g.strokeStyle = mix(L.fur, L.dark, 0.3);
  g.lineWidth = 2;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(-2, -4);
  g.quadraticCurveTo(-8, -2, -9, 0);
  g.stroke();
  g.fillStyle = bodyFill(g, L, -18, 0);
  g.beginPath();
  g.ellipse(0, -9, 4.5, 9, 0, 0, 7);
  g.fill();
  g.fillStyle = L.belly;
  g.beginPath();
  g.ellipse(1.5, -8, 2.6, 6.5, 0, 0, 7);
  g.fill();
  g.fillStyle = L.fur;
  g.beginPath();
  g.ellipse(1.5, -20, 3.4, 3, 0, 0, 7);
  g.fill();
  g.beginPath();
  g.ellipse(4.5, -19.5, 2, 1.4, 0, 0, 7);
  g.fill();
  g.fillStyle = L.dark;
  g.beginPath();
  g.ellipse(2, -20.5, 1.2, 1, 0, 0, 7);
  g.fill();
  g.fillStyle = '#1a120c';
  g.beginPath();
  g.arc(6.2, -19.6, 0.6, 0, 7);
  g.fill();
  g.strokeStyle = L.fur;
  g.lineWidth = 1.4;
  g.beginPath();
  g.moveTo(2, -14);
  g.lineTo(4, -11);
  g.stroke();
}

function otter(g: CanvasRenderingContext2D, L: Look, phase: number): void {
  const sw = Math.sin(phase * Math.PI * 2) * 2;
  tail(g, L, -9, -4, phase);
  leg(g, 6, -4, 4, sw, shade(L.fur, -0.2), 2.4);
  leg(g, -6, -4, 4, -sw, shade(L.fur, -0.2), 2.4);
  g.fillStyle = bodyFill(g, L, -10, -1);
  g.beginPath();
  g.ellipse(0, -5.5, 10 * L.bodyLen, 4.4 * L.bodyH, 0, 0, 7);
  g.fill();
  g.fillStyle = L.belly;
  g.beginPath();
  g.ellipse(9, -6, 3, 3.4, 0, 0, 7);
  g.fill();
  g.fillStyle = L.fur;
  g.beginPath();
  g.ellipse(11, -8.5, 4, 3.4, 0, 0, 7);
  g.fill();
  g.beginPath();
  g.arc(9, -11.5, 1, 0, 7);
  g.fill();
  g.fillStyle = '#1a120c';
  g.beginPath();
  g.arc(12.5, -9.2, 0.7, 0, 7);
  g.fill();
  g.beginPath();
  g.arc(15, -8, 0.8, 0, 7);
  g.fill();
}
