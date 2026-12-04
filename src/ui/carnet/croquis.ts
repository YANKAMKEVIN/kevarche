/**
 * Croquis à l'encre sépia (SVG en ligne, décoratifs) : une fronde de fougère pour la page de garde.
 * Traits seuls, sans remplissage.
 */
const fronde = (): string => {
  const feuilles: string[] = [];
  for (let k = 0; k < 9; k++) {
    const y = 18 + k * 11;
    const l = 26 - k * 2.4;
    feuilles.push(`<path d="M50 ${y} q ${-l * 0.6} ${-6} ${-l} ${-2}"/>`, `<path d="M50 ${y + 4} q ${l * 0.6} ${-6} ${l} ${-2}"/>`);
  }
  return feuilles.join('');
};

export const FOUGERE = `<svg class="croquis" viewBox="0 0 100 130" aria-hidden="true" focusable="false"><g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M50 126 C 49 96 52 60 50 10"/>${fronde()}<path d="M44 122 l 12 -2" stroke-width="1"/></g></svg>`;

