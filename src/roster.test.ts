import { expect, it } from 'vitest';
import { createCharacter, getCharacter, saveCharacter } from './roster';
import { onLocalSave } from './storeBus';

it('opening a character is not a change; editing it is', () => {
  const id = createCharacter({ name: 'Vey' });
  let saves = 0;
  const stop = onLocalSave(() => { saves++; });
  const before = getCharacter(id);
  saveCharacter(id, before.choices);
  expect(saves).toBe(0);
  expect(getCharacter(id)).toBe(before);
  saveCharacter(id, { ...before.choices, name: 'Veya' });
  expect(saves).toBe(1);
  expect(getCharacter(id).choices.name).toBe('Veya');
  stop();
});
