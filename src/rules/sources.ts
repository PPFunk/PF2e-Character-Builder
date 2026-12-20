// Pathfinder 2e source books a character can draw options from.
// Only books marked `loaded` have their rules in the app so far; the rest are listed so players can
// see what's coming, and switch them on once they're imported from Archives of Nethys.

export interface SourceBook {
  id: string;
  name: string;
  /** What the book adds for players, in a few words. */
  blurb: string;
  loaded: boolean;
  /** Copyright and credit line for the Licenses page (ORC attribution). Needed once a book is loaded. */
  credit?: string;
}

export const SOURCE_BOOKS: SourceBook[] = [
  { id: 'player-core', name: 'Player Core', blurb: 'The core rules: ancestries, classes, feats, spells and gear.', loaded: true,
    credit: 'Pathfinder Player Core © 2023, Paizo Inc. Designed by Logan Bonner, Jason Bulmahn, Stephen Radney-MacFarland, and Mark Seifter.' },
  { id: 'player-core-2', name: 'Player Core 2', blurb: '8 ancestries and 8 classes (alchemist, barbarian, champion, investigator, monk, oracle, sorcerer, swashbuckler), plus feats, spells and alchemical items.', loaded: true,
    credit: 'Pathfinder Player Core 2 © 2024, Paizo Inc.' },
  { id: 'howl-of-the-wild', name: 'Howl of the Wild', blurb: 'Animal and wilderness ancestries, plus new archetypes.', loaded: false },
  { id: 'rage-of-elements', name: 'Rage of Elements', blurb: 'The kineticist class and elemental ancestries.', loaded: false },
  { id: 'treasure-vault', name: 'Treasure Vault', blurb: 'Hundreds of extra weapons, armor and items.', loaded: false },
  { id: 'war-of-immortals', name: 'War of Immortals', blurb: 'The animist and exemplar classes.', loaded: false },
  { id: 'battlecry', name: 'Battlecry!', blurb: 'The commander and guardian classes.', loaded: false },
];

export const DEFAULT_SOURCES = ['player-core'];

/** Whether a character's books include the book an option comes from (no source = Player Core). */
export const bookOn = (sources: string[] | undefined, source: string | undefined) =>
  (sources?.length ? sources : DEFAULT_SOURCES).includes(source ?? 'player-core');
