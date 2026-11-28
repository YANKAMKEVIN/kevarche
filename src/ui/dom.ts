type Attrs = Record<string, string | number | boolean | ((e: Event) => void) | undefined>;
type Child = Node | string | null | undefined | false;

/** Petit constructeur d'éléments DOM typé. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v as EventListener);
    else if (k === 'class') el.className = String(v);
    else if (k === 'html') el.innerHTML = String(v);
    else if (k === 'style') el.setAttribute('style', String(v));
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of children) if (c !== null && c !== undefined && c !== false) el.append(typeof c === 'string' ? document.createTextNode(c) : c);
  return el;
}

export function clear(el: HTMLElement): HTMLElement {
  el.replaceChildren();
  return el;
}

export function $(sel: string): HTMLElement {
  const el = document.querySelector<HTMLElement>(sel);
  if (!el) throw new Error(`Élément introuvable : ${sel}`);
  return el;
}

export const euro = (n: number): string => `${Math.round(n).toLocaleString('fr-FR')} €`;
export const fmt = (n: number, d = 0): string => n.toLocaleString('fr-FR', { maximumFractionDigits: d, minimumFractionDigits: d });

/** Barre de progression. */
export function bar(value: number, max = 1, tone?: 'bon' | 'moyen' | 'mauvais'): HTMLElement {
  const v = Math.max(0, Math.min(1, value / max));
  const t = tone ?? (v >= 0.7 ? 'bon' : v >= 0.45 ? 'moyen' : 'mauvais');
  return h('div', { class: `bar ${t}` }, h('i', { style: `width:${Math.round(v * 100)}%` }));
}
