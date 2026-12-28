// War of Immortals, Battlecry!, Rage of Elements, Dark Archive, and Guns & Gears: their nine classes, and what their choices do.
import { describe, expect, it } from 'vitest';
import { classFeatures, items } from '../rules/all';
import { classes, heritages } from '../rules/pf2e';
import { skillIncreaseLevels, type ProfStat } from '../rules/progression';
import { subclassGroups } from '../rules/subclasses';
import { archetypeActions, archetypeFocusSpells, castings, mindWeapon } from './archetypes';
import { apparitionSlots } from './apparitions';
import { buildSheet, emptyChoices, featSlots, featsForSlot, getFeatByName, grantedFeatNames, prereqStatus, profsAt, skillRanksAt, type Choices } from './character';
import { pickKey, pickOptions, pickProblems, pickSources, pickValue, pruneClassPicks } from './picks';
import { resistances } from './resistances';
import { focusPool, grantedSpells } from './spells';
import { loreSkills } from './training';

const NEW = ['animist', 'exemplar', 'commander', 'guardian', 'kineticist', 'psychic', 'thaumaturge', 'gunslinger', 'inventor'];
const BOOKS = ['player-core', 'player-core-2', 'gm-core', 'war-of-immortals', 'battlecry', 'rage-of-elements', 'dark-archive', 'guns-and-gears'];
const make = (classId: string, level: number, x: Partial<Choices> = {}): Choices => ({
  ...emptyChoices(), sources: BOOKS, ancestryId: 'human', heritageId: 'versatile-human', ancestryFree: ['str', 'con'], backgroundId: 'warrior', backgroundBoost: 'str', backgroundFree: 'con',
  freeBoosts: ['str', 'dex', 'con', 'cha'], classId, keyAttribute: classes.find((k) => k.id === classId)!.keyAttribute[0], level, ...x });
/** With feats from the archetypes in its class slots, from 2nd level on. */
const withFeats = (c: Choices, ...names: string[]): Choices => {
  const slots = featSlots(c).filter((s) => s.type === 'class' && !s.parent && s.level >= 2);
  return { ...c, feats: Object.fromEntries(names.map((n, i) => [slots[i].key, getFeatByName(n, null, BOOKS)!.id])) };
};
const slotOf = (c: Choices, name: string) => featSlots(c).find((s) => c.feats[s.key] === getFeatByName(name, null, BOOKS)!.id)!.key;
const pick = (c: Choices, owner: string, picks: Record<string, string>): Choices => ({ ...c, picks: { ...c.picks, ...Object.fromEntries(Object.entries(picks).map(([k, v]) => [pickKey(owner, k), v])) } });
/** Takes the first option of every open choice, as a player tapping through would. */
function fillPicks(c: Choices): Choices {
  for (let round = 0; round < 5; round++) for (const s of pickSources(c)) for (const d of s.defs) {
    if (pickValue(c, s.owner, d.key) || d.pick.kind === 'feat') continue;
    const o = d.pick.kind === 'text' || d.pick.kind === 'lore' ? { id: 'Test' } : pickOptions(c, s.owner, d).find((x) => !x.disabled);
    if (o) c = pick(c, s.owner, { [d.key]: o.id });
  }
  return c;
}
const strike = (c: Choices, name: string) => buildSheet(c)!.strikes.find((s) => s.name.startsWith(name))!;

describe('the nine classes', () => {
  it.each(NEW)('%s works at 1st and 20th level with every subclass, and every choice can be made', (id) => {
    for (const g of subclassGroups(id).length ? subclassGroups(id) : [undefined]) for (const o of g?.options ?? [undefined]) for (const level of [1, 20]) {
      const subclass = Object.fromEntries(subclassGroups(id).map((x) => [x.id, x === g && o ? o.id : x.options[0].id]));
      const c = fillPicks(make(id, level, { subclass }));
      expect(buildSheet(c)!.hp, `${o?.name} ${level}`).toBeGreaterThan(10);
      expect([...pickProblems(c, 'subclass'), ...pickProblems(c, 'other')], `${o?.name} ${level}`).toEqual([]);
    }
  });
  it('kineticist: blasts grow with level, and only impulses of its own elements fit', () => {
    const c = pick(make('kineticist', 5), 'class', { gate: 'dual', 'element-1': 'fire', 'element-2': 'water', 'threshold-5': 'fork', 'element-5': 'wood' });
    expect(strike(c, 'Elemental Blast: fire (ranged)').damage).toMatch(/^2d6 fire/);
    const slot = featSlots(c).find((s) => s.type === 'class' && s.level === 4 && !s.parent)!;
    const impulses = featsForSlot(c, slot).filter((f) => f.traits.includes('Impulse'));
    expect(['Fire', 'Water'].every((e) => impulses.some((f) => f.traits.includes(e)))).toBe(true);
    // Wood only comes at 5th level.
    expect(impulses.filter((f) => ['Air', 'Earth', 'Metal', 'Wood'].some((e) => f.traits.includes(e))).map((f) => f.name)).toEqual([]);
  });
  it('kineticist: going back to a single gate clears the second element and its feat', () => {
    const c = pick(make('kineticist', 1), 'class', { gate: 'dual', 'element-1': 'fire', 'element-2': 'water' });
    const slot = featSlots(c).find((s) => s.key.startsWith('class>') && featsForSlot(c, s).some((f) => f.traits.includes('Water')))!;
    const full = { ...c, feats: { [slot.key]: featsForSlot(c, slot)[0].id } };
    expect(pruneClassPicks(full).feats).toEqual(full.feats);
    const now = pruneClassPicks(pick(full, 'class', { gate: 'single' }));
    expect([now.picks, now.feats]).toEqual([{ 'class/gate': 'single', 'class/element-1': 'fire' }, {}]);
  });
  it('psychic: psi cantrips come with the conscious mind, and the focus pool starts at 2', () => {
    const c = make('psychic', 1, { subclass: { 'conscious-mind': 'conscious-mind-the-distant-grasp' } });
    expect(grantedSpells(c).map((x) => x.name)).toEqual(expect.arrayContaining(['Telekinetic Hand', 'Telekinetic Projectile', 'Telekinetic Rend']));
    expect([focusPool(c), focusPool({ ...c, level: 5 })]).toEqual([2, 3]);
  });
  it('animist: apparitions bring Lores, spells and a vessel spell', () => {
    const c = fillPicks(make('animist', 8));
    expect(castings(c)[0]).toMatchObject({ id: 'apparition', tradition: 'Divine', slots: apparitionSlots(8) });
    expect(loreSkills(c).filter((l) => l.rank === 2).length).toBeGreaterThan(3);
    expect(focusPool(c)).toBe(2);
  });
  it('commander, thaumaturge and inventor skills go up by themselves', () => {
    expect([1, 3, 7, 15].map((level) => loreSkills(make('commander', level)).find((l) => l.name === 'Warfare Lore')!.rank)).toEqual([1, 2, 3, 4]);
    expect([1, 3, 7, 15].map((level) => skillRanksAt(make('inventor', level), level).Crafting)).toEqual([1, 2, 3, 4]);
    expect(loreSkills(make('thaumaturge', 1)).find((l) => l.name === 'Esoteric Lore')).toMatchObject({ rank: 1, attr: 'cha' });
  });
  it('guardian: has Shield Block, and Diehard from 3rd level', () => {
    expect(grantedFeatNames(make('guardian', 3))).toEqual(expect.arrayContaining(['Shield Block', 'Diehard']));
  });
});

describe('their archetypes', () => {
  it('kineticist: a blast that only grows with Improved Elemental Blast', () => {
    const c = withFeats(make('fighter', 8), 'Kineticist Dedication');
    const lit = pick(c, slotOf(c, 'Kineticist Dedication'), { element: 'fire' });
    expect(strike(lit, 'Elemental Blast').damage).toMatch(/^1d/);
    const better = { ...lit, feats: { ...lit.feats, ...withFeats(make('fighter', 8), 'Kineticist Dedication', 'Improved Elemental Blast').feats } };
    expect(strike(better, 'Elemental Blast').damage).toMatch(/^2d/);
    expect(archetypeActions(lit).names.map((x) => x.name)).toEqual(['Channel Elements', 'Elemental Blast']);
  });
  it('psychic: one psi cantrip, then another one', () => {
    let c = withFeats(make('fighter', 6), 'Psychic Dedication', 'Psi Development');
    c = pick(c, slotOf(c, 'Psychic Dedication'), { sub: 'conscious-mind-the-distant-grasp', attr: 'cha', psi: 'Telekinetic Hand' });
    const def = pickSources(c).find((s) => s.ownerName === 'Psi Development')!.defs[0];
    expect(pickOptions(c, slotOf(c, 'Psi Development'), def).map((o) => o.name)).toEqual(['Telekinetic Projectile', 'Telekinetic Rend']);
    c = pick(c, slotOf(c, 'Psi Development'), { psi: 'Telekinetic Rend' });
    expect(archetypeFocusSpells(c).map((x) => x.name)).toEqual(['Telekinetic Hand', 'Telekinetic Rend']);
    expect(focusPool(c)).toBe(1);
  });
  it('exemplar and gunslinger: weapon training', () => {
    const attack = (c: Choices, name: string) => { const i = items.find((x) => x.name === name)!; return buildSheet({ ...c, inventory: { [i.id]: 1 } })!.gearStrikes[i.id].attack; };
    const plain = make('wizard', 2);
    expect(attack(withFeats(plain, 'Exemplar Dedication'), 'Longsword') - attack(plain, 'Longsword')).toBe(4);
    const gun = items.find((i) => i.group === 'Firearm' && i.category === 'Martial' && !i.base)!.name;
    expect(attack(withFeats(plain, 'Gunslinger Dedication'), gun) - attack(plain, gun)).toBe(4);
  });
  it('class archetypes need their subclass', () => {
    const f = getFeatByName('Bloodrager Dedication', null, BOOKS)!;
    const at = (instinct: string) => prereqStatus(make('barbarian', 2, { subclass: { instinct } }), f, 2).status;
    expect([at('instinct-bloodrager'), at('instinct-animal')]).toEqual(['met', 'unmet']);
  });
  it('bloodrager and spellshot cast spells', () => {
    let c = withFeats(make('barbarian', 8, { subclass: { instinct: 'instinct-bloodrager' } }), 'Bloodrager Dedication', 'Rising Blood Magic');
    c = pick(c, slotOf(c, 'Bloodrager Dedication'), { tradition: 'Divine' });
    expect(castings(c)[0]).toMatchObject({ tradition: 'Divine', attr: 'cha', cantrips: 2, slots: { 1: 1, 2: 1, 3: 1 } });
    expect(skillRanksAt(c, 8).Religion).toBeGreaterThan(0);
    expect(castings(withFeats(make('gunslinger', 4, { subclass: { way: 'way-spellshot' } }), 'Spellshot Dedication', 'Basic Wizard Spellcasting'))[0]).toMatchObject({ name: 'Spellshot', slots: { 1: 1 } });
  });
  it('mind smith: a weapon of its own', () => {
    let c = withFeats(make('fighter', 4), 'Mind Smith Dedication', 'Mental Forge');
    c = pick(pick(c, slotOf(c, 'Mind Smith Dedication'), { 'mind-weapon': '1d8', 'mind-type': 'Piercing' }), slotOf(c, 'Mental Forge'), { 'trait-1': 'Trip', 'trait-2': 'Shove' });
    expect(mindWeapon(c)[0]).toMatchObject({ damage: '1d8 P', group: 'Spear', traits: ['Trip', 'Shove'] });
    expect(strike(c, 'Mind weapon').damage).toMatch(/^1d8/);
  });
});

describe('their ancestries', () => {
  it('come with heritages that work on the sheet', () => {
    for (const h of heritages.filter((x) => ['jotunborn', 'automaton'].includes(x.ancestryId) || ['ardande', 'talos', 'reflection'].includes(x.id))) {
      const c = fillPicks(make('fighter', 5, { ancestryId: h.ancestryId === 'versatile' ? 'human' : h.ancestryId, heritageId: h.id }));
      expect(buildSheet(c)!.hp, h.name).toBeGreaterThan(40);
    }
  });
  it('resist what their feats say', () => {
    const c = make('fighter', 5, { ancestryId: 'jotunborn', heritageId: 'sage-jotunborn' });
    const slot = featSlots(c).find((s) => s.type === 'ancestry' && s.level === 5)!.key;
    const tough = { ...c, feats: { [slot]: getFeatByName('Planar Resilience', null, BOOKS)!.id }, picks: { [pickKey(slot, 'resist')]: 'cold' } };
    expect(resistances(tough)).toContainEqual(expect.objectContaining({ type: 'Cold', value: 2 }));
  });
});

describe('class level-ups follow the rules text', () => {
  const RANK: Record<string, number> = { expert: 2, master: 3, legendary: 4 };
  const STATS: [ProfStat, RegExp][] = [['fortitude', /fortitude/i], ['reflex', /reflex/i], ['will', /\bwill\b/i], ['perception', /perception/i], ['classDC', /class DC/i]];
  it.each(classes.filter((x) => (classFeatures[x.id] ?? []).length).map((x) => x.id))('%s: saves, Perception and class DC', (id) => {
    const c = { ...emptyChoices(), classId: id, level: 20 };
    for (const f of classFeatures[id].filter((x) => x.level > 1)) {
      for (const [, what, word] of f.text.matchAll(/([^.\n]*?proficiency[^.\n]*?)(?:increases?|becomes?|improves?) to (expert|master|legendary)/gi)) {
        for (const [stat, re] of STATS) if (re.test(what)) expect([f.name, stat, profsAt(c, f.level)[stat]]).toEqual([f.name, stat, RANK[word.toLowerCase()]]);
      }
    }
  });
  it('envoys, investigators and rogues raise a skill at every level', () => {
    for (const { id } of classes) {
      const every = /every level thereafter/.test((classFeatures[id] ?? []).find((f) => f.name === 'Skill Increases')?.text ?? '');
      expect([id, skillIncreaseLevels(id).includes(4)]).toEqual([id, every]);
    }
  });
});
