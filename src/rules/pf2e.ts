// Pathfinder 2e Player Core (remastered) options: every ancestry, heritage, background and class
// in that book, and nothing from other books.
// Game numbers were checked against Archives of Nethys (2e.aonprd.com) in December 2026.
// Descriptive text comes from pf2e-text.ts, which scripts/import_aon.py generates.
// Pathfinder Player Core content is used under the ORC License.
import type { Ancestry, Attribute, Background, ClassDef, Heritage, Skill } from './types';
import * as T from './pf2e-text';
import { ancestries2, backgrounds2, classes2, heritages2 } from './pf2e-pc2';
import { ancestriesHotw, heritagesHotw } from './pf2e-hotw';
import { ancestries3, backgrounds3, classes3, heritages3 } from './pf2e-classbooks';
import { sfAncestries, sfBackgrounds, sfClasses, sfHeritages } from './sf2e';

const A = T.ancestries;
const ancestries1: Ancestry[] = [
  { id: 'dwarf', name: 'Dwarf', hp: 10, size: 'Medium', speed: 20, boosts: ['con', 'wis', 'free'], flaws: ['cha'], vision: 'Darkvision', languages: ['Common', 'Dwarven'], summary: A.dwarf.summary, special: 'Clan Dagger' },
  { id: 'elf', name: 'Elf', hp: 6, size: 'Medium', speed: 30, boosts: ['dex', 'int', 'free'], flaws: ['con'], vision: 'Low-Light Vision', languages: ['Common', 'Elven'], summary: A.elf.summary },
  { id: 'gnome', name: 'Gnome', hp: 8, size: 'Small', speed: 25, boosts: ['con', 'cha', 'free'], flaws: ['str'], vision: 'Low-Light Vision', languages: ['Common', 'Fey', 'Gnomish'], summary: A.gnome.summary },
  { id: 'goblin', name: 'Goblin', hp: 6, size: 'Small', speed: 25, boosts: ['dex', 'cha', 'free'], flaws: ['wis'], vision: 'Darkvision', languages: ['Common', 'Goblin'], summary: A.goblin.summary },
  { id: 'halfling', name: 'Halfling', hp: 6, size: 'Small', speed: 25, boosts: ['dex', 'wis', 'free'], flaws: ['str'], vision: 'Normal vision', languages: ['Common', 'Halfling'], summary: A.halfling.summary, special: 'Keen Eyes' },
  { id: 'human', name: 'Human', hp: 8, size: 'Medium', speed: 25, boosts: ['free', 'free'], flaws: [], vision: 'Normal vision', languages: ['Common', '+1 extra language'], summary: A.human.summary },
  { id: 'leshy', name: 'Leshy', hp: 8, size: 'Small', speed: 25, boosts: ['con', 'wis', 'free'], flaws: ['int'], vision: 'Low-Light Vision', languages: ['Common', 'Fey'], summary: A.leshy.summary, special: 'Plant Nourishment' },
  { id: 'orc', name: 'Orc', hp: 10, size: 'Medium', speed: 25, boosts: ['free', 'free'], flaws: [], vision: 'Darkvision', languages: ['Common', 'Orcish'], summary: A.orc.summary },
];

// Mechanical effects the character sheet uses. All other heritage effects are shown as text.
const HERITAGE_EFFECTS: Record<string, Partial<Heritage>> = {
  'skilled-human': { grantsSkillChoice: true },
  'versatile-human': { feats: ['General feat of your choice'] },
  'cavern-elf': { vision: 'Darkvision' },
  'fungus-leshy': { vision: 'Darkvision' },
  'umbral-gnome': { vision: 'Darkvision' },
  'twilight-halfling': { vision: 'Low-Light Vision' },
  aiuvarin: { vision: 'Low-Light Vision' },
  dromaar: { vision: 'Low-Light Vision' },
  changeling: { vision: 'versatile' },
  nephilim: { vision: 'versatile' },
  'hold-scarred-orc': { hp: 12, feats: ['Diehard'] },
  'root-leshy': { hp: 10 },
  'unbreakable-goblin': { hp: 10 },
  'battle-ready-orc': { trainedSkill: 'Intimidation', feats: ['Intimidating Glare'] },
  'winter-orc': { trainedSkill: 'Survival' },
  'deep-orc': { feats: ['Terrain Expertise (underground)', 'Combat Climber'] },
  'seaweed-leshy': { speedDelta: -5, extraSenses: 'Swim Speed 20 ft, breathe underwater' },
  'sensate-gnome': { extraSenses: 'Imprecise scent 30 ft' },
};
const VERSATILE = ['aiuvarin', 'changeling', 'dromaar', 'nephilim'];
export const ancestries: Ancestry[] = [...ancestries1, ...ancestries2, ...ancestriesHotw, ...ancestries3, ...sfAncestries];

export const heritages: Heritage[] = [...Object.entries(T.heritages).map(([id, h]) => ({
  id,
  name: h.name,
  ancestryId: VERSATILE.includes(id) ? 'versatile' : ancestries1.find((a) => h.name.endsWith(a.name))!.id,
  rarity: h.rarity as Heritage['rarity'],
  summary: h.text,
  url: h.url,
  ...HERITAGE_EFFECTS[id],
})), ...heritages2, ...heritagesHotw, ...heritages3, ...sfHeritages];

export const heritagesFor = (ancestryId: string) => heritages.filter((h) => h.ancestryId === ancestryId);
export const versatileHeritages = heritages.filter((h) => h.ancestryId === 'versatile');

type BgRow = [string, Attribute[], Background['skill'], Background['lore'], Background['skillFeat'], string?];
const terrain = (example: string) => ({ prompt: 'Name the terrain', example });
const BG: BgRow[] = [
  ['acolyte', ['int', 'wis'], 'Religion', 'Scribing Lore', 'Student of the Canon'],
  ['acrobat', ['str', 'dex'], 'Acrobatics', 'Circus Lore', 'Steady Balance'],
  ['animal-whisperer', ['wis', 'cha'], 'Nature', terrain('Plains Lore'), 'Train Animal'],
  ['artisan', ['str', 'int'], 'Crafting', 'Guild Lore', 'Specialty Crafting'],
  ['artist', ['dex', 'cha'], 'Crafting', 'Art Lore', 'Specialty Crafting'],
  ['bandit', ['dex', 'cha'], 'Intimidation', terrain('Desert Lore'), 'Group Coercion'],
  ['barkeep', ['con', 'cha'], 'Diplomacy', 'Alcohol Lore', 'Hobnobber'],
  ['barrister', ['int', 'cha'], 'Diplomacy', 'Legal Lore', 'Group Impression'],
  ['bounty-hunter', ['str', 'wis'], 'Survival', 'Legal Lore', 'Experienced Tracker'],
  ['charlatan', ['int', 'cha'], 'Deception', 'Underworld Lore', 'Charming Liar'],
  ['cook', ['con', 'int'], 'Survival', 'Cooking Lore', 'Seasoned'],
  ['criminal', ['dex', 'int'], 'Stealth', 'Underworld Lore', 'Experienced Smuggler'],
  ['cultist', ['int', 'cha'], 'Occultism', { prompt: 'Name your deity or cult', example: 'Cult Lore' }, 'Schooled in Secrets'],
  ['detective', ['int', 'wis'], 'Society', 'Underworld Lore', 'Streetwise'],
  ['emissary', ['int', 'cha'], 'Society', { prompt: 'Name a city you often visited', example: 'Absalom Lore' }, 'Multilingual'],
  ['entertainer', ['dex', 'cha'], 'Performance', 'Theater Lore', 'Fascinating Performance'],
  ['farmhand', ['con', 'wis'], 'Athletics', 'Farming Lore', 'Assurance (Athletics)'],
  ['field-medic', ['con', 'wis'], 'Medicine', 'Warfare Lore', 'Battle Medicine'],
  ['fortune-teller', ['int', 'cha'], 'Occultism', 'Fortune-Telling Lore', 'Oddity Identification'],
  ['gambler', ['dex', 'cha'], 'Deception', 'Games Lore', 'Lie to Me'],
  ['gladiator', ['str', 'cha'], 'Performance', 'Gladiatorial Lore', 'Impressive Performance'],
  ['guard', ['str', 'cha'], 'Intimidation', ['Legal Lore', 'Warfare Lore'], 'Quick Coercion'],
  ['herbalist', ['con', 'wis'], 'Nature', 'Herbalism Lore', 'Natural Medicine'],
  ['hermit', ['con', 'int'], ['Nature', 'Occultism'], terrain('Cave Lore'), 'Dubious Knowledge'],
  ['hunter', ['dex', 'wis'], 'Survival', 'Tanning Lore', 'Survey Wildlife'],
  ['laborer', ['str', 'con'], 'Athletics', 'Labor Lore', 'Hefty Hauler'],
  ['martial-disciple', ['str', 'dex'], ['Acrobatics', 'Athletics'], 'Warfare Lore', { Acrobatics: 'Cat Fall', Athletics: 'Quick Jump' }],
  ['merchant', ['int', 'cha'], 'Diplomacy', 'Mercantile Lore', 'Bargain Hunter'],
  ['miner', ['str', 'wis'], 'Survival', 'Mining Lore', 'Terrain Expertise (underground)'],
  ['noble', ['int', 'cha'], 'Society', ['Genealogy Lore', 'Heraldry Lore'], 'Courtly Graces'],
  ['nomad', ['con', 'wis'], 'Survival', terrain('Desert Lore'), 'Assurance (Survival)'],
  ['prisoner', ['str', 'con'], 'Stealth', 'Underworld Lore', 'Experienced Smuggler'],
  ['raised-by-belief', ['str', 'dex', 'con', 'int', 'wis', 'cha'], 'any', { prompt: 'Name your deity', example: 'Abadar Lore' }, 'Assurance (your deity\'s skill)',
    'Pick your deity below: it sets the boost, skill and Lore.'],
  ['sailor', ['str', 'dex'], 'Athletics', 'Sailing Lore', 'Underwater Marauder'],
  ['scholar', ['int', 'wis'], ['Arcana', 'Nature', 'Occultism', 'Religion'], 'Academia Lore', { Arcana: 'Assurance (Arcana)', Nature: 'Assurance (Nature)', Occultism: 'Assurance (Occultism)', Religion: 'Assurance (Religion)' }],
  ['scout', ['dex', 'wis'], 'Survival', terrain('Forest Lore'), 'Forager'],
  ['street-urchin', ['dex', 'con'], 'Thievery', { prompt: 'Name the city you grew up in', example: 'Absalom Lore' }, 'Pickpocket'],
  ['teacher', ['int', 'wis'], ['Performance', 'Society'], 'Academia Lore', 'Experienced Professional'],
  ['tinker', ['dex', 'int'], 'Crafting', 'Engineering Lore', 'Specialty Crafting'],
  ['warrior', ['str', 'con'], 'Intimidation', 'Warfare Lore', 'Intimidating Glare'],
];
type BgKey = keyof typeof T.backgrounds;
export const backgrounds: Background[] = BG.map(([id, boostChoices, skill, lore, skillFeat, note]) => {
  const t = T.backgrounds[id as BgKey];
  return { id, name: t.name, boostChoices, skill, lore, skillFeat, summary: t.summary, rules: t.rules, note } as Background;
}).concat(backgrounds2, backgrounds3, sfBackgrounds).sort((a, b) => a.name.localeCompare(b.name));

const C = T.classes;
const text = (id: keyof typeof C) => ({ intro: C[id].intro, combat: C[id].combat, social: C[id].social, exploring: C[id].exploring });
const classes1: ClassDef[] = [
  { id: 'bard', name: 'Bard', hp: 8, keyAttribute: ['cha'], perception: 2, fortitude: 1, reflex: 1, will: 2,
    trainedSkills: ['Occultism', 'Performance'], extraSkills: 4, weaponRank: 1,
    weapons: 'Trained: simple, martial, and unarmed.', armor: 'Trained: light armor and unarmored.', unarmoredRank: 1,
    spellcasting: { tradition: 'Occult' }, ...text('bard') },
  { id: 'cleric', name: 'Cleric', hp: 8, keyAttribute: ['wis'], perception: 1, fortitude: 1, reflex: 1, will: 2,
    trainedSkills: ['Religion'], extraSkills: 2, subclassSkill: 'your deity', weaponRank: 1,
    weapons: 'Trained: simple, unarmed, and your deity\'s favored weapon.', armor: 'Untrained in armor (your doctrine can change this). Trained: unarmored.', unarmoredRank: 1,
    spellcasting: { tradition: 'Divine' }, ...text('cleric') },
  { id: 'druid', name: 'Druid', hp: 8, keyAttribute: ['wis'], perception: 1, fortitude: 1, reflex: 1, will: 2,
    trainedSkills: ['Nature'], extraSkills: 2, weaponRank: 1,
    weapons: 'Trained: simple and unarmed.', armor: 'Trained: light armor, medium armor and unarmored.', unarmoredRank: 1,
    spellcasting: { tradition: 'Primal' }, ...text('druid') },
  { id: 'fighter', name: 'Fighter', hp: 10, keyAttribute: ['str', 'dex'], perception: 2, fortitude: 2, reflex: 2, will: 1,
    trainedSkills: [['Acrobatics', 'Athletics']], extraSkills: 3, weaponRank: 2,
    weapons: 'Expert: simple, martial, and unarmed. Trained: advanced.', armor: 'Trained: all armor and unarmored.', unarmoredRank: 1,
    ...text('fighter') },
  { id: 'ranger', name: 'Ranger', hp: 10, keyAttribute: ['str', 'dex'], perception: 2, fortitude: 2, reflex: 2, will: 1,
    trainedSkills: ['Nature', 'Survival'], extraSkills: 4, weaponRank: 1,
    weapons: 'Trained: simple, martial, and unarmed.', armor: 'Trained: light armor, medium armor and unarmored.', unarmoredRank: 1,
    ...text('ranger') },
  { id: 'rogue', name: 'Rogue', hp: 8, keyAttribute: ['dex', 'str', 'int', 'cha'],
    keyNote: 'Dexterity, or the attribute your racket allows: Strength (Ruffian), Intelligence (Mastermind) or Charisma (Scoundrel). You pick it on the Subclass step.',
    perception: 2, fortitude: 1, reflex: 2, will: 2,
    trainedSkills: ['Stealth'], extraSkills: 7, weaponRank: 1,
    weapons: 'Trained: simple, martial, and unarmed.', armor: 'Trained: light armor and unarmored.', unarmoredRank: 1,
    ...text('rogue') },
  { id: 'witch', name: 'Witch', hp: 6, keyAttribute: ['int'], perception: 1, fortitude: 1, reflex: 1, will: 2,
    trainedSkills: [], extraSkills: 3, weaponRank: 1,
    weapons: 'Trained: simple and unarmed.', armor: 'Untrained in armor. Trained: unarmored.', unarmoredRank: 1,
    spellcasting: { tradition: 'Set by your patron' }, ...text('witch') },
  { id: 'wizard', name: 'Wizard', hp: 6, keyAttribute: ['int'], perception: 1, fortitude: 1, reflex: 1, will: 2,
    trainedSkills: ['Arcana'], extraSkills: 2, weaponRank: 1,
    weapons: 'Trained: simple and unarmed.', armor: 'Untrained in armor. Trained: unarmored.', unarmoredRank: 1,
    spellcasting: { tradition: 'Arcane' }, ...text('wizard') },
];

export const classes: ClassDef[] = [...classes1, ...classes2, ...classes3, ...sfClasses].sort((a, b) => a.name.localeCompare(b.name));

/** The skill feat a background gives, once its skill choice is known. */
export function backgroundFeat(bg: Background, skill: Skill | null): string {
  return backgroundFeats(bg, skill).join(' or ');
}

/** The same, as a list: more than one name while the skill that decides the feat isn't picked yet. */
export function backgroundFeats(bg: Background, skill: Skill | null): string[] {
  if (typeof bg.skillFeat === 'string') return [bg.skillFeat];
  const picked = skill && bg.skillFeat[skill];
  return picked ? [picked] : Object.values(bg.skillFeat);
}
