/**
 * Orchestration de la fête de victoire (voir render/fete.ts pour les calculs) : banderole,
 * caméra qui cadre la réserve, feux d'artifice et fanfare, puis la carte de victoire.
 * Un toucher n'importe où abrège la fête : elle ne bloque jamais la main.
 */
import type { Audio } from '../audio/audio';
import type { World } from '../core/world';
import { FETE_CALME_S, FETE_S, cadreFete, glisse, salves } from '../render/fete';
import type { Renderer } from '../render/renderer';
import { h } from '../ui/dom';

export interface FeteEnCours {
  /** Termine tout de suite (toucher, retour, nouvelle partie). */
  finir(): void;
}

export function lancerFete(w: World, renderer: Renderer, audio: Audio, ensuite: () => void): FeteEnCours {
  const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cam = renderer.cam;
  const t0 = performance.now();
  let fini = false;

  const banniere = h('div', { class: `fete-banniere${calme ? ' calme' : ''}`, 'data-testid': 'fete', role: 'status' },
    h('small', {}, 'Carnet de terrain · relevé final'),
    h('b', {}, 'Réserve recensée !'),
    h('span', {}, w.s.parkName),
  );
  document.body.append(banniere);

  if (!calme) {
    const de = { x: cam.x, y: cam.y, zoom: cam.zoom };
    const vers = cadreFete(w.s.enclosures, cam);
    const ey = Math.floor(w.s.entrance / w.s.w);
    const tirs = salves(w.s.enclosures, { x: 0.5, y: ey + 0.5 });
    const now = t0 / 1000;
    renderer.feux.push(...tirs.map((s) => ({ x: s.x, y: s.y, col: s.col, t: now + s.delay })));
    audio.fete(tirs.map((s) => s.delay));
    const vol = (t: number) => {
      if (fini) return;
      const c = glisse(de, vers, (t - t0) / 1000);
      cam.x = c.x;
      cam.y = c.y;
      cam.zoom = c.zoom;
      cam.clamp();
      if (t - t0 < 1000) requestAnimationFrame(vol);
    };
    requestAnimationFrame(vol);
  } else {
    audio.good();
  }

  const finir = () => {
    if (fini) return;
    fini = true;
    clearTimeout(minuteur);
    removeEventListener('pointerdown', toucher, true);
    banniere.remove();
    ensuite();
  };
  // Le toucher qui abrège la fête ne va pas plus loin (il ne construit rien sur la carte).
  const toucher = (e: Event) => {
    e.stopPropagation();
    finir();
  };
  const minuteur = setTimeout(finir, (calme ? FETE_CALME_S : FETE_S) * 1000);
  setTimeout(() => !fini && addEventListener('pointerdown', toucher, true), 250);
  return { finir };
}
