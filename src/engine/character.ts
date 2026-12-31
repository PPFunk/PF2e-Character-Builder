// The rules engine: takes the player's choices and works out the numbers.
// Kept separate from the screens so it can be tested and reused on any device.
import { ATTRIBUTES, SKILLS, SKILL_ATTRIBUTE, skillsFor } from '../rules/types';
import type { Ancestry, Attribute, Background, ClassDef, Heritage, Rank, Skill } from '../rules/types';
import type { FeatDef } from '../rules/types';
import { ancestries, backgroundFeat, backgrounds, classes, heritages } from '../rules/pf2e';
import { allFeatPrintings, feats as ALL_FEATS, classFeatures, items as ALL_ITEMS } from '../rules/all';
import {
  ANCESTRY_FEAT_LEVELS, BOOST_LEVELS, DOCTRINES, GENERAL_FEAT_LEVELS, PROGRESSION, WEAPON_SPEC,
  classFeatLevels, maxSkillRank, skillFeatLevels, skillIncreaseLevels,
} from '../rules/progression';
import type { DoctrineId, ProfStat } from '../rules/progression';
import { subclassGroups } from '../rules/subclasses';
import { bookOn, isSf } from '../rules/sources';
import { ARMOR_TRAINING, findItem, WEAPON_TRAINING } from '../rules/equipment';
import { EXPERIENCE, weaponFeats } from './weaponpicks';
import { armorWorn, gearItem, handwraps } from './runes';
import { reloadHint, weaponFacts, type WeaponFact } from './weaponstats';
import { giftSenses, giftStrikes, landSpeed, noFist, otherSpeeds, pickedBody } from './gifts';
import type { ItemDef } from '../rules/types';
import type { SubclassOption } from '../rules/subclasses';
import { addFlat, strikeBonuses, type Applied, type BonusContext, type Extra } from './bonuses';
import { hitOptions, strikePenalties, type AttackPenalty, type AttackWeapon } from './attacks';
import { grantedSpells } from './spells';
import { effectId } from './abilityeffects';
import { gather, type RollNote } from './rollnotes';
import { activeEffects, activeMods, modsFor, type EffectDef, type EffectInfo, type Mod } from './effects';
import { picksForFeat } from '../rules/picks';
import { blastOf, ELEMENTS, kineticElements } from '../rules/classchoices';
import { deityBackground, deityFeatProblems, deityProblems, deitySkillGrants, getDeity, isAvenger, isFavoredWeapon, needsDeity } from './deity';
import { deityAttributes } from '../rules/deities';
import { activePicks, classPicks, listOption, pickFeats, pickValue, secondSolarWeapon, solarWeapon } from './picks';
import { featSkills, featTraining, loreSkills, todaysSkills, type LoreSkill } from './training';
import { remembered } from './memo';
import { adoptedAncestries, assuranceSkills, pickProblems, dragonDamageType, pickedGroups, pickMovement, pickSaveRanks, pickSpeed, pickStrikes, pickTrainedSkills } from './picks';
import {
  archetypeArmor, archetypeClassDCs, archetypeElements, archetypeFocusSpells, archetypeGrantedFeats, archetypeInstinct, archetypeOffers, archetypePrereq, archetypeProblems, archetypeSaves, archetypeSkillRanks,
  archetypeSolarWeapon, hasSolarFlare, mindWeapon, resiliency, spellSources, weaponTraining, type Casting,
} from './archetypes';
import { GRANTED_FEATS, STRONG_FISTS, isArchetypeFeat } from '../rules/archetypes';
import {
  APEX_LEVEL, LEVEL_0_CLASS, apprenticeBenefit, apprenticeKind, apprenticeOf, armorAc, autoBonuses, hasRule, levelZeroClass, levelZeroTrained, profLevel, skillPotency, trainingGroups, trainingOptions,
  type SolarManifestation,
} from './optional';

export interface SpellUse { slots: Record<string, boolean>; ranks: Record<string, number>; focus: number; font: number; /** Alchemist: versatile vials used, and infused items used by item id. */ vials?: number; items?: Record<string, number> }
export const freshUse = (): SpellUse => ({ slots: {}, ranks: {}, focus: 0, font: 0 });

export interface Bio {
  pronouns?: string; age?: string; height?: string; weight?: string;
  appearance?: string; personality?: string; backstory?: string;
}
export interface Note { id: string; title: string; text: string; }
export interface NoteFolder { id: string; name: string; notes: Note[]; }

export interface Choices {
  name: string;
  ancestryId: string | null;
  heritageId: string | null;
  /** Remaster option: two free boosts and no flaw instead of the listed ones. */
  altAncestryBoosts: boolean;
  ancestryFree: (Attribute | null)[];
  backgroundId: string | null;
  backgroundSkill: Skill | null; // only when the background offers a choice
  backgroundLore: string | null; // only when the background's Lore is a choice or named by the player
  backgroundBoost: Attribute | null; // one of the background's two options
  backgroundFree: Attribute | null;
  classId: string | null;
  keyAttribute: Attribute | null;
  classSkillChoice: Skill | null; // e.g. Fighter's Acrobatics or Athletics
  freeBoosts: (Attribute | null)[]; // four, all different
  extraSkills: Skill[];
  level: number;
  /** Subclass pick per group, e.g. { muse: 'muse-enigma' }. */
  subclass: Record<string, string>;
  /** Spell picked for each spell slot, by slot key such as "1-0" or "c-2". */
  spells: Record<string, string>;
  /** Spells cast since the last rest: prepared slots by key, spontaneous slots by rank, focus points, divine font. */
  used: SpellUse;
  /** Items bought, by item id, with how many. Ammunition counts bundles of 10. */
  inventory: Record<string, number>;
  /** How many of those were found or given instead of bought, by item id: they cost nothing. */
  found?: Record<string, number>;
  /** Money gained (or lost, when negative) in play, in copper, on top of the starting money. */
  coinsAdded?: number;
  /** Armor being worn and shield being carried (item ids from the inventory). */
  armorWorn: string | null;
  /** Runes etched onto items: rune item id → the item each copy of it is on ('' = none). See engine/runes.ts. */
  etched?: Record<string, string[]>;
  /** Talisman or spellheart on an item: the item's id → the talisman's. See engine/upgrades.ts. */
  affixed?: Record<string, string>;
  shieldId: string | null;
  /** Magic items the character is attuned to (invested), by item id, in slot order. Worn armor isn't listed. Missing until the player changes a slot. See engine/attune.ts. */
  invested?: string[];
  /** Weapons in hand, by item id: 1 or 2 hands. Weapons not listed are stowed. Missing on older saves. */
  wielded?: Record<string, 1 | 2>;
  /** Hero Points, 0 to 3. You start each session with 1. */
  heroPoints: number;
  /** Source books this character may use (ids from rules/sources.ts). Missing means Player Core only. */
  sources?: string[];
  /** Hit Points lost so far (current HP = max HP - damage), and temporary Hit Points. */
  damage?: number;
  tempHp?: number;
  /** Effect toggles that are on (Rage, Frightened 2...): effect id → value (1 for plain on/off). */
  effects?: Record<string, number>;
  /** What the class's own tab keeps track of (prepared tactics, which ikon holds the spark, vitality left...), by name. See ClassTab.tsx. */
  classPlay?: Record<string, string>;
  /** Actions the player added to the Combat tab from the Actions tab, by action name. */
  pinnedActions?: string[];
  /** Choices inside abilities and feats (dragon type, Assurance's skill...): "<owner>/<key>" → value. See engine/picks.ts. */
  picks?: Record<string, string>;
  /** Alchemist formula book: slot key → formula (base item name). */
  formulas?: Record<string, string>;
  /** Alchemist: items made with advanced alchemy today, item id → how many left. */
  prepared?: Record<string, number>;
  /** Uploaded portrait, shrunk to a small JPEG data URL. */
  portrait?: string;
  /** Bio tab: short details plus free text for appearance, personality and backstory. */
  bio?: Bio;
  /** Notes tab: folders the player names, each holding notes. */
  notes?: NoteFolder[];
  /** Extra skill some subclasses let you choose (Mastermind racket). */
  subclassSkill: Skill | null;
  /** Deity the character worships (rules/deities.ts id). Clerics and champions need one; anyone can have one. */
  deityId?: string | null;
  /** Holy or unholy, when the deity lets the follower choose. */
  sanctification?: 'holy' | 'unholy' | null;
  /** Feat picked for each feat slot, by slot key such as "3-general". */
  feats: Record<string, string>;
  /** Four boosts at levels 5, 10, 15 and 20, by level. */
  levelBoosts: Record<string, (Attribute | null)[]>;
  /** One skill increase per level that has one, by level. */
  skillIncreases: Record<string, Skill | null>;
  /** Campaign this character plays in: its optional rules apply. null = the player chose none; missing = never set. */
  campaignId?: string | null;
  /** Optional rules that are on (rules/optional.ts), copied from the campaign so the sheet is right wherever it's opened. */
  rules?: string[];
  /** Automatic bonus progression: skills (or Lore names) that get a bonus, biggest bonus first, and the level 17 attribute. */
  potencySkills?: (string | null)[];
  apex?: Attribute | null;
  /** Skill paragon: the chosen skill. */
  paragonSkill?: Skill | null;
  /** Level 0 characters: the one simple weapon they're trained with, by name. */
  simpleWeapon?: string | null;
  /** Apprentices: the one martial weapon they're trained with, by name, or a solarian's one manifestation. */
  apprenticeWeapon?: string | null;
  apprenticeSolar?: SolarManifestation | null;
  /** The class an apprentice trains for, with its key attribute. Worked out by inPlay(), never saved. */
  apprentice?: { classId: string; key: Attribute | null };
}

export const emptyChoices = (): Choices => ({
  name: '', ancestryId: null, heritageId: null, altAncestryBoosts: false, ancestryFree: [],
  backgroundId: null, backgroundSkill: null, backgroundLore: null, backgroundBoost: null, backgroundFree: null,
  classId: null, keyAttribute: null, classSkillChoice: null,
  freeBoosts: [null, null, null, null], extraSkills: [],
  level: 1, subclass: {}, subclassSkill: null, spells: {}, used: freshUse(), heroPoints: 1, inventory: {}, armorWorn: null, shieldId: null, feats: {}, levelBoosts: {}, skillIncreases: {},
});

export const LEVEL = 1;

export const getAncestry = (c: Choices) => ancestries.find((a) => a.id === c.ancestryId);
export const getHeritage = (c: Choices) => {
  const h = heritages.find((x) => x.id === c.heritageId);
  return h && (h.ancestryId === c.ancestryId || h.ancestryId === 'versatile') ? h : undefined;
};
export const getBackground = (c: Choices) => backgrounds.find((b) => b.id === c.backgroundId);
export function getClass(c: Choices): ClassDef | undefined {
  if (c.classId !== LEVEL_0_CLASS) return classes.find((k) => k.id === c.classId);
  const training = apprenticeOf(c);
  if (!training) return levelZeroClass;
  return { ...levelZeroClass, name: `Apprentice ${training.name}`, ...(apprenticeKind(c) === 'martial'
    ? { weapons: `Trained: unarmed attacks, simple weapons and ${c.apprenticeWeapon ? c.apprenticeWeapon.toLowerCase() : 'one martial weapon of your choice'}.`, armor: 'Trained: light armor and unarmored.' } : {}) };
}

/** The subclass options picked for the current class. */
export function getSubclasses(c: Choices): SubclassOption[] {
  return subclassGroups(c.classId).map((g) => g.options.find((o) => o.id === c.subclass?.[g.id])).filter((o): o is SubclassOption => Boolean(o));
}
/** Cleric doctrine, read from the Subclass step. */
export function doctrineOf(c: Choices): DoctrineId | null {
  const d = c.classId === 'cleric' ? c.subclass?.doctrine : undefined;
  return d === 'doctrine-warpriest' ? 'warpriest' : d === 'doctrine-cloistered-cleric' ? 'cloistered' : null;
}
/** Key attributes the class allows, including any a subclass adds (rogue rackets). */
export function allowedKeyAttributes(c: Choices): Attribute[] {
  const cls = getClass(c);
  if (!cls) return [];
  if (cls.id === 'psychic') { const set = getSubclasses(c).find((o) => o.keyAttribute)?.keyAttribute; return set ? [set] : cls.keyAttribute; }
  if (cls.id !== 'rogue') return cls.keyAttribute;
  const extra = getSubclasses(c).map((o) => o.keyAttribute).filter((a): a is Attribute => Boolean(a));
  return ['dex', ...extra];
}

/** How many free ancestry boosts the player gets to pick. */
export function ancestryFreeCount(a: Ancestry | undefined, alt: boolean): number {
  if (!a) return 0;
  return alt ? 2 : a.boosts.filter((b) => b === 'free').length;
}

/** Fixed boosts and flaws the ancestry gives before the player picks anything. */
export function ancestryFixed(a: Ancestry | undefined, alt: boolean) {
  if (!a || alt) return { boosts: [] as Attribute[], flaws: [] as Attribute[] };
  return { boosts: a.boosts.filter((b): b is Attribute => b !== 'free'), flaws: a.flaws };
}

export type Source = 'Ancestry' | 'Background' | 'Class' | 'Free';
export interface AttributeLine { mod: number; sources: { source: Source; delta: number }[] }

export function attributes(c: Choices): Record<Attribute, AttributeLine> {
  const out = Object.fromEntries(ATTRIBUTES.map((a) => [a, { mod: 0, sources: [] as AttributeLine['sources'] }])) as Record<Attribute, AttributeLine>;
  const add = (a: Attribute | null | undefined, source: Source, delta: number) => {
    if (!a) return;
    out[a].mod += delta;
    out[a].sources.push({ source, delta });
  };
  const anc = getAncestry(c);
  const fixed = ancestryFixed(anc, c.altAncestryBoosts);
  fixed.boosts.forEach((a) => add(a, 'Ancestry', 1));
  fixed.flaws.forEach((a) => add(a, 'Ancestry', -1));
  c.ancestryFree.slice(0, ancestryFreeCount(anc, c.altAncestryBoosts)).forEach((a) => add(a, 'Ancestry', 1));
  // Some heritages add a boost and a flaw of their own (Starfinder lashuntas).
  const her = getHeritage(c);
  if (her?.boost) add(her.boost, 'Ancestry', 1);
  if (her?.flaw) add(her.flaw, 'Ancestry', -1);
  if (getBackground(c)) {
    add(c.backgroundBoost, 'Background', 1);
    add(c.backgroundFree, 'Background', 1);
  }
  if (getClass(c)) add(c.keyAttribute, 'Class', 1);
  c.freeBoosts.forEach((a) => add(a, 'Free', 1));
  return out;
}

/** Proficiency bonus: untrained adds nothing, otherwise 2 per rank plus level. Level null = proficiency without level (untrained is -2). */
export const prof = (rank: Rank, level: number | null = LEVEL) => (rank === 0 ? (level === null ? -2 : 0) : rank * 2 + (level ?? 0));

/** Background skill once any choice is made. */
export function backgroundSkill(c: Choices): Skill | null {
  const bg = getBackground(c);
  if (!bg) return null;
  // Raised by Belief / Disciple: the deity's skill.
  const d = getDeity(c);
  if (deityBackground(c) && d?.skill) return d.skill as Skill;
  return typeof bg.skill === 'string' && bg.skill !== 'any' ? bg.skill : c.backgroundSkill;
}

/** The background's Lore skill name, once any choice is made. */
export function backgroundLore(c: Choices): string | null {
  const bg = getBackground(c);
  if (!bg) return null;
  if (typeof bg.lore === 'string') return bg.lore;
  const d = getDeity(c);
  if (deityBackground(c) && d) return `${d.name.replace(/^The /, '')} Lore`;
  const v = (c.backgroundLore ?? '').trim();
  if (!v) return null;
  return Array.isArray(bg.lore) || /lore$/i.test(v) ? v : `${v} Lore`;
}

/** Every automatic skill training, in order. May contain repeats. */
function skillGrants(c: Choices): Skill[] {
  const out: Skill[] = [];
  const bs = backgroundSkill(c);
  if (bs) out.push(bs);
  (apprenticeOf(c) ?? getClass(c))?.trainedSkills.forEach((s) => {
    if (Array.isArray(s)) { if (c.classSkillChoice) out.push(c.classSkillChoice); } else out.push(s);
  });
  const hs = getHeritage(c)?.trainedSkill;
  if (hs) out.push(hs);
  for (const o of trainingOptions(c)) {
    out.push(...(o.skills ?? []));
    if (o.skillChoice && c.subclassSkill && o.skillChoice.includes(c.subclassSkill)) out.push(c.subclassSkill);
  }
  out.push(...deitySkillGrants(c));
  if (hasRule(c, 'skill-paragon') && c.paragonSkill) out.push(c.paragonSkill);
  return out;
}

/** Skills trained by background, class, and heritage, before the player's extra picks. */
export function grantedSkills(c: Choices): Skill[] {
  return [...new Set(skillGrants(c))];
}

/** How many extra skills the player may pick. */
export function extraSkillCount(c: Choices): number {
  const cls = getClass(c);
  if (!cls) return 0;
  const int = attributes(c).int.mod;
  const heritageBonus = getHeritage(c)?.grantsSkillChoice ? 1 : 0;
  // Cleric and champion: the deity's skill. Until a deity is picked, it stands in as one extra pick.
  const subclass = (apprenticeOf(c) ?? cls).subclassSkill && !getDeity(c) ? 1 : 0;
  // Rule: if two things would train the same skill, you train another skill of your choice instead.
  const overlaps = skillGrants(c).length - grantedSkills(c).length;
  return Math.max(0, cls.extraSkills + int) + heritageBonus + subclass + overlaps;
}

/** Explains where the extra skill picks come from. */
export function extraSkillReasons(c: Choices): string[] {
  const cls = getClass(c);
  if (!cls) return [];
  const int = attributes(c).int.mod;
  const r = [`${cls.extraSkills} from ${cls.id === LEVEL_0_CLASS ? 'being level 0' : cls.name}${int ? ` ${int > 0 ? '+' : '-'} ${Math.abs(int)} from Intelligence` : ''}`];
  if (getHeritage(c)?.grantsSkillChoice) r.push('1 from Skilled Human');
  const { subclassSkill } = apprenticeOf(c) ?? cls;
  if (subclassSkill && !getDeity(c)) r.push(`1 standing in for the skill ${subclassSkill} gives (pick a deity to set it)`);
  const overlaps = skillGrants(c).length - grantedSkills(c).length;
  if (overlaps) r.push(`${overlaps} because a skill was trained twice`);
  return r;
}

// ---------- Validation: what still needs doing on each step ----------

export function ancestryProblems(c: Choices): string[] {
  const p: string[] = [];
  const anc = getAncestry(c);
  if (!anc) return ['Pick an ancestry.'];
  if (!bookOn(c.sources, anc.source)) p.push(`${anc.name} is from a book this character doesn't use.`);
  if (!getHeritage(c)) p.push('Pick a heritage.');
  else if (!bookOn(c.sources, getHeritage(c)!.source)) p.push(`${getHeritage(c)!.name} is from a book this character doesn't use.`);
  const n = ancestryFreeCount(anc, c.altAncestryBoosts);
  const picks = c.ancestryFree.slice(0, n);
  if (picks.filter(Boolean).length < n) p.push(`Pick ${n} free ancestry boost${n > 1 ? 's' : ''}.`);
  const fixed = ancestryFixed(anc, c.altAncestryBoosts).boosts;
  const all = [...fixed, ...picks.filter(Boolean)];
  if (new Set(all).size !== all.length) p.push('Ancestry boosts must all go to different attributes.');
  p.push(...pickProblems(c, 'ancestry'));
  return p;
}

/** Attributes the background's first boost can go to. Deity backgrounds use the deity's attributes. */
export function backgroundBoostOptions(c: Choices): Attribute[] {
  const bg = getBackground(c);
  if (!bg) return [];
  const d = getDeity(c);
  if (deityBackground(c) && d && deityAttributes(d).length) return deityAttributes(d);
  return bg.boostChoices;
}

export function backgroundProblems(c: Choices): string[] {
  const bg = getBackground(c);
  if (!bg) return ['Pick a background.'];
  const p: string[] = [];
  if (!bookOn(c.sources, bg.source)) p.push(`${bg.name} is from a book this character doesn't use.`);
  if (!backgroundSkill(c)) p.push('Pick the skill your background trains.');
  if (!backgroundLore(c)) p.push(Array.isArray(bg.lore) ? 'Pick your Lore skill.' : 'Name your Lore skill.');
  const opts = backgroundBoostOptions(c);
  const names = opts.map((a) => a.toUpperCase()).join(' or ');
  if (!c.backgroundBoost) p.push(`Pick a boost: ${opts.length > 2 ? 'any attribute' : names}.`);
  else if (!opts.includes(c.backgroundBoost)) p.push(`Your boost must be ${names}${deityBackground(c) ? " (your deity's attributes)" : ''}.`);
  if (deityBackground(c)) p.push(...deityProblems(c).filter((x) => !x.includes('needs one')));
  if (!c.backgroundFree) p.push('Pick the free background boost.');
  if (c.backgroundBoost && c.backgroundBoost === c.backgroundFree) p.push('The two background boosts must be different.');
  return p;
}

export function classProblems(c: Choices): string[] {
  const cls = getClass(c);
  if (!cls) return ['Pick a class.'];
  if (cls.id === LEVEL_0_CLASS) return levelZeroProblems(c);
  const p: string[] = [];
  if (!bookOn(c.sources, cls.source)) p.push(`${cls.name} is from a book this character doesn't use.`);
  if (!c.keyAttribute && cls.id !== 'rogue' && cls.id !== 'psychic') p.push('Pick a key attribute.');
  if (cls.trainedSkills.some(Array.isArray) && !c.classSkillChoice) p.push('Pick your class skill.');
  return p;
}

function levelZeroProblems(c: Choices): string[] {
  const p: string[] = [];
  const kind = apprenticeKind(c);
  if (kind !== 'martial' && !c.simpleWeapon) p.push('Pick the simple weapon you know how to use.');
  if (!hasRule(c, 'apprentice')) return p;
  const cls = apprenticeOf(c);
  if (!cls) return [...p, 'Pick the class you are training for.'];
  if (!bookOn(c.sources, cls.source)) p.push(`${cls.name} is from a book this character doesn't use.`);
  if (cls.trainedSkills.some(Array.isArray) && !c.classSkillChoice) p.push('Pick your class skill.');
  if (kind === 'caster' && cls.keyAttribute.length > 1 && !c.apprentice?.key) p.push('Pick the attribute you cast with.');
  if (kind === 'martial' && !c.apprenticeWeapon) p.push('Pick the martial weapon you train with.');
  if (kind === 'solarian' && !c.apprenticeSolar) p.push('Pick your solar manifestation.');
  if (kind === 'solarian' && c.apprenticeSolar === 'weapon' && !pickValue(c, 'class', 'solar-damage')) p.push("Pick your solar weapon's damage.");
  return p;
}

export function subclassProblems(c: Choices): string[] {
  const cls = getClass(c);
  if (!cls) return ['Pick a class first.'];
  const p: string[] = [];
  const picked = trainingOptions(c);
  for (const g of trainingGroups(c)) if (!picked.some((o) => o.id.startsWith(`${g.id}-`))) p.push(`Pick your ${g.label.toLowerCase()}.`);
  for (const o of picked) if (o.skillChoice && !(c.subclassSkill && o.skillChoice.includes(c.subclassSkill))) p.push(`Pick the extra skill ${o.name} trains.`);
  if (needsDeity(c)) p.push(...deityProblems(c).filter((x) => !x.includes('background')));
  p.push(...pickProblems(c, 'subclass'));
  if (cls.id === 'psychic' && c.keyAttribute && !allowedKeyAttributes(c).includes(c.keyAttribute)) p.push('Your subconscious mind uses another key attribute.');
  if (cls.id === 'rogue') {
    if (!c.keyAttribute) p.push('Pick a key attribute.');
    else if (!allowedKeyAttributes(c).includes(c.keyAttribute)) p.push('Your racket does not allow that key attribute.');
  }
  return p;
}

export function freeBoostProblems(c: Choices): string[] {
  const picks = c.freeBoosts.filter(Boolean);
  const p: string[] = [];
  if (picks.length < 4) p.push(`Pick ${4 - picks.length} more free boost${4 - picks.length > 1 ? 's' : ''}.`);
  if (new Set(picks).size !== picks.length) p.push('Free boosts must all go to different attributes.');
  return p;
}

export function skillProblems(c: Choices): string[] {
  if (hasRule(c, 'skill-paragon') && getClass(c) && !c.paragonSkill) return ['Pick your paragon skill.'];
  const n = extraSkillCount(c);
  const granted = grantedSkills(c);
  const valid = c.extraSkills.filter((s) => !granted.includes(s));
  if (valid.length < n) return [`Pick ${n - valid.length} more skill${n - valid.length > 1 ? 's' : ''}.`];
  if (valid.length > n) return [`You picked ${valid.length - n} too many skills.`];
  return [];
}

// ---------- Leveling up ----------

/** Attribute modifiers at a level, including the boosts at 5, 10, 15 and 20. */
export function attributesAt(c: Choices, level: number): Record<Attribute, number> {
  const base = attributes(c);
  const mods = Object.fromEntries(ATTRIBUTES.map((a) => [a, base[a].mod])) as Record<Attribute, number>;
  const partial = new Set<Attribute>();
  const apex = hasRule(c, 'auto-bonus') && level >= APEX_LEVEL ? c.apex : null;
  const applyApex = () => { if (apex) mods[apex] = Math.max(mods[apex] + 1, 4); };
  for (const L of BOOST_LEVELS) {
    if (L > level) break;
    if (L > APEX_LEVEL) applyApex();
    for (const a of c.levelBoosts[L] ?? []) {
      if (!a) continue;
      // A boost to +4 or higher is a partial boost: two of them add +1.
      if (mods[a] < 4) mods[a] += 1;
      else if (partial.has(a)) { mods[a] += 1; partial.delete(a); } else partial.add(a);
    }
  }
  if (level < Math.max(...BOOST_LEVELS)) applyApex();
  return mods;
}

/** Skill paragon: levels with an extra increase for the chosen skill. */
const PARAGON_LEVELS = [3, 7, 15];

/** Skill proficiency ranks at a level. */
export function skillRanksAt(c: Choices, level: number): Record<Skill, Rank> {
  const trained = new Set<Skill>([...grantedSkills(c), ...c.extraSkills, ...pickTrainedSkills(c, level), ...featSkills(c, level)]);
  const ranks = Object.fromEntries(SKILLS.map((s) => [s, trained.has(s) ? 1 : 0])) as Record<Skill, Rank>;
  const cls = getClass(c);
  if (!cls) return ranks;
  // An inventor's Overdrive makes them better at Crafting.
  const raised = [...archetypeSkillRanks(c, level), ...(cls.id === 'inventor' ? [[3, 2], [7, 3], [15, 4]].map(([L, rank]) => ({ level: L, skill: 'Crafting' as Skill, rank: rank as Rank })) : [])];
  const increases = skillIncreaseLevels(cls.id);
  for (let L = 1; L <= level; L++) {
    // Archetype feats that make you an expert or better come before that level's skill increase.
    for (const r of raised) if (r.level === L) ranks[r.skill] = Math.max(ranks[r.skill], r.rank === 'up' ? (ranks[r.skill] ? 2 : 1) : r.rank) as Rank;
    const paragon = hasRule(c, 'skill-paragon') && PARAGON_LEVELS.includes(L) ? c.paragonSkill : null;
    // Thaumaturges get an extra increase in a magical skill at 9th and 17th level.
    const extra = cls.id === 'thaumaturge' ? pickValue(c, 'class', `increase-${L}`) as Skill | undefined : null;
    for (const s of [paragon, increases.includes(L) ? c.skillIncreases[L] : null, extra]) if (s && ranks[s] < maxSkillRank(L)) ranks[s] = (ranks[s] + 1) as Rank;
  }
  return ranks;
}

/** Class proficiency ranks (saves, Perception, weapons, defense, DCs) at a level. */
export function profsAt(c: Choices, level: number): Record<ProfStat, Rank> {
  const cls = getClass(c);
  const r: Record<ProfStat, Rank> = { perception: 0, fortitude: 0, reflex: 0, will: 0, weapons: 0, unarmored: 0, classDC: 0, spell: 0 };
  if (!cls) return r;
  Object.assign(r, { perception: cls.perception, fortitude: cls.fortitude, reflex: cls.reflex, will: cls.will,
    weapons: cls.weaponRank, unarmored: cls.unarmoredRank, classDC: 1, spell: cls.spellcasting ? 1 : 0 });
  const doctrine = doctrineOf(c);
  const steps = [...(PROGRESSION[cls.id] ?? []), ...(doctrine ? DOCTRINES[doctrine].steps : [])];
  for (const [L, stat, rank] of steps) if (L <= level && rank > r[stat]) r[stat] = rank;
  // Canny Acumen, monk paths to perfection.
  for (const [stat, rank] of Object.entries(pickSaveRanks(c, level))) if (rank > r[stat as ProfStat]) r[stat as ProfStat] = rank;
  for (const stat of archetypeSaves(c, level)) if (r[stat] < 3) r[stat] = 3;
  return r;
}

export type SlotType = 'ancestry' | 'class' | 'skill' | 'general';
export interface FeatSlot { key: string; level: number; type: SlotType; label: string; /** Only feats with this trait fit. */ trait?: string;
  /** Only feats with all of these traits fit (a kineticist's impulses). */ traits?: string[];
  /** Highest feat level that fits, when lower than the slot's level (Natural Ambition gives a 1st-level class feat). */ maxLevel?: number;
  /** Set for a slot that comes from another feat (Natural Ambition, General Training): that feat's slot key. */ parent?: string;
  /** Takes feats of this class instead of the character's own (Basic Maneuver). */ of?: string; /** Takes another archetype's dedication feat (Social Purview, Multitalented). */ dedication?: 'any' | 'multiclass';
  /** Free archetype slot: only archetype feats fit. */ archetypeOnly?: boolean }
export const SLOT_NAMES: Record<SlotType, string> = { ancestry: 'Ancestry feat', class: 'Class feat', skill: 'Skill feat', general: 'General feat' };

const FREE_ARCHETYPE_LEVELS = [2, 4, 6, 8, 10, 12, 14, 16, 18, 20];
/** Ancestry paragon's extra ancestry feats: a second one at level 1, then the odd levels that have none. */
const PARAGON_ANCESTRY_LEVELS = [1, 3, 7, 11, 15, 19];

/** Every feat slot from level 1 up to the character's level. */
export function featSlots(c: Choices, upTo = c.level): FeatSlot[] {
  const cls = getClass(c);
  const out: FeatSlot[] = [];
  const add = (levels: number[], type: SlotType, suffix = '', from = '') => levels.filter((L) => L <= upTo).forEach((L) =>
    out.push({ key: `${L}-${type}${suffix}`, level: L, type, label: SLOT_NAMES[type] + (from ? ` (${from})` : '') }));
  add(ANCESTRY_FEAT_LEVELS, 'ancestry');
  if (hasRule(c, 'ancestry-paragon')) add(PARAGON_ANCESTRY_LEVELS, 'ancestry', '-paragon', 'Ancestry paragon');
  if (cls) { add(classFeatLevels(cls.id), 'class'); add(skillFeatLevels(cls.id), 'skill'); }
  add(GENERAL_FEAT_LEVELS, 'general');
  if (/^(sf-)?versatile-human$/.test(getHeritage(c)?.id ?? '')) add([1], 'general', '-heritage', 'Versatile Human');
  if (cls && hasRule(c, 'free-archetype')) for (const L of FREE_ARCHETYPE_LEVELS) if (L <= upTo) out.push({ key: `${L}-class-free`, level: L, type: 'class', label: 'Free archetype feat', archetypeOnly: true });
  for (const o of getSubclasses(c)) if (o.extraClassFeat) {
    out.push({ key: `1-class-${o.id}`, level: 1, type: 'class', label: o.extraClassFeat.label, trait: o.extraClassFeat.trait });
  }
  // Feats that come with a class feature (a kineticist's impulses).
  for (const d of classPicks(c)) if (d.pick.kind === 'feat' && (d.level ?? 1) <= upTo) {
    const level = d.level ?? 1;
    out.push({ key: `class>${d.key}`, level, type: d.pick.type, label: d.label, maxLevel: typeof d.pick.level === 'number' ? d.pick.level : undefined, trait: d.pick.trait, traits: d.pick.traits });
  }
  const order: SlotType[] = ['ancestry', 'class', 'skill', 'general'];
  out.sort((a, b) => a.level - b.level || order.indexOf(a.type) - order.indexOf(b.type));
  // Feats that give another feat (Natural Ambition, General Training, Ancestral Paragon) add a slot right after their own.
  for (let i = 0; i < out.length; i++) {
    const f = getFeat(c.feats[out[i].key]);
    for (const d of picksForFeat(f)) {
      if (d.pick.kind !== 'feat') continue;
      const maxLevel = d.pick.level === 'slot' ? out[i].level : d.pick.level === 'half' ? Math.floor(out[i].level / 2) : d.pick.level;
      const what = d.pick.of ? `${d.pick.of} feat` : d.pick.dedication ? (d.pick.dedication === 'multiclass' ? 'Multiclass dedication' : 'Dedication feat') : SLOT_NAMES[d.pick.type];
      out.splice(i + 1, 0, { key: `${out[i].key}>${d.key}`, level: out[i].level, type: d.pick.type, maxLevel, trait: d.pick.trait, of: d.pick.of, dedication: d.pick.dedication, parent: out[i].key, label: `${what} (${f!.name})` });
    }
  }
  return out;
}

const FEAT_BY_ID = new Map(allFeatPrintings.map((f) => [f.id, f]));
export const getFeat = (id: string | undefined) => (id ? FEAT_BY_ID.get(id) : undefined);

/** Looks up a granted feat by name, preferring the version for this class (some names repeat across classes). */
export function getFeatByName(name: string, classId?: string | null, sources?: string[]): FeatDef | undefined {
  // Feat names repeat between Pathfinder and Starfinder (Toughness, Shield Block...): use the character's game.
  const sf = isSf(sources);
  const both = ALL_FEATS.filter((f) => f.name === name);
  const same = both.filter((f) => (f.source?.startsWith('sf-') ?? false) === sf);
  const all = same.length ? same : both;
  const clsName = classes.find((k) => k.id === classId)?.name;
  return all.find((f) => clsName && f.traits.includes(clsName)) ?? all.find((f) => f.traits.includes('General')) ?? all[0];
}

/** A feat the character is given, whose name can carry its choice: "Assurance (Athletics)" is the Assurance feat. */
export function getGrantedFeat(name: string, classId?: string | null, sources?: string[]): FeatDef | undefined {
  return getFeatByName(name, classId, sources) ?? getFeatByName(name.replace(/ \([^)]*\)$/, ''), classId, sources);
}

const FEAT_NAMES = [...new Set(ALL_FEATS.map((f) => f.name))].sort((a, b) => b.length - a.length);
/** Feats given in wording the reader below can't follow. */
const FEATS_GIVEN: Record<string, string[]> = { 'Raging Intimidation': ['Intimidating Glare', 'Scare to Death'] };

/** Feats that taking this feat also gives you, read from its rules: "You gain the Steady Balance skill feat". */
export function featsGivenBy(f: FeatDef): FeatDef[] {
  const names = new Set([...(FEATS_GIVEN[f.name] ?? []), ...(isArchetypeFeat(f) ? GRANTED_FEATS[f.name] ?? [] : [])]);
  const text = f.text.replace(/’/g, "'");
  for (const m of text.matchAll(/\bgain (?:the benefits of )?(?:your choice of )?(?:the )?/g)) {
    // One or more names in a row: "the Pet general feat or the Train Animal skill feat".
    let rest = text.slice(m.index + m[0].length);
    const found: string[] = [];
    let isFeat = false;
    for (;;) {
      const name = FEAT_NAMES.find((n) => rest.startsWith(n) && !/^[\w'-]/.test(rest.slice(n.length)));
      if (!name) break;
      found.push(name);
      rest = rest.slice(name.length);
      const word = rest.match(/^ (?:(?:general|skill|class|ancestry) )?feats?\b/);
      if (word) { isFeat = true; rest = rest.slice(word[0].length); }
      const next = rest.match(/^(?:,? (?:and|or)|,) (?:the )?/);
      if (!next) break;
      rest = rest.slice(next[0].length);
    }
    if (isFeat) found.forEach((n) => names.add(n));
  }
  names.delete(f.name);
  return [...names].map((n) => getFeatByName(n, null, f.source ? [f.source] : undefined)).filter((x): x is FeatDef => Boolean(x));
}

/** Feats the character has picked in slots at or below a level. */
export function featsAt(c: Choices, level: number): FeatDef[] {
  return featSlots(c, level).map((s) => getFeat(c.feats[s.key])).filter((f): f is FeatDef => Boolean(f));
}

/** Names of feats granted without a slot (background, heritage, doctrine, class). */
export function grantedFeatNames(c: Choices): string[] {
  const out: string[] = [];
  const bg = getBackground(c);
  if (bg) out.push(backgroundFeat(bg, backgroundSkill(c)).replace("your deity's skill", getDeity(c)?.skill ?? "your deity's skill"));
  out.push(...(getHeritage(c)?.feats ?? []));
  const cls = getClass(c);
  if (cls?.id === 'fighter' || cls?.id === 'druid' || cls?.id === 'champion') out.push('Shield Block');
  if (['exemplar', 'commander', 'guardian', 'inventor'].includes(cls?.id ?? '')) out.push('Shield Block');
  if (cls?.id === 'fighter') out.push('Reactive Strike');
  if (cls?.id === 'guardian' && c.level >= 3) out.push('Diehard');
  if (cls?.id === 'thaumaturge') out.push('Dubious Knowledge');
  if (cls?.id === 'inventor') out.push('Inventor');
  for (const o of getSubclasses(c)) out.push(...(o.feats ?? []));
  if (c.subclass?.practice === 'practice-shaman' && c.level >= 2) out.push('Enhanced Familiar', ...(c.level >= 9 ? ['Incredible Familiar (Animist)'] : []));
  out.push(...pickFeats(c));
  // Warpriest: Deadly Simplicity when the deity's favored weapon is simple or an unarmed attack.
  if (doctrineOf(c) === 'warpriest' && favoredWeaponItems(c).some((w) => w.category === 'Simple' || w.category === 'Unarmed')) out.push('Deadly Simplicity');
  out.push(...archetypeGrantedFeats(c), ...featTraining(c).flatMap((x) => x.feats));
  out.push(...paragonFeats(c, out));
  return [...new Set(out)];
}

/** Skill paragon: every common skill feat that needs the chosen skill, once the character qualifies. One they already have becomes Assurance. */
function paragonFeats(c: Choices, granted: string[]): string[] {
  const skill = hasRule(c, 'skill-paragon') && getClass(c) ? c.paragonSkill : null;
  if (!skill) return [];
  const rank = skillRanksAt(c, c.level)[skill];
  const picked = featsAt(c, c.level).map((f) => f.name);
  const have = new Set([...granted, ...picked]);
  const out = new Set<string>();
  const needs = new RegExp(`^(trained|expert|master|legendary) in ${skill}$`, 'i');
  const list = ALL_FEATS.filter((f) => f.level <= c.level && f.rarity === 'common' && f.traits.includes('General') && f.traits.includes('Skill') && bookOn(c.sources, f.source));
  // A feat can need another one of the list, so go round until nothing new fits.
  for (let more = true; more;) {
    more = false;
    for (const f of list) {
      if (out.has(f.name)) continue;
      const parts = f.prerequisites.split(/[;,]\s*/).map((x) => x.trim().replace(/\.$/, '')).filter(Boolean);
      if (!parts.some((x) => needs.test(x))) continue;
      if (!parts.every((x) => (needs.test(x) ? rank >= RANK_WORDS.indexOf(x.split(' ')[0].toLowerCase()) : [...have].some((n) => n.toLowerCase() === x.toLowerCase())))) continue;
      out.add(f.name); have.add(f.name); more = true;
    }
  }
  if (granted.some((n) => out.has(n)) && !have.has(`Assurance (${skill})`)) out.add(`Assurance (${skill})`);
  return [...out];
}

/** The deity's favored weapons as shop items (Fist counts as an unarmed attack). */
export function favoredWeaponItems(c: Choices): { name: string; category?: string }[] {
  const d = getDeity(c);
  if (!d) return [];
  return d.weapons.map((n) => n === 'Fist' ? { name: 'Fist', category: 'Unarmed' } : ALL_ITEMS.find((i) => i.kind === 'weapon' && i.name.toLowerCase() === n.toLowerCase() && bookOn(c.sources, i.source)) ?? { name: n });
}

/** What the effect toggles need to know about a character. */
export function effectInfo(c: Choices): EffectInfo {
  const shield = gearItem(c, c.shieldId), feats = new Set(featsAt(c, c.level).map((f) => f.name));
  // Elegant Buckler: bucklers give +2. A solarian without a shield in hand has their solar shield.
  const buckler = shield && feats.has('Elegant Buckler') && /buckler/i.test(shield.name), solar = !shield && feats.has('Solar Shield');
  return { level: c.level, classId: c.classId ?? null, subclassIds: getSubclasses(c).map((o) => o.id),
    con: attributesAt(c, c.level).con, shieldAc: solar ? 1 : buckler ? Math.max(2, shield.ac ?? 0) : shield?.ac, shieldName: solar ? 'solar shield' : shield?.name, sf: isSf(c.sources),
    feats, has: new Set([...feats, ...grantedFeatNames(c), getHeritage(c)?.name ?? '', ...(classFeatures[c.classId ?? ''] ?? []).filter((f) => f.level <= c.level).map((f) => f.name)]),
    curse: c.classId === 'oracle' ? Number(c.classPlay?.curse) || 0 : 0, archetypeInstinct: archetypeInstinct(c), unarmored: !wornArmor(c),
    spells: specialSpells(c),
    masterSkills: new Set(Object.entries(skillRanksAt(c, c.level)).filter(([, rank]) => rank >= 3).map(([name]) => name)) };
}

/** Names of the focus spells and other spells a character gets from their class, deity and feats. */
const specialSpells = (c: Choices): Set<string> =>
  new Set([...grantedSpells(c), ...archetypeFocusSpells(c)].map((x) => x.name));

/** What the damage bonus rules need to know about a character. */
export function bonusContext(c: Choices): BonusContext {
  const info = effectInfo(c);
  return {
    level: c.level, classId: c.classId ?? null, subclassIds: info.subclassIds,
    feats: new Set([...featsAt(c, c.level).map((f) => f.name), ...grantedFeatNames(c)]),
    weaponRank: profsAt(c, c.level).weapons,
    active: new Set(activeEffects(info, c.effects).map((e) => e.def.id)),
    mods: [...activeMods(info, c.effects), ...pickSpeed(c).map((x): Mod => ({ label: x.label, type: 'status', value: x.value, when: (t) => t.has('speed') }))],
    int: attributesAt(c, c.level).int, classPicks: new Set(activePicks(c).filter((p) => p.owner === 'class' || p.def.key === 'ikon').map((p) => p.value)),
    boost: activePicks(c).find((p) => p.def.key === 'boost' && p.owner.startsWith('sub:innovation-'))?.value,
    rageType: dragonDamageType(c), archetypeInstinct: info.archetypeInstinct, spells: info.spells,
  };
}

/** The ancestry traits whose feats this character can take. */
export function ancestryTraits(c: Choices): string[] {
  const t: string[] = [];
  const a = getAncestry(c);
  if (a) t.push(a.name);
  const h = getHeritage(c);
  if (h?.id === 'aiuvarin') t.push('Aiuvarin', 'Half-Elf', 'Elf');
  if (h?.id === 'dromaar') t.push('Dromaar', 'Half-Orc', 'Orc');
  if (h?.id === 'changeling') t.push('Changeling');
  if (h?.id === 'nephilim') t.push('Nephilim');
  if (h?.id === 'dhampir') t.push('Dhampir');
  if (h?.id === 'dragonblood') t.push('Dragonblood');
  if (h?.id === 'duskwalker') t.push('Duskwalker');
  if (h?.traits) t.push(...h.traits);
  t.push(...adoptedAncestries(c));
  return t;
}

/** Armor a kineticist's impulse puts on them, while it is turned on under Effects. Runes of the armor underneath carry over. */
function impulseArmor(c: Choices): ItemDef | undefined {
  const on = (name: string) => Boolean(c.effects?.[effectId(name)]) && featsAt(c, c.level).some((f) => f.name === name), under = armorWorn(c);
  const make = (name: string, x: Partial<ItemDef>): ItemDef => ({ id: effectId(name), name, kind: 'armor', category: 'Medium', price: 0, bulk: 1, level: 1, rarity: 'common', traits: [], summary: '', url: '', text: '',
    checkPenalty: -2, ...x, ac: (x.ac ?? 0) + (under?.potency ?? 0), potency: under?.potency, resilient: under?.resilient });
  if (on('Armor in Earth')) return make('Armor in Earth', { ac: c.level >= 3 ? 5 : 4, dexCap: 1, speedPenalty: -10, strength: 3, ...(c.level >= 3 && { category: 'Heavy', traits: ['Bulwark'] }) });
  if (on('Hardwood Armor')) return make('Hardwood Armor', { ac: 3, dexCap: 2, speedPenalty: -5, strength: 2 });
  if (on('Metal Carapace')) return make('Metal Carapace', { ac: 3, dexCap: 2, speedPenalty: -5, strength: 2, traits: ['Noisy'] });
  return undefined;
}
/** Tough skin while unarmored: the best of scales, a raging animal's hide and Mountain Stance. Adds to the runes on explorer's clothing. */
function naturalArmor(c: Choices): { name: string; ac: number; dexCap: number } | undefined {
  if (wornArmor(c)) return undefined;
  const has = (name: string) => featsAt(c, c.level).some((f) => f.name === name), dex = attributesAt(c, c.level).dex, L = c.level;
  return [
    ...(has('Scaly Hide') ? [{ name: 'Scaly Hide', ac: L >= 5 ? 2 : 1, dexCap: 3 }] : []),
    ...(has('Animal Skin') && c.effects?.rage ? [{ name: 'Animal Skin (raging)', ac: c.classId === 'barbarian' && L >= 13 ? 3 : 2, dexCap: 3 }] : []),
    ...(has('Mountain Stance') && c.effects?.[effectId('Mountain Stance')] ? [{ name: 'Mountain Stance', ac: 4, dexCap: 0 }] : []),
  ].sort((x, y) => y.ac + Math.min(dex, y.dexCap) - x.ac - Math.min(dex, x.dexCap))[0];
}

/** Armor being worn, unless it counts as unarmored (explorer's clothing). */
function wornArmor(c: Choices): ItemDef | undefined {
  const worn = armorWorn(c);
  return worn?.category === 'Unarmored' ? undefined : worn;
}

/** A kineticist can only take impulses of their own elements. A slot that names an element takes no composite impulses. */
function elementsFit(c: Choices, f: FeatDef, slot: FeatSlot): boolean {
  const needs = ELEMENTS.filter((e) => f.traits.includes(e)).map((e) => e.toLowerCase());
  if (!needs.length) return true;
  if (c.classId !== 'kineticist') { const mine = archetypeElements(c, slot.level); return needs.every((e) => mine.includes(e)); }
  if (slot.traits?.some((t) => needs.includes(t.toLowerCase()))) return needs.length === 1;
  const mine = kineticElements({ value: (key) => pickValue(c, 'class', key) }, slot.level);
  return needs.every((e) => mine.includes(e));
}

export function featFitsSlot(c: Choices, f: FeatDef, slot: FeatSlot): boolean {
  if (archetypeOffers(c, f, slot).some((x) => x.level <= (slot.maxLevel ?? slot.level))) return true;
  if (isArchetypeFeat(f) || slot.dedication || slot.archetypeOnly) return false;
  if (f.level > (slot.maxLevel ?? slot.level)) return false;
  if (slot.trait && !f.traits.includes(slot.trait)) return false;
  if (slot.traits && !slot.traits.every((t) => f.traits.includes(t))) return false;
  if (f.traits.includes('Kineticist') && !elementsFit(c, f, slot)) return false;
  const cls = getClass(c);
  switch (slot.type) {
    case 'ancestry': return ancestryTraits(c).some((t) => f.traits.includes(t));
    case 'class': return f.traits.includes(slot.of ?? cls?.name ?? '-');
    case 'skill': return f.traits.includes('Skill');
    case 'general': return f.traits.includes('General');
  }
}

export type PrereqStatus = 'met' | 'unmet' | 'unknown';
const RANK_WORDS = ['untrained', 'trained', 'expert', 'master', 'legendary'];
const ATTR_WORDS: Record<string, Attribute> = { strength: 'str', dexterity: 'dex', constitution: 'con', intelligence: 'int', wisdom: 'wis', charisma: 'cha' };
const norm = (s: string) => s.toLowerCase().replace(/\s*\([^)]*\)\s*/g, ' ').replace(/[’']/g, "'").trim();

const KNOWN_FEATS = new Set(ALL_FEATS.map((x) => norm(x.name)));

/** What prerequisites are checked against. The same for every feat in a list, so it is worked out once. */
const prereqFacts = remembered((c: Choices, level: number, excludeKey?: string) => {
  const ranks = skillRanksAt(c, level);
  const granted = new Set(grantedFeatNames(c).map(norm));
  return {
    ranks, profs: profsAt(c, level), attrs: attributesAt(c, level), granted,
    taken: new Set([...featSlots(c, level).filter((s) => s.key !== excludeKey).map((s) => getFeat(c.feats[s.key])?.name).filter(Boolean).map((n) => norm(n!)), ...granted]),
    lores: loreSkills(c, level, ranks), heritage: getHeritage(c)?.name.toLowerCase(), senses: buildSheetBasics(c).senses,
  };
});

/** Checks a feat's prerequisites at a level. Things the app cannot check yet come back as 'unknown'. */
export function prereqStatus(c: Choices, f: FeatDef, level: number, excludeKey?: string): { status: PrereqStatus; unmet: string[]; unknown: string[] } {
  const rules = archetypeProblems(c, f, level, excludeKey);
  const res = { status: (rules.unmet.length ? 'unmet' : rules.unknown.length ? 'unknown' : 'met') as PrereqStatus, ...rules };
  if (!f.prerequisites) return res;
  const { ranks, profs, attrs, granted, taken, lores, heritage, senses } = prereqFacts(c, level, excludeKey);
  const atom = (raw: string): PrereqStatus => {
    const t = raw.trim().replace(/^or\s+/i, '').replace(/\.$/, '');
    if (!t) return 'met';
    let m = t.match(/^(trained|expert|master|legendary) in (.+)$/i);
    if (m) {
      const need = RANK_WORDS.indexOf(m[1].toLowerCase());
      const what = m[2].trim();
      const skill = SKILLS.find((s) => s.toLowerCase() === what.toLowerCase());
      if (skill) return ranks[skill] >= need ? 'met' : 'unmet';
      if (/^perception$/i.test(what)) return profs.perception >= need ? 'met' : 'unmet';
      if (/at least one skill/i.test(what)) return SKILLS.some((s) => ranks[s] >= need) || lores.some((l) => l.rank >= need) ? 'met' : 'unmet';
      // "Trained in Lore" means any Lore skill.
      if (/lore/i.test(what)) return lores.some((l) => l.rank >= need && (/^lore$/i.test(what) || what.toLowerCase().includes(l.name.toLowerCase().replace(' lore', '')))) ? 'met' : 'unknown';
      return 'unknown';
    }
    m = t.match(/^(strength|dexterity|constitution|intelligence|wisdom|charisma) \+(\d)$/i);
    if (m) return attrs[ATTR_WORDS[m[1].toLowerCase()]] >= Number(m[2]) ? 'met' : 'unmet';
    const n = norm(t);
    if (taken.has(n)) return 'met';
    if (KNOWN_FEATS.has(n) || granted.has(n)) return 'unmet';
    if (heritage && (n === heritage || n === `${heritage} heritage`)) return 'met';
    if (ancestries.some((a) => n.startsWith(a.name.toLowerCase() + ' ')) && heritages.some((h) => n.startsWith(h.name.toLowerCase()))) return 'unmet';
    if (n === 'darkvision' || n === 'low-light vision') return senses.toLowerCase().includes(n) || (n === 'low-light vision' && senses.includes('Darkvision')) ? 'met' : 'unmet';
    return 'unknown';
  };
  const combine = (xs: PrereqStatus[], any: boolean): PrereqStatus =>
    any ? (xs.includes('met') ? 'met' : xs.includes('unknown') ? 'unknown' : 'unmet')
      : (xs.includes('unmet') ? 'unmet' : xs.includes('unknown') ? 'unknown' : 'met');
  const groups = f.prerequisites.replace(/(Spellcasting), (?=master|leg)/, '$1; ').split(/;\s*/).map((g) => {
    const special = archetypePrereq(c, g, level, f);
    if (special) {
      if (special !== 'met') res[special].push(g);
      return special;
    }
    const isOr = /\bor\b/i.test(g);
    const parts = isOr ? g.split(/,\s*(?:or\s+)?|\s+or\s+/i) : g.split(/,\s*/);
    const st = combine(parts.map(atom), isOr);
    if (st === 'unmet') res.unmet.push(g); else if (st === 'unknown') res.unknown.push(g);
    return st;
  });
  res.status = combine([res.status, ...groups], false);
  return res;
}

/** Feats whose prerequisites name this heritage (in the character's books), by level then name. */
export function heritageFeats(c: Choices, h: Heritage): FeatDef[] {
  const re = new RegExp(`\\b${h.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
  return ALL_FEATS.filter((f) => bookOn(c.sources, f.source) && re.test(f.prerequisites))
    .sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));
}

/** Feats that fit a slot, sorted by level then name. */
export function featsForSlot(c: Choices, slot: FeatSlot): FeatDef[] {
  const takenElsewhere = new Set(Object.entries(c.feats).filter(([k]) => k !== slot.key && featSlots(c).some((s) => s.key === k)).map(([, v]) => v));
  return ALL_FEATS.filter((f) => bookOn(c.sources, f.source) && featFitsSlot(c, f, slot) && (f.multiple || !takenElsewhere.has(f.id)))
    // Feats borrowed by an archetype show the level it offers them at, unless they are this class's own.
    .map((f) => {
      const offers = f.level > 0 && !f.traits.includes(slot.of ?? getClass(c)?.name ?? '-') ? archetypeOffers(c, f, slot) : [];
      return offers.length ? { ...f, level: Math.min(...offers.map((x) => x.level)) } : f;
    })
    .sort((a, b) => b.level - a.level || a.name.localeCompare(b.name));
}

export function levelProblems(c: Choices): string[] {
  const cls = getClass(c);
  if (!cls) return ['Pick a class first.'];
  const p: string[] = [];
  const empty = featSlots(c).filter((s) => !getFeat(c.feats[s.key]));
  if (empty.length) p.push(`${empty.length} feat${empty.length > 1 ? 's' : ''} still to pick.`);
  p.push(...pickProblems(c, 'other'));
  p.push(...deityFeatProblems(c));
  for (const L of BOOST_LEVELS) {
    if (L > c.level) break;
    const picks = (c.levelBoosts[L] ?? []).filter(Boolean);
    if (picks.length < 4) p.push(`Level ${L}: pick ${4 - picks.length} more attribute boost${4 - picks.length > 1 ? 's' : ''}.`);
  }
  if (hasRule(c, 'auto-bonus')) {
    const open = skillPotency(c.level).filter((_, i) => !c.potencySkills?.[i]).length;
    if (open) p.push(`Automatic bonuses: pick ${open} more skill${open > 1 ? 's' : ''}.`);
    if (c.level >= APEX_LEVEL && !c.apex) p.push('Automatic bonuses: pick the attribute that goes up at level 17.');
  }
  const inc = skillIncreaseLevels(cls.id).filter((L) => L <= c.level && !c.skillIncreases[L]);
  if (inc.length) p.push(`${inc.length} skill increase${inc.length > 1 ? 's' : ''} still to pick.`);
  return p;
}

// ---------- The character sheet ----------

export interface Part { label: string; value: number; note?: string }
const RANK_WORD = ['untrained', 'trained', 'expert', 'master', 'legendary'];
const ATTR_NAME: Record<Attribute, string> = { str: 'Strength', dex: 'Dexterity', con: 'Constitution', int: 'Intelligence', wis: 'Wisdom', cha: 'Charisma' };
export function profPart(rank: Rank, level: number | null, what = ''): Part {
  if (level === null) return { label: `Proficiency (${RANK_WORD[rank]}${what ? ` in ${what}` : ''})`, value: prof(rank, null), note: `${rank ? `${rank * 2} for rank` : '-2 for being untrained'}, level not added (optional rule)` };
  return { label: `Proficiency (${RANK_WORD[rank]}${what ? ` in ${what}` : ''})`, value: prof(rank, level), note: rank ? `${rank * 2} for rank + ${level} for level` : 'untrained, so no bonus' };
}

/** A bonus that only counts for some rolls: what it says, and how much it adds to what is on the sheet now. */
export interface Sometimes { from: string; text: string; add?: number; /** A better bonus of the same type counts already. */ covered?: boolean }
export interface Sheet {
  name: string; level: number; /** The level that proficiency adds: null with proficiency without level. */ profLevel: number | null; ancestry: Ancestry; heritage: string; background: Background; cls: ClassDef;
  attrs: Record<Attribute, number>;
  hp: number; ac: number; speed: number; size: string; senses: string; languages: string[];
  perception: number; perceptionRank: Rank;
  /** Rolling Perception for initiative. */ initiative: number; initiativeParts: Part[];
  /** Bonuses that only count for some rolls, by number: fortitude, reflex, will, ac, perception, initiative, or a skill's name. */
  sometimes: Record<string, Sometimes[]>;
  /** Saves whose successes are critical successes, or whose critical failures are failures. */
  better: Record<string, { success?: boolean; failure?: boolean }>;
  saves: { name: string; rank: Rank; total: number; parts: Part[]; fx?: number }[];
  classDC: number; classDCRank: Rank;
  /** Class DCs of other classes, from dedication feats. */
  otherDCs: { name: string; dc: number; rank: Rank }[];
  spell?: { tradition: string; attack: number; dc: number; rank: Rank; parts: Part[] };
  /** Spells from archetypes, each with its own attribute, spell attack and DC. */
  casting: (Casting & { attack: number; dc: number; parts: Part[] })[];
  subclasses: SubclassOption[];
  skills: { name: string; rank: Rank; total: number; parts: Part[]; fx?: number; /** Assurance result (10 + proficiency). */ assurance?: number }[];
  hpParts: Part[]; speedParts: Part[]; perceptionParts: Part[];
  /** Senses such as darkvision, and other movement types such as swim or climb speeds. */
  senseList: string[]; movement: string[];
  strikes: Strike[];
  /** To hit and damage for every weapon you own, held or stowed (held in one hand), by item id. */
  gearStrikes: Record<string, Strike>;
  armorWorn?: ItemDef; shield?: ItemDef; armorNote: string;
  /** How AC adds up, for the AC pop-up. */
  acParts: { label: string; value: number; note?: string }[];
  feats: string[];
  chosenFeats: { slot: FeatSlot; feat: FeatDef }[];
  classFeatures: { level: number; name: string; text: string }[];
  /** Class features this character gets at higher levels. */
  upcomingFeatures: { level: number; name: string; text: string }[];
  weapons: string; armor: string;
  /** Effect toggles that are on, and how much each headline number moved because of them (ac, hp, speed, perception, classDC, spellAttack, spellDC). */
  effects: { def: EffectDef; value: number }[];
  fx: Record<string, number>;
}

function vision(ancestry: Ancestry, h?: Heritage): string {
  const base = ancestry.vision;
  if (!h?.vision) return base;
  if (h.vision === 'Darkvision' || base === 'Darkvision') return 'Darkvision';
  if (h.vision === 'versatile') return base === 'Low-Light Vision' ? 'Darkvision' : 'Low-Light Vision';
  return h.vision;
}

const VISION = ['Normal vision', 'Low-Light Vision', 'Darkvision'];
/** Vision from the ancestry, heritage or a feat (Natural Senses), whichever is best. */
function bestVision(c: Choices, ancestry: Ancestry, h?: Heritage): string {
  return [vision(ancestry, h), ...giftSenses(c).filter((x) => VISION.includes(x))].sort((a, b) => VISION.indexOf(b) - VISION.indexOf(a))[0];
}

function buildSheetBasics(c: Choices) {
  const anc = getAncestry(c);
  const h = getHeritage(c);
  return { senses: anc ? [bestVision(c, anc, h), h?.extraSenses, ...giftSenses(c).filter((x) => !VISION.includes(x))].filter(Boolean).join(', ') : '' };
}

// Class features that are only menus of choices, not things to show on the sheet.
const HIDDEN_FEATURES = /^(Ancestry and Background|Attribute Boosts|Initial Proficiencies|.* Feats|Skill Increases|Ancestry Feats|General Feats|Skill Feats)$/;

/** How many hands a weapon can use: [one-hand allowed, two-hand allowed]. */
export function handOptions(w: ItemDef): (1 | 2)[] {
  if (w.hands === '2') return [2];
  if (w.traits.some((t) => /^Two-Hand /i.test(t))) return [1, 2];
  return [1];
}

/** One damage die size bigger: "1d10 P" → "1d12 P" (animal instinct attacks at 7th level). */
const stepDie = (d: string) => d.replace(/d(\d+)/, (_, n) => `d${({ 4: 6, 6: 8, 8: 10, 10: 12 } as Record<string, number>)[n] ?? n}`);

/** A solarian's solar weapon and solar flare (Solar Manifestations). The flare's damage depends on attunement. */
const solarStrikes = (c: Choices) => [
  solarWeapon(c),
  ...secondSolarWeapon(c),
  { name: 'Solar flare (graviton)', damage: '1d8 B', traits: ['Attuned', 'Solarian'], category: 'Martial', ranged: true, range: 15, group: 'Brawling' },
  { name: 'Solar flare (photon)', damage: '1d6 F', traits: ['Attuned', 'Solarian'], category: 'Martial', ranged: true, range: 30, group: 'Brawling' },
];

/** An ability that changes one attack roll (Hunter's Aim...): `attack` is the whole bonus with it. */
export interface HitExtra { label: string; when: string; attack: number; parts: Part[] }

/** What decides how well a character uses a weapon. `rank` sets a lowest proficiency rank. */
type ArmedWith = { name?: string; /** The ordinary weapon a magic one is made from. */ base?: string; category?: string; ranged?: boolean; group?: string; hands?: string; traits?: string[]; rank?: Rank };

/** Weapons in hand. Older saves without this list wield weapons in order until both hands are full. */
export type Strike = { name: string; attack: number; damage: string; traits: string[]; range?: string; map: string; trained: boolean;
  /** Range, reload, magazine and hands, each with an explanation, and when to reload as one sentence. */
  facts: WeaponFact[]; reloadHint?: string;
  /** Where the second and third attack numbers in `map` come from, and better ones that only count sometimes. */
  penalty: AttackPenalty; otherPenalties: AttackPenalty[];
  /** Abilities that change a single attack roll, with the whole bonus worked out. */
  hitExtras: HitExtra[];
  /** What is already added to the damage, and situational extras to roll instead. */
  applied: Applied[]; extras: Extra[];
  /** How to hit and damage add up, for the roll result. */
  attackParts: Part[]; damageParts: { label: string; value: string }[];
  /** How much effect toggles moved to hit and damage (for highlighting). */
  fx?: { hit: number; dmg: number } };

export function wieldedWeapons(c: Choices): { item: ItemDef; hands: 1 | 2 }[] {
  const weapons = Object.keys(c.inventory ?? {}).map((id) => gearItem(c, id)).filter((i): i is ItemDef => i?.kind === 'weapon');
  if (c.wielded) return weapons.filter((w) => c.wielded![w.id]).map((w) => ({ item: w, hands: c.wielded![w.id] }));
  let free = 2 - (c.shieldId && c.inventory?.[c.shieldId] ? 1 : 0);
  const out: { item: ItemDef; hands: 1 | 2 }[] = [];
  for (const w of weapons) {
    const h = handOptions(w)[0];
    if (h <= free) { out.push({ item: w, hands: h }); free -= h; }
  }
  return out;
}

/** Weapon categories the class trains. Warpriests add martial weapons at 3rd level. */
export const weaponCategories = (c: Choices): string[] => [...(WEAPON_TRAINING[c.classId ?? ''] ?? ['Simple']), ...(doctrineOf(c) === 'warpriest' && c.level >= 3 ? ['Martial'] : [])];

/** The character's proficiency rank with a weapon: class, archetypes and feats together. */
export function weaponRanks(c: Choices): (w: ArmedWith) => Rank {
  const id = c.classId ?? '', L = c.level, pr = profsAt(c, L), cats = weaponCategories(c), groups = pickedGroups(c);
  const gunslinging = (w: ArmedWith) => {
    const isGun = (group?: string) => group === 'Firearm' || group === 'Crossbow';
    // The melee half of a combination weapon counts as the gun it is part of.
    return isGun(w.group) || (/ \(Melee\)$/.test(w.base ?? w.name ?? '') && isGun(findItem((w.base ?? w.name)!.replace('(Melee)', '(Ranged)'))?.group));
  };
  const byClass = (w: ArmedWith): Rank => {
    if (id === LEVEL_0_CLASS) return levelZeroTrained(c, w) ? 1 : 0;
    const light = !w.ranged && (w.category === 'Unarmed' || w.hands?.[0] === '1') && Boolean(w.traits?.some((t) => t === 'Agile' || t === 'Finesse'));
    // Fighter weapon mastery and weapon legend: better ranks in the picked weapon groups, until all are legendary at 19th level.
    if (id === 'fighter') {
      const adv = w.category === 'Advanced';
      // Until a group is picked, show the rank it will get.
      let r = L >= 19 ? 4 : !groups.mastery ? pr.weapons : L >= 13 ? 3 : 2;
      if (L >= 5 && w.group && w.group === groups.mastery) r = Math.max(r, 3) as Rank;
      if (L >= 13 && w.group && w.group === groups.legend) r = 4;
      return (adv ? r - 1 : r) as Rank;
    }
    // Advanced Weapon Training: advanced weapons of the group count as martial.
    if (w.category === 'Advanced' && w.group && groups.advanced.includes(w.group)) w = { ...w, category: 'Martial' };
    // Alchemists train with bombs like simple weapons.
    if (id === 'alchemist' && w.group === 'Bomb') return pr.weapons;
    // Operatives: 'weapons' is their gun rank (a step lower for advanced guns); other weapons stay trained until 13th level.
    if (id === 'operative') {
      const other = w.category === 'Advanced' ? 0 : L >= 13 ? 2 : 1;
      if (light && c.subclass?.specialization === 'specialization-striker') return w.category === 'Advanced' ? other : pr.weapons;
      if (!w.ranged || w.category === 'Unarmed') return other;
      // Strikers are as good up close as others are with martial guns, which they only know like any other weapon.
      if (w.category === 'Martial' && c.subclass?.specialization === 'specialization-striker') return other;
      return w.category === 'Advanced' ? (Math.max(1, pr.weapons - 1) as Rank) : pr.weapons;
    }
    // Gunslingers: 'weapons' is their rank with simple and martial guns and crossbows; everything else is a step lower.
    if (id === 'gunslinger') {
      const gun = gunslinging(w);
      if (gun && w.category !== 'Advanced') return pr.weapons;
      return w.category === 'Advanced' && !gun ? 0 : (Math.max(1, pr.weapons - 1) as Rank);
    }
    // Stellar Paragon: solarians become legendary with their solar weapon and flare.
    if (id === 'solarian' && L >= 19 && w.traits?.includes('Solarian')) return 4;
    if (w.category === 'Unarmed') return pr.weapons;
    const favored = Boolean(w.name) && isFavoredWeapon(c, w.base ?? w.name!);
    // Avengers use their deity's favored weapon like a martial one, and champions an advanced one.
    if (favored && (isAvenger(c) || id === 'champion')) return pr.weapons;
    // Clerics: trained in their deity's favored weapon; warpriests go up with it (expert at 7th, master at 19th).
    if (id === 'cleric' && favored) return Math.max(pr.weapons, doctrineOf(c) === 'warpriest' && L >= 19 ? 3 : 0, 1) as Rank;
    return cats.includes(w.category ?? '') ? pr.weapons : 0;
  };
  const training = weaponTraining(c, { unarmed: byClass({ category: 'Unarmed' }), weapons: pr.weapons });
  return (weapon) => { const w = { ...weapon, category: training.category(weapon) }; return Math.max(w.rank ?? 0, byClass(w), training.least(w)) as Rank; };
}
/** Martial Experience: with a weapon you aren't trained in, your level counts as your proficiency bonus. */
export const grantsExperience = (c: Choices) => weaponFeats(c).some((n) => EXPERIENCE.includes(n));

/** Hands in use by held weapons and a carried shield. */
export function handsUsed(c: Choices): number {
  return wieldedWeapons(c).reduce((t, x) => t + x.hands, 0) + (c.shieldId && c.inventory?.[c.shieldId] ? 1 : 0);
}

/** Armor categories the character is trained in, including ones a subclass adds. */
export function armorCategories(c: Choices): string[] {
  const own = armorCategoriesOf(c);
  return [...new Set([...own, ...Object.keys(archetypeArmor(c, own, 1))])];
}
const HEAVY_FEATS = ['Warpriest’s Armor', 'Invulnerable Rager', 'Solar Rampart'];
function armorCategoriesOf(c: Choices): string[] {
  const cls = getClass(c);
  if (!cls) return [];
  if (apprenticeKind(c) === 'martial') return ['Light'];
  const out = [...(ARMOR_TRAINING[cls.id] ?? [])];
  const ids = getSubclasses(c).map((o) => o.id);
  if (ids.includes('racket-ruffian') || ids.includes('racket-avenger')) out.push('Medium');
  if (ids.includes('doctrine-warpriest')) out.push('Light', 'Medium');
  if (ids.includes('leadership-style-from-the-front')) out.push('Medium');
  // Heavy armor that goes up with the class's medium armor.
  if (featsAt(c, c.level).some((f) => HEAVY_FEATS.includes(f.name))) out.push('Heavy');
  return [...new Set(out)];
}
/** Proficiency rank in a category of armor (or none), given the rank in the class's own armor. */
export function armorRank(c: Choices, category: string | undefined, own: Rank): Rank {
  // Guardians get better with medium and heavy armor first.
  if (c.classId === 'guardian' && !['Medium', 'Heavy'].includes(category ?? '')) return c.level >= 15 ? 3 : c.level >= 11 ? 2 : 1;
  if (!category || category === 'Unarmored') return Math.max(own, featsAt(c, c.level).some((f) => f.name === 'Animal Skin') ? 2 : 0) as Rank;
  const byClass = armorCategoriesOf(c);
  return byClass.includes(category) ? own : archetypeArmor(c, byClass, own)[category] ?? 0;
}

/** The class's armor training in words, with what the subclass and feats add. */
function armorText(c: Choices, cls: ClassDef): string {
  const ids = getSubclasses(c).map((o) => o.id);
  const base = ids.includes('racket-ruffian') ? 'Trained: light armor, medium armor (Ruffian) and unarmored.'
    : ids.includes('racket-avenger') ? 'Trained: light armor, medium armor (Avenger) and unarmored.'
    : ids.includes('doctrine-warpriest') ? 'Trained: light armor, medium armor (Warpriest) and unarmored.'
    : ids.includes('leadership-style-from-the-front') ? 'Trained: light armor, medium armor (From the Front) and unarmored.'
    : cls.id === 'cleric' ? 'Untrained in armor. Trained: unarmored.' : cls.armor;
  const extra = armorCategories(c).map((x) => x.toLowerCase()).filter((x) => !base.includes(`${x} armor`) && !base.includes('all armor'));
  return base + (extra.length ? ` From your feats: ${extra.join(' and ')} armor.` : '');
}
const weaponText = (c: Choices, cls: ClassDef): string => {
  const feats = weaponFeats(c);
  return cls.weapons + (doctrineOf(c) === 'warpriest' && c.level >= 3 ? ' Also martial weapons (Warpriest).' : '') + (feats.length ? ` More from your feats: ${feats.join(', ')}.` : '');
};

/** A kineticist's Elemental Blasts as attacks, melee and ranged. One more die at 5th level and every four levels after. */
function elementalBlasts(c: Choices, a: Record<Attribute, number>, attack: number, fmt: (n: number) => string): Sheet['strikes'] {
  const own = c.classId === 'kineticist';
  const elements = own ? kineticElements({ value: (key) => pickValue(c, 'class', key) }, c.level) : archetypeElements(c);
  // The archetype's blasts only get dice from Improved Elemental Blast.
  const dice = 1 + (own ? Math.floor((c.level - 1) / 4) : featsAt(c, c.level).filter((f) => f.name === 'Improved Elemental Blast').length);
  const parts: Part[] = [{ label: 'Class DC minus 10', value: attack, note: 'Constitution and your kineticist proficiency' }];
  return elements.flatMap((id) => {
    const blast = blastOf(id), die = blast.die.replace(/^1/, String(dice)), name = `Elemental Blast: ${id}`, types = blast.types.join(' or ');
    return [false, true].map((ranged) => {
      const damage = `${die}${!ranged && a.str ? fmt(a.str) : ''} ${types}`;
      return { name: `${name} (${ranged ? 'ranged' : 'melee'})`, attack, damage, traits: ['Attack', 'Impulse', 'Kineticist', 'Primal'], applied: [],
        extras: a.con > 0 ? [{ label: `2 actions ${fmt(a.con)}`, when: 'as a 2-action blast (status bonus)', damage: addFlat(damage, a.con) }] : [],
        attackParts: parts, damageParts: [{ label: `${name} damage`, value: `${die} ${types}` }, ...(!ranged && a.str ? [{ label: 'Strength (melee)', value: fmt(a.str) }] : [])],
        facts: [ranged ? { key: 'range', label: `Range ${blast.range} ft.`, title: `Range ${blast.range} feet`, lines: [`Reaches targets up to ${blast.range} feet away.`] }
          : { key: 'range', label: 'Melee', title: 'Melee', lines: ['Hits targets within your reach.'] }],
        range: ranged ? `${blast.range} ft.` : undefined, map: `${fmt(attack - 5)} / ${fmt(attack - 10)}`, penalty: { second: -5, third: -10 }, otherPenalties: [], hitExtras: [], trained: true, fx: { hit: 0, dmg: 0 } };
    });
  });
}

export function buildSheet(c: Choices): Sheet | null {
  const ancestry = getAncestry(c), background = getBackground(c), cls = getClass(c);
  if (!ancestry || !background || !cls || (!c.keyAttribute && cls.id !== LEVEL_0_CLASS)) return null;
  const L = c.level;
  const a = attributesAt(c, L);
  const key = c.keyAttribute ? a[c.keyAttribute] : 0;
  const spellKey = cls.spellcasting?.attribute ? a[cls.spellcasting.attribute] : key;
  const ranks = skillRanksAt(c, L);
  const today = todaysSkills(c);
  for (const s of today.skills) ranks[s.name] = Math.max(ranks[s.name], s.rank) as Rank;
  const pr = profsAt(c, L);
  const PL = profLevel(c);
  const P = (r: Rank) => prof(r, PL);
  const auto = autoBonuses(c);
  const potency = (value: number): Part[] => (value ? [{ label: 'Potency (automatic bonus)', value }] : []);
  const skillParts = (attr: Attribute, rank: Rank): Part[] => [{ label: ATTR_NAME[attr], value: a[attr] }, profPart(rank, PL)];
  // Untrained Improvisation and Eclectic Skill: part or all of your level in skills you aren't trained in.
  const known = new Set(featsAt(c, L).map((f) => f.name)), improvised = PL === null ? 0 : known.has('Eclectic Skill') ? L : known.has('Untrained Improvisation') ? (L >= 7 ? L : L >= 5 ? L - 1 : L - 2) : 0;
  const skills: Sheet['skills'] = skillsFor(isSf(c.sources)).map((s) => ({ name: s, rank: ranks[s], total: a[SKILL_ATTRIBUTE[s]] + P(ranks[s]), parts: skillParts(SKILL_ATTRIBUTE[s], ranks[s]) }));
  const addLore = (l: LoreSkill) => skills.push({ name: l.name, rank: l.rank, total: a[l.attr ?? 'int'] + P(l.rank), parts: [skillParts(l.attr ?? 'int', l.rank)[0], { ...profPart(l.rank, PL), note: `from ${l.why}${l.temporary ? ', until you prepare again' : ''}` }] });
  if (!backgroundLore(c)) skills.push({ name: 'Lore (not named yet)', rank: 1, total: a.int + P(1), parts: skillParts('int', 1) });
  loreSkills(c, L, ranks).forEach(addLore);
  today.lores.filter((l) => !skills.some((x) => x.name.toLowerCase() === l.name.toLowerCase())).forEach(addLore);
  const assured = new Set([...assuranceSkills(c), ...grantedFeatNames(c).map((f) => f.match(/^Assurance \((.+)\)$/)?.[1]).filter((x): x is string => Boolean(x))]);
  for (const sk of skills) if (assured.has(sk.name)) sk.assurance = 10 + P(sk.rank);
  for (const sk of skills) { const n = auto.skills[sk.name]; if (n) { sk.total += n; sk.parts.push(...potency(n)); } }
  if (improvised > 0) for (const sk of skills) if (!sk.rank) {
    sk.total += improvised;
    sk.parts[1] = { label: 'Proficiency (untrained)', value: improvised, note: `from ${known.has('Eclectic Skill') ? 'Eclectic Skill' : 'Untrained Improvisation'}` };
  }
  const fmt = (n: number) => (n >= 0 ? `+${n}` : `${n}`);
  const heritage = getHeritage(c);
  const chosen = featSlots(c).map((slot) => ({ slot, feat: getFeat(c.feats[slot.key])! })).filter((x) => x.feat);
  const has = (name: string) => chosen.some((x) => x.feat.name === name);
  const deadlySimplicity = has('Deadly Simplicity') || grantedFeatNames(c).includes('Deadly Simplicity');
  // Weapon specialization: +2 expert, +3 master, +4 legendary; doubled by greater weapon specialization.
  const [spec, greater] = WEAPON_SPEC[cls.id] ?? [99];
  const specFor = (rank: Rank) => (L >= spec && rank >= 2 ? rank * (greater && L >= greater ? 2 : 1) : 0);
  const intLang = a.int > 0 ? [`+${a.int} more (Intelligence)`] : [];
  const benefit = apprenticeBenefit(c);
  const features = benefit ? [{ level: 0, ...benefit }] : (classFeatures[cls.id] ?? []).filter((f) => f.level <= L && !HIDDEN_FEATURES.test(f.name));
  const upcoming = (classFeatures[cls.id] ?? []).filter((f) => f.level > L && !HIDDEN_FEATURES.test(f.name));
  // Armor: the AC bonus always counts; proficiency only if trained in that category.
  const impulse = impulseArmor(c), worn = impulse ?? armorWorn(c);
  const shield = gearItem(c, c.shieldId);
  const trainedArmor = impulse ? ['Light', 'Medium', 'Heavy'] : armorCategories(c);
  // An impulse's armor uses the best armor proficiency.
  const acRank = impulse ? (Math.max(...[undefined, 'Light', 'Medium', 'Heavy'].map((x) => armorRank(c, x, pr.unarmored))) as Rank) : armorRank(c, worn?.category, pr.unarmored);
  const hide = impulse ? undefined : naturalArmor(c), dexCap = Math.min(worn?.dexCap ?? 99, hide?.dexCap ?? 99);
  const armorProf = P(acRank);
  // Resilient armor adds an item bonus to saves (automatic bonuses replace it).
  const resilient = !worn || auto.on ? 0 : worn.resilient ?? Number(worn.traits.find((x) => /^Resilient \d/.test(x))?.split(' ')[1] ?? 0);
  const saveBonus = auto.saves + resilient;
  const saveParts: Part[] = [...potency(auto.saves), ...(resilient ? [{ label: `Item bonus (${worn!.name})`, value: resilient }] : [])];
  const wornAc = armorAc(c, worn);
  const strongEnough = !worn?.strength || a.str >= worn.strength;
  const armorSpeed = Math.min(0, (worn?.speedPenalty ?? 0) + (strongEnough && worn?.speedPenalty ? 5 : 0)) + (shield?.speedPenalty ?? 0);
  const checkPenalty = !strongEnough ? worn?.checkPenalty ?? 0 : 0;
  const flexible = worn?.traits.includes('Flexible');
  for (const s of skills) {
    // Noisy armor always gets in the way of Stealth. Armored Stealth makes the penalty smaller, or cancels Noisy.
    const quiet = s.name === 'Stealth' && known.has('Armored Stealth') && trainedArmor.includes(worn?.category ?? '');
    const noisy = s.name === 'Stealth' && Boolean(worn?.traits.includes('Noisy')) && !quiet, less = quiet && !worn?.traits.includes('Noisy') ? Math.max(1, s.rank - 1) : 0;
    const penalty = Math.min(0, (noisy ? worn?.checkPenalty ?? 0 : checkPenalty) + less);
    if (penalty && ['Stealth', 'Thievery', ...(flexible ? [] : ['Acrobatics', 'Athletics'])].includes(s.name)) {
      s.total += penalty;
      s.parts.push({ label: `Armor check penalty (${worn?.name})`, value: penalty, note: `${noisy && !checkPenalty ? 'noisy armor, whatever your Strength' : `your Strength is below the armor's +${worn?.strength}`}${less ? `, ${less} less with Armored Stealth` : ''}` });
    }
  }
  const armorNote = worn
    ? `${worn.name}${trainedArmor.includes(worn.category ?? '') ? '' : ' (untrained: no proficiency bonus)'}${!strongEnough ? `, needs Strength +${worn.strength}` : ''}`
    : 'no armor worn';
  // Strikes: fist plus every weapon bought.
  const weaponRank = weaponRanks(c), experience = grantsExperience(c);
  const DMG: Record<string, string> = { B: 'bludgeoning', P: 'piercing', S: 'slashing', F: 'fire', E: 'electricity', C: 'cold', A: 'acid', So: 'sonic', M: 'mental',
    Modular: 'bludgeoning, piercing or slashing (modular)', modular: 'bludgeoning, piercing or slashing (modular)' };
  const bctx = bonusContext(c);
  const mods: Mod[] = bctx.mods ?? [];
  const info = effectInfo(c);
  const apprentice = apprenticeKind(c);
  const solar = apprentice !== 'solarian' ? [] : solarStrikes(c).filter((w) => (c.apprenticeSolar === 'weapon' ? w.name === 'Solar weapon' : c.apprenticeSolar === 'flare' && w.name !== 'Solar weapon'));
  const strike = (w: ArmedWith & { name: string; damage?: string; traits: string[]; range?: number; rage?: boolean; potency?: number; extraDamage?: ItemDef['extraDamage']; reload?: string; ammunition?: string; expend?: number }, hands = 1) => {
    const base = w.traits.map((t) => t.split(' ')[0]);
    const rank = weaponRank(w);
    const attr = w.ranged ? a.dex : base.includes('Finesse') ? Math.max(a.str, a.dex) : a.str;
    const flare = w.name.startsWith('Solar flare') && (cls.id === 'solarian' || apprentice === 'solarian'); // adds Strength to damage, like a thrown weapon
    const strDmg = !w.ranged || base.includes('Thrown') || flare ? a.str : base.includes('Propulsive') ? (a.str > 0 ? Math.floor(a.str / 2) : a.str) : 0;
    const specDmg = specFor(rank);
    const bonus = strDmg + specDmg;
    let [die, type] = (w.damage ?? '1d4 B').split(' ');
    // Deadly Simplicity: the deity's simple (or unarmed) favored weapon gets a bigger die.
    const simplicity = deadlySimplicity && isFavoredWeapon(c, w.base ?? w.name) && (w.category === 'Simple' || w.category === 'Unarmed');
    const baseDie = die;
    // Humble Strikes: exemplars get a bigger die with simple weapons.
    const humble = cls.id === 'exemplar' && w.category === 'Simple';
    if (humble) die = stepDie(die);
    if (simplicity) die = w.category === 'Unarmed' && /d4$/.test(die) ? die.replace(/d4$/, 'd6') : stepDie(die);
    // Two-Hand dX: the damage die grows when you hold the weapon in two hands.
    const twoHand = w.traits.find((x) => /^Two-Hand /i.test(x));
    if (twoHand && hands === 2) { die = die.replace(/d\d+/, twoHand.split(' ')[1].replace(/^\d*/, '')); if (humble) die = stepDie(die); }
    // Devastating attacks (automatic bonuses): the character's level sets the number of dice, not the weapon's grade.
    const dieBefore = die;
    if (auto.on) die = die.replace(/^\d+/, String(auto.dice));
    // Item bonus to attack rolls: a magic weapon's potency, or Tracking N on Starfinder weapon grades (automatic bonuses replace it).
    const tracking = auto.on ? 0 : w.potency ?? Number(w.traits.find((x) => /^Tracking \d/.test(x))?.split(' ')[1] ?? 0);
    // Runic Weapon and Runic Body: the better of the spell and the weapon's own bonus and dice.
    const spellGrade = auto.on || base.includes('Area') ? 0 : c.effects?.[w.category === 'Unarmed' ? 'runic-body' : 'runic-weapon'] ?? 0;
    const spellName = w.category === 'Unarmed' ? 'Runic Body' : info.sf ? 'Enhance Weapon' : 'Runic Weapon';
    const itemBonus = Math.max(tracking, spellGrade);
    const gradeBefore = die;
    if (spellGrade) die = die.replace(/^\d+/, (n) => String(Math.max(Number(n), spellGrade + 1)));
    const agile = base.includes('Agile');
    const usesDex = w.ranged || (base.includes('Finesse') && a.dex > a.str);
    const kind = [w.ranged ? 'ranged' : 'melee', ...(agile ? ['agile'] : [])];
    const hitTags = ['check', 'attack', 'strike', ...kind, usesDex ? 'dex' : 'str'];
    const hitFx = modsFor(mods, hitTags);
    const dmgFx = modsFor(mods, ['damage', 'strike', ...kind, ...(w.category === 'Unarmed' ? [] : ['weapon']), ...(base.includes('Volley') ? ['volley'] : []), ...(strDmg ? ['str'] : [])]);
    const rough = experience && rank === 0 ? { label: 'Proficiency (untrained)', value: PL ?? 0, note: 'your level, from your experience with all kinds of weapons' } : undefined;
    const attackBase = attr + (rough?.value ?? P(rank)) + itemBonus + auto.attack;
    const attack = attackBase + hitFx.total;
    const runeDmg = w.extraDamage ?? [];
    const dmgText = [addFlat(`${die}${bonus ? fmt(bonus) : ''} ${DMG[type] ?? type}`, dmgFx.total), ...runeDmg.map((x) => x.value)].join(' + ');
    const extra = strikeBonuses(bctx, { ...w, rank }, dmgText);
    const applied: Applied[] = [
      ...(specDmg ? [{ label: 'Weapon specialization', value: fmt(specDmg) }] : []),
      ...runeDmg.map((x) => ({ label: x.label, value: `+${x.value}` })),
      ...extra.applied,
    ];
    const attrName = w.ranged ? 'Dexterity' : base.includes('Finesse') && a.dex > a.str ? 'Dexterity (finesse)' : 'Strength';
    const itemPart = spellGrade > tracking ? spellName : w.potency ? 'magic weapon' : 'tracking';
    const baseParts: Part[] = [{ label: attrName, value: attr }, rough ?? profPart(rank, PL), ...(itemBonus ? [{ label: `Item bonus (${itemPart})`, value: itemBonus }] : []), ...potency(auto.attack)];
    const attackParts: Part[] = [...baseParts, ...hitFx.parts];
    const damageParts = [{ label: `${w.name} damage die`, value: `${die} ${DMG[type] ?? type}` },
      ...(simplicity ? [{ label: "Deadly Simplicity (deity's favored weapon)", value: `${baseDie} → ${dieBefore}` }] : []),
      ...(humble ? [{ label: 'Humble Strikes (simple weapon)', value: `${baseDie} → ${stepDie(baseDie)}` }] : []),
      ...(auto.dice > 1 ? [{ label: 'Devastating attacks (automatic bonus)', value: `${auto.dice} dice` }] : []),
      ...(strDmg ? [{ label: w.ranged ? (base.includes('Propulsive') ? 'Strength (half, propulsive)' : flare ? 'Strength (solar flare)' : 'Strength (thrown)') : 'Strength', value: fmt(strDmg) }] : []),
      ...dmgFx.parts.map((p) => ({ label: p.label, value: fmt(p.value) })), ...applied];
    const effectDmg = dmgFx.total || (extra.applied.some((x) => x.toggle) ? 1 : 0);
    const armed: AttackWeapon = { name: w.name, traits: w.traits, ranged: w.ranged, group: w.group, reload: w.reload, rank, favored: isFavoredWeapon(c, w.base ?? w.name) };
    const { main: penalty, others: otherPenalties } = strikePenalties(bctx, armed);
    // Worked out with the turned-on effects, so that bonuses of the same kind don't stack. Ones that then change nothing are left out.
    const hitExtras: HitExtra[] = hitOptions(bctx, armed).flatMap(({ label, when, type, value }) => {
      const fx = modsFor([...mods, { label, type, value, when: () => true }], hitTags);
      return fx.total === hitFx.total ? [] : [{ label: `${label} ${fmt(fx.total - hitFx.total)}`, when, attack: attackBase + fx.total, parts: [...baseParts, ...fx.parts] }];
    });
    return { name: w.name + (twoHand && hands === 2 ? ' (2 hands)' : ''), attack, damage: extra.damage, traits: w.traits, applied, extras: extra.extras, attackParts, damageParts,
      facts: weaponFacts(twoHand && hands === 2 ? { ...w, hands: '2' } : w), reloadHint: reloadHint(w),
      range: w.range ? `${w.range} ft.` : undefined, map: `${fmt(attack + penalty.second)} / ${fmt(attack + penalty.third)}`, penalty, otherPenalties, hitExtras, trained: rank > 0,
      fx: { hit: hitFx.total + (spellGrade > tracking ? spellGrade - tracking : 0), dmg: effectDmg || (die !== gradeBefore ? 1 : 0) } };
  };
  // Handwraps of mighty blows give unarmed attacks the benefits of the handwraps' runes.
  const wraps = handwraps(c);
  const unarmed = (w: Parameters<typeof strike>[0]) => strike(!wraps ? w : { ...w, potency: wraps.potency, extraDamage: wraps.extraDamage, damage: w.damage?.replace(/^\d+/, (n) => String(Math.max(Number(n), wraps.dice ?? 1))) });
  const held = wieldedWeapons(c);
  const strongFist = cls.id === 'monk' || apprentice === 'monk' || STRONG_FISTS.some(has) || ['warrior-jotunborn', 'warrior-automaton'].includes(c.heritageId ?? '');
  const tough = resiliency(c);
  const body = pickedBody(c);
  const ancestryHp = heritage?.hp ?? body.hp ?? ancestry.hp;
  const land = landSpeed(c) ?? { value: ancestry.speed, from: `${ancestry.name} ancestry` };
  const toughness = has('Toughness') || grantedFeatNames(c).includes('Toughness');
  const casting = spellSources(c).map((x) => {
    const rank = Math.max(x.rank, pr.spell) as Rank;
    return { ...x, rank, attack: a[x.attr] + P(rank), dc: 10 + a[x.attr] + P(rank), parts: [{ label: ATTR_NAME[x.attr], value: a[x.attr] }, profPart(rank, PL)] };
  });
  const sheet: Sheet = {
    profLevel: PL,
    effects: activeEffects(info, c.effects), fx: {},
    name: c.name || 'Unnamed hero', level: L, ancestry, heritage: heritage?.name ?? '', background, cls,
    attrs: a,
    hp: ancestryHp + (cls.hp + a.con) * L + (L === 0 ? a.con : 0) + (toughness ? L : 0) + tough.reduce((t, x) => t + x.value, 0),
    hpParts: [
      { label: heritage?.hp ? `${heritage.name} heritage` : `${ancestry.name} ancestry`, value: ancestryHp, note: 'once, at 1st level' },
      ...(L === 0 ? [{ label: 'Constitution', value: a.con, note: 'level 0' }] : [
        { label: `${cls.name} class`, value: cls.hp * L, note: `${cls.hp} per level × ${L}` },
        { label: 'Constitution', value: a.con * L, note: `${fmt(a.con)} per level × ${L}` }]),
      ...(toughness ? [{ label: 'Toughness feat', value: L, note: `+1 per level × ${L}` }] : []),
      ...tough,
    ],
    ac: 10 + Math.min(a.dex, dexCap) + armorProf + wornAc + (hide?.ac ?? 0) + auto.ac,
    acParts: [
      { label: 'Base', value: 10 },
      { label: 'Dexterity', value: Math.min(a.dex, dexCap), note: a.dex > dexCap ? `your +${a.dex} is capped at +${dexCap} by ${hide && hide.dexCap === dexCap ? hide.name : worn!.name}` : undefined },
      { label: `Proficiency (${['untrained', 'trained', 'expert', 'master', 'legendary'][acRank]} in ${worn ? (worn.category ?? '').toLowerCase() + ' armor' : 'unarmored defense'})`, value: armorProf,
        note: profPart(acRank, PL).note },
      ...(worn ? [{ label: `Armor: ${worn.name}`, value: wornAc, note: wornAc < (worn.ac ?? 0) ? 'only the ordinary armor bonus counts with automatic bonuses' : undefined }] : [{ label: 'Armor: none worn', value: 0 }]),
      ...(hide ? [{ label: hide.name, value: hide.ac }] : []),
      ...potency(auto.ac),
    ],
    armorWorn: worn, shield, armorNote,
    speed: Math.max(Math.min(land.value, 5), land.value + (heritage?.speedDelta ?? 0) + (has('Fleet') ? 5 : 0) + armorSpeed), size: heritage?.size ?? body.size ?? ancestry.size,
    speedParts: [
      { label: land.from[0].toUpperCase() + land.from.slice(1), value: land.value },
      ...(heritage?.speedDelta ? [{ label: `${heritage.name} heritage`, value: heritage.speedDelta }] : []),
      ...(has('Fleet') ? [{ label: 'Fleet feat', value: 5 }] : []),
      ...(worn?.speedPenalty ? [{ label: `Armor: ${worn.name}`, value: Math.min(0, worn.speedPenalty + (strongEnough ? 5 : 0)),
        note: strongEnough ? `${worn.speedPenalty} ft., reduced by 5 because your Strength meets +${worn.strength}` : `your Strength is below +${worn.strength}` }] : []),
      ...(shield?.speedPenalty ? [{ label: `Shield: ${shield.name}`, value: shield.speedPenalty }] : []),
    ],
    senseList: [bestVision(c, ancestry, heritage), ...(heritage?.extraSenses ?? '').split(/,\s*/).filter((x) => x && !/speed|breathe/i.test(x)), ...giftSenses(c).filter((x) => !VISION.includes(x) && x !== heritage?.extraSenses)],
    movement: [...otherSpeeds(c, [...(heritage?.extraSenses ?? '').split(/,\s*/).filter((x) => /speed|breathe/i.test(x)), ...pickMovement(c)]), ...(has('Rope Runner') ? ['Climb Speed 15 feet (ropes only)'] : [])],
    senses: buildSheetBasics(c).senses,
    languages: [...ancestry.languages, ...intLang],
    perception: a.wis + P(pr.perception) + auto.perception, perceptionRank: pr.perception,
    perceptionParts: [{ label: 'Wisdom', value: a.wis }, profPart(pr.perception, PL), ...potency(auto.perception)],
    initiative: 0, initiativeParts: [], sometimes: {}, better: {},
    saves: [
      { name: 'Fortitude', rank: pr.fortitude, total: a.con + P(pr.fortitude) + saveBonus, parts: [{ label: 'Constitution', value: a.con }, profPart(pr.fortitude, PL), ...saveParts] },
      { name: 'Reflex', rank: pr.reflex, total: a.dex + P(pr.reflex) + saveBonus, parts: [{ label: 'Dexterity', value: a.dex }, profPart(pr.reflex, PL), ...saveParts] },
      { name: 'Will', rank: pr.will, total: a.wis + P(pr.will) + saveBonus, parts: [{ label: 'Wisdom', value: a.wis }, profPart(pr.will, PL), ...saveParts] },
    ],
    classDC: 10 + key + P(pr.classDC), classDCRank: pr.classDC,
    otherDCs: archetypeClassDCs(c).map((x) => {
      const k = classes.find((y) => y.id === x.classId)!;
      return { name: k.name, rank: x.rank, dc: 10 + Math.max(...k.keyAttribute.map((y) => a[y])) + P(x.rank) };
    }),
    casting,
    spell: cls.spellcasting ? { tradition: getSubclasses(c).find((o) => o.tradition)?.tradition ?? cls.spellcasting.tradition, attack: spellKey + P(pr.spell), dc: 10 + spellKey + P(pr.spell), rank: pr.spell,
      parts: [{ label: ATTR_NAME[cls.spellcasting.attribute ?? c.keyAttribute!], value: spellKey }, profPart(pr.spell, PL)] } : undefined,
    skills,
    gearStrikes: Object.fromEntries(Object.keys(c.inventory ?? {}).map((id) => gearItem(c, id))
      .filter((i): i is ItemDef => i?.kind === 'weapon').map((i) => [i.id, strike(i, handOptions(i)[0])])),
    strikes: [...(noFist(c) && !strongFist ? [] : [unarmed({ name: 'Fist', damage: strongFist ? '1d6 B' : '1d4 B', traits: ['Agile', 'Finesse', 'Nonlethal', 'Unarmed'], category: 'Unarmed', group: 'Brawling' })]),
      ...giftStrikes(c).map((x) => unarmed({ group: 'Brawling', ...x, category: 'Unarmed' })),
      ...pickStrikes(c).map((x) => unarmed({ name: x.rage ? `${x.name} (while raging)` : x.name, damage: x.rage && L >= 7 && cls.id === 'barbarian' ? stepDie(x.damage) : x.damage, traits: x.traits, category: 'Unarmed', group: 'Brawling', rage: x.rage })),
      ...(cls.id === 'solarian' ? solarStrikes(c).flatMap((w) => w.traits.includes('Two-Hand d10') ? [strike(w, 1), strike(w, 2)] : [strike(w)]) : []),
      ...(cls.id === 'solarian' ? [] : [...archetypeSolarWeapon(c), ...(hasSolarFlare(c) ? solarStrikes(c).slice(1).map((w) => ({ ...w, rank: archetypeSolarWeapon(c)[0]?.rank })) : [])]
        .flatMap((w) => (w.traits.includes('Two-Hand d10') ? [strike(w, 1), strike(w, 2)] : [strike(w)]))),
      ...solar.map((w) => strike(w)),
      ...mindWeapon(c).map((w) => strike(w)),
      ...elementalBlasts(c, a, cls.id === 'kineticist' ? key + P(pr.classDC) : a.con + P(archetypeClassDCs(c).find((x) => x.classId === 'kineticist')?.rank ?? 0), fmt),
      ...held.map(({ item, hands }) => strike(item, hands))],
    feats: grantedFeatNames(c),
    chosenFeats: chosen,
    classFeatures: features, upcomingFeatures: upcoming,
    weapons: weaponText(c, cls), armor: armorText(c, cls),
    subclasses: getSubclasses(c),
  };
  // Bulwark: heavy armor's +3 instead of Dexterity on Reflex saves against damage; Mighty Bulwark makes it +4 on all of them.
  const mighty = known.has('Mighty Bulwark'), bulwark = worn?.traits.includes('Bulwark') ? (mighty ? 4 : 3) - a.dex : 0, reflex = sheet.saves[1];
  if (bulwark > 0 && mighty) { reflex.total += bulwark; reflex.parts.push({ label: 'Mighty Bulwark', value: bulwark, note: '+4 from your armor instead of your Dexterity' }); }
  applyEffects(sheet, mods, c.keyAttribute ?? 'str', cls.spellcasting?.attribute ?? c.keyAttribute ?? 'str');
  const { notes, better } = gather({
    level: L, ranks: { ...ranks }, sf: isSf(c.sources), attrs: a, curse: info.curse ?? 0, improvised: PL === null ? null : improvised,
    texts: [...chosen.map((x) => x.feat), ...grantedFeatNames(c).map((n) => getFeatByName(n.replace(/ \(.*\)$/, ''), null, c.sources) ?? getFeatByName(n, null, c.sources)).filter((f): f is FeatDef => Boolean(f)),
      ...(heritage ? [{ name: heritage.name, text: heritage.summary }] : []), ...features,
      ...activePicks(c).flatMap((p) => { const o = p.owner.startsWith('sub:innovation-') || (p.owner === 'class' && cls.id === 'kineticist') ? listOption(p.def, p.value) : undefined; return o?.text ? [{ name: o.name, text: o.text }] : []; })],
    options: [...getSubclasses(c).map((o) => o.id), ...activePicks(c).filter((p) => p.owner === 'class' && /^implement-\d$/.test(p.def.key)).map((p) => p.value)],
    paths: { path1: pickValue(c, 'class', 'path1'), path2: pickValue(c, 'class', 'path2'), path3: pickValue(c, 'class', 'path3') },
  });
  if (bulwark > 0 && !mighty) notes.push({ from: `${worn!.name} (bulwark)`, text: 'On Reflex saves to avoid a damaging effect, you add +3 instead of your Dexterity.', on: ['reflex'], bonus: { type: 'untyped', value: bulwark } });
  if (cls.id === 'guardian' && L >= 19 && worn?.ac) { const n = worn.ac - (worn.potency ?? 0) + (worn.traits.includes('Bulwark') ? 1 : 0) - a.dex - (mighty ? Math.max(0, bulwark) : 0);
    notes.push({ from: 'Guardian Mastery', text: "On Reflex saves to avoid a damaging effect, you can add your armor's item bonus to AC instead of your Dexterity. A success is then a critical success.", on: ['reflex'], ...(n > 0 && { bonus: { type: 'untyped', value: n } }) }); }
  sheet.better = better;
  addSometimes(sheet, notes, mods);
  return sheet;
}

const SAVE_ATTR: Record<string, Attribute> = { Fortitude: 'con', Reflex: 'dex', Will: 'wis' };

/** Puts each "only sometimes" bonus with the numbers it touches, with what it adds next to the bonuses that count already. */
function addSometimes(s: Sheet, notes: RollNote[], mods: Mod[]) {
  const put = (key: string, tags: string[], skill = false) => {
    const about = notes.filter((n) => n.on.includes(key) || (skill && n.on.includes('Lore') && /\bLore$/.test(key)));
    // One sentence can hold a bonus to roll with and one to a DC: show it once, with the bonus.
    const mine = about.filter((n, i) => !about.some((o, j) => o.from === n.from && o.text === n.text && (o.bonus && !n.bonus ? true : Boolean(o.bonus) === Boolean(n.bonus) && o.bonus?.value === n.bonus?.value && j < i)));
    if (!mine.length) return;
    const now = modsFor(mods, tags);
    s.sometimes[key] = mine.map(({ from, text, bonus }) => {
      if (!bonus) return { from, text };
      const fx = modsFor([...mods, { label: from, type: bonus.type, value: bonus.value, when: () => true }], tags), add = fx.total - now.total;
      return add ? { from, text, add } : { from, text, covered: true };
    });
  };
  put('ac', ['dc', 'ac', 'dex']);
  put('perception', ['check', 'perception', 'wis']);
  put('initiative', ['check', 'perception', 'initiative', 'wis']);
  for (const sv of s.saves) put(sv.name.toLowerCase(), ['check', 'save', sv.name.toLowerCase(), SAVE_ATTR[sv.name]]);
  for (const sk of s.skills) put(sk.name, ['check', 'skill', `skill:${sk.name}`, (SKILL_ATTRIBUTE as Record<string, Attribute>)[sk.name] ?? 'int'], true);
}

/** Adds turned-on effects (and always-on ones like vivacious speed) to every number except Strikes, which do it themselves. */
function applyEffects(s: Sheet, mods: Mod[], keyAttr: Attribute, castAttr: Attribute) {
  s.initiative = s.perception; s.initiativeParts = [...s.perceptionParts];
  if (!mods.length) return;
  const add = (tags: string[], fxKey: string | null, apply: (total: number, parts: Part[]) => void) => {
    const m = modsFor(mods, tags);
    if (!m.parts.length) return 0;
    apply(m.total, m.parts);
    if (fxKey) s.fx[fxKey] = m.total;
    return m.total;
  };
  add(['dc', 'ac', 'dex'], 'ac', (t, p) => { s.ac += t; s.acParts.push(...p); });
  add(['speed'], 'speed', (t, p) => { s.speed = Math.max(5, s.speed + t); s.speedParts.push(...p); });
  add(['hp'], 'hp', (t, p) => { s.hp = Math.max(1, s.hp + t); s.hpParts.push(...p); });
  add(['check', 'perception', 'initiative', 'wis'], 'initiative', (t, p) => { s.initiative += t; s.initiativeParts.push(...p); });
  add(['check', 'perception', 'wis'], 'perception', (t, p) => { s.perception += t; s.perceptionParts.push(...p); });
  for (const sv of s.saves) sv.fx = add(['check', 'save', sv.name.toLowerCase(), SAVE_ATTR[sv.name]], null, (t, p) => { sv.total += t; sv.parts.push(...p); }) || undefined;
  for (const sk of s.skills) {
    const attr = (SKILL_ATTRIBUTE as Record<string, Attribute>)[sk.name] ?? 'int';
    sk.fx = add(['check', 'skill', `skill:${sk.name}`, attr], null, (t, p) => { sk.total += t; sk.parts.push(...p); }) || undefined;
  }
  add(['dc', 'class', keyAttr], 'classDC', (t) => { s.classDC += t; });
  if (s.spell) {
    const sp = s.spell;
    add(['check', 'attack', 'spell', castAttr], 'spellAttack', (t, p) => { sp.attack += t; sp.parts = [...sp.parts, ...p]; });
    add(['dc', 'spell', castAttr], 'spellDC', (t) => { sp.dc += t; });
  }
  for (const sp of s.casting) {
    add(['check', 'attack', 'spell', sp.attr], null, (t, p) => { sp.attack += t; sp.parts = [...sp.parts, ...p]; });
    add(['dc', 'spell', sp.attr], null, (t) => { sp.dc += t; });
  }
}
