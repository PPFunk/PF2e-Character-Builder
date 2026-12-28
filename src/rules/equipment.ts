// Starting money, class kits and the armor and weapon training each class starts with.
import { allPrintings, items } from './all';
import type { ItemDef } from './types';
import { activeSystem } from './sources';

// Some names are in both games (Knife, Hammer...): look in the game on screen first.
const BY_NAME = new Map(items.filter((i) => !i.source?.startsWith('sf-')).map((i) => [i.name, i]));
const BY_NAME_SF = new Map(items.filter((i) => i.source?.startsWith('sf-')).map((i) => [i.name, i]));
export const findItem = (name: string) => (activeSystem() === 'sf2e' ? BY_NAME_SF.get(name) : BY_NAME.get(name)) ?? BY_NAME.get(name) ?? BY_NAME_SF.get(name);
export const itemByName = (name: string): ItemDef => {
  const i = findItem(name);
  if (!i) throw new Error(`No item called ${name}`);
  return i;
};
const BY_ID = new Map(allPrintings.map((i) => [i.id, i]));
export const getItem = (id: string | null | undefined) => (id ? BY_ID.get(id) : undefined);

/** Starting money. Level 1 is 15 gp (Player Core). Higher levels use the "lump sum" column of the GM Core Character Wealth table. */
const LUMP_SUM_GP = [15, 30, 75, 140, 270, 450, 720, 1100, 1600, 2300, 3200, 4500, 6400, 9300, 13500, 20000, 30000, 45000, 69000, 112000];
/** Level 0 characters (optional rule): 5 gp, or 50 credits in Starfinder. */
const LEVEL_0_WEALTH = 500;
export const startingWealth = (level: number) => (level < 1 ? LEVEL_0_WEALTH : LUMP_SUM_GP[Math.min(20, level) - 1] * 100);

/** Money as text: gold, silver and copper in Pathfinder, credits in Starfinder (1 credit = 10 copper). */
export function coins(cp: number): string {
  if (activeSystem() === 'sf2e') return `${cp < 0 ? '−' : ''}${Math.round(Math.abs(cp) / 10).toLocaleString()} credits`;
  const neg = cp < 0;
  let n = Math.abs(Math.round(cp));
  const gp = Math.floor(n / 100); n -= gp * 100;
  const sp = Math.floor(n / 10); const c = n - sp * 10;
  const parts = [gp && `${gp.toLocaleString()} gp`, sp && `${sp} sp`, c && `${c} cp`].filter(Boolean);
  return (neg ? '−' : '') + (parts.join(' ') || '0 gp');
}

export function bulkText(b: number): string {
  if (b === 0) return '—';
  if (b < 1) return Math.round(b * 10) === 1 ? 'L' : `${Math.round(b * 10)}L`;
  const whole = Math.floor(b + 1e-9); const light = Math.round((b - whole) * 10);
  return light ? `${whole}, ${light}L` : `${whole}`;
}

export interface KitLine { name: string; qty: number }
export interface KitOption { label: string; lines: KitLine[] }
export interface ClassKit { lines: KitLine[]; options: KitOption[]; note?: string; url: string }

const L = (name: string, qty = 1): KitLine => ({ name, qty });
const longbow: KitOption = { label: 'Longbow with 20 arrows', lines: [L('Longbow'), L('Arrows', 2)] };
const longswordShield: KitOption = { label: 'Longsword and steel shield', lines: [L('Longsword'), L('Steel Shield')] };
const healer: KitOption = { label: "Healer's toolkit", lines: [L("Healer's Toolkit")] };

/** The class kits from Player Core. Ammunition comes in bundles of 10. */
export const CLASS_KITS: Record<string, ClassKit> = {
  bard: { url: '/ClassKits.aspx?ID=17', lines: [L('Studded Leather Armor'), L('Sling'), L('Sling Bullets', 2), L('Rapier'), L('Dagger'), L("Adventurer's Pack"), L('Musical Instrument (Handheld)')], options: [] },
  cleric: { url: '/ClassKits.aspx?ID=18', lines: [L("Explorer's Clothing"), L("Adventurer's Pack"), L('Religious Symbol (Wooden)')],
    options: [{ label: 'Chain mail', lines: [L('Chain Mail')] }, healer], note: "The kit also suggests your deity's favored weapon: you'll find it in the shop below." },
  druid: { url: '/ClassKits.aspx?ID=19', lines: [L('Hide Armor'), L('Javelin', 4), L('Spear'), L("Adventurer's Pack"), L('Primal Symbol')], options: [healer] },
  fighter: { url: '/ClassKits.aspx?ID=20', lines: [L('Scale Mail'), L('Dagger'), L('Grappling Hook'), L("Adventurer's Pack")],
    options: [{ label: 'Greatsword', lines: [L('Greatsword')] }, longbow, longswordShield], note: 'The kit says to pick one of the options.' },
  ranger: { url: '/ClassKits.aspx?ID=21', lines: [L('Leather Armor'), L('Dagger'), L("Adventurer's Pack")],
    options: [longbow, longswordShield, { label: '2 shortswords', lines: [L('Shortsword', 2)] }] },
  rogue: { url: '/ClassKits.aspx?ID=22', lines: [L('Leather Armor'), L('Rapier'), L('Dagger'), L("Adventurer's Pack")], options: [{ label: "Thieves' toolkit", lines: [L("Thieves' Toolkit")] }] },
  witch: { url: '/ClassKits.aspx?ID=23', lines: [L("Explorer's Clothing"), L('Sickle'), L('Sling'), L('Sling Bullets', 2), L('Staff'), L("Adventurer's Pack")],
    options: [{ label: 'Cookware', lines: [L('Cookware')] }, healer] },
  wizard: { url: '/ClassKits.aspx?ID=24', lines: [L("Explorer's Clothing"), L('Staff'), L('Writing Set'), L("Adventurer's Pack")],
    options: [{ label: 'Crossbow with 20 bolts', lines: [L('Crossbow'), L('Bolts', 2)] }] },
  // Player Core 2
  alchemist: { url: '/ClassKits.aspx?ID=25', lines: [L('Studded Leather Armor'), L('Sling'), L('Sling Bullets', 2), L('Dagger'), L('Caltrops', 2), L("Alchemist's Toolkit"), L("Adventurer's Pack")],
    options: [{ label: 'Repair toolkit', lines: [L('Repair Toolkit')] }] },
  barbarian: { url: '/ClassKits.aspx?ID=26', lines: [L('Hide Armor'), L('Javelin', 4), L('Grappling Hook'), L("Adventurer's Pack")],
    options: [{ label: 'Greataxe', lines: [L('Greataxe')] }, { label: 'Greatclub', lines: [L('Greatclub')] }, { label: 'Greatsword', lines: [L('Greatsword')] },
      { label: 'Battle axe and steel shield', lines: [L('Battle Axe'), L('Steel Shield')] }], note: 'The kit says to pick one of the options.' },
  champion: { url: '/ClassKits.aspx?ID=27', lines: [L('Chain Mail'), L('Javelin', 4), L('Dagger'), L('Grappling Hook'), L('Crowbar'), L("Adventurer's Pack")],
    options: [{ label: 'Steel shield', lines: [L('Steel Shield')] }], note: "The kit also suggests your deity's favored weapon: you'll find it in the shop below." },
  investigator: { url: '/ClassKits.aspx?ID=28', lines: [L('Studded Leather Armor'), L('Shortsword'), L('Sap'), L('Crossbow'), L('Bolts', 2), L('Crowbar'), L("Adventurer's Pack")],
    options: [{ label: "Alchemist's toolkit", lines: [L("Alchemist's Toolkit")] }, { label: 'Simple manacles', lines: [L('Manacles (Simple)')] }, { label: 'Writing set', lines: [L('Writing Set')] }] },
  monk: { url: '/ClassKits.aspx?ID=29', lines: [L("Explorer's Clothing"), L('Dart', 10), L('Grappling Hook'), L('Climbing Kit'), L("Adventurer's Pack"), L('Smoke Ball (Lesser)')],
    options: [{ label: 'Staff', lines: [L('Staff')] }, { label: 'Longspear', lines: [L('Longspear')] }] },
  oracle: { url: '/ClassKits.aspx?ID=30', lines: [L('Studded Leather Armor'), L('Sling'), L('Sling Bullets', 2), L('Mace'), L("Adventurer's Pack")],
    options: [{ label: 'Steel shield', lines: [L('Steel Shield')] }, healer] },
  sorcerer: { url: '/ClassKits.aspx?ID=31', lines: [L("Explorer's Clothing"), L('Sling'), L('Sling Bullets', 2), L('Dagger'), L("Adventurer's Pack")],
    options: [{ label: 'Caltrops (2 sets)', lines: [L('Caltrops', 2)] }] },
  swashbuckler: { url: '/ClassKits.aspx?ID=32', lines: [L('Leather Armor'), L('Hand Crossbow'), L('Bolts', 2), L('Rapier'), L("Adventurer's Pack")],
    options: [{ label: 'Buckler', lines: [L('Buckler')] }, { label: 'Dueling cape', lines: [L('Dueling Cape')] }, { label: 'Fine clothing', lines: [L('Clothing (Fine)')] },
      { label: 'Grappling hook', lines: [L('Grappling Hook')] }, { label: 'Main-gauche', lines: [L('Main-gauche')] }] },
};
export const linesPrice = (lines: KitLine[]) => lines.reduce((t, l) => t + itemByName(l.name).price * l.qty, 0);

// Starfinder Player Core has no class kits. These starter sets are the app's own suggestion (marked as such
// on screen): each fits in the 150 credits a new character has and suits the class's training.
const SF_NOTE = "Starfinder Player Core has no class kits. This starter set is this app's suggestion, not from the book.";
const sfKit = (url: string, lines: KitLine[], options: KitOption[] = []): ClassKit => ({ url, lines, options, note: SF_NOTE });
Object.assign(CLASS_KITS, {
  envoy: sfKit('https://2e.aonsrd.com/classes/1-envoy', [L('Armored Coat'), L('Semi-Auto Pistol'), L('Knife'), L('Comm Unit'), L('Hacking Toolkit (Commercial)')]),
  mystic: sfKit('https://2e.aonsrd.com/classes/2-mystic', [L('Second Skin'), L('Laser Pistol'), L('Baton'), L('Medkit (Commercial)')]),
  operative: sfKit('https://2e.aonsrd.com/classes/3-operative', [L('Microcord Armor'), L('Semi-Auto Pistol'), L('Knife'), L("Infiltrator's Toolkit (Commercial)")],
    [{ label: 'Laser rifle', lines: [L('Laser Rifle')] }, { label: 'Autotarget rifle', lines: [L('Autotarget Rifle')] }]),
  solarian: sfKit('https://2e.aonsrd.com/classes/4-solarian', [L('Defrex Hide'), L('Laser Pistol'), L('Climbing Kit (Commercial)')]),
  soldier: sfKit('https://2e.aonsrd.com/classes/5-soldier', [L('Defrex Hide'), L('Knife')],
    [{ label: 'Arc emitter (cone)', lines: [L('Arc Emitter')] }, { label: 'Flamethrower', lines: [L('Flamethrower')] }, { label: 'Scattergun', lines: [L('Scattergun')] }]),
  witchwarper: sfKit('https://2e.aonsrd.com/classes/6-witchwarper', [L('Second Skin'), L('Pulsecaster Pistol'), L('Baton'), L('Hacking Toolkit (Commercial)')]),
});

// The books after Player Core 2 have no class kits either. Each of these fits in 15 gp.
const OWN_NOTE = "This class has no kit in its book. This starter set is this app's suggestion.";
const ownKit = (url: string, lines: KitLine[], options: KitOption[] = []): ClassKit => ({ url, lines: [...lines, L("Adventurer's Pack")], options, note: OWN_NOTE });
const flintlock: KitOption = { label: 'Flintlock pistol with 10 rounds', lines: [L('Flintlock Pistol'), L('Firearm Ammunition (10 rounds)')] };
Object.assign(CLASS_KITS, {
  animist: ownKit('/Classes.aspx?ID=64', [L('Hide Armor'), L('Staff'), L('Dagger'), L('Religious Symbol (Wooden)')], [healer]),
  exemplar: ownKit('/Classes.aspx?ID=65', [L('Leather Armor'), L('Spear'), L('Javelin', 4)], [longswordShield, { label: 'Greatsword', lines: [L('Greatsword')] }]),
  commander: ownKit('/Classes.aspx?ID=66', [L('Scale Mail'), L('Dagger')], [longswordShield, longbow]),
  guardian: ownKit('/Classes.aspx?ID=67', [L('Scale Mail'), L('Dagger')], [longswordShield, { label: 'Warhammer and steel shield', lines: [L('Warhammer'), L('Steel Shield')] }]),
  kineticist: ownKit('/Classes.aspx?ID=23', [L('Studded Leather Armor'), L('Dagger')], [healer]),
  psychic: ownKit('/Classes.aspx?ID=68', [L("Explorer's Clothing"), L('Staff'), L('Dagger')], [{ label: 'Crossbow with 20 bolts', lines: [L('Crossbow'), L('Bolts', 2)] }]),
  thaumaturge: ownKit('/Classes.aspx?ID=69', [L('Studded Leather Armor'), L('Shortsword')], [{ label: 'Hand crossbow with 20 bolts', lines: [L('Hand Crossbow'), L('Bolts', 2)] }]),
  gunslinger: ownKit('/Classes.aspx?ID=20', [L('Leather Armor'), L('Dagger')], [flintlock, { label: 'Flintlock musket with 10 rounds', lines: [L('Flintlock Musket'), L('Firearm Ammunition (10 rounds)')] },
    { label: 'Crossbow with 20 bolts', lines: [L('Crossbow'), L('Bolts', 2)] }]),
  inventor: ownKit('/Classes.aspx?ID=19', [L('Studded Leather Armor'), L('Light Hammer'), L('Dagger')], [{ label: 'Repair toolkit', lines: [L('Repair Toolkit')] }, { label: 'Warhammer', lines: [L('Warhammer')] }]),
});

/** Armor categories each class is trained in at level 1 (subclasses can add more). */
export const ARMOR_TRAINING: Record<string, string[]> = {
  bard: ['Light'], cleric: [], druid: ['Light', 'Medium'], fighter: ['Light', 'Medium', 'Heavy'],
  ranger: ['Light', 'Medium'], rogue: ['Light'], witch: [], wizard: [],
  alchemist: ['Light', 'Medium'], barbarian: ['Light', 'Medium'], champion: ['Light', 'Medium', 'Heavy'], investigator: ['Light'],
  monk: [], oracle: ['Light'], sorcerer: [], swashbuckler: ['Light'],
  animist: ['Light', 'Medium'], exemplar: ['Light', 'Medium'], commander: ['Light', 'Medium', 'Heavy'], guardian: ['Light', 'Medium', 'Heavy'], kineticist: ['Light'],
  psychic: [], thaumaturge: ['Light', 'Medium'], gunslinger: ['Light', 'Medium'], inventor: ['Light', 'Medium'],
  envoy: ['Light'], mystic: ['Light'], operative: ['Light'], solarian: ['Light', 'Medium'], soldier: ['Light', 'Medium', 'Heavy'], witchwarper: ['Light'],
};
/** Weapon categories each class is trained in. */
export const WEAPON_TRAINING: Record<string, string[]> = {
  bard: ['Simple', 'Martial'], cleric: ['Simple'], druid: ['Simple'], fighter: ['Simple', 'Martial', 'Advanced'],
  ranger: ['Simple', 'Martial'], rogue: ['Simple', 'Martial'], witch: ['Simple'], wizard: ['Simple'],
  alchemist: ['Simple'], barbarian: ['Simple', 'Martial'], champion: ['Simple', 'Martial'], investigator: ['Simple', 'Martial'],
  monk: ['Simple'], oracle: ['Simple'], sorcerer: ['Simple'], swashbuckler: ['Simple', 'Martial'],
  animist: ['Simple'], exemplar: ['Simple', 'Martial'], commander: ['Simple', 'Martial'], guardian: ['Simple', 'Martial'], kineticist: ['Simple'],
  psychic: ['Simple'], thaumaturge: ['Simple', 'Martial'], gunslinger: ['Simple', 'Martial'], inventor: ['Simple', 'Martial'],
  envoy: ['Simple', 'Martial'], mystic: ['Simple'], operative: ['Simple', 'Martial', 'Advanced'], solarian: ['Simple', 'Martial'], soldier: ['Simple', 'Martial'], witchwarper: ['Simple'],
};

/** What's inside packs and kits, from their Player Core descriptions. `item` names a shop item to show its details. */
export interface PackPart { label: string; item?: string }
const part = (label: string, item?: string): PackPart => ({ label, item });
const climbing = [part('50 feet of rope', 'Rope'), part('Pulleys'), part('12 pitons', 'Piton'), part('Hammer', 'Hammer'), part('Grappling hook', 'Grappling Hook'), part('Crampons')];
const disguise = [part('Cosmetics'), part('False facial hair'), part('Spirit gum'), part('A few simple wigs')];
const repair = [part('Portable anvil'), part('Tongs'), part('Woodworking tools'), part('Whetstone'), part('Oils for leather and wood')];
const writing = [part('Paper and parchment'), part('Ink'), part('Quill or ink pen'), part('Sealing wax'), part('A simple seal')];
export const PACK_CONTENTS: Record<string, PackPart[]> = {
  "Adventurer's Pack": [part('Backpack', 'Backpack'), part('Bedroll', 'Bedroll'), part('10 pieces of chalk', 'Chalk'), part('Flint and steel', 'Flint and Steel'),
    part('50 feet of rope', 'Rope'), part("2 weeks' rations", 'Rations'), part('Soap', 'Soap'), part('5 torches', 'Torch'), part('Waterskin', 'Waterskin')],
  'Climbing Kit': climbing, 'Climbing Kit (Extreme)': climbing,
  "Detective's Kit": [part('Empty vials'), part('Tweezers'), part('Small linen cloths'), part('Brass calipers'), part('Knotted measuring string'), part('Chalk', 'Chalk'), part('Pen'), part('Blank notebook')],
  'Disguise Kit': disguise, 'Disguise Kit (Elite)': disguise,
  'Repair Toolkit': repair, 'Repair Toolkit (Superb)': repair,
  'Writing Set': writing,
  Tack: [part('Saddle'), part('Bit and bridle'), part('Stirrups (if needed)')],
};
