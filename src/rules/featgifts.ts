// Unarmed attacks, Speeds and senses that feats give without a choice (ones you choose are in rules/picks.ts), by feat name.
// Hand-written from the feats' text; newbooks.test.ts compares the two. engine/gifts.ts applies them.
import type { UnarmedAttack } from './types';

export interface FeatGift {
  strikes?: UnarmedAttack[];
  /** Speeds besides land Speed, like "Swim Speed 10 ft". */
  movement?: string[];
  senses?: string[];
  /** Land Speed instead of the ancestry's. */
  land?: number;
  /** Makes an attack you already have better: its new damage, and traits added to it. */
  improves?: { name: string; damage: string; traits?: string[] }[];
}
const attack = (name: string, damage: string, ...traits: string[]): UnarmedAttack => ({ name, damage, traits: [...traits, 'Unarmed'] });
const scent = 'Imprecise scent 30 ft';

export const FEAT_GIFTS: Record<string, FeatGift> = {
  // Howl of the Wild ancestry feats
  "Ocean's Bite": { strikes: [attack('Jaws', '1d8 P')] },
  Steelhoof: { improves: [{ name: 'Hoof', damage: '1d8 B' }] },
  'Land Legs': { land: 20 },
  'Strong Tail': { land: 15 },
  'Sea Legs': { movement: ['Swim Speed 10 ft'] },
  'Full Flight': { movement: ['Fly Speed 25 ft'] },
  Digger: { movement: ['Burrow Speed 15 ft'] },
  'Generation Digger': { movement: ['Burrow Speed 15 ft'] },
  'Keen Nose': { senses: [scent] },
  'Attuned Electroreceptors': { senses: ['Electroreceptors 20 ft (living creatures, imprecise)'] },
  'Vestigial Magicsense': { senses: ['Magicsense 30 ft (vague)'] },
  // War of Immortals to Guns & Gears
  "Jotun's Eyes": { senses: ['Darkvision'] },
  'Arcane Eye': { senses: ['Darkvision'] },
  'Visual Fidelity': { senses: ['Darkvision'] },
  'Patron Reborn': { senses: ['Darkvision', 'Truesight'] },
  Thoughtsense: { senses: ['Thoughtsense 30 ft (vague)'] },
  'Apparition Sense': { senses: ['Apparition sight 30 ft (imprecise)'] },
  'Petrified Skin': { strikes: [attack('Stone fist', '1d8 B', 'Shove')] },
  'Energy Beam': { strikes: [{ ...attack('Energy beam', '1d4 F'), ranged: true, range: 20 }] },
  // Archetype feats
  'Battering Wings': { strikes: [attack('Wing', '1d4 B', 'Agile', 'Finesse')] },
  'Thlipit Contestant Dedication': { strikes: [{ ...attack('Lash', '1d4 B', 'Grapple', 'Reach'), group: 'Flail' }] },
  'Powerful Lash': { improves: [{ name: 'Lash', damage: '1d6 B', traits: ['Sweep'] }] },
  'Clawdancer Dedication': { strikes: [attack('Frenzied claw (Claw Stance)', '1d6 S', 'Agile', 'Finesse', 'Grapple', 'Versatile P'), attack('Spinning talon (Talon Stance)', '1d8 S', 'Finesse', 'Sweep')] },
  'Ursine Avenger Form': { strikes: [attack('Jaws (ursine form)', '1d8 P'), attack('Claws (ursine form)', '1d6 S', 'Agile')] },
  'Fearsome Fangs': { improves: [{ name: 'Jaws (ursine form)', damage: '1d12 P' }, { name: 'Claws (ursine form)', damage: '1d8 S' }] },
  "You Don't Smell Right": { senses: [scent] },
  'Tactile Magic Feedback': { senses: ['Spellsense 60 ft (imprecise)'] },
};
