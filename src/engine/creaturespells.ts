// Reads a creature's spells out of its stat block, so a GM can check them off during a fight.
// Prepared and innate spells are used up one by one, spontaneous casters share slots for each rank, and focus spells
// share Focus Points. Cantrips, constant spells and "at will" spells never run out. Rituals are left out: they take far
// longer than a fight.
import type { Creature, GlossaryEntry } from '../rules/creatures';

/** Something that can be used up: `total` boxes, saved under `key` in CreatureState.spent. */
export interface SpellPool { key: string; total: number }
export interface CreatureSpell { /** Marked-up name ({{Heal|address}}). */ text: string; /** "at will; self only" */ note?: string; pool?: SpellPool }
export interface SpellRank {
  /** "3rd", "Cantrips (2nd)", "Constant (5th)". */
  rank: string;
  spells: CreatureSpell[];
  /** Spontaneous casters: slots shared by every spell of the rank. */
  slots?: SpellPool;
  /** The book data doesn't say how many slots; `slots` is GM Core's usual number. */
  guessed?: boolean;
}
export interface SpellGroup {
  title: string;
  /** "DC 23, attack +14". */
  numbers: string;
  /** Focus Points. */
  focus?: SpellPool;
  ranks: SpellRank[];
  /** Only for a variant of the creature the GM may choose to use, such as a dragon that casts spells. */
  optional?: boolean;
}

const RANK = String.raw`\d+(?:st|nd|rd|th)|(?:Cantrips|Constant)(?: \(\d+(?:st|nd|rd|th)\))?`;
const HEADING = /^\*\*([^*]*(?:Spells|Spellcasting)[^*]*)\*\*,? (DC \d+(?:[,;] attack \+\d+)?)(.*)$/;
const BULLET = new RegExp(String.raw`^• \*\*(${RANK})\*\* ?(.*)$`);

const shownName = (s: string) => s.replace(/\{\{([^|{}]*)\|[^}]*\}\}/g, '$1').trim();
/** Capital first letter, also inside a link. */
const capital = (s: string) => s.replace(/^(\{\{)?([a-z])/, (_, link = '', c) => link + c.toUpperCase());

/** Splits at commas that aren't inside parentheses. */
const splitSpells = (s: string) => s.split(/,(?![^(]*\))/).map((x) => x.trim()).filter(Boolean);

/** Slots per rank for a spontaneous caster when the book doesn't say (GM Core, "Prepared and Spontaneous Spells"). */
function usualSlots(rank: number, level: number, listed: number[]): number {
  const top = Math.ceil(level / 2);
  if (rank > top && listed.length) return 1;
  if (listed.length) return Math.max(...listed);
  return rank >= top && level % 2 ? 2 : 3;
}

const spellNames = new WeakMap<Record<string, GlossaryEntry>, Map<string, GlossaryEntry>>();
/** A spell by name, for the few the book data lists without a link. */
function spellNamed(name: string, glossary: Record<string, GlossaryEntry>): GlossaryEntry | undefined {
  let names = spellNames.get(glossary);
  if (!names) spellNames.set(glossary, names = new Map(Object.values(glossary).filter((g) => g.kind === 'spell').map((g) => [g.name.toLowerCase(), g])));
  return names.get(name.toLowerCase());
}

/** One spell from a list with its casting cost after the name, kept on the same line: "{{Heal|address}} [[Single Action to Three Actions]] (×2)". */
export function withCost(spell: string, glossary: Record<string, GlossaryEntry>): string {
  const m = spell.match(/^(\s*)(\{\{[^|{}]*\|([^}]*)\}\}|[^{}()*;.]*[^{}()*;.\s])(.*)$/s);
  // A spell that is always on isn't cast.
  if (!m || /^\s*\([^)]*constant/i.test(m[4])) return spell;
  const cost = (m[3] ? glossary[m[3]] : spellNamed(m[2], glossary))?.actions;
  return cost ? `${m[1]}${m[2]}\u00a0[[${cost}]]${m[4]}` : spell;
}

/** A stat block line with the casting cost after each spell, when the line is a list of spells. Other lines stay as they are. */
export function withCosts(line: string, glossary: Record<string, GlossaryEntry>): string {
  if (!BULLET.test(line) && !HEADING.test(line) && !/following innate spells: /.test(line)) return line;
  // A few entries have their first rank stuck to the heading, not in bold.
  const stuck = line.match(HEADING)?.[3].match(/^ \d+(?:st|nd|rd|th) (?:\(\d+ slots?\) )?/)?.[0];
  const bits = stuck ? [line.slice(0, line.indexOf(stuck)), stuck, line.slice(line.indexOf(stuck) + stuck.length)]
    : line.split(new RegExp(String.raw`(\*\*(?:${RANK})\*\*)`));
  return bits.map((bit, i) => (i === 0 || i % 2 || bits[i - 1].startsWith('**Constant') ? bit
    : bit.split(/(,(?![^(]*\)))/).map((s, k) => (k % 2 ? s : withCost(s, glossary))).join(''))).join('');
}

type Kind = 'spontaneous' | 'focus' | 'each';

function readRank(rank: string, raw: string, kind: Kind, base: string): SpellRank {
  const endless = /^(Cantrips|Constant)/.test(rank);
  let slots: number | undefined;
  const text = raw.replace(/\((\d+) slots?\)/, (_, n) => { slots = +n; return ''; }).replace(/[.;\s]+$/, '');
  const spells: CreatureSpell[] = [];
  const seen: Record<string, number> = {};
  for (const part of splitSpells(text)) {
    const m = part.match(/^(.*?)(?: ?\(([^()]*)\))?$/)!;
    const uses = m[2]?.match(/[×x](\d+)/);
    const note = m[2]?.split(/; ?/).filter((n) => !/^[×x]\d+$/.test(n)).join('; ');
    const spell: CreatureSpell = { text: capital(m[1]), ...(note ? { note } : {}) };
    if (kind === 'each' && !endless && !/at will/i.test(note ?? '')) {
      const name = shownName(m[1]).toLowerCase();
      const again = (seen[name] = (seen[name] ?? 0) + 1);
      spell.pool = { key: `${base}/${rank}/${name}${again > 1 ? `#${again}` : ''}`, total: uses ? +uses[1] : 1 };
    }
    spells.push(spell);
  }
  return { rank, spells, ...(kind === 'spontaneous' && !endless && slots ? { slots: { key: `${base}/${rank}`, total: slots } } : {}) };
}

/** "**5th** fireball, haste; **4th** fly" written in one line. */
function readInline(text: string, kind: Kind, base: string): SpellRank[] {
  const bits = text.split(new RegExp(String.raw`\*\*(${RANK})\*\*`));
  const out: SpellRank[] = [];
  for (let i = 1; i < bits.length; i += 2) out.push(readRank(bits[i], bits[i + 1].replace(/[;,.\s]+$/, ''), kind, base));
  return out;
}

const cache = new Map<string, SpellGroup[]>();

/** A book creature's spells, ready to check off. Empty when it has none. */
export function creatureSpells(c: Pick<Creature, 'name' | 'level' | 'url' | 'block'>): SpellGroup[] {
  const known = cache.get(c.url);
  if (known) return known;
  const groups: SpellGroup[] = [];
  let section = '';
  let group: SpellGroup | null = null, kind: Kind = 'each', base = '';
  // Dragon spellcasters: "as young cosmic dragon, plus..." builds on the section before it, up to this dragon's own age.
  let younger: SpellRank[] = [];
  const agesListed = c.block.includes(`\n## ${c.name}\n`);
  let ownAgeDone = false;

  for (const line of c.block.split('\n')) {
    if (line.startsWith('## ')) { section = line.slice(3).trim(); group = null; continue; }
    const h = line.match(HEADING);
    if (h) {
      const [, label, numbers, rest] = h;
      const points = line.match(/(\d+) Focus Points?/);
      const title = label.replace(/\(?\d+ Focus Points?\)?,?/, '').replace(/[,\s]+$/, '');
      const inline = new RegExp(String.raw`\*\*(?:${RANK})\*\*`).test(rest);
      // Spells written out in one line belong to a variant, described in its own part of the page.
      const optional = inline && section !== '';
      kind = points || /Focus|Domain|Hex|Composition|Order|Devotion|Bloodline|School/.test(title) ? 'focus' : /Spontaneous/.test(title) ? 'spontaneous' : 'each';
      base = optional ? `${section}: ${title}` : title;
      group = { title, numbers: numbers.replace(';', ','), ranks: [], ...(points ? { focus: { key: `${base}/focus`, total: +points[1] } } : {}), ...(optional ? { optional } : {}) };
      if (inline) {
        const ages = agesListed && / Dragon$/.test(section);
        if (ages && ownAgeDone) { group = null; continue; }
        if (ages) base = `Spellcaster: ${title}`;
        const ranks = readInline(rest, kind, base);
        group.ranks = /; as [^,]+, plus/.test(rest) ? [...ranks.filter((r) => !/^Cantrips/.test(r.rank)), ...younger, ...ranks.filter((r) => /^Cantrips/.test(r.rank))] : ranks;
        if (ages) {
          younger = group.ranks.filter((r) => !/^Cantrips/.test(r.rank));
          if (section !== c.name) { group = null; continue; }
          ownAgeDone = true;
        }
      } else {
        // A few entries have their first rank stuck to the heading.
        const first = rest.match(/^ (\d+(?:st|nd|rd|th)) (?:(\(\d+ slots?\)) )?(.*)$/);
        if (first) group.ranks.push(readRank(first[1], `${first[3]} ${first[2] ?? ''}`, kind, base));
      }
      groups.push(group);
      continue;
    }
    const b = group && line.match(BULLET);
    if (group && b) { group.ranks.push(readRank(b[1], b[2], kind, base)); continue; }
    group = null;
    const extra = line.match(/following innate spells: (.*)$/);
    if (extra) groups.push({ title: section || 'More innate spells', numbers: '', ranks: readInline(extra[1], 'each', section || 'More innate spells'), optional: true });
  }

  for (const g of groups) {
    if (!/Spontaneous/.test(g.title)) continue;
    const listed = g.ranks.flatMap((r) => (r.slots ? [r.slots.total] : []));
    for (const r of g.ranks) {
      if (r.slots || !/^\d/.test(r.rank)) continue;
      r.slots = { key: `${g.title}/${r.rank}`, total: usualSlots(parseInt(r.rank, 10), c.level, listed) };
      r.guessed = true;
    }
  }
  cache.set(c.url, groups);
  return groups;
}

/** Every pool of these groups. */
export const spellPools = (groups: SpellGroup[]): SpellPool[] =>
  groups.flatMap((g) => [...(g.focus ? [g.focus] : []), ...g.ranks.flatMap((r) => [...(r.slots ? [r.slots] : []), ...r.spells.flatMap((s) => (s.pool ? [s.pool] : []))])]);

/** How many spells are left. A variant's spells count once the GM starts using them. */
export function spellsLeft(groups: SpellGroup[], spent: Record<string, number> = {}): { left: number; total: number } {
  const used = (p: SpellPool) => Math.min(p.total, spent[p.key] ?? 0);
  const pools = groups.filter((g) => !g.optional || spellPools([g]).some(used)).flatMap((g) => spellPools([g]));
  const total = pools.reduce((n, p) => n + p.total, 0);
  return { total, left: total - pools.reduce((n, p) => n + used(p), 0) };
}

/** Check one box off, or take a check back. */
export function setSpent(spent: Record<string, number> = {}, pool: SpellPool, used: number): Record<string, number> {
  const next = { ...spent };
  const n = Math.max(0, Math.min(pool.total, used));
  if (n) next[pool.key] = n; else delete next[pool.key];
  return next;
}
