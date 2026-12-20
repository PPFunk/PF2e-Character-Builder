// Tracking Hit Points during play: damage, healing and temporary Hit Points (Player Core rules).
import type { Choices } from './character';

export function currentHp(c: Choices, max: number): number {
  return Math.max(0, max - Math.min(max, c.damage ?? 0));
}

/** Damage comes off temporary Hit Points first, then real ones. Hit Points can't go below 0. */
export function takeDamage(c: Choices, max: number, amount: number): Partial<Choices> {
  const temp = c.tempHp ?? 0;
  const fromTemp = Math.min(temp, amount);
  const rest = amount - fromTemp;
  return { tempHp: temp - fromTemp, damage: Math.min(max, (c.damage ?? 0) + rest) };
}

/** Healing restores lost Hit Points, up to your maximum. It doesn't add temporary Hit Points. */
export function heal(c: Choices, amount: number): Partial<Choices> {
  return { damage: Math.max(0, (c.damage ?? 0) - amount) };
}

/** Temporary Hit Points don't stack: you keep whichever amount is higher. */
export function gainTemp(c: Choices, amount: number): Partial<Choices> {
  return { tempHp: Math.max(c.tempHp ?? 0, amount) };
}
