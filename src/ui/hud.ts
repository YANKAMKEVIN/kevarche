import { SPECIES } from '../data/species';
import { goalProgress } from '../core/objectives';
import type { LogEntry } from '../core/state';
import type { World } from '../core/world';
import { $, bar, clear, euro, fmt, h } from './dom';
import { icon } from './icons';

/** Symbole qui double la couleur d'un message (bon, mauvais). */
export const TON: Record<LogEntry['tone'], string> = { info: '', bon: '✓', mauvais: '⚠' };

/** Barre du haut, objectifs, notifications et bandeau de sauvetage. */
export class Hud {
  readonly root = h('div', { class: 'hud' });
  private top = h('div', { class: 'topbar' });
  private goals = h('div', { class: 'goals', 'data-testid': 'goals' });
  private toasts = h('div', { class: 'toasts' });
  private rescue = h('div', { class: 'rescue hidden', 'data-testid': 'rescue' });
  private chips: Record<string, HTMLElement> = {};
  private speedBtns: HTMLButtonElement[] = [];
  goalsOpen = window.innerWidth > 700;
  private goalsSig = '';
  onSpeed: (s: number) => void = () => {};
  onMenu: () => void = () => {};
  onRescue: () => void = () => {};
  onDeclineRescue: () => void = () => {};
  onMute: () => void = () => {};
  speed = 1;
  private lastMoney = -Infinity;
  private bumpAt = -Infinity;

  constructor() {
    const chip = (k: string, ic: string, title: string): HTMLElement => {
      const el = h('div', { class: `chip chip-${k}`, title, 'data-testid': `chip-${k}` }, h('span', { html: icon(ic) }), h('b', {}, '—'));
      this.chips[k] = el;
      return el;
    };
    const speeds = h('div', { class: 'speeds' });
    (['pause', 'play', 'ff', 'fff'] as const).forEach((ic, i) => {
      const b = h('button', { class: 'speed', title: ['Pause', 'Vitesse normale', 'Rapide', 'Très rapide'][i], 'data-testid': `speed-${i}`, html: icon(ic), onclick: () => this.onSpeed(i) });
      this.speedBtns.push(b);
      speeds.append(b);
    });
    this.top.append(
      h('div', { class: 'brand' }, h('b', { class: 'park' }, ''), h('small', { class: 'scen-name' }, ''), h('small', { class: 'brand-date', 'data-testid': 'brand-date' }, '')),
      h('div', { class: 'chips' }, chip('money', 'argent', 'Trésorerie'), chip('pc', 'feuille', 'Points de conservation'), chip('rep', 'etoile', 'Réputation'), chip('vis', 'visiteurs', 'Visiteurs présents'), chip('date', 'calendrier', 'Date')),
      speeds,
      h('button', { class: 'iconbtn mute', title: 'Son', 'data-testid': 'mute', html: icon('son'), onclick: () => this.onMute() }),
      h('button', { class: 'iconbtn', title: 'Menu', 'data-testid': 'menu', html: icon('menu'), onclick: () => this.onMenu() }),
    );
    this.root.append(this.top, this.goals, this.rescue, this.toasts);
  }

  setMuted(m: boolean): void {
    const b = this.top.querySelector('.mute');
    if (b) b.innerHTML = icon(m ? 'muet' : 'son');
  }

  update(w: World): void {
    const s = w.s;
    ($('.hud .park') as HTMLElement).textContent = s.parkName;
    ($('.hud .scen-name') as HTMLElement).textContent = w.scenario.name;
    const set = (k: string, v: string, warn = false): void => {
      const el = this.chips[k];
      if (!el) return;
      const b = el.querySelector('b');
      if (b && b.textContent !== v) b.textContent = v;
      el.classList.toggle('warn', warn);
    };
    const last = s.finance.at(-1);
    set('money', euro(s.money), s.money < 0);
    if (last) this.chips.money?.setAttribute('title', `Trésorerie — hier : +${euro(last.income)} / −${euro(last.expense)}`);
    set('pc', fmt(s.pc));
    set('rep', `${fmt(s.reputation, 1)} ★`);
    set('vis', fmt(s.visitors.length));
    const date = `J${w.day + 1} · ${w.season} · ${Math.floor(w.hour)} h`;
    set('date', date);
    const bd = $('.hud .brand-date') as HTMLElement | null;
    if (bd && bd.textContent !== date) bd.textContent = date;
    // Le compteur rebondit quand l'argent rentre (le gain « arrive » dans la caisse).
    const money = this.chips.money;
    if (money && s.money > this.lastMoney + 0.5 && this.lastMoney > -Infinity && performance.now() - this.bumpAt > 1200) {
      this.bumpAt = performance.now();
      money.classList.remove('bump');
      void money.offsetWidth;
      money.classList.add('bump');
    }
    this.lastMoney = s.money;
    this.speedBtns.forEach((b, i) => b.classList.toggle('on', i === this.speed));
    this.renderGoals(w);
    this.renderRescue(w);
  }

  private renderGoals(w: World): void {
    const goals = w.scenario.goals;
    if (!goals.length) {
      this.goalsSig = '';
      clear(this.goals);
      this.goals.classList.add('hidden');
      return;
    }
    const prog = goals.map((g) => goalProgress(w, g));
    // On ne reconstruit que si l'affichage change : un bouton recréé quatre fois par seconde
    // perdrait le toucher commencé juste avant.
    const sig = `${w.scenario.id}:${this.goalsOpen}:${goals.map((_, i) => `${w.s.goalsDone[i] ? 1 : 0}${prog[i]?.text}${Math.round(((prog[i]?.value ?? 0) / (prog[i]?.target || 1)) * 100)}`).join('|')}`;
    if (sig === this.goalsSig) return;
    this.goalsSig = sig;
    clear(this.goals);
    this.goals.classList.remove('hidden');
    const done = goals.filter((_, i) => w.s.goalsDone[i]).length;
    this.goals.append(
      h('button', { class: 'goals-head', 'data-testid': 'goals-head', 'aria-expanded': String(this.goalsOpen), onclick: () => ((this.goalsOpen = !this.goalsOpen), this.renderGoals(w)) }, h('span', { html: icon('cible') }), h('b', {}, `Objectifs ${done}/${goals.length}`), h('i', {}, this.goalsOpen ? '−' : '+')),
    );
    if (!this.goalsOpen) return;
    goals.forEach((_, i) => {
      const p = prog[i];
      if (!p) return;
      const ok = w.s.goalsDone[i] === true;
      this.goals.append(h('div', { class: `goal${ok ? ' ok' : ''}` }, h('div', { class: 'goal-l' }, h('span', {}, ok ? '✓' : '○'), h('em', {}, p.label)), ok ? null : bar(p.value, p.target, 'moyen'), h('small', {}, ok ? 'Atteint' : p.text)));
    });
  }

  private renderRescue(w: World): void {
    const r = w.s.rescue;
    this.rescue.classList.toggle('hidden', !r);
    if (!r) return;
    const sp = SPECIES[r.species];
    const key = `${r.species}:${r.until}`;
    if (this.rescue.dataset.key === key) return;
    this.rescue.dataset.key = key;
    clear(this.rescue).append(
      h('span', { class: 'pulse', html: icon('coeur') }),
      h('div', {}, h('b', {}, 'Appel à l’aide'), h('small', {}, `${r.count > 1 ? `${r.count} ${sp?.plural.toLowerCase()}` : `Un ${sp?.name.toLowerCase()}`} cherche un refuge (encore ${Math.max(0, r.until - w.day)} j).`)),
      h('button', { class: 'btn small', 'data-testid': 'rescue-accept', onclick: () => this.onRescue() }, 'Accueillir'),
      h('button', { class: 'btn small ghost', 'data-testid': 'rescue-decline', onclick: () => this.onDeclineRescue() }, 'Refuser'),
    );
  }

  /** Une pièce volante arrive dans la caisse : le compteur rebondit (sans attendre la mise à jour du HUD). */
  bumpMoney(): void {
    const money = this.chips.money;
    if (!money || performance.now() - this.bumpAt < 220) return;
    this.bumpAt = performance.now();
    money.classList.remove('bump');
    void money.offsetWidth;
    money.classList.add('bump');
  }

  toast(e: LogEntry | string, tone: LogEntry['tone'] = 'info'): void {
    const text = typeof e === 'string' ? e : e.text;
    const t = typeof e === 'string' ? tone : e.tone;
    // Le ton n'est pas porté par la seule couleur du liseré : un symbole l'accompagne.
    const el = h('div', { class: `toast ${t}` }, TON[t] ? h('b', { class: 'toast-ico' }, TON[t]) : null, text);
    this.toasts.append(el);
    while (this.toasts.children.length > 4) this.toasts.firstElementChild?.remove();
    setTimeout(() => el.classList.add('out'), 4200);
    setTimeout(() => el.remove(), 4800);
  }
}
