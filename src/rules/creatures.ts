// Creatures for the encounter builder: Monster Core (Pathfinder) and Alien Core (Starfinder).
// The lists come from scripts/import_creatures.py; full stat blocks stay on Archives of Nethys (url).
import { CREATURES as PF2E } from './pf2e-creatures';
import { CREATURES as SF2E } from './sf2e-creatures';
import type { SystemId } from './sources';

export interface Creature {
  name: string; level: number; rarity: 'common' | 'uncommon' | 'rare' | 'unique'; size: string; traits: string[];
  hp: number | null; ac: number | null; perception: number | null; fort: number | null; ref: number | null; will: number | null;
  speed: string; summary: string;
  /** Full stat block on Archives of Nethys; also the creature's id in saved encounters. */
  url: string;
  /** Full stat block, one line per entry (see scripts/import_creatures.py for the markers). */
  block: string;
}

export const CREATURE_BOOK: Record<SystemId, string> = { pf2e: 'Monster Core', sf2e: 'Alien Core' };

export const creaturesFor = (system: SystemId): Creature[] => (system === 'sf2e' ? SF2E : PF2E);

export const creatureByUrl = (system: SystemId, url: string | undefined) => (url ? creaturesFor(system).find((c) => c.url === url) : undefined);

/** Search by name or trait; every word must match. */
export function searchCreatures(system: SystemId, query: string, levels?: { min: number; max: number }): Creature[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return creaturesFor(system).filter((c) =>
    (!levels || (c.level >= levels.min && c.level <= levels.max))
    && words.every((w) => c.name.toLowerCase().includes(w) || c.traits.some((t) => t.toLowerCase().startsWith(w))));
}
