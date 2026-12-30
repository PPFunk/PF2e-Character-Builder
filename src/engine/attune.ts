// Magic items a character is attuned to (the rules call it investing): only these work, up to 10 at once.
import type { ItemDef } from '../rules/types';
import { attributesAt, featsAt } from './character';
import type { Choices } from './character';
import { owned } from './equipment';
import { armorWorn, bodyArmor, isHandwraps } from './runes';

/** Items that need a slot: those with the invested trait, and armor with runes. */
export const canAttune = (i: ItemDef) => i.traits.includes('Invested') || (i.kind === 'armor' && Boolean(i.potency || i.resilient || i.runes?.length));

/** Where an item is worn, when only one fits there ("cloak"). Empty for rings, amulets and other things you can wear several of. */
export function placeOf(i: ItemDef): string {
  if (i.kind === 'armor') return 'armor';
  return `${i.version ?? ''}\n${i.text}`.match(/\*\*Usage\*\* worn (?!and\b|or\b)([a-z]+)/)?.[1] ?? '';
}

/** How many items can be attuned: 10, or more with Incredible Investiture or Thaumaturge's Investiture. */
export function attuneLimit(c: Choices): number {
  const feats = new Set(featsAt(c, c.level).map((f) => f.name));
  if (feats.has("Thaumaturge's Investiture")) return Math.min(20, 12 + 2 * Math.max(0, attributesAt(c, c.level).cha - 3));
  return feats.has('Incredible Investiture') ? 12 : 10;
}

/** Magic armor takes a slot as long as it is worn. */
const armorSlot = (c: Choices) => { const a = armorWorn(c); return a && canAttune(a) ? [a] : []; };
const candidates = (c: Choices) => owned(c).map((x) => x.item).filter((i) => i.kind !== 'armor' && canAttune(i));

/** The attuned items: worn magic armor first. Until the player changes a slot, everything that fits is attuned. */
export function attuned(c: Choices): ItemDef[] {
  const armor = armorSlot(c), all = candidates(c);
  if (c.invested) return [...armor, ...c.invested.map((id) => all.find((i) => i.id === id)).filter((i) => i !== undefined)];
  const out = [...armor], limit = attuneLimit(c);
  for (const i of [...all].sort((a, b) => Number(isHandwraps(b)) - Number(isHandwraps(a)) || b.level - a.level)) {
    const place = placeOf(i);
    if (out.length < limit && !(place && out.some((x) => placeOf(x) === place))) out.push(i);
  }
  return out;
}
export const isAttuned = (c: Choices, item: ItemDef) => attuned(c).some((i) => i.id === item.id);
const ids = (list: ItemDef[]) => list.filter((i) => i.kind !== 'armor').map((i) => i.id);

/** Items in the pack that could go in a slot. */
export const attunable = (c: Choices): ItemDef[] => {
  const on = new Set(attuned(c).map((i) => i.id));
  return owned(c).map((x) => x.item).filter((i) => canAttune(i) && !on.has(i.id) && !(i.kind === 'armor' && bodyArmor(c)));
};

/** The item that comes off when this one goes on: the one in the slot being swapped, or the one worn in the same place. */
export const replacedBy = (c: Choices, item: ItemDef): ItemDef | undefined => {
  const place = placeOf(item);
  return place ? attuned(c).find((i) => i.id !== item.id && placeOf(i) === place) : undefined;
};

/** Attunes an item, taking off whatever it replaces. Null when every slot is full. */
export function attune(c: Choices, item: ItemDef, swap?: ItemDef): Partial<Choices> | null {
  const now = attuned(c), off = [swap?.id, replacedBy(c, item)?.id];
  const kept = now.filter((i) => !off.includes(i.id) && i.id !== item.id);
  if (kept.length >= attuneLimit(c)) return null;
  // The new item takes the place of the one it's swapped with, so the other slots don't move.
  const at = now.findIndex((i) => i.id === (swap?.id ?? off[1]));
  const list = at < 0 ? [...kept, item] : now.flatMap((i, n) => (n === at ? [item] : kept.includes(i) ? [i] : []));
  return { invested: ids(list), ...(item.kind === 'armor' ? { armorWorn: item.id } : swap?.kind === 'armor' ? { armorWorn: null } : {}) };
}
/** Takes an item out of its slot. It stays in the pack. */
export const unattune = (c: Choices, item: ItemDef): Partial<Choices> =>
  ({ invested: ids(attuned(c)).filter((id) => id !== item.id), ...(item.kind === 'armor' && { armorWorn: null }) });
