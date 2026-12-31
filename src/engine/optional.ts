// What the optional campaign rules (rules/optional.ts) do to a character's numbers.
import type { RuleId } from '../rules/optional';
import { findItem } from '../rules/equipment';
import { classes } from '../rules/pf2e';
import { subclassGroups, type SubclassGroup, type SubclassOption } from '../rules/subclasses';
import type { Attribute, ClassDef, ItemDef } from '../rules/types';
import type { Choices } from './character';
import { isWeaponType } from './weaponpicks';

/** Is this optional rule on for the character? (Copied from its campaign, see campaignStore.ts.) */
export const hasRule = (c: Pick<Choices, 'rules'>, id: RuleId) => Boolean(c.rules?.includes(id));

/** The level that proficiency adds, or null with proficiency without level. */
export const profLevel = (c: Choices): number | null => (hasRule(c, 'no-level') ? null : c.level);

// ---------- Automatic bonus progression ----------

const steps = (level: number, at: number[]) => at.filter((L) => level >= L).length;
export const attackPotency = (level: number) => steps(level, [2, 10, 16]);
export const defensePotency = (level: number) => steps(level, [5, 11, 18]);
export const perceptionPotency = (level: number) => steps(level, [7, 13, 19]);
export const savePotency = (level: number) => steps(level, [8, 14, 20]);
/** Damage dice of every weapon and unarmed Strike. */
export const strikeDice = (level: number) => 1 + steps(level, [4, 12, 19]);
/** Starfinder: extra upgrade slots in armor and weapons. */
export const extraUpgradeSlots = (level: number) => steps(level, [4, 12, 19]);
/** Level of the attribute apex (one attribute goes up by 1, or to +4). */
export const APEX_LEVEL = 17;

/** Skill bonuses to hand out at a level, best first: [2, 1] = one skill at +2 and one at +1. */
export function skillPotency(level: number): number[] {
  if (level >= 20) return [3, 3, 2, 2, 1, 1];
  if (level >= 17) return [3, 2, 2, 1, 1];
  if (level >= 15) return [2, 2, 2, 1];
  if (level >= 13) return [2, 2, 1];
  if (level >= 9) return [2, 1];
  if (level >= 6) return [1, 1];
  return level >= 3 ? [1] : [];
}

/** The automatic bonuses this character has right now (all 0 without the rule). */
export function autoBonuses(c: Choices) {
  const on = hasRule(c, 'auto-bonus');
  const L = on ? c.level : 0;
  const skills: Record<string, number> = {};
  skillPotency(L).forEach((n, i) => { const s = c.potencySkills?.[i]; if (s) skills[s] ??= n; });
  return { on, attack: attackPotency(L), dice: strikeDice(L), ac: defensePotency(L), perception: perceptionPotency(L), saves: savePotency(L), skills };
}

/** AC bonus of a suit of armor. With automatic bonuses, better grades give no more than the ordinary suit. */
export function armorAc(c: Choices, worn: ItemDef | undefined): number {
  if (!worn) return 0;
  if (!hasRule(c, 'auto-bonus')) return worn.ac ?? 0;
  const plain = findItem(worn.base ?? worn.name.replace(/^(Tactical|Advanced|Superior|Elite|Ultimate|Paragon) /, ''));
  return Math.min(worn.ac ?? 0, plain?.kind === 'armor' ? plain.ac ?? 0 : worn.ac ?? 0);
}

// ---------- Level 0 characters ----------

export const LEVEL_0_CLASS = 'level-0';
/** Stands in for a class at level 0: trained in Perception, saves, unarmed attacks, unarmored defense and one simple weapon. */
export const levelZeroClass: ClassDef = {
  id: LEVEL_0_CLASS, name: 'No class yet', hp: 0, keyAttribute: [], perception: 1, fortitude: 1, reflex: 1, will: 1, trainedSkills: [], extraSkills: 2,
  weaponRank: 1, weapons: 'Trained: unarmed attacks and one simple weapon of your choice.', armor: 'Untrained in armor. Trained: unarmored.', unarmoredRank: 1,
  intro: '', combat: '', social: '', exploring: '',
};

/**
 * The choices as they count right now: at level 0 the class (kept for later) does nothing yet.
 * With the apprentice rule it is remembered as the class the character trains for.
 */
export function inPlay(c: Choices): Choices {
  if (c.level > 0) return c;
  const apprentice = c.classId === LEVEL_0_CLASS ? c.apprentice : hasRule(c, 'apprentice') && c.classId ? { classId: c.classId, key: c.keyAttribute } : undefined;
  return { ...c, classId: LEVEL_0_CLASS, keyAttribute: null, apprentice, ...(apprentice ? {} : { classSkillChoice: null, subclass: {}, subclassSkill: null }) };
}

// ---------- Apprentices (level 0 characters training for a class) ----------

/** The class a level 0 character is training for, if any. */
export const apprenticeOf = (c: Choices): ClassDef | undefined => (c.classId === LEVEL_0_CLASS && c.apprentice ? classes.find((k) => k.id === c.apprentice!.classId) : undefined);

/** GM Core gives alchemists, monks and solarians their own benefit; everyone else is a spellcaster or "another martial class". */
export type ApprenticeKind = 'alchemist' | 'monk' | 'solarian' | 'caster' | 'martial';
const kindOf = (cls: ClassDef): ApprenticeKind =>
  cls.id === 'alchemist' || cls.id === 'monk' || cls.id === 'solarian' ? cls.id : cls.spellcasting && !cls.spellcasting.focusOnly ? 'caster' : 'martial';
export const apprenticeKind = (c: Choices): ApprenticeKind | undefined => { const cls = apprenticeOf(c); return cls && kindOf(cls); };

export type SolarManifestation = 'flare' | 'nimbus' | 'weapon';
export const SOLAR_MANIFESTATIONS: { id: SolarManifestation; name: string; text: string }[] = [
  { id: 'flare', name: 'Solar flare', text: 'A mote of solar power you shoot at short range. You are not attuned yet, so its two versions (graviton and photon) are listed without their critical effects: agree with your GM which one you have.' },
  { id: 'nimbus', name: 'Solar nimbus', text: 'A layer of stellar energy around your body. You gain the Nimbus Surge reaction, without the extra effects of being attuned.' },
  { id: 'weapon', name: 'Solar weapon', text: 'A melee weapon forged from the essence of stars, with one trait of your choice, without the extra effects of being attuned.' },
];

/** What an apprentice of this character's class can do, in the app's own words. */
export function apprenticeBenefit(c: Choices): { name: string; text: string } | undefined {
  switch (apprenticeKind(c)) {
    case 'alchemist': return { name: 'Advanced alchemy', text: 'During your daily preparations you make two alchemical items for free. They come from a small formula book with two common 1st-level formulas.' };
    case 'monk': return { name: 'Powerful Fist', text: "Your fist deals 1d6 damage instead of 1d4, and you don't take the -2 penalty for making lethal attacks with unarmed attacks." };
    case 'solarian': { const m = SOLAR_MANIFESTATIONS.find((x) => x.id === c.apprenticeSolar); return m ?? { name: 'Solar manifestation', text: 'You can create a solar flare, a solar nimbus or a solar weapon, but not all three.' }; }
    case 'caster': return { name: 'First cantrips', text: "You are trained in your class's spells and know two of its cantrips. You can't swap them each day, even if your class prepares its spells." };
    case 'martial': return { name: 'Martial training', text: 'You are trained in light armor, all simple weapons and one martial weapon.' };
  }
}

/** The attribute an apprentice spellcaster casts with. */
export const apprenticeKey = (c: Choices, cls: ClassDef): Attribute => (c.apprentice?.key && cls.keyAttribute.includes(c.apprentice.key) ? c.apprentice.key : cls.keyAttribute[0]);

/** Subclass groups to choose from now. Apprentices only choose the ones that set a skill or a spell list. */
export function trainingGroups(c: Choices): SubclassGroup[] {
  const cls = apprenticeOf(c);
  return cls ? subclassGroups(cls.id).filter((g) => g.options.some((o) => o.skills || o.skillChoice || o.tradition)) : subclassGroups(c.classId);
}
/** The options picked in those groups. For apprentices they count for skills and spell list only. */
export const trainingOptions = (c: Choices): SubclassOption[] =>
  trainingGroups(c).map((g) => g.options.find((o) => o.id === c.subclass?.[g.id])).filter((o): o is SubclassOption => Boolean(o));

/** Is a level 0 character trained with this weapon? */
export function levelZeroTrained(c: Choices, w: { name?: string; base?: string; category?: string; traits?: string[] }): boolean {
  const kind = apprenticeKind(c);
  if (w.category === 'Unarmed' || (kind === 'solarian' && w.traits?.includes('Solarian'))) return true;
  if (w.category === 'Simple') return kind === 'martial' || isWeaponType(w, c.simpleWeapon);
  return kind === 'martial' && w.category === 'Martial' && isWeaponType(w, c.apprenticeWeapon);
}
