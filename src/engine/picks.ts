// Choices inside abilities and feats (see rules/picks.ts): which ones a character has, what was picked,
// and what the picks do to the rest of the character. Picks are saved in Choices.picks as
// "<owner>/<key>" → value, where the owner is a feat slot key, "sub:<option id>", "heritage:<id>" or "class".
import { APPRENTICE_SOLAR_TRAITS, CLASS_PICKS, HERITAGE_PICKS, SUBCLASS_PICKS, picksForFeat, type PickDef, type PickOption } from '../rules/picks';
import { items as ALL_ITEMS, spells as ALL_SPELLS } from '../rules/all';
import { ancestries } from '../rules/pf2e';
import { bookOn, isSf } from '../rules/sources';
import { skillsFor, type FeatDef, type Rank, type Skill, type SpellDef } from '../rules/types';
import type { Choices, FeatSlot } from './character';
import { featSlots, getClass, getFeat, getHeritage, getSubclasses, profsAt, skillRanksAt } from './character';
import { casterOf } from './spells';
import { apprenticeOf } from './optional';
import { deityPickOptions, deityInnateSpells } from './deity';
import { archetypeInnateSpells, characterPicks } from './archetypes';
import { subclassGroups } from '../rules/subclasses';

export interface PickSource { owner: string; ownerName: string; level: number; defs: PickDef[] }
export interface ActivePick { owner: string; ownerName: string; def: PickDef; level: number; value: string }

export const pickKey = (owner: string, key: string) => `${owner}/${key}`;
export const pickValue = (c: Choices, owner: string, key: string): string | undefined => c.picks?.[pickKey(owner, key)] || undefined;

/** Everything a feat in a slot asks for: its listed picks, plus ones that depend on the character (a skill to replace one already trained). */
export const featPicks = (c: Choices, slot: FeatSlot, f: FeatDef | undefined): PickDef[] => (f ? [...picksForFeat(f), ...characterPicks(c, slot, f)] : []);

/** Everything on this character that asks for a choice, up to a level. Class feature picks unlock at their level. */
export function pickSources(c: Choices, upTo = c.level): PickSource[] {
  const out: PickSource[] = [];
  const h = getHeritage(c);
  if (h && HERITAGE_PICKS[h.id]) out.push({ owner: `heritage:${h.id}`, ownerName: h.name, level: 1, defs: HERITAGE_PICKS[h.id] });
  for (const o of getSubclasses(c)) if (SUBCLASS_PICKS[o.id]) out.push({ owner: `sub:${o.id}`, ownerName: o.name, level: 1, defs: SUBCLASS_PICKS[o.id] });
  const cls = getClass(c);
  if (cls && CLASS_PICKS[cls.id]) out.push({ owner: 'class', ownerName: cls.name, level: 1, defs: CLASS_PICKS[cls.id] });
  for (const slot of featSlots(c, upTo)) {
    const f = getFeat(c.feats[slot.key]);
    const defs = featPicks(c, slot, f);
    if (f && defs.length) out.push({ owner: slot.key, ownerName: f.name, level: slot.level, defs });
  }
  return out.map((s) => ({ ...s, defs: s.defs.filter((d) => (d.level ?? s.level) <= upTo) })).filter((s) => s.defs.length);
}

/** Picks that have a value, up to a level. */
export function activePicks(c: Choices, upTo = c.level): ActivePick[] {
  return pickSources(c, upTo).flatMap((s) => s.defs.map((def) => ({ owner: s.owner, ownerName: s.ownerName, def, level: def.level ?? s.level, value: pickValue(c, s.owner, def.key) ?? '' })))
    .filter((p) => p.value);
}

export function listOption(def: PickDef, value: string | undefined): PickOption | undefined {
  return def.pick.kind === 'list' ? def.pick.options.find((o) => o.id === value) : undefined;
}

/** What still needs choosing, for the "Not finished yet" list: subclass picks, or heritage picks, or the rest (feats and class features). */
export function pickProblems(c: Choices, which: 'heritage' | 'subclass' | 'other'): string[] {
  const out: string[] = [];
  for (const s of pickSources(c)) for (const d of s.defs) {
    if (s.owner.startsWith('heritage:') !== (which === 'heritage')) continue;
    // Subclass step: subclass picks and 1st-level class picks (devotion spell, solar weapon).
    const onSubclassStep = s.owner.startsWith('sub:') || (s.owner === 'class' && (d.level ?? 1) === 1);
    if (which !== 'heritage' && onSubclassStep !== (which === 'subclass')) continue;
    if (d.pick.kind === 'feat') continue; // nested feat slots are counted with the other feats
    if (d.optional) continue;
    if (!pickValue(c, s.owner, d.key)) out.push(`${s.ownerName}: choose ${d.label.replace(/^[^:]*: /, '').toLowerCase()}.`);
  }
  // Solar weapon: Reach and Two-Hand use up both trait choices.
  if (which === 'subclass' && getClass(c)?.id === 'solarian') {
    const t = [pickValue(c, 'class', 'solar-trait-1'), pickValue(c, 'class', 'solar-trait-2')].filter(Boolean) as string[];
    if (t.length === 2 && t.some((x) => x === 'Reach' || x.startsWith('Two-Hand'))) out.push('Solar weapon: Reach and Two-Hand count as both traits, so leave the other trait empty.');
    if (t.length === 2 && t[0] === t[1]) out.push('Solar weapon: pick two different traits.');
  }
  return out;
}

/** The solarian's solar weapon with the picked damage type, traits and group. */
export function solarWeapon(c: Choices): { name: string; damage: string; traits: string[]; category: string; group?: string } {
  const type = pickValue(c, 'class', 'solar-damage') ?? 'Modular';
  let traits = [pickValue(c, 'class', 'solar-trait-1'), pickValue(c, 'class', 'solar-trait-2')].filter(Boolean) as string[];
  // Apprentices get one trait, so not Reach or Two-Hand, which count as two.
  if (apprenticeOf(c)) traits = traits.filter((t) => APPRENTICE_SOLAR_TRAITS.some((x) => x.id === t)).slice(0, 1);
  return { name: 'Solar weapon', damage: `1d8 ${type}`, traits: ['Attuned', 'Solarian', ...traits], category: 'Martial', group: pickValue(c, 'class', 'solar-group') };
}

// ---------- What picks do ----------

/** Skills trained by picks (Skill Training, Natural Skill, Hold Mark...). */
export function pickTrainedSkills(c: Choices, upTo = c.level): Skill[] {
  const out: Skill[] = [];
  for (const p of activePicks(c, upTo)) {
    if (p.def.pick.kind === 'skill' && p.def.pick.trains) out.push(p.value as Skill);
    const o = listOption(p.def, p.value);
    if (o?.trains) out.push(o.trains);
  }
  return out;
}

/** Lore skills named in picks, with their rank at a level (Additional Lore adds increases at 3rd, 7th and 15th). */
export function pickLores(c: Choices, level = c.level): { name: string; rank: Rank; why: string }[] {
  const fromLists = activePicks(c, level).map((p) => ({ p, o: listOption(p.def, p.value) })).filter((x) => x.o?.lore)
    .map(({ p, o }) => ({ name: o!.lore!, rank: 1 as Rank, why: p.ownerName }));
  return [...fromLists, ...activePicks(c, level).filter((p) => p.def.pick.kind === 'lore').map((p) => {
    const inc = p.def.pick.kind === 'lore' ? (p.def.pick.increases ?? []).filter((L) => L <= level).length : 0;
    const name = /lore$/i.test(p.value.trim()) ? p.value.trim() : `${p.value.trim()} Lore`;
    return { name, rank: Math.min(4, 1 + inc) as Rank, why: p.ownerName };
  })];
}

/** Skills (or Lore names) with Assurance. */
export const assuranceSkills = (c: Choices): string[] => activePicks(c).filter((p) => p.ownerName === 'Assurance').map((p) => p.value);

/** Ranks that picks give saves and Perception (Canny Acumen, monk paths to perfection). */
export function pickSaveRanks(c: Choices, level: number): Partial<Record<'fortitude' | 'reflex' | 'will' | 'perception', Rank>> {
  const out: Partial<Record<string, Rank>> = {};
  for (const p of activePicks(c, level)) {
    if (p.def.pick.kind !== 'save') continue;
    const rank = (p.def.pick.at ?? []).filter((x) => x.level <= level).reduce((r, x) => Math.max(r, x.rank), p.def.pick.rank) as Rank;
    out[p.value] = Math.max(out[p.value] ?? 0, rank) as Rank;
  }
  return out;
}

/** Weapon groups with a better rank from picks: fighter weapon mastery / legend, Advanced Weapon Training. */
export function pickedGroups(c: Choices): { mastery?: string; legend?: string; advanced: string[] } {
  const ps = activePicks(c);
  return {
    mastery: ps.find((p) => p.owner === 'class' && p.def.key === 'mastery')?.value,
    legend: ps.find((p) => p.owner === 'class' && p.def.key === 'legend')?.value,
    advanced: ps.filter((p) => p.ownerName === 'Advanced Weapon Training').map((p) => p.value),
  };
}

/** Unarmed attacks gained from picks (animal instinct, Brutal Anatomy...). */
export function pickStrikes(c: Choices): { name: string; damage: string; traits: string[]; rage?: boolean; from: string }[] {
  return activePicks(c).flatMap((p) => (listOption(p.def, p.value)?.strikes ?? []).map((s) => ({ ...s, from: `${p.ownerName}: ${listOption(p.def, p.value)!.name}` })));
}

export const pickMovement = (c: Choices): string[] => activePicks(c).map((p) => listOption(p.def, p.value)?.movement).filter((m): m is string => Boolean(m));
export const pickSpeed = (c: Choices): { label: string; value: number }[] =>
  activePicks(c).map((p) => ({ o: listOption(p.def, p.value), p })).filter((x) => x.o?.speed).map((x) => ({ label: x.o!.name, value: x.o!.speed! }));

/** Draconic rage damage type from the dragon instinct pick. */
export const dragonDamageType = (c: Choices): string | undefined => {
  const p = activePicks(c).find((x) => x.def.key === 'dragon');
  return p ? listOption(p.def, p.value)?.damageType : undefined;
};

/** Extra ancestries whose feats this character can take (Adopted Ancestry). */
export const adoptedAncestries = (c: Choices): string[] =>
  activePicks(c).filter((p) => p.def.pick.kind === 'ancestry').map((p) => ancestries.find((a) => a.id === p.value)?.name).filter((n): n is string => Boolean(n));

/** Short text for a pick's value, for the sheet. */
export function pickLabel(c: Choices, p: ActivePick): string {
  switch (p.def.pick.kind) {
    case 'list': return listOption(p.def, p.value)?.name ?? p.value;
    case 'ancestry': return ancestries.find((a) => a.id === p.value)?.name ?? p.value;
    case 'spell': return ALL_SPELLS.find((s) => s.id === p.value)?.name ?? p.value;
    case 'save': return p.value[0].toUpperCase() + p.value.slice(1);
    case 'feat': return getFeat(c.feats[p.value])?.name ?? '';
    case 'subclass': return subclassOptions(p.def).find((o) => o.id === p.value)?.name ?? p.value;
    default: return p.value;
  }
}

/** Each feat or ability with its picks in words: "Assurance: Athletics". */
export function pickSummary(c: Choices): { owner: string; ownerName: string; text: string }[] {
  const by = new Map<string, { owner: string; ownerName: string; parts: string[] }>();
  for (const p of activePicks(c)) {
    if (p.def.pick.kind === 'feat') continue;
    const e = by.get(p.owner) ?? { owner: p.owner, ownerName: p.ownerName, parts: [] };
    e.parts.push(pickLabel(c, p));
    by.set(p.owner, e);
  }
  return [...by.values()].map((e) => ({ owner: e.owner, ownerName: e.ownerName, text: e.parts.join(', ') }));
}

// ---------- Options for each picker ----------

/** Options of the class a dedication feat belongs to (muses, bloodlines, instincts...). */
const subclassOptions = (def: PickDef) => {
  const pk = def.pick;
  return pk.kind === 'subclass' ? subclassGroups(pk.classId).find((g) => g.id === pk.group)?.options ?? [] : [];
};

const TRADITIONS = ['Arcane', 'Divine', 'Occult', 'Primal'];

/** Options for a picker. Skills are limited to what makes sense (Assurance: skills you're trained in). */
export function pickOptions(c: Choices, owner: string, def: PickDef): { id: string; name: string; note?: string; disabled?: boolean }[] {
  const pk = def.pick;
  switch (pk.kind) {
    case 'skill': {
      const ranks = skillRanksAt(c, c.level);
      const list = pk.only ?? skillsFor(isSf(c.sources));
      const own = pickValue(c, owner, def.key);
      return list.map((s) => {
        const blocked = pk.need ? ranks[s] < (pk.need === 'expert' ? 2 : 1) : pk.trains ? ranks[s] >= 1 && s !== own : false;
        return { id: s, name: s, note: pk.need ? (blocked ? `not ${pk.need}` : undefined) : pk.trains && ranks[s] && s !== own ? 'already trained' : undefined, disabled: blocked && !(pk.need && s === own) };
      });
    }
    case 'save': {
      const prev = (keys?: string[]) => (keys ?? []).map((k) => pickValue(c, owner, k)).filter(Boolean) as string[];
      const all = ['fortitude', 'reflex', 'will', ...(pk.perception ? ['perception'] : [])];
      const from = pk.from ? prev(pk.from) : null;
      const not = prev(pk.notFrom);
      const now = profsAt(c, c.level);
      const low = (s: string) => Boolean(pk.need && now[s as 'will'] < pk.need);
      return all.map((s) => ({ id: s, name: s[0].toUpperCase() + s.slice(1), disabled: (from ? !from.includes(s) : false) || not.includes(s) || low(s) }));
    }
    case 'list': return pk.options;
    case 'subclass': return subclassOptions(def).map((o) => ({ id: o.id, name: o.name, note: o.tradition ?? undefined }));
    case 'group': {
      const groups = [...new Set(ALL_ITEMS.filter((i) => i.kind === 'weapon' && i.group && bookOn(c.sources, i.source)).map((i) => i.group!))];
      if (!groups.includes('Brawling')) groups.push('Brawling');
      return groups.sort().map((g) => ({ id: g, name: g }));
    }
    case 'ancestry': return ancestries.filter((a) => bookOn(c.sources, a.source) && a.id !== c.ancestryId).map((a) => ({ id: a.id, name: a.name }));
    case 'deity': return deityPickOptions(c, pk.what, activePicks(c).filter((p) => p.def.pick.kind === 'deity' && p.def.pick.what === pk.what && !(p.owner === owner && p.def.key === def.key)).map((p) => p.value));
    case 'spell': return spellOptions(c, owner, def).map((s) => ({ id: s.id, name: s.name, note: s.type === 'Cantrip' ? `${s.traditions.join(', ')} cantrip` : `rank ${s.rank}, ${s.traditions.join(', ')}` }));
    default: return [];
  }
}

export function spellOptions(c: Choices, owner: string, def: PickDef): SpellDef[] {
  const pk = def.pick;
  if (pk.kind !== 'spell') return [];
  let trads: string[];
  if (pk.traditionFrom) { const t = pickValue(c, owner, pk.traditionFrom); trads = t ? [t] : []; }
  else if (pk.traditions === 'other') { const own = casterOf(c)?.tradition; trads = TRADITIONS.filter((t) => t !== own); }
  else trads = pk.traditions;
  if (pk.only) return pk.only.map((n) => ALL_SPELLS.find((s) => s.name === n && bookOn(c.sources, s.source))).filter((s): s is SpellDef => Boolean(s));
  return ALL_SPELLS.filter((s) => bookOn(c.sources, s.source) && s.rarity === 'common' && s.traditions.some((t) => trads.includes(t))
    && (pk.ranks.includes(0) ? s.type === 'Cantrip' || (pk.ranks.some((r) => r > 0) && s.type === 'Spell' && pk.ranks.includes(s.rank)) : s.type === 'Spell' && pk.ranks.includes(s.rank)))
    .sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name));
}

/** Spells from picks: innate spells from ancestry feats and cantrips from Adapted Cantrip. */
export function pickedSpells(c: Choices): { spell: SpellDef; why: string; innate: boolean; perDay?: number; tradition: string; castRank?: number }[] {
  const out: { spell: SpellDef; why: string; innate: boolean; perDay?: number; tradition: string; castRank?: number }[] = [...deityInnateSpells(c), ...archetypeInnateSpells(c)];
  for (const p of activePicks(c)) {
    if (p.def.pick.kind !== 'spell') continue;
    const spell = ALL_SPELLS.find((s) => s.id === p.value);
    if (!spell) continue;
    const from = p.def.pick.traditionFrom ? pickValue(c, p.owner, p.def.pick.traditionFrom) : undefined;
    const trad = from ?? (Array.isArray(p.def.pick.traditions) && p.def.pick.traditions.length === 1 ? p.def.pick.traditions[0] : spell.traditions[0]);
    out.push({ spell, why: p.ownerName, innate: Boolean(p.def.pick.innate), perDay: p.def.pick.perDay, tradition: trad });
  }
  return out;
}

/** Spells added to the repertoire by list picks (Xenodruid Bond), up to a spell rank. */
export function pickRepertoireSpells(c: Choices, topRank: number): { name: string; why: string }[] {
  return activePicks(c).flatMap((p) => {
    const o = listOption(p.def, p.value);
    return Object.entries(o?.spells ?? {}).filter(([r]) => Number(r) <= topRank).map(([, name]) => ({ name, why: `${p.ownerName} (${o!.name})` }));
  });
}
