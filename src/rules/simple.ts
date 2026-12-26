// Plain-word explanations for the sheet's Simple tab. Each one sums up the action or skill in a sentence;
// the full rules open when it is tapped. Actions without an entry here use the start of their own rules text.

/** What each skill is for, with an icon. */
export const SKILL_HINTS: Record<string, { icon: string; text: string }> = {
  Acrobatics: { icon: 'hoop', text: 'Keep your balance, tumble past enemies' },
  Arcana: { icon: 'staff', text: 'Know about magic, dragons and constructs' },
  Athletics: { icon: 'fist', text: 'Climb, swim, jump, grab, shove' },
  Computers: { icon: 'chip', text: 'Hack and use computers' },
  Crafting: { icon: 'hammer', text: 'Repair and build things' },
  Deception: { icon: 'mask', text: 'Lie, disguise yourself, trick people' },
  Diplomacy: { icon: 'speech', text: 'Make friends and ask for favors' },
  Intimidation: { icon: 'skull', text: 'Scare or threaten someone' },
  Medicine: { icon: 'medic', text: 'Treat wounds, stop bleeding' },
  Nature: { icon: 'oak', text: 'Know about animals, plants and weather' },
  Occultism: { icon: 'eye', text: 'Know about spirits and strange mysteries' },
  Performance: { icon: 'lyre', text: 'Sing, dance, act or tell stories' },
  Piloting: { icon: 'rocket', text: 'Drive vehicles and fly ships' },
  Religion: { icon: 'prayer', text: 'Know about gods, undead and holy magic' },
  Society: { icon: 'crown', text: 'Know about cities, laws and history' },
  Stealth: { icon: 'hood', text: 'Hide and sneak around' },
  Survival: { icon: 'campfire', text: 'Follow tracks, find food and shelter' },
  Thievery: { icon: 'key', text: 'Pick locks and pockets, disarm traps' },
};

/** Class actions and common feats in one plain sentence, by action name. */
export const ACTION_HINTS: Record<string, string> = {
  // Everyone
  'Shield Block': 'With your shield raised, let it take some of the damage from a weapon or claw hit.',
  // Pathfinder classes
  'Quick Alchemy': 'Use up a versatile vial to make a bomb, elixir or other item right now.',
  Rage: 'Hit harder in melee and gain temporary Hit Points. Lasts 1 minute.',
  'Quick-Tempered': 'When a fight starts, Rage right away for free. Not in heavy armor.',
  'Reactive Strike': 'Attack an enemy within reach who moves, shoots or uses its hands for something tricky.',
  'Sudden Charge': 'Move twice, then attack if an enemy is in reach.',
  'Vicious Swing': 'One big melee attack with an extra damage die. It counts as two attacks.',
  'Devise a Stratagem': 'Roll a d20 before you attack one enemy, then decide how to use that roll.',
  'Clue In': 'Help someone with a check about a mystery you are investigating.',
  'Quick Tincture': 'Use up a versatile vial to make an elixir or tool right now.',
  'Expeditious Inspection': 'Quickly look around, read someone, or remember something useful.',
  'Flurry of Blows': 'Make two unarmed attacks for a single action. Once per turn.',
  'Hunt Prey': 'Pick one enemy to hunt. You are better at finding and tracking it.',
  'Confident Finisher': 'A finishing attack. Even if you miss, you still deal some damage.',
  'Opportune Riposte': 'When an enemy badly misses you, hit back or try to disarm it.',
  'Drain Bonded Item': 'Once a day, cast a spell you already used today again.',
  'Debilitating Strike': 'When you hit an off-guard enemy, also slow or weaken it.',
  'Flash of Grandeur': 'When an enemy near you hurts an ally, reduce the damage and light the enemy up.',
  'Retributive Strike': 'When an enemy near you hurts an ally, reduce the damage and strike back if you can reach.',
  'Liberating Step': 'When an enemy near you hurts or grabs an ally, reduce the damage and help them break free.',
  'Glimpse of Redemption': 'When an enemy near you hurts an ally, make it choose: hold back, or have its attack weakened.',
  'Selfish Shield': 'When an enemy near you hurts you, take less damage.',
  'Destructive Vengeance': 'When an enemy near you hurts you, take a bit more damage to hurt it back.',
  'Iron Command': 'When an enemy near you hurts you, order it to kneel or take damage.',
  // Starfinder classes
  "Get 'Em": 'Pick an enemy. You and your allies are better at hitting it until your next turn.',
  'Into Position!': 'Pick an enemy. Allies near it can move right away.',
  'Coordinate Ambush': 'Help a hidden ally catch an enemy off guard.',
  'Ready Arms!': 'You and allies nearby can draw or swap weapons for free.',
  'Dance Partner!': 'You move, and an ally close to you can move too.',
  'Digital Assessment!': 'Look up a creature to learn what you know about it.',
  'Keep on Keeping On!': 'Pick an ally. The next healing they get is bigger.',
  'Transfer Vitality': 'Heal yourself or a bonded ally with points from your vitality network.',
  Aim: 'Aim at one enemy. Your ranged attacks against it deal more damage this turn.',
  Sabotage: 'Use Computers to disrupt a tech enemy or device close to you.',
  Attune: 'Switch to photon or graviton, and bring out your solar powers.',
  'Nimbus Surge': 'Attack an enemy within reach who moves, shoots or uses its hands for something tricky.',
  'Warp Reality': 'Create your quantum field, a zone where your class powers work.',
  'Quantum Pulse': 'When a fight starts, create your quantum field for free.',
};
