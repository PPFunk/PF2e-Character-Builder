import { describe, expect, it } from 'vitest';
import { ancestryLore, archetypeFeats, skillText } from '../rules/library-data';
import { feats } from '../rules/all';
import { skillsFor } from '../rules/types';
import { NO_FILTERS, SECTIONS, ancestriesOf, archetypesOf, baseTrait, classesOf, conditionsOf, domainsOf, equipmentOf, featsWithTrait, generalFeats, godsOf, heritageGroups, matches, spellsOf, tagsOf, typeOfSection, type Filterable, type Filters } from '../rules/library';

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
  it('has archetypes with all their feats, and one multiclass archetype per class', () => {
    for (const s of ['pf2e', 'sf2e'] as const) {
      const all = archetypesOf(s);
      expect(all.filter((a) => a.multiclass).map((a) => a.name)).toEqual(classesOf(s).map((c) => c.name));
      for (const a of all) {
        expect(a.feats.length, a.name).toBeGreaterThan(2);
        expect(a.feats[0].name).toBe(`${a.name} Dedication`);
        for (const f of a.feats) expect(f.id, a.name).toBeTruthy();
      }
    }
    // Borrowed from the ranger, where it is level 1.
    expect(archetypesOf('pf2e').find((a) => a.name === 'Archer')!.feats.find((f) => f.name === 'Crossbow Ace')!.level).toBe(4);
  });
  it('offers archetype feats in the character builder, without clashing ids', () => {
    const ids = new Set(feats.map((f) => f.id));
    expect(ids.size).toBe(feats.length);
    expect(archetypeFeats.filter((f) => !ids.has(f.id))).toEqual([]);
  });
  it('matches an archetype only when one single feat passes every filter', () => {
    const part = (level: number, trait: string): Filterable => ({ name: trait, level, rarity: 'common', traits: [trait], source: '', text: '', type: '' });
    const a: Filterable = { ...part(2, 'x'), type: 'Archetypes', parts: [part(2, 'Dedication'), part(8, 'Flourish')] };
    const f = (p: Partial<Filters>) => matches(a, { ...NO_FILTERS, ...p });
    expect(f({ type: 'Archetypes', min: '8', tags: ['Flourish'] })).toBe(true);
    expect(f({ min: '8', tags: ['Dedication'] })).toBe(false);
    expect(f({ type: 'General feats' })).toBe(false);
  });
  it('has text for every skill, deity domain and condition', () => {
    for (const s of ['pf2e', 'sf2e'] as const) {
      for (const k of [...skillsFor(s === 'sf2e'), 'Lore']) expect(skillText[s === 'sf2e' ? `sf-${k}` : k]?.text.length, k).toBeGreaterThan(50);
      expect(godsOf(s).length).toBeGreaterThan(15);
      expect(domainsOf(s).length).toBe(new Set(godsOf(s).flatMap((d) => [...d.domains, ...d.altDomains])).size);
      expect(conditionsOf(s).length).toBe(s === 'sf2e' ? 45 : 42);
      for (const c of conditionsOf(s)) expect(c.text.length, c.name).toBeGreaterThan(30);
    }
  });
});
