/** Sons procéduraux : clics d'interface, carillons, ambiance d'oiseaux. */
export class Audio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  muted = false;
  private nextBird = 0;

  private ensure(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.35;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }

  /** Appli en arrière-plan : le contexte audio est suspendu, puis repris au retour. */
  veille(active: boolean): void {
    if (!this.ctx) return;
    if (active) void this.ctx.suspend();
    else void this.ctx.resume();
  }

  setMuted(m: boolean): void {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.35;
  }

  private tone(freq: number, dur: number, type: OscillatorType = 'sine', vol = 0.3, slide = 0, delay = 0): void {
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  click(): void {
    this.tone(880, 0.06, 'triangle', 0.12);
  }
  build(): void {
    this.tone(220, 0.12, 'square', 0.06, -80);
    this.tone(330, 0.1, 'triangle', 0.08, 0, 0.04);
  }
  error(): void {
    this.tone(200, 0.18, 'sawtooth', 0.06, -60);
  }
  good(): void {
    [523, 659, 784].forEach((f, i) => this.tone(f, 0.25, 'sine', 0.12, 0, i * 0.09));
  }
  /** Pièce discrète (gain à l'entrée ou en boutique). */
  coin(): void {
    this.tone(1568, 0.07, 'triangle', 0.05);
    this.tone(2093, 0.12, 'triangle', 0.045, 0, 0.06);
  }
  /** Fanfare de la fête de victoire : un arpège qui monte, puis un pétillement par feu d'artifice. */
  fete(delais: readonly number[]): void {
    [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.45, 'triangle', 0.1, 0, i * 0.12));
    delais.forEach((d, i) => this.tone(1800 + (i % 4) * 220, 0.14, 'sine', 0.05, -900, d + 0.35));
  }
  birth(): void {
    [659, 784, 988, 1319].forEach((f, i) => this.tone(f, 0.35, 'sine', 0.1, 0, i * 0.11));
  }

  /** Gazouillis aléatoires (appelé à chaque image ; joue de temps en temps). */
  ambience(time: number, day: boolean): void {
    if (this.muted || !this.ctx || !day || time < this.nextBird) return;
    this.nextBird = time + 2 + Math.random() * 6;
    const base = 2200 + Math.random() * 1600;
    const n = 2 + Math.floor(Math.random() * 4);
    for (let k = 0; k < n; k++) this.tone(base + Math.random() * 400, 0.07, 'sine', 0.025, 600, k * 0.09);
  }
}
