// Every game system the app can build characters for. The start screen lists these.
//
// To add a system later (Starfinder 2e is the plan): give it its own rules data and engine, plus
// an App component with its builder and character sheet, then add one entry here. Each system
// saves its characters under its own storage key and uses its own address (#<id>), so systems
// never mix.
import type { ComponentType } from 'react';
import { Pf2eApp, Sf2eApp } from '../Hub';
import { booksFor } from '../rules/sources';

export interface GameSystem {
  id: string;
  name: string;
  edition: string;
  /** One line for the start screen. */
  blurb: string;
  /** Name of a drawing in icons.tsx. */
  icon: string;
  App: ComponentType<{ onHome: () => void }>;
  /**
   * Licenses page entries. Every book whose rules text is in the app needs an ORC attribution line here
   * (title, © year, Paizo Inc., designers). When Starfinder 2e is added, list its books (Starfinder Player Core...)
   * the same way; the Paizo Community Use notice already covers the Starfinder name and setting.
   */
  credits: () => string[];
  /** Where the rules text comes from, for the thanks line. */
  dataSource?: { name: string; url: string };
}

export const SYSTEMS: GameSystem[] = [
  {
    id: 'pf2e', name: 'Pathfinder', edition: 'Second Edition', icon: 'emblemPf2e',
    blurb: 'Fantasy adventure. Build a hero with Player Core ancestries, classes, feats, spells and gear.',
    App: Pf2eApp,
    credits: () => [...booksFor('pf2e').filter((b) => b.loaded).map((b) => b.credit!),
      'Pathfinder GM Core © 2023, Paizo Inc. (starting wealth for characters above 1st level; encounter XP budgets; GM screen).',
      'Pathfinder Monster Core © 2024, Paizo Inc. (creatures in the encounter builder).'],
    dataSource: { name: 'Archives of Nethys', url: 'https://2e.aonprd.com' },
  },
  {
    id: 'sf2e', name: 'Starfinder', edition: 'Second Edition', icon: 'emblemSf2e',
    blurb: 'Science-fantasy adventure among the stars. Build a hero with Starfinder Player Core ancestries, classes, feats, spells and gear.',
    App: Sf2eApp,
    credits: () => [...booksFor('sf2e').filter((b) => b.loaded).map((b) => b.credit!),
      'Starting credits above 1st level follow the Pathfinder GM Core lump sums (1 gold piece = 10 credits).',
      'Starfinder GM Core © 2025, Paizo Inc. (GM screen).',
      'Starfinder Alien Core © 2025, Paizo Inc. (creatures in the encounter builder). Encounter XP budgets follow Pathfinder GM Core © 2023, Paizo Inc.'],
    dataSource: { name: 'Archives of Nethys (Starfinder)', url: 'https://2e.aonsrd.com' },
  },
];

/** The system named by the address (#pf2e or #pf2e/sheet), if any. "#sheet" is from older versions. */
export function systemFromHash(hash: string): GameSystem | undefined {
  if (hash === '#sheet') return SYSTEMS[0]; // older versions' sheet address
  const id = hash.replace(/^#/, '').split('/')[0];
  return SYSTEMS.find((s) => s.id === id);
}
