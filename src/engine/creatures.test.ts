import { describe, expect, it } from 'vitest';
import { creatureByUrl, creaturesFor, searchCreatures } from '../rules/creatures';

describe('bestiary', () => {
  it('has every Monster Core, NPC Core and Alien Core creature', () => {
    expect(creaturesFor('pf2e').filter((c) => c.book === 'Monster Core').length).toBe(450);
    expect(creaturesFor('pf2e').filter((c) => c.book === 'NPC Core').length).toBe(271);
    expect(searchCreatures('pf2e', 'guard', undefined, 'NPC Core').every((c) => c.book === 'NPC Core')).toBe(true);
    expect(creaturesFor('sf2e').length).toBe(230);
  });
  it('searches by name and trait within a level range', () => {
    const goblins = searchCreatures('pf2e', 'goblin', { min: -1, max: 3 });
    expect(goblins.map((c) => c.name)).toContain('Goblin Warrior');
    expect(goblins.every((c) => c.level <= 3)).toBe(true);
    expect(searchCreatures('sf2e', 'gremlin').length).toBeGreaterThan(0);
  });
  it('finds a saved creature by its address', () => {
    const c = creaturesFor('pf2e')[0];
    expect(creatureByUrl('pf2e', c.url)?.name).toBe(c.name);
  });
});
