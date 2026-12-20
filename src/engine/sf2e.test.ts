import { availableEffects } from './effects';
import { effectInfo } from './character';
import { describe, expect, it } from 'vitest';
import { buildSheet, emptyChoices, featSlots, featsForSlot, getFeatByName, grantedFeatNames, type Choices } from './character';
import { spellSlots, spellsForSlot, grantedSpells, casterOf } from './spells';
import { sfClasses, sfAncestries, sfBackgrounds, sfHeritages } from '../rules/sf2e';
import { subclassGroups } from '../rules/subclasses';
import { CLASS_KITS, itemByName, coins } from '../rules/equipment';
import { setActiveSystem } from '../rules/sources';

const base = (classId: string, extra: Partial<Choices> = {}): Choices => ({
  ...emptyChoices(), name: 'Test', sources: ['sf-player-core'], ancestryId: 'sf-human', heritageId: 'sf-skilled-human', ancestryFree: ['dex', 'con'],
  backgroundId: 'sf-spacefarer', backgroundBoost: 'dex', backgroundFree: 'con', classId,
  keyAttribute: sfClasses.find((k) => k.id === classId)!.keyAttribute[0], freeBoosts: ['str', 'dex', 'con', 'wis'],
  subclass: Object.fromEntries(subclassGroups(classId).map((g) => [g.id, g.options[0].id])), ...extra,
});

describe('Starfinder Player Core', () => {
  it('has every ancestry, class and most backgrounds', () => {
    expect(sfAncestries.map((a) => a.name)).toEqual(['Android', 'Barathu', 'Human', 'Kasatha', 'Lashunta', 'Pahtra', 'Shirren', 'Skittermander', 'Vesk', 'Ysoki']);
    expect(sfClasses.map((k) => k.name)).toEqual(['Envoy', 'Mystic', 'Operative', 'Solarian', 'Soldier', 'Witchwarper']);
    expect(sfBackgrounds.length).toBe(36);
    expect(sfHeritages.filter((h) => h.ancestryId === 'versatile').map((h) => h.name)).toEqual(['Borai', 'Prismeni']);
  });
  it('builds a sheet for every class, with Computers and Piloting, and class feats to pick', () => {
    for (const k of sfClasses) {
      const c = base(k.id);
      const s = buildSheet(c)!;
      expect(s.skills.map((x) => x.name)).toContain('Piloting');
      expect(s.skills.find((x) => x.name === 'Piloting')!.rank).toBe(1); // Spacefarer background
      const slots = featSlots(c, 2).filter((x) => x.type === 'class');
      expect([k.id, featsForSlot(c, slots[0]).length > 3]).toEqual([k.id, true]);
      for (const f of featsForSlot(c, slots[0])) expect(f.source).toBe('sf-player-core');
    }
  });
  it('keeps Pathfinder characters on Pathfinder skills and feats', () => {
    const pf: Choices = { ...emptyChoices(), ancestryId: 'human', heritageId: 'skilled-human', ancestryFree: ['str', 'con'], backgroundId: 'warrior',
      backgroundBoost: 'str', backgroundFree: 'con', classId: 'fighter', keyAttribute: 'str', classSkillChoice: 'Athletics', freeBoosts: ['str', 'dex', 'con', 'wis'] };
    expect(buildSheet(pf)!.skills.map((x) => x.name)).not.toContain('Computers');
    expect(getFeatByName('Toughness', null, ['player-core'])!.source).toBeUndefined();
    expect(getFeatByName('Toughness', null, ['sf-player-core'])!.source).toBe('sf-player-core');
  });
  it('gives mystics and witchwarpers spells from their tradition, with gifts', () => {
    setActiveSystem('sf2e');
    for (const id of ['mystic', 'witchwarper']) {
      const c = base(id, { level: 3 });
      expect(casterOf(c)!.tradition).toBeTruthy();
      const slots = spellSlots(c);
      expect(slots.filter((x) => x.rank === 0).length).toBe(4); // 5 cantrips, one from the subclass
      for (const sl of slots) expect([id, sl.key, spellsForSlot(c, sl).length > 0]).toEqual([id, sl.key, true]);
      for (const sp of spellsForSlot(c, slots[0])) expect(sp.source).toBe('sf-player-core');
      const g = grantedSpells(c);
      expect(g.every((x) => x.spell)).toBe(true);
      expect(g.some((x) => x.spell!.type === 'Focus')).toBe(true);
    }
    setActiveSystem('pf2e');
  });
  it('prices in credits and finds every starter set item', () => {
    setActiveSystem('sf2e');
    expect(coins(1500)).toBe('150 credits');
    for (const k of sfClasses) for (const l of CLASS_KITS[k.id].lines) expect(itemByName(l.name).source).toBe('sf-player-core');
    setActiveSystem('pf2e');
    expect(coins(1500)).toBe('15 gp');
  });
  it('applies operative guns, Aim, tracking grades and solarian manifestations', () => {
    const op = base('operative', { level: 5, inventory: { 'sf-weapon-tactical-laser-rifle-41': 1 }, wielded: { 'sf-weapon-tactical-laser-rifle-41': 2 } });
    const s = buildSheet(op)!;
    const rifle = s.strikes.find((x) => x.name.includes('Laser Rifle'))!;
    expect(rifle.attackParts.map((x) => x.label)).toContain('Item bonus (tracking)');
    expect(rifle.extras[0].label).toBe('Aim +2d4');
    const sol = buildSheet(base('solarian'))!;
    expect(sol.strikes.map((x) => x.name)).toEqual(['Fist', 'Solar weapon', 'Solar flare (graviton)', 'Solar flare (photon)']);
    expect(grantedFeatNames(base('mystic', { subclass: { connection: 'connection-elemental' } }))).toContain('Shield Block');
  });
  it('applies lashunta heritage boosts and flaws', () => {
    const c = base('envoy', { ancestryId: 'sf-lashunta', heritageId: 'sf-korasha-lashunta', ancestryFree: ['dex'] });
    const s = buildSheet(c)!;
    expect(s.attrs.str).toBe(2); // korasha boost + free boost
    expect(s.hp).toBe(8 + 8 + s.attrs.con);
  });
  it('has effect toggles: Aim and Photon turn on, envoys get Get \'Em, no Courageous Anthem', () => {
    setActiveSystem('sf2e');
    const ids = (c: Choices) => availableEffects(effectInfo(c)).map((d) => d.id);
    expect(ids(base('envoy'))).toContain('get-em');
    expect(ids(base('soldier'))).not.toContain('courageous-anthem');
    const op = base('operative', { inventory: { 'sf-weapon-tactical-laser-rifle-41': 1 }, wielded: { 'sf-weapon-tactical-laser-rifle-41': 2 } });
    const off = buildSheet(op)!.strikes.at(-1)!;
    const on = buildSheet({ ...op, effects: { aim: 1, 'get-em': 1 } })!.strikes.at(-1)!;
    expect(on.damage).toBe(`${off.damage} + 1d4 precision`);
    expect(on.attack).toBe(off.attack + 1);
    setActiveSystem('pf2e');
  });
});
