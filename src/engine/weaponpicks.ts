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

/** Surki Weapon Familiarity's own weapons, besides the one you choose. */
const SURKI = ['Pick', 'Light Hammer', 'Sickle', 'Scythe'];
type Weapon = Named & { category?: string };
const down = (category?: string) => (category === 'Advanced' ? 'Martial' : category === 'Martial' ? 'Simple' : category);
/** What weapons chosen in feats, and Weapon Proficiency, do: some count as an easier category, some get a lowest rank. */
export function pickedWeaponTraining(c: Choices): { category: (w: Weapon) => string | undefined; least: (w: Weapon) => Rank } {
  const picked = activePicks(c).flatMap((p) => (p.def.pick.kind === 'weapon' && p.def.pick.effect ? [{ effect: p.def.pick.effect, name: p.value }] : []));
  const has = (w: Weapon, effect: WeaponPick['effect']) => picked.some((p) => p.effect === effect && isWeaponType(w, p.name));
  const names = new Set(featSlots(c).map((s) => getFeat(c.feats[s.key])?.name));
  const rank: Rank = c.level >= 11 ? 2 : 1;
  return {
    category: (w) => (has(w, 'simple') ? 'Simple' : has(w, 'familiar') || (names.has('Surki Weapon Familiarity') && SURKI.includes(weaponType(w))) ? down(w.category) : w.category),
    least: (w) => (has(w, 'trained') || (names.has('Weapon Proficiency') && (w.category === 'Simple' || w.category === 'Martial')) ? rank : 0),
  };
}
