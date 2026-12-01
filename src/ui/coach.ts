/**
 * Main fantôme du premier geste : elle désigne l'onglet, puis l'outil, puis glisse sur la carte.
 * Rien ici ne capte le doigt (`pointer-events: none`) : toucher « à travers » la main marche.
 * Le choix de l'étape est dans game/guide.ts ; ici, seulement l'affichage.
 */
import { GUIDE_CIBLE, GUIDE_TEXTE, type GuideStep } from '../game/guide';
import { h } from './dom';

const MAIN =
  '<svg viewBox="0 0 48 56" aria-hidden="true"><path d="M17 3c-2.2 0-4 1.8-4 4v20.5l-3.2-2.6c-1.8-1.5-4.5-1.2-6 .6-1.4 1.8-1.2 4.3.5 5.9l11.2 12.9c2.3 2.9 5.8 4.7 9.5 4.7h7c6.6 0 12-5.4 12-12V25c0-2.2-1.8-4-4-4-.9 0-1.7.3-2.4.8-.6-1.9-2.2-3.3-4.1-3.3-1.2 0-2.3.5-3 1.4-.7-1.4-2.2-2.4-3.9-2.4-.9 0-1.8.3-2.5.8V7c0-2.2-1.8-4-4-4z" fill="#fff8ea" stroke="#2e2418" stroke-width="2.6" stroke-linejoin="round"/></svg>';

/** Hauteur de la main à l'écran (px CSS, voir .coach-main). */
const HAUTEUR = 66;

export interface Point {
  x: number;
  y: number;
}

export class Coach {
  readonly root = h('div', { class: 'coach hidden', 'data-testid': 'coach', 'aria-hidden': 'true' });
  private hand = h('div', { class: 'coach-main', 'data-testid': 'main-guide', html: MAIN });
  private bulle = h('p', { class: 'coach-bulle', 'data-testid': 'coach-bulle' });
  private cible: Element | null = null;
  step: GuideStep | null = null;

  constructor() {
    this.root.append(this.hand, this.bulle);
  }

  /**
   * Montre l'étape. Pour le tracé, `trace` donne les deux bouts du glissement (pixels écran) ;
   * sinon la main se pose sur l'élément désigné. `plancher` = haut de la barre d'outils.
   */
  show(step: GuideStep, plancher: number, trace?: { from: Point; to: Point }): void {
    if (this.step !== step) {
      this.step = step;
      this.bulle.textContent = GUIDE_TEXTE[step];
      this.hand.className = `coach-main ${step === 'tracer' ? 'glisse' : 'touche'}`;
      document.body.dataset.guide = step;
      this.root.classList.remove('hidden');
    }
    const sel = GUIDE_CIBLE[step];
    const el = sel ? document.querySelector(sel) : null;
    if (el !== this.cible) {
      this.cible?.classList.remove('guide-cible');
      el?.classList.add('guide-cible');
      this.cible = el;
    }
    let at: Point | null = null;
    if (trace) {
      at = trace.from;
      this.hand.style.setProperty('--dx', `${Math.round(trace.to.x - trace.from.x)}px`);
      this.hand.style.setProperty('--dy', `${Math.round(trace.to.y - trace.from.y)}px`);
    } else if (el) {
      const r = el.getBoundingClientRect();
      at = { x: r.left + r.width / 2, y: r.top + r.height * 0.5 };
    }
    // Les cibles de l'interface sont en bas de l'écran (barre d'outils) : la main se retourne et
    // les désigne d'en haut, sans masquer leur libellé ; la pointe reste posée sur la cible.
    const haut = el ? el.getBoundingClientRect().top : 0;
    const renverse = !!at && !trace && haut > HAUTEUR * 2;
    if (renverse && at) at.y = haut + 6;
    this.hand.classList.toggle('renverse', renverse);
    this.hand.classList.toggle('hidden', !at);
    if (at) {
      this.hand.style.left = `${Math.round(at.x)}px`;
      this.hand.style.top = `${Math.round(at.y)}px`;
    }
    this.bulle.style.bottom = `${Math.max(0, Math.round(window.innerHeight - plancher + 10 + (renverse ? HAUTEUR : 0)))}px`;
  }

  hide(): void {
    if (this.step === null) return;
    this.step = null;
    this.cible?.classList.remove('guide-cible');
    this.cible = null;
    delete document.body.dataset.guide;
    this.root.classList.add('hidden');
  }
}
