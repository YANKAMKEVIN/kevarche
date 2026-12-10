import type { StaffRole } from '../core/constants';
import { biomeAt } from '../data/biomes';
import { SPECIES } from '../data/species';
import { ITEMS } from '../data/items';
import type { World } from '../core/world';
import { ANIMAL_SCALE, drawAnimal } from './animals';
import { Camera, TH, TW } from './camera';
import { drawFence } from './fences';
import { drawFlora, floraKind } from './flora';
import { drawItem } from './items';
import { drawOverlays, type Ghost } from './overlay';
import { ctx2d, hash2 } from './paint';
import { drawPerson } from './people';
import { blit, SpriteCache } from './sprites';
import { PAD, paintTerrain } from './terrain';
import { drawEntrance } from './entrance';
import { drawBubble, drawBurst } from './bubbles';
import { FEU_S, drawFeu } from './fete';
import { bubbleAge, digest, emoteFor, moneyText, popScale, type BurstKind } from './emotes';

interface Drawable {
  d: number;
  f: () => void;
}

const ANIMATED = new Set(['bassin', 'jouet', 'fontaine', 'lampe']);

export class Renderer {
  readonly cam = new Camera();
  readonly g: CanvasRenderingContext2D;
  private terrain: HTMLCanvasElement | null = null;
  private terrainKey = '';
  private terrainAt = 0;
  private sprites = new SpriteCache(1.6);
  private animSprites = new SpriteCache(1.5);
  dpr = 1;
  quality: 'haute' | 'basse' = 'haute';
  lastMs = 0;
  private slowFrames = 0;
  ghost: Ghost | null = null;
  /** Premier geste guidé : la carte s'assombrit, sauf ces cases (éclairées). */
  guide: { tiles: [number, number][] } | null = null;
  hover: { x: number; y: number } | null = null;
  selectedEnc = 0;
  selectedAnimal = 0;
  showGrid = false;
  floaters: { x: number; y: number; text: string; t: number; col: string; big?: boolean; lift?: number; amount?: number }[] = [];
  private fxTick = 0;
  /** Gerbes de particules en cours (naissance, arrivée, libération). */
  bursts: { x: number; y: number; kind: BurstKind; t: number }[] = [];
  /** Feux d'artifice de la fête de victoire (t peut être dans le futur : départ différé). */
  feux: { x: number; y: number; col: string; t: number }[] = [];
  /** Humeur récente des visiteurs (ravi ou déçu devant un enclos). */
  moods = new Map<number, { mood: 'ravi' | 'decu'; t: number }>();
  /** Compteurs de diagnostic (tests de bout en bout). */
  fxStats = { floaters: 0, bursts: 0, moods: 0, bubbles: 0 };
  /** Une pièce est apparue depuis la dernière lecture (son discret côté app). */
  coinPending = false;
  /** Gains à faire voler jusqu'à la caisse (position sur la carte et somme), vidés par l'app. */
  coinSpawns: { x: number; y: number; amount: number }[] = [];

  /** Vide la file d'évènements du monde et la transforme en bulles et gerbes. */
  consume(w: World, time: number): void {
    const jumped = w.s.tick - this.fxTick > 40;
    this.fxTick = w.s.tick;
    if (!w.fx.length) return;
    // Avance rapide (des jours d'un coup) : on ne rejoue pas des centaines de bulles en vrac.
    if (jumped) {
      w.fx.length = 0;
      return;
    }
    const d = digest(w.fx);
    w.fx.length = 0;
    for (const f of d.floaters) {
      // Recettes au même endroit coup sur coup : une seule pièce dont la somme grimpe (pas de colonne de « +12 € »).
      const pot = f.amount ? this.floaters.find((o) => o.amount && time - o.t < 0.9 && Math.hypot(o.x - f.x, o.y - f.y) < 1.5) : undefined;
      if (pot && f.amount) {
        pot.amount = (pot.amount ?? 0) + f.amount;
        pot.text = moneyText(pot.amount);
        pot.t = time;
        continue;
      }
      // Deux bulles au même endroit coup sur coup : la nouvelle se pose au-dessus.
      const lift = this.floaters.filter((o) => time - o.t < 0.7 && Math.hypot(o.x - f.x, o.y - f.y) < 1.5).length;
      this.floaters.push({ ...f, t: time, lift });
    }
    if (d.floaters.some((f) => f.text.endsWith('€'))) this.coinPending = true;
    for (const f of d.floaters) if (f.amount) this.coinSpawns.push({ x: f.x, y: f.y, amount: f.amount });
    if (this.coinSpawns.length > 8) this.coinSpawns.splice(0, this.coinSpawns.length - 8);
    for (const b of d.bursts) this.bursts.push({ ...b, t: time });
    for (const m of d.moods) this.moods.set(m.who, { mood: m.mood, t: time });
    this.fxStats.floaters += d.floaters.length;
    this.fxStats.bursts += d.bursts.length;
    this.fxStats.moods += d.moods.length;
    if (this.floaters.length > 14) this.floaters.splice(0, this.floaters.length - 14);
  }

  constructor(readonly canvas: HTMLCanvasElement) {
    this.g = ctx2d(canvas);
  }

  resize(): void {
    this.dpr = Math.min(window.devicePixelRatio || 1, this.quality === 'haute' ? 2 : 1.25);
    const r = this.canvas.getBoundingClientRect();
    this.cam.vw = r.width;
    this.cam.vh = r.height;
    this.canvas.width = Math.round(r.width * this.dpr);
    this.canvas.height = Math.round(r.height * this.dpr);
  }

  attach(w: World): void {
    this.cam.mapW = w.s.w;
    this.cam.mapH = w.s.h;
    this.terrainKey = '';
    this.cam.fit();
  }

  /** Coordonnées écran de l'origine du canevas de terrain. */
  private terrainOrigin(w: World): { x: number; y: number } {
    const p = this.cam.toScreen(0, 0);
    const z = this.cam.zoom;
    return { x: p.x - (PAD + (w.s.h * TW) / 2) * z, y: p.y - PAD * z };
  }

  draw(w: World, time: number): void {
    const t0 = performance.now();
    const g = this.g;
    this.consume(w, time);
    let bubbles = 0;
    const rich = this.quality === 'haute';
    const { cam } = this;
    const z = cam.zoom;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    // Fond : papier aquarelle.
    const bg = g.createLinearGradient(0, 0, 0, cam.vh);
    bg.addColorStop(0, '#f3e9d2');
    bg.addColorStop(1, '#dcd2b4');
    g.fillStyle = bg;
    g.fillRect(0, 0, cam.vw, cam.vh);

    const key = `${w.terrainRev}:${w.pathRev}`;
    if (key !== this.terrainKey && (time - this.terrainAt > 0.12 || !this.terrain)) {
      this.terrain = paintTerrain(w, this.terrain ?? undefined);
      this.terrainKey = key;
      this.terrainAt = time;
    }
    const o = this.terrainOrigin(w);
    if (this.terrain) {
      g.imageSmoothingEnabled = true;
      g.drawImage(this.terrain, o.x, o.y, this.terrain.width * z, this.terrain.height * z);
    }

    const W = w.s.w;
    const H = w.s.h;
    const margin = 90 * z;
    const visible = (sx: number, sy: number): boolean => sx > -margin && sx < cam.vw + margin && sy > -margin * 0.6 && sy < cam.vh + margin * 1.6;

    // Reflets de l'eau et déchets.
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        const p = cam.toScreen(x + 0.5, y + 0.5);
        if (!visible(p.x, p.y)) continue;
        const b = w.s.biome[i];
        if (b === 5 && this.quality === 'haute') {
          const ph = (time * 0.6 + hash2(x, y)) % 1;
          g.strokeStyle = `rgba(240,252,255,${0.5 * Math.sin(ph * Math.PI)})`;
          g.lineWidth = 1.2 * z;
          g.beginPath();
          g.moveTo(p.x - 6 * z + ph * 6 * z, p.y + (hash2(x, y, 2) - 0.5) * 10 * z);
          g.lineTo(p.x + ph * 6 * z, p.y + (hash2(x, y, 2) - 0.5) * 10 * z);
          g.stroke();
        }
        const l = w.s.litter[i] as number;
        if (l > 0) {
          for (let k = 0; k < Math.min(5, l); k++) {
            g.fillStyle = ['#f2f2f2', '#e0583c', '#3c8fd0', '#f2c94c'][k % 4] as string;
            g.fillRect(p.x + (hash2(x, y, k) - 0.5) * 30 * z, p.y + (hash2(x, y, k + 5) - 0.5) * 14 * z, 2.2 * z, 1.6 * z);
          }
        }
      }
    }

    drawOverlays(this, w, 'sol', time);

    const list: Drawable[] = [];
    // Végétation.
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        const f = w.s.flora[i] as number;
        if (!f || w.s.path[i] || w.itemGrid[i]) continue;
        const p = cam.toScreen(x + 0.5, y + 0.5);
        if (!visible(p.x, p.y)) continue;
        const kind = floraKind(f, biomeAt(w.s.biome[i] ?? 0));
        if (!kind) continue;
        const v = Math.floor(hash2(x, y, 11) * 4);
        const jx = (hash2(x, y, 12) - 0.5) * 10;
        const jy = (hash2(x, y, 13) - 0.5) * 5;
        list.push({ d: x + y + 1, f: () => blit(this.g, this.sprites.get(`f:${kind}:${v}`, 90, 90, 45, 80, (gg) => drawFlora(gg, kind, v / 4 + 0.1)), p.x + jx * z, p.y + jy * z, z, v % 2 === 1) });
      }
    }
    // Aménagements.
    for (const it of w.s.items) {
      const p = cam.toScreen(it.x + 0.5, it.y + 0.5);
      if (!visible(p.x, p.y)) continue;
      const anim = ANIMATED.has(it.type);
      list.push({
        d: it.x + it.y + 1,
        f: anim
          ? () => {
              g.save();
              g.translate(p.x, p.y);
              g.scale(z, z);
              drawItem(g, it.type, time);
              g.restore();
            }
          : () => blit(this.g, this.sprites.get(`i:${it.type}`, 110, 110, 55, 95, (gg) => drawItem(gg, it.type, 0)), p.x, p.y, z),
      });
    }
    // Clôtures.
    for (const e of w.s.enclosures) {
      const seg = (x0: number, y0: number, x1: number, y1: number, gate: boolean): void => {
        const a = cam.toScreen(x0, y0);
        const b = cam.toScreen(x1, y1);
        if (!visible((a.x + b.x) / 2, (a.y + b.y) / 2)) return;
        list.push({ d: (x0 + x1) / 2 + (y0 + y1) / 2 + 0.01, f: () => drawFence(g, a.x, a.y, b.x, b.y, e.fence, z, gate) });
      };
      for (let x = e.x; x < e.x + e.w; x++) {
        seg(x, e.y, x + 1, e.y, e.gy === e.y && e.gx === x);
        seg(x, e.y + e.h, x + 1, e.y + e.h, e.gy === e.y + e.h - 1 && e.gx === x);
      }
      for (let y = e.y; y < e.y + e.h; y++) {
        seg(e.x, y, e.x, y + 1, e.gx === e.x && e.gy === y && e.gy !== e.y && e.gy !== e.y + e.h - 1);
        seg(e.x + e.w, y, e.x + e.w, y + 1, e.gx === e.x + e.w - 1 && e.gy === y && e.gy !== e.y && e.gy !== e.y + e.h - 1);
      }
      // Coin avant : poteau final.
      const c = cam.toScreen(e.x + e.w, e.y + e.h);
      list.push({ d: e.x + e.w + e.y + e.h + 0.02, f: () => drawFence(g, c.x, c.y, c.x, c.y, e.fence, z) });
    }
    // Animaux.
    for (const a of w.s.animals) {
      const sp = SPECIES[a.species];
      if (!sp) continue;
      const p = cam.toScreen(a.x, a.y);
      if (!visible(p.x, p.y)) continue;
      const moving = a.idle <= 0;
      const frame = moving ? Math.floor(time * 8 + a.id) % 4 : 0;
      const b = w.biome(Math.floor(a.x), Math.floor(a.y));
      const swim = sp.swims && b === 'eau';
      const baby = a.age < sp.maturity;
      const L = sp.look;
      const s = L.size * ANIMAL_SCALE;
      const bw = Math.ceil((44 * L.bodyLen + 34) * s);
      const bh = Math.ceil((L.legs * 14 + L.bodyH * 12 + L.neck * 10 + 22) * s);
      const spr = this.animSprites.get(`a:${a.species}:${frame}:${swim ? 1 : 0}:${baby ? 1 : 0}`, bw, bh + 10, bw / 2, bh, (gg) => drawAnimal(gg, L, frame / 4, swim, baby));
      const sel = a.id === this.selectedAnimal;
      list.push({
        d: a.x + a.y,
        f: () => {
          if (sel) {
            g.strokeStyle = '#fff4c8';
            g.lineWidth = 2;
            g.beginPath();
            g.ellipse(p.x, p.y, 16 * z * s, 6 * z * s, 0, 0, 7);
            g.stroke();
          }
          blit(g, spr, p.x, p.y, z, a.facing < 0);
          if (a.sick) {
            g.fillStyle = '#d04a3a';
            g.font = `bold ${Math.round(10 * z)}px Nunito, sans-serif`;
            g.textAlign = 'center';
            g.fillText('+', p.x, p.y - bh * z * 0.75);
          }
          if (rich && z >= 0.45) {
            const emo = emoteFor(a.welfare, a.sick);
            const age = emo ? bubbleAge(time, a.id) : -1;
            if (emo && age >= 0) {
              drawBubble(g, p.x + 6 * z * s, p.y - bh * z * 0.72, Math.max(0.85, z), popScale(age), emo);
              bubbles++;
            }
          }
        },
      });
    }
    // Visiteurs et personnel.
    for (const v of w.s.visitors) {
      const p = cam.toScreen(v.x + ((v.look % 5) - 2) * 0.07, v.y + (((v.look >> 3) % 5) - 2) * 0.07);
      if (!visible(p.x, p.y)) continue;
      const phase = v.busy > 0 ? 0 : (time * 3 + v.id * 0.13) % 1;
      const mood = this.moods.get(v.id);
      const mAge = mood ? time - mood.t : -1;
      list.push({
        d: v.x + v.y,
        f: () => {
          this.person(p.x, p.y, z, v.look, phase, undefined, v.look % 4 === 0);
          if (mood && mAge < 1.8) {
            drawBubble(g, p.x + 3 * z, p.y - 30 * z, z * 0.85, popScale(mAge, 1.8), mood.mood);
            bubbles++;
          }
        },
      });
    }
    for (const m of w.s.staff) {
      const p = cam.toScreen(m.x, m.y);
      if (!visible(p.x, p.y)) continue;
      const phase = m.busy > 0 ? 0 : (time * 3 + m.id * 0.2) % 1;
      list.push({ d: m.x + m.y, f: () => this.person(p.x, p.y, z, m.id * 37, phase, m.role) });
    }
    // Entrée.
    const ey = Math.floor(w.s.entrance / W);
    const ep = cam.toScreen(0.5, ey + 0.5);
    list.push({ d: ey + 1.2, f: () => drawEntrance(g, ep.x, ep.y, z, w.s.parkName) });

    list.sort((a, b) => a.d - b.d);
    for (const d of list) d.f();

    drawOverlays(this, w, 'ciel', time);

    // Gerbes (naissance, arrivée, libération).
    this.bursts = this.bursts.filter((b) => time - b.t < 1.1);
    for (const b of this.bursts) {
      const p = cam.toScreen(b.x, b.y);
      drawBurst(g, p.x, p.y, z, b.kind, time - b.t);
    }
    // Feux d'artifice de la fête de victoire, par-dessus tout le reste.
    this.feux = this.feux.filter((f) => time - f.t < FEU_S);
    for (const f of this.feux) {
      if (time < f.t) continue;
      const p = cam.toScreen(f.x, f.y);
      drawFeu(g, p.x, p.y, z, f.col, time - f.t);
    }
    if (this.moods.size > 60) for (const [k, m] of this.moods) if (time - m.t > 2) this.moods.delete(k);

    // Bulles flottantes (+ €, naissances…) : rebond à l'apparition, puis montée et fondu.
    this.floaters = this.floaters.filter((f) => time - f.t < 2.2);
    for (const f of this.floaters) {
      const p = cam.toScreen(f.x, f.y);
      const age = time - f.t;
      const pop = age < 0.35 ? popScale(age, 2.2) : 1;
      g.globalAlpha = Math.max(0, Math.min(1, (2.2 - age) / 0.6));
      g.font = `800 ${Math.round((f.big ? 17 : 13) * Math.max(0.8, z) * pop)}px Nunito, sans-serif`;
      g.textAlign = 'center';
      g.lineWidth = 3;
      g.strokeStyle = 'rgba(40,28,16,0.6)';
      const fy = p.y - 30 * z - age * 18 - (f.lift ?? 0) * 17 * Math.max(0.8, z);
      g.strokeText(f.text, p.x, fy);
      g.fillStyle = f.col;
      g.fillText(f.text, p.x, fy);
      g.globalAlpha = 1;
    }

    this.fxStats.bubbles = bubbles;
    this.lastMs = performance.now() - t0;
    if (this.lastMs > 28) this.slowFrames++;
    else this.slowFrames = Math.max(0, this.slowFrames - 1);
    if (this.slowFrames > 40 && this.quality === 'haute') {
      this.quality = 'basse';
      this.resize();
    }
  }

  private person(x: number, y: number, z: number, look: number, phase: number, role?: StaffRole, child = false): void {
    const frame = Math.floor(phase * 4);
    const spr = this.sprites.get(`p:${role ?? 'v'}:${role ? 0 : look % 211}:${frame}:${child ? 1 : 0}`, 22, 34, 11, 30, (gg) => drawPerson(gg, look, frame / 4, role, child));
    blit(this.g, spr, x, y, z);
  }

  /** Nombre d'éléments en cache (diagnostic). */
  get cacheSize(): number {
    return this.sprites.size + this.animSprites.size;
  }

  /** Point écran → case de la carte. */
  pick(sx: number, sy: number): { x: number; y: number } {
    const t = this.cam.toTile(sx, sy);
    return { x: Math.floor(t.x), y: Math.floor(t.y) };
  }

  /** Animal le plus proche du point écran (rayon en px). */
  pickAnimal(w: World, sx: number, sy: number): number {
    let best = 0;
    let bd = 26 * Math.max(0.7, this.cam.zoom);
    for (const a of w.s.animals) {
      const p = this.cam.toScreen(a.x, a.y);
      const sp = SPECIES[a.species];
      const d = Math.hypot(p.x - sx, p.y - (sy + 8 * this.cam.zoom * (sp?.look.size ?? 1)));
      if (d < bd) {
        bd = d;
        best = a.id;
      }
    }
    return best;
  }

  /** Hauteur à l'écran d'un aménagement (pour le survol). */
  static itemLabel(type: string): string {
    return ITEMS[type]?.name ?? type;
  }
}

export { TH, TW };
