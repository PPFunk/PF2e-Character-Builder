// "Only sometimes" bonuses: what a character's feats, heritage, class features and subclass do to a save, skill,
// Perception, initiative or AC against some things or in some situations ("+1 to saves against emotion effects").
// They are read from the rules text itself, one sentence at a time, and shown in the pop-up of each number they
// touch, in the book's own words, with a button that rolls with the bonus. A new book's feats need no work here.
// What always counts, or lasts a while, is in the numbers instead (abilityeffects.ts) and is left out here.
import { skillsFor } from '../rules/types';
import { ALWAYS, LASTING } from './abilityeffects';
import type { ModType } from './effects';

/** A bonus that counts for some rolls only. */
export interface RollNote {
  /** The ability it comes from, and what it says. */ from: string; text: string;
  /** The numbers it touches: fortitude, reflex, will, ac, perception, initiative, or a skill's name. */ on: string[];
  /** The bonus, when it is a plain number. */ bonus?: { type: ModType; value: number };
}
/** What the notes need to know to work out a number that grows. */
export interface NoteInfo { level: number; ranks: Record<string, number>; sf: boolean }

const MAGIC = ['Arcana', 'Nature', 'Occultism', 'Religion'];
/** Which skills an action uses, for text that names the action and not the skill. */
const ACTIONS: [RegExp, string[]][] = [
  [/\bEscape\b/, ['Acrobatics', 'Athletics']],
  [/\b(Climb|Swim|Grapple|Shove|Trip|Disarm|Reposition|Force Open|High Jump|Long Jump|Swallow)\b/, ['Athletics']],
  [/\b(Balance|Tumble Through|Maneuver in Flight|Squeeze)\b|bravado/, ['Acrobatics']],
  [/\bCraft\b|\bRepair\b|reverse engineer/, ['Crafting']],
  [/\b(Lie|Feint|Impersonate|Create a Diversion)\b/, ['Deception']],
  [/\b(Make an Impression|Request|Gather Information)\b/, ['Diplomacy']],
  [/\b(Coerce|Demoralize)\b/, ['Intimidation']],
  [/\b(Treat Wounds|Treat Disease|Treat Poison|Treat a Disease|First Aid|Battle Medicine)\b/, ['Medicine']],
  [/\b(Hide|Sneak|Conceal (an|the) Object|Avoid Notice)\b/, ['Stealth']],
  [/\b(Track|Cover Tracks|Sense Direction)\b/, ['Survival']],
  [/\bSubsist\b/, ['Society', 'Survival']],
  [/\b(Steal|Pick a Lock|Disable a Device)\b/, ['Thievery']],
  [/\b(Recall Knowledge|Decipher Writing)\b/, [...MAGIC, 'Society']],
  [/\b(Identify Magic|Learn a Spell)\b|ritual/, MAGIC],
  [/\bhaunts?\b/, ['Occultism', 'Religion']],
  [/\bPerform\b/, ['Performance']],
  [/\b(Hack)\b/, ['Computers']],
  [/\b(Navigate|Plot Course)\b/, ['Piloting']],
];

/** Sentences about somebody else: a foe, an ally, a companion, or whoever holds the item. */
const OTHERS = [
  /^(\*\*[^*]+\*\*\s*)?((The|That|This|Any|All|Each|Every|Your|An?|One|If (the|a|an|any)|When (a|the)|Whenever a) (other |united |signature |siege )?(willing )?(target|creatures?|foes?|enem(y|ies)|ally|allies|wielder|companion|mount|familiar|construct|patient|opponent|knights?|observers?|vehicle|item|weapon|eidolon|minion|student|summoned|mark)|(Enemies|Allies|Creatures|They|It|Those|All other) )/i,
  /\b(targets?|creatures?|foes?|enem(y|ies)|it|they|observers \([^)]*\)|observers|mark)( also| each| instead)? takes? (a|an|the same) [–−-]/i,
  /\b(all|your|an|the|each|any|adjacent)( of your| adjacent)? all(y|ies)\b[^.]*\b(they |then |to you )?(gains?|receives?)\b|\bgrant(ing|s)? (it|them|their|a \+\d circumstance bonus to their)\b|\byou grant (them|each)|\bto their\b/i,
  /creature take a|allies (rolling|attempting)|\bsave DC of\b/i,
];
const OURS = /\byou and\b|\byou or\b|^You (gain|take) an? /i;
const MINE = /\byou(['’]re| (also |then |instead |still |each |and [^.]*?)?(gain|get|take|receive|have|continually|apply|count)|r (?!all|foe|enem))|\bgaining an? \+|^You\b[^.]*\band (gain|get) an? [+]|\bwith an? [+]\d|(gives?|giving|grants?|granting) you\b|bonus to your|adds? |^(Gain|Reroll)\b/i;
const BONUS = /([+–−-]\d+)(-foot)? (circumstance|status|item)s? (bonus|penalty|modifier)|([–−-]\d) (penalty)|([+]\d) bonus/;
const DEGREE = /\b(roll|get|got|have|would get|fail|failure)\b[^.]*\b(success|failure|failures|critically fail)\b[^.]*\binstead\b|succeed[^.]*critical(ly)? succe[^.]*instead|roll twice|use the higher/i;
const SAVE = /\bsav(e|es|ing)\b/i;
/** Read wrongly on their own, or counted elsewhere (armor in runes.ts and character.ts, rolls to hit in attacks.ts, toggles in effects.ts). */
const SKIP = new Set(['Scaly Hide', 'Animal Skin', 'Mountain Stance', 'Reinforced Chassis', 'Hardshell Surki', 'Coral Athamaru', 'Plated Vesk', 'Solar Shield', 'Barbarian Dedication', 'Desperate Wrath',
  'Whispers of Weakness', 'You Failed to Account for… This!', 'Internal Compartment', 'Crashing Slam', 'Guide the Timeline', 'Combat Premonition', 'What Could Have Been', 'Topple Giants', 'Portentous Spell', 'Ever Dreaming',
  'Night Terror', 'Named Artillery', 'Impervious Vehicle', 'Absorb Toxin', 'Hopeful Athamaru', 'Mighty Bulwark', "Phenom's Verve", 'Forgotten Presence', 'Effortless Influencer', 'Shared Clarity']);

const sentences = (text: string) => text.replace(/\r/g, '').split(/\n+/).flatMap((l) => l.split(/(?<=[.!?])\s+(?=[A-Z*“"'(])/)).map((s) => s.trim()).filter(Boolean);
const plain = (s: string) => s.replace(/\*\*/g, '').trim();

/** The numbers a sentence is about. */
export function targets(sentence: string, sf: boolean): string[] {
  const s = sentence.replace(/(creature|target|enemy)['’]s (Fortitude|Reflex|Will) DC/g, '');
  const out = new Set<string>();
  // Only what comes with the bonus: "if you are a master in Medicine" is not a bonus to Medicine.
  const from = s.search(BONUS), after = from >= 0 ? s.slice(from) : s;
  return found(after, sf, out).length || from < 0 ? [...out] : found(s, sf, out);
}
function found(said: string, sf: boolean, out: Set<string>): string[] {
  if (/\b(rolls? initiative|initiative (checks?|rolls?)|(for|to|your) initiative)/i.test(said)) out.add('initiative');
  if (/(?<!enemy['’]s )(?<!target['’]s )\bAC\b|Armor Class/.test(said)) out.add('ac');
  // "+2 to saves against a creature's Fortitude..." doesn't happen; "Fortitude or Reflex DC" does.
  const named = ['Fortitude', 'Reflex', 'Will'].filter((x) => new RegExp(`\\b${x}\\b(?=[^.]{0,40}\\b(sav|DC))`).test(said));
  if (named.length) for (const x of named) out.add(x.toLowerCase());
  else if (SAVE.test(said)) for (const x of ['fortitude', 'reflex', 'will']) out.add(x);
  const first = /initiative/i.test(said) ? said.replace(/Perception( checks?)? for initiative( rolls?)?|roll Perception for initiative/gi, '') : said;
  if (/\bPerception\b|\bSense Motive\b|\bSeek\b/.test(first)) out.add('perception');
  const skills = skillsFor(sf).filter((x) => new RegExp(`(?<!\\b(in|for|have|roll) )\\b${x}\\b(?! for initiative)`).test(said) && !/\bin (Arcana|Nature)/.test(x));
  for (const x of skills) out.add(x);
  if (/\bLore\b/.test(said) && !skills.length && !out.size) out.add('Lore');
  if (!out.size && /\bperformance\b/.test(said)) out.add('Performance');
  if (out.size) return [...out];
  for (const [re, list] of ACTIONS) if (re.test(said)) for (const x of list) if (skillsFor(sf).includes(x as never)) out.add(x);
  if (/Recall Knowledge/.test(said)) out.add('Lore');
  if (!out.size && /\bto Aid\b|\bskill checks?\b/.test(said)) for (const x of [...skillsFor(sf), 'Lore']) out.add(x);
  return [...out];
}

const RANKS = ['untrained', 'trained', 'expert', 'master', 'legendary'];
/** "At 10th level this increases to +2", "if you're a master in Crafting, this bonus increases to +2": the bonus as it is now. */
function grown(text: string, value: number, info: NoteInfo): number {
  let out = value;
  for (const m of text.matchAll(/\bat (\d+)(?:st|nd|rd|th) level[^.]*?\+(\d)/gi)) if (info.level >= Number(m[1])) out = Math.max(out, Number(m[2]));
  for (const m of text.matchAll(/\+(\d) at (\d+)(?:st|nd|rd|th)/g)) if (info.level >= Number(m[2])) out = Math.max(out, Number(m[1]));
  for (const m of text.matchAll(/(expert|master|legendary)(?: proficiency)? in ([A-Z][a-z]+)[^.]*?(?:increases? to|bonus is) \+(\d)/g)) if ((info.ranks[m[2]] ?? 0) >= RANKS.indexOf(m[1])) out = Math.max(out, Number(m[3]));
  return out;
}

/** A sentence cut at each new bonus: "+2 to Athletics checks to Climb and a +1 to saves against diseases" is two. "+1, or +2 if..." is one. */
function parts(s: string): { value: number; type: ModType; words: string }[] {
  const at = [...s.matchAll(new RegExp(BONUS, 'g'))].filter((m, i) => !m[2] && (i === 0 || !/(\bor an?|\(|\bor|to|from|instead of(?: an?)?) $/.test(s.slice(0, m.index))));
  return at.map((m, i) => ({ value: Number((m[1] ?? m[5] ?? m[7]).replace(/[–−]/, '-')), type: (m[3] ?? 'untyped') as ModType, words: s.slice(m.index, at[i + 1]?.index) }));
}
/** "+2 to your Reflex DC against Trip" helps when others roll: there is nothing to roll here. */
const onlyDc = (words: string) => /\b(DCs?|defenses)\b/.test(words) && !SAVE.test(words) && !/\b(checks?|rolls?)\b(?=[^.]*\bDC)/.test(words);

const MORE = /^(This|The|Your|These) (item |circumstance |status )?(bonus|penalty|bonuses)\b|^(If|At) [^.]*\b(this|the) (circumstance |status |item )?bonus\b|^You also gain this bonus|^If you have a different ability that would improve/i;

/** The notes in one ability's text. */
export function readNotes(from: string, text: string, info: NoteInfo): RollNote[] {
  if (SKIP.has(from)) return [];
  const out: RollNote[] = [];
  let open: RollNote[] = [];
  const all = sentences(text).map((x) => x.replace(/^\*\*(Special|Effect)\*\*\s*/, ''));
  for (const [at, s] of all.entries()) {
    // "If you do, you gain...": the sentence before says what.
    const full = plain(at && /^(If you do|If so|When you do|In (this|that) case|In addition to this)\b/.test(s) ? `${all[at - 1]} ${s}` : s);
    // "This bonus increases to +2...", "This bonus also applies to...": more about the last one.
    if (open.length && MORE.test(s)) {
      for (const n of open) {
        n.text += ` ${plain(s)}`;
        if (/applies|also gain/.test(s)) n.on = [...new Set([...n.on, ...targets(s, info.sf)])];
        if (n.bonus && n.bonus.value > 0) n.bonus.value = grown(n.text, n.bonus.value, info);
      }
      continue;
    }
    if (/without taking the/.test(s) || OTHERS[0].test(s) || (!OURS.test(s) && OTHERS.slice(1).some((re) => re.test(s)))) { open = []; continue; }
    const each = parts(s), degree = DEGREE.test(s) && /\byou\b/i.test(s);
    if (each.length && MINE.test(s)) {
      const made: RollNote[] = [];
      for (const [i, x] of each.entries()) {
        const on = each.length === 1 ? targets(s, info.sf) : targets(x.words, info.sf);
        if (!on.length || (i > 0 && made.some((n) => on.every((y) => n.on.includes(y)) && n.bonus?.value === x.value))) continue;
        made.push({ from, text: full, on, ...(!onlyDc(x.words) && { bonus: { type: x.type, value: x.value > 0 ? (each.length === 1 ? grown(s, x.value, info) : x.value) : x.value } }) });
      }
      out.push(...made); open = made;
    } else if (degree) {
      const on = targets(s, info.sf), same = open.find((n) => n.bonus && on.length && on.every((x) => n.on.includes(x)));
      if (same) { if (!same.text.includes(plain(s))) same.text += ` ${plain(s)}`; } else if (on.length) { const n = { from, text: full, on }; out.push(n); open = [n]; }
    } else open = [];
  }
  return out;
}

/** Always on for one roll, but with more to say about others. */
const PARTLY = ['Quickened Processor', "Medium's Awareness"];
/** Abilities whose changes are in the numbers already, or in a toggle. */
export const counted = (name: string): boolean => (name in ALWAYS && !PARTLY.includes(name)) || name in LASTING;



const EVERY = /^When(?:ever)? you (?:roll a )?(success|critical failure|succeed|critically fail)(?: on| at)? an? (Fortitude|Reflex|Will) save,? you get a (?:critical success|failure) instead\.$/;
/** "When you roll a success on a Will save, you get a critical success instead": it counts for every such save. */
export function always(note: RollNote): { save: string; better: 'success' | 'failure' } | null {
  const m = note.text.match(EVERY);
  return m && { save: m[2].toLowerCase(), better: /^succ/.test(m[1]) ? 'success' : 'failure' };
}

// ---------- Everything one character has ----------

/** What a character has that may hold notes. */
export interface NoteSources extends NoteInfo {
  /** Feats, class features, the heritage and inventor modifications, with their text. */ texts: { name: string; text: string }[];
  /** Subclass option ids, with a thaumaturge's later implements. */ options: string[];
  /** Saves a monk's paths to perfection picked. */ paths: { path1?: string; path2?: string; path3?: string };
  attrs: Record<string, number>;
  /** What untrained skills get for proficiency already; null when levels don't count (an optional rule). */ improvised: number | null;
  /** An oracle's cursebound value. */ curse: number;
}
const ALL = ['fortitude', 'reflex', 'will'];
const note = (from: string, text: string, on: string[], value?: number, type: ModType = 'circumstance'): RollNote => ({ from, text, on, ...(value && { bonus: { type, value } }) });

/** Subclass options whose text mixes levels and choices, so what counts now is written out here. */
const OPTIONS: Record<string, (s: NoteSources) => RollNote[]> = {
  'instinct-superstition': () => [note('Superstition instinct', 'While raging, you gain a +2 status bonus to all saves against magic.', ALL, 2, 'status')],
  'practice-seer': ({ level: L }) => { const n = L >= 17 ? 3 : L >= 9 ? 2 : 1; return [note('Seer', `+${n} status bonus to saving throws and AC against the effects of haunts and the abilities of spirits and incorporeal undead.`, [...ALL, 'ac'], n, 'status')]; },
  'fighting-style-armor-storm': () => [note('Armor Storm', 'You gain a +1 status bonus on Athletics checks to Disarm, Grapple, Reposition, Shove, and Trip suppressed foes.', ['Athletics'], 1, 'status')],
  'way-pistolero': () => [note('Way of the Pistolero: Ten Paces', 'You gain a +2 circumstance bonus to your initiative roll, and you can Interact to draw a one-handed firearm or one-handed crossbow.', ['initiative'], 2)],
  'hunters-edge-outwit': ({ level: L, ranks, sf }) => skillsFor(sf).filter((x) => [...MAGIC, 'Society', 'Crafting', 'Medicine'].includes(x)).map((x) => { const n = L >= 17 && (ranks[x] ?? 0) >= 3 ? 4 : 2; return note('Outwit', `+${n} circumstance bonus to Recall Knowledge about your hunted prey.`, [x], n); }),
  'implement-amulet': () => [note('Amulet implement', "You gain a +2 status bonus to AC and saves against the target of your Exploit Vulnerability, when you use the amulet's reaction or its adept benefit says so.", [...ALL, 'ac'], 2, 'status')],
  'implement-regalia': () => [note('Regalia implement', 'While you hold your regalia: +1 circumstance bonus to Deception, Diplomacy and Intimidation checks (+2 with the adept benefit, for skills you are a master in).', ['Deception', 'Diplomacy', 'Intimidation'], 1),
    note('Regalia implement', 'While you hold your regalia: +1 status bonus to saving throws against fear for you and allies in the aura (against all mental effects with the adept benefit).', ALL, 1, 'status')],
  'implement-tome': () => [note('Tome implement', 'While you hold your tome, you gain a +1 circumstance bonus to all skill checks to Recall Knowledge.', [...MAGIC, 'Society', 'Lore'], 1)],
  'implement-lantern': () => [note('Lantern implement', "In the lantern's aura: +1 status bonus to visual Perception checks to notice anything in the aura.", ['perception'], 1, 'status')],
  'mystery-battle': ({ curse: n }) => (n < 2 ? [] : [note('Curse of the Mortal Warrior', `Cursebound ${n}: status penalty to saving throws against spells.`, ALL, n >= 4 ? -2 : -1, 'status')]),
  'mystery-cosmos': ({ curse: n }) => (n ? [note("Curse of the Sky's Call", `Cursebound ${n}: status penalty to saves against all forms of forced movement.`, ALL, -n, 'status')] : []),
  'mystery-time': ({ curse: n }) => (n ? [note('Your curse', `Cursebound ${n}: status penalty to AC against attacks from reactions and free actions, and to saving throws against effects that would make you fatigued or slowed.`, [...ALL, 'ac'], -n, 'status')] : []),
};
/** Class features that let another number stand in. */
const FEATURES: Record<string, (s: NoteSources) => RollNote[]> = {
  'Fearsome Bulwark': ({ attrs: a }) => [
    note('Fearsome Bulwark', 'You can use your Constitution instead of your Charisma to Coerce or Demoralize.', ['Intimidation'], Math.max(0, a.con - a.cha), 'untyped'),
    note('Fearsome Bulwark', 'You can use your Constitution instead of your Strength to Reposition or Shove.', ['Athletics'], Math.max(0, a.con - a.str), 'untyped')],
  'Keen Recollection': ({ level, ranks, sf, improvised }) => skillsFor(sf).filter((x) => [...MAGIC, 'Society', 'Crafting', 'Medicine'].includes(x) && !ranks[x]).map((x) => note('Keen Recollection', 'Your proficiency bonus to untrained skill checks to Recall Knowledge is equal to your level.', [x], improvised === null ? 0 : level - improvised, 'untyped')),
};

/** Every note of a character, and the saves whose results are always a step better. */
export function gather(s: NoteSources): { notes: RollNote[]; better: Record<string, { success?: boolean; failure?: boolean }> } {
  const better: Record<string, { success?: boolean; failure?: boolean }> = {}, notes: RollNote[] = [];
  const up = (save: string | undefined, how: 'success' | 'failure') => { if (save) better[save] = { ...better[save], [how]: true }; };
  const seen = new Set<string>();
  for (const { name, text } of s.texts) {
    if (seen.has(name)) continue;
    seen.add(name);
    if (/^(Second |Third )?Path to Perfection$/.test(name)) continue;
    if (FEATURES[name]) { notes.push(...FEATURES[name](s).filter((n) => n.bonus)); continue; }
    for (const n of counted(name) ? [] : readNotes(name, text, s)) {
      const a = always(n);
      if (a) up(a.save, a.better); else notes.push(n);
    }
  }
  if (s.level >= 7) up(s.paths.path1, 'success');
  if (s.level >= 11) up(s.paths.path2, 'success');
  if (s.level >= 15) up(s.paths.path3, 'failure');
  if (s.options.includes('doctrine-warpriest') && s.level >= 15) up('fortitude', 'success');
  for (const id of s.options) notes.push(...(OPTIONS[id]?.(s) ?? []));
  return { notes, better };
}
