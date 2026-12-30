// Saved characters for one game system, kept in the browser's storage.
// Storage can be blocked (a preview window, private mode); then everything still works but nothing is kept.
import { emptyChoices } from './engine/character';
import type { Choices } from './engine/character';

export interface SavedCharacter { id: string; choices: Choices; updated: number }

import { activeSystem } from './rules/sources';
import { localSaved, registerCache } from './storeBus';

/** Each game keeps its own list: pf2e-characters, sf2e-characters. The game on screen picks which. */
const key = () => `${activeSystem()}-characters`;
/** Older versions kept a single (Pathfinder) character here. It is moved into the list the first time. */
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
    const raw = localStorage.getItem(key());
    const all: Record<string, SavedCharacter> = raw ? JSON.parse(raw) : {};
    // Fill in fields added since the character was saved.
    for (const x of Object.values(all)) x.choices = normalize(x.choices);
    const old = activeSystem() === 'pf2e' ? localStorage.getItem(OLD_KEY) : null;
    if (old) {
      const id = newId();
      all[id] = { id, choices: normalize(JSON.parse(old)), updated: Date.now() };
      localStorage.setItem(key(), JSON.stringify(all));
      localStorage.removeItem(OLD_KEY);
    }
    return all;
  } catch { return {}; }
}

function write(all: Record<string, SavedCharacter>) {
  try { localStorage.setItem(key(), JSON.stringify(all)); } catch { /* storage blocked: keep working without saving */ }
  localSaved();
}

// A copy in memory, so the app still works for this visit when storage is blocked.
const memory: Record<string, Record<string, SavedCharacter>> = {};
registerCache(() => { for (const k of Object.keys(memory)) delete memory[k]; });
const all = () => (memory[key()] ??= read());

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
  // Opening a character isn't a change. Saving it anyway gave it a new time, so two devices with the same
  // character open kept sending it to each other.
  if (all()[id]?.choices === choices) return;
  all()[id] = { id, choices, updated: Date.now() };
  write(all());
}

export function deleteCharacter(id: string) {
  delete all()[id];
  write(all());
}
