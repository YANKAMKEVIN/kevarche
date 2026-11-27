import { SPECIES } from '../data/species';
import { gateReachable } from './commands';
import { stepToward } from './nav';
import type { StaffMember } from './state';
import type { World } from './world';

const SPEED = 0.14;
const N4 = [
  [0, 1],
  [0, -1],
  [1, 0],
  [-1, 0],
] as const;

/** Case d'allée devant la porte d'un enclos. */
function gateTile(w: World, encId: number): number {
  const e = w.enc(encId);
  if (!e) return -1;
  for (const [dx, dy] of N4) if (w.isPath(e.gx + dx, e.gy + dy)) return w.idx(e.gx + dx, e.gy + dy);
  return -1;
}

/** Diminution quotidienne de la nourriture et de la propreté. */
export function dailyEnclosures(w: World): void {
  for (const e of w.s.enclosures) {
    const n = w.animalsIn(e.id).length;
    if (!n) continue;
    e.food = Math.max(0, e.food - 55 - n * 3);
    e.clean = Math.max(0, e.clean - 12 - n * 3);
  }
}

function pickKeeperTask(w: World, s: StaffMember): number {
  const taken = new Set(w.s.staff.filter((o) => o !== s && o.role === 'soigneur').map((o) => o.task));
  let best = 0;
  let bestNeed = 0;
  for (const e of w.s.enclosures) {
    if (taken.has(e.id) || !e.species || !w.animalsIn(e.id).length || !gateReachable(w, e)) continue;
    const need = (100 - e.food) * 1.2 + (100 - e.clean) * 0.6;
    if (need > bestNeed && need > 30) {
      bestNeed = need;
      best = e.id;
    }
  }
  return best;
}

/** Le moins propre des tronçons d'allée sale. */
function pickLitter(w: World, s: StaffMember): number {
  const taken = new Set(w.s.staff.filter((o) => o !== s && o.role === 'entretien').map((o) => o.goal));
  let best = -1;
  let most = 0;
  for (let i = 0; i < w.s.litter.length; i++) {
    const l = w.s.litter[i] as number;
    if (l > most && !taken.has(i)) {
      most = l;
      best = i;
    }
  }
  return best;
}

function wander(w: World, s: StaffMember): void {
  const cur = s.next;
  const W = w.s.w;
  const x = cur % W;
  const y = Math.floor(cur / W);
  const options = N4.map(([dx, dy]) => [x + dx, y + dy] as const).filter(([a, b]) => w.isPath(a, b));
  if (options.length) {
    const [a, b] = w.rng.pick(options);
    s.goal = w.idx(a, b);
  }
}

function startJob(w: World, s: StaffMember): void {
  if (s.role === 'soigneur') {
    s.task = pickKeeperTask(w, s);
    const t = s.task ? gateTile(w, s.task) : -1;
    if (t >= 0) {
      s.goal = t;
      return;
    }
    s.task = 0;
  } else if (s.role === 'entretien') {
    const t = pickLitter(w, s);
    if (t >= 0) {
      s.goal = t;
      s.task = -1;
      return;
    }
  } else if (s.role === 'veterinaire') {
    const sick = w.s.animals.find((a) => a.sick);
    const t = sick ? gateTile(w, sick.enc) : -1;
    if (t >= 0) {
      s.goal = t;
      s.task = -2;
      return;
    }
  }
  wander(w, s);
}

function finishJob(w: World, s: StaffMember): void {
  if (s.role === 'soigneur' && s.task > 0) {
    const e = w.enc(s.task);
    if (e) {
      e.food = 100;
      e.clean = Math.min(100, e.clean + 70);
    }
    s.busy = 45;
  } else if (s.role === 'entretien' && s.task === -1) {
    w.s.litter[s.goal] = 0;
    s.busy = 12;
  } else if (s.task === -2) {
    s.busy = 30;
  }
  s.task = 0;
  s.goal = -1;
}

/** Déplacement et travail du personnel (chaque tick). */
export function moveStaff(w: World): void {
  const W = w.s.w;
  for (const s of w.s.staff) {
    if (s.busy > 0) {
      s.busy--;
      continue;
    }
    if (s.next < 0 || !w.s.path[s.next]) {
      s.next = w.s.entrance;
      s.x = (s.next % W) + 0.5;
      s.y = Math.floor(s.next / W) + 0.5;
    }
    const tx = (s.next % W) + 0.5;
    const ty = Math.floor(s.next / W) + 0.5;
    const dx = tx - s.x;
    const dy = ty - s.y;
    const d = Math.hypot(dx, dy);
    if (d > SPEED) {
      s.x += (dx / d) * SPEED;
      s.y += (dy / d) * SPEED;
      continue;
    }
    s.x = tx;
    s.y = ty;
    if (s.goal < 0) startJob(w, s);
    if (s.next === s.goal) {
      finishJob(w, s);
      continue;
    }
    const nxt = stepToward(w, s.next, s.goal);
    if (nxt < 0) {
      s.goal = -1;
      s.task = 0;
      s.busy = 10;
      continue;
    }
    s.next = nxt;
  }
}

/** Libellé d'activité pour l'interface. */
export function staffActivity(w: World, s: StaffMember): string {
  if (s.role === 'soigneur' && s.task > 0) {
    const e = w.enc(s.task);
    const sp = e?.species ? SPECIES[e.species] : undefined;
    return `Va nourrir : ${sp?.plural.toLowerCase() ?? e?.name ?? 'un enclos'}`;
  }
  if (s.role === 'entretien' && s.task === -1) return 'Ramasse des déchets';
  if (s.role === 'veterinaire' && s.task === -2) return 'Visite un patient';
  return s.busy > 0 ? 'Au travail' : 'Fait sa ronde';
}
