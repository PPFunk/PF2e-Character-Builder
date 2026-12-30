// What the Player Tools pages show: the core books' content, sorted the way the books sort it, with search
// and filters. Everything here is read-only reference; the character builder uses rules/all.ts.
import { ancestries, backgrounds, classes, heritagesFor, versatileHeritages } from './pf2e';
import { allPrintings, feats, items, spells } from './all';
import { gearId } from './library-gear';
import { deitiesFor, getDomain, type DeityDef, type DomainDef } from './deities';
import { alsoInGmCore, archetypes, conditions, faiths, gearSections, libraryItems, moreDomains, rituals } from './library-data';
import { aonUrl, systemOf, type SystemId } from './sources';
import { skillsFor, type FeatDef, type Heritage, type ItemDef, type SpellDef } from './types';

export interface LibraryEntry { id: string; name: string; url: string; source: string; level: number; rarity: string; traits: string[]; text: string }
/** One version of an item (Lesser, Greater, Tactical...). `item` is set for gear the shop sells. */
export interface ItemVersion { name: string; level: number; price: number; bulk: number; priceNote?: string; text?: string; item?: ItemDef }
export interface LibraryItem extends LibraryEntry { section: string; price: number; bulk: number; versions?: ItemVersion[]; item?: ItemDef; /** Other books that print it too. */ also?: string[] }

/** An archetype and its feats by link, with the level the archetype gives each one at. */
export interface Archetype extends LibraryEntry { multiclass: boolean; prerequisites: string; feats: { url: string; level: number }[] }

/** A spell, focus spell or ritual, with the heading it sits under. */
export interface LibrarySpell extends LibraryEntry { group: string; kind: 'Cantrip' | 'Spell' | 'Focus spell' | 'Ritual'; traditions: string[]; summary: string; actions: string; spell?: SpellDef }

const inGame = (system: SystemId) => (x: { source?: string }) => systemOf(x.source ? [x.source] : undefined) === system;
const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);
const byLevel = (a: { level: number; name: string }, b: { level: number; name: string }) => a.level - b.level || byName(a, b);

// ---------- Ancestries, heritages, backgrounds, classes ----------

export const ancestriesOf = (system: SystemId) => ancestries.filter(inGame(system)).sort(byName);
export const backgroundsOf = (system: SystemId) => backgrounds.filter(inGame(system)).sort(byName);
export const classesOf = (system: SystemId) => classes.filter(inGame(system)).sort(byName);
const featsOf = (system: SystemId) => feats.filter(inGame(system));

/** Every heritage under its ancestry, then the versatile ones any ancestry can take. */
export function heritageGroups(system: SystemId): { id: string; title: string; list: Heritage[] }[] {
  return [
    ...ancestriesOf(system).map((a) => ({ id: a.id, title: `${a.name} heritages`, list: [...heritagesFor(a.id)].sort(byName) })),
    { id: 'versatile', title: 'Versatile heritages (any ancestry)', list: versatileHeritages.filter(inGame(system)).sort(byName) },
  ].filter((g) => g.list.length);
}

/** Feats with an ancestry's, versatile heritage's or class's own trait, by level. */
export const featsWithTrait = (system: SystemId, trait: string): FeatDef[] =>
  featsOf(system).filter((f) => f.traits.includes(trait) && !f.traits.includes('Archetype')).sort(byLevel);

/** The Feats chapter: general feats and skill feats (ancestry and class feats sit with their ancestry or class). */
export const generalFeats = (system: SystemId): FeatDef[] =>
  featsOf(system).filter((f) => (f.traits.includes('General') || f.traits.includes('Skill')) && !f.traits.includes('Archetype')).sort(byLevel);
const FEAT_BY_URL = new Map(feats.map((f) => [f.url, f]));
/** Archetypes with their feats filled in. Feats borrowed from a class show the archetype's level for them. */
export const archetypesOf = (system: SystemId): (Omit<Archetype, 'feats'> & { feats: FeatDef[] })[] =>
  archetypes.filter(inGame(system)).sort(byName).map((a) => ({ ...a, feats: a.feats.map((x) => ({ ...FEAT_BY_URL.get(x.url)!, level: x.level })) }));
/** The skills a feat's prerequisites name. */
export const featSkills = (f: FeatDef, system: SystemId): string[] => skillsFor(system === 'sf2e').filter((s) => f.prerequisites.includes(s));

// ---------- Deities and conditions ----------

export const godsOf = (system: SystemId): DeityDef[] => [...deitiesFor(system === 'sf2e')].sort(byName);
/** Faiths and philosophies the book lists beside its gods. */
export const faithsOf = (system: SystemId): LibraryEntry[] => faiths.filter(inGame(system)).sort(byName);
/** The domains this game's deities grant. Some Starfinder gods use domains printed in books the app doesn't have: those come without a link. */
export const domainsOf = (system: SystemId): DomainDef[] =>
  [...new Set(godsOf(system).flatMap((d) => [...d.domains, ...d.altDomains]))].sort()
    .map((name) => getDomain(name) ?? moreDomains.find((d) => d.name === name) ?? { name, summary: '', spell: null, advanced: null, url: '' });
export const conditionsOf = (system: SystemId): LibraryEntry[] => conditions.filter(inGame(system)).sort(byName);

// ---------- Equipment ----------

/** The order of the equipment chapter: heading, then the broad type it filters under. */
export const SECTIONS: [section: string, type: string][] = [
  ['Unarmored', 'Armor'], ['Light armor', 'Armor'], ['Medium armor', 'Armor'], ['Heavy armor', 'Armor'],
  ['Shields', 'Shields'],
  ['Simple weapons', 'Weapons'], ['Martial weapons', 'Weapons'], ['Advanced weapons', 'Weapons'],
  ['Ammunition', 'Ammunition'], ['Grenades', 'Grenades'],
  ['Adventuring gear', 'Adventuring gear'], ['Assistive items', 'Adventuring gear'], ['Weapon customizations', 'Adventuring gear'], ['Animals', 'Animals'], ['Medical items', 'Medical items'],
  ['Alchemical bombs', 'Alchemical items'], ['Alchemical elixirs', 'Alchemical items'], ['Alchemical poisons', 'Alchemical items'], ['Alchemical tools', 'Alchemical items'], ['Alchemical food', 'Alchemical items'], ['Alchemical ammunition', 'Alchemical items'], ['Bottled monstrosities', 'Alchemical items'], ['Other alchemical items', 'Alchemical items'],
  ['Armor upgrades', 'Upgrades'], ['Environmental protection upgrades', 'Upgrades'], ['Weapon upgrades', 'Upgrades'],
  ['Solarian crystals', 'Solarian crystals'], ['Precious materials', 'Precious materials'],
  ['Magical ammunition', 'Magical consumables'], ['Oils', 'Magical consumables'], ['Potions', 'Magical consumables'], ['Talismans', 'Magical consumables'], ['Spell catalysts', 'Magical consumables'], ['Fulu', 'Magical consumables'], ['Missives', 'Magical consumables'], ['Magical siege ammunition', 'Magical consumables'], ['Whetstones', 'Magical consumables'], ['Bottled breath', 'Magical consumables'], ['Gadgets', 'Gadgets'], ['Other consumables', 'Magical consumables'],
  ['Scrolls', 'Scrolls'],
  ['Snares', 'Snares'],
  ['Fundamental weapon runes', 'Runes'], ['Weapon property runes', 'Runes'], ['Fundamental armor runes', 'Runes'], ['Armor property runes', 'Runes'], ['Shield runes', 'Runes'], ['Accessory runes', 'Runes'],
  ['Adjustments', 'Adjustments'], ['Grafts', 'Grafts and tattoos'], ['Tattoos', 'Grafts and tattoos'],
  ['Special armor', 'Magic items'], ['Special shields', 'Magic items'], ['Special weapons', 'Magic items'], ['Staves', 'Magic items'], ['Wands', 'Magic items'], ['Spellhearts', 'Magic items'], ['Grimoires', 'Magic items'], ['Held items', 'Magic items'], ['Worn items', 'Magic items'], ['Apex items', 'Magic items'], ['Banners', 'Magic items'], ['Censers', 'Magic items'], ['Figureheads', 'Magic items'], ['Contracts', 'Magic items'], ['Structures', 'Magic items'], ['Magic items', 'Magic items'],
  ['Artifacts', 'Magic items'], ['Cursed items', 'Magic items'], ['Intelligent items', 'Magic items'], ['Relics', 'Magic items'], ['Blighted boons', 'Magic items'],
  ['Augmentations', 'Augmentations'], ['Services', 'Services'], ['Other', 'Other'],
];
/** Archives of Nethys' names for sections that are called something else here. */
const RENAMED: Record<string, string> = { Armor: 'Special armor', Shields: 'Special shields', Weapons: 'Special weapons', Materials: 'Precious materials', Missive: 'Missives', Censer: 'Censers', Figurehead: 'Figureheads', Customizations: 'Weapon customizations', 'Alchemical Other': 'Other alchemical items',
  Other: 'Magic items' /* the walking cauldron */ };
const sectionName = (aon: string) => {
  const name = RENAMED[aon] ?? aon.charAt(0) + aon.slice(1).toLowerCase();
  return SECTIONS.some(([s]) => s === name) ? name : 'Other';
};
export const typeOfSection = (section: string) => SECTIONS.find(([s]) => s === section)![1];

function shopSection(i: ItemDef): string {
  if (i.kind === 'weapon') return `${i.category} weapons`;
  if (i.kind === 'armor') return i.category === 'Unarmored' ? 'Unarmored' : `${i.category} armor`;
  if (i.kind === 'shield') return 'Shields';
  if (i.kind === 'ammo') return 'Ammunition';
  return sectionName(gearSections[aonUrl(i.url)] ?? gearSections[i.url] ?? 'Adventuring gear');
}

const GEAR = new Map(allPrintings.map((i) => [i.id, i]));
const itemCache = new Map<SystemId, LibraryItem[]>();
/** All equipment of a game. Versions of one item (Lesser, Moderate, Greater) are one entry. */
export function equipmentOf(system: SystemId): LibraryItem[] {
  const cached = itemCache.get(system);
  if (cached) return cached;
  const groups = new Map<string, ItemDef[]>();
  const inLibrary = new Set(libraryItems.map((i) => i.url));
  for (const i of items.filter(inGame(system))) if (!inLibrary.has(i.url)) groups.set(i.url, [...(groups.get(i.url) ?? []), i]);
  const shop = [...groups.values()].map((group): LibraryItem => {
    const list = [...group].sort((a, b) => a.level - b.level || a.price - b.price);
    const [i] = list;
    return {
      id: i.id, name: list.length > 1 ? i.name.replace(/ \([^)]*\)$/, '') : i.name, url: i.url, source: i.source ?? 'player-core', level: i.level, rarity: i.rarity.toLowerCase(),
      traits: [...new Set(list.flatMap((x) => x.traits))].filter((t) => t.toLowerCase() !== i.rarity.toLowerCase()), text: i.text || (list.length > 1 ? '' : i.summary), section: shopSection(i), price: i.price, bulk: i.bulk, item: i, ...(i.also && { also: i.also }),
      ...(list.length > 1 && { versions: list.map((x) => ({ name: x.name, level: x.level, price: x.price, bulk: x.bulk, text: x.version ?? '', item: x })) }),
    };
  });
  const more = libraryItems.filter(inGame(system)).map((i): LibraryItem => ({
    ...i, section: sectionName(i.section), item: GEAR.get(gearId(i, i.versions?.[0])),
    ...(i.versions && { versions: i.versions.map((v) => ({ ...v, item: GEAR.get(gearId(i, v)) })) }),
  }));
  const both = new Set(alsoInGmCore);
  const all = [...shop, ...more].map((i) => (both.has(i.url) ? { ...i, also: ['gm-core'] } : i)).sort(byName);
  itemCache.set(system, all);
  return all;
}

/** Every version of an item a character has (Lesser, Moderate, Greater...), lowest level first. Just the item itself if there is only one. */
export function versionsOf(item: ItemDef): ItemDef[] {
  versionCache ??= new Map((['pf2e', 'sf2e'] as const).flatMap((s) => equipmentOf(s)).flatMap((e) => {
    const list = (e.versions ?? []).map((v) => v.item).filter((v) => v !== undefined);
    return list.map((v): [string, ItemDef[]] => [v.id, list]);
  }));
  // An older printing of an item counts as its newest one.
  return versionCache.get(item.id) ?? versionCache.get(items.find((i) => i.name === item.name && i.kind === item.kind && i.source === item.source)?.id ?? '') ?? [item];
}
/** The broad type an item is sorted under ("Weapons", "Magic items"). */
export function itemType(item: ItemDef): string {
  typeCache ??= new Map((['pf2e', 'sf2e'] as const).flatMap((s) => equipmentOf(s)).flatMap((e) =>
    [e.item, ...(e.versions ?? []).map((v) => v.item)].filter((i) => i !== undefined).map((i): [string, string] => [i.id, typeOfSection(e.section)])));
  return typeCache.get(item.id) ?? typeOfSection(shopSection(item));
}
let typeCache: Map<string, string> | undefined;
let versionCache: Map<string, ItemDef[]> | undefined;

// ---------- Spells ----------

const RANKS = ['', '1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th', '10th'];
const spellCache = new Map<SystemId, LibrarySpell[]>();
/** Cantrips, then spells by rank, then each class's focus spells, then rituals. */
export function spellsOf(system: SystemId): LibrarySpell[] {
  const cached = spellCache.get(system);
  if (cached) return cached;
  const classNames = classesOf(system).map((c) => c.name);
  const list = spells.filter(inGame(system)).map((s): LibrarySpell => {
    // Composition cantrips, hexes and the like are on no tradition's list: they belong to a class.
    const focus = s.type === 'Focus' || !s.traditions.length;
    const cls = s.traits.find((t) => classNames.includes(t));
    return {
      id: s.id, name: s.name, url: s.url, source: s.source ?? 'player-core', level: s.rank, rarity: s.rarity.toLowerCase(), traits: s.traits, text: s.text, traditions: s.traditions, summary: s.summary, actions: s.actions, spell: s,
      kind: focus ? 'Focus spell' : s.type === 'Cantrip' ? 'Cantrip' : 'Spell',
      group: focus ? (cls ? `${cls} focus spells` : 'Other focus spells') : s.type === 'Cantrip' ? 'Cantrips' : `${RANKS[s.rank]}-rank spells`,
    };
  });
  const rites = rituals.filter(inGame(system)).map((r): LibrarySpell => ({ ...r, group: 'Rituals', kind: 'Ritual', traditions: [], actions: '' }));
  const order = ['Cantrips', ...RANKS.slice(1).map((r) => `${r}-rank spells`), ...classNames.map((c) => `${c} focus spells`), 'Other focus spells', 'Rituals'];
  const all = [...list, ...rites].sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group) || (a.kind === 'Focus spell' || a.kind === 'Ritual' ? byLevel(a, b) : byName(a, b)));
  spellCache.set(system, all);
  return all;
}

// ---------- Search and filters ----------

/** "Deadly d10", "Thrown 20 ft." and "Versatile P" all filter as their base tag. */
export const baseTrait = (t: string) => (t.charAt(0).toUpperCase() + t.slice(1)).replace(/ (?:\d*d\d+|\+?\d.*|[A-Z](?:\/[A-Z])*)$/, '');

export interface Filters { q: string; type: string; min: string; max: string; tradition: string; rarity: string; book: string; tags: string[] }
export const NO_FILTERS: Filters = { q: '', type: '', min: '', max: '', tradition: '', rarity: '', book: '', tags: [] };
export const filtering = (f: Filters) => Object.values(f).some((v) => v.length > 0);

export interface Filterable { also?: string[]; name: string; level: number; rarity: string; traits: string[]; source: string; text: string; type: string; traditions?: string[]; levels?: number[]; /** Entries inside this one (an archetype's feats): it matches when one of them does. */ parts?: Filterable[] }

/** Whether an entry passes every filter that is set. An item with several versions passes if one is in the level range. */
export function matches(x: Filterable, f: Filters): boolean {
  if (x.parts) return (!f.type || x.type === f.type) && x.parts.some((p) => matches(p, { ...f, type: '' }));
  const lo = f.min === '' ? -Infinity : Number(f.min);
  const hi = f.max === '' ? Infinity : Number(f.max);
  const tags = f.tags.length ? x.traits.map(baseTrait) : [];
  const words = f.q.toLowerCase().split(/\s+/).filter(Boolean);
  const hay = words.length ? `${x.name} ${x.traits.join(' ')} ${x.text}`.toLowerCase() : '';
  return (!f.type || x.type === f.type) && (x.levels ?? [x.level]).some((l) => l >= lo && l <= hi)
    && (!f.tradition || Boolean(x.traditions?.includes(f.tradition))) && (!f.rarity || x.rarity === f.rarity) && (!f.book || x.source === f.book || Boolean(x.also?.includes(f.book)))
    && f.tags.every((t) => tags.includes(t)) && words.every((w) => hay.includes(w));
}

/** With a search, entries whose name matches come before ones that only mention it. */
export const nameHit = (x: { name: string }, q: string) => q.toLowerCase().split(/\s+/).filter(Boolean).every((w) => x.name.toLowerCase().includes(w));
export const tagsOf = (list: { traits: string[] }[]) => [...new Set(list.flatMap((x) => x.traits.map(baseTrait)))].sort((a, b) => a.localeCompare(b));
