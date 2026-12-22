import { describe, expect, it } from 'vitest';
import { ancestryLore } from '../rules/library-data';
import { NO_FILTERS, SECTIONS, ancestriesOf, baseTrait, classesOf, equipmentOf, featsWithTrait, generalFeats, heritageGroups, matches, spellsOf, tagsOf, typeOfSection, type Filterable, type Filters } from '../rules/library';

const items = (system: 'pf2e' | 'sf2e') => equipmentOf(system).map((i): Filterable & { section: string } => ({ ...i, type: typeOfSection(i.section), levels: i.versions?.map((v) => v.level) }));
const find = (list: Filterable[], f: Partial<Filters>) => list.filter((x) => matches(x, { ...NO_FILTERS, ...f })).map((x) => x.name);

describe('player tools library', () => {
  it('keeps the two games apart', () => {
    for (const x of [...equipmentOf('pf2e'), ...spellsOf('pf2e')]) expect(x.source.startsWith('sf-')).toBe(false);
    for (const x of [...equipmentOf('sf2e'), ...spellsOf('sf2e')]) expect(x.source).toBe('sf-player-core');
  });
  it('has unique ids and puts every item under a heading of the book', () => {
    for (const s of ['pf2e', 'sf2e'] as const) {
      const eq = equipmentOf(s);
      expect(new Set(eq.map((i) => i.id)).size).toBe(eq.length);
      expect(new Set(spellsOf(s).map((i) => i.id)).size).toBe(spellsOf(s).length);
      for (const i of eq) { expect(SECTIONS.map(([n]) => n)).toContain(i.section); expect(i.section, i.name).not.toBe('Other'); }
    }
  });
  it('has a write-up, heritages and feats for every ancestry, and feats for every class', () => {
    for (const s of ['pf2e', 'sf2e'] as const) {
      const groups = heritageGroups(s).map((g) => g.id);
      for (const a of ancestriesOf(s)) {
        expect(ancestryLore[a.id]?.story.length, a.id).toBeGreaterThan(400);
        expect(groups).toContain(a.id);
        expect(featsWithTrait(s, a.name).length, a.id).toBeGreaterThan(5);
      }
      for (const c of classesOf(s)) expect(featsWithTrait(s, c.name).length, c.id).toBeGreaterThan(20);
      expect(generalFeats(s).length).toBeGreaterThan(100);
    }
  });
  it('shows versions of an item as one entry and finds it by any version\'s level', () => {
    const eq = items('pf2e');
    expect(find(eq, { q: 'absolute solvent' })).toEqual(['Absolute Solvent']);
    expect(find(eq, { q: 'absolute solvent', min: '12', max: '12' })).toEqual(['Absolute Solvent']);
    expect(find(eq, { q: 'absolute solvent', min: '6', max: '11' })).toEqual([]);
  });
  it('filters by tag, type, tradition and rank', () => {
    expect(baseTrait('Deadly d10')).toBe('Deadly');
    expect(baseTrait('Thrown 20 ft.')).toBe('Thrown');
    expect(baseTrait('Versatile P')).toBe('Versatile');
    expect(baseTrait('Two-Hand d8')).toBe('Two-Hand');
    const eq = items('pf2e');
    expect(find(eq, { type: 'Weapons', tags: ['Finesse', 'Agile'] })).toContain('Dagger');
    expect(find(eq, { type: 'Weapons', tags: ['Finesse', 'Agile'] })).not.toContain('Longsword');
    const sp = spellsOf('pf2e').map((s): Filterable => ({ ...s, type: s.kind }));
    const primal3 = find(sp, { tradition: 'Primal', min: '3', max: '3', type: 'Spell' });
    expect(primal3).toContain('Fireball');
    expect(primal3).not.toContain('Heal');
    expect(tagsOf(equipmentOf('sf2e')).filter((t) => /\d/.test(t))).toEqual([]);
    expect(tagsOf(equipmentOf('pf2e')).filter((t) => /\d/.test(t))).toEqual([]);
  });
});
