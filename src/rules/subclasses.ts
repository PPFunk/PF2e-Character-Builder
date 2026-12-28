// Subclasses: the choice each class makes at level 1 (a bard's muse, a witch's patron, and so on).
// Rules text comes from Archives of Nethys (pf2e-text.ts); the effects the app applies are below.
import type { Attribute, Skill } from './types';
import { subclasses as TEXT1 } from './pf2e-text';
import { subclasses as TEXT2 } from './pf2e-pc2-text';
import { subclasses as TEXT_HOTW } from './pf2e-hotw-text';
import { subclasses as TEXT_SF } from './sf2e-text';
import { bookOn } from './sources';
import { spells as SF_SPELLS } from './sf2e-spells';
import { classFeatures } from './all';

const TEXT = { ...TEXT1, ...TEXT2, ...TEXT_SF, muse: { ...TEXT1.muse, ...TEXT_HOTW.muse }, patron: { ...TEXT1.patron, ...TEXT_HOTW.patron } };
const HOTW = 'howl-of-the-wild';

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
  /** Source book, when it isn't the class's own. */
  source?: string;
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

type Extra = Omit<SubclassOption, 'id' | 'name' | 'text' | 'url'> & { /** Text from another entry, with this name (draconic exemplars). */ from?: string; name?: string; /** Replaces the imported text. */ text?: string };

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
    maestro: { icon: 'lyre', summary: 'Pure musical mastery. You gain the Lingering Composition feat.', feats: ['Lingering Composition'] },
    polymath: { icon: 'compass', summary: 'A bit of everything. You gain the Versatile Performance feat.', feats: ['Versatile Performance'] },
    warrior: { icon: 'crossedSwords', summary: 'Songs of battle. You gain the Martial Performance feat.', feats: ['Martial Performance'] },
    zoophonia: { icon: 'zoophonia', summary: 'The voices of animals. You gain the Zoophonic Communication feat.', feats: ['Zoophonic Communication'], source: HOTW },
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
    'devourer-of-decay': { icon: 'mushroom', summary: 'Primal spells. Trained in Nature.', tradition: 'Primal', skills: ['Nature'], source: HOTW },
    'ripple-in-the-deep': { icon: 'wave', summary: 'Primal spells. Trained in Nature.', tradition: 'Primal', skills: ['Nature'], source: HOTW },
    'whisper-of-wings': { icon: 'featherWing', summary: 'Primal spells. Trained in Nature.', tradition: 'Primal', skills: ['Nature'], source: HOTW },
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
    fencer: { icon: 'fencer', summary: 'Trained in Deception. Feint or Create a Diversion to gain panache.', skills: ['Deception'] },
    gymnast: { icon: 'hoop', summary: 'Trained in Athletics. Grapple, Reposition, Shove or Trip to gain panache.', skills: ['Athletics'] },
    rascal: { icon: 'bandana', summary: 'Trained in Thievery. You gain Dirty Trick.', skills: ['Thievery'], feats: ['Dirty Trick'] },
    wit: { icon: 'speech', summary: 'Trained in Diplomacy. You gain Bon Mot.', skills: ['Diplomacy'], feats: ['Bon Mot'] },
  })],
});

// ---------- Starfinder Player Core ----------

const SF_TYPE = new Map(SF_SPELLS.map((x) => [x.name, x.type]));
const RANK_WORDS = ['Cantrip', '1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th'];
type SfText = { name: string; text: string; url: string; skills: readonly string[]; spells: readonly string[] };
/**
 * Mystic connection or witchwarper paradox: its tradition, skill, granted spells (one per rank) and first focus spell.
 * The granted spells come from Archives of Nethys' spell list for the option, in rank order. Their written list on
 * the site is incomplete, so the text shown in the app gets a corrected list.
 */
function sfCaster(cat: 'connection' | 'paradox', slug: string, icon: string, tradition: string, focusLabel: string): Extra {
  const t = (TEXT_SF[cat] as Record<string, SfText>)[slug];
  const ranked = t.spells.filter((n) => SF_TYPE.get(n) !== 'Focus');
  const focus = t.spells.filter((n) => SF_TYPE.get(n) === 'Focus');
  const gifts: Record<number, string> = Object.fromEntries(ranked.map((n, i) => [i, n]));
  const skill = t.skills[0] as Skill;
  return { icon, tradition, skills: [skill], gifts, focusSpell: focus[0],
    summary: `${tradition} spells. Trained in ${skill}. Your first ${focusLabel} is ${focus[0]}.` };
}
/** Replaces the broken spell list in a connection or paradox's text with the real one. */
function fixSpellList(cat: 'connection' | 'paradox', slug: string) {
  const t = (TEXT_SF[cat] as Record<string, SfText>)[slug];
  const ranked = t.spells.filter((n) => SF_TYPE.get(n) !== 'Focus');
  const head = cat === 'connection' ? '**Connection Spells**' : '**Paradox Spells**';
  const next = cat === 'connection' ? '**Epiphany Spells**' : '**Warp Spells**';
  const [before, rest] = t.text.split(head);
  if (rest === undefined) return t.text;
  const after = rest.split(next)[1] ?? '';
  const list = ranked.map((n, i) => `- **${RANK_WORDS[i]}** ${n}`).join('\n');
  return `${before}${head}\n${list}\n${next}${after}`.replace(/\*\*Tradition\*\*\s*\n(?=\*\*)/, '');
}
const SF_TRADITION: Record<string, string> = {
  // Mystic traditions are missing from Archives of Nethys' data; these follow Bell of Lost Souls' Starfinder mystic guide (Sept 2025).
  akashic: 'Occult', elemental: 'Primal', healing: 'Divine', rhythm: 'Primal', shadow: 'Divine',
  // Paradox traditions as listed on Archives of Nethys.
  analyst: 'Arcane', anomaly: 'Arcane', 'gap-influenced': 'Occult', precog: 'Occult',
};
const withText = (cat: 'connection' | 'paradox', slug: string, e: Extra): Extra & { text?: string } => ({ ...e, text: fixSpellList(cat, slug) });

Object.assign(SUBCLASSES, {
  envoy: [group('leadership-style', 'Leadership style', 'Pick how you lead your team. You become trained in its skill and learn its directive.', {
    'from-the-front': { icon: 'shield', summary: 'Trained in Athletics and medium armor. Directive: lead from the front lines.', skills: ['Athletics'] },
    'from-the-shadows': { icon: 'mask', summary: 'Trained in Stealth. You gain Assurance (Stealth). Directive: Coordinate Ambush.', skills: ['Stealth'], feats: ['Assurance (Stealth)'] },
    'guns-blazing': { icon: 'target', summary: 'Trained in Acrobatics. You gain Incredible Initiative. Directive: Ready Arms!', skills: ['Acrobatics'], feats: ['Incredible Initiative'] },
    'in-the-spotlight': { icon: 'masks', summary: 'Trained in Performance. You gain Impressive Performance. Directive: Dance Partner!', skills: ['Performance'], feats: ['Impressive Performance'] },
    'infosphere-director': { icon: 'gear', summary: 'Trained in Computers. You gain Digital Diversion. Directive: Digital Assessment!', skills: ['Computers'], feats: ['Digital Diversion'] },
    'through-desperate-times': { icon: 'medic', summary: 'Trained in Medicine. You gain Battle Medicine. Directive: Keep on Keeping On!', skills: ['Medicine'], feats: ['Battle Medicine'] },
  })],
  mystic: [group('connection', 'Connection', 'Pick the cosmic force you are connected to. It sets your spell list and the spells it adds.', {
    akashic: withText('connection', 'akashic', sfCaster('connection', 'akashic', 'book', SF_TRADITION.akashic, 'epiphany spell')),
    elemental: { ...withText('connection', 'elemental', sfCaster('connection', 'elemental', 'flame', SF_TRADITION.elemental, 'epiphany spell')), feats: ['Shield Block'] },
    healing: withText('connection', 'healing', sfCaster('connection', 'healing', 'medic', SF_TRADITION.healing, 'epiphany spell')),
    rhythm: withText('connection', 'rhythm', sfCaster('connection', 'rhythm', 'lyre', SF_TRADITION.rhythm, 'epiphany spell')),
    shadow: withText('connection', 'shadow', sfCaster('connection', 'shadow', 'eyeDark', SF_TRADITION.shadow, 'epiphany spell')),
  })],
  operative: [group('specialization', "Operative's specialization", 'Pick your tactical style. You become trained in its skill and gain its exploit.', {
    ghost: { icon: 'mask', summary: 'Infiltration and disguise. Trained in Deception.', skills: ['Deception'] },
    infiltrator: { icon: 'key', summary: 'Hacking and bypassing security. Trained in Computers. You gain Sabotage.', skills: ['Computers'] },
    skirmisher: { icon: 'crossedSwords', summary: 'Close-quarters pistol fighting. Trained in Acrobatics.', skills: ['Acrobatics'] },
    sniper: { icon: 'target', summary: 'Long-range shots from hiding. Trained in Stealth.', skills: ['Stealth'] },
    striker: { icon: 'fist', summary: 'Hand-to-hand combat. Trained in Athletics; expert with agile or finesse one-handed melee weapons and unarmed attacks.', skills: ['Athletics'] },
  })],
  soldier: [group('fighting-style', 'Fighting style', 'Pick how you fight.', {
    'action-hero': { icon: 'star', summary: 'Automatic weapons and over-the-top bravado.' },
    'armor-storm': { icon: 'shieldAc', summary: 'Your armor shrugs off attacks from enemies you have suppressed.' },
    bombard: { icon: 'flame', summary: 'Big area weapons, aimed around your allies.' },
    'close-quarters': { icon: 'axe', summary: 'Heavy two-handed melee weapons count for your soldier feats.' },
    'erudite-warrior': { icon: 'book', summary: 'Trained in Diplomacy or Society, plus a Lore skill of your choice.', skillChoice: ['Diplomacy', 'Society'] },
  })],
  witchwarper: [
    group('paradox', 'Paradox', 'Pick the paradox that shapes you. It sets your spell list, skill and warp spells.', {
      analyst: withText('paradox', 'analyst', sfCaster('paradox', 'analyst', 'magnifier', SF_TRADITION.analyst, 'warp spell')),
      anomaly: withText('paradox', 'anomaly', sfCaster('paradox', 'anomaly', 'portal', SF_TRADITION.anomaly, 'warp spell')),
      'gap-influenced': withText('paradox', 'gap-influenced', sfCaster('paradox', 'gap-influenced', 'hourglass', SF_TRADITION['gap-influenced'], 'warp spell')),
      precog: withText('paradox', 'precog', sfCaster('paradox', 'precog', 'crystalBall', SF_TRADITION.precog, 'warp spell')),
    }),
    group('anchor', 'Anchor', 'Pick what keeps you tethered to this reality.', {
      'core-memories': { icon: 'brokenClover', summary: 'Precious memories. Assurance in a skill you pick each day.' },
      'focal-point': { icon: 'eyeTriangle', summary: 'Intense focus. Reactions are less likely to disrupt your spells.' },
      'tangible-object': { icon: 'key', summary: 'A comforting object. +1 to Perception and Will against illusions and holograms.' },
    }),
  ],
});

export const subclassGroups = (classId: string | null | undefined) => (classId ? SUBCLASSES[classId] ?? [] : []);
/** Whether a character's books include an option that a later book added to a class. */
export const optionOn = (sources: string[] | undefined, o: { source?: string }) => !o.source || bookOn(sources, o.source);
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
    if (rank && ['oracle', 'sorcerer', 'mystic', 'witchwarper'].includes(classId)) {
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
