import { describe, expect, it } from 'vitest';
import { emptyChoices } from './character';
import { currentHp, gainTemp, heal, takeDamage } from './hp';

describe('hit points', () => {
  const c = { ...emptyChoices() };
  it('damage hits temporary HP first and stops at 0', () => {
    const a = { ...c, ...gainTemp(c, 5) };
    const b = { ...a, ...takeDamage(a, 20, 8) };
    expect(b.tempHp).toBe(0);
    expect(currentHp(b, 20)).toBe(17);
    expect(currentHp({ ...b, ...takeDamage(b, 20, 50) }, 20)).toBe(0);
  });
  it('healing stops at the maximum', () => {
    const hurt = { ...c, damage: 6 };
    expect(currentHp({ ...hurt, ...heal(hurt, 4) }, 20)).toBe(18);
    expect(currentHp({ ...hurt, ...heal(hurt, 40) }, 20)).toBe(20);
  });
  it('temporary HP keep the higher amount', () => {
    expect(gainTemp({ ...c, tempHp: 6 }, 4).tempHp).toBe(6);
    expect(gainTemp({ ...c, tempHp: 2 }, 4).tempHp).toBe(4);
  });
});
