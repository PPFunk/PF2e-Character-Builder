import { describe, expect, it } from 'vitest';
import { buildSheet, emptyChoices, featsForSlot, featSlots } from './character';
import type { Choices } from './character';
import { castingRanks, focusPool, grantedSpells, spellSlots, spellsForSlot } from './spells';

const pc2 = (extra: Partial<Choices>): Choices => ({
  ...emptyChoices(), sources: ['player-core', 'player-core-2'], ancestryId: 'catfolk', heritageId: 'clawed-catfolk', ancestryFree: ['str'],
  backgroundId: 'squire', backgroundBoost: 'str', backgroundFree: 'con', freeBoosts: ['str', 'dex', 'con', 'cha'], ...extra,
});

describe('Player Core 2', () => {
  it('sorcerers get 3 slots, with the bloodline gift taking one repertoire pick', () => {
    const c = pc2({ classId: 'sorcerer', keyAttribute: 'cha', subclass: { bloodline: 'bloodline-draconic-arcane' } });
    const slots = spellSlots(c);
    expect(slots.filter((s) => s.kind === 'cantrip').length).toBe(4);
    expect(slots.filter((s) => s.rank === 1).length).toBe(2);
    expect(castingRanks(c)[0].total).toBe(3);
    const names = grantedSpells(c).map((g) => g.name);
    expect(names).toEqual(expect.arrayContaining(['Shield', 'Fear', 'Flurry of Claws']));
    expect(focusPool(c)).toBe(1);
    expect(spellsForSlot(c, slots[0]).every((s) => s.traditions.includes('Arcane'))).toBe(true);
  });
  it('oracles pick 5 cantrips and 3 spells, plus their mystery spells', () => {
    const c = pc2({ classId: 'oracle', keyAttribute: 'cha', subclass: { mystery: 'mystery-flames' } });
    const slots = spellSlots(c);
    expect([slots.filter((s) => s.kind === 'cantrip').length, slots.filter((s) => s.rank === 1).length]).toEqual([5, 3]);
    expect(grantedSpells(c).map((g) => g.name)).toEqual(expect.arrayContaining(['Ignition', 'Breathe Fire', 'Incendiary Aura']));
  });
  it('champions have lay on hands, Shield Block and Charisma spell DC', () => {
    const c = pc2({ classId: 'champion', keyAttribute: 'str', subclass: { cause: 'cause-justice' }, deityId: 'iomedae', picks: { 'class/devotion': 'Lay on Hands' } });
    expect(spellSlots(c)).toEqual([]);
    expect(focusPool(c)).toBe(1);
    const s = buildSheet(c)!;
    expect(s.feats).toContain('Shield Block');
    expect(s.spell!.dc).toBe(10 + 2 + 3); // Cha +2 (catfolk and free boost), trained
    expect(s.hp).toBe(8 + 10 + 2); // catfolk 8, champion 10, Con +2
  });
  it('monks are experts in unarmored defense and get a class feat at level 1', () => {
    const c = pc2({ classId: 'monk', keyAttribute: 'dex' });
    expect(featSlots(c).some((s) => s.type === 'class' && s.level === 1)).toBe(true);
    const slot = featSlots(c).find((s) => s.type === 'class')!;
    expect(featsForSlot(c, slot).length).toBeGreaterThan(5);
    expect(featsForSlot({ ...c, sources: ['player-core'] }, slot)).toEqual([]);
  });
  it('turning a book off hides its feats', () => {
    const c = pc2({ classId: 'fighter', keyAttribute: 'str', classSkillChoice: 'Athletics' });
    const slot = featSlots(c).find((s) => s.type === 'ancestry')!;
    expect(featsForSlot(c, slot).length).toBeGreaterThan(3);
    expect(featsForSlot({ ...c, sources: ['player-core'] }, slot)).toEqual([]);
  });
});
