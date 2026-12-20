import { describe, expect, it } from 'vitest';
import { buildSheet, emptyChoices, type Choices } from './character';
import { modsFor, type Mod } from './effects';
import { addFlat, spellBonuses } from './bonuses';
import { bonusContext } from './character';
import { getItem } from '../rules/equipment';
import type { SpellDef } from '../rules/types';

const barbarian = (x: Partial<Choices> = {}): Choices => ({ ...emptyChoices(), sources: ['player-core', 'player-core-2'], ancestryId: 'human', heritageId: 'skilled-human', ancestryFree: ['str', 'con'],
  backgroundId: 'acolyte', backgroundBoost: 'int', backgroundFree: 'con', classId: 'barbarian', keyAttribute: 'str', freeBoosts: ['str', 'dex', 'con', 'wis'],
  subclass: { instinct: 'instinct-fury' }, ...x });

describe('effect toggles', () => {
  it('stacking: biggest status bonus and worst status penalty count, untyped all add', () => {
    const m = (type: Mod['type'], value: number): Mod => ({ label: `${type} ${value}`, type, value, when: () => true });
    expect(modsFor([m('status', 1), m('status', 2), m('status', -1), m('status', -3), m('circumstance', 2), m('untyped', -1), m('untyped', -1)], []).total).toBe(2 - 3 + 2 - 2);
  });
  it('Rage adds its damage to melee Strikes and gives temp HP text; agile weapons get half', () => {
    const off = buildSheet(barbarian())!;
    const on = buildSheet(barbarian({ effects: { rage: 1 } }))!;
    expect(off.strikes[0].extras.some((x) => x.toggle === 'rage')).toBe(true);
    expect(on.strikes[0].extras.some((x) => x.toggle === 'rage')).toBe(false);
    expect(on.strikes[0].damage).toBe(addFlat(off.strikes[0].damage, 1)); // fury 3, halved for the agile fist
    expect(on.strikes[0].fx?.dmg).toBeGreaterThan(0);
    expect(on.ac).toBe(off.ac); // the remastered Rage has no AC penalty
    expect(on.effects.map((e) => e.def.id)).toEqual(['rage']);
  });
  it('frightened lowers every check and DC, AC included', () => {
    const off = buildSheet(barbarian())!;
    const on = buildSheet(barbarian({ effects: { frightened: 2 } }))!;
    expect(on.ac).toBe(off.ac - 2);
    expect(on.perception).toBe(off.perception - 2);
    expect(on.saves.map((s) => s.total)).toEqual(off.saves.map((s) => s.total - 2));
    expect(on.skills[0].total).toBe(off.skills[0].total - 2);
    expect(on.strikes[0].attack).toBe(off.strikes[0].attack - 2);
    expect(on.classDC).toBe(off.classDC - 2);
    expect(on.strikes[0].damage).toBe(off.strikes[0].damage); // damage isn't a check
  });
  it('frightened and sickened are both status penalties, so only the worse counts', () => {
    const off = buildSheet(barbarian())!;
    const on = buildSheet(barbarian({ effects: { frightened: 1, sickened: 2 } }))!;
    expect(on.ac).toBe(off.ac - 2);
  });
  it('Courageous Anthem and Heroism do not stack; Anthem adds damage', () => {
    const off = buildSheet(barbarian())!;
    const both = buildSheet(barbarian({ effects: { 'courageous-anthem': 1, heroism: 2 } }))!;
    expect(both.strikes[0].attack).toBe(off.strikes[0].attack + 2);
    expect(both.strikes[0].damage).toBe(addFlat(off.strikes[0].damage, 1));
    expect(both.perception).toBe(off.perception + 2);
  });
  it('enfeebled lowers Strength damage and Athletics but not Acrobatics', () => {
    const off = buildSheet(barbarian())!;
    const on = buildSheet(barbarian({ effects: { enfeebled: 1 } }))!;
    expect(on.strikes[0].damage).toBe(addFlat(off.strikes[0].damage, -1));
    const sk = (s: typeof on, n: string) => s.skills.find((x) => x.name === n)!.total;
    expect(sk(on, 'Athletics')).toBe(sk(off, 'Athletics') - 1);
    expect(sk(on, 'Acrobatics')).toBe(sk(off, 'Acrobatics'));
  });
  it('shield raised and cover are both circumstance bonuses: the bigger counts', () => {
    const shield = 'shield-steel-shield-19';
    expect(getItem(shield)?.ac).toBe(2);
    const base = barbarian(shield ? { inventory: { [shield]: 1 }, shieldId: shield } : {});
    const off = buildSheet(base)!;
    const on = buildSheet({ ...base, effects: { 'shield-raised': 1, cover: 2 } })!;
    expect(on.ac).toBe(off.ac + 2);
    const greater = buildSheet({ ...base, effects: { 'shield-raised': 1, cover: 3 } })!;
    expect(greater.ac).toBe(off.ac + 4);
  });
  it('drained lowers max HP by level per point and Fortitude', () => {
    const off = buildSheet(barbarian({ level: 3 }))!;
    const on = buildSheet(barbarian({ level: 3, effects: { drained: 2 } }))!;
    expect(on.hp).toBe(off.hp - 6);
    expect(on.saves[0].total).toBe(off.saves[0].total - 2);
  });
  it('swashbucklers get half the panache speed without panache from 3rd level', () => {
    const sw = (effects?: Record<string, number>) => buildSheet({ ...barbarian({ classId: 'swashbuckler', keyAttribute: 'dex', subclass: { style: 'style-fencer' }, level: 3 }), effects })!;
    const base = buildSheet(barbarian())!.speed;
    expect(sw().speed).toBe(base + 5);
    expect(sw({ panache: 1 }).speed).toBe(base + 10);
  });
  it('Courageous Anthem adds to spell damage but not over a bigger status bonus', () => {
    const c = barbarian({ effects: { 'courageous-anthem': 1 } });
    expect(spellBonuses(bonusContext(c), { rank: 1 } as SpellDef, 1, true, '2d6 fire').damage).toBe('2d6+1 fire');
  });
});
