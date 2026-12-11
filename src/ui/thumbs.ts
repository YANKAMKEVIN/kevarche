import { BIOMES, type BiomeId } from '../data/biomes';
import { hasPlanche, plancheUrl } from '../data/planches';
import { SPECIES } from '../data/species';
import { ANIMAL_SCALE, drawAnimal } from '../render/animals';
import { drawItem } from '../render/items';
import { ctx2d, makeCanvas, mix } from '../render/paint';

const cache = new Map<string, string>();

function render(key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): string {
  const hit = cache.get(key);
  if (hit) return hit;
  const c = makeCanvas(w * 2, h * 2);
  const g = ctx2d(c);
  g.scale(2, 2);
  draw(g);
  const url = c.toDataURL();
  cache.set(key, url);
  return url;
}

/** Vignette d'objet cadrée automatiquement sur la zone réellement dessinée. */
export function itemThumb(type: string): string {
  const key = `i:${type}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const S = 256;
  const src = makeCanvas(S, S);
  const sg = ctx2d(src);
  sg.translate(S / 2, S * 0.72);
  sg.scale(1.6, 1.6);
  drawItem(sg, type, 0);
  const box = opaqueBox(sg, S);
  const out = makeCanvas(128, 128);
  const g = ctx2d(out);
  if (box) {
    const pad = 10;
    const k = Math.min(3, (128 - pad * 2) / Math.max(box.w, box.h));
    const w = box.w * k;
    const hgt = box.h * k;
    g.drawImage(src, box.x, box.y, box.w, box.h, (128 - w) / 2, 128 - pad - hgt - (128 - pad * 2 - hgt) * 0.35, w, hgt);
  }
  const url = out.toDataURL();
  cache.set(key, url);
  return url;
}

function opaqueBox(g: CanvasRenderingContext2D, S: number): { x: number; y: number; w: number; h: number } | null {
  let data: Uint8ClampedArray;
  try {
    data = g.getImageData(0, 0, S, S).data;
  } catch {
    return null;
  }
  let x0 = S;
  let y0 = S;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      if ((data[(y * S + x) * 4 + 3] ?? 0) > 40) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

/** Portrait d'une espèce sur un fond peint. */
export function speciesThumb(id: string, size = 96): string {
  if (hasPlanche(id)) return plancheUrl(import.meta.env.BASE_URL, id);
  const sp = SPECIES[id];
  return render(`s:${id}:${size}`, size, size, (g) => {
    if (!sp) return;
    const best = (Object.entries(sp.biomes).sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0))[0]?.[0] ?? 'prairie') as BiomeId;
    const b = BIOMES[best];
    const gr = g.createLinearGradient(0, 0, 0, size);
    gr.addColorStop(0, mix(b.light, '#fff8e8', 0.55));
    gr.addColorStop(0.62, mix(b.light, '#fff8e8', 0.2));
    gr.addColorStop(0.63, b.base);
    gr.addColorStop(1, b.shade);
    g.fillStyle = gr;
    g.fillRect(0, 0, size, size);
    g.fillStyle = 'rgba(255,250,235,0.5)';
    g.beginPath();
    g.arc(size * 0.78, size * 0.22, size * 0.1, 0, 7);
    g.fill();
    const L = sp.look;
    const tall = L.legs * 14 + L.bodyH * 12 + L.neck * 10 + 22;
    const wide = 44 * L.bodyLen + 34;
    const scale = Math.min(4, Math.min((size * 0.7) / (tall * L.size * ANIMAL_SCALE * 0.62), (size * 0.85) / (wide * L.size * ANIMAL_SCALE * 0.6)));
    g.translate(size / 2 - 2, size * 0.86);
    g.scale(scale, scale);
    drawAnimal(g, L, 0.15, false, false);
  });
}

export function biomeThumb(id: BiomeId): string {
  return render(`b:${id}`, 48, 48, (g) => {
    const b = BIOMES[id];
    g.fillStyle = b.base;
    g.beginPath();
    g.moveTo(24, 6);
    g.lineTo(44, 24);
    g.lineTo(24, 42);
    g.lineTo(4, 24);
    g.closePath();
    g.fill();
    g.fillStyle = b.light;
    g.beginPath();
    g.ellipse(20, 20, 8, 4, 0, 0, 7);
    g.fill();
    g.fillStyle = b.shade;
    g.beginPath();
    g.ellipse(29, 29, 7, 3, 0, 0, 7);
    g.fill();
  });
}
