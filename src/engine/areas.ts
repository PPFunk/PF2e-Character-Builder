// Areas of effect: finds "20-foot burst", "30-foot cone"... in rules text and works out which grid squares they cover.
// Squares are counted like movement (every second diagonal counts double), which gives exactly the "Areas" diagram in
// Player Core pg. 428 and Starfinder Player Core. Both games use the same rules.
import type { ItemDef } from '../rules/types';

export type AreaShape = 'burst' | 'cone' | 'line' | 'emanation';
export interface Area { shape: AreaShape; feet: number; /** Lines wider than 5 feet. */ width?: number; /** What uses it, when that isn't obvious ("Auto-Fire"). */ note?: string }

const SQUARE = 5;
const squares = (feet: number) => Math.max(1, Math.floor(feet / SQUARE));

/** "30-foot cone", "60-foot line, 10 feet wide". */
export const areaLabel = (a: Area) => `${a.note ? `${a.note}: ` : ''}${a.feet}-foot ${a.shape}${a.width && a.width > SQUARE ? `, ${a.width} feet wide` : ''}`;

const SHAPE_WORD: Record<string, AreaShape> = { burst: 'burst', cylinder: 'burst', cone: 'cone', line: 'line', emanation: 'emanation', aura: 'emanation' };
const SHAPES = Object.keys(SHAPE_WORD).join('|');
const FT = '(?:foot|feet|ft\\.?)';
const PLAIN = new RegExp([
  // "20-foot burst", "10-foot-radius emanation", "20-foot radius, 40-foot-tall cylinder"
  `\\b(?<feet>\\d+)[- ]?${FT}(?:[- ]radius)?(?:,? \\d+[- ]foot[- ]tall)?[- ](?<shape>${SHAPES})s?\\b`,
  // the first size in "15-foot or 30-foot emanation"
  `\\b(?<feet2>\\d+)[- ]foot(?= or \\d+[- ]foot (?<shape2>${SHAPES})\\b)`,
].join('|'), 'gi');
/** An aura gives its distance after its traits or name: "**Smoke** (aura, fire) 15 feet". */
const AURA = /(?:\([^()]*\baura\b[^()]*\)|\baura\*\*) (?<phrase>(?<feet>\d+) feet)\b/gi;
/** Only in a spell's Area line, where a plain radius can't mean anything else: "emanation up to 40 feet", "20-foot radius". */
const FIELD = /\bemanation up to (?<feet>\d+) feet\b|\b(?<feet2>\d+)-foot[- ]radius(?= circle| on |$)/gi;

export interface FoundArea { start: number; end: number; area: Area }

function lineWidth(text: string, start: number, end: number): number | undefined {
  const after = text.slice(end, end + 45).match(/^(?:,| that(?:'s|’s| is)| \(| and)? ?(\d+)[- ](?:feet|foot)[- ]wide/);
  const before = text.slice(Math.max(0, start - 20), start).match(/(\d+)-foot-wide,? $/);
  const w = Number((after ?? before)?.[1] ?? 0);
  return w > SQUARE ? w : undefined;
}

/** Every area named in the text, in order. `field` is for a spell's own Area line. */
export function findAreas(text: string, field = false): FoundArea[] {
  const out: FoundArea[] = [];
  const add = (start: number, end: number, shape: AreaShape, feet: number) => {
    if (feet < SQUARE || out.some((o) => start < o.end && end > o.start)) return;
    const width = shape === 'line' ? lineWidth(text, start, end) : undefined;
    out.push({ start, end, area: { shape, feet, ...(width ? { width } : {}) } });
  };
  for (const m of text.matchAll(PLAIN)) {
    const g = m.groups!;
    add(m.index, m.index + m[0].length, SHAPE_WORD[(g.shape ?? g.shape2).toLowerCase()], Number(g.feet ?? g.feet2));
  }
  for (const m of text.matchAll(AURA)) add(m.index + m[0].length - m.groups!.phrase.length, m.index + m[0].length, 'emanation', Number(m.groups!.feet));
  if (field) for (const m of text.matchAll(FIELD)) add(m.index, m.index + m[0].length, m.groups!.feet ? 'emanation' : 'burst', Number(m.groups!.feet ?? m.groups!.feet2));
  return out.sort((a, b) => a.start - b.start);
}

const key = (a: Area) => `${a.note ?? ''}|${a.shape}|${a.feet}|${a.width ?? ''}`;
const unique = (list: Area[]) => list.filter((a, i) => list.findIndex((b) => key(b) === key(a)) === i);

const cache = new Map<string, Area[]>();
/** The different areas in an ability's text. Lists ask for the same texts over and over, so answers are kept. */
export function areasIn(text: string | undefined): Area[] {
  if (!text) return [];
  let found = cache.get(text);
  if (!found) cache.set(text, found = unique(findAreas(text).map((x) => x.area)));
  return found;
}

/** A spell's area: its Area line, or its text when there is none (leaving out what heightening changes). */
export function spellAreas(s: { area?: string; text: string }): Area[] {
  const own = s.area ? unique(findAreas(s.area, true).map((x) => x.area)) : [];
  return own.length ? own : areasIn(s.text.split('\n**Heightened')[0]);
}

/**
 * Starfinder weapons that hit an area. Area Fire: a cone or line as long as the weapon's range, or the burst in its
 * trait. Auto-Fire (automatic weapons): a cone half as long as the range.
 */
export function weaponAreas(item: Pick<ItemDef, 'traits' | 'range'>): Area[] {
  return item.traits.flatMap((t): Area[] => {
    const m = t.match(/^Area \((cone|line|burst)(?: (\d+) ft\.?)?\)$/i);
    if (m) {
      const feet = m[2] ? Number(m[2]) : item.range ?? 0;
      return feet >= SQUARE ? [{ shape: m[1].toLowerCase() as AreaShape, feet }] : [];
    }
    if (t !== 'Automatic' || !item.range) return [];
    const feet = Math.floor(item.range / 2 / SQUARE) * SQUARE;
    return feet >= SQUARE ? [{ shape: 'cone', feet, note: 'Auto-Fire' }] : [];
  });
}

/** An item's areas: a weapon's own, then any in its text. */
export const itemAreas = (i: Pick<ItemDef, 'traits' | 'range' | 'summary'> & { text?: string }): Area[] =>
  unique([...weaponAreas(i), ...areasIn(i.text || i.summary)]);

// ---------- Marking areas inside text ----------

const MARK = /<<([^|<>]+)\|(\w+):(\d+):(\d*)>>/;
/** Wraps each area in the text as <<30-foot cone|cone:30:>>, so text with other markup can still show it as a link. */
export function markAreas(text: string, field = false): string {
  let out = '';
  let at = 0;
  for (const { start, end, area } of findAreas(text, field)) {
    out += `${text.slice(at, start)}<<${text.slice(start, end)}|${area.shape}:${area.feet}:${area.width ?? ''}>>`;
    at = end;
  }
  return out + text.slice(at);
}
/** Splits marked text into plain pieces and areas. */
export function splitAreas(marked: string): (string | { label: string; area: Area })[] {
  return marked.split(/(<<[^<>]+>>)/).filter(Boolean).map((bit) => {
    const m = bit.match(MARK);
    return m ? { label: m[1], area: { shape: m[2] as AreaShape, feet: Number(m[3]), ...(m[4] ? { width: Number(m[4]) } : {}) } } : bit;
  });
}

/** Bold words in a stat block that label a part of an ability instead of naming one. */
const PART = /^(Effect|Trigger|Requirements?|Frequency|Saving Throw|Maximum Duration|Onset|Damage|Cost|Special|Critical (Success|Failure)|Success|Failure|Restriction|Stage \d+)$/;
/** For one stat block line: which areas each ability named on it has, by the bold name as written. */
export function abilityAreas(line: string): Map<string, Area[]> {
  const names = [...line.matchAll(/\*\*((?:[^*]|\*(?!\*))+)\*\*/g)].filter((m) => !PART.test(m[1].trim()));
  const out = new Map<string, Area[]>();
  names.forEach((m, i) => {
    const areas = areasIn(line.slice(m.index, names[i + 1]?.index));
    if (areas.length) out.set(m[1], areas);
  });
  return out;
}

// ---------- Squares on the grid ----------

/** How many squares a creature takes up on a side. */
export const spaceOf = (size?: string) => ({ large: 2, huge: 3, gargantuan: 4 })[size?.toLowerCase() ?? ''] ?? 1;

/** Distance in squares when moving this far across and up: every second diagonal step counts double. */
const steps = (across: number, up: number) => Math.max(across, up) + Math.floor(Math.min(across, up) / 2);

export interface AreaGrid {
  /** Squares covered, as [column, row]; rows go down. */
  cells: [number, number][];
  /** Whoever makes the area: top left square and how many squares wide. */
  caster?: { x: number; y: number; size: number };
  /** The corner a burst starts from. */
  point?: { x: number; y: number };
}

/** The squares an area covers. Cones and lines can be aimed straight or diagonally. */
export function areaGrid(a: Area, size = 1, diagonal = false): AreaGrid {
  const n = squares(a.feet);
  const cells: [number, number][] = [];
  if (a.shape === 'burst') {
    for (let y = -n; y < n; y++) for (let x = -n; x < n; x++) if (steps(x < 0 ? -x : x + 1, y < 0 ? -y : y + 1) <= n) cells.push([x, y]);
    return { cells, point: { x: 0, y: 0 } };
  }
  if (a.shape === 'emanation') {
    const off = (v: number) => (v < 0 ? -v : Math.max(0, v - size + 1));
    for (let y = -n; y < size + n; y++) for (let x = -n; x < size + n; x++) if (steps(off(x), off(y)) <= n) cells.push([x, y]);
    return { cells, caster: { x: 0, y: 0, size } };
  }
  if (diagonal) {
    // Up and to the right, from the corner of the caster's space.
    if (a.shape === 'line') for (let i = 1; steps(i, i) <= n; i++) cells.push([i - 1, -i]);
    else for (let y = 1; y <= n; y++) for (let x = 1; x <= n; x++) if (steps(x, y) <= n) cells.push([x - 1, -y]);
    return { cells, caster: { x: -size, y: 0, size } };
  }
  if (a.shape === 'line') {
    const wide = Math.max(1, Math.ceil((a.width ?? SQUARE) / SQUARE));
    for (let y = 0; y < wide; y++) for (let x = 0; x < n; x++) cells.push([x, y]);
    return { cells, caster: { x: -size, y: Math.floor((wide - size) / 2), size } };
  }
  // A cone straight up. Short ones start from one square, longer ones from two, as in the book's diagram.
  const from = n <= 3 ? 1 : 0;
  for (let up = 1; up <= n; up++) for (let x = -up; x <= up; x++) {
    const side = from ? Math.abs(x) : x < 0 ? -x : x + 1;
    if (side <= up - from && steps(side, up) <= n) cells.push([x, -up]);
  }
  return { cells, caster: { x: -Math.floor((size - from) / 2), y: 0, size } };
}
