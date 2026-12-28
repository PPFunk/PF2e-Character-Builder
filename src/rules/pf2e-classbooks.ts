// Pathfinder 2e books that each add classes: War of Immortals, Battlecry!, Rage of Elements, Dark Archive and Guns & Gears.
// Their ancestries, heritages, backgrounds and classes. Game numbers were checked against Archives of Nethys (2e.aonprd.com) in December 2026.
// Descriptive text comes from the pf2e-woi, -bc, -roe, -da and -gg files, which `scripts/import_aon.py --book woi` (and so on) generates.
// These books are used under the ORC License.
import type { Ancestry, Attribute, Background, ClassDef, Heritage, ItemDef, Skill, UnarmedAttack } from './types';
import { SKILLS } from './types';
import * as WOI from './pf2e-woi-text';
import * as BC from './pf2e-bc-text';
import * as ROE from './pf2e-roe-text';
import * as DA from './pf2e-da-text';
import * as GG from './pf2e-gg-text';

export const WAR = 'war-of-immortals';
export const BATTLECRY = 'battlecry';
export const RAGE = 'rage-of-elements';
export const DARK = 'dark-archive';
export const GUNS = 'guns-and-gears';

export const ancestries3: Ancestry[] = [
  { id: 'jotunborn', name: 'Jotunborn', summary: BC.ancestries.jotunborn.summary, source: BATTLECRY, hp: 10, size: 'Large', speed: 25, boosts: ['str', 'wis', 'free'], flaws: ['cha'],
    vision: 'Low-Light Vision', languages: ['Common', 'Jotun'], special: 'Iivlar Weaving', rarity: 'rare' },
  // Medium or Small: picked on the Ancestry step (ANCESTRY_PICKS).
  { id: 'automaton', name: 'Automaton', summary: GG.ancestries.automaton.summary, source: GUNS, hp: 8, size: 'Medium', speed: 25, boosts: ['str', 'free'], flaws: [],
    vision: 'Low-Light Vision', languages: ['Common', 'Utopian'], special: 'Automaton Core, Constructed Body', rarity: 'rare', varies: { hp: '8', size: 'Medium or Small', speed: '25 ft' } },
];

const fist = (): UnarmedAttack => ({ name: 'Fist', damage: '1d6 B', traits: ['Agile', 'Finesse', 'Unarmed'] });
// Mechanical effects the character sheet uses. All other heritage effects are shown as text.
const HERITAGE_EFFECTS: Record<string, Partial<Heritage>> = {
  ardande: { vision: 'versatile', traits: ['Ardande', 'Geniekin'] },
  talos: { traits: ['Talos', 'Geniekin'] },
  reflection: { traits: ['Reflection'] },
  'keeper-jotunborn': { trainedSkill: 'Survival', feats: ['Survey Wildlife'] },
  'plane-hopper-jotunborn': { size: 'Medium' },
  'sage-jotunborn': { trainedSkill: 'Society' },
  'warrior-jotunborn': { strikes: [fist()] },
  'weaver-jotunborn': { trainedSkill: 'Crafting' },
  'warrior-automaton': { strikes: [fist()] },
};
const heritagesOf = (list: Record<string, { name: string; text: string; rarity: string; url: string }>, source: string): Heritage[] => Object.entries(list).map(([id, h]) => ({
  id, name: h.name, ancestryId: ancestries3.find((a) => h.name.endsWith(a.name))?.id ?? 'versatile', rarity: h.rarity as Heritage['rarity'], summary: h.text, url: h.url, source, ...HERITAGE_EFFECTS[id],
}));
export const heritages3: Heritage[] = [...heritagesOf(BC.heritages, BATTLECRY), ...heritagesOf(ROE.heritages, RAGE), ...heritagesOf(DA.heritages, DARK), ...heritagesOf(GG.heritages, GUNS)];

// Backgrounds: boosts, skill, Lore and feat come straight from Archives of Nethys. Rare backgrounds have special rules
// the app doesn't handle, so they are left out, and so is Concordance Researcher, which trains four Lores and no skill.
const ATTR: Record<string, Attribute> = { Strength: 'str', Dexterity: 'dex', Constitution: 'con', Intelligence: 'int', Wisdom: 'wis', Charisma: 'cha' };
const PLANES = ['Air', 'Earth', 'Fire', 'Metal', 'Water', 'Wood'].map((x) => `Plane of ${x} Lore`);
const deity = { prompt: 'Name your deity', example: 'Abadar Lore' };
const LORES: Record<string, Background['lore']> = {
  'arcane-revolutionary': { prompt: 'Name the settlement you liberated', example: 'Absalom Lore' },
  'combat-chaplain': deity, 'disciple-of-the-gear': deity, 'wandering-preacher': deity,
  'concordance-scout': PLANES,
  junker: { prompt: 'Name the terrain you scavenge in', example: 'Desert Lore' },
  'junk-collector': ['Engineering Lore', 'Mining Lore'],
  'saloon-entertainer': { prompt: 'Name any Lore', example: 'Alcohol Lore' },
  undertaker: { prompt: 'Name one local type of undead', example: 'Ghoul Lore' },
  'waste-walker': { prompt: 'Name the wastes where you grew up', example: 'Mana Wastes Lore' },
};
const FEATS: Record<string, string> = { aeronaut: 'Assurance (Piloting Lore)', dendrologist: 'Terrain Expertise (forest)', toymaker: 'Specialty Crafting', 'hired-killer': 'Terrain Stalker' };
type ImportedBackground = { name: string; summary: string; rules: string; rarity: string; attributes: readonly string[]; skills: readonly string[]; feats: readonly string[] };
const backgroundsOf = (list: Record<string, ImportedBackground>, source: string): Background[] => Object.entries(list)
  .filter(([id, b]) => b.rarity !== 'rare' && id !== 'concordance-researcher')
  .map(([id, b]) => {
    const skill = b.skills.find((s) => (SKILLS as readonly string[]).includes(s)) as Skill;
    return { id, name: b.name.replace(' (G&G)', ''), source, boostChoices: b.attributes.map((a) => ATTR[a]), skill,
      lore: LORES[id] ?? b.skills.find((s) => s !== skill)!, skillFeat: FEATS[id] ?? b.feats[0], summary: b.summary, rules: b.rules };
  });
export const backgrounds3: Background[] = [...backgroundsOf(BC.backgrounds, BATTLECRY), ...backgroundsOf(ROE.backgrounds, RAGE), ...backgroundsOf(DA.backgrounds, DARK), ...backgroundsOf(GG.backgrounds, GUNS)];

const text = <T extends string>(list: Record<T, { intro: string; combat: string; social: string; exploring: string }>, id: T, source: string) =>
  ({ intro: list[id].intro, combat: list[id].combat, social: list[id].social, exploring: list[id].exploring, source });
/** An armor inventor's innovation, by its pick: always worn, and runes can be etched on it. */
const suit = (id: string, name: string, stats: Partial<ItemDef>): ItemDef => ({ id: `innovation-${id}`, name, kind: 'armor', category: 'Medium', group: 'Composite', price: 0, level: 0, rarity: 'common', traits: [], bulk: 1,
  summary: 'The armor innovation of an inventor. Everyone else is untrained in it.', text: 'Your innovation is a cutting-edge suit of medium armor with a variety of attached gizmos and devices. Its statistics come from the Innovation Armor table of Guns & Gears.',
  url: GG.subclasses.innovation.armor.url, source: GUNS, ...stats });
export const INNOVATION_ARMOR: Record<string, ItemDef> = {
  power: suit('power', 'Power suit', { ac: 5, dexCap: 1, checkPenalty: -2, speedPenalty: -5, strength: 3, bulk: 2 }),
  subterfuge: suit('subterfuge', 'Subterfuge suit', { ac: 2, dexCap: 4, checkPenalty: -1, strength: 0 }),
};

export const classes3: ClassDef[] = [
  { id: 'animist', name: 'Animist', hp: 8, keyAttribute: ['wis'], perception: 1, fortitude: 1, reflex: 1, will: 2,
    trainedSkills: ['Religion', ['Nature', 'Occultism']], extraSkills: 2, weaponRank: 1,
    weapons: 'Trained: simple and unarmed.', armor: 'Trained: light armor, medium armor and unarmored.', unarmoredRank: 1,
    spellcasting: { tradition: 'Divine' }, ...text(WOI.classes, 'animist', WAR) },
  { id: 'exemplar', name: 'Exemplar', hp: 10, keyAttribute: ['str', 'dex'], perception: 1, fortitude: 2, reflex: 1, will: 2,
    trainedSkills: ['Religion'], extraSkills: 3, weaponRank: 1,
    weapons: 'Trained: simple, martial, and unarmed. Simple weapons get a bigger damage die (Humble Strikes).', armor: 'Trained: light armor, medium armor and unarmored.', unarmoredRank: 1,
    ...text(WOI.classes, 'exemplar', WAR) },
  { id: 'commander', name: 'Commander', hp: 8, keyAttribute: ['int'], perception: 2, fortitude: 1, reflex: 2, will: 2,
    trainedSkills: ['Society'], extraSkills: 2, weaponRank: 1,
    weapons: 'Trained: simple, martial, and unarmed.', armor: 'Trained: all armor and unarmored.', unarmoredRank: 1,
    ...text(BC.classes, 'commander', BATTLECRY) },
  { id: 'guardian', name: 'Guardian', hp: 12, keyAttribute: ['str'], perception: 1, fortitude: 2, reflex: 1, will: 2,
    trainedSkills: ['Athletics'], extraSkills: 3, weaponRank: 1,
    weapons: 'Trained: simple, martial, and unarmed.', armor: 'Trained: all armor and unarmored.', unarmoredRank: 1,
    ...text(BC.classes, 'guardian', BATTLECRY) },
  { id: 'kineticist', name: 'Kineticist', hp: 8, keyAttribute: ['con'], perception: 1, fortitude: 2, reflex: 2, will: 1,
    trainedSkills: ['Nature'], extraSkills: 3, weaponRank: 1,
    weapons: 'Trained: simple and unarmed. Your elemental blasts use your class proficiency.', armor: 'Trained: light armor and unarmored.', unarmoredRank: 1,
    ...text(ROE.classes, 'kineticist', RAGE) },
  { id: 'psychic', name: 'Psychic', hp: 6, keyAttribute: ['int', 'cha'], keyNote: 'Set by your subconscious mind on the Subclass step: Intelligence for Gathered Lore and Precise Discipline, Charisma for Emotional Acceptance and Wandering Reverie.',
    perception: 1, fortitude: 1, reflex: 1, will: 2,
    trainedSkills: ['Occultism'], extraSkills: 3, weaponRank: 1,
    weapons: 'Trained: simple and unarmed.', armor: 'Untrained in armor. Trained: unarmored.', unarmoredRank: 1,
    spellcasting: { tradition: 'Occult' }, ...text(DA.classes, 'psychic', DARK) },
  { id: 'thaumaturge', name: 'Thaumaturge', hp: 8, keyAttribute: ['cha'], perception: 2, fortitude: 2, reflex: 1, will: 2,
    trainedSkills: ['Arcana', 'Nature', 'Occultism', 'Religion'], extraSkills: 3, weaponRank: 1,
    weapons: 'Trained: simple, martial, and unarmed.', armor: 'Trained: light armor, medium armor and unarmored.', unarmoredRank: 1,
    ...text(DA.classes, 'thaumaturge', DARK) },
  { id: 'gunslinger', name: 'Gunslinger', hp: 8, keyAttribute: ['dex'], perception: 2, fortitude: 2, reflex: 2, will: 1,
    trainedSkills: [], extraSkills: 3, weaponRank: 2,
    weapons: 'Expert: simple and martial firearms and crossbows. Trained: advanced firearms and crossbows, all other simple and martial weapons, and unarmed.',
    armor: 'Trained: light armor, medium armor and unarmored.', unarmoredRank: 1,
    ...text(GG.classes, 'gunslinger', GUNS) },
  { id: 'inventor', name: 'Inventor', hp: 8, keyAttribute: ['int'], perception: 1, fortitude: 2, reflex: 1, will: 2,
    trainedSkills: ['Crafting'], extraSkills: 3, weaponRank: 1,
    weapons: 'Trained: simple, martial, and unarmed.', armor: 'Trained: light armor, medium armor and unarmored.', unarmoredRank: 1,
    ...text(GG.classes, 'inventor', GUNS) },
];
