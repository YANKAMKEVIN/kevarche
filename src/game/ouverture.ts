/** Travelling d'ouverture en cours : la caméra plonge vers l'entrée ; un toucher ou le premier tracé le termine. */
import type { Camera } from '../render/camera';
import { type Cadre, OUVERTURE_S, cadreOuverture, travelling } from '../render/ouverture';

export class Ouverture {
  private constructor(private readonly de: Cadre, readonly vers: Cadre, private readonly t0: number) {}

  /** Place la caméra en vue d'ensemble et prépare la plongée ; en mouvement réduit, va droit au plan final. */
  static lancer(cam: Camera, entreeY: number, enclos: readonly { x: number; y: number; w: number; h: number }[], reduit: boolean, now: number): Ouverture | null {
    const de = { x: cam.x, y: cam.y, zoom: cam.zoom };
    const vers = cadreOuverture(cam.vw, cam.zoom, entreeY, enclos);
    const o = new Ouverture(de, vers, now);
    if (reduit) {
      o.poser(cam, vers);
      return null;
    }
    return o;
  }

  /** Avance la caméra ; renvoie false une fois arrivé. */
  avance(cam: Camera, now: number): boolean {
    const t = (now - this.t0) / 1000;
    this.poser(cam, travelling(this.de, this.vers, t));
    return t < OUVERTURE_S;
  }

  /** Termine tout de suite : la caméra se pose sur le plan final. */
  finir(cam: Camera): void {
    this.poser(cam, this.vers);
  }

  private poser(cam: Camera, c: Cadre): void {
    cam.x = c.x;
    cam.y = c.y;
    cam.zoom = c.zoom;
    cam.clamp();
  }
}
