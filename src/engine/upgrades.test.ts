import { describe, expect, it } from 'vitest';
import { itemByName } from '../rules/equipment';
import { items } from '../rules/all';
import { buildSheet, emptyChoices, type Choices } from './character';
import { loseItem, purse, setQty } from './equipment';
import { gearItem, runeProblem } from './runes';
import { affixedTo, affixesOnto, emptySlot, fillSlot, fitsSlot, looseQty, upgradeSlots, useTalisman } from './upgrades';

const id = (n: string) => itemByName(n).id;
const start = (gear: string[], level = 12): Choices => ({ ...emptyChoices(), ancestryId: 'dwarf', heritageId: 'rock-dwarf', ancestryFree: ['str'], backgroundId: 'warrior', backgroundBoost: 'str', backgroundFree: 'con',
  classId: 'fighter', keyAttribute: 'str', classSkillChoice: 'Athletics', freeBoosts: ['str', 'dex', 'con', 'wis'], level, sources: ['player-core', 'gm-core'], inventory: Object.fromEntries(gear.map((n) => [id(n), 1])) });
const put = (c: Choices, host: string, rune: string, how: 'buy' | 'found' = 'found') => {
  const slot = upgradeSlots(c, id(host)).find((s) => !s.item && fitsSlot(c, itemByName(host), s, itemByName(rune)));
  if (!slot) throw new Error(`no slot for ${rune}`);
  return { ...c, ...fillSlot(c, id(host), slot, itemByName(rune), how) };
};
const open = (c: Choices, host: string) => upgradeSlots(c, id(host)).filter((s) => s.kind === 'property' && !s.locked).length;

describe('rune and talisman slots', () => {
  it('opens as many property slots as the potency rune gives, on weapons and armor', () => {
    for (const [host, kind] of [['Longsword', 'Weapon'], ['Full Plate', 'Armor']]) {
      const c = start([host]);
      expect([0, 1, 2, 3].map((n) => open(n ? put(c, host, `${kind} Potency (+${n})`) : c, host))).toEqual([0, 1, 2, 3]);
    }
    expect(() => put(start(['Longsword']), 'Longsword', 'Flaming')).toThrow('no slot');
  });
  it('fills, swaps and empties slots', () => {
    let c = put(put(put(start(['Longsword']), 'Longsword', 'Weapon Potency (+1)'), 'Longsword', 'Striking'), 'Longsword', 'Flaming');
    expect(gearItem(c, id('Longsword'))).toMatchObject({ potency: 1, damage: '2d8 S', runes: ['Weapon Potency (+1)', 'Striking', 'Flaming'] });
    const [potency] = upgradeSlots(c, id('Longsword'));
    c = { ...c, ...fillSlot(c, id('Longsword'), potency, itemByName('Weapon Potency (+2)'), 'found') };
    expect(open(c, 'Longsword')).toBe(2);
    expect(looseQty(c, itemByName('Weapon Potency (+1)'))).toBe(1);
    // The same rune, or a better version of it, doesn't fit twice.
    expect(() => put(c, 'Longsword', 'Flaming (Greater)')).toThrow('no slot');
    const flaming = upgradeSlots(c, id('Longsword')).find((s) => s.item?.name === 'Flaming')!;
    expect(gearItem({ ...c, ...emptySlot(c, id('Longsword'), flaming) }, id('Longsword'))!.runes).not.toContain('Flaming');
  });
  it('buying a rune costs its price, finding one is free', () => {
    const c = start(['Longsword']);
    expect(purse(c) - purse(put(c, 'Longsword', 'Weapon Potency (+1)', 'buy'))).toBe(3500);
    expect(purse(put(c, 'Longsword', 'Weapon Potency (+1)'))).toBe(purse(c));
  });
  it('losing a spare copy leaves the etched one', () => {
    let c = put(start(['Longsword', 'Weapon Potency (+1)']), 'Longsword', 'Weapon Potency (+1)');
    c = { ...c, ...{ etched: { [id('Weapon Potency (+1)')]: ['', id('Longsword')] } } };
    expect(gearItem({ ...c, ...loseItem(c, itemByName('Weapon Potency (+1)')) }, id('Longsword'))!.potency).toBe(1);
  });
  it('special magic weapons and shields hold no property runes', () => {
    const chalice = items.find((i) => i.name === 'Chalice of Justice')!;
    const c = { ...start([]), inventory: { [chalice.id]: 1, [id('Steel Shield')]: 1 } };
    expect(upgradeSlots(c, chalice.id).map((s) => [s.kind, s.builtIn])).toEqual([['potency', '+2'], ['striking', 'Greater striking'], ['talisman', undefined]]);
    expect(upgradeSlots(c, id('Steel Shield')).map((s) => s.kind)).toEqual(['reinforcing', 'talisman']);
  });
  it('automatic bonuses open slots by level', () => {
    expect(open({ ...start(['Longsword'], 9), rules: ['auto-bonus'] }, 'Longsword')).toBe(1);
    expect(open({ ...start(['Longsword'], 10), rules: ['auto-bonus'] }, 'Longsword')).toBe(2);
  });
  it('automatic bonuses give potency, striking and resilient by level, with room for property runes', () => {
    const auto = (c: Choices): Choices => ({ ...c, rules: ['auto-bonus'] });
    const top = (level: number, host: string) => upgradeSlots(auto(start([host], level)), id(host)).slice(0, 2).map((s) => s.builtIn ?? s.locked);
    expect(top(1, 'Longsword')).toEqual(['Starts at level 2', 'Starts at level 4']);
    expect(top(12, 'Longsword')).toEqual(['+2', 'Greater striking']);
    expect(top(4, 'Full Plate')).toEqual(['Starts at level 5', 'Starts at level 8']);
    expect(top(11, 'Full Plate')).toEqual(['+2', 'Resilient']);
    // Property runes work without a potency rune, and nothing warns about it.
    const c = put(put(auto(start(['Longsword'], 10)), 'Longsword', 'Flaming'), 'Longsword', 'Frost');
    expect(runeProblem(gearItem(c, id('Longsword'))!)).toBe('');
    expect(buildSheet(c)!.gearStrikes[id('Longsword')].damage).toContain('1d6 fire + 1d6 cold');
    expect(runeProblem(gearItem({ ...c, level: 9 }, id('Longsword'))!)).toContain('room for 1');
    expect(() => put(c, 'Longsword', 'Weapon Potency (+1)')).toThrow('no slot');
    expect(() => put(c, 'Longsword', 'Striking')).toThrow('no slot');
    // One from before the rule was switched on stays, and can be taken off.
    const old = auto(put(start(['Longsword']), 'Longsword', 'Weapon Potency (+1)')), slot = upgradeSlots(old, id('Longsword'))[0];
    expect([slot.item?.name, slot.byLevel]).toEqual(['Weapon Potency (+1)', true]);
    expect(looseQty({ ...old, ...emptySlot(old, id('Longsword'), slot) }, slot.item!)).toBe(1);
  });
  it('holds one talisman, which burns out when used', () => {
    const t = items.find((i) => i.traits.includes('Talisman') && affixesOnto(i)?.(itemByName('Longsword')))!;
    const c = put(start(['Longsword', 'Dagger']), 'Longsword', t.name);
    expect(affixedTo(c, id('Longsword'))?.id).toBe(t.id);
    expect(looseQty(c, t)).toBe(0);
    const used = { ...c, ...useTalisman(c, id('Longsword'), t) };
    expect([affixedTo(used, id('Longsword')), used.inventory[t.id], purse(used)]).toEqual([undefined, undefined, purse(c)]);
    const sold = { ...c, ...setQty(c, itemByName('Longsword'), 0) };
    expect(looseQty(sold, t)).toBe(1);
    expect(buildSheet(sold)).toBeTruthy();
  });
  it('knows where every weapon, armor and shield talisman goes', () => {
    const fits = (n: string, host: string) => affixesOnto(items.find((i) => i.name === n)!)?.(itemByName(host));
    expect([fits('Iron Cudgel', 'Longsword'), fits('Iron Cudgel', 'Longbow'), fits("Hunter's Bane", 'Full Plate'), fits("Hunter's Bane", 'Longsword'), fits('Dragonclaw Scutcheon', 'Steel Shield')]).toEqual([true, false, true, false, true]);
  });
});
