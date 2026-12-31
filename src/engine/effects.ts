import { alwaysMods, lastingEffects } from './abilityeffects';

// Toggles for things that change your numbers for a while: class abilities (Rage, panache, Hunt Prey...),
// help from allies (Courageous Anthem, Bless, Heroism), your position (shield raised, cover) and conditions
// (frightened, clumsy...). Turned-on effects are saved per character in Choices.effects (id -> value).
//
// Each number on the sheet has a list of tags saying what kind of roll it is (an attack roll with a melee
// Strength weapon, a Reflex save, a Stealth check, Armor Class...). An effect's modifiers say which tags they
// apply to. Stacking follows the rules: for status, circumstance and item bonuses only the biggest bonus and
// the worst penalty of each type count; untyped modifiers all add up.

export type ModType = 'status' | 'circumstance' | 'item' | 'untyped';
export interface Mod { label: string; type: ModType; value: number; note?: string; when: (t: Set<string>) => boolean }
export type EffectGroup = 'class' | 'help' | 'position' | 'condition';
export interface EffectDef {
  id: string; name: string; group: EffectGroup;
  /** What it does, in plain words. */
  text: string;
  /** For conditions with a value (frightened 2): the highest value. Tapping steps through 1..max, then off. */
  max?: number;
  /** Name shown for a value, e.g. cover 1 = "Lesser cover". */
  valueName?: (n: number) => string;
  mods: (n: number) => Mod[];
}

/** What the effect list needs to know about a character. */
export interface EffectInfo {
  level: number; classId: string | null; subclassIds: string[];
  con: number; shieldAc?: number; shieldName?: string;
  /** Starfinder character: ally help comes from Starfinder options (Get 'Em instead of Courageous Anthem). */
  sf?: boolean;
  /** Feats taken, for archetypes that give another class's ability (Rage from Barbarian Dedication). */
  feats?: Set<string>;
  /** Instinct ability gained by an archetype barbarian, as an option id. */
  archetypeInstinct?: string;
  /** Focus spells and other spells from class, deity and feats. */
  spells?: Set<string>;
  /** Skills at master rank or better (Masterful Hunter). */
  masterSkills?: Set<string>;
  /** No armor worn (Monk Moves). */
  unarmored?: boolean;
  /** Names of everything the character has by now: feats (picked or granted), class features, the heritage. */
  has?: Set<string>;
  /** An oracle's cursebound value. */
  curse?: number;
}

export const GROUP_NAMES: Record<EffectGroup, string> = {
  class: 'Your abilities', help: 'Help from allies', position: 'Position', condition: 'Conditions',
};

const has = (...tags: string[]) => (t: Set<string>) => tags.some((x) => t.has(x));
const all = (...tags: string[]) => (t: Set<string>) => tags.every((x) => t.has(x));
const checkOrDc = has('check', 'dc');

/** Rage's extra damage on melee Strikes, by instinct and level (Player Core 2). */
export function rageText(info: EffectInfo): string {
  const own = info.classId === 'barbarian';
  const inst = instinct(own ? info.subclassIds : [info.archetypeInstinct ?? '']);
  const spec = own && info.level >= 7, greater = own && info.level >= 15;
  const n = inst === 'fury' || inst === 'spirit' || inst === 'superstition' ? (greater ? 13 : spec ? 7 : 3) : inst === 'dragon' ? (greater ? 16 : spec ? 8 : 4) : inst === 'elemental' ? (greater ? 12 : spec ? 6 : 4) : inst === 'bloodrager' ? (greater ? 8 : spec ? 4 : 2) : 2;
  return `+${n} damage on melee Strikes (half with agile weapons). Gain ${Math.max(0, info.level + info.con)} temporary HP when you turn it on. You can't use concentrate actions unless they have the rage trait.${inst === 'superstition' ? ' +2 status bonus to saves against magic.' : inst === 'elemental' ? ' You are concealed against ranged attacks.' : inst === 'bloodrager' ? ' Your physical attacks also deal persistent bleed damage equal to half of that.' : ''}`;
}
export const instinct = (ids: string[]) => ids.map((id) => id.replace(/^instinct-/, '')).find((id) => ['animal', 'dragon', 'fury', 'giant', 'spirit', 'superstition', 'elemental', 'bloodrager'].includes(id));

/** Panache's status bonus to Speed (stylish combatant, then vivacious speed from 3rd level). */
export function panacheSpeed(level: number): number {
  if (level < 3) return 5;
  return 10 + 5 * [7, 11, 15, 19].filter((x) => level >= x).length;
}

/** Every effect this character can turn on, in the order they're shown. */
export function availableEffects(info: EffectInfo): EffectDef[] {
  const out: EffectDef[] = [];
  const L = info.level;
  const sub = info.subclassIds;
  // Class abilities. Their extra damage is worked out with the weapon in bonuses.ts (it depends on the weapon).
  const has1 = (name: string) => Boolean(info.feats?.has(name));
  if (info.classId === 'barbarian') out.push({ id: 'rage', name: 'Rage', group: 'class', text: rageText(info), mods: () => [] });
  else if (has1('Barbarian Dedication')) out.push({ id: 'rage', name: 'Rage', group: 'class', text: `${rageText(info)} From an archetype, Rage also gives you -1 AC.`,
    mods: () => [{ label: 'Rage (archetype)', type: 'untyped', value: -1, when: has('ac') }] });
  if (info.classId !== 'swashbuckler' && has1('Swashbuckler Dedication')) {
    const speed = has1("Swashbuckler's Speed") ? 10 : 5;
    out.push({ id: 'panache', name: 'Panache', group: 'class', text: `+${speed} ft. status bonus to your Speed and you can use finishers. You lose it when you use a finisher or the encounter ends.`,
      mods: () => [{ label: 'Panache', type: 'status', value: speed, when: has('speed') }] });
  }
  if (info.classId === 'swashbuckler') {
    out.push({ id: 'panache', name: 'Panache', group: 'class', text: `+${panacheSpeed(L)} ft. status bonus to your Speed and you can use finishers. You lose it when you use a finisher or the encounter ends.`,
      mods: () => [{ label: 'Panache', type: 'status', value: panacheSpeed(L), when: has('speed') }] });
  }
  if (info.classId === 'ranger') {
    const flurry = sub.includes('hunters-edge-flurry'), outwit = sub.includes('hunters-edge-outwit'), precision = sub.includes('hunters-edge-precision');
    const masterful = L >= 17;
    const outwitAc = L >= 19 ? 2 : 1; // Masterful Hunter with master armor proficiency, which rangers get at 19th level
    const outwitSkill = (skill: string) => (masterful && info.masterSkills?.has(skill) ? 4 : 2);
    const extra = flurry ? ` Your multiple attack penalty is ${masterful ? '-2/-4 (-1/-2 agile) with weapons you are a master of' : '-3/-6 (-2/-4 agile)'}.` : outwit ? ` +2 to Deception, Intimidation and Stealth${masterful ? ' (+4 in the ones you are a master of)' : ''}, and +${outwitAc} AC, against your prey.` : precision ? ` Your first hit each round deals +${L >= 19 ? 3 : L >= 11 ? 2 : 1}d8 precision damage.` : '';
    out.push({ id: 'hunt-prey', name: 'Hunting prey', group: 'class', text: `Numbers below are against the creature you're hunting.${extra}`,
      mods: () => outwit ? [
        ...['Deception', 'Intimidation', 'Stealth'].map((x): Mod => ({ label: 'Outwit (vs prey)', type: 'circumstance', value: outwitSkill(x), when: has(`skill:${x}`) })),
        { label: 'Outwit (vs prey)', type: 'circumstance', value: outwitAc, when: has('ac') },
      ] : [] });
  }
  if (info.classId !== 'ranger' && (has1('Ranger Dedication') || has1('Bounty Hunter Dedication'))) out.push({ id: 'hunt-prey', name: 'Hunting prey', group: 'class',
    text: '+2 circumstance bonus to Seek and Track your prey, and no penalty for shooting into the second range increment.', mods: () => [] });
  if (info.classId !== 'rogue' && (has1('Sneak Attacker') || has1('Assassin Dedication'))) out.push({ id: 'off-guard-target', name: has1('Sneak Attacker') ? 'Target off-guard' : 'Your mark is off-guard', group: 'class',
    text: 'Your agile, finesse and ranged Strikes add the smaller sneak attack damage of your archetype.', mods: () => [] });
  if (info.classId !== 'operative' && has1('Sharpshooter')) out.push({ id: 'aim', name: 'Aim', group: 'class', text: 'You Aimed at this target: your ranged Strikes add precision damage.', mods: () => [] });
  if (has1('Dread Marshal Stance')) out.push({ id: 'dread-marshal', name: 'Dread Marshal Stance', group: 'class', text: '+1 status bonus to damage rolls for you and allies in your aura.',
    mods: () => [{ label: 'Dread Marshal Stance', type: 'status', value: 1, when: has('damage') }] });
  if (has1('Inspiring Marshal Stance')) out.push({ id: 'inspiring-marshal', name: 'Inspiring Marshal Stance', group: 'class', text: '+1 status bonus to attack rolls, and to saves against mental effects (not added below), for you and allies in your aura.',
    mods: () => [{ label: 'Inspiring Marshal Stance', type: 'status', value: 1, when: has('attack') }] });
  if (info.classId === 'rogue') out.push({ id: 'off-guard-target', name: 'Target off-guard', group: 'class', text: `Your target is off-guard (flanked, hidden from it, and so on): your agile, finesse and ranged Strikes add Sneak Attack damage.`, mods: () => [] });
  if (info.classId === 'investigator') out.push({ id: 'stratagem', name: 'Devise a Stratagem', group: 'class', text: 'Your agile, finesse and ranged Strikes against the chosen creature add Strategic Strike damage.', mods: () => [] });
  if (info.classId === 'operative') out.push({ id: 'aim', name: 'Aim', group: 'class', text: `You Aimed at this target: your ranged Strikes add precision damage.${L >= 17 ? ' Your multiple attack penalty against it is -3/-6 (-2/-4 agile).' : ''}`, mods: () => [] });
  if (info.classId === 'solarian') out.push({ id: 'photon', name: 'Photon attuned', group: 'class', text: 'Your solar weapon deals extra fire damage equal to half your level.', mods: () => [] });

  // Stances and other abilities that change attack rolls for a while. Ones for a single Strike are in attacks.ts.
  if (has1('Point Blank Stance')) out.push({ id: 'point-blank', name: 'Point Blank Stance', group: 'class',
    text: "+2 circumstance bonus to damage with ranged weapons against targets in the first range increment. Weapons with the volley trait don't get it, but ignore the volley penalty instead.",
    mods: () => [{ label: 'Point Blank Stance', type: 'circumstance', value: 2, when: (t) => t.has('damage') && t.has('weapon') && t.has('ranged') && !t.has('volley') }] });
  if (has1('Multishot Stance')) out.push({ id: 'multishot-stance', name: 'Multishot Stance', group: 'class', text: 'Double Shot takes only a -1 penalty, or -2 when you make three Strikes with Triple Shot. Ends if you move.', mods: () => [] });
  if (has1('Desperate Wrath')) out.push({ id: 'desperate-wrath', name: 'Desperate Wrath', group: 'class', text: '+2 circumstance bonus to attack rolls, -1 to AC and -1 to saves, until your Rage ends or you are above half your Hit Points.',
    mods: () => [{ label: 'Desperate Wrath', type: 'circumstance', value: 2, when: all('attack', 'check') }, { label: 'Desperate Wrath', type: 'untyped', value: -1, when: has('ac', 'save') }] });
  out.push(...lastingEffects(info));
  const knows = (spell: string) => Boolean(info.spells?.has(spell));
  const attackOrSkill = (t: Set<string>) => t.has('check') && (t.has('attack') || t.has('skill'));
  if (knows('Competitive Edge')) out.push({ id: 'competitive-edge', name: 'Competitive Edge', group: 'class', max: 2, valueName: (n) => (n === 2 ? 'Competitive Edge (raised)' : 'Competitive Edge'),
    text: `+${L >= 13 ? 2 : 1} status bonus to attack rolls and skill checks. Raise the value to 2 for the round after an enemy within 20 feet critically succeeds: +${L >= 13 ? 4 : 3}, only for the kind of roll it critically succeeded at.`,
    mods: (n) => [{ label: 'Competitive Edge', type: 'status', value: (L >= 13 ? 2 : 1) + (n === 2 ? 2 : 0), when: attackOrSkill }] });
  if (knows('Savor the Sting')) out.push({ id: 'savor-the-sting', name: 'Savor the Sting', group: 'class', text: '+1 status bonus to attack rolls and skill checks against the target while it takes persistent damage from the spell.',
    mods: () => [{ label: 'Savor the Sting', type: 'status', value: 1, when: attackOrSkill }] });
  if (knows('Celestial Brand')) out.push({ id: 'celestial-brand', name: 'Celestial Brand', group: 'class', text: '+1 status bonus to attack rolls and skill checks against the branded target.',
    mods: () => [{ label: 'Celestial Brand', type: 'status', value: 1, when: attackOrSkill }] });
  if (knows('Touch of the Moon')) out.push({ id: 'touch-of-the-moon', name: 'Touch of the Moon', group: 'class', max: 2, valueName: (n) => (n === 2 ? 'Full moon' : 'Waxing moon'),
    text: 'Waxing moon: +1 status bonus to attack rolls and +4 to damage. Full moon: also +1 to AC and saves. Use + and − as the moon changes.',
    mods: (n) => [{ label: 'Touch of the Moon', type: 'status', value: 1, when: (t) => all('attack', 'check')(t) || (n === 2 && (t.has('ac') || t.has('save'))) }, { label: 'Touch of the Moon', type: 'status', value: 4, when: has('damage') }] });

  // Help from allies. An envoy's Get 'Em is their own ability; anyone else in Starfinder gets it from an envoy ally.
  if (info.sf) out.push({ id: 'get-em', name: "Get 'Em", group: info.classId === 'envoy' || info.feats?.has('Envoy Dedication') ? 'class' : 'help',
    text: "+1 status bonus to attack rolls against the enemy an envoy singled out (Lead by Example also adds +1 status to later Strike damage against it).",
    mods: () => [{ label: "Get 'Em", type: 'status', value: 1, when: has('attack') }] });
  if (!info.sf) out.push({ id: 'courageous-anthem', name: 'Courageous Anthem', group: 'help', text: '+1 status bonus to attack rolls, damage rolls, and saves against fear.',
    mods: () => [{ label: 'Courageous Anthem', type: 'status', value: 1, when: has('attack', 'damage') }] });
  out.push({ id: 'bless', name: 'Bless', group: 'help', text: '+1 status bonus to attack rolls while you are inside the aura.',
    mods: () => [{ label: 'Bless', type: 'status', value: 1, when: has('attack') }] });
  out.push({ id: 'heroism', name: 'Heroism', group: 'help', max: 3, valueName: (n) => `Heroism +${n}`,
    text: 'Status bonus to attack rolls, Perception, saves and skill checks: +1 (3rd rank), +2 (6th rank), +3 (9th rank). Use + and − to change it.',
    mods: (n) => [{ label: `Heroism`, type: 'status', value: n, when: (t) => t.has('check') && (t.has('attack') || t.has('perception') || t.has('save') || t.has('skill')) }] });

  out.push({ id: 'guidance', name: 'Guidance', group: 'help', text: '+1 status bonus to one attack roll, Perception check, saving throw or skill check. Turn it off after that roll.',
    mods: () => [{ label: 'Guidance', type: 'status', value: 1, when: (t) => t.has('check') && (t.has('attack') || t.has('perception') || t.has('save') || t.has('skill')) }] });
  out.push({ id: 'aid', name: 'Aid', group: 'help', max: 4, valueName: (n) => `Aid +${n}`,
    text: 'An ally Aids your next attack roll or skill check: +1 circumstance bonus on a success, +2 on a critical success (+3 if they are a master, +4 if legendary). Use + and − to change it, and turn it off after that roll.',
    mods: (n) => [{ label: 'Aid', type: 'circumstance', value: n, when: attackOrSkill }] });
  if (info.sf) out.push({ id: 'anthem', name: 'Anthem', group: 'help', text: "+1 status bonus to attack rolls and damage rolls, and to saves against effects that fascinate or confuse (not added below), from a mystic's anthem.",
    mods: () => [{ label: 'Anthem', type: 'status', value: 1, when: has('attack', 'damage') }] });
  // The better of these and the weapon's own bonus and dice counts: worked out with the weapon in character.ts.
  const grade = (n: number) => `+${n} to hit, ${n + 1} dice`;
  out.push({ id: 'runic-weapon', name: info.sf ? 'Enhance Weapon' : 'Runic Weapon', group: 'help', max: 3, valueName: (n) => `${info.sf ? 'Enhance Weapon' : 'Runic Weapon'} (${grade(n)})`,
    text: 'Your weapon gets a +1 item bonus to attack rolls and two damage dice; +2 and three dice when cast at 6th rank, +3 and four dice at 9th. It counts for every weapon below that is not already better, so use it with the weapon the spell is on. Use + and − to change it.', mods: () => [] });
  if (!info.sf) out.push({ id: 'runic-body', name: 'Runic Body', group: 'help', max: 3, valueName: (n) => `Runic Body (${grade(n)})`,
    text: 'Your unarmed attacks get a +1 item bonus to attack rolls and two damage dice; +2 and three dice when cast at 6th rank, +3 and four dice at 9th. Use + and − to change it.', mods: () => [] });

  // Position.
  const shieldSave = [...(has1('Reflexive Shield') ? ['Reflex'] : []), ...(has1('Mindward Shield') && info.shieldName === 'solar shield' ? ['Will'] : [])];
  if (info.shieldAc) out.push({ id: 'shield-raised', name: 'Shield raised', group: 'position', text: `+${info.shieldAc} circumstance bonus to AC${shieldSave.length ? ` and ${shieldSave.join(' and ')} saves` : ''} from your ${info.shieldName ?? 'shield'} until your next turn.`,
    mods: () => [{ label: `Shield raised (${info.shieldName ?? 'shield'})`, type: 'circumstance', value: info.shieldAc!, when: has('ac', ...shieldSave.map((x) => x.toLowerCase())) }] });
  out.push({ id: 'cover', name: 'Cover', group: 'position', max: 3, valueName: (n) => ['', 'Lesser cover', 'Cover', 'Greater cover'][n],
    text: 'Lesser cover: +1 AC. Standard cover: +2 to AC, Reflex saves against area effects and Stealth. Greater cover (Take Cover): +4. Use + and − to change it.',
    mods: (n) => {
      const v = [0, 1, 2, 4][n];
      const name = ['', 'Lesser cover', 'Cover', 'Greater cover'][n];
      return [{ label: name, type: 'circumstance', value: v, when: has('ac') },
        ...(n >= 2 ? [{ label: `${name} (vs area effects)`, type: 'circumstance' as const, value: v, when: has('reflex') },
          { label: `${name} (to Hide and Sneak)`, type: 'circumstance' as const, value: v, when: has('skill:Stealth') }] : [])];
    } });
  out.push({ id: 'off-guard', name: 'Off-guard', group: 'condition', text: '-2 circumstance penalty to AC (flanked, caught unaware, and so on).',
    mods: () => [{ label: 'Off-guard', type: 'circumstance', value: -2, when: has('ac') }] });
  out.push({ id: 'prone', name: 'Prone', group: 'condition', text: 'You are off-guard (-2 AC) and take a -2 circumstance penalty to attack rolls. Stand up to end it.',
    mods: () => [{ label: 'Prone (off-guard)', type: 'circumstance', value: -2, when: has('ac') }, { label: 'Prone', type: 'circumstance', value: -2, when: all('attack', 'check') }] });

  // Conditions with a value.
  const cond = (id: string, name: string, text: string, when: (t: Set<string>) => boolean, max = 4, extra?: (n: number) => Mod[]): EffectDef =>
    ({ id, name, group: 'condition', text, max, valueName: (n) => `${name} ${n}`, mods: (n) => [{ label: `${name} ${n}`, type: 'status', value: -n, when }, ...(extra?.(n) ?? [])] });
  out.push(cond('frightened', 'Frightened', 'Status penalty to all your checks and DCs (AC too). Goes down by 1 at the end of each of your turns.', checkOrDc));
  out.push(cond('sickened', 'Sickened', 'Status penalty to all your checks and DCs. You can\'t eat or drink, including potions.', checkOrDc));
  out.push(cond('clumsy', 'Clumsy', 'Status penalty to Dexterity-based rolls and DCs: AC, Reflex, ranged and finesse attacks, Acrobatics, Stealth and Thievery.', (t) => t.has('dex') && checkOrDc(t)));
  out.push(cond('enfeebled', 'Enfeebled', 'Status penalty to Strength-based rolls: melee attacks, Strength damage and Athletics.', (t) => t.has('str') && (checkOrDc(t) || t.has('damage'))));
  out.push(cond('drained', 'Drained', `Status penalty to Constitution-based rolls such as Fortitude saves, and your maximum HP drops by ${Math.max(1, L)} per point.`, (t) => t.has('con') && checkOrDc(t), 4,
    (n) => [{ label: `Drained ${n} (lower maximum HP)`, type: 'untyped', value: -Math.max(1, L) * n, when: has('hp') }]));
  out.push(cond('stupefied', 'Stupefied', 'Status penalty to Intelligence, Wisdom and Charisma rolls and DCs: Will, Perception, spell attacks and spell DCs. Casting a Spell needs a flat check.', (t) => (t.has('int') || t.has('wis') || t.has('cha')) && checkOrDc(t)));
  // Every other condition, so "Add condition" can list them all. Some change numbers; the rest are reminders.
  const note = (id: string, name: string, text: string, max?: number, mods: (n: number) => Mod[] = () => []): EffectDef =>
    ({ id, name, group: 'condition', text, max, valueName: max ? (n) => `${name} ${n}` : undefined, mods });
  out.push(note('blinded', 'Blinded', "You can't see. All normal terrain is difficult terrain, everything is hidden from you, and you take a -4 status penalty to Perception checks that involve sight.", undefined,
    () => [{ label: 'Blinded', type: 'status', value: -4, when: has('perception') }]));
  out.push(note('concealed', 'Concealed', 'Creatures attacking you must succeed at a DC 5 flat check or miss.'));
  out.push(note('confused', 'Confused', "You are off-guard, attack random creatures, and can't Delay, Ready or use reactions. Each time you take damage, a DC 11 flat check ends it.", undefined,
    () => [{ label: 'Confused (off-guard)', type: 'circumstance', value: -2, when: has('ac') }]));
  out.push(note('controlled', 'Controlled', 'Someone else decides your actions.'));
  out.push(note('dazzled', 'Dazzled', 'Everything is concealed from you: a DC 5 flat check to target anything you rely on sight to see.'));
  out.push(note('deafened', 'Deafened', "You can't hear. -2 status penalty to Perception checks and initiative that involve hearing; auditory actions need a DC 5 flat check."));
  out.push(note('doomed', 'Doomed', 'You die at a lower dying value: 4 minus your doomed value. Goes down by 1 after a full night\'s rest.', 3));
  out.push(note('dying', 'Dying', "You're unconscious and near death. Make a recovery check at the start of each turn; you die at dying 4.", 4));
  out.push(note('fascinated', 'Fascinated', "-2 status penalty to Perception and skill checks, and you can't use concentrate actions unless they're about what fascinates you.", undefined,
    () => [{ label: 'Fascinated', type: 'status', value: -2, when: (t) => t.has('perception') || (t.has('skill') && t.has('check')) }]));
  out.push(note('fatigued', 'Fatigued', "-1 status penalty to AC and saving throws, and you can't use exploration activities while traveling.", undefined,
    () => [{ label: 'Fatigued', type: 'status', value: -1, when: has('ac', 'save') }]));
  out.push(note('fleeing', 'Fleeing', 'You must spend your actions trying to get away from the source of the condition.'));
  out.push(note('grabbed', 'Grabbed', "You're off-guard and immobilized. Manipulate actions need a DC 5 flat check.", undefined,
    () => [{ label: 'Grabbed (off-guard)', type: 'circumstance', value: -2, when: has('ac') }]));
  out.push(note('hidden', 'Hidden', 'Creatures know where you are but can\'t see you: they need a DC 11 flat check to target you.'));
  out.push(note('immobilized', 'Immobilized', "You can't use any action with the move trait."));
  out.push(note('invisible', 'Invisible', "You can't be seen. You're undetected by everyone unless they Seek you."));
  out.push(note('paralyzed', 'Paralyzed', "You're off-guard and can't act, except Recall Knowledge and purely mental actions.", undefined,
    () => [{ label: 'Paralyzed (off-guard)', type: 'circumstance', value: -2, when: has('ac') }]));
  out.push(note('persistent', 'Persistent damage', 'You take the damage again at the end of each of your turns, then a DC 15 flat check ends it.'));
  out.push(note('petrified', 'Petrified', "You've been turned to stone. You can't act or sense anything."));
  out.push(note('quickened', 'Quickened', 'You get 1 extra action at the start of each turn, usable only as the source allows.'));
  out.push(note('restrained', 'Restrained', "You're off-guard and immobilized, and can only try to Escape or Force Open.", undefined,
    () => [{ label: 'Restrained (off-guard)', type: 'circumstance', value: -2, when: has('ac') }]));
  out.push(note('slowed', 'Slowed', 'You lose this many actions at the start of each of your turns.', 3));
  out.push(note('stunned', 'Stunned', "You can't act. Lose this many actions in total as you regain them (or stay stunned for the listed time).", 10));
  out.push(note('unconscious', 'Unconscious', "You're asleep or knocked out: off-guard, blinded, and a -4 status penalty to AC, Perception and Reflex saves.", undefined,
    () => [{ label: 'Unconscious', type: 'status', value: -4, when: (t) => t.has('ac') || t.has('perception') || t.has('reflex') },
      { label: 'Unconscious (off-guard)', type: 'circumstance', value: -2, when: has('ac') }]));
  out.push(note('undetected', 'Undetected', "Creatures don't know where you are: they must guess a square and pass a DC 11 flat check."));
  out.push(note('wounded', 'Wounded', 'Whenever you gain the dying condition, its value goes up by your wounded value.', 3));
  if (info.sf) {
    out.push(note('glitching', 'Glitching', 'Your tech seizes up. At the start of each turn, a flat check (DC 5 + glitching value) decides what goes wrong.', 4));
    out.push(note('suppressed', 'Suppressed', '-1 circumstance penalty to attack rolls and a -10-foot status penalty to all your Speeds.', undefined,
      () => [{ label: 'Suppressed', type: 'circumstance', value: -1, when: has('attack') }, { label: 'Suppressed', type: 'status', value: -10, when: has('speed') }]));
    out.push(note('untethered', 'Untethered', "You're floating in zero gravity without a way to move. You drift 5 feet at the end of your turn; Push Off to change direction."));
  }
  return out;
}

/** Effects that always count, whether or not anything is turned on (half of panache's speed after 3rd level). */
function passiveMods(info: EffectInfo): Mod[] {
  const speed = (label: string, value: number): Mod => ({ label, type: 'status', value, when: has('speed') });
  const f = info.feats;
  const out: Mod[] = alwaysMods(info);
  if (f?.has('Monk Moves') && info.unarmored) out.push(speed('Monk Moves (no armor)', 10));
  if (f?.has("Scout's Speed")) out.push(speed("Scout's Speed", 10));
  if (f?.has("Swashbuckler's Speed")) out.push(speed("Swashbuckler's Speed", 5));
  if (info.classId === 'swashbuckler' && info.level >= 3) {
    const half = Math.floor(panacheSpeed(info.level) / 2 / 5) * 5;
    out.push(speed('Vivacious speed (without panache)', half));
  }
  return out;
}

/** Turned-on effects that this character still has (a removed shield drops "Shield raised"). */
export function activeEffects(info: EffectInfo, on: Record<string, number> | undefined): { def: EffectDef; value: number }[] {
  if (!on) return [];
  return availableEffects(info).filter((d) => on[d.id] > 0).map((d) => ({ def: d, value: Math.min(on[d.id], d.max ?? 1) }));
}

export function activeMods(info: EffectInfo, on: Record<string, number> | undefined): Mod[] {
  return [...passiveMods(info), ...activeEffects(info, on).flatMap(({ def, value }) => def.mods(value))];
}

export interface Applied { total: number; parts: { label: string; value: number; note?: string }[] }
const TYPE_WORD: Record<ModType, string> = { status: 'status', circumstance: 'circumstance', item: 'item', untyped: '' };

/** Adds up the modifiers that apply to a roll with these tags, following the stacking rules. */
export function modsFor(mods: Mod[], tags: string[]): Applied {
  const t = new Set(tags);
  const hits = mods.filter((m) => m.value !== 0 && m.when(t));
  const keep: Mod[] = [];
  for (const type of ['status', 'circumstance', 'item'] as const) {
    const of = hits.filter((m) => m.type === type);
    const bonus = of.filter((m) => m.value > 0).sort((a, b) => b.value - a.value)[0];
    const penalty = of.filter((m) => m.value < 0).sort((a, b) => a.value - b.value)[0];
    if (bonus) keep.push(bonus);
    if (penalty) keep.push(penalty);
  }
  keep.push(...hits.filter((m) => m.type === 'untyped'));
  const parts = keep.map((m) => ({ label: TYPE_WORD[m.type] ? `${m.label} (${TYPE_WORD[m.type]} ${m.value > 0 ? 'bonus' : 'penalty'})` : m.label, value: m.value, note: m.note }));
  // Only mention dropped ones when they would otherwise confuse (two of the same kind).
  return { total: keep.reduce((s, m) => s + m.value, 0), parts };
}
