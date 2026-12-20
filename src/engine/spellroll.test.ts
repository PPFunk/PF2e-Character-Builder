import { describe, expect, it } from 'vitest';
import { spells } from '../rules/pf2e-spells';
import { spellRoll } from './spells';

const sp = (name: string) => spells.find((s) => s.name === name)!;

describe('spellRoll', () => {
  it('reads damage and heightens it', () => {
    expect(spellRoll(sp('Electric Arc'), 1, 7, 17)).toEqual({ hit: 'Reflex DC 17', damage: '2d4 electricity' });
    expect(spellRoll(sp('Electric Arc'), 3, 7, 17).damage).toBe('4d4 electricity');
    expect(spellRoll(sp('Fireball'), 5, 7, 17).damage).toBe('10d6 fire');
    expect(spellRoll(sp('Caustic Blast'), 3, 7, 17).damage).toBe('2d8 acid');
  });
  it('uses the spell attack for attack spells', () => {
    expect(spellRoll(sp('Divine Lance'), 1, 7, 17)).toEqual({ hit: '+7', damage: '2d4 spirit' });
  });
  it('shows healing and spells with no roll', () => {
    expect(spellRoll(sp('Heal'), 3, 7, 17).damage).toBe('3d8 healing');
    expect(spellRoll(sp('Light'), 1, 7, 17)).toEqual({ hit: '—', damage: '—' });
  });
});
