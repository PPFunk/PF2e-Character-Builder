// What the Simple tab shows: actions in plain words, and the spells ready to cast in short groups.
import type { ActionDef } from '../rules/pf2e-actions';
import type { SpellDef } from '../rules/types';
import { ACTION_HINTS } from '../rules/simple';
import type { buildSheet, Choices, Part, SpellUse } from './character';
import { freshUse, prof, profPart } from './character';
import { archetypeFocusSpells } from './archetypes';
import { extraSpells, innateSpells } from './picks';
import { archetypeCastingRanks, archetypeSpellSlots, casterOf, castingRanks, focusPool, fontPool, getSpell, grantedSpells, RANK_LABEL, spellSlots } from './spells';

type Sheet = NonNullable<ReturnType<typeof buildSheet>>;

const LONGEST = 150;
/** One plain sentence about an action: a hand-written one, or the start of its rules. */
export function actionHint(a: ActionDef): string {
  if (ACTION_HINTS[a.name]) return ACTION_HINTS[a.name];
  const lines = a.text.split('\n');
  const trigger = lines.map((l) => l.match(/^\*\*Trigger\*\* (.+)$/)?.[1]).find(Boolean);
  const body = (lines.find((l) => l.trim() && !/^\*\*(Trigger|Frequency|Requirements|Cost|Prerequisites)\*\*/.test(l)) ?? '').replace(/\*\*|\[\[[^\]]*\]\]/g, '').trim();
  const sentences = body.match(/[^.!?]+[.!?]+(?=\s|$)/g) ?? [body];
  let out = trigger ? `When: ${trigger.replace(/\*\*/g, '').replace(/\.?$/, '.')}` : '';
  // Always say what it does, even after a long trigger.
  sentences.every((x, i) => {
    if (i > 0 && out.length + x.length > LONGEST) return false;
    out = `${out} ${x.trim()}`.trim();
    return true;
  });
  if (out.length <= LONGEST + 50) return out;
  return `${out.slice(0, LONGEST + 50).replace(/\s+\S*$/, '')}…`;
}

export interface SimpleSpell {
  key: string; spell: SpellDef;
  /** The rank it is cast at. */
  rank: number;
  fromSlot: boolean;
  dc: number; attack: number; parts: Part[];
  /** Casts left when the same spell is prepared more than once. */
  left?: number;
  /** What to save when it is cast; null when it is used up; missing when it is free to cast. */
  use?: SpellUse | null;
}
export interface SimpleSpellGroup { id: string; title: string; note: string; rows: SimpleSpell[] }

const times = (n: number) => (n === 1 ? '1 cast left today' : `${n} casts left today`);

/** Every spell the character can cast, grouped by how often. Uses are the same ones the Combat and Spells tabs count. */
export function simpleSpells(c: Choices, s: Sheet): SimpleSpellGroup[] {
  const used: SpellUse = { ...freshUse(), ...c.used };
  const own = s.spell ?? s.casting[0];
  const auto = Math.max(1, Math.ceil(s.level / 2));
  const granted = grantedSpells(c);
  const archetypeGiven = archetypeFocusSpells(c);
  type Stats = { dc: number; attack: number; parts: Part[] };
  const row = (key: string, spell: SpellDef, rank: number, x: Stats, more: Partial<SimpleSpell> = {}): SimpleSpell =>
    ({ key, spell, rank, dc: x.dc, attack: x.attack, parts: x.parts, fromSlot: false, ...more });
  const groups: SimpleSpellGroup[] = [];
  const add = (g: SimpleSpellGroup) => {
    const rows = g.rows.filter((r, i, all) => all.findIndex((y) => y.key === r.key) === i);
    if (rows.length) groups.push({ ...g, rows });
  };

  const cantrips: SimpleSpell[] = [];
  if (own) for (const spell of [
    ...spellSlots(c).filter((x) => x.rank === 0 && x.kind !== 'choice').map((x) => getSpell(c.spells[x.key])),
    ...granted.map((g) => g.spell).filter((x) => x?.type === 'Cantrip'),
  ]) if (spell) cantrips.push(row(`c-${spell.id}`, spell, auto, own));
  for (const x of s.casting) for (const spell of [
    ...archetypeSpellSlots(c).filter((y) => y.casting === x.id && y.rank === 0).map((y) => getSpell(c.spells[y.key])),
    ...extraSpells(c).filter((e) => e.casting === x.id).map((e) => e.spell),
    ...archetypeGiven.filter((g) => g.casting === x.id).map((g) => g.spell),
  ]) if (spell?.type === 'Cantrip') cantrips.push(row(`${x.id}-${spell.id}`, spell, auto, x));
  add({ id: 'cantrips', title: 'Cantrips', note: 'cast as often as you like', rows: cantrips });

  const focusMax = focusPool(c);
  const focusLeft = Math.max(0, focusMax - used.focus);
  const focus = [...granted.map((g) => ({ ...g, casting: undefined as string | undefined })), ...archetypeGiven.filter((g) => !granted.some((x) => x.name === g.name))];
  add({ id: 'focus', title: 'Focus spells', note: `${focusLeft} of ${focusMax} Focus Points left`, rows: focus.flatMap((g) => {
    const x = s.casting.find((y) => y.id === g.casting) ?? own;
    return g.spell?.type === 'Focus' && x ? [row(`f-${g.name}`, g.spell, auto, x, { use: focusLeft ? { ...used, focus: used.focus + 1 } : null })] : [];
  }) });

  const font = fontPool(c);
  const fontSpell = font && granted.find((g) => g.why === 'Divine font')?.spell;
  if (font && fontSpell && s.spell) {
    const left = Math.max(0, font.total - used.font);
    add({ id: 'font', title: 'Divine font', note: times(left), rows: [row('font', fontSpell, font.rank, s.spell, { fromSlot: true, use: left ? { ...used, font: used.font + 1 } : null })] });
  }

  const ranks = (list: ReturnType<typeof castingRanks>, x: Stats, spontaneous: boolean, id = '', name = '') => {
    for (const r of list) {
      const left = Math.max(0, r.total - r.used);
      const key = id ? `${id}/${r.rank}` : r.rank;
      const rows: SimpleSpell[] = [];
      for (const y of r.spells) {
        if (!y.spell || rows.some((z) => z.spell.id === y.spell!.id)) continue;
        const same = r.spells.filter((z) => z.spell?.id === y.spell!.id);
        const ready = same.filter((z) => !z.used);
        rows.push(row(`${id}r${r.rank}-${y.spell.id}`, y.spell, r.rank, x, { fromSlot: true, ...(spontaneous
          ? { use: left ? { ...used, ranks: { ...used.ranks, [key]: r.used + 1 } } : null }
          : { left: same.length > 1 ? ready.length : undefined, use: ready[0] ? { ...used, slots: { ...used.slots, [ready[0].key]: true } } : null }) }));
      }
      add({ id: `rank-${key}`, title: `${name ? `${name}: ` : ''}${RANK_LABEL(r.rank)} spells`, note: spontaneous ? `${times(left)}, any mix of these` : 'cast each one once per time you prepared it', rows });
    }
  };
  if (s.spell) ranks(castingRanks(c), s.spell, Boolean(casterOf(c)?.spontaneous));
  for (const x of s.casting) ranks(archetypeCastingRanks(c, x.id), x, x.spontaneous, x.id, x.name);

  // Innate spells use Charisma, trained (expert at 12th), or your class rank if higher: the same as on the Combat tab.
  const rank = Math.max(s.level >= 12 ? 2 : 1, s.spell?.rank ?? 0) as 1 | 2 | 3 | 4;
  const attack = s.attrs.cha + prof(rank, s.profLevel);
  const innate = { attack, dc: 10 + attack, parts: [{ label: 'Charisma (innate spells)', value: s.attrs.cha }, profPart(rank, s.profLevel)] };
  const list = innateSpells(c).map((x) => ({ x, r: row(`i-${x.spell.id}`, x.spell, x.spell.type === 'Cantrip' ? auto : x.castRank ?? x.spell.rank, innate) }));
  add({ id: 'innate', title: 'Innate cantrips', note: 'cast as often as you like', rows: list.filter((y) => !y.x.perDay).map((y) => y.r) });
  for (const n of [...new Set(list.map((y) => y.x.perDay ?? 0))].filter(Boolean).sort()) add({ id: `innate-${n}`, title: 'Innate spells', note: n === 1 ? 'each once a day' : `each ${n} times a day`, rows: list.filter((y) => y.x.perDay === n).map((y) => y.r) });
  return groups;
}

/** The weapons worth showing first: what's in hand, or fists when that's all there is. */
export function mainStrikes(s: Sheet): Sheet['strikes'] {
  const armed = s.strikes.filter((x) => x.name !== 'Fist');
  return armed.length ? armed : s.strikes;
}
