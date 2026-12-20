import { describe, expect, it } from 'vitest';
import { addFlat, itemBonuses, spellBonuses, strikeBonuses, type BonusContext } from './bonuses';
import { bonusContext, buildSheet, emptyChoices, getFeatByName } from './character';
import type { Choices } from './character';
import { items } from '../rules/all';
import type { SpellDef } from '../rules/types';

const ctx = (x: Partial<BonusContext>): BonusContext => ({ level: 1, classId: null, subclassIds: [], feats: new Set(), weaponRank: 1, ...x });
const fire = items.find((i) => i.name === "Alchemist's Fire (Lesser)")!;
const spell = (rank: number) => ({ rank } as SpellDef);

describe('damage bonuses', () => {
  it('adds flat bonuses to the first dice group', () => {
    expect(addFlat('1d8+2 slashing', 3)).toBe('1d8+5 slashing');
    expect(addFlat('1d8 fire + 1 persistent fire', 1)).toBe('1d8+1 fire + 1 persistent fire');
  });
  it("goblin Burn It! boosts alchemist's fire and its persistent fire", () => {
    const b = itemBonuses(ctx({ feats: new Set(['Burn It!']) }), fire, '1d8 fire + 1 persistent fire + 1 fire splash');
    expect(b.damage).toBe('1d8+1 fire + 2 persistent fire + 1 fire splash');
    expect(itemBonuses(ctx({}), fire, '1d8 fire').damage).toBe('1d8 fire');
  });
  it('status bonuses to spells do not stack: the bigger one counts', () => {
    const both = ctx({ classId: 'sorcerer', feats: new Set(['Burn It!']) });
    expect(spellBonuses(both, spell(3), 3, true, '6d6 fire').damage).toBe('6d6+3 fire');
    expect(spellBonuses(both, spell(3), 3, false, '6d6 fire').damage).toBe('6d6+1 fire');
    expect(spellBonuses(ctx({ classId: 'sorcerer' }), spell(0), 1, false, '2d4 fire').damage).toBe('2d4 fire');
  });
  it('rogues get a Sneak Attack chip for finesse weapons only', () => {
    const r = ctx({ classId: 'rogue', level: 5 });
    expect(strikeBonuses(r, { traits: ['Finesse'] }, '1d6+4 piercing').extras[0].damage).toBe('1d6+4 piercing + 2d6 precision');
    expect(strikeBonuses(r, { traits: [] }, '1d8+4 slashing').extras).toHaveLength(0);
  });
  it('swashbucklers always add precise strike to finesse melee', () => {
    const b = strikeBonuses(ctx({ classId: 'swashbuckler' }), { traits: ['Finesse'] }, '1d6+1 piercing');
    expect(b.damage).toBe('1d6+3 piercing');
    expect(b.extras[0].damage).toBe('1d6+1 piercing + 2d6 precision');
  });
  it('a goblin with Burn It! gets it from their character', () => {
    const burn = getFeatByName('Burn It!')!;
    const c: Choices = { ...emptyChoices(), sources: ['player-core', 'player-core-2'], ancestryId: 'goblin', heritageId: 'charhide-goblin', ancestryFree: ['str'],
      backgroundId: 'acolyte', backgroundBoost: 'int', backgroundFree: 'con', classId: 'barbarian', keyAttribute: 'str', freeBoosts: ['str', 'dex', 'con', 'wis'],
      subclass: { instinct: 'instinct-fury' }, feats: { '1-ancestry': burn.id } };
    expect(bonusContext(c).feats.has('Burn It!')).toBe(true);
    const fist = buildSheet(c)!.strikes[0];
    expect(fist.extras.map((x) => x.label)).toContain('Rage (fury instinct) +1'); // halved: the fist is agile
  });
});

import { annotateUpgrades, SUBCLASSES } from '../rules/subclasses';
describe('subclass upgrade levels', () => {
  const opt = (cls: string, i = 0) => SUBCLASSES[cls][0].options[i].text;
  it('marks the alchemist research field upgrades', () => {
    const t = annotateUpgrades('alchemist', opt('alchemist'), 6);
    expect(t).toContain('Field Discovery (level 5, unlocked)');
    expect(t).toContain('Advanced Vials (level 11, not yet)');
    expect(t).toContain('Greater Field Discovery (level 13, not yet)');
  });
  it('marks barbarian, champion and oracle upgrades', () => {
    expect(annotateUpgrades('barbarian', opt('barbarian', 1))).toMatch(/Specialization Ability \(level 7\)[\s\S]*Raging Resistance \(level 9\)/);
    expect(annotateUpgrades('champion', opt('champion', 1))).toContain('Exalted Reaction (level 11)');
    expect(annotateUpgrades('oracle', opt('oracle', 1))).toContain('**2nd (level 3)**');
  });
});
