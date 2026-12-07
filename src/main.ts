import './fonts/kalam.css';
import '@fontsource/nunito/600.css';
import '@fontsource/nunito/700.css';
import '@fontsource/nunito/800.css';
import './style.css';
// Habillage « carnet de naturaliste » : un module par composant.
import './ui/carnet/matiere.css';
import './ui/carnet/etiquettes.css';
import './ui/carnet/tampons.css';
import './ui/carnet/hud.css';
import './ui/carnet/ecrans.css';
import './ui/carnet/titre.css';
import { App } from './game/app';
import { serialize } from './core/save';
import { slots } from './core/bot';
import { SPECIES_LIST } from './data/species';
import { speciesThumb } from './ui/thumbs';
import { initNatif } from './native/natif';

const canvas = document.getElementById('world') as HTMLCanvasElement;
const app = new App(canvas);

/** Crochets pour les tests de bout en bout (sans effet sur le jeu normal). */
declare global {
  interface Window {
    __kevarche?: unknown;
  }
}
window.__kevarche = {
  app,
  get world() {
    return app.world;
  },
  autoplay(on: boolean) {
    app.autoplay = on;
  },
  turbo(days: number) {
    app.turbo(days);
  },
  summary() {
    return app.summary();
  },
  serialize() {
    return serialize(app.world);
  },
  /** Coordonnées écran du centre d'une case (après avoir centré la caméra dessus). */
  screenOf(x: number, y: number, center = true) {
    const cam = app.renderer.cam;
    if (center) {
      cam.x = x + 0.5;
      cam.y = y + 0.5;
    }
    const p = cam.toScreen(x + 0.5, y + 0.5);
    return { x: p.x, y: p.y };
  },
  /** Planche de toutes les espèces (vérification visuelle). */
  gallery() {
    return SPECIES_LIST.map((s) => speciesThumb(s.id, 160));
  },
  slots() {
    return slots(app.world);
  },
};

initNatif(app);
