import type { World } from '../core/world';
import { isRainy } from '../core/sim';
import { hash2 } from './paint';
import type { Renderer } from './renderer';

/**
 * Aperçu avant de poser : vert « on peut », rouge « on ne peut pas ». Les deux couleurs portent
 * une règle : leur écart est vérifié en simulation de daltonisme (tests/palette.test.ts), et le
 * refus est doublé d'une croix.
 */
export const GHOST = { ok: '#78c878', bad: '#dc503c', okFill: 'rgba(120,200,120,0.28)', badFill: 'rgba(220,80,60,0.3)', okLine: '#e8ffd8', badLine: '#ffd0c8' } as const;

export type Ghost =
  | { kind: 'rect'; x: number; y: number; w: number; h: number; ok: boolean; label: string }
  | { kind: 'tiles'; tiles: [number, number][]; ok: boolean; color: string }
  | { kind: 'item'; x: number; y: number; ok: boolean };

function tilePath(r: Renderer, x: number, y: number, w = 1, h = 1): void {
  const g = r.g;
  const a = r.cam.toScreen(x, y);
  const b = r.cam.toScreen(x + w, y);
  const c = r.cam.toScreen(x + w, y + h);
  const d = r.cam.toScreen(x, y + h);
  g.beginPath();
  g.moveTo(a.x, a.y);
  g.lineTo(b.x, b.y);
  g.lineTo(c.x, c.y);
  g.lineTo(d.x, d.y);
  g.closePath();
}

/** Calques : « sol » (sous les objets) et « ciel » (lumière, pluie). */
export function drawOverlays(r: Renderer, w: World, layer: 'sol' | 'ciel', time: number): void {
  const g = r.g;
  if (layer === 'sol') {
    if (r.showGrid) {
      g.strokeStyle = 'rgba(60,40,20,0.12)';
      g.lineWidth = 1;
      for (let y = 0; y < w.s.h; y++) for (let x = 0; x < w.s.w; x++) {
        tilePath(r, x, y);
        g.stroke();
      }
    }
    const sel = r.selectedEnc ? w.enc(r.selectedEnc) : undefined;
    if (sel) {
      tilePath(r, sel.x, sel.y, sel.w, sel.h);
      g.fillStyle = `rgba(255,244,200,${0.12 + Math.sin(time * 3) * 0.05})`;
      g.fill();
      g.strokeStyle = '#fff4c8';
      g.lineWidth = 2.5;
      g.setLineDash([8, 6]);
      g.stroke();
      g.setLineDash([]);
    }
    const gh = r.ghost;
    if (gh) {
      const fill = gh.ok ? GHOST.okFill : GHOST.badFill;
      const line = gh.ok ? GHOST.okLine : GHOST.badLine;
      if (gh.kind === 'rect') {
        tilePath(r, gh.x, gh.y, gh.w, gh.h);
        g.fillStyle = fill;
        g.fill();
        g.strokeStyle = line;
        g.lineWidth = 2;
        g.stroke();
        const p = r.cam.toScreen(gh.x + gh.w / 2, gh.y + gh.h / 2);
        label(g, p.x, p.y, gh.label, gh.ok);
        if (!gh.ok) cross(r, gh.x, gh.y, gh.w, gh.h);
      } else if (gh.kind === 'tiles') {
        for (const [x, y] of gh.tiles) {
          tilePath(r, x, y);
          g.fillStyle = gh.ok ? gh.color : fill;
          g.fill();
          if (!gh.ok) cross(r, x, y);
        }
      } else {
        tilePath(r, gh.x, gh.y);
        g.fillStyle = fill;
        g.fill();
        g.strokeStyle = line;
        g.lineWidth = 2;
        g.stroke();
        if (!gh.ok) cross(r, gh.x, gh.y);
      }
    } else if (r.hover) {
      tilePath(r, r.hover.x, r.hover.y);
      g.strokeStyle = 'rgba(255,248,220,0.7)';
      g.lineWidth = 1.5;
      g.stroke();
    }
    return;
  }

  // Lumière du jour : aube, crépuscule, nuit.
  const h = w.hour;
  let tint: string | null = null;
  let night = 0;
  if (h < 5 || h >= 21) night = 1;
  else if (h < 7) night = 1 - (h - 5) / 2;
  else if (h >= 19) night = (h - 19) / 2;
  if (h >= 17 && h < 21) tint = `rgba(255,150,70,${0.12 * Math.sin(((h - 17) / 4) * Math.PI)})`;
  if (h >= 5 && h < 8) tint = `rgba(255,190,140,${0.1 * Math.sin(((h - 5) / 3) * Math.PI)})`;
  const winter = w.season === 'Hiver' ? 0.06 : 0;
  if (tint) {
    g.fillStyle = tint;
    g.fillRect(0, 0, r.cam.vw, r.cam.vh);
  }
  if (winter) {
    g.fillStyle = `rgba(200,220,240,${winter})`;
    g.fillRect(0, 0, r.cam.vw, r.cam.vh);
  }
  if (night > 0) {
    g.fillStyle = `rgba(20,30,70,${0.42 * night})`;
    g.fillRect(0, 0, r.cam.vw, r.cam.vh);
    g.globalCompositeOperation = 'lighter';
    for (const it of w.s.items) {
      const glow = it.type === 'lanterne' ? 46 : it.type === 'lampe' ? 34 : ['restaurant', 'snack', 'kiosque', 'boutique', 'veterinaire', 'recherche', 'sauvetage', 'toilettes'].includes(it.type) ? 40 : 0;
      if (!glow) continue;
      const p = r.cam.toScreen(it.x + 0.5, it.y + 0.5);
      const rad = glow * r.cam.zoom;
      const gr = g.createRadialGradient(p.x, p.y - 14 * r.cam.zoom, 1, p.x, p.y - 14 * r.cam.zoom, rad);
      gr.addColorStop(0, `rgba(255,190,110,${0.45 * night})`);
      gr.addColorStop(1, 'rgba(255,190,110,0)');
      g.fillStyle = gr;
      g.beginPath();
      g.arc(p.x, p.y - 14 * r.cam.zoom, rad, 0, 7);
      g.fill();
    }
    g.globalCompositeOperation = 'source-over';
  }
  // Pluie.
  if (isRainy(w) && r.quality === 'haute') {
    g.strokeStyle = 'rgba(200,215,230,0.45)';
    g.lineWidth = 1;
    g.beginPath();
    const n = 140;
    for (let k = 0; k < n; k++) {
      const x = ((hash2(k, 1) * r.cam.vw + time * 60) % (r.cam.vw + 40)) - 20;
      const y = (hash2(k, 2) * r.cam.vh + time * 520) % r.cam.vh;
      g.moveTo(x, y);
      g.lineTo(x - 3, y + 10);
    }
    g.stroke();
    g.fillStyle = 'rgba(90,100,120,0.08)';
    g.fillRect(0, 0, r.cam.vw, r.cam.vh);
  }
  // Vignette douce.
  const vg = g.createRadialGradient(r.cam.vw / 2, r.cam.vh / 2, Math.min(r.cam.vw, r.cam.vh) * 0.45, r.cam.vw / 2, r.cam.vh / 2, Math.max(r.cam.vw, r.cam.vh) * 0.8);
  vg.addColorStop(0, 'rgba(60,40,20,0)');
  vg.addColorStop(1, 'rgba(60,40,20,0.22)');
  g.fillStyle = vg;
  g.fillRect(0, 0, r.cam.vw, r.cam.vh);
  if (r.guide) guideVeil(r, r.guide.tiles, time);
}

/** Refus lisible sans la couleur : une croix barre la zone où l'on ne peut pas construire. */
function cross(r: Renderer, x: number, y: number, w = 1, h = 1): void {
  const g = r.g;
  const a = r.cam.toScreen(x, y);
  const b = r.cam.toScreen(x + w, y);
  const c = r.cam.toScreen(x + w, y + h);
  const d = r.cam.toScreen(x, y + h);
  g.beginPath();
  g.moveTo(a.x, a.y);
  g.lineTo(c.x, c.y);
  g.moveTo(b.x, b.y);
  g.lineTo(d.x, d.y);
  g.strokeStyle = GHOST.badLine;
  g.lineWidth = 2;
  g.stroke();
}

/** Premier geste guidé : voile sombre sur toute la carte, percé des cases à tracer (éclairées). */
function guideVeil(r: Renderer, tiles: [number, number][], time: number): void {
  const g = r.g;
  const diamonds = (): void => {
    for (const [x, y] of tiles) {
      const a = r.cam.toScreen(x, y);
      const b = r.cam.toScreen(x + 1, y);
      const c = r.cam.toScreen(x + 1, y + 1);
      const d = r.cam.toScreen(x, y + 1);
      g.moveTo(a.x, a.y);
      g.lineTo(b.x, b.y);
      g.lineTo(c.x, c.y);
      g.lineTo(d.x, d.y);
      g.closePath();
    }
  };
  g.beginPath();
  g.rect(0, 0, r.cam.vw, r.cam.vh);
  diamonds();
  g.fillStyle = 'rgba(30,22,12,0.45)';
  g.fill('evenodd');
  if (!tiles.length) return;
  g.beginPath();
  diamonds();
  g.fillStyle = `rgba(255,236,170,${0.22 + Math.sin(time * 4) * 0.1})`;
  g.fill();
  g.strokeStyle = '#ffe9a8';
  g.lineWidth = 2;
  g.stroke();
}

function label(g: CanvasRenderingContext2D, x: number, y: number, text: string, ok: boolean): void {
  g.font = '800 12px Nunito, sans-serif';
  const w = g.measureText(text).width + 14;
  g.fillStyle = ok ? 'rgba(40,60,30,0.85)' : 'rgba(120,30,20,0.85)';
  g.beginPath();
  g.roundRect(x - w / 2, y - 11, w, 22, 11);
  g.fill();
  g.fillStyle = '#fff8e8';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, x, y + 0.5);
}
