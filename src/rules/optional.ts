// Optional rules a GM can switch on for a campaign: the variant rules of Pathfinder GM Core and Starfinder GM Core.
// The text is this app's own short wording; `url` is the full rule on Archives of Nethys.
// What each one changes on a character is in engine/optional.ts and engine/character.ts.
import type { SystemId } from './sources';

export type RuleId = 'free-archetype' | 'auto-bonus' | 'no-level' | 'level-0' | 'apprentice' | 'ancestry-paragon' | 'skill-paragon' | 'galactic-hero-points' | 'expanded-space';

export interface OptionalRule {
  id: RuleId; name: string;
  /** What it does, in plain words. */
  text: string;
  /** What the app does with it. */
  app: string;
  /** Only works together with this rule. */
  needs?: RuleId;
  /** Rules page in each game that has it. */
  url: Partial<Record<SystemId, string>>;
}

const PF = (id: number) => `https://2e.aonprd.com/Rules.aspx?ID=${id}`;
const SF = (page: string) => `https://2e.aonsrd.com/rules/${page}`;

export const OPTIONAL_RULES: OptionalRule[] = [
  { id: 'free-archetype', name: 'Free archetype', text: 'Everyone gets an extra class feat at level 2 and every even level after, only for archetype feats.',
    app: 'Adds the extra feat slots. Resiliency feats count at most half your level in archetype feats.',
    url: { pf2e: PF(2751), sf2e: SF('828-free-archetype') } },
  { id: 'auto-bonus', name: 'Automatic bonus progression', text: 'Characters get better at hitting, damage, AC, saves, Perception and skills as they level up, instead of needing +1 items for it.',
    app: 'Adds the bonuses at the right levels, and leaves out bonuses that weapons, bombs and better armor would give.',
    url: { pf2e: PF(2741), sf2e: SF('817-automatic-bonus-progression') } },
  { id: 'no-level', name: 'Proficiency without level', text: 'Nobody adds their level to rolls and DCs, so weak enemies stay dangerous and strong ones can be beaten. Untrained is -2.',
    app: 'Changes every number on the sheet, creature XP in the encounter builder, and the creature numbers shown there.',
    url: { pf2e: PF(2762), sf2e: SF('839-proficiency-without-level') } },
  { id: 'level-0', name: 'Level 0 characters', text: 'Start before the heroes had a class: only an ancestry, a background and a few skills.',
    app: 'New characters start at level 0, and older ones can go back to it. Raise the level to 1 to choose a class.',
    url: { pf2e: PF(2754), sf2e: SF('831-level-0-characters') } },
  { id: 'apprentice', name: 'Apprentices', text: 'Level 0 characters have started training for a class. They get its skills and a first taste of what it can do.', needs: 'level-0',
    app: 'Level 0 characters pick a class and get its apprentice benefits, such as two cantrips, or light armor and a martial weapon.',
    url: { pf2e: PF(2759), sf2e: SF('836-apprentice-option') } },
  { id: 'ancestry-paragon', name: 'Ancestry paragon', text: 'Two ancestry feats at level 1 and another at every odd level, 11 in total.',
    app: 'Adds the extra ancestry feat slots.', url: { sf2e: SF('843-ancestry-paragon') } },
  { id: 'skill-paragon', name: 'Skill paragon', text: 'Each character picks one skill to shine in: extra skill increases at levels 3, 7 and 15, and its common skill feats for free.',
    app: 'Adds the skill choice to the Skills step, then the increases and feats.', url: { sf2e: SF('859-skill-paragon') } },
  { id: 'galactic-hero-points', name: 'Galactic hero points', text: 'When you reroll with a Hero Point, a die result below 10 counts as 10.',
    app: 'Shown as a reminder: change the die yourself when you reroll.', url: { sf2e: SF('857-galactic-hero-points') } },
  { id: 'expanded-space', name: 'Expanded space rules', text: 'More realistic zero gravity and vacuum: recoil, momentum, and energy that behaves differently.',
    app: 'Shown as a reminder: the GM runs these at the table.', url: { sf2e: SF('846-expanded-space-rules') } },
];

/** The optional rules a game has. */
export const optionalRulesFor = (system: SystemId) => OPTIONAL_RULES.filter((r) => r.url[system]);

/** The rules in a saved list that this game knows, in the order they're shown. */
export const rulesOn = (system: SystemId, ids: string[] | undefined) => optionalRulesFor(system).filter((r) => ids?.includes(r.id));

/** Switch one rule on or off in a list, along with the rules that only work together with it. */
export function toggleRule(ids: string[], id: string): string[] {
  if (ids.includes(id)) return ids.filter((x) => x !== id && OPTIONAL_RULES.find((r) => r.id === x)?.needs !== id);
  const needs = OPTIONAL_RULES.find((r) => r.id === id)?.needs;
  return [...ids, ...(needs && !ids.includes(needs) ? [needs] : []), id];
}
