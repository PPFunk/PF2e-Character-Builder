import { describe, expect, it } from 'vitest';
import { applyDamage, applyHeal, applyTemp, conditionPenalty, freshState, maxHpWith } from './conditions';

describe('creature conditions', () => {
  it('uses the biggest status penalty and adds circumstance', () => {
    expect(conditionPenalty('ac', { frightened: 2, clumsy: 1 })).toBe(-2);
    expect(conditionPenalty('ac', { frightened: 1, prone: 1 })).toBe(-3);
    expect(conditionPenalty('ref', { clumsy: 3, sickened: 1 })).toBe(-3);
    expect(conditionPenalty('will', { stupefied: 2 })).toBe(-2);
    expect(conditionPenalty('fort', {})).toBe(-0);
  });
  it('drained lowers maximum HP', () => {
    expect(maxHpWith(50, 5, { drained: 2 })).toBe(40);
  });
});

describe('damage and healing', () => {
  it('uses temp HP first and heals up to full', () => {
    let s = applyTemp(freshState(), 5);
    s = applyDamage(s, 8);
    expect(s).toMatchObject({ temp: 0, damage: 3 });
    s = applyHeal(s, 10);
    expect(s.damage).toBe(0);
    expect(applyTemp(applyTemp(freshState(), 5), 3).temp).toBe(5);
  });
});

describe('combatants', () => {
  it('numbers creatures that share a name', async () => {
    const { combatants } = await import('./combatants');
    const list = combatants({ id: 'e', name: '', partySize: 4, partyLevel: 1, notes: '', updated: 0,
      creatures: [{ id: 'a', name: 'Bandit', level: 1, count: 2, hp: 20 }, { id: 'b', name: 'Bandit', level: 2, count: 1 }, { id: 'c', name: 'Boss', level: 3, count: 1 }] }, 'pf2e');
    expect(list.map((c) => c.label)).toEqual(['Bandit 1', 'Bandit 2', 'Bandit 3', 'Boss']);
    expect(list[0]).toMatchObject({ key: 'a:1', hp: 20 });
  });
});
