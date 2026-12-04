import { SCENARIOS, FREE_PLAY, scenarioById, type ScenarioDef } from '../data/scenarios';
import { SPECIES } from '../data/species';
import { generateMap } from '../core/mapgen';
import { nextScenario, scenarioRank } from '../core/campaign';
import { medalFor } from '../core/objectives';
import { echec, victoire } from '../core/praise';
import { SLOTS, slotInfo, type Progress, type Slot, type SlotStore } from '../core/save';
import type { World } from '../core/world';
import type { Ecran } from '../native/retour';
import { BIOMES, biomeAt } from '../data/biomes';
import { ctx2d, makeCanvas } from '../render/paint';
import { clear, euro, h } from './dom';
import { icon } from './icons';
import { speciesThumb } from './thumbs';
import { CARNET, MOTS, planche } from './carnet/vocabulaire';
import { tampon } from './carnet/tampon';
import { FOUGERE } from './carnet/croquis';

const MEDAL: Record<string, string> = { or: '★ Médaille d’or', argent: '★ Médaille d’argent', bronze: '★ Médaille de bronze' };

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

  /**
   * Accueil : un seul gros bouton (« Jouer » ou « Continuer »), sous le pouce. Un nouveau joueur
   * entre en un toucher dans la première réserve ; le reste est en boutons discrets.
   */
  title(): void {
    document.body.dataset.screen = 'titre';
    const auto = slotInfo(this.store, 'auto');
    const next = nextScenario(this.progress().done);
    const saved = SLOTS.some((slot) => slotInfo(this.store, slot));
    const hero = auto
      ? h('button', { class: 'btn hero', 'data-testid': 'continue', onclick: () => this.onLoad('auto') }, h('b', {}, MOTS.reprendre), h('small', {}, `${auto.park} · jour ${auto.day + 1}`))
      : h('button', { class: 'btn hero', 'data-testid': 'play', onclick: () => this.onNew(next.id, 'Kevarche') }, h('b', {}, MOTS.partir), h('small', {}, `Réserve ${scenarioRank(next.id)} · ${next.name}`));
    this.show('title', () => {},
      h('div', { class: 'title-card' },
        // Page de garde du carnet de terrain : en-tête imprimé, titre à la main, croquis à l'encre et tampon.
        h('div', { class: 'title-head page-carnet' },
          h('p', { class: 'carnet-entete' }, h('span', {}, CARNET.entete), h('span', {}, CARNET.numero)),
          h('div', { class: 'logo' }, h('h1', {}, 'Kevarche'), h('p', {}, 'La réserve des vents')),
          h('p', { class: 'tagline' }, 'Recueille, soigne, fais naître… et rends à la nature.'),
          h('p', { class: 'carnet-champ' }, h('span', {}, 'Observateur'), h('b', {}, CARNET.observateur)),
          h('small', { class: 'credits' }, 'Relevés : 22 espèces · 6 réserves'),
          h('span', { class: 'carnet-croquis', html: FOUGERE }),
          tampon('Espèces', '22', 'recensées', 'terre', 'tampon-titre'),
        ),
        h('div', { class: 'menu' },
          hero,
          h('div', { class: 'title-links' },
            h('button', { class: 'btn ghost small', 'data-testid': 'campaign', onclick: () => this.campaign() }, MOTS.campagne),
            h('button', { class: 'btn ghost small', 'data-testid': 'free', onclick: () => this.found(FREE_PLAY) }, MOTS.libre),
            saved ? h('button', { class: 'btn ghost small', 'data-testid': 'load', onclick: () => this.loadMenu() }, MOTS.charger) : null,
          ),
        ),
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
        h('span', { class: 'num' }, planche(i + 1)),
        h('b', {}, sc.name),
        h('small', {}, sc.region),
        h('p', {}, locked ? 'Termine la réserve précédente pour débloquer celle-ci.' : sc.pitch),
        h('div', { class: 'sp-row' }, ...sc.species.slice(0, 6).map((s) => h('img', { src: speciesThumb(s, 48), alt: SPECIES[s]?.name ?? '', title: SPECIES[s]?.name ?? '' }))),
        medal ? h('em', { class: `medal m-${medal}` }, MEDAL[medal] ?? '') : locked ? h('em', { class: 'medal m-verrou' }, '🔒 Verrouillée') : null,
      ));
    });
    this.show('campaign', () => this.title(), h('div', { class: 'sheet' }, h('header', {}, h('h2', {}, 'Campagne'), h('button', { class: 'iconbtn', title: 'Fermer', 'data-testid': 'screen-close', html: icon('fermer'), onclick: () => this.title() })), grid));
  }

  found(sc: ScenarioDef): void {
    const input = h('input', { type: 'text', maxlength: 24, value: 'Kevarche', 'data-testid': 'park-name' }) as HTMLInputElement;
    const back = () => (sc.id === 'libre' ? this.title() : this.campaign());
    this.show('found', back, h('div', { class: 'sheet narrow' },
      h('header', {}, h('h2', {}, sc.name), h('button', { class: 'iconbtn', title: 'Fermer', 'data-testid': 'screen-close', html: icon('fermer'), onclick: back })),
      h('p', { class: 'lead' }, sc.pitch),
      sc.goals.length ? h('div', { class: 'brief' }, h('b', {}, 'Objectifs'), h('ul', {}, ...sc.goals.map((g) => h('li', {}, goalText(g))))) : null,
      h('div', { class: 'facts' }, h('span', {}, `Budget ${euro(sc.money)}`), h('span', {}, `${sc.pc} points de conservation`), h('span', {}, `${sc.species.length} espèces`), sc.goldDays ? h('span', {}, `Or en ${sc.goldDays} jours`) : null),
      h('label', { class: 'field' }, h('span', {}, 'Nom de ta réserve'), input),
      h('button', { class: 'btn big', 'data-testid': 'start', onclick: () => this.onNew(sc.id, input.value.trim() || 'Kevarche') }, MOTS.fonder),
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
    this.show('load', back, h('div', { class: 'sheet narrow' }, h('header', {}, h('h2', {}, inGame ? 'Sauvegarder / charger' : 'Charger une partie'), h('button', { class: 'iconbtn', title: 'Fermer', 'data-testid': 'screen-close', html: icon('fermer'), onclick: back })), ...rows));
  }

  pause(): void {
    this.show('pause', () => this.onResume(), h('div', { class: 'sheet narrow' },
      h('header', {}, h('h2', {}, 'Pause'), h('button', { class: 'iconbtn', title: 'Fermer', 'data-testid': 'screen-close', html: icon('fermer'), onclick: () => this.onResume() })),
      h('button', { class: 'btn wide', 'data-testid': 'resume', onclick: () => this.onResume() }, MOTS.retour),
      h('button', { class: 'btn wide ghost', 'data-testid': 'saves', onclick: () => this.loadMenu(true) }, 'Sauvegarder / charger'),
      h('button', { class: 'btn wide ghost', 'data-testid': 'to-title', onclick: () => this.onQuit() }, 'Retour au titre'),
      h('p', { class: 'muted' }, 'Raccourcis : Espace pause, 1-3 vitesse, Échap annule l’outil, molette ou pincer pour zoomer.'),
    ));
  }

  /**
   * Fin de partie. Victoire : les éléments arrivent en file (un toutes les 300 ms, `--i`), la
   * suite en dernier ; les boutons, eux, répondent tout de suite. Faillite : la raison, les
   * chiffres, et une relance en un toucher.
   */
  end(w: World): void {
    const s = w.s;
    const sc = w.scenario;
    const file = (i: number, el: HTMLElement): HTMLElement => {
      el.style.setProperty('--i', String(i));
      return el;
    };
    if (!s.victory) {
      const e = echec(s.money, s.finance);
      this.show('end', () => this.onQuit(), h('div', { class: 'sheet narrow lose' },
        h('div', { class: 'end-badge lose', html: icon('coeur') }),
        h('h2', { 'data-testid': 'end-title' }, e.titre),
        h('p', { class: 'lead', 'data-testid': 'end-why' }, e.pourquoi),
        h('p', { class: 'end-facts', 'data-testid': 'end-facts' }, e.constat),
        h('p', { class: 'muted end-tip' }, e.conseil),
        h('button', { class: 'btn hero', 'data-testid': 'retry', onclick: () => this.onNew(sc.id, s.parkName) }, h('b', {}, 'Recommencer')),
        h('button', { class: 'btn wide ghost', 'data-testid': 'to-campaign', onclick: () => (this.onQuit(), this.campaign()) }, 'Campagne'),
      ));
      return;
    }
    const medal = sc.goldDays ? medalFor(sc.goldDays, s.victoryDay) : null;
    const v = victoire({ scenario: sc, parkName: s.parkName, victoryDay: s.victoryDay, medal, stats: s.stats, reputation: s.reputation });
    const suite = v.suite.scenario;
    let i = 0;
    this.show('end', () => this.onQuit(), h('div', { class: 'sheet narrow win file' },
      file(i++, h('div', { class: 'end-badge win' }, v.vedette ? h('img', { src: speciesThumb(v.vedette, 120), alt: SPECIES[v.vedette]?.name ?? '' }) : h('span', { html: icon('etoile') }))),
      tampon('Réserve', '✓', 'recensée', 'herbier', 'tampon-fin'),
      file(i++, h('h2', { 'data-testid': 'end-title' }, v.titre)),
      file(i++, h('p', { class: 'lead', 'data-testid': 'end-feat' }, `${s.parkName} · ${v.exploit}`)),
      h('div', { class: 'stats' }, ...v.chiffres.map((c) => file(i++, h('div', {}, h('small', {}, c.label), h('b', {}, c.value))))),
      file(i++, h('p', { class: 'end-next', 'data-testid': 'end-next' }, h('span', { html: icon(suite ? 'cible' : 'etoile') }), v.suite.texte)),
      suite
        ? h('button', { class: 'btn hero', 'data-testid': 'next-reserve', onclick: () => (this.onQuit(), this.found(scenarioById(suite))) }, h('b', {}, suite === 'libre' ? 'Réserve libre' : 'Réserve suivante'))
        : null,
      h('div', { class: 'end-links' },
        h('button', { class: `btn${suite ? ' ghost' : ''}`, 'data-testid': 'keep-playing', onclick: () => this.onContinueFree() }, 'Continuer ici'),
        h('button', { class: 'btn ghost', 'data-testid': 'to-campaign', onclick: () => (this.onQuit(), this.campaign()) }, 'Campagne'),
      ),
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
