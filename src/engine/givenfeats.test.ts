import { describe, expect, it } from 'vitest';
import { emptyChoices, featsGivenBy, getFeatByName, type Choices } from './character';
import { canRepeat, getSpell, nextSlot, slotGroup, spellSlots, spellsForSlot } from './spells';

const given = (name: string, sources = ['player-core', 'player-core-2']) => featsGivenBy(getFeatByName(name, null, sources)!).map((f) => f.name);

describe('feats that give another feat', () => {
  it('finds the feat an ancestry feat gives', () => {
    expect(given('Anchoring Roots')).toEqual(['Steady Balance']);
    expect(given('Goblin Lore')).toEqual(['Additional Lore']);
    expect(given('Rough Rider')).toEqual(['Ride']);
  });
  it('finds every feat when there are several, or a choice', () => {
    expect(given('Beast Trainer').sort()).toEqual(['Pet', 'Train Animal']);
    expect(given('Gnome Obsession').sort()).toEqual(['Additional Lore', 'Assurance']);
    expect(given('Uncanny Cheeks').sort()).toEqual(['Prescient Consumable', 'Prescient Planner']);
  });
  it('leaves out feats that are only mentioned', () => {
    expect(given('Defy Death')).toEqual([]);
    expect(given('Undying Ferocity')).toEqual([]);
    expect(given("Mountain's Stoutness")).toEqual([]);
  });
  it('uses the Starfinder version for a Starfinder feat', () => {
    const [f] = featsGivenBy(getFeatByName('Hug Master', null, ['sf-player-core'])!);
    expect(f.name).toBe('Titan Wrestler');
    expect(f.source).toBe('sf-player-core');
  });
});

describe('adding several spells from one window', () => {
  const wizard: Choices = { ...emptyChoices(), sources: ['player-core'], classId: 'wizard', level: 1 };
  const cantrip = spellSlots(wizard).find((s) => s.key === 'c-2')!;
  it('fills the opened slot first, then the other empty ones, then stops', () => {
    let c = wizard;
    const keys: string[] = [];
    const list = spellsForSlot(c, cantrip);
    for (let s = nextSlot(c, cantrip), i = 0; s; s = nextSlot(c, cantrip), i++) { keys.push(s.key); c = { ...c, spells: { ...c.spells, [s.key]: list[i].id } }; }
    expect(keys).toEqual(['c-2', 'c-0', 'c-1', 'c-3', 'c-4']);
    expect(slotGroup(c, cantrip).every((s) => getSpell(c.spells[s.key]))).toBe(true);
  });
  it('only prepared spells above cantrips can be added twice', () => {
    const first = (c: Choices, rank: number) => spellSlots(c).find((s) => s.rank === rank && s.kind !== 'choice')!;
    expect(canRepeat(wizard, first(wizard, 0))).toBe(false);
    expect(canRepeat(wizard, first(wizard, 1))).toBe(true);
    const bard: Choices = { ...wizard, classId: 'bard' };
    expect(canRepeat(bard, first(bard, 1))).toBe(false);
  });
});
