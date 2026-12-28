import { describe, expect, it } from 'vitest';
import { buildSheet, emptyChoices, featSlots, type Choices, type Strike } from './character';
import { skillAttackPenalties, strikePenalties, type AttackWeapon } from './attacks';
import type { BonusContext } from './bonuses';
import { itemByName } from '../rules/equipment';
import { allFeatPrintings, allSpellPrintings } from '../rules/all';
import code from './attacks.ts?raw';

const base = (x: Partial<Choices>): Choices => ({ ...emptyChoices(), sources: ['player-core', 'player-core-2'], ancestryId: 'human', heritageId: 'skilled-human', ancestryFree: ['str', 'dex'],
  backgroundId: 'acolyte', backgroundBoost: 'int', backgroundFree: 'con', keyAttribute: 'dex', freeBoosts: ['str', 'dex', 'con', 'wis'], ...x });
const armed = (weapon: string) => ({ inventory: { [itemByName(weapon).id]: 1 }, wielded: { [itemByName(weapon).id]: 1 as const } });
const ranger = (level: number, edge: string, weapon: string, x: Partial<Choices> = {}) =>
  base({ classId: 'ranger', level, subclass: { 'hunters-edge': `hunters-edge-${edge}` }, ...armed(weapon), ...x });
/** Puts a feat in the first slot of that kind at the level. */
const withFeat = (c: Choices, name: string, kind = 'class'): Choices => {
  const slot = featSlots(c).find((s) => s.type === kind && s.level >= allFeatPrintings.find((f) => f.name === name)!.level && !c.feats[s.key])!;
  return { ...c, feats: { ...c.feats, [slot.key]: allFeatPrintings.find((f) => f.name === name)!.id } };
};
const strike = (c: Choices, name: string): Strike => buildSheet(c)!.strikes.find((x) => x.name.startsWith(name))!;
const steps = (x: { second: number; third: number }) => [x.second, x.third];

const ctx = (x: Partial<BonusContext> = {}): BonusContext => ({ level: 10, classId: 'fighter', subclassIds: [], feats: new Set(), weaponRank: 2, ...x });
const weapon = (traits: string[] = [], x: Partial<AttackWeapon> = {}): AttackWeapon => ({ name: 'Test', traits, rank: 2, ...x });

describe('multiple attack penalty', () => {
  it('Flurry is listed on every Strike without turning anything on, and takes over while hunting prey', () => {
    const off = strike(ranger(1, 'flurry', 'Longsword'), 'Longsword');
    expect(steps(off.penalty)).toEqual([-5, -10]);
    expect(off.otherPenalties).toEqual([{ second: -3, third: -6, label: 'Flurry', when: 'hunted prey' }]);
    const on = strike(ranger(1, 'flurry', 'Longsword', { effects: { 'hunt-prey': 1 } }), 'Longsword');
    expect([steps(on.penalty), on.otherPenalties, on.penalty.label]).toEqual([[-3, -6], [], 'Flurry']);
    expect(on.map).toBe([on.attack - 3, on.attack - 6].map((n) => (n >= 0 ? `+${n}` : `${n}`)).join(' / '));
    expect(steps(strike(ranger(1, 'flurry', 'Shortsword'), 'Shortsword').otherPenalties[0])).toEqual([-2, -4]);
    expect(strike(ranger(1, 'outwit', 'Longsword'), 'Longsword').otherPenalties).toEqual([]);
  });
  it('Masterful Hunter lowers Flurry again at 17th level', () => {
    expect(steps(strike(ranger(16, 'flurry', 'Longsword'), 'Longsword').otherPenalties[0])).toEqual([-3, -6]);
    expect(steps(strike(ranger(17, 'flurry', 'Longsword'), 'Longsword').otherPenalties[0])).toEqual([-2, -4]);
    expect(steps(strike(ranger(17, 'flurry', 'Shortsword'), 'Shortsword').otherPenalties[0])).toEqual([-1, -2]);
  });
  it('Agile Grace always counts, and only with agile weapons', () => {
    const c = ctx({ feats: new Set(['Agile Grace']) });
    expect(strikePenalties(c, weapon(['Agile'])).main).toEqual({ second: -3, third: -6, label: 'Agile Grace' });
    expect(strikePenalties(c, weapon()).main).toEqual({ second: -5, third: -10 });
  });
  it('Combination Finisher, Overwhelming Assault and Tactical Barrage say when they count', () => {
    const finisher = ctx({ classId: 'swashbuckler', feats: new Set(['Combination Finisher']) });
    expect(strikePenalties(finisher, weapon(['Finesse'])).others).toMatchObject([{ second: -4, third: -8, when: 'finisher' }]);
    expect(strikePenalties(finisher, weapon()).others).toEqual([]);
    expect(strikePenalties(ctx({ feats: new Set(['Overwhelming Assault']) }), weapon(['Agile'])).others).toMatchObject([{ second: -3, third: -6 }]);
    const op = (level: number, active: string[] = []) => strikePenalties(ctx({ classId: 'operative', level, active: new Set(active) }), weapon([], { ranged: true }));
    expect([op(16).others.length, steps(op(17).others[0]), steps(op(17, ['aim']).main)]).toEqual([0, [-3, -6], [-3, -6]]);
  });
  it('covers skill actions: Agile Maneuvers, Slippery Prey and Flurry', () => {
    const agile = ctx({ feats: new Set(['Agile Maneuvers', 'Slippery Prey']) });
    expect(steps(skillAttackPenalties(agile, 'Trip', 2).main)).toEqual([-4, -8]);
    expect(steps(skillAttackPenalties(agile, 'Force Open', 2).main)).toEqual([-5, -10]);
    expect([0, 1, 3, 4].map((rank) => skillAttackPenalties(agile, 'Escape', rank).main.second + 0)).toEqual([-5, -4, -3, 0]);
    expect(steps(skillAttackPenalties(ctx({ classId: 'ranger', subclassIds: ['hunters-edge-flurry'] }), 'Trip', 1).others[0])).toEqual([-3, -6]);
  });
});

describe('abilities that change one attack roll', () => {
  it("Hunter's Aim adds +2 to ranged weapons only, and doesn't stack with Aid", () => {
    const c = withFeat(ranger(4, 'precision', 'Shortbow'), "Hunter's Aim");
    const bow = strike(c, 'Shortbow');
    expect(bow.hitExtras).toMatchObject([{ label: "Hunter's Aim +2", attack: bow.attack + 2 }]);
    expect(bow.hitExtras[0].parts.reduce((t, p) => t + p.value, 0)).toBe(bow.attack + 2);
    expect(strike(c, 'Fist').hitExtras).toEqual([]);
    const aided = strike({ ...c, effects: { aid: 1 } }, 'Shortbow');
    expect([aided.attack, aided.hitExtras[0].attack]).toEqual([bow.attack + 1, bow.attack + 2]);
    expect(strike({ ...c, effects: { aid: 3 } }, 'Shortbow').hitExtras).toEqual([]);
  });
  it('Double Shot needs a reload 0 weapon, and Multishot Stance lowers its penalty', () => {
    const c = withFeat(withFeat(base({ classId: 'fighter', level: 18, ...armed('Shortbow') }), 'Double Shot'), 'Multishot Stance');
    const labels = (x: Choices) => strike(x, 'Shortbow').hitExtras.map((h) => h.label);
    expect(labels(c)).toEqual(['Double Shot -2']);
    expect(labels({ ...c, effects: { 'multishot-stance': 1 } })).toEqual(['Double Shot -1']);
    expect(strike({ ...c, ...armed('Crossbow') }, 'Crossbow').hitExtras).toEqual([]);
  });
  it('Point Blank Stance adds damage, but not to volley weapons or fists', () => {
    const c = withFeat(base({ classId: 'fighter', level: 4, ...armed('Shortbow') }), 'Point Blank Stance');
    const gain = (x: Choices, n: string) => strike({ ...x, effects: { 'point-blank': 1 } }, n).fx!.dmg;
    expect([gain(c, 'Shortbow'), gain({ ...c, ...armed('Longbow') }, 'Longbow'), gain(c, 'Fist')]).toEqual([2, 0, 0]);
  });
  it('Runic Weapon and Runic Body use the better of the spell and the weapon', () => {
    const c = base({ classId: 'fighter', level: 1, ...armed('Longsword') });
    const [off, on] = [c, { ...c, effects: { 'runic-weapon': 1 } }].map((x) => strike(x, 'Longsword'));
    expect([on.attack - off.attack, on.damage.slice(0, 3), strike({ ...c, effects: { 'runic-weapon': 1 } }, 'Fist').damage.slice(0, 3)]).toEqual([1, '2d8', '1d4']);
    expect(strike({ ...c, effects: { 'runic-body': 2 } }, 'Fist').damage).toMatch(/^3d4/);
    expect(on.attackParts.reduce((t, p) => t + p.value, 0)).toBe(on.attack);
  });
  it('Inner Upheaval is offered on unarmed Strikes once the monk has picked it', () => {
    const c = withFeat(base({ classId: 'monk', level: 1, ...armed('Dagger') }), 'Qi Spells');
    const slot = Object.keys(c.feats)[0];
    const [none, picked] = [c, { ...c, picks: { [`${slot}/spell`]: allSpellPrintings.find((s) => s.name === 'Inner Upheaval')!.id } }].map((x) => ['Fist', 'Dagger'].map((n) => strike(x, n).hitExtras.map((h) => h.label)));
    expect(none).toEqual([[], []]);
    expect(picked).toEqual([['Inner Upheaval +1'], []]);
  });
  it('Outwit grows with Masterful Hunter only for master skills', () => {
    const c = ranger(17, 'outwit', 'Longsword', { skillIncreases: { 3: 'Stealth', 7: 'Stealth' } });
    const s = buildSheet({ ...c, effects: { 'hunt-prey': 1 } })!;
    const of = (n: string) => s.skills.find((x) => x.name === n)!;
    for (const n of ['Stealth', 'Deception', 'Intimidation']) expect(of(n).fx).toBe(of(n).rank >= 3 ? 4 : 2);
    expect(s.fx.ac).toBe(1);
  });
  it('Precision gets a second hit at 17th level', () => {
    const labels = (level: number) => strike(ranger(level, 'precision', 'Longsword'), 'Longsword').extras.map((x) => x.label);
    expect(labels(16)).toEqual(['Precision edge +2d8']);
    expect(labels(17)).toEqual(['Precision edge +2d8', 'Precision edge +1d8']);
    expect(labels(19)).toEqual(['Precision edge +3d8', 'Precision edge +2d8', 'Precision edge +1d8']);
  });
  it('every ability named in the attack rules exists', () => {
    const names = new Set(allFeatPrintings.map((f) => f.name));
    const used = [...code.matchAll(/has\((?:'([^']+)'|"([^"]+)")\)/g)].map((m) => m[1] ?? m[2]).filter((n) => /^[A-Z]/.test(n));
    expect(used.length).toBeGreaterThan(20);
    expect(used.filter((n) => !names.has(n))).toEqual([]);
  });
});
