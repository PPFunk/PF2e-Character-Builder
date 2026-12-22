import { afterEach, describe, expect, it } from 'vitest';
import { addJoinedCampaign, campaignLink, createCampaign, deleteCampaign, refreshJoined, setCampaignRules, setShare } from '../campaignStore';
import { createCharacter, deleteCharacter, getCharacter } from '../roster';
import { classes } from '../rules/pf2e';
import { itemByName, startingWealth } from '../rules/equipment';
import { optionalRulesFor } from '../rules/optional';
import { setActiveSystem } from '../rules/sources';
import { bombAttack } from './alchemy';
import { archetypeOffers } from './archetypes';
import { attributesAt, buildSheet, classProblems, emptyChoices, extraSkillCount, featSlots, featsForSlot, getFeatByName, grantedFeatNames, levelProblems, prof, skillRanksAt } from './character';
import type { Choices, Sheet } from './character';
import { creatureXp, creatureXpFor, encounterXp, withoutLevel } from './encounters';
import { inPlay, skillPotency } from './optional';

const make = (classId: string, level: number, extra: Partial<Choices> = {}): Choices => ({
  ...emptyChoices(), sources: ['player-core', 'player-core-2'], ancestryId: 'human', heritageId: 'versatile-human', ancestryFree: ['str', 'con'],
  backgroundId: 'warrior', backgroundBoost: 'str', backgroundFree: 'con', freeBoosts: ['str', 'dex', 'con', 'cha'],
  classId, keyAttribute: classes.find((x) => x.id === classId)!.keyAttribute[0], level, ...extra,
});
const sf = (level: number, extra: Partial<Choices> = {}): Choices => make('soldier', level, { sources: ['sf-player-core'], ancestryId: 'sf-human', heritageId: null, ...extra });
const nums = (s: Sheet) => ({ ac: s.ac, perception: s.perception, saves: s.saves.map((x) => x.total), hit: s.strikes[0].attack });
const sum = (parts: { value: number }[]) => parts.reduce((t, p) => t + p.value, 0);
const getWeapon = (n: string) => itemByName(n).id;
afterEach(() => setActiveSystem('pf2e'));

describe('free archetype', () => {
  it('adds an archetype-only class feat at every even level', () => {
    const c = make('fighter', 20, { rules: ['free-archetype'] });
    const extra = featSlots(c).filter((s) => s.archetypeOnly);
    expect(extra.map((s) => s.level)).toEqual([2, 4, 6, 8, 10, 12, 14, 16, 18, 20]);
    expect(featSlots({ ...c, rules: [] }).length).toBe(featSlots(c).length - 10);
    const list = featsForSlot(c, extra[0]);
    expect(list.length).toBeGreaterThan(10);
    expect(list.every((f) => archetypeOffers(c, f, extra[0]).length > 0)).toBe(true);
  });
  it('opens the rest of the archetype, and caps Resiliency at half the level', () => {
    const id = (n: string) => getFeatByName(n)!.id;
    const c = make('wizard', 4, { rules: ['free-archetype'], feats: { '2-class-free': id('Fighter Dedication'), '2-class': id('Basic Maneuver'), '4-class-free': id('Fighter Resiliency'), '4-class': id('Reactive Striker') } });
    expect(featsForSlot({ ...c, feats: { '2-class-free': c.feats['2-class-free'] } }, featSlots(c).find((s) => s.key === '4-class-free')!).map((f) => f.name)).toContain('Fighter Resiliency');
    const part = (x: Choices) => buildSheet(x)!.hpParts.find((p) => p.label === 'Fighter Resiliency')?.value;
    expect(part(c)).toBe(6);
  });
});

describe('automatic bonus progression', () => {
  const on = { rules: ['auto-bonus'] };
  it('matches the GM Core table', () => {
    const at = (level: number) => {
      const a = nums(buildSheet(make('fighter', level, on))!), b = nums(buildSheet(make('fighter', level))!);
      return [a.hit - b.hit, buildSheet(make('fighter', level, on))!.strikes[0].damage[0], a.ac - b.ac, a.perception - b.perception, ...a.saves.map((x, i) => x - b.saves[i])].join(' ');
    };
    expect(at(1)).toBe('0 1 0 0 0 0 0');
    expect(at(2)).toBe('1 1 0 0 0 0 0');
    expect(at(4)).toBe('1 2 0 0 0 0 0');
    expect(at(8)).toBe('1 2 1 1 1 1 1');
    expect(at(13)).toBe('2 3 2 2 1 1 1');
    expect(at(20)).toBe('3 4 3 3 3 3 3');
    expect([3, 6, 9, 13, 15, 17, 20].map((L) => skillPotency(L).join(''))).toEqual(['1', '11', '21', '221', '2221', '32211', '332211']);
  });
  it('adds skill bonuses, the level 17 attribute, and lists every part', () => {
    const c = make('fighter', 17, { ...on, potencySkills: ['Athletics', 'Stealth'], apex: 'wis' });
    const s = buildSheet(c)!, plain = buildSheet({ ...c, rules: [] })!;
    const skill = (x: Sheet, n: string) => x.skills.find((k) => k.name === n)!;
    expect(skill(s, 'Athletics').total - skill(plain, 'Athletics').total).toBe(3);
    expect(skill(s, 'Stealth').total - skill(plain, 'Stealth').total).toBe(2);
    expect(sum(skill(s, 'Athletics').parts)).toBe(skill(s, 'Athletics').total);
    expect(sum(s.acParts)).toBe(s.ac);
    expect(sum(s.perceptionParts)).toBe(s.perception);
    expect(s.attrs.wis).toBe(4);
    expect(attributesAt({ ...c, apex: 'str' }, 17).str).toBe(attributesAt(c, 17).str + 1);
    expect(attributesAt(c, 16).wis).toBe(plain.attrs.wis);
    expect(levelProblems(c).join()).toContain('pick 3 more skills');
  });
  it('replaces the bonuses of better bombs and Starfinder grades', () => {
    const bomb = { name: "Alchemist's Fire (Greater)" };
    const a = make('alchemist', 9);
    expect(bombAttack(a, bomb) - bombAttack({ ...a, ...on }, bomb)).toBe(1); // +2 item bonus becomes +1 potency
    setActiveSystem('sf2e');
    const gear = { inventory: { 'sf-weapon-advanced-acid-dart-rifle-35': 1 } };
    const hit = (x: Partial<Choices>) => { const s = buildSheet(sf(1, { ...gear, ...x }))!.gearStrikes['sf-weapon-advanced-acid-dart-rifle-35']; return `${s.damage[0]} ${s.attackParts.some((p) => /tracking/.test(p.label))}`; };
    expect(hit({})).toBe('2 true');
    expect(hit(on)).toBe('1 false');
  });
});

describe('proficiency without level', () => {
  it('leaves level out and makes untrained -2', () => {
    expect([prof(0, null), prof(1, null), prof(4, null), prof(0, 5), prof(1, 5)]).toEqual([-2, 2, 8, 0, 7]);
    const c = make('fighter', 5), off = buildSheet(c)!, s = buildSheet({ ...c, rules: ['no-level'] })!;
    expect(off.saves.map((x, i) => x.total - s.saves[i].total)).toEqual([5, 5, 5]);
    expect([off.ac - s.ac, off.classDC - s.classDC, off.strikes[0].attack - s.strikes[0].attack]).toEqual([5, 5, 5]);
    const untrained = s.skills.find((x) => x.rank === 0)!;
    expect(untrained.total).toBe(sum(untrained.parts));
    expect(sum(s.acParts)).toBe(s.ac);
  });
  it('uses the other creature XP table', () => {
    expect([creatureXp(1, 5, true), creatureXp(12, 5, true), creatureXp(13, 5, true), creatureXp(12, 5)]).toEqual([18, 160, undefined, undefined]);
    expect(creatureXpFor(10, true)).toHaveLength(15);
    expect(encounterXp([{ id: 'a', name: '', level: 5, count: 2 }, { id: 'b', name: '', level: 7, count: 1 }], 5, true)).toBe(140);
    expect(withoutLevel({ level: 3, ac: 18, perception: 9, fort: 10, ref: null, will: 6 })).toEqual({ level: 3, ac: 15, perception: 6, fort: 7, ref: null, will: 3 });
  });
});

describe('level 0 characters', () => {
  it('have no class, a few skills, and one simple weapon', () => {
    const saved = make('fighter', 0, { rules: ['level-0'], inventory: { [getWeapon('Dagger')]: 1, [getWeapon('Spear')]: 1 } });
    const c = inPlay(saved);
    expect(saved.classId).toBe('fighter');
    expect(extraSkillCount(c)).toBe(2);
    expect(classProblems(c)).toHaveLength(1);
    const s = buildSheet({ ...c, simpleWeapon: 'Dagger' })!;
    expect(s.hp).toBe(8 + s.attrs.con);
    expect(sum(s.hpParts)).toBe(s.hp);
    expect(s.saves.every((x) => x.rank === 1)).toBe(true);
    expect(s.saves[0].total).toBe(s.attrs.con + 2);
    const by = (n: string) => Object.values(s.gearStrikes).find((x) => x.name === n)!;
    expect([by('Dagger').trained, by('Spear').trained, s.strikes[0].trained]).toEqual([true, false, true]);
    expect(featSlots(c)).toEqual([]);
    expect(startingWealth(0)).toBe(500);
    expect(inPlay({ ...saved, level: 1 }).classId).toBe('fighter');
  });
});

describe('Starfinder variants', () => {
  it('are only offered in Starfinder', () => {
    expect(optionalRulesFor('pf2e')).toHaveLength(4);
    expect(optionalRulesFor('sf2e')).toHaveLength(8);
  });
  it('ancestry paragon gives 11 ancestry feats', () => {
    const levels = featSlots(sf(20, { rules: ['ancestry-paragon'] })).filter((s) => s.type === 'ancestry').map((s) => s.level);
    expect(levels).toEqual([1, 1, 3, 5, 7, 9, 11, 13, 15, 17, 19]);
  });
  it('skill paragon trains, raises and gives the feats of one skill', () => {
    setActiveSystem('sf2e');
    const on = { rules: ['skill-paragon'], paragonSkill: 'Medicine' as const };
    expect([1, 3, 7, 15].map((L) => skillRanksAt(sf(L, on), L).Medicine)).toEqual([1, 2, 3, 4]);
    const feats = (L: number) => grantedFeatNames(sf(L, on));
    expect(feats(1)).toContain('Battle Medicine');
    expect(feats(15).length).toBeGreaterThan(feats(1).length);
    expect(grantedFeatNames(sf(15))).not.toContain('Battle Medicine');
    // Already trained in it: another skill instead.
    const s = skillRanksAt(sf(1), 1), known = (Object.keys(s) as (keyof typeof s)[]).find((k) => s[k])!;
    expect(extraSkillCount(sf(1, { ...on, paragonSkill: known }))).toBe(extraSkillCount(sf(1)) + 1);
  });
});

describe('campaign rules on characters', () => {
  it('follow the campaign a character is in, and stop when it goes', () => {
    const k = createCampaign('Test', '');
    setCampaignRules(k, ['free-archetype']);
    const id = createCharacter(campaignLink(k)), other = createCharacter();
    expect(getCharacter(id).choices.rules).toEqual(['free-archetype']);
    setCampaignRules(k, ['no-level', 'auto-bonus']);
    expect(getCharacter(id).choices.rules).toEqual(['no-level', 'auto-bonus']);
    expect(getCharacter(other).choices.rules).toBeUndefined();
    deleteCampaign(k);
    expect(getCharacter(id).choices).toMatchObject({ campaignId: null, rules: [] });
    [id, other].forEach(deleteCharacter);
  });
  it('reach a player through the shared campaign, also characters added before rules existed', () => {
    const id = createCharacter();
    addJoinedCampaign('CODE', 'Shared', '', 'Gm');
    setShare('CODE', { code: 'CODE', role: 'player', gmName: 'Gm', characters: [id] });
    refreshJoined('CODE', 'Shared', '', 'Gm');
    expect(getCharacter(id).choices.campaignId).toBeUndefined();
    refreshJoined('CODE', 'Shared', '', 'Gm', ['auto-bonus']);
    expect(getCharacter(id).choices).toMatchObject({ campaignId: 'CODE', rules: ['auto-bonus'] });
    deleteCampaign('CODE'); deleteCharacter(id);
  });
});
