import { ctx2d, makeCanvas } from './paint';

export interface Sprite {
  c: HTMLCanvasElement;
  ox: number;
  oy: number;
  res: number;
}

/** Cache de dessins procéduraux rendus une fois dans de petits canevas. */
export class SpriteCache {
  private map = new Map<string, Sprite>();
  constructor(private res = 1.6) {}

  get(key: string, w: number, h: number, ox: number, oy: number, draw: (g: CanvasRenderingContext2D) => void): Sprite {
    let s = this.map.get(key);
    if (!s) {
      const c = makeCanvas(w * this.res, h * this.res);
      const g = ctx2d(c);
      g.scale(this.res, this.res);
      g.translate(ox, oy);
      draw(g);
      s = { c, ox, oy, res: this.res };
      this.map.set(key, s);
    }
    return s;
  }

  clear(): void {
    this.map.clear();
  }

  get size(): number {
    return this.map.size;
  }
}

export function blit(g: CanvasRenderingContext2D, s: Sprite, x: number, y: number, z: number, flip = false): void {
  const w = (s.c.width / s.res) * z;
  const h = (s.c.height / s.res) * z;
  if (flip) {
    g.save();
    g.translate(x, y);
    g.scale(-1, 1);
    g.drawImage(s.c, -s.ox * z, -s.oy * z, w, h);
    g.restore();
  } else g.drawImage(s.c, x - s.ox * z, y - s.oy * z, w, h);
}
