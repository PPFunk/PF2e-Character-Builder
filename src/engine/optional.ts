// What the optional campaign rules (rules/optional.ts) do to a character's numbers.
import type { RuleId } from '../rules/optional';
import { findItem } from '../rules/equipment';
import type { ClassDef, ItemDef } from '../rules/types';
import type { Choices } from './character';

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
  const plain = findItem(worn.name.replace(/^(Tactical|Advanced|Superior|Elite|Ultimate|Paragon) /, ''));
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

/** The choices as they count right now: at level 0 the class (kept for later) does nothing yet. */
export function inPlay(c: Choices): Choices {
  return c.level > 0 ? c : { ...c, classId: LEVEL_0_CLASS, keyAttribute: null, classSkillChoice: null, subclass: {}, subclassSkill: null };
}
