import { ITEMS } from '../data/items';
import { RESEARCH_LIST } from '../data/research';
import { FENCE_LABEL, FOOD_LABEL, SPECIES, STATUS_LABEL } from '../data/species';
import * as C from '../core/commands';
import { STAFF, STAFF_ROLES } from '../core/constants';
import type { Animal, Enclosure } from '../core/state';
import { staffActivity } from '../core/staff';
import { expectedDaily, fairPrice } from '../core/visitors';
import { CRITERIA, evaluate, habitatScore } from '../core/welfare';
import type { World } from '../core/world';
import { bar, clear, euro, fmt, h } from './dom';
import { TON } from './hud';
import { icon } from './icons';
import { itemThumb, speciesThumb } from './thumbs';

export type PanelKind = { kind: 'enc'; id: number; animal?: number } | { kind: 'item'; id: number } | { kind: 'personnel' } | { kind: 'recherche' } | { kind: 'finances' } | { kind: 'rescue' };

/** Panneau latéral (ordinateur) ou feuille du bas (téléphone). */
export class Panels {
  readonly root = h('aside', { class: 'panel hidden', 'data-testid': 'panel' });
  private body = h('div', { class: 'panel-body' });
  private title = h('h2', {});
  current: PanelKind | null = null;
  onClose: () => void = () => {};
  onResult: (r: C.Result, ok?: string) => void = () => {};
  private sig = '';

  constructor(private world: () => World) {
    this.root.append(h('header', {}, this.title, h('button', { class: 'iconbtn', 'data-testid': 'panel-close', html: icon('fermer'), onclick: () => this.close() })), this.body);
  }

  open(p: PanelKind): void {
    this.current = p;
    this.sig = '';
    this.root.classList.remove('hidden');
    this.refresh(true);
  }

  close(): void {
    this.current = null;
    this.root.classList.add('hidden');
    this.onClose();
  }

  private act(r: C.Result, ok?: string): void {
    this.onResult(r, ok);
    this.refresh(true);
  }

  /** Redessine si l'état affiché a changé (appelé plusieurs fois par seconde). */
  refresh(force = false): void {
    const p = this.current;
    if (!p) return;
    const w = this.world();
    const sig = this.signature(w, p);
    if (!force && sig === this.sig) return;
    this.sig = sig;
    const scroll = this.body.scrollTop;
    clear(this.body);
    switch (p.kind) {
      case 'enc':
        this.enclosure(w, p.id, p.animal);
        break;
      case 'item':
        this.item(w, p.id);
        break;
      case 'personnel':
        this.staff(w);
        break;
      case 'recherche':
        this.research(w);
        break;
      case 'finances':
        this.finances(w);
        break;
      case 'rescue':
        this.rescue(w);
        break;
    }
    this.body.scrollTop = scroll;
  }

  private signature(w: World, p: PanelKind): string {
    const s = w.s;
    const base = `${p.kind}:${Math.floor(s.money / 50)}:${s.pc}:${s.research.done.length}`;
    if (p.kind === 'enc') {
      const e = w.enc(p.id);
      const an = w.animalsIn(p.id).map((a) => `${a.id}${a.sick ? 's' : ''}${a.pregnant ? 'p' : ''}${Math.round(a.health / 10)}${Math.floor(a.age)}`).join(',');
      return `${base}:${e?.species}:${e?.welfare}:${e?.fence}:${Math.round((e?.food ?? 0) / 10)}:${w.itemsIn(p.id).length}:${an}:${p.animal}:${w.terrainRev}`;
    }
    if (p.kind === 'personnel') return `${base}:${s.staff.map((m) => `${m.role}${m.task}${m.busy > 0 ? 1 : 0}`).join()}`;
    if (p.kind === 'recherche') return `${base}:${s.research.current}:${s.research.progress.toFixed(1)}`;
    if (p.kind === 'finances') return `${base}:${s.finance.length}:${s.ticket}:${s.log.length}:${Math.round(s.reputation * 10)}`;
    if (p.kind === 'rescue') return `${base}:${s.rescue?.species}:${s.enclosures.length}`;
    return base;
  }

  /* ----------------------------- Enclos ----------------------------- */

  private enclosure(w: World, id: number, selected?: number): void {
    const e = w.enc(id);
    if (!e) return this.close();
    const sp = e.species ? SPECIES[e.species] : undefined;
    this.title.textContent = e.name;
    if (!sp) {
      this.body.append(h('p', { class: 'lead' }, 'Quelle espèce accueillir ici ? Le pourcentage indique si le terrain actuel lui convient.'));
      const grid = h('div', { class: 'species-grid' });
      for (const sid of w.scenario.species) {
        const s = SPECIES[sid];
        if (!s) continue;
        const fit = Math.round(Math.min(1, habitatScore(w, e, s) / 0.8) * 100);
        const cost = C.animalCost(sid);
        grid.append(
          h('button', { class: 'species-card', 'data-testid': `species-${sid}`, onclick: () => this.act(C.setSpecies(w, id, sid)) },
            h('img', { src: speciesThumb(sid), alt: '' }),
            h('b', {}, s.name),
            h('small', {}, `${STATUS_LABEL[s.status]} · ${cost.pc} pts`),
            h('span', { class: `fit ${fit >= 70 ? 'bon' : fit >= 45 ? 'moyen' : 'mauvais'}` }, `Terrain ${fit} %`),
          ),
        );
      }
      this.body.append(grid, this.encActions(w, e));
      return;
    }
    const rep = evaluate(w, e);
    const animals = w.animalsIn(id);
    const cost = C.animalCost(sp.id);
    this.body.append(
      h('div', { class: 'sp-head' },
        h('img', { src: speciesThumb(sp.id, 120), alt: '' }),
        h('div', {},
          h('b', {}, sp.name),
          h('i', {}, sp.latin),
          h('span', { class: `status s-${sp.status}` }, STATUS_LABEL[sp.status]),
          h('small', {}, `${FOOD_LABEL[sp.food]} · groupe de ${sp.group[0]} à ${sp.group[1]} · ${FENCE_LABEL[sp.fence].toLowerCase()} au minimum`),
        ),
      ),
      h('p', { class: 'blurb' }, sp.blurb),
      h('div', { class: 'welfare' }, h('div', { class: `ring ${rep.total >= 70 ? 'bon' : rep.total >= 45 ? 'moyen' : 'mauvais'}`, style: `--v:${rep.total}` }, h('b', { 'data-testid': 'welfare' }, `${rep.total}`), h('small', {}, 'bien-être')),
        h('div', { class: 'criteria' }, ...CRITERIA.map((c) => h('div', { class: 'crit' }, h('span', {}, c.label), bar(rep[c.key])))),
      ),
    );
    if (rep.advice.length) this.body.append(h('ul', { class: 'advice' }, ...rep.advice.slice(0, 4).map((a) => h('li', {}, a))));
    this.body.append(
      h('div', { class: 'row' },
        h('button', { class: 'btn', 'data-testid': 'buy-animal', onclick: () => this.act(C.buyAnimal(w, id)) }, h('span', { html: icon('patte') }), `Accueillir un animal · ${cost.pc} pts + ${euro(cost.money)}`),
      ),
      h('h3', {}, `Pensionnaires (${animals.length})`),
    );
    const list = h('div', { class: 'animals' });
    for (const a of animals) list.append(this.animalRow(w, a, a.id === selected));
    if (!animals.length) list.append(h('p', { class: 'muted' }, 'Aucun animal pour l’instant. Aménage l’enclos puis accueille tes premiers pensionnaires.'));
    this.body.append(list, this.encActions(w, e));
  }

  private animalRow(w: World, a: Animal, sel: boolean): HTMLElement {
    const sp = SPECIES[a.species];
    const baby = sp && a.age < sp.maturity;
    const tags = [a.bornHere ? 'né ici' : '', baby ? 'petit' : '', a.pregnant ? 'attend un petit' : '', a.sick ? 'malade' : ''].filter(Boolean);
    const can = C.canRelease(w, a);
    return h('div', { class: `animal${sel ? ' sel' : ''}` },
      h('div', { class: 'a-main' }, h('b', {}, `${a.name} ${a.sex === 'M' ? '♂' : '♀'}`), h('small', {}, `${Math.floor(a.age)} j · santé ${Math.round(a.health)} %${tags.length ? ` · ${tags.join(', ')}` : ''}`)),
      h('div', { class: 'a-act' },
        h('button', { class: `btn tiny${can.ok ? '' : ' disabled'}`, title: can.ok ? 'Le relâcher dans la nature' : can.reason, 'data-testid': 'release', onclick: () => this.act(C.releaseAnimal(w, a.id)) }, can.ok ? `Relâcher +${C.releaseValue(w, a)}` : 'Relâcher'),
        h('button', { class: 'btn tiny ghost', title: 'Confier à une réserve partenaire', onclick: () => this.act(C.transferAnimal(w, a.id)) }, 'Confier'),
      ),
    );
  }

  private encActions(w: World, e: Enclosure): HTMLElement {
    const food = Math.round(e.food);
    return h('div', { class: 'enc-foot' },
      h('div', { class: 'facts' }, h('span', {}, `${e.w} × ${e.h} cases`), h('span', {}, FENCE_LABEL[e.fence]), h('span', {}, `Mangeoire ${food} %`), h('span', {}, `Propreté ${Math.round(e.clean)} %`), C.gateReachable(w, e) ? null : h('span', { class: 'warn' }, 'Porte sans allée !')),
      h('div', { class: 'row' },
        e.fence < 3 ? h('button', { class: 'btn small ghost', onclick: () => this.act(C.upgradeFence(w, e.id), 'Clôture renforcée.') }, 'Renforcer la clôture') : null,
        h('button', { class: 'btn small ghost', onclick: () => {
          const n = prompt('Nom de l’enclos', e.name);
          if (n) this.act(C.renameEnclosure(w, e.id, n));
        } }, 'Renommer'),
        e.species && !w.animalsIn(e.id).length ? h('button', { class: 'btn small ghost', onclick: () => this.act(C.setSpecies(w, e.id, null)) }, 'Changer d’espèce') : null,
        h('button', { class: 'btn small danger', onclick: () => {
          const r = C.removeEnclosure(w, e.id);
          this.act(r);
          if (r.ok) this.close();
        } }, 'Démolir'),
      ),
    );
  }

  /* ----------------------------- Aménagement ----------------------------- */

  private item(w: World, id: number): void {
    const it = w.s.items.find((i) => i.id === id);
    const def = it ? ITEMS[it.type] : undefined;
    if (!it || !def) return this.close();
    this.title.textContent = def.name;
    this.body.append(
      h('div', { class: 'item-head' }, h('img', { src: itemThumb(it.type), alt: '' }), h('p', {}, def.desc)),
      h('div', { class: 'facts' }, h('span', {}, `Coût ${euro(def.cost)}`), def.upkeep ? h('span', {}, `Entretien ${euro(def.upkeep)}/j`) : null, def.price ? h('span', {}, `Prix ${euro(def.price)}`) : null),
      h('div', { class: 'row' }, h('button', { class: 'btn small danger', onclick: () => {
        const r = C.demolish(w, it.x, it.y);
        this.act(r);
        if (r.ok) this.close();
      } }, 'Démolir')),
    );
  }

  /* ----------------------------- Personnel ----------------------------- */

  private staff(w: World): void {
    this.title.textContent = 'Équipe';
    const keepers = w.s.staff.filter((m) => m.role === 'soigneur').length;
    const need = w.s.enclosures.filter((e) => w.animalsIn(e.id).length).length;
    this.body.append(h('p', { class: 'lead' }, keepers * 3 >= need ? 'Tes soigneurs suffisent pour nourrir tous les enclos.' : `Il faudrait ${Math.ceil(need / 3)} soigneurs pour ${need} enclos habités.`));
    for (const role of STAFF_ROLES) {
      const def = STAFF[role];
      const n = w.s.staff.filter((m) => m.role === role).length;
      this.body.append(h('div', { class: 'staff-row' },
        h('div', {}, h('b', {}, `${def.plural} · ${n}`), h('small', {}, `${def.desc} ${euro(def.salary)}/jour, embauche ${euro(def.hire)}.`)),
        h('div', { class: 'stepper' },
          h('button', { class: 'btn tiny ghost', 'data-testid': `fire-${role}`, onclick: () => this.act(C.fire(w, role)) }, '−'),
          h('button', { class: 'btn tiny', 'data-testid': `hire-${role}`, onclick: () => this.act(C.hire(w, role)) }, '+'),
        ),
      ));
    }
    if (w.s.staff.length) {
      this.body.append(h('h3', {}, 'En ce moment'));
      this.body.append(h('ul', { class: 'activity' }, ...w.s.staff.slice(0, 14).map((m) => h('li', {}, h('b', {}, m.name), ` — ${staffActivity(w, m)}`))));
    }
  }

  /* ----------------------------- Recherche ----------------------------- */

  private research(w: World): void {
    this.title.textContent = 'Science et conservation';
    const r = w.s.research;
    const n = w.s.staff.filter((m) => m.role === 'chercheur').length;
    this.body.append(h('p', { class: 'lead' }, `Les recherches coûtent des points de conservation. ${n ? `${n} chercheur${n > 1 ? 's' : ''} au travail.` : 'Sans chercheur, elles avancent lentement : construis une station de recherche.'}`));
    for (const def of RESEARCH_LIST) {
      const done = r.done.includes(def.id);
      const cur = r.current === def.id;
      const locked = def.requires && !r.done.includes(def.requires);
      this.body.append(h('div', { class: `research${done ? ' done' : ''}${cur ? ' cur' : ''}` },
        h('div', {}, h('b', {}, def.name), h('small', {}, def.desc), cur ? bar(r.progress, def.days, 'moyen') : null),
        done ? h('span', { class: 'ok' }, '✓') : cur ? h('span', { class: 'muted' }, `${Math.round((r.progress / def.days) * 100)} %`) : h('button', { class: `btn tiny${locked || r.current ? ' disabled' : ''}`, 'data-testid': `research-${def.id}`, onclick: () => this.act(C.startResearch(w, def.id)) }, locked ? 'Verrouillé' : `${def.cost} pts`),
      ));
    }
  }

  /* ----------------------------- Bilan ----------------------------- */

  private finances(w: World): void {
    this.title.textContent = 'Bilan de la réserve';
    const s = w.s;
    const fair = fairPrice(w);
    const slider = h('input', { type: 'range', min: 0, max: 50, value: s.ticket, 'data-testid': 'ticket' }) as HTMLInputElement;
    slider.addEventListener('change', () => this.act(C.setTicket(w, Number(slider.value))));
    slider.addEventListener('input', () => (out.textContent = euro(Number(slider.value))));
    const out = h('b', {}, euro(s.ticket));
    this.body.append(
      h('div', { class: 'ticket' }, h('span', { html: icon('ticket') }), h('div', {}, h('small', {}, 'Prix du billet'), out), slider),
      h('p', { class: 'muted' }, `Prix jugé juste par le public : ${euro(fair)}. Fréquentation attendue : ~${Math.round(expectedDaily(w))} visiteurs/jour.`),
    );
    const chart = document.createElement('canvas');
    chart.className = 'chart';
    chart.width = 600;
    chart.height = 180;
    this.body.append(h('h3', {}, '14 derniers jours'), chart);
    drawChart(chart, s.finance.slice(-14));
    const st = s.stats;
    this.body.append(h('div', { class: 'stats' },
      ...[
        ['Visiteurs', fmt(st.visitorsTotal)],
        ['Naissances', fmt(st.births)],
        ['Relâchés', fmt(st.released)],
        ['Sauvetages', fmt(st.rescued)],
        ['Dons', euro(st.donations)],
        ['Animaux', fmt(s.animals.length)],
      ].map(([k, v]) => h('div', {}, h('small', {}, k as string), h('b', {}, v as string))),
    ));
    this.body.append(h('h3', {}, 'Journal'), h('ul', { class: 'log' }, ...s.log.slice(-30).reverse().map((l) => h('li', { class: l.tone }, h('small', {}, `J${l.day + 1}`), ` ${TON[l.tone] ? `${TON[l.tone]} ` : ''}${l.text}`))));
  }

  /* ----------------------------- Sauvetage ----------------------------- */

  private rescue(w: World): void {
    const r = w.s.rescue;
    this.title.textContent = 'Accueillir les animaux sauvés';
    if (!r) {
      this.body.append(h('p', {}, 'Aucun appel en cours.'));
      return;
    }
    const sp = SPECIES[r.species];
    this.body.append(h('div', { class: 'sp-head' }, h('img', { src: speciesThumb(r.species, 120), alt: '' }), h('div', {}, h('b', {}, sp?.name ?? ''), h('small', {}, `${r.count} animal${r.count > 1 ? 'aux' : ''} affaibli${r.count > 1 ? 's' : ''}, qui guériront avec des soins.`))));
    const options = w.s.enclosures.filter((e) => !e.species || e.species === r.species);
    if (!options.length) this.body.append(h('p', { class: 'muted' }, 'Aucun enclos libre ou de cette espèce : construis-en un, puis reviens ici.'));
    for (const e of options) {
      this.body.append(h('button', { class: 'btn wide ghost', onclick: () => {
        const res = C.acceptRescue(w, e.id);
        this.act(res, 'Bienvenue aux rescapés !');
        if (res.ok) this.open({ kind: 'enc', id: e.id });
      } }, `${e.name} (${w.animalsIn(e.id).length} animaux)`));
    }
  }
}

function drawChart(c: HTMLCanvasElement, days: { income: number; expense: number; visitors: number }[]): void {
  const g = c.getContext('2d');
  if (!g) return;
  g.clearRect(0, 0, c.width, c.height);
  const max = Math.max(500, ...days.map((d) => Math.max(d.income, d.expense)));
  const bw = c.width / 14;
  days.forEach((d, i) => {
    const x = i * bw + 6;
    const hi = (d.income / max) * (c.height - 30);
    const he = (d.expense / max) * (c.height - 30);
    g.fillStyle = '#6f9a48';
    g.fillRect(x, c.height - 20 - hi, bw / 2 - 5, hi);
    g.fillStyle = '#c4552a';
    g.fillRect(x + bw / 2 - 4, c.height - 20 - he, bw / 2 - 5, he);
  });
  g.fillStyle = '#6a5a48';
  g.font = '16px Nunito, sans-serif';
  g.fillText('Recettes', 8, 18);
  g.fillStyle = '#c4552a';
  g.fillText('Dépenses', 100, 18);
}
