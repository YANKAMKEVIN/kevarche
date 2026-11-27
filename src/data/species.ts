import type { BiomeId } from './biomes';

export type Food = 'herbe' | 'feuilles' | 'viande' | 'poisson' | 'fruits' | 'insectes';
export type Status = 'LC' | 'NT' | 'VU' | 'EN' | 'CR';
export type Climate = 'chaud' | 'tempere' | 'froid';
export type Enrich = 'rocher' | 'tronc' | 'arbre' | 'jouet' | 'bassin' | 'plateforme' | 'glace' | 'buisson';
export type Body = 'quadrupede' | 'echassier' | 'manchot' | 'primate' | 'reptile' | 'debout' | 'loutre';
export type Pattern = 'uni' | 'rayures' | 'taches' | 'reseau' | 'pattes_rayees' | 'anneaux' | 'masque';

export interface Look {
  body: Body;
  /** Couleurs : pelage, ventre/clair, sombre (pattes, museau, motif). */
  fur: string;
  belly: string;
  dark: string;
  pattern: Pattern;
  /** Proportions (1 = moyen). */
  size: number;
  legs: number;
  neck: number;
  bodyLen: number;
  bodyH: number;
  head: number;
  tail: 'court' | 'long' | 'touffe' | 'large' | 'aucune' | 'plume' | 'annele';
  ears: 'petites' | 'pointues' | 'grandes' | 'rondes' | 'aucune';
  extra?: 'criniere' | 'corne' | 'trompe' | 'ossicones' | 'bois' | 'bosse' | 'bec' | 'museau_long' | 'defenses_petites';
}

export interface SpeciesDef {
  id: string;
  name: string;
  plural: string;
  latin: string;
  blurb: string;
  /** Poids de préférence par terrain (le meilleur vaut 1). */
  biomes: Partial<Record<BiomeId, number>>;
  food: Food;
  group: [number, number];
  /** Cases nécessaires par animal. */
  space: number;
  appeal: number;
  status: Status;
  climate: Climate;
  enrich: Enrich[];
  /** Niveau de clôture minimal (1 bois, 2 grillage, 3 mur). */
  fence: 1 | 2 | 3;
  swims: boolean;
  gestation: number;
  maturity: number;
  lifespan: number;
  /** Prix d'acquisition en points de conservation. */
  cost: number;
  look: Look;
}

const S = (d: SpeciesDef): SpeciesDef => d;

export const SPECIES_LIST: SpeciesDef[] = [
  // ---------------- Tempéré ----------------
  S({ id: 'cerf', name: 'Cerf élaphe', plural: 'Cerfs élaphes', latin: 'Cervus elaphus', blurb: 'Le roi des forêts d’Europe. Ses bois tombent chaque hiver et repoussent au printemps.', biomes: { prairie: 1, foret: 0.9 }, food: 'herbe', group: [3, 8], space: 5, appeal: 4, status: 'LC', climate: 'tempere', enrich: ['arbre', 'tronc'], fence: 1, swims: false, gestation: 8, maturity: 10, lifespan: 90, cost: 0, look: { body: 'quadrupede', fur: '#8a5a34', belly: '#d8b88a', dark: '#4a3020', pattern: 'uni', size: 1, legs: 1.15, neck: 1.1, bodyLen: 1, bodyH: 0.9, head: 0.9, tail: 'court', ears: 'pointues', extra: 'bois' } }),
  S({ id: 'bison', name: 'Bison d’Europe', plural: 'Bisons d’Europe', latin: 'Bison bonasus', blurb: 'Sauvé de justesse de l’extinction : tous les bisons d’Europe descendent de 12 animaux.', biomes: { prairie: 1, foret: 0.7 }, food: 'herbe', group: [3, 8], space: 7, appeal: 5, status: 'NT', climate: 'tempere', enrich: ['rocher', 'tronc'], fence: 2, swims: false, gestation: 10, maturity: 12, lifespan: 100, cost: 15, look: { body: 'quadrupede', fur: '#5a3c26', belly: '#7a5638', dark: '#2e1e14', pattern: 'uni', size: 1.25, legs: 0.85, neck: 0.6, bodyLen: 1.15, bodyH: 1.15, head: 1, tail: 'touffe', ears: 'petites', extra: 'bosse' } }),
  S({ id: 'loup', name: 'Loup gris', plural: 'Loups gris', latin: 'Canis lupus', blurb: 'Il vit en meute très soudée, menée par un couple. Son hurlement porte à des kilomètres.', biomes: { foret: 1, prairie: 0.6, roche: 0.6 }, food: 'viande', group: [3, 7], space: 6, appeal: 7, status: 'LC', climate: 'tempere', enrich: ['rocher', 'tronc', 'jouet'], fence: 2, swims: false, gestation: 7, maturity: 9, lifespan: 70, cost: 12, look: { body: 'quadrupede', fur: '#8d8a84', belly: '#d9d4c8', dark: '#4a4744', pattern: 'masque', size: 0.85, legs: 1, neck: 0.8, bodyLen: 1, bodyH: 0.8, head: 0.9, tail: 'long', ears: 'pointues', extra: 'museau_long' } }),
  S({ id: 'castor', name: 'Castor d’Europe', plural: 'Castors d’Europe', latin: 'Castor fiber', blurb: 'Architecte des rivières : ses barrages créent des zones humides pour mille autres espèces.', biomes: { eau: 1, marais: 0.9, foret: 0.6 }, food: 'feuilles', group: [2, 6], space: 3, appeal: 5, status: 'LC', climate: 'tempere', enrich: ['tronc', 'bassin', 'arbre'], fence: 1, swims: true, gestation: 6, maturity: 8, lifespan: 60, cost: 6, look: { body: 'loutre', fur: '#7a4e2c', belly: '#a2754c', dark: '#3a2414', pattern: 'uni', size: 0.55, legs: 0.5, neck: 0.4, bodyLen: 1, bodyH: 0.9, head: 0.8, tail: 'large', ears: 'petites' } }),
  // ---------------- Savane ----------------
  S({ id: 'zebre', name: 'Zèbre des plaines', plural: 'Zèbres des plaines', latin: 'Equus quagga', blurb: 'Chaque zèbre a des rayures uniques, comme une empreinte digitale.', biomes: { savane: 1, prairie: 0.7 }, food: 'herbe', group: [4, 10], space: 5, appeal: 6, status: 'NT', climate: 'chaud', enrich: ['rocher', 'arbre'], fence: 1, swims: false, gestation: 9, maturity: 10, lifespan: 90, cost: 8, look: { body: 'quadrupede', fur: '#f4f1ea', belly: '#f4f1ea', dark: '#1e1c1c', pattern: 'rayures', size: 1, legs: 1.05, neck: 1, bodyLen: 1, bodyH: 0.95, head: 1, tail: 'touffe', ears: 'pointues', extra: 'criniere' } }),
  S({ id: 'girafe', name: 'Girafe réticulée', plural: 'Girafes réticulées', latin: 'Giraffa reticulata', blurb: 'Le plus grand animal terrestre. Sa langue bleue de 45 cm attrape les feuilles d’acacia.', biomes: { savane: 1, prairie: 0.5 }, food: 'feuilles', group: [3, 7], space: 8, appeal: 9, status: 'EN', climate: 'chaud', enrich: ['arbre', 'plateforme'], fence: 2, swims: false, gestation: 13, maturity: 14, lifespan: 110, cost: 30, look: { body: 'quadrupede', fur: '#d99a4a', belly: '#f2dfb8', dark: '#7a3e1a', pattern: 'reseau', size: 1.3, legs: 1.7, neck: 3.2, bodyLen: 0.95, bodyH: 0.9, head: 0.8, tail: 'touffe', ears: 'pointues', extra: 'ossicones' } }),
  S({ id: 'lion', name: 'Lion', plural: 'Lions', latin: 'Panthera leo', blurb: 'Le seul félin qui vit en groupe : la troupe chasse, élève les petits et défend son territoire.', biomes: { savane: 1, roche: 0.6, prairie: 0.5 }, food: 'viande', group: [2, 6], space: 8, appeal: 10, status: 'VU', climate: 'chaud', enrich: ['rocher', 'plateforme', 'jouet'], fence: 3, swims: false, gestation: 8, maturity: 12, lifespan: 80, cost: 28, look: { body: 'quadrupede', fur: '#d0a160', belly: '#ecd2a4', dark: '#6e4420', pattern: 'uni', size: 1.05, legs: 0.95, neck: 0.7, bodyLen: 1.1, bodyH: 0.85, head: 1.05, tail: 'touffe', ears: 'rondes', extra: 'criniere' } }),
  S({ id: 'rhino', name: 'Rhinocéros blanc', plural: 'Rhinocéros blancs', latin: 'Ceratotherium simum', blurb: 'Menacé par le braconnage de sa corne, il se repose de la vie au soleil dans des bains de boue.', biomes: { savane: 1, marais: 0.6, prairie: 0.6 }, food: 'herbe', group: [2, 5], space: 10, appeal: 9, status: 'NT', climate: 'chaud', enrich: ['rocher', 'bassin'], fence: 3, swims: false, gestation: 14, maturity: 15, lifespan: 110, cost: 32, look: { body: 'quadrupede', fur: '#9a958e', belly: '#b3aea6', dark: '#5e5a54', pattern: 'uni', size: 1.45, legs: 0.7, neck: 0.4, bodyLen: 1.25, bodyH: 1.05, head: 1.1, tail: 'court', ears: 'pointues', extra: 'corne' } }),
  S({ id: 'elephant', name: 'Éléphant de savane', plural: 'Éléphants de savane', latin: 'Loxodonta africana', blurb: 'Matriarcales et très intelligentes, les familles d’éléphants se souviennent de leurs morts.', biomes: { savane: 1, prairie: 0.6, marais: 0.5 }, food: 'feuilles', group: [3, 7], space: 12, appeal: 10, status: 'EN', climate: 'chaud', enrich: ['bassin', 'tronc', 'arbre', 'jouet'], fence: 3, swims: true, gestation: 16, maturity: 18, lifespan: 140, cost: 45, look: { body: 'quadrupede', fur: '#8f8a86', belly: '#a19c97', dark: '#5f5a57', pattern: 'uni', size: 1.8, legs: 1.05, neck: 0.3, bodyLen: 1.1, bodyH: 1.15, head: 1.25, tail: 'court', ears: 'grandes', extra: 'trompe' } }),
  S({ id: 'suricate', name: 'Suricate', plural: 'Suricates', latin: 'Suricata suricatta', blurb: 'Pendant que la colonie fouille, une sentinelle debout guette les rapaces.', biomes: { sable: 1, savane: 0.8, roche: 0.5 }, food: 'insectes', group: [5, 14], space: 1, appeal: 7, status: 'LC', climate: 'chaud', enrich: ['rocher', 'tronc', 'jouet'], fence: 1, swims: false, gestation: 4, maturity: 5, lifespan: 45, cost: 5, look: { body: 'debout', fur: '#c9a774', belly: '#e6d2a8', dark: '#4e3a26', pattern: 'masque', size: 0.4, legs: 0.6, neck: 0.5, bodyLen: 0.6, bodyH: 1.3, head: 0.8, tail: 'long', ears: 'petites' } }),
  // ---------------- Delta ----------------
  S({ id: 'hippo', name: 'Hippopotame', plural: 'Hippopotames', latin: 'Hippopotamus amphibius', blurb: 'Il passe ses journées dans l’eau et sort la nuit brouter jusqu’à 40 kg d’herbe.', biomes: { eau: 1, marais: 0.9, savane: 0.3 }, food: 'herbe', group: [2, 6], space: 9, appeal: 8, status: 'VU', climate: 'chaud', enrich: ['bassin', 'rocher'], fence: 3, swims: true, gestation: 11, maturity: 13, lifespan: 110, cost: 26, look: { body: 'quadrupede', fur: '#8a6e78', belly: '#c49aa0', dark: '#5a4650', pattern: 'uni', size: 1.5, legs: 0.55, neck: 0.3, bodyLen: 1.25, bodyH: 1.05, head: 1.25, tail: 'court', ears: 'petites' } }),
  S({ id: 'flamant', name: 'Flamant rose', plural: 'Flamants roses', latin: 'Phoenicopterus roseus', blurb: 'Sa couleur rose vient des petites crevettes qu’il filtre la tête à l’envers.', biomes: { eau: 1, marais: 0.9, sable: 0.4 }, food: 'poisson', group: [6, 16], space: 1.5, appeal: 7, status: 'LC', climate: 'chaud', enrich: ['bassin', 'buisson'], fence: 1, swims: true, gestation: 4, maturity: 6, lifespan: 80, cost: 6, look: { body: 'echassier', fur: '#f29bb0', belly: '#f7c3cf', dark: '#2a2224', pattern: 'uni', size: 0.75, legs: 1.6, neck: 1.6, bodyLen: 0.7, bodyH: 0.7, head: 0.6, tail: 'plume', ears: 'aucune', extra: 'bec' } }),
  S({ id: 'crocodile', name: 'Crocodile du Nil', plural: 'Crocodiles du Nil', latin: 'Crocodylus niloticus', blurb: 'Immobile pendant des heures, il règle sa température en ouvrant grand la gueule au soleil.', biomes: { eau: 1, marais: 0.8, sable: 0.6 }, food: 'viande', group: [2, 6], space: 6, appeal: 7, status: 'LC', climate: 'chaud', enrich: ['bassin', 'rocher', 'tronc'], fence: 3, swims: true, gestation: 6, maturity: 14, lifespan: 140, cost: 14, look: { body: 'reptile', fur: '#5d6b3a', belly: '#a8a66c', dark: '#323a1e', pattern: 'taches', size: 1.2, legs: 0.35, neck: 0.3, bodyLen: 1.9, bodyH: 0.45, head: 1, tail: 'long', ears: 'aucune' } }),
  S({ id: 'loutre', name: 'Loutre géante', plural: 'Loutres géantes', latin: 'Pteronura brasiliensis', blurb: 'La plus grande loutre du monde : des familles bruyantes qui pêchent ensemble.', biomes: { eau: 1, marais: 0.8, jungle: 0.6 }, food: 'poisson', group: [3, 8], space: 2.5, appeal: 8, status: 'EN', climate: 'chaud', enrich: ['bassin', 'tronc', 'jouet'], fence: 2, swims: true, gestation: 5, maturity: 7, lifespan: 55, cost: 18, look: { body: 'loutre', fur: '#5a3a26', belly: '#e8d6b4', dark: '#2a1a10', pattern: 'uni', size: 0.6, legs: 0.5, neck: 0.6, bodyLen: 1.3, bodyH: 0.7, head: 0.8, tail: 'long', ears: 'petites' } }),
  // ---------------- Forêt humide ----------------
  S({ id: 'okapi', name: 'Okapi', plural: 'Okapis', latin: 'Okapia johnstoni', blurb: 'Cousin secret de la girafe, découvert par la science seulement en 1901.', biomes: { jungle: 1, foret: 0.7 }, food: 'feuilles', group: [2, 4], space: 7, appeal: 8, status: 'EN', climate: 'chaud', enrich: ['arbre', 'buisson'], fence: 2, swims: false, gestation: 12, maturity: 13, lifespan: 90, cost: 34, look: { body: 'quadrupede', fur: '#4a2a22', belly: '#6a3e30', dark: '#f2ebe0', pattern: 'pattes_rayees', size: 1.05, legs: 1.15, neck: 1.4, bodyLen: 1, bodyH: 0.9, head: 0.9, tail: 'touffe', ears: 'grandes', extra: 'ossicones' } }),
  S({ id: 'panda_roux', name: 'Panda roux', plural: 'Pandas roux', latin: 'Ailurus fulgens', blurb: 'Il passe 13 heures par jour à manger du bambou et dort enroulé dans sa queue.', biomes: { foret: 1, jungle: 0.8, neige: 0.4 }, food: 'feuilles', group: [2, 4], space: 2, appeal: 9, status: 'EN', climate: 'tempere', enrich: ['arbre', 'plateforme', 'tronc'], fence: 2, swims: false, gestation: 5, maturity: 7, lifespan: 50, cost: 24, look: { body: 'quadrupede', fur: '#c4552a', belly: '#2a1a14', dark: '#2a1a14', pattern: 'masque', size: 0.5, legs: 0.6, neck: 0.5, bodyLen: 0.9, bodyH: 0.85, head: 1.1, tail: 'annele', ears: 'pointues' } }),
  S({ id: 'lemurien', name: 'Maki catta', plural: 'Makis cattas', latin: 'Lemur catta', blurb: 'Venu de Madagascar, il prend des bains de soleil bras écartés, queue rayée dressée.', biomes: { jungle: 1, foret: 0.7, roche: 0.5 }, food: 'fruits', group: [4, 12], space: 1.5, appeal: 8, status: 'EN', climate: 'chaud', enrich: ['plateforme', 'arbre', 'jouet'], fence: 2, swims: false, gestation: 5, maturity: 6, lifespan: 55, cost: 16, look: { body: 'primate', fur: '#a9a5a2', belly: '#ece8e2', dark: '#2a2626', pattern: 'masque', size: 0.45, legs: 0.8, neck: 0.4, bodyLen: 0.8, bodyH: 0.8, head: 0.8, tail: 'annele', ears: 'pointues' } }),
  S({ id: 'tapir', name: 'Tapir de Malaisie', plural: 'Tapirs de Malaisie', latin: 'Tapirus indicus', blurb: 'Sa robe noir et blanc le rend invisible au clair de lune dans la forêt.', biomes: { jungle: 1, marais: 0.8, eau: 0.5 }, food: 'fruits', group: [2, 4], space: 7, appeal: 7, status: 'EN', climate: 'chaud', enrich: ['bassin', 'buisson'], fence: 2, swims: true, gestation: 13, maturity: 12, lifespan: 90, cost: 26, look: { body: 'quadrupede', fur: '#222020', belly: '#222020', dark: '#efece6', pattern: 'masque', size: 1.15, legs: 0.75, neck: 0.4, bodyLen: 1.15, bodyH: 1, head: 1, tail: 'court', ears: 'rondes', extra: 'museau_long' } }),
  // ---------------- Grand froid ----------------
  S({ id: 'ours_polaire', name: 'Ours polaire', plural: 'Ours polaires', latin: 'Ursus maritimus', blurb: 'Sa peau est noire et ses poils transparents : il est taillé pour la banquise.', biomes: { glace: 1, neige: 0.9, eau: 0.8 }, food: 'poisson', group: [1, 3], space: 12, appeal: 10, status: 'VU', climate: 'froid', enrich: ['glace', 'bassin', 'jouet'], fence: 3, swims: true, gestation: 9, maturity: 14, lifespan: 100, cost: 40, look: { body: 'quadrupede', fur: '#f1ece0', belly: '#e2dccd', dark: '#3a3a3a', pattern: 'uni', size: 1.4, legs: 0.8, neck: 0.8, bodyLen: 1.15, bodyH: 1, head: 0.95, tail: 'court', ears: 'rondes' } }),
  S({ id: 'manchot', name: 'Manchot empereur', plural: 'Manchots empereurs', latin: 'Aptenodytes forsteri', blurb: 'Le père couve l’œuf sur ses pattes pendant deux mois d’hiver, sans manger.', biomes: { glace: 1, neige: 0.9, eau: 0.8 }, food: 'poisson', group: [6, 16], space: 1, appeal: 9, status: 'NT', climate: 'froid', enrich: ['glace', 'bassin', 'rocher'], fence: 1, swims: true, gestation: 5, maturity: 6, lifespan: 70, cost: 14, look: { body: 'manchot', fur: '#1f2430', belly: '#f6f3ea', dark: '#f0b23a', pattern: 'uni', size: 0.55, legs: 0.3, neck: 0.4, bodyLen: 0.6, bodyH: 1.4, head: 0.8, tail: 'aucune', ears: 'aucune', extra: 'bec' } }),
  S({ id: 'renard_polaire', name: 'Renard polaire', plural: 'Renards polaires', latin: 'Vulpes lagopus', blurb: 'Son pelage passe du brun en été au blanc pur en hiver.', biomes: { neige: 1, roche: 0.7, glace: 0.5 }, food: 'viande', group: [2, 6], space: 3, appeal: 7, status: 'LC', climate: 'froid', enrich: ['rocher', 'tronc', 'jouet'], fence: 2, swims: false, gestation: 5, maturity: 7, lifespan: 50, cost: 10, look: { body: 'quadrupede', fur: '#f4f2ee', belly: '#ffffff', dark: '#3a3434', pattern: 'uni', size: 0.5, legs: 0.7, neck: 0.6, bodyLen: 0.95, bodyH: 0.75, head: 0.95, tail: 'touffe', ears: 'pointues', extra: 'museau_long' } }),
  S({ id: 'boeuf_musque', name: 'Bœuf musqué', plural: 'Bœufs musqués', latin: 'Ovibos moschatus', blurb: 'Face au danger, le troupeau forme un cercle, les petits protégés au centre.', biomes: { neige: 1, roche: 0.7, prairie: 0.5 }, food: 'herbe', group: [3, 8], space: 7, appeal: 6, status: 'LC', climate: 'froid', enrich: ['rocher'], fence: 2, swims: false, gestation: 10, maturity: 12, lifespan: 90, cost: 12, look: { body: 'quadrupede', fur: '#4a3426', belly: '#6a4c36', dark: '#d8c8a8', pattern: 'uni', size: 1.15, legs: 0.6, neck: 0.4, bodyLen: 1.05, bodyH: 1.15, head: 0.95, tail: 'aucune', ears: 'petites', extra: 'bosse' } }),
];

export const SPECIES: Record<string, SpeciesDef> = Object.fromEntries(SPECIES_LIST.map((s) => [s.id, s]));
export const SPECIES_IDS = SPECIES_LIST.map((s) => s.id);
export const isSpeciesId = (v: unknown): v is string => typeof v === 'string' && v in SPECIES;

export const STATUS_LABEL: Record<Status, string> = { LC: 'Préoccupation mineure', NT: 'Quasi menacé', VU: 'Vulnérable', EN: 'En danger', CR: 'En danger critique' };
/** Points de conservation gagnés en relâchant un animal né dans la réserve. */
export const RELEASE_VALUE: Record<Status, number> = { LC: 6, NT: 10, VU: 18, EN: 28, CR: 45 };
export const FOOD_LABEL: Record<Food, string> = { herbe: 'Foin et herbe', feuilles: 'Feuillage', viande: 'Viande', poisson: 'Poisson', fruits: 'Fruits', insectes: 'Insectes' };
/** Coût de nourriture par animal et par jour (multiplié par la taille). */
export const FOOD_COST: Record<Food, number> = { herbe: 4, feuilles: 6, viande: 12, poisson: 9, fruits: 7, insectes: 3 };
export const FENCE_LABEL = ['', 'Barrière en bois', 'Grillage renforcé', 'Mur de pierre'] as const;
