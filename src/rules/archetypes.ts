// Archetypes: which feats belong to which archetype, and what those feats give a character.
// The feats and their text are generated (library-data.ts); what they do is written by hand here from that text
// (Player Core, Player Core 2 and Starfinder Player Core). engine/archetypes.ts applies it.
// Tables are keyed by feat name. Anything not listed is rules text only, shown on the sheet like any other feat.
import { archetypeFeats, archetypes } from './library-data';
import type { Archetype } from './library';
import type { PickDef } from './picks';
import type { Attribute, FeatDef, Rank, Skill } from './types';

/** Archetypes by the link of each feat they list (borrowed class and skill feats included). */
const BY_URL = new Map<string, Archetype[]>();
for (const a of archetypes as Archetype[]) for (const f of a.feats) BY_URL.set(f.url, [...(BY_URL.get(f.url) ?? []), a]);
export const archetypesWith = (f: FeatDef): Archetype[] => BY_URL.get(f.url) ?? [];
export const isArchetypeFeat = (f: FeatDef) => f.traits.includes('Archetype');
export const isDedication = (f: FeatDef) => f.traits.includes('Dedication');

const DEDICATIONS = new Map(archetypeFeats.filter((f) => f.traits.includes('Dedication')).flatMap((f) => (BY_URL.get(f.url) ?? []).map((a) => [a.id, f as FeatDef])));
export const dedicationOf = (a: Archetype): FeatDef => DEDICATIONS.get(a.id)!;

// ---------- Choices inside archetype feats ----------

const sub = (classId: string, group: string, label: string): PickDef => ({ key: 'sub', label, pick: { kind: 'subclass', classId, group } });
const skillFeat = (label = 'Skill feat'): PickDef => ({ key: 'feat', label, pick: { kind: 'feat', type: 'skill', level: 'slot' } });
const lore = (key: string, label: string, optional = false): PickDef => ({ key, label, optional, pick: { kind: 'lore', increases: [3, 7, 15] } });
const text = (label: string, placeholder: string, optional = false): PickDef[] => [{ key: 'text', label, optional, pick: { kind: 'text', placeholder } }];
const terrain = (key: string, label: string): PickDef =>
  ({ key, label, pick: { kind: 'list', options: ['Rubble', 'Snow', 'Underbrush'].map((t) => ({ id: t.toLowerCase(), name: t })) } });
const skillMastery: PickDef[] = [
  { key: 'to-master', label: 'Skill from expert to master', pick: { kind: 'skill', need: 'expert' } },
  { key: 'to-expert', label: 'Skill from trained to expert', pick: { kind: 'skill', need: 'trained' } },
  skillFeat('Skill feat for one of those skills'),
];

export const ARCHETYPE_PICKS: Record<string, PickDef[]> = {
  'Bard Dedication': [sub('bard', 'muse', 'Muse')],
  'Druid Dedication': [sub('druid', 'druidic-order', 'Druidic order')],
  'Rogue Dedication': [skillFeat()],
  'Witch Dedication': [sub('witch', 'patron', 'Patron')],
  'Wizard Dedication': [sub('wizard', 'arcane-school', 'Arcane school')],
  'Barbarian Dedication': [sub('barbarian', 'instinct', 'Instinct')],
  'Champion Dedication': [sub('champion', 'cause', 'Cause')],
  'Oracle Dedication': [sub('oracle', 'mystery', 'Mystery')],
  'Sorcerer Dedication': [sub('sorcerer', 'bloodline', 'Bloodline')],
  'Swashbuckler Dedication': [sub('swashbuckler', 'style', 'Style')],
  'Mystic Dedication': [sub('mystic', 'connection', 'Connection')],
  'Witchwarper Dedication': [sub('witchwarper', 'paradox', 'Paradox'),
    { key: 'attr', label: 'Spellcasting attribute', pick: { kind: 'list', options: [{ id: 'int', name: 'Intelligence' }, { id: 'cha', name: 'Charisma' }] } }],
  'Specialized Operative': [sub('operative', 'specialization', 'Specialization'), skillFeat('Skill feat for that skill')],
  'Adaptive Talent': [skillFeat()],
  'Eldritch Archer Dedication': [{ key: 'tradition', label: "Spell tradition (leave empty if you already cast from spell slots)", optional: true,
    pick: { kind: 'list', options: ['Arcane', 'Divine', 'Occult', 'Primal'].map((t) => ({ id: t, name: t })) } }],
  'Devout Magic': [{ key: 'devotion', label: 'Devotion spell', pick: { kind: 'deity', what: 'devotion' } }],
  'Skill Mastery': skillMastery,
  'Skill Mastery (Rogue)': skillMastery,
  "Perfection's Path": [{ key: 'save', label: 'Save (expert to master)', pick: { kind: 'save', rank: 3, need: 2 } }],
  'Marshal Dedication': [{ key: 'skill', label: 'Skill', pick: { kind: 'skill', only: ['Diplomacy', 'Intimidation'] } }],
  'Settlement Scholastics': [lore('lore', 'Settlement Lore'), ...text('Language', 'a language spoken there')],
  'Gladiator Dedication': [lore('lore', 'Another Lore (only if you already had Gladiatorial Lore)', true)],
  'Pirate Dedication': [lore('lore', 'Sailing Lore, or a coastal city')],
  'Pirate Combat Training': [{ key: 'feat-name', label: 'Skill feat', pick: { kind: 'list', options: ['Combat Climber', 'Underwater Marauder'].map((n) => ({ id: n, name: n })) } }],
  'Linguist Dedication': text('Languages from Multilingual (taken twice)', 'e.g. Elven, Dwarven'),
  'Ritualist Dedication': text('Rituals learned', 'two uncommon rituals, more at 8th level', true),
  'Magic Ammunition': text('Three kinds of magic ammunition', 'common, 4th level or lower'),
  'Terrain Scout': [terrain('terrain', 'First terrain'), terrain('terrain-2', 'Second terrain')],
  'Starfinder Field Agent Dedication': [lore('lore', 'Another Lore (only if you already had Starfinder Lore)', true)],
  'Social Purview': [{ key: 'feat', label: 'Dedication feat', pick: { kind: 'feat', type: 'class', level: 'slot', dedication: 'any' } }],
  'Solarian Dedication': [{ key: 'solar-damage', label: 'Solar weapon damage', pick: { kind: 'list', options: [
    { id: 'B', name: 'Bludgeoning' }, { id: 'P', name: 'Piercing' }, { id: 'S', name: 'Slashing' }] } }],
};
// "You gain a 1st- or 2nd-level bard feat", then "You gain one bard feat" with half your level as your bard level.
for (const f of archetypeFeats) {
  const m = f.text.match(/(?:^|\. )You gain (?:(a 1st- or 2nd-level)|a|one) (\w+) feat\b/);
  if (!m || m[2] === 'skill') continue;
  const of = m[2][0].toUpperCase() + m[2].slice(1);
  ARCHETYPE_PICKS[f.name] = [{ key: 'feat', label: `${of} feat`, pick: { kind: 'feat', type: 'class', level: m[1] ? 2 : 'half', of } }];
}

// ---------- Skills ----------

/** Skills a feat trains. If you already have one, you train another of your choice instead. `sub`/`deity` stand for the
 *  skills of the option picked above and of your deity; an inner list means "pick one of these"; 'any' is a free pick. */
export type TrainRule = Skill | 'any' | 'sub' | 'deity' | 'tradition' | (Skill | 'sub')[];
export const TRAINS: Record<string, TrainRule[]> = {
  'Bard Dedication': ['Occultism', 'Performance'], 'Cleric Dedication': ['Religion', 'deity'], 'Druid Dedication': ['Nature', 'sub'],
  'Fighter Dedication': [['Acrobatics', 'Athletics']], 'Ranger Dedication': ['Survival'], 'Rogue Dedication': [['Stealth', 'Thievery'], 'any'],
  'Witch Dedication': ['tradition'], 'Wizard Dedication': ['Arcana'], 'Alchemist Dedication': ['Crafting'], 'Barbarian Dedication': ['Athletics'],
  'Champion Dedication': ['Religion', 'deity'], 'Investigator Dedication': ['Society', 'any'], 'Monk Dedication': [['Acrobatics', 'Athletics']],
  'Oracle Dedication': ['Religion', 'sub'], 'Sorcerer Dedication': ['sub'], 'Swashbuckler Dedication': [['Acrobatics', 'sub']],
  'Envoy Dedication': [['Deception', 'Diplomacy', 'Intimidation'], 'any'], 'Mystic Dedication': ['sub'], 'Soldier Dedication': ['Intimidation'],
  'Witchwarper Dedication': ['sub'], 'Specialized Operative': ['sub'],
};
/** Skills a feat raises to a rank. 'up' = trained, or expert if you were already trained. A number pair is [level, rank]. */
export const SKILL_RANKS: Record<string, { skills: Skill[]; rank: Rank | 'up'; later?: [level: number, rank: Rank][] }> = {
  'Acrobat Dedication': { skills: ['Acrobatics'], rank: 2, later: [[7, 3], [15, 4]] },
  'Archaeologist Dedication': { skills: ['Society', 'Thievery'], rank: 2 },
  'Dandy Dedication': { skills: ['Deception', 'Society'], rank: 'up' },
  'Herbalist Dedication': { skills: ['Nature'], rank: 2 },
  'Linguist Dedication': { skills: ['Society'], rank: 'up' },
  'Medic Dedication': { skills: ['Medicine'], rank: 2 },
  'Wrestler Dedication': { skills: ['Athletics'], rank: 2 },
  'Starfinder Field Agent Dedication': { skills: ['Society'], rank: 2 },
};
/** Lore skills a feat gives. `additional`: as the Additional Lore feat, going up at 3rd, 7th and 15th level.
 *  `society`: expert once you are legendary in Society. */
export const LORES: Record<string, { names: string[]; how: 'additional' | 'society' }> = {
  'Gladiator Dedication': { names: ['Gladiatorial Lore'], how: 'additional' },
  'Viking Dedication': { names: ['Sailing Lore', 'Warfare Lore'], how: 'additional' },
  'Starfinder Field Agent Dedication': { names: ['Starfinder Lore'], how: 'additional' },
  'Gossip Lore': { names: ['Gossip Lore'], how: 'society' },
  'Mission Briefing': { names: ['Mission Lore'], how: 'society' },
};

// ---------- Saves, defenses, weapons ----------

export const MASTERED: Record<string, 'fortitude' | 'reflex' | 'will' | 'perception'> = {
  'Master Spotter': 'perception', 'Master Spotter (Ranger)': 'perception', 'Master Spy': 'perception',
  Evasiveness: 'reflex', 'Evasiveness (Rogue)': 'reflex', "Juggernaut's Fortitude": 'fortitude', "Soldier's Toughness": 'fortitude',
};
/** 3 more Hit Points for every feat you have from the archetype. */
export const RESILIENCY = ['Fighter Resiliency', 'Ranger Resiliency', 'Barbarian Resiliency', 'Champion Resiliency', 'Monk Resiliency',
  'Operative Resiliency', "Solarian's Resiliency", "Soldier's Resiliency"];
/** Light and medium armor training, or heavy if you already had both. It goes up with your class's armor. */
export const ARMOR_FEATS = ['Champion Dedication', 'Sentinel Dedication', 'Soldier Dedication'];
/** Martial weapons that count as simple ones for proficiency. */
export const FAMILIAR_WEAPONS: Record<string, string[]> = {
  'Tools of the Trade': ['Bola', 'Sap', 'Whip'],
  'Performative Weapons Training': ['Bo Staff', 'Dueling Cape', 'Spiked Chain', 'Sword Cane', 'Trident', 'War Flail', 'Whip'],
  'Pirate Combat Training': ['Hatchet', 'Rapier', 'Scimitar', 'Whip'],
  'Viking Weapon Familiarity': ['Battle Axe', 'Hatchet', 'Longsword', 'Shield Boss', 'Shield Spikes', 'Shortsword'],
};
/** Fists that deal 1d6 (the monk's powerful fist). */
export const STRONG_FISTS = ['Monk Dedication', 'Martial Artist Dedication'];
/** Class DCs a dedication trains, and the feat that makes one expert. */
export const CLASS_DCS: Record<string, { classId: string; expert?: string }> = {
  'Fighter Dedication': { classId: 'fighter' }, 'Ranger Dedication': { classId: 'ranger' }, 'Rogue Dedication': { classId: 'rogue' },
  'Alchemist Dedication': { classId: 'alchemist', expert: 'Alchemical Power' }, 'Barbarian Dedication': { classId: 'barbarian' }, 'Champion Dedication': { classId: 'champion' },
  'Investigator Dedication': { classId: 'investigator' }, 'Monk Dedication': { classId: 'monk' }, 'Swashbuckler Dedication': { classId: 'swashbuckler' },
  'Envoy Dedication': { classId: 'envoy' }, 'Operative Dedication': { classId: 'operative' }, 'Solarian Dedication': { classId: 'solarian', expert: 'Solar Manifestation Expert' },
  'Soldier Dedication': { classId: 'soldier' },
};

// ---------- Feats, actions and class features gained ----------

export const GRANTED_FEATS: Record<string, string[]> = {
  Contortionist: ['Quick Squeeze'], 'Bastion Dedication': ['Reactive Shield'], 'Dual-Weapon Warrior Dedication': ['Double Slice'], 'Duelist Dedication': ['Quick Draw'],
  'Scroll Trickster Dedication': ['Trick Magic Item'], 'Snarecrafter Dedication': ['Snare Crafting'], 'Quick Fix': ['Rapid Affixture'],
  'Viking Weapon Familiarity': ['Shield Block'], 'Wrestler Dedication': ['Titan Wrestler'], 'Witch Dedication': ['Familiar'], 'Linguist Dedication': ['Multilingual'],
  'Alchemist Dedication': ['Alchemical Crafting'], 'Advanced Alchemy': ['Alchemical Crafting'], 'Herbalist Dedication': ['Alchemical Crafting'], 'Poisoner Dedication': ['Alchemical Crafting'],
};
/** Actions from the actions list. */
export const GRANTED_ACTIONS: Record<string, string[]> = {
  'Reactive Striker': ['Reactive Strike'], 'Ranger Dedication': ['Hunt Prey'], 'Bounty Hunter Dedication': ['Hunt Prey'], 'Alchemist Dedication': ['Quick Alchemy'],
  'Barbarian Dedication': ['Rage'], 'Beastmaster Dedication': ['Call Companion'], 'Celebrity Dedication': ['Upstage'], 'Dandy Dedication': ['Influence Rumor'],
  'Investigator Dedication': ['Pursue a Lead', 'Clue In'], "Investigator's Stratagem": ['Devise a Stratagem'], "Monk's Flurry": ['Flurry of Blows'],
  "Swashbuckler's Riposte": ['Opportune Riposte'], 'Envoy Dedication': ["Get 'Em"], 'Vitality Network': ['Transfer Vitality'], 'Operative Dedication': ['Aim'],
  'Solarian Dedication': ['Attune', 'Re-Forge Solar Weapon'], 'Solar Nimbus': ['Nimbus Surge'], 'Witchwarper Dedication': ['Warp Reality'],
};
/** Actions described inside a feat's own text, with their cost. */
export const INLINE_ACTIONS: Record<string, { name: string; actions: string; traits: string[] }> = {
  'Assassin Dedication': { name: 'Mark for Death', actions: 'Three Actions', traits: ['Concentrate'] },
  'Eldritch Archer Dedication': { name: 'Eldritch Shot', actions: 'Three Actions', traits: [] },
  'Magic Ammunition': { name: 'Transform Ammunition', actions: 'Free Action', traits: ['Magical'] },
  'Poison Coat': { name: 'Once Bitten', actions: 'Reaction', traits: [] },
  'Pirate Dedication': { name: 'Boarding Assault', actions: 'Two Actions', traits: ['Flourish'] },
  'Scrounger Dedication': { name: 'Cobble Together', actions: '', traits: ['Exploration'] },
  'Finishing Precision': { name: 'Basic Finisher', actions: 'Single Action', traits: ['Finisher', 'Swashbuckler'] },
};
/** Class features gained, so their rules can be shown under the feat. The feat's own text says what is different. */
export const GRANTED_FEATURES: Record<string, [classId: string, feature: string][]> = {
  'Rogue Dedication': [['rogue', 'Surprise Attack']], 'Sneak Attacker': [['rogue', 'Sneak Attack']], 'Assassin Dedication': [['rogue', 'Sneak Attack']], 'Uncanny Dodge': [['rogue', 'Deny Advantage']],
  'Investigator Dedication': [['investigator', 'On the Case']], 'Keen Recollection': [['investigator', 'Keen Recollection']],
  'Monk Dedication': [['monk', 'Powerful Fist']], 'Swashbuckler Dedication': [['swashbuckler', 'Panache'], ['swashbuckler', 'Stylish Combatant']],
  'Finishing Precision': [['swashbuckler', 'Precise Strike']], 'Devout Blessing': [['champion', 'Blessing of the Devoted']], 'Chemical Contagion': [['alchemist', 'Greater Field Discovery']],
  'Envoy Dedication': [['envoy', 'Envoy Directives']], 'Adaptive Talent': [['envoy', 'Adaptive Talent']], "Leader's Confidence": [['envoy', "Leader's Confidence"]],
  'Mystic Dedication': [['mystic', 'Mystic Bond']], 'Vitality Network': [['mystic', 'Vitality Network']], 'Solarian Dedication': [['solarian', 'Stellar Attunement']],
  'Suppressing Fire': [['soldier', 'Suppressing Fire']], 'Primary Target': [['soldier', 'Primary Target']], 'Witchwarper Dedication': [['witchwarper', 'Quantum Field']],
};

// ---------- Spells ----------

/** Archetypes that cast spells: slots come from "Basic/Expert/Master <name> Spellcasting", extra ones from `breadth`. */
export const CASTING: Record<string, { attr: Attribute; tradition: string | null; spontaneous?: boolean; cantrips: number; breadth?: string }> = {
  Bard: { attr: 'cha', tradition: 'Occult', spontaneous: true, cantrips: 2, breadth: 'Occult Breadth' },
  Cleric: { attr: 'wis', tradition: 'Divine', cantrips: 2, breadth: 'Divine Breadth' },
  Druid: { attr: 'wis', tradition: 'Primal', cantrips: 2, breadth: 'Primal Breadth' },
  Witch: { attr: 'int', tradition: null, cantrips: 1, breadth: "Patron's Breadth" },
  Wizard: { attr: 'int', tradition: 'Arcane', cantrips: 2, breadth: 'Arcane Breadth' },
  Oracle: { attr: 'cha', tradition: 'Divine', spontaneous: true, cantrips: 2, breadth: 'Mysterious Breadth' },
  Sorcerer: { attr: 'cha', tradition: null, spontaneous: true, cantrips: 2, breadth: 'Bloodline Breadth' },
  'Eldritch Archer': { attr: 'cha', tradition: null, spontaneous: true, cantrips: 1 },
  Mystic: { attr: 'wis', tradition: null, spontaneous: true, cantrips: 2, breadth: 'Expanded Connection' },
  Witchwarper: { attr: 'int', tradition: null, spontaneous: true, cantrips: 2, breadth: 'Quantum Breadth' },
};
/** Attribute and tradition for archetypes, and classes, that only ever give focus spells. */
export const FOCUS_ONLY: Record<string, { attr: Attribute; tradition: string }> = {
  Champion: { attr: 'cha', tradition: 'Divine' }, 'Blessed One': { attr: 'cha', tradition: 'Divine' }, Beastmaster: { attr: 'cha', tradition: 'Primal' },
  Monk: { attr: 'wis', tradition: 'Divine or occult' }, Ranger: { attr: 'wis', tradition: 'Primal' },
};
/** Focus spells and composition cantrips. 'sub' = the first focus spell of the option picked with the dedication. */
export const FOCUS_SPELLS: Record<string, string> = {
  'Counter Perform': 'Counter Performance', 'Anthemic Performance': 'Courageous Anthem', 'Order Spell': 'sub', 'Arcane School Spell': 'sub', 'First Revelation': 'sub',
  'Basic Bloodline Spell': 'sub', 'Basic Epiphany': 'sub', 'Basic Warp Spell': 'sub', 'Blessed One Dedication': 'Lay on Hands', 'Blessed Sacrifice': "Protector's Sacrifice",
  "Beastmaster's Trance": 'Beastmaster Trance',
};
/** Innate spells: perDay is empty for cantrips. */
export const INNATE_SPELLS: Record<string, { spells: string[]; tradition: string; perDay?: number }> = {
  'Magical Scholastics': { spells: ['Detect Magic', 'Guidance', 'Read Aura'], tradition: 'Occult' },
  'Greater Magical Scholastics': { spells: ['Augury', 'Locate', 'Veil of Privacy'], tradition: 'Occult', perDay: 1 },
};
