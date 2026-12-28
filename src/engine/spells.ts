// Spellcasting: how many cantrips and spell slots a caster has, which spells fit each one,
// and the spells a class or subclass hands out for free.
import { allSpellPrintings, spells as ALL_SPELLS } from '../rules/all';
import type { SpellDef } from '../rules/types';
import { activeSystem, bookOn } from '../rules/sources';
import { featsAt, getClass, getSubclasses } from './character';
import { extraSpells, masteredSpells, pickFocusSpells, pickRepertoireSpells } from './picks';
import { deityClericSpells, deityFocusSpells, fontOptions, getDeity } from './deity';
import { archetypeFocusSpells, castings, firstFocusSpell, fromArchetype, pickedPsiCantrips } from './archetypes';
import { CASTING } from '../rules/archetypes';
import { psiCantrips } from '../rules/subclasses';
import { attunedApparitions, vesselSpells } from './apparitions';
import type { Choices } from './character';

const BY_ID = new Map(allSpellPrintings.map((s) => [s.id, s]));
// Spell names repeat between Pathfinder and Starfinder (Heal, Daze...): look in the game on screen first.
const BY_NAME = new Map<string, SpellDef>();
const BY_NAME_SF = new Map<string, SpellDef>();
for (const s of ALL_SPELLS) {
  const map = s.source?.startsWith('sf-') ? BY_NAME_SF : BY_NAME;
  if (!map.has(s.name.toLowerCase())) map.set(s.name.toLowerCase(), s);
}
export const getSpell = (id: string | undefined) => (id ? BY_ID.get(id) : undefined);
export const spellByName = (name: string) => {
  const k = name.toLowerCase().trim();
  return (activeSystem() === 'sf2e' ? BY_NAME_SF.get(k) : BY_NAME.get(k)) ?? BY_NAME.get(k) ?? BY_NAME_SF.get(k);
};

const ORDINAL = ['', '1st', '2nd', '3rd'];
export const RANK_LABEL = (r: number) => (r === 0 ? 'Cantrips' : `${ORDINAL[r] ?? `${r}th`} rank`);

export type SpellSlotKind = 'cantrip' | 'slot' | 'curriculum' | 'choice';
export interface SpellSlot {
  key: string;
  /** 0 for cantrips. */
  rank: number;
  kind: SpellSlotKind;
  label: string;
  /** When set, only spells with these names fit (curriculum, fixed choices). */
  only?: string[];
  /** The archetype this slot comes from (Casting id). Missing for the class's own slots. */
  casting?: string;
}

export interface Caster {
  tradition: string | null; // null until a witch picks a patron or a sorcerer a bloodline
  /** Bards, sorcerers and oracles choose a repertoire; everyone else prepares spells each day. */
  spontaneous: boolean;
  /** Only focus spells, no spell slots (champions). */
  focusOnly?: boolean;
}

const SPONTANEOUS = ['bard', 'sorcerer', 'oracle', 'mystic', 'witchwarper', 'psychic'];
/** Sorcerers and oracles get 3 slots when a rank opens and 4 after; other casters 2 then 3. */
const BIG_SLOTS = ['sorcerer', 'oracle', 'mystic', 'witchwarper'];
/** Classes whose subclass hands out the first spell of each rank, so they pick one fewer (sorcerer gifts, mystic connection, witchwarper paradox). */
const GIFT_CLASSES = ['sorcerer', 'mystic', 'witchwarper'];

export function casterOf(c: Choices): Caster | null {
  const cls = getClass(c);
  if (!cls?.spellcasting) return null;
  const fromSubclass = getSubclasses(c).find((o) => o.tradition)?.tradition;
  const tradition = ['witch', 'sorcerer', 'mystic', 'witchwarper'].includes(cls.id) ? fromSubclass ?? null : cls.spellcasting.tradition;
  return { tradition, spontaneous: SPONTANEOUS.includes(cls.id), focusOnly: cls.spellcasting.focusOnly };
}

/** Spell slots of one rank at a level: 2 when the rank opens, 3 from the next level (3 and 4 with big = true). Rank 10 is a single slot at 19. */
export function slotsOfRank(rank: number, level: number, big = false): number {
  if (rank === 10) return level >= 19 ? 1 : 0;
  const opens = rank * 2 - 1;
  return level < opens ? 0 : (level === opens ? 2 : 3) + (big ? 1 : 0);
}
/** Psychics get 1 slot when a rank opens and 2 after. Animists do too, for the spells they prepare, but not at 10th rank. */
const SMALL_SLOTS = ['psychic', 'animist'];
const slotsFor = (classId: string, rank: number, level: number) =>
  (!SMALL_SLOTS.includes(classId) ? slotsOfRank(rank, level, BIG_SLOTS.includes(classId))
    : rank === 10 ? (classId === 'psychic' && level >= 19 ? 1 : 0) : Math.max(0, slotsOfRank(rank, level) - 1));
/** How many cantrips a class picks; psychics also get their psi cantrips, animists their apparitions' ones. */
const CANTRIPS: Record<string, number> = { psychic: 3, animist: 2 };
/** Spells a subclass adds to the repertoire for free (sorcerer gifts, oracle granted spells), by rank. */
const giftsOf = (c: Choices) => Object.assign({}, ...getSubclasses(c).map((o) => o.gifts ?? {})) as Record<number, string>;
export const highestRank = (level: number) => (level >= 19 ? 10 : Math.min(9, Math.ceil(level / 2)));

/** Spells named in a wizard school's curriculum, by rank (0 = cantrips). */
export function curriculum(c: Choices): Record<number, string[]> | null {
  const school = getSubclasses(c).find((o) => o.id.startsWith('arcane-school-'));
  if (!school || school.id === 'arcane-school-unified-magical-theory') return null;
  const part = school.text.split('**Curriculum**')[1]?.split('**School Spells**')[0];
  if (!part) return null;
  const out: Record<number, string[]> = {};
  const re = /-\s*(Cantrips|(\d+)(?:st|nd|rd|th)):\s*\n?([^\n-][^\n]*)/g;
  for (const m of part.matchAll(re)) out[m[2] ? Number(m[2]) : 0] = m[3].split(',').map((x) => x.trim()).filter(Boolean);
  return out;
}

export const FONT_SLOTS = (level: number) => (level >= 15 ? 6 : level >= 5 ? 5 : 4);

/** Every spell choice the character makes, up to their level. */
export function spellSlots(c: Choices, level = c.level): SpellSlot[] {
  const caster = casterOf(c);
  const cls = getClass(c);
  if (!caster || !cls || caster.focusOnly) return [];
  const out: SpellSlot[] = [];
  const word = caster.spontaneous ? 'Repertoire spell' : 'Prepared spell';
  // A sorcerer's first spell of each rank (and one cantrip) is the bloodline's gift, so there is one pick fewer.
  const gifts = GIFT_CLASSES.includes(cls.id) ? giftsOf(c) : {};
  const cantrips = GIFT_CLASSES.includes(cls.id) && gifts[0] ? 4 : CANTRIPS[cls.id] ?? 5;
  for (let i = 0; i < cantrips; i++) out.push({ key: `c-${i}`, rank: 0, kind: 'cantrip', label: caster.spontaneous ? 'Cantrip' : 'Prepared cantrip' });
  const cur = cls.id === 'wizard' ? curriculum(c) : null;
  if (cur) out.push({ key: 'c-cur', rank: 0, kind: 'curriculum', label: 'Curriculum cantrip', only: cur[0] ?? [] });
  for (let r = 1; r <= highestRank(level); r++) {
    // A psychic knows two 10th-rank spells, with one slot for them.
    const picks = cls.id === 'psychic' && r === 10 ? 2 : slotsFor(cls.id, r, level) - (gifts[r] && r <= 9 ? 1 : 0);
    for (let i = 0; i < picks; i++) out.push({ key: `${r}-${i}`, rank: r, kind: 'slot', label: word });
    if (cur && r <= 9) out.push({ key: `${r}-cur`, rank: r, kind: 'curriculum', label: 'Curriculum spell', only: Object.entries(cur).filter(([k]) => Number(k) >= 1 && Number(k) <= r).flatMap(([, v]) => v) });
  }
  if (cls.id === 'cleric') out.push({ key: 'font', rank: 0, kind: 'choice', label: 'Divine font', only: fontOptions(c) });
  if (cls.id === 'witch') out.push({ key: 'hex', rank: 0, kind: 'choice', label: 'Starting hex', only: ["Patron's Puppet", 'Phase Familiar'] });
  return out;
}

/** Spell choices from spellcasting archetypes: cantrips, then one or two spells for each rank with slots. */
export function archetypeSpellSlots(c: Choices): SpellSlot[] {
  return castings(c).filter((x) => x.tradition && !x.fixed).flatMap((x) => {
    // An apprentice's cantrips use the class's own slot keys, so they are still there at level 1.
    const slot = (key: string, rank: number, label: string): SpellSlot => ({ key: x.apprentice ? key : `${x.id}/${key}`, rank, kind: rank ? 'slot' : 'cantrip', label, casting: x.id });
    return [
      ...Array.from({ length: x.cantrips }, (_, i) => slot(`c-${i}`, 0, x.spontaneous || x.apprentice ? 'Cantrip' : 'Prepared cantrip')),
      ...Object.entries(x.slots).flatMap(([r, n]) => Array.from({ length: n }, (_, i) => slot(`${r}-${i}`, Number(r), x.spontaneous ? 'Repertoire spell' : 'Prepared spell'))),
    ];
  });
}

/** The archetype spell slots a feat gives: a dedication's cantrips, "Basic Bard Spellcasting" and so on, or the second slots of a breadth feat. */
export function slotsFromFeat(c: Choices, feat: string): SpellSlot[] {
  const special = Object.keys(CASTING).flatMap((n) => Object.entries(CASTING[n].feats ?? {}).map(([step, f]) => ({ n, step, f }))).find((x) => x.f === feat);
  if (special) return special.step === 'Dedication' ? [] : slotsFromFeat(c, `${special.step} ${special.n} Spellcasting`);
  const breadth = Object.keys(CASTING).find((n) => CASTING[n].breadth === feat);
  const m = feat.match(/^(?:(Basic|Expert|Master) (.+) Spellcasting|(.+) Dedication)$/);
  const name = breadth ?? m?.[2] ?? m?.[3];
  const x = name ? castings(c).find((y) => y.name === name) : undefined;
  if (!x) return [];
  const [low, high] = m?.[3] ? [0, 0] : ({ Basic: [1, 3], Expert: [4, 6], Master: [7, 8] } as Record<string, number[]>)[m?.[1] ?? ''] ?? [1, 10];
  return archetypeSpellSlots(c).filter((s) => s.casting === x.id && s.rank >= low && s.rank <= high && (s.rank === 0 || s.key.endsWith('-1') === Boolean(breadth)));
}

/** Extra spells a slot can hold: ones feats let you prepare, whatever list they are on. */
const preparable = (c: Choices, slot: SpellSlot) =>
  new Set(extraSpells(c).filter((x) => x.casting === slot.casting && !(x.noHeighten && slot.rank > x.spell.rank)).map((x) => x.spell.id));

/** Spells that fit an archetype's slot: its tradition, plus the deity's spells for clerics. */
function spellsForArchetype(c: Choices, slot: SpellSlot): SpellDef[] {
  const x = castings(c).find((y) => y.id === slot.casting);
  if (!x?.tradition) return [];
  const same = archetypeSpellSlots(c).filter((y) => y.casting === slot.casting && y.rank === slot.rank && y.key !== slot.key).map((y) => c.spells[y.key]);
  const taken = new Set(x.spontaneous || slot.rank === 0 ? same : []);
  const extra = x.spontaneous || slot.rank === 0 ? new Set<string>() : preparable(c, slot);
  const deity = new Set(x.name === 'Cleric' ? deityClericSpells(c).map((s) => s.id) : []);
  return ALL_SPELLS.filter((s) => bookOn(c.sources, s.source) && s.type === (slot.rank ? 'Spell' : 'Cantrip') && (s.traditions.includes(x.tradition!) || deity.has(s.id) || extra.has(s.id))
    && s.rank <= Math.max(1, slot.rank) && !taken.has(s.id)
    // An eldritch archer's cantrip has to be one that needs a spell attack roll.
    && (!CASTING[x.name]?.trait || s.traits.includes(CASTING[x.name].trait!))
    && (x.name !== 'Eldritch Archer' || slot.rank > 0 || s.traits.includes('Attack')))
    .sort((a, b) => b.rank - a.rank || (a.rarity === 'common' ? 0 : 1) - (b.rarity === 'common' ? 0 : 1) || a.name.localeCompare(b.name));
}

/** Spells that fit a slot, best match first. */
export function spellsForSlot(c: Choices, slot: SpellSlot): SpellDef[] {
  if (slot.casting) return spellsForArchetype(c, slot);
  const caster = casterOf(c);
  if (!caster) return [];
  if (slot.only) return slot.only.map(spellByName).filter((s): s is SpellDef => Boolean(s));
  const type = slot.rank === 0 ? 'Cantrip' : 'Spell';
  const takenSameRank = caster.spontaneous
    ? new Set(spellSlots(c).filter((x) => x.rank === slot.rank && x.key !== slot.key).map((x) => c.spells[x.key]).filter(Boolean))
    : new Set<string>();
  if (caster.spontaneous) for (const x of extraSpells(c)) if (!x.casting && (x.spell.type === 'Cantrip' ? slot.rank === 0 : x.rank === slot.rank)) takenSameRank.add(x.spell.id);
  // Clerics add their deity's cleric spells to their spell list.
  const deity = getClass(c)?.id === 'cleric' ? new Set(deityClericSpells(c).map((s) => s.id)) : new Set<string>();
  const extra = caster.spontaneous || slot.rank === 0 ? new Set<string>() : preparable(c, slot);
  return ALL_SPELLS.filter((s) => bookOn(c.sources, s.source) && s.type === type && caster.tradition && (s.traditions.includes(caster.tradition) || deity.has(s.id) || extra.has(s.id))
    && s.rank <= Math.max(1, slot.rank) && !takenSameRank.has(s.id))
    .sort((a, b) => b.rank - a.rank || (a.rarity === 'common' ? 0 : 1) - (b.rarity === 'common' ? 0 : 1) || a.name.localeCompare(b.name));
}

/** All the slots a slot's spell window fills: same rank and kind, from the same class or archetype. */
export const slotGroup = (c: Choices, slot: SpellSlot): SpellSlot[] =>
  (slot.casting ? archetypeSpellSlots(c) : spellSlots(c)).filter((s) => s.casting === slot.casting && s.rank === slot.rank && s.kind === slot.kind);

/** Whether the same spell can fill several of these slots: prepared spells can, cantrips and repertoires can't. */
export const canRepeat = (c: Choices, slot: SpellSlot): boolean => {
  const spontaneous = slot.casting ? castings(c).find((x) => x.id === slot.casting)?.spontaneous : casterOf(c)?.spontaneous;
  return slot.rank > 0 && slot.kind === 'slot' && !spontaneous;
};

/** Where the next spell added from a slot's window goes: the slot itself, else the next empty one. */
export const nextSlot = (c: Choices, slot: SpellSlot): SpellSlot | undefined =>
  [slot, ...slotGroup(c, slot)].find((s) => !getSpell(c.spells[s.key]));

export interface GrantedSpell { name: string; why: string; spell?: SpellDef; note?: string; /** The rank it is known at, when not its own. */ rank?: number }

/** Spells you get without choosing: composition and hex cantrips, focus spells, the divine font. */
export function grantedSpells(c: Choices): GrantedSpell[] {
  const cls = getClass(c);
  if (!cls?.spellcasting) return [];
  const out: GrantedSpell[] = [];
  const add = (name: string, why: string, note?: string) => out.push({ name: spellByName(name)?.name ?? name, why, spell: spellByName(name), note });
  const subs = getSubclasses(c);
  const field = (text: string, label: string) => text.match(new RegExp(`\\*\\*${label}\\*\\*\\s*([^\\n*]+)`))?.[1].trim();
  if (cls.id === 'bard') {
    add('Courageous Anthem', 'Composition cantrip');
    add('Counter Performance', 'Composition focus spell');
    if (featsAt(c, c.level).some((f) => f.name === "Songbird's Call")) add("Songbird's Call", 'Composition focus spell');
    for (const o of subs) { const m = field(o.text, 'Muse Spell'); if (m) add(m, `${o.name} muse`, 'Added to your repertoire'); }
  }
  if (cls.id === 'cleric') {
    const font = c.spells.font ? spellByName(c.spells.font)?.name : null;
    if (font) add(font, 'Divine font', `${FONT_SLOTS(c.level)} extra slots at ${RANK_LABEL(highestRank(c.level)).toLowerCase()}, only for ${font.toLowerCase()}`);
  }
  if (cls.id === 'druid') {
    for (const o of subs) if (firstFocusSpell(o)) add(firstFocusSpell(o)!, `${o.name} order spell`);
  }
  if (cls.id === 'witch') {
    for (const o of subs) {
      const hex = o.text.match(/(?:gain|learn) the ([\w' -]+?) hex(?: cantrip)?\b/i)?.[1];
      if (hex) add(hex, `${o.name} hex cantrip`);
      const fam = o.text.match(/familiar learns ([^.\n]+)/i)?.[1];
      if (fam) {
        const one = spellByName(fam);
        if (one) add(one.name, `${o.name} lesson`, 'Your familiar knows this spell');
        else out.push({ name: fam.replace(/^your choice of /, 'Your choice of '), why: `${o.name} lesson`, note: 'Your familiar knows this spell' });
      }
    }
    if (c.spells.hex) add(c.spells.hex, 'Starting hex');
  }
  if (cls.id === 'wizard') {
    for (const o of subs) {
      const initial = o.text.match(/Initial:\s*([^\n]+)/)?.[1];
      if (initial) add(initial, `${o.name} school spell`);
    }
  }
  const GIFT_WORDS: Record<string, [string, string]> = {
    sorcerer: ['bloodline gift', 'bloodline spell'], oracle: ['mystery spell', 'revelation spell'],
    psychic: ['granted spell', 'focus spell'], mystic: ['connection spell', 'epiphany spell'], witchwarper: ['paradox spell', 'warp spell'],
  };
  if (cls.id === 'psychic') for (const o of subs) if (o.id.startsWith('conscious-mind-')) for (const x of psiCantrips(o.text, c.level)) add(x.name, x.why, 'You can spend a Focus Point to amp it');
  for (const x of pickedPsiCantrips(c)) if (x.own) add(x.name, x.why, 'You can spend a Focus Point to amp it');
  if (cls.id === 'animist') for (const x of vesselSpells(c)) add(x.name, x.why);
  const words = GIFT_WORDS[cls.id];
  if (words) {
    const top = highestRank(c.level);
    for (const o of subs) {
      for (const [r, name] of Object.entries(o.gifts ?? {})) if (Number(r) <= top) add(name, `${o.name} ${words[0]}`, 'In your repertoire');
      if (o.focusSpell) add(o.focusSpell, `${o.name} ${words[1]}`);
    }
  }
  // Domain spells, advanced domain spells, the champion's devotion spell.
  for (const f of deityFocusSpells(c)) if (!fromArchetype(c, f.owner)) add(f.name, f.why);
  // Xenodruid Bond and similar: spells a pick adds to the repertoire.
  for (const x of pickRepertoireSpells(c, highestRank(c.level))) add(x.name, x.why, 'Signature spell in your repertoire');
  // Spells and focus spells picked with feats (Cantrip Expansion, Deep Lore, lessons...).
  for (const x of extraSpells(c)) if (!x.casting) out.push({ name: x.spell.name, why: x.why, spell: x.spell, note: x.note, rank: x.rank });
  for (const f of pickFocusSpells(c)) if (f.of === cls.name) out.push({ name: f.spell.name, why: f.why, spell: f.spell });
  // Starfinder Divine Bond: the deity's cleric spells are signature spells in the repertoire.
  if (featsAt(c, c.level).some((f) => f.name === 'Divine Bond')) {
    const top = highestRank(c.level);
    for (const sp of deityClericSpells(c)) if (sp.rank <= top) add(sp.name, `Divine Bond (${getDeity(c)?.name})`, 'Signature spell in your repertoire');
  }
  return out;
}

export function spellProblems(c: Choices): string[] {
  return [...classSpellProblems(c), ...archetypeSpellProblems(c)];
}
/** Archetype spell slots without a spell, by archetype. */
function archetypeSpellProblems(c: Choices): string[] {
  return castings(c).flatMap((x) => {
    const empty = archetypeSpellSlots(c).filter((s) => s.casting === x.id && !getSpell(c.spells[s.key])).length;
    if (x.apprentice) return empty ? [`Pick ${empty} more cantrip${empty > 1 ? 's' : ''}.`] : [];
    return empty ? [`${x.name} archetype: ${empty} spell${empty > 1 ? 's' : ''} still to pick.`] : [];
  });
}
function classSpellProblems(c: Choices): string[] {
  const caster = casterOf(c);
  if (!caster) return [];
  if (!caster.tradition) return [`Pick your ${({ sorcerer: 'bloodline', mystic: 'connection', witchwarper: 'paradox' } as Record<string, string>)[getClass(c)!.id] ?? 'patron'} first. It sets your spell list.`];
  const slots = spellSlots(c);
  const p: string[] = [];
  const choice = slots.filter((s) => s.kind === 'choice' && !c.spells[s.key]);
  for (const s of choice) p.push(`Pick your ${s.label.toLowerCase()}.`);
  const empty = slots.filter((s) => s.kind !== 'choice' && !getSpell(c.spells[s.key])).length;
  if (empty) p.push(`${empty} spell slot${empty > 1 ? 's are' : ' is'} still empty.`);
  return p;
}

/** Picked spells grouped by rank, for the sheet. */
export function pickedSpells(c: Choices): { rank: number; slot: SpellSlot; spell: SpellDef }[] {
  return spellSlots(c).filter((s) => s.kind !== 'choice').map((slot) => ({ rank: slot.rank, slot, spell: getSpell(c.spells[slot.key])! })).filter((x) => x.spell);
}

// ---------- Casting from the sheet ----------

export interface CastRank {
  rank: number;
  /** Slots of this rank (prepared: one per slot; spontaneous: shared by the whole rank). */
  total: number;
  used: number;
  /** Spells you can cast with this rank, each with the slot key it uses (prepared) or none (spontaneous). */
  spells: { key: string; spell: SpellDef | undefined; used: boolean; curriculum: boolean; /** The feat behind a slot of its own (Spell Mastery). */ why?: string }[];
}

/** Slots per rank and what is in them, with how many are used since the last rest. */
export function castingRanks(c: Choices): CastRank[] {
  const caster = casterOf(c);
  if (!caster) return [];
  const slots = spellSlots(c).filter((s) => s.kind === 'slot' || s.kind === 'curriculum');
  const mastered = masteredSpells(c);
  const ranks = [...new Set(slots.map((s) => s.rank))].filter((r) => r > 0);
  return ranks.map((rank) => {
    const here = slots.filter((s) => s.rank === rank);
    const spells = here.map((s) => ({ key: s.key, spell: getSpell(c.spells[s.key]), used: !caster.spontaneous && Boolean(c.used?.slots[s.key]), curriculum: s.kind === 'curriculum' } as CastRank['spells'][number]));
    // Spells a subclass adds to a bard's repertoire (the muse spell) can be cast with these slots too.
    if (caster.spontaneous) for (const g of grantedSpells(c)) if (g.spell?.type === 'Spell' && (g.rank ?? g.spell.rank) === rank) spells.push({ key: `granted-${g.spell.id}`, spell: g.spell, used: false, curriculum: false });
    for (const m of mastered) if (m.spell.rank === rank) spells.push({ key: m.key, spell: m.spell, used: Boolean(c.used?.slots[m.key]), curriculum: false, why: m.why });
    const total = caster.spontaneous ? slotsFor(getClass(c)!.id, rank, c.level) : spells.length;
    const used = caster.spontaneous ? Math.min(total, c.used?.ranks[rank] ?? 0) : spells.filter((x) => x.used).length;
    return { rank, total, used, spells };
  });
}

/** An archetype's slots per rank and what is in them. Spontaneous ones count uses under the archetype's id. */
export function archetypeCastingRanks(c: Choices, id: string): CastRank[] {
  const x = castings(c).find((y) => y.id === id);
  if (!x) return [];
  const slots = archetypeSpellSlots(c).filter((s) => s.casting === id);
  return Object.entries(x.slots).map(([r, total]) => {
    // Apparitions' spells are fixed, and any slot can cast the lower-rank ones too.
    if (x.fixed) {
      const known = Object.entries(x.fixed).filter(([k]) => Number(k) > 0 && Number(k) <= Number(r)).reverse().flatMap(([, names]) => names);
      return { rank: Number(r), total, used: Math.min(total, c.used?.ranks[`${id}/${r}`] ?? 0), spells: known.map((n) => ({ key: `${id}-${r}-${n}`, spell: spellByName(n), used: false, curriculum: false })).filter((y) => y.spell) };
    }
    const spells = slots.filter((s) => s.rank === Number(r)).map((s) => ({ key: s.key, spell: getSpell(c.spells[s.key]), used: !x.spontaneous && Boolean(c.used?.slots[s.key]), curriculum: false }));
    if (x.spontaneous) for (const e of extraSpells(c)) if (e.casting === id && e.spell.type === 'Spell' && e.rank === Number(r)) spells.push({ key: `extra-${e.spell.id}`, spell: e.spell, used: false, curriculum: false });
    return { rank: Number(r), total, spells, used: x.spontaneous ? Math.min(total, c.used?.ranks[`${id}/${r}`] ?? 0) : spells.filter((s) => s.used).length };
  });
}

/** Focus spells you know (not cantrips): each adds a Focus Point, up to 3. */
export function focusPool(c: Choices): number {
  // Psychics and animists have a pool of their own size, which other focus spells add to.
  const id = getClass(c)?.id;
  const own = id === 'psychic' ? (c.level >= 5 ? 3 : 2) : id === 'animist' && attunedApparitions(c).length ? 1 + (c.level >= 7 ? 1 : 0) + (c.level >= 15 ? 1 : 0) - vesselSpells(c).length : 0;
  const psi = id !== 'psychic' && featsAt(c, c.level).some((f) => f.name === 'Psi Development') ? 1 : 0;
  return Math.min(3, Math.max(psi, own + new Set([...grantedSpells(c), ...archetypeFocusSpells(c)].filter((g) => g.spell?.type === 'Focus').map((g) => g.name)).size));
}

/** Cleric divine font: extra heal or harm slots at the highest rank. */
export function fontPool(c: Choices): { spell: string; rank: number; total: number } | null {
  if (getClass(c)?.id !== 'cleric' || !c.spells.font) return null;
  return { spell: c.spells.font, rank: highestRank(c.level), total: FONT_SLOTS(c.level) };
}

/**
 * What a spell rolls when cast at a given rank: the "To hit" cell (spell attack, or the save the
 * target makes against your DC) and the "Damage" cell (or healing), worked out from the rules text.
 * Heightening is applied for "Heightened (+N) ... increases by XdY" spells.
 */
export function spellRoll(spell: SpellDef, castRank: number, attack: number, dc: number): { hit: string; damage: string } {
  const fmt = (n: number) => (n >= 0 ? `+${n}` : `${n}`);
  const hit = spell.traits.includes('Attack') ? fmt(attack)
    : spell.defense ? `${spell.defense.replace(/^basic /i, '')} DC ${dc}` : '—';
  const [body, ...rest] = spell.text.split('**Heightened');
  const main = body.split('\n')[0];
  const parts: { n: number; die: number; plus: number; type: string }[] = [];
  const seen = new Set<string>();
  let lastEnd = -1;
  for (const m of main.matchAll(/(\d+)d(\d+)(?:\s*\+\s*(\d+))?\s+((?:persistent )?[a-z]+)\s+damage/g)) {
    const prev = parts[parts.length - 1];
    // "2d6 slashing damage or 2d6 piercing damage" is one roll with a choice of type.
    if (prev && main.slice(lastEnd, m.index).trim() === 'or' && prev.n === +m[1] && prev.die === +m[2]) { prev.type += ` or ${m[4]}`; lastEnd = m.index! + m[0].length; continue; }
    lastEnd = m.index! + m[0].length;
    if (seen.has(m[4])) continue;
    seen.add(m[4]);
    parts.push({ n: +m[1], die: +m[2], plus: +(m[3] ?? 0), type: m[4] });
  }
  if (!parts.length) {
    const m = main.match(/(?:equal to|deals?) (\d+)d(\d+)(?:\s*\+\s*(\d+))?/);
    if (m && /damage/.test(main)) parts.push({ n: +m[1], die: +m[2], plus: +(m[3] ?? 0), type: '' });
  }
  const heal = main.match(/(?:restores?|regain) (\d+)d(\d+)(?:\s*\+\s*(\d+))? Hit Points/);
  const healPart = heal ? [{ n: +heal[1], die: +heal[2], plus: +(heal[3] ?? 0), type: 'healing' }] : [];
  const all = [...parts, ...healPart];
  if (!all.length) return { hit, damage: '—' };
  // Heightening: every N ranks above the spell's own, add the listed dice to the matching part.
  const h = rest.join('**Heightened').match(/^ \(\+(\d+)\)\*\*([^\n]*)/);
  if (h && castRank > spell.rank) {
    const steps = Math.floor((castRank - spell.rank) / +h[1]);
    const adds = [...h[2].matchAll(/increases? by (\d+)d(\d+)|and (\d+)d(\d+)/g)].map((m) => ({ n: +(m[1] ?? m[3]), die: +(m[2] ?? m[4]) }));
    const used = new Set<number>();
    for (const add of adds) {
      const i = all.findIndex((p, k) => !used.has(k) && p.die === add.die);
      if (i >= 0) { all[i].n += add.n * steps; used.add(i); }
    }
  }
  const text = (p: (typeof all)[number]) => `${p.n}d${p.die}${p.plus ? `+${p.plus}` : ''}${p.type ? ` ${p.type}` : ''}`;
  return { hit, damage: all.map(text).join(' + ') };
}
