// Abilities that change rolls, saves and defenses, and aren't about one weapon:
// - ALWAYS: count all the time, so they are already in the numbers (Peerless Form, Incredible Initiative...).
// - LASTING: stances, parries and boosts that last a while. The player turns them on under Effects.
// Anything that only counts against some things ("+1 to saves against emotion effects") needs no entry here:
// rollnotes.ts reads it from the feat's own text.
import type { EffectDef, EffectInfo, Mod, ModType } from './effects';

type Tags = string | string[];
/** One change: which rolls (any of these tags), what type of bonus, how much. */
const mod = (label: string, tags: Tags, type: ModType, value: number): Mod => ({ label, type, value, when: (t) => [tags].flat().some((x) => t.has(x)) });

type Passive = (i: EffectInfo) => [Tags, ModType, number][];
/** Feats, heritages and class features (by name) whose bonus always counts. */
export const ALWAYS: Record<string, Passive> = {
  'Incredible Initiative': (i) => [['initiative', 'circumstance', i.classId === 'operative' && i.level >= 7 ? 3 : 2]],
  'Uncanny Awareness': () => [['initiative', 'circumstance', 2]],
  'Quickened Processor': () => [['initiative', 'circumstance', 1]],
  'Divine Dragonblood': () => [['initiative', 'circumstance', 1]],
  'Overwatch Dedication': () => [['initiative', 'circumstance', 2]],
  "Medium's Awareness": (i) => [['initiative', 'status', i.level >= 20 ? 4 : i.level >= 12 ? 3 : 2]],
  'Peerless Form': () => [[['fortitude', 'will'], 'status', 2]],
  "Meyel's Melody": () => [['skill:Performance', 'status', 2]],
  'Ponygait Centaur': () => [['reflex', 'circumstance', 1]],
  'Battlefield Surveyor': () => [['initiative', 'circumstance', 2]],
  "Operative's Edge": () => [['initiative', 'circumstance', 2]],
  'Stellar Senses': () => [['initiative', 'circumstance', 2]],
};

/** Bonuses that always count, from the names of what the character has, and an oracle's curse. */
export function alwaysMods(info: EffectInfo): Mod[] {
  const out: Mod[] = [];
  for (const name of info.has ?? []) for (const [tags, type, value] of ALWAYS[name]?.(info) ?? []) out.push(mod(name, tags, type, value));
  // Glorious Banner's +1 needs the banner in sight: it is a toggle below.
  const n = info.curse ?? 0, curse = (tags: Tags, value: number, type: ModType = 'status') => { if (value) out.push(mod(`Curse (cursebound ${n})`, tags, type, -value)); };
  if (info.subclassIds.includes('mystery-lore')) curse(['perception', 'will'], n);
  if (info.subclassIds.includes('mystery-bones')) curse('fortitude', n >= 4 ? 2 : n >= 2 ? 1 : 0);
  if (info.subclassIds.includes('mystery-tempest') && n >= 2) out.push({ label: `Curse (cursebound ${n})`, type: 'circumstance', value: -2, when: (t) => t.has('ranged') && t.has('attack') });
  return out;
}

interface Lasting {
  /** What it does, in plain words. */ text: string;
  /** Changes, for each step (Extravagant Parry: +1, or +2 with a free hand). */
  mods: (n: number, i: EffectInfo) => [Tags, ModType, number][];
  max?: number; steps?: string[];
}
const parry = (one: string, two: string): Lasting => ({ text: `+1 circumstance bonus to AC until your next turn (${one}), or +2 (${two}). Use + and − to change it.`, max: 2, steps: [one, two], mods: (n) => [['ac', 'circumstance', n]] });
const ac = (value: number, type: ModType, text: string): Lasting => ({ text, mods: () => [['ac', type, value]] });

/** Feats that change your numbers for a while once you use them, by name. */
export const LASTING: Record<string, Lasting> = {
  // Defending yourself.
  'Dueling Parry (Fighter)': ac(2, 'circumstance', '+2 circumstance bonus to AC until your next turn, while you hold one one-handed melee weapon and keep the other hand free.'),
  'Twin Parry': parry('two weapons', 'one has the parry trait'),
  'Extravagant Parry': parry('normal', 'free hand or parry weapon'),
  'Aldori Parry': parry('normal', 'other hand free'),
  'Crane Stance': ac(1, 'circumstance', '+1 circumstance bonus to AC. You can only make crane wing Strikes.'),
  'Mountain Stronghold': ac(2, 'circumstance', '+2 circumstance bonus to AC until your next turn, while in Mountain Stance.'),
  'Cobra Stance': { text: 'Circumstance bonus to Fortitude saves and poison resistance equal to half your level. You can only make cobra fang Strikes.', mods: (_, i) => [['fortitude', 'circumstance', i.feats?.has('Cobra Envenom') ? 2 : 1]] },
  'Raise Symbol': { text: '+2 circumstance bonus to saving throws until your next turn. Successes against vitality and void effects become critical successes.', mods: () => [['save', 'circumstance', 2]] },
  'Shield of Faith': ac(1, 'status', '+1 status bonus to AC until your next turn, after you spend a Focus Point on a domain spell.'),
  'Lava Leap': ac(2, 'circumstance', '+2 circumstance bonus to AC until your next turn.'),
  Shattershields: ac(1, 'circumstance', '+1 circumstance bonus to AC while the plates last.'),
  'Sea Glass Guardians': { text: '+1 status bonus to AC and saving throws while the guardians last.', mods: () => [[['ac', 'save'], 'status', 1]] },
  'Metallic Skin': { text: '+2 status bonus to AC and -10 feet to your Speed.', mods: () => [['ac', 'status', 2], ['speed', 'untyped', -10]] },
  "Assume Earth's Mantle": { text: '+1 circumstance bonus to Fortitude saves. (The higher Strength is not counted.)', mods: () => [['fortitude', 'circumstance', 1]] },
  'Channeled Protection': { text: '+1 status bonus to AC and Reflex saves until your next turn, or +2 after a spell of 7th rank or higher.', max: 2, steps: ['+1', '7th rank or higher +2'], mods: (n) => [[['ac', 'reflex'], 'status', n]] },
  'Current Spell': ac(1, 'circumstance', '+1 circumstance bonus to AC until your next turn (+2 against ranged attacks, not counted below), after you cast an air or water spell.'),
  'Mountain Stance': { text: '+4 item bonus to AC, but your Dexterity is not added to it, and -5 feet to your Speed. You must be unarmored, and can only make falling stone Strikes.', mods: () => [['speed', 'untyped', -5]] },
  'Armor in Earth': { text: 'Stone armor for 10 minutes: it replaces the armor you wear and uses your best armor proficiency. Its AC is counted below.', mods: () => [] },
  'Hardwood Armor': { text: 'Wooden armor for 10 minutes: it replaces the armor you wear and uses your best armor proficiency. Its AC is counted below.', mods: () => [] },
  'Metal Carapace': { text: 'Metal armor for 10 minutes: it replaces the armor you wear and uses your best armor proficiency. Its AC is counted below.', mods: () => [] },
  // Helping your rolls.
  'Kindle Inner Flames': { text: '+1 status bonus to Reflex saves and Acrobatics checks, +2 from 12th level.', mods: (_, i) => [[['reflex', 'skill:Acrobatics'], 'status', i.level >= 12 ? 2 : 1]] },
  'Ghosts in the Storm': { text: '+2 status bonus to Reflex saves and Acrobatics checks while the clouds surround you.', mods: () => [[['reflex', 'skill:Acrobatics'], 'status', 2]] },
  'Heroic Defiance': { text: '+1 status bonus to all saving throws for 1 minute.', mods: () => [['save', 'status', 1]] },
  'Resounding Bravery': { text: '+1 status bonus to saves for 1 minute after you critically succeed at a Will save, or +2 if it was against fear.', max: 2, steps: ['+1', 'against fear +2'], mods: (n) => [['save', 'status', n]] },
  Prescience: { text: '+1 status bonus to AC and all saves until the end of your first turn.', mods: () => [[['ac', 'save'], 'status', 1]] },
  'Emotional Surge': { text: '+2 status bonus to attack rolls and skill checks until your next turn.', mods: () => [[['attack', 'skill'], 'status', 2]] },
  'Don thy Fervor': { text: '+2 circumstance bonus to Deception, Diplomacy and Intimidation for 1 minute.', mods: () => [[['skill:Deception', 'skill:Diplomacy', 'skill:Intimidation'], 'circumstance', 2]] },
  'Glorious Banner': { text: "In your banner's aura: +1 status bonus to AC, Fortitude and Reflex saves.", mods: () => [[['ac', 'fortitude', 'reflex'], 'status', 1]] },
  'Living Epic': { text: '+1 status bonus to attack rolls, Perception, saves and skill checks for a week after a stranger brings you back by speaking your name.', mods: () => [[['attack', 'perception', 'save', 'skill'], 'status', 1]] },
  'Sleepwalker Dedication': { text: 'Daydream Trance: +1 status bonus to Will saves (+2 against mental effects, not counted below), and -1 to Perception checks and initiative.', mods: () => [['will', 'status', 1], ['perception', 'untyped', -1]] },
  // Trading safety for something else.
  'Bring It On!': ac(-2, 'circumstance', '-2 circumstance penalty to AC until your next turn, and resistance to all damage equal to half your level.'),
  'Bullet Fever': { text: 'Your frenzy: -1 circumstance penalty to AC and Will saves.', mods: () => [[['ac', 'will'], 'circumstance', -1]] },
};

/** A sorcerer's blood magic, when it changes their own numbers for a round. */
const BLOOD: Record<string, [Tags, number][]> = {
  aberrant: [['will', 2]], angelic: [['save', 1]], demonic: [['skill:Intimidation', 2]], diabolic: [['skill:Deception', 2]], draconic: [['ac', 1]], elemental: [['skill:Intimidation', 2]],
  fey: [['skill:Performance', 2]], imperial: [['ac', 1], ['save', 1]], aesir: [['reflex', 2]],
};
const NAMES: Record<string, string> = { save: 'saving throws', ac: 'AC', will: 'Will saves', reflex: 'Reflex saves' };
const said = (t: Tags) => NAMES[String(t)] ?? String(t).replace('skill:', '');

export const effectId = (feat: string) => `feat-${feat.toLowerCase().replace(/[^a-z]+/g, '-')}`;
/** The toggles for what this character has. */
export function lastingEffects(info: EffectInfo): EffectDef[] {
  const out: EffectDef[] = [];
  for (const name of new Set(info.has ?? [])) {
    const x = LASTING[name];
    if (!x) continue;
    const label = name.replace(/ \(Fighter\)$/, '').replace(/ Dedication$/, ' trance');
    out.push({ id: effectId(name), name: label, group: 'class', text: x.text, ...(x.max && { max: x.max, valueName: (n: number) => `${label} (${x.steps![n - 1]})` }),
      mods: (n) => x.mods(n, info).map(([tags, type, value]) => mod(label, tags, type, value)) });
  }
  const line = info.subclassIds.map((id) => id.match(/^bloodline-([a-z]+)/)?.[1]).find((x) => x && BLOOD[x]);
  if (line) {
    const either = BLOOD[line];
    out.push({ id: 'blood-magic', name: 'Blood magic', group: 'class', ...(either.length > 1 && { max: either.length, valueName: (n: number) => `Blood magic: ${said(either[n - 1][0])}` }),
      text: `Your bloodline's own bonus for 1 round after its magic flows: ${either.map(([t, v]) => `+${v} status bonus to ${said(t)}`).join(', or ')}.${either.length > 1 ? ' Use + and − to change it.' : ''}`,
      mods: (n) => [mod('Blood magic', either[n - 1][0], 'status', either[n - 1][1])] });
  }
  if (info.subclassIds.includes('subconscious-mind-precise-discipline')) out.push({ id: 'precise-discipline', name: 'Precise Discipline', group: 'class', text: '+2 circumstance bonus to AC and Reflex saves until your next turn.',
    mods: () => [mod('Precise Discipline', ['ac', 'reflex'], 'circumstance', 2)] });
  return out;
}
