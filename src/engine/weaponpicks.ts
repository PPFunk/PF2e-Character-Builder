// Weapons chosen inside abilities and feats, or at level 0: what each drop-down offers, and what
// a chosen weapon does to weapon training. A choice is saved as the weapon's plain name ("Longsword"),
// and counts for its magic versions, Starfinder grades and both halves of a combination weapon.
import { items as ALL_ITEMS } from '../rules/all';
import { ancestries } from '../rules/pf2e';
import type { WeaponPick } from '../rules/picks';
import { bookOn } from '../rules/sources';
import type { ItemDef, Rank } from '../rules/types';
import type { Choices } from './character';
import { featSlots, getFeat, weaponCategories } from './character';
import { activePicks, pickValue } from './picks';

const GRADES = /^(Tactical|Advanced|Superior|Elite|Ultimate|Paragon) /;
type Named = { name?: string; base?: string };
/** The type of weapon something is: "Tactical Laser Pistol" → "Laser Pistol", "Cane Pistol (Melee)" → "Cane Pistol". */
export const weaponType = (w: Named): string => (w.base ?? w.name ?? '').replace(GRADES, '').replace(/ \((Melee|Ranged)\)$/, '');
/** Is this weapon of the chosen type? Older characters have names that were typed in, so capitals don't matter. */
export const isWeaponType = (w: Named, chosen: string | null | undefined): boolean =>
  Boolean(chosen?.trim()) && weaponType(w).toLowerCase() === weaponType({ name: chosen!.trim() }).toLowerCase();

/** One choice in a weapon drop-down. `group` is the heading it stands under. */
export interface WeaponOption { id: string; name: string; note?: string; group?: string; /** Not in the list: typed in on an older version, or from a book that is off now. */ stray?: boolean }

const TYPES: Record<string, string> = { B: 'bludgeoning', P: 'piercing', S: 'slashing', F: 'fire', E: 'electricity', C: 'cold', A: 'acid', So: 'sonic', M: 'mental', Modular: 'modular', modular: 'modular' };
const damageText = (d?: string) => { if (!d || !/^\d/.test(d)) return undefined; const [die, type] = d.split(' '); return [die, TYPES[type] ?? type].filter(Boolean).join(' '); };
const CATEGORIES = ['Simple', 'Martial', 'Advanced'];

/** The weapons that fit, sorted by category and name, with the character's current choice always among them. */
export function weaponOptions(c: Choices, fits: (w: ItemDef) => boolean, value?: string | null): WeaponOption[] {
  const byType = new Map<string, ItemDef>();
  for (const w of ALL_ITEMS) {
    if (w.kind !== 'weapon' || w.level !== 0 || ![w.source, ...(w.also ?? [])].some((b) => bookOn(c.sources, b)) || !fits(w)) continue;
    if (!byType.has(weaponType(w))) byType.set(weaponType(w), w);
  }
  const out = CATEGORIES.flatMap((category) => [...byType].filter(([, w]) => w.category === category).sort(([a], [b]) => a.localeCompare(b)).map(([name, w]): WeaponOption => ({
    // A typed-in "longsword" is the same choice as the list's Longsword.
    id: value && isWeaponType(w, value) ? value : name, name, group: `${category} weapons`,
    note: [damageText(w.damage), w.rarity === 'common' ? undefined : w.rarity].filter(Boolean).join(', ') || undefined })));
  return value?.trim() && !out.some((o) => o.id === value) ? [{ id: value, name: value, note: 'not in this list', stray: true }, ...out] : out;
}

/** Feats that train every martial weapon. */
const MARTIAL_FEATS = ['Fighter Dedication', 'Exemplar Dedication', 'Diverse Weapon Expert'];
/** Trained in all martial weapons, by class or feat? With a slot: before the feat in that slot counts. */
export function trainedInMartial(c: Choices, slotKey?: string): boolean {
  if (weaponCategories(c).includes('Martial')) return true;
  const slots = featSlots(c), end = slotKey ? slots.findIndex((s) => s.key === slotKey) : -1;
  return slots.some((s, i) => {
    const name = s.key === slotKey ? undefined : getFeat(c.feats[s.key])?.name;
    return Boolean(name && (MARTIAL_FEATS.includes(name) || (name === 'Weapon Proficiency' && (end < 0 || i < end))));
  });
}

/** Weapons "from another ancestry or culture": the uncommon ones, and in Starfinder those with an ancestry's trait. */
const ANCESTRY_TRAITS = new Set(ancestries.map((a) => a.name));
const cultural = (w: ItemDef) => w.rarity === 'uncommon' || (w.rarity === 'common' && w.traits.some((t) => ANCESTRY_TRAITS.has(t)));
/** Not weapons an inventor could build on. */
const oddWeapon = (w: ItemDef) => w.group === 'Bomb' || w.name === 'Shield Bash';

/** Options of a weapon choice inside an ability or feat. */
export function weaponPickOptions(c: Choices, owner: string, key: string, pk: WeaponPick): WeaponOption[] {
  let categories = pk.categories ?? CATEGORIES;
  // An inventor's Advanced Design builds on an advanced weapon instead.
  if (pk.advancedDesign && ['mod-1', 'mod-2', 'mod-3'].some((k) => pickValue(c, owner, k) === 'initial-advanced-design')) categories = ['Advanced'];
  if (pk.advancedIfMartial && trainedInMartial(c, owner)) categories = [...categories, 'Advanced'];
  if (pk.known && !trainedInMartial(c)) categories = categories.filter((x) => x === 'Simple');
  return weaponOptions(c, (w) => categories.includes(w.category ?? '') && (!pk.groups || pk.groups.includes(w.group ?? '')) && !pk.notGroups?.includes(w.group ?? '')
    && (!pk.common || w.rarity === 'common') && (!pk.cultural || cultural(w)) && (!pk.build || !oddWeapon(w)) && (!pk.melee || !w.ranged), pickValue(c, owner, key));
}

type Weapon = Named & { category?: string; group?: string; traits?: string[]; ranged?: boolean };
const down = (category?: string) => (category === 'Advanced' ? 'Martial' : category === 'Martial' ? 'Simple' : category);

/** Weapons a feat makes you familiar with: they count one category easier (martial as simple, advanced as martial). */
interface Familiarity { trait?: string; names?: string[]; groups?: string[]; /** Only these change. */ category?: 'Martial' | 'Advanced' }
export const FAMILIARITY: Record<string, Familiarity> = {
  'Dwarven Weapon Familiarity': { trait: 'Dwarf', names: ['Battle Axe', 'Pick', 'Warhammer'] },
  'Elven Weapon Familiarity': { trait: 'Elf', names: ['Longbow', 'Composite Longbow', 'Rapier', 'Shortbow', 'Composite Shortbow'] },
  'Gnome Weapon Familiarity': { trait: 'Gnome', names: ['Glaive', 'Kukri'] },
  'Goblin Weapon Familiarity': { trait: 'Goblin' },
  'Halfling Weapon Familiarity': { trait: 'Halfling', names: ['Sling', 'Shortsword'] },
  'Orc Weapon Familiarity': { trait: 'Orc', names: ['Falchion', 'Greataxe'] },
  'Catfolk Weapon Familiarity': { trait: 'Catfolk', names: ['Kama', 'Kukri', 'Scimitar', 'Sickle'] },
  'Duskwalker Weapon Familiarity': { names: ['Bo Staff', 'Longbow', 'Composite Longbow', 'Scythe', 'Staff'] },
  'Hobgoblin Weapon Familiarity': { trait: 'Hobgoblin', names: ['Composite Longbow', 'Composite Shortbow', 'Glaive', 'Longbow', 'Longsword', 'Shortbow'] },
  'Kholo Weapon Familiarity': { trait: 'Kholo', names: ['Flail', 'Khopesh', 'Mambele', 'War Flail'] },
  'Kobold Weapon Familiarity': { trait: 'Kobold', names: ['Greatpick', 'Light Pick', 'Pick'] },
  'Tengu Weapon Familiarity': { trait: 'Tengu', names: ['Katana', 'Khakkhara', 'Temple Sword', 'Wakizashi'] },
  'Tripkee Weapon Familiarity': { trait: 'Tripkee', names: ['Blowgun', 'Dart', 'Hatchet', 'Scythe', 'Shortbow'] },
  'Athamaru Weapon Familiarity': { trait: 'Athamaru', names: ['Crossbow', 'Heavy Crossbow', 'Longspear', 'Spear', 'Trident'], category: 'Martial' },
  'Centaur Weapon Familiarity': { names: ['Lance', 'Longbow', 'Longspear', 'Shortbow', 'Spear'], category: 'Martial' },
  'Merfolk Weapon Familiarity': { names: ['Crossbow', 'Heavy Crossbow', 'Longspear', 'Spear', 'Trident'] },
  'Minotaur Weapon Familiarity': { names: ['Battle Axe', 'Falchion', 'Glaive', 'Greataxe'], category: 'Martial' },
  'Surki Weapon Familiarity': { names: ['Pick', 'Light Hammer', 'Sickle', 'Scythe'] },
  'Jotunborn Weapon Familiarity': { trait: 'Jotunborn', names: ['Bola', 'Greataxe', 'Halberd', 'Maul', 'Longspear', 'War Flail'] },
  'Explosive Savant': { groups: ['Bomb', 'Firearm'] },
  'Kasathan Weapon Familiarity': { trait: 'Kasatha', names: ['Dueling Sword', 'Plasma Sword', 'Shock Truncheon', 'Singing Spear'] },
  'Vesk Weapon Familiarity': { trait: 'Vesk' },
  "Triune's Chosen": { names: ['Pulse Gauntlet'] },
  'Advanced Shooter': { groups: ['Firearm', 'Crossbow'], category: 'Advanced' },
  'Advanced Monastic Weaponry': { trait: 'Monk', category: 'Advanced' },
};
/** Monk feats that train certain weapons as well as unarmed attacks. */
export const LIKE_UNARMED: Record<string, (w: Weapon) => boolean> = {
  'Monastic Weaponry': (w) => traitsOf(w).includes('Monk'),
  'Monastic Archer Stance': (w) => w.group === 'Bow' && (['Longbow', 'Shortbow'].includes(weaponType(w)) || traitsOf(w).includes('Monk')),
};
/** Feats that make you as good as your level with weapons you aren't trained in, and train every weapon at 11th level. */
export const EXPERIENCE = ['Martial Experience', 'Kasatha Weapon Elegance'];
const OTHER_TRAINING = ['Weapon Proficiency', 'Arcana of Iron', 'Unconventional Weaponry', 'Gird Champion'];

/** A magic weapon keeps the ancestry and monk traits of the weapon it is made from, even where its own page leaves them out. */
const traitsOf = (w: Weapon): string[] => [...(w.traits ?? []), ...(w.base ? BY_NAME.get(w.base)?.traits ?? [] : [])];
const BY_NAME = new Map(ALL_ITEMS.filter((i) => i.kind === 'weapon').map((i) => [i.name, i]));
/** Names of the feats taken that change weapon training. */
export const weaponFeats = (c: Choices): string[] => [...new Set(featSlots(c).map((s) => getFeat(c.feats[s.key])?.name))]
  .filter((n): n is string => Boolean(n && (n in FAMILIARITY || n in LIKE_UNARMED || EXPERIENCE.includes(n) || OTHER_TRAINING.includes(n))));

/** What feats do to weapon training: some weapons count as an easier category, some get a lowest rank. `ranks` are the class's own. */
export function featWeaponTraining(c: Choices): { category: (w: Weapon) => string | undefined; least: (w: Weapon, ranks: { unarmed: Rank; weapons: Rank }) => Rank } {
  const picked = activePicks(c).flatMap((p) => (p.def.pick.kind === 'weapon' ? [{ pick: p.def.pick, owner: p.owner, name: p.value }] : []));
  const has = (w: Weapon, effect: WeaponPick['effect']) => picked.some((p) => p.pick.effect === effect && isWeaponType(w, p.name));
  // An inventor treats the advanced weapon of their innovation as a martial one.
  const design = (w: Weapon) => w.category === 'Advanced' && picked.some((p) => p.pick.advancedDesign && isWeaponType(w, p.name));
  const names = weaponFeats(c);
  const known = names.flatMap((n) => FAMILIARITY[n] ?? []);
  const familiar = (w: Weapon) => known.some((f) => (!f.category || f.category === w.category)
    && ((f.trait && traitsOf(w).includes(f.trait)) || f.names?.includes(weaponType(w)) || f.groups?.includes(w.group ?? '')));
  const rank: Rank = c.level >= 11 ? 2 : 1;
  return {
    category: (w) => (has(w, 'simple') ? 'Simple' : has(w, 'familiar') || design(w) || familiar(w) ? down(w.category) : w.category),
    least: (w, ranks) => {
      const basic = w.category === 'Simple' || w.category === 'Martial';
      return Math.max(0,
        has(w, 'trained') || (basic && names.includes('Weapon Proficiency')) ? rank : 0,
        basic && names.some((n) => LIKE_UNARMED[n]?.(w)) ? ranks.unarmed : 0,
        names.includes('Arcana of Iron') && ranks.weapons >= 2 && (w.category === 'Martial' || w.category === 'Advanced') ? 2 : 0,
        names.includes('Arcana of Iron') && w.category === 'Advanced' ? 1 : 0,
        c.level >= 11 && names.some((n) => EXPERIENCE.includes(n)) ? 1 : 0) as Rank;
    },
  };
}
