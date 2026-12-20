// Subclasses: the choice each class makes at level 1 (a bard's muse, a witch's patron, and so on).
// Rules text comes from Archives of Nethys (pf2e-text.ts); the effects the app applies are below.
import type { Attribute, Skill } from './types';
import { subclasses as TEXT1 } from './pf2e-text';
import { subclasses as TEXT2 } from './pf2e-pc2-text';
import { classFeatures } from './all';

const TEXT = { ...TEXT1, ...TEXT2 };

export interface SubclassOption {
  id: string;
  name: string;
  /** Glyph name in icons.tsx. */
  icon: string;
  /** One-line summary of what it gives, written for this app. */
  summary: string;
  text: string;
  url: string;
  /** Skills this option trains. */
  skills?: Skill[];
  /** The player picks one more trained skill from this list. */
  skillChoice?: Skill[];
  /** Extra key attribute this option allows (rogue rackets). */
  keyAttribute?: Attribute;
  /** Feats granted for free. */
  feats?: string[];
  /** Spell tradition (witch patrons). */
  tradition?: string;
  /** Extra feat slot at level 1: a class feat, optionally limited to feats with a trait. */
  extraClassFeat?: { trait?: string; label: string };
  /** Spells added for free: sorcerer gifts by rank (0 = cantrip), oracle granted spells. */
  gifts?: Record<number, string>;
  /** Focus spell this option starts with (sorcerer bloodline, oracle revelation). */
  focusSpell?: string;
}

export interface SubclassGroup {
  /** Key used in Choices.subclass, also the AoN category. */
  id: keyof typeof TEXT;
  label: string; // "Muse"
  prompt: string;
  options: SubclassOption[];
}

type Extra = Omit<SubclassOption, 'id' | 'name' | 'text' | 'url'> & { /** Text from another entry, with this name (draconic exemplars). */ from?: string; name?: string };

function group(id: keyof typeof TEXT, label: string, prompt: string, extras: Record<string, Extra>): SubclassGroup {
  const src = TEXT[id] as Record<string, { name: string; text: string; url: string }>;
  const options = Object.entries(extras).map(([slug, { from, name, ...e }]) => {
    const t = src[from ?? slug];
    if (!t) throw new Error(`No Archives of Nethys text for ${id}/${slug}`);
    return { id: `${id}-${slug}`, name: name ?? t.name, text: t.text, url: t.url, ...e };
  });
  return { id, label, prompt, options };
}

export const SUBCLASSES: Record<string, SubclassGroup[]> = {
  bard: [group('muse', 'Muse', 'Pick the muse that inspires your art.', {
    enigma: { icon: 'seer', summary: 'Knowledge and secrets. You gain the Bardic Lore feat.', feats: ['Bardic Lore'] },
    maestro: { icon: 'lute', summary: 'Pure musical mastery. You gain the Lingering Composition feat.', feats: ['Lingering Composition'] },
    polymath: { icon: 'compass', summary: 'A bit of everything. You gain the Versatile Performance feat.', feats: ['Versatile Performance'] },
    warrior: { icon: 'crossedSwords', summary: 'Songs of battle. You gain the Martial Performance feat.', feats: ['Martial Performance'] },
  })],
  cleric: [group('doctrine', 'Doctrine', 'Pick how you serve your deity.', {
    'cloistered-cleric': { icon: 'book', summary: 'Focused on divine magic. You gain the Domain Initiate feat.', feats: ['Domain Initiate'] },
    warpriest: { icon: 'shield', summary: 'Armored and ready to fight. Expert in Fortitude, trained in light and medium armor, and you gain Shield Block.', feats: ['Shield Block'] },
  })],
  druid: [group('druidic-order', 'Druidic order', 'Pick the order you joined.', {
    animal: { icon: 'paw', summary: 'Trained in Athletics. You gain the Animal Companion feat.', skills: ['Athletics'], feats: ['Animal Companion'] },
    leaf: { icon: 'woodland', summary: 'Trained in Diplomacy. You gain the Leshy Familiar feat.', skills: ['Diplomacy'], feats: ['Leshy Familiar'] },
    storm: { icon: 'lightning', summary: 'Trained in Acrobatics. You gain the Storm Born feat.', skills: ['Acrobatics'], feats: ['Storm Born'] },
    untamed: { icon: 'claws', summary: 'Trained in Intimidation. You gain the Untamed Form feat.', skills: ['Intimidation'], feats: ['Untamed Form'] },
  })],
  ranger: [group('hunters-edge', "Hunter's edge", 'Pick how you take down the prey you hunt.', {
    flurry: { icon: 'crossedSwords', summary: 'Smaller penalty when you attack your prey several times in a turn.' },
    outwit: { icon: 'mask', summary: '+2 to Deception, Intimidation, Stealth and Recall Knowledge against your prey, and +1 AC against it.' },
    precision: { icon: 'target', summary: 'The first hit on your prey each round deals 1d8 extra precision damage.' },
  })],
  rogue: [group('racket', 'Racket', 'Pick the kind of rogue you are.', {
    mastermind: { icon: 'magnifier', summary: 'Trained in Society and one of Arcana, Nature, Occultism or Religion. Intelligence can be your key attribute.',
      skills: ['Society'], skillChoice: ['Arcana', 'Nature', 'Occultism', 'Religion'], keyAttribute: 'int' },
    ruffian: { icon: 'fist', summary: 'Trained in Intimidation and medium armor. Strength can be your key attribute.', skills: ['Intimidation'], keyAttribute: 'str' },
    scoundrel: { icon: 'masks', summary: 'Trained in Deception and Diplomacy. Charisma can be your key attribute.', skills: ['Deception', 'Diplomacy'], keyAttribute: 'cha' },
    thief: { icon: 'key', summary: 'Trained in Thievery. Add Dexterity to damage with finesse melee attacks.', skills: ['Thievery'] },
  })],
  witch: [group('patron', 'Patron', 'Pick the mysterious being that grants your magic.', {
    'faith-s-flamekeeper': { icon: 'candle', summary: 'Divine spells. Trained in Religion.', tradition: 'Divine', skills: ['Religion'] },
    'the-inscribed-one': { icon: 'scroll', summary: 'Arcane spells. Trained in Arcana.', tradition: 'Arcane', skills: ['Arcana'] },
    'the-resentment': { icon: 'skull', summary: 'Occult spells. Trained in Occultism.', tradition: 'Occult', skills: ['Occultism'] },
    'silence-in-snow': { icon: 'snowflake', summary: 'Primal spells. Trained in Nature.', tradition: 'Primal', skills: ['Nature'] },
    'spinner-of-threads': { icon: 'hourglass', summary: 'Occult spells. Trained in Occultism.', tradition: 'Occult', skills: ['Occultism'] },
    'starless-shadow': { icon: 'moon', summary: 'Occult spells. Trained in Occultism.', tradition: 'Occult', skills: ['Occultism'] },
    'wilding-steward': { icon: 'oak', summary: 'Primal spells. Trained in Nature.', tradition: 'Primal', skills: ['Nature'] },
  })],
  wizard: [
    group('arcane-school', 'Arcane school', 'Pick the school where you studied magic.', {
      'ars-grammatica': { icon: 'book', summary: 'The magic of words and runes. Adds its curriculum spells to your spellbook.' },
      'battle-magic': { icon: 'flame', summary: 'Spells for the battlefield. Adds its curriculum spells to your spellbook.' },
      boundary: { icon: 'portal', summary: 'Spirits, travel and the edges between worlds. Adds its curriculum spells to your spellbook.' },
      'civic-wizardry': { icon: 'hammer', summary: 'Magic for building and everyday life. Adds its curriculum spells to your spellbook.' },
      mentalism: { icon: 'seer', summary: 'Magic of the mind. Adds its curriculum spells to your spellbook.' },
      'protean-form': { icon: 'drop', summary: 'Magic that changes bodies and matter. Adds its curriculum spells to your spellbook.' },
      'unified-magical-theory': { icon: 'sparkle', summary: 'No set curriculum. You gain an extra 1st-level wizard feat.',
        extraClassFeat: { label: 'Class feat (Unified Magical Theory)' } },
    }),
    group('arcane-thesis', 'Arcane thesis', 'Pick the special theory you wrote about magic.', {
      'experimental-spellshaping': { icon: 'gear', summary: 'You gain a 1st-level spellshape wizard feat.',
        extraClassFeat: { trait: 'Spellshape', label: 'Spellshape feat (Experimental Spellshaping)' } },
      'improved-familiar-attunement': { icon: 'paw', summary: 'You gain the Familiar feat, and your familiar grows stronger as you level.', feats: ['Familiar'] },
      'spell-blending': { icon: 'cauldron', summary: 'Trade two spell slots for one higher-rank slot when you prepare.' },
      'spell-substitution': { icon: 'scroll', summary: 'Swap a prepared spell for another in 10 minutes.' },
      'staff-nexus': { icon: 'staff', summary: 'Start with a makeshift staff holding a cantrip and a 1st-rank spell.' },
    }),
  ],
};

// ---------- Player Core 2 ----------

/** Sorcerer bloodline: spell list, two skills, its cantrip and spell gifts, and its first bloodline spell, read from the text. */
function bloodline(slug: string, icon: string, extra: Partial<Extra> = {}): Extra {
  const t = (TEXT2.bloodline as Record<string, { text: string }>)[extra.from ?? slug].text;
  const field = (label: string) => t.split(`**${label}**`)[1]?.split('**')[0].replace(/\n/g, ' ').trim() ?? '';
  const gifts: Record<number, string> = {};
  for (const m of t.matchAll(/\*\*(Cantrip|\d)(?:st|nd|rd|th)?\*\* ([^\n]+)/g)) {
    if (!/^see /.test(m[2])) gifts[m[1] === 'Cantrip' ? 0 : Number(m[1])] = m[2].replace(/\s*\(.*$/, '').trim();
  }
  const tradition = extra.tradition ?? field('Tradition');
  const skills = (extra.skills ?? field('Bloodline Skills').split(',').map((x) => x.trim())) as Skill[];
  const { gifts: more, ...rest } = extra;
  return { icon, tradition, skills, focusSpell: t.match(/\*\*Initial\*\* ([^\n]+)/)?.[1].trim(),
    summary: `${tradition} spells. Trained in ${skills.join(' and ')}.`, ...rest, gifts: { ...gifts, ...more } };
}
const draconic = (trad: string, skill: Skill, two: string, five: string, eight: string): Extra =>
  bloodline('draconic', 'claws', { from: 'draconic', name: `Draconic (${trad})`, tradition: trad, skills: ['Intimidation', skill], gifts: { 2: two, 5: five, 8: eight } });

/** Oracle mystery: skill, granted spells and first revelation spell, read from the text. */
function mystery(slug: string, icon: string): Extra {
  const t = (TEXT2.mystery as Record<string, { text: string }>)[slug].text;
  const skill = t.match(/\*\*Mystery Skill\*\*\n([^\n]+)/)?.[1].trim() as Skill;
  const gifts: Record<number, string> = {};
  const granted = t.split('**Granted Spells**')[1]?.split('**Initial')[0] ?? '';
  for (const m of granted.matchAll(/\*\*(Cantrip|\d)(?:st|nd|rd|th)?\*\* ([^\n]+)/g)) gifts[m[1] === 'Cantrip' ? 0 : Number(m[1])] = m[2].trim();
  return { icon, skills: [skill], gifts, focusSpell: t.match(/\*\*Initial Revelation Spell\*\* ([^\n]+)/)?.[1].trim(),
    summary: `Trained in ${skill}. Adds ${Object.values(gifts).join(', ')} to your spells.` };
}

Object.assign(SUBCLASSES, {
  alchemist: [group('research-field', 'Research field', 'Pick the kind of alchemy you study.', {
    bomber: { icon: 'flame', summary: 'Explosives. Your bombs can splash only the target, and your vials can deal cold, electricity or fire.' },
    chirurgeon: { icon: 'medic', summary: 'Healing alchemy. Use Crafting in place of Medicine, and your vials can heal.' },
    mutagenist: { icon: 'drop', summary: 'Mutagens that change your body. Your vials can heal you and resist the side effects.' },
    toxicologist: { icon: 'scent', summary: 'Poisons. Apply them faster, and your vials can deal poison damage.' },
  })],
  barbarian: [group('instinct', 'Instinct', 'Pick what fuels your rage.', {
    animal: { icon: 'paw', summary: 'An animal spirit. Your rage gives you natural jaws or claws.' },
    dragon: { icon: 'claws', summary: 'The might of dragons. Your Rage damage can match your dragon.' },
    fury: { icon: 'flame', summary: 'Pure rage, no anathema. +1 Rage damage and an extra 1st-level barbarian feat.',
      extraClassFeat: { label: 'Class feat (Fury instinct)' } },
    giant: { icon: 'fist', summary: 'Wield oversized weapons for much more Rage damage.' },
    spirit: { icon: 'seer', summary: 'Spirits guide you. Rage damage can be spirit, and hurts haunts and incorporeal foes.' },
    superstition: { icon: 'shield', summary: 'Distrust of magic. Bonuses against spells while raging.' },
  })],
  champion: [group('cause', 'Cause', 'Pick the cause you swore to uphold. You also gain Shield Block and the lay on hands devotion spell.', {
    grandeur: { icon: 'crown', summary: 'Holy. Champion\'s reaction: Flash of Grandeur.' },
    justice: { icon: 'scales', summary: 'Holy. Champion\'s reaction: Retributive Strike.' },
    liberation: { icon: 'key', summary: 'Holy. Champion\'s reaction: Liberating Step.' },
    redemption: { icon: 'halo', summary: 'Holy. Champion\'s reaction: Glimpse of Redemption.' },
    desecration: { icon: 'skull', summary: 'Unholy. Champion\'s reaction: Profane Strike.' },
    iniquity: { icon: 'mask', summary: 'Unholy. Champion\'s reaction: Destructive Vengeance.' },
    obedience: { icon: 'chain', summary: 'Unholy. Champion\'s reaction: Iron Command.' },
  })],
  investigator: [group('methodology', 'Methodology', 'Pick how you solve cases.', {
    'alchemical-sciences': { icon: 'cauldron', summary: 'Trained in Crafting. You gain Alchemical Crafting and make a few free elixirs each day.', skills: ['Crafting'], feats: ['Alchemical Crafting'] },
    empiricism: { icon: 'magnifier', summary: 'Trained in one Intelligence skill. You gain That\'s Odd and Expeditious Inspection.',
      skillChoice: ['Arcana', 'Crafting', 'Occultism', 'Society'], feats: ["That's Odd"] },
    'forensic-medicine': { icon: 'medic', summary: 'Trained in Medicine. You gain Forensic Acumen and Battle Medicine.', skills: ['Medicine'], feats: ['Forensic Acumen', 'Battle Medicine'] },
    interrogation: { icon: 'speech', summary: 'Trained in Diplomacy. You gain No Cause for Alarm and Pointed Question.', skills: ['Diplomacy'], feats: ['No Cause for Alarm'] },
  })],
  oracle: [group('mystery', 'Mystery', 'Pick the mystery that powers your magic, and its curse.', {
    ancestors: mystery('ancestors', 'masks'), battle: mystery('battle', 'crossedSwords'), bones: mystery('bones', 'bone'), cosmos: mystery('cosmos', 'moon'),
    flames: mystery('flames', 'flame'), life: mystery('life', 'hp'), lore: mystery('lore', 'book'), tempest: mystery('tempest', 'lightning'),
  })],
  sorcerer: [group('bloodline', 'Bloodline', 'Pick the magic in your blood. It sets your spell list.', {
    aberrant: bloodline('aberrant', 'eyeTriangle'), angelic: bloodline('angelic', 'halo'), demonic: bloodline('demonic', 'flame'), diabolic: bloodline('diabolic', 'scales'),
    'draconic-arcane': draconic('Arcane', 'Arcana', 'Blazing Bolt', 'Subconscious Suggestion', 'Quandary'),
    'draconic-divine': draconic('Divine', 'Religion', 'Augury', 'Divine Immolation', 'Divine Inspiration'),
    'draconic-occult': draconic('Occult', 'Occultism', 'Blood Vendetta', 'Slither', 'Unrelenting Observation'),
    'draconic-primal': draconic('Primal', 'Nature', 'Shatter', 'Howling Blizzard', 'Earthquake'),
    elemental: bloodline('elemental', 'lightning'), fey: bloodline('fey', 'sparkle'), hag: bloodline('hag', 'cauldron'),
    imperial: bloodline('imperial', 'crown'), undead: bloodline('undead', 'skull'),
  })],
  swashbuckler: [group('style', 'Style', 'Pick your flair. You gain panache when you use its skill action.', {
    battledancer: { icon: 'masks', summary: 'Trained in Performance. You gain Fascinating Performance.', skills: ['Performance'], feats: ['Fascinating Performance'] },
    braggart: { icon: 'crown', summary: 'Trained in Intimidation. Demoralize to gain panache.', skills: ['Intimidation'] },
    fencer: { icon: 'sword', summary: 'Trained in Deception. Feint or Create a Diversion to gain panache.', skills: ['Deception'] },
    gymnast: { icon: 'hoop', summary: 'Trained in Athletics. Grapple, Reposition, Shove or Trip to gain panache.', skills: ['Athletics'] },
    rascal: { icon: 'bandana', summary: 'Trained in Thievery. You gain Dirty Trick.', skills: ['Thievery'], feats: ['Dirty Trick'] },
    wit: { icon: 'speech', summary: 'Trained in Diplomacy. You gain Bon Mot.', skills: ['Diplomacy'], feats: ['Bon Mot'] },
  })],
});

export const subclassGroups = (classId: string | null | undefined) => (classId ? SUBCLASSES[classId] ?? [] : []);
export const allSubclassOptions = () => Object.values(SUBCLASSES).flat().flatMap((g) => g.options);

// Later upgrades inside a subclass's rules text (an alchemist's Field Discovery at 5th level...).
// Headings that match one of the class's own features take that feature's level; the rest are listed here.
const EXTRA_UPGRADES: Record<string, Record<string, number>> = {
  barbarian: { 'Specialization Ability': 7 },
  oracle: { 'Advanced Revelation Spell': 6, 'Greater Revelation Spell': 10, 'Cursebound 3': 11, 'Cursebound 4': 17 },
};
const ORDINAL = /^(\d+)(?:st|nd|rd|th)$/;

/** Adds "(level N)" to the headings of upgrades that come later, and whether this character has them yet. */
export function annotateUpgrades(classId: string | null | undefined, text: string, level?: number): string {
  if (!classId) return text;
  const levels = new Map<string, number>(Object.entries(EXTRA_UPGRADES[classId] ?? {}));
  for (const f of (classFeatures as Record<string, { name: string; level: number }[]>)[classId] ?? []) if (f.level > 1) levels.set(f.name, f.level);
  const tag = (lv: number) => (level === undefined ? ` (level ${lv})` : level >= lv ? ` (level ${lv}, unlocked)` : ` (level ${lv}, not yet)`);
  return text.split('\n').map((line) => {
    // Spell lists by rank ("- **2nd** Telekinetic Maneuver"): a rank opens at level 2 × rank − 1.
    const rank = line.match(/^(\s*-\s*\*\*)(\d+(?:st|nd|rd|th))(\*\*)/);
    if (rank && (classId === 'oracle' || classId === 'sorcerer')) {
      const lv = 2 * Number(rank[2].match(ORDINAL)![1]) - 1;
      return lv > 1 ? line.replace(rank[0], `${rank[1]}${rank[2]}${tag(lv)}${rank[3]}`) : line;
    }
    // A heading line, bold or plain ("Field Discovery", "**Cursebound 3** ...").
    const bold = line.match(/^\*\*([^*]+)\*\*/);
    const name = bold ? bold[1].trim() : line.trim();
    const lv = levels.get(name);
    if (!lv) return line;
    return bold ? line.replace(bold[0], `**${name}${tag(lv)}**`) : line.replace(name, `${name}${tag(lv)}`);
  }).join('\n');
}
