// The DC an action rolls against, so nobody has to look it up: "a standard DC for your level" as a number, the DC table for
// a creature's or item's level, Treat Wounds' DCs by rank, or whose DC it is ("Will DC").
import type { ActionDef } from '../rules/pf2e-actions';
import { isSf } from '../rules/sources';
import { skillRanksAt, type Choices } from './character';
import { dcFor, MAX_DC_LEVEL, MAX_SPELL_RANK } from './gm';
import { hasRule } from './optional';
import type { Skill } from '../rules/types';

export type CheckDc =
  /** One number. `why` says where it comes from. */
  | { kind: 'set'; dc: number; why: string }
  /** Depends on the level (or spell rank) of something. `start` is the first guess: the character's own level. */
  | { kind: 'pick'; of: 'level' | 'rank'; what: string; difficulty: string; rarity: boolean; start: number; note?: string }
  /** Harder DCs open up with the skill's rank, and do more. */
  | { kind: 'ranks'; rows: { rank: string; dc: number }[]; skill: string }
  /** The target's own DC: only the GM (or its stat block) knows the number. */
  | { kind: 'versus'; text: string };

/** "A standard DC for your level", made easier or harder. */
const OWN_LEVEL: Record<string, string> = {
  Overdrive: '', 'Improvise Admixture': '', 'Play to the Crowd': '', 'Helpful Tinkering': 'Hard', Reconfigure: 'Hard',
  "Orator's Fillibuster": 'Hard', 'Trick Shot': 'Easy', 'Dread Marshal Stance': 'Easy', 'Inspiring Marshal Stance': 'Easy', 'Rally Support': 'Easy',
};
/** The DC for the level of something else. */
const OTHER_LEVEL: Record<string, { what: string; difficulty?: string; rarity?: boolean; of?: 'rank'; note?: string }> = {
  'Exploit Vulnerability': { what: 'creature' },
  'Recall Knowledge': { what: 'creature', rarity: true, note: 'For other topics the GM sets the DC.' },
  'Predictable!': { what: 'creature', difficulty: 'Hard', note: "Use its Deception DC instead if that's higher." },
  'Consult the Spirits': { what: 'creature', difficulty: 'Very hard', note: 'The highest-level creature you might meet in the area.' },
  Accompany: { what: 'ally', difficulty: 'Very hard' }, 'Invincible Army': { what: 'ally', difficulty: 'Hard', note: 'For two damage types the DC is 3 higher.' },
  'Trick Magic Item': { what: 'item', rarity: true }, 'Identify Magic': { what: 'item', rarity: true, note: 'For a spell, use twice its rank minus 1 as the level.' },
  'Identify Alchemy': { what: 'item', rarity: true }, Craft: { what: 'item', rarity: true }, Repair: { what: 'item', rarity: true },
  'Earn Income': { what: 'task' }, 'Battlefront Sabotage': { what: 'target', note: "This is for a siege weapon or vehicle. Against a creature's weapon, it's their Reflex DC." },
  'Learn a Spell': { what: 'spell', of: 'rank', rarity: true }, 'Borrow an Arcane Spell': { what: 'spell', of: 'rank', difficulty: 'Easy', rarity: true },
};
/** Numbers printed in the rules, usual unless the GM says otherwise. */
const PRINTED: Record<string, number> = { Aid: 15, 'Arrest a Fall': 15, 'Long Jump': 15, 'High Jump': 30, 'Create Forgery': 20, Resuscitate: 40, 'Desperate Resuscitation': 40 };
const RANKS = ['Trained', 'Expert', 'Master', 'Legendary'];
const BY_RANK: Record<string, { skill: Skill; from: number }> = {
  'Treat Wounds': { skill: 'Medicine', from: 0 }, 'Battle Medicine': { skill: 'Medicine', from: 0 }, 'Kiss It Better': { skill: 'Medicine', from: 0 }, 'Hang in There': { skill: 'Diplomacy', from: 1 },
};

/** Written in a way versusDc can't read, or with more to say. */
const VERSUS: Record<string, string> = {
  'Administer First Aid': 'DC 15 + dying value', 'Connect the Dots': 'Deception or Will DC', 'Combat Hack': 'Fortitude DC', Escape: 'Athletics DC', 'Extract Vow of Nonviolence': 'Will DC',
};

const DEFENSE = '(?:Fortitude|Reflex|Will|Perception|Stealth|Deception|Athletics)';
/** "Attempt an Athletics check against the target's Fortitude DC": the target's DC, from the action's own rules. */
export function versusDc(text: string): string | undefined {
  // Only the check you make yourself: results further down are about what the target rolls.
  const body = text.split(/\*\*(?:Critical )?Success\*\*/)[0].replace(/[*’]/g, (x) => (x === '*' ? '' : "'"));
  for (const line of body.split(/(?<=[.;])\s|\n/)) {
    const m = line.match(new RegExp(`\\b(?:check|roll)\\b.*?\\b(?:against|compar\\w+)\\b(.*?)\\b(${DEFENSE}(?: or ${DEFENSE})?) DCs?\\b`));
    if (m && !/\byour\b/.test(m[1].replace(/your (target|foe|enemy)/g, '')) && !/\b(foe|target|creature|enemy) (can )?(attempts?|rolls?)\b/i.test(line.slice(0, m.index! + 1))) return `${m[2]} DC`;
  }
  return undefined;
}

/** The level-based DC with the character's rules: proficiency without level takes the level off (GM Core 85). */
export function levelDc(c: Choices, of: 'level' | 'rank', n: number, difficulty = '', rarity = 'Common'): number {
  const system = isSf(c.sources) ? 'sf2e' : 'pf2e';
  const off = hasRule(c, 'no-level') ? (of === 'rank' ? 2 * n - 1 : n) : 0;
  return dcFor(system, of, n, difficulty, rarity) - off;
}
export const pickRange = (of: 'level' | 'rank'): [min: number, max: number] => (of === 'level' ? [0, MAX_DC_LEVEL] : [1, MAX_SPELL_RANK]);

/** What this action rolls against, when the rules say. */
export function checkDc(a: Pick<ActionDef, 'name' | 'text'>, c: Choices): CheckDc | undefined {
  const { name } = a;
  if (name in OWN_LEVEL) {
    const difficulty = OWN_LEVEL[name];
    return { kind: 'set', dc: levelDc(c, 'level', c.level, difficulty), why: `${difficulty || 'Standard'} DC for your level (${c.level})` };
  }
  const other = OTHER_LEVEL[name];
  if (other) {
    const of = other.of ?? 'level';
    return { kind: 'pick', of, what: other.what, difficulty: other.difficulty ?? '', rarity: Boolean(other.rarity), note: other.note,
      start: of === 'rank' ? Math.min(MAX_SPELL_RANK, Math.max(1, Math.ceil(c.level / 2))) : c.level };
  }
  if (name in PRINTED) return { kind: 'set', dc: PRINTED[name], why: 'The usual DC' };
  const tiers = BY_RANK[name];
  if (tiers) {
    const dcs = hasRule(c, 'no-level') ? [15, 20, 25, 30] : [15, 20, 30, 40];
    const top = Math.max(tiers.from + 1, skillRanksAt(c, c.level)[tiers.skill]);
    return { kind: 'ranks', skill: tiers.skill, rows: RANKS.map((rank, i) => ({ rank, dc: dcs[i] })).slice(tiers.from, top) };
  }
  const versus = VERSUS[name] ?? versusDc(a.text);
  return versus ? { kind: 'versus', text: versus } : undefined;
}

/** A few words for the action's own line. */
export function dcTag(c: Choices, d: CheckDc): string {
  switch (d.kind) {
    case 'set': return `DC ${d.dc}`;
    case 'pick': return `DC ${levelDc(c, d.of, d.start, d.difficulty)} for ${d.of} ${d.start}`;
    case 'ranks': return `DC ${d.rows.map((r) => r.dc).join(', ').replace(/, (\d+)$/, ' or $1')}`;
    case 'versus': return d.text.startsWith('DC') ? d.text : `vs ${d.text}`;
  }
}

/** The same in a plain sentence, for the Simple tab. */
export function dcSentence(a: Pick<ActionDef, 'name' | 'text'>, c: Choices): string {
  const d = checkDc(a, c);
  if (!d) return '';
  if (d.kind === 'versus') return d.text.startsWith('DC') ? `You need ${d.text} or higher.` : `Roll against the target's ${d.text}.`;
  if (d.kind === 'pick') return `Roll ${levelDc(c, d.of, d.start, d.difficulty)} or higher for ${d.what === 'item' || d.what === 'ally' ? 'an' : 'a'} ${d.what} of ${d.of} ${d.start}.`;
  return `Roll ${d.kind === 'set' ? d.dc : d.rows[0].dc} or higher.`;
}
