// What the GM screen (GM Tools) shows. Tables come from gm-data.ts (Archives of Nethys); the short reminders are
// summed up from Player Core and GM Core, with a link to the full rules on every panel.
import { gmTables, type GmTable } from './gm-data';
import type { SystemId } from './sources';

export const GM_TABS = [
  { id: 'dcs', name: 'DCs & skills' },
  { id: 'combat', name: 'Combat' },
  { id: 'explore', name: 'Exploration' },
  { id: 'world', name: 'Environment' },
  { id: 'rewards', name: 'XP & treasure' },
] as const;
export type GmTab = (typeof GM_TABS)[number]['id'];

export type GmPart =
  /** Label and rule. `dc` makes the label's flat check rollable. */
  | { facts: { label: string; text: string; dc?: number }[] }
  | { table: Pick<GmTable, 'head' | 'rows'>; /** Rows for the party's level light up (first column is a level). */ byLevel?: boolean }
  | { text: string }
  /** Pieces with their own controls, drawn in GmScreen.tsx. */
  | { tool: 'dc' | 'fall' | 'budget' | 'creatureXp' | 'treasure' };

export interface GmPanel { id: string; title: string; tab: GmTab; url: string; parts: GmPart[]; /** More words the search should find it by. */ also?: string }

/** The panels "My screen" starts with, until the GM picks their own. */
export const PINNED = ['dc', 'simple', 'flat', 'dying', 'cover', 'detect', 'checks', 'initiative', 'fall'];

const f = (label: string, text: string, dc?: number) => ({ label, text, ...(dc && { dc }) });

export function gmPanels(system: SystemId): GmPanel[] {
  const sf = system === 'sf2e';
  const t = gmTables[system];
  /** Address of a rules page: Pathfinder's number, Starfinder's page name. */
  const rule = (pf: number, page: string) => (sf ? `https://2e.aonsrd.com/rules/${page}` : `/Rules.aspx?ID=${pf}`);
  const panels: (GmPanel | false)[] = [
    // ---------- DCs and skills ----------
    { id: 'dc', tab: 'dcs', title: 'Find a DC', url: t.levelDc.url, also: 'difficulty class level rarity uncommon rare unique', parts: [{ tool: 'dc' }] },
    { id: 'simple', tab: 'dcs', title: 'Simple DCs', url: t.simpleDc.url, parts: [
      { table: t.simpleDc }, { text: "For tasks with no level. Pick the rank that fits the task, not the character's rank." }] },
    { id: 'checks', tab: 'dcs', title: 'Common checks', url: sf ? 'https://2e.aonsrd.com/rules/702-difficulty-classes' : '/Rules.aspx?ID=2627', also: 'athletics acrobatics stealth deception diplomacy intimidation thievery perception', parts: [{ facts: [
      f('Aid', 'DC 15. Critical success +2 (+3 master, +4 legendary), success +1, critical failure –1.'),
      f('Long Jump', 'Athletics DC 15 as a base.'),
      f('High Jump', 'Athletics DC 30.'),
      f('Grapple, Reposition, Shove', "Athletics against the target's Fortitude DC."),
      f('Trip, Disarm, Tumble Through', "Against the target's Reflex DC."),
      f('Demoralize, Coerce, Make an Impression', "Against the target's Will DC."),
      f('Lie, Feint, Create a Diversion', "Deception against the target's Perception DC."),
      f('Hide, Sneak', "Stealth against each observer's Perception DC."),
      f('Escape', "Unarmed attack, Acrobatics or Athletics against the grabber's Athletics DC, or the effect's DC."),
      f('Stabilize the dying', 'Administer First Aid: Medicine DC 15 + dying value.'),
    ] }] },
    { id: 'treat', tab: 'dcs', title: 'Treat Wounds', url: sf ? 'https://2e.aonsrd.com/actions/89-treat-wounds' : '/Actions.aspx?ID=2399', also: 'medicine heal healing', parts: [
      { table: { head: ['Medicine rank', 'DC', 'Success', 'Critical'], rows: [['Trained', '15', '2d8', '4d8'], ['Expert', '20', '2d8+10', '4d8+10'], ['Master', '30', '2d8+30', '4d8+30'], ['Legendary', '40', '2d8+50', '4d8+50']] } },
      { text: 'Takes 10 minutes, then 1 hour before the same patient can be treated again (counted from the start). Treating for a full hour doubles the healing. A success also ends the wounded condition. Critical failure: 1d8 damage.' }] },
    { id: 'recall', tab: 'dcs', title: 'Recall Knowledge about creatures', url: t.creatureId.url, also: 'identify monster', parts: [
      { text: `Use the DC for the creature's level, adjusted for rarity. A fitting Lore is easy or very easy. Success: one of its best-known traits. Critical success: something subtler too, like a weakness.` }, { table: t.creatureId }] },
    { id: 'levels', tab: 'dcs', title: 'DCs by level', url: t.levelDc.url, parts: [{ table: t.levelDc, byLevel: true }] },
    { id: 'ranks', tab: 'dcs', title: 'DCs by spell rank', url: t.spellDc.url, also: 'identify magic learn a spell', parts: [{ table: t.spellDc }] },
    { id: 'adjust', tab: 'dcs', title: 'Adjusting a DC', url: t.adjust.url, also: 'easy hard', parts: [{ table: t.adjust }] },

    // ---------- Combat ----------
    { id: 'initiative', tab: 'combat', title: 'Starting a fight', url: rule(2423, '472-step-1-roll-initiative'), also: 'initiative surprise ambush', parts: [{ facts: [
      f('Roll', 'Usually Perception. Stealth when Avoiding Notice, or another skill that fits what they were doing.'),
      f('Ties', 'An enemy goes before a PC. Tied players choose.'),
      f('Sneaking up', "Compare the Stealth roll to each enemy's Perception DC. Meet or beat it and you start undetected by them."),
      f('Asleep', '–4 status penalty to Perception, and rolling initiative does not wake you.'),
    ] }] },
    { id: 'degrees', tab: 'combat', title: 'Degrees of success', url: rule(2286, '334-step-4-degrees-of-success'), also: 'critical natural 20 natural 1 basic save', parts: [{ facts: [
      f('Critical success', 'Beat the DC by 10 or more.'), f('Critical failure', 'Miss the DC by 10 or more.'),
      f('Natural 20 or 1', 'One degree better or one degree worse.'),
      f('Basic save', 'Critical success: no damage. Success: half. Failure: full. Critical failure: double.'),
    ] }] },
    { id: 'flat', tab: 'combat', title: 'Flat checks', url: rule(2414, '463-detecting-creatures'), also: 'miss chance persistent damage', parts: [{ facts: [
      f('Concealed target', 'DC 5', 5), f('Hidden target', 'DC 11', 11),
      f('Undetected target', 'DC 11, rolled in secret, after guessing the square', 11),
      f('Persistent damage ends', 'DC 15 after taking it (DC 10 with very fitting help)', 15),
      f('Manipulate action while grabbed', 'DC 5', 5), f('Auditory action while deafened', 'DC 5', 5),
      f('Casting while stupefied', 'DC 5 + stupefied value'),
      ...(sf ? [f('Glitching', 'DC 5 + glitching value')] : []),
      f('Recovery check', 'DC 10 + dying value'),
    ] }] },
    { id: 'dying', tab: 'combat', title: 'Dying and recovery', url: rule(2325, '373-dying'), also: 'death wounded doomed unconscious knocked out hero points massive damage', parts: [{ facts: [
      f('Reaching 0 HP', 'Gain dying 1, or dying 2 from a critical hit or your own critical failure. Add your wounded value. Nonlethal damage only knocks you out.'),
      f('Turn order', "Your initiative moves to just before the creature's turn that dropped you."),
      f('Recovery check', 'Each turn, flat check DC 10 + dying value. Critical success –2, success –1, failure +1, critical failure +2.'),
      f('Damage while dying', '+1 dying, or +2 from a critical hit or critical failure.'),
      f('Death', 'At dying 4 (lower if doomed), or from one blow of at least double your maximum HP.'),
      f('No longer dying', 'Gain wounded 1, or raise wounded by 1. Any healing wakes you up.'),
      f('Hero Points', 'Spend all of them (at least 1) to stop dying at 0 HP, without becoming wounded.'),
    ] }] },
    { id: 'cover', tab: 'combat', title: 'Cover', url: rule(2372, '420-cover'), also: 'take cover', parts: [
      { table: { head: ['Cover', 'Bonus', 'Can Hide'], rows: [['Lesser', '+1 AC', 'No'], ['Standard', '+2 AC, Reflex, Stealth', 'Yes'], ['Greater', '+4 AC, Reflex, Stealth', 'Yes']] } },
      { text: 'Draw a line between the centers of the two spaces. Through a creature: lesser. Through terrain or an object: standard. Reflex bonuses count against area effects.' }] },
    { id: 'detect', tab: 'combat', title: 'Seeing and hiding', url: rule(2414, '463-detecting-creatures'), also: 'stealth invisible concealed senses detection', parts: [{ facts: [
      f('Observed', 'Seen clearly. Target as normal.'),
      f('Concealed', 'In mist or dim light. DC 5 flat check to target.'),
      f('Hidden', 'Its space is known. You are off-guard to it, and need a DC 11 flat check to target it.'),
      f('Undetected', 'Its space is not known. You are off-guard to it. Guess a square, then attack as if hidden, rolled in secret.'),
      f('Unnoticed', 'You have no idea it is there.'),
      f('Invisible', 'Undetected to sight. If it was observed when it vanished, it starts hidden.'),
      f('Seek', 'Success: undetected becomes hidden, hidden becomes observed. Critical success: observed.'),
    ] }] },
    { id: 'light', tab: 'combat', title: 'Light and vision', url: rule(2401, '450-light'), also: 'darkness dim bright darkvision low-light', parts: [{ facts: [
      f('Light sources', 'Bright light to the listed radius, dim light to double that.'),
      f('Dim light', 'Creatures are concealed, unless you have low-light vision or darkvision.'),
      f('Darkness', 'Without darkvision you are blinded, and creatures in it are hidden or undetected.'),
    ] }] },
    { id: 'attacks', tab: 'combat', title: 'Attack penalties', url: t.map.url, also: 'multiple attack penalty map range flanking off-guard', parts: [{ table: t.map }, { facts: [
      f('Range', '–2 for each range increment past the first, up to six increments.'),
      f('Flanking', 'Allies on opposite sides, both able to attack in melee. The target is off-guard (–2 AC) to them.'),
      f('Prone', 'Off-guard and –2 to attack rolls. Can only Crawl or Stand.'),
    ] }] },
    { id: 'fall', tab: 'combat', title: 'Falling', url: rule(2352, '400-falling'), also: 'fall damage', parts: [{ tool: 'fall' }, { facts: [
      f('Landing on a creature', 'It makes a DC 15 Reflex save. Critical success: none. Success: a quarter of your damage. Failure: half. Critical failure: all of it.'),
      f('Speed', 'About 500 feet in the first round, then 1,500 feet a round.'),
    ] }] },
    { id: 'air', tab: 'combat', title: 'Drowning and suffocating', url: rule(2439, '488-drowning-and-suffocating'), also: 'water breath underwater vacuum', parts: [{ facts: [
      f('Holding breath', '5 + CON rounds. Lose 1 each turn, or 2 if you attacked or cast a spell. Being critically hit costs 1 more. Speaking uses it all.'),
      f('Out of air', 'Unconscious. Each turn, DC 20 Fortitude: failure 1d10 damage, critical failure death. Each later check is +5 DC and +1d10.'),
    ] }] },
    { id: 'size', tab: 'combat', title: 'Size and reach', url: t.size.url, also: 'space large huge tiny', parts: [{ table: t.size }] },
    sf && { id: 'zerog', tab: 'combat', title: 'Fighting in zero gravity', url: 'https://2e.aonsrd.com/rules/637-zero-gravity-combat', also: 'space untethered push off vacuum', parts: [{ facts: [
      f('Everyone', 'Clumsy 1, off-guard and untethered, unless they have a way to move.'),
      f('Untethered', 'No move actions unless they work here. Drift 5 feet in your last direction at the end of your turn. Push Off to change direction.'),
      f('Flying', 'Wings do not work without the cosmic trait. Jetpacks, thrusters and flight spells do.'),
      f('Lifting and throwing', 'Carry 10 times as much, and thrown weapons go 10 times as far.'),
    ] }] },

    // ---------- Exploration ----------
    { id: 'travel', tab: 'explore', title: 'Travel speed', url: t.travel.url, also: 'overland miles', parts: [{ table: t.travel }, { text: 'Difficult terrain halves this. Greater difficult terrain cuts it to a third.' }] },
    { id: 'terrain', tab: 'explore', title: 'Terrain', url: rule(2365, '413-terrain'), also: 'difficult hazardous uneven narrow', parts: [{ facts: [
      f('Difficult', '+5 feet of movement per square. No Stepping into it.'), f('Greater difficult', '+10 feet of movement per square.'),
      f('Hazardous', 'Deals damage as you move through it.'), f('Narrow or uneven', 'Balance to cross it. You are off-guard on it.'),
      f('Crowd', 'Difficult terrain, or greater difficult if packed. Diplomacy, Intimidation or Performance can part it.'),
    ] }] },
    { id: 'traps', tab: 'explore', title: 'Traps and hazards', url: rule(2847, '962-detecting-a-hazard'), also: 'disable detect search find', parts: [{ facts: [
      f('Finding one', "Roll a secret Perception check for each PC against the hazard's Stealth DC."),
      f('Listed with a rank', 'Only someone Searching, with that Perception rank or better, gets a check.'),
      f('Detect magic', 'Finds magical hazards that list no rank, but not how to stop them.'),
      f('Disabling', '2 actions, using the listed skill and DC. A critical failure sets it off.'),
    ] }] },
    { id: 'rest', tab: 'explore', title: 'Rest and watches', url: t.watches.url, also: 'sleep camp daily preparations fatigued', parts: [{ table: t.watches }, { facts: [
      f("A night's rest", '8 hours heals CON (at least 1) × level. Preparing for the day takes about 1 hour more.'),
      f('Too long awake', 'Fatigued after 16 hours without rest. Sleeping in armor also leaves you fatigued.'),
    ] }] },
    { id: 'food', tab: 'explore', title: 'Hunger and thirst', url: rule(2603, '678-starvation-and-thirst'), also: 'starvation food water', parts: [{ facts: [
      f('Without either', 'Fatigued until you eat and drink.'), f('No water', 'After CON + 1 days, 1d4 damage each hour.'), f('No food', 'After CON + 1 days, 1 damage each day.'),
      f('Healing', 'This damage cannot be healed until they drink or eat.'),
    ] }] },
    sf && { id: 'starship', tab: 'explore', title: 'Starship travel', url: gmTables.sf2e.starship.url, also: 'drift space absalom', parts: [{ table: gmTables.sf2e.starship }] },
    sf && { id: 'suit', tab: 'explore', title: 'Environmental protections', url: 'https://2e.aonsrd.com/rules/677-environmental-protections', also: 'armor vacuum breathe', parts: [
      { text: "Modern armor lets its wearer breathe and survive in space, underwater, and in thick or thin air, for a number of days equal to the armor's level (at least 1). It doesn't stop other inhaled threats, such as smoke." }] },

    // ---------- Environment ----------
    { id: 'damage', tab: 'world', title: 'Environmental damage', url: t.environment.url, also: 'lava fire weather', parts: [{ table: t.environment }] },
    { id: 'temperature', tab: 'world', title: 'Temperature', url: t.temperature.url, also: 'cold heat weather', parts: [{ table: t.temperature }, { text: '* 15°F lower in high humidity. Fatigue is how long people can travel before becoming fatigued.' }] },
    { id: 'structures', tab: 'world', title: sf ? 'Doors, walls and fences' : 'Doors, walls and gates', url: t.structures.url, also: 'hardness climb hp broken threshold', parts: [{ table: t.structures }] },
    { id: 'force', tab: 'world', title: 'Forcing things open', url: t.forceOpen.url, also: 'force open lock stuck athletics', parts: [{ table: t.forceOpen }, { text: 'If it is locked, use the DC of the lock + 5. No crowbar: –2.' }] },
    !sf && { id: 'materials', tab: 'world', title: 'Objects and materials', url: gmTables.pf2e.materials.url, also: 'hardness hp broken threshold break', parts: [{ table: gmTables.pf2e.materials }] },
    { id: 'weather', tab: 'world', title: 'Wind', url: rule(2821, '921-wind'), also: 'weather storm flying', parts: [{ facts: [
      f('Strong wind', 'Penalty to hearing and to physical ranged attacks. It puts out handheld flames.'),
      f('Flying in it', 'Difficult or greater difficult terrain. In strong wind, Maneuver in Flight to move.'),
      f('On foot', 'The strongest winds need an Athletics check to move. Critical failure: knocked back and prone.'),
    ] }] },
    sf && { id: 'gravity', tab: 'world', title: 'Gravity', url: 'https://2e.aonsrd.com/rules/923-gravity', also: 'zero-g high low', parts: [{ facts: [
      f('High', 'Bulk doubles. Half Speed and jumps. Ranged attacks reach three increments. Falling deals damage equal to the distance.'),
      f('Extreme', 'As high, plus minor to moderate bludgeoning damage each minute.'),
      f('Low', 'Bulk halves. Jumps double. Ranged attacks reach twelve increments. No damage for the first 10 feet of a fall, then a quarter.'),
      f('Zero', 'Clumsy 1, off-guard and untethered. Lift 10 times as much.'),
    ] }] },
    sf && { id: 'atmosphere', tab: 'world', title: 'Vacuum and air', url: 'https://2e.aonsrd.com/rules/906-vacuum', also: 'space decompression atmosphere toxic corrosive airlock', parts: [{ facts: [
      f('Vacuum', 'No air, no gravity, no sound. Minor bludgeoning damage each minute.'),
      f('Decompression', 'Moderate bludgeoning damage, and suffocating at once: no holding your breath.'),
      f('Corrosive air', 'Minor to moderate acid damage each minute.'), f('Toxic air', 'Typically minor poison damage each minute.'),
      f('Thick air', 'Fortitude save every hour or sickened (usually 1).'),
      f('Thin air', 'Fatigued after a few hours. If severe, Fortitude save every hour or drained (usually 1).'),
    ] }] },
    sf && { id: 'radiation', tab: 'world', title: 'Radiation', url: 'https://2e.aonsrd.com/rules/930-radiation', also: 'sickness glitching', parts: [{ facts: [
      f('On people', 'Radiation sickness, a disease: mild, severe, extreme or incredible.'),
      f('On technology', 'Nothing at low levels. Stronger radiation makes tech glitching while exposed. The strongest shuts it off, and it stays glitching until repaired.'),
    ] }] },

    // ---------- XP and treasure ----------
    { id: 'budget', tab: 'rewards', title: 'Encounter budget', url: rule(2717, '793-xp-budget'), also: 'threat trivial low moderate severe extreme xp', parts: [{ tool: 'budget' }] },
    { id: 'creatures', tab: 'rewards', title: 'XP for creatures and hazards', url: t.budgetRoles.url, also: 'award trap level', parts: [{ tool: 'creatureXp' }] },
    { id: 'story', tab: 'rewards', title: 'XP for accomplishments', url: t.accomplishments.url, also: 'goal quest level up', parts: [{ table: t.accomplishments }, { text: '* Usually earns a Hero Point too. Every PC gets the full award. Level up at 1,000 XP.' }] },
    { id: 'hero', tab: 'rewards', title: 'Hero Points', url: rule(2654, '729-hero-points'), parts: [{ facts: [
      f('Give', '1 to each player at the start of a session, then about 1 an hour for heroic moments.'), f('Limit', '3 at a time. Leftovers are lost when the session ends.'),
      f('Spend 1', 'Reroll a check and use the second result.'), f('Spend all', 'Avoid death when dying would increase.'),
    ] }] },
    { id: 'treasure', tab: 'rewards', title: 'Treasure for this level', url: t.treasure.url, also: 'loot gold credits items', parts: [{ tool: 'treasure' }] },
    { id: 'income', tab: 'rewards', title: sf ? 'Earn Income (credits per day)' : 'Earn Income (per day)', url: t.income.url, also: 'downtime job work money', parts: [{ table: { head: t.income.head, rows: t.income.rows.map((row) => row.map((c) => c.replace(/ credits?$/, '').replace(/ \(critical.*/, ' crit'))) }, byLevel: true }, { text: 'A critical success pays as one task level higher. A critical failure pays nothing.' }] },
    { id: 'living', tab: 'rewards', title: 'Cost of living', url: t.living.url, also: 'downtime inn', parts: [{ table: t.living }, ...(sf ? [] : [{ text: '* Or Subsist with Society or Survival for free.' }])] },
  ];
  return panels.filter((p) => p !== false);
}

/** Everything written on a panel, for the search box. */
export function panelText(p: GmPanel): string {
  const words = p.parts.map((x) => ('facts' in x ? x.facts.map((y) => `${y.label} ${y.text}`).join(' ') : 'table' in x ? [x.table.head, ...x.table.rows].flat().join(' ') : 'text' in x ? x.text : ''));
  return [p.title, p.also, ...words].join(' ').toLowerCase();
}
