import { describe, expect, it } from 'vitest';
import * as C from '../src/core/commands';
import { deserialize, loadFromSlot, migrate, saveToSlot, serialize, SaveError, slotInfo, checksum, loadProgress, saveProgress } from '../src/core/save';
import { runDays, SAVE_VERSION } from '../src/core/sim';
import { game, goodEnclosure, memStore } from './helpers';

function sample() {
  const w = game('okavi', 3);
  const id = goodEnclosure(w, 'zebre');
  for (let k = 0; k < 4; k++) C.buyAnimal(w, id);
  C.hire(w, 'soigneur');
  runDays(w, 2);
  return w;
}

describe('sauvegarde', () => {
  it('aller-retour fidèle', () => {
    const w = sample();
    const back = deserialize(serialize(w));
    expect(back.s.animals.length).toBe(w.s.animals.length);
    expect(back.s.enclosures).toEqual(w.s.enclosures);
    expect(back.s.items).toEqual(w.s.items);
    expect(back.s.biome).toEqual(w.s.biome);
    expect(back.s.path).toEqual(w.s.path);
    expect(back.s.money).toBe(w.s.money);
    expect(back.s.tick).toBe(w.s.tick);
    expect(back.scenario.id).toBe('okavi');
  });
  it('la simulation reprend à l’identique après chargement', () => {
    const w = sample();
    const copy = deserialize(serialize(w));
    runDays(w, 2);
    runDays(copy, 2);
    expect(copy.s.money).toBe(w.s.money);
    expect(copy.s.animals.length).toBe(w.s.animals.length);
  });
  it('somme de contrôle : refuse une sauvegarde modifiée', () => {
    const raw = serialize(sample());
    const env = JSON.parse(raw);
    env.data.money = 99999999;
    expect(() => deserialize(JSON.stringify(env))).toThrow(SaveError);
  });
  it('refuse les fichiers étrangers ou trop récents', () => {
    expect(() => deserialize('pas du json')).toThrow(SaveError);
    expect(() => deserialize(JSON.stringify({ app: 'autre', data: {} }))).toThrow(SaveError);
    const env = JSON.parse(serialize(sample()));
    env.v = SAVE_VERSION + 1;
    expect(() => deserialize(JSON.stringify(env))).toThrow(/récente/);
  });
  it('migration v1 → v2', () => {
    const env = JSON.parse(serialize(sample()));
    delete env.data.litter;
    delete env.data.debtDays;
    delete env.data.stats.rescued;
    env.v = 1;
    env.sum = checksum(JSON.stringify(env.data));
    const w = deserialize(JSON.stringify(env));
    expect(w.s.litter.length).toBe(w.s.w * w.s.h);
    expect(w.s.debtDays).toBe(0);
    expect(w.s.stats.rescued).toBe(0);
    expect(() => migrate({}, 0)).toThrow(SaveError);
  });
  it('nettoie les données incohérentes', () => {
    const env = JSON.parse(serialize(sample()));
    env.data.animals.push({ id: 999, species: 'dragon', enc: 1 });
    env.data.items.push({ id: 998, type: 'volcan', x: 1, y: 1, enc: 0 });
    env.data.reputation = 42;
    env.sum = checksum(JSON.stringify(env.data));
    const w = deserialize(JSON.stringify(env));
    expect(w.s.animals.some((a) => a.species === 'dragon')).toBe(false);
    expect(w.s.items.some((i) => i.type === 'volcan')).toBe(false);
    expect(w.s.reputation).toBe(5);
  });
  it('emplacements avec copie de secours', () => {
    const store = memStore();
    const w = sample();
    saveToSlot(store, '1', w);
    w.s.money += 1000;
    saveToSlot(store, '1', w);
    expect(slotInfo(store, '1')?.park).toBe(w.s.parkName);
    store.setItem('kevarche.save.1', '{corrompu');
    const res = loadFromSlot(store, '1');
    expect(res?.fromBackup).toBe(true);
    expect(res?.world.s.money).toBe(w.s.money - 1000);
    expect(loadFromSlot(store, '2')).toBeNull();
  });
  it('progression de campagne', () => {
    const store = memStore();
    expect(loadProgress(store).done).toEqual({});
    saveProgress(store, { done: { lunebrise: 'or' } });
    expect(loadProgress(store).done.lunebrise).toBe('or');
    store.setItem('kevarche.progress', '???');
    expect(loadProgress(store).done).toEqual({});
  });
});
