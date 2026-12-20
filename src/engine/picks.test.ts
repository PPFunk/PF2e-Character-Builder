import { describe, expect, it } from 'vitest';
import { buildSheet, emptyChoices, featSlots, featsForSlot, getFeatByName, profsAt, skillRanksAt, levelProblems, subclassProblems, type Choices } from './character';
import { pickedSpells, pickOptions } from './picks';
import { SUBCLASS_PICKS } from '../rules/picks';

const PC = ['player-core', 'player-core-2'];
const hero = (x: Partial<Choices> = {}): Choices => ({ ...emptyChoices(), sources: PC, ancestryId: 'human', heritageId: 'skilled-human', ancestryFree: ['str', 'con'],
  backgroundId: 'acolyte', backgroundBoost: 'int', backgroundFree: 'con', classId: 'fighter', keyAttribute: 'str', freeBoosts: ['str', 'dex', 'con', 'wis'], ...x });
const feat = (name: string) => getFeatByName(name, null, PC)!.id;

describe('choices inside abilities and feats', () => {
  it('dragon instinct: Rage damage takes the dragon breath type', () => {
    const c = hero({ classId: 'barbarian', subclass: { instinct: 'instinct-dragon' }, picks: { 'sub:instinct-dragon/dragon': 'diabolic' }, effects: { rage: 1 },
      inventory: { 'weapon-greataxe-376': 1 }, wielded: { 'weapon-greataxe-376': 2 } });
    const axe = buildSheet(c)!.strikes.find((x) => x.name.startsWith('Greataxe'))!;
    expect(axe.damage).toMatch(/slashing \+ 4 fire$/);
    expect(subclassProblems(c)).toEqual([]);
    expect(subclassProblems({ ...c, picks: {} })[0]).toMatch(/Dragon type/i);
  });
  it('animal instinct adds the animal attacks, with the bigger die and Rage at 7th', () => {
    const c = hero({ classId: 'barbarian', subclass: { instinct: 'instinct-animal' }, picks: { 'sub:instinct-animal/animal': 'bear' }, level: 7, effects: { rage: 1 } });
    const s = buildSheet(c)!;
    const jaws = s.strikes.find((x) => x.name.startsWith('Jaws'))!;
    expect(jaws.damage).toMatch(/^1d12\+\d+ piercing$/);
    expect(jaws.applied.some((a) => a.value === '+5')).toBe(true);
    expect(s.strikes.find((x) => x.name.startsWith('Claw'))!.traits).toContain('Agile');
  });
  it('Skill Training, Assurance and Additional Lore change the skills', () => {
    const c = hero({ level: 3, feats: { '2-skill': feat('Skill Training'), '3-general': feat('Additional Lore') },
      picks: { '2-skill/skill': 'Thievery', '3-general/lore': 'Sailing' } });
    expect(skillRanksAt(c, 3).Thievery).toBe(1);
    const s = buildSheet(c)!;
    expect(s.skills.find((x) => x.name === 'Sailing Lore')?.rank).toBe(2); // trained, plus the 3rd-level increase
    expect(pickOptions(c, '2-skill', { key: 'skill', label: '', pick: { kind: 'skill', trains: true } }).find((o) => o.id === 'Religion')?.disabled).toBe(true);
    const a = hero({ feats: { '1-general-heritage': feat('Assurance') }, heritageId: 'versatile-human', picks: { '1-general-heritage/skill': 'Religion' } });
    expect(buildSheet(a)!.skills.find((x) => x.name === 'Religion')?.assurance).toBe(13);
  });
  it('Natural Ambition adds a 1st-level class feat slot', () => {
    const c = hero({ feats: { '1-ancestry': feat('Natural Ambition') } });
    const nested = featSlots(c).find((s) => s.parent === '1-ancestry')!;
    expect(nested.type).toBe('class');
    expect(featsForSlot(c, nested).every((f) => f.level === 1 && f.traits.includes('Fighter'))).toBe(true);
    expect(levelProblems(c).join(' ')).toMatch(/feat/);
  });
  it('fighter weapon mastery: master only in the picked group', () => {
    const base = hero({ level: 5, inventory: { 'weapon-greataxe-376': 1 }, wielded: { 'weapon-greataxe-376': 2 } });
    const axe = (c: Choices) => buildSheet(c)!.strikes.find((x) => x.name.startsWith('Greataxe'))!.attack;
    const axeGroup = axe({ ...base, picks: { 'class/mastery': 'Axe' } });
    const sword = axe({ ...base, picks: { 'class/mastery': 'Sword' } });
    expect(axeGroup - sword).toBe(2);
    expect(levelProblems(base).join(' ')).toMatch(/weapon group/);
  });
  it('monk paths to perfection and Canny Acumen raise saves', () => {
    const m = hero({ classId: 'monk', level: 11, picks: { 'class/path1': 'will', 'class/path2': 'reflex' } });
    expect(profsAt(m, 11).will).toBe(3);
    expect(profsAt(m, 11).reflex).toBe(3);
    const ca = hero({ level: 3, feats: { '3-general': feat('Canny Acumen') }, picks: { '3-general/save': 'perception' } });
    expect(profsAt(ca, 3).perception).toBeGreaterThanOrEqual(2);
  });
  it('Otherworldly Magic gives an arcane innate cantrip', () => {
    const c = hero({ ancestryId: 'elf', heritageId: 'woodland-elf', feats: { '1-ancestry': feat('Otherworldly Magic') } });
    const opts = pickOptions(c, '1-ancestry', { key: 'spell', label: '', pick: { kind: 'spell', traditions: ['Arcane'], ranks: [0], innate: true } });
    expect(opts.length).toBeGreaterThan(10);
    const withPick = { ...c, picks: { '1-ancestry/spell': opts[0].id } };
    expect(pickedSpells(withPick)[0]).toMatchObject({ innate: true, tradition: 'Arcane' });
  });
  it('every subclass pick points at a real subclass option', async () => {
    const { SUBCLASSES } = await import('../rules/subclasses');
    const ids = new Set(Object.values(SUBCLASSES).flat().flatMap((g) => g.options.map((o) => o.id)));
    for (const id of Object.keys(SUBCLASS_PICKS)) expect([id, ids.has(id)]).toEqual([id, true]);
  });
});
