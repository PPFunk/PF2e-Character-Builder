// What a weapon, armor or shield can hold (GM Core): fundamental runes, as many property runes as its potency bonus, and one talisman or spellheart.
import { getItem } from '../rules/equipment';
import type { ItemDef } from '../rules/types';
import type { Choices } from './character';
import { gainItem, loseItem, owned, setQty } from './equipment';
import { attackPotency, defensePotency, hasRule, savePotency, strikeDice } from './optional';
import { bodyArmor, etch, etchedOn, etchesOnto, gearItem, isHandwraps, runesOn, runeProblem } from './runes';

export type SlotKind = 'potency' | 'striking' | 'resilient' | 'reinforcing' | 'property' | 'material' | 'talisman';
export interface UpgradeSlot { kind: SlotKind; label: string;
  /** What is in it: a rune or talisman the character has. */ item?: ItemDef;
  /** Filled by the item itself, or by a ready-made set of runes: can't be taken out here. */ builtIn?: string;
  /** Why nothing can go in it yet. */ locked?: string;
  /** Automatic bonuses: the character's level gives this one, so no rune goes in. */ byLevel?: boolean }

const isWeapon = (i: ItemDef) => i.kind === 'weapon' || isHandwraps(i);
/** Things that can hold runes and talismans: Pathfinder weapons, armor, shields and handwraps. Starfinder gear has upgrades instead. */
export const takesUpgrades = (i: ItemDef) => !i.source?.startsWith('sf-') && (isWeapon(i) || i.kind === 'armor' || i.kind === 'shield');
/** Specific magic weapons and armor (a Holy Chain) can't gain property runes, only better fundamental ones. */
const isSpecific = (i: ItemDef) => i.kind !== 'gear' && Boolean(i.base || i.potency || i.traits.includes('Magical'));

/** Which slot a rune goes in. A "Magic Weapon (+1 Striking)" is a ready-made set: it goes in the potency slot and fills the next one too. */
export function runeKind(r: ItemDef): SlotKind {
  if (/^(?:Weapon Potency|Armor Potency|Magic Weapon|Magic Armor)/.test(r.name)) return 'potency';
  if (r.name.startsWith('Striking')) return 'striking';
  if (r.name.startsWith('Resilient')) return 'resilient';
  if (r.name.startsWith('Reinforcing Rune')) return 'reinforcing';
  return / (Weapon|Armor) \(\w+-Grade\)$/.test(r.name) ? 'material' : 'property';
}
/** "Flaming (Greater)" and "Flaming" are the same rune: only the better one would count. */
const family = (name: string) => name.replace(/ \(.*/, '');
const RANK = ['', 'Striking', 'Greater striking', 'Major striking'], SAVE_RANK = ['', 'Resilient', 'Greater resilient', 'Major resilient'];

/** Every slot of an item, with what is in it. */
export function upgradeSlots(c: Choices, hostId: string): UpgradeSlot[] {
  const now = hostItem(c, hostId), plain = getItem(hostId) ?? now;
  if (!now || !plain || !takesUpgrades(now)) return [];
  const runes = runesOn(c, hostId);
  const of = (kind: SlotKind) => runes.filter((r) => runeKind(r) === kind);
  const talisman: UpgradeSlot = { kind: 'talisman', label: 'Talisman', item: affixedTo(c, hostId) };
  if (now.kind === 'shield') return [{ kind: 'reinforcing', label: 'Reinforcing', item: of('reinforcing')[0] }, talisman];
  const weapon = isWeapon(now);
  const [set, ...spare] = of('potency');
  // What the item has without its runes: a magic weapon's own bonus, or the runes handwraps come with.
  const own = { potency: isHandwraps(plain) ? Number(plain.name.match(/\+(\d)/)?.[1] ?? 0) : plain.potency ?? 0,
    second: weapon ? (isHandwraps(plain) ? strikingIn(plain.name) : plain.potency || plain.base ? Number(plain.damage?.match(/^\d+/)?.[0] ?? 1) - 1 : 0) : plain.resilient ?? 0 };
  const inSet = set && /^Magic /.test(set.name) ? strikingIn(set.name) : 0;
  const second = weapon ? 'striking' as const : 'resilient' as const;
  const auto = hasRule(c, 'auto-bonus');
  const potency = Math.max(now.potency ?? 0, own.potency), room = auto ? (weapon ? attackPotency : defensePotency)(c.level) : potency;
  const secondRune = of(second)[0], given = Math.max(own.second, inSet);
  const props = of('property');
  const specific = isSpecific(plain);
  const count = specific ? props.length : Math.max(3, props.length);
  const steps = weapon ? attackPotency : defensePotency;
  // Automatic bonuses: level gives these two. A rune from before the rule was on can only be taken off.
  const fromLevel = (kind: SlotKind, label: string, item: ItemDef | undefined, at: (level: number) => number, name: (n: number) => string): UpgradeSlot => ({ kind, label, item, byLevel: true,
    builtIn: !item && at(c.level) ? name(at(c.level)) : undefined, locked: !item && !at(c.level) ? `Starts at level ${firstLevel(at, 1)}` : undefined });
  return [
    ...(auto ? [fromLevel('potency', 'Potency', set, steps, (n) => `+${n}`),
      weapon ? fromLevel('striking', 'Striking', secondRune, (L) => strikeDice(L) - 1, (n) => RANK[n]) : fromLevel('resilient', 'Resilient', secondRune, savePotency, (n) => SAVE_RANK[n])]
      : [{ kind: 'potency' as const, label: 'Potency', item: set, builtIn: !set && own.potency ? `+${own.potency}` : undefined },
        { kind: second, label: weapon ? 'Striking' : 'Resilient', item: secondRune, builtIn: !secondRune && given ? (weapon ? RANK : SAVE_RANK)[given] : undefined }]),
    ...Array.from({ length: count }, (_, i): UpgradeSlot => ({ kind: 'property', label: 'Property', item: props[i],
      locked: !props[i] && i >= room ? (auto ? `Opens at level ${firstLevel(steps, i + 1)}` : `Needs +${i + 1} potency`) : undefined })),
    ...of('material').map((item): UpgradeSlot => ({ kind: 'material', label: 'Material', item })),
    ...spare.map((item): UpgradeSlot => ({ kind: 'potency', label: 'Extra potency', item })),
    talisman,
  ];
}
/** The level at which an automatic bonus reaches a step. */
const firstLevel = (at: (level: number) => number, step: number) => Array.from({ length: 21 }, (_, L) => L).find((L) => at(L) >= step);
const strikingIn = (name: string) => (!/striking|resilient/i.test(name) ? 0 : /major/i.test(name) ? 3 : /greater/i.test(name) ? 2 : 1);

/** An item in the inventory, or armor that is part of the body, with its runes. */
export const hostItem = (c: Choices, id: string): ItemDef | undefined => gearItem(c, id);
export const upgradeNote = (c: Choices, host: ItemDef): string => {
  if (host.kind === 'shield') return 'Shields hold a reinforcing rune but no property runes.';
  if (isSpecific(getItem(host.id) ?? host)) return hasRule(c, 'auto-bonus') ? "This is a special magic item: it can't hold property runes. Your level gives its bonuses." : "This is a special magic item. Its potency and striking or resilient runes can be improved, but it can't hold property runes.";
  if (hasRule(c, 'auto-bonus')) return `Automatic bonus progression is on: your level gives the potency and ${host.kind === 'armor' ? 'resilient' : 'striking'} bonuses and opens the property slots. ${runeProblem(host)}`.trim();
  return `A potency rune opens the property slots: +1 opens one, +2 two and +3 three. ${runeProblem(host)}`.trim();
};

// ---------- Talismans and spellhearts ----------

/** Which items a talisman or spellheart can be affixed to. Undefined for anything else. */
export function affixesOnto(t: ItemDef): ((host: ItemDef) => boolean) | undefined {
  if (!t.traits.includes('Talisman') && !t.traits.includes('Spellheart')) return undefined;
  const usage = `${t.version ?? ''}\n${t.text}`.match(/\*\*Usage\*\* affixed to ([^\n]+)/)?.[1];
  if (!usage || /staff|innovation/.test(usage)) return undefined;
  const says = (w: string) => usage.includes(w);
  return (i) => {
    if (i.kind === 'shield') return says('shield');
    if (i.kind === 'armor') {
      if (says("explorer's clothing")) return i.category === 'Unarmored';
      const kinds = ['Light', 'Medium', 'Heavy'].filter((k) => says(k.toLowerCase()));
      return says('armor') && (!kinds.length || kinds.includes(i.category ?? ''));
    }
    if (!isWeapon(i) || !(says('weapon') || says('firearm'))) return false;
    if (says('firearm') && !(i.group === 'Firearm' || (says('crossbow') && i.group === 'Crossbow'))) return false;
    if (says('two-handed') && i.hands !== '2') return false;
    if (says('kickback') && !i.traits.includes('Kickback')) return false;
    if (says('reload of 1') && i.reload !== '1') return false;
    if (says('thrown')) return i.traits.some((x) => x.startsWith('Thrown'));
    return says('melee') ? !i.ranged : says('ranged') ? Boolean(i.ranged) : true;
  };
}
/** The talismans in use, by the item each is on. Ones that were sold or used up don't count. */
export function affixedAll(c: Choices): Record<string, string> {
  const left: Record<string, number> = {};
  return Object.fromEntries(Object.entries(c.affixed ?? {}).filter(([host, t]) => {
    left[t] ??= c.inventory?.[t] ?? 0;
    return (bodyArmor(c)?.id === host || (c.inventory?.[host] ?? 0) > 0) && left[t]-- > 0;
  }));
}
export const affixedTo = (c: Choices, hostId: string): ItemDef | undefined => getItem(affixedAll(c)[hostId]);

// ---------- Filling and emptying slots ----------

/** How many copies of a rune or talisman aren't on anything. */
export const looseQty = (c: Choices, item: ItemDef): number =>
  (etchesOnto(item) ? etchedOn(c, item).filter((h) => !h).length : (c.inventory?.[item.id] ?? 0) - Object.values(affixedAll(c)).filter((id) => id === item.id).length);

/** Can this go in that slot of the item? */
export function fitsSlot(c: Choices, host: ItemDef, slot: UpgradeSlot, item: ItemDef): boolean {
  if (slot.locked || slot.byLevel || item.id === slot.item?.id) return false;
  if (slot.kind === 'talisman') return Boolean(affixesOnto(item)?.(host));
  if (!etchesOnto(item)?.(host) || runeKind(item) !== slot.kind) return false;
  return slot.kind !== 'property' || !runesOn(c, host.id).some((r) => r.id !== slot.item?.id && family(r.name) === family(item.name));
}

/** With automatic bonuses, potency, striking and resilient runes do nothing. */
export const notNeeded = (c: Choices, item: ItemDef): boolean => hasRule(c, 'auto-bonus') && Boolean(etchesOnto(item)) && ['potency', 'striking', 'resilient'].includes(runeKind(item));

/** Takes what is in a slot out. It goes back to the pack. */
export function emptySlot(c: Choices, hostId: string, slot: UpgradeSlot): Partial<Choices> {
  if (slot.kind === 'talisman') { const affixed = affixedAll(c); delete affixed[hostId]; return { affixed }; }
  const copy = slot.item ? etchedOn(c, slot.item).indexOf(hostId) : -1;
  return copy < 0 ? {} : etch(c, slot.item!, copy, '');
}
/** Puts something in a slot, taking out what was there. `how` is for a copy the character doesn't have yet. */
export function fillSlot(c: Choices, hostId: string, slot: UpgradeSlot, item: ItemDef, how?: 'buy' | 'found'): Partial<Choices> {
  let next: Choices = { ...c, ...emptySlot(c, hostId, slot) };
  if (how) next = { ...next, ...(how === 'buy' ? setQty(next, item, (next.inventory[item.id] ?? 0) + 1) : gainItem(next, item)) };
  if (looseQty(next, item) < 1) return {};
  next = slot.kind === 'talisman' ? { ...next, affixed: { ...affixedAll(next), [hostId]: item.id } } : { ...next, ...etch(next, item, etchedOn(next, item).indexOf(''), hostId) };
  return changed(c, next);
}
/** Activates a talisman: it burns out. */
export const useTalisman = (c: Choices, hostId: string, item: ItemDef): Partial<Choices> => {
  const next = { ...c, ...emptySlot(c, hostId, { kind: 'talisman', label: '' }) };
  return changed(c, { ...next, ...loseItem(next, item) });
};
const changed = (c: Choices, next: Choices): Partial<Choices> => Object.fromEntries(Object.entries(next).filter(([k, v]) => c[k as keyof Choices] !== v));

/** Runes and talismans in the pack that fit a slot. */
export const looseFor = (c: Choices, host: ItemDef, slot: UpgradeSlot): ItemDef[] =>
  owned(c).map((x) => x.item).filter((i) => fitsSlot(c, host, slot, i) && looseQty(c, i) > 0);
/** Items with an open slot for a loose rune or talisman. */
export const openHosts = (c: Choices, item: ItemDef): { host: ItemDef; slot: UpgradeSlot }[] => {
  const own = bodyArmor(c);
  return [...(own ? [own] : []), ...owned(c).map((x) => x.item)].flatMap((host) => {
    const slot = upgradeSlots(c, host.id).find((x) => !x.item && fitsSlot(c, host, x, item));
    return slot ? [{ host, slot }] : [];
  });
};
