// What an ancestry, heritage and feats add to the sheet besides numbers: unarmed attacks, Speeds other than land Speed, and senses.
import { FEAT_GIFTS } from '../rules/featgifts';
import { ANIMAL_HERITAGES } from '../rules/pf2e-hotw';
import type { Size, UnarmedAttack } from '../rules/types';
import { featsAt, getAncestry, getHeritage, type Choices } from './character';
import { activePicks, listOption } from './picks';

const gifts = (c: Choices) => featsAt(c, c.level).map((f) => FEAT_GIFTS[f.name]).filter(Boolean);
const options = (c: Choices) => activePicks(c).map((p) => listOption(p.def, p.value)).filter((o) => o !== undefined);

/** Unarmed attacks with a set name: an ancestry's, a heritage's (which replaces the ancestry's of the same name), then feats'. */
export function giftStrikes(c: Choices): UnarmedAttack[] {
  const out = new Map<string, UnarmedAttack>();
  for (const s of [...(getAncestry(c)?.strikes ?? []), ...(getHeritage(c)?.strikes ?? []), ...gifts(c).flatMap((g) => g.strikes ?? [])]) out.set(s.name, s);
  for (const better of gifts(c).flatMap((g) => g.improves ?? [])) {
    const s = out.get(better.name);
    if (s) out.set(s.name, { ...s, damage: better.damage, traits: [...new Set([...(better.traits ?? []), ...s.traits])] });
  }
  return [...out.values()];
}

/** An awakened animal attacks with what its animal has, not with a fist. */
export const noFist = (c: Choices) => ANIMAL_HERITAGES.includes(getHeritage(c)?.id ?? '') && activePicks(c).some((p) => p.owner === 'heritage' && p.def.key === 'attack');

/** Speeds besides land Speed. Of two of the same kind ("Swim Speed 25 ft") the faster one counts. */
export function otherSpeeds(c: Choices, more: string[]): string[] {
  const h = getHeritage(c);
  const out: string[] = [];
  const parse = (m: string) => m.match(/^(\w+) Speed (\d+) (?:ft|feet)$/);
  for (const m of [...(h?.movement ?? getAncestry(c)?.movement ?? []), ...more, ...gifts(c).flatMap((g) => g.movement ?? [])]) {
    const now = parse(m);
    const i = now ? out.findIndex((x) => parse(x)?.[1] === now[1]) : out.indexOf(m);
    if (i < 0) out.push(m); else if (now && Number(now[2]) > Number(parse(out[i])![2])) out[i] = m;
  }
  return out;
}

export const giftSenses = (c: Choices): string[] => [...new Set([...options(c).map((o) => o.sense).filter((s) => s !== undefined), ...gifts(c).flatMap((g) => g.senses ?? [])])];

/** Size and Hit Points of an ancestry whose members differ (awakened animal). */
export const pickedBody = (c: Choices): { size?: Size; hp?: number } => { const o = options(c).find((x) => x.size); return { size: o?.size, hp: o?.hp }; };

/** Land Speed before armor and bonuses, when a choice or feat replaces the ancestry's. */
export function landSpeed(c: Choices): { value: number; from: string } | undefined {
  const feat = featsAt(c, c.level).filter((f) => FEAT_GIFTS[f.name]?.land !== undefined).at(-1);
  if (feat) return { value: FEAT_GIFTS[feat.name].land!, from: `${feat.name} feat` };
  const p = activePicks(c).find((x) => listOption(x.def, x.value)?.land !== undefined);
  return p && { value: listOption(p.def, p.value)!.land!, from: `${p.ownerName} (${listOption(p.def, p.value)!.name})` };
}
