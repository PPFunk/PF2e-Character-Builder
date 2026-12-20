// Saved characters for one game system, kept in the browser's storage.
// Storage can be blocked (a preview window, private mode); then everything still works but nothing is kept.
import { emptyChoices } from './engine/character';
import type { Choices } from './engine/character';

export interface SavedCharacter { id: string; choices: Choices; updated: number }

const KEY = 'pf2e-characters';
/** Older versions kept a single character here. It is moved into the list the first time. */
const OLD_KEY = 'pf2e-builder-character';

/** Bring an old save up to date with the current choice fields. */
export function normalize(saved: Partial<Choices> & { doctrine?: string }): Choices {
  // Older saves kept the cleric doctrine on its own; it now lives with the other subclasses.
  if (saved.doctrine && !saved.subclass) saved.subclass = { doctrine: saved.doctrine === 'warpriest' ? 'doctrine-warpriest' : 'doctrine-cloistered-cleric' };
  delete saved.doctrine;
  return { ...emptyChoices(), ...saved } as Choices;
}

const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

function read(): Record<string, SavedCharacter> {
  try {
    const raw = localStorage.getItem(KEY);
    const all: Record<string, SavedCharacter> = raw ? JSON.parse(raw) : {};
    const old = localStorage.getItem(OLD_KEY);
    if (old) {
      const id = newId();
      all[id] = { id, choices: normalize(JSON.parse(old)), updated: Date.now() };
      localStorage.setItem(KEY, JSON.stringify(all));
      localStorage.removeItem(OLD_KEY);
    }
    return all;
  } catch { return {}; }
}

function write(all: Record<string, SavedCharacter>) {
  try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* storage blocked: keep working without saving */ }
}

// A copy in memory, so the app still works for this visit when storage is blocked.
let memory: Record<string, SavedCharacter> | null = null;
const all = () => (memory ??= read());

/** Newest first. */
export const listCharacters = () => Object.values(all()).sort((a, b) => b.updated - a.updated);
export const getCharacter = (id: string) => all()[id];

export function createCharacter(start: Partial<Choices> = {}): string {
  const id = newId();
  all()[id] = { id, choices: { ...emptyChoices(), ...start }, updated: Date.now() };
  write(all());
  return id;
}

export function saveCharacter(id: string, choices: Choices) {
  all()[id] = { id, choices, updated: Date.now() };
  write(all());
}

export function deleteCharacter(id: string) {
  delete all()[id];
  write(all());
}
