// Damage bonuses from ancestry, heritage, class, subclass and feats, applied to strikes, spells and alchemical items.
// "Applied" bonuses always count and are already in the damage shown. "Extras" only count in some situations
// (raging, target off-guard, against undead...), so the sheet shows them as tap-to-roll chips under the damage.
import type { ItemDef, SpellDef } from '../rules/types';
import type { Mod } from './effects';

/** A bonus already counted in the damage, for the "includes" note. */
export interface Applied { label: string; value: string; /** Set when an effect toggle added it. */ toggle?: string }
/** A situational bonus: `damage` is the whole damage with it added, ready to roll. */
export interface Extra { label: string; when: string; damage: string;
  /** The effect toggle that switches this on for good (Rage, Target off-guard...). */
  toggle?: string }
export interface Bonused { damage: string; applied: Applied[]; extras: Extra[] }

export interface BonusContext {
  level: number; classId: string | null; subclassIds: string[];
  /** Names of every feat the character has (picked or granted). */
  feats: Set<string>;
  /** Weapon proficiency rank, for barbarian specialization steps. */
  weaponRank: number;
  /** Effect toggles that are on (by id), and the modifiers they give. */
  active?: Set<string>; mods?: Mod[];
  /** Focus spells and other spells the character gets from class, deity and feats. */
  spells?: Set<string>;
  /** Intelligence modifier (Overdrive), options picked for the class (ikons) and an inventor's Offensive Boost type. */
  int?: number; classPicks?: Set<string>; boost?: string;
  /** Dragon instinct: the picked dragon's breath damage type. */
  rageType?: string;
  /** Instinct ability gained by an archetype barbarian, as an option id. */
  archetypeInstinct?: string;
}

const fmt = (n: number) => (n >= 0 ? `+${n}` : `${n}`);

/** Adds a flat amount to the first dice group: "1d8+2 slashing" + 3 = "1d8+5 slashing". */
export function addFlat(damage: string, n: number): string {
  if (!n) return damage;
  return damage.replace(/^(\d+d\d+)([+-]\d+)?/, (_, dice, mod) => {
    const v = (mod ? Number(mod) : 0) + n;
    return `${dice}${v ? fmt(v) : ''}`;
  });
}
/** Adds dice of another kind: "1d8+2 slashing" + "1d6 precision" = "1d8+2 slashing + 1d6 precision". */
export const addDice = (damage: string, dice: string) => `${damage} + ${dice}`;
/** Adds 1 to persistent fire damage, whether it is a flat number or dice. */
function addPersistentFire(damage: string, n: number): { text: string; hit: boolean } {
  let hit = false;
  const text = damage.replace(/(\d+d\d+|\d+)([+-]\d+)? persistent fire/, (_, base, mod) => {
    hit = true;
    if (/d/.test(base)) { const v = (mod ? Number(mod) : 0) + n; return `${base}${fmt(v)} persistent fire`; }
    return `${Number(base) + n} persistent fire`;
  });
  return { text, hit };
}

/** Number of weapon damage dice in a damage string ("2d8+4 slashing" = 2). */
const diceCount = (damage: string) => Number(damage.match(/^(\d+)d/)?.[1] ?? 1);

/** Barbarian rage damage for this character and weapon, with the instinct's increases. */
function rageDamage(ctx: BonusContext): { value: number; label: string; also?: { value: number; label: string } } {
  // An archetype barbarian never gets the bigger rage damage of weapon specialization.
  const own = ctx.classId === 'barbarian';
  const spec = own && ctx.level >= 7, greater = own && ctx.level >= 15;
  const inst = (own ? ctx.subclassIds : [ctx.archetypeInstinct ?? '']).map((id) => id.replace(/^instinct-/, '')).find((id) => ['animal', 'dragon', 'fury', 'giant', 'spirit', 'superstition', 'elemental', 'bloodrager'].includes(id));
  switch (inst) {
    case 'fury': return { value: greater ? 13 : spec ? 7 : 3, label: 'Rage (fury instinct)' };
    case 'spirit': return { value: greater ? 13 : spec ? 7 : 3, label: 'Rage (spirit damage)' };
    case 'dragon': return { value: greater ? 16 : spec ? 8 : 4, label: ctx.rageType ? `Draconic rage (${ctx.rageType})` : 'Draconic rage (breath damage type)' };
    case 'elemental': return { value: greater ? 12 : spec ? 6 : 4, label: ctx.rageType ? `Elemental rage (${ctx.rageType})` : 'Elemental rage (element not picked yet)' };
    case 'bloodrager': return { value: greater ? 8 : spec ? 4 : 2, label: 'Blood rage' };
    case 'superstition': return { value: greater ? 13 : spec ? 7 : 3, label: 'Rage (superstition)', also: { value: greater ? 16 : spec ? 8 : 4, label: 'Rage vs spellcasters' } };
    case 'animal': return !spec ? { value: 2, label: 'Rage' } : { value: 2, label: 'Rage', also: { value: greater ? 12 : spec ? 5 : 2, label: 'Rage with animal attacks' } };
    case 'giant': return { value: 2, label: 'Rage', also: { value: greater ? 18 : spec ? 10 : 6, label: 'Rage with a larger weapon' } };
    default: return { value: 2, label: 'Rage' };
  }
}

/** Weapon ikons whose immanence adds damage for each weapon die. */
const IKONS: Record<string, { name: string; per: number; type: string; fits: (ranged: boolean, unarmed: boolean) => boolean; also?: (dice: number) => string }> = {
  'barrow-s-edge': { name: "Barrow's Edge", per: 1, type: 'spirit', fits: (r, u) => !r && !u, also: (d) => `+${3 * d} against creatures below half Hit Points` },
  'gleaming-blade': { name: 'Gleaming Blade', per: 2, type: 'spirit', fits: (r, u) => !r && !u },
  'hands-of-the-wildling': { name: 'Hands of the Wildling', per: 1, type: 'spirit splash', fits: (_, u) => u },
  'mortal-harvest': { name: 'Mortal Harvest', per: 1, type: 'persistent spirit', fits: (r, u) => !r && !u },
  'noble-branch': { name: 'Noble Branch', per: 2, type: 'spirit', fits: (r, u) => !r && !u },
  'shadow-sheath': { name: 'Shadow Sheath', per: 2, type: 'spirit', fits: (_, u) => !u, also: (d) => `+${3 * d} if the target is off-guard` },
  starshot: { name: 'Starshot', per: 1, type: 'spirit splash', fits: (r) => r },
  'titan-s-breaker': { name: "Titan's Breaker", per: 2, type: 'spirit', fits: (r, u) => !r && !u },
  'unfailing-bow': { name: 'Unfailing Bow', per: 1, type: 'spirit', fits: (r) => r, also: (d) => `${d}d4 on a critical hit` },
};

/** Bonuses for a weapon or unarmed Strike. `damage` already holds the attribute and weapon specialization. */
export function strikeBonuses(ctx: BonusContext, w: { traits: string[]; ranged?: boolean; group?: string; /** Animal instinct attack, only while raging. */ rage?: boolean; /** Proficiency rank with it. */ rank?: number }, damage: string): Bonused {
  const L = ctx.level;
  const base = w.traits.map((t) => t.split(' ')[0]);
  const agileOrFinesse = base.includes('Agile') || base.includes('Finesse');
  const melee = !w.ranged;
  const thrown = base.includes('Thrown');
  const applied: Applied[] = [];
  const extras: Extra[] = [];
  let out = damage;
  // A situational bonus with a toggle: when the toggle is on it is added to the damage, otherwise it's a chip.
  const situational = (toggle: string, label: string, when: string, add: (d: string) => string, value: string) => {
    if (ctx.active?.has(toggle)) { out = add(out); applied.push({ label, value, toggle }); }
    else extras.push({ label: `${label} ${value}`, when, damage: add(out), toggle });
  };
  const agile = base.includes('Agile');
  // Swashbuckler: Precise Strike always adds precision damage with agile or finesse melee Strikes (Player Core 2).
  if (ctx.classId === 'swashbuckler' && melee && agileOrFinesse) {
    const steps = [5, 9, 13, 17].filter((n) => L >= n).length;
    out = addFlat(damage, 2 + steps);
    applied.push({ label: 'Precise Strike', value: `+${2 + steps} precision` });
    extras.push({ label: 'Finisher', when: 'when the Strike is a finisher (replaces the +' + (2 + steps) + ')', damage: addDice(damage, `${2 + steps}d6 precision`) });
  }
  if ((ctx.classId === 'barbarian' || ctx.feats.has('Barbarian Dedication')) && (melee || (thrown && ctx.feats.has('Raging Thrower')))) {
    let r = rageDamage(ctx);
    // Animal instinct attacks use the bigger "with animal attacks" rage damage, and need no separate chip.
    if (w.rage && r.also) r = { value: r.also.value, label: 'Rage' };
    else if (w.rage) r = { value: r.value, label: r.label };
    else if (!w.rage && r.also?.label.includes('animal')) r = { value: r.value, label: r.label };
    // Rage damage is halved with agile weapons and unarmed attacks (Player Core 2).
    const half = (n: number) => (agile ? Math.floor(n / 2) : n);
    const before = out;
    const typed = ctx.rageType && /^(Draconic|Elemental)/.test(r.label);
    situational('rage', r.label, 'while you are raging', (d) => (typed ? `${d} + ${half(r.value)} ${ctx.rageType}` : `${addFlat(d, half(r.value))}${r.label === 'Blood rage' && half(r.value) > 1 ? ` + ${Math.floor(half(r.value) / 2)} persistent bleed` : ''}`), fmt(half(r.value)));
    if (r.also) extras.push({ label: `${r.also.label} ${fmt(half(r.also.value))}`, when: r.also.label.includes('larger') ? 'while raging with an oversized weapon (clumsy 1)' : r.also.label.includes('spellcasters') ? 'while raging, against creatures you saw Cast a Spell in the last hour' : 'while raging, with your animal unarmed attacks', damage: addFlat(before, half(r.also.value)) });
  }
  if (ctx.classId === 'rogue' && (agileOrFinesse || w.ranged)) {
    const n = 1 + [5, 11, 17].filter((x) => L >= x).length;
    situational('off-guard-target', 'Sneak Attack', 'target is off-guard', (d) => addDice(d, `${n}d6 precision`), `+${n}d6`);
  }
  // Archetype sneak attack stays at one die: 1d4, or 1d6 from 6th level.
  else if ((agileOrFinesse || w.ranged) && (ctx.feats.has('Sneak Attacker') || ctx.feats.has('Assassin Dedication'))) {
    const die = L >= 6 ? '1d6' : '1d4';
    const any = ctx.feats.has('Sneak Attacker');
    situational('off-guard-target', any ? 'Sneak Attack' : 'Sneak Attack (your mark)', any ? 'target is off-guard' : 'against your mark while it is off-guard', (d) => addDice(d, `${die} precision`), `+${die}`);
  }
  if (ctx.classId === 'rogue' && ctx.feats.has('Assassin Dedication') && (agileOrFinesse || w.ranged)) {
    const n = L >= 6 ? 2 : 1;
    extras.push({ label: `Assassin's mark +${n}`, when: 'on sneak attacks against your mark', damage: addDice(out, `${n} precision`) });
  }
  if (ctx.classId !== 'swashbuckler' && ctx.feats.has('Finishing Precision') && melee && agileOrFinesse) {
    extras.push({ label: 'Precise Strike +1', when: 'while you have panache', damage: addFlat(out, 1) }, { label: 'Finisher +1d6', when: 'when the Strike is a finisher', damage: addDice(out, '1d6 precision') });
  }
  if (ctx.classId !== 'operative' && ctx.feats.has('Sharpshooter') && w.ranged) {
    const n = L >= 6 ? 2 : 1;
    situational('aim', 'Aim', 'after you Aim at this target', (d) => addDice(d, `${n}d4 precision`), `+${n}d4`);
  }
  if (ctx.feats.has('Expert Backstabber') && base.includes('Backstabber')) extras.push({ label: 'Backstabber +2', when: 'target is off-guard', damage: addDice(out, '2 precision') });
  if (ctx.classId === 'ranger' && ctx.subclassIds.includes('hunters-edge-precision')) {
    const n = L >= 19 ? 3 : L >= 11 ? 2 : 1;
    const before = out;
    situational('hunt-prey', 'Precision edge', 'first hit on your hunted prey each round', (d) => addDice(d, `${n}d8 precision`), `+${n}d8`);
    // Masterful Hunter: later hits in the round deal some too.
    if (L >= 17 && w.rank! >= 3) {
      extras.push({ label: `Precision edge +${n - 1}d8`, when: 'second hit on your prey in a round', damage: addDice(before, `${n - 1}d8 precision`) });
      if (L >= 19) extras.push({ label: 'Precision edge +1d8', when: 'third hit on your prey in a round', damage: addDice(before, '1d8 precision') });
    }
  }
  if (ctx.classId === 'investigator' && (agileOrFinesse || w.ranged)) {
    const n = 1 + [5, 9, 13, 17].filter((x) => L >= x).length;
    situational('stratagem', 'Strategic Strike', 'using your Devise a Stratagem roll', (d) => addDice(d, `${n}d6 precision`), `+${n}d6`);
  }
  // Starfinder: an operative's Aim adds precision dice to ranged Strikes (1d4, 2d4 at 5th, 3d4 at 11th, 4d4 at 17th).
  if (ctx.classId === 'operative' && w.ranged) {
    const n = 1 + [5, 11, 17].filter((x) => L >= x).length;
    situational('aim', 'Aim', 'after you Aim at this target', (d) => addDice(d, `${n}d4 precision`), `+${n}d4`);
  }
  // Starfinder: a photon-attuned solarian's solar weapon deals extra fire equal to half their level.
  if (ctx.classId === 'solarian' && base.includes('Solarian') && melee) {
    const n = Math.ceil(L / 2);
    situational('photon', 'Photon', 'while photon-attuned', (d) => `${d} + ${n} fire`, `+${n} fire`);
  }
  // Abilities that change a single Strike; their attack roll is in attacks.ts.
  const unarmed = base.includes('Unarmed');
  if (ctx.feats.has('Deadly Aim') && w.ranged) {
    const n = L >= 15 ? 8 : L >= 11 ? 6 : 4;
    extras.push({ label: `Deadly Aim +${n} damage`, when: 'against your prey, with -2 to hit', damage: addFlat(out, n) });
  }
  const surge = L >= 17 ? 3 : L >= 9 ? 2 : 1; // focus spells heighten to half your level: 5th rank at 9, 9th rank at 17
  if (ctx.spells?.has('Inner Upheaval') && unarmed) extras.push({ label: `Inner Upheaval +${surge}d6`, when: 'on its Strikes: force, spirit, vitality or void', damage: addDice(out, `${surge}d6 spirit`) });
  if (ctx.spells?.has('Weapon Surge') && !unarmed) extras.push({ label: `Weapon Surge +${surge}d6`, when: 'next Strike with this weapon', damage: addDice(out, `${surge}d6 spirit`) });
  const dice = diceCount(damage);
  // Gunslingers are more precise with guns and crossbows that don't repeat.
  if (ctx.classId === 'gunslinger' && !base.includes('Repeating') && (w.group === 'Firearm' || w.group === 'Crossbow')) {
    const more = w.group === 'Firearm' ? (L >= 13 ? '1d6' : '1d4') : L >= 13 ? '3' : '2';
    out = addDice(out, `${more} precision`);
    applied.push({ label: "Slinger's Precision", value: `+${more} precision` });
  }
  // Exemplars: Spirit Striking works like weapon specialization, but the damage is spirit.
  if (ctx.classId === 'exemplar' && L >= 7 && (w.rank ?? 0) >= 2) {
    const n = w.rank! * (L >= 15 ? 2 : 1);
    out = `${out} + ${n} spirit`;
    applied.push({ label: 'Spirit Striking', value: `+${n} spirit` });
  }
  for (const [id, ikon] of Object.entries(IKONS)) if (ctx.classPicks?.has(id) && ikon.fits(Boolean(w.ranged), unarmed)) {
    extras.push({ label: `${ikon.name} +${ikon.per * dice} ${ikon.type}`, when: `with this ikon while your divine spark is in it${ikon.also ? ` (${ikon.also(dice)})` : ''}`, damage: `${out} + ${ikon.per * dice} ${ikon.type}` });
  }
  if (ctx.classId === 'thaumaturge') extras.push({ label: `Implement's Empowerment +${dice * 2}`, when: 'holding an implement and one one-handed weapon', damage: addFlat(out, dice * 2) });
  if (ctx.classId === 'inventor') {
    if (ctx.boost && L >= 9 && !ctx.subclassIds.includes('innovation-construct')) extras.push({ label: `Offensive Boost +1d6 ${ctx.boost}`, when: ctx.subclassIds.includes('innovation-weapon') ? 'with your innovation' : 'melee, unarmed or with the weapon chosen today', damage: addDice(out, `1d6 ${ctx.boost}`) });
    const int = ctx.int ?? 0, more = [3, 7, 15].filter((n) => L >= n).length;
    extras.push({ label: `Overdrive +${Math.floor(int / 2) + more}`, when: 'after a successful Overdrive', damage: addFlat(out, Math.floor(int / 2) + more) },
      { label: `Critical Overdrive +${int + more}`, when: 'after a critically successful Overdrive', damage: addFlat(out, int + more) });
  }
  if (ctx.feats.has("Duelist's Challenge") && melee) extras.push({ label: `Duelist's Challenge +${dice}`, when: 'against your dueling opponent, with one one-handed weapon and a free hand', damage: addFlat(out, dice) });
  if (ctx.feats.has('Mountain Strategy')) extras.push({ label: `Mountain Strategy +${dice}`, when: 'against giants, goblins, hryngars and orcs', damage: addFlat(out, dice) });
  if (ctx.feats.has('Undead Slayer')) extras.push({ label: `Undead Slayer +${dice}`, when: `against undead (+${dice * 2} against vampires)`, damage: addFlat(out, dice) });
  if (ctx.feats.has('Telluric Power') && melee) extras.push({ label: `Telluric Power +${dice}`, when: 'target stands on the same earth or stone as you', damage: addFlat(out, dice) });
  if (ctx.feats.has('Quietus Strikes')) {
    extras.push({ label: '+1 void', when: 'against living creatures (Quietus Strikes)', damage: `${out} + 1 void` });
    extras.push({ label: '+1 vitality', when: 'against undead (Quietus Strikes)', damage: `${out} + 1 vitality` });
  }
  return { damage: out, applied, extras };
}

/** Status bonuses don't stack: keep only the biggest. */
function bestStatus(list: { label: string; value: number }[]) {
  return list.reduce<{ label: string; value: number } | null>((b, x) => (!b || x.value > b.value ? x : b), null);
}

/** Bonuses for a spell. `fromSlot` is true for spells cast from a spell slot (not cantrips or focus spells). */
export function spellBonuses(ctx: BonusContext, spell: SpellDef, castRank: number, fromSlot: boolean, damage: string): Bonused {
  const applied: Applied[] = [];
  if (!/\d+d\d+/.test(damage)) return { damage, applied, extras: [] };
  const healing = /healing/.test(damage);
  const fire = /\bfire\b/.test(damage) && !healing;
  const status: { label: string; value: number }[] = [];
  if (ctx.classId === 'sorcerer' && fromSlot && spell.rank > 0) status.push({ label: 'Sorcerous Potency', value: castRank });
  if (fire && ctx.feats.has('Burn It!')) status.push({ label: 'Burn It!', value: Math.max(1, Math.floor(castRank / 2)) });
  if (!healing) status.push(...toggleStatus(ctx, ['damage', 'spell']));
  let out = damage;
  const best = bestStatus(status);
  if (best) { out = addFlat(out, best.value); applied.push({ label: `${best.label} (status bonus)`, value: fmt(best.value) }); }
  if (ctx.feats.has('Burn It!')) {
    const p = addPersistentFire(out, 1);
    if (p.hit) { out = p.text; applied.push({ label: 'Burn It! (status bonus to persistent fire)', value: '+1' }); }
  }
  return { damage: out, applied, extras: [] };
}

/** Status bonuses to damage from turned-on effects (Courageous Anthem...). */
function toggleStatus(ctx: BonusContext, tags: string[]) {
  const t = new Set(tags);
  return (ctx.mods ?? []).filter((m) => m.type === 'status' && m.value > 0 && m.when(t)).map((m) => ({ label: m.label, value: m.value }));
}

/** Bonuses for an alchemical item such as a bomb. */
export function itemBonuses(ctx: BonusContext, item: Pick<ItemDef, 'level' | 'traits'>, damage: string): Bonused {
  const applied: Applied[] = [];
  let out = damage;
  const status: { label: string; value: number }[] = [...toggleStatus(ctx, ['damage', 'strike', 'ranged'])];
  if (ctx.feats.has('Burn It!') && /\bfire\b/.test(damage) && item.traits.includes('Alchemical')) status.push({ label: 'Burn It!', value: Math.max(1, Math.floor(item.level / 4)) });
  const best = /\d+d\d+/.test(damage) ? bestStatus(status) : null;
  if (best) { out = addFlat(out, best.value); applied.push({ label: `${best.label} (status bonus)`, value: fmt(best.value) }); }
  if (ctx.feats.has('Burn It!') && /\bfire\b/.test(damage) && item.traits.includes('Alchemical')) {
    const p = addPersistentFire(out, 1);
    if (p.hit) { out = p.text; applied.push({ label: 'Burn It! (status bonus to persistent fire)', value: '+1' }); }
  }
  return { damage: out, applied, extras: [] };
}
