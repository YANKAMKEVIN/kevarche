import { Audio } from '../audio/audio';
import { botStep } from '../core/bot';
import * as C from '../core/commands';
import { TICKS_PER_DAY, TICKS_PER_SECOND } from '../core/constants';
import { loadFromSlot, loadProgress, saveProgress, saveToSlot, SaveError, type Slot } from '../core/save';
import { medalFor } from '../core/objectives';
import { newGame, runDays, tick } from '../core/sim';
import { World } from '../core/world';
import { Renderer } from '../render/renderer';
import { Coach } from '../ui/coach';
import { $ } from '../ui/dom';
import { Hud } from '../ui/hud';
import { CoinFlights, shouldFly } from '../ui/coins';
import { Panels } from '../ui/panels';
import { Screens } from '../ui/screens';
import { Toolbar } from '../ui/toolbar';
import { safeStore } from './storage';
import { guideAccompli, guideStep, guideTrace } from './guide';
import { bindInput } from './input';
import { ToolController } from './tools';
import type { ActionRetour, EtatRetour } from '../native/retour';
import { type FeteEnCours, lancerFete } from './fete';
import { Ouverture } from './ouverture';

const SPEEDS = [0, 1, 3, 8];

/** Chef d'orchestre : boucle de jeu, écrans, entrées, sauvegardes. */
export class App {
  world: World;
  readonly renderer: Renderer;
  readonly audio = new Audio();
  readonly store = safeStore();
  readonly hud = new Hud();
  /** Pièces qui volent de la carte jusqu'au compteur de trésorerie. */
  readonly coins = new CoinFlights(
    () => this.hud.root.querySelector('[data-testid="chip-money"]'),
    () => this.hud.bumpMoney(),
  );
  readonly toolbar: Toolbar;
  readonly panels: Panels;
  readonly screens: Screens;
  readonly tools: ToolController;
  readonly coach = new Coach();
  speed = 1;
  playing = false;
  autoplay = false;
  private acc = 0;
  private last = 0;
  private lastCoin = 0;
  private lastDay = -1;
  private uiTimer = 0;
  private demo = true;
  private endShown = false;
  /** Fête de victoire en cours (banderole, feux), avant la carte. */
  private fete: FeteEnCours | null = null;
  private ouverture: Ouverture | null = null;
  /** Premier geste guidé : fait une fois pour toutes (drapeau de la progression). */
  private guideFait: boolean;
  private guideDepart = { allees: 0, enclos: 0 };

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new Renderer(canvas);
    this.world = this.demoWorld();
    this.tools = new ToolController(() => this.world);
    this.toolbar = new Toolbar(() => this.world);
    this.panels = new Panels(() => this.world);
    this.screens = new Screens(this.store, () => loadProgress(this.store));
    this.guideFait = loadProgress(this.store).guide;
    const ui = $('#ui');
    ui.append(this.coins.layer, this.hud.root, this.panels.root, this.toolbar.root, this.coach.root, this.screens.root);
    this.audio.setMuted(this.store.getItem('kevarche.muted') === '1');
    this.hud.setMuted(this.audio.muted);
    this.wire();
    bindInput(canvas, this.renderer.cam, {
      toolActive: () => this.playing && this.tools.active,
      down: (x, y) => { this.finirOuverture(); this.tools.down(this.cell(x, y)); },
      move: (x, y) => this.tools.move(this.cell(x, y)),
      up: (x, y) => this.tools.up(this.cell(x, y)),
      tap: (x, y) => this.tap(x, y),
      hover: (x, y) => this.hover(x, y),
      key: (k) => this.key(k),
    });
    window.addEventListener('resize', () => this.renderer.resize());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.playing) this.save('auto');
    });
    this.renderer.resize();
    this.renderer.attach(this.world);
    this.renderer.cam.zoom *= 1.6;
    this.screens.title();
    requestAnimationFrame((t) => this.frame(t));
  }

  /** Réserve de démonstration derrière l'écran titre (jouée par le bot). */
  private demoWorld(): World {
    const w = newGame('okavi', 2026, 'Kevarche');
    runDays(w, 9, botStep);
    return w;
  }

  private wire(): void {
    this.hud.onSpeed = (s) => this.setSpeed(s);
    this.hud.onMenu = () => {
      this.setSpeed(0);
      this.screens.pause();
    };
    this.hud.onMute = () => {
      this.audio.setMuted(!this.audio.muted);
      this.store.setItem('kevarche.muted', this.audio.muted ? '1' : '0');
      this.hud.setMuted(this.audio.muted);
    };
    this.hud.onRescue = () => this.panels.open({ kind: 'rescue' });
    this.hud.onDeclineRescue = () => this.result(C.declineRescue(this.world));
    this.toolbar.onTool = (t) => {
      this.tools.set(t);
      this.renderer.showGrid = t.kind !== 'inspect';
      if (t.kind !== 'inspect') this.panels.close();
      this.audio.click();
    };
    this.toolbar.onPanel = (c) => {
      if (c === 'personnel' || c === 'recherche' || c === 'finances') this.panels.open({ kind: c });
      this.audio.click();
    };
    this.panels.onResult = (r, ok) => this.result(r, ok);
    this.panels.onClose = () => {
      this.renderer.selectedEnc = 0;
      this.renderer.selectedAnimal = 0;
    };
    this.tools.onError = (m) => {
      this.hud.toast(m, 'mauvais');
      this.audio.error();
    };
    this.tools.onDone = () => this.audio.build();
    this.screens.onNew = (sc, name) => this.start(newGame(sc, Date.now() % 100000, name));
    this.screens.onLoad = (slot) => this.load(slot);
    this.screens.onSave = (slot) => this.save(slot);
    this.screens.onResume = () => {
      this.screens.hide();
      this.setSpeed(1);
    };
    this.screens.onQuit = () => {
      this.save('auto');
      this.playing = false;
      this.demo = true;
      this.world = this.demoWorld();
      this.renderer.attach(this.world);
      this.renderer.cam.zoom *= 1.6;
      document.body.classList.remove('playing');
      this.screens.title();
    };
    this.screens.onContinueFree = () => {
      this.screens.hide();
      this.setSpeed(1);
    };
  }

  start(w: World): void {
    this.fete?.finir();
    this.world = w;
    this.demo = false;
    this.playing = true;
    this.endShown = w.s.victory || w.s.gameOver;
    this.lastDay = w.day;
    this.guideDepart = this.chantier(w);
    this.renderer.attach(w);
    // Travelling d'ouverture : de la vue d'ensemble vers l'entrée, en plan rapproché sur téléphone.
    const reduit = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.ouverture = Ouverture.lancer(this.renderer.cam, Math.floor(w.s.entrance / w.s.w), w.s.enclosures, reduit, performance.now());
    w.listeners.push((e) => {
      this.hud.toast(e);
      if (e.text.startsWith('Naissance')) this.audio.birth();
      else if (e.tone === 'bon') this.audio.good();
    });
    this.panels.close();
    this.toolbar.select('main');
    this.screens.hide();
    document.body.classList.add('playing');
    this.setSpeed(1);
    this.hud.update(w);
  }

  setSpeed(s: number): void {
    this.speed = s;
    this.hud.speed = s;
    this.hud.update(this.world);
  }

  result(r: C.Result, ok?: string): void {
    if (!r.ok) {
      this.hud.toast(r.reason, 'mauvais');
      this.audio.error();
    } else {
      if (ok) this.hud.toast(ok, 'bon');
      this.audio.click();
    }
    this.hud.update(this.world);
  }

  save(slot: Slot): void {
    try {
      saveToSlot(this.store, slot, this.world);
      if (slot !== 'auto') this.hud.toast('Partie sauvegardée.', 'bon');
    } catch {
      this.hud.toast('Impossible de sauvegarder (stockage plein ?).', 'mauvais');
    }
  }

  load(slot: Slot): void {
    try {
      const res = loadFromSlot(this.store, slot);
      if (!res) return;
      this.start(res.world);
      if (res.fromBackup) this.hud.toast('Sauvegarde abîmée : la copie de secours a été chargée.', 'mauvais');
    } catch (e) {
      this.hud.toast(e instanceof SaveError ? e.message : 'Sauvegarde illisible.', 'mauvais');
    }
  }

  private cell(sx: number, sy: number): [number, number] {
    const p = this.renderer.pick(sx, sy);
    return [p.x, p.y];
  }

  private hover(sx: number, sy: number): void {
    if (!this.playing) return;
    const [x, y] = this.cell(sx, sy);
    if (this.tools.active) this.tools.hover([x, y]);
    this.renderer.hover = this.world.inside(x, y) ? { x, y } : null;
  }

  private tap(sx: number, sy: number): void {
    if (!this.playing) return;
    const w = this.world;
    const aid = this.renderer.pickAnimal(w, sx, sy);
    if (aid) {
      const a = w.s.animals.find((o) => o.id === aid);
      if (a) {
        this.renderer.selectedAnimal = aid;
        this.renderer.selectedEnc = a.enc;
        this.panels.open({ kind: 'enc', id: a.enc, animal: aid });
        this.audio.click();
        return;
      }
    }
    const [x, y] = this.cell(sx, sy);
    const it = w.itemAt(x, y);
    const e = w.encAt(x, y);
    if (it && !it.enc) {
      this.panels.open({ kind: 'item', id: it.id });
    } else if (e) {
      this.renderer.selectedEnc = e.id;
      this.renderer.selectedAnimal = 0;
      this.panels.open({ kind: 'enc', id: e.id });
    } else this.panels.close();
    this.audio.click();
  }

  private key(k: string): void {
    if (!this.playing) return;
    if (k === ' ') this.setSpeed(this.speed === 0 ? 1 : 0);
    else if (k === '1' || k === '2' || k === '3') this.setSpeed(Number(k));
    else if (k === 'Escape') {
      if (this.tools.active) this.toolbar.select('main');
      else this.panels.close();
    }
  }

  private chantier(w: World): { allees: number; enclos: number } {
    let allees = 0;
    for (const p of w.s.path) allees += p;
    return { allees, enclos: w.s.enclosures.length };
  }

  /** Termine le travelling d'ouverture (toucher sur la carte, premier tracé guidé). */
  finirOuverture(): void {
    this.ouverture?.finir(this.renderer.cam);
    this.ouverture = null;
  }

  /** Premier geste guidé : place la main et la cible, ou les retire une fois le geste fait. */
  private guider(): void {
    const w = this.world;
    if (this.playing && !this.guideFait && guideAccompli(this.guideDepart, this.chantier(w))) {
      this.guideFait = true;
      try {
        saveProgress(this.store, { ...loadProgress(this.store), guide: true });
      } catch {
        /* stockage plein : le guidage reviendra, rien de grave */
      }
    }
    const step = this.playing ? guideStep({ fait: this.guideFait, ecran: this.screens.current, panneau: !!this.panels.current, cat: this.toolbar.cat, outil: this.tools.tool.kind }) : null;
    const trace = step === 'tracer' ? guideTrace({ w: w.s.w, h: w.s.h, entrance: w.s.entrance, isPath: (x, y) => w.isPath(x, y), buildable: (x, y) => w.free(x, y) && w.walkable(x, y) }) : null;
    if (!step || (step === 'tracer' && !trace)) {
      this.coach.hide();
      this.renderer.guide = null;
      return;
    }
    const plancher = this.toolbar.root.getBoundingClientRect().top;
    if (trace) this.finirOuverture();
    if (trace) {
      const cam = this.renderer.cam;
      const fin = trace.cells[trace.cells.length - 1] as [number, number];
      this.renderer.guide = { tiles: trace.cells };
      this.coach.show(step, plancher, { from: cam.toScreen(trace.from[0] + 0.5, trace.from[1] + 0.5), to: cam.toScreen(fin[0] + 0.5, fin[1] + 0.5) });
    } else {
      this.renderer.guide = { tiles: [] };
      this.coach.show(step, plancher);
    }
  }

  /** Ce que voit le joueur (bouton retour du téléphone, voir native/retour.ts). */
  etatRetour(): EtatRetour {
    return { ecran: this.screens.current, panneau: !!this.panels.current, outil: this.tools.active };
  }

  /** Applique l'action du bouton retour (sauf « quitter », gérée par le pont natif). */
  retour(a: ActionRetour): void {
    if (a === 'ecran') this.screens.retour();
    else if (a === 'titre') this.screens.onQuit();
    else if (a === 'fermer') this.panels.close();
    else if (a === 'outil') this.toolbar.select('main');
    else if (a === 'pause') this.hud.onMenu();
  }

  /** L'appli passe derrière (true) ou revient (false) : réserve en pause, son coupé, partie sauvegardée. */
  veille(active: boolean): void {
    this.audio.veille(active);
    if (!active || !this.playing) return;
    this.tools.cancel();
    if (this.screens.current === 'jeu') this.hud.onMenu();
    this.save('auto');
  }

  /** Simule plusieurs jours d'un coup (tests de bout en bout). */
  turbo(days: number): void {
    runDays(this.world, days, (w) => {
      if (this.autoplay) botStep(w);
    });
    this.hud.update(this.world);
  }

  /** Les gains de la carte s'envolent vers la caisse (pas en pause, en avance rapide ni en mouvements réduits). */
  private flyCoins(sp: number): void {
    const spawns = this.renderer.coinSpawns;
    if (!spawns.length) return;
    this.renderer.coinSpawns = [];
    if (!this.playing || this.demo) return;
    const cam = this.renderer.cam;
    const r = this.renderer.canvas.getBoundingClientRect();
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    for (const c of spawns) {
      const p = cam.toScreen(c.x, c.y);
      const from = { x: r.x + p.x, y: r.y + p.y - 30 * cam.zoom };
      if (shouldFly(from, innerWidth, innerHeight, sp, reduced)) this.coins.launch(from, c.amount);
    }
  }

  private frame(now: number): void {
    const dt = Math.min(0.1, (now - (this.last || now)) / 1000);
    this.last = now;
    const w = this.world;
    const sp = this.demo ? 1 : SPEEDS[this.speed] ?? 1;
    if ((this.playing || this.demo) && sp > 0 && !w.s.gameOver) {
      this.acc += dt * TICKS_PER_SECOND * sp;
      let n = 0;
      while (this.acc >= 1 && n < 400) {
        tick(w);
        this.acc -= 1;
        n++;
        if (w.day !== this.lastDay) {
          this.lastDay = w.day;
          if (this.autoplay || this.demo) botStep(w);
          if (this.playing) this.save('auto');
        }
      }
      if (this.acc > 50) this.acc = 0;
    }
    if (this.demo) {
      const cam = this.renderer.cam;
      cam.x = w.s.w * 0.32 + Math.sin(now / 9000) * 4;
      cam.y = w.s.h * 0.5 + Math.cos(now / 11000) * 3;
    }
    if (this.ouverture && !this.ouverture.avance(this.renderer.cam, now)) this.ouverture = null;
    this.renderer.ghost = this.tools.ghost;
    this.guider();
    this.renderer.draw(w, now / 1000);
    this.flyCoins(sp);
    if (this.renderer.coinPending) {
      this.renderer.coinPending = false;
      if (this.playing && sp <= 1 && now - this.lastCoin > 1400) {
        this.lastCoin = now;
        this.audio.coin();
      }
    }
    this.audio.ambience(now / 1000, w.hour > 6 && w.hour < 20 && this.playing);
    this.uiTimer += dt;
    if (this.playing && this.uiTimer > 0.25) {
      this.uiTimer = 0;
      this.hud.update(w);
      this.panels.refresh();
      this.checkEnd();
    }
    requestAnimationFrame((t) => this.frame(t));
  }

  private checkEnd(): void {
    const w = this.world;
    if (this.endShown || (!w.s.victory && !w.s.gameOver)) return;
    this.endShown = true;
    if (w.s.victory && w.scenario.goldDays) {
      const p = loadProgress(this.store);
      const medal = medalFor(w.scenario.goldDays, w.s.victoryDay);
      const rank = { or: 3, argent: 2, bronze: 1 } as Record<string, number>;
      if ((rank[p.done[w.scenario.id] ?? ''] ?? 0) < (rank[medal] ?? 0)) p.done[w.scenario.id] = medal;
      saveProgress(this.store, p);
    }
    this.setSpeed(0);
    this.save('auto');
    if (!w.s.victory) return this.screens.end(w);
    this.fete = lancerFete(w, this.renderer, this.audio, () => {
      this.fete = null;
      if (this.world === w) this.screens.end(w);
    });
  }

  /** Résumé pour les tests automatisés. */
  summary(): Record<string, unknown> {
    const s = this.world.s;
    return { day: this.world.day, money: Math.round(s.money), pc: s.pc, rep: s.reputation, animals: s.animals.length, enclosures: s.enclosures.length, visitors: s.stats.visitorsTotal, victory: s.victory, gameOver: s.gameOver, scenario: s.scenario, park: s.parkName, quality: this.renderer.quality, lastMs: this.renderer.lastMs, playing: this.playing, fete: this.fete !== null, ticksPerDay: TICKS_PER_DAY, guide: this.coach.step, guideFait: this.guideFait };
  }
}

