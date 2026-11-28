import { BIOME_IDS, BIOMES } from '../data/biomes';
import { ITEM_LIST, type ItemCat } from '../data/items';
import { FENCE_COST, PATH_COST } from '../core/constants';
import type { World } from '../core/world';
import { toolKey, type Tool } from '../game/tools';
import { h, clear } from './dom';
import { icon } from './icons';
import { biomeThumb, itemThumb } from './thumbs';

export type Category = 'main' | 'allee' | 'enclos' | 'terrain' | 'habitat' | 'visiteurs' | 'deco' | 'personnel' | 'recherche' | 'finances';

export const CATEGORIES: { id: Category; label: string; icon: string }[] = [
  { id: 'main', label: 'Observer', icon: 'main' },
  { id: 'allee', label: 'Allées', icon: 'allee' },
  { id: 'enclos', label: 'Enclos', icon: 'enclos' },
  { id: 'terrain', label: 'Terrain', icon: 'terrain' },
  { id: 'habitat', label: 'Habitat', icon: 'habitat' },
  { id: 'visiteurs', label: 'Visiteurs', icon: 'visiteurs' },
  { id: 'deco', label: 'Services', icon: 'deco' },
  { id: 'personnel', label: 'Équipe', icon: 'personnel' },
  { id: 'recherche', label: 'Science', icon: 'recherche' },
  { id: 'finances', label: 'Bilan', icon: 'finances' },
];

interface ToolCard {
  tool: Tool;
  name: string;
  price: string;
  img?: string;
  glyph?: string;
  locked?: string;
  desc: string;
}

function cards(w: World, cat: Category): ToolCard[] {
  const itemCards = (cats: ItemCat[]): ToolCard[] =>
    ITEM_LIST.filter((i) => cats.includes(i.cat)).map((i) => ({
      tool: { kind: 'item', type: i.id },
      name: i.name,
      price: `${i.cost.toLocaleString('fr-FR')} €`,
      img: itemThumb(i.id),
      desc: i.desc,
      ...(w.hasResearch(i.research) ? {} : { locked: 'Recherche' }),
    }));
  switch (cat) {
    case 'allee':
      return [
        { tool: { kind: 'path' }, name: 'Allée', price: `${PATH_COST} € / case`, glyph: 'allee', desc: 'Glisse pour tracer. Les visiteurs ne marchent que sur les allées.' },
        { tool: { kind: 'demolish' }, name: 'Démolir', price: 'remboursé 40 %', glyph: 'demolir', desc: 'Retire une allée, un aménagement, un arbre ou un enclos vide.' },
      ];
    case 'enclos':
      return ([1, 2, 3] as const).map((f) => ({ tool: { kind: 'enclos', fence: f }, name: ['', 'Barrière en bois', 'Grillage renforcé', 'Mur de pierre'][f] as string, price: `${FENCE_COST[f]} € / m`, glyph: 'enclos', desc: ['', 'Pour les herbivores paisibles et les oiseaux.', 'Pour les animaux vifs ou grimpeurs.', 'Pour les grands fauves et les géants.'][f] as string }));
    case 'terrain':
      return [
        ...BIOME_IDS.map((b) => ({ tool: { kind: 'terrain', biome: b, brush: 3 } as Tool, name: BIOMES[b].name, price: `${BIOMES[b].cost} € / case`, img: biomeThumb(b), desc: 'Pinceau 3 × 3. Le terrain fait le bonheur des animaux.' })),
        { tool: { kind: 'flora', code: 1 }, name: 'Arbre', price: '30 €', img: itemThumb('arbre'), desc: 'Végétation adaptée au terrain.' },
        { tool: { kind: 'flora', code: 2 }, name: 'Buisson', price: '30 €', img: itemThumb('buisson'), desc: 'Buisson ou roseaux.' },
        { tool: { kind: 'flora', code: 3 }, name: 'Rocher', price: '30 €', img: itemThumb('rocher'), desc: 'Un gros rocher.' },
      ];
    case 'habitat':
      return itemCards(['habitat']);
    case 'visiteurs':
      return itemCards(['visiteurs']);
    case 'deco':
      return itemCards(['service', 'deco']);
    default:
      return [];
  }
}

/** Barre d'outils du bas : catégories puis tiroir d'outils. */
export class Toolbar {
  readonly root = h('div', { class: 'toolbar', 'data-testid': 'toolbar' });
  private drawer = h('div', { class: 'drawer' });
  private tabs = h('div', { class: 'tabs' });
  cat: Category = 'main';
  onTool: (t: Tool) => void = () => {};
  onPanel: (c: Category) => void = () => {};
  current: Tool = { kind: 'inspect' };

  constructor(private world: () => World) {
    this.root.append(this.drawer, this.tabs);
    for (const c of CATEGORIES) {
      this.tabs.append(
        h('button', { class: 'tab', 'data-cat': c.id, 'data-testid': `cat-${c.id}`, title: c.label, onclick: () => this.select(c.id) }, h('span', { html: icon(c.icon) }), h('b', {}, c.label)),
      );
    }
    this.render();
  }

  select(c: Category): void {
    if (c === this.cat && c !== 'main') c = 'main';
    this.cat = c;
    if (c === 'personnel' || c === 'recherche' || c === 'finances') {
      this.onPanel(c);
      this.cat = 'main';
    }
    if (this.cat === 'main') this.choose({ kind: 'inspect' });
    this.render();
  }

  choose(t: Tool): void {
    this.current = t;
    this.onTool(t);
    this.render();
  }

  render(): void {
    for (const b of this.tabs.querySelectorAll<HTMLElement>('.tab')) b.classList.toggle('on', b.dataset.cat === this.cat);
    clear(this.drawer);
    const list = cards(this.world(), this.cat);
    this.drawer.classList.toggle('open', list.length > 0);
    for (const c of list) {
      const on = toolKey(c.tool) === toolKey(this.current);
      const btn = h(
        'button',
        { class: `card${on ? ' on' : ''}${c.locked ? ' locked' : ''}`, 'data-testid': `tool-${toolKey(c.tool)}`, title: c.desc, onclick: () => (c.locked ? undefined : this.choose(c.tool)) },
        c.img ? h('img', { src: c.img, alt: '' }) : h('span', { class: 'glyph', html: icon(c.glyph ?? 'main') }),
        h('b', {}, c.name),
        h('small', {}, c.locked ? `🔒 ${c.locked}` : c.price),
      );
      this.drawer.append(btn);
    }
  }
}
