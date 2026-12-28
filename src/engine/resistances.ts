// Damage resistances from heritage, feats, class and armor, for the Hit Points pop-up.
// Ones that always count come first; ones that need something (raging, a stance, a certain attacker) say when.
// Not listed: reactions and spells that give resistance against a single hit or for one round.
import type { ItemDef } from '../rules/types';
import { armorWorn } from './runes';
import { hasRule } from './optional';
import { sanctificationOf } from './deity';
import { activePicks, dragonDamageType, listOption } from './picks';
import { attributesAt, featsAt, getClass, getHeritage, getSubclasses, grantedFeatNames, type Choices } from './character';
import { classFeatures } from '../rules/all';

export interface Resistance {
  /** Damage type, or what it protects against ("Fire", "All damage"). */
  type: string;
  value: number;
  /** The heritage, feat, feature or armor it comes from. */
  from: string;
  /** Only counts in this situation. Missing = always. */
  when?: string;
  /** The damage type still has to be picked in the builder. */
  unpicked?: boolean;
}

/** Heritages that give resistance equal to half your level (minimum 1). */
export const HERITAGE_RESISTANCE: Record<string, string> = {
  'arctic-elf': 'Cold', 'charhide-goblin': 'Fire', 'forge-dwarf': 'Fire', 'grave-orc': 'Void', 'snow-goblin': 'Cold', 'strong-blooded-dwarf': 'Poison',
  'sandstrider-lizardfolk': 'Fire', 'smokeworker-hobgoblin': 'Fire', 'snow-rat': 'Cold', 'stormtossed-tengu': 'Electricity', 'winter-catfolk': 'Cold', 'winter-kholo': 'Cold',
  'glacier-cavern-minotaur': 'Cold', 'reef-merfolk': 'Poison', talos: 'Electricity',
  'sf-early-stage-barathu': 'Precision', 'sf-rime-walker-pahtra': 'Cold', 'sf-sand-roamer': 'Fire',
};

/** Feats with a fixed damage type. `value` gets half the level (minimum 1) and the level. */
const FEAT_RESISTANCE: Record<string, { types: string[]; value: (half: number, level: number) => number; when?: string }> = {
  'Poison Resistance': { types: ['Poison'], value: (h) => h },
  'Resist Ruin': { types: ['Void'], value: () => 5 },
  'Aura of Life': { types: ['Void'], value: () => 5 },
  'Aura of Righteousness': { types: ['Unholy spells, Strikes and effects'], value: () => 5 },
  'Electrical Shielding': { types: ['Electricity'], value: (h) => h },
  'Harmonic Shielding': { types: ['Sonic'], value: (h) => h },
  'Perfectly Balanced': { types: ['Cold', 'Fire'], value: () => 5 },
  'Swarm Evolution': { types: ['Acid'], value: (h) => h },
  'Void Blood': { types: ['Void'], value: (h) => h },
  "Winter's Kiss": { types: ['Fire'], value: (h) => h },
  'Cobra Stance': { types: ['Poison'], value: (h) => h, when: 'in Cobra Stance' },
  'Ironblood Stance': { types: ['All damage'], value: (_, L) => 2 + [12, 16, 20].filter((x) => L >= x).length, when: 'in Ironblood Stance' },
  'Mutant Physique': { types: ['Physical'], value: (h) => h, when: 'using a juggernaut mutagen' },
  'Moisture Bath': { types: ['Cold', 'Fire'], value: (h) => h, when: 'for 1 minute after Moisture Bath' },
  'Elemental Shape': { types: ['Fire'], value: () => 5, when: 'polymorphed with untamed form' },
  'Plant Shape': { types: ['Poison'], value: () => 5, when: 'polymorphed with untamed form' },
  'Blast Resistance': { types: ['Fire', 'Sonic'], value: () => 3 },
  'Lingering Chill': { types: ['Cold'], value: (h) => h },
  'Mental Buffer': { types: ['Mental'], value: (h) => h },
  'Armored Resistance': { types: ['Physical'], value: (h) => h, when: 'using Intercept Attack in medium or heavy armor' },
  'Dragon Shape': { types: ['Bludgeoning or poison'], value: () => 5, when: 'polymorphed with untamed form (your choice)' },
};

/** Feats whose damage type is picked in the builder. */
const PICKED_FEATS: Record<string, (half: number) => number> = {
  'Nephilim Resistance': () => 5, 'Draconic Resistance': (h) => h, 'Molecular Modification': (h) => h, 'Bloodline Mutation': () => 20, 'Planar Resilience': (h) => h, 'Magical Resistance': () => 5,
};

/** Damage types of each element (Starfinder's elemental connection; fire also protects from cold). */
const MYSTIC_ELEMENTS: Record<string, string[]> = {
  air: ['Electricity', 'Sonic'], earth: ['Bludgeoning', 'Piercing'], fire: ['Fire', 'Cold'], metal: ['Acid', 'Slashing'], water: ['Bludgeoning', 'Cold'], wood: ['Piercing', 'Poison'],
};

/** Armor specialization effects, by armor group. */
const ARMOR_GROUPS: Record<string, string[]> = {
  Composite: ['Piercing'], Leather: ['Bludgeoning'], Plate: ['Slashing'], Ceramic: ['Acid', 'Cold', 'Electricity', 'Fire'], Polymer: ['Area damage'],
};

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

function armorResistances(c: Choices, worn: ItemDef | undefined, feats: Set<string>): Resistance[] {
  if (!worn || !['Medium', 'Heavy'].includes(worn.category ?? '')) return [];
  const byClass = (classFeatures[getClass(c)?.id ?? ''] ?? []).some((f) => f.level <= c.level && /gain the armor specialization effects of medium and heavy armor/i.test(f.text));
  if (!byClass && !feats.has('Armor Specialist')) return [];
  const heavy = worn.category === 'Heavy';
  // Pathfinder adds the armor's potency rune, Starfinder's better armor grades their Resilient value; automatic bonuses replace those.
  const resilient = hasRule(c, 'auto-bonus') ? 0 : worn.potency ?? Number(worn.traits.find((t) => /^Resilient \d/.test(t))?.split(' ')[1] ?? 0);
  const from = `${worn.name} (armor specialization)`;
  if (worn.group === 'Chain') return [{ type: 'Critical hit damage', value: (heavy ? 6 : 4) + resilient, from, when: 'on critical hits, never below the damage before doubling' }];
  return (ARMOR_GROUPS[worn.group ?? ''] ?? []).map((type) => ({ type, value: (heavy ? 2 : 1) + resilient, from }));
}

/** What a barbarian resists while raging, by instinct (9th level). */
function ragingTypes(c: Choices, instinct: string): { types: string[]; unpicked?: boolean } {
  const pick = (key: string) => activePicks(c).find((p) => p.owner === `sub:${instinct}` && p.def.key === key)?.value;
  switch (instinct) {
    case 'instinct-animal': return { types: ['Piercing', 'Slashing'] };
    case 'instinct-dragon': { const t = dragonDamageType(c); return { types: ['Piercing', ...(t ? [cap(t)] : [])], unpicked: !t }; }
    case 'instinct-fury': return { types: ['Physical damage from weapons'] };
    case 'instinct-giant': { const t = pick('resist'); return { types: ['Bludgeoning', ...(t ? [cap(t)] : [])], unpicked: !t }; }
    case 'instinct-spirit': return { types: ['Void', 'Attacks and abilities of undead'] };
    case 'instinct-superstition': { const t = pick('traditions'); return { types: t ? [`${cap(t.replace('-', ' and '))} spells`] : [], unpicked: !t }; }
    case 'instinct-elemental': { const t = pick('rage-element')?.split('-')[0]; return { types: t ? [`${cap(t)} effects and elemental creatures`] : [], unpicked: !t }; }
    case 'instinct-bloodrager': return { types: ['Slashing', 'Persistent bleed', 'Creature whose blood you last drank'] };
    default: return { types: [] };
  }
}

/** Every resistance the character has. For each damage type only the highest one that always counts is kept. */
export function resistances(c: Choices): Resistance[] {
  const L = c.level;
  const half = Math.max(1, Math.floor(L / 2));
  const con = attributesAt(c, L).con;
  const out: Resistance[] = [];
  const add = (from: string, types: string[], value: number, when?: string) => { for (const type of types) out.push({ type, value, from, when }); };
  const missing = (from: string, value: number, when?: string) => out.push({ type: 'Damage type not picked yet', value, from, when, unpicked: true });

  const h = getHeritage(c);
  if (h && HERITAGE_RESISTANCE[h.id]) add(h.name, [HERITAGE_RESISTANCE[h.id]], half);
  // Damage types picked in the builder: heritage, feats and the mystic's element.
  const picks = activePicks(c);
  if (h?.id === 'elementheart-kobold') {
    const p = picks.find((x) => x.owner === 'heritage');
    const type = p && listOption(p.def, p.value)?.damageType;
    if (type) add(h.name, [cap(type)], half); else missing(h.name, half);
  }

  const feats = featsAt(c, L);
  const names = new Set([...feats.map((f) => f.name), ...grantedFeatNames(c)]);
  for (const name of names) {
    const r = FEAT_RESISTANCE[name];
    if (r) add(name, r.types, r.value(half, L), r.when);
  }
  for (const [name, value] of Object.entries(PICKED_FEATS)) {
    const mine = picks.filter((p) => p.ownerName === name && p.def.key === 'resist');
    for (const p of mine) {
      const type = cap(p.value);
      add(name, [type], value(half));
      if (name === 'Draconic Resistance') add(name, [type], value(half) * 2, 'against damage from dragons');
    }
    // Bloodline Mutation's resistance is one of several options, so an empty pick is fine there.
    if (name !== 'Bloodline Mutation') for (let i = mine.length; i < feats.filter((f) => f.name === name).length; i++) missing(name, value(half));
  }
  if (names.has('Sacred Defender')) {
    add('Sacred Defender', ['Bludgeoning', 'Piercing', 'Slashing'], 5);
    const holy = sanctificationOf(c);
    if (holy) add('Sacred Defender', ['Bludgeoning, piercing and slashing'], 10, `against ${holy === 'holy' ? 'unholy' : 'holy'} creatures`);
  }

  // Picked options that protect: a kineticist's elemental resistance, an armor inventor's modifications.
  for (const p of picks) {
    const o = listOption(p.def, p.value);
    if (o?.resists) add(o.name, o.resists.types, o.resists.value(half, L), o.resists.when);
  }
  const armorCategory = armorWorn(c)?.category ?? '';
  if (getClass(c)?.id === 'guardian' && ['Medium', 'Heavy'].includes(armorCategory)) add("Guardian's Armor", ['Physical'], 1 + Math.floor(L / 2));

  const subs = new Set(getSubclasses(c).map((o) => o.id));
  if (subs.has('research-field-toxicologist') && L >= 5) add('Toxicologist field discovery', ['Poison'], half);
  if (subs.has('research-field-mutagenist') && L >= 11) add('Mutagenist advanced vials', ['Physical'], half, 'for 1 minute after drinking a field vial');
  if (subs.has('fighting-style-armor-storm')) add('Armor Storm', ['All damage'], half, 'against attacks by suppressed targets');
  if (subs.has('connection-elemental') && L >= 19) {
    const el = picks.find((p) => p.owner === 'sub:connection-elemental' && p.def.key === 'element')?.value;
    if (el) add('Perfect Harmony', MYSTIC_ELEMENTS[el] ?? [], half); else missing('Perfect Harmony', half);
  }

  const unstoppable = names.has('Unstoppable Juggernaut');
  if (unstoppable) add('Unstoppable Juggernaut', ['All damage'], 3 + con);
  if (getClass(c)?.id === 'barbarian' && L >= 9) {
    const instinct = [...subs].find((id) => id.startsWith('instinct-'));
    const raging = Boolean(c.effects?.rage);
    const value = (unstoppable ? 8 : 3) + con;
    const from = raging ? 'Raging Resistance (you are raging)' : 'Raging Resistance';
    const { types, unpicked } = ragingTypes(c, instinct ?? '');
    add(from, types, value, raging ? undefined : 'while raging');
    if (unpicked) missing(from, value, raging ? undefined : 'while raging');
  }

  out.push(...armorResistances(c, armorWorn(c), names));

  // Resistances to the same damage don't add up: keep the highest. Zero or less protects from nothing.
  const always = new Map<string, Resistance>();
  for (const r of out) if (!r.when && !r.unpicked && r.value > 0 && r.value > (always.get(r.type)?.value ?? 0)) always.set(r.type, r);
  return [
    ...[...always.values()].sort((a, b) => a.type.localeCompare(b.type)),
    ...out.filter((r) => !r.when && r.unpicked && r.value > 0),
    ...out.filter((r) => r.when && r.value > 0 && !(always.get(r.type) && always.get(r.type)!.value >= r.value)),
  ];
}
