// The shapes of rules content. Pathfinder 2e lives in src/rules/pf2e.
// Starfinder 2e can later be added as a second content pack with the same shapes.

export const ATTRIBUTES = ['str', 'dex', 'con', 'int', 'wis', 'cha'] as const;
export type Attribute = (typeof ATTRIBUTES)[number];

export const ATTRIBUTE_NAMES: Record<Attribute, string> = {
  str: 'Strength', dex: 'Dexterity', con: 'Constitution',
  int: 'Intelligence', wis: 'Wisdom', cha: 'Charisma',
};

/** 0 untrained, 1 trained, 2 expert, 3 master, 4 legendary */
export type Rank = 0 | 1 | 2 | 3 | 4;
export const RANK_NAMES = ['Untrained', 'Trained', 'Expert', 'Master', 'Legendary'];

export const SKILLS = [
  'Acrobatics', 'Arcana', 'Athletics', 'Crafting', 'Deception', 'Diplomacy',
  'Intimidation', 'Medicine', 'Nature', 'Occultism', 'Performance', 'Religion',
  'Society', 'Stealth', 'Survival', 'Thievery',
  // Starfinder only
  'Computers', 'Piloting',
] as const;
export type Skill = (typeof SKILLS)[number];
/** Skills that exist only in Starfinder. */
export const SF_ONLY_SKILLS: readonly Skill[] = ['Computers', 'Piloting'];
/** The skills of a game: Pathfinder has 16, Starfinder adds Computers and Piloting. */
export const skillsFor = (sf: boolean): Skill[] => SKILLS.filter((s) => sf || !SF_ONLY_SKILLS.includes(s));

export const SKILL_ATTRIBUTE: Record<Skill, Attribute> = {
  Acrobatics: 'dex', Arcana: 'int', Athletics: 'str', Crafting: 'int',
  Deception: 'cha', Diplomacy: 'cha', Intimidation: 'cha', Medicine: 'wis',
  Nature: 'wis', Occultism: 'int', Performance: 'cha', Religion: 'wis',
  Society: 'int', Stealth: 'dex', Survival: 'wis', Thievery: 'dex',
  Computers: 'int', Piloting: 'dex',
};

/** A boost slot: either a fixed attribute, or 'free' (player picks any). */
export type BoostSlot = Attribute | 'free';

export type Rarity = 'common' | 'uncommon' | 'rare';
export type Size = 'Tiny' | 'Small' | 'Medium' | 'Large';

/** An unarmed attack an ancestry, heritage or feat gives. In the brawling group unless it says otherwise. */
export interface UnarmedAttack { name: string; damage: string; traits: string[]; group?: string; /** A ranged one, with its range in feet. */ ranged?: boolean; range?: number }

export interface Heritage {
  id: string;
  name: string;
  /** The ancestry this heritage belongs to, or 'versatile' for heritages any ancestry can take. */
  ancestryId: string;
  rarity: Rarity;
  summary: string;
  /** Lets you train one skill of your choice (Skilled Human). */
  grantsSkillChoice?: boolean;
  trainedSkill?: Skill;
  /** Replaces the ancestry's Hit Points. */
  hp?: number;
  /** 'versatile' = low-light vision, or darkvision if the ancestry already has low-light vision. */
  vision?: 'Darkvision' | 'Low-Light Vision' | 'versatile';
  speedDelta?: number;
  extraSenses?: string;
  feats?: string[];
  /** Extra attribute boost and flaw (Starfinder lashunta heritages). */
  boost?: Attribute; flaw?: Attribute;
  /** Changes the ancestry's size. */
  size?: Size;
  /** Unarmed attacks. One with the name of an ancestry attack replaces it (littlehorn minotaur). */
  strikes?: UnarmedAttack[];
  /** Speeds besides land Speed, like "Swim Speed 25 ft". */
  movement?: string[];
  /** Its page on Archives of Nethys. */
  url?: string;
  /** Extra traits, whose ancestry feats you can then take (borai, prismeni). */
  traits?: string[];
  /** Source book id (rules/sources.ts). Missing means Player Core. */
  source?: string;
}

export interface Ancestry {
  id: string;
  name: string;
  hp: number;
  size: Size;
  speed: number;
  boosts: BoostSlot[];
  flaws: Attribute[];
  vision: 'Darkvision' | 'Low-Light Vision' | 'Normal vision';
  languages: string[];
  summary: string;
  special?: string;
  strikes?: UnarmedAttack[];
  movement?: string[];
  /** Said instead of the numbers while they still depend on a choice (awakened animal). */
  varies?: { hp: string; size: string; speed: string };
  rarity?: Rarity;
  source?: string;
}

export interface Background {
  id: string;
  name: string;
  /** Player picks one of these, plus one free boost. */
  boostChoices: Attribute[];
  /** One skill, a list to pick one from, or 'any' (pick any skill). */
  skill: Skill | Skill[] | 'any';
  /** A Lore, a list to pick from, or a prompt for a Lore the player names. */
  lore: string | string[] | { prompt: string; example: string };
  /** A skill feat, or one that depends on the skill picked. */
  skillFeat: string | Partial<Record<Skill, string>>;
  summary: string;
  rules: string;
  note?: string;
  source?: string;
}

export interface ClassDef {
  id: string;
  name: string;
  hp: number;
  keyAttribute: Attribute[]; // more than one = player picks
  keyNote?: string;
  perception: Rank;
  fortitude: Rank;
  reflex: Rank;
  will: Rank;
  /** Skills always trained. An inner array means "pick one of these". */
  trainedSkills: (Skill | Skill[])[];
  /** Extra skills of the player's choice, before adding Intelligence. */
  extraSkills: number;
  /** A skill set by a later choice (deity, order, patron, racket). Stands in as one extra pick for now. */
  subclassSkill?: string;
  weaponRank: Rank;
  weapons: string;
  armor: string;
  unarmoredRank: Rank;
  /** focusOnly: no spell slots, only focus spells (champion devotion spells). */
  spellcasting?: { tradition: string; focusOnly?: boolean; /** When not the key attribute (champions use Charisma). */ attribute?: Attribute };
  source?: string;
  intro: string;
  combat: string;
  social: string;
  exploring: string;
}

export interface FeatDef {
  id: string;
  name: string;
  level: number;
  traits: string[];
  rarity: string;
  actions: string;
  prerequisites: string;
  trigger: string;
  requirements: string;
  frequency: string;
  text: string;
  /** Can be taken more than once. */
  multiple: boolean;
  url: string;
  source?: string;
}

export interface SpellDef {
  id: string;
  name: string;
  /** Spell rank (cantrips and focus spells list the rank they start at). */
  rank: number;
  type: 'Spell' | 'Cantrip' | 'Focus';
  traditions: string[];
  traits: string[];
  rarity: string;
  actions: string;
  range?: string; area?: string; targets?: string; duration?: string; defense?: string;
  cast?: string; trigger?: string; requirements?: string;
  summary: string;
  text: string;
  url: string;
  source?: string;
}

export interface ItemDef {
  id: string;
  name: string;
  kind: 'weapon' | 'ammo' | 'armor' | 'shield' | 'gear';
  /** Price in copper pieces (100 cp = 1 gp). */
  price: number;
  /** Bulk; 0.1 means light (L). */
  bulk: number;
  level: number;
  rarity: string;
  traits: string[];
  summary: string;
  url: string;
  /** Full description from Archives of Nethys. */
  text: string;
  /** What this version (Lesser, Greater...) adds to the shared description. */
  version?: string;
  /** The price in words, when it depends on something ("20,000 credits plus 2,000 per Bulk"). */
  priceNote?: string;
  /** Magic armor, shields and weapons: the ordinary item they are made from, and the bonuses of their runes. */
  base?: string; /** To attack rolls. On armor: the part of `ac` that comes from its potency rune. */ potency?: number; /** To saving throws. */ resilient?: number;
  /** Handwraps of mighty blows: weapon damage dice of unarmed attacks. */ dice?: number;
  /** Damage dice property runes add to every hit. */ extraDamage?: { label: string; value: string }[];
  /** Names of the runes a character etched onto it (engine/runes.ts). */ runes?: string[];
  /** Automatic bonus progression: property runes the character's level makes room for, instead of the potency rune. */ runeRoom?: number;
  // weapons
  damage?: string; hands?: string; category?: string; group?: string; ranged?: boolean; range?: number; reload?: string; ammunition?: string;
  /** Starfinder: charges or rounds each shot uses. */
  expend?: number;
  // armor and shields
  ac?: number; dexCap?: number; checkPenalty?: number; speedPenalty?: number; strength?: number; hardness?: number; hp?: number;
  source?: string;
  /** Other books that print the same item. */ also?: string[];
}
