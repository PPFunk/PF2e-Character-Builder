// Turns the items that library-data.ts describes (wands, staves, snares, augmentations...) into gear a character
// can buy and carry: one ItemDef for each version (Lesser, Greater...).
import { libraryItems } from './library-data';
import type { LibraryItem } from './library';
import type { ItemDef } from './types';

/** The numbers of magic armor, shields and weapons, which their pages only give in the text ("a +1 resilient breastplate"). */
interface Special { base: string; /** Bonus to attack rolls or AC. */ potency?: number; /** Weapon damage dice (striking runes). */ dice?: number; /** Bonus to saves (resilient runes). */ resilient?: number; change?: Partial<ItemDef> }
const SPECIAL: Record<string, Special> = {
  Dragonplate: { base: 'Full Plate', potency: 2, resilient: 2 },
  'Ghoul Hide': { base: 'Hide Armor', potency: 1 },
  'Holy Chain': { base: 'Chain Mail', potency: 2, resilient: 1, change: { speedPenalty: 0, checkPenalty: 0 } },
  "Mariner's Splint": { base: 'Splint Mail', potency: 1 },
  'Onslaught Hide': { base: 'Hide Armor', potency: 1, resilient: 1, change: { checkPenalty: -1 } },
  'Unholy Plate': { base: 'Full Plate', potency: 2, resilient: 1 },
  "Warleader's Bulwark": { base: 'Breastplate', potency: 1, resilient: 1 },
  "Warleader's Bulwark (Greater)": { base: 'Breastplate', potency: 2, resilient: 2 },
  'Exploding Shield': { base: 'Wooden Shield' },
  'Glamorous Buckler': { base: 'Buckler' },
  "Medusa's Scream": { base: 'Steel Shield', change: { hardness: 13, hp: 52 } },
  "Medusa's Scream (Greater)": { base: 'Steel Shield', change: { hardness: 15, hp: 60 } },
  'Chalice of Justice': { base: 'Longsword', potency: 2, dice: 3 },
  'Four-Ways Dogslicer': { base: 'Dogslicer', potency: 2, dice: 2 },
  "Infiltrator's Accessory": { base: 'Sword Cane', potency: 1, dice: 2 },
  'Spellguard Blade': { base: 'Main-gauche', potency: 1, dice: 2 },
  'Spiritsight Crossbow': { base: 'Crossbow', potency: 1, dice: 2 },
};

function withStats(item: ItemDef, book: ItemDef[]): ItemDef {
  const s = item.source === 'player-core-2' ? SPECIAL[item.name] : undefined;
  const plain = s && book.find((i) => i.name === s.base && !i.source?.startsWith('sf-'));
  if (!s || !plain) return item;
  return {
    ...plain, ...item, kind: plain.kind, base: plain.name, traits: [...new Set([...plain.traits, ...item.traits])],
    ...(plain.kind === 'armor' && { ac: (plain.ac ?? 0) + (s.potency ?? 0), resilient: s.resilient }),
    ...(plain.kind === 'weapon' && { potency: s.potency, damage: plain.damage?.replace(/^\d+/, String(s.dice ?? 1)) }),
    ...s.change,
  };
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
/** The id of an item in library-data.ts, or of one of its versions, as gear. */
export const gearId = (i: Pick<LibraryItem, 'id'>, version?: { name: string }) => (version ? `${i.id}-${slug(version.name)}` : i.id);

/** Every library item as gear. Services (a night at an inn) are paid for, not carried, so they are left out. */
export function libraryGear(book: ItemDef[]): ItemDef[] {
  return libraryItems.filter((i) => i.section !== 'Services').flatMap((i) => (i.versions ?? [undefined]).map((v) => withStats({
    id: gearId(i, v), name: v?.name ?? i.name, kind: 'gear', price: v?.price ?? i.price, bulk: v?.bulk ?? i.bulk, level: v?.level ?? i.level,
    rarity: i.rarity, traits: i.traits, url: i.url, source: i.source, text: i.text, summary: (v?.text || i.text).replace(/\*\*/g, '').replace(/\[\[[^\]]*\]\] ?/g, '').replace(/\n/g, ' '),
    ...(v?.text && { version: v.text }), ...(v?.priceNote && { priceNote: v.priceNote }),
  }, book)));
}
