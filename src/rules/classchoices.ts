// Choices that come with the classes of War of Immortals, Battlecry!, Rage of Elements, Dark Archive and Guns & Gears:
// an animist's apparitions, an exemplar's ikons and epithets, a commander's tactics, a kineticist's elements,
// a thaumaturge's implements and an inventor's modifications. The options' text comes from Archives of Nethys;
// what picking one does is written by hand here. engine/picks.ts and engine/character.ts apply it.
import { BATTLECRY } from './pf2e-classbooks';
import type { PickDef, PickOption } from './picks';
import { optionTexts } from './subclasses';
import type { Skill } from './types';

/** What's picked so far for the class, by key ("element-1"), and its subclass option ids by group. */
export interface ClassState { value: (key: string) => string | undefined; subclass: Record<string, string> }

const first = (text: string) => text.replace(/\*\*/g, '').split(/(?<=[.!?])\s/)[0];
const line = (text: string, label: string) => text.match(new RegExp(`\\*\\*${label}\\*\\* ?([^\\n]+)`))?.[1].trim() ?? '';
const list = (key: string, label: string, options: PickOption[], more: Partial<PickDef> & { distinct?: string } = {}): PickDef => {
  const { distinct, ...rest } = more;
  return { key, label, ...rest, pick: { kind: 'list', options, distinct } };
};

// ---------- Animist ----------

/** Vessel spell, Lores and spells (0 = cantrip) of each apparition. */
export interface Apparition { id: string; name: string; vessel: string; lores: string[]; spells: Record<number, string> }
export const APPARITIONS: Apparition[] = Object.entries(optionTexts('apparition')).map(([id, { name, text }]) => {
  const spells: Record<number, string> = {};
  for (const m of (text.split('**Apparition Spells**')[1] ?? '').split('**Vessel')[0].matchAll(/\*\*(Cantrip|\d)(?:st|nd|rd|th)?\*\* ([^\n]+)/g)) spells[m[1] === 'Cantrip' ? 0 : Number(m[1])] = m[2].trim();
  return { id, name, vessel: line(text, 'Vessel Spell'), lores: line(text, 'Apparition Skills').split(',').map((x) => x.trim()), spells };
});
const apparitions: PickOption[] = APPARITIONS.map((a) => ({ id: a.id, name: a.name, note: `${a.vessel}; ${a.lores.join(', ')}`, lores: a.lores,
  text: optionTexts('apparition')[a.id].text, url: optionTexts('apparition')[a.id].url }));

// ---------- Exemplar ----------

/** Body and worn ikons; every other one is a weapon or shield. */
const BODY = ['eye-catching-spot', 'gaze-sharp-as-steel', 'scar-of-the-survivor', 'skin-hard-as-horn'];
const WORN = ['bands-of-imprisonment', 'fetching-bangles', 'horn-of-plenty', 'pelt-of-the-beast', 'shadow-sheath', 'skybearer-s-belt', 'thousand-league-sandals', 'victor-s-wreath'];
const ikons: PickOption[] = Object.entries(optionTexts('ikon')).map(([id, { name, text, url }]) => ({
  id, name, note: `${BODY.includes(id) ? 'body' : WORN.includes(id) ? 'worn' : 'weapon'} ikon`, text, url, action: { cost: '' } }));

const EPITHETS = optionTexts('epithet');
const ROOT: Record<string, Skill> = { 'the-brave': 'Athletics', 'the-cunning': 'Deception', 'the-deft': 'Thievery', 'the-mournful': 'Diplomacy', 'the-proud': 'Intimidation', 'the-radiant': 'Diplomacy' };
/** What each dominion lets Energized Spark be; peerless-under-heaven doesn't give it. */
const DOMINION: Record<string, string[]> = {
  'born-of-the-bones-of-the-earth': ['Earth', 'Fire'], 'dancer-in-the-seasons': ['Cold', 'Fire', 'Void', 'Wood'], 'of-verse-unbroken': ['Sonic', 'Vitality'],
  'peerless-under-heaven': [], 'restless-as-the-tides': ['Water', 'Cold'], 'whose-cry-is-thunder': ['Electricity', 'Sonic'],
};
const SOVEREIGNTY = ['healer-of-the-world', 'teacher-of-heroes', 'the-last-ruler', 'thief-of-moonlight'];
const epithet = (id: string, more: Partial<PickOption> = {}): PickOption => ({ id, name: EPITHETS[id].name, text: EPITHETS[id].text, url: EPITHETS[id].url, ...more });
export const energizedSpark = (types: string[]): PickOption[] => types.map((t) => ({ id: t.toLowerCase(), name: t }));

// ---------- Commander ----------

const TACTIC_LEVEL: Record<string, number> = { Mobility: 1, Offensive: 1, Expert: 7, Master: 15, Legendary: 19 };
const tactics = (level: number): PickOption[] => Object.entries(optionTexts('tactic')).filter(([, t]) => TACTIC_LEVEL[t.tacticType!] <= level)
  .sort(([, a], [, b]) => TACTIC_LEVEL[a.tacticType!] - TACTIC_LEVEL[b.tacticType!] || a.tacticType!.localeCompare(b.tacticType!) || a.name.localeCompare(b.name))
  .map(([id, t]) => ({ id, name: t.name, note: `${t.tacticType!.toLowerCase()} tactic`, text: t.text, url: t.url, action: { cost: t.actions!, traits: ['Tactic', 'Commander'] } }));

// ---------- Kineticist ----------

export const ELEMENTS = ['Air', 'Earth', 'Fire', 'Metal', 'Water', 'Wood'] as const;
const elementText = (id: string) => optionTexts('element')[id].text;
const elements: PickOption[] = ELEMENTS.map((name) => { const id = name.toLowerCase(); return { id, name, note: `blast ${elementText(id).match(/Elemental Blast\n([^\n]+)/)![1]}`, text: elementText(id), url: optionTexts('element')[id].url }; });

/** The elemental blast of an element: its die, damage types and range. */
export function blastOf(element: string): { die: string; types: string[]; range: number } {
  const [, die, types, range] = elementText(element).match(/Elemental Blast\n(\d+d\d+) ([a-z ]+), (\d+) feet/)!;
  return { die, types: types.split(' or '), range: Number(range) };
}

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
/** The gate junctions of an element: critical blast, elemental resistance, aura, skill and impulse. */
function junctions(id: string, startsWithImpulse: boolean): PickOption[] {
  const t = elementText(id), name = cap(id), url = optionTexts('element')[id].url;
  const [skill, feat] = t.split('**Skill Junction**\n')[1].split(/,\s*\n/).map((x) => x.trim());
  const types = line(t, 'Elemental Resistance').split(', ');
  const damage = types.filter((x) => x !== id).map(cap);
  const option = (kind: string, label: string, note: string, text: string, more: Partial<PickOption> = {}): PickOption => ({ id: `${id}-${kind}`, name: `${name}: ${label}`, note, text, url, ...more });
  return [
    option('critical', 'critical blast', 'extra effect on critical hits', line(t, 'Critical Blast')),
    option('resistance', 'elemental resistance', types.join(' and '), `While your kinetic aura is active, you resist ${types.join(' and ')} damage and effects, equal to your level. From 17th level you are immune to effects with those traits.`,
      { resists: { types: [...damage, `${name} effects`], value: (_, L) => L, when: 'while your kinetic aura is active' } }),
    option('aura', 'aura junction', 'your kinetic aura does more', line(t, 'Aura Junction')),
    option('skill', 'skill junction', `${skill}, ${feat}`, `You become trained in ${skill} and gain the ${feat} feat. While your kinetic aura is active, you gain a +1 status bonus to ${skill} (+2 at 10th level, +3 at 17th level).`,
      { trains: skill as Skill, feats: [feat.replace('(forest)', '(Forest)')] }),
    ...(startsWithImpulse ? [] : [option('impulse', 'impulse junction', 'bonus effect with 2-action impulses', t.split('Impulse Junction (Single Gate)\n')[1].split('\nGate Junction')[0])]),
  ];
}

export const THRESHOLDS = [5, 9, 13, 17];
/** The elements a kineticist can channel at a level, in the order they were gained. */
export function kineticElements(s: Pick<ClassState, 'value'>, level: number): string[] {
  const out = [s.value('element-1'), s.value('gate') === 'dual' ? s.value('element-2') : undefined,
    ...THRESHOLDS.filter((L) => L <= level && s.value(`threshold-${L}`) === 'fork').map((L) => s.value(`element-${L}`))];
  return [...new Set(out.filter((x): x is string => Boolean(x)))];
}

function kineticist(s: ClassState): PickDef[] {
  const impulse = (key: string, label: string, level: number, element?: string): PickDef => ({ key, label, level, pick: { kind: 'feat', type: 'class', level: 'slot', traits: ['Impulse', ...(element ? [cap(element)] : [])] } });
  const gate = s.value('gate'), one = s.value('element-1'), two = s.value('element-2');
  const defs: PickDef[] = [
    list('gate', 'Kinetic gate', [
      { id: 'single', name: 'Single gate', note: 'one element, with more power', text: 'You channel one element. You gain two 1st-level impulse feats of that element, and its impulse junction: a bonus effect once per round when you use an impulse that takes 2 actions or more.' },
      { id: 'dual', name: 'Dual gate', note: 'two elements', text: 'You channel two elements and gain one 1st-level impulse feat for each of them.' }]),
    list('element-1', gate === 'dual' ? 'First element' : 'Element', elements, { distinct: 'element' }),
  ];
  if (gate === 'dual') defs.push(list('element-2', 'Second element', elements, { distinct: 'element' }));
  if (gate === 'single' && one) defs.push(impulse('impulse-1', `${cap(one)} impulse feat (Kinetic Gate)`, 1, one), impulse('impulse-2', `${cap(one)} impulse feat (Kinetic Gate)`, 1, one));
  if (gate === 'dual' && one) defs.push(impulse('impulse-1', `${cap(one)} impulse feat (Kinetic Gate)`, 1, one));
  if (gate === 'dual' && two) defs.push(impulse('impulse-2', `${cap(two)} impulse feat (Kinetic Gate)`, 1, two));
  for (const L of THRESHOLDS) {
    const way = s.value(`threshold-${L}`), added = s.value(`element-${L}`);
    defs.push(list(`threshold-${L}`, "Gate's Threshold", [
      { id: 'expand', name: 'Expand the portal', note: 'a gate junction for an element you have' }, { id: 'fork', name: 'Fork the path', note: 'a new element' }], { level: L }));
    if (way === 'expand') {
      const mine = kineticElements(s, L);
      defs.push(list(`junction-${L}`, 'Gate junction', mine.flatMap((e) => junctions(e, gate === 'single' && e === one)), { level: L, distinct: 'junction' }));
      if (s.value(`junction-${L}`)?.endsWith('-skill')) defs.push({ key: `junction-skill-${L}`, label: 'Another skill (only if you were already trained in it)', level: L, optional: true, pick: { kind: 'skill', trains: true } });
      defs.push(impulse(`impulse-${L}`, "Impulse feat (Gate's Threshold)", L));
    }
    if (way === 'fork') {
      defs.push(list(`element-${L}`, 'New element', elements, { level: L, distinct: 'element' }));
      if (added) defs.push(impulse(`impulse-${L}`, `${cap(added)} impulse feat (Gate's Threshold)`, L, added));
    }
  }
  return defs;
}

// ---------- Thaumaturge ----------

const implement = (id: string): PickOption => { const t = optionTexts('implement')[id];
  return { id: `implement-${id}`, name: t.name.replace(/ Implement$/, ''), note: first(t.text).replace(/\.$/, ''), text: t.text, url: t.url, ...(id === 'shield' ? { source: BATTLECRY, feats: ['Shield Block'] } : {}) }; };
const IMPLEMENTS = Object.keys(optionTexts('implement')).map(implement);
export const implementsOf = (s: ClassState, level: number): string[] =>
  [s.subclass.implement, level >= 5 ? s.value('implement-2') : undefined, level >= 15 ? s.value('implement-3') : undefined].filter((x): x is string => Boolean(x));

function thaumaturge(s: ClassState): PickDef[] {
  const mine = (level: number) => IMPLEMENTS.filter((o) => implementsOf(s, level).includes(o.id));
  // The later picks leave out the implements already chosen.
  const others = (...taken: (string | undefined)[]) => IMPLEMENTS.filter((o) => !taken.includes(o.id));
  const increase = (level: number): PickDef => ({ key: `increase-${level}`, label: 'Extra skill increase (Thaumaturgic Expertise)', level, pick: { kind: 'skill', only: ['Arcana', 'Nature', 'Occultism', 'Religion'], increase: true } });
  const today = (key: string, label: string): PickDef => ({ key, label, optional: true, pick: { kind: 'skill', temporary: 1 } });
  return [
    ...(implementsOf(s, 20).includes('implement-tome') ? [today('tome-1', "Tome: today's trained skill"), today('tome-2', "Tome: today's second trained skill")] : []),
    list('implement-2', 'Second implement', others(s.subclass.implement), { level: 5 }),
    list('adept', 'Implement adept: which implement', mine(7), { level: 7 }),
    increase(9),
    list('implement-3', 'Third implement', others(s.subclass.implement, s.value('implement-2')), { level: 15 }),
    list('paragon', 'Implement paragon: which implement', mine(17), { level: 17 }),
    { ...increase(17), label: 'Extra skill increase (Thaumaturgic Mastery)' },
  ];
}

// ---------- Inventor ----------

type Modify = Partial<PickOption>;
const gear = 'wearing your innovation';
/** What armor modifications do to the sheet. The rest are text. */
const MODIFY: Record<string, Modify> = {
  'Harmonic Oscillator': { resists: { types: ['Force', 'Sonic'], value: (half) => 3 + half, when: gear } },
  'Metallic Reactance': { resists: { types: ['Acid', 'Electricity'], value: (half) => 3 + half, when: gear } },
  'Otherworldly Protection': { resists: { types: ['Void', 'Spirit'], value: (half) => 3 + half, when: gear } },
  'Phlogistonic Regulator': { resists: { types: ['Cold', 'Fire'], value: (half) => half, when: gear } },
  'Dense Plating': { resists: { types: ['Slashing'], value: (half) => half, when: gear } },
  'Layered Mesh': { resists: { types: ['Piercing'], value: (half) => half, when: gear } },
  'Tensile Absorption': { resists: { types: ['Bludgeoning'], value: (half) => half, when: gear } },
  'Speed Boosters': { speed: 5 },
};
const STEPS = ['Initial', 'Breakthrough', 'Revolutionary'] as const;
/** The modifications of an innovation, up to a step: later steps can also take an earlier one. */
function modifications(kind: string, upTo: number): PickOption[] {
  const { text, url } = optionTexts('innovation')[kind];
  return STEPS.slice(0, upTo + 1).reverse().flatMap((step) => {
    const part = text.split(`${step} Modifications\n`)[1]?.split(/\n(?:Breakthrough|Revolutionary) Modifications\n/)[0] ?? '';
    return [...part.matchAll(/^- \*\*([^*(]+?)(?: \(([^*]+)\))?\*\* ([^\n]+(?:\n(?!- )[^\n]+)*)/gm)].map((m): PickOption =>
      ({ id: `${step}-${m[1]}`.toLowerCase().replace(/[^a-z]+/g, '-'), name: m[1], note: [step.toLowerCase(), m[2]?.toLowerCase()].filter(Boolean).join(', '), text: m[3], url, ...(kind === 'armor' ? MODIFY[m[1]] : {}) }));
  });
}
const BOOST: Record<string, string> = { armor: 'your melee unarmed Strikes and one melee weapon', construct: "your construct's Strikes", weapon: 'Strikes with it', 'light-mortar': 'its attacks' };
export const BOOST_TYPES = ['Acid', 'Bludgeoning', 'Cold', 'Electricity', 'Fire', 'Piercing', 'Slashing'];
/** The weapon an inventor's weapon innovation starts from. */
export const INNOVATION_WEAPON: PickDef = { key: 'base', label: 'Weapon it is built on', pick: { kind: 'weapon', categories: ['Simple', 'Martial'], build: true, advancedDesign: true } };
const innovation = (kind: string): PickDef[] => [
  ...(kind === 'armor' ? [list('suit', 'Armor statistics', [
    { id: 'power', name: 'Power suit', note: 'AC +5, Dexterity cap +1, needs Strength +3' }, { id: 'subterfuge', name: 'Subterfuge suit', note: 'AC +2, Dexterity cap +4' }])] : []),
  ...(kind === 'weapon' ? [INNOVATION_WEAPON] : []),
  list('mod-1', 'Initial modification', modifications(kind, 0), { distinct: 'modification' }),
  list('mod-2', 'Breakthrough modification', modifications(kind, 1), { level: 7, distinct: 'modification' }),
  ...(kind === 'light-mortar' ? [] : [list('boost', `Offensive Boost: 1d6 extra damage on ${BOOST[kind]}`, BOOST_TYPES.map((t) => ({ id: t.toLowerCase(), name: t })), { level: 9 })]),
  ...(kind === 'armor' ? [{ key: 'boost-weapon', label: "Today's weapon for Offensive Boost", level: 9, optional: true, pick: { kind: 'weapon', melee: true, build: true } } as PickDef] : []),
  list('mod-3', 'Revolutionary modification', modifications(kind, 2), { level: 15, distinct: 'modification' }),
];
export const INNOVATION_PICKS: Record<string, PickDef[]> = Object.fromEntries(['armor', 'construct', 'weapon', 'light-mortar'].map((k) => [`innovation-${k}`, innovation(k)]));

// ---------- All of them ----------

/** The choices of a class that depend on earlier ones, or that these books add. Later ones carry their level. */
export function classChoices(classId: string, s: ClassState): PickDef[] {
  switch (classId) {
    case 'animist': return [
      list('apparition-1', 'Primary apparition (can change daily)', apparitions, { distinct: 'apparition' }),
      list('apparition-2', 'Second apparition', apparitions, { distinct: 'apparition' }),
      list('apparition-3', 'Third apparition', apparitions, { level: 7, distinct: 'apparition' }),
      list('apparition-4', 'Fourth apparition', apparitions, { level: 15, distinct: 'apparition' })];
    case 'exemplar': {
      const spark = DOMINION[s.value('dominion') ?? ''] ?? [];
      return [
        ...[1, 2, 3].map((n) => list(`ikon-${n}`, `${['First', 'Second', 'Third'][n - 1]} ikon`, ikons, { distinct: 'ikon' })),
        list('root', 'Root epithet', Object.entries(ROOT).map(([id, skill]) => epithet(id, { note: `trained in ${skill}`, trains: skill })), { level: 3 }),
        { key: 'root-skill', label: 'Another skill (only if you were already trained in it)', level: 3, optional: true, pick: { kind: 'skill', trains: true } },
        list('dominion', 'Dominion epithet', Object.entries(DOMINION).map(([id, types]) => epithet(id, types.length ? { note: `Energized Spark: ${types.join(', ').toLowerCase()}`, feats: ['Energized Spark'] } : {})), { level: 7 }),
        ...(spark.length ? [list('spark', 'Energized Spark', energizedSpark(spark), { level: 7 })] : []),
        list('sovereignty', 'Sovereignty epithet', SOVEREIGNTY.map((id) => epithet(id)), { level: 15 })];
    }
    case 'commander': return [
      ...[1, 2, 3, 4, 5].map((n) => list(`tactic-${n}`, `Tactic ${n} (your folio)`, tactics(1), { distinct: 'tactic' })),
      ...[7, 15, 19].flatMap((L) => [1, 2].map((n) => list(`tactic-${L}-${n}`, `New tactic ${n}`, tactics(L), { level: L, distinct: 'tactic' })))];
    case 'kineticist': return kineticist(s);
    case 'thaumaturge': return thaumaturge(s);
    default: return [];
  }
}
// Single choices of these classes for feats: their dedications, and extra ones (Additional Ikon).
export const APPARITION_PICK: PickDef = list('apparition', 'Apparition', apparitions);
export const TACTIC_PICKS: PickDef[] = [1, 2].map((n) => list(`tactic-${n}`, `Tactic ${n}`, tactics(1), { distinct: 'tactic' }));
export const ELEMENT_PICK: PickDef = list('element', 'Kinetic element', elements);
/** An apprentice thaumaturge doesn't get an implement's benefits, so no Shield Block from a shield. */
export const IMPLEMENT_PICK: PickDef = list('implement', 'Implement', IMPLEMENTS.map((o) => ({ ...o, feats: undefined })));
export const IKON_PICK: PickDef = list('ikon', 'Ikon', ikons);
