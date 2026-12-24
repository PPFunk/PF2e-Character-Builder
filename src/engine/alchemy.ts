// Alchemist: the formula book, daily infused items (advanced alchemy), versatile vials and bombs.
// Rules from Player Core 2 (Alchemy class feature, research fields, Quick Alchemy).
import { items as ALL_ITEMS } from '../rules/all';
import { bookOn } from '../rules/sources';
import type { ItemDef } from '../rules/types';
import { WEAPON_TRAINING } from '../rules/equipment';
import { itemBonuses, type Bonused } from './bonuses';
import { attributesAt, bonusContext, effectInfo, featsAt, getClass, getSubclasses, profPart, profsAt } from './character';
import { activeMods, modsFor } from './effects';
import { apprenticeKind, autoBonuses, profLevel } from './optional';
import type { Part } from './character';
import type { Choices } from './character';

export const isAlchemist = (c: Choices) => getClass(c)?.id === 'alchemist';

/** Level 0 apprentice alchemists only have the advanced alchemy part: two items a day, from two 1st-level formulas. */
export const isApprenticeAlchemist = (c: Choices) => apprenticeKind(c) === 'alchemist';
const APPRENTICE_ITEMS = 2;
/** The highest item level the character can make. */
const craftLevel = (c: Choices) => Math.max(1, c.level);

/** Alchemy from archetypes. With several sources you use the highest number, but can make items any of them allows. */
interface ArchetypeAlchemy { /** Versatile vials a day (Alchemist Dedication). */ vials: number; /** Free items a day. */ daily: number;
  /** Makes items from a formula book (Alchemist archetype). */ book: boolean;
  /** Kinds of items made without a formula: Healing (herbalist) and Poison (poisoner). */ kinds: string[] }
export function archetypeAlchemy(c: Choices): ArchetypeAlchemy {
  const names = featsAt(c, c.level).map((f) => f.name);
  const count = (n: string) => names.filter((x) => x === n).length;
  const kit = (dedication: string, more: string) => (count(dedication) ? 4 + 2 * Math.min(2, count(more)) : 0);
  const herbs = kit('Herbalist Dedication', 'Advanced Herbalism'), poisons = kit('Poisoner Dedication', 'Advanced Poisoncraft');
  return {
    vials: count('Alchemist Dedication') ? 4 + Math.min(3, count('Voluminous Vials')) : 0,
    daily: Math.max(count('Advanced Alchemy') ? 4 : 0, herbs, poisons),
    book: count('Alchemist Dedication') > 0, kinds: [...(herbs ? ['Healing'] : []), ...(poisons ? ['Poison'] : [])],
  };
}
/** Does this character make alchemical items, as an alchemist or through an archetype? */
export const hasAlchemy = (c: Choices) => { const a = archetypeAlchemy(c); return isAlchemist(c) || isApprenticeAlchemist(c) || a.vials > 0 || a.daily > 0; };

/** "Alchemist's Fire (Lesser)" → "Alchemist's Fire". One formula covers every version of an item. */
export const formulaBase = (name: string) => name.replace(/ \((Minor|Lesser|Moderate|Greater|Major|True)\)$/, '');

export interface Formula { base: string; /** Every version, lowest level first. */ variants: ItemDef[]; level: number; traits: string[]; summary: string }

const ALCHEMICAL = ALL_ITEMS.filter((i) => i.traits.includes('Alchemical') && i.traits.includes('Consumable') && i.rarity === 'common');
const FORMULAS: Formula[] = (() => {
  const by = new Map<string, ItemDef[]>();
  for (const i of ALCHEMICAL) by.set(formulaBase(i.name), [...(by.get(formulaBase(i.name)) ?? []), i]);
  return [...by].map(([base, v]) => {
    const variants = v.sort((a, b) => a.level - b.level);
    return { base, variants, level: variants[0].level, traits: variants[0].traits, summary: variants[0].summary };
  }).sort((a, b) => a.base.localeCompare(b.base));
})();
export const getFormula = (base: string | undefined) => FORMULAS.find((f) => f.base === base);

export interface FormulaSlot { key: string; level: number; label: string; why: string; fits: (f: Formula) => boolean }

const firstLevel = (f: Formula) => f.level <= 1;
/** Each research field starts with two 1st-level formulas of its kind. */
const FIELD: Record<string, { label: string; fits: (f: Formula) => boolean }> = {
  'research-field-bomber': { label: 'Bomb', fits: (f) => f.traits.includes('Bomb') },
  'research-field-chirurgeon': { label: 'Healing elixir', fits: (f) => f.traits.includes('Elixir') && f.traits.includes('Healing') },
  'research-field-mutagenist': { label: 'Mutagen', fits: (f) => f.traits.includes('Mutagen') },
  'research-field-toxicologist': { label: 'Poison', fits: (f) => f.traits.includes('Poison') },
};

/** Every formula the alchemist chooses, up to their level. */
export function formulaSlots(c: Choices, upTo = c.level): FormulaSlot[] {
  const out: FormulaSlot[] = [];
  const archetype = archetypeAlchemy(c).book;
  const starting = () => { for (let i = 0; i < 2; i++) out.push({ key: `fb-${i}`, level: 1, label: '1st-level formula', why: 'Formula book', fits: firstLevel }); };
  if (isApprenticeAlchemist(c)) { starting(); return out; }
  if (!isAlchemist(c) && !archetype) return [];
  for (let i = 0; i < 4; i++) out.push({ key: `ac-${i}`, level: 1, label: '1st-level formula', why: 'Alchemical Crafting', fits: firstLevel });
  if (!isAlchemist(c)) {
    for (let i = 0; i < 4; i++) out.push({ key: `ad-${i}`, level: 1, label: `Formula up to level ${upTo}`, why: 'Alchemist Dedication', fits: (f) => f.level <= upTo });
    return out;
  }
  starting();
  const field = getSubclasses(c).map((o) => FIELD[o.id]).find(Boolean);
  if (field) for (let i = 0; i < 2; i++) out.push({ key: `rf-${i}`, level: 1, label: `1st-level ${field.label.toLowerCase()}`, why: 'Research field', fits: (f) => firstLevel(f) && field.fits(f) });
  for (let L = 2; L <= upTo; L++) for (let i = 0; i < 2; i++) out.push({ key: `${L}-${i}`, level: L, label: `Formula up to level ${L}`, why: `Level ${L}`, fits: (f) => f.level <= L });
  return out;
}

/** Formulas that fit a slot, not already in the book. */
export function formulasForSlot(c: Choices, slot: FormulaSlot): Formula[] {
  const taken = new Set(Object.entries(c.formulas ?? {}).filter(([k]) => k !== slot.key).map(([, v]) => v));
  return FORMULAS.filter((f) => f.variants.some((v) => bookOn(c.sources, v.source)) && slot.fits(f) && !taken.has(f.base))
    .sort((a, b) => b.level - a.level || a.base.localeCompare(b.base));
}

/** The formula book: every formula picked so far. */
export function formulaBook(c: Choices): Formula[] {
  return formulaSlots(c).map((s) => getFormula(c.formulas?.[s.key])).filter((f): f is Formula => Boolean(f));
}
/** What can be made with today's free items: the formula book, plus every healing item or poison for herbalists and poisoners. */
export function dailyFormulas(c: Choices): Formula[] {
  const a = archetypeAlchemy(c);
  const kinds = FORMULAS.filter((f) => f.level <= c.level && f.traits.some((t) => a.kinds.includes(t)) && f.variants.some((v) => bookOn(c.sources, v.source)));
  const book = isAlchemist(c) || isApprenticeAlchemist(c) || featsAt(c, c.level).some((f) => f.name === 'Advanced Alchemy') ? formulaBook(c) : [];
  return [...new Set([...book, ...kinds])];
}

export function formulaProblems(c: Choices): string[] {
  const empty = formulaSlots(c).filter((s) => !getFormula(c.formulas?.[s.key])).length;
  return empty ? [`${empty} formula${empty > 1 ? 's are' : ' is'} still empty.`] : [];
}

/** The strongest version of a formula the alchemist can make at their level. */
export const bestVariant = (c: Choices, f: Formula) => [...f.variants].reverse().find((v) => v.level <= craftLevel(c));

const int = (c: Choices) => attributesAt(c, c.level).int;
/** Advanced alchemy: infused items made during daily preparations. */
export const dailyItems = (c: Choices) => Math.max(isAlchemist(c) ? 4 + int(c) : isApprenticeAlchemist(c) ? APPRENTICE_ITEMS : 0, archetypeAlchemy(c).daily);
/** Versatile vials made during daily preparations (also the most you can hold). */
export const vialMax = (c: Choices) => Math.max(isAlchemist(c) ? 2 + int(c) : 0, archetypeAlchemy(c).vials);

/** Bombs: attack with Dexterity, alchemical bomb proficiency (it follows the weapon progression) and the item bonus of stronger bombs. */
const ITEM_BONUS: Record<string, number> = { Moderate: 1, Greater: 2, Major: 3, True: 4 };
export function bombAttackParts(c: Choices, item: Pick<ItemDef, 'name'>): Part[] {
  const a = attributesAt(c, c.level);
  const grade = item.name.match(/\((\w+)\)$/)?.[1] ?? '';
  // Automatic bonus progression replaces the item bonus. The bomb's own damage dice stay as they are.
  const auto = autoBonuses(c);
  const bonus = auto.on ? 0 : ITEM_BONUS[grade] ?? 0;
  // Alchemists are trained in bombs; anyone else needs martial weapon training (bombs are martial thrown weapons).
  const trained = isAlchemist(c) || (WEAPON_TRAINING[c.classId ?? ''] ?? []).includes('Martial');
  const rank = trained ? profsAt(c, c.level).weapons : archetypeAlchemy(c).book ? 1 : 0;
  const fx = modsFor(activeMods(effectInfo(c), c.effects), ['check', 'attack', 'strike', 'ranged', 'dex']);
  return [{ label: 'Dexterity', value: a.dex }, profPart(rank, profLevel(c), 'bombs'), ...(auto.attack ? [{ label: 'Potency (automatic bonus)', value: auto.attack }] : []), ...(bonus ? [{ label: `Item bonus (${grade.toLowerCase()} bomb)`, value: bonus }] : []), ...fx.parts];
}
export const bombAttack = (c: Choices, item: Pick<ItemDef, 'name'>) => bombAttackParts(c, item).reduce((t, p) => t + p.value, 0);
/** How a bomb's damage adds up: the item's own damage, then bonuses. */
export function itemDamageParts(c: Choices, item: ItemDef): { label: string; value: string }[] {
  return [{ label: `${item.name} damage`, value: itemDamage(item) }, ...itemDamageFor(c, item).applied];
}
/** Damage from an item's summary: "deals 1d8 fire damage, 1 persistent fire damage, and 1 fire splash damage". */
export function itemDamage(item: ItemDef): string {
  const parts = [...item.summary.matchAll(/(\d+d\d+|\d+) ((?:persistent )?\w+)(?: (splash))? damage/g)]
    .map((m) => `${m[1]} ${m[2]}${m[3] ? ' splash' : ''}`);
  return parts.join(' + ') || '—';
}
/** An alchemical item's damage with this character's bonuses (such as the goblin Burn It! feat). */
export const itemDamageFor = (c: Choices, item: ItemDef): Bonused => itemBonuses(bonusContext(c), item, itemDamage(item));
/** Healing from an elixir's summary ("restores 1d6 Hit Points"). */
export const itemHealing = (item: ItemDef) => item.summary.match(/(?:restores?|regain|heals?) (\d+d\d+(?:\+\d+)?) Hit Points/i)?.[1];

/** Alchemical items prepared today and how many of each. */
export function preparedItems(c: Choices): { item: ItemDef; qty: number }[] {
  return Object.entries(c.prepared ?? {}).filter(([, n]) => n > 0)
    .map(([id, qty]) => ({ item: ALL_ITEMS.find((i) => i.id === id)!, qty })).filter((x) => x.item);
}
export const preparedCount = (c: Choices) => preparedItems(c).reduce((t, x) => t + x.qty, 0);
