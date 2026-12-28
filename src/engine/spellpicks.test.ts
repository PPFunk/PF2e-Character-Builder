import { describe, expect, it } from 'vitest';
import { buildSheet, emptyChoices, featSlots, getFeatByName, levelProblems, type Choices } from './character';
import { extraSpells, innateSpells, pickOptions, pickProblems, pickSources, spellOptions } from './picks';
import { castingRanks, focusPool, getSpell, grantedSpells, slotsFromFeat, spellByName, spellSlots, spellsForSlot } from './spells';
import { spells } from '../rules/all';
import { FEAT_PICKS, HERITAGE_PICKS, SF_FEAT_PICKS, type PickDef } from '../rules/picks';

const PC = ['player-core', 'player-core-2'];
const hero = (x: Partial<Choices> = {}): Choices => ({ ...emptyChoices(), sources: PC, ancestryId: 'human', heritageId: 'skilled-human', ancestryFree: ['str', 'con'],
  backgroundId: 'acolyte', backgroundBoost: 'int', backgroundFree: 'con', classId: 'fighter', keyAttribute: 'str', freeBoosts: ['str', 'dex', 'con', 'wis'], ...x });
const feat = (name: string, sources = PC) => getFeatByName(name, null, sources)!.id;
const id = (name: string) => spells.find((s) => s.name === name && !s.source?.startsWith('sf-'))!.id;
const names = (c: Choices, owner: string, key: string) => {
  const def = pickSources(c).find((s) => s.owner === owner)!.defs.find((d) => d.key === key)!;
  return spellOptions(c, owner, def).map((s) => s.name);
};

describe('spells chosen inside heritages and feats', () => {
  it('names only spells that exist', () => {
    const all: PickDef[] = [HERITAGE_PICKS, FEAT_PICKS, SF_FEAT_PICKS].flatMap((t) => Object.values(t).flat());
    const wanted = all.flatMap((d) => (d.pick.kind === 'spell' ? d.pick.only ?? [] : d.pick.kind === 'list' ? d.pick.options.flatMap((o) => [o.hex, o.learns]) : [])).filter((n) => n !== undefined);
    expect(wanted.length).toBeGreaterThan(60);
    expect(wanted.filter((n) => !spellByName(n))).toEqual([]);
  });

  it('fey-touched gnome picks a primal cantrip on the heritage step', () => {
    const c = hero({ ancestryId: 'gnome', heritageId: 'fey-touched-gnome' });
    expect(pickProblems(c, 'heritage')).toEqual(['Fey-touched Gnome: choose primal cantrip.']);
    expect(levelProblems(c).join()).not.toMatch(/cantrip/);
    expect(names(c, 'heritage', 'spell')).toContain('Tangle Vine');
    const done = { ...c, picks: { 'heritage/spell': id('Tangle Vine') } };
    expect(pickProblems(done, 'heritage')).toEqual([]);
    expect(innateSpells(done)[0]).toMatchObject({ spell: { name: 'Tangle Vine' }, tradition: 'Primal', why: 'Fey-touched Gnome' });
    expect(innateSpells({ ...done, heritageId: 'umbral-gnome' })).toEqual([]);
  });

  it('wellspring gnome picks a tradition first, which gnome feats then follow', () => {
    const c = hero({ ancestryId: 'gnome', heritageId: 'wellspring-gnome', feats: { '1-ancestry': feat('First World Magic') }, picks: { '1-ancestry/spell': id('Tangle Vine') } });
    expect(names(c, 'heritage', 'spell')).toEqual([]);
    const occult = { ...c, picks: { ...c.picks, 'heritage/tradition': 'Occult', 'heritage/spell': id('Daze') } };
    expect(names(occult, 'heritage', 'spell')).toContain('Daze');
    expect(innateSpells(occult).map((x) => x.tradition)).toEqual(['Occult', 'Occult']);
  });

  it('starts a day-spell feat at its fixed rank, with two different spells', () => {
    const c = hero({ heritageId: 'nephilim', level: 9, feats: { '9-ancestry': feat('Fiendish Magic') }, picks: { '9-ancestry/spell1': id('Disguise Magic') } });
    expect(innateSpells(c)[0]).toMatchObject({ castRank: 2, perDay: 1, tradition: 'Divine' });
    const second = pickSources(c).find((s) => s.owner === '9-ancestry')!.defs[1];
    expect(pickOptions(c, '9-ancestry', second).find((o) => o.name === 'Disguise Magic')!.disabled).toBe(true);
  });

  it('Cantrip Expansion adds cantrips from the class list, not ones already known', () => {
    const c = hero({ classId: 'bard', level: 2, feats: { '2-class': feat('Cantrip Expansion') }, spells: { 'c-0': id('Daze') }, picks: { '2-class/spell1': id('Figment') } });
    expect(extraSpells(c).map((x) => x.spell.name)).toEqual(['Figment']);
    expect(grantedSpells(c).some((g) => g.name === 'Figment')).toBe(true);
    const def = pickSources(c).find((s) => s.owner === '2-class')!.defs[1];
    const off = pickOptions(c, '2-class', def).filter((o) => o.disabled).map((o) => o.name);
    expect(off).toEqual(expect.arrayContaining(['Daze', 'Figment']));
    expect(spellsForSlot(c, spellSlots(c).find((s) => s.key === 'c-1')!).map((s) => s.name)).not.toContain('Figment');
  });

  it('Deep Lore adds a repertoire spell for each rank', () => {
    const base = hero({ classId: 'bard', level: 18, feats: { '18-class': feat('Deep Lore') } });
    expect(pickSources(base).find((s) => s.owner === '18-class')!.defs).toHaveLength(9);
    const c = { ...base, picks: { '18-class/rank-1': id('Fear') } };
    expect(castingRanks(c).find((r) => r.rank === 1)!.spells.some((x) => x.spell?.name === 'Fear')).toBe(true);
  });

  it('Greater Crossblooded Evolution knows the second bloodline gifts at the top rank', () => {
    const c = hero({ classId: 'sorcerer', subclass: { bloodline: 'bloodline-imperial' }, level: 18, feats: { '8-class': feat('Crossblooded Evolution'), '18-class': feat('Greater Crossblooded Evolution') }, picks: { '8-class/bloodline': 'bloodline-angelic' } });
    const gifts = names(c, '18-class', 'spell1');
    expect(gifts).toContain('Heal');
    const picked = { ...c, picks: { ...c.picks, '18-class/spell1': id('Heal') } };
    expect(castingRanks(picked).find((r) => r.rank === 9)!.spells.some((x) => x.spell?.name === 'Heal')).toBe(true);
  });

  it('Spell Mastery gives each spell a slot of its own, of different ranks', () => {
    const c = hero({ classId: 'wizard', level: 20, feats: { '20-class': feat('Spell Mastery') } });
    const before = castingRanks(c).find((r) => r.rank === 3)!.total;
    const picked = { ...c, picks: { '20-class/spell1': id('Fireball') } };
    expect(castingRanks(picked).find((r) => r.rank === 3)!.total).toBe(before + 1);
    const def = pickSources(picked).find((s) => s.owner === '20-class')!.defs[1];
    expect(pickOptions(picked, '20-class', def).find((o) => o.name === 'Haste')!.disabled).toBe(true);
  });

  it('a witch lesson gives its hex and lets the familiar\'s spell be prepared', () => {
    const c = hero({ classId: 'witch', subclass: { patron: 'patron-faith-s-flamekeeper' }, level: 2, feats: { '2-class': feat('Basic Lesson') }, picks: { '2-class/lesson': 'dreams' } });
    expect(grantedSpells(c).map((g) => g.name)).toEqual(expect.arrayContaining(['Veil of Dreams', 'Sleep']));
    const slot = spellSlots(c).find((s) => s.key === '1-0')!;
    expect(spellsForSlot(c, slot).map((s) => s.name)).toContain('Sleep');
    expect(spellsForSlot({ ...c, picks: {} }, slot).map((s) => s.name)).not.toContain('Sleep');
    const elements = { ...c, picks: { '2-class/lesson': 'elements' } };
    expect(names(elements, '2-class', 'learns')).toContain('Gust of Wind');
  });

  it('monks and rangers get their focus spell, a Focus Point and a spell DC', () => {
    const c = hero({ classId: 'monk', level: 1, feats: { '1-class': feat('Qi Spells') } });
    expect(buildSheet(c)!.casting).toEqual([]);
    const qi = { ...c, picks: { '1-class/spell': id('Qi Rush') } };
    expect(focusPool(qi)).toBe(1);
    expect(buildSheet(qi)!.casting[0]).toMatchObject({ name: 'Monk', rank: 1, attr: 'wis' });
    expect(buildSheet({ ...qi, level: 9 })!.casting[0].rank).toBe(2);
    const ranger = hero({ classId: 'ranger', feats: { '1-class': feat('Initiate Warden') }, picks: { '1-class/spell': id('Gravity Weapon') } });
    expect(buildSheet(ranger)!.casting[0].name).toBe('Ranger');
  });

  it('works out focus spell lists from subclass text', () => {
    const oracle = hero({ classId: 'oracle', subclass: { mystery: 'mystery-bones' }, level: 20,
      feats: { '2-class': feat('Domain Acumen'), '12-class': feat('Domain Fluency'), '16-class': feat('Diverse Mystery'), '20-class': feat('Paradoxical Mystery') } });
    // Decay and Vigil are in a book the app doesn't have.
    expect(names(oracle, '2-class', 'spell')).toHaveLength(2);
    expect(names(oracle, '12-class', 'spell')).toEqual([]);
    const first = spellByName(names(oracle, '2-class', 'spell')[0])!;
    expect(names({ ...oracle, picks: { '2-class/spell': first.id } }, '12-class', 'spell')).toHaveLength(1);
    expect(names(oracle, '16-class', 'spell')).toHaveLength(14);
    expect(names(oracle, '20-class', 'spell').length).toBeGreaterThan(80);
    const druid = hero({ classId: 'druid', subclass: { 'druidic-order': 'druidic-order-leaf' }, level: 4, feats: { '4-class': feat('Order Magic') } });
    expect(names(druid, '4-class', 'spell').sort()).toEqual(['Heal Animal', 'Tempest Surge', 'Untamed Shift']);
    const SF = ['sf-player-core'];
    const mystic = hero({ sources: SF, ancestryId: 'sf-human', heritageId: 'sf-skilled-human', classId: 'mystic', subclass: { connection: 'connection-akashic' }, level: 16, feats: { '6-class': feat('New Epiphany', SF), '16-class': feat('Syncretic Epiphany', SF) } });
    expect(names(mystic, '6-class', 'spell').length).toBeGreaterThan(3);
    expect(names(mystic, '16-class', 'spell')).toHaveLength(names(mystic, '6-class', 'spell').length);
  });

  it('shows an archetype\'s spell slots under the feat that gives them', () => {
    const c = hero({ level: 8, feats: { '2-class': feat('Bard Dedication'), '4-class': feat('Basic Bard Spellcasting'), '8-class': feat('Occult Breadth') } });
    expect(slotsFromFeat(c, 'Bard Dedication').map((s) => s.rank)).toEqual([0, 0]);
    expect(slotsFromFeat(c, 'Basic Bard Spellcasting').map((s) => s.rank)).toEqual([1, 2, 3]);
    expect(slotsFromFeat(c, 'Occult Breadth').map((s) => s.rank)).toEqual([1]);
    expect(slotsFromFeat(c, 'Toughness')).toEqual([]);
  });

  it('every feat that asks for a spell has something to offer', () => {
    // Class, level and extra set-up that let each feat work.
    const setups: Partial<Choices>[] = [
      { classId: 'bard' }, { ancestryId: 'surki', heritageId: null, picks: { 'ancestry/magiphage': 'Occult' } }, { classId: 'wizard' }, { classId: 'sorcerer', subclass: { bloodline: 'bloodline-imperial' }, picks: { 'x/none': '' } },
      { classId: 'oracle', subclass: { mystery: 'mystery-bones' } }, { classId: 'druid', subclass: { 'druidic-order': 'druidic-order-leaf' } },
      { classId: 'mystic', subclass: { connection: 'connection-akashic' }, sources: ['sf-player-core'], ancestryId: 'sf-human', heritageId: null },
      { classId: 'witchwarper', subclass: { paradox: 'paradox-anomaly' }, sources: ['sf-player-core'], ancestryId: 'sf-human', heritageId: null },
    ];
    const needsMore = ['Domain Fluency', 'Greater Crossblooded Evolution', 'Bone Magic'];
    const empty = Object.keys({ ...FEAT_PICKS, ...SF_FEAT_PICKS }).filter((n) => !needsMore.includes(n)).filter((name) => {
      const defs = [...(FEAT_PICKS[name] ?? []), ...(SF_FEAT_PICKS[name] ?? [])].filter((d) => d.pick.kind === 'spell');
      return defs.length && !setups.some((x) => {
        const c = hero({ level: 20, ...x });
        return defs.every((d) => spellOptions(c, featSlots(c)[0].key, d).length > 0);
      });
    });
    expect(empty).toEqual([]);
    expect(getSpell(id('Fear'))).toBeTruthy();
  });
});
