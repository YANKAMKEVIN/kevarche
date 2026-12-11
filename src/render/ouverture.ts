/**
 * Plan d'ouverture : en entrant dans une réserve, la caméra part de la vue d'ensemble et plonge en 1,3 s
 * vers le portail (ou vers les enclos d'une partie reprise). Sur téléphone, le plan final est rapproché :
 * une quinzaine de cases en largeur, assez grandes pour le doigt. Fonctions pures, testées.
 */
import { TW } from './camera';

export interface Cadre {
  x: number;
  y: number;
  zoom: number;
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Durée du travelling d'ouverture (s). */
export const OUVERTURE_S = 1.3;
/** En dessous de cette largeur d'écran (px), on joue en plan rapproché. */
export const LARGEUR_TELEPHONE = 700;
/** Largeur du plan rapproché, en demi-diagonales de case (≈ cases visibles d'un bord à l'autre). */
export const CASES_EN_LARGEUR = 14;

/** Zoom du plan d'ouverture : celui d'avant (vue d'ensemble × 1,35) sur grand écran, rapproché sur téléphone. */
export function zoomOuverture(vw: number, fitZoom: number): number {
  const avant = fitZoom * 1.35;
  if (vw >= LARGEUR_TELEPHONE) return avant;
  return Math.max(avant, Math.min(1.1, vw / (CASES_EN_LARGEUR * (TW / 2))));
}

/** Plan d'ouverture : le milieu des enclos s'il y en a, sinon l'allée qui part de l'entrée. */
export function cadreOuverture(vw: number, fitZoom: number, entreeY: number, enclos: readonly Rect[]): Cadre {
  const zoom = zoomOuverture(vw, fitZoom);
  // Sur téléphone, on serre sur le portail pour qu'il reste dans le cadre avec le début de l'allée.
  if (!enclos.length) return { x: vw < LARGEUR_TELEPHONE ? 4 : 7, y: entreeY + 1, zoom };
  const x0 = Math.min(...enclos.map((e) => e.x));
  const y0 = Math.min(...enclos.map((e) => e.y));
  const x1 = Math.max(...enclos.map((e) => e.x + e.w));
  const y1 = Math.max(...enclos.map((e) => e.y + e.h));
  return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, zoom };
}

/** Courbe douce : départ lent, plongée, arrivée posée. */
const douce = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

/** Position de la caméra `t` secondes après le début du travelling (le zoom suit une courbe géométrique). */
export function travelling(de: Cadre, vers: Cadre, t: number): Cadre {
  const k = douce(Math.max(0, Math.min(1, t / OUVERTURE_S)));
  return {
    x: de.x + (vers.x - de.x) * k,
    y: de.y + (vers.y - de.y) * k,
    zoom: de.zoom * Math.pow(vers.zoom / de.zoom, k),
  };
}
