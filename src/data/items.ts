import type { Enrich } from './species';

export type ItemCat = 'habitat' | 'visiteurs' | 'service' | 'deco';
export type Need = 'faim' | 'soif' | 'fatigue' | 'toilettes';

export interface ItemDef {
  id: string;
  name: string;
  cat: ItemCat;
  cost: number;
  /** Entretien quotidien. */
  upkeep: number;
  desc: string;
  /** Compte comme cet enrichissement dans un enclos. */
  enrich?: Enrich;
  /** Pour les visiteurs : besoin satisfait et prix payé. */
  need?: Need;
  price?: number;
  /** Bonus de joie autour (décor, panneaux, belvédère) dans ce rayon. */
  aura?: number;
  research?: string;
}

const I = (d: ItemDef): ItemDef => d;

export const ITEM_LIST: ItemDef[] = [
  // Habitat (dans un enclos)
  I({ id: 'mangeoire', name: 'Mangeoire', cat: 'habitat', cost: 120, upkeep: 0, desc: 'Les soigneurs y déposent la nourriture. Une par enclos suffit pour 8 animaux.' }),
  I({ id: 'abreuvoir', name: 'Abreuvoir', cat: 'habitat', cost: 150, upkeep: 0, desc: 'De l’eau fraîche en permanence. Inutile si l’enclos touche de l’eau.' }),
  I({ id: 'abri', name: 'Abri', cat: 'habitat', cost: 300, upkeep: 2, desc: 'Un toit pour la pluie, le froid et la sieste. Un abri pour 3 animaux.' }),
  I({ id: 'bassin', name: 'Bassin', cat: 'habitat', cost: 350, upkeep: 2, desc: 'Baignade et fraîcheur. Compte comme de l’eau.', enrich: 'bassin' }),
  I({ id: 'rocher', name: 'Rochers', cat: 'habitat', cost: 90, upkeep: 0, desc: 'Pour grimper, se gratter et prendre le soleil.', enrich: 'rocher' }),
  I({ id: 'tronc', name: 'Tronc couché', cat: 'habitat', cost: 70, upkeep: 0, desc: 'À ronger, griffer, escalader.', enrich: 'tronc' }),
  I({ id: 'arbre', name: 'Arbre planté', cat: 'habitat', cost: 110, upkeep: 0, desc: 'Ombre et feuillage à brouter.', enrich: 'arbre' }),
  I({ id: 'buisson', name: 'Fourré', cat: 'habitat', cost: 60, upkeep: 0, desc: 'Une cachette pour les timides.', enrich: 'buisson' }),
  I({ id: 'plateforme', name: 'Plateforme', cat: 'habitat', cost: 260, upkeep: 1, desc: 'Poste d’observation en hauteur.', enrich: 'plateforme', research: 'enrichissement' }),
  I({ id: 'jouet', name: 'Jeu d’enrichissement', cat: 'habitat', cost: 180, upkeep: 1, desc: 'Ballons, cordes et casse-tête à friandises.', enrich: 'jouet', research: 'enrichissement' }),
  I({ id: 'glace', name: 'Bloc de glace', cat: 'habitat', cost: 220, upkeep: 4, desc: 'Rafraîchit les espèces du froid, surtout l’été.', enrich: 'glace', research: 'climat' }),
  I({ id: 'lampe', name: 'Lampe chauffante', cat: 'habitat', cost: 240, upkeep: 4, desc: 'Réchauffe les espèces tropicales en hiver.', research: 'climat' }),
  // Visiteurs (au bord d'une allée)
  I({ id: 'kiosque', name: 'Kiosque à boissons', cat: 'visiteurs', cost: 600, upkeep: 6, desc: 'Citronnade et jus frais.', need: 'soif', price: 4 }),
  I({ id: 'snack', name: 'Snack', cat: 'visiteurs', cost: 900, upkeep: 8, desc: 'Sandwichs et glaces.', need: 'faim', price: 8 }),
  I({ id: 'restaurant', name: 'Restaurant panoramique', cat: 'visiteurs', cost: 2600, upkeep: 18, desc: 'Plats chauds, très apprécié.', need: 'faim', price: 16, aura: 2, research: 'accueil' }),
  I({ id: 'toilettes', name: 'Toilettes', cat: 'visiteurs', cost: 500, upkeep: 5, desc: 'Indispensables.', need: 'toilettes', price: 0 }),
  I({ id: 'banc', name: 'Banc', cat: 'visiteurs', cost: 60, upkeep: 0, desc: 'Pour souffler un peu.', need: 'fatigue', price: 0 }),
  I({ id: 'boutique', name: 'Boutique souvenirs', cat: 'visiteurs', cost: 1400, upkeep: 10, desc: 'Peluches et livres : de belles recettes.', price: 12, aura: 1 }),
  I({ id: 'poubelle', name: 'Poubelle', cat: 'visiteurs', cost: 40, upkeep: 0, desc: 'Réduit les déchets dans les allées alentour.' }),
  I({ id: 'panneau', name: 'Panneau pédagogique', cat: 'visiteurs', cost: 150, upkeep: 0, desc: 'Les visiteurs apprennent et donnent davantage.', aura: 2 }),
  I({ id: 'belvedere', name: 'Belvédère', cat: 'visiteurs', cost: 1100, upkeep: 3, desc: 'Un enclos voisin attire beaucoup plus les visiteurs.', aura: 3, research: 'accueil' }),
  I({ id: 'aire_jeux', name: 'Aire de jeux', cat: 'visiteurs', cost: 1200, upkeep: 4, desc: 'Les familles restent plus longtemps.', need: 'fatigue', price: 0, aura: 2, research: 'accueil' }),
  // Services
  I({ id: 'veterinaire', name: 'Clinique vétérinaire', cat: 'service', cost: 3000, upkeep: 15, desc: 'Permet d’embaucher des vétérinaires et soigne mieux.' }),
  I({ id: 'recherche', name: 'Station de recherche', cat: 'service', cost: 2500, upkeep: 12, desc: 'Permet d’embaucher des chercheurs.' }),
  I({ id: 'sauvetage', name: 'Centre de sauvetage', cat: 'service', cost: 2200, upkeep: 10, desc: 'Reçoit les animaux sauvés : plus d’appels à l’aide.' }),
  // Décor
  I({ id: 'fleurs', name: 'Massif de fleurs', cat: 'deco', cost: 40, upkeep: 0, desc: 'Égaye une allée.', aura: 1 }),
  I({ id: 'arbre_deco', name: 'Grand arbre', cat: 'deco', cost: 90, upkeep: 0, desc: 'De l’ombre pour les visiteurs.', aura: 1 }),
  I({ id: 'fontaine', name: 'Fontaine', cat: 'deco', cost: 700, upkeep: 2, desc: 'Point de repère rafraîchissant.', aura: 3, need: 'soif', price: 0 }),
  I({ id: 'lanterne', name: 'Lanterne', cat: 'deco', cost: 80, upkeep: 0, desc: 'Éclaire les allées le soir.', aura: 1 }),
];

export const ITEMS: Record<string, ItemDef> = Object.fromEntries(ITEM_LIST.map((i) => [i.id, i]));
export const isItemId = (v: unknown): v is string => typeof v === 'string' && v in ITEMS;
