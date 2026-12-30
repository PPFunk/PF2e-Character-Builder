import { describe, expect, it } from 'vitest';
import { items } from '../rules/all';
import { areaSave, reloadHint, weaponFacts } from './weaponstats';

const weapon = (name: string) => items.find((i) => i.kind === 'weapon' && i.name === name)!;
const labels = (name: string) => weaponFacts(weapon(name)).map((f) => f.label);

describe('weapon stats', () => {
  it('shows range, reload and hands', () => {
    expect(labels('Crossbow')).toEqual(['Range 120 ft.', 'Reload 1', '2 hands']);
    expect(labels('Longbow')).toEqual(['Range 100 ft.', 'Reload 0', '1+ hands']);
    expect(labels('Shortsword')).toEqual(['Melee', '1 hand']);
    expect(labels('Javelin')).toEqual(['Range 30 ft.', '1 hand']);
  });
  it('shows the magazine of Starfinder guns, and the shape of area weapons', () => {
    expect(labels('Laser Rifle')).toEqual(['Range 100 ft.', 'Reload 1', '10 charges, 2 per shot', '2 hands']);
    expect(labels('Flamethrower')[0]).toBe('15 ft. cone');
  });
  it('gives area and automatic weapons a Reflex DC', () => {
    expect(areaSave(weapon('Advanced Flamethrower').traits, 17)).toEqual({ dc: 18, tracking: 1, auto: false });
    expect(areaSave(weapon('Rotolaser').traits, 17)).toEqual({ dc: 17, tracking: 0, auto: true });
    expect(areaSave(weapon('Laser Rifle').traits, 17)).toBeUndefined();
  });
  it('says when to reload', () => {
    expect(reloadHint(weapon('Crossbow'))).toMatch(/^After each shot, spend 1 action/);
    expect(reloadHint(weapon('Laser Rifle'))).toBe('Holds enough for 5 shots, then spend 1 action to reload.');
    expect(reloadHint(weapon('Air Repeater'))).toMatch(/No action needed.*3 actions/);
    expect(reloadHint(weapon('Pepperbox'))).toMatch(/^Holds 3 shots/);
    expect(reloadHint(weapon('Shortsword'))).toBe('');
  });
  it('covers every weapon with a reload', () => {
    for (const w of items.filter((i) => i.kind === 'weapon')) {
      const f = weaponFacts(w);
      expect(f.some((x) => x.key === 'reload'), w.name).toBe(Boolean(w.reload));
      expect(f.map((x) => x.label + x.lines.join()).join(), w.name).not.toMatch(/undefined|NaN|Infinity| 0 shots/);
    }
  });
});
