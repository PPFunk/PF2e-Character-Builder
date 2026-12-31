import { describe, expect, it } from 'vitest';
import { buildSheet, emptyChoices, featSlots, type Choices } from './character';
import { ALWAYS, LASTING, effectId } from './abilityeffects';
import { gather, readNotes, targets, type NoteSources } from './rollnotes';
import { allFeatPrintings, classFeatures } from '../rules/all';
import { heritagesHotw } from '../rules/pf2e-hotw';
import { itemByName } from '../rules/equipment';

const books = ['player-core', 'player-core-2'];
const base = (x: Partial<Choices> = {}): Choices => ({ ...emptyChoices(), sources: books, ancestryId: 'human', heritageId: 'skilled-human', ancestryFree: ['str', 'dex'],
  backgroundId: 'acolyte', backgroundBoost: 'int', backgroundFree: 'con', keyAttribute: 'str', freeBoosts: ['str', 'dex', 'con', 'wis'], classId: 'fighter', level: 1, ...x });
const feat = (name: string) => allFeatPrintings.find((f) => f.name === name)!;
const withFeat = (c: Choices, name: string): Choices => ({ ...c, feats: { ...c.feats, [featSlots(c).filter((s) => !c.feats[s.key]).sort((a, b) => b.level - a.level)[0].key]: feat(name).id } });
const sheet = (c: Choices) => buildSheet(c)!;
const info = { level: 1, ranks: {}, sf: false };
const read = (name: string, x = info) => readNotes(name, feat(name).text, x);
const src = (x: Partial<NoteSources>): NoteSources => ({ ...info, texts: [], options: [], paths: {}, attrs: { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 }, curse: 0, improvised: 0, ...x });

describe('always on', () => {
  it('every ability in the tables exists', () => {
    const names = new Set([...allFeatPrintings.map((f) => f.name), ...heritagesHotw.map((h) => h.name), ...Object.values(classFeatures).flat().map((f) => f.name)]);
    const missing = [...Object.keys(ALWAYS), ...Object.keys(LASTING)].filter((n) => !names.has(n));
    expect(missing).toEqual([]);
  });
  it('Incredible Initiative adds 2 to initiative, not to Perception', () => {
    const plain = sheet(base()), c = sheet(withFeat(base({ level: 3 }), 'Incredible Initiative'));
    expect(plain.initiative).toBe(plain.perception);
    expect(c.initiative).toBe(c.perception + 2);
  });
  it('Untrained Improvisation counts for untrained skills only', () => {
    const at = (level: number) => { const c = base({ level }), a = sheet(c), b = sheet(withFeat(c, 'Untrained Improvisation')); return a.skills.map((s, i) => [s.rank, b.skills[i].total - s.total]); };
    for (const [level, plus] of [[3, 1], [5, 4], [7, 7]]) for (const [rank, diff] of at(level)) expect(diff).toBe(rank ? 0 : plus);
  });
});

describe('armor', () => {
  const plate = itemByName('Full Plate').id;
  const worn = (x: Partial<Choices> = {}) => base({ inventory: { [plate]: 1 }, armorWorn: plate, ...x });
  it('bulwark is a note on Reflex, and Mighty Bulwark counts it in', () => {
    const s = sheet(worn()), dex = s.saves[1].parts.find((p) => p.label === 'Dexterity')!.value;
    expect(s.sometimes.reflex?.find((n) => /bulwark/.test(n.from))?.add).toBe(3 - dex > 0 ? 3 - dex : undefined);
    const c = worn({ level: 10 }), a = sheet(c), m = sheet(withFeat(c, 'Mighty Bulwark'));
    expect(m.saves[1].total - a.saves[1].total).toBe(Math.max(0, 4 - a.saves[1].parts.find((p) => p.label === 'Dexterity')!.value));
  });
  it('Mountain Stance gives +4 with no Dexterity, unarmored only', () => {
    const c = withFeat(base({ classId: 'monk' }), 'Mountain Stance'), on = { effects: { [effectId('Mountain Stance')]: 1 } }, a = sheet(c), b = sheet({ ...c, ...on });
    expect(b.ac - a.ac).toBe(4 - a.acParts.find((p) => p.label === 'Dexterity')!.value);
    expect(b.speed).toBe(a.speed - 5);
  });
});

describe('only sometimes', () => {
  it('a feat shows on the number it changes, with the bonus it adds', () => {
    const c = withFeat(base({ level: 1 }), 'Forlorn'), s = sheet(c);
    for (const k of ['fortitude', 'reflex', 'will']) expect(s.sometimes[k].find((n) => n.from === 'Forlorn')).toMatchObject({ add: 1 });
    expect(s.saves.map((x) => x.total)).toEqual(sheet(base()).saves.map((x) => x.total));
  });
  it('says so when a bonus on the sheet already gives as much', () => {
    // Heroism's +2 status bonus and Hold Mark's +1 status bonus to saves don't add up.
    const c = withFeat(base(), 'Hold Mark'), of = (x: Choices) => sheet(x).sometimes.will.find((n) => n.from === 'Hold Mark');
    expect(of(c)).toMatchObject({ add: 1 });
    expect(of({ ...c, effects: { heroism: 2 } })).toEqual({ from: 'Hold Mark', text: of(c)!.text, covered: true });
  });
  it('reads whose bonus it is', () => {
    expect(targets('+1 circumstance bonus to Deception and Diplomacy checks', false)).toEqual(['Deception', 'Diplomacy']);
    for (const other of ["Guardian's Deflection", 'Shield from Arrows', 'Devastating Shield Wallop', 'Intimidating Taunt', 'Forgotten Presence', 'Subtle Theft']) expect(read(other), other).toEqual([]);
    expect(read('Nimble Dodge')).toMatchObject([{ on: ['ac'], bonus: { type: 'circumstance', value: 2 } }]);
    expect(read('Scamper')).toMatchObject([{ on: ['ac'], bonus: { value: 2 } }]);
    expect(read("Vessel's Form").find((n) => n.on.includes('will'))?.bonus).toEqual({ type: 'status', value: 1 });
  });
  it('a bonus that grows uses the size for this character', () => {
    expect(read('Virtuosic Performer')[0].bonus?.value).toBe(1);
    expect(read('Virtuosic Performer', { ...info, ranks: { Performance: 3 } })[0].bonus?.value).toBe(2);
  });
  it('subclass notes grow with level and curse', () => {
    const v = (x: Partial<NoteSources>) => gather(src(x)).notes[0]?.bonus?.value;
    expect([1, 9, 17].map((level) => v({ level, options: ['practice-seer'] }))).toEqual([1, 2, 3]);
    expect([0, 2, 4].map((curse) => v({ curse, options: ['mystery-battle'] }))).toEqual([undefined, -1, -2]);
  });
  it('hands on every number it names', () => {
    const texts = allFeatPrintings.map((f) => ({ name: f.name, text: f.text ?? '' })), { notes } = gather(src({ level: 20, texts }));
    expect(notes.length).toBeGreaterThan(300);
    expect(notes.filter((n) => !n.on.length || (n.bonus && !Number.isFinite(n.bonus.value))).map((n) => n.from)).toEqual([]);
    expect(notes.filter((n) => n.from !== 'Keen Recollection' && Math.abs(n.bonus?.value ?? 0) > 5).map((n) => n.from)).toEqual([]);
  });
});

describe('saves that are always a step better', () => {
  it('class features', () => {
    const at = (classId: string, level: number, x: Partial<Choices> = {}) => sheet(base({ classId, level, ...x })).better;
    expect(at('fighter', 20)).toMatchObject({ fortitude: { success: true } });
    expect(at('fighter', 1)).toEqual({});
    expect(at('cleric', 14, { subclass: { doctrine: 'doctrine-warpriest' } }).fortitude).toBeUndefined();
    expect(at('cleric', 15, { subclass: { doctrine: 'doctrine-warpriest' } }).fortitude).toEqual({ success: true });
  });
  it("a monk's paths only help the saves picked", () => {
    const c = base({ classId: 'monk', level: 15, picks: { 'class/path1': 'reflex', 'class/path2': 'will', 'class/path3': 'reflex' } });
    expect(sheet(c).better).toEqual({ reflex: { success: true, failure: true }, will: { success: true } });
    expect(sheet(base({ classId: 'monk', level: 15 })).better).toEqual({});
  });
});
