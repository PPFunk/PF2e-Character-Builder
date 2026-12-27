// Conditions a GM can put on creatures in a running encounter, and how they change a creature's numbers.
// Short summaries in our own words; the full rules are in Player Core (and Starfinder Player Core for the sf2e ones).
import type { SystemId } from '../rules/sources';

export interface ConditionDef { id: string; name: string; text: string; valued?: boolean; system?: SystemId }

export const CONDITIONS: ConditionDef[] = [
  { id: 'blinded', name: 'Blinded', text: "Can't see. Everything is hidden to it, -4 status penalty to Perception, immune to visual effects." },
  { id: 'clumsy', name: 'Clumsy', valued: true, text: 'Status penalty to Dexterity-based rolls and DCs: AC, Reflex, ranged attacks, Acrobatics, Stealth, Thievery.' },
  { id: 'concealed', name: 'Concealed', text: 'Attackers must succeed at a DC 5 flat check or miss.' },
  { id: 'confused', name: 'Confused', text: 'Off-guard, attacks random creatures, can\'t Delay, Ready or use reactions. Taking damage gives a DC 11 flat check to end it.' },
  { id: 'controlled', name: 'Controlled', text: 'Another creature decides its actions.' },
  { id: 'dazzled', name: 'Dazzled', text: 'Everything is concealed to it (DC 5 flat check to target).' },
  { id: 'deafened', name: 'Deafened', text: "Can't hear. -2 status penalty to Perception checks and initiative that use hearing." },
  { id: 'doomed', name: 'Doomed', valued: true, text: 'Dies at a lower dying value (4 minus doomed).' },
  { id: 'drained', name: 'Drained', valued: true, text: 'Status penalty to Constitution-based rolls (Fortitude); loses HP equal to its level times the value.' },
  { id: 'dying', name: 'Dying', valued: true, text: 'Unconscious and near death. Dies at dying 4.' },
  { id: 'enfeebled', name: 'Enfeebled', valued: true, text: 'Status penalty to Strength-based rolls and DCs: melee attacks, Strength damage, Athletics.' },
  { id: 'fascinated', name: 'Fascinated', text: '-2 status penalty to Perception and skill checks; can\'t use concentrate actions unrelated to what fascinates it.' },
  { id: 'fatigued', name: 'Fatigued', text: '-1 status penalty to AC and saving throws.' },
  { id: 'fleeing', name: 'Fleeing', text: 'Must spend its actions trying to get away from the source.' },
  { id: 'frightened', name: 'Frightened', valued: true, text: 'Status penalty to all checks and DCs. Goes down by 1 at the end of each of its turns.' },
  { id: 'grabbed', name: 'Grabbed', text: 'Off-guard and immobilized. Manipulate actions need a DC 5 flat check.' },
  { id: 'hidden', name: 'Hidden', text: 'Its position is known but it can\'t be seen. Attackers need a DC 11 flat check.' },
  { id: 'immobilized', name: 'Immobilized', text: "Can't use any action with the move trait." },
  { id: 'invisible', name: 'Invisible', text: "Can't be seen; undetected to everyone unless they Seek." },
  { id: 'off-guard', name: 'Off-guard', text: '-2 circumstance penalty to AC.' },
  { id: 'paralyzed', name: 'Paralyzed', text: 'Off-guard, can\'t act except Recall Knowledge and mental actions.' },
  { id: 'persistent', name: 'Persistent damage', text: 'Takes the damage at the end of each of its turns, then a DC 15 flat check to end it.' },
  { id: 'petrified', name: 'Petrified', text: 'Turned to stone. Can\'t act or sense anything.' },
  { id: 'prone', name: 'Prone', text: 'Off-guard (-2 AC) and -2 circumstance penalty to attack rolls. Stand to end it.' },
  { id: 'quickened', name: 'Quickened', text: 'Gets 1 extra action each turn (for the uses its source allows).' },
  { id: 'restrained', name: 'Restrained', text: 'Off-guard and immobilized; can only try to Escape or Force Open.' },
  { id: 'sickened', name: 'Sickened', valued: true, text: "Status penalty to all checks and DCs. Can't drink or eat; can spend an action retching to reduce it." },
  { id: 'slowed', name: 'Slowed', valued: true, text: 'Loses this many actions at the start of each turn.' },
  { id: 'stunned', name: 'Stunned', valued: true, text: 'Loses this many actions in total (or for the listed time). Can\'t act while stunned.' },
  { id: 'stupefied', name: 'Stupefied', valued: true, text: 'Status penalty to Intelligence, Wisdom and Charisma rolls and DCs: Will, Perception, spell attacks and DCs.' },
  { id: 'unconscious', name: 'Unconscious', text: 'Asleep or knocked out: off-guard, -4 status penalty to AC, Perception and Reflex, blinded.' },
  { id: 'undetected', name: 'Undetected', text: 'Its location is unknown. Attackers must guess a square and pass a DC 11 flat check.' },
  { id: 'wounded', name: 'Wounded', valued: true, text: 'Its dying value goes up by this much whenever it gains dying.' },
  // Starfinder only.
  { id: 'glitching', name: 'Glitching', valued: true, system: 'sf2e', text: 'Tech creature or gear seizes up. At the start of each turn, a flat check (DC 5 + value) decides what happens.' },
  { id: 'suppressed', name: 'Suppressed', system: 'sf2e', text: '-1 circumstance penalty to attack rolls and -10-foot status penalty to its Speeds.' },
  { id: 'untethered', name: 'Untethered', system: 'sf2e', text: 'Floating in zero gravity without a way to move. Drifts 5 feet at the end of its turn.' },
];

export const conditionsFor = (system: SystemId) => CONDITIONS.filter((c) => !c.system || c.system === system);
export const conditionDef = (id: string) => CONDITIONS.find((c) => c.id === id);

export type Stat = 'ac' | 'fort' | 'ref' | 'will' | 'perception'
  | 'attack' | 'melee' | 'ranged' | 'spell'
  | 'skill-str' | 'skill-dex' | 'skill-mental'
  | 'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha';

/** How the conditions change one of a creature's numbers. Status penalties don't stack (biggest counts), nor do circumstance ones. */
export function conditionPenalty(stat: Stat, on: Record<string, number>): number {
  const v = (id: string) => on[id] ?? 0;
  const status: number[] = [v('frightened'), v('sickened')];
  const circ: number[] = [];
  const offGuard = ['off-guard', 'prone', 'grabbed', 'restrained', 'paralyzed', 'confused', 'unconscious'].some((id) => v(id) > 0);
  if (stat === 'ac') {
    status.push(v('clumsy'), v('fatigued') ? 1 : 0, v('unconscious') ? 4 : 0);
    if (offGuard) circ.push(2);
  }
  if (stat === 'ref') status.push(v('clumsy'), v('fatigued') ? 1 : 0, v('unconscious') ? 4 : 0);
  if (stat === 'fort') status.push(v('drained'), v('fatigued') ? 1 : 0);
  if (stat === 'will') status.push(v('stupefied'), v('fatigued') ? 1 : 0);
  if (stat === 'perception') status.push(v('stupefied'), v('unconscious') ? 4 : 0, v('blinded') ? 4 : 0, v('fascinated') ? 2 : 0);
  if (['melee', 'str', 'skill-str'].includes(stat)) status.push(v('enfeebled'));
  if (['ranged', 'dex', 'skill-dex'].includes(stat)) status.push(v('clumsy'));
  if (stat === 'con') status.push(v('drained'));
  if (['spell', 'int', 'wis', 'cha', 'skill-mental'].includes(stat)) status.push(v('stupefied'));
  if (stat.startsWith('skill-')) status.push(v('fascinated') ? 2 : 0);
  if (['attack', 'melee', 'ranged', 'spell'].includes(stat)) {
    if (v('prone')) circ.push(2);
    if (v('suppressed')) circ.push(1);
  }
  return -(Math.max(0, ...status) + Math.max(0, ...circ));
}

/** Damage taken and temporary HP for one creature. Temp HP is used up first; healing can't go above maximum HP. */
export interface CreatureState {
  damage: number; temp: number; conditions: Record<string, number>;
  /** Spells, slots and Focus Points used, by pool (engine/creaturespells.ts). */
  spent?: Record<string, number>;
}
export const freshState = (): CreatureState => ({ damage: 0, temp: 0, conditions: {} });

export function applyDamage(s: CreatureState, amount: number): CreatureState {
  const fromTemp = Math.min(s.temp, amount);
  return { ...s, temp: s.temp - fromTemp, damage: s.damage + amount - fromTemp };
}
export const applyHeal = (s: CreatureState, amount: number): CreatureState => ({ ...s, damage: Math.max(0, s.damage - amount) });
/** Temporary HP don't stack: keep the higher amount. */
export const applyTemp = (s: CreatureState, amount: number): CreatureState => ({ ...s, temp: Math.max(s.temp, amount) });

/** Drained lowers maximum HP by level × value (at least 1 per point). */
export const maxHpWith = (hp: number, level: number, on: Record<string, number>) => Math.max(1, hp - Math.max(1, level) * (on.drained ?? 0));
