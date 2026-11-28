/** Projection isométrique et caméra (position en cases, zoom). */
export const TW = 64;
export const TH = 32;

export class Camera {
  x = 0;
  y = 0;
  zoom = 1;
  vw = 800;
  vh = 600;
  mapW = 32;
  mapH = 32;

  /** Coordonnées écran (CSS px) du point de carte (tx, ty). */
  toScreen(tx: number, ty: number): { x: number; y: number } {
    const z = this.zoom;
    return {
      x: ((tx - ty) - (this.x - this.y)) * (TW / 2) * z + this.vw / 2,
      y: ((tx + ty) - (this.x + this.y)) * (TH / 2) * z + this.vh / 2,
    };
  }

  /** Point de carte sous un point écran. */
  toTile(sx: number, sy: number): { x: number; y: number } {
    const z = this.zoom;
    const a = (sx - this.vw / 2) / ((TW / 2) * z) + (this.x - this.y);
    const b = (sy - this.vh / 2) / ((TH / 2) * z) + (this.x + this.y);
    return { x: (a + b) / 2, y: (b - a) / 2 };
  }

  clamp(): void {
    this.zoom = Math.max(0.35, Math.min(2.6, this.zoom));
    this.x = Math.max(-2, Math.min(this.mapW + 2, this.x));
    this.y = Math.max(-2, Math.min(this.mapH + 2, this.y));
  }

  zoomAt(factor: number, sx: number, sy: number): void {
    const before = this.toTile(sx, sy);
    this.zoom *= factor;
    this.clamp();
    const after = this.toTile(sx, sy);
    this.x += before.x - after.x;
    this.y += before.y - after.y;
    this.clamp();
  }

  pan(dx: number, dy: number): void {
    const z = this.zoom;
    const a = -dx / ((TW / 2) * z);
    const b = -dy / ((TH / 2) * z);
    this.x += (a + b) / 2;
    this.y += (b - a) / 2;
    this.clamp();
  }

  /** Cadre toute la carte dans la vue. */
  fit(): void {
    this.x = this.mapW / 2;
    this.y = this.mapH / 2;
    const zx = this.vw / ((this.mapW + this.mapH) * (TW / 2) * 1.02);
    const zy = this.vh / ((this.mapW + this.mapH) * (TH / 2) * 1.12);
    this.zoom = Math.min(zx, zy);
    this.clamp();
  }
}
