// Turns the items that library-data.ts describes (wands, staves, snares, augmentations...) into gear a character
// can buy and carry: one ItemDef for each version (Lesser, Greater...).
import { libraryItems } from './library-data';
import type { LibraryItem } from './library';
import type { ItemDef } from './types';

/** The numbers of magic armor, shields and weapons, which their pages only give in the text ("a +1 resilient breastplate"). */
interface Special { base: string; /** Bonus to attack rolls or AC. */ potency?: number; /** Weapon damage dice (striking runes). */ dice?: number; /** Bonus to saves (resilient runes). */ resilient?: number; /** Damage its property runes add. */ extra?: string[]; change?: Partial<ItemDef> }
/** A firearm that isn't based on another weapon: its own numbers, from its text. */
const gun = (potency: number, dice: number, damage: string, range: number, reload: string, category: string, traits: string[], hands: string, extra?: string[]): Special => ({ base: 'Flintlock Musket', potency, dice, extra,
  change: { damage: `${dice}d${damage}`, range, reload, category, hands, base: undefined, traits, ammunition: undefined } });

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
  // Guns
  'Breath Blaster': { base: 'Blunderbuss', potency: 1, dice: 2 },
  'Growth Gun': { base: 'Hand Cannon', potency: 1, dice: 2 },
  'Petrification Cannon': { base: 'Double-Barreled Musket', potency: 2, dice: 3 },
  'Screech Shooter': { base: 'Harmona Gun', potency: 1, dice: 2, change: { damage: '2d10 sonic' } },
  'Drake Rifle': gun(1, 1, "10 drake's type", 150, '1', 'Martial', ['Magical'], '2'),
  'Spider Gun': gun(1, 2, '10 poison', 30, '1', 'Martial', ['Magical'], '2'),
  'Spike Launcher': gun(1, 2, '8 P', 120, '2', 'Martial', ['Backstabber', 'Fatal Aim d12', 'Kickback', 'Magical'], '1'),
  'Tentacle Cannon': gun(1, 2, '8 P', 30, '2', 'Martial', ['Capacity 5', 'Concussive', 'Fatal d12', 'Magical'], '2'),
  'Rowan Rifle': gun(2, 3, '8 fire', 300, '0', 'Advanced', ['Backstabber', 'Concussive', 'Fatal d12', 'Magical'], '2'),
  "Kaldemash's Lament": gun(3, 4, '6 force', 90, '0', 'Advanced', ['Concealable', 'Concussive', 'Fatal d10', 'Magical'], '1'),
  // GM Core
  'Bloodletting Kukri': { base: 'Kukri', potency: 1, dice: 2 },
  'Caterwaul Sling': { base: 'Sling', potency: 1, dice: 2 },
  "Chaplain's Cudgel": { base: 'Mace', potency: 1, dice: 2 },
  "Fighter's Fork": { base: 'Trident', potency: 1 },
  'Gloom Blade': { base: 'Shortsword', potency: 1 }, // in bright light
  "Hunter's Anthem": { base: 'Longbow', potency: 2, dice: 2 },
  Icicle: { base: 'Longspear', potency: 2, dice: 3, extra: ['1d6 cold'] },
  'Retribution Axe': { base: 'Greataxe', potency: 1 },
  'Searing Blade': { base: 'Longsword', potency: 2, dice: 3, extra: ['1d6 fire'] },
  'Searing Blade (Greater)': { base: 'Longsword', potency: 3, dice: 3, extra: ['1d6 fire'] },
  'Serpent Dagger': { base: 'Dagger', potency: 1, dice: 2 },
  'Singing Sword': { base: 'Longsword', potency: 1, dice: 2 },
  'Sky Hammer': { base: 'Warhammer', potency: 3, dice: 4, extra: ['1d6 fire', '1d6 electricity'] },
  'Storm Flash': { base: 'Rapier', potency: 2, dice: 3, extra: ['1d6 electricity'] },
  'Storm Flash (Greater)': { base: 'Rapier', potency: 3, dice: 3, extra: ['1d6 electricity'] },
  'Twining Staff': { base: 'Staff', potency: 1, dice: 2 },
  'Electric Eelskin': { base: 'Leather Armor', potency: 1, resilient: 1 },
  'Elven Chain (Standard-Grade)': { base: 'Chain Shirt', change: { checkPenalty: 0 } },
  'Elven Chain (High-Grade)': { base: 'Chain Shirt', change: { checkPenalty: 0 } },
  'Impenetrable Scale': { base: 'Scale Mail', potency: 2, resilient: 2 },
  'Life-Saver Mail': { base: 'Splint Mail', potency: 2, resilient: 1 },
  'Life-Saver Mail (Greater)': { base: 'Splint Mail', potency: 3, resilient: 2 },
  "Lion's Armor": { base: 'Half Plate', potency: 2, resilient: 1 },
  "Lion's Armor (Greater)": { base: 'Half Plate', potency: 3, resilient: 2 },
  'Medusa Armor': { base: 'Scale Mail', potency: 2 },
  'Moonlit Chain': { base: 'Chain Shirt', potency: 1 },
  Tideplate: { base: 'Full Plate', potency: 1, resilient: 1 },
};

/** Shields of GM Core and later books say their Hardness and Hit Points in words, for each version or for all of them. */
function shieldStats(i: LibraryItem, version?: { name: string; text?: string }): Special | undefined {
  if (i.source === 'sf-player-core' || i.source.startsWith('player-core') || i.section !== 'Shields') return undefined;
  const stats = [version?.text, i.text].map((t) => t?.match(/Hardness (\d+), HP (\d+)/)).find(Boolean);
  const name = version?.name ?? i.name;
  // "Buckler, Tower Shield": it changes from one into the other.
  const base = i.text.match(/\*\*Base Shield\*\* ([^,\n]+)/)?.[1] ?? (/Tower Shield/.test(name) ? 'Tower Shield' : /Buckler/.test(name) ? 'Buckler' : /^Duskwood/.test(name) ? 'Wooden Shield' : 'Steel Shield');
  // The martyr's shield is "a lesser sturdy shield".
  return { base, change: stats ? { hardness: Number(stats[1]), hp: Number(stats[2]) } : name === "Martyr's Shield" ? { hardness: 10, hp: 80 } : undefined };
}

/** Damage dice of runes named in words, for magic weapons that come with them ("+1 striking shock light mace"). */
const RUNE_WORDS: Record<string, string> = { corrosive: '1d6 acid', flaming: '1d6 fire', frost: '1d6 cold', shock: '1d6 electricity', thundering: '1d6 sonic', wounding: '1d6 persistent bleed' };

/** Later books name what a magic weapon or armor is made from, and say its runes in the first sentence about it, for each version or for all of them.
 *  Armor without runes is its base armor with something extra. */
function runesInWords(i: LibraryItem, version?: { name: string; text?: string }): Special | undefined {
  const base = i.text.match(/\*\*Base (?:Weapon|Armor)\*\* (.+)/)?.[1];
  if (!base) return undefined;
  const words = [version?.text, i.text].map((t) => t?.match(/\+([1-4]) (?!status|circumstance|item|weapon)([^.,(]+)/)).find(Boolean);
  if (!words) return i.text.includes('**Base Armor**') ? { base } : undefined;
  const grade = (rune: string) => { const m = words[2].match(new RegExp(`(?:(major|greater) )?${rune}\\b`)); return !m ? 0 : m[1] === 'major' ? 3 : m[1] === 'greater' ? 2 : 1; };
  const extra = words[2].split(' ').map((w) => RUNE_WORDS[w]).filter(Boolean);
  return { base, potency: Number(words[1]), dice: 1 + grade('striking'), resilient: grade('resilient') || undefined, ...(extra.length && { extra }) };
}

function withStats(item: ItemDef, book: ItemDef[], found?: Special): ItemDef {
  const s = found ?? (item.source?.startsWith('sf-') ? undefined : SPECIAL[item.name]);
  // A combination weapon counts as its melee form.
  const plain = s && [s.base, `${s.base} (Melee)`].map((name) => book.find((i) => i.name === name && !i.source?.startsWith('sf-'))).find(Boolean);
  if (!s || !plain) return item;
  return {
    ...plain, ...item, kind: plain.kind, base: plain.name, traits: [...new Set([...plain.traits, ...item.traits])],
    ...(plain.kind === 'armor' && { ac: (plain.ac ?? 0) + (s.potency ?? 0), potency: s.potency, resilient: s.resilient }),
    ...(plain.kind === 'weapon' && { potency: s.potency, damage: plain.damage?.replace(/^\d+/, String(s.dice ?? 1)),
      ...(s.extra && { extraDamage: s.extra.map((value) => ({ label: `${item.name}'s runes`, value })) }) }),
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
  }, book, shieldStats(i, v) ?? (SPECIAL[v?.name ?? i.name] ? undefined : runesInWords(i, v)))));
}
