/** Ce que fait le bouton retour du téléphone. */
export type ActionRetour = 'quitter' | 'ecran' | 'titre' | 'fermer' | 'outil' | 'pause';

/** Écran affiché par-dessus la réserve (ou « jeu » quand la réserve est à nu). */
export type Ecran = 'title' | 'campaign' | 'found' | 'load' | 'pause' | 'end' | 'jeu';

/** Ce que voit le joueur au moment d'appuyer sur retour. */
export interface EtatRetour {
  ecran: Ecran;
  /** Une fiche (enclos, animal, équipe, science, bilan…) est ouverte sur le côté. */
  panneau: boolean;
  /** Un outil de construction (allée, enclos, terrain, aménagement…) est en main. */
  outil: boolean;
}

/**
 * Bouton retour : au titre on quitte ; sur un écran (campagne, fondation, sauvegardes, pause) il
 * fait comme sa croix ; l'écran de fin ramène au titre (partie sauvegardée). En pleine partie il
 * referme d'abord la fiche ouverte, puis repose l'outil en main, et sinon met la réserve en pause :
 * jamais de sortie de l'appli au milieu d'un chantier.
 */
export function actionRetour(e: EtatRetour): ActionRetour {
  switch (e.ecran) {
    case 'title':
      return 'quitter';
    case 'end':
      return 'titre';
    case 'jeu':
      if (e.panneau) return 'fermer';
      return e.outil ? 'outil' : 'pause';
    default:
      return 'ecran';
  }
}
