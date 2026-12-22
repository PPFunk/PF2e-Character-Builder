// The GM screen's small calculators: difficulty classes, falling damage and treasure.
import { gmTables } from '../rules/gm-data';
import type { SystemId } from '../rules/sources';

const number = (text: string) => Number(text.replace('–', '-').replace(/[^\d.-]/g, ''));

export const RARITIES = ['Common', 'Uncommon', 'Rare', 'Unique'];
export const MAX_DC_LEVEL = 25, MAX_SPELL_RANK = 10;

/** Difficulty steps with what they add to the DC. */
export const difficulties = (system: SystemId) => gmTables[system].adjust.rows.map(([name, by]) => ({ name, by: number(by) }));
export const rarityAdjust = (system: SystemId, rarity: string) => number(gmTables[system].adjust.rows.find((r) => r[2] === rarity)?.[1] ?? '0');

/** The DC for something of a level (0 to 25) or a spell of a rank (1 to 10), made easier or harder and adjusted for rarity. */
export function dcFor(system: SystemId, kind: 'level' | 'rank', n: number, difficulty = '', rarity = 'Common'): number {
  const base = kind === 'level' ? gmTables[system].levelDc.rows[n] : gmTables[system].spellDc.rows[n - 1];
  return number(base[1]) + (difficulties(system).find((d) => d.name === difficulty)?.by ?? 0) + rarityAdjust(system, rarity);
}

export type Gravity = 'normal' | 'high' | 'low';
/** Bludgeoning damage from a fall. `softer` is how much shorter the landing makes the fall (20 feet for water or snow, 30 after diving in). */
export function fallDamage(feet: number, softer = 0, gravity: Gravity = 'normal'): number {
  const fell = Math.min(1500, Math.max(0, feet)) - softer;
  if (fell <= 5) return 0;
  if (gravity === 'high') return fell;
  if (gravity === 'low') return Math.floor(Math.max(0, fell - 10) / 4);
  return Math.floor(fell / 2);
}

/** Treasure to give out over one level, with the currency for players beyond the fourth added in. */
export function treasureFor(system: SystemId, level: number, partySize: number) {
  const [, total, permanent, consumables, currency, perExtra] = gmTables[system].treasure.rows[level - 1];
  const unit = currency.replace(/^[\d,]+ /, '');
  const extra = Math.max(0, partySize - 4) * number(perExtra);
  return { total, permanent, consumables, currency: `${(number(currency) + extra).toLocaleString('en-US')} ${unit}`, extra: extra ? `${extra.toLocaleString('en-US')} ${unit}` : '' };
}
