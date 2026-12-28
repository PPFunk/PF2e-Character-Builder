// How each Player Core class improves as it levels up.
// Checked against the class feature text on Archives of Nethys (December 2026).
import type { Rank } from './types';

export type ProfStat = 'perception' | 'fortitude' | 'reflex' | 'will' | 'weapons' | 'unarmored' | 'classDC' | 'spell';
/** [level, statistic, new rank] */
export type Step = [number, ProfStat, Rank];

const caster: Step[] = [[7, 'spell', 2], [15, 'spell', 3], [19, 'spell', 4]];

export const PROGRESSION: Record<string, Step[]> = {
  bard: [[3, 'reflex', 2], ...caster, [9, 'fortitude', 2], [9, 'will', 3], [11, 'weapons', 2], [11, 'perception', 3], [13, 'unarmored', 2], [17, 'will', 4]],
  cleric: [[5, 'perception', 2], [9, 'will', 3], [11, 'reflex', 2], [13, 'unarmored', 2]],
  druid: [[3, 'perception', 2], [3, 'fortitude', 2], [5, 'reflex', 2], ...caster, [11, 'weapons', 2], [11, 'will', 3], [13, 'unarmored', 2]],
  fighter: [[3, 'will', 2], [5, 'weapons', 3], [7, 'perception', 3], [9, 'fortitude', 3], [11, 'unarmored', 2], [11, 'classDC', 2], [13, 'weapons', 4],
    [15, 'reflex', 3], [17, 'unarmored', 3], [19, 'classDC', 3]],
  ranger: [[3, 'will', 2], [5, 'weapons', 2], [7, 'reflex', 3], [7, 'perception', 3], [9, 'classDC', 2], [11, 'fortitude', 3], [11, 'unarmored', 2],
    [13, 'weapons', 3], [15, 'reflex', 4], [15, 'perception', 4], [17, 'classDC', 3], [19, 'unarmored', 3]],
  rogue: [[5, 'weapons', 2], [7, 'reflex', 3], [7, 'perception', 3], [9, 'fortitude', 2], [11, 'classDC', 2], [13, 'reflex', 4], [13, 'perception', 4],
    [13, 'unarmored', 2], [13, 'weapons', 3], [17, 'will', 3], [19, 'unarmored', 3], [19, 'classDC', 3]],
  witch: [[5, 'fortitude', 2], ...caster, [9, 'reflex', 2], [11, 'perception', 2], [11, 'weapons', 2], [13, 'unarmored', 2], [17, 'will', 3]],
  wizard: [[5, 'reflex', 2], ...caster, [9, 'fortitude', 2], [11, 'perception', 2], [11, 'weapons', 2], [13, 'unarmored', 2], [17, 'will', 3]],
  // Player Core 2
  alchemist: [[7, 'weapons', 2], [7, 'will', 2], [9, 'classDC', 2], [9, 'perception', 2], [11, 'fortitude', 3], [13, 'unarmored', 2],
    [15, 'weapons', 3], [15, 'reflex', 3], [17, 'classDC', 3], [19, 'unarmored', 3]],
  barbarian: [[5, 'weapons', 2], [7, 'fortitude', 3], [9, 'reflex', 2], [11, 'classDC', 2], [13, 'fortitude', 4], [13, 'unarmored', 2], [13, 'weapons', 3],
    [15, 'will', 3], [17, 'perception', 3], [19, 'unarmored', 3], [19, 'classDC', 3]],
  champion: [[5, 'weapons', 2], [7, 'unarmored', 2], [9, 'classDC', 2], [9, 'spell', 2], [9, 'reflex', 2], [9, 'fortitude', 3], [11, 'will', 3],
    [11, 'perception', 2], [13, 'unarmored', 3], [13, 'weapons', 3], [17, 'classDC', 3], [17, 'spell', 3], [17, 'unarmored', 4]],
  investigator: [[5, 'weapons', 2], [7, 'perception', 3], [9, 'fortitude', 2], [9, 'classDC', 2], [11, 'will', 3], [13, 'perception', 4],
    [13, 'unarmored', 2], [13, 'weapons', 3], [15, 'reflex', 3], [17, 'will', 4], [19, 'unarmored', 3], [19, 'classDC', 3]],
  monk: [[5, 'weapons', 2], [5, 'perception', 2], [9, 'classDC', 2], [13, 'weapons', 3], [13, 'unarmored', 3], [17, 'unarmored', 4], [17, 'classDC', 3]],
  oracle: [...caster, [7, 'will', 3], [9, 'fortitude', 2], [11, 'weapons', 2], [11, 'perception', 2], [13, 'unarmored', 2], [13, 'reflex', 2], [17, 'will', 4]],
  sorcerer: [...caster, [5, 'fortitude', 2], [9, 'reflex', 2], [11, 'perception', 2], [11, 'weapons', 2], [13, 'unarmored', 2], [17, 'will', 3]],
  swashbuckler: [[3, 'fortitude', 2], [5, 'weapons', 2], [7, 'reflex', 3], [9, 'classDC', 2], [11, 'perception', 3], [13, 'unarmored', 2],
    [13, 'weapons', 3], [13, 'reflex', 4], [17, 'will', 3], [19, 'unarmored', 3], [19, 'classDC', 3]],
  // War of Immortals
  animist: [[3, 'fortitude', 2], ...caster, [9, 'perception', 2], [11, 'unarmored', 2], [11, 'reflex', 2], [11, 'weapons', 2], [13, 'will', 3]],
  exemplar: [[5, 'weapons', 2], [7, 'will', 3], [9, 'reflex', 2], [9, 'classDC', 2], [9, 'perception', 2], [13, 'unarmored', 2], [13, 'weapons', 3], [13, 'will', 4],
    [15, 'fortitude', 3], [17, 'classDC', 3], [17, 'perception', 3], [19, 'unarmored', 3]],
  // Battlecry! (a guardian's 'unarmored' is the rank in medium and heavy armor; the rest is in armorRank)
  commander: [[5, 'weapons', 2], [7, 'classDC', 2], [9, 'fortitude', 2], [11, 'unarmored', 2], [11, 'will', 3], [13, 'perception', 3], [13, 'weapons', 3],
    [15, 'reflex', 3], [15, 'classDC', 3], [17, 'unarmored', 3], [19, 'classDC', 4]],
  guardian: [[5, 'unarmored', 2], [5, 'weapons', 2], [7, 'perception', 2], [7, 'reflex', 2], [9, 'fortitude', 3], [9, 'classDC', 2], [11, 'unarmored', 3],
    [13, 'weapons', 3], [15, 'unarmored', 4], [17, 'will', 3], [19, 'classDC', 3]],
  // Rage of Elements
  kineticist: [[3, 'will', 2], [7, 'fortitude', 3], [7, 'classDC', 2], [9, 'perception', 2], [11, 'reflex', 3], [11, 'weapons', 2], [13, 'unarmored', 2],
    [15, 'fortitude', 4], [15, 'classDC', 3], [19, 'classDC', 4], [19, 'unarmored', 3]],
  // Dark Archive
  psychic: [[5, 'reflex', 2], ...caster, [9, 'fortitude', 2], [11, 'perception', 2], [11, 'will', 3], [11, 'weapons', 2], [13, 'unarmored', 2], [17, 'will', 4]],
  thaumaturge: [[3, 'reflex', 2], [5, 'weapons', 2], [7, 'will', 3], [9, 'perception', 3], [9, 'classDC', 2], [11, 'unarmored', 2], [13, 'weapons', 3], [13, 'will', 4],
    [15, 'fortitude', 3], [17, 'classDC', 3], [19, 'unarmored', 3]],
  // Guns & Gears (a gunslinger's 'weapons' is the firearm and crossbow rank; other weapons follow it a step behind)
  gunslinger: [[3, 'will', 2], [5, 'weapons', 3], [7, 'perception', 3], [9, 'classDC', 2], [11, 'reflex', 3], [13, 'unarmored', 2], [13, 'weapons', 4],
    [17, 'fortitude', 3], [17, 'classDC', 3], [19, 'perception', 4], [19, 'unarmored', 3]],
  inventor: [[5, 'weapons', 2], [7, 'reflex', 2], [9, 'classDC', 2], [11, 'unarmored', 2], [11, 'will', 3], [13, 'perception', 2], [13, 'weapons', 3],
    [17, 'fortitude', 3], [17, 'classDC', 3], [19, 'unarmored', 3]],
  // Starfinder Player Core (operative 'weapons' is the gun rank; other weapons follow it a step behind)
  envoy: [[5, 'perception', 2], [5, 'weapons', 2], [7, 'fortitude', 2], [9, 'classDC', 2], [11, 'perception', 3], [11, 'will', 3], [13, 'unarmored', 2],
    [13, 'weapons', 3], [15, 'reflex', 3], [17, 'will', 4], [17, 'perception', 4], [19, 'unarmored', 3], [19, 'classDC', 3]],
  mystic: [[3, 'reflex', 2], [5, 'fortitude', 2], [7, 'spell', 2], [9, 'will', 3], [11, 'perception', 2], [11, 'weapons', 2], [13, 'unarmored', 2],
    [15, 'spell', 3], [19, 'spell', 4]],
  operative: [[5, 'weapons', 3], [7, 'perception', 3], [7, 'reflex', 3], [9, 'fortitude', 2], [11, 'classDC', 2], [13, 'weapons', 4], [13, 'unarmored', 2], [17, 'will', 3],
    [19, 'perception', 4], [19, 'unarmored', 3], [19, 'classDC', 3]],
  solarian: [[3, 'fortitude', 2], [5, 'weapons', 2], [7, 'perception', 3], [9, 'classDC', 2], [9, 'will', 3], [11, 'unarmored', 2], [13, 'weapons', 3], [15, 'reflex', 3],
    [17, 'unarmored', 3], [17, 'classDC', 3]],
  soldier: [[3, 'reflex', 2], [5, 'perception', 2], [5, 'weapons', 2], [7, 'unarmored', 2], [7, 'classDC', 2], [7, 'fortitude', 3], [11, 'will', 3],
    [13, 'unarmored', 3], [15, 'classDC', 3], [15, 'weapons', 3], [15, 'fortitude', 4], [17, 'unarmored', 4], [19, 'classDC', 4]],
  witchwarper: [[5, 'reflex', 2], [7, 'spell', 2], [7, 'classDC', 2], [9, 'fortitude', 2], [11, 'perception', 2], [11, 'weapons', 2], [15, 'spell', 3],
    [13, 'unarmored', 2], [15, 'classDC', 3], [17, 'will', 3], [19, 'spell', 4]],
};

/** Cleric doctrines change the cleric's progression. */
export const DOCTRINES = {
  cloistered: {
    name: 'Cloistered Cleric',
    summary: 'A cleric of the cloth, focused on divine magic and your deity\'s domains. You gain the Domain Initiate feat.',
    steps: [[3, 'fortitude', 2], [7, 'spell', 2], [11, 'weapons', 2], [15, 'spell', 3], [19, 'spell', 4]] as Step[],
    grants: ['Domain Initiate'],
  },
  warpriest: {
    name: 'Warpriest',
    summary: 'Trained for battle as well as spells. You are trained in light and medium armor, expert in Fortitude saves, and gain Shield Block.',
    steps: [[1, 'fortitude', 2], [7, 'weapons', 2], [11, 'spell', 2], [15, 'fortitude', 3], [19, 'spell', 3]] as Step[],
    grants: ['Shield Block'],
  },
} as const;
export type DoctrineId = keyof typeof DOCTRINES;

const even = Array.from({ length: 10 }, (_, i) => (i + 1) * 2);
const every = (from: number) => Array.from({ length: 21 - from }, (_, i) => i + from);

export const ANCESTRY_FEAT_LEVELS = [1, 5, 9, 13, 17];
export const GENERAL_FEAT_LEVELS = [3, 7, 11, 15, 19];
export const BOOST_LEVELS = [5, 10, 15, 20];
// Classes with a class feat at level 1 (casters other than these start without one).
const FEAT_AT_1 = ['fighter', 'ranger', 'rogue', 'alchemist', 'barbarian', 'champion', 'investigator', 'monk', 'swashbuckler',
  'exemplar', 'commander', 'guardian', 'kineticist', 'thaumaturge', 'gunslinger', 'inventor',
  'envoy', 'operative', 'solarian', 'soldier'];
export const classFeatLevels = (classId: string) => (FEAT_AT_1.includes(classId) ? [1, ...even] : even);
// Operatives get extra skill feats at 3, 7 and 15 (Specialized Skill Set).
export const skillFeatLevels = (classId: string) => (classId === 'rogue' ? every(1) : classId === 'operative' ? [...even, 3, 7, 15].sort((a, b) => a - b) : even);
export const skillIncreaseLevels = (classId: string) => (['rogue', 'investigator', 'envoy'].includes(classId) ? every(2) : [3, 5, 7, 9, 11, 13, 15, 17, 19]);

/** Highest rank a skill increase can reach at a level: expert any time, master from 7, legendary from 15. */
export const maxSkillRank = (level: number): Rank => (level >= 15 ? 4 : level >= 7 ? 3 : 2);

/** Classes with weapon specialization, and the level they get it (greater at the second level). */
export const WEAPON_SPEC: Record<string, [number, number?]> = {
  bard: [13], cleric: [13], druid: [13], fighter: [7, 15], ranger: [7, 15], rogue: [7, 15], witch: [13], wizard: [13],
  alchemist: [13], barbarian: [7, 15], champion: [7, 15], investigator: [7, 15], monk: [7, 15], oracle: [13], sorcerer: [13], swashbuckler: [7, 15],
  animist: [13], exemplar: [7, 15], commander: [7, 15], guardian: [11, 17], kineticist: [13], psychic: [13], thaumaturge: [7, 15], gunslinger: [7, 15], inventor: [7, 15],
  envoy: [7, 15], mystic: [13], operative: [7, 15], solarian: [7, 15], soldier: [7, 15], witchwarper: [13],
};
