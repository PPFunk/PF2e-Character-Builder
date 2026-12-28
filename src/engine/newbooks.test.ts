// Howl of the Wild and Treasure Vault, and tables that later books share with them.
import { describe, expect, it } from 'vitest';
import { allPrintings, feats, items } from '../rules/all';
import { FEAT_GIFTS } from '../rules/featgifts';
import { BODY_ARMOR } from '../rules/pf2e-hotw';
import { FEAT_PICKS } from '../rules/picks';
import { ancestries, heritages } from '../rules/pf2e';
import { equipmentOf } from '../rules/library';
import { subclassGroups } from '../rules/subclasses';
import { archetypeFocusSpells, castings } from './archetypes';
import { ancestryProblems, buildSheet, emptyChoices, featSlots, featsForSlot, getFeatByName, type Choices } from './character';
import { innateSpells, pickOptions, spellOptions } from './picks';
import { resistances } from './resistances';
import { etchesOnto } from './runes';
import { archetypeSpellSlots, grantedSpells, spellsForSlot } from './spells';

const BOOKS = ['player-core', 'player-core-2', 'gm-core', 'howl-of-the-wild', 'treasure-vault'];
const hero = (x: Partial<Choices>): Choices => ({ ...emptyChoices(), sources: BOOKS, backgroundId: 'acolyte', backgroundBoost: 'int', backgroundFree: 'con', classId: 'fighter', keyAttribute: 'str',
  classSkillChoice: 'Athletics', freeBoosts: ['str', 'dex', 'con', 'wis'], ...x });
const feat = (name: string) => getFeatByName(name, null, BOOKS)!.id;
const item = (name: string) => items.find((i) => i.name === name && !i.source?.startsWith('sf-'))!;
const strikes = (c: Choices) => buildSheet(c)!.strikes.map((s) => `${s.name} ${s.damage}`);
const animal = (heritageId: string, picks = {}, x: Partial<Choices> = {}) => hero({ ancestryId: 'awakened-animal', heritageId, picks: { 'ancestry/size': 'large', 'heritage/attack': 'jaws', ...picks }, ...x });

describe('awakened animals', () => {
  it('get size and Hit Points from the size picked, and Speeds from the heritage', () => {
    expect(ancestryProblems(hero({ ancestryId: 'awakened-animal', heritageId: 'running-animal' })).join()).toMatch(/choose size/);
    const s = buildSheet(animal('running-animal'))!;
    expect([s.size, s.hpParts[0].value, s.speed]).toEqual(['Large', 10, 30]);
    expect(buildSheet(animal('running-animal', { 'ancestry/size': 'tiny' }))!.hpParts[0].value).toBe(6);
    expect(buildSheet(animal('climbing-animal'))!).toMatchObject({ speed: 20, movement: ['Climb Speed 20 ft'] });
  });
  it('that breathe water have no land Speed until Land Legs', () => {
    const c = animal('swimming-animal', { 'heritage/water': 'aquatic' });
    expect(buildSheet(c)).toMatchObject({ speed: 0, movement: ['Swim Speed 30 ft'] });
    expect(buildSheet({ ...c, feats: { '1-ancestry': feat('Land Legs') } })!.speed).toBe(20);
  });
  it('attack with what the animal has instead of a fist', () => {
    expect(strikes(animal('running-animal'))[0]).toMatch(/^Jaws 1d6/);
    expect(strikes(animal('running-animal')).some((s) => s.startsWith('Fist'))).toBe(false);
    expect(strikes(animal('running-animal', { '1-ancestry/attack': 'tail' }, { feats: { '1-ancestry': feat('Tooth and Claw') } })).map((s) => s.split(' ')[0])).toEqual(['Jaws', 'Tail']);
  });
  it('can sharpen their senses', () => {
    const c = animal('running-animal', { '1-ancestry/sense': 'darkvision' }, { feats: { '1-ancestry': feat('Natural Senses') } });
    expect(buildSheet(c)!.senseList).toEqual(['Darkvision']);
    expect(buildSheet({ ...c, picks: { ...c.picks, '1-ancestry/sense': 'scent' } })!.senseList).toEqual(['Normal vision', 'Imprecise scent 30 ft']);
  });
});

describe('the other Howl of the Wild ancestries', () => {
  it('swim, and the faster of two swim Speeds counts', () => {
    expect(buildSheet(hero({ ancestryId: 'merfolk', heritageId: 'reef-merfolk' }))).toMatchObject({ speed: 5, movement: ['Swim Speed 25 ft'] });
    expect(buildSheet(hero({ ancestryId: 'merfolk', heritageId: 'sailfish-merfolk' }))!.movement).toEqual(['Swim Speed 30 ft']);
  });
  it('have horns and hooves', () => {
    expect(strikes(hero({ ancestryId: 'minotaur', heritageId: 'stalker-minotaur' }))[1]).toMatch(/^Horns 1d8/);
    const little = buildSheet(hero({ ancestryId: 'minotaur', heritageId: 'littlehorn-minotaur' }))!;
    expect(little.size).toBe('Medium');
    expect(little.strikes.filter((s) => s.name === 'Horns').map((s) => s.damage)[0]).toMatch(/^1d6/);
    const hoof = hero({ ancestryId: 'centaur', heritageId: 'ironhoof-centaur' });
    expect(strikes(hoof)[1]).toMatch(/^Hoof 1d6/);
    expect(strikes({ ...hoof, feats: { '1-ancestry': feat('Steelhoof') } })[1]).toMatch(/^Hoof 1d8/);
  });
  it('wear their own shell: always on, in place of other armor, and runes fit it', () => {
    const plate = item('Full Plate');
    const c = hero({ ancestryId: 'surki', heritageId: 'hardshell-surki', inventory: { [plate.id]: 1 }, armorWorn: plate.id });
    expect(buildSheet(c)!.armorWorn).toMatchObject({ name: 'Carapace', ac: 4 });
    const rune = items.find((i) => i.name.startsWith('Armor Potency') && i.name.includes('+1'))!;
    expect(etchesOnto(rune)!(BODY_ARMOR['hardshell-surki'])).toBe(true);
    const etched = { ...c, inventory: { ...c.inventory, [rune.id]: 1 }, etched: { [rune.id]: ['body-hardshell-surki'] } };
    expect(buildSheet(etched)!.ac).toBe(buildSheet(c)!.ac + 1);
    expect(items.some((i) => i.name === 'Carapace')).toBe(false);
    expect(allPrintings.some((i) => i.name === 'Carapace')).toBe(true);
  });
  it('resist and cast by heritage and feat', () => {
    expect(resistances(hero({ ancestryId: 'merfolk', heritageId: 'reef-merfolk', level: 6 }))[0]).toMatchObject({ type: 'Poison', value: 3 });
    const c = hero({ ancestryId: 'centaur', heritageId: 'budding-speaker-centaur', level: 5, feats: { '5-ancestry': feat('Speaker in Training') } });
    expect(innateSpells({ ...c, picks: { 'heritage/tradition': 'Primal' } }).map((x) => x.spell.name)).toEqual(['Fleet Step']);
    expect(innateSpells({ ...c, picks: { 'heritage/tradition': 'Divine' } }).map((x) => x.spell.name)).toEqual(['Bless']);
    const surki = hero({ ancestryId: 'surki', heritageId: 'lantern-surki', feats: { '1-ancestry': feat('Sequestered Spell') }, picks: { 'ancestry/magiphage': 'Occult' } });
    const options = spellOptions(surki, '1-ancestry', FEAT_PICKS['Sequestered Spell'][0]);
    expect(options.length).toBeGreaterThan(5);
    expect(options.every((s) => s.traditions.includes('Occult'))).toBe(true);
  });
});

describe('feats that give attacks, Speeds and senses', () => {
  it('match the feats\' own text', () => {
    const TYPES: Record<string, string> = { B: 'bludgeoning', P: 'piercing', S: 'slashing', F: 'fire' };
    for (const [name, g] of Object.entries(FEAT_GIFTS)) {
      const text = feats.find((f) => f.name === name)?.text.toLowerCase() ?? '';
      expect(text, name).toBeTruthy();
      for (const s of g.strikes ?? []) { const [die, type] = s.damage.split(' '); expect(text, name).toContain(`${die} ${TYPES[type]}`); for (const t of s.traits) if (t !== 'Unarmed' && !t.startsWith('Versatile')) expect(text, name).toContain(t.toLowerCase()); }
      for (const s of g.improves ?? []) expect(text, name).toContain(s.damage.split(' ')[0]);
      for (const m of g.movement ?? []) expect(text, name).toMatch(new RegExp(m.replace(/ ft$/, '').replace('Speed ', 'speed (of )?'), 'i'));
      if (g.land) expect(text, name).toContain(String(g.land));
    }
  });
});

describe('switching the books on and off', () => {
  const without = (c: Choices): Choices => ({ ...c, sources: ['player-core', 'player-core-2'] });
  it('hides subclass and lesson options without the book', () => {
    const muses = pickOptions(hero({}), 'x', FEAT_PICKS['Multifarious Muse'][0]).map((o) => o.id);
    expect(muses).toContain('zoophonia');
    expect(pickOptions(without(hero({})), 'x', FEAT_PICKS['Multifarious Muse'][0]).map((o) => o.id)).not.toContain('zoophonia');
    const lessons = (c: Choices) => pickOptions(c, 'x', FEAT_PICKS['Greater Lesson'][0]).map((o) => o.id);
    expect(lessons(hero({}))).toContain('flock');
    expect(lessons(without(hero({})))).not.toContain('flock');
    expect(pickOptions(without(hero({})), 'x', FEAT_PICKS['Witch Dedication'][0])).toHaveLength(7);
    expect(pickOptions(hero({}), 'x', FEAT_PICKS['Witch Dedication'][0])).toHaveLength(10);
  });
  it('gives new patrons and the zoophonia muse their spells', () => {
    for (const o of subclassGroups('witch')[0].options.filter((x) => x.source)) {
      const spells = grantedSpells(hero({ ancestryId: 'human', classId: 'witch', keyAttribute: 'int', subclass: { patron: o.id } }));
      expect(spells.find((s) => s.why.endsWith('hex cantrip'))?.spell, o.name).toBeTruthy();
      expect(spells.some((s) => s.note?.startsWith('Your familiar')), o.name).toBe(true);
    }
    expect(grantedSpells(hero({ ancestryId: 'human', classId: 'bard', keyAttribute: 'cha', subclass: { muse: 'muse-zoophonia' } })).map((s) => s.name)).toContain('Summon Animal');
  });
  it('has feats for every new ancestry and heritage page', () => {
    for (const a of ancestries.filter((x) => x.source === 'howl-of-the-wild')) {
      const c = hero({ ancestryId: a.id, heritageId: heritages.find((h) => h.ancestryId === a.id)!.id });
      expect(featsForSlot(c, featSlots(c).find((s) => s.type === 'ancestry')!).length, a.name).toBeGreaterThan(4);
    }
  });
});

describe('Treasure Vault', () => {
  it('opens an artifact\'s feats only for its owner', () => {
    const c = hero({ ancestryId: 'human', heritageId: 'skilled-human', level: 6 });
    const second = (x: Choices) => featsForSlot(x, featSlots(x).find((s) => s.type === 'class' && s.level === 2)!).map((f) => f.name);
    const shard = { ...c, inventory: { [item('Gelid Shard').id]: 1 } };
    expect(second(c)).not.toContain('First Frost');
    expect(second(shard)).toContain('First Frost');
    const frost = { ...shard, feats: { '2-class': feat('First Frost'), '4-class': feat('Snowcaster') } };
    expect(castings(frost)[0]).toMatchObject({ tradition: 'Arcane', attr: 'cha', slots: { 1: 1, 2: 1 } });
    expect(archetypeFocusSpells(frost).map((s) => s.name)).toEqual(['Frostbite', "Frost's Touch"]);
    const cold = spellsForSlot(frost, archetypeSpellSlots(frost)[1]);
    expect(cold.length).toBeGreaterThan(0);
    expect(cold.every((s) => s.traits.includes('Cold'))).toBe(true);
    expect(buildSheet(frost)).toBeTruthy();
  });
  it('gives magic weapons, armor and shields their numbers', () => {
    expect(item('Rime Foil')).toMatchObject({ kind: 'weapon', base: 'Rapier', potency: 2, damage: '2d6 P', extraDamage: [{ value: '1d6 cold' }] });
    expect(item('Viper Rapier')).toMatchObject({ potency: 3, damage: '3d6 P' });
    expect(item('Library Robes (Major)')).toMatchObject({ kind: 'armor', potency: 2, resilient: 2 });
    expect(item('Library Robes')).toMatchObject({ potency: 1, resilient: 1 });
    expect(item('Clockwork Shield (Greater)')).toMatchObject({ kind: 'shield', hardness: 17, hp: 130 });
    // Made from guns.
    expect(item('Petrification Cannon')).toMatchObject({ kind: 'weapon', base: 'Double-Barreled Musket', potency: 2, damage: '3d6 P' });
    expect(item('Spike Launcher')).toMatchObject({ kind: 'weapon', group: 'Firearm', range: 120, damage: '2d8 P' });
    // Nothing is left with only its text: its base weapon can change shape (Morphing Weapon) or isn't in these books (Ogre Hook).
    const plain = equipmentOf('pf2e').filter((i) => ['Special weapons', 'Special armor', 'Special shields'].includes(i.section) && i.item!.kind === 'gear' && !i.source.startsWith('player') && i.source !== 'gm-core');
    expect(plain.map((i) => i.name)).toEqual(['Gut-Ripper', 'Morphing Weapon']);
  });
  it('has runes that can be etched', () => {
    const own = items.filter((i) => i.source === 'treasure-vault' && etchesOnto(i));
    expect(own.length).toBeGreaterThan(20);
    expect(etchesOnto(item('Flurrying'))!(item('Longsword'))).toBe(false);
  });
});
