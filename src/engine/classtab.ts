// The parts of the rules text that the class tab shows on their own: an ikon's two effects, an implement's
// benefits, a curse's stages, an amp. Cut out of the Archives of Nethys text, never rewritten.

import { freshUse, type Choices } from './character';

const clean = (x: string | undefined) => (x ?? '').replace(/^\s*---\s*$/gm, '').trim();

export interface IkonParts { usage: string; immanence: string; name: string; traits: string; transcendence: string }
/** An ikon's usage, its immanence (always on while it holds the spark) and its transcendence (the deed that sends the spark away). */
export function ikonParts(text: string): IkonParts {
  const usage = text.match(/\*\*Usage\*\* ([^\n]+)/)?.[1] ?? '';
  const [, immanence = '', deed = ''] = text.match(/\*\*Immanence\*\*([\s\S]*?)\*\*Transcendence\*\*([\s\S]*)/) ?? [];
  const m = clean(deed).match(/^(?:\(([^)]*)\))?\s*([^;*\n]+);?\s*([\s\S]*)$/);
  return { usage, immanence: clean(immanence), traits: m?.[1] ?? '', name: (m?.[2] ?? 'Transcendence').trim(), transcendence: clean(m?.[3]) };
}

/** Text under a heading that stands alone on its line, up to the next of the headings. */
export function section(text: string, heading: string, all: string[]): string {
  const lines = text.split('\n');
  const at = lines.findIndex((l) => l.replace(/\*\*/g, '').trim() === heading);
  if (at < 0) return '';
  const end = lines.findIndex((l, i) => i > at && all.includes(l.replace(/\*\*/g, '').trim()));
  return clean(lines.slice(at + 1, end < 0 ? undefined : end).join('\n'));
}
export const IMPLEMENT_PARTS = ['Initiate Benefit', 'Adept Benefit', 'Intensify Benefit', 'Paragon Benefit'];
export const WAY_PARTS = ["Slinger's Reload", 'Initial Deed', 'Advanced Deed', 'Greater Deed'];

/** A bold label's text ("**Harmony** ..."), up to the next bold label at the start of a line. */
export const labeled = (text: string, label: string): string =>
  clean(text.match(new RegExp(`\\*\\*${label}\\*\\*\\s*([\\s\\S]*?)(?=\\n\\s*\\*\\*|$)`))?.[1]);

/** An oracle's curse: its name, what it does, and the stages it has (some curses only grow with the value). */
export function curseParts(text: string): { name: string; about: string; stages: Record<number, string> } {
  const lines = text.split('\n');
  const at = lines.findIndex((l) => /^\**Curse of /i.test(l));
  const rest = at < 0 ? '' : lines.slice(at + 1).join('\n');
  const stages: Record<number, string> = {};
  for (const m of rest.matchAll(/\*\*Cursebound (\d)\*\* ?([^\n]+)/g)) stages[Number(m[1])] = m[2].trim();
  return { name: at < 0 ? 'Oracular curse' : lines[at].replace(/\*\*/g, '').trim(), about: clean(rest.split('**Cursebound')[0]), stages };
}

/** What amping a psi cantrip does: from the conscious mind for the common ones, from the spell for the unique ones. */
export function ampText(mind: string, cantrips: string[], name: string, spell: string): { always: string; amp: string } {
  const own = section(mind, name, cantrips);
  const from = own || spell;
  const at = from.indexOf('**Amp');
  return { always: own ? clean(at < 0 ? own : own.slice(0, at)).replace(/ ?It also gains the following amp\.?/i, '') : '', amp: at < 0 ? '' : clean(from.slice(at)) };
}

/** Name and text of a sorcerer's blood magic. */
export function bloodMagic(text: string): { name: string; text: string } {
  const m = text.match(/\*\*Blood Magic\s*[—–-]\s*([^*]+)\*\*\s*([\s\S]*?)(?=\n\*\*|\n(?:\*\*)?Draconic Exemplars|$)/);
  return { name: m?.[1].trim() ?? 'Blood magic', text: clean(m?.[2]) };
}

/** A mystic's vitality network: how much it holds, what one Transfer Vitality moves, and what it regains each turn. */
export const vitality = (level: number, spellRank: number) => ({
  max: 6 + 4 * level, transfer: 10 + 10 * Math.floor(level / 5), perTurn: spellRank >= 4 ? 8 : spellRank >= 3 ? 6 : 4 });

/** How many tactics a commander can have prepared. */
export const tacticsPrepared = (level: number) => 3 + [7, 15, 19].filter((l) => l <= level).length;

/** A witch's familiar: abilities to pick each day, on top of the one its patron gives. */
export const familiarPicks = (level: number, enhanced: boolean) => (enhanced ? 4 : 2) + 1 + [6, 12, 18].filter((l) => l <= level).length;

/** The highest cursebound value an oracle can reach. */
export const maxCurse = (level: number) => 2 + [11, 17].filter((l) => l <= level).length;

/** An inventor's extra damage from Overdrive, by result. Failure deals 1 fire damage. */
export function overdriveDamage(int: number, level: number, result: 'critical' | 'success' | 'failure'): number {
  const more = level >= 15 ? 3 : level >= 7 ? 2 : level >= 3 ? 1 : 0;
  return result === 'failure' ? 1 : (result === 'critical' ? int : Math.floor(int / 2)) + more;
}

// ---------- Resting ----------

/** What a class tab remembers from one day to the next: names, the day's choices, cases. The rest ends with a full rest. */
const LASTING = /^(squad|tactics|bond|familiar|fam-(name|all)|day-folded|bless-.*|(case|ask|clue)-\d|talent-\d)$/;
/** Curses that are a condition with the curse's value: the sheet counts them. */
export const CURSE_CONDITION: Record<string, string> = { 'mystery-ancestors': 'clumsy', 'mystery-cosmos': 'enfeebled' };
/** Sets an effect's value on the sheet, or takes it off at 0. */
export function withEffect(c: Choices, id: string, value: number): Partial<Choices> {
  const effects = { ...c.effects };
  if (value > 0) effects[id] = value; else delete effects[id];
  return { effects };
}
/** An oracle's curse at a value, with the condition it brings. */
export function setCurse(c: Choices, value: number): Partial<Choices> {
  const { curse: _, ...rest } = c.classPlay ?? {}, cond = CURSE_CONDITION[c.subclass?.mystery ?? ''];
  return { classPlay: value > 0 ? { ...rest, curse: String(value) } : rest, ...(cond ? withEffect(c, cond, value) : {}) };
}
const curseOf = (c: Choices) => (c.classId === 'oracle' ? Number(c.classPlay?.curse) || 0 : 0);

/** 10 minutes of Refocusing: a Focus Point back (two for a psychic), and what else it does for the class. */
export function refocus(c: Choices, pool: number): Partial<Choices> {
  const used = { ...freshUse(), ...c.used }, out: Partial<Choices> = { used: { ...used, focus: Math.max(0, Math.min(used.focus, pool) - (c.classId === 'psychic' ? 2 : 1)) } };
  if (curseOf(c)) return { ...out, ...setCurse(c, curseOf(c) - 1) };
  if (c.classId === 'mystic' && c.classPlay?.drained) { const { drained: _, ...classPlay } = c.classPlay; return { ...out, classPlay }; }
  return out;
}
/** Whether Refocusing would change anything. */
export const canRefocus = (c: Choices, pool: number) => Math.min(c.used?.focus ?? 0, pool) > 0 || curseOf(c) > 0 || (c.classId === 'mystic' && Boolean(c.classPlay?.drained));

const spentToday = (c: Choices) => Object.keys(c.classPlay ?? {}).filter((k) => !LASTING.test(k));
/** A full night's rest and daily preparations. */
export function fullRest(c: Choices): Partial<Choices> {
  const gone = spentToday(c);
  return { used: freshUse(), ...(curseOf(c) ? setCurse(c, 0) : {}), ...(gone.length ? { classPlay: Object.fromEntries(Object.entries(c.classPlay!).filter(([k]) => !gone.includes(k))) } : {}) };
}
export const classNeedsRest = (c: Choices) => spentToday(c).length > 0;
