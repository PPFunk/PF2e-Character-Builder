// Every game system the app can build characters for. The start screen lists these.
//
// To add a system later (Starfinder 2e is the plan): give it its own rules data and engine, plus
// an App component with its builder and character sheet, then add one entry here. Each system
// saves its characters under its own storage key and uses its own address (#<id>), so systems
// never mix.
import type { ComponentType } from 'react';
import { Pf2eApp } from '../Hub';

export interface GameSystem {
  id: string;
  name: string;
  edition: string;
  /** One line for the start screen. */
  blurb: string;
  /** Name of a drawing in icons.tsx. */
  icon: string;
  App: ComponentType<{ onHome: () => void }>;
}

export const SYSTEMS: GameSystem[] = [
  {
    id: 'pf2e', name: 'Pathfinder', edition: 'Second Edition', icon: 'emblemPf2e',
    blurb: 'Fantasy adventure. Build a hero with Player Core ancestries, classes, feats, spells and gear.',
    App: Pf2eApp,
  },
];

/** The system named by the address (#pf2e or #pf2e/sheet), if any. "#sheet" is from older versions. */
export function systemFromHash(hash: string): GameSystem | undefined {
  if (hash === '#sheet') return SYSTEMS[0]; // older versions' sheet address
  const id = hash.replace(/^#/, '').split('/')[0];
  return SYSTEMS.find((s) => s.id === id);
}
