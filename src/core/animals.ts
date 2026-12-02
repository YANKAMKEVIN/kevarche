import { SPECIES } from '../data/species';
import { spawnAnimal } from './commands';
import type { Animal } from './state';
import { evaluate } from './welfare';
import type { World } from './world';

/** Choisit une nouvelle destination dans l'enclos, en préférant les terrains aimés. */
function pickTarget(w: World, a: Animal): void {
  const e = w.enc(a.enc);
  const sp = SPECIES[a.species];
  if (!e || !sp) return;
  let best: [number, number] | null = null;
  let bestScore = -1;
  for (let k = 0; k < 5; k++) {
    const x = e.x + 0.3 + w.rng.next() * (e.w - 0.6);
    const y = e.y + 0.3 + w.rng.next() * (e.h - 0.6);
    const b = w.biome(Math.floor(x), Math.floor(y));
    if ((b === 'eau' || b === 'glace') && !sp.swims && !sp.biomes[b]) continue;
    const score = (sp.biomes[b] ?? 0.05) + w.rng.next() * 0.6;
    if (score > bestScore) {
      bestScore = score;
      best = [x, y];
    }
  }
  if (best) [a.tx, a.ty] = best;
}

/** Déplacement fluide (appelé à chaque tick). */
export function moveAnimals(w: World): void {
  for (const a of w.s.animals) {
    if (a.idle > 0) {
      a.idle--;
      continue;
    }
    const sp = SPECIES[a.species];
    const speed = 0.018 + 0.012 / (sp?.look.size ?? 1) + (a.age < (sp?.maturity ?? 1) ? 0.01 : 0);
    const dx = a.tx - a.x;
    const dy = a.ty - a.y;
    const d = Math.hypot(dx, dy);
    if (d < 0.05) {
      a.idle = 40 + w.rng.int(0, 160);
      pickTarget(w, a);
      continue;
    }
    const step = Math.min(d, speed * (a.sick ? 0.5 : 1));
    a.x += (dx / d) * step;
    a.y += (dy / d) * step;
    const sx = dx - dy; // direction à l'écran (isométrie)
    if (Math.abs(sx) > 0.01) a.facing = sx > 0 ? 1 : -1;
  }
}

/** Mise à jour quotidienne : bien-être, santé, âge, gestation, naissances, décès. */
export function dailyAnimals(w: World): void {
  const vets = w.s.staff.filter((s) => s.role === 'veterinaire').length;
  const clinic = w.hasItem('veterinaire');
  const medicine = w.hasResearch('medecine');
  let healSlots = vets * (clinic ? 5 : 3);
  const births: Animal[] = [];

  for (const e of w.s.enclosures) {
    const report = evaluate(w, e);
    e.welfare = report.total;
  }

  // Soins : les plus malades d'abord.
  const patients = w.s.animals.filter((a) => a.sick || a.health < 70).sort((a, b) => a.health - b.health);
  for (const a of patients) {
    if (healSlots > 0) {
      healSlots--;
      a.health = Math.min(100, a.health + (medicine ? 30 : 20));
      if (a.health > 60) a.sick = false;
    } else if (w.rng.chance(0.15)) {
      a.health = Math.min(100, a.health + 8);
      if (a.health > 75) a.sick = false;
    }
  }

  for (const a of [...w.s.animals]) {
    const sp = SPECIES[a.species];
    const e = w.enc(a.enc);
    if (!sp || !e) continue;
    a.age += 1;
    a.welfare = Math.round(a.welfare * 0.5 + e.welfare * 0.5);
    if (a.welfare < 35) a.health -= 4;
    else if (a.welfare > 60 && !a.sick) a.health = Math.min(100, a.health + 3);
    if (!a.sick && w.rng.chance(0.006 + (a.welfare < 50 ? 0.03 : 0))) {
      a.sick = true;
      w.log(`${a.name} (${sp.name.toLowerCase()}) est malade.`, 'mauvais');
    }
    if (a.sick) a.health -= 3;

    const life = sp.lifespan * (medicine ? 1.2 : 1);
    const old = a.age > life && w.rng.chance(0.08);
    if (a.health <= 0 || old) {
      w.s.animals = w.s.animals.filter((o) => o.id !== a.id);
      w.s.stats.deaths++;
      if (!old) w.s.reputation = Math.max(0, w.s.reputation - 0.15);
      w.log(old ? `${a.name} s’est éteint paisiblement, très âgé.` : `${a.name} est mort. Les visiteurs sont attristés.`, 'mauvais');
      continue;
    }

    if (a.pregnant > 0) {
      a.pregnant--;
      if (a.pregnant === 0) births.push(a);
    }
  }

  for (const mother of births) {
    const e = w.enc(mother.enc);
    const sp = SPECIES[mother.species];
    if (!e || !sp) continue;
    const litter = sp.group[1] >= 10 && w.rng.chance(0.4) ? 2 : 1;
    for (let k = 0; k < litter; k++) {
      const baby = spawnAnimal(w, e, mother.species, { age: 0, bornHere: true, x: mother.x, y: mother.y, tx: mother.x, ty: mother.y, welfare: mother.welfare });
      baby.sex = w.rng.chance(0.5) ? 'M' : 'F';
      w.s.stats.births++;
      if (sp.status === 'VU' || sp.status === 'EN' || sp.status === 'CR') w.s.stats.birthsThreatened++;
      w.emit({ kind: 'naissance', x: mother.x, y: mother.y });
      w.log(`Naissance ! ${mother.name} a donné naissance à ${baby.name} (${sp.name.toLowerCase()}).`, 'bon');
    }
    w.s.reputation = Math.min(5, w.s.reputation + 0.04);
  }

  // Reproduction.
  const boost = w.hasResearch('reproduction') ? 2 : 1;
  for (const e of w.s.enclosures) {
    const sp = e.species ? SPECIES[e.species] : undefined;
    if (!sp || e.welfare < 62) continue;
    const group = w.animalsIn(e.id);
    if (group.length >= sp.group[1] + 2) continue;
    const adults = group.filter((a) => a.age >= sp.maturity && !a.sick);
    if (!adults.some((a) => a.sex === 'M')) continue;
    for (const f of adults) {
      if (f.sex !== 'F' || f.pregnant > 0) continue;
      const p = (0.05 + (e.welfare - 62) / 400) * boost;
      if (w.rng.chance(p)) {
        f.pregnant = sp.gestation;
        w.log(`${f.name} (${sp.name.toLowerCase()}) attend un petit.`, 'info');
      }
    }
  }
}
