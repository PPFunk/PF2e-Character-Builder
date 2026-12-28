import { describe, expect, it } from 'vitest';
import { attributes, backgroundProblems, buildSheet, featSlots, featsForSlot, prereqStatus, emptyChoices, extraSkillCount, ancestryProblems, freeBoostProblems, skillProblems, subclassProblems } from './character';
import type { Choices } from './character';

// A dwarf fighter: Con/Wis/free(Str) - Cha, Warrior (Str + Con), key Str, free Str/Dex/Con/Wis
const dwarfFighter = (): Choices => ({
  ...emptyChoices(), name: 'Brakka',
  ancestryId: 'dwarf', heritageId: 'rock-dwarf', ancestryFree: ['str'],
  backgroundId: 'warrior', backgroundBoost: 'str', backgroundFree: 'con',
  classId: 'fighter', keyAttribute: 'str', classSkillChoice: 'Athletics',
  freeBoosts: ['str', 'dex', 'con', 'wis'],
  extraSkills: ['Acrobatics', 'Medicine', 'Survival'],
});

describe('attributes', () => {
  it('adds boosts and flaws from every source', () => {
    const a = attributes(dwarfFighter());
    expect(a.str.mod).toBe(4); // ancestry, background, class, free
    expect(a.con.mod).toBe(3);
    expect(a.wis.mod).toBe(2);
    expect(a.dex.mod).toBe(1);
    expect(a.int.mod).toBe(0);
    expect(a.cha.mod).toBe(-1); // dwarf flaw
  });
  it('alternative ancestry boosts remove the flaw', () => {
    const c = { ...dwarfFighter(), altAncestryBoosts: true, ancestryFree: ['str', 'cha'] as Choices['ancestryFree'] };
    const a = attributes(c);
    expect(a.cha.mod).toBe(1);
    expect(a.wis.mod).toBe(1);
    expect(ancestryProblems(c)).toEqual([]);
  });
});

describe('sheet', () => {
  it('works out level 1 numbers for a dwarf fighter', () => {
    const s = buildSheet(dwarfFighter())!;
    expect(s.hp).toBe(10 + 10 + 3);
    expect(s.ac).toBe(10 + 1 + 3); // unarmored, trained
    expect(s.perception).toBe(2 + 5); // expert
    expect(s.saves.map((x) => x.total)).toEqual([3 + 5, 1 + 5, 2 + 3]);
    expect(s.classDC).toBe(10 + 4 + 3);
    expect(s.skills.find((x) => x.name === 'Athletics')!.total).toBe(4 + 3);
    expect(s.skills.find((x) => x.name === 'Warfare Lore')!.total).toBe(0 + 3);
    expect(s.skills.find((x) => x.name === 'Arcana')!.total).toBe(0);
    expect(s.strikes[0].attack).toBe(4 + 5);
  });
  it('gives casters a spell DC', () => {
    const c: Choices = { ...emptyChoices(), ancestryId: 'elf', heritageId: 'cavern-elf', ancestryFree: ['wis'],
      backgroundId: 'scholar', backgroundSkill: 'Occultism', backgroundBoost: 'int', backgroundFree: 'dex',
      classId: 'wizard', keyAttribute: 'int', freeBoosts: ['int', 'dex', 'con', 'wis'] };
    const s = buildSheet(c)!;
    expect(s.attrs.int).toBe(4);
    expect(s.attrs.con).toBe(0); // flaw then boost
    expect(s.spell).toMatchObject({ tradition: 'Arcane', attack: 7, dc: 17 });
    expect(s.senses).toBe('Darkvision');
    expect(extraSkillCount(c)).toBe(2 + 4);
  });
});

describe('validation', () => {
  it('flags repeated free boosts', () => {
    expect(freeBoostProblems({ ...dwarfFighter(), freeBoosts: ['str', 'str', 'con', 'wis'] })).not.toEqual([]);
  });
  it('counts skill picks, with Skilled Human adding one', () => {
    expect(skillProblems(dwarfFighter())).toEqual([]);
    const c = { ...dwarfFighter(), ancestryId: 'human', heritageId: 'skilled-human', ancestryFree: ['str', 'con'] as Choices['ancestryFree'] };
    expect(skillProblems(c)).toEqual(['Pick 1 more skill.']);
  });
});

describe('Player Core content', () => {
  it('has every Player Core option', async () => {
    const { ancestries, heritages, backgrounds, classes } = await import('../rules/pf2e');
    const count = (list: { source?: string }[], book?: string) => list.filter((x) => x.source === book).length;
    const all = [ancestries, heritages, backgrounds, classes];
    expect(all.map((l) => count(l))).toEqual([8, 49, 40, 8]);
    // Player Core 2: common backgrounds only (rare ones have rules the app can't apply yet).
    expect(all.map((l) => count(l, 'player-core-2'))).toEqual([8, 57, 16, 8]);
    expect(all.map((l) => count(l, 'howl-of-the-wild'))).toEqual([6, 29, 0, 0]);
    for (const h of heritages) expect(h.ancestryId).toBeTruthy();
    for (const k of classes) expect(k.combat && k.social && k.exploring && k.intro).toBeTruthy();
  });
  it('every option has its own icon', async () => {
    const { ancestries, heritages, backgrounds, classes } = await import('../rules/pf2e');
    const { hasIcon } = await import('../icons');
    const { allSubclassOptions } = await import('../rules/subclasses');
    const missing = [...ancestries, ...heritages, ...backgrounds, ...classes, ...allSubclassOptions()].filter((x) => !hasIcon(x.id)).map((x) => x.id);
    expect(missing).toEqual([]);
  });
  it('applies heritage effects: HP, senses, trained skill', () => {
    const orc: Choices = { ...emptyChoices(), ancestryId: 'orc', heritageId: 'hold-scarred-orc', ancestryFree: ['str', 'con'],
      backgroundId: 'warrior', backgroundBoost: 'str', backgroundFree: 'con', classId: 'fighter', keyAttribute: 'str', classSkillChoice: 'Athletics',
      freeBoosts: ['str', 'dex', 'con', 'wis'] };
    expect(buildSheet(orc)!.hp).toBe(12 + 10 + 3);
    // Battle-Ready Orc trains Intimidation, same as Warrior: you get one extra skill pick instead.
    const br = { ...orc, heritageId: 'battle-ready-orc' };
    expect(extraSkillCount(br)).toBe(extraSkillCount(orc) + 1);
    const elfChangeling: Choices = { ...orc, ancestryId: 'elf', heritageId: 'changeling', ancestryFree: ['str'] };
    expect(buildSheet(elfChangeling)!.senses).toBe('Darkvision');
  });
  it('needs a named Lore for backgrounds that ask for one', () => {
    const c: Choices = { ...dwarfFighter(), backgroundId: 'scout', backgroundBoost: 'dex' };
    expect(backgroundProblems(c)).toContain('Name your Lore skill.');
    expect(backgroundProblems({ ...c, backgroundLore: 'Forest' })).toEqual([]);
    expect(buildSheet({ ...c, backgroundLore: 'Forest' })!.skills.at(-1)!.name).toBe('Forest Lore');
  });
});

describe('leveling up', () => {
  const lvl = (level: number, extra: Partial<Choices> = {}): Choices => ({ ...dwarfFighter(), level, ...extra });
  it('scales HP and proficiency with level', () => {
    const s = buildSheet(lvl(5))!;
    expect(s.hp).toBe(10 + (10 + 3) * 5);
    expect(s.perception).toBe(2 + 4 + 5); // expert
    expect(s.saves.find((x) => x.name === 'Will')!.total).toBe(2 + 4 + 5); // Bravery at 3: expert
    expect(s.strikes[0].attack).toBe(4 + 6 + 5); // fighter weapon mastery at 5: master
  });
  it('applies level 5 boosts, with partial boosts above +4', () => {
    const c = lvl(10, { levelBoosts: { 5: ['str', 'dex', 'con', 'wis'], 10: ['str', 'dex', 'con', 'wis'] } });
    const a = buildSheet(c)!.attrs;
    expect(a.str).toBe(5); // +4, then two partial boosts
    expect(a.dex).toBe(3);
  });
  it('makes the right feat slots', () => {
    const slots = featSlots(lvl(3)).map((s) => s.key);
    expect(slots).toEqual(['1-ancestry', '1-class', '2-class', '2-skill', '3-general']);
    const wiz = featSlots({ ...lvl(2), classId: 'wizard' }).map((s) => s.key);
    expect(wiz).toEqual(['1-ancestry', '2-class', '2-skill']);
  });
  it('checks skill prerequisites at the slot level', async () => {
    const { feats } = await import('../rules/pf2e-feats');
    const kip = feats.find((f) => f.name === 'Kip Up')!; // master in Acrobatics
    const slot = { key: '8-skill', level: 8, type: 'skill' as const, label: 'Skill feat' };
    expect(prereqStatus(lvl(8), kip, 8).status).toBe('unmet');
    const c = lvl(8, { skillIncreases: { 3: 'Acrobatics', 7: 'Acrobatics' } });
    expect(prereqStatus(c, kip, 8).status).toBe('met');
    expect(featsForSlot(c, slot).some((f) => f.id === kip.id)).toBe(true);
  });

  it('applies subclass effects', () => {
    const base = dwarfFighter();
    // Witch: patron sets the spell list and trains a skill.
    const witch: Choices = { ...base, classId: 'witch', keyAttribute: 'int', classSkillChoice: null, subclass: { patron: 'patron-silence-in-snow' } };
    expect(buildSheet(witch)!.spell!.tradition).toBe('Primal');
    expect(buildSheet(witch)!.skills.find((s) => s.name === 'Nature')!.rank).toBe(1);
    // Bard: muse grants its feat.
    const bard: Choices = { ...base, classId: 'bard', keyAttribute: 'cha', subclass: { muse: 'muse-enigma' } };
    expect(buildSheet(bard)!.feats).toContain('Bardic Lore');
    // Rogue: the racket decides which key attributes are allowed and trains skills.
    const rogue: Choices = { ...base, classId: 'rogue', keyAttribute: 'str', subclass: { racket: 'racket-thief' } };
    expect(subclassProblems(rogue)).toContain('Your racket does not allow that key attribute.');
    const ruffian = { ...rogue, subclass: { racket: 'racket-ruffian' } };
    expect(subclassProblems(ruffian)).toEqual([]);
    const mastermind = { ...rogue, keyAttribute: 'int' as const, subclass: { racket: 'racket-mastermind' } };
    expect(subclassProblems(mastermind)).toEqual(['Pick the extra skill Mastermind trains.']);
    const ranks = buildSheet({ ...mastermind, subclassSkill: 'Occultism' })!.skills;
    expect(ranks.filter((s) => ['Society', 'Occultism'].includes(s.name)).map((s) => s.rank)).toEqual([1, 1]);
    // Cleric: doctrine changes saves; picking nothing is flagged.
    const cleric: Choices = { ...base, classId: 'cleric', keyAttribute: 'wis' };
    expect(subclassProblems(cleric)).toEqual(['Pick your doctrine.', 'Pick your deity (Cleric needs one).']);
    const warpriest = buildSheet({ ...cleric, subclass: { doctrine: 'doctrine-warpriest' } })!;
    expect(warpriest.saves[0].rank).toBe(2);
    expect(warpriest.feats).toContain('Shield Block');
    // Wizard: two picks; Experimental Spellshaping adds a spellshape-only feat slot.
    const wizard: Choices = { ...base, classId: 'wizard', keyAttribute: 'int', subclass: { 'arcane-school': 'arcane-school-mentalism' } };
    expect(subclassProblems(wizard)).toEqual(['Pick your arcane thesis.']);
    const shaper = { ...wizard, subclass: { ...wizard.subclass, 'arcane-thesis': 'arcane-thesis-experimental-spellshaping' } };
    const slot = featSlots(shaper).find((s) => s.trait === 'Spellshape')!;
    expect(featsForSlot(shaper, slot).map((f) => f.name).sort()).toEqual(['Reach Spell', 'Widen Spell']);
    // Fighter has no subclass, so nothing to pick.
    expect(subclassProblems(base)).toEqual([]);
  });
});
