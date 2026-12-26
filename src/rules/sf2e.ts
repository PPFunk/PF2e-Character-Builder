// Starfinder 2e Player Core options: its ancestries, heritages, backgrounds and classes.
// Game numbers come from Archives of Nethys (2e.aonsrd.com, December 2026), mostly read straight from
// the imported data in sf2e-text.ts (`python3 scripts/import_sf.py`); class numbers are written by hand.
// Starfinder Player Core content is used under the ORC License.
//
// Every id starts with "sf-" (except classes, whose names don't clash with Pathfinder's), and every
// option has source 'sf-player-core', so a Starfinder character only ever sees Starfinder options.
import type { Ancestry, Attribute, Background, BoostSlot, ClassDef, Heritage, Skill } from './types';
import { SKILLS } from './types';
import * as T from './sf2e-text';

export const SF = 'sf-player-core';
const ATTR: Record<string, Attribute> = { Strength: 'str', Dexterity: 'dex', Constitution: 'con', Intelligence: 'int', Wisdom: 'wis', Charisma: 'cha' };

// Borai and prismeni are "versatile ancestries": a heritage any ancestry can take.
const VERSATILE = ['sf-borai', 'sf-prismeni'];
const ANCESTRY_SPECIAL: Record<string, string> = {
  'sf-android': 'Constructed: +1 to saves against diseases, poisons and radiation',
  'sf-barathu': 'Floats; Limited Telepathy 30 ft',
  'sf-kasatha': 'Four-Armed',
  'sf-lashunta': 'Limited Telepathy 30 ft; pick damaya or korasha as your heritage',
  'sf-shirren': 'Limited Telepathy 30 ft',
  'sf-skittermander': 'Six-Armed',
  'sf-ysoki': 'Sharp Teeth (jaws 1d4 piercing)',
};

export const sfAncestries: Ancestry[] = Object.entries(T.ancestries)
  .filter(([id]) => !VERSATILE.includes(id))
  .map(([id, a]) => ({
    id, name: a.name, summary: a.summary, source: SF,
    hp: a.hp ?? 8, size: (a.size ?? 'Medium') as Ancestry['size'], speed: a.speed ?? 25,
    boosts: (a.attributes as readonly string[]).map((x) => (x === 'Free' ? 'free' : ATTR[x])) as BoostSlot[],
    flaws: (a.flaws as readonly string[]).map((x) => ATTR[x]),
    vision: (a.vision ?? 'Normal vision') as Ancestry['vision'],
    languages: [...(a.languages as readonly string[])].sort((x, y) => (x === 'Common' ? -1 : y === 'Common' ? 1 : x.localeCompare(y))),
    special: ANCESTRY_SPECIAL[id],
  }));

// Mechanical effects the character sheet uses. All other heritage effects are shown as text.
const HERITAGE_EFFECTS: Record<string, Partial<Heritage>> = {
  'sf-skilled-human': { grantsSkillChoice: true },
  'sf-versatile-human': { feats: ['General feat of your choice'] },
  'sf-golarion-survivor-human': {},
  'sf-artificial-scion-android': { trainedSkill: 'Computers', feats: ['Phreaker'] },
  'sf-akitonian-kasatha': { feats: ['Quick Jump'] },
  'sf-akitonian-ysoki': { trainedSkill: 'Crafting' },
  'sf-manufacturer-barathu': { trainedSkill: 'Crafting', feats: ['Serum Crafting'] },
  'sf-shipborn-ysoki': { trainedSkill: 'Piloting' },
  'sf-tempering': { trainedSkill: 'Society', feats: ['Streetwise'] },
  'sf-damaya-lashunta': { trainedSkill: 'Diplomacy', boost: 'int', flaw: 'con', feats: ['Additional Lore'] },
  'sf-korasha-lashunta': { hp: 8, boost: 'str', flaw: 'wis' },
  'sf-merged-barathu': { hp: 10, size: 'Large' },
  'sf-early-stage-barathu': { size: 'Small', feats: ['Quick Squeeze'] },
  'sf-sand-roamer': { size: 'Small' },
  'sf-briskwander-vesk': { speedDelta: 5 },
  'sf-deep-ysoki': { vision: 'Darkvision' },
  'sf-gadraveech-skittermander': { vision: 'Darkvision' },
  'sf-nightstalker-vesk': { vision: 'Darkvision' },
  'sf-longsnout-ysoki': { extraSenses: 'Imprecise scent 30 ft' },
  'sf-winged-shirren': { extraSenses: 'Fly Speed 15 ft' },
  'sf-scrabbler-skittermander': { extraSenses: 'Climb Speed equal to your land Speed' },
  'sf-skitter-raised': { feats: ['Group Impression'] },
  'sf-tunnel-ysoki': { feats: ['Quick Squeeze'] },
  'sf-warblood-vesk': { feats: ['Brutal Anatomy'] },
  'sf-borai': { traits: ['Borai'] },
  'sf-prismeni': { traits: ['Prismeni'] },
};

export const sfHeritages: Heritage[] = Object.entries(T.heritages).map(([id, h]) => ({
  id, name: h.name, summary: h.text, url: h.url, source: SF,
  ancestryId: VERSATILE.includes(h.ancestry) ? 'versatile' : h.ancestry,
  rarity: (h.rarity === 'common' ? 'common' : 'uncommon') as Heritage['rarity'],
  ...HERITAGE_EFFECTS[id],
}));

// Backgrounds: boosts, skill, Lore and feat come straight from Archives of Nethys. Disciple and Raised by Belief
// depend on the deity (engine/deity.ts fills in the skill, Lore and boost); Timelost has two free boosts.
const isSkill = (s: string): s is Skill => (SKILLS as readonly string[]).includes(s);
function loreOf(text: string): Background['lore'] {
  const t = text.replace(/ Lore Lore$/, ' Lore').trim();
  if (/^related to one city or region/.test(t)) return { prompt: 'Name the city or region you visited often', example: 'Absalom Station Lore' };
  if (/^Lore (about|for|related)/.test(t)) {
    const what = t.replace(/^Lore (about|for|related to) /, '').replace(/^(a|an|your) /, '');
    return { prompt: `Name your Lore (${what})`, example: /planet/.test(t) ? 'Castrovel Lore' : /settlement/.test(t) ? 'Absalom Station Lore' : 'Computers Lore' };
  }
  if (t.includes(' or ')) return t.replace(/ Lore$/, '').split(' or ').map((x) => `${x} Lore`);
  return t;
}

const ANY_ATTR = ['str', 'dex', 'con', 'int', 'wis', 'cha'] as Attribute[];
const DEITY_LORE = { prompt: 'Name your deity', example: 'Abadar Lore' };
const SPECIAL_BG: Record<string, Partial<Background>> = {
  'sf-disciple': { boostChoices: ANY_ATTR, skill: 'any', lore: DEITY_LORE, skillFeat: 'Religious Talisman', note: 'Pick your deity below: it sets the boost, skill and Lore.' },
  'sf-raised-by-belief': { boostChoices: ANY_ATTR, skill: 'any', lore: DEITY_LORE, skillFeat: "Assurance (your deity's skill)", note: 'Pick your deity below: it sets the boost, skill and Lore.' },
  'sf-timelost': { boostChoices: ANY_ATTR, skill: 'Society', lore: 'History Lore', skillFeat: 'Dubious Knowledge', note: 'Two free boosts.' },
};

export const sfBackgrounds: Background[] = Object.entries(T.backgrounds)
  .map(([id, b]) => {
    if (SPECIAL_BG[id]) return { id, name: b.name, source: SF, summary: b.summary, rules: b.rules, ...SPECIAL_BG[id] } as Background;
    const skills = b.skills as readonly string[];
    const trained = skills.filter(isSkill);
    const loreText = skills.find((s) => !isSkill(s)) ?? '';
    return {
      id, name: b.name, source: SF,
      boostChoices: (b.attributes as readonly string[]).map((a) => ATTR[a]),
      skill: trained.length > 1 ? trained : trained[0], lore: loreOf(loreText),
      skillFeat: (b.feats as readonly string[])[0] ?? '',
      summary: b.summary, rules: b.rules,
    } as Background;
  });

const C = T.classes;
const text = (id: keyof typeof C) => ({ intro: C[id].intro, combat: C[id].combat, social: C[id].social, exploring: C[id].exploring, source: SF });
export const sfClasses: ClassDef[] = [
  { id: 'envoy', name: 'Envoy', hp: 8, keyAttribute: ['cha'], perception: 1, fortitude: 1, reflex: 2, will: 2,
    trainedSkills: [['Deception', 'Diplomacy', 'Intimidation']], extraSkills: 6, weaponRank: 1,
    weapons: 'Trained: simple, martial and unarmed.', armor: 'Trained: light armor and unarmored.', unarmoredRank: 1, ...text('envoy') },
  { id: 'mystic', name: 'Mystic', hp: 6, keyAttribute: ['wis'], perception: 1, fortitude: 1, reflex: 1, will: 2,
    trainedSkills: [], extraSkills: 3, weaponRank: 1,
    weapons: 'Trained: simple and unarmed.', armor: 'Trained: light armor and unarmored.', unarmoredRank: 1,
    spellcasting: { tradition: 'Set by your connection' }, ...text('mystic') },
  { id: 'operative', name: 'Operative', hp: 8, keyAttribute: ['dex'], perception: 2, fortitude: 1, reflex: 2, will: 2,
    trainedSkills: [], extraSkills: 3, weaponRank: 2,
    weapons: 'Expert: simple and martial guns. Trained: advanced guns, simple and martial weapons, and unarmed.', armor: 'Trained: light armor and unarmored.', unarmoredRank: 1, ...text('operative') },
  { id: 'solarian', name: 'Solarian', hp: 10, keyAttribute: ['str'], perception: 2, fortitude: 1, reflex: 2, will: 2,
    trainedSkills: ['Athletics'], extraSkills: 4, weaponRank: 1,
    weapons: 'Trained: simple, martial and unarmed. Your solar weapon and solar flare are martial weapons.', armor: 'Trained: light armor, medium armor and unarmored.', unarmoredRank: 1, ...text('solarian') },
  { id: 'soldier', name: 'Soldier', hp: 10, keyAttribute: ['con'], perception: 1, fortitude: 2, reflex: 1, will: 2,
    trainedSkills: ['Intimidation'], extraSkills: 3, weaponRank: 1,
    weapons: 'Trained: simple, martial and unarmed.', armor: 'Trained: all armor and unarmored.', unarmoredRank: 1, ...text('soldier') },
  { id: 'witchwarper', name: 'Witchwarper', hp: 8, keyAttribute: ['cha', 'int'], perception: 1, fortitude: 1, reflex: 1, will: 2,
    trainedSkills: [], extraSkills: 3, weaponRank: 1,
    weapons: 'Trained: simple and unarmed.', armor: 'Trained: light armor and unarmored.', unarmoredRank: 1,
    spellcasting: { tradition: 'Set by your paradox' }, ...text('witchwarper') },
];
