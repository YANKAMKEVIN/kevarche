import { h } from '../dom';

export type Encre = 'sepia' | 'herbier' | 'terre';

/**
 * Tampon d'espèce recensée, imprimé à l'encre (décoratif : `aria-hidden`). Le texte est porté par
 * des pseudo-éléments (`data-haut`, `data-bas`, et `data-milieu` sur l'anneau intérieur) pour que l'impression animée ne gêne ni la lecture
 * d'écran ni la mesure des contrastes ; l'information qu'il répète est toujours écrite ailleurs.
 */
export function tampon(haut: string, milieu: string, bas: string, encre: Encre = 'terre', cls = ''): HTMLElement {
  return h('span', { class: `tampon encre-${encre}${cls ? ` ${cls}` : ''}`, 'aria-hidden': 'true', 'data-haut': haut, 'data-bas': bas }, h('span', { class: 'tampon-m', 'data-milieu': milieu }));
}
