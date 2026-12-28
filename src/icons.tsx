// The app's icons, from game-icons.net (credited on the Licenses page). They use currentColor so CSS sets the gold tone.
// icon-art.ts holds the drawings (scripts/import_icons.py writes it); ICON_FOR maps each option's id to a drawing.
import { ICON_ART } from './icon-art';
import { allSubclassOptions } from './rules/subclasses';

const ICON_FOR: Record<string, string> = {
  // classes whose drawing has another name
  animist: 'spiritTotem', commander: 'flagObjective', exemplar: 'laurelCrown', guardian: 'armorShield', gunslinger: 'revolver', inventor: 'steamGoggles', kineticist: 'vortexElements', psychic: 'psychicWaves', thaumaturge: 'thirdEye',
  // heritages
  'skilled-human': 'star', 'versatile-human': 'compass',
  'ancient-elf': 'hourglass', 'arctic-elf': 'snowflake', 'cavern-elf': 'eyeDark', 'seer-elf': 'seer', 'whisper-elf': 'ear', 'woodland-elf': 'woodland',
  'ancient-blooded-dwarf': 'ancientRune', 'death-warden-dwarf': 'skull', 'forge-dwarf': 'flame', 'rock-dwarf': 'rock', 'strong-blooded-dwarf': 'drop',
  'chameleon-gnome': 'palette', 'fey-touched-gnome': 'sparkle', 'sensate-gnome': 'scent', 'umbral-gnome': 'eyeDark', 'wellspring-gnome': 'spring',
  'charhide-goblin': 'flame', 'irongut-goblin': 'drumstick', 'razortooth-goblin': 'jaw', 'snow-goblin': 'snowflake', 'unbreakable-goblin': 'bone',
  'gutsy-halfling': 'heartShield', 'hillock-halfling': 'hillock', 'jinxed-halfling': 'brokenClover', 'nomadic-halfling': 'compass', 'twilight-halfling': 'moon', 'wildwood-halfling': 'trees',
  'cactus-leshy': 'cactus', 'fruit-leshy': 'fruit', 'fungus-leshy': 'mushroom', 'gourd-leshy': 'gourd', 'leaf-leshy': 'fallingLeaf', 'lotus-leshy': 'lotus', 'root-leshy': 'roots', 'seaweed-leshy': 'wave', 'vine-leshy': 'vine',
  'badlands-orc': 'sun', 'battle-ready-orc': 'shield', 'deep-orc': 'pick', 'grave-orc': 'skull', 'hold-scarred-orc': 'claws', 'rainfall-orc': 'rain', 'winter-orc': 'snowflake',
  aiuvarin: 'elf', dromaar: 'tusk', changeling: 'twoEyes', nephilim: 'halo',
  'keeper-jotunborn': 'ancientRune', 'plane-hopper-jotunborn': 'portalStep', 'sage-jotunborn': 'book', 'warrior-jotunborn': 'fist', 'weaver-jotunborn': 'loom',
  'hunter-automaton': 'paw', 'mage-automaton': 'crystalBall', 'sharpshooter-automaton': 'scope', 'warrior-automaton': 'robotFist', ardande: 'oak', talos: 'metalScales', reflection: 'mirror',
  // backgrounds
  aeronaut: 'airship', 'alkenstar-outlaw': 'pistols', 'alkenstar-sojourner': 'compass', alloysmith: 'ingot', 'anti-tech-activist': 'keyhole', 'arcane-revolutionary': 'standard', 'back-alley-doctor': 'bandage',
  'battle-mechanic': 'gears', 'battlefield-scrounger': 'cargo', cannoneer: 'cannon', 'circuit-judge': 'gavel', clockfighter: 'robotFist', 'clockwork-researcher': 'clockwork', codebreaker: 'padlock', 'combat-carpenter': 'saw',
  'combat-chaplain': 'holySymbol', 'concordance-scout': 'spyglass', conscript: 'brodie', 'crystal-healer': 'crystal', 'deep-sea-diver': 'divingHelmet', dendrologist: 'pineTree', deputy: 'handcuffs', farmsteader: 'cabin',
  'fire-warden': 'waterBucket', 'fireworks-performer': 'fireworks', 'goldhand-arms-dealer': 'bullets', gunsmith: 'musket', 'hired-killer': 'silverBullet', 'hounded-thief': 'runner', 'junk-collector': 'magnet', junker: 'trashCan',
  'martial-musician': 'drum', mechanic: 'mechanicGarage', 'medicinal-clocksmith': 'pocketWatch', 'plague-doctor': 'plagueDoctor', 'press-ganged-g-g': 'chain', printer: 'newspaper', quartermaster: 'crate', 'report-runner': 'envelope',
  'saloon-entertainer': 'saloon', sheriff: 'policeBadge', 'sky-rider': 'parachute', spotter: 'telescope', toymaker: 'puppet', undertaker: 'coffin', veteran: 'medal', 'wandering-preacher': 'dove', 'war-orphan': 'brokenHouse', 'waste-walker': 'gasMask',
  acolyte: 'candle', acrobat: 'hoop', 'animal-whisperer': 'paw', artisan: 'hammer', artist: 'brush', bandit: 'bandana', barkeep: 'mug', barrister: 'scales',
  'bounty-hunter': 'target', charlatan: 'mask', cook: 'pot', criminal: 'key', cultist: 'eyeTriangle', detective: 'magnifier', emissary: 'scroll', entertainer: 'masks',
  farmhand: 'wheat', 'field-medic': 'medic', 'fortune-teller': 'crystalBall', gambler: 'dice', gladiator: 'helmet', guard: 'spear', herbalist: 'mortar', hermit: 'lantern',
  hunter: 'bow', laborer: 'crate', 'martial-disciple': 'fist', merchant: 'coins', miner: 'pick', noble: 'crown', nomad: 'tent', prisoner: 'chain',
  'raised-by-belief': 'prayer', sailor: 'anchor', scholar: 'book', scout: 'spyglass', 'street-urchin': 'pouch', teacher: 'apple', tinker: 'gear', warrior: 'shield',
  // classes
  alchemist: 'flask', barbarian: 'axe', champion: 'griffinShield', investigator: 'magnifier', monk: 'fist', oracle: 'burningEye', sorcerer: 'glowingHands', swashbuckler: 'fencer',
  // Player Core 2 heritages and backgrounds
  dhampir: 'jaw', dragonblood: 'claws', duskwalker: 'skull',
  astrologer: 'moon', barber: 'medic', bookkeeper: 'scroll', courier: 'pouch', driver: 'speed', insurgent: 'flame', outrider: 'compass', pilgrim: 'prayer',
  refugee: 'tent', 'root-worker': 'roots', saboteur: 'gear', scavenger: 'crate', servant: 'mug', squire: 'helmet', 'tax-collector': 'coins', ward: 'crown',
  bard: 'lyre', cleric: 'sunPriest', druid: 'oak', fighter: 'sword', ranger: 'bow', rogue: 'hood', witch: 'cauldron', wizard: 'wizardHat',
  // Howl of the Wild ancestries and heritages
  'awakened-animal': 'animal',
  'coral-athamaru': 'coral', 'hopeful-athamaru': 'crown', 'kaleidoscopic-athamaru': 'palette', 'quilled-athamaru': 'porcupine',
  'climbing-animal': 'monkey', 'flying-animal': 'featherWing', 'running-animal': 'paw', 'swimming-animal': 'swimmer',
  'budding-speaker-centaur': 'sparkle', 'fleetwind-centaur': 'speed', 'ironhoof-centaur': 'hoof', 'mottle-coat-centaur': 'deerHead', 'ponygait-centaur': 'horseHead', 'stoutheart-centaur': 'heartShield',
  'abyssal-merfolk': 'anglerfish', 'carcharodon-merfolk': 'sharkFin', 'pelagic-merfolk': 'fishSchool', 'reef-merfolk': 'tropicalFish', 'sailfish-merfolk': 'sail',
  'ghost-bull-minotaur': 'ghost', 'glacier-cavern-minotaur': 'snowflake', 'littlehorn-minotaur': 'bullHorns', 'roaming-minotaur': 'compass', 'slabsoul-minotaur': 'stoneSlab', 'stalker-minotaur': 'maze',
  'breaker-surki': 'claws', 'elytron-surki': 'beetleWings', 'hardshell-surki': 'carapace', 'lantern-surki': 'lantern',
  // Starfinder heritages, backgrounds and classes without a glyph of their own (ancestry ones use the ancestry's)
  'sf-sand-roamer': 'sun', 'sf-tempering': 'compass', 'sf-kasath-survivalist': 'kasatha', 'sf-skitter-raised': 'skittermander',
  'sf-artist': 'brush', 'sf-athlete': 'hoop', 'sf-bounty-hunter': 'target', 'sf-brutaris-player': 'fist', 'sf-city-slicker': 'coins', 'sf-cleaner': 'mask',
  'sf-comedian': 'masks', 'sf-cook': 'pot', 'sf-corporate-agent': 'scroll', 'sf-cyberborn': 'chip', 'sf-detective': 'magnifier', 'sf-diplomat': 'speech',
  'sf-doctor': 'medic', 'sf-dream-prophet': 'crystalBall', 'sf-electrician': 'lightning', 'sf-emissary': 'planet', 'sf-gambler': 'dice', 'sf-gene-splicer': 'drop',
  'sf-grifter': 'mask', 'sf-hacker': 'chip', 'sf-icon': 'star', 'sf-laborer': 'crate', 'sf-miner': 'pick', 'sf-outlaw': 'bandana', 'sf-prisoner': 'chain',
  'sf-recluse': 'lantern', 'sf-scientist': 'flask', 'sf-smuggler': 'pouch', 'sf-socialite': 'crown', 'sf-space-pirate': 'anchor', 'sf-spacefarer': 'rocket',
  'sf-disciple': 'halo', 'sf-raised-by-belief': 'prayer', 'sf-timelost': 'hourglass',
  'sf-street-rat': 'pouch', 'sf-teacher': 'apple', 'sf-tech-support': 'gear', 'sf-trooper': 'helmet', 'sf-vidgamer': 'dice',
  // interface
  senses: 'eye', 'shield-ac': 'shieldAc', feat: 'star', combat: 'crossedSwords', exploring: 'campfire', social: 'speech',
};

for (const o of allSubclassOptions()) ICON_FOR[o.id] = o.icon;

/** Heritages without their own drawing use their ancestry's ("deep-rat" uses ratfolk). */
const art = (name: string) => ICON_ART[ICON_FOR[name] ?? name] ?? ICON_ART[{ rat: 'ratfolk' }[name.split('-').pop()!] ?? name.split('-').pop()!];
export const hasIcon = (name: string) => Boolean(art(name));

export function Icon({ name, size = 48 }: { name: string; size?: number }) {
  return (
    <svg viewBox="0 0 512 512" width={size} height={size} fill="currentColor" aria-hidden="true">
      {art(name) ? <path d={art(name)} /> : <circle cx="256" cy="256" r="160" />}
    </svg>
  );
}
