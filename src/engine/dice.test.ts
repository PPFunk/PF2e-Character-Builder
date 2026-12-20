import { describe, expect, it } from 'vitest';
import { parseDamage, rollCheck, rollCustom, rollDamage, rollDie } from './dice';

describe('dice', () => {
  it('rolls every face and nothing else', () => {
    const seen = new Set<number>();
    for (let i = 0; i < 2000; i++) seen.add(rollDie(6));
    expect([...seen].sort()).toEqual([1, 2, 3, 4, 5, 6]);
  });
  it('reads damage text', () => {
    expect(parseDamage('1d8+4 slashing')).toEqual([{ count: 1, sides: 8, mod: 4, type: 'slashing' }]);
    expect(parseDamage('3d12 electricity + 3d4 sonic')).toEqual([{ count: 3, sides: 12, mod: 0, type: 'electricity' }, { count: 3, sides: 4, mod: 0, type: 'sonic' }]);
    expect(parseDamage('—')).toBeNull();
  });
  it('adds rolls and bonuses', () => {
    const c = rollCheck('x', 7);
    expect(c.total).toBe(c.natural! + 7);
    const d = rollDamage('x', '2d6+3 fire')!;
    expect(d.total).toBe(d.parts[0].dice[0].rolls.reduce((a, b) => a + b, 0) + 3);
    expect(d.total).toBeGreaterThanOrEqual(5);
    expect(rollCustom(4, 6, -1).parts[0].dice[0].rolls).toHaveLength(4);
  });
});
