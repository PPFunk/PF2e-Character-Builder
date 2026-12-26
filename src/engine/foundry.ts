// Turns a Pathfinder character into a file for Foundry VTT. The add-on in foundry/ reads that file and builds the
// character from Foundry's own copies of each ancestry, feat, spell and item, so the file only holds names and choices.
// Names here are the ones Foundry's Pathfinder system uses; where they differ from Archives of Nethys, see ALIASES.
import { getItem } from '../rules/equipment';
import { isSf } from '../rules/sources';
import type { SubclassOption } from '../rules/subclasses';
import { skillsFor, type Attribute, type FeatDef, type Rank, type SpellDef } from '../rules/types';
import { bestVariant, formulaBook, hasAlchemy } from './alchemy';
import { archetypeCastingRanks, archetypeSpellSlots, casterOf, castingRanks, getSpell, grantedSpells, highestRank, spellByName, spellSlots, FONT_SLOTS } from './spells';
import { archetypeFocusSpells, castings, spellSources } from './archetypes';
import {
  ancestryFixed, attributesAt, backgroundLore, backgroundSkill, buildSheet, featSlots, getAncestry, getBackground, getClass, getFeat, getGrantedFeat, getHeritage, getSubclasses,
  grantedFeatNames, grantedSkills, skillRanksAt, wieldedWeapons, type Choices, type FeatSlot,
} from './character';
import { purse } from './equipment';
import { getDeity, sanctificationOf } from './deity';
import { LEVEL_0_CLASS, inPlay } from './optional';
import { LORE_PICK } from '../rules/picks';
import { loreRule } from './training';
import { activePicks, listOption, withoutTodaysPicks, extraSpells, innateSpells, masteredSpells, pickLabel } from './picks';

/** An answer to a question Foundry asks while it adds something: which item asks, and the option to take (any of these names). */
export interface FoundryAnswer { on: string[]; pick: string[]; /** Also fits a question from an item that isn't listed. */ any?: true }
export interface FoundryPart { name: string; answers: FoundryAnswer[] }
export interface FoundryFeat extends FoundryPart { level: number; traits: string[]; /** Feat slot on the Foundry sheet, or null for a bonus feat. */ slot: string | null }
export interface FoundrySpell { name: string; /** Rank it is known at, when not its own. */ rank?: number; /** Innate: casts per day, none = at will. */ perDay?: number }
export interface FoundryCasting {
  name: string; kind: 'prepared' | 'spontaneous' | 'focus' | 'innate'; tradition: string; attribute: Attribute; proficiency: Rank;
  /** Slots by rank (0 = cantrips). Prepared: what is in each. Spontaneous: how many, and how many are left. */
  slots: Record<string, { max: number; left: number; prepared?: ({ name: string; used: boolean } | null)[] }>;
  /** Spells to add: the repertoire, focus or innate spells, or spells that can be prepared but aren't. */
  spells: FoundrySpell[];
}
export interface FoundryItem { name: string; quantity: number; state: 'worn' | 'held' | 'carried'; hands: 0 | 1 | 2 }
export interface FoundryCharacter {
  format: 'pf2e-character-builder'; version: 1; system: 'pf2e';
  id: string; name: string; level: number;
  ancestry: FoundryPart; heritage: FoundryPart; background: FoundryPart; class: FoundryPart; deity: FoundryPart | null;
  boosts: { ancestry: Attribute[]; ancestryAlternate: boolean; background: Attribute[]; class: Attribute; levels: Record<string, Attribute[]>; apex: Attribute | null };
  /** Ranks without what feats train (some feats only offer untrained skills), and the final ones. */
  skills: { base: Record<string, Rank>; final: Record<string, Rank> };
  lores: { name: string; rank: Rank }[];
  feats: FoundryFeat[];
  /** Feats that come from something else. Foundry usually adds these itself; the add-on fills in any that are missing. */
  grantedFeats: FoundryFeat[];
  /** Answers that fit questions from anywhere, and can be used more than once. */
  common: FoundryAnswer[];
  casting: FoundryCasting[];
  items: FoundryItem[]; copper: number; formulas: string[];
  state: { damage: number; tempHp: number; heroPoints: number; focusUsed: number };
  bio: Record<'pronouns' | 'age' | 'height' | 'weight' | 'appearance' | 'personality' | 'backstory', string>;
  notes: { folder: string; title: string; text: string }[];
  portrait: string | null;
  /** Foundry world settings this character needs. */
  rules: string[];
  /** This app's numbers, to compare with Foundry's afterwards. */
  expected: { hp: number; ac: number; perception: number; classDC: number; spellDC: number | null; saves: Record<string, number>; skills: Record<string, number> };
}

const ALIASES: Record<string, string> = {
  'Certain Strategem': 'Certain Stratagem', "Harbinger's Claw": "Harbinger's Caw",
  'Dwarven Waraxe': 'Dwarven War Axe', Chain: 'Chain (10 feet)', 'Hearing Aid (Magical)': 'Magical Hearing Aid', 'Ladder (10 ft.)': 'Ladder (10-foot)',
  "Lantern (Bull's-Eye)": "Lantern (Bull's Eye)", Oil: 'Oil (1 pint)', 'Scholarly Journal (Compendium)': 'Scholarly Journal Compendium',
  'Wheel Chair (Chair Storage)': 'Chair Storage', "Wheelchair (Traveler's Chair)": "Traveler's Chair",
  'Barding (Heavy; Large)': 'Heavy Barding (Large)', 'Barding (Heavy; Small or Medium)': 'Heavy Barding (Small or Medium)',
  'Barding (Light; Large)': 'Light Barding', 'Barding (Light; Small or Medium)': 'Light Barding',
};
const foundryName = (name: string) => ALIASES[name] ?? name.replace(/^Eagle-Eye Elixir/, 'Eagle Eye Elixir');

/** The class feature that asks for each kind of subclass. */
const ASKED_BY: Record<string, string> = {
  muse: 'Muses', doctrine: 'Doctrine', 'druidic-order': 'Druidic Order', 'hunters-edge': "Hunter's Edge", racket: "Rogue's Racket", patron: 'Patron',
  'arcane-school': 'Arcane School', 'arcane-thesis': 'Arcane Thesis', 'research-field': 'Research Field', instinct: 'Instinct', cause: 'Cause',
  methodology: 'Methodology', mystery: 'Mystery', bloodline: 'Bloodline', style: "Swashbuckler's Style",
};
/** The class feature that asks for each class pick (rules/picks.ts CLASS_PICKS). */
const CLASS_PICK_FEATURE: Record<string, string> = {
  mastery: 'Fighter Weapon Mastery', legend: 'Weapon Legend', blessing: 'Blessing of the Devoted',
  path1: 'Path to Perfection', path2: 'Second Path to Perfection', path3: 'Third Path to Perfection',
};
/** Names a subclass option goes by in Foundry ("Animal Order", "Bloodline: Fey", "School of the Boundary"). */
function optionNames(o: Pick<SubclassOption, 'id' | 'name'>): string[] {
  const n = o.name.replace(/ \([^)]*\)$/, '');
  if (o.id.startsWith('druidic-order-')) return [`${n} Order`];
  if (o.id.startsWith('instinct-')) return [`${n} Instinct`];
  if (o.id.startsWith('methodology-')) return [`${n} Methodology`];
  if (o.id.startsWith('bloodline-')) return [`Bloodline: ${n}`];
  if (o.id.startsWith('arcane-school-')) return [`School of ${n}`, `School of the ${n}`];
  return [n];
}

const slug = (s: string) => s.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const bare = (s: string) => s.replace(/ \([^)]*\)$/, '');

/** Why a character can't be exported, or null when it can. */
export function foundryBlocker(saved: Choices): string | null {
  const c = inPlay(saved);
  if (isSf(c.sources)) return 'Only Pathfinder characters can go to Foundry for now.';
  if (c.classId === LEVEL_0_CLASS) return 'Foundry has no level 0 characters. Raise the character to level 1 first.';
  if (!buildSheet(c) || !getHeritage(c)) return 'Pick an ancestry, heritage, background, class and key attribute first.';
  return null;
}

const answer = (on: string | string[], ...pick: (string | null | undefined)[]): FoundryAnswer[] => {
  const names = [...new Set(pick.filter((p): p is string => Boolean(p)))];
  return names.length ? [{ on: [on].flat(), pick: names }] : [];
};

/** Answers for the choices an owner holds (a feat slot, "sub:...", "class" or "heritage"). `on` = the names that may ask. */
function pickAnswers(c: Choices, owner: string, on: (key: string) => string[]): FoundryAnswer[] {
  return activePicks(c).filter((p) => p.owner === owner && p.def.pick.kind !== 'feat').flatMap((p) => {
    const pk = p.def.pick;
    if (pk.kind === 'subclass') {
      const o = { id: p.value, name: pickLabel(c, p) };
      return [...answer(on(p.def.key), ...optionNames(o)), ...draconic(o)];
    }
    // The Lore is often asked by the Additional Lore feat that this feat gives.
    const o = listOption(p.def, p.value);
    const names = pk.kind === 'lore' || o?.lore ? [...on(p.def.key), 'Additional Lore'] : on(p.def.key);
    return answer(names, pickLabel(c, p), p.value.replace(LORE_PICK, ''));
  });
}
/** A draconic bloodline asks for its tradition; the app has one bloodline for each. */
const draconic = (o: Pick<SubclassOption, 'id' | 'name'>) =>
  (o.id.startsWith('bloodline-draconic-') ? answer('Bloodline: Draconic', o.name.match(/\((\w+)\)/)?.[1]) : []);

/** Everything a feat in a slot asks, including the feats it gives and what those ask. */
function slotAnswers(c: Choices, slots: FeatSlot[], slot: FeatSlot): FoundryAnswer[] {
  const feat = getFeat(c.feats[slot.key]);
  if (!feat) return [];
  const on = [bare(foundryName(feat.name))];
  // `any`: what a feat gives often asks the question itself ("Terrain Stalker" for a feat that grants it).
  const lores = loreRule(feat.name)?.names.flatMap((n) => answer([...on, 'Additional Lore'], n.replace(/ Lore$/, ''), n)) ?? [];
  return [...pickAnswers(c, slot.key, () => on), ...lores, ...slots.filter((s) => s.parent === slot.key).flatMap((s) => givenFeat(c, slots, s, on))].map((a) => ({ ...a, any: true }));
}
function givenFeat(c: Choices, slots: FeatSlot[], slot: FeatSlot, on: string[]): FoundryAnswer[] {
  const f = getFeat(c.feats[slot.key]);
  return f ? [...answer(on, foundryName(f.name), bare(f.name)), ...slotAnswers(c, slots, slot)] : [];
}

const featPart = (f: FeatDef, level: number, slot: string | null, answers: FoundryAnswer[]): FoundryFeat =>
  ({ name: foundryName(f.name), level, traits: f.traits.map(slug), slot, answers });

/** The slot on Foundry's sheet. Slots Foundry doesn't have (ancestry paragon) become bonus feats. */
function sheetSlot(s: FeatSlot): string | null {
  if (s.archetypeOnly) return `archetype-${s.level}`;
  return /^\d+-(ancestry|class|skill|general)$/.test(s.key) ? `${s.type}-${s.level}` : null;
}

// ---------- Spells ----------

const isFocus = (s: SpellDef) => s.type === 'Focus' || (s.type === 'Cantrip' && s.traditions.length === 0);
const known = (s: SpellDef, rank?: number): FoundrySpell => ({ name: s.name, ...(rank && rank !== s.rank && s.type !== 'Cantrip' ? { rank } : {}) });
const onePer = (list: FoundrySpell[]) => [...new Map(list.map((s) => [`${s.name}|${s.rank ?? ''}`, s])).values()];

function castingOf(c: Choices): FoundryCasting[] {
  const out: FoundryCasting[] = [];
  const cls = getClass(c)!;
  const sheet = buildSheet(c)!;
  const caster = casterOf(c);
  const attribute = cls.spellcasting?.attribute ?? c.keyAttribute!;
  const granted = grantedSpells(c);
  const extra = extraSpells(c);
  if (caster?.tradition) {
    const tradition = caster.tradition.toLowerCase();
    const proficiency = sheet.spell?.rank ?? 1;
    if (!caster.focusOnly) {
      const cantrips = spellSlots(c).filter((s) => s.rank === 0 && s.kind !== 'choice').map((s) => getSpell(c.spells[s.key]));
      // The divine font has its own slots; composition and hex cantrips go with the focus spells.
      const free = granted.filter((g) => g.spell && !isFocus(g.spell) && g.why !== 'Divine font');
      const freeCantrips = free.filter((g) => g.spell!.type === 'Cantrip').map((g) => g.spell!);
      const slots: FoundryCasting['slots'] = {};
      const mastered = new Set(masteredSpells(c).map((m) => m.key));
      if (caster.spontaneous) {
        const all = [...cantrips, ...freeCantrips].filter((s): s is SpellDef => Boolean(s));
        const spells = all.map((s) => known(s));
        for (const r of castingRanks(c)) {
          slots[r.rank] = { max: r.total, left: r.total - r.used };
          spells.push(...r.spells.filter((x) => x.spell && !mastered.has(x.key)).map((x) => known(x.spell!, r.rank)));
        }
        out.push({ name: `${cls.name} Spells`, kind: 'spontaneous', tradition, attribute, proficiency, slots, spells: onePer(spells) });
      } else {
        const ready = [...cantrips, ...freeCantrips];
        slots[0] = { max: ready.length, left: ready.length, prepared: ready.map((s) => (s ? { name: s.name, used: false } : null)) };
        for (const r of castingRanks(c)) slots[r.rank] = { max: r.spells.length, left: r.total - r.used, prepared: r.spells.map((x) => (x.spell ? { name: x.spell.name, used: x.used } : null)) };
        out.push({ name: `${cls.name} Spells`, kind: 'prepared', tradition, attribute, proficiency, slots, spells: onePer(free.filter((g) => g.spell!.type === 'Spell').map((g) => known(g.spell!))) });
      }
      const font = cls.id === 'cleric' && c.spells.font ? spellByName(c.spells.font) : undefined;
      if (font) {
        const n = FONT_SLOTS(c.level);
        out.push({ name: 'Divine Font', kind: 'prepared', tradition: 'divine', attribute, proficiency, spells: [],
          slots: { [highestRank(c.level)]: { max: n, left: n - (c.used?.font ?? 0), prepared: Array.from({ length: n }, (_, i) => ({ name: font.name, used: i < (c.used?.font ?? 0) })) } } });
      }
    }
    const focus = granted.filter((g) => g.spell && isFocus(g.spell)).map((g) => known(g.spell!));
    if (focus.length) out.push({ name: `${cls.name} Focus Spells`, kind: 'focus', tradition, attribute, proficiency, slots: {}, spells: onePer(focus) });
  }
  // Archetypes, and focus spells of classes that don't cast (monks, rangers).
  const withSlots = new Set(castings(c).map((x) => x.id));
  for (const x of spellSources(c)) {
    const tradition = (x.tradition ?? 'arcane').toLowerCase();
    if (withSlots.has(x.id) && x.tradition) {
      const slots: FoundryCasting['slots'] = {};
      const cantrips = [...archetypeSpellSlots(c).filter((s) => s.casting === x.id && s.rank === 0).map((s) => getSpell(c.spells[s.key])),
        ...extra.filter((e) => e.casting === x.id && e.spell.type === 'Cantrip').map((e) => e.spell)];
      const more = extra.filter((e) => e.casting === x.id && e.spell.type !== 'Cantrip');
      const ranks = archetypeCastingRanks(c, x.id);
      if (!x.spontaneous) slots[0] = { max: cantrips.length, left: cantrips.length, prepared: cantrips.map((s) => (s ? { name: s.name, used: false } : null)) };
      for (const r of ranks) slots[r.rank] = { max: r.total, left: r.total - r.used, ...(x.spontaneous ? {} : { prepared: r.spells.map((s) => (s.spell ? { name: s.spell.name, used: s.used } : null)) }) };
      const spells = x.spontaneous ? [...cantrips.filter((s): s is SpellDef => Boolean(s)).map((s) => known(s)), ...ranks.flatMap((r) => r.spells.filter((s) => s.spell).map((s) => known(s.spell!, r.rank)))]
        : more.map((e) => known(e.spell));
      out.push({ name: `${x.name} Archetype Spells`, kind: x.spontaneous ? 'spontaneous' : 'prepared', tradition, attribute: x.attr, proficiency: x.rank, slots, spells: onePer(spells) });
    }
    const focus = archetypeFocusSpells(c).filter((s) => s.casting === x.id && s.spell).map((s) => known(s.spell!));
    if (focus.length) out.push({ name: `${x.name} Focus Spells`, kind: 'focus', tradition, attribute: x.attr, proficiency: x.rank, slots: {}, spells: onePer(focus) });
  }
  const innate = innateSpells(c);
  for (const tradition of new Set(innate.map((s) => s.tradition))) {
    out.push({ name: `${tradition} Innate Spells`, kind: 'innate', tradition: tradition.toLowerCase(), attribute: 'cha', proficiency: 1, slots: {},
      spells: onePer(innate.filter((s) => s.tradition === tradition).map((s) => ({ ...known(s.spell, s.castRank), ...(s.perDay ? { perDay: s.perDay } : {}) }))) });
  }
  return out;
}

// ---------- The whole character ----------

export function foundryCharacter(saved: Choices, id: string): FoundryCharacter {
  // Skills trained for one day (Ancestral Longevity) stay behind: Foundry would keep them for good.
  const c = withoutTodaysPicks(inPlay(saved));
  const blocked = foundryBlocker(c);
  if (blocked) throw new Error(blocked);
  const ancestry = getAncestry(c)!, heritage = getHeritage(c)!, background = getBackground(c)!, cls = getClass(c)!, deity = getDeity(c);
  const slots = featSlots(c);
  const subs = getSubclasses(c);
  const picked = (list: (Attribute | null)[] | undefined) => (list ?? []).filter((a): a is Attribute => Boolean(a));

  const heritageFeat = slots.find((s) => s.key === '1-general-heritage');
  const sanctification = sanctificationOf(c);
  const classAnswers: FoundryAnswer[] = [
    ...answer(cls.name, c.classSkillChoice),
    ...(deity ? answer(['Deity', 'Sanctification'], sanctification ?? 'none') : []),
    ...(c.spells.font ? answer('Divine Font', c.spells.font) : []),
    ...pickAnswers(c, 'class', (key) => [CLASS_PICK_FEATURE[key] ?? key]),
    ...subs.flatMap((o) => {
      const names = optionNames(o);
      const asker = Object.keys(ASKED_BY).find((g) => o.id.startsWith(`${g}-`));
      return [
        ...answer(asker ? ASKED_BY[asker] : [], ...names).map((a): FoundryAnswer => ({ ...a, any: true })),
        ...draconic(o),
        ...(o.skillChoice ? answer(names, c.subclassSkill) : []),
        ...pickAnswers(c, `sub:${o.id}`, () => [...names, ...(o.feats ?? [])]),
        ...slots.filter((s) => s.key === `1-class-${o.id}`).flatMap((s) => givenFeat(c, slots, s, names)),
      ];
    }),
  ];

  const feats = slots.map((s) => getFeat(c.feats[s.key])).filter((f): f is FeatDef => Boolean(f));
  // Dedications ask whether their class DC uses Strength or Dexterity. The app has no such pick: take the higher one.
  const dedications = feats.filter((f) => f.traits.includes('Dedication')).map((f) => foundryName(f.name));
  const mods = attributesAt(c, c.level);
  const common: FoundryAnswer[] = [
    ...(dedications.length ? answer(dedications, ...(mods.dex > mods.str ? ['Dexterity', 'dex'] : ['Strength', 'str'])) : []),
    ...(deity ? answer(['Deity', 'Sanctification'], sanctification ?? 'none') : []),
    ...answer('Clan Dagger', 'Clan Dagger'),
  ];

  const ranks = skillRanksAt(c, c.level);
  const early = new Set([...grantedSkills(c), ...c.extraSkills]);
  const sheet = buildSheet({ ...c, effects: {} })!;
  const skillRows = skillsFor(false).map((s) => [slug(s), ranks[s]] as const);
  const isLore = (name: string) => !skillsFor(false).some((s) => s === name);
  const bio = c.bio ?? {};
  const fixed = ancestryFixed(ancestry, c.altAncestryBoosts).boosts;
  const held = new Map(wieldedWeapons(c).map((w) => [w.item.id, w.hands]));
  const book = hasAlchemy(c) ? formulaBook(c) : [];

  return {
    format: 'pf2e-character-builder', version: 1, system: 'pf2e', id, name: c.name || 'Unnamed hero', level: c.level,
    ancestry: { name: ancestry.name, answers: [] },
    heritage: { name: heritage.name, answers: [
      // The app has no separate pick for Skilled Human's skill: any extra trained skill will do.
      ...(heritage.grantsSkillChoice ? answer(heritage.name, c.extraSkills.at(-1)) : []),
      ...pickAnswers(c, 'heritage', () => [heritage.name]),
      ...(heritageFeat ? givenFeat(c, slots, heritageFeat, [heritage.name]) : []),
    ] },
    background: { name: background.name, answers: answer(background.name, backgroundSkill(c), backgroundLore(c)) },
    class: { name: cls.name, answers: classAnswers },
    deity: deity ? { name: deity.name, answers: [] } : null,
    boosts: {
      ancestry: [...fixed, ...picked(c.ancestryFree)], ancestryAlternate: c.altAncestryBoosts, background: picked([c.backgroundBoost, c.backgroundFree]), class: c.keyAttribute!,
      levels: Object.fromEntries([[1, picked(c.freeBoosts)], ...[5, 10, 15, 20].filter((L) => L <= c.level).map((L) => [L, picked(c.levelBoosts[L])])]),
      apex: c.apex ?? null,
    },
    skills: {
      base: Object.fromEntries(skillRows.map(([s, r], i) => [s, early.has(skillsFor(false)[i]) ? r : 0])),
      final: Object.fromEntries(skillRows),
    },
    lores: sheet.skills.filter((s) => isLore(s.name) && s.name !== 'Lore (not named yet)').map((s) => ({ name: s.name, rank: s.rank })),
    feats: slots.filter((s) => !s.parent && s !== heritageFeat && !subs.some((o) => s.key === `1-class-${o.id}`)).flatMap((s) => {
      const f = getFeat(c.feats[s.key]);
      return f ? [featPart(f, s.level, sheetSlot(s), slotAnswers(c, slots, s))] : [];
    }),
    grantedFeats: [
      ...grantedFeatNames(c).flatMap((n) => {
        const f = getGrantedFeat(n, c.classId, c.sources);
        const what = n.match(/ \(([^)]*)\)$/)?.[1];
        return f ? [featPart(f, 1, null, what && f.name !== n ? answer(bare(n), what) : [])] : [];
      }),
      ...slots.filter((s) => s.parent || s === heritageFeat || subs.some((o) => s.key === `1-class-${o.id}`)).flatMap((s) => {
        const f = getFeat(c.feats[s.key]);
        return f ? [featPart(f, s.level, null, slotAnswers(c, slots, s))] : [];
      }),
    ],
    common,
    casting: castingOf(c),
    items: Object.entries(c.inventory ?? {}).flatMap(([itemId, quantity]): FoundryItem[] => {
      const item = getItem(itemId);
      if (!item || quantity < 1) return [];
      const hands = itemId === c.shieldId ? 1 : held.get(itemId) ?? 0;
      return [{ name: foundryName(item.name), quantity, state: itemId === c.armorWorn ? 'worn' : hands ? 'held' : 'carried', hands }];
    }),
    copper: Math.max(0, purse(c)),
    formulas: book.map((f) => bestVariant(c, f)?.name).filter((n): n is string => Boolean(n)).map(foundryName),
    state: { damage: c.damage ?? 0, tempHp: c.tempHp ?? 0, heroPoints: c.heroPoints, focusUsed: c.used?.focus ?? 0 },
    bio: { pronouns: bio.pronouns ?? '', age: bio.age ?? '', height: bio.height ?? '', weight: bio.weight ?? '', appearance: bio.appearance ?? '', personality: bio.personality ?? '', backstory: bio.backstory ?? '' },
    notes: (c.notes ?? []).flatMap((f) => f.notes.map((n) => ({ folder: f.name, title: n.title, text: n.text }))),
    portrait: c.portrait ?? null,
    rules: (c.rules ?? []).slice(),
    expected: {
      hp: sheet.hp, ac: sheet.ac, perception: sheet.perception, classDC: sheet.classDC, spellDC: sheet.spell?.dc ?? null,
      saves: Object.fromEntries(sheet.saves.map((s) => [s.name.toLowerCase(), s.total])),
      skills: Object.fromEntries(sheet.skills.filter((s) => s.name !== 'Lore (not named yet)').map((s) => [slug(s.name), s.total])),
    },
  };
}

/** File name for a character: "Valeros the Bold" → "valeros-the-bold-foundry.json". */
export const foundryFileName = (name: string) => `${slug(name) || 'character'}-foundry.json`;
