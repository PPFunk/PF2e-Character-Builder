import { describe, expect, it } from 'vitest';
import { FEAT_PICKS, SF_FEAT_PICKS, SUBCLASS_PICKS, type PickDef } from '../rules/picks';
import { items } from '../rules/all';
import { buildSheet, emptyChoices, featSlots, getFeatByName, subclassProblems, type Choices } from './character';
import { featPicks, pickOptions } from './picks';
import { isWeaponType, weaponOptions, weaponType } from './weaponpicks';

const PC = ['player-core', 'player-core-2'], ALL = [...PC, 'guns-and-gears', 'treasure-vault', 'howl-of-the-wild', 'dark-archive', 'war-of-immortals'];
const hero = (x: Partial<Choices> = {}): Choices => ({ ...emptyChoices(), sources: ALL, ancestryId: 'human', heritageId: 'skilled-human', ancestryFree: ['str', 'con'],
  backgroundId: 'acolyte', backgroundBoost: 'int', backgroundFree: 'con', classId: 'wizard', keyAttribute: 'int', freeBoosts: ['str', 'dex', 'con', 'wis'], ...x });
const feat = (name: string, books = ALL) => getFeatByName(name, null, books)!.id;
const weapon = (name: string) => items.find((i) => i.kind === 'weapon' && i.name === name)!.id;
const pick = (name: string): PickDef => FEAT_PICKS[name].find((d) => d.pick.kind === 'weapon')!;
const names = (c: Choices, owner: string, def: PickDef) => pickOptions(c, owner, def).map((o) => o.name);
const trained = (c: Choices, name: string) => Object.values(buildSheet({ ...c, inventory: { [weapon(name)]: 1 } })!.gearStrikes).find((x) => x.name === name)!.trained;

describe('weapon choices', () => {
  it('no weapon is typed in any more', () => {
    const typed = Object.entries({ ...FEAT_PICKS, ...SUBCLASS_PICKS, ...SF_FEAT_PICKS }).flatMap(([n, defs]) => defs.filter((d) => d.pick.kind === 'text' && /weapon|second form/i.test(`${d.label} ${d.pick.placeholder}`)).map(() => n));
    expect(typed).toEqual([]);
  });
  it("lists types once, and counts better versions of them", () => {
    expect(weaponType({ name: 'Tactical Semi-Auto Pistol' })).toBe('Semi-Auto Pistol');
    expect(isWeaponType({ name: '+1 Striking Longsword', base: 'Longsword' }, ' longsword')).toBe(true);
    expect(isWeaponType({ name: 'Cane Pistol (Ranged)' }, 'Cane Pistol')).toBe(true);
    expect(isWeaponType({ name: 'Club' }, '')).toBe(false);
    const all = weaponOptions(hero(), () => true).map((o) => o.name);
    expect(new Set(all).size).toBe(all.length);
    expect(all).toContain('Cane Pistol');
    expect(weaponOptions(hero({ sources: PC }), () => true).map((o) => o.name)).not.toContain('Cane Pistol');
  });
  it('keeps what was typed before', () => {
    const lower = weaponOptions(hero(), () => true, 'longsword');
    expect(lower.filter((o) => o.id === 'longsword')).toHaveLength(1);
    expect(lower.some((o) => o.stray)).toBe(false);
    expect(weaponOptions(hero(), () => true, "Grandpa's sword")[0]).toMatchObject({ id: "Grandpa's sword", stray: true });
  });
  it("an inventor's innovation: simple and martial weapons, or advanced ones with Advanced Design", () => {
    const c = hero({ classId: 'inventor', subclass: { innovation: 'innovation-weapon' } }), owner = 'sub:innovation-weapon';
    const base = SUBCLASS_PICKS['innovation-weapon'].find((d) => d.key === 'base')!;
    expect(names(c, owner, base)).toEqual(expect.arrayContaining(['Longsword', 'Dagger', 'Flintlock Pistol']));
    expect(names(c, owner, base)).not.toContain('Dwarven Waraxe');
    expect(names(c, owner, base)).not.toContain('Alchemical Bomb');
    const advanced = pickOptions(c, owner, SUBCLASS_PICKS['innovation-weapon'].find((d) => d.key === 'mod-1')!).find((o) => o.name === 'Advanced Design')!.id;
    const design = { ...c, picks: { [`${owner}/mod-1`]: advanced } };
    expect(names(design, owner, base)).toContain('Dwarven Waraxe');
    expect(names(design, owner, base)).not.toContain('Longsword');
    expect(subclassProblems(c).join()).toMatch(/weapon it is built on/);
    // The archetype gives the innovation too.
    const arch = { ...hero({ level: 2, feats: { '2-class': feat('Inventor Dedication') }, picks: { '2-class/sub': 'innovation-weapon' } }) };
    const slot = { ...featSlots(arch)[0], key: '2-class' };
    expect(featPicks(arch, slot, getFeatByName('Inventor Dedication', null, ALL)!).map((d) => d.key)).toContain('base');
  });
  it('Weapon Proficiency: martial weapons first, then an advanced weapon you choose', () => {
    const f = getFeatByName('Weapon Proficiency', null, ALL)!;
    const defs = (c: Choices, key: string) => featPicks(c, featSlots(c).find((s) => s.key === key)!, f).filter((d) => d.pick.kind === 'weapon');
    const one = hero({ level: 3, feats: { '3-general': f.id } });
    expect(defs(one, '3-general')).toEqual([]);
    expect(trained(hero({ level: 3 }), 'Longsword')).toBe(false);
    expect(trained(one, 'Longsword')).toBe(true);
    expect(trained(one, 'Dwarven Waraxe')).toBe(false);
    const two = hero({ level: 7, feats: { '3-general': f.id, '7-general': f.id }, picks: { '7-general/weapon': 'Dwarven Waraxe' } });
    expect(defs(two, '3-general')).toEqual([]);
    expect(names(two, '7-general', defs(two, '7-general')[0])).toContain('Dwarven Waraxe');
    expect(trained(two, 'Dwarven Waraxe')).toBe(true);
    expect(trained(two, 'Orc Necksplitter')).toBe(false);
    const ranger = hero({ classId: 'ranger', keyAttribute: 'dex', level: 3, feats: { '3-general': f.id }, picks: { '3-general/weapon': 'Dwarven Waraxe' } });
    expect(defs(ranger, '3-general')).toHaveLength(1);
    expect(trained(ranger, 'Dwarven Waraxe')).toBe(true);
  });
  it('Unconventional Weaponry: an uncommon weapon counts one category easier', () => {
    const c = hero({ feats: { '1-ancestry': feat('Unconventional Weaponry') } }), def = pick('Unconventional Weaponry');
    expect(names(c, '1-ancestry', def)).toEqual(expect.arrayContaining(['Kukri', 'Elven Curve Blade']));
    expect(names(c, '1-ancestry', def)).not.toContain('Longsword');
    expect(names(c, '1-ancestry', def)).not.toContain('Dwarven Waraxe');
    expect(trained(c, 'Kukri')).toBe(false);
    expect(trained({ ...c, picks: { '1-ancestry/weapon': 'Kukri' } }, 'Kukri')).toBe(true);
    const fighter = { ...c, classId: 'ranger', keyAttribute: 'dex' as const };
    expect(names(fighter, '1-ancestry', def)).toContain('Dwarven Waraxe');
    expect(trained({ ...fighter, picks: { '1-ancestry/weapon': 'Dwarven Waraxe' } }, 'Dwarven Waraxe')).toBe(true);
    const sf = hero({ sources: ['sf-player-core'] });
    expect(names(sf, 'x', SF_FEAT_PICKS['Unconventional Weaponry']?.[0] ?? def)).toContain('Doshko');
  });
  it('Surki, Verdant Weapon and Echo of the Fallen offer the right weapons', () => {
    const surki = names(hero(), 'x', pick('Surki Weapon Familiarity'));
    expect(surki).toEqual(expect.arrayContaining(['Greataxe', 'Warhammer']));
    expect(surki).not.toContain('Longsword');
    expect(names(hero({ classId: 'druid' }), 'x', pick('Verdant Weapon'))).not.toContain('Longsword');
    expect(names(hero(), 'x', pick('Echo of the Fallen'))).not.toContain('Dagger');
    expect(names(hero(), 'x', pick('Call Gun'))).toEqual(expect.arrayContaining(['Crossbow', 'Flintlock Pistol']));
  });
  it('Twin Weapons adds a second solar weapon', () => {
    const c = hero({ sources: ['sf-player-core'], classId: 'solarian', keyAttribute: 'str', feats: { '1-class': feat('Twin Weapons', ['sf-player-core']) } });
    expect(buildSheet(c)!.strikes.some((s) => s.name.includes('second'))).toBe(false);
    const s = buildSheet({ ...c, picks: { '1-class/solar-damage': 'P', '1-class/solar-trait-1': 'Agile' } })!.strikes.find((x) => x.name === 'Solar weapon (second)')!;
    expect(s.damage).toMatch(/piercing/);
    expect(s.traits).toContain('Agile');
  });
  it('warpriests are trained in martial weapons from 3rd level', () => {
    const c = hero({ classId: 'cleric', keyAttribute: 'wis', subclass: { doctrine: 'doctrine-warpriest' } });
    expect([trained(c, 'Greataxe'), trained({ ...c, level: 3 }, 'Greataxe')]).toEqual([false, true]);
  });
});
