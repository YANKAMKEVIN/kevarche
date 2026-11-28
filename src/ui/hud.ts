import { SPECIES } from '../data/species';
import { goalProgress } from '../core/objectives';
import type { LogEntry } from '../core/state';
import type { World } from '../core/world';
import { $, bar, clear, euro, fmt, h } from './dom';
import { icon } from './icons';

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
  onSpeed: (s: number) => void = () => {};
  onMenu: () => void = () => {};
  onRescue: () => void = () => {};
  onDeclineRescue: () => void = () => {};
  onMute: () => void = () => {};
  speed = 1;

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
      h('div', { class: 'brand' }, h('b', { class: 'park' }, ''), h('small', { class: 'scen-name' }, '')),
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
    set('date', `J${w.day + 1} · ${w.season} · ${Math.floor(w.hour)} h`);
    this.speedBtns.forEach((b, i) => b.classList.toggle('on', i === this.speed));
    this.renderGoals(w);
    this.renderRescue(w);
  }

  private renderGoals(w: World): void {
    const goals = w.scenario.goals;
    clear(this.goals);
    if (!goals.length) {
      this.goals.classList.add('hidden');
      return;
    }
    this.goals.classList.remove('hidden');
    const done = goals.filter((_, i) => w.s.goalsDone[i]).length;
    this.goals.append(
      h('button', { class: 'goals-head', onclick: () => ((this.goalsOpen = !this.goalsOpen), this.renderGoals(w)) }, h('span', { html: icon('cible') }), h('b', {}, `Objectifs ${done}/${goals.length}`), h('i', {}, this.goalsOpen ? '−' : '+')),
    );
    if (!this.goalsOpen) return;
    goals.forEach((g, i) => {
      const p = goalProgress(w, g);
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
      h('button', { class: 'btn small ghost', onclick: () => this.onDeclineRescue() }, 'Refuser'),
    );
  }

  toast(e: LogEntry | string, tone: LogEntry['tone'] = 'info'): void {
    const text = typeof e === 'string' ? e : e.text;
    const t = typeof e === 'string' ? tone : e.tone;
    const el = h('div', { class: `toast ${t}` }, text);
    this.toasts.append(el);
    while (this.toasts.children.length > 4) this.toasts.firstElementChild?.remove();
    setTimeout(() => el.classList.add('out'), 4200);
    setTimeout(() => el.remove(), 4800);
  }
}
