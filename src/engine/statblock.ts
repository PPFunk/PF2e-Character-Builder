// Finds the numbers in a creature's stat block that can be rolled: ability modifiers, saves, Perception, skills,
// attacks, and any dice in its Strikes and abilities.
import type { DiceTerm } from './dice';
import type { Stat } from './conditions';

export interface CheckBit {
  type: 'check';
  /** Marked-up text that belongs to the button, before the number ("**Fort** "). */
  before: string;
  /** What is rolled, for the result card ("Fortitude save"). */
  name: string;
  bonus: number;
  stat: Stat;
}
export interface DiceBit { type: 'dice'; text: string; name: string; terms: DiceTerm[]; damage: boolean; /** Damage of a melee Strike. */ melee?: boolean }
/** A piece of a stat block line: plain marked-up text, or something to roll. */
export type Bit = string | CheckBit | DiceBit;

const CORE: Record<string, { name: string; stat: Stat }> = {
  Perception: { name: 'Perception', stat: 'perception' },
  Fort: { name: 'Fortitude save', stat: 'fort' }, Ref: { name: 'Reflex save', stat: 'ref' }, Will: { name: 'Will save', stat: 'will' },
  Str: { name: 'Strength check', stat: 'str' }, Dex: { name: 'Dexterity check', stat: 'dex' }, Con: { name: 'Constitution check', stat: 'con' },
  Int: { name: 'Intelligence check', stat: 'int' }, Wis: { name: 'Wisdom check', stat: 'wis' }, Cha: { name: 'Charisma check', stat: 'cha' },
};
/** Ability modifiers don't include level; everything else does. */
export const isAbility = (s: Stat) => ['str', 'dex', 'con', 'int', 'wis', 'cha'].includes(s);

const skillStat = (name: string): Stat =>
  name === 'Athletics' ? 'skill-str' : ['Acrobatics', 'Stealth', 'Thievery', 'Piloting'].includes(name) ? 'skill-dex' : 'skill-mental';

const SIGN = '[+\\-–−]';
/** "–1" (any kind of minus sign) as a number. */
const num = (s: string) => Number(s.replace(/\s/g, '').replace(/[–−]/, '-'));
const plain = (s: string) => s.replace(/\{\{([^|{}]*)\|[^}]*\}\}/g, '$1').replace(/\[\[[^\]]*\]\]|\*\*/g, '').trim();

const TYPE = '(?:acid|bludgeoning|cold|electricity|energy|fire|force|mental|piercing|poison|precision|slashing|sonic|spirit|vitality|void|bleed|splash)';
const TYPES = `(?: (?:extra|additional)(?= (?:${TYPE} )?damage))?(?: (persistent))?(?: ?(${TYPE}(?:(?:,? or |, )${TYPE})*))?(?: (splash))?(?: (damage))?\\b`;
const DICE = new RegExp(`^(\\d+)d(\\d+)(?: ?(${SIGN}) ?(\\d+)(?!\\d*d\\d))?${TYPES}`);
const FLAT = new RegExp(`^(\\d+)${TYPES}`);
/** Links, bold labels and action icons are left whole. */
const MARKUP = String.raw`\{\{[^}]*\}\}|\[\[[^\]]*\]\]|\*\*(?:[^*]|\*(?!\*))+\*\*`;

type Term = DiceTerm & { text: string; damage: boolean; /** Taken later or by others, so never added to the main damage. */ apart: boolean };

function readTerm(s: string): Term | null {
  const d = s.match(DICE), m = d ?? s.match(FLAT);
  if (!m) return null;
  const [persistent, type, splash, damage] = m.slice(d ? 5 : 2);
  if (!d && !type) return null;
  return {
    count: d ? +d[1] : 0, sides: d ? +d[2] : 0, mod: d ? (d[3] ? num(d[3] + d[4]) : 0) : +m[1],
    type: [persistent, type, splash].filter(Boolean).join(' '), text: m[0],
    damage: Boolean(type || persistent || damage), apart: Boolean(persistent || splash || type?.endsWith('splash')),
  };
}

/** The text without link addresses, and for each length of it, how much of the marked-up text that covers. */
function unlink(raw: string): { s: string; upTo: number[] } {
  let s = '';
  const upTo = [0];
  for (const m of raw.matchAll(/\{\{([^|{}]*)\|[^}]*\}\}|[^]/g)) {
    const shown = m[1] ?? m[0];
    // A link is taken whole or not at all.
    for (let k = 0; k < shown.length; k++) upTo.push(m.index + m[0].length);
    s += shown;
  }
  return { s, upTo };
}

/** Dice at the start of the text, joined with what is dealt along with them ("2d6+4 slashing plus 1d6 fire"). `length` is how much of the marked-up text they take. */
function readDice(raw: string): { text: string; length: number; terms: DiceTerm[]; damage: boolean } | null {
  if (!/^\d+d\d/.test(raw)) return null;
  const { s, upTo } = unlink(raw);
  const first = readTerm(s);
  if (!first) return null;
  const terms = [first];
  let text = first.text;
  while (first.damage && !first.apart) {
    const join = s.slice(text.length).match(/^ (?:plus|and) (?=\d)/);
    const next = join && readTerm(s.slice(text.length + join[0].length));
    if (!next || !next.damage || next.apart) break;
    terms.push(next);
    text += join[0] + next.text;
  }
  return { text, length: upTo[text.length], terms: terms.map(({ count, sides, mod, type }) => ({ count, sides, mod, type })), damage: first.damage };
}

/** Labels inside an ability that don't name it. */
const NOT_A_NAME = /^(Effect|Trigger|Requirements?|Frequency|Saving Throw|Maximum Duration|Onset|Damage|Cost|Special|Critical (Success|Failure)|Success|Failure|Restriction)$/;

/** Multiple attack penalty for the second and third attack. */
const MAP = { agile: [-4, -8], normal: [-5, -10] };

/**
 * Splits one stat block line into text and things to roll.
 * `attackTraits` says the book data lists each attack's traits; without them we can't tell which attacks are agile,
 * so no second and third attack numbers are added.
 */
export function rollBits(line: string, attackTraits: boolean): Bit[] {
  const out: Bit[] = [];
  let text = '';
  const push = (b: Exclude<Bit, string>) => { if (text) out.push(text); text = ''; out.push(b); };

  const strike = line.match(/^\*\*(Melee|Ranged)\*\* (?:\[\[[^\]]*\]\] )?/);
  const skills = line.startsWith('**Skills**');
  const core = /^\*\*(Perception|AC|Str)\*\*/.test(line);
  const melee = strike?.[1] === 'Melee';
  let attack = ''; // the Strike's name, once its attack bonus has been read
  let ability = '';
  let label = '';
  let start = strike?.[0].length ?? 0; // where the current skill's or attack's name starts
  text = line.slice(0, start);

  const token = new RegExp(MARKUP, 'y');
  const coreStat = new RegExp(`\\*\\*(${Object.keys(CORE).join('|')})\\*\\* (${SIGN}\\d+)`, 'y');
  const bonus = new RegExp(`${SIGN} ?\\d+(?![\\dd])(?=[ ,(]|$)`, 'y');
  const spell = /(DC \d+, attack )(\+\d+)/y;
  const at = (re: RegExp, i: number) => { re.lastIndex = i; return re.exec(line); };

  for (let i = start; i < line.length;) {
    let m: RegExpExecArray | null;
    if (core && (m = at(coreStat, i))) {
      push({ type: 'check', before: `**${m[1]}** `, ...CORE[m[1]], bonus: num(m[2]) });
      i += m[0].length;
      continue;
    }
    if ((m = at(token, i))) {
      if (m[0].startsWith('**')) {
        const name = plain(m[0]);
        if (/^Stage \d/.test(name)) label = [ability, name].filter(Boolean).join(', ');
        else if (!NOT_A_NAME.test(name)) label = ability = name;
        if (skills) start = i + m[0].length;
      }
      text += m[0];
      i += m[0].length;
      continue;
    }
    // Not in the middle of a word or number, except an attack bonus stuck to its weapon ("shortsword+12").
    const fresh = !/[\w+\-–−]/.test(line[i - 1] ?? '');
    if (((fresh && skills) || (strike && !attack)) && (m = at(bonus, i))) {
      const name = plain(line.slice(start, i));
      if (skills) push({ type: 'check', before: '', name, bonus: num(m[0]), stat: skillStat(name) });
      else {
        attack = name;
        const stat: Stat = melee ? 'melee' : 'ranged';
        push({ type: 'check', before: '', name: `${name} attack`, bonus: num(m[0]), stat });
        if (attackTraits) {
          const traits = line.slice(i + m[0].length).match(/^ \(((?:\{\{[^}]*\}\}|[^)])*)\)/)?.[1] ?? '';
          const [second, third] = /\bagile\b/i.test(plain(traits)) ? MAP.agile : MAP.normal;
          text = ' [';
          push({ type: 'check', before: '', name: `${name}, 2nd attack`, bonus: num(m[0]) + second, stat });
          text = '/';
          push({ type: 'check', before: '', name: `${name}, 3rd attack`, bonus: num(m[0]) + third, stat });
          text = ']';
        }
      }
      i += m[0].length;
      continue;
    }
    if (fresh && (m = at(spell, i))) {
      text += m[1];
      push({ type: 'check', before: '', name: 'Spell attack', bonus: num(m[2]), stat: 'spell' });
      i += m[0].length;
      continue;
    }
    const dice = fresh ? readDice(line.slice(i)) : null;
    if (dice) {
      const damage = dice.damage || Boolean(attack);
      const { length, ...found } = dice;
      push({ type: 'dice', ...found, damage, name: attack ? `${attack} damage` : label || (damage ? 'Damage' : dice.text), ...(attack && melee && !/persistent|splash/.test(dice.terms[0].type) ? { melee: true } : {}) });
      i += length;
      continue;
    }
    if (skills && line[i] === ',') start = i + 1;
    text += line[i++];
  }
  if (text) out.push(text);
  return out;
}
