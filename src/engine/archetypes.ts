// Archetypes on a character: which archetype feats fit a slot, the rule about finishing one dedication before the next,
// and what the feats taken do (skills, saves, training, spells...). The tables are in rules/archetypes.ts.
import {
  ARMOR_FEATS, CASTING, CLASS_DCS, FAMILIAR_WEAPONS, FOCUS_ONLY, FOCUS_SPELLS, GRANTED_ACTIONS, GRANTED_FEATS, INLINE_ACTIONS, INNATE_SPELLS, LORES, MASTERED, RESILIENCY,
  SKILL_RANKS, TRAINS, archetypesWith, dedicationOf, isArchetypeFeat, isDedication, type TrainRule,
} from '../rules/archetypes';
import { CHAMPION_REACTIONS } from '../rules/actions';
import type { ActionDef } from '../rules/pf2e-actions';
import type { Archetype } from '../rules/library';
import { WEAPON_TRAINING } from '../rules/equipment';
import { SUBCLASS_PICKS, picksForFeat, type PickDef } from '../rules/picks';
import { bookOn } from '../rules/sources';
import { subclassGroups, type SubclassOption } from '../rules/subclasses';
import { type Attribute, type FeatDef, type Rank, type Skill, type SpellDef } from '../rules/types';
import { armorCategories, attributesAt, featSlots, getAncestry, getClass, getFeat, grantedSkills, profsAt, skillRanksAt } from './character';
import type { Choices, FeatSlot, PrereqStatus } from './character';
import { deityFocusSpells, getDeity } from './deity';
import { apprenticeKey, apprenticeKind, apprenticeOf, hasRule, trainingOptions } from './optional';
import { pickFocusSpells, pickValue } from './picks';
import { casterOf, spellByName } from './spells';

const TRADITION_SKILL: Record<string, Skill> = { Arcane: 'Arcana', Divine: 'Religion', Occult: 'Occultism', Primal: 'Nature' };

// ---------- Which feats fit ----------

interface Taken { slot: FeatSlot; feat: FeatDef }
const taken = (c: Choices, upTo = c.level): Taken[] => featSlots(c, upTo).map((slot) => ({ slot, feat: getFeat(c.feats[slot.key])! })).filter((x) => x.feat);

/** The character's own class can't take its multiclass archetype. */
const ownClass = (c: Choices, a: Archetype) => a.multiclass && getClass(c)?.name === a.name;

/** Archetypes that let this feat go in a slot, with the level each one offers it at. A dedication opens the rest of its archetype. */
export function archetypeOffers(c: Choices, f: FeatDef, slot: FeatSlot): { archetype: Archetype; level: number }[] {
  if (slot.dedication ? !isDedication(f) : slot.parent || slot.trait) return [];
  if (slot.type !== 'class' && !(slot.type === 'skill' && f.traits.includes('Skill'))) return [];
  const lists = archetypesWith(f).filter((a) => bookOn(c.sources, a.source) && !ownClass(c, a) && (slot.dedication !== 'multiclass' || a.multiclass));
  if (!lists.length) return [];
  const have = isDedication(f) ? null : new Set(taken(c, slot.level).filter((x) => x.slot.key !== slot.key).map((x) => x.feat.id));
  return lists.filter((a) => !have || have.has(dedicationOf(a).id)).map((archetype) => ({ archetype, level: archetype.feats.find((x) => x.url === f.url)!.level }));
}

/** Feats taken through archetypes: the archetype's own feats, and class feats it lists once you have its dedication. */
export function archetypeFeatsTaken(c: Choices, upTo = c.level): (Taken & { archetypes: Archetype[] })[] {
  const all = taken(c, upTo);
  const ids = new Set(all.map((x) => x.feat.id));
  return all.map((x) => ({ ...x, archetypes: archetypesWith(x.feat).filter((a) => isArchetypeFeat(x.feat) || (ids.has(dedicationOf(a).id) && !ownClass(c, a) && x.slot.type !== 'ancestry')) }))
    .filter((x) => x.archetypes.length);
}
const hasFeat = (c: Choices, name: string, upTo = c.level) => taken(c, upTo).some((x) => x.feat.name === name);

/** Archetype rules a feat breaks: a second dedication before two more feats from the first, or a borrowed feat without its dedication. */
export function archetypeProblems(c: Choices, f: FeatDef, level: number, slotKey?: string): { unmet: string[]; unknown: string[] } {
  const out = { unmet: [] as string[], unknown: [] as string[] };
  const slots = featSlots(c, c.level);
  const at = slots.findIndex((s) => s.key === slotKey);
  const slot = slots[at];
  if (isDedication(f)) {
    if (archetypesWith(f).some((a) => ownClass(c, a))) out.unmet.push(`you are already a ${getClass(c)!.name.toLowerCase()}`);
    if (slot?.dedication) return out; // Social Purview and Multitalented allow it early
    const others = taken(c, level).filter((x) => x.slot.key !== slotKey);
    for (const x of others) {
      if (!isDedication(x.feat) || (at >= 0 && slots.findIndex((s) => s.key === x.slot.key) > at)) continue;
      for (const a of archetypesWith(x.feat)) {
        const more = 2 - others.filter((y) => y !== x && a.feats.some((z) => z.url === y.feat.url)).length;
        if (more <= 0) continue;
        const need = `${more} more ${a.name} archetype feat${more > 1 ? 's' : ''} before another dedication`;
        if (a.name === 'Cavalier') out.unknown.push(`${need} (unless this one fits your pledge)`); else out.unmet.push(need);
      }
    }
  } else if (slot && !slot.parent && slot.type === 'class' && !f.traits.includes(getClass(c)?.name ?? '') && !archetypeOffers(c, f, slot).length) {
    out.unmet.push(archetypesWith(f).map((a) => dedicationOf(a).name).join(' or ') || 'a class or archetype that has this feat');
  }
  return out;
}

/** Prerequisites worded in ways only archetypes use. Null when it's an ordinary one. */
export function archetypePrereq(c: Choices, text: string, level: number, f: FeatDef): PrereqStatus | null {
  const t = text.toLowerCase().trim();
  const yes = (ok: boolean): PrereqStatus => (ok ? 'met' : 'unmet');
  const hp = t.match(/^class granting no more hit points per level than (\d+)/);
  if (hp) return yes((getClass(c)?.hp ?? 99) <= Number(hp[1]));
  const save = t.match(/^expert in (reflex|fortitude|will) saves$/)?.[1] as 'reflex' | undefined;
  if (save) return yes(profsAt(c, level)[save] >= 2);
  if (t === 'expert in at least one saving throw') { const p = profsAt(c, level); return yes(Math.max(p.fortitude, p.reflex, p.will) >= 2); }
  if (/^expert in (any kind of weapon|at least one weapon)/.test(t)) return yes(profsAt(c, level).weapons >= 2 || hasFeat(c, 'Diverse Weapon Expert', level));
  if (t === 'trained in martial weapons') return yes((WEAPON_TRAINING[c.classId ?? ''] ?? []).includes('Martial') || hasFeat(c, 'Fighter Dedication', level));
  if (t === 'trained in light armor and simple weapons') return yes(armorCategories(c).includes('Light'));
  if (t.startsWith('trained in at least one skill and expert')) {
    const r = Object.values(skillRanksAt(c, level));
    return yes(r.some((x) => x >= 2) && r.filter((x) => x >= 1).length >= 2);
  }
  if (/^(able|ability) to cast spells/.test(t)) return yes(Boolean((casterOf(c) && !casterOf(c)!.focusOnly) || castings(c, level).length));
  if (t === 'you speak at least 3 languages') return (getAncestry(c)?.languages.length ?? 0) + Math.max(0, attributesAt(c, level).int) >= 3 ? 'met' : 'unknown';
  // "Master in the skill associated with your patron's tradition", "legendary in connection skill"...
  const rank = t.match(/^(master|legn?en?dary) in (the skill associated|connection skill|arcana, nature|arcana or occultism)/);
  if (rank) {
    const name = f.name.replace(/^(Expert|Master) | Spellcasting$/g, '');
    const o = subclassFor(c, name);
    const skill = !o ? undefined : name === 'Mystic' ? o.skills?.[0] : TRADITION_SKILL[o.tradition ?? ''];
    return skill ? yes(skillRanksAt(c, level)[skill] >= (rank[1] === 'master' ? 3 : 4)) : 'unknown';
  }
  return null;
}

// ---------- Options and trained skills ----------

const optionOf = (c: Choices, slotKey: string, feat: FeatDef): SubclassOption | undefined => {
  const d = picksForFeat(feat).find((x) => x.pick.kind === 'subclass');
  if (d?.pick.kind !== 'subclass') return undefined;
  const { classId, group } = d.pick;
  return subclassGroups(classId).find((g) => g.id === group)?.options.find((o) => o.id === pickValue(c, slotKey, d.key));
};
/** The muse, order, patron... picked with an archetype's dedication feat (or Specialized Operative). */
export function subclassFor(c: Choices, archetype: string): SubclassOption | undefined {
  const x = taken(c).find((y) => y.feat.name === (archetype === 'Operative' ? 'Specialized Operative' : `${archetype} Dedication`));
  return x && optionOf(c, x.slot.key, x.feat);
}

/** Turns a training rule into the skills it means for this character: a list to choose from, or null for any skill. */
function trainOptions(c: Choices, x: Taken, rule: TrainRule): Skill[] | null {
  if (rule === 'any') return null;
  const o = optionOf(c, x.slot.key, x.feat);
  if (Array.isArray(rule)) return rule.flatMap((r) => (r === 'sub' ? o?.skills ?? [] : [r]));
  if (rule === 'sub') return o?.skills ?? [];
  if (rule === 'tradition') return o?.tradition ? [TRADITION_SKILL[o.tradition]] : [];
  if (rule === 'deity') { const s = getDeity(c)?.skill; return s ? [s as Skill] : []; }
  return [rule];
}

/** What one feat trains: fixed skills, and picks for "one of these", "any skill" and replacements for skills you already had. */
function training(c: Choices, x: Taken): { skills: Skill[]; defs: PickDef[] } {
  const rules = TRAINS[x.feat.name];
  if (!rules) return { skills: [], defs: [] };
  const known = trainedBefore(c, x.slot.key);
  const skills: Skill[] = [], defs: PickDef[] = [];
  rules.forEach((rule, i) => {
    const free = (key: string, label: string) => defs.push({ key, label, pick: { kind: 'skill', trains: true } });
    if (rule === 'any') return free(`train-${i}`, 'Skill of your choice');
    const list = trainOptions(c, x, rule)!;
    if (Array.isArray(rule)) {
      if (list.every((s) => known.has(s))) return free(`train-${i}`, `Skill of your choice (already trained in ${list.join(' and ')})`);
      defs.push({ key: `train-${i}`, label: 'Trained skill', pick: { kind: 'skill', trains: true, only: list } });
      return;
    }
    for (const s of list) {
      if (known.has(s)) free(`swap-${i}-${s}`, `Skill instead of ${s} (already trained)`);
      else { skills.push(s); known.add(s); }
    }
  });
  return { skills, defs };
}

/** Skills trained by the class, background, extra picks and feats in earlier slots. */
function trainedBefore(c: Choices, slotKey: string): Set<Skill> {
  const out = new Set<Skill>([...grantedSkills(c), ...c.extraSkills]);
  for (const x of taken(c)) {
    if (x.slot.key === slotKey) break;
    const t = training(c, x);
    t.skills.forEach((s) => out.add(s));
    for (const d of [...picksForFeat(x.feat), ...t.defs]) if (d.pick.kind === 'skill' && d.pick.trains) {
      const v = pickValue(c, x.slot.key, d.key);
      if (v) out.add(v as Skill);
    }
  }
  return out;
}

/** Choices a feat asks for that depend on the character: replacement skills, and the animal or dragon of an instinct ability. */
export function characterPicks(c: Choices, slot: FeatSlot, feat: FeatDef): PickDef[] {
  if (feat.name === 'Instinct Ability') return (SUBCLASS_PICKS[subclassFor(c, 'Barbarian')?.id ?? ''] ?? []).filter((d) => !d.level);
  return training(c, { slot, feat }).defs;
}

/** Skills trained by archetype feats without a choice (the choices are picks). */
export const archetypeSkills = (c: Choices, upTo: number): Skill[] => taken(c, upTo).flatMap((x) => training(c, x).skills);

/** Ranks archetype feats raise skills to, with the level it happens. 'up' = trained, or expert if already trained. */
export function archetypeSkillRanks(c: Choices, upTo: number): { level: number; skill: Skill; rank: Rank | 'up' }[] {
  return taken(c, upTo).flatMap(({ slot, feat }) => {
    const pick = (key: string) => pickValue(c, slot.key, key) as Skill | undefined;
    const one = (skill: Skill | undefined, rank: Rank | 'up') => (skill ? [{ level: slot.level, skill, rank }] : []);
    if (feat.name === 'Marshal Dedication') return one(pick('skill'), 'up');
    if (feat.name.startsWith('Skill Mastery')) return [...one(pick('to-master'), 3), ...one(pick('to-expert'), 2)];
    const r = SKILL_RANKS[feat.name];
    if (!r) return [];
    return r.skills.flatMap((skill) => [...one(skill, r.rank), ...(r.later ?? []).map(([L, rank]) => ({ level: Math.max(L, slot.level), skill, rank }))]).filter((x) => x.level <= upTo);
  });
}

/** Lore skills from archetype feats. */
export function archetypeLores(c: Choices, level: number, society: Rank): { name: string; rank: Rank; why: string }[] {
  return taken(c, level).flatMap(({ feat }) => {
    const l = LORES[feat.name];
    if (!l) return [];
    const rank = (l.how === 'society' ? (society >= 4 ? 2 : 1) : 1 + [3, 7, 15].filter((n) => n <= level).length) as Rank;
    return l.names.map((name) => ({ name, rank, why: feat.name }));
  });
}

// ---------- Defenses, weapons and class DCs ----------

export const archetypeSaves = (c: Choices, upTo: number) => taken(c, upTo).map((x) => MASTERED[x.feat.name]).filter(Boolean);

/** Extra Hit Points from Resiliency feats: 3 for each feat from that archetype. */
export function resiliency(c: Choices): { label: string; value: number; note: string }[] {
  const all = archetypeFeatsTaken(c);
  return all.filter((x) => RESILIENCY.includes(x.feat.name)).map((x) => {
    const has = all.filter((y) => y.archetypes.some((a) => a.id === x.archetypes[0].id)).length;
    // Free archetype gives many more archetype feats, so GM Core caps how many count.
    const n = hasRule(c, 'free-archetype') ? Math.min(has, Math.floor(c.level / 2)) : has;
    return { label: x.feat.name, value: 3 * n, note: `3 for each of ${n} ${x.archetypes[0].name} archetype feats${n < has ? ' (at most half your level with free archetype)' : ''}` };
  });
}

/** Armor an archetype trains you in, and its rank. Champion, Sentinel and Soldier armor goes up with your class's armor. */
export function archetypeArmor(c: Choices, own: string[], unarmored: Rank): Record<string, Rank> {
  const out: Record<string, Rank> = {};
  const names = new Set(taken(c).map((x) => x.feat.name));
  if (names.has('Rogue Dedication') && !own.includes('Light')) out.Light = 1;
  if (ARMOR_FEATS.some((n) => names.has(n))) {
    // Classes trained only in unarmored defense don't pass their better rank on until 13th level.
    const rank: Rank = own.length ? unarmored : c.level >= 13 && unarmored >= 2 ? 2 : 1;
    for (const cat of own.includes('Light') && own.includes('Medium') ? ['Heavy'] : ['Light', 'Medium']) if (!own.includes(cat)) out[cat] = rank;
  }
  return out;
}

type Weapon = { name?: string; category?: string; ranged?: boolean; group?: string; hands?: string; traits?: string[] };
/** How archetypes change weapon training: familiarity moves a weapon down a category, and some feats set a lowest rank. */
export function weaponTraining(c: Choices): { category: (w: Weapon) => string | undefined; least: (w: Weapon) => Rank } {
  const names = new Set(taken(c).map((x) => x.feat.name));
  const familiar = new Set(Object.entries(FAMILIAR_WEAPONS).filter(([n]) => names.has(n)).flatMap(([, w]) => w));
  const down = (cat?: string) => (cat === 'Advanced' ? 'Martial' : cat === 'Martial' ? 'Simple' : cat);
  return {
    category: (w) => {
      if (names.has('Archer Dedication') && /^(Bow|Crossbow)$/.test(w.group ?? '')) return down(w.category);
      if (names.has('Mauler Dedication') && !w.ranged && (w.hands === '2' || w.traits?.some((t) => t.startsWith('Two-Hand')))) return down(w.category);
      return w.category === 'Martial' && familiar.has(w.name ?? '') ? 'Simple' : w.category;
    },
    least: (w) => {
      const basic = w.category === 'Simple' || w.category === 'Martial';
      if (names.has('Diverse Weapon Expert')) return basic ? 2 : w.category === 'Advanced' ? 1 : 0;
      if (basic && w.ranged && names.has('Gun Expert')) return 2;
      if (basic && w.ranged && names.has('Operative Dedication')) return 1;
      return w.category === 'Martial' && names.has('Fighter Dedication') ? 1 : 0;
    },
  };
}

export function archetypeClassDCs(c: Choices): { classId: string; rank: Rank }[] {
  const names = new Set(taken(c).map((x) => x.feat.name));
  return Object.entries(CLASS_DCS).filter(([n]) => names.has(n)).map(([, d]) => ({ classId: d.classId, rank: (d.expert && names.has(d.expert) ? 2 : 1) as Rank }));
}

/** The solar weapon a Solarian Dedication manifests, with the traits Solar Weapon Customization adds. */
export function archetypeSolarWeapon(c: Choices): { name: string; damage: string; traits: string[]; category: string; group?: string; rank: Rank }[] {
  const all = taken(c);
  const ded = all.find((x) => x.feat.name === 'Solarian Dedication');
  if (!ded) return [];
  const rank: Rank = hasFeat(c, 'Solar Manifestation Expert') ? 2 : 1;
  const custom = all.find((x) => x.feat.name === 'Solar Weapon Customization');
  const second = custom && c.level >= 6 ? pickValue(c, custom.slot.key, 'solar-trait-2') : undefined;
  const both = second === 'Reach' || second?.startsWith('Two-Hand');
  const traits = [both ? undefined : custom && pickValue(c, custom.slot.key, 'solar-trait-1'), second].filter((t): t is string => Boolean(t));
  return [{ name: 'Solar weapon', damage: `1d8 ${pickValue(c, ded.slot.key, 'solar-damage') ?? 'Modular'}`, traits: ['Attuned', 'Solarian', ...traits], category: 'Martial', rank }];
}
export const hasSolarFlare = (c: Choices) => hasFeat(c, 'Solar Flare');

// ---------- Feats and actions gained ----------

export function archetypeGrantedFeats(c: Choices): string[] {
  return taken(c).flatMap(({ slot, feat }) => {
    if (feat.name === 'Pirate Combat Training') return [pickValue(c, slot.key, 'feat-name')].filter((x): x is string => Boolean(x));
    // A second source of a familiar or Hunt Prey gives a better feat instead.
    if (feat.name === 'Familiar Master Dedication') return [familiarElsewhere(c) ? 'Enhanced Familiar' : 'Familiar'];
    if (feat.name === 'Bounty Hunter Dedication' && (c.classId === 'ranger' || hasFeat(c, 'Ranger Dedication'))) return ['Monster Hunter'];
    return GRANTED_FEATS[feat.name] ?? [];
  });
}
const familiarElsewhere = (c: Choices) => c.classId === 'witch' || taken(c).some((x) => ['Familiar', 'Leshy Familiar', 'Witch Dedication'].includes(x.feat.name))
  || c.subclass?.['arcane-thesis'] === 'arcane-thesis-improved-familiar-attunement' || c.subclass?.['druidic-order'] === 'druidic-order-leaf';

/** Actions from archetype feats: names on the actions list, and ones described in the feat itself. */
export function archetypeActions(c: Choices): { names: { name: string; from: string }[]; inline: (ActionDef & { from: string })[] } {
  const names: { name: string; from: string }[] = [], inline: (ActionDef & { from: string })[] = [];
  for (const { feat } of taken(c)) {
    for (const name of GRANTED_ACTIONS[feat.name] ?? []) names.push({ name, from: feat.name });
    if (feat.name === "Champion's Reaction") { const name = CHAMPION_REACTIONS[subclassFor(c, 'Champion')?.id ?? '']; if (name) names.push({ name, from: feat.name }); }
    if (feat.name === 'Operative Exploit' && subclassFor(c, 'Operative')?.id === 'specialization-infiltrator') names.push({ name: 'Sabotage', from: feat.name });
    const x = INLINE_ACTIONS[feat.name];
    if (x) inline.push({ ...x, url: feat.url, source: feat.source, from: feat.name, text: inlineText(feat.text, x.name) });
  }
  return { names, inline };
}
/** The part of a feat's text that describes an action: "**Name** (traits) ...", up to the end of that paragraph. */
export const inlineText = (text: string, name: string) =>
  text.split(new RegExp(`\\*\\*\\s*${name}\\s*\\*\\*`))[1]?.split('\n')[0].replace(/^\s*\([^)]*\)\s*/, '').trim() ?? '';

// ---------- Spells ----------

/** Spellcasting from one archetype: its tradition, proficiency, cantrips and slots per rank. Focus-only ones have no slots. */
/** `apprentice`: not an archetype but the two cantrips of a level 0 apprentice. */
export interface Casting { apprentice?: boolean; id: string; name: string; tradition: string | null; attr: Attribute; spontaneous: boolean; rank: Rank; cantrips: number; slots: Record<number, number> }
const castingId = (name: string) => `a-${name.toLowerCase().replace(/ /g, '-')}`;

export function castings(c: Choices, level = c.level): Casting[] {
  if (apprenticeKind(c) === 'caster') {
    const cls = apprenticeOf(c)!;
    // The classes whose spell list comes from the subclass have no fixed tradition in the table.
    const tradition = CASTING[cls.name].tradition ?? trainingOptions(c).find((o) => o.tradition)?.tradition ?? null;
    return [{ apprentice: true, id: 'apprentice', name: cls.name, tradition, attr: apprenticeKey(c, cls), spontaneous: Boolean(CASTING[cls.name].spontaneous), rank: 1, cantrips: 2, slots: {} }];
  }
  const all = taken(c, level);
  const names = new Set(all.map((x) => x.feat.name));
  return Object.entries(CASTING).flatMap(([name, x]) => {
    const ded = all.find((y) => y.feat.name === `${name} Dedication`);
    if (!ded) return [];
    const tradition = x.tradition ?? (name === 'Eldritch Archer' ? pickValue(c, ded.slot.key, 'tradition') : subclassFor(c, name)?.tradition) ?? null;
    if (name === 'Eldritch Archer' && !tradition) return [];
    // Slots arrive one rank at a time: basic at 4th, 6th and 8th level, expert at 12th, 14th and 16th, master at 18th and 20th.
    const steps: [string, [level: number, rank: number][]][] = [['Basic', [[4, 1], [6, 2], [8, 3]]], ['Expert', [[12, 4], [14, 5], [16, 6]]], ['Master', [[18, 7], [20, 8]]]];
    const ranks = steps.filter(([w]) => names.has(`${w} ${name} Spellcasting`)).flatMap(([, s]) => s.filter(([L]) => L <= level).map(([, r]) => r));
    const top = Math.max(0, ...ranks);
    const wide = Boolean(x.breadth && names.has(x.breadth));
    const slots = Object.fromEntries(ranks.map((r) => [r, wide && r <= top - 2 ? 2 : 1]));
    const attr = name === 'Witchwarper' ? (pickValue(c, ded.slot.key, 'attr') as Attribute | undefined) ?? x.attr : x.attr;
    const rank: Rank = names.has(`Master ${name} Spellcasting`) ? 3 : names.has(`Expert ${name} Spellcasting`) ? 2 : 1;
    return [{ id: castingId(name), name, tradition, attr, spontaneous: Boolean(x.spontaneous), rank, cantrips: x.cantrips, slots }];
  });
}

export interface ArchetypeSpell { name: string; why: string; casting: string; spell?: SpellDef }

/** The archetype a slot's feat was taken through ("Cleric" for a domain picked with a feat from Basic Dogma), if any. */
export function archetypeOfOwner(c: Choices, owner: string): string | undefined {
  for (const x of taken(c)) {
    if (x.slot.key !== owner && !owner.startsWith(`${x.slot.key}>`)) continue;
    const a = isArchetypeFeat(x.feat) ? archetypesWith(x.feat)[0]?.name : undefined;
    if (a) return a;
  }
  return undefined;
}

/** Is this focus spell pick from an archetype rather than the character's class? */
export const fromArchetype = (c: Choices, owner: string) => Boolean(archetypeOfOwner(c, owner));

/** Focus spells and composition cantrips from archetype feats, and from feats of classes without spell slots. */
export function archetypeFocusSpells(c: Choices): ArchetypeSpell[] {
  const out: ArchetypeSpell[] = [];
  const add = (name: string, why: string, archetype: string) => { const spell = spellByName(name); out.push({ name: spell?.name ?? name, why, casting: castingId(archetype), spell }); };
  for (const { feat } of taken(c)) {
    const what = FOCUS_SPELLS[feat.name];
    if (!what) continue;
    const a = archetypesWith(feat)[0].name;
    const name = what === 'sub' ? firstFocusSpell(subclassFor(c, a)) : what;
    if (name) add(name, feat.name, a);
  }
  for (const f of deityFocusSpells(c)) { const a = archetypeOfOwner(c, f.owner); if (a) add(f.name, f.why, a); }
  // Qi, warden and similar spells picked with a feat. A class that casts spells lists its own with the class's spells.
  const cls = getClass(c);
  for (const f of pickFocusSpells(c)) if (f.of !== cls?.name || !cls.spellcasting) add(f.spell.name, f.why, f.of);
  return out;
}
const ORDER_SPELLS: Record<string, string> = { 'druidic-order-animal': 'Heal Animal', 'druidic-order-leaf': 'Cornucopia', 'druidic-order-storm': 'Tempest Surge', 'druidic-order-untamed': 'Untamed Shift' };
/** The first focus spell of a druidic order, arcane school, mystery, bloodline, connection or paradox. */
export const firstFocusSpell = (o: SubclassOption | undefined): string | undefined =>
  o && (o.focusSpell ?? ORDER_SPELLS[o.id] ?? o.text.match(/Initial:\s*([^\n]+)/)?.[1].trim());

/** Every source of archetype spells with its attribute, for spell DCs: casting archetypes, then ones with only focus spells. */
export function spellSources(c: Choices): Casting[] {
  const out = castings(c);
  for (const s of archetypeFocusSpells(c)) {
    if (out.some((x) => x.id === s.casting)) continue;
    const [name, x] = Object.entries(FOCUS_ONLY).find(([n]) => castingId(n) === s.casting) ?? [];
    // Monks' and rangers' own focus spells get better at 9th and 17th level.
    const rank: Rank = name !== getClass(c)?.name ? 1 : c.level >= 17 ? 3 : c.level >= 9 ? 2 : 1;
    if (name && x) out.push({ id: s.casting, name, tradition: x.tradition, attr: x.attr, spontaneous: false, rank, cantrips: 0, slots: {} });
  }
  return out;
}

export function archetypeInnateSpells(c: Choices): { spell: SpellDef; why: string; innate: boolean; perDay?: number; tradition: string; castRank?: number }[] {
  return taken(c).flatMap(({ feat }) => {
    const x = INNATE_SPELLS[feat.name];
    return (x?.spells ?? []).map((n) => spellByName(n)).filter((s): s is SpellDef => Boolean(s))
      .map((spell) => ({ spell, why: feat.name, innate: true, perDay: x.perDay, tradition: x.tradition, castRank: spell.name === 'Veil of Privacy' ? Math.ceil(c.level / 2) : undefined }));
  });
}

/** Archetypes the character has a dedication for. */
export const archetypeNames = (c: Choices): string[] => [...new Set(archetypeFeatsTaken(c).filter((x) => isDedication(x.feat)).map((x) => x.archetypes[0].name))];
/** The instinct whose ability an archetype barbarian has (Instinct Ability feat). */
export const archetypeInstinct = (c: Choices): string | undefined => (hasFeat(c, 'Instinct Ability') ? subclassFor(c, 'Barbarian')?.id : undefined);
