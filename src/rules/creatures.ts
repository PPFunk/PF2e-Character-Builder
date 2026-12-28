// Creatures for the encounter builder: Monster Core (Pathfinder) and Alien Core (Starfinder).
// The lists come from scripts/import_creatures.py; full stat blocks stay on Archives of Nethys (url).
import { CREATURES as PF2E, GLOSSARY as PF2E_GLOSSARY } from './pf2e-creatures';
import { CREATURES as SF2E, GLOSSARY as SF2E_GLOSSARY } from './sf2e-creatures';
import type { SystemId } from './sources';

export interface Creature {
  name: string; level: number; rarity: 'common' | 'uncommon' | 'rare' | 'unique'; size: string; traits: string[];
  /** Trait name -> its glossary address, for the trait pop-ups. */
  traitLinks: Record<string, string>;
  hp: number | null; ac: number | null; perception: number | null; fort: number | null; ref: number | null; will: number | null;
  speed: string; summary: string;
  /** Book it comes from: Monster Core, NPC Core, Alien Core. */
  book: string;
  /** Full stat block on Archives of Nethys; also the creature's id in saved encounters. */
  url: string;
  /** Full stat block, one line per entry (see scripts/import_creatures.py for the markers; {{text|address}} is a tappable link). */
  block: string;
}

export const CREATURE_BOOK: Record<SystemId, string> = { pf2e: 'Monster Core', sf2e: 'Alien Core' };
/** Every creature book loaded for a game. */
export const CREATURE_BOOKS: Record<SystemId, string[]> = { pf2e: ['Monster Core', 'NPC Core'], sf2e: ['Alien Core'] };

export const creaturesFor = (system: SystemId): Creature[] => (system === 'sf2e' ? SF2E : PF2E);

export const creatureByUrl = (system: SystemId, url: string | undefined) => (url ? creaturesFor(system).find((c) => c.url === url) : undefined);

/** Search by name or trait; every word must match. */
export function searchCreatures(system: SystemId, query: string, levels?: { min: number; max: number }, book?: string): Creature[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return creaturesFor(system).filter((c) =>
    (!book || c.book === book)
    && (!levels || (c.level >= levels.min && c.level <= levels.max))
    && words.every((w) => c.name.toLowerCase().includes(w) || c.traits.some((t) => t.toLowerCase().startsWith(w))));
}

/** A linked trait, spell, item, ability or condition, with a short text for its pop-up. */
export interface GlossaryEntry {
  name: string; kind: string; text: string; url: string;
  /** Spells and rituals: what casting costs ("Two Actions", "Single Action to Three Actions", "10 minutes"). */
  actions?: string;
}

export const glossaryFor = (system: SystemId): Record<string, GlossaryEntry> => (system === 'sf2e' ? SF2E_GLOSSARY : PF2E_GLOSSARY);
