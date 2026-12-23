// Virtual dice. Rolls use the browser's secure random numbers so every face is equally likely.

export interface DieGroup { count: number; sides: number; rolls: number[] }
export interface DamagePart { dice: DieGroup[]; mod: number; type: string; total: number }
export interface RollResult {
  label: string;
  kind: 'check' | 'damage' | 'custom';
  parts: DamagePart[];
  total: number;
  /** For a d20 check: the natural roll, so 20s and 1s can be called out. */
  natural?: number;
  /** How the roll adds up (attribute, proficiency, item and status bonuses...), shown under the result. */
  breakdown?: BreakdownLine[];
}
export interface BreakdownLine { label: string; value: string }
/** Turns number parts into breakdown lines ("+3"). */
export const toLines = (parts: { label: string; value: number | string }[]): BreakdownLine[] =>
  parts.map((p) => ({ label: p.label, value: typeof p.value === 'number' ? (p.value >= 0 ? `+${p.value}` : `${p.value}`) : p.value }));

export function rollDie(sides: number): number {
  const buf = new Uint32Array(1);
  // Reject values that would make some faces more likely than others.
  const limit = Math.floor(0x100000000 / sides) * sides;
  do crypto.getRandomValues(buf); while (buf[0] >= limit);
  return (buf[0] % sides) + 1;
}

const group = (count: number, sides: number): DieGroup => ({ count, sides, rolls: Array.from({ length: count }, () => rollDie(sides)) });
const partTotal = (p: Omit<DamagePart, 'total'>) => p.dice.reduce((t, g) => t + g.rolls.reduce((a, b) => a + b, 0), 0) + p.mod;

/** A d20 check with a bonus, such as an attack roll or a saving throw. */
export function rollCheck(label: string, bonus: number): RollResult {
  const d = group(1, 20);
  const part = { dice: [d], mod: bonus, type: '' };
  return { label, kind: 'check', parts: [{ ...part, total: partTotal(part) }], total: partTotal(part), natural: d.rolls[0] };
}

/** Dice (or, with a count of 0, just a flat amount) of one damage type. */
export interface DiceTerm { count: number; sides: number; mod: number; type: string }

/** Splits "2d6+4 slashing + 1d6 fire" into its pieces; null if there are no dice in it. */
export function parseDamage(text: string): DiceTerm[] | null {
  const pieces = text.split(/\s+\+\s+(?=\d+d\d+)/);
  const out = [];
  for (const piece of pieces) {
    const m = piece.trim().match(/^(\d+)d(\d+)\s*(?:([+-])\s*(\d+))?\s*(.*)$/);
    if (!m) return null;
    out.push({ count: +m[1], sides: +m[2], mod: m[3] ? (m[3] === '-' ? -1 : 1) * +m[4] : 0, type: m[5].trim() });
  }
  return out.length ? out : null;
}

/** Rolls a damage (or healing) expression like "1d8+4 slashing". */
export function rollDamage(label: string, text: string): RollResult | null {
  const spec = parseDamage(text);
  return spec && rollTerms(label, spec);
}

/** Rolls dice that are already split into terms. */
export function rollTerms(label: string, terms: DiceTerm[], kind: RollResult['kind'] = 'damage'): RollResult {
  const parts = terms.map((s) => { const p = { dice: s.count ? [group(s.count, s.sides)] : [], mod: s.mod, type: s.type }; return { ...p, total: partTotal(p) }; });
  const total = parts.reduce((t, p) => t + p.total, 0);
  // Penalties can't take damage below 1.
  return { label, kind, parts, total: kind === 'damage' ? Math.max(1, total) : total };
}

/** Any number of one kind of die, plus a modifier. */
export function rollCustom(count: number, sides: number, mod: number): RollResult {
  const p = { dice: [group(count, sides)], mod, type: '' };
  const label = `${count}d${sides}${mod ? (mod > 0 ? `+${mod}` : mod) : ''}`;
  return { label, kind: 'custom', parts: [{ ...p, total: partTotal(p) }], total: partTotal(p), natural: count === 1 && sides === 20 ? p.dice[0].rolls[0] : undefined };
}
