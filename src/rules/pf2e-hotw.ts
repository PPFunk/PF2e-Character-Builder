// Pathfinder 2e Howl of the Wild options: its ancestries and heritages.
// Game numbers were checked against Archives of Nethys (2e.aonprd.com) in December 2026.
// Descriptive text comes from pf2e-hotw-text.ts, which `scripts/import_aon.py --book hotw` generates.
// Pathfinder Howl of the Wild content is used under the ORC License.
import type { Ancestry, Heritage, ItemDef, UnarmedAttack } from './types';
import * as T from './pf2e-hotw-text';

export const HOTW = 'howl-of-the-wild';
const A = T.ancestries;
const anc = (id: keyof typeof A, rest: Omit<Ancestry, 'id' | 'name' | 'summary' | 'source'>): Ancestry =>
  ({ id, name: A[id].name, summary: A[id].summary, source: HOTW, ...rest });
const attack = (name: string, damage: string, ...traits: string[]): UnarmedAttack => ({ name, damage, traits: [...traits, 'Unarmed'] });

export const ancestriesHotw: Ancestry[] = [
  anc('athamaru', { hp: 8, size: 'Medium', speed: 20, boosts: ['str', 'wis', 'free'], flaws: ['int'], vision: 'Low-Light Vision', languages: ['Common', 'Thalassic'], movement: ['Swim Speed 25 ft'], special: 'Swim Speed 25 ft', rarity: 'uncommon' }),
  // Its Hit Points follow the size picked on the Ancestry step (ANCESTRY_PICKS), its Speed the heritage.
  anc('awakened-animal', { hp: 6, size: 'Small', speed: 20, boosts: ['con', 'wis', 'free'], flaws: ['int'], vision: 'Normal vision', languages: ['Common'], special: 'Animal attack', rarity: 'rare',
    varies: { hp: '6 to 10, by size', size: 'Tiny to Large', speed: 'by heritage' } }),
  anc('centaur', { hp: 8, size: 'Large', speed: 30, boosts: ['str', 'wis', 'free'], flaws: ['cha'], vision: 'Darkvision', languages: ['Common', 'Fey'], special: 'Mount, Robust', rarity: 'uncommon' }),
  anc('merfolk', { hp: 8, size: 'Medium', speed: 5, boosts: ['dex', 'cha', 'free'], flaws: ['con'], vision: 'Low-Light Vision', languages: ['Common', 'Thalassic'], movement: ['Swim Speed 25 ft'], special: 'Swim Speed 25 ft, Aquatic Grace, Hydration', rarity: 'uncommon' }),
  anc('minotaur', { hp: 10, size: 'Large', speed: 25, boosts: ['str', 'con', 'free'], flaws: ['cha'], vision: 'Darkvision', languages: ['Common', 'Jotun'], strikes: [attack('Horns', '1d8 P')], special: 'Horns (1d8 piercing)', rarity: 'uncommon' }),
  anc('surki', { hp: 8, size: 'Medium', speed: 25, boosts: ['con', 'free'], flaws: [], vision: 'Darkvision', languages: ['Common', 'Surki'], special: 'Magiphage', rarity: 'rare' }),
];

/** Heritages of the awakened animal: each gives one animal attack instead of a fist. */
export const ANIMAL_HERITAGES = ['climbing-animal', 'flying-animal', 'running-animal', 'swimming-animal'];

// Mechanical effects the character sheet uses. All other heritage effects are shown as text.
const HERITAGE_EFFECTS: Record<string, Partial<Heritage>> = {
  'abyssal-merfolk': { vision: 'Darkvision' },
  'breaker-surki': { strikes: [attack('Claw', '1d4 S', 'Agile', 'Finesse', 'Versatile B')] },
  'carcharodon-merfolk': { extraSenses: 'Imprecise scent 30 ft' },
  'climbing-animal': { movement: ['Climb Speed 20 ft'] },
  'fleetwind-centaur': { speedDelta: 5 },
  'hopeful-athamaru': { size: 'Large' },
  'ironhoof-centaur': { strikes: [attack('Hoof', '1d6 B', 'Finesse')] },
  'littlehorn-minotaur': { size: 'Medium', strikes: [attack('Horns', '1d6 P', 'Agile')] },
  'ponygait-centaur': { size: 'Medium' },
  'quilled-athamaru': { strikes: [attack('Quills', '1d6 P', 'Agile', 'Finesse')] },
  'roaming-minotaur': { trainedSkill: 'Survival', feats: ['Terrain Expertise'] },
  'running-animal': { speedDelta: 10 },
  'sailfish-merfolk': { movement: ['Swim Speed 30 ft'] },
  'stalker-minotaur': { trainedSkill: 'Stealth', feats: ['Terrain Stalker (rubble)'] },
  'stoutheart-centaur': { hp: 10 },
};
const ancestryOf = (name: string) => (name.endsWith(' Animal') ? 'awakened-animal' : ancestriesHotw.find((a) => name.endsWith(a.name))!.id);

export const heritagesHotw: Heritage[] = Object.entries(T.heritages).map(([id, h]) => ({
  id, name: h.name, ancestryId: ancestryOf(h.name), rarity: h.rarity as Heritage['rarity'], summary: h.text, url: h.url, source: HOTW, ...HERITAGE_EFFECTS[id],
}));

/** Armor that is part of the body, by heritage: always worn, never taken off or swapped, but runes can be etched on it. */
const bodyArmor = (heritage: keyof typeof T.heritages, name: string, traits: string[]): ItemDef => ({
  id: `body-${heritage}`, name, kind: 'armor', category: 'Medium', group: 'Plate', price: 0, bulk: 0, level: 0, rarity: 'common', traits,
  ac: 4, dexCap: 1, checkPenalty: -2, speedPenalty: -5, strength: 3, summary: `Part of your body (${T.heritages[heritage].name}).`, text: T.heritages[heritage].text.split('**Evolution**')[0].trim(),
  url: T.heritages[heritage].url, source: HOTW,
});
export const BODY_ARMOR: Record<string, ItemDef> = {
  'coral-athamaru': bodyArmor('coral-athamaru', 'Coral plates', ['Aquadynamic', 'Comfort']),
  'hardshell-surki': bodyArmor('hardshell-surki', 'Carapace', ['Comfort']),
  'sf-plated-vesk': { id: 'body-sf-plated-vesk', name: 'Plated scales', kind: 'armor', category: 'Medium', group: 'Plate', price: 0, bulk: 0, level: 0, rarity: 'common', traits: ['Comfort', 'Exposed'],
    ac: 3, dexCap: 1, checkPenalty: -2, strength: 3, summary: 'Part of your body (Plated Vesk).', text: 'Your scales count as medium armor in the plate armor group: a +3 item bonus to AC (+4 from 5th level). You can wear a flight suit, but no other armor. You can etch armor runes onto your scales.',
    url: 'https://2e.aonsrd.com/ancestries/15-vesk/heritages/66-plated-vesk', source: 'sf-player-core' },
  /** From a feat, not a heritage (engine/runes.ts). */
  'reinforced-chassis': { id: 'body-reinforced-chassis', name: 'Reinforced chassis', kind: 'armor', category: 'Medium', group: 'Plate', price: 0, bulk: 0, level: 0, rarity: 'common', traits: [],
    ac: 3, dexCap: 1, summary: 'Part of your body (Reinforced Chassis).', text: 'Your chassis is medium armor in the plate group: a +3 item bonus to AC (+4 from 5th level, +5 from 10th). You can never wear other armor or remove it, but you can etch armor runes onto it.',
    url: 'https://2e.aonprd.com/Feats.aspx?ID=3187', source: 'guns-and-gears' },
};
