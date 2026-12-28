import { describe, expect, it } from 'vitest';
import { ancestryLore, archetypeFeats, skillText } from '../rules/library-data';
import { feats, items as allItems } from '../rules/all';
import { formulasForSlot, formulaSlots } from './alchemy';
import { emptyChoices } from './character';
import { versionLine } from './itemnotes';
import { skillsFor } from '../rules/types';
import { NO_FILTERS, SECTIONS, ancestriesOf, archetypesOf, baseTrait, classesOf, conditionsOf, domainsOf, equipmentOf, featsWithTrait, generalFeats, godsOf, heritageGroups, matches, spellsOf, tagsOf, typeOfSection, versionsOf, type Filterable, type Filters } from '../rules/library';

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
  it('lists nothing twice', () => {
    const doubles = (names: string[]) => names.map((n) => n.toLowerCase()).filter((n, i, all) => all.indexOf(n) !== i);
    for (const s of ['pf2e', 'sf2e'] as const) {
      expect(doubles(equipmentOf(s).map((x) => x.name))).toEqual([]);
      expect(doubles(equipmentOf(s).flatMap((x) => x.versions?.map((v) => v.name) ?? [x.name]))).toEqual([]);
      expect(doubles(spellsOf(s).map((x) => x.name))).toEqual([]);
      expect(doubles(generalFeats(s).map((x) => x.name))).toEqual([]);
      expect(doubles(conditionsOf(s).map((x) => x.name))).toEqual([]);
      for (const x of [...ancestriesOf(s), ...classesOf(s)]) expect(doubles(featsWithTrait(s, x.name).map((f) => f.name)), x.name).toEqual([]);
      for (const a of archetypesOf(s)) expect(doubles(a.feats.map((f) => f.name)), a.name).toEqual([]);
    }
  });
  it('has every kind of item of both Player Cores and GM Core, as gear a character can carry', () => {
    const eq = equipmentOf('pf2e');
    const count = (section: string) => eq.filter((i) => i.section === section && ['player-core', 'player-core-2', 'gm-core'].includes(i.source)).length;
    expect({ staves: count('Staves'), wands: count('Wands'), snares: count('Snares'), worn: count('Worn items'), held: count('Held items'), talismans: count('Talismans'), animals: count('Animals') })
      .toEqual({ staves: 18, wands: 11, snares: 27, worn: 84, held: 21, talismans: 42, animals: 4 });
    for (const s of ['pf2e', 'sf2e'] as const) for (const i of equipmentOf(s)) if (i.section !== 'Services') {
      expect(i.item, i.name).toBeDefined();
      for (const v of i.versions ?? []) expect(v.item, v.name).toBeDefined();
    }
    expect(new Set(allItems.map((i) => i.id)).size).toBe(allItems.length);
    // Magic items stay out of the alchemist's formula book.
    const alchemist = { ...emptyChoices(), classId: 'alchemist', level: 20, sources: ['player-core', 'player-core-2'] };
    for (const slot of formulaSlots(alchemist)) for (const f of formulasForSlot(alchemist, slot)) for (const v of f.variants) expect(v.id.startsWith('lib-'), v.name).toBe(false);
  });
  it('finds GM Core items by book, also the ones Player Core 2 reprints, with every weapon and armor as one you can use', () => {
    const gm = equipmentOf('pf2e').filter((i) => i.source === 'gm-core');
    expect(gm.length).toBe(306);
    expect(find(items('pf2e'), { q: 'healing potion', book: 'gm-core' })).toContain('Healing Potion');
    const elixir = equipmentOf('pf2e').filter((i) => i.name === 'Elixir of Life');
    expect(elixir).toMatchObject([{ source: 'player-core-2', also: ['gm-core'] }]);
    // Only what is made from an ordinary weapon, armor or shield of your choice is plain gear.
    const plain = gm.filter((i) => ['Special weapons', 'Special armor', 'Special shields'].includes(i.section) && i.item!.kind === 'gear').map((i) => i.name);
    expect(plain.filter((n) => !/^(Magic|Adamantine|Cold Iron|Dawnsilver|Duskwood|Orichalcum|Silver) (Weapon|Armor)$/.test(n))).toEqual([]);
  });
  it('tells the versions of an item apart by level, price and bonus', () => {
    const line = (name: string) => versionLine(allItems.find((i) => i.name === name)!);
    const flask = versionsOf(allItems.find((i) => i.name === 'Acid Flask (Moderate)')!);
    expect(flask.map((v) => [v.name, v.level, v.price])).toEqual([['Acid Flask (Lesser)', 1, 300], ['Acid Flask (Moderate)', 3, 1000], ['Acid Flask (Greater)', 11, 25000], ['Acid Flask (Major)', 17, 250000]]);
    expect(line('Acid Flask (Greater)')).toBe('You gain a +2 item bonus to attack rolls. The bomb deals 3d6 persistent acid damage and 3 acid splash damage.');
    // "The item bonus increases to +2": what it is a bonus to comes from the shared description.
    expect(line('Alchemist Goggles (Greater)')).toBe('+2 item bonus to Crafting checks to Craft alchemical items');
    // Only virtuoso instruments give the bonus the shared description talks about.
    expect(line('Musical Instrument (Handheld)')).toBe('');
    expect(line('Musical Instrument (Virtuoso Handheld)')).toBe('+1 item bonus to Performance checks');
    expect(line('Paragon Laser Pistol')).toBe('+3 item bonus to attack rolls');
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
        // The two archetype artifacts of Treasure Vault start with the item, not a dedication, and mythic destinies have none.
        if (!['Gelid Shard', 'Ursine Avenger Hood'].includes(a.name) && !a.feats[0].traits.includes('Mythic')) expect(a.feats.map((f) => f.name)).toContain(a.name === 'Seneschal' ? 'Seneschal Witch Dedication' : `${a.name} Dedication`);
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
