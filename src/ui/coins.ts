/**
 * Le gain vole jusqu'à la caisse (version 1.6) : quand l'argent rentre à l'entrée ou à une boutique,
 * des pièces d'or quittent la carte, montent en arc et plongent dans le compteur de trésorerie,
 * qui rebondit à leur arrivée. Comme dans les bons jeux de gestion mobiles, on voit d'où vient l'argent.
 * Les courbes sont des fonctions pures, testées dans tests/coins.test.ts.
 */

export interface Pt {
  x: number;
  y: number;
}

/** Durée d'un vol (ms) et décalage entre deux pièces d'une même gerbe. */
export const FLIGHT_MS = 720;
export const STAGGER_MS = 80;
/** Pièces en vol au plus (au-delà, on ne lance plus rien : la caisse rebondit déjà). */
export const MAX_IN_FLIGHT = 14;

/** Nombre de pièces selon la somme : une pour un billet, jusqu'à cinq pour une grosse recette. */
export function coinCount(amount: number): number {
  if (amount < 20) return 1;
  if (amount < 60) return 2;
  if (amount < 150) return 3;
  if (amount < 400) return 4;
  return 5;
}

/**
 * Point d'un vol en arc (courbe de Bézier quadratique) : la pièce monte d'abord au-dessus du point le
 * plus haut des deux, puis plonge vers le compteur. `spread` écarte les pièces d'une même gerbe.
 */
export function arcPoint(a: Pt, b: Pt, k: number, spread = 0): Pt {
  const t = Math.max(0, Math.min(1, k));
  const lift = 60 + Math.abs(b.x - a.x) * 0.12;
  const c = { x: (a.x + b.x) / 2 + spread, y: Math.min(a.y, b.y) - lift };
  const u = 1 - t;
  return { x: u * u * a.x + 2 * u * t * c.x + t * t * b.x, y: u * u * a.y + 2 * u * t * c.y + t * t * b.y };
}

/** Images clés du vol : la pièce jaillit (plus grosse), suit l'arc et rapetisse en entrant dans la caisse. */
export function flightFrames(a: Pt, b: Pt, spread = 0, n = 14): { transform: string; opacity: number }[] {
  const frames: { transform: string; opacity: number }[] = [];
  for (let i = 0; i <= n; i++) {
    const k = i / n;
    const p = arcPoint(a, b, k, spread);
    const s = k < 0.15 ? 0.6 + (k / 0.15) * 0.7 : 1.3 - (k - 0.15) * 0.7;
    frames.push({ transform: `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) scale(${s.toFixed(3)})`, opacity: k > 0.92 ? 0.6 : 1 });
  }
  return frames;
}

/** Le gain vaut-il un vol ? Seulement s'il part de l'écran visible, en vitesse normale ou rapide (×1 à ×3). */
export function shouldFly(p: Pt, vw: number, vh: number, speed: number, reduced: boolean): boolean {
  return !reduced && speed >= 1 && speed <= 3 && p.x >= 0 && p.y >= 0 && p.x <= vw && p.y <= vh;
}

const COIN_SVG =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#f2c14e" stroke="#8a5a14" stroke-width="2"/><circle cx="12" cy="12" r="6.2" fill="none" stroke="#c88a22" stroke-width="1.4"/><path d="M9.6 9.2c.6-1 3.6-1.3 4.4.2M9.4 14.6c.8 1.4 4 1.3 4.6-.2M12 7v10" stroke="#8a5a14" stroke-width="1.5" fill="none" stroke-linecap="round"/></svg>';

/** Couche de pièces volantes posée au-dessus de la carte. */
export class CoinFlights {
  readonly layer: HTMLElement;
  inFlight = 0;
  /** Pièces lancées depuis le début (diagnostic des tests de bout en bout). */
  launched = 0;
  landed = 0;

  constructor(
    private target: () => HTMLElement | null,
    private onLand: () => void,
  ) {
    this.layer = document.createElement('div');
    this.layer.className = 'coin-flights';
    this.layer.setAttribute('aria-hidden', 'true');
  }

  /** Lance une gerbe de pièces depuis un point de l'écran vers le compteur de trésorerie. */
  launch(from: Pt, amount: number): void {
    const el = this.target();
    if (!el || typeof Element.prototype.animate !== 'function') return;
    const r = el.getBoundingClientRect();
    if (!r.width) return;
    const icon = el.querySelector('svg')?.getBoundingClientRect();
    const to = icon && icon.width ? { x: icon.x + icon.width / 2, y: icon.y + icon.height / 2 } : { x: r.x + 18, y: r.y + r.height / 2 };
    const n = Math.min(coinCount(amount), MAX_IN_FLIGHT - this.inFlight);
    for (let i = 0; i < n; i++) {
      const coin = document.createElement('i');
      coin.className = 'coin-fly';
      coin.innerHTML = COIN_SVG;
      this.layer.append(coin);
      this.inFlight++;
      this.launched++;
      const spread = (i - (n - 1) / 2) * 26;
      const start = { x: from.x + spread * 0.4, y: from.y };
      const anim = coin.animate(flightFrames(start, to, spread), {
        duration: FLIGHT_MS,
        delay: i * STAGGER_MS,
        easing: 'cubic-bezier(0.45, 0, 0.8, 0.6)',
        fill: 'both',
      });
      anim.onfinish = anim.oncancel = () => {
        coin.remove();
        this.inFlight--;
        this.landed++;
        this.onLand();
      };
    }
  }
}
