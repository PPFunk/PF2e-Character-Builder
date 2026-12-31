// Choices inside abilities and feats (see rules/picks.ts): which ones a character has, what was picked,
// and what the picks do to the rest of the character. Picks are saved in Choices.picks as
// "<owner>/<key>" → value, where the owner is a feat slot key, "sub:<option id>", "ancestry", "heritage" or "class".
import { classChoices, INNOVATION_WEAPON } from '../rules/classchoices';
import { ANCESTRY_PICKS, APPRENTICE_SOLAR_TRAITS, CLASS_PICKS, ELEMENT_LESSON_SPELL, HERITAGE_PICKS, SUBCLASS_PICKS, isLorePick, loreName, LORE_PICK, picksForFeat, TWIN_SOLAR_TRAITS, type PickDef, type PickOption, type SpellPick, type SpellSource } from '../rules/picks';
import { items as ALL_ITEMS, spells as ALL_SPELLS } from '../rules/all';
import { ancestries } from '../rules/pf2e';
import { bookOn, isSf } from '../rules/sources';
import { skillsFor, type FeatDef, type Rank, type Skill, type SpellDef } from '../rules/types';
import type { Choices, FeatSlot } from './character';
import { featFitsSlot, featSlots, getAncestry, getClass, getFeat, getHeritage, getSubclasses, profsAt, skillRanksAt } from './character';
import { archetypeSpellSlots, casterOf, grantedSpells, highestRank, spellByName, spellSlots } from './spells';
import { apprenticeOf } from './optional';
import { deityPickOptions, deityInnateSpells } from './deity';
import { archetypeFocusSpells, archetypeInnateSpells, archetypeOfOwner, castings, characterPicks, firstFocusSpell, subclassFor, type Casting } from './archetypes';
import { featTraining } from './training';
import { DOMAINS_LIST, getDomain } from '../rules/deities';
import { optionOn, subclassGroups, type SubclassOption } from '../rules/subclasses';
import { maxSkillRank } from '../rules/progression';
import { trainedInMartial, weaponPickOptions } from './weaponpicks';

export interface PickSource { owner: string; ownerName: string; level: number; defs: PickDef[] }
export interface ActivePick { owner: string; ownerName: string; def: PickDef; level: number; value: string }

export const pickKey = (owner: string, key: string) => `${owner}/${key}`;
export const pickValue = (c: Choices, owner: string, key: string): string | undefined => c.picks?.[pickKey(owner, key)] || undefined;

/** Everything a feat in a slot asks for: its listed picks, plus ones that depend on the character (a skill to replace one already trained). */
export const featPicks = (c: Choices, slot: FeatSlot, f: FeatDef | undefined): PickDef[] => (f ? [...picksForFeat(f), ...characterPicks(c, slot, f),
  ...(pickValue(c, slot.key, 'lesson') === 'elements' ? [ELEMENT_LESSON_SPELL] : []),
  ...(f.name === 'Inventor Dedication' && pickValue(c, slot.key, 'sub') === 'innovation-weapon' ? [INNOVATION_WEAPON] : []),
  // The feat trains martial weapons first, and an advanced one only if you already had those.
  ...(f.name === 'Weapon Proficiency' && trainedInMartial(c, slot.key) ? [ADVANCED_WEAPON] : [])] : []);
const ADVANCED_WEAPON: PickDef = { key: 'weapon', label: 'Advanced weapon', pick: { kind: 'weapon', categories: ['Advanced'], effect: 'trained' } };
const twinWeapons = (c: Choices) => Object.values(c.feats).some((id) => getFeat(id)?.name === 'Twin Weapons');

/** The choices that come with the character's class, at every level. Some depend on earlier ones (a kineticist's elements). */
export const classPicks = (c: Choices): PickDef[] =>
  [...(CLASS_PICKS[c.classId ?? ''] ?? []).map((d): PickDef => (d.key.startsWith('solar-trait') && d.pick.kind === 'list' && twinWeapons(c) ? { ...d, pick: { ...d.pick, options: TWIN_SOLAR_TRAITS } } : d)), ...classChoices(c.classId ?? '', { value: (key) => pickValue(c, 'class', key), subclass: c.subclass ?? {} })];

/** Leaves out class choices, and the feats that came with them, that no longer exist or fit after another choice changed. */
export function pruneClassPicks(c: Choices): Partial<Choices> {
  let now = c;
  // One choice can hang on another, so go round until nothing changes.
  for (;;) {
    const defs = new Map(classPicks(now).map((d) => [d.key, d]));
    const keep = (k: string, v: string) => { const d = defs.get(k.slice('class/'.length)); return Boolean(d && (d.pick.kind !== 'list' || d.pick.options.some((o) => o.id === v))); };
    const picks = Object.fromEntries(Object.entries(now.picks ?? {}).filter(([k, v]) => !k.startsWith('class/') || keep(k, v)));
    const slots = new Map(featSlots({ ...now, picks }, 20).map((s) => [s.key, s]));
    const feats = Object.fromEntries(Object.entries(now.feats).filter(([k, id]) => {
      if (!k.startsWith('class>')) return true;
      const slot = slots.get(k), f = getFeat(id);
      return slot && f && featFitsSlot({ ...now, picks }, f, slot);
    }));
    const same = Object.keys(picks).length === Object.keys(now.picks ?? {}).length && Object.keys(feats).length === Object.keys(now.feats).length;
    if (same) return { picks: now.picks, feats: now.feats };
    now = { ...now, picks, feats };
  }
}

/** Everything on this character that asks for a choice, up to a level. Class feature picks unlock at their level. */
export function pickSources(c: Choices, upTo = c.level): PickSource[] {
  const out: PickSource[] = [];
  const a = getAncestry(c);
  if (a && ANCESTRY_PICKS[a.id]) out.push({ owner: 'ancestry', ownerName: a.name, level: 0, defs: ANCESTRY_PICKS[a.id] });
  const h = getHeritage(c);
  if (h && HERITAGE_PICKS[h.id]) out.push({ owner: 'heritage', ownerName: h.name, level: 0, defs: HERITAGE_PICKS[h.id] });
  for (const o of getSubclasses(c)) if (SUBCLASS_PICKS[o.id]) out.push({ owner: `sub:${o.id}`, ownerName: o.name, level: 1, defs: SUBCLASS_PICKS[o.id] });
  const cls = getClass(c);
  const own = classPicks(c);
  if (cls && own.length) out.push({ owner: 'class', ownerName: cls.name, level: 1, defs: own });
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
    .filter((p) => p.value.replace(LORE_PICK, '').trim());
}

export function listOption(def: PickDef, value: string | undefined): PickOption | undefined {
  return def.pick.kind === 'list' ? def.pick.options.find((o) => o.id === value) : undefined;
}

/** What still needs choosing, for the "Not finished yet" list: ancestry picks, heritage picks, subclass picks, or the rest (feats and class features). */
export function pickProblems(c: Choices, which: 'ancestry' | 'heritage' | 'subclass' | 'other'): string[] {
  const out: string[] = [];
  for (const s of pickSources(c)) for (const d of s.defs) {
    // Subclass step: subclass picks and 1st-level class picks (devotion spell, solar weapon).
    const onSubclassStep = s.owner.startsWith('sub:') || (s.owner === 'class' && (d.level ?? 1) === 1);
    if ((s.owner === 'ancestry' || s.owner === 'heritage' ? s.owner : onSubclassStep ? 'subclass' : 'other') !== which) continue;
    if (d.pick.kind === 'feat') continue; // nested feat slots are counted with the other feats
    if (d.optional) continue;
    if (!pickValue(c, s.owner, d.key)?.replace(LORE_PICK, '').trim()) out.push(`${s.ownerName}: choose ${d.label.replace(/^[^:]*: /, '').toLowerCase()}.`);
  }
  // A skill chosen in a feat that the class, background or an earlier feat trains as well.
  if (which === 'other') for (const t of featTraining(c)) for (const s of t.repeats) out.push(`${t.name}: you are already trained in ${s}, so choose another skill.`);
  // Solar weapon: Reach and Two-Hand use up both trait choices.
  if (getClass(c)?.id === 'solarian') for (const owner of which === 'subclass' ? ['class'] : which === 'other' ? twinSlots(c) : []) {
    const t = [pickValue(c, owner, 'solar-trait-1'), pickValue(c, owner, 'solar-trait-2')].filter(Boolean) as string[];
    if (t.length === 2 && t.some((x) => x === 'Reach' || x.startsWith('Two-Hand'))) out.push('Solar weapon: Reach and Two-Hand count as both traits, so leave the other trait empty.');
    if (t.length === 2 && t[0] === t[1]) out.push('Solar weapon: pick two different traits.');
  }
  return out;
}

/** The slots Twin Weapons is in. */
const twinSlots = (c: Choices): string[] => featSlots(c).filter((s) => getFeat(c.feats[s.key])?.name === 'Twin Weapons').map((s) => s.key);
/** The second solar weapon of Twin Weapons, once its damage is picked. */
export const secondSolarWeapon = (c: Choices) => twinSlots(c).filter((owner) => pickValue(c, owner, 'solar-damage')).map((owner) => solarWeapon(c, owner, 'Solar weapon (second)'));

/** The solarian's solar weapon with the picked damage type, traits and group. */
export function solarWeapon(c: Choices, owner = 'class', name = 'Solar weapon'): { name: string; damage: string; traits: string[]; category: string; group?: string } {
  const type = pickValue(c, owner, 'solar-damage') ?? 'Modular';
  let traits = [pickValue(c, owner, 'solar-trait-1'), pickValue(c, owner, 'solar-trait-2')].filter(Boolean) as string[];
  // Apprentices get one trait, so not Reach or Two-Hand, which count as two.
  if (apprenticeOf(c)) traits = traits.filter((t) => APPRENTICE_SOLAR_TRAITS.some((x) => x.id === t)).slice(0, 1);
  return { name, damage: `1d8 ${type}`, traits: ['Attuned', 'Solarian', ...traits], category: 'Martial', group: pickValue(c, owner, 'solar-group') };
}

// ---------- What picks do ----------

/** Skills trained by picks (Skill Training, Natural Skill, Hold Mark...). */
export function pickTrainedSkills(c: Choices, upTo = c.level): Skill[] {
  const out: Skill[] = [];
  for (const p of activePicks(c, upTo)) {
    if (p.def.pick.kind === 'skill' && p.def.pick.trains && !isLorePick(p.value)) out.push(p.value as Skill);
    const o = listOption(p.def, p.value);
    if (o?.trains) out.push(o.trains);
  }
  return out;
}

/** Lore skills chosen in picks, with their rank at a level (Additional Lore adds increases at 3rd, 7th and 15th). `today` = only the ones that last a day. */
export function pickLores(c: Choices, level = c.level, today = false): { name: string; rank: Rank; why: string; temporary?: boolean }[] {
  return activePicks(c, level).flatMap((p) => {
    const pk = p.def.pick, o = listOption(p.def, p.value);
    if (o?.lores) {
      // An apparition's Lores get better at 8th and 16th level.
      const rank = 1 + [8, 16].filter((L) => L <= level).length as Rank;
      return today ? [] : o.lores.map((name) => ({ name, rank, why: o.name }));
    }
    const daily = pk.kind === 'lore' && Boolean(pk.temporary);
    const name = o?.lore ?? (pk.kind === 'lore' || (pk.kind === 'skill' && isLorePick(p.value)) ? loreName(p.value) : null);
    if (!name || daily !== today) return [];
    const increases = (pk.kind === 'lore' ? pk.increases : o?.loreIncreases) ?? [];
    return [{ name, rank: Math.min(4, 1 + increases.filter((L) => L <= level).length) as Rank, why: p.ownerName, ...(daily ? { temporary: true } : {}) }];
  });
}

/** Skills and Lores picked for one day (Ancestral Longevity, Stellar Nomad). */
export const temporaryPicks = (c: Choices): ActivePick[] => activePicks(c).filter((p) => (p.def.pick.kind === 'skill' || p.def.pick.kind === 'lore') && p.def.pick.temporary);

/** Skills (or Lore names) with Assurance. */
export const assuranceSkills = (c: Choices): string[] => activePicks(c).flatMap((p) => (p.ownerName === 'Assurance' ? [p.value]
  : ['Gnome Obsession', 'Fixation'].includes(p.ownerName) ? [loreName(p.value)] : []));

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

/** Feats gained by picks (a skill junction's Hefty Hauler). */
export const pickFeats = (c: Choices): string[] => activePicks(c).flatMap((p) => listOption(p.def, p.value)?.feats ?? []);

/** Picked options that are used in play: tactics and ikons, for the Actions tab. */
export const pickedActions = (c: Choices): PickOption[] => activePicks(c).map((p) => listOption(p.def, p.value)).filter((o): o is PickOption => Boolean(o?.action));

/** Unarmed attacks gained from picks (animal instinct, Brutal Anatomy...). */
export function pickStrikes(c: Choices): { name: string; damage: string; traits: string[]; rage?: boolean; from: string }[] {
  return activePicks(c).flatMap((p) => (listOption(p.def, p.value)?.strikes ?? []).map((s) => ({ ...s, from: `${p.ownerName}: ${listOption(p.def, p.value)!.name}` })));
}

export const pickMovement = (c: Choices): string[] => activePicks(c).map((p) => listOption(p.def, p.value)?.movement).filter((m): m is string => Boolean(m));
export const pickSpeed = (c: Choices): { label: string; value: number }[] =>
  activePicks(c).map((p) => ({ o: listOption(p.def, p.value), p })).filter((x) => x.o?.speed).map((x) => ({ label: x.o!.name, value: x.o!.speed! }));

/** Draconic rage damage type from the dragon instinct pick. */
export const dragonDamageType = (c: Choices): string | undefined => {
  const p = activePicks(c).find((x) => x.def.key === 'dragon' || x.def.key === 'rage-element');
  return p ? listOption(p.def, p.value)?.damageType : undefined;
};

/** Extra ancestries whose feats this character can take (Adopted Ancestry). */
export const adoptedAncestries = (c: Choices): string[] =>
  activePicks(c).filter((p) => p.def.pick.kind === 'ancestry').map((p) => ancestries.find((a) => a.id === p.value)?.name).filter((n): n is string => Boolean(n));

/** Short text for a pick's value, for the sheet. */
export function pickLabel(c: Choices, p: ActivePick): string {
  switch (p.def.pick.kind) {
    case 'list': return listOption(p.def, p.value)?.name ?? p.value;
    case 'skill': return isLorePick(p.value) ? loreName(p.value) : p.value;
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
const subclassOptions = (def: PickDef, sources?: string[]) => {
  const pk = def.pick;
  return pk.kind === 'subclass' ? (subclassGroups(pk.classId).find((g) => g.id === pk.group)?.options ?? []).filter((o) => !sources || optionOn(sources, o)) : [];
};

const TRADITIONS = ['Arcane', 'Divine', 'Occult', 'Primal'];

/** Options for a picker. Skills are limited to what makes sense (Assurance: skills you're trained in). */
export function pickOptions(c: Choices, owner: string, def: PickDef): { id: string; name: string; note?: string; disabled?: boolean; text?: string; url?: string; /** Heading in the drop-down. */ group?: string }[] {
  const pk = def.pick;
  switch (pk.kind) {
    case 'skill': {
      const ranks = skillRanksAt(c, c.level);
      const own = pickValue(c, owner, def.key);
      // Every skill on offer already trained by something else: any other skill instead, so the choice never gets stuck.
      const only = pk.trains && pk.only?.every((s) => s !== own && ranks[s] >= 1) ? undefined : pk.only;
      const list = only ?? skillsFor(isSf(c.sources));
      if (pk.increase) return list.map((s) => ({ id: s, name: s, note: ['untrained', 'trained', 'expert', 'master', 'legendary'][ranks[s]], disabled: s !== own && ranks[s] >= maxSkillRank(def.level ?? c.level) }));
      if (pk.temporary) return list.map((s) => ({ id: s, name: s, disabled: ranks[s] !== pk.temporary! - 1, note: ranks[s] >= pk.temporary! ? `already ${pk.temporary === 1 ? 'trained' : 'expert'}` : ranks[s] < pk.temporary! - 1 ? 'not trained' : undefined }));
      const options = list.map((s) => {
        const blocked = pk.need ? ranks[s] < (pk.need === 'expert' ? 2 : 1) : pk.trains ? ranks[s] >= 1 && s !== own : false;
        return { id: s, name: s, note: pk.need ? (blocked ? `not ${pk.need}` : undefined) : pk.trains && ranks[s] && s !== own ? 'already trained' : undefined, disabled: blocked && !(pk.need && s === own) };
      });
      return pk.trains && !only ? [...options, { id: LORE_PICK, name: 'A Lore skill you name' }] : options;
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
    case 'list': {
      const others = pk.distinct ? pickSources(c, 20).filter((s) => s.owner === owner).flatMap((s) => s.defs).filter((d) => d.key !== def.key && d.pick.kind === 'list' && d.pick.distinct === pk.distinct).map((d) => pickValue(c, owner, d.key)) : [];
      return pk.options.filter((o) => optionOn(c.sources, o)).map((o) => ({ ...o, disabled: others.includes(o.id) }));
    }
    case 'subclass': return subclassOptions(def, c.sources ?? []).map((o) => ({ id: o.id, name: o.name, note: o.tradition ?? undefined }));
    case 'group': {
      const groups = [...new Set(ALL_ITEMS.filter((i) => i.kind === 'weapon' && i.group && bookOn(c.sources, i.source)).map((i) => i.group!))];
      if (!groups.includes('Brawling')) groups.push('Brawling');
      return groups.sort().map((g) => ({ id: g, name: g }));
    }
    case 'weapon': return weaponPickOptions(c, owner, def.key, pk);
    case 'ancestry': return ancestries.filter((a) => bookOn(c.sources, a.source) && a.id !== c.ancestryId).map((a) => ({ id: a.id, name: a.name }));
    case 'deity': return deityPickOptions(c, pk.what, activePicks(c).filter((p) => p.def.pick.kind === 'deity' && p.def.pick.what === pk.what && !(p.owner === owner && p.def.key === def.key)).map((p) => p.value));
    case 'spell': { const taken = spellTaken(c, owner, def); return spellOptions(c, owner, def).map((s) => ({ id: s.id, name: s.name, note: taken(s), disabled: Boolean(taken(s)) })); }
    default: return [];
  }
}

/** The class or archetype a feat's extra spells belong to: its list, the best rank it casts, and whether it has a repertoire. */
function spellHome(c: Choices, owner: string): { tradition: string | null; top: number; spontaneous: boolean; casting?: Casting } | null {
  const name = archetypeOfOwner(c, owner);
  const casting = name ? castings(c).find((x) => x.name === name) : undefined;
  if (casting) return { tradition: casting.tradition, top: Math.max(0, ...Object.keys(casting.slots).map(Number)), spontaneous: casting.spontaneous, casting };
  const own = casterOf(c);
  return own && !own.focusOnly ? { tradition: own.tradition, top: highestRank(c.level), spontaneous: own.spontaneous } : null;
}

const named = (names: (string | null | undefined)[]): SpellDef[] => [...new Set(names)].map((n) => (n ? spellByName(n) : undefined)).filter((s): s is SpellDef => Boolean(s));
/** Focus spells written in a mystery ("**Advanced Revelation Spell** X") or connection ("- Advanced: X"). */
const focusIn = (o: SubclassOption, which: 'Initial' | 'Advanced') =>
  o.text.match(new RegExp(`\\*\\*${which} Revelation Spell\\*\\* ([^\\n]+)|- ${which}: ([^\\n]+)`))?.slice(1).find(Boolean)?.trim();
const optionsOf = (classId: string) => subclassGroups(classId)[0]?.options ?? [];
/** The character's own mystery, connection or order, from their class or its archetype. */
const ownOption = (c: Choices, classId: string) => (getClass(c)?.id === classId ? getSubclasses(c).find((o) => optionsOf(classId).some((x) => x.id === o.id)) : subclassFor(c, classId[0].toUpperCase() + classId.slice(1)));

/** The spells behind a pick whose list depends on the character or on subclass text. */
function sourceSpells(c: Choices, source: SpellSource): SpellDef[] {
  const others = (classId: string) => { const own = ownOption(c, classId)?.id; return optionsOf(classId).filter((o) => o.id !== own); };
  const domains = () => (ownOption(c, 'oracle')?.text.match(/\*\*Related Domains\*\* ([^\n]+)/)?.[1] ?? '').split(',').map((x) => getDomain(x.trim())).filter((d) => d !== undefined);
  const revelations = () => others('oracle').flatMap((o) => [focusIn(o, 'Initial'), focusIn(o, 'Advanced')]);
  switch (source) {
    case 'order': return named(others('druid').map(firstFocusSpell));
    case 'mystery': return named(revelations());
    case 'mystery-domain': return named(domains().map((d) => d.spell));
    case 'mystery-domain-advanced': {
      const mine = pickFocusSpells(c).map((x) => x.spell.name);
      return named(domains().filter((d) => d.spell && mine.includes(spellByName(d.spell)?.name ?? '')).map((d) => d.advanced));
    }
    case 'paradox': return named([...DOMAINS_LIST.flatMap((d) => [d.spell, d.advanced]), ...revelations()]).sort((a, b) => a.name.localeCompare(b.name));
    case 'connection': return named(others('mystic').map(firstFocusSpell));
    case 'connection-advanced': return named(others('mystic').map((o) => focusIn(o, 'Advanced')));
    case 'crossblood': {
      const second = activePicks(c).find((p) => p.ownerName === 'Crossblooded Evolution')?.value;
      const gifts = optionsOf('sorcerer').find((o) => o.id === second)?.gifts ?? {};
      return named(Object.entries(gifts).filter(([r]) => Number(r) > 0).map(([, n]) => n));
    }
  }
}

export function spellOptions(c: Choices, owner: string, def: PickDef): SpellDef[] {
  const pk = def.pick;
  if (pk.kind !== 'spell') return [];
  if (pk.source) return sourceSpells(c, pk.source);
  if (pk.only) return pk.only.map((n) => ALL_SPELLS.find((s) => s.name === n && bookOn(c.sources, s.source))).filter((s): s is SpellDef => Boolean(s));
  const home = spellHome(c, owner);
  const own = home?.tradition;
  let trads: string[];
  if (pk.traditionFrom) { const t = pickValue(c, owner, pk.traditionFrom); trads = t ? [t] : []; }
  else if (pk.traditions === 'magiphage') { const t = pickValue(c, 'ancestry', 'magiphage'); trads = t ? [t] : []; }
  else if (pk.traditions === 'own') trads = own ? [own] : [];
  else if (pk.traditions === 'other' || pk.traditions === 'adapted') {
    trads = TRADITIONS.filter((t) => t !== own);
    const adapted = pk.traditions === 'adapted' ? activePicks(c).find((p) => p.ownerName === 'Adapted Cantrip') : undefined;
    if (adapted) trads = trads.filter((t) => ALL_SPELLS.find((s) => s.id === adapted.value)?.traditions.includes(t));
  } else trads = pk.traditions;
  const ranks = pk.ranks === 'castable' ? Array.from({ length: home?.top ?? 0 }, (_, i) => i + 1) : pk.ranks.filter((r) => pk.traditions !== 'own' || r <= Math.max(1, home?.top ?? 0));
  return ALL_SPELLS.filter((s) => bookOn(c.sources, s.source) && s.traditions.some((t) => trads.includes(t))
    && (s.type === 'Cantrip' ? ranks.includes(0) : s.type === 'Spell' && ranks.includes(s.rank))
    // Your own list can hold uncommon spells your Game Master allows, as on the Spells step.
    && (s.rarity === 'common' || pk.traditions === 'own')
    && !(pk.notOwn && own && s.traditions.includes(own)) && (!pk.trait || s.traits.includes(pk.trait)) && (!pk.named || s.name.startsWith(pk.named)))
    .sort((a, b) => a.rank - b.rank || (a.type === 'Cantrip' ? 0 : 1) - (b.type === 'Cantrip' ? 0 : 1) || a.name.localeCompare(b.name));
}

/** Why a spell can't be picked here: it's already picked for the same feat, or the character knows it already. */
export function spellTaken(c: Choices, owner: string, def: PickDef): (s: SpellDef) => string | undefined {
  const pk = def.pick;
  if (pk.kind !== 'spell') return () => undefined;
  const key = pickKey(owner, def.key);
  const name = pickSources(c).find((s) => s.owner === owner)?.ownerName;
  const siblings = activePicks(c).filter((p) => p.def.pick.kind === 'spell' && p.ownerName === name && pickKey(p.owner, p.def.key) !== key).map((p) => ALL_SPELLS.find((s) => s.id === p.value));
  // Everything known without this pick: innate spells, daily ones and prepared spells can repeat what you have.
  const rest = { ...c, picks: Object.fromEntries(Object.entries(c.picks ?? {}).filter(([k]) => k !== key)) };
  const home = spellHome(c, owner);
  const known = new Set<string>();
  if (pk.use === 'focus') for (const g of [...grantedSpells(rest), ...archetypeFocusSpells(rest)]) known.add(g.spell?.id ?? '');
  else if (!pk.innate && !pk.use) {
    for (const g of grantedSpells(rest)) known.add(g.spell?.id ?? '');
    const slots = home?.casting ? archetypeSpellSlots(c).filter((s) => s.casting === home.casting!.id) : spellSlots(c);
    for (const s of slots) if (s.kind !== 'choice' && (s.rank === 0 || home?.spontaneous)) known.add(c.spells[s.key] ?? '');
  }
  return (s) => siblings.some((x) => x?.id === s.id) ? 'already picked'
    : pk.differentRanks && siblings.some((x) => x?.rank === s.rank) ? `you already have a rank ${s.rank} spell`
    : known.has(s.id) ? 'you already know it' : undefined;
}

interface PickedSpell { spell: SpellDef; pick: SpellPick; owner: string; key: string; why: string }
/** Every spell picked inside a heritage, feat or ability. */
const spellPicks = (c: Choices): PickedSpell[] => activePicks(c).flatMap((p) => {
  const spell = p.def.pick.kind === 'spell' ? ALL_SPELLS.find((s) => s.id === p.value) : undefined;
  return spell && p.def.pick.kind === 'spell' ? [{ spell, pick: p.def.pick, owner: p.owner, key: p.def.key, why: p.ownerName }] : [];
});

/** Innate spells: from heritages, ancestry feats, archetypes and the deity. */
export function innateSpells(c: Choices): { spell: SpellDef; why: string; perDay?: number; tradition: string; castRank?: number }[] {
  return [...deityInnateSpells(c), ...archetypeInnateSpells(c), ...spellPicks(c).filter((p) => p.pick.innate).map(({ spell, pick, owner, why }) => {
    const from = pick.traditions === 'magiphage' ? pickValue(c, 'ancestry', 'magiphage') : pick.traditionFrom ? pickValue(c, owner, pick.traditionFrom) : undefined;
    let tradition = from ?? (Array.isArray(pick.traditions) && pick.traditions.length === 1 ? pick.traditions[0] : spell.traditions[0]);
    // A wellspring gnome's primal innate spells from gnome feats change to the tradition of their wellspring.
    if (tradition === 'Primal' && c.heritageId === 'wellspring-gnome' && getFeat(c.feats[owner])?.traits.includes('Gnome')) tradition = pickValue(c, 'heritage', 'tradition') ?? tradition;
    return { spell, why, perDay: pick.perDay, tradition, castRank: pick.castRank };
  })];
}

/** Focus spells of your choice: qi, warden and domain spells, and a witch's lesson hexes. `of` is the class they belong to. */
export function pickFocusSpells(c: Choices): { spell: SpellDef; why: string; of: string }[] {
  return [
    ...spellPicks(c).filter((p) => p.pick.use === 'focus').map((p) => ({ spell: p.spell, why: p.why, of: p.pick.of! })),
    ...activePicks(c).flatMap((p) => named([listOption(p.def, p.value)?.hex]).map((spell) => ({ spell, why: `${p.ownerName} (${listOption(p.def, p.value)!.name})`, of: 'Witch' }))),
  ];
}

export interface ExtraSpell { spell: SpellDef; why: string; note: string; /** The archetype it belongs to (Casting id), or none for the class. */ casting?: string; /** The rank it sits at in a repertoire. */ rank: number; noHeighten?: boolean }
/** Spells added to what a class or archetype knows: cantrips, repertoire spells, and spells that can now be prepared. */
export function extraSpells(c: Choices): ExtraSpell[] {
  const add = (spell: SpellDef, owner: string, why: string, pick?: SpellPick, note?: string): ExtraSpell[] => {
    const home = spellHome(c, owner);
    if (!home) return [];
    return [{ spell, why, casting: home.casting?.id, rank: pick?.atTop ? Math.max(spell.rank, home.top) : spell.rank, noHeighten: pick?.noHeighten,
      note: note ?? (spell.type === 'Cantrip' ? 'One more cantrip you know' : home.spontaneous ? 'In your repertoire' : 'You can prepare this spell') }];
  };
  return [
    ...spellPicks(c).filter((p) => !p.pick.innate && !p.pick.use).flatMap((p) => add(p.spell, p.owner, p.why, p.pick, p.key === 'learns' ? 'Your familiar knows this spell' : undefined)),
    ...activePicks(c).flatMap((p) => named([listOption(p.def, p.value)?.learns]).flatMap((s) => add(s, p.owner, p.ownerName, undefined, 'Your familiar knows this spell'))),
  ];
}

/** Spells with a slot of their own, always prepared (Spell Mastery). */
export const masteredSpells = (c: Choices): { key: string; spell: SpellDef; why: string }[] =>
  spellPicks(c).filter((p) => p.pick.use === 'mastered').map((p) => ({ key: `mastered-${pickKey(p.owner, p.key)}`, spell: p.spell, why: p.why }));

/** Spells added to the repertoire by list picks (Xenodruid Bond), up to a spell rank. */
export function pickRepertoireSpells(c: Choices, topRank: number): { name: string; why: string }[] {
  return activePicks(c).flatMap((p) => {
    const o = listOption(p.def, p.value);
    return Object.entries(o?.spells ?? {}).filter(([r]) => Number(r) <= topRank).map(([, name]) => ({ name, why: `${p.ownerName} (${o!.name})` }));
  });
}
