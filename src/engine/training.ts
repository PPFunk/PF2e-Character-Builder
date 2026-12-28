// Skills and Lores that feats train (tables in rules/featskills.ts and rules/archetypes.ts), and the picks that come
// with them: "one of these", "any skill", and a replacement for a skill the character already had.
import { LORES, TRAINS } from '../rules/archetypes';
import { FEAT_LORES, FEAT_TRAINS, HERITAGE_LORES, type LoreRule, type TrainRule } from '../rules/featskills';
import { isLorePick, picksForFeat, type PickDef } from '../rules/picks';
import type { Attribute, Rank, Skill } from '../rules/types';
import { optionOf, taken, TRADITION_SKILL, type Taken } from './archetypes';
import { backgroundLore, getHeritage, grantedFeatNames, grantedSkills, skillRanksAt, type Choices } from './character';
import { getDeity } from './deity';
import { remembered } from './memo';
import { pickLores, pickValue, temporaryPicks } from './picks';

export interface FeatTraining {
  slotKey: string; level: number; name: string;
  /** Trained without a choice. */
  skills: Skill[];
  /** Skills to choose. */
  defs: PickDef[];
  /** Given instead of a skill the character already had (Stonemason's Eye). */
  feats: string[];
  /** Skills chosen inside this feat that something before it already trains. */
  repeats: Skill[];
}

const rulesFor = (name: string): TrainRule[] => TRAINS[name] ?? FEAT_TRAINS[name] ?? [];
export const loreRule = (name: string): LoreRule | undefined => LORES[name] ?? FEAT_LORES[name];

/** The skills a fixed rule means for this character. */
function namedSkills(c: Choices, x: Taken, rule: Skill | 'sub' | 'deity' | 'tradition' | 'magiphage'): Skill[] {
  const o = optionOf(c, x.slot.key, x.feat);
  if (rule === 'sub') return o?.skills ?? [];
  if (rule === 'tradition') return o?.tradition ? [TRADITION_SKILL[o.tradition]] : [];
  if (rule === 'magiphage') { const t = pickValue(c, 'ancestry', 'magiphage'); return t ? [TRADITION_SKILL[t]] : []; }
  if (rule === 'deity') { const s = getDeity(c)?.skill; return s ? [s as Skill] : []; }
  return [rule];
}

/** What every feat trains, in the order they were taken, since each depends on what came before. */
export const featTraining = (c: Choices, upTo = c.level): FeatTraining[] => trainingUpTo(c, upTo);
const trainingUpTo = remembered((c: Choices, upTo: number): FeatTraining[] => {
  const known = new Set<Skill>([...grantedSkills(c), ...c.extraSkills]);
  return taken(c, upTo).map((x) => {
    const out: FeatTraining = { slotKey: x.slot.key, level: x.slot.level, name: x.feat.name, skills: [], defs: [], feats: [], repeats: [] };
    const free = (key: string, label: string) => out.defs.push({ key, label, pick: { kind: 'skill', trains: true } });
    const oneOf = (key: string, list: Skill[], full: boolean) => {
      if (full) free(key, `Skill of your choice (already trained in ${list.filter((s) => known.has(s)).join(' and ')})`);
      else out.defs.push({ key, label: 'Trained skill', pick: { kind: 'skill', trains: true, only: list } });
    };
    rulesFor(x.feat.name).forEach((r0, i) => {
      // A pistolero's skill is one of two.
      const rule: TrainRule = r0 === 'sub' && optionOf(c, x.slot.key, x.feat)?.id === 'way-pistolero' ? ['Deception', 'Intimidation'] : r0;
      if (rule === 'any') return free(`train-${i}`, 'Skill of your choice');
      if (Array.isArray(rule)) {
        const list = rule.flatMap((r) => (r === 'sub' ? namedSkills(c, x, r) : [r]));
        return oneOf(`train-${i}`, list, list.every((s) => known.has(s)));
      }
      if (typeof rule === 'object' && 'either' in rule) return oneOf(`train-${i}`, rule.either, rule.either.some((s) => known.has(s)));
      if (typeof rule === 'object') {
        if (!known.has(rule.only)) { out.skills.push(rule.only); known.add(rule.only); } else if (rule.feat) out.feats.push(rule.feat);
        return;
      }
      for (const s of namedSkills(c, x, rule)) {
        if (known.has(s)) free(`swap-${i}-${s}`, `Skill instead of ${s} (already trained)`);
        else { out.skills.push(s); known.add(s); }
      }
    });
    for (const d of [...picksForFeat(x.feat), ...out.defs]) {
      const v = d.pick.kind === 'skill' && d.pick.trains ? pickValue(c, x.slot.key, d.key) : undefined;
      if (!v || isLorePick(v)) continue;
      if (known.has(v as Skill)) out.repeats.push(v as Skill);
      known.add(v as Skill);
    }
    return out;
  });
});

/** Skills trained by feats without a choice (the choices are picks). */
export const featSkills = (c: Choices, upTo: number): Skill[] => featTraining(c, upTo).flatMap((x) => x.skills);

export interface LoreSkill { name: string; rank: Rank; why: string; /** Attribute it uses instead of Intelligence. */ attr?: Attribute; /** Only until the next daily preparations. */ temporary?: boolean }

const loreRank = (how: LoreRule['how'], level: number, ranks: Record<Skill, Rank>): Rank =>
  (Array.isArray(how) ? 1 + how.filter((n) => n <= level).length : how === 'up' ? 1 : how === 'additional' ? 1 + [3, 7, 15].filter((n) => n <= level).length : how !== 'trained' && ranks[how] >= 4 ? 2 : 1) as Rank;

/** Lores that get better by themselves: a commander's Warfare Lore and a thaumaturge's Esoteric Lore. */
export const classLores = (c: Choices, level: number): LoreSkill[] => {
  const rank = loreRank('additional', level, {} as Record<Skill, Rank>);
  if (c.classId === 'commander') return [{ name: 'Warfare Lore', rank, why: 'the commander class' }];
  if (c.classId === 'thaumaturge') return [{ name: 'Esoteric Lore', rank, why: 'the thaumaturge class', attr: 'cha' }];
  return [];
};

/** Every Lore skill of the character except ones trained for a day. The same Lore from two sources counts once, at its best rank. */
export function loreSkills(c: Choices, level = c.level, ranks = skillRanksAt(c, level)): LoreSkill[] {
  const out: LoreSkill[] = [];
  const add = (l: LoreSkill) => {
    const same = out.find((x) => x.name.toLowerCase() === l.name.toLowerCase());
    if (!same) out.push(l);
    else if (l.rank > same.rank) Object.assign(same, { rank: l.rank, why: l.why });
  };
  const bg = backgroundLore(c), h = getHeritage(c);
  if (bg) add({ name: bg, rank: 1, why: 'your background' });
  if (h && HERITAGE_LORES[h.id]) add({ name: HERITAGE_LORES[h.id], rank: 1, why: h.name });
  for (const l of classLores(c, level)) add(l);
  pickLores(c, level).forEach(add);
  // Feats that come with something else count too (an enigma bard's Bardic Lore).
  for (const name of new Set([...taken(c, level).map((x) => x.feat.name), ...grantedFeatNames(c)])) {
    const rule = loreRule(name);
    if (rule) for (const lore of rule.names) {
      const known = rule.how === 'up' && out.some((x) => x.name.toLowerCase() === lore.toLowerCase());
      add({ name: lore, rank: known ? 2 : loreRank(rule.how, level, ranks), why: name });
    }
  }
  return out;
}

/** Skills and Lores trained until the next daily preparations (Ancestral Longevity). They count on the sheet, but not for prerequisites. */
export function todaysSkills(c: Choices): { skills: { name: Skill; rank: Rank; why: string }[]; lores: LoreSkill[] } {
  const picks = temporaryPicks(c);
  return {
    skills: picks.flatMap((p) => (p.def.pick.kind === 'skill' ? [{ name: p.value as Skill, rank: p.def.pick.temporary!, why: p.ownerName }] : [])),
    lores: pickLores(c, c.level, true),
  };
}

/** What a feat trains without asking, in words: "Arcana, Nature and Elf Lore". */
export function trainingNote(c: Choices, slotKey: string): string {
  const t = featTraining(c).find((x) => x.slotKey === slotKey);
  if (!t) return '';
  const all = [...t.skills, ...(loreRule(t.name)?.names ?? [])];
  return all.length > 1 ? `${all.slice(0, -1).join(', ')} and ${all.at(-1)}` : all[0] ?? '';
}
