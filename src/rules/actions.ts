// How the actions on the sheet's Actions tab are grouped. The rules text comes from pf2e-actions.ts (Archives of Nethys);
// which skill an action uses and whether it needs training follow the Player Core skill chapter.
import type { Skill } from './types';
import { actions as PF_ACTIONS, type ActionDef } from './pf2e-actions';
import { actions as SF_ACTIONS, skillActions as SF_SKILL_ACTIONS } from './sf2e-actions';

export const BASIC = ['Aid', 'Crawl', 'Delay', 'Drop Prone', 'Escape', 'Interact', 'Leap', 'Ready', 'Release', 'Seek', 'Sense Motive', 'Stand', 'Step', 'Stride', 'Strike', 'Take Cover'];
export const SPECIALTY = ['Arrest a Fall', 'Avert Gaze', 'Burrow', 'Fly', 'Grab an Edge', 'Mount', 'Point Out', 'Raise a Shield', 'Cast a Spell', 'Sustain', 'Dismiss'];
export const EXPLORATION = ['Avoid Notice', 'Defend', 'Detect Magic', 'Follow the Expert', 'Hustle', 'Investigate', 'Repeat a Spell', 'Scout', 'Search', 'Sustain an Effect', 'Refocus'];
export const DOWNTIME = ['Long-Term Rest', 'Retraining'];

/** Skill actions: the skills that can be used, and whether you must be trained. */
export interface SkillAction { name: string; skills: (Skill | 'Lore')[]; trained: boolean }
const sa = (name: string, skills: (Skill | 'Lore')[], trained = false): SkillAction => ({ name, skills, trained });
const KNOWLEDGE: Skill[] = ['Arcana', 'Crafting', 'Nature', 'Occultism', 'Religion', 'Society'];
const MAGIC: Skill[] = ['Arcana', 'Nature', 'Occultism', 'Religion'];
export const SKILL_ACTIONS: SkillAction[] = [
  // Any skill
  sa('Recall Knowledge', [...KNOWLEDGE, 'Lore']),
  sa('Subsist', ['Society', 'Survival']),
  sa('Decipher Writing', ['Arcana', 'Occultism', 'Religion', 'Society'], true),
  sa('Earn Income', ['Crafting', 'Performance', 'Lore'], true),
  sa('Identify Magic', MAGIC, true),
  sa('Learn a Spell', MAGIC, true),
  // Acrobatics
  sa('Balance', ['Acrobatics']), sa('Tumble Through', ['Acrobatics']),
  sa('Maneuver in Flight', ['Acrobatics'], true), sa('Squeeze', ['Acrobatics'], true),
  // Arcana
  sa('Borrow an Arcane Spell', ['Arcana'], true),
  // Athletics
  sa('Climb', ['Athletics']), sa('Force Open', ['Athletics']), sa('Grapple', ['Athletics']), sa('High Jump', ['Athletics']),
  sa('Long Jump', ['Athletics']), sa('Reposition', ['Athletics']), sa('Shove', ['Athletics']), sa('Swim', ['Athletics']), sa('Trip', ['Athletics']),
  sa('Disarm', ['Athletics'], true),
  // Crafting
  sa('Repair', ['Crafting']), sa('Craft', ['Crafting'], true), sa('Identify Alchemy', ['Crafting'], true),
  // Deception
  sa('Create a Diversion', ['Deception']), sa('Impersonate', ['Deception']), sa('Lie', ['Deception']), sa('Feint', ['Deception'], true),
  // Diplomacy
  sa('Gather Information', ['Diplomacy']), sa('Make an Impression', ['Diplomacy']), sa('Request', ['Diplomacy']),
  // Intimidation
  sa('Coerce', ['Intimidation']), sa('Demoralize', ['Intimidation']),
  // Medicine
  sa('Administer First Aid', ['Medicine']), sa('Treat Disease', ['Medicine'], true), sa('Treat Poison', ['Medicine'], true), sa('Treat Wounds', ['Medicine'], true),
  // Nature
  sa('Command an Animal', ['Nature']),
  // Performance
  sa('Perform', ['Performance']),
  // Society
  sa('Create Forgery', ['Society'], true),
  // Stealth
  sa('Conceal an Object', ['Stealth']), sa('Hide', ['Stealth']), sa('Sneak', ['Stealth']),
  // Survival
  sa('Sense Direction', ['Survival']), sa('Cover Tracks', ['Survival'], true), sa('Track', ['Survival'], true),
  // Thievery
  sa('Palm an Object', ['Thievery']), sa('Steal', ['Thievery']), sa('Disable a Device', ['Thievery'], true), sa('Pick a Lock', ['Thievery'], true),
];

/** Class actions and the level they arrive at. Champion reactions are matched to the cause instead. */
export const CLASS_ACTIONS: Record<string, { name: string; level: number; subclass?: string }[]> = {
  alchemist: [{ name: 'Quick Alchemy', level: 1 }],
  barbarian: [{ name: 'Rage', level: 1 }, { name: 'Quick-Tempered', level: 1 }],
  fighter: [{ name: 'Reactive Strike', level: 1 }],
  investigator: [{ name: 'Devise a Stratagem', level: 1 }, { name: 'Pursue a Lead', level: 1 }, { name: 'Clue In', level: 1 },
    { name: 'Quick Tincture', level: 1, subclass: 'methodology-alchemical-sciences' }, { name: 'Expeditious Inspection', level: 1, subclass: 'methodology-empiricism' }],
  monk: [{ name: 'Flurry of Blows', level: 1 }],
  ranger: [{ name: 'Hunt Prey', level: 1 }],
  rogue: [{ name: 'Debilitating Strike', level: 9 }, { name: 'Master Strike', level: 19 }],
  swashbuckler: [{ name: 'Confident Finisher', level: 1 }, { name: 'Opportune Riposte', level: 3 }],
  wizard: [{ name: 'Drain Bonded Item', level: 1 }],
  // Starfinder Player Core
  envoy: [{ name: "Get 'Em", level: 1 }, { name: 'Into Position!', level: 1, subclass: 'leadership-style-from-the-front' },
    { name: 'Coordinate Ambush', level: 1, subclass: 'leadership-style-from-the-shadows' }, { name: 'Ready Arms!', level: 1, subclass: 'leadership-style-guns-blazing' },
    { name: 'Dance Partner!', level: 1, subclass: 'leadership-style-in-the-spotlight' }, { name: 'Digital Assessment!', level: 1, subclass: 'leadership-style-infosphere-director' },
    { name: 'Keep on Keeping On!', level: 1, subclass: 'leadership-style-through-desperate-times' }, { name: 'Improvised Mastery', level: 5 }, { name: 'Silver Tongue', level: 19 }],
  mystic: [{ name: 'Transfer Vitality', level: 1 }],
  operative: [{ name: 'Aim', level: 1 }, { name: 'Sabotage', level: 1, subclass: 'specialization-infiltrator' }],
  solarian: [{ name: 'Attune', level: 1 }, { name: 'Nimbus Surge', level: 1 }, { name: 'Re-Forge Solar Weapon', level: 1 }],
  witchwarper: [{ name: 'Warp Reality', level: 1 }, { name: 'Quantum Pulse', level: 1 }],
};
/** Each champion cause's reaction, by cause option id. */
export const CHAMPION_REACTIONS: Record<string, string> = {
  'cause-grandeur': 'Flash of Grandeur', 'cause-justice': 'Retributive Strike', 'cause-liberation': 'Liberating Step', 'cause-redemption': 'Glimpse of Redemption',
  'cause-desecration': 'Selfish Shield', 'cause-iniquity': 'Destructive Vengeance', 'cause-obedience': 'Iron Command',
};

/** Starfinder's lists. Its skill actions (which skill, trained or not) are read from the Starfinder skill pages. */
const SF_SPECIALTY = [...SPECIALTY, 'Area Fire', 'Auto-Fire', 'Switch Hands', 'Draw'];
const SF_EXPLORATION = EXPLORATION;

/** The actions of one game, ready for the Actions tab. */
export function actionLists(sf: boolean) {
  const all = sf ? SF_ACTIONS : PF_ACTIONS;
  const byName = new Map<string, ActionDef>();
  for (const a of all) if (!byName.has(a.name) || (!byName.get(a.name)!.text && a.text)) byName.set(a.name, a);
  return {
    byName,
    basic: BASIC,
    specialty: sf ? SF_SPECIALTY : SPECIALTY,
    exploration: sf ? SF_EXPLORATION : EXPLORATION,
    downtime: DOWNTIME,
    skill: sf ? (SF_SKILL_ACTIONS as SkillAction[]) : SKILL_ACTIONS,
  };
}
