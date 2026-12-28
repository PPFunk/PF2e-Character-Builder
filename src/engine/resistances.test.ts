import { describe, expect, it } from 'vitest';
import { emptyChoices, getFeatByName, type Choices } from './character';
import { pickProblems } from './picks';
import { HERITAGE_RESISTANCE, resistances } from './resistances';
import { heritages } from '../rules/pf2e';
import { HERITAGE_PICKS } from '../rules/picks';
import { items } from '../rules/all';

const PC = ['player-core', 'player-core-2'];
const SF = ['sf-player-core'];
const hero = (x: Partial<Choices> = {}): Choices => ({ ...emptyChoices(), sources: PC, ancestryId: 'human', heritageId: 'skilled-human', ancestryFree: ['str', 'con'],
  backgroundId: 'acolyte', backgroundBoost: 'int', backgroundFree: 'con', classId: 'fighter', keyAttribute: 'str', freeBoosts: ['str', 'dex', 'con', 'wis'], ...x });
const feat = (name: string, sources = PC) => getFeatByName(name, null, sources)!.id;
const short = (c: Choices) => resistances(c).map((r) => `${r.type} ${r.value}${r.when ? ` (${r.when})` : ''}`);
const armor = (name: string, sf = false) => { const id = items.find((i) => i.name === name && Boolean(i.source) === sf)!.id; return { inventory: { [id]: 1 }, armorWorn: id }; };

describe('resistances', () => {
  it('is empty when nothing gives one', () => expect(resistances(hero())).toEqual([]));
  it('covers every heritage whose rules give resistance by level', () => {
    const giving = heritages.filter((h) => /resistance (to \w+ damage )?equal to half your level/i.test(h.summary) && h.id !== 'pelagic-merfolk'); // that one is from its Shielding Wave action
    expect(giving.length).toBeGreaterThan(10);
    for (const h of giving) {
      const type = HERITAGE_RESISTANCE[h.id];
      if (!type) expect(HERITAGE_PICKS[h.id], h.name).toBeTruthy();
      else expect(h.summary.toLowerCase(), h.name).toMatch(new RegExp(`${type.toLowerCase()} resistance|resistance to ${type.toLowerCase()}`));
    }
  });
  it('heritage: half the level, at least 1', () => {
    const c = hero({ ancestryId: 'goblin', heritageId: 'charhide-goblin' });
    expect(short(c)).toEqual(['Fire 1']);
    expect(short({ ...c, level: 9 })).toEqual(['Fire 4']);
  });
  it('elementheart kobold asks for its element', () => {
    const c = hero({ ancestryId: 'kobold', heritageId: 'elementheart-kobold', level: 4 });
    expect(resistances(c)[0].unpicked).toBe(true);
    expect(pickProblems(c, 'heritage')).toHaveLength(1);
    expect(pickProblems(c, 'subclass')).toEqual([]);
    const done = { ...c, picks: { 'heritage/element': 'metal' } };
    expect(short(done)).toEqual(['Sonic 2']);
    expect(pickProblems(done, 'heritage')).toEqual([]);
  });
  it('keeps only the highest of the same type', () => {
    const c = hero({ level: 5, ancestryId: 'goblin', heritageId: 'charhide-goblin', feats: { '5-ancestry': feat('Nephilim Resistance') }, picks: { '5-ancestry/resist': 'fire' } });
    expect(resistances(c)).toMatchObject([{ type: 'Fire', value: 5, from: 'Nephilim Resistance' }]);
    expect(resistances({ ...c, picks: {} }).map((r) => r.unpicked)).toEqual([undefined, true]);
  });
  it('Draconic Resistance doubles against dragons', () => {
    const c = hero({ level: 5, feats: { '1-ancestry': feat('Draconic Resistance') }, picks: { '1-ancestry/resist': 'mental' } });
    expect(short(c)).toEqual(['Mental 2', 'Mental 4 (against damage from dragons)']);
  });
  it('barbarian: only while raging, from 9th level', () => {
    const c = hero({ classId: 'barbarian', level: 9, subclass: { instinct: 'instinct-dragon' }, picks: { 'sub:instinct-dragon/dragon': 'diabolic' } });
    const con = resistances(c)[0].value - 3;
    expect(con).toBeGreaterThan(0);
    expect(short(c)).toEqual([`Piercing ${3 + con} (while raging)`, `Fire ${3 + con} (while raging)`]);
    expect(short({ ...c, effects: { rage: 1 } })).toEqual([`Fire ${3 + con}`, `Piercing ${3 + con}`]);
    expect(resistances({ ...c, level: 8 })).toEqual([]);
  });
  it('armor specialization: fighters from 11th level, medium or heavy armor', () => {
    expect(short(hero({ level: 11, ...armor('Full Plate') }))).toEqual(['Slashing 2']);
    expect(short(hero({ level: 11, ...armor('Breastplate') }))).toEqual(['Slashing 1']);
    expect(short(hero({ level: 10, ...armor('Full Plate') }))).toEqual([]);
    expect(short(hero({ level: 11, ...armor('Leather Armor') }))).toEqual([]);
    expect(short(hero({ level: 11, ...armor('Chain Mail') }))[0]).toMatch(/^Critical hit damage 4/);
  });
  it('Starfinder: soldier armor counts its Resilient value, Armor Storm and the elemental mystic', () => {
    const c = hero({ sources: SF, classId: 'soldier', keyAttribute: 'con', level: 8, subclass: { 'fighting-style': 'fighting-style-armor-storm' }, ...armor('Advanced Aegis Series', true) });
    expect(short(c)).toEqual(['Slashing 3', 'All damage 4 (against attacks by suppressed targets)']);
    const m = hero({ sources: SF, classId: 'mystic', keyAttribute: 'wis', level: 19, subclass: { connection: 'connection-elemental' }, picks: { 'sub:connection-elemental/element': 'fire' } });
    expect(short(m)).toEqual(['Cold 9', 'Fire 9']);
  });
  it('Molecular Modification can be taken twice', () => {
    const id = feat('Molecular Modification', SF);
    const c = hero({ sources: SF, level: 9, feats: { '5-ancestry': id, '9-ancestry': id }, picks: { '5-ancestry/resist': 'acid', '9-ancestry/resist': 'sonic' } });
    expect(short(c)).toEqual(['Acid 4', 'Sonic 4']);
  });
});
