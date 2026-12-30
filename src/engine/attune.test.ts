import { describe, expect, it } from 'vitest';
import { items } from '../rules/all';
import { attunable, attune, attuned, canAttune, placeOf, unattune } from './attune';
import { buildSheet, emptyChoices } from './character';
import type { Choices } from './character';
import { gainItem, loseItem } from './equipment';

const get = (name: string) => items.find((i) => i.name === name)!;
const base: Choices = { ...emptyChoices(), level: 5, ancestryId: 'human', heritageId: 'versatile-human', backgroundId: 'warrior', classId: 'fighter', keyAttribute: 'str', sources: ['player-core', 'gm-core'] };
const free = items.filter((i) => i.source === 'gm-core' && i.kind === 'gear' && canAttune(i) && !placeOf(i)).slice(0, 12);
const give = (c: Choices, ...list: typeof items) => list.reduce((x, i) => ({ ...x, ...gainItem(x, i) }), c);
const names = (c: Choices) => attuned(c).map((i) => i.name);

describe('magic item slots', () => {
  it('fills up to 10 slots and refuses an eleventh', () => {
    const c = give(base, ...free);
    expect(attuned(c)).toHaveLength(10);
    expect(attunable(c)).toHaveLength(2);
    expect(attune(c, attunable(c)[0])).toBeNull();
    const swapped = { ...c, ...attune(c, attunable(c)[0], attuned(c)[3]) };
    expect(attuned(swapped)).toHaveLength(10);
    expect(attuned(swapped)[3].id).toBe(attunable(c)[0].id);
  });
  it('gives a new item a free slot, and frees it when the item is lost', () => {
    let c: Choices = { ...give(base, free[0]), invested: [] };
    expect(names(c)).toEqual([]);
    c = give(c, free[1]);
    expect(names(c)).toEqual([free[1].name]);
    expect(names({ ...c, ...loseItem(c, free[1]) })).toEqual([]);
  });
  it('wears one item per place', () => {
    const [a, b] = items.filter((i) => i.source === 'gm-core' && canAttune(i) && placeOf(i) === 'cloak' && i.kind === 'gear');
    const c = { ...give(base, a, b) };
    expect(attuned(c)).toHaveLength(1);
    expect(names({ ...c, ...attune(c, attunable(c)[0]) })).toEqual([attunable(c)[0].name]);
  });
  it('handwraps only count while attuned', () => {
    const wraps = items.find((i) => i.name.startsWith('Handwraps of Mighty Blows'))!;
    const c = give(base, wraps);
    const hit = (x: Choices) => buildSheet(x)!.strikes.find((k) => k.name === 'Fist')!.attack;
    expect(hit(c)).toBeGreaterThan(hit({ ...c, ...unattune(c, wraps) }));
  });
  it('magic armor takes a slot while worn', () => {
    const rune = get('Armor Potency (+1)') ?? items.find((i) => i.name.startsWith('Armor Potency'))!;
    const armor = get('Leather Armor');
    let c = give(base, armor, rune);
    expect(attuned(c)).toHaveLength(0);
    c = { ...c, etched: { [rune.id]: [armor.id] } };
    expect(names(c)).toEqual(['Leather Armor']);
    c = { ...c, ...unattune(c, attuned(c)[0]) };
    expect(c.armorWorn).toBeNull();
    expect({ ...c, ...attune(c, attunable(c)[0]) }.armorWorn).toBe(armor.id);
  });
});
