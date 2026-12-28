// An animist's apparitions: the spells they lend, the slots for them, and the primary one's vessel spell.
import { APPARITIONS, type Apparition } from '../rules/classchoices';
import type { Choices } from './character';
import { pickValue } from './picks';

/** The apparitions attuned to today, primary first. The third and fourth come at 7th and 15th level. */
export function attunedApparitions(c: Choices): Apparition[] {
  if (c.classId !== 'animist') return [];
  return [1, 2, ...(c.level >= 7 ? [3] : []), ...(c.level >= 15 ? [4] : [])]
    .map((n) => APPARITIONS.find((a) => a.id === pickValue(c, 'class', `apparition-${n}`))).filter((a): a is Apparition => Boolean(a));
}

/** Level at which each rank's second apparition slot comes. 9th rank keeps one slot. */
const SECOND_SLOT = [10, 10, 10, 11, 13, 15, 17, 19];
export function apparitionSlots(level: number): Record<number, number> {
  const out: Record<number, number> = {};
  for (let r = 1; r <= Math.min(9, Math.ceil(level / 2)); r++) out[r] = level >= (SECOND_SLOT[r - 1] ?? 99) ? 2 : 1;
  if (level >= 19) out[10] = 1;
  return out;
}

/** Spells the attuned apparitions lend, by rank (0 = cantrips). */
export function apparitionSpells(c: Choices): Record<number, string[]> {
  const out: Record<number, string[]> = {};
  for (const a of attunedApparitions(c)) for (const [r, name] of Object.entries(a.spells)) if (Number(r) <= Math.ceil(c.level / 2) && !out[Number(r)]?.includes(name)) (out[Number(r)] ??= []).push(name);
  return out;
}

/** The primary apparition's vessel spell. From 9th level a medium has two primary apparitions. */
export const vesselSpells = (c: Choices): { name: string; why: string }[] =>
  attunedApparitions(c).slice(0, c.subclass?.practice === 'practice-medium' && c.level >= 9 ? 2 : 1).map((a) => ({ name: a.vessel, why: `${a.name} vessel spell` }));
