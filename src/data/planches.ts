/**
 * Planches de naturaliste peintes (aquarelle et encre sur papier de carnet), une par espèce,
 * dans `public/planches/<id>.webp`. Une espèce absente de la liste garde son portrait dessiné au code.
 */
export const PLANCHES: readonly string[] = ['cerf', 'bison', 'loup', 'castor', 'zebre', 'girafe', 'lion', 'rhino'];

const painted = new Set(PLANCHES);

export const hasPlanche = (id: string): boolean => painted.has(id);

export const plancheUrl = (base: string, id: string): string => `${base}planches/${id}.webp`;
