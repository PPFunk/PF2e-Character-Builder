// Choices made inside an ability or feat: a dragon instinct's dragon, Assurance's skill, Natural Ambition's
// class feat, a monk's path to perfection... Each entry says what to pick; engine/picks.ts makes the pick
// count (trained skills, strikes, proficiency ranks, innate spells, damage types).
// Hand-written from the Player Core, Player Core 2 and Starfinder Player Core text on Archives of Nethys.
import type { Attribute, Rank, Size, Skill, UnarmedAttack } from './types';
import type { SlotType } from '../engine/character';
import { ARCHETYPE_PICKS } from './archetypes';
import { BOOST_TYPES, energizedSpark, IKON_PICK, INNOVATION_PICKS } from './classchoices';

/** One option in a list. The optional fields are what picking it does. */
export interface PickOption {
  id: string; name: string; note?: string;
  /** Become trained in this skill. */
  trains?: Skill;
  /** Gain this movement, e.g. "climb Speed 20 feet". */
  movement?: string;
  /** Unarmed attacks gained. `rage` = only while raging (animal instinct). */
  strikes?: { name: string; damage: string; traits: string[]; rage?: boolean }[];
  /** Sense gained, e.g. "Darkvision". */
  sense?: string;
  /** Size and Hit Points of the ancestry (awakened animal), and a land Speed that replaces the ancestry's. */
  size?: Size; hp?: number; land?: number;
  /** Source book, when it isn't the feat's own: the option is only offered with that book on. */
  source?: string;
  /** Damage type for the barbarian's draconic rage. */
  damageType?: string;
  /** Status bonus to Speed (champion's blessed swiftness). */
  speed?: number;
  /** Become trained in this Lore (Xenodruid Bond). */
  lore?: string;
  /** Levels with a free extra increase to that Lore. */
  loreIncreases?: number[];
  /** Spells added to your repertoire as signature spells, by rank (Xenodruid Bond). */
  spells?: Record<number, string>;
  /** A witch's lesson: the hex gained and the spell the familiar learns. */
  hex?: string; learns?: string;
  /** Become trained in these Lores (an animist's apparitions). */
  lores?: string[];
  /** Feats gained. */
  feats?: string[];
  /** Damage resistances gained. `value` gets half the level (minimum 1) and the level. */
  resists?: { types: string[]; value: (half: number, level: number) => number; when?: string };
  /** Its rules text and page on Archives of Nethys: options with text open in a window to read them. */
  text?: string; url?: string;
  /** Shown on the Actions tab (a tactic, an ikon), with its cost in actions. */
  action?: { cost: string; traits?: string[] };
}

export type PickKind =
  /** A skill. `trains`: you become trained in it. `need`: only skills you're already trained in (Assurance). */
  | { kind: 'skill'; trains?: boolean; need?: 'trained' | 'expert'; only?: Skill[]; /** Has this rank until the next daily preparations (Ancestral Longevity). */ temporary?: Rank; /** One more skill increase, spent on this skill at the pick's level. */ increase?: boolean }
  /** A Lore skill you name; you become trained. `increases`: levels with a free extra increase to it (Additional Lore). */
  | { kind: 'lore'; increases?: number[]; /** Shown in the empty box. */ example?: string; /** Until the next daily preparations. */ temporary?: boolean }
  /** A save (or Perception) that goes up: Canny Acumen, monk paths. */
  | { kind: 'save'; perception?: boolean; rank: number; at?: { level: number; rank: number }[]; /** Only saves picked here before. */ from?: string[]; /** Not a save picked here. */ notFrom?: string[]; /** Only saves that already have this rank. */ need?: number }
  /** `distinct`: picks of the same class or feat with this word can't choose the same option twice. */
  | { kind: 'list'; options: PickOption[]; distinct?: string }
  /** A weapon group (fighter weapon mastery, Advanced Weapon Training). */
  | { kind: 'group' }
  | WeaponPick
  /** An ancestry (Adopted Ancestry): its ancestry feats open up. */
  | { kind: 'ancestry' }
  | SpellPick
  /** A feat of a type and level (Natural Ambition, General Training, Ancestral Paragon). */
  | { kind: 'feat'; type: SlotType; /** 'slot': the level of the slot this feat is in; 'half': half of that. */ level: number | 'slot' | 'half'; trait?: string; /** Needs all of these traits (a kineticist's impulse feats). */ traits?: string[];
      /** A feat of this class, whatever class the character is (Basic Maneuver). */ of?: string; /** An archetype's dedication feat (Social Purview), or only a multiclass one (Multitalented). */ dedication?: 'any' | 'multiclass' }
  /** An option of another class's subclass, picked with its dedication feat (a muse, a bloodline...). */
  | { kind: 'subclass'; classId: string; group: string }
  /** Something from the character's deity: a domain (initial domain spell), an advanced domain spell from a
   *  domain already picked, or a champion's devotion spell. */
  | { kind: 'deity'; what: 'domain' | 'advanced' | 'devotion' }
  /** Anything else: the player writes it down. */
  | { kind: 'text'; placeholder: string };

/** A type of weapon, from a drop-down (engine/weaponpicks.ts). Without `categories` any level 0 weapon fits. */
export interface WeaponPick {
  kind: 'weapon';
  categories?: string[]; groups?: string[]; notGroups?: string[]; common?: boolean; melee?: boolean;
  /** Only simple weapons unless you are trained in martial ones. */ known?: boolean;
  /** Uncommon weapons, or ones from an ancestry (Unconventional Weaponry). */ cultural?: boolean;
  /** Advanced weapons as well, once you are trained in all martial ones. */ advancedIfMartial?: boolean;
  /** An inventor's weapon: no bombs or shield bashes. */ build?: boolean; /** Advanced weapons instead, with the Advanced Design modification. */ advancedDesign?: boolean;
  /** 'trained' in it (expert at 11th level), 'familiar' with it (counts one category easier), or it counts as 'simple'. */
  effect?: 'trained' | 'familiar' | 'simple';
}

/** Focus spells and gifts that depend on the character or on subclass text; engine/picks.ts works out the names. */
export type SpellSource = 'order' | 'mystery' | 'mystery-domain' | 'mystery-domain-advanced' | 'paradox' | 'connection' | 'connection-advanced' | 'crossblood';

/** A spell of your choice. Without `innate` or `use` it is one more spell your class knows. */
export interface SpellPick {
  kind: 'spell';
  /** Lists to pick from. 'own' = your class's (or the archetype's) list, 'other' = any list but that one, 'adapted' = the list Adapted Cantrip took from. */
  traditions: string[] | 'own' | 'other' | 'adapted' | /** The magic a surki ate as a larva. */ 'magiphage';
  /** 0 = cantrips. 'castable' = every rank you have slots for. */
  ranks: number[] | 'castable';
  /** An innate spell, cast `perDay` times a day (at will without it). */
  innate?: boolean; perDay?: number;
  /** Cast at this rank instead of the spell's own. */
  castRank?: number;
  /** 'focus': a focus spell of `of`. 'mastered': always prepared, in a slot of its own. 'note': only written down. */
  use?: 'focus' | 'mastered' | 'note';
  /** The class whose focus spell it is. */
  of?: string;
  /** Take the tradition from another pick of this feat. */
  traditionFrom?: string;
  /** Only these spells (by name). */
  only?: string[];
  source?: SpellSource;
  /** Leave out spells that are on your own list too (Mysterious Repertoire). */
  notOwn?: boolean;
  /** Only spells with this trait, or whose name starts like this. */
  trait?: string; named?: string;
  /** Can't go in higher slots (Adaptive Adept). */
  noHeighten?: boolean;
  /** Goes in the repertoire at your highest rank (Greater Crossblooded Evolution). */
  atTop?: boolean;
  /** Every pick of this feat needs a different rank (Spell Mastery). */
  differentRanks?: boolean;
}

export interface PickDef { key: string; label: string; pick: PickKind; /** Unlocks at this level (class features). */ level?: number; /** May be left empty. */ optional?: boolean }

/** A "skill of your choice" can also be a Lore, saved as "lore:Sailing". */
export const LORE_PICK = 'lore:';
export const isLorePick = (value: string) => value.startsWith(LORE_PICK);
/** "Sailing" or "sailing lore" → a Lore skill's full name. */
export const loreName = (typed: string) => { const v = typed.replace(LORE_PICK, '').trim(); return /\blore$/i.test(v) ? v : `${v} Lore`; };

const additionalLore = (label = 'Lore skill', example?: string): PickDef => ({ key: 'lore', label, pick: { kind: 'lore', increases: [3, 7, 15], example } });
/** A skill trained during daily preparations. Optional, so it never holds up finishing a character. */
const skillToday: PickDef = { key: 'today', label: "Today's trained skill", optional: true, pick: { kind: 'skill', temporary: 1 } };
const skillTraining = (label = 'Skill'): PickDef => ({ key: 'skill', label, pick: { kind: 'skill', trains: true } });
const cantrip = (traditions: string[] | 'other' | 'magiphage', label = 'Cantrip'): PickDef[] => [{ key: 'spell', label, pick: { kind: 'spell', traditions, ranks: [0], innate: true } }];
const dailySpell = (key: string, label: string, traditions: string[], rank: number): PickDef =>
  ({ key, label, pick: { kind: 'spell', traditions, ranks: [rank], perDay: 1, innate: true } });

/** An innate spell from a short list, cast once a day at a fixed rank. */
const dailyFrom = (key: string, label: string, tradition: string, only: string[], castRank: number): PickDef =>
  ({ key, label, pick: { kind: 'spell', traditions: [tradition], ranks: [], only, perDay: 1, innate: true, castRank } });
const focusSpell = (of: string, label: string, only: string[]): PickDef[] => [{ key: 'spell', label, pick: { kind: 'spell', traditions: [], ranks: [], only, use: 'focus', of } }];
const focusFrom = (of: string, label: string, source: SpellSource, optional = false): PickDef[] =>
  [{ key: 'spell', label, optional, pick: { kind: 'spell', traditions: [], ranks: [], source, use: 'focus', of } }];
/** One more spell of every rank you can cast; each rank opens with its slots. */
const oneOfEachRank: PickDef[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((r) =>
  ({ key: `rank-${r}`, label: `Rank ${r} spell`, level: r === 10 ? 19 : r * 2 - 1, pick: { kind: 'spell', traditions: 'own', ranks: [r] } }));
/** Spells picked again each day: optional, so they never hold up finishing a character. */
const today = (label: string, pick: Partial<SpellPick>): PickDef[] => [{ key: 'spell', label, optional: true, pick: { kind: 'spell', traditions: 'own', ranks: 'castable', ...pick } }];

const HOTW = 'howl-of-the-wild', DARK = 'dark-archive';
/** `loaded`: whether the app has the spell the familiar learns. */
const lesson = (id: string, name: string, hex: string, learns?: string, source?: string, loaded = true): PickOption =>
  ({ id, name: `Lesson of ${name}`, note: `${hex}; familiar learns ${learns ?? 'a spell of your choice'}`, hex, learns: loaded ? learns : undefined, source });
const BASIC_LESSONS = [lesson('dreams', 'Dreams', 'Veil of Dreams', 'Sleep'), lesson('elements', 'the Elements', 'Elemental Betrayal'), lesson('life', 'Life', 'Life Boost', 'Spirit Link'),
  lesson('protection', 'Protection', 'Blood Ward', 'Mystic Armor'), lesson('vengeance', 'Vengeance', 'Needle of Vengeance', 'Phantom Pain')];
const GREATER_LESSONS = [lesson('mischief', 'Mischief', "Deceiver's Cloak", 'Mad Monkeys'), lesson('shadow', 'Shadow', 'Malicious Shadow', 'Chilling Darkness'),
  lesson('snow', 'Snow', 'Personal Blizzard', 'Wall of Wind'), lesson('decay', 'Decay', 'Mycological Malady', 'Insect Form', HOTW),
  lesson('flock', 'the Flock', 'Sheltering Wings', 'Levitate', HOTW), lesson('shark', 'the Shark', 'Blood in the Water', 'Feet to Fins', HOTW),
  lesson('favors', 'Favors', 'Return the Favor', 'Mind of Menace', DARK, false)];
const MAJOR_LESSONS = [lesson('bargains', 'Bargains', 'Over the Coals', 'Subconscious Suggestion', DARK), lesson('death', 'Death', 'Curse of Death', 'Raise Dead'), lesson('renewal', 'Renewal', 'Restorative Moment', 'Field of Life')];
const lessonPick = (options: PickOption[]): PickDef[] => [{ key: 'lesson', label: 'Lesson', pick: { kind: 'list', options } }];
/** Lesson of the Elements: the familiar learns one of these. */
export const ELEMENT_LESSON_SPELL: PickDef = { key: 'learns', label: 'Spell your familiar learns',
  pick: { kind: 'spell', traditions: [], ranks: [], only: ['Breathe Fire', 'Gust of Wind', 'Hydraulic Push', 'Pummeling Rubble'] } };

const animal = (id: string, name: string, attacks: [string, string, string[]][]): PickOption => ({
  id, name, note: attacks.map(([n, d]) => `${n} ${d}`).join(', '),
  strikes: attacks.map(([n, d, t]) => ({ name: n, damage: d, traits: [...t, 'Unarmed'], rage: true })),
});
/** Animal instincts from Howl of the Wild. The spider's web isn't an attack here: it deals no damage. */
const HOWL_ANIMALS = [
  animal('ankylosaurus', 'Ankylosaurus', [['Tail', '1d10 B', ['Razing']]]),
  animal('ant', 'Ant', [['Mandibles', '1d10 P', ['Grapple']]]),
  animal('bat', 'Bat', [['Fangs', '1d10 P', []], ['Wings', '1d4 P', ['Parry']]]),
  animal('bird', 'Bird', [['Beak', '1d10 P', []], ['Talon', '1d6 S', ['Agile']]]),
  animal('brontosaurus', 'Brontosaurus', [['Tail', '1d10 B', ['Trip']]]),
  animal('crab', 'Crab', [['Big claw', '1d10 B', ['Razing']], ['Claw', '1d4 S', ['Parry']]]),
  animal('crocodile', 'Crocodile', [['Jaws', '1d10 P', []], ['Tail', '1d6 B', ['Agile']]]),
  animal('orca', 'Orca', [['Jaws', '1d8 P', ['Forceful']]]),
  animal('scorpion', 'Scorpion', [['Stinger', '1d6 P', ['Reach', 'Venomous']], ['Pincer', '1d4 S', ['Parry']]]),
  animal('seal', 'Seal', [['Jaws', '1d10 P', ['Grapple']]]),
  { ...animal('spider', 'Spider', [['Fangs', '1d8 P', ['Grapple', 'Venomous']]]), note: 'Fangs 1d8 P, and a web that slows (range 15 feet)' },
  animal('tyrannosaurus', 'Tyrannosaurus', [['Jaws', '1d8 P', ['Deadly d12']], ['Tail', '1d6 B', ['Agile']]]),
  animal('wasp', 'Wasp', [['Stinger', '1d4 P', ['Backstabber', 'Deadly d8', 'Venomous']]]),
];
const dragon = (id: string, name: string, tradition: string, type: string): PickOption =>
  ({ id, name, note: `${tradition}, ${type} breath`, damageType: type.toLowerCase() });

/** Choices inside subclass options, by option id. */
/** Traits a solarian can give their solar weapon. Reach and Two-Hand take both trait choices. */
export const SOLAR_TRAITS: PickOption[] = [
  ...['Disarm', 'Free-Hand', 'Grapple', 'Nonlethal', 'Parry', 'Shove', 'Sweep', 'Trip'].map((t) => ({ id: t, name: t })),
  { id: 'Versatile B', name: 'Versatile B' }, { id: 'Versatile P', name: 'Versatile P' }, { id: 'Versatile S', name: 'Versatile S' },
  { id: 'Reach', name: 'Reach', note: 'counts as both' }, { id: 'Two-Hand d10', name: 'Two-Hand 1d10', note: 'counts as both' },
];

/** With Twin Weapons, both solar weapons can also be agile or twin. */
export const TWIN_SOLAR_TRAITS: PickOption[] = [{ id: 'Agile', name: 'Agile' }, ...SOLAR_TRAITS, { id: 'Twin', name: 'Twin' }];
/** The choices that shape a solar weapon. */
export const solarPicks = (name: string, traits: PickOption[]): PickDef[] => [
  { key: 'solar-damage', label: `${name} damage`, pick: { kind: 'list', options: [
    { id: 'B', name: 'Bludgeoning' }, { id: 'P', name: 'Piercing' }, { id: 'S', name: 'Slashing' }] } },
  { key: 'solar-trait-1', label: `${name} trait`, optional: true, pick: { kind: 'list', options: traits, distinct: 'solar-trait' } },
  { key: 'solar-trait-2', label: 'Second trait', optional: true, pick: { kind: 'list', options: traits, distinct: 'solar-trait' } },
  { key: 'solar-group', label: `${name} group`, optional: true, pick: { kind: 'list', options:
    ['Axe', 'Brawling', 'Club', 'Flail', 'Hammer', 'Knife', 'Pick', 'Polearm', 'Spear', 'Sword'].map((g) => ({ id: g, name: g })) } },
];

/** Solar weapon traits that count as one: all an apprentice solarian can pick from. */
export const APPRENTICE_SOLAR_TRAITS = SOLAR_TRAITS.filter((t) => !t.note);

const domainPick = (label = 'Domain'): PickDef => ({ key: 'domain', label, pick: { kind: 'deity', what: 'domain' } });

export const SUBCLASS_PICKS: Record<string, PickDef[]> = {
  ...INNOVATION_PICKS,
  'way-pistolero': [{ key: 'skill', label: 'Trained skill', pick: { kind: 'skill', trains: true, only: ['Deception', 'Intimidation'] } }],
  // Cloistered clerics get Domain Initiate as part of the doctrine.
  'doctrine-cloistered-cleric': [domainPick('Domain Initiate: domain')],
  'instinct-animal': [{ key: 'animal', label: 'Animal', pick: { kind: 'list', options: [
    animal('ape', 'Ape', [['Fist', '1d10 B', ['Grapple']]]),
    animal('bear', 'Bear', [['Jaws', '1d10 P', []], ['Claw', '1d6 S', ['Agile']]]),
    animal('bull', 'Bull', [['Horn', '1d10 P', ['Shove']]]),
    animal('cat', 'Cat', [['Jaws', '1d10 P', []], ['Claw', '1d6 S', ['Agile']]]),
    animal('deer', 'Deer', [['Antler', '1d10 P', ['Grapple']]]),
    animal('frog', 'Frog', [['Jaws', '1d10 B', []], ['Tongue', '1d6 B', ['Agile']]]),
    animal('shark', 'Shark', [['Jaws', '1d10 P', ['Grapple']]]),
    animal('snake', 'Snake', [['Fangs', '1d10 P', ['Grapple']]]),
    animal('wolf', 'Wolf', [['Jaws', '1d10 P', ['Trip']]]),
    ...HOWL_ANIMALS.map((o) => ({ ...o, source: 'howl-of-the-wild' })),
  ] } }],
  'instinct-dragon': [{ key: 'dragon', label: 'Dragon type', pick: { kind: 'list', options: [
    dragon('adamantine', 'Adamantine', 'Primal', 'Bludgeoning'), dragon('conspirator', 'Conspirator', 'Occult', 'Poison'),
    dragon('diabolic', 'Diabolic', 'Divine', 'Fire'), dragon('empyreal', 'Empyreal', 'Divine', 'Spirit'),
    dragon('fortune', 'Fortune', 'Arcane', 'Force'), dragon('horned', 'Horned', 'Primal', 'Poison'),
    dragon('mirage', 'Mirage', 'Arcane', 'Mental'), dragon('omen', 'Omen', 'Occult', 'Mental'),
  ] } }],
  'instinct-elemental': [{ key: 'rage-element', label: 'Element and Rage damage', pick: { kind: 'list', options:
    ([['Air', 'Electricity', 'Slashing'], ['Earth', 'Bludgeoning', 'Piercing'], ['Fire', 'Fire'], ['Metal', 'Piercing', 'Slashing'], ['Water', 'Bludgeoning', 'Cold'], ['Wood', 'Bludgeoning', 'Piercing']])
      .flatMap(([element, ...types]) => types.map((t) => ({ id: `${element}-${t}`.toLowerCase(), name: `${element}, ${t.toLowerCase()}`, damageType: t.toLowerCase() }))) } }],
  'instinct-giant': [{ key: 'resist', label: 'Raging resistance (9th level)', level: 9, pick: { kind: 'list', options: [
    { id: 'cold', name: 'Cold', note: 'and bludgeoning' }, { id: 'electricity', name: 'Electricity', note: 'and bludgeoning' }, { id: 'fire', name: 'Fire', note: 'and bludgeoning' }] } }],
  'instinct-superstition': [{ key: 'traditions', label: 'Raging resistance traditions (9th level)', level: 9, pick: { kind: 'list', options: [
    { id: 'arcane-occult', name: 'Arcane and occult' }, { id: 'arcane-primal', name: 'Arcane and primal' },
    { id: 'divine-occult', name: 'Divine and occult' }, { id: 'divine-primal', name: 'Divine and primal' }] } }],
  'bloodline-elemental': [{ key: 'element', label: 'Element', pick: { kind: 'list', options: ['Air', 'Earth', 'Fire', 'Metal', 'Water', 'Wood'].map((e) => ({ id: e.toLowerCase(), name: e })) } }],
  // Starfinder mystic: Perfect Harmony's element, chosen again each day.
  'connection-elemental': [{ key: 'element', label: 'Perfect Harmony element (can change daily)', level: 19, pick: { kind: 'list', options: [
    { id: 'air', name: 'Air', note: 'resist electricity and sonic' }, { id: 'earth', name: 'Earth', note: 'resist bludgeoning and piercing' },
    { id: 'fire', name: 'Fire', note: 'resist fire and cold' }, { id: 'metal', name: 'Metal', note: 'resist acid and slashing' },
    { id: 'water', name: 'Water', note: 'resist bludgeoning and cold' }, { id: 'wood', name: 'Wood', note: 'resist piercing and poison' }] } }],
  'mystery-lore': [{ key: 'lore', label: 'Lore skill', pick: { kind: 'lore' } }],
  'fighting-style-erudite-warrior': [{ key: 'lore', label: 'Lore skill', pick: { kind: 'lore' } }],
};

/** Unarmed attacks an awakened animal can have. */
const ANIMAL_ATTACKS: [string, string, string[]][] = [['Antler', '1d6 P', ['Finesse']], ['Beak', '1d6 P', ['Finesse']], ['Claw', '1d4 S', ['Agile', 'Finesse']], ['Fangs', '1d6 P', ['Finesse']],
  ['Fist', '1d4 B', ['Agile', 'Finesse', 'Nonlethal']], ['Horn', '1d6 P', ['Finesse']], ['Jaws', '1d6 P', ['Finesse']], ['Tail', '1d6 B', ['Finesse', 'Trip']], ['Talon', '1d4 P', ['Agile', 'Finesse']],
  ['Tongue', '1d6 B', ['Finesse']], ['Wing', '1d4 B', ['Agile', 'Finesse']]];
const TYPE_WORDS: Record<string, string> = { B: 'bludgeoning', P: 'piercing', S: 'slashing' };
const attackOption = (attacks: [string, string, string[]][], name = attacks[0][0]): PickOption => ({
  id: name.toLowerCase(), name, note: attacks.map(([n, d, t]) => [attacks.length > 1 ? `${n} ${d.split(' ')[0]}` : d.split(' ')[0], TYPE_WORDS[d.split(' ')[1]], ...t.map((x) => `· ${x.toLowerCase()}`)].join(' ')).join(', '),
  strikes: attacks.map(([n, d, t]): UnarmedAttack => ({ name: n, damage: d, traits: [...t, 'Unarmed'] })) });
const animalAttack = (label = 'Animal attack'): PickDef => ({ key: 'attack', label, pick: { kind: 'list', options: ANIMAL_ATTACKS.map((a) => attackOption([a])) } });
const waterLife: PickDef = { key: 'water', label: 'Life in water', pick: { kind: 'list', options: [
  { id: 'aquatic', name: 'Aquatic', note: 'breathes water, not air; swim Speed 30 feet and no land Speed', movement: 'Swim Speed 30 ft', land: 0 },
  { id: 'water-dwelling', name: 'Water-dwelling', note: 'breathes air; swim and land Speed 20 feet', movement: 'Swim Speed 20 ft' }] } };

/** Choices that come with an ancestry whatever the heritage, by ancestry id. Shown on the Ancestry step. */
export const ANCESTRY_PICKS: Record<string, PickDef[]> = {
  'awakened-animal': [{ key: 'size', label: 'Size', pick: { kind: 'list', options: ([['Tiny', 6], ['Small', 6], ['Medium', 8], ['Large', 10]] as [Size, number][])
    .map(([size, hp]) => ({ id: size.toLowerCase(), name: size, note: `${hp} Hit Points`, size, hp })) } }],
  automaton: [{ key: 'size', label: 'Size', pick: { kind: 'list', options: (['Medium', 'Small'] as Size[]).map((size) => ({ id: size.toLowerCase(), name: size, size, hp: 8 })) } }],
  surki: [{ key: 'magiphage', label: 'Magic you fed on as a larva (Magiphage)', pick: { kind: 'list', options: ['Arcane', 'Divine', 'Occult', 'Primal'].map((t) => ({ id: t, name: t })) } }],
};

/** Choices inside heritages, by heritage id: a cantrip cast as an innate spell, or an element that sets a resistance. */
export const HERITAGE_PICKS: Record<string, PickDef[]> = {
  'fey-touched-gnome': cantrip(['Primal'], 'Primal cantrip'),
  'wellspring-gnome': [
    { key: 'tradition', label: 'Tradition', pick: { kind: 'list', options: ['Arcane', 'Divine', 'Occult'].map((t) => ({ id: t, name: t })) } },
    { key: 'spell', label: 'Cantrip', pick: { kind: 'spell', traditions: [], ranks: [0], innate: true, traditionFrom: 'tradition' } }],
  'budding-speaker-centaur': [
    { key: 'tradition', label: 'Speaker', pick: { kind: 'list', options: [{ id: 'Divine', name: 'Faithspeaker', note: 'divine magic' }, { id: 'Primal', name: 'Greenspeaker', note: 'primal magic' }] } },
    { key: 'spell', label: 'Cantrip', pick: { kind: 'spell', traditions: [], ranks: [0], innate: true, traditionFrom: 'tradition' } }],
  'climbing-animal': [animalAttack()], 'flying-animal': [animalAttack()], 'running-animal': [animalAttack()], 'swimming-animal': [waterLife, animalAttack()],
  'mottle-coat-centaur': [{ key: 'terrain', label: 'Terrain', pick: { kind: 'list', options:
    ['Arctic', 'Desert', 'Forest', 'Mountain', 'Plains', 'Swamp'].map((t) => ({ id: t.toLowerCase(), name: t, note: '+1 to Hide, Sneak and Feint there' })) } }],
  'spellhorn-kobold': cantrip(['Arcane'], 'Arcane cantrip'), 'mage-automaton': cantrip(['Arcane'], 'Arcane cantrip'), 'plane-hopper-jotunborn': cantrip(['Occult'], 'Occult cantrip'),
  'sage-jotunborn': [additionalLore()],
  'sf-damaya-lashunta': [additionalLore()],
  'sf-urbanite-human': [{ key: 'lore', label: 'Lore of a city', pick: { kind: 'lore', example: 'e.g. Absalom Station' } }],
  'sf-stellar-nomad-kasatha': [{ key: 'lore', label: "Today's Lore", optional: true, pick: { kind: 'lore', temporary: true, example: 'e.g. Vesk' } }],
  'sf-dreamer-barathu': cantrip(['Occult'], 'Occult cantrip'),
  'elementheart-kobold': [{ key: 'element', label: 'Elemental benefactor', pick: { kind: 'list', options:
    ([['Air', 'cold'], ['Earth', 'electricity'], ['Fire', 'fire'], ['Metal', 'sonic'], ['Water', 'acid'], ['Wood', 'poison']] as const)
      .map(([name, type]) => ({ id: name.toLowerCase(), name, note: `${type} resistance`, damageType: type })) } }],
};

/** Choices that come with class features at a level, by class id. */
export const CLASS_PICKS: Record<string, PickDef[]> = {
  fighter: [
    { key: 'mastery', label: 'Fighter Weapon Mastery: weapon group', level: 5, pick: { kind: 'group' } },
    { key: 'legend', label: 'Weapon Legend: weapon group', level: 13, pick: { kind: 'group' } },
  ],
  monk: [
    { key: 'path1', label: 'Path to Perfection: save (master)', level: 7, pick: { kind: 'save', rank: 3 } },
    { key: 'path2', label: 'Second Path to Perfection: another save (master)', level: 11, pick: { kind: 'save', rank: 3, notFrom: ['path1'] } },
    { key: 'path3', label: 'Third Path to Perfection: one of those saves (legendary)', level: 15, pick: { kind: 'save', rank: 4, from: ['path1', 'path2'] } },
  ],
  // Starfinder solarian: the solar weapon's damage type, up to two traits (reach or two-hand count as both) and group.
  solarian: solarPicks('Solar weapon', SOLAR_TRAITS),
  champion: [{ key: 'devotion', label: 'Devotion spell', pick: { kind: 'deity', what: 'devotion' } },
    { key: 'blessing', label: 'Blessing of the Devoted', level: 3, pick: { kind: 'list', options: [
    { id: 'armament', name: 'Blessed Armament', note: 'a weapon gets a property rune and its critical specialization' },
    { id: 'shield', name: 'Blessed Shield', note: 'your shield gets reinforcing runes as you level' },
    { id: 'swiftness', name: 'Blessed Swiftness', note: '+5 ft. status bonus to Speed', speed: 5 }] } }],
};

/** A damage type to resist (see engine/resistances.ts). */
const resistPick = (types: (string | [string, string])[], label = 'Resistance to', optional = false): PickDef => ({ key: 'resist', label, optional, pick: { kind: 'list',
  options: types.map((t) => (Array.isArray(t) ? { id: t[0].toLowerCase(), name: t[0], note: t[1] } : { id: t.toLowerCase(), name: t })) } });

/** Choices inside feats, by feat name (Pathfinder and Starfinder feats with the same name share them). */
export const FEAT_PICKS: Record<string, PickDef[]> = {
  // War of Immortals and Battlecry!
  'Additional Ikon': [IKON_PICK],
  'Energized Spark': [{ key: 'spark', label: 'Trait', pick: { kind: 'list', options: energizedSpark(['Air', 'Cold', 'Earth', 'Electricity', 'Fire', 'Metal', 'Poison', 'Sonic', 'Vitality', 'Void', 'Water', 'Wood']) } }],
  'Methodical Magic': [1, 2].map((n) => dailyFrom(`spell-${n}`, `${n === 1 ? 'First' : 'Second'} spell`, 'Divine', ['Calm', 'Dispel Magic', 'Lock', 'Mending', 'Shape Wood', 'Translate'], 2)),
  "Officer's Education": [{ key: 'to-expert', label: 'Skill from trained to expert', pick: { kind: 'skill', need: 'trained' } },
    { key: 'feat', label: 'General feat', pick: { kind: 'feat', type: 'general', level: 'slot' } }, { key: 'language', label: 'Language', pick: { kind: 'text', placeholder: "a common language you don't know" } }],
  'Planar Resilience': [resistPick(['Cold', 'Fire'], "Today's resistance")],
  // Rage of Elements
  'Elemental Evolution': [{ key: 'evolution', label: 'Second Rage damage type', pick: { kind: 'list', options: [
    ...([['Cold', 'air or fire'], ['Poison', 'earth or wood'], ['Electricity', 'metal'], ['Acid', 'water']]).map(([t, note]) => ({ id: t.toLowerCase(), name: t, note })),
    ...['Bludgeoning', 'Piercing', 'Slashing'].map((t) => ({ id: t.toLowerCase(), name: t, note: 'if your element offered it' }))] } }],
  // Dark Archive
  'Progenitor Lore': [{ key: 'lore', label: 'Lore of the ancestry', pick: { kind: 'lore', example: 'e.g. Elf Lore, if your progenitor is an elf' } }],
  'Echo of the Fallen': [{ key: 'text', label: 'Weapon (chosen with your GM)', pick: { kind: 'weapon', categories: ['Martial'], advancedIfMartial: true } },
    { key: 'skill', label: 'Skill (chosen with your GM)', pick: { kind: 'skill' } }],
  "Thaumaturge's Demesne": [{ key: 'text', label: 'Demesne', optional: true, pick: { kind: 'text', placeholder: 'up to 2,000 square feet' } }],
  'Dream Magic': [dailyFrom('spell', 'Spell', 'Occult', ['Dream Message', 'Sleep'], 4)],
  // Guns & Gears
  'Automaton Armament': [{ key: 'attack', label: 'Armament', pick: { kind: 'list', options: [
    { id: 'claw', name: 'Claw', note: '1d4 slashing, agile and finesse', strikes: [{ name: 'Claw', damage: '1d4 S', traits: ['Agile', 'Finesse', 'Unarmed'] }] },
    { id: 'pincer', name: 'Pincer', note: '1d6 piercing, grapple', strikes: [{ name: 'Pincer', damage: '1d6 P', traits: ['Grapple', 'Unarmed'] }] }] } }],
  'Dongun Education': ['first', 'second'].map((n) => ({ key: n, label: `${n === 'first' ? 'First' : 'Second'} Lore`, pick: { kind: 'list', distinct: 'lore',
    options: ['Engineering', 'Explosive', 'Firearm'].map((x) => ({ id: x.toLowerCase(), name: `${x} Lore`, lore: `${x} Lore`, loreIncreases: [2, 7, 15] })) } })),
  'Magical Resistance': [resistPick(['Cold', 'Electricity', 'Sonic'])],
  'Core Attunement': [dailySpell('spell-1', '1st-rank spell', ['Arcane'], 1), { key: 'spell-2', label: '1st- or 2nd-rank spell', pick: { kind: 'spell', traditions: ['Arcane'], ranks: [1, 2], perDay: 1, innate: true } }],
  'Boost Modulation': [1, 2].map((n) => ({ key: `boost-${n}`, label: `${n === 1 ? 'First' : 'Second'} extra offensive boost`,
    pick: { kind: 'list', distinct: 'boost', options: BOOST_TYPES.map((t) => ({ id: t.toLowerCase(), name: t })) } })),
  'Dual-Form Weapon': [{ key: 'text', label: 'Second form', pick: { kind: 'weapon', build: true } }],
  "Shooter's Camouflage": [{ key: 'terrain', label: 'Terrain', pick: { kind: 'list', options: [{ id: 'natural', name: 'Natural' }, { id: 'urban', name: 'Urban' }] } }],
  'Multitalented': [{ key: 'feat', label: 'Multiclass dedication feat', pick: { kind: 'feat', type: 'class', level: 2, dedication: 'multiclass' } }],
  'Nephilim Resistance': [resistPick(['Acid', 'Cold', 'Electricity', 'Fire', 'Sonic'])],
  // Set by the dragon; an adamantine dragon's bludgeoning lets you pick an energy type instead.
  'Draconic Resistance': [resistPick([['Fire', 'diabolic or adamantine dragon'], ['Force', 'fortune dragon'], ['Mental', 'mirage or omen dragon'], ['Poison', 'conspirator or horned dragon'], ['Spirit', 'empyreal dragon'],
    ['Acid', 'adamantine dragon'], ['Cold', 'adamantine dragon'], ['Electricity', 'adamantine dragon'], ['Sonic', 'adamantine dragon']], "Your dragon's damage type")],
  'Molecular Modification': [resistPick(['Acid', 'Bludgeoning', 'Cold', 'Electricity', 'Fire', 'Piercing', 'Poison', 'Slashing', 'Sonic'])],
  'Bloodline Mutation': [resistPick(['Acid', 'Cold', 'Electricity', 'Fire', 'Sonic', 'Void'], 'Resistance 20 (if you chose that)', true)],
  'Skill Training': [skillTraining()],
  'Natural Skill': [skillTraining('First skill'), { key: 'skill2', label: 'Second skill', pick: { kind: 'skill', trains: true } }],
  Assurance: [{ key: 'skill', label: 'Skill', pick: { kind: 'skill', need: 'trained' } }],
  'Domain Initiate': [domainPick()],
  "Deity's Domain": [domainPick()],
  'Advanced Domain': [{ key: 'domain', label: 'Domain', pick: { kind: 'deity', what: 'advanced' } }],
  "Advanced Deity's Domain": [{ key: 'domain', label: 'Domain', pick: { kind: 'deity', what: 'advanced' } }],
  'Additional Lore': [additionalLore()],
  'Gnome Obsession': [additionalLore('Lore you are obsessed with')],
  Fixation: [additionalLore('Lore you are fixated on', 'e.g. Spaghettification')],
  'Nephilim Lore': [additionalLore("Lore of your lineage's plane", 'e.g. Heaven')],
  'Unliving Memories': [additionalLore('Lore of a plane of your afterlife', 'e.g. Nirvana')],
  'Lizardfolk Lore': [{ key: 'lore', label: 'Lore skill', pick: { kind: 'list', options: ['Astrology Lore', 'Lizardfolk Lore'].map((l) => ({ id: l, name: l, lore: l, loreIncreases: [3, 7, 15] })) } }],
  'Ancestral Longevity': [skillToday],
  'Expert Longevity': [{ key: 'today', label: "Today's expert skill (one you're trained in)", optional: true, pick: { kind: 'skill', temporary: 2 } }],
  'Flexible Studies': [skillToday],
  'Memory Recovery': [skillToday],
  Historian: [{ key: 'lore', label: 'Lore skill', pick: { kind: 'lore' } }],
  'Canny Acumen': [{ key: 'save', label: 'Save or Perception', pick: { kind: 'save', perception: true, rank: 2, at: [{ level: 17, rank: 3 }] } }],
  'Natural Ambition': [{ key: 'feat', label: '1st-level class feat', pick: { kind: 'feat', type: 'class', level: 1 } }],
  'General Training': [{ key: 'feat', label: '1st-level general feat', pick: { kind: 'feat', type: 'general', level: 1 } }],
  'Ancestral Paragon': [{ key: 'feat', label: '1st-level ancestry feat', pick: { kind: 'feat', type: 'ancestry', level: 1 } }],
  'Adopted Ancestry': [{ key: 'ancestry', label: 'Ancestry', pick: { kind: 'ancestry' } }],
  'Advanced Weapon Training': [{ key: 'group', label: 'Weapon group', pick: { kind: 'group' } }],
  'Surki Weapon Familiarity': [{ key: 'weapon', label: 'Axe or hammer you also know', pick: { kind: 'weapon', groups: ['Axe', 'Hammer'], common: true, effect: 'familiar' } }],
  'Tengu Weapon Familiarity': [{ key: 'weapon', label: "Today's sword (one you own)", optional: true, pick: { kind: 'weapon', groups: ['Sword'], effect: 'familiar' } }],
  'Gird Champion': [{ key: 'weapon', label: 'Your favored weapon', pick: { kind: 'weapon', effect: 'simple' } }],
  'Verdant Weapon': [{ key: 'weapon', label: "Your seed's weapon (no metal or moving parts)", optional: true, pick: { kind: 'weapon', categories: ['Simple', 'Martial'], known: true, build: true, notGroups: ['Firearm', 'Crossbow'] } }],
  'Terrain Expertise': [{ key: 'terrain', label: 'Terrain', pick: { kind: 'list', options: ['Aquatic', 'Arctic', 'Desert', 'Forest', 'Mountain', 'Plains', 'Sky', 'Space', 'Swamp', 'Underground'].map((t) => ({ id: t.toLowerCase(), name: t, note: '+1 circumstance to Survival there' })) } }],
  'Favored Prey': [{ key: 'prey', label: 'Favored prey', pick: { kind: 'list', options: [
    { id: 'animals', name: 'Animals' }, { id: 'beasts', name: 'Beasts' }, { id: 'dragons', name: 'Dragons' }, { id: 'fungi-plants', name: 'Fungi and plants' }] } }],
  'Multifarious Muse': [{ key: 'muse', label: 'Second muse', pick: { kind: 'list', options: [
    { id: 'enigma', name: 'Enigma' }, { id: 'maestro', name: 'Maestro' }, { id: 'polymath', name: 'Polymath' }, { id: 'warrior', name: 'Warrior' }, { id: 'zoophonia', name: 'Zoophonia', source: HOTW }] } }],
  'Hold Mark': [{ key: 'mark', label: 'Emblem', pick: { kind: 'list', options: [
    { id: 'burning-sun', name: 'Burning Sun', note: 'Diplomacy; +1 status to saves vs arcane spells', trains: 'Diplomacy' },
    { id: 'deaths-head', name: "Death's Head", note: 'Survival; +1 status to saves vs primal spells', trains: 'Survival' },
    { id: 'defiled-corpse', name: 'Defiled Corpse', note: 'Religion; +1 status to saves vs divine spells', trains: 'Religion' },
    { id: 'empty-hand', name: 'Empty Hand', note: 'Intimidation; +1 status to saves vs occult spells', trains: 'Intimidation' }] } }],
  'War Conditioning': [{ key: 'move', label: 'Speed', pick: { kind: 'list', options: [
    { id: 'climb', name: 'Climb Speed 20 feet', movement: 'Climb Speed 20 feet' }, { id: 'swim', name: 'Swim Speed 20 feet', movement: 'Swim Speed 20 feet' }] } }],
  'Brutal Anatomy': [{ key: 'attack', label: 'Unarmed attack', pick: { kind: 'list', options: [
    { id: 'claw', name: 'Claw', note: '1d6 slashing, agile, finesse', strikes: [{ name: 'Claw', damage: '1d6 S', traits: ['Agile', 'Finesse', 'Unarmed', 'Vesk'] }] },
    { id: 'jaws', name: 'Jaws', note: '1d6 piercing, grapple', strikes: [{ name: 'Jaws', damage: '1d6 P', traits: ['Grapple', 'Unarmed', 'Vesk'] }] },
    { id: 'tail', name: 'Tail', note: '1d6 bludgeoning, sweep, trip', strikes: [{ name: 'Tail', damage: '1d6 B', traits: ['Sweep', 'Trip', 'Unarmed', 'Vesk'] }] }] } }],
  Predatory: [{ key: 'attack', label: 'Unarmed attack', pick: { kind: 'list', options: [
    { id: 'claw', name: 'Claw', note: '1d6 slashing, agile, finesse', strikes: [{ name: 'Claw', damage: '1d6 S', traits: ['Agile', 'Finesse', 'Pahtra', 'Unarmed'] }] },
    { id: 'jaws', name: 'Jaws', note: '1d6 piercing, finesse, grapple', strikes: [{ name: 'Jaws', damage: '1d6 P', traits: ['Finesse', 'Grapple', 'Pahtra', 'Unarmed'] }] }] } }],
  'Linguistic Prodigy': [{ key: 'languages', label: 'Two languages', pick: { kind: 'text', placeholder: 'e.g. Vesk, Ysoki' } }],
  'Twin Weapons': solarPicks('Second solar weapon', TWIN_SOLAR_TRAITS),
  'Fuse Stance': [{ key: 'stances', label: 'Two stances and the new name', pick: { kind: 'text', placeholder: 'e.g. Mountain + Crane = Crane on the Peak' } }],
  // Innate spells from ancestry feats.
  'First World Magic': cantrip(['Primal']),
  'Otherworldly Magic': cantrip(['Arcane']),
  'Psychic Talent': cantrip(['Occult']),
  'Bone Magic': [{ key: 'tradition', label: 'Tradition', pick: { kind: 'list', options: [{ id: 'Occult', name: 'Occult' }, { id: 'Primal', name: 'Primal' }] } },
    { key: 'spell', label: 'Cantrip', pick: { kind: 'spell', traditions: ['Occult', 'Primal'], ranks: [0], innate: true, traditionFrom: 'tradition' } }],
  'Adapted Cantrip': [{ key: 'spell', label: 'Cantrip from another tradition', pick: { kind: 'spell', traditions: 'other', ranks: [0] } }],
  'Adaptive Adept': [{ key: 'spell', label: 'Cantrip or 1st-rank spell (same tradition as Adapted Cantrip)', pick: { kind: 'spell', traditions: 'adapted', ranks: [0, 1], noHeighten: true } }],
  'Otherworldly Acumen': [dailySpell('spell', '2nd-rank spell (once per day)', ['Arcane', 'Divine', 'Occult', 'Primal'], 2)],
  'Evolved Spellhorn': [dailySpell('spell1', '1st-rank arcane spell (once per day)', ['Arcane'], 1), dailySpell('spell2', '2nd-rank arcane spell (once per day)', ['Arcane'], 2)],
  'Resplendent Spellhorn': [dailySpell('spell1', '3rd-rank arcane spell (once per day)', ['Arcane'], 3), dailySpell('spell2', '4th-rank arcane spell (once per day)', ['Arcane'], 4)],
  'Psychic Master': [dailySpell('spell', '2nd-rank occult spell (once per day)', ['Occult'], 2)],
  'Psychic Mastery': [dailySpell('spell', '2nd-rank occult spell (once per day)', ['Occult'], 2)],
  'Psychic Paragon': [dailySpell('spell', '6th-rank occult spell (once per day)', ['Occult'], 6)],
  'Extraplanar Supplication': [dailyFrom('spell', 'Bless or bane (once per day)', 'Divine', ['Bless', 'Bane'], 1)],
  'Celestial Magic': ['First', 'Second'].map((n, i) => dailyFrom(`spell${i + 1}`, `${n} spell (once per day)`, 'Divine',
    ['Clear Mind', 'Everlight', 'Humanoid Form', 'Revealing Light', 'Share Life', 'Sure Footing'], 2)),
  'Fiendish Magic': ['First', 'Second'].map((n, i) => dailyFrom(`spell${i + 1}`, `${n} spell (once per day)`, 'Divine',
    ['Disguise Magic', 'False Vitality', 'Invisibility', 'See the Unseen', 'Shatter', 'Paranoia'], 2)),
  // Every coven's spells, then the ones the listed hags add, up to 4th rank.
  'Hag Magic': [dailyFrom('spell', 'Coven spell (once per day)', 'Occult', ['Augury', 'Charm', 'Clairaudience', 'Clairvoyance', 'Dream Message', 'Illusory Disguise',
    'Nightmare', 'Earthbind', 'Humanoid Form', 'Water Walk', 'Honeyed Words', "Outcast's Curse"], 4)],
  'Summon Nephilim Kin': [dailyFrom('spell', 'Summoning spell (once per day)', 'Divine', ['Summon Celestial', 'Summon Fiend', 'Summon Monitor'], 5)],
  'Expansive Verse': today("Today's 2nd-rank occult spell (once per day)", { traditions: ['Occult'], ranks: [2], innate: true, perDay: 1 }),
  // Howl of the Wild ancestry feats.
  'Awakened Magic': cantrip(['Primal']),
  'Pantheon Magic': cantrip(['Divine']),
  'Sequestered Spell': cantrip('magiphage', 'Cantrip of the magic you fed on'),
  'Apprentice Sea Witch': [dailyFrom('spell', 'Spell (once per day)', 'Primal', ['Create Water', 'Hydraulic Push'], 1)],
  'Tooth and Claw': [animalAttack('Second animal attack')],
  'Natural Senses': [{ key: 'sense', label: 'Sense', pick: { kind: 'list', options: [
    { id: 'darkvision', name: 'Darkvision', sense: 'Darkvision' }, { id: 'echolocation', name: 'Echolocation', note: 'precise hearing, 10 feet', sense: 'Echolocation 10 ft' },
    { id: 'low-light', name: 'Low-light vision', sense: 'Low-Light Vision' }, { id: 'scent', name: 'Scent', note: 'imprecise, 30 feet', sense: 'Imprecise scent 30 ft' },
    { id: 'tremorsense', name: 'Tremorsense', note: 'imprecise, 30 feet', sense: 'Imprecise tremorsense 30 ft' }] } }],
  'Learn by Watching': [{ key: 'skill', label: 'Skill', pick: { kind: 'skill', trains: true, only: ['Crafting', 'Medicine', 'Performance'] } }],
  'Artisanal Crafter': [{ key: 'specialty', label: 'Specialty Crafting', pick: { kind: 'list', options: ['Blacksmithing', 'Leatherworking', 'Stonemasonry'].map((n) => ({ id: n.toLowerCase(), name: n, note: '+1 to Craft these' })) } }],
  // The divine forms are spells from books the app doesn't have, so this is only written down.
  'Merge with the Source': [{ key: 'form', label: 'Form spell (once per day, 7th rank)', pick: { kind: 'list', options: [...['Angel', 'Daemon', 'Demon', 'Devil'].map((n) => [n, 'Faithspeaker, divine']),
    ...['Elemental', 'Plant'].map((n) => [n, 'Greenspeaker, primal'])].map(([n, note]) => ({ id: n.toLowerCase(), name: `${n} Form`, note })) } }],
  'Late Awakener': [{ key: 'heritage', label: 'Awakened animal heritage', pick: { kind: 'list', options: [
    { id: 'climbing-animal', name: 'Climbing Animal', movement: 'Climb Speed 20 ft' }, { id: 'flying-animal', name: 'Flying Animal', note: 'no damage from falling' },
    { id: 'running-animal', name: 'Running Animal', note: 'Speed 30 feet', land: 30 }, { id: 'aquatic-animal', name: 'Swimming Animal (aquatic)', movement: 'Swim Speed 30 ft', land: 0 },
    { id: 'water-dwelling-animal', name: 'Swimming Animal (water-dwelling)', movement: 'Swim Speed 20 ft' }] } }, animalAttack()],
  'Secondary Adaptation': [{ key: 'heritage', label: 'Second surki heritage', pick: { kind: 'list', options: [
    { id: 'breaker-surki', name: 'Breaker Surki', note: 'claw 1d4 slashing', strikes: [{ name: 'Claw', damage: '1d4 S', traits: ['Agile', 'Finesse', 'Unarmed', 'Versatile B'] }] },
    { id: 'elytron-surki', name: 'Elytron Surki', note: 'no damage from falling' }, { id: 'hardshell-surki', name: 'Hardshell Surki', note: 'carapace armor' }, { id: 'lantern-surki', name: 'Lantern Surki', note: 'sheds light' }] } }],
  // More spells for spellcasters.
  'Cantrip Expansion': ['First', 'Second'].map((n, i) => ({ key: `spell${i + 1}`, label: `${n} extra cantrip`, pick: { kind: 'spell', traditions: 'own', ranks: [0] } })),
  'Deep Lore': oneOfEachRank,
  'Greater Mental Evolution': oneOfEachRank,
  'Mysterious Repertoire': [{ key: 'spell', label: 'Spell from another tradition', pick: { kind: 'spell', traditions: 'other', ranks: 'castable', notOwn: true } }],
  'Multiverse Magic': [{ key: 'other-spell', label: 'Spell from another tradition', pick: { kind: 'spell', traditions: 'other', ranks: 'castable', notOwn: true } }],
  'Esoteric Polymath': today("Today's spell from your book", {}),
  'Arcane Evolution': [skillTraining(), ...today("Today's spell from your book", {})],
  'Occult Evolution': [skillTraining(), ...today("Today's mental spell", { traditions: ['Occult'], trait: 'Mental' })],
  'Data Bond': today("Today's bond spell", { only: ['Instant Virus', 'Mending', 'Summon Construct', 'Summon Robot'] }),
  'Life Bond': today("Today's bond spell", { only: ['Summon Animal', 'Summon Elemental', 'Summon Fey', 'Summon Plant or Fungus'] }),
  'Crossblooded Evolution': [{ key: 'bloodline', label: 'Second bloodline', pick: { kind: 'subclass', classId: 'sorcerer', group: 'bloodline' } }],
  'Greater Crossblooded Evolution': ['First', 'Second', 'Third'].map((n, i) =>
    ({ key: `spell${i + 1}`, label: `${n} gift from your second bloodline`, optional: i > 0, pick: { kind: 'spell', traditions: [], ranks: [], source: 'crossblood', atTop: true } })),
  'Spell Mastery': ['First', 'Second', 'Third', 'Fourth'].map((n, i) =>
    ({ key: `spell${i + 1}`, label: `${n} mastered spell`, pick: { kind: 'spell', traditions: 'own', ranks: [1, 2, 3, 4, 5, 6, 7, 8, 9], use: 'mastered', differentRanks: true } })),
  'Rites of Convocation': [{ key: 'spell', label: 'Summon spell', pick: { kind: 'spell', traditions: 'own', ranks: 'castable', named: 'Summon ', use: 'note' } }],
  // Focus spells of your choice.
  'Basic Lesson': lessonPick(BASIC_LESSONS),
  'Greater Lesson': lessonPick([...GREATER_LESSONS, ...BASIC_LESSONS]),
  'Major Lesson': lessonPick([...MAJOR_LESSONS, ...GREATER_LESSONS, ...BASIC_LESSONS]),
  'Initiate Warden': focusSpell('Ranger', 'Warden spell', ['Gravity Weapon', 'Heal Companion', 'Magic Hide', 'Distracting Decoy', 'Keen Smell', 'Slime Spit']),
  'Advanced Warden': focusSpell('Ranger', 'Warden spell', ['Animal Feature', 'Enlarge Companion', "Hunter's Luck", 'Soothing Mist', 'Canopy Crawler', 'Imitate Fauna']),
  'Masterful Warden': focusSpell('Ranger', 'Warden spell', ['Ephemeral Tracking', "Ranger's Bramble", 'Threatening Mimicry', 'Warning Stripes']),
  'Peerless Warden': focusSpell('Ranger', 'Warden spell', ["Hunter's Vision", 'Terrain Transposition', 'Gluttonous Growth', 'Pack Breaker', 'Pulverizing Wake']),
  'Qi Spells': focusSpell('Monk', 'Qi spell', ['Inner Upheaval', 'Qi Rush']),
  'Advanced Qi Spells': focusSpell('Monk', 'Qi spell', ['Qi Blast', 'Shrink the Span']),
  'Master Qi Spells': focusSpell('Monk', 'Qi spell', ["Medusa's Wrath", 'Touch of Death']),
  'Grandmaster Qi Spells': focusSpell('Monk', 'Qi spell', ['Embrace Nothingness', 'Qi Form']),
  'Order Magic': focusFrom('Druid', "Another order's spell", 'order'),
  'Domain Acumen': focusFrom('Oracle', 'Domain spell', 'mystery-domain'),
  'Domain Fluency': focusFrom('Oracle', 'Advanced domain spell', 'mystery-domain-advanced'),
  'Diverse Mystery': focusFrom('Oracle', 'Revelation spell', 'mystery'),
  'Paradoxical Mystery': focusFrom('Oracle', "Today's domain or revelation spell", 'paradox', true),
  'New Epiphany': focusFrom('Mystic', 'Epiphany spell', 'connection'),
  'Syncretic Epiphany': focusFrom('Mystic', 'Advanced epiphany spell', 'connection-advanced'),
};

/** Attribute each save uses, for the save picker. */
export const SAVE_ATTRIBUTE: Record<string, Attribute> = { fortitude: 'con', reflex: 'dex', will: 'wis', perception: 'wis' };

const specialty = (names: string[], what: string): PickDef[] =>
  [{ key: 'specialty', label: 'Specialty', pick: { kind: 'list', options: names.map((n) => ({ id: n.toLowerCase(), name: n, note: what })) } }];
const terrainStalker: PickDef[] = [{ key: 'terrain', label: 'Terrain', pick: { kind: 'list', options: ['Rubble', 'Snow', 'Underbrush'].map((t) => ({ id: t.toLowerCase(), name: t })) } }];

// Feats in both games whose choice is only a note on the sheet.
Object.assign(FEAT_PICKS, {
  'Specialty Crafting': specialty(['Alchemy', 'Artistry', 'Blacksmithing', 'Bookmaking', 'Glassmaking', 'Leatherworking', 'Pottery', 'Shipbuilding', 'Stonemasonry', 'Tailoring', 'Weaving', 'Woodworking'], '+1 to Craft these'),
  'Virtuosic Performer': specialty(['Acting', 'Comedy', 'Dance', 'Keyboards', 'Oratory', 'Percussion', 'Singing', 'Strings', 'Winds'], '+1 to Perform'),
  'Terrain Stalker': terrainStalker,
  'Unconventional Weaponry': [{ key: 'weapon', label: 'Weapon', pick: { kind: 'weapon', categories: ['Simple', 'Martial'], cultural: true, advancedIfMartial: true, effect: 'familiar' } }],
} satisfies Record<string, PickDef[]>);

/** Starfinder feats whose choices differ from a Pathfinder feat of the same name, or that only Starfinder has. */
export const SF_FEAT_PICKS: Record<string, PickDef[]> = {
  'Specialty Crafting': specialty(['Armorsmithing', 'Artistry', 'Automotives', 'Chemicals', 'Computer', 'Engineering', 'Gunsmithing', 'Life Science', 'Robotics', 'Textiles'], '+1 to Craft these'),
  'Virtuosic Performer': specialty(['Acting', 'Comedy', 'Dance', 'Keyboards', 'Oratory', 'Percussion', 'Singing', 'Strings', 'Synths', 'Winds'], '+1 to Perform'),
  'Advanced General Training': [{ key: 'feat', label: 'General feat (7th level or lower)', pick: { kind: 'feat', type: 'general', level: 7 } }],
  'Automatic Knowledge': [{ key: 'skill', label: 'Skill (expert, with Assurance)', pick: { kind: 'skill', need: 'trained' } }],
  'Convergent Evolution': [
    { key: 'ancestry-1', label: 'Ancestry', pick: { kind: 'ancestry' } },
    { key: 'ancestry-2', label: 'Second ancestry', optional: true, pick: { kind: 'ancestry' } },
    { key: 'ancestry-3', label: 'Third ancestry', optional: true, pick: { kind: 'ancestry' } },
    { key: 'feat', label: 'Ancestry feat (5th level or lower)', pick: { kind: 'feat', type: 'ancestry', level: 5 } },
  ],
  'Death-Touched Caster': [{ key: 'spell', label: 'Cantrip', pick: { kind: 'spell', traditions: ['Divine'], ranks: [0], innate: true, only: ['Vitality Lash', 'Void Warp'] } }],
  'Overwhelming Shot': [{ key: 'type', label: 'Damage type', pick: { kind: 'list', options:
    ['Acid', 'Bludgeoning', 'Cold', 'Electricity', 'Fire', 'Mental', 'Piercing', 'Poison', 'Slashing', 'Sonic'].map((t) => ({ id: t.toLowerCase(), name: t })) } }],
  'Unleash Pneuma': [{ key: 'type', label: 'Damage type', pick: { kind: 'list', options: [{ id: 'vitality', name: 'Vitality' }, { id: 'void', name: 'Void' }] } }],
  'Xenodruid Bond': [{ key: 'order', label: 'Xenodruid order', pick: { kind: 'list', options: [
    { id: 'animal', name: 'Animal', note: 'Animal Lore; pest form, animal form, carcinization', lore: 'Animal Lore', spells: { 1: 'Pest Form', 2: 'Animal Form', 5: 'Carcinization' } },
    { id: 'plant', name: 'Plant', note: 'Plant Lore; summon plant or fungus, verdant code, plant form', lore: 'Plant Lore', spells: { 1: 'Summon Plant or Fungus', 2: 'Verdant Code', 5: 'Plant Form' } },
    { id: 'viral', name: 'Viral', note: 'Genealogy Lore; detect poison, instant virus, toxic cloud', lore: 'Genealogy Lore', spells: { 1: 'Detect Poison', 2: 'Instant Virus', 5: 'Toxic Cloud' } },
  ] } }],
  'Adapted Augmentations': [{ key: 'item', label: 'Augmentation', pick: { kind: 'text', placeholder: 'a common augmentation, item level 1 or less' } }],
  'Augmented Body': [{ key: 'item', label: 'Augmentation', pick: { kind: 'text', placeholder: 'an augmentation up to your level' } }],
};

// Archetype feats. Devout Blessing offers the champion's blessings.
Object.assign(FEAT_PICKS, ARCHETYPE_PICKS, {
  'Devout Blessing': [{ ...CLASS_PICKS.champion[1], level: undefined }],
  'Solar Weapon Customization': [
    { key: 'solar-trait-1', label: 'Solar weapon trait', pick: { kind: 'list', options: APPRENTICE_SOLAR_TRAITS } },
    { key: 'solar-trait-2', label: 'Second trait (reach and two-hand replace both)', level: 6, optional: true, pick: { kind: 'list', options: SOLAR_TRAITS } },
  ],
} satisfies Record<string, PickDef[]>);

/** The picks for a feat: the Starfinder version when it is a Starfinder feat. */
export const picksForFeat = (f: { name: string; source?: string } | undefined): PickDef[] =>
  !f ? [] : (f.source?.startsWith('sf-') ? SF_FEAT_PICKS[f.name] : undefined) ?? FEAT_PICKS[f.name] ?? [];

/** An apprentice solarian's weapon: the same choices, with one trait instead of two. */
export const APPRENTICE_SOLAR_PICKS: PickDef[] = CLASS_PICKS.solarian.filter((d) => d.key !== 'solar-trait-2')
  .map((d) => (d.key === 'solar-trait-1' ? { ...d, pick: { kind: 'list', options: APPRENTICE_SOLAR_TRAITS } } : d));
