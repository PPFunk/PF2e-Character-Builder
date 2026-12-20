import { afterEach, describe, expect, it } from 'vitest';
import { backgroundBoostOptions, backgroundLore, backgroundProblems, buildSheet, emptyChoices, extraSkillCount, getFeatByName, grantedFeatNames, grantedSkills, subclassProblems, type Choices } from './character';
import { deityPickOptions, fontOptions, getDeity, sanctificationOf } from './deity';
import { focusPool, grantedSpells, spellSlots, spellsForSlot } from './spells';
import { pickedSpells, pickOptions } from './picks';
import { CLASS_PICKS } from '../rules/picks';
import { DEITIES } from '../rules/deities';
import { setActiveSystem } from '../rules/sources';

const PC = ['player-core', 'player-core-2'];
const hero = (x: Partial<Choices> = {}): Choices => ({ ...emptyChoices(), sources: PC, ancestryId: 'human', heritageId: 'skilled-human', ancestryFree: ['str', 'wis'],
  backgroundId: 'acolyte', backgroundBoost: 'wis', backgroundFree: 'con', classId: 'cleric', keyAttribute: 'wis', freeBoosts: ['str', 'dex', 'con', 'wis'], ...x });

describe('deities', () => {
  afterEach(() => setActiveSystem('pf2e'));
  it('has the 20 Pathfinder and 20 Starfinder core deities with their gifts', () => {
    expect(DEITIES.filter((d) => d.source === 'player-core')).toHaveLength(20);
    expect(DEITIES.filter((d) => d.source === 'sf-player-core')).toHaveLength(20);
    const iomedae = DEITIES.find((d) => d.id === 'iomedae')!;
    expect([iomedae.skill, iomedae.weapons[0], iomedae.font]).toEqual(['Intimidation', 'Longsword', ['heal']]);
  });
  it('a cleric needs a deity; the deity sets the skill, font and favored weapon', () => {
    const c = hero({ subclass: { doctrine: 'doctrine-warpriest' } });
    expect(subclassProblems(c)).toContain('Pick your deity (Cleric needs one).');
    const before = extraSkillCount(c);
    const d = { ...c, deityId: 'iomedae' };
    expect(subclassProblems(d)).toEqual([]);
    expect(grantedSkills(d)).toContain('Intimidation');
    expect(extraSkillCount(d)).toBe(before - 1); // the stand-in pick goes away
    expect(fontOptions(d)).toEqual(['Heal']);
    expect(spellSlots(d).find((x) => x.key === 'font')!.only).toEqual(['Heal']);
    const s = buildSheet({ ...d, inventory: { 'weapon-longsword-386': 1 }, wielded: { 'weapon-longsword-386': 1 } })!;
    expect(s.strikes.find((x) => x.name === 'Longsword')!.trained).toBe(true);
  });
  it("adds the deity's cleric spells to the cleric's list", () => {
    const c = hero({ subclass: { doctrine: 'doctrine-cloistered-cleric' }, deityId: 'iomedae' });
    const slot = spellSlots(c).find((x) => x.rank === 1)!;
    expect(spellsForSlot(c, slot).map((s) => s.name)).toContain('Sure Strike');
    expect(spellsForSlot({ ...c, deityId: 'sarenrae' }, slot).map((s) => s.name)).not.toContain('Sure Strike');
  });
  it('warpriests of Irori get Deadly Simplicity: fists deal d6', () => {
    const c = hero({ subclass: { doctrine: 'doctrine-warpriest' }, deityId: 'irori' });
    expect(grantedFeatNames(c)).toContain('Deadly Simplicity');
    expect(buildSheet(c)!.strikes[0].damage).toMatch(/^1d6/);
    expect(grantedFeatNames({ ...c, deityId: 'iomedae' })).not.toContain('Deadly Simplicity');
  });
  it('domain picks give domain spells as focus spells', () => {
    const c = hero({ subclass: { doctrine: 'doctrine-cloistered-cleric' }, deityId: 'sarenrae' });
    expect(subclassProblems(c)[0]).toMatch(/domain/i);
    const opts = pickOptions(c, 'sub:doctrine-cloistered-cleric', { key: 'domain', label: 'Domain', pick: { kind: 'deity', what: 'domain' } }).map((o) => o.id);
    expect(opts).toEqual(expect.arrayContaining(['Fire', 'Healing', 'Sun', 'Truth']));
    const d = { ...c, picks: { 'sub:doctrine-cloistered-cleric/domain': 'Fire' } };
    expect(grantedSpells(d).map((g) => g.name)).toContain('Fire Ray');
    expect(focusPool(d)).toBe(1);
  });
  it('champions pick a devotion spell their deity allows, and the cause must fit the deity', () => {
    const c = hero({ classId: 'champion', keyAttribute: 'str', subclass: { cause: 'cause-justice' }, deityId: 'urgathoa' });
    expect(subclassProblems(c).join(' ')).toMatch(/doesn't allow holy/);
    const opts = deityPickOptions(c, 'devotion', []);
    expect(opts.find((o) => o.id === 'Lay on Hands')!.disabled).toBe(true);
    expect(opts.find((o) => o.id === 'Touch of the Void')!.disabled).toBeFalsy();
    expect(CLASS_PICKS.champion.some((d) => d.key === 'devotion')).toBe(true);
    expect(sanctificationOf({ ...c, deityId: 'iomedae' })).toBe('holy');
  });
  it('Raised by Belief takes the skill, Lore, boost and Assurance from the deity', () => {
    const c = hero({ backgroundId: 'raised-by-belief', backgroundBoost: 'wis', deityId: 'abadar', classId: 'fighter', keyAttribute: 'str' });
    expect(backgroundBoostOptions(c)).toEqual(['con', 'int']);
    expect(backgroundProblems(c).join(' ')).toMatch(/must be CON or INT/);
    expect(backgroundLore(c)).toBe('Abadar Lore');
    expect(grantedSkills(c)).toContain('Society');
    expect(grantedFeatNames(c)).toContain('Assurance (Society)');
    expect(buildSheet({ ...c, backgroundBoost: 'int' })!.skills.find((x) => x.name === 'Society')!.assurance).toBeDefined();
  });
});

describe('Starfinder deities and choices', () => {
  const sf = (x: Partial<Choices> = {}): Choices => ({ ...emptyChoices(), sources: ['sf-player-core'], ancestryId: 'sf-human', heritageId: 'sf-skilled-human', ancestryFree: ['dex', 'con'],
    backgroundId: 'sf-disciple', backgroundBoost: 'con', backgroundFree: 'dex', classId: 'mystic', keyAttribute: 'wis', freeBoosts: ['str', 'dex', 'con', 'wis'], ...x });
  it('Disciple uses the deity and gives Religious Talisman', () => {
    setActiveSystem('sf2e');
    const c = sf({ deityId: 'sf-weydan' });
    expect(getDeity(c)?.name).toBe('Weydan');
    expect(getDeity({ ...c, deityId: 'iomedae' })).toBeUndefined(); // Pathfinder gods aren't in Starfinder
    expect(backgroundBoostOptions(c)).toEqual(['str', 'cha']);
    expect(grantedSkills(c)).toContain('Piloting');
    expect(grantedFeatNames(c)).toContain('Religious Talisman');
  });
  it('Deific Obedience: the 1st-rank cleric spell once a day at 3rd rank', () => {
    setActiveSystem('sf2e');
    const ob = getFeatByName('Deific Obedience', null, ['sf-player-core'])!;
    const c = sf({ deityId: 'sf-weydan', level: 7, feats: { '7-general': ob.id } });
    const x = pickedSpells(c).find((p) => p.why === 'Deific Obedience')!;
    expect([x.spell.name, x.perDay, x.castRank]).toEqual(['Fleet Step', 1, 3]);
  });
  it('solarian solar weapon takes the picked damage type, traits and group', () => {
    setActiveSystem('sf2e');
    const c = sf({ backgroundId: 'sf-spacefarer', classId: 'solarian', keyAttribute: 'str', picks: { 'class/solar-damage': 'S', 'class/solar-trait-1': 'Two-Hand d10', 'class/solar-group': 'Sword' } });
    const s = buildSheet(c)!;
    const w = s.strikes.filter((x) => x.name.startsWith('Solar weapon'));
    expect(w.map((x) => x.damage.split(' ')[0].replace(/\+.*/, ''))).toEqual(['1d8', '1d10']);
    expect(w[0].damage).toMatch(/slashing/);
    expect(subclassProblems({ ...c, picks: { ...c.picks, 'class/solar-trait-2': 'Trip' } }).join(' ')).toMatch(/count as both/);
  });
});
