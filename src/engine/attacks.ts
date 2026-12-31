// Abilities that change attack rolls: a smaller multiple attack penalty (Flurry, Agile Grace...) and bonuses or
// penalties to a single Strike (Hunter's Aim, Double Shot...).
// What always counts is already in the numbers. What only counts sometimes (against your hunted prey, with a
// finisher) is listed next to them with the reason, unless the matching effect is turned on: then it is in the numbers too.
// Bonuses that last a while (Point Blank Stance, Bless...) are effects instead: see effects.ts.
import type { BonusContext } from './bonuses';
import type { ModType } from './effects';

/** What the attack rules need to know about a weapon or unarmed attack. */
export interface AttackWeapon {
  name: string; traits: string[]; ranged?: boolean; group?: string; reload?: string;
  /** Proficiency rank with it. */
  rank: number;
  /** The deity's favored weapon. */
  favored?: boolean;
}

/** Penalties for the second and third attack in a turn, as negative numbers. */
export interface AttackPenalty { second: number; third: number; /** The ability it comes from, if any. */ label?: string; /** When it counts, for ones that don't always. */ when?: string }
export interface AttackPenalties { main: AttackPenalty; /** Better ones that only count sometimes. */ others: AttackPenalty[] }

interface Rule extends AttackPenalty { /** Effect that switches it on for good. */ toggle?: string }

/** The one that counts now, and the situations where a smaller penalty applies. */
function choose(ctx: BonusContext, base: AttackPenalty, rules: Rule[]): AttackPenalties {
  let main = base;
  const maybe: AttackPenalty[] = [];
  for (const { toggle, when, ...r } of rules) {
    if (when && !(toggle && ctx.active?.has(toggle))) maybe.push({ ...r, when });
    else if (r.second > main.second) main = r;
  }
  return { main, others: maybe.filter((r) => r.second > main.second) };
}

const penalty = (second: number): { second: number; third: number } => ({ second, third: second * 2 });

/** Rules that count for any attack: Strikes, and skill actions such as Trip. `rank` is the proficiency Masterful Hunter asks for. */
function anyAttack(ctx: BonusContext, agile: boolean, rank: number): Rule[] {
  const out: Rule[] = [];
  if (ctx.classId === 'ranger' && ctx.subclassIds.includes('hunters-edge-flurry')) {
    const masterful = ctx.level >= 17 && rank >= 3;
    out.push({ ...penalty(masterful ? (agile ? -1 : -2) : agile ? -2 : -3), label: masterful ? 'Flurry, Masterful Hunter' : 'Flurry', when: 'hunted prey', toggle: 'hunt-prey' });
  }
  if (ctx.classId === 'operative' && ctx.level >= 17) out.push({ ...penalty(agile ? -2 : -3), label: 'Tactical Barrage', when: 'your mark', toggle: 'aim' });
  if (ctx.feats.has('Overwhelming Assault')) out.push({ ...penalty(agile ? -3 : -4), label: 'Overwhelming Assault', when: 'suppressed target' });
  return out;
}

/** The multiple attack penalty of a Strike. */
export function strikePenalties(ctx: BonusContext, w: AttackWeapon): AttackPenalties {
  const traits = w.traits.map((t) => t.split(' ')[0]);
  const agile = traits.includes('Agile');
  const rules = anyAttack(ctx, agile, w.rank);
  if (agile && ctx.feats.has('Agile Grace')) rules.push({ ...penalty(-3), label: 'Agile Grace' });
  if (ctx.feats.has('Combination Finisher') && !w.ranged && (agile || traits.includes('Finesse'))) rules.push({ ...penalty(agile ? -3 : -4), label: 'Combination Finisher', when: 'finisher' });
  return choose(ctx, penalty(agile ? -4 : -5), rules);
}

const MANEUVERS = ['Disarm', 'Grapple', 'Reposition', 'Shove', 'Trip'];

/** The multiple attack penalty of a skill action with the attack trait, made without a weapon. `rank` is the skill's. */
export function skillAttackPenalties(ctx: BonusContext, action: string, rank: number): AttackPenalties {
  const rules = anyAttack(ctx, false, ctx.weaponRank);
  if (MANEUVERS.includes(action) && ctx.feats.has('Agile Maneuvers')) rules.push({ ...penalty(-4), label: 'Agile Maneuvers' });
  if (action === 'Escape' && ctx.feats.has('Slippery Prey') && rank >= 1) rules.push({ ...penalty(rank >= 4 ? 0 : rank >= 3 ? -3 : -4), label: 'Slippery Prey' });
  return choose(ctx, penalty(-5), rules);
}

/** A bonus or penalty that counts for one Strike. */
export interface HitOption { label: string; when: string; type: ModType; value: number }

/** Abilities that change the attack roll of a single Strike with this weapon. */
export function hitOptions(ctx: BonusContext, w: AttackWeapon): HitOption[] {
  const traits = w.traits.map((t) => t.split(' ')[0]);
  if (traits.includes('Area')) return []; // Area weapons don't roll to hit.
  const has = (feat: string) => ctx.feats.has(feat);
  const knows = (spell: string) => Boolean(ctx.spells?.has(spell));
  const melee = !w.ranged, ranged = Boolean(w.ranged), thrown = traits.includes('Thrown');
  const unarmed = traits.includes('Unarmed'), flare = w.name.startsWith('Solar flare');
  const out: HitOption[] = [];
  const add = (label: string, type: ModType, value: number, when: string) => out.push({ label, type, value, when });

  // Aimed and careful attacks.
  if (has("Hunter's Aim") && ranged && !unarmed) add("Hunter's Aim", 'circumstance', 2, 'two actions, against your prey');
  if (has('Incredible Aim') && ranged && !unarmed) add('Incredible Aim', 'circumstance', 2, 'two actions');
  if (has("Archer's Aim") && ranged && /^(Bow|Crossbow)$/i.test(w.group ?? '')) add("Archer's Aim", 'circumstance', 2, 'two actions');
  if (has("Sniper's Aim") && ranged && !unarmed) add("Sniper's Aim", 'circumstance', 2, 'on that Strike');
  if (has("Duo's Aim") && ranged && !unarmed) add("Duo's Aim", 'circumstance', 2, 'on that Strike');
  if (has('Forge-Blessed Shot') && ranged && !unarmed) add('Forge-Blessed Shot', 'circumstance', 2, 'next Strike after you use it');
  if (has('Cover Fire') && ranged && !unarmed) add('Cover Fire', 'circumstance', 1, "if the target doesn't duck");
  if (has('Retaliating Rescue') && melee) add('Retaliating Rescue', 'circumstance', 2, 'if you pushed an ally out of reach');
  if (has('Grudge Strike') && melee) add('Grudge Strike', 'circumstance', 2, 'on that Strike');
  if (has('Scour the Library')) add('Scour the Library', 'circumstance', 1, 'next attack against that foe (+2 on a critical success)');
  if (has('Surgical Shock')) add('Surgical Shock', 'circumstance', 1, 'next attack against that foe, after you fail the check');
  if (has("Phenom's Verve") && (melee || ranged) && !unarmed) add("Phenom's Verve", 'status', 1, 'after critically succeeding at Performance, with one-handed weapons');
  if (has('Bullseye') && thrown) add('Bullseye', 'circumstance', 1, 'next thrown Strike after you use it');
  if (has("Cavalier's Charge")) add("Cavalier's Charge", 'circumstance', 1, 'while riding your mount');
  if (has('Opening Volley') && melee) add('Opening Volley', 'circumstance', 2, 'after your gun Strike hits the same target');
  if (has('Restorative Strike') && melee && w.favored) add('Restorative Strike', 'status', 1, 'on that Strike');
  // Knowing the enemy.
  if (has('Monster Hunter')) add('Monster Hunter', 'circumstance', 1, 'next attack, after critically succeeding to Recall Knowledge about your prey');
  if (has('Known Weaknesses')) add('Known Weaknesses', 'circumstance', 1, 'after critically succeeding to Recall Knowledge');
  if (has('Meditative Analysis') && w.name.startsWith('Solar weapon')) add('Meditative Analysis', 'circumstance', 1, 'next Strike, after succeeding to Recall Knowledge');
  if (has('Whispers of Weakness')) add('Whispers of Weakness', 'status', 2, 'next attack against that foe');
  if (has('Meddling Futures')) add('Meddling Futures', 'status', 1, 'if you rolled Warrior');
  if (has('Play to the Crowd')) add('Play to the Crowd', 'circumstance', 1, 'next attack, if you chose it');
  if (has('Offensive Subroutine')) add('Offensive Subroutine', 'status', 1, 'when you activate Nanite Surge');
  // Focus spells that help one Strike.
  if (knows('Inner Upheaval') && unarmed) add('Inner Upheaval', 'status', 1, 'on its Strikes');
  if (knows('Weapon Surge') && !unarmed) add('Weapon Surge', 'status', 1, 'next Strike with this weapon');
  // Attacks that trade accuracy for something else.
  if (has('Deadly Aim') && ranged) add('Deadly Aim', 'untyped', -2, 'against your prey');
  const quick = ranged && w.reload === '0';
  const steady = ctx.active?.has('multishot-stance');
  if (has('Double Shot') && quick) add('Double Shot', 'untyped', steady ? -1 : -2, 'both Strikes');
  if (has('Triple Shot') && quick) add('Triple Shot', 'untyped', steady ? -2 : -4, 'all three Strikes');
  if (has('Impossible Volley') && quick && traits.includes('Volley')) add('Impossible Volley', 'untyped', -2, 'each Strike');
  if (has('Triangle Shot') && ranged && /^Bow$/i.test(w.group ?? '')) add('Triangle Shot', 'untyped', -2, 'all three Strikes');
  if (has('Dual Finisher') && melee && !traits.includes('Agile') && !unarmed) add('Dual Finisher', 'untyped', -2, 'if this is the second Strike');
  if (has('Target of Opportunity') && (ranged || thrown)) add('Target of Opportunity', 'untyped', -2, 'on the reaction');
  if (has('Solar Barrage') && flare) add('Solar Barrage', 'circumstance', -2, 'all three Strikes');
  if (has('Unstable Flare') && flare) add('Unstable Flare', 'circumstance', -2, 'each Strike');
  if (has('Come Get Some!')) add('Come Get Some!', 'circumstance', -2, 'on the reaction');
  return out;
}
