import { describe, expect, it } from 'vitest';
import { classFeatures, feats, items } from '../rules/all';
import { classes } from '../rules/pf2e';
import {
  ARCHETYPE_PICKS, ARMOR_FEATS, CASTING, CLASS_DCS, FOCUS_ONLY, FOCUS_SPELLS, GRANTED_ACTIONS, GRANTED_FEATS, GRANTED_FEATURES, INLINE_ACTIONS, INNATE_SPELLS, LORES, MASTERED,
  RESILIENCY, SKILL_RANKS, STRONG_FISTS, TRAINS, FAMILIAR_WEAPONS, dedicationOf,
} from '../rules/archetypes';
import { actionLists } from '../rules/actions';
import { archetypes } from '../rules/library-data';
import { archetypeAlchemy, dailyItems, formulaSlots, vialMax } from './alchemy';
import { archetypeActions, archetypeFocusSpells, archetypeOffers, castings, inlineText } from './archetypes';
import { buildSheet, emptyChoices, featSlots, featsForSlot, getFeatByName, prereqStatus, skillRanksAt } from './character';
import type { Choices } from './character';
import { pickKey, pickOptions, pickSources } from './picks';
import { archetypeSpellSlots, focusPool, spellByName, spellProblems, spellsForSlot } from './spells';

const idOf = (name: string) => { const f = getFeatByName(name); if (!f) throw new Error(`No feat called ${name}`); return f.id; };
const make = (classId: string, level: number, picked: Record<string, string>, extra: Partial<Choices> = {}): Choices => ({
  ...emptyChoices(), sources: ['player-core', 'player-core-2'], ancestryId: 'human', heritageId: 'versatile-human', ancestryFree: ['str', 'con'],
  backgroundId: 'warrior', backgroundBoost: 'str', backgroundFree: 'con', freeBoosts: ['str', 'dex', 'con', 'cha'],
  classId, keyAttribute: classes.find((x) => x.id === classId)!.keyAttribute[0], level,
  feats: Object.fromEntries(Object.entries(picked).map(([k, n]) => [k, idOf(n)])), ...extra,
});
const alchemyOf = (c: Choices) => ({ formulas: formulaSlots(c).length, vials: vialMax(c), daily: dailyItems(c), kinds: archetypeAlchemy(c).kinds });
/** Takes the first option of every open choice, as a player tapping through would. */
function fillPicks(c: Choices): Choices {
  for (let round = 0; round < 4; round++) for (const s of pickSources(c)) for (const d of s.defs) {
    if (c.picks?.[pickKey(s.owner, d.key)] || d.pick.kind === 'feat') continue;
    const o = d.pick.kind === 'text' || d.pick.kind === 'lore' ? { id: 'Test', disabled: false } : pickOptions(c, s.owner, d).find((x) => !x.disabled);
    if (o) c = { ...c, picks: { ...c.picks, [pickKey(s.owner, d.key)]: o.id } };
  }
  return c;
}
const slot = (c: Choices, key: string) => featSlots(c).find((s) => s.key === key)!;
const KEY = (c: Choices, level: number) => featSlots(c).find((s) => s.type === 'class' && s.level === level && !s.parent)!.key;
/** Mythic destinies have no dedication, and mythic characters aren't in the builder: these are only for reading in the library. */
const MYTHIC = ['Apocalypse Rider', 'Archfiend', 'Ascended Celestial', 'Beast Lord', 'Broken Chain', 'Eternal Legend', 'Godling', 'Prophesied Monarch', 'Wildspell'];
const F = (n: number) => KEY(make('fighter', 20, {}), n);

describe('archetype tables', () => {
  it('name real feats, actions, features, spells and weapons', () => {
    const missing = [
      ...[ARCHETYPE_PICKS, TRAINS, SKILL_RANKS, LORES, MASTERED, FAMILIAR_WEAPONS, CLASS_DCS, GRANTED_FEATS, GRANTED_ACTIONS, INLINE_ACTIONS, GRANTED_FEATURES, FOCUS_SPELLS, INNATE_SPELLS].flatMap((t) => Object.keys(t)),
      ...RESILIENCY, ...ARMOR_FEATS, ...STRONG_FISTS, ...Object.values(GRANTED_FEATS).flat(), ...Object.values(CASTING).flatMap((x) => (x.breadth ? [x.breadth] : [])),
      ...Object.values(CLASS_DCS).flatMap((x) => (x.expert ? [x.expert] : [])), ...Object.keys(FOCUS_ONLY).map((n) => `${n} Dedication`),
      ...Object.entries(CASTING).flatMap(([n, x]) => (x.feats ? Object.values(x.feats) : [`${n} Dedication`])),
    ].filter((n) => !getFeatByName(n));
    expect(missing).toEqual([]);
    expect(Object.values(GRANTED_ACTIONS).flat().filter((n) => !actionLists(false).byName.has(n) && !actionLists(true).byName.has(n))).toEqual([]);
    expect(Object.values(GRANTED_FEATURES).flat().filter(([k, n]) => !(classFeatures[k as keyof typeof classFeatures] as { name: string }[]).some((x) => x.name === n))).toEqual([]);
    expect([...Object.values(FOCUS_SPELLS).flat().filter((n) => n !== 'sub'), ...Object.values(INNATE_SPELLS).flatMap((x) => x.spells)].filter((n) => !spellByName(n))).toEqual([]);
    expect(Object.values(FAMILIAR_WEAPONS).flat().filter((n) => !items.some((i) => i.name === n))).toEqual([]);
    expect(Object.entries(INLINE_ACTIONS).filter(([n, list]) => [list].flat().some((x) => !inlineText(getFeatByName(n)!.text, x.name))).map(([n]) => n)).toEqual([]);
    // Archetype artifacts: owning the item opens their feats.
    const artifacts = archetypes.filter((a) => !dedicationOf(a) && !MYTHIC.includes(a.name)).map((a) => a.name);
    expect(artifacts).toEqual(['Gelid Shard', 'Ursine Avenger Hood']);
    expect(artifacts.filter((n) => !items.some((i) => i.name === n))).toEqual([]);
  });
  it('turn every "gain a class feat" feat into a choice', () => {
    const names = classes.map((x) => x.name);
    const made = Object.values(ARCHETYPE_PICKS).flat().flatMap((d) => (d.pick.kind === 'feat' && d.pick.of ? [d.pick] : []));
    expect(made.filter((p) => p.level === 2).length).toBe(31);
    expect(made.filter((p) => p.level === 'half').length).toBe(32);
    expect(made.filter((p) => !names.includes(p.of!))).toEqual([]);
  });
});

describe('picking archetype feats', () => {
  it('offers dedications from level 2, then opens the rest of the archetype', () => {
    const c = make('fighter', 4, {});
    const names = (x: Choices, key: string) => featsForSlot(x, slot(x, key)).map((f) => f.name);
    expect(names(c, F(1))).not.toContain('Wizard Dedication');
    expect(names(c, F(2))).toEqual(expect.arrayContaining(['Wizard Dedication', 'Medic Dedication', 'Aggressive Block']));
    expect(names(c, F(2))).not.toContain('Fighter Dedication');
    expect(names(c, F(2))).not.toContain('Envoy Dedication');
    expect(names(c, F(4))).not.toContain('Basic Wizard Spellcasting');
    const w = make('fighter', 4, { [F(2)]: 'Wizard Dedication' });
    expect(names(w, F(4))).toEqual(expect.arrayContaining(['Basic Wizard Spellcasting', 'Basic Arcana']));
  });
  it('asks for two more feats before a second dedication', () => {
    const at = (picked: Record<string, string>) => { const c = make('fighter', 8, picked, { freeBoosts: ['str', 'dex', 'int', 'wis'] }); return prereqStatus(c, getFeatByName('Archer Dedication')!, 8, F(8)); };
    expect(at({ [F(2)]: 'Mauler Dedication' }).status).toBe('unmet');
    expect(at({ [F(2)]: 'Mauler Dedication', [F(4)]: 'Slam Down' }).unmet.join()).toMatch(/1 more Mauler/);
    expect(at({ [F(2)]: 'Mauler Dedication', [F(4)]: 'Slam Down', [F(6)]: 'Clear the Way' }).status).toBe('met');
  });
  it('lets borrowed feats in at the level the archetype lists', () => {
    const c = make('wizard', 8, {});
    const k = (n: number) => KEY(c, n);
    const m = make('wizard', 8, { [k(2)]: 'Mauler Dedication' });
    const knock = getFeatByName('Slam Down')!;
    expect(archetypeOffers(c, knock, slot(c, k(6)))).toEqual([]);
    const offer = archetypeOffers(m, knock, slot(m, k(6)));
    expect(offer.map((x) => x.archetype.name)).toEqual(['Mauler']);
    expect(featsForSlot(m, slot(m, k(6))).find((f) => f.name === 'Slam Down')?.level).toBe(offer[0].level);
  });
  it('lets Multitalented take a multiclass dedication only', () => {
    const key = featSlots(make('fighter', 9, {})).find((s) => s.type === 'ancestry' && s.level === 9)!.key;
    const c = make('fighter', 9, { [F(2)]: 'Mauler Dedication', [key]: 'Multitalented' });
    const nested = slot(c, `${key}>feat`);
    const list = featsForSlot(c, nested);
    expect(list.length).toBe(15);
    expect(list.every((f) => f.traits.includes('Multiclass'))).toBe(true);
    expect(prereqStatus(c, getFeatByName('Rogue Dedication')!, 9, nested.key).unmet.join()).not.toMatch(/before another/);
  });
  it('puts archetype skill feats in skill feat slots once the archetype is open', () => {
    const c = make('fighter', 8, {}), d = make('fighter', 8, { [F(2)]: 'Acrobat Dedication' });
    const skill = (x: Choices) => featSlots(x).filter((s) => s.type === 'skill' && s.level === 8).flatMap((s) => featsForSlot(x, s)).map((f) => f.name);
    expect(skill(c)).not.toContain('Graceful Leaper');
    expect(skill(d)).toContain('Graceful Leaper');
  });
});

describe('what archetypes give', () => {
  const wizard = { [F(2)]: 'Wizard Dedication', [F(4)]: 'Basic Wizard Spellcasting' };
  it('spell slots: 1st rank at 4, 2nd at 6, 3rd at 8, and more with the expert and breadth feats', () => {
    const slots = (level: number, more = {}) => castings(make('fighter', level, { ...wizard, ...more }))[0].slots;
    expect([slots(4), slots(6), slots(8)]).toEqual([{ 1: 1 }, { 1: 1, 2: 1 }, { 1: 1, 2: 1, 3: 1 }]);
    expect(slots(16, { [F(8)]: 'Arcane Breadth', [F(12)]: 'Expert Wizard Spellcasting' })).toEqual({ 1: 2, 2: 2, 3: 2, 4: 2, 5: 1, 6: 1 });
    const c = make('fighter', 8, wizard);
    const list = archetypeSpellSlots(c);
    expect(list.length).toBe(5);
    expect(spellsForSlot(c, list[0]).every((s) => s.type === 'Cantrip' && s.traditions.includes('Arcane'))).toBe(true);
    expect(spellProblems(c).join()).toMatch(/Wizard archetype: 5 spells/);
    const s = buildSheet(c)!;
    expect(s.spell).toBeFalsy();
    expect(s.casting[0].dc).toBe(10 + s.attrs.int + 2 + 8);
  });
  it('trained skills, or another skill when already trained', () => {
    expect(skillRanksAt(make('fighter', 2, { [F(2)]: 'Wizard Dedication' }), 2).Arcana).toBe(1);
    expect(skillRanksAt(make('fighter', 2, { [F(2)]: 'Medic Dedication' }), 2).Medicine).toBe(2);
    const c = make('fighter', 7, { [F(2)]: 'Acrobat Dedication' });
    expect([skillRanksAt(c, 1).Acrobatics < 2, skillRanksAt(c, 2).Acrobatics, skillRanksAt(c, 7).Acrobatics]).toEqual([true, 2, 3]);
  });
  it('Hit Points, armor, class DC, saves and fists', () => {
    const w = make('wizard', 12, {}); const k = (n: number) => KEY(w, n);
    const hp = (p: Record<string, string>) => buildSheet(make('wizard', 12, p))!.hp;
    expect(hp({ [k(2)]: 'Fighter Dedication', [k(4)]: 'Fighter Resiliency' }) - hp({})).toBe(6);
    const s = buildSheet(make('wizard', 12, { [k(2)]: 'Champion Dedication' }))!;
    expect(s.otherDCs.map((x) => [x.name, x.rank])).toEqual([['Champion', 1]]);
    const armor = items.find((i) => i.category === 'Medium')!;
    const ac = (p: Record<string, string>) => buildSheet(make('wizard', 12, p, { inventory: { [armor.id]: 1 }, armorWorn: armor.id }))!.ac;
    expect(ac({ [k(2)]: 'Champion Dedication' }) - ac({})).toBe(2 + 12);
    expect(buildSheet(make('wizard', 2, { [k(2)]: 'Martial Artist Dedication' }))!.strikes[0].damage).toMatch(/^1d6/);
    expect(buildSheet(make('wizard', 2, {}))!.strikes[0].damage).toMatch(/^1d4/);
  });
  it('actions, granted feats and toggles', () => {
    const c = make('fighter', 6, { [F(2)]: 'Barbarian Dedication' });
    expect(archetypeActions(c).names).toEqual([{ name: 'Rage', from: 'Barbarian Dedication' }]);
    expect(buildSheet({ ...c, effects: { rage: 1 } })!.ac).toBe(buildSheet(c)!.ac - 1);
    const a = archetypeActions(make('fighter', 6, { [F(2)]: 'Assassin Dedication' })).inline[0];
    expect([a.name, a.text.length > 40]).toEqual(['Mark for Death', true]);
  });
  it('focus spells join the shared pool', () => {
    const c = make('fighter', 4, { [F(2)]: 'Blessed One Dedication' });
    expect(archetypeFocusSpells(c).map((x) => x.name)).toEqual(['Lay on Hands']);
    expect(focusPool(c)).toBe(1);
    expect(buildSheet(c)!.casting.map((x) => [x.name, x.attr])).toEqual([['Blessed One', 'cha']]);
  });
  it('alchemy from archetypes', () => {
    const at = (p: Record<string, string>, level = 6) => alchemyOf(make('fighter', level, p));
    expect(at({ [F(2)]: 'Alchemist Dedication' })).toEqual({ formulas: 8, vials: 4, daily: 0, kinds: [] });
    expect(at({ [F(2)]: 'Alchemist Dedication', [F(4)]: 'Advanced Alchemy' })).toMatchObject({ vials: 4, daily: 4 });
    expect(at({ [F(2)]: 'Herbalist Dedication', [F(6)]: 'Advanced Herbalism' })).toMatchObject({ formulas: 0, vials: 0, daily: 6, kinds: ['Healing'] });
  });
});

describe('every archetype on every class', () => {
  it('builds a full sheet at level 20 in both games', () => {
    const all: string[] = [];
    for (const [sources, ancestryId, heritageId] of [[['player-core', 'player-core-2'], 'human', 'versatile-human'], [['sf-player-core'], 'sf-human', '']] as const) {
      for (const a of archetypes.filter((x) => (sources as readonly string[]).includes(x.source))) {
        const cls = classes.filter((x) => (sources as readonly string[]).includes(x.source ?? '') && x.name !== a.name);
        for (const k of [cls[0], cls[cls.length - 1]]) {
          let c = make(k.id, 20, {}, { sources: [...sources], ancestryId, heritageId });
          const slots = featSlots(c).filter((s) => s.type === 'class');
          const free = new Map(a.feats.map((f) => [f.url, feats.find((x) => x.url === f.url)!]));
          for (const s of slots) {
            const f = [...free.values()].filter((x) => featsForSlot(c, slot(c, s.key)).some((y) => y.id === x.id)).sort((x, y) => x.level - y.level)[0];
            if (!f) continue;
            free.delete(f.url);
            c = { ...c, feats: { ...c.feats, [s.key]: f.id } };
          }
          c = fillPicks(c);
          if (!Object.values(c.feats).length) all.push(`${k.name} can't start ${a.name}`);
          const s = buildSheet(c);
          if (!s || !Number.isFinite(s.hp) || s.casting.some((x) => !Number.isFinite(x.dc) || !x.tradition)) all.push(`${k.name} + ${a.name}`);
        }
      }
    }
    expect(all).toEqual([]);
  }, 60000);
});
