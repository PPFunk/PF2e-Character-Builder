import { describe, expect, it } from 'vitest';
import { budgetFor, creatureXpFor } from './encounters';

describe('encounter budgets', () => {
  it('uses the GM Core table for a party of 4', () => {
    expect(['trivial', 'low', 'moderate', 'severe', 'extreme'].map((t) => budgetFor(t as never, 4))).toEqual([40, 60, 80, 120, 160]);
  });
  it('adjusts for bigger and smaller parties', () => {
    expect(budgetFor('moderate', 5)).toBe(100);
    expect(budgetFor('severe', 3)).toBe(90);
    expect(budgetFor('extreme', 6)).toBe(240);
    expect(budgetFor('trivial', 1)).toBe(10);
  });
  it('lists creature XP by level around the party level', () => {
    const lvl5 = creatureXpFor(5);
    expect(lvl5[0]).toMatchObject({ level: 1, xp: 10 });
    expect(lvl5.find((x) => x.level === 8)?.xp).toBe(120);
    expect(creatureXpFor(1)[0]).toMatchObject({ level: -1, xp: 20 });
  });
});
