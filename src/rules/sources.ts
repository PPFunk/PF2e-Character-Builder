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
  /** Which game the book belongs to. Missing means Pathfinder. */
  system?: SystemId;
}

export type SystemId = 'pf2e' | 'sf2e';

export const SOURCE_BOOKS: SourceBook[] = [
  { id: 'player-core', name: 'Player Core', blurb: 'The core rules: ancestries, classes, feats, spells and gear.', loaded: true,
    credit: 'Pathfinder Player Core © 2023, Paizo Inc. Designed by Logan Bonner, Jason Bulmahn, Stephen Radney-MacFarland, and Mark Seifter.' },
  { id: 'player-core-2', name: 'Player Core 2', blurb: '8 ancestries and 8 classes (alchemist, barbarian, champion, investigator, monk, oracle, sorcerer, swashbuckler), plus feats, spells and alchemical items.', loaded: true,
    credit: 'Pathfinder Player Core 2 © 2024, Paizo Inc.' },
  { id: 'gm-core', name: 'GM Core', blurb: 'Magic items: potions, scrolls, runes, staves, wands, magic weapons and armor, and much more.', loaded: true,
    credit: 'Pathfinder GM Core © 2023, Paizo Inc. (magic items, starting wealth for characters above 1st level, encounter XP budgets, GM screen).' },
  { id: 'howl-of-the-wild', name: 'Howl of the Wild', blurb: '6 ancestries (athamaru, awakened animal, centaur, merfolk, minotaur, surki), wilderness archetypes, and animal-themed feats, spells and gear.', loaded: true,
    credit: 'Pathfinder Howl of the Wild © 2024, Paizo Inc.' },
  { id: 'rage-of-elements', name: 'Rage of Elements', blurb: 'The kineticist class, the ardande and talos heritages, and elemental feats, spells and gear.', loaded: true,
    credit: 'Pathfinder Rage of Elements © 2023, Paizo Inc.' },
  { id: 'treasure-vault', name: 'Treasure Vault', blurb: 'Hundreds of extra weapons, armor, magic items, alchemical items and runes.', loaded: true,
    credit: 'Pathfinder Treasure Vault (Remastered) © 2025, Paizo Inc.' },
  { id: 'war-of-immortals', name: 'War of Immortals', blurb: 'The animist and exemplar classes, divine archetypes, and mythic feats and spells to read up on.', loaded: true,
    credit: 'Pathfinder War of Immortals © 2024, Paizo Inc.' },
  { id: 'battlecry', name: 'Battlecry!', blurb: 'The commander and guardian classes, the jotunborn ancestry, military archetypes, and battlefield feats, spells and gear.', loaded: true,
    credit: 'Pathfinder Battlecry! © 2025, Paizo Inc.' },
  { id: 'dark-archive', name: 'Dark Archive', blurb: 'The psychic and thaumaturge classes, the reflection heritage, and occult archetypes, spells and gear. Uses the remastered rules.', loaded: true,
    credit: 'Pathfinder Dark Archive (Remastered) © 2026, Paizo Inc.' },
  { id: 'guns-and-gears', name: 'Guns & Gears', blurb: 'The gunslinger and inventor classes, the automaton ancestry, firearms, gadgets, and gun and vehicle archetypes. Uses the remastered rules.', loaded: true,
    credit: 'Pathfinder Guns & Gears (Remastered) © 2025, Paizo Inc.' },
  // Starfinder 2e. Book ids start with "sf-" so a character's books also tell which game it is.
  { id: 'sf-player-core', system: 'sf2e', name: 'Player Core', blurb: 'The core Starfinder rules: ancestries, classes, feats, spells and gear.', loaded: true,
    credit: 'Starfinder Player Core © 2025, Paizo Inc.' },
  { id: 'sf-tech-core', system: 'sf2e', name: 'Tech Core', blurb: 'The mechanic and technomancer classes, plus more tech gear.', loaded: false },
  { id: 'sf-galactic-ancestries', system: 'sf2e', name: 'Galactic Ancestries', blurb: 'Many more ancestries from across the galaxy.', loaded: false },
  { id: 'sf-galaxy-guide', system: 'sf2e', name: 'Galaxy Guide', blurb: 'The Pact Worlds setting, with extra backgrounds and options.', loaded: false },
];

export const DEFAULT_SOURCES = ['player-core'];
/** Books that are ticked when you start a new character. */
export const DEFAULT_SOURCES_BY_SYSTEM: Record<SystemId, string[]> = { pf2e: ['player-core', 'gm-core'], sf2e: ['sf-player-core'] };
export const booksFor = (system: SystemId) => SOURCE_BOOKS.filter((b) => (b.system ?? 'pf2e') === system);

/** Which game a character belongs to, read from its books. */
export const systemOf = (sources: string[] | undefined): SystemId => (sources?.some((s) => s.startsWith('sf-')) ? 'sf2e' : 'pf2e');
export const isSf = (sources: string[] | undefined) => systemOf(sources) === 'sf2e';

/** Whether a character's books include the book an option comes from (no source = Player Core). */
export const bookOn = (sources: string[] | undefined, source: string | undefined) =>
  (sources?.length ? sources : DEFAULT_SOURCES).includes(source ?? 'player-core');

/**
 * The game of the character on screen. Shared helpers (money, links, rules pop-ups, looking things up by
 * name) read it, so a Starfinder character sees credits and Starfinder rules text. Set by the screens.
 */
let active: SystemId = 'pf2e';
export const setActiveSystem = (s: SystemId) => {
  active = s;
  // The page colours follow the game (body.sys-sf2e in App.css).
  if (typeof document !== 'undefined') document.body.classList.toggle('sys-sf2e', s === 'sf2e');
};
export const activeSystem = () => active;

/** Full Archives of Nethys address for a link: Starfinder entries already store theirs. */
export const aonUrl = (url: string) => (url.startsWith('http') ? url : `https://2e.aonprd.com${url}`);
