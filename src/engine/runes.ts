// Runes (GM Core): etched onto a character's weapons, armor and shields, where they change the numbers.
// A rune is bought like any other item. Choices.etched says which item each copy of it is on.
import { getItem } from '../rules/equipment';
import { INNOVATION_ARMOR } from '../rules/pf2e-classbooks';
import { BODY_ARMOR } from '../rules/pf2e-hotw';
import type { ItemDef } from '../rules/types';
import type { Choices } from './character';
import { attackPotency, defensePotency, hasRule } from './optional';

/** Extra damage dice on every hit, by property rune. (Greater versions change resistances and critical hits, not these dice.) */
const RUNE_DAMAGE: Record<string, string> = {
  Astral: '1d6 spirit', Brilliant: '1d4 fire', Corrosive: '1d6 acid', Decaying: '1d4 void', Flaming: '1d6 fire', Frost: '1d6 cold',
  Holy: '1d4 spirit', Unholy: '1d4 spirit', Shock: '1d6 electricity', Thundering: '1d6 sonic', Wounding: '1d6 persistent bleed',
};
/** Reinforcing runes: Hardness and Hit Points added, each up to a maximum. */
const REINFORCING: Record<string, [hardness: number, hp: number, maxHardness: number, maxHp: number]> = {
  Minor: [3, 44, 8, 64], Lesser: [3, 52, 10, 80], Moderate: [3, 64, 13, 104], Greater: [5, 80, 15, 120], Major: [5, 84, 17, 136], Supreme: [7, 108, 20, 160],
};
const DAMAGE_LETTER: Record<string, string> = { piercing: 'P', slashing: 'S', bludgeoning: 'B' };
const RUNE_BOOKS = ['gm-core', 'howl-of-the-wild', 'treasure-vault'];
/** GM Core items etched or built into a weapon or suit of armor you already have, besides the runes themselves. */
const PART_OF = /^(?:Magic|Adamantine|Cold Iron|Dawnsilver|Duskwood|Orichalcum|Silver) (Weapon|Armor) \(/;
export const isHandwraps = (i: ItemDef) => i.name.startsWith('Handwraps of Mighty Blows');

/** Which items something can be etched onto. Undefined for anything that isn't etched. */
export function etchesOnto(rune: ItemDef): ((host: ItemDef) => boolean) | undefined {
  if (rune.kind !== 'gear' || !RUNE_BOOKS.includes(rune.source ?? '')) return undefined;
  const usage = rune.text.match(/\*\*Usage\*\* etched (?:on|in)to (.+)/)?.[1] ?? rune.name.match(PART_OF)?.[1].toLowerCase();
  if (!usage) return undefined;
  if (usage.includes('shield')) return (i) => i.kind === 'shield';
  if (usage.includes('armor')) {
    const kinds = ['Light', 'Medium', 'Heavy'].filter((k) => usage.includes(k.toLowerCase()));
    return (i) => i.kind === 'armor' && (!kinds.length || kinds.includes(i.category ?? ''));
  }
  const types = Object.keys(DAMAGE_LETTER).filter((t) => usage.includes(t)).map((t) => DAMAGE_LETTER[t]);
  return (i) => {
    // Handwraps carry runes for every unarmed attack: the player knows which of them a rune suits.
    if (isHandwraps(i)) return rune.name.match(PART_OF) === null && !usage.includes('thrown');
    if (i.kind !== 'weapon' || (usage.includes('melee') && i.ranged)) return false;
    if (usage.includes('monk trait') && !i.traits.includes('Monk')) return false;
    if (usage.includes('thrown')) return i.traits.some((t) => t.startsWith('Thrown'));
    const deals = [i.damage?.split(' ')[1], ...i.traits.filter((t) => t.startsWith('Versatile ')).map((t) => t.split(' ')[1])];
    return !types.length || types.some((t) => deals.includes(t));
  };
}

/** Armor that is part of the character's body (a hardshell surki's carapace, an automaton's reinforced chassis). */
export const bodyArmor = (c: Choices): ItemDef | undefined => {
  const L = c.level, grown = (ac: number, i: ItemDef): ItemDef => ({ ...i, ac });
  if (c.heritageId === 'sf-plated-vesk') return grown(L >= 5 ? 4 : 3, BODY_ARMOR['sf-plated-vesk']);
  if (Object.entries(c.feats).some(([slot, id]) => id && /reinforced-chassis/.test(id) && parseInt(slot) <= L)) return grown(L >= 10 ? 5 : L >= 5 ? 4 : 3, BODY_ARMOR['reinforced-chassis']);
  return BODY_ARMOR[c.heritageId ?? ''] ?? innovationArmor(c);
};
/** An armor inventor's innovation. They always wear it, and everyone else is untrained in it. */
export const innovationArmor = (c: Choices): ItemDef | undefined =>
  (c.classId === 'inventor' && c.subclass?.innovation === 'innovation-armor' ? INNOVATION_ARMOR[c.picks?.['sub:innovation-armor/suit'] ?? ''] : undefined);
const have = (c: Choices, id: string) => (bodyArmor(c)?.id === id ? 1 : c.inventory?.[id] ?? 0);
/** The items each copy of a rune is on, one entry per copy ('' = not etched yet). Items that were sold don't count. */
export function etchedOn(c: Choices, rune: ItemDef): string[] {
  const on = c.etched?.[rune.id] ?? [];
  return Array.from({ length: have(c, rune.id) }, (_, i) => (on[i] && have(c, on[i]) > 0 ? on[i] : ''));
}
/** Puts one copy of a rune on an item, or takes it off (''). */
export const etch = (c: Choices, rune: ItemDef, copy: number, host: string): Partial<Choices> =>
  ({ etched: { ...c.etched, [rune.id]: etchedOn(c, rune).map((h, i) => (i === copy ? host : h)) } });

/** Everything etched onto an item, by name. */
export const runesOn = (c: Choices, hostId: string): ItemDef[] =>
  Object.keys(c.etched ?? {}).map(getItem).filter((r): r is ItemDef => Boolean(r && etchedOn(c, r).includes(hostId)));

const RANKS = ['', 'Greater', 'Major'];
/** +1 to +3, striking and resilient steps (1 to 3) of a fundamental rune, or of a "Magic Weapon (+1 Striking)". */
function fundamentals(rune: ItemDef) {
  const words = rune.name.toLowerCase();
  const step = (kind: string) => (!words.includes(kind) ? 0 : words.includes('major') ? RANKS.indexOf('Major') + 1 : words.includes('greater') ? RANKS.indexOf('Greater') + 1 : 1);
  return { potency: Number(/^(?:Weapon Potency|Armor Potency|Magic Weapon|Magic Armor|Handwraps)/.test(rune.name) ? rune.name.match(/\+(\d)/)?.[1] ?? 0 : 0), striking: step('striking'), resilient: step('resilient') };
}
/** What handwraps come with: their name says it, like "+1 striking". */
const handwrapStart = (i: ItemDef) => { const f = fundamentals(i); return { potency: f.potency, dice: 1 + f.striking }; };

/** An item with its runes counted in: attack bonus, damage dice, AC, saves, Hardness and Hit Points. */
export function withRunes(c: Choices, item: ItemDef): ItemDef {
  const base = isHandwraps(item) ? { ...item, ...handwrapStart(item) } : item;
  const runes = runesOn(c, item.id);
  if (!runes.length) return base;
  const best = runes.map(fundamentals).reduce((a, b) => ({ potency: Math.max(a.potency, b.potency), striking: Math.max(a.striking, b.striking), resilient: Math.max(a.resilient, b.resilient) }));
  const out: ItemDef = { ...base, runes: runes.map((r) => r.name), ...(hasRule(c, 'auto-bonus') && { runeRoom: (item.kind === 'armor' ? defensePotency : attackPotency)(c.level) }) };
  if (item.kind === 'armor') {
    const had = item.potency ?? 0, potency = Math.max(had, best.potency);
    // Fortification thickens the armor: 1 more Bulk, and 1 more Strength to ignore its penalties.
    const thick = runes.some((r) => r.name.startsWith('Fortification')) ? 1 : 0;
    return { ...out, potency, ac: (item.ac ?? 0) + potency - had, resilient: Math.max(item.resilient ?? 0, best.resilient) || undefined,
      bulk: (item.bulk < 1 ? 0 : item.bulk) * thick + (thick || item.bulk), ...(item.strength !== undefined && { strength: item.strength + thick }) };
  }
  if (item.kind === 'shield') {
    const r = runes.map((x) => REINFORCING[x.name.match(/^Reinforcing Rune \((\w+)\)/)?.[1] ?? '']).filter(Boolean).sort((a, b) => b[1] - a[1])[0];
    if (!r) return out;
    const up = (now: number, add: number, max: number) => Math.max(now, Math.min(now + add, max));
    return { ...out, hardness: up(item.hardness ?? 0, r[0], r[2]), hp: up(item.hp ?? 0, r[1], r[3]) };
  }
  const dice = Math.max(base.dice ?? Number(base.damage?.match(/^\d+/)?.[0] ?? 1), 1 + best.striking);
  const extra = [...(base.extraDamage ?? []), ...runes.flatMap((r) => { const d = RUNE_DAMAGE[r.name.replace(/ \(.*/, '')]; return d ? [{ label: `${r.name} rune`, value: d }] : []; })];
  return { ...out, potency: Math.max(base.potency ?? 0, best.potency) || undefined, dice, damage: base.damage?.replace(/^\d+/, String(dice)), ...(extra.length && { extraDamage: extra }) };
}

/** An item the character has, with its runes counted in. Undefined if it isn't in the inventory. */
export function gearItem(c: Choices, id: string | null | undefined): ItemDef | undefined {
  const own = bodyArmor(c), item = id && own?.id === id ? own : id && have(c, id) > 0 ? getItem(id) : undefined;
  return item && withRunes(c, item);
}
/** The armor a character wears, with its runes. Body armor can't be taken off, and no other armor fits over it. */
export const armorWorn = (c: Choices): ItemDef | undefined => gearItem(c, bodyArmor(c)?.id ?? c.armorWorn);
/** The best handwraps of mighty blows the character is attuned to: their runes count for every unarmed attack. */
export const handwraps = (c: Choices): ItemDef | undefined =>
  Object.keys(c.inventory ?? {}).map((id) => gearItem(c, id)).filter((i): i is ItemDef => Boolean(i && isHandwraps(i) && (!c.invested || c.invested.includes(i.id))))
    .sort((a, b) => (b.potency ?? 0) - (a.potency ?? 0) || (b.dice ?? 1) - (a.dice ?? 1))[0];

const FUNDAMENTAL = /^(?:Weapon Potency|Armor Potency|Striking|Resilient|Reinforcing Rune)/;
/** A weapon or suit of armor holds as many property runes as its potency bonus. Says so when there are too many. */
export function runeProblem(item: ItemDef): string {
  const props = (item.runes ?? []).filter((n) => !FUNDAMENTAL.test(n) && !PART_OF.test(n));
  const room = item.runeRoom ?? item.potency ?? 0;
  if (props.length <= room || item.kind === 'shield') return '';
  if (item.runeRoom !== undefined) return room ? `At your level it has room for ${room} property rune${room > 1 ? 's' : ''}, but ${props.length} are etched.` : 'Your level is too low for property runes.';
  return room ? `Its +${room} potency rune has room for ${room} property rune${room > 1 ? 's' : ''}, but ${props.length} are etched.` : 'Property runes need a potency rune on the same item.';
}
