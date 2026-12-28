// Skills and Lores that feats train without being archetype feats: Elven Lore, Vandal, Bardic Lore...
// engine/training.ts makes them count. A new book's feats need entries here (or in archetypes.ts for archetype feats);
// feats whose Lore the player names are in FEAT_PICKS (rules/picks.ts).
import type { Skill } from './types';

/** Skills a feat trains. If you already have one, you train another of your choice instead. */
export type TrainRule = Skill
  /** A free pick. */
  | 'any'
  /** The skills of the option picked with a dedication feat (a bloodline, an order), of your deity, or of a tradition. */
  | 'sub' | 'deity' | 'tradition'
  /** The skill of the magic a surki fed on. */
  | 'magiphage'
  /** One of these, and any other skill only once you have them all. */
  | (Skill | 'sub')[]
  /** One of these; having either of them already is enough to pick any skill instead. */
  | { either: Skill[] }
  /** No other skill if you already have it, but maybe a feat. */
  | { only: Skill; feat?: string };

/** Lore skills a feat gives. `up`: trained, or expert if you already were. Numbers: trained, going up at those levels. `additional`: as the Additional Lore feat, going up at 3rd, 7th and 15th level.
 *  `trained`: stays trained. A skill's name: trained, and expert once you are legendary in that skill. */
export interface LoreRule { names: string[]; how: 'additional' | 'trained' | 'up' | number[] | Skill }

const two = (a: Skill, b: Skill): TrainRule[] => [a, b];

export const FEAT_TRAINS: Record<string, TrainRule[]> = {
  // Player Core
  'Changeling Lore': two('Deception', 'Occultism'), 'Dwarven Lore': two('Crafting', 'Religion'), 'Elven Lore': two('Arcana', 'Nature'),
  'Goblin Lore': two('Nature', 'Stealth'), 'Halfling Lore': two('Acrobatics', 'Stealth'), 'Leshy Lore': two('Nature', 'Stealth'), 'Orc Lore': two('Athletics', 'Survival'),
  'Nephilim Lore': [{ either: ['Diplomacy', 'Intimidation'] }, 'Religion'],
  Angelkin: ['Society'], Hellspawn: ['Deception'], Pitborn: ['Athletics'], 'Earned Glory': ['Performance'], 'Prairie Rider': ['Nature'], Vandal: ['Thievery'],
  'Beast Trainer': [{ only: 'Nature' }], "Stonemason's Eye": [{ only: 'Crafting', feat: 'Specialty Crafting (Stonemasonry)' }],
  // Player Core 2
  'Catfolk Lore': two('Acrobatics', 'Survival'), 'Dragon Lore': two('Diplomacy', 'Intimidation'), 'Duskwalker Lore': two('Medicine', 'Religion'),
  'Hobgoblin Lore': two('Athletics', 'Crafting'), 'Kholo Lore': two('Stealth', 'Survival'), 'Kobold Lore': two('Stealth', 'Thievery'),
  'Lizardfolk Lore': ['Survival', { either: ['Nature', 'Occultism'] }], 'Ratfolk Lore': two('Acrobatics', 'Stealth'), 'Tengu Lore': two('Society', 'Survival'),
  'Tripkee Lore': two('Nature', 'Stealth'), 'Vampire Lore': two('Religion', 'Society'),
  'Arcane Dragonblood': ['Arcana'], 'Divine Dragonblood': ['Religion'], 'Occult Dragonblood': ['Occultism'], 'Primal Dragonblood': ['Nature'],
  'Snare Setter': ['Crafting'], Svetocher: ['Diplomacy'], 'Tinkering Fingers': ['Crafting'], 'Warren Navigator': ['Survival'], 'Well-Met Traveler': ['Diplomacy'],
  // Howl of the Wild
  'Athamaru Lore': two('Athletics', 'Nature'), 'Awakened Animal Lore': two('Arcana', 'Nature'), 'Centaur Lore': two('Medicine', 'Nature'), 'Merfolk Lore': two('Arcana', 'Society'),
  'Minotaur Lore': two('Society', 'Stealth'), 'Surki Lore': ['Survival', 'magiphage'], 'Artisanal Crafter': ['Crafting'], 'Fascinated by Society': ['Society'],
  Seasong: ['Performance'], "You're So Cute!": ['Performance'],
  // War of Immortals and Battlecry!
  Battleblooded: ['Intimidation'], 'Creative Prodigy': ['Performance'], 'Intuitive Crafting': [{ only: 'Crafting', feat: 'Specialty Crafting' }],
  "Caretaker's Intuition": ['Nature'], 'Jotunborn Grappler': ['Athletics'], 'Jotunborn Lore': two('Occultism', 'Survival'), "Officer's Medical Training": ['Medicine'], "Officer's Education": ['any', 'any'],
  // Rage of Elements
  Gildedsoul: [['Diplomacy', 'Society']], Quicksoul: ['Acrobatics'], Woodworker: ['Crafting'],
  // Dark Archive, and Guns & Gears
  'Progenitor Lore': two('Deception', 'Occultism'), 'Automaton Lore': two('Arcana', 'Crafting'), 'Munitions Crafter': ['Crafting'],
  // Starfinder Player Core
  'Android Lore': two('Crafting', 'Thievery'), 'Barathu Lore': two('Crafting', 'Medicine'), 'Borai Lore': two('Intimidation', 'Religion'),
  "Grandmother's Lore": two('Deception', 'Thievery'), 'Kasatha Lore': two('Diplomacy', 'Society'), 'Lashunta Lore': two('Occultism', 'Society'),
  'Pahtra Lore': two('Acrobatics', 'Performance'), 'Prismeni Lore': two('Piloting', 'Stealth'), 'Shirren Lore': two('Diplomacy', 'Society'),
  'Skittermander Lore': two('Diplomacy', 'Society'), 'Ysoki Lore': two('Acrobatics', 'Stealth'), 'Tech Familiarity': two('Computers', 'Crafting'),
  'Unliving Memories': ['Religion'], 'Divine Bond': ['deity'], "Triune's Chosen": [{ only: 'Religion' }],
  'Harmonic Sensitivity': [{ only: 'Performance', feat: 'Assurance (Performance)' }],
};

const additional = (...names: string[]): LoreRule => ({ names, how: 'additional' });

export const FEAT_LORES: Record<string, LoreRule> = {
  'Changeling Lore': additional('Hag Lore'), 'Dwarven Lore': additional('Dwarf Lore'), 'Elven Lore': additional('Elf Lore'), 'Goblin Lore': additional('Goblin Lore'),
  'Halfling Lore': additional('Halfling Lore'), 'Leshy Lore': additional('Leshy Lore'), 'Orc Lore': additional('Orc Lore'),
  Hellspawn: { names: ['Legal Lore'], how: 'trained' }, 'Bardic Lore': { names: ['Bardic Lore'], how: 'Occultism' },
  'Catfolk Lore': additional('Catfolk Lore'), 'Dragon Lore': additional('Dragon Lore'), 'Duskwalker Lore': additional('Boneyard Lore'), 'Hobgoblin Lore': additional('Hobgoblin Lore'),
  'Kholo Lore': additional('Kholo Lore'), 'Kobold Lore': additional('Kobold Lore'), 'Ratfolk Lore': additional('Ratfolk Lore'), 'Tengu Lore': additional('Tengu Lore'),
  'Tripkee Lore': additional('Tripkee Lore'), 'Vampire Lore': additional('Vampire Lore'), 'Underworld Investigator': { names: ['Underworld Lore'], how: 'trained' },
  'Athamaru Lore': additional('Athamaru Lore'), 'Awakened Animal Lore': additional('Awakened Animal Lore'), 'Centaur Lore': additional('Centaur Lore'), 'Merfolk Lore': additional('Merfolk Lore'),
  'Minotaur Lore': additional('Minotaur Lore'), 'Surki Lore': additional('Surki Lore'),
  'Jotunborn Lore': additional('Jotunborn Lore'), 'Automaton Lore': additional('Automaton Lore'), "Devil's Eye": additional('Legal Lore'),
  'Android Lore': additional('Android Lore'), 'Barathu Lore': additional('Barathu Lore'), 'Borai Lore': additional('Borai Lore'), "Grandmother's Lore": additional('Lao Shu Po Lore'),
  'Kasatha Lore': additional('Kasatha Lore'), 'Lashunta Lore': additional('Lashunta Lore'), 'Pahtra Lore': additional('Pahtra Lore'), 'Prismeni Lore': additional('Prismeni Lore'),
  'Shirren Lore': additional('Shirren Lore'), 'Skittermander Lore': additional('Skittermander Lore'), 'Ysoki Lore': additional('Ysoki Lore'),
  "Triune's Chosen": { names: ['Triune Lore'], how: 'trained' },
};

/** Lores that come fixed with a heritage, by heritage id. */
export const HERITAGE_LORES: Record<string, string> = { 'sf-golarion-survivor-human': 'Golarion Lore' };
