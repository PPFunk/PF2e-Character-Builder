// Money and Bulk for the Equipment step.
import { itemByName, startingWealth } from '../rules/equipment';
import type { KitLine } from '../rules/equipment';
import type { ItemDef } from '../rules/types';
import { attributesAt, featsAt, handOptions, handsUsed, wieldedWeapons } from './character';
import type { Choices } from './character';
import { etchedOn, gearItem } from './runes';
import { attune, attuneLimit, attuned, canAttune, replacedBy } from './attune';

export function owned(c: Choices): { item: ItemDef; qty: number }[] {
  return Object.entries(c.inventory ?? {}).filter(([, n]) => n > 0)
    .map(([id, qty]) => ({ item: gearItem(c, id)!, qty })).filter((x) => x.item);
}
/** Copies that were found or given rather than bought. */
export const foundQty = (c: Choices, id: string) => Math.min(c.found?.[id] ?? 0, c.inventory?.[id] ?? 0);
/** What the character paid for all copies of an item. */
export const paidFor = (c: Choices, item: ItemDef) => item.price * ((c.inventory?.[item.id] ?? 0) - foundQty(c, item.id));
export const spent = (c: Choices) => owned(c).reduce((t, x) => t + paidFor(c, x.item), 0);
export const purse = (c: Choices) => startingWealth(c.level) + (c.coinsAdded ?? 0) - spent(c);

/** Puts money in the purse, or takes it out (negative). In copper. */
export const addCoins = (c: Choices, cp: number): Partial<Choices> => ({ coinsAdded: (c.coinsAdded ?? 0) + cp || undefined });

/** One more of an item without paying: treasure, a gift, a reward. */
export function gainItem(c: Choices, item: ItemDef): Partial<Choices> {
  const qty = (c.inventory[item.id] ?? 0) + 1;
  return { ...setQty(c, item, qty), found: { ...c.found, [item.id]: foundQty(c, item.id) + 1 } };
}
/** One less of an item with no money back: used up, lost or given away. */
export function loseItem(c: Choices, item: ItemDef): Partial<Choices> {
  const before = purse(c);
  const patch = setQty(c, item, (c.inventory[item.id] ?? 0) - 1);
  // A found copy goes before a bought one, so the money spent stays as it was.
  const free = foundQty(c, item.id);
  if (free > 0 && patch.inventory![item.id]) patch.found = { ...c.found, [item.id]: free - 1 };
  return { ...patch, ...addCoins(c, before - purse({ ...c, ...patch })) };
}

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

/** Sets how many of an item the character has. New copies are bought; bought copies go back first, for their price. */
export function setQty(c: Choices, item: ItemDef, qty: number): Partial<Choices> {
  const inventory = { ...c.inventory };
  const wielded = currentWield(c);
  const had = c.inventory[item.id] ?? 0;
  if (qty <= 0) delete inventory[item.id]; else inventory[item.id] = qty;
  const patch: Partial<Choices> = { inventory, wielded };
  if (c.found) {
    const found = { ...c.found, [item.id]: Math.min(foundQty(c, item.id), qty) };
    if (found[item.id] <= 0) delete found[item.id];
    patch.found = Object.keys(found).length ? found : undefined;
  }
  // Losing a copy of a rune takes a loose one first, so the ones on gear stay.
  if (c.etched?.[item.id] && qty < had) {
    const on = etchedOn(c, item);
    patch.etched = { ...c.etched, [item.id]: [...on.filter(Boolean), ...on.filter((h) => !h)].slice(0, Math.max(0, qty)) };
  }
  if (qty <= 0) {
    if (c.affixed) patch.affixed = Object.fromEntries(Object.entries(c.affixed).filter(([host, t]) => host !== item.id && t !== item.id));
    if (c.invested) patch.invested = c.invested.filter((id) => id !== item.id);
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
  // A new magic item goes in a free slot, unless something is already worn there.
  if (c.invested && item.kind !== 'armor' && canAttune(item) && attuned(c).length < attuneLimit(c) && !replacedBy(c, item)) Object.assign(patch, { invested: attune(c, item)?.invested });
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
