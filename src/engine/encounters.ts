// Encounter XP budgets (GM Core, "Building Encounters"; same math in Starfinder 2e).
// The table is for a party of 4; each extra or missing character adds or removes the character adjustment.

export type Threat = 'trivial' | 'low' | 'moderate' | 'severe' | 'extreme';

export const THREATS: { id: Threat; name: string; budget: number; perCharacter: number; blurb: string }[] = [
  { id: 'trivial', name: 'Trivial', budget: 40, perCharacter: 10, blurb: 'A warm-up. The party should win without spending resources.' },
  { id: 'low', name: 'Low', budget: 60, perCharacter: 20, blurb: 'A real fight, but the party should win, using a few resources.' },
  { id: 'moderate', name: 'Moderate', budget: 80, perCharacter: 20, blurb: 'A serious challenge. Most fights in an adventure.' },
  { id: 'severe', name: 'Severe', budget: 120, perCharacter: 30, blurb: 'Hardest fight that is still fair. A boss for a well-prepared party.' },
  { id: 'extreme', name: 'Extreme', budget: 160, perCharacter: 40, blurb: 'Could easily kill characters. A climactic fight against a far stronger foe.' },
];

/** XP budget for a threat level and party size (never below 0). */
export function budgetFor(threat: Threat, partySize: number): number {
  const t = THREATS.find((x) => x.id === threat)!;
  return Math.max(0, t.budget + (partySize - 4) * t.perCharacter);
}

/** How much XP one creature is worth, by its level compared to the party's level. */
export const CREATURE_XP: { diff: number; xp: number }[] = [
  { diff: -4, xp: 10 }, { diff: -3, xp: 15 }, { diff: -2, xp: 20 }, { diff: -1, xp: 30 }, { diff: 0, xp: 40 },
  { diff: 1, xp: 60 }, { diff: 2, xp: 80 }, { diff: 3, xp: 120 }, { diff: 4, xp: 160 },
];

/** The same with proficiency without level (GM Core, "Creature XP (No Level)"): a wider range of levels works. */
export const CREATURE_XP_NO_LEVEL: { diff: number; xp: number }[] = [
  { diff: -7, xp: 9 }, { diff: -6, xp: 12 }, { diff: -5, xp: 14 }, { diff: -4, xp: 18 }, { diff: -3, xp: 21 }, { diff: -2, xp: 26 }, { diff: -1, xp: 32 }, { diff: 0, xp: 40 },
  { diff: 1, xp: 48 }, { diff: 2, xp: 60 }, { diff: 3, xp: 72 }, { diff: 4, xp: 90 }, { diff: 5, xp: 108 }, { diff: 6, xp: 135 }, { diff: 7, xp: 160 },
];
const xpTable = (noLevel?: boolean) => (noLevel ? CREATURE_XP_NO_LEVEL : CREATURE_XP);
/** How far from the party's level a creature can be and still give XP. */
export const xpRange = (noLevel?: boolean) => (noLevel ? 7 : 4);

/** A creature's numbers with proficiency without level: its level comes off everything that includes proficiency. */
export function withoutLevel<T extends { level: number; ac: number | null; perception: number | null; fort: number | null; ref: number | null; will: number | null }>(c: T): T {
  const n = Math.max(0, c.level);
  const less = (v: number | null) => (v === null ? null : v - n);
  return { ...c, ac: less(c.ac), perception: less(c.perception), fort: less(c.fort), ref: less(c.ref), will: less(c.will) };
}

/** GM Core suggests treating level 0 characters as level -1 when building fights for them. */
export const fightLevel = (partyLevel: number) => (partyLevel < 1 ? -1 : partyLevel);

/** Creatures that fit this party: level, XP, and the role GM Core gives them. Levels below -1 are left out. */
export function creatureXpFor(partyLevel: number, noLevel?: boolean) {
  return xpTable(noLevel).map(({ diff, xp }) => ({ level: fightLevel(partyLevel) + diff, diff, xp, role: noLevel ? '' : roleFor(diff) })).filter((x) => x.level >= -1);
}

function roleFor(diff: number): string {
  if (diff <= -3) return 'Low-threat lackey';
  if (diff <= -1) return 'Standard lackey';
  if (diff === 0) return 'Standard creature';
  if (diff <= 2) return 'Low/moderate boss';
  if (diff === 3) return 'Severe boss';
  return 'Extreme boss';
}

export const MIN_PARTY = 1, MAX_PARTY = 10, MIN_LEVEL = 1, MAX_LEVEL = 20;

/** XP for one creature of this level against this party, or undefined when it is outside the table (too many levels away). */
export function creatureXp(level: number, partyLevel: number, noLevel?: boolean): number | undefined {
  return xpTable(noLevel).find((x) => x.diff === level - fightLevel(partyLevel))?.xp;
}

/** A creature in an encounter. `ref` is the Archives of Nethys address of a book creature; custom creatures have none. */
export interface EncounterCreature { id: string; name: string; level: number; count: number; ref?: string; /** Custom creatures: maximum HP, for the tracker. */ hp?: number }

/** Total XP of everything in the encounter (creatures outside the table count 0). */
export function encounterXp(creatures: EncounterCreature[], partyLevel: number, noLevel?: boolean): number {
  return creatures.reduce((sum, c) => sum + (creatureXp(c.level, partyLevel, noLevel) ?? 0) * c.count, 0);
}

/** The hardest threat level this much XP reaches; below the Low budget it is Trivial. */
export function threatReached(xp: number, partySize: number): Threat {
  let reached: Threat = 'trivial';
  for (const t of THREATS) if (t.id !== 'trivial' && xp >= budgetFor(t.id, partySize)) reached = t.id;
  return reached;
}
