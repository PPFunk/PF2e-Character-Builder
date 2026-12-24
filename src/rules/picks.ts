// Choices made inside an ability or feat: a dragon instinct's dragon, Assurance's skill, Natural Ambition's
// class feat, a monk's path to perfection... Each entry says what to pick; engine/picks.ts makes the pick
// count (trained skills, strikes, proficiency ranks, innate spells, damage types).
// Hand-written from the Player Core, Player Core 2 and Starfinder Player Core text on Archives of Nethys.
import type { Attribute, Skill } from './types';
import type { SlotType } from '../engine/character';
import { ARCHETYPE_PICKS } from './archetypes';

/** One option in a list. The optional fields are what picking it does. */
export interface PickOption {
  id: string; name: string; note?: string;
  /** Become trained in this skill. */
  trains?: Skill;
  /** Gain this movement, e.g. "climb Speed 20 feet". */
  movement?: string;
  /** Unarmed attacks gained. `rage` = only while raging (animal instinct). */
  strikes?: { name: string; damage: string; traits: string[]; rage?: boolean }[];
  /** Damage type for the barbarian's draconic rage. */
  damageType?: string;
  /** Status bonus to Speed (champion's blessed swiftness). */
  speed?: number;
  /** Become trained in this Lore (Xenodruid Bond). */
  lore?: string;
  /** Spells added to your repertoire as signature spells, by rank (Xenodruid Bond). */
  spells?: Record<number, string>;
}

export type PickKind =
  /** A skill. `trains`: you become trained in it. `need`: only skills you're already trained in (Assurance). */
  | { kind: 'skill'; trains?: boolean; need?: 'trained' | 'expert'; only?: Skill[] }
  /** A Lore skill you name; you become trained. `increases`: levels with a free extra increase to it (Additional Lore). */
  | { kind: 'lore'; increases?: number[] }
  /** A save (or Perception) that goes up: Canny Acumen, monk paths. */
  | { kind: 'save'; perception?: boolean; rank: number; at?: { level: number; rank: number }[]; /** Only saves picked here before. */ from?: string[]; /** Not a save picked here. */ notFrom?: string[]; /** Only saves that already have this rank. */ need?: number }
  | { kind: 'list'; options: PickOption[] }
  /** A weapon group (fighter weapon mastery, Advanced Weapon Training). */
  | { kind: 'group' }
  /** An ancestry (Adopted Ancestry): its ancestry feats open up. */
  | { kind: 'ancestry' }
  /** A spell you can cast as an innate spell. `traditions`: lists to pick from; 'other' = not your class's own. */
  | { kind: 'spell'; traditions: string[] | 'other'; ranks: number[]; perDay?: number; innate?: boolean; /** Take the tradition from another pick of this feat. */ traditionFrom?: string; /** Only these spells (by name). */ only?: string[] }
  /** A feat of a type and level (Natural Ambition, General Training, Ancestral Paragon). */
  | { kind: 'feat'; type: SlotType; /** 'slot': the level of the slot this feat is in; 'half': half of that. */ level: number | 'slot' | 'half'; trait?: string;
      /** A feat of this class, whatever class the character is (Basic Maneuver). */ of?: string; /** An archetype's dedication feat (Social Purview), or only a multiclass one (Multitalented). */ dedication?: 'any' | 'multiclass' }
  /** An option of another class's subclass, picked with its dedication feat (a muse, a bloodline...). */
  | { kind: 'subclass'; classId: string; group: string }
  /** Something from the character's deity: a domain (initial domain spell), an advanced domain spell from a
   *  domain already picked, or a champion's devotion spell. */
  | { kind: 'deity'; what: 'domain' | 'advanced' | 'devotion' }
  /** Anything else: the player writes it down. */
  | { kind: 'text'; placeholder: string };

export interface PickDef { key: string; label: string; pick: PickKind; /** Unlocks at this level (class features). */ level?: number; /** May be left empty. */ optional?: boolean }

const skillTraining = (label = 'Skill'): PickDef => ({ key: 'skill', label, pick: { kind: 'skill', trains: true } });
const cantrip = (traditions: string[] | 'other', label = 'Cantrip'): PickDef[] => [{ key: 'spell', label, pick: { kind: 'spell', traditions, ranks: [0], innate: true } }];
const dailySpell = (key: string, label: string, traditions: string[], rank: number): PickDef =>
  ({ key, label, pick: { kind: 'spell', traditions, ranks: [rank], perDay: 1, innate: true } });

const animal = (id: string, name: string, attacks: [string, string, string[]][]): PickOption => ({
  id, name, note: attacks.map(([n, d]) => `${n} ${d}`).join(', '),
  strikes: attacks.map(([n, d, t]) => ({ name: n, damage: d, traits: [...t, 'Unarmed'], rage: true })),
});
const dragon = (id: string, name: string, tradition: string, type: string): PickOption =>
  ({ id, name, note: `${tradition}, ${type} breath`, damageType: type.toLowerCase() });

/** Choices inside subclass options, by option id. */
/** Traits a solarian can give their solar weapon. Reach and Two-Hand take both trait choices. */
export const SOLAR_TRAITS: PickOption[] = [
  ...['Disarm', 'Free-Hand', 'Grapple', 'Nonlethal', 'Parry', 'Shove', 'Sweep', 'Trip'].map((t) => ({ id: t, name: t })),
  { id: 'Versatile B', name: 'Versatile B' }, { id: 'Versatile P', name: 'Versatile P' }, { id: 'Versatile S', name: 'Versatile S' },
  { id: 'Reach', name: 'Reach', note: 'counts as both traits' }, { id: 'Two-Hand d10', name: 'Two-Hand 1d10', note: 'counts as both traits' },
];

/** Solar weapon traits that count as one: all an apprentice solarian can pick from. */
export const APPRENTICE_SOLAR_TRAITS = SOLAR_TRAITS.filter((t) => !t.note);

const domainPick = (label = 'Domain'): PickDef => ({ key: 'domain', label, pick: { kind: 'deity', what: 'domain' } });

export const SUBCLASS_PICKS: Record<string, PickDef[]> = {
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
  ] } }],
  'instinct-dragon': [{ key: 'dragon', label: 'Dragon type', pick: { kind: 'list', options: [
    dragon('adamantine', 'Adamantine', 'Primal', 'Bludgeoning'), dragon('conspirator', 'Conspirator', 'Occult', 'Poison'),
    dragon('diabolic', 'Diabolic', 'Divine', 'Fire'), dragon('empyreal', 'Empyreal', 'Divine', 'Spirit'),
    dragon('fortune', 'Fortune', 'Arcane', 'Force'), dragon('horned', 'Horned', 'Primal', 'Poison'),
    dragon('mirage', 'Mirage', 'Arcane', 'Mental'), dragon('omen', 'Omen', 'Occult', 'Mental'),
  ] } }],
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

/** Choices inside heritages, by heritage id. */
export const HERITAGE_PICKS: Record<string, PickDef[]> = {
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
  solarian: [
    { key: 'solar-damage', label: 'Solar weapon damage', pick: { kind: 'list', options: [
      { id: 'B', name: 'Bludgeoning' }, { id: 'P', name: 'Piercing' }, { id: 'S', name: 'Slashing' }] } },
    { key: 'solar-trait-1', label: 'Solar weapon trait', optional: true, pick: { kind: 'list', options: SOLAR_TRAITS } },
    { key: 'solar-trait-2', label: 'Second trait', optional: true, pick: { kind: 'list', options: SOLAR_TRAITS } },
    { key: 'solar-group', label: 'Solar weapon group', optional: true, pick: { kind: 'list', options:
      ['Axe', 'Brawling', 'Club', 'Flail', 'Hammer', 'Knife', 'Pick', 'Polearm', 'Spear', 'Sword'].map((g) => ({ id: g, name: g })) } },
  ],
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
  'Multitalented': [{ key: 'feat', label: 'Multiclass dedication feat', pick: { kind: 'feat', type: 'class', level: 2, dedication: 'multiclass' } }],
  'Nephilim Resistance': [resistPick(['Acid', 'Cold', 'Electricity', 'Fire', 'Sonic'])],
  // Set by the dragon; an adamantine dragon's bludgeoning lets you pick an energy type instead.
  'Draconic Resistance': [resistPick([['Fire', 'diabolic or adamantine dragon'], ['Force', 'fortune dragon'], ['Mental', 'mirage or omen dragon'], ['Poison', 'conspirator or horned dragon'], ['Spirit', 'empyreal dragon'],
    ['Acid', 'adamantine dragon'], ['Cold', 'adamantine dragon'], ['Electricity', 'adamantine dragon'], ['Sonic', 'adamantine dragon']], "Your dragon's damage type")],
  'Molecular Modification': [resistPick(['Acid', 'Bludgeoning', 'Cold', 'Electricity', 'Fire', 'Piercing', 'Poison', 'Slashing', 'Sonic'])],
  'Bloodline Mutation': [resistPick(['Acid', 'Cold', 'Electricity', 'Fire', 'Sonic', 'Void'], 'Resistance 20 (if you chose that)', true)],
  'Skill Training': [skillTraining()],
  'Natural Skill': [skillTraining('First skill'), { key: 'skill2', label: 'Second skill', pick: { kind: 'skill', trains: true } }],
  'Arcane Evolution': [skillTraining()],
  'Occult Evolution': [skillTraining()],
  Assurance: [{ key: 'skill', label: 'Skill', pick: { kind: 'skill', need: 'trained' } }],
  'Domain Initiate': [domainPick()],
  "Deity's Domain": [domainPick()],
  'Advanced Domain': [{ key: 'domain', label: 'Domain', pick: { kind: 'deity', what: 'advanced' } }],
  "Advanced Deity's Domain": [{ key: 'domain', label: 'Domain', pick: { kind: 'deity', what: 'advanced' } }],
  'Additional Lore': [{ key: 'lore', label: 'Lore skill', pick: { kind: 'lore', increases: [3, 7, 15] } }],
  Historian: [{ key: 'lore', label: 'Lore skill', pick: { kind: 'lore' } }],
  'Canny Acumen': [{ key: 'save', label: 'Save or Perception', pick: { kind: 'save', perception: true, rank: 2, at: [{ level: 17, rank: 3 }] } }],
  'Natural Ambition': [{ key: 'feat', label: '1st-level class feat', pick: { kind: 'feat', type: 'class', level: 1 } }],
  'General Training': [{ key: 'feat', label: '1st-level general feat', pick: { kind: 'feat', type: 'general', level: 1 } }],
  'Ancestral Paragon': [{ key: 'feat', label: '1st-level ancestry feat', pick: { kind: 'feat', type: 'ancestry', level: 1 } }],
  'Adopted Ancestry': [{ key: 'ancestry', label: 'Ancestry', pick: { kind: 'ancestry' } }],
  'Advanced Weapon Training': [{ key: 'group', label: 'Weapon group', pick: { kind: 'group' } }],
  'Weapon Proficiency': [{ key: 'weapon', label: 'Advanced weapon (if already trained in martial)', pick: { kind: 'text', placeholder: 'e.g. Bastard sword' } }],
  'Terrain Expertise': [{ key: 'terrain', label: 'Terrain', pick: { kind: 'list', options: ['Aquatic', 'Arctic', 'Desert', 'Forest', 'Mountain', 'Plains', 'Sky', 'Space', 'Swamp', 'Underground'].map((t) => ({ id: t.toLowerCase(), name: t, note: '+1 circumstance to Survival there' })) } }],
  'Favored Prey': [{ key: 'prey', label: 'Favored prey', pick: { kind: 'list', options: [
    { id: 'animals', name: 'Animals' }, { id: 'beasts', name: 'Beasts' }, { id: 'dragons', name: 'Dragons' }, { id: 'fungi-plants', name: 'Fungi and plants' }] } }],
  'Multifarious Muse': [{ key: 'muse', label: 'Second muse', pick: { kind: 'list', options: [
    { id: 'enigma', name: 'Enigma' }, { id: 'maestro', name: 'Maestro' }, { id: 'polymath', name: 'Polymath' }, { id: 'warrior', name: 'Warrior' }] } }],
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
  'Twin Weapons': [{ key: 'weapon', label: 'Second solar weapon', pick: { kind: 'text', placeholder: 'damage type, traits and weapon group' } }],
  'Fuse Stance': [{ key: 'stances', label: 'Two stances and the new name', pick: { kind: 'text', placeholder: 'e.g. Mountain + Crane = Crane on the Peak' } }],
  // Innate spells from ancestry feats.
  'First World Magic': cantrip(['Primal']),
  'Otherworldly Magic': cantrip(['Arcane']),
  'Psychic Talent': cantrip(['Occult']),
  'Bone Magic': [{ key: 'tradition', label: 'Tradition', pick: { kind: 'list', options: [{ id: 'Occult', name: 'Occult' }, { id: 'Primal', name: 'Primal' }] } },
    { key: 'spell', label: 'Cantrip', pick: { kind: 'spell', traditions: ['Occult', 'Primal'], ranks: [0], innate: true, traditionFrom: 'tradition' } }],
  'Adapted Cantrip': [{ key: 'spell', label: 'Cantrip from another tradition', pick: { kind: 'spell', traditions: 'other', ranks: [0] } }],
  'Adaptive Adept': [{ key: 'spell', label: 'Cantrip or 1st-rank spell (same tradition as Adapted Cantrip)', pick: { kind: 'spell', traditions: 'other', ranks: [0, 1] } }],
  'Otherworldly Acumen': [dailySpell('spell', '2nd-rank spell (once per day)', ['Arcane', 'Divine', 'Occult', 'Primal'], 2)],
  'Evolved Spellhorn': [dailySpell('spell1', '1st-rank arcane spell (once per day)', ['Arcane'], 1), dailySpell('spell2', '2nd-rank arcane spell (once per day)', ['Arcane'], 2)],
  'Resplendent Spellhorn': [dailySpell('spell1', '3rd-rank arcane spell (once per day)', ['Arcane'], 3), dailySpell('spell2', '4th-rank arcane spell (once per day)', ['Arcane'], 4)],
  'Psychic Master': [dailySpell('spell', '2nd-rank occult spell (once per day)', ['Occult'], 2)],
  'Psychic Mastery': [dailySpell('spell', '2nd-rank occult spell (once per day)', ['Occult'], 2)],
  'Psychic Paragon': [dailySpell('spell', '6th-rank occult spell (once per day)', ['Occult'], 6)],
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
  'Unconventional Weaponry': [{ key: 'weapon', label: 'Weapon', pick: { kind: 'text', placeholder: 'e.g. a weapon from another ancestry' } }],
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
  'Multiverse Magic': [{ key: 'spell', label: 'Spell from another tradition', pick: { kind: 'text', placeholder: 'spell name' } }],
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
