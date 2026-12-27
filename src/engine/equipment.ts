// Money and Bulk for the Equipment step.
import { itemByName, startingWealth } from '../rules/equipment';
import type { KitLine } from '../rules/equipment';
import type { ItemDef } from '../rules/types';
import { attributesAt, featsAt, handOptions, handsUsed, wieldedWeapons } from './character';
import type { Choices } from './character';
import { gearItem } from './runes';

export function owned(c: Choices): { item: ItemDef; qty: number }[] {
  return Object.entries(c.inventory ?? {}).filter(([, n]) => n > 0)
    .map(([id, qty]) => ({ item: gearItem(c, id)!, qty })).filter((x) => x.item);
}
export const spent = (c: Choices) => owned(c).reduce((t, x) => t + x.item.price * x.qty, 0);
export const purse = (c: Choices) => startingWealth(c.level) - spent(c);

/** Total Bulk: light items count 1/10 each, and fractions are dropped. */
export function totalBulk(c: Choices): number {
  let whole = 0, light = 0;
  for (const { item, qty } of owned(c)) {
    if (item.bulk > 0 && item.bulk < 1) light += qty; else whole += item.bulk * qty;
  }
  return whole + Math.floor(light / 10) + (light % 10) / 10;
}
export function bulkLimits(c: Choices) {
  const str = attributesAt(c, c.level).str + (featsAt(c, c.level).some((f) => f.name === 'Soldier Dedication') ? 2 : 0);
  return { encumbered: 5 + str, max: 10 + str };
}

/** Adds items to the inventory, and wears armor or carries a shield if none is chosen yet. */
export function addLines(c: Choices, lines: KitLine[]): Partial<Choices> {
  let next: Choices = { ...c, wielded: currentWield(c) };
  // Shields first, then weapons from the last listed (a kit's chosen option) to the first, so the
  // main weapon and shield end up in hand and backups like a dagger are stowed.
  const rank = (l: KitLine) => (itemByName(l.name).kind === 'shield' ? -1000 : itemByName(l.name).kind === 'weapon' ? -lines.indexOf(l) : 0);
  for (const l of [...lines].sort((x, y) => rank(x) - rank(y))) next = { ...next, ...setQty(next, itemByName(l.name), (next.inventory[itemByName(l.name).id] ?? 0) + l.qty) };
  return { inventory: next.inventory, armorWorn: next.armorWorn, shieldId: next.shieldId, wielded: next.wielded };
}

/** The wield list as stored, or as worked out for an older save. */
export function currentWield(c: Choices): Record<string, 1 | 2> {
  return c.wielded ? { ...c.wielded } : Object.fromEntries(wieldedWeapons(c).map((x) => [x.item.id, x.hands]));
}

/** Holds a weapon in 1 or 2 hands, or stows it (0). Returns null if there aren't enough free hands. */
export function wield(c: Choices, item: ItemDef, hands: 0 | 1 | 2): Partial<Choices> | null {
  const wielded = currentWield(c);
  const current = wielded[item.id] ?? 0;
  if (hands && handsUsed({ ...c, wielded }) - current + hands > 2) return null;
  if (hands) wielded[item.id] = hands; else delete wielded[item.id];
  return { wielded };
}

/** Carries or puts away a shield. Returns null if no hand is free. */
export function carryShield(c: Choices, item: ItemDef | null): Partial<Choices> | null {
  const wielded = currentWield(c);
  const base = { ...c, wielded, shieldId: null };
  if (item && handsUsed(base) + 1 > 2) return null;
  return { shieldId: item?.id ?? null, wielded };
}

export function setQty(c: Choices, item: ItemDef, qty: number): Partial<Choices> {
  const inventory = { ...c.inventory };
  const wielded = currentWield(c);
  const had = c.inventory[item.id] ?? 0;
  if (qty <= 0) delete inventory[item.id]; else inventory[item.id] = qty;
  const patch: Partial<Choices> = { inventory, wielded };
  if (qty <= 0) {
    if (c.armorWorn === item.id) patch.armorWorn = null;
    if (c.shieldId === item.id) patch.shieldId = null;
    delete wielded[item.id];
    // Runes on it come off, and a sold rune is on nothing.
    if (c.etched) patch.etched = Object.fromEntries(Object.entries(c.etched).filter(([id]) => id !== item.id).map(([id, on]) => [id, on.map((h) => (h === item.id ? '' : h))]));
    return patch;
  }
  if (had > 0) return patch;
  // Newly bought: wear armor if none is worn, and hold a shield or weapon if a hand is free.
  const after: Choices = { ...c, ...patch } as Choices;
  if (item.kind === 'armor' && !(c.armorWorn && c.inventory[c.armorWorn])) patch.armorWorn = item.id;
  if (item.kind === 'shield' && !(c.shieldId && c.inventory[c.shieldId]) && handsUsed(after) < 2) patch.shieldId = item.id;
  if (item.kind === 'weapon') {
    const h = handOptions(item)[0];
    if (handsUsed(after) + h <= 2) wielded[item.id] = h;
  }
  return patch;
}

export function equipmentProblems(c: Choices): string[] {
  if (!c.classId) return ['Pick a class first.'];
  const left = purse(c);
  if (left < 0) return ['You spent more than you have. Remove something.'];
  if (!owned(c).length) return [c.level === 0 ? 'Buy your equipment.' : 'Buy your equipment, or take your class kit.'];
  return [];
}
