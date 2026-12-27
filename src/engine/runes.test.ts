import { describe, expect, it } from 'vitest';
import { itemByName } from '../rules/equipment';
import { items } from '../rules/all';
import { buildSheet, emptyChoices, type Choices } from './character';
import { purse, setQty, totalBulk } from './equipment';
import { etch, etchedOn, etchesOnto, gearItem, runeProblem } from './runes';

const id = (name: string) => itemByName(name).id;
const fighter = (gear: string[]): Choices => ({
  ...emptyChoices(), ancestryId: 'dwarf', heritageId: 'rock-dwarf', ancestryFree: ['str'], backgroundId: 'warrior', backgroundBoost: 'str', backgroundFree: 'con',
  classId: 'fighter', keyAttribute: 'str', classSkillChoice: 'Athletics', freeBoosts: ['str', 'dex', 'con', 'wis'], level: 12, sources: ['player-core', 'gm-core'],
  inventory: Object.fromEntries(gear.map((n) => [id(n), 1])),
});
const put = (c: Choices, rune: string, host: string, copy = 0): Choices => ({ ...c, ...etch(c, itemByName(rune), copy, id(host)) });
const sheet = (c: Choices) => buildSheet(c)!;

describe('runes', () => {
  it('knows what every rune goes on', () => {
    const runes = items.filter((i) => i.source === 'gm-core' && /\*\*Usage\*\* etched/.test(i.text));
    expect(runes.length).toBeGreaterThan(50);
    for (const r of runes) expect(etchesOnto(r), r.name).toBeDefined();
    const fits = (rune: string, host: string) => etchesOnto(itemByName(rune))!(itemByName(host));
    expect([fits('Keen', 'Longsword'), fits('Keen', 'Mace'), fits('Keen', 'Longbow'), fits('Returning', 'Dagger'), fits('Returning', 'Greatsword')]).toEqual([true, false, false, true, false]);
    expect([fits('Fortification', 'Full Plate'), fits('Fortification', 'Leather Armor'), fits('Armor Potency (+1)', "Explorer's Clothing"), fits('Reinforcing Rune (Minor)', 'Steel Shield')]).toEqual([true, false, true, true]);
    expect(etchesOnto(itemByName('Healing Potion (Minor)'))).toBeUndefined();
  });
  it('adds weapon runes to the Strike, and only once they are etched', () => {
    const gear = ['Longsword', 'Weapon Potency (+1)', 'Striking', 'Flaming'];
    let c = { ...fighter(gear), wielded: { [id('Longsword')]: 1 as const } };
    const before = sheet(c).strikes[1];
    for (const r of gear.slice(1)) c = { ...c, ...put(c, r, 'Longsword') } as typeof c;
    const after = sheet(c).strikes[1];
    expect(after.attack).toBe(before.attack + 1);
    expect(after.damage).toBe(before.damage.replace('1d8', '2d8') + ' + 1d6 fire');
    expect(after.attackParts.reduce((t, p) => t + p.value, 0)).toBe(after.attack);
    expect(sheet(c).gearStrikes[id('Longsword')].damage).toBe(after.damage);
    expect(gearItem(c, id('Longsword'))!.runes).toEqual(['Weapon Potency (+1)', 'Striking', 'Flaming']);
    expect(purse(c)).toBe(purse(fighter(gear)));
    // Selling the sword frees its runes.
    const sold = { ...c, ...setQty(c, itemByName('Longsword'), 0) };
    expect(etchedOn(sold, itemByName('Striking'))).toEqual(['']);
  });
  it('takes a ready-made set of runes, and keeps the best of each', () => {
    let c = fighter(['Longsword', 'Magic Weapon (+2 Greater Striking)', 'Weapon Potency (+1)']);
    c = put(put(c, 'Magic Weapon (+2 Greater Striking)', 'Longsword'), 'Weapon Potency (+1)', 'Longsword');
    expect(gearItem(c, id('Longsword'))).toMatchObject({ potency: 2, damage: '3d8 S' });
  });
  it('adds armor runes to AC and saves', () => {
    let c = { ...fighter(['Full Plate', 'Armor Potency (+2)', 'Resilient (Greater)', 'Fortification']), armorWorn: id('Full Plate') };
    const before = sheet(c), bulk = totalBulk(c);
    for (const r of ['Armor Potency (+2)', 'Resilient (Greater)', 'Fortification']) c = { ...c, ...put(c, r, 'Full Plate') } as typeof c;
    const after = sheet(c);
    expect(after.ac).toBe(before.ac + 2);
    expect(after.saves.map((x) => x.total)).toEqual(before.saves.map((x) => x.total + 2));
    expect(totalBulk(c)).toBe(bulk + 1);
    // Automatic bonuses replace the runes' numbers.
    const auto = { ...c, rules: ['auto-bonus'] };
    expect(sheet(auto).ac).toBe(sheet({ ...auto, etched: {} }).ac);
    expect(sheet(auto).saves.map((x) => x.total)).toEqual(sheet({ ...auto, etched: {} }).saves.map((x) => x.total));
  });
  it('reinforces shields up to the maximum', () => {
    const c = put(fighter(['Steel Shield', 'Reinforcing Rune (Minor)']), 'Reinforcing Rune (Minor)', 'Steel Shield');
    expect(gearItem(c, id('Steel Shield'))).toMatchObject({ hardness: 8, hp: 64 });
  });
  it('gives handwraps to unarmed attacks', () => {
    const plain = sheet(fighter([])).strikes[0];
    let c = fighter(['Handwraps of Mighty Blows (+1 striking)', 'Frost']);
    c = put(c, 'Frost', 'Handwraps of Mighty Blows (+1 striking)');
    const fist = sheet(c).strikes[0];
    expect([fist.name, fist.attack, fist.damage]).toEqual(['Fist', plain.attack + 1, plain.damage.replace('1d4', '2d4') + ' + 1d6 cold']);
  });
  it('says when property runes have no room, and puts two copies on two weapons', () => {
    let c = fighter(['Longsword', 'Dagger', 'Shock']);
    c = put(c, 'Shock', 'Longsword');
    expect(runeProblem(gearItem(c, id('Longsword'))!)).toContain('need a potency rune');
    c = put({ ...c, inventory: { ...c.inventory, [id('Shock')]: 2 } }, 'Shock', 'Dagger', 1);
    expect(etchedOn(c, itemByName('Shock'))).toEqual([id('Longsword'), id('Dagger')]);
  });
});
