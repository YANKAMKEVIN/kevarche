import type { Rng } from './rng';

const ANIMAL_NAMES = ['Abeni', 'Basile', 'Céleste', 'Dune', 'Eko', 'Faya', 'Gaïa', 'Hector', 'Iris', 'Jabari', 'Kali', 'Lumi', 'Malo', 'Nala', 'Oscar', 'Pépite', 'Quinoa', 'Rafiki', 'Safi', 'Tamo', 'Uma', 'Vasco', 'Willow', 'Xena', 'Yuki', 'Zéphyr', 'Amani', 'Biscotte', 'Cannelle', 'Duma', 'Écho', 'Filou', 'Grenade', 'Hiba', 'Isko', 'Jade', 'Kito', 'Lotus', 'Mango', 'Nuage', 'Opale', 'Praline', 'Rumi', 'Sora', 'Taïga', 'Ulysse', 'Vanille', 'Wako', 'Yaro', 'Zuri', 'Brindille', 'Comète', 'Flocon', 'Mistral', 'Noisette', 'Orage', 'Pistache', 'Saphir', 'Tornade', 'Kev'];
const STAFF_FIRST = ['Aïcha', 'Bruno', 'Chloé', 'Diego', 'Élise', 'Fatou', 'Gaël', 'Hugo', 'Inès', 'Jules', 'Kenza', 'Léo', 'Maya', 'Nino', 'Olga', 'Paul', 'Rose', 'Samir', 'Théa', 'Yanis', 'Zoé', 'Kevin', 'Awa', 'Lucas'];

export function animalName(rng: Rng, _species: string): string {
  return rng.pick(ANIMAL_NAMES);
}

export function staffName(rng: Rng): string {
  return rng.pick(STAFF_FIRST);
}
