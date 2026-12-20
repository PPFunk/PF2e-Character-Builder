import { describe, expect, it } from 'vitest';
import { emptyChoices } from './character';
import type { Choices } from './character';
import { castingRanks, focusPool, fontPool, curriculum, grantedSpells, slotsOfRank, spellProblems, spellSlots, spellsForSlot } from './spells';

const caster = (classId: string, key: Choices['keyAttribute'], extra: Partial<Choices> = {}): Choices => ({
  ...emptyChoices(), ancestryId: 'human', heritageId: 'skilled-human', ancestryFree: ['int', 'cha'],
  backgroundId: 'scholar', backgroundBoost: 'int', backgroundFree: 'wis', classId, keyAttribute: key, ...extra,
});

describe('spells', () => {
  it('follows the spells per day table', () => {
    expect([1, 2, 3, 4, 5].map((L) => slotsOfRank(1, L))).toEqual([2, 3, 3, 3, 3]);
    expect([4, 5, 6].map((L) => slotsOfRank(3, L))).toEqual([0, 2, 3]);
    expect(slotsOfRank(9, 17)).toBe(2);
    expect(slotsOfRank(10, 19)).toBe(1);
  });
  it('gives a level 1 druid 5 cantrips and 2 1st-rank slots of primal spells', () => {
    const c = caster('druid', 'wis', { subclass: { 'druidic-order': 'druidic-order-storm' } });
    const slots = spellSlots(c);
    expect(slots.filter((s) => s.rank === 0).length).toBe(5);
    expect(slots.filter((s) => s.rank === 1).length).toBe(2);
    const options = spellsForSlot(c, slots.find((s) => s.rank === 1)!);
    expect(options.every((s) => s.traditions.includes('Primal') && s.rank === 1)).toBe(true);
    expect(options.length).toBeGreaterThan(20);
    expect(grantedSpells(c).map((g) => g.name)).toEqual(['Tempest Surge']);
  });
  it('reads the wizard curriculum and adds curriculum slots', () => {
    const c = caster('wizard', 'int', { level: 3, subclass: { 'arcane-school': 'arcane-school-battle-magic', 'arcane-thesis': 'arcane-thesis-spell-blending' } });
    expect(curriculum(c)![1]).toEqual(['Breathe Fire', 'Force Barrage', 'Mystic Armor']);
    const cur = spellSlots(c).filter((s) => s.kind === 'curriculum');
    expect(cur.map((s) => s.key)).toEqual(['c-cur', '1-cur', '2-cur']);
    expect(spellsForSlot(c, cur[0]).map((s) => s.name)).toEqual(['Shield', 'Telekinetic Projectile']);
    expect(grantedSpells(c).map((g) => g.name)).toEqual(['Force Bolt']);
  });
  it('uses the witch patron for the spell list and hex', () => {
    const none = caster('witch', 'int');
    expect(spellProblems(none)).toEqual(['Pick your patron first. It sets your spell list.']);
    const c = caster('witch', 'int', { subclass: { patron: 'patron-silence-in-snow' } });
    const slot = spellSlots(c).find((s) => s.rank === 0)!;
    expect(spellsForSlot(c, slot).every((s) => s.traditions.includes('Primal'))).toBe(true);
    expect(grantedSpells(c).map((g) => g.name)).toEqual(['Clinging Ice', 'Gust of Wind']);
  });
  it('keeps bard repertoire spells unique within a rank', () => {
    const c = caster('bard', 'cha', { subclass: { muse: 'muse-enigma' } });
    const slots = spellSlots(c).filter((s) => s.rank === 1);
    const first = spellsForSlot(c, slots[0])[0];
    const c2 = { ...c, spells: { [slots[0].key]: first.id } };
    expect(spellsForSlot(c2, slots[1]).some((s) => s.id === first.id)).toBe(false);
    expect(grantedSpells(c).map((g) => g.name)).toEqual(['Courageous Anthem', 'Counter Performance', 'Sure Strike']);
  });
  it('counts used slots: per slot when prepared, per rank when spontaneous', () => {
    const druid = caster('druid', 'wis', { level: 3, subclass: { 'druidic-order': 'druidic-order-storm' }, used: { slots: { '1-0': true }, ranks: {}, focus: 1, font: 0 } });
    expect(castingRanks(druid).map((r) => [r.rank, r.total, r.used])).toEqual([[1, 3, 1], [2, 2, 0]]);
    expect(focusPool(druid)).toBe(1);
    const bard = caster('bard', 'cha', { level: 2, subclass: { muse: 'muse-maestro' }, used: { slots: {}, ranks: { 1: 2 }, focus: 0, font: 0 } });
    expect(castingRanks(bard).map((r) => [r.rank, r.total, r.used])).toEqual([[1, 3, 2]]);
    const cleric = caster('cleric', 'wis', { level: 5, subclass: { doctrine: 'doctrine-warpriest' }, spells: { font: 'Heal' } });
    expect(fontPool(cleric)).toEqual({ spell: 'Heal', rank: 3, total: 5 });
  });
});
