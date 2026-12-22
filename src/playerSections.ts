// The parts of the Player Tools, in the order of the Player Core's chapters.
export const PLAYER_SECTIONS = [
  { id: 'ancestries', name: 'Ancestries', icon: 'human', text: 'Peoples of the world, with their heritages and feats.' },
  { id: 'heritages', name: 'Heritages', icon: 'ancient-elf', text: 'Every heritage, listed by ancestry.' },
  { id: 'backgrounds', name: 'Backgrounds', icon: 'scholar', text: 'What your hero did before adventuring.' },
  { id: 'classes', name: 'Classes', icon: 'fighter', text: 'Class features, subclasses and class feats.' },
  { id: 'feats', name: 'Feats', icon: 'feat', text: 'General feats and skill feats.' },
  { id: 'equipment', name: 'Equipment', icon: 'pouch', text: 'Armor, weapons, gear and magic items.' },
  { id: 'spells', name: 'Spells', icon: 'spells', text: 'Cantrips, spells, focus spells and rituals.' },
] as const;
export type PlayerSection = (typeof PLAYER_SECTIONS)[number]['id'];
export const isPlayerSection = (s: string | undefined): s is PlayerSection => PLAYER_SECTIONS.some((x) => x.id === s);
