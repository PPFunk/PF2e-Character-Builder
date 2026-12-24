// Pathfinder 2e Player Core 2 options: its ancestries, heritages, backgrounds and classes.
// Game numbers were checked against Archives of Nethys (2e.aonprd.com) in December 2026.
// Descriptive text comes from pf2e-pc2-text.ts, which `scripts/import_aon.py --book pc2` generates.
// Pathfinder Player Core 2 content is used under the ORC License.
import type { Ancestry, Attribute, Background, ClassDef, Heritage, Skill } from './types';
import { SKILLS } from './types';
import * as T from './pf2e-pc2-text';

export const PC2 = 'player-core-2';
const A = T.ancestries;
const anc = (id: keyof typeof A, rest: Omit<Ancestry, 'id' | 'name' | 'summary' | 'source'>): Ancestry =>
  ({ id, name: A[id].name, summary: A[id].summary, source: PC2, ...rest });

export const ancestries2: Ancestry[] = [
  anc('catfolk', { hp: 8, size: 'Medium', speed: 25, boosts: ['dex', 'cha', 'free'], flaws: ['wis'], vision: 'Low-Light Vision', languages: ['Common', 'Amurrun'], special: 'Land on Your Feet', rarity: 'uncommon' }),
  anc('hobgoblin', { hp: 8, size: 'Medium', speed: 25, boosts: ['con', 'int', 'free'], flaws: ['wis'], vision: 'Darkvision', languages: ['Common', 'Goblin'], rarity: 'uncommon' }),
  anc('kholo', { hp: 8, size: 'Medium', speed: 25, boosts: ['str', 'int', 'free'], flaws: ['wis'], vision: 'Low-Light Vision', languages: ['Common', 'Kholo'], special: 'Bite (1d6 piercing)', rarity: 'uncommon' }),
  anc('kobold', { hp: 6, size: 'Small', speed: 25, boosts: ['dex', 'cha', 'free'], flaws: ['con'], vision: 'Darkvision', languages: ['Common', 'Sakvroth'], rarity: 'uncommon' }),
  anc('lizardfolk', { hp: 8, size: 'Medium', speed: 25, boosts: ['str', 'wis', 'free'], flaws: ['int'], vision: 'Normal vision', languages: ['Common', 'Iruxi'], special: 'Claws, Aquatic Adaptation', rarity: 'uncommon' }),
  anc('ratfolk', { hp: 6, size: 'Small', speed: 25, boosts: ['dex', 'int', 'free'], flaws: ['str'], vision: 'Low-Light Vision', languages: ['Common', 'Ysoki'], special: 'Cheek Pouches', rarity: 'uncommon' }),
  anc('tengu', { hp: 6, size: 'Medium', speed: 25, boosts: ['dex', 'free'], flaws: [], vision: 'Low-Light Vision', languages: ['Common', 'Tengu'], special: 'Sharp Beak (1d6 piercing)', rarity: 'uncommon' }),
  anc('tripkee', { hp: 6, size: 'Small', speed: 25, boosts: ['dex', 'wis', 'free'], flaws: ['str'], vision: 'Low-Light Vision', languages: ['Common', 'Tripkee'], special: 'Natural Climber', rarity: 'uncommon' }),
];

// Mechanical effects the character sheet uses. All other heritage effects are shown as text.
const HERITAGE_EFFECTS: Record<string, Partial<Heritage>> = {
  'cave-kholo': { vision: 'Darkvision' },
  'deep-rat': { vision: 'Darkvision' },
  dhampir: { vision: 'versatile' },
  duskwalker: { vision: 'versatile' },
  'dragonscaled-kobold': { hp: 10 },
  'great-kholo': { hp: 10 },
  'thickskin-tripkee': { hp: 8 },
  'riverside-tripkee': { extraSenses: 'Swim Speed 15 ft' },
  'tunnelflood-kobold': { extraSenses: 'Swim Speed 15 ft' },
  'wavediver-tengu': { extraSenses: 'Swim Speed 15 ft' },
  'wetlander-lizardfolk': { extraSenses: 'Swim Speed 15 ft' },
  'hunting-catfolk': { extraSenses: 'Imprecise scent 30 ft' },
  'longsnout-rat': { extraSenses: 'Imprecise scent 30 ft' },
  'ant-kholo': { trainedSkill: 'Deception' },
  'shadow-rat': { trainedSkill: 'Intimidation' },
  'sweetbreath-kholo': { trainedSkill: 'Diplomacy' },
  'woodstalker-lizardfolk': { trainedSkill: 'Stealth', feats: ['Terrain Stalker'] },
  'cliffscale-lizardfolk': { feats: ['Combat Climber'] },
  'nine-lives-catfolk': { feats: ['Diehard'] },
  'runtboss-hobgoblin': { feats: ['Group Coercion'] },
  'shortshanks-hobgoblin': { feats: ['Ride'] },
  'tunnel-rat': { feats: ['Quick Squeeze'] },
};
export const VERSATILE2 = ['dhampir', 'dragonblood', 'duskwalker'];
// Heritage names end with the ancestry name, except ratfolk ("Deep Rat").
const ancestryOf = (name: string) => (name.endsWith(' Rat') ? 'ratfolk' : ancestries2.find((a) => name.endsWith(a.name))!.id);

export const heritages2: Heritage[] = Object.entries(T.heritages).map(([id, h]) => ({
  id,
  name: h.name,
  ancestryId: VERSATILE2.includes(id) ? 'versatile' : ancestryOf(h.name),
  rarity: (h.rarity === 'common' ? 'common' : 'uncommon') as Heritage['rarity'],
  summary: h.text,
  url: h.url,
  source: PC2,
  ...HERITAGE_EFFECTS[id],
}));

// Backgrounds: boosts, skill, Lore and feat come straight from Archives of Nethys. Rare backgrounds
// (Amnesiac, Blessed, Cursed and so on) have special rules the app doesn't handle yet, so they are left out.
const ATTR: Record<string, Attribute> = { Strength: 'str', Dexterity: 'dex', Constitution: 'con', Intelligence: 'int', Wisdom: 'wis', Charisma: 'cha' };
const LORE_PROMPTS: Record<string, { prompt: string; example: string }> = {
  courier: { prompt: 'Name your city of origin', example: 'Absalom Lore' },
  refugee: { prompt: 'Name the settlement you came from', example: 'Absalom Lore' },
  scavenger: { prompt: 'Name the settlement you scavenged in', example: 'Absalom Lore' },
  'tax-collector': { prompt: 'Name the settlement that employed you', example: 'Absalom Lore' },
};
const BG_FEAT: Record<string, string> = { driver: 'Assurance (Acrobatics)' };

export const backgrounds2: Background[] = Object.entries(T.backgrounds)
  .filter(([, b]) => b.rarity === 'common')
  .map(([id, b]) => {
    const skills = b.skills as readonly string[];
    const skill = skills.find((s) => (SKILLS as readonly string[]).includes(s)) as Skill;
    const loreText = skills.find((s) => s !== skill) ?? '';
    const lore = LORE_PROMPTS[id] ?? (loreText.includes(' or ')
      ? loreText.replace(/ skill\.$/, '').split(' or ').map((x) => (x.endsWith('Lore') ? x : `${x} Lore`))
      : loreText);
    return {
      id, name: b.name, source: PC2,
      boostChoices: (b.attributes as readonly string[]).map((a) => ATTR[a]),
      skill, lore, skillFeat: BG_FEAT[id] ?? (b.feats as readonly string[])[0],
      summary: b.summary, rules: b.rules,
    };
  });

const C = T.classes;
const text = (id: keyof typeof C) => ({ intro: C[id].intro, combat: C[id].combat, social: C[id].social, exploring: C[id].exploring, source: PC2 });
export const classes2: ClassDef[] = [
  { id: 'alchemist', name: 'Alchemist', hp: 8, keyAttribute: ['int'], perception: 1, fortitude: 2, reflex: 2, will: 1,
    trainedSkills: ['Crafting'], extraSkills: 3, weaponRank: 1,
    weapons: 'Trained: simple weapons, alchemical bombs and unarmed.', armor: 'Trained: light armor, medium armor and unarmored.', unarmoredRank: 1,
    ...text('alchemist') },
  { id: 'barbarian', name: 'Barbarian', hp: 12, keyAttribute: ['str'], perception: 2, fortitude: 2, reflex: 1, will: 2,
    trainedSkills: ['Athletics'], extraSkills: 3, weaponRank: 1,
    weapons: 'Trained: simple, martial, and unarmed.', armor: 'Trained: light armor, medium armor and unarmored.', unarmoredRank: 1,
    ...text('barbarian') },
  { id: 'champion', name: 'Champion', hp: 10, keyAttribute: ['str', 'dex'], perception: 1, fortitude: 2, reflex: 1, will: 2,
    trainedSkills: ['Religion'], extraSkills: 2, subclassSkill: 'your deity', weaponRank: 1,
    weapons: 'Trained: simple, martial, and unarmed.', armor: 'Trained: all armor and unarmored.', unarmoredRank: 1,
    spellcasting: { tradition: 'Divine', focusOnly: true, attribute: 'cha' }, ...text('champion') },
  { id: 'investigator', name: 'Investigator', hp: 8, keyAttribute: ['int'], perception: 2, fortitude: 1, reflex: 2, will: 2,
    trainedSkills: ['Society'], extraSkills: 4, weaponRank: 1,
    weapons: 'Trained: simple, martial, and unarmed.', armor: 'Trained: light armor and unarmored.', unarmoredRank: 1,
    ...text('investigator') },
  { id: 'monk', name: 'Monk', hp: 10, keyAttribute: ['str', 'dex'], perception: 1, fortitude: 2, reflex: 2, will: 2,
    trainedSkills: [], extraSkills: 4, weaponRank: 1,
    weapons: 'Trained: simple and unarmed. Your fists deal 1d6 (Powerful Fist).', armor: 'Untrained in armor. Expert: unarmored.', unarmoredRank: 2,
    ...text('monk') },
  { id: 'oracle', name: 'Oracle', hp: 8, keyAttribute: ['cha'], perception: 1, fortitude: 1, reflex: 1, will: 2,
    trainedSkills: ['Religion'], extraSkills: 3, weaponRank: 1,
    weapons: 'Trained: simple and unarmed.', armor: 'Trained: light armor and unarmored.', unarmoredRank: 1,
    spellcasting: { tradition: 'Divine' }, ...text('oracle') },
  { id: 'sorcerer', name: 'Sorcerer', hp: 6, keyAttribute: ['cha'], perception: 1, fortitude: 1, reflex: 1, will: 2,
    trainedSkills: [], extraSkills: 2, weaponRank: 1,
    weapons: 'Trained: simple and unarmed.', armor: 'Untrained in armor. Trained: unarmored.', unarmoredRank: 1,
    spellcasting: { tradition: 'Set by your bloodline' }, ...text('sorcerer') },
  { id: 'swashbuckler', name: 'Swashbuckler', hp: 10, keyAttribute: ['dex'], perception: 2, fortitude: 1, reflex: 2, will: 2,
    trainedSkills: ['Acrobatics'], extraSkills: 4, weaponRank: 1,
    weapons: 'Trained: simple, martial, and unarmed.', armor: 'Trained: light armor and unarmored.', unarmoredRank: 1,
    ...text('swashbuckler') },
];
