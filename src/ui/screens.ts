import { SCENARIOS, FREE_PLAY, type ScenarioDef } from '../data/scenarios';
import { SPECIES } from '../data/species';
import { generateMap } from '../core/mapgen';
import { medalFor } from '../core/objectives';
import { SLOTS, slotInfo, type Progress, type Slot, type SlotStore } from '../core/save';
import type { World } from '../core/world';
import type { Ecran } from '../native/retour';
import { BIOMES, biomeAt } from '../data/biomes';
import { ctx2d, makeCanvas } from '../render/paint';
import { clear, euro, fmt, h } from './dom';
import { icon } from './icons';
import { speciesThumb } from './thumbs';

const MEDAL: Record<string, string> = { or: 'Médaille d’or', argent: 'Médaille d’argent', bronze: 'Médaille de bronze' };

/** Miniature de carte (vue de dessus en losange). */
function mapPreview(sc: ScenarioDef): string {
  const m = generateMap(sc, 1234);
  const c = makeCanvas(220, 120);
  const g = ctx2d(c);
  const s = 110 / (m.w + m.h) * 2;
  for (let y = 0; y < m.h; y++) {
    for (let x = 0; x < m.w; x++) {
      const b = BIOMES[biomeAt(m.biome[y * m.w + x] ?? 0)];
      g.fillStyle = m.flora[y * m.w + x] === 1 ? b.shade : b.base;
      const px = 110 + (x - y) * s * 0.5 * 2 * 0.95;
      const py = 6 + (x + y) * s * 0.25 * 2 * 0.95;
      g.fillRect(px - s, py, s * 2, s);
    }
  }
  return c.toDataURL();
}

export class Screens {
  readonly root = h('div', { class: 'screens' });
  onNew: (scenario: string, name: string) => void = () => {};
  onLoad: (slot: Slot) => void = () => {};
  onResume: () => void = () => {};
  onSave: (slot: Slot) => void = () => {};
  onQuit: () => void = () => {};
  onContinueFree: () => void = () => {};
  private previews = new Map<string, string>();
  /** Écran affiché (« jeu » quand aucun) et ce que fait sa croix (repris par le bouton retour). */
  current: Ecran = 'title';
  private back: () => void = () => {};

  constructor(private store: SlotStore, private progress: () => Progress) {}

  hide(): void {
    this.current = 'jeu';
    clear(this.root);
    this.root.className = 'screens';
    document.body.dataset.screen = 'jeu';
  }

  /** Bouton retour du téléphone : fait comme la croix de l'écran affiché. */
  retour(): void {
    this.back();
  }

  private show(cls: Exclude<Ecran, 'jeu'>, back: () => void, ...kids: (Node | null)[]): void {
    this.current = cls;
    this.back = back;
    clear(this.root);
    this.root.className = `screens on ${cls}`;
    this.root.append(...kids.filter((k): k is Node => !!k));
  }

  title(): void {
    document.body.dataset.screen = 'titre';
    const auto = slotInfo(this.store, 'auto');
    this.show('title', () => {},
      h('div', { class: 'title-card' },
        h('div', { class: 'logo' }, h('span', { class: 'logo-mark', html: icon('patte') }), h('h1', {}, 'KEVARCHE'), h('p', {}, 'La réserve des vents')),
        h('p', { class: 'tagline' }, 'Recueille, soigne, fais naître… et rends à la nature.'),
        h('div', { class: 'menu' },
          auto ? h('button', { class: 'btn big', 'data-testid': 'continue', onclick: () => this.onLoad('auto') }, `Continuer · ${auto.park}, jour ${auto.day + 1}`) : null,
          h('button', { class: `btn big${auto ? ' ghost' : ''}`, 'data-testid': 'campaign', onclick: () => this.campaign() }, 'Campagne'),
          h('button', { class: 'btn ghost', 'data-testid': 'free', onclick: () => this.found(FREE_PLAY) }, 'Réserve libre'),
          h('button', { class: 'btn ghost', 'data-testid': 'load', onclick: () => this.loadMenu() }, 'Charger une partie'),
        ),
        h('small', { class: 'credits' }, 'Un jeu de Kevin · 22 espèces · 6 réserves'),
      ),
    );
  }

  campaign(): void {
    const prog = this.progress();
    const grid = h('div', { class: 'scen-grid' });
    SCENARIOS.forEach((sc, i) => {
      const prev = SCENARIOS[i - 1];
      const locked = i > 0 && prev && !prog.done[prev.id];
      let img = this.previews.get(sc.id);
      if (!img) {
        img = mapPreview(sc);
        this.previews.set(sc.id, img);
      }
      const medal = prog.done[sc.id];
      grid.append(h('button', { class: `scen${locked ? ' locked' : ''}`, style: `--accent:${sc.accent}`, 'data-testid': `scen-${sc.id}`, onclick: () => (locked ? undefined : this.found(sc)) },
        h('img', { src: img, alt: '' }),
        h('span', { class: 'num' }, `${i + 1}`),
        h('b', {}, sc.name),
        h('small', {}, sc.region),
        h('p', {}, locked ? 'Termine la réserve précédente pour débloquer celle-ci.' : sc.pitch),
        h('div', { class: 'sp-row' }, ...sc.species.slice(0, 6).map((s) => h('img', { src: speciesThumb(s, 48), alt: SPECIES[s]?.name ?? '', title: SPECIES[s]?.name ?? '' }))),
        medal ? h('em', { class: `medal m-${medal}` }, MEDAL[medal] ?? '') : null,
      ));
    });
    this.show('campaign', () => this.title(), h('div', { class: 'sheet' }, h('header', {}, h('h2', {}, 'Campagne'), h('button', { class: 'iconbtn', html: icon('fermer'), onclick: () => this.title() })), grid));
  }

  found(sc: ScenarioDef): void {
    const input = h('input', { type: 'text', maxlength: 24, value: 'Kevarche', 'data-testid': 'park-name' }) as HTMLInputElement;
    const back = () => (sc.id === 'libre' ? this.title() : this.campaign());
    this.show('found', back, h('div', { class: 'sheet narrow' },
      h('header', {}, h('h2', {}, sc.name), h('button', { class: 'iconbtn', html: icon('fermer'), onclick: back })),
      h('p', { class: 'lead' }, sc.pitch),
      sc.goals.length ? h('div', { class: 'brief' }, h('b', {}, 'Objectifs'), h('ul', {}, ...sc.goals.map((g) => h('li', {}, goalText(g))))) : null,
      h('div', { class: 'facts' }, h('span', {}, `Budget ${euro(sc.money)}`), h('span', {}, `${sc.pc} points de conservation`), h('span', {}, `${sc.species.length} espèces`), sc.goldDays ? h('span', {}, `Or en ${sc.goldDays} jours`) : null),
      h('label', { class: 'field' }, h('span', {}, 'Nom de ta réserve'), input),
      h('button', { class: 'btn big', 'data-testid': 'start', onclick: () => this.onNew(sc.id, input.value.trim() || 'Kevarche') }, 'Ouvrir la réserve'),
    ));
  }

  loadMenu(inGame = false): void {
    const rows = SLOTS.map((slot) => {
      const info = slotInfo(this.store, slot);
      return h('div', { class: 'slot' },
        h('div', {}, h('b', {}, slot === 'auto' ? 'Sauvegarde automatique' : `Emplacement ${slot}`), h('small', {}, info ? `${info.park} · ${info.scenario} · jour ${info.day + 1} · ${info.animals} animaux` : 'Vide')),
        h('div', { class: 'row' },
          inGame && slot !== 'auto' ? h('button', { class: 'btn tiny', 'data-testid': `save-${slot}`, onclick: () => (this.onSave(slot), this.loadMenu(true)) }, 'Sauver ici') : null,
          info ? h('button', { class: 'btn tiny ghost', 'data-testid': `load-${slot}`, onclick: () => this.onLoad(slot) }, 'Charger') : null,
        ),
      );
    });
    const back = () => (inGame ? this.onResume() : this.title());
    this.show('load', back, h('div', { class: 'sheet narrow' }, h('header', {}, h('h2', {}, inGame ? 'Sauvegarder / charger' : 'Charger une partie'), h('button', { class: 'iconbtn', html: icon('fermer'), onclick: back })), ...rows));
  }

  pause(): void {
    this.show('pause', () => this.onResume(), h('div', { class: 'sheet narrow' },
      h('header', {}, h('h2', {}, 'Pause'), h('button', { class: 'iconbtn', html: icon('fermer'), onclick: () => this.onResume() })),
      h('button', { class: 'btn wide', 'data-testid': 'resume', onclick: () => this.onResume() }, 'Reprendre'),
      h('button', { class: 'btn wide ghost', 'data-testid': 'saves', onclick: () => this.loadMenu(true) }, 'Sauvegarder / charger'),
      h('button', { class: 'btn wide ghost', 'data-testid': 'to-title', onclick: () => this.onQuit() }, 'Retour au titre'),
      h('p', { class: 'muted' }, 'Raccourcis : Espace pause, 1-3 vitesse, Échap annule l’outil, molette ou pincer pour zoomer.'),
    ));
  }

  end(w: World): void {
    const s = w.s;
    const won = s.victory;
    const medal = won && w.scenario.goldDays ? medalFor(w.scenario.goldDays, s.victoryDay) : null;
    this.show('end', () => this.onQuit(), h('div', { class: 'sheet narrow' },
      h('div', { class: `end-badge ${won ? 'win' : 'lose'}`, html: icon(won ? 'etoile' : 'coeur') }),
      h('h2', {}, won ? 'Réserve accomplie !' : 'La réserve a fermé'),
      h('p', { class: 'lead' }, won ? `${s.parkName} est devenue une référence. ${medal ? `${MEDAL[medal]} (jour ${s.victoryDay + 1}).` : ''}` : 'Les dettes ont eu raison de la réserve. Les animaux ont été confiés à d’autres refuges.'),
      h('div', { class: 'stats' },
        ...[
          ['Visiteurs', fmt(s.stats.visitorsTotal)],
          ['Naissances', fmt(s.stats.births)],
          ['Relâchés', fmt(s.stats.released)],
          ['Réputation', `${fmt(s.reputation, 1)} ★`],
        ].map(([k, v]) => h('div', {}, h('small', {}, k as string), h('b', {}, v as string))),
      ),
      won ? h('button', { class: 'btn wide', 'data-testid': 'keep-playing', onclick: () => this.onContinueFree() }, 'Continuer à faire grandir la réserve') : null,
      h('button', { class: 'btn wide ghost', 'data-testid': 'to-campaign', onclick: () => (this.onQuit(), this.campaign()) }, 'Campagne'),
    ));
  }
}

function goalText(g: ScenarioDef['goals'][number]): string {
  switch (g.kind) {
    case 'enclos':
      return `${g.n} enclos habités`;
    case 'especes':
      return `${g.n} espèces différentes`;
    case 'animaux':
      return `${g.n} animaux`;
    case 'visiteurs':
      return `${g.n.toLocaleString('fr-FR')} visiteurs`;
    case 'reputation':
      return `Réputation de ${g.n.toLocaleString('fr-FR')} ★`;
    case 'bienetre':
      return `Bien-être moyen de ${g.n} %`;
    case 'naissances':
      return `${g.n} naissance${g.n > 1 ? 's' : ''}${g.status ? ' d’espèces menacées' : ''}`;
    case 'relaches':
      return `${g.n} animal${g.n > 1 ? 'aux' : ''} relâché${g.n > 1 ? 's' : ''} dans la nature`;
    case 'recherches':
      return `${g.n} recherches`;
    case 'argent':
      return `${g.n.toLocaleString('fr-FR')} € en caisse`;
    case 'espece_bienetre':
      return `${g.count} ${SPECIES[g.species]?.plural.toLowerCase() ?? ''} à ${g.n} % de bien-être`;
  }
}
