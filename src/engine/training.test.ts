import { describe, expect, it } from 'vitest';
import { feats } from '../rules/all';
import { LORES, SKILL_RANKS, TRAINS } from '../rules/archetypes';
import { FEAT_LORES, FEAT_TRAINS, HERITAGE_LORES } from '../rules/featskills';
import { FEAT_PICKS, HERITAGE_PICKS, SF_FEAT_PICKS } from '../rules/picks';
import { heritages } from '../rules/pf2e';
import { SKILLS } from '../rules/types';
import { buildSheet, emptyChoices, getFeatByName, grantedFeatNames, levelProblems, prereqStatus, skillRanksAt, type Choices } from './character';
import { foundryCharacter } from './foundry';
import { pickOptions, pickSources, pickSummary } from './picks';
import { featTraining, trainingNote } from './training';

const PF = ['player-core', 'player-core-2'], SF = ['sf-player-core'];
const id = (name: string, sources = PF) => getFeatByName(name, null, sources)!.id;
/** An elf fighter whose background, Warrior, gives Intimidation and Warfare Lore. */
const hero = (feat: Record<string, string>, more: Partial<Choices> = {}): Choices => ({
  ...emptyChoices(), sources: PF, name: 'Test', level: 1, ancestryId: 'elf', heritageId: 'ancient-elf', ancestryFree: ['str', null],
  backgroundId: 'warrior', backgroundBoost: 'str', backgroundFree: 'con', classId: 'fighter', keyAttribute: 'str', classSkillChoice: 'Athletics',
  freeBoosts: ['str', 'dex', 'con', 'wis'], ...more, feats: Object.fromEntries(Object.entries(feat).map(([k, n]) => [k, id(n, more.sources)])),
});
const A = '1-ancestry';
const lore = (c: Choices, name: string) => buildSheet(c)!.skills.find((s) => s.name === name);
const defs = (c: Choices, owner = A) => pickSources(c).find((s) => s.owner === owner)?.defs ?? [];

describe('feats that train skills', () => {
  it('Elven Lore trains Arcana, Nature and Elf Lore', () => {
    const c = hero({ [A]: 'Elven Lore' });
    expect(skillRanksAt(hero({}), 1)).toMatchObject({ Arcana: 0, Nature: 0 });
    expect(skillRanksAt(c, 1)).toMatchObject({ Arcana: 1, Nature: 1 });
    expect(lore(c, 'Elf Lore')?.rank).toBe(1);
    expect([3, 7, 15].map((level) => lore({ ...c, level }, 'Elf Lore')?.rank)).toEqual([2, 3, 4]);
    expect(trainingNote(c, A)).toBe('Arcana, Nature and Elf Lore');
    expect(defs(c)).toEqual([]);
  });

  it('asks for another skill, or a Lore you name, in place of one you already have', () => {
    const c = hero({ [A]: 'Elven Lore' }, { extraSkills: ['Arcana'] });
    expect(defs(c).map((d) => d.label)).toEqual(['Skill instead of Arcana (already trained)']);
    expect(levelProblems(c).join()).toContain('Elven Lore: choose skill instead of arcana');
    const key = `${A}/${defs(c)[0].key}`;
    expect(pickOptions(c, A, defs(c)[0]).filter((o) => o.disabled).map((o) => o.id)).toEqual(expect.arrayContaining(['Arcana', 'Nature']));
    expect(skillRanksAt({ ...c, picks: { [key]: 'Stealth' } }, 1)).toMatchObject({ Arcana: 1, Nature: 1, Stealth: 1 });
    expect(levelProblems({ ...c, picks: { [key]: 'lore:' } }).join()).toContain('Elven Lore: choose');
    const sailor = { ...c, picks: { [key]: 'lore:sailing lore ' } };
    expect(levelProblems(sailor).join()).not.toContain('Elven Lore');
    expect(lore(sailor, 'sailing lore')?.rank).toBe(1);
    expect(pickSummary(sailor)[0].text).toBe('sailing lore');
  });

  it('lets Nephilim Lore and Gnome Obsession name their Lore', () => {
    const n = hero({ [A]: 'Nephilim Lore' }, { backgroundId: 'farmhand', picks: { [`${A}/lore`]: 'Heaven', [`${A}/train-0`]: 'Diplomacy' } });
    expect(skillRanksAt(n, 1)).toMatchObject({ Diplomacy: 1, Intimidation: 0, Religion: 1 });
    expect(lore(n, 'Heaven Lore')?.rank).toBe(1);
    const free = defs({ ...n, extraSkills: ['Diplomacy'] }).find((d) => d.key === 'train-0')!;
    expect(free.label).toBe('Skill of your choice (already trained in Diplomacy)');
    const g = hero({ [A]: 'Gnome Obsession' }, { level: 3, picks: { [`${A}/lore`]: 'Clockwork' } });
    expect(lore(g, 'Clockwork Lore')).toMatchObject({ rank: 2, assurance: 10 + 4 + 3 });
    const z = hero({ [A]: 'Lizardfolk Lore' }, { level: 3, picks: { [`${A}/lore`]: 'Astrology Lore' } });
    expect(lore(z, 'Astrology Lore')?.rank).toBe(2);
  });

  it('gives a feat instead when the rules say so', () => {
    const c = hero({ [A]: "Stonemason's Eye" });
    expect([skillRanksAt(c, 1).Crafting, grantedFeatNames(c).includes('Specialty Crafting (Stonemasonry)')]).toEqual([1, false]);
    const crafter = { ...c, extraSkills: ['Crafting' as const] };
    expect([defs(crafter), grantedFeatNames(crafter).includes('Specialty Crafting (Stonemasonry)')]).toEqual([[], true]);
  });

  it('points out a skill chosen twice', () => {
    const c = hero({ [A]: 'Elven Lore', '3-general': 'Skill Training' }, { level: 3, picks: { '3-general/skill': 'Nature' } });
    expect(levelProblems(c)).toContain('Skill Training: you are already trained in Nature, so choose another skill.');
    expect(featTraining({ ...c, picks: { '3-general/skill': 'Stealth' } }).flatMap((t) => t.repeats)).toEqual([]);
  });

  it('counts one Lore from two sources once, at its best rank', () => {
    const c = hero({ '3-general': 'Additional Lore' }, { level: 3, picks: { '3-general/lore': 'warfare' } });
    expect(buildSheet(c)!.skills.filter((s) => /warfare/i.test(s.name)).map((s) => s.rank)).toEqual([2]);
    expect(prereqStatus(c, getFeatByName('Unmistakable Lore')!, 3).status).toBe('met');
  });

  it("keeps a skill trained for the day off prerequisites and out of Foundry's file", () => {
    const c = hero({ [A]: 'Ancestral Longevity' }, { picks: { [`${A}/today`]: 'Medicine' } });
    expect(buildSheet(c)!.skills.find((s) => s.name === 'Medicine')!.rank).toBe(1);
    expect(skillRanksAt(c, 1).Medicine).toBe(0);
    expect(prereqStatus(c, getFeatByName('Battle Medicine')!, 1).status).toBe('unmet');
    expect(foundryCharacter(c, 'x').skills.final.medicine).toBe(0);
    expect(levelProblems(hero({ [A]: 'Ancestral Longevity' })).join()).not.toContain('Longevity');
  });

  it('gives an enigma bard Bardic Lore', () => {
    const c = hero({}, { classId: 'bard', keyAttribute: 'cha', subclass: { muse: 'muse-enigma' } });
    expect(lore(c, 'Bardic Lore')?.rank).toBe(1);
  });

  it('covers Starfinder feats and heritages', () => {
    const c = hero({ [A]: 'Android Lore' }, { sources: SF, ancestryId: 'sf-android', heritageId: 'sf-artificial-scion-android', backgroundId: null });
    expect(skillRanksAt(c, 1)).toMatchObject({ Crafting: 1, Thievery: 1, Computers: 1 });
    expect(HERITAGE_PICKS['sf-damaya-lashunta']).toBeTruthy();
  });

  it('sends the skills and Lores to Foundry', () => {
    const c = hero({ [A]: 'Elven Lore', '3-general': 'Additional Lore' }, { level: 3, extraSkills: ['Arcana'], picks: { [`${A}/swap-0-Arcana`]: 'lore:Sailing', '3-general/lore': 'Pie' } });
    const f = foundryCharacter(c, 'x');
    expect(f.lores).toEqual(expect.arrayContaining([{ name: 'Elf Lore', rank: 2 }, { name: 'Sailing Lore', rank: 1 }, { name: 'Pie Lore', rank: 1 + 1 }]));
    expect(f.skills).toMatchObject({ base: { nature: 0, arcana: 1 }, final: { nature: 1, arcana: 1 } });
    expect(f.feats.find((x) => x.name === 'Elven Lore')!.answers).toContainEqual({ on: ['Elven Lore', 'Additional Lore'], pick: ['Elf', 'Elf Lore'], any: true });
  });
});

describe('training tables', () => {
  it('name real feats and heritages', () => {
    expect([...Object.keys(FEAT_TRAINS), ...Object.keys(FEAT_LORES)].filter((n) => !getFeatByName(n))).toEqual([]);
    expect([...Object.keys(HERITAGE_LORES), ...Object.keys(HERITAGE_PICKS)].filter((h) => !heritages.some((x) => x.id === h))).toEqual([]);
  });

  it('match what every feat says it trains', () => {
    const wrong: string[] = [];
    for (const f of feats) {
      const text = f.text.replace(/’/g, "'");
      const picks = [...(FEAT_PICKS[f.name] ?? []), ...(SF_FEAT_PICKS[f.name] ?? [])];
      const rules = JSON.stringify([TRAINS[f.name], FEAT_TRAINS[f.name], SKILL_RANKS[f.name], picks]);
      // "You gain the trained proficiency rank in X and Y.", "You are trained in X."
      for (const m of text.matchAll(/(?:^|[.\n] ?|\band )(?:Thanks to your extra devotion, )?you (?:gain the trained proficiency(?: rank)? in|(?:are|become) trained in|'re trained in) ((?:(?!, and you)[^.;])*)/gi)) {
        for (const s of SKILLS) if (new RegExp(`\\b${s}\\b`).test(m[1]) && !rules.includes(`"${s}"`)) wrong.push(`${f.name}: ${s}`);
      }
      const givesLore = /gain the Additional Lore/.test(text) || /trained in [\w ]*\bLore\b/.test(text.replace(/If you[^.]*\./g, ''));
      if (givesLore && !FEAT_LORES[f.name] && !LORES[f.name] && !picks.some((d) => d.pick.kind === 'lore' || (d.pick.kind === 'list' && d.pick.options.some((o) => o.lore)))) wrong.push(`${f.name}: Lore`);
      for (const l of FEAT_LORES[f.name]?.names ?? []) if (!text.includes(l)) wrong.push(`${f.name}: ${l} is not in its text`);
    }
    expect([...new Set(wrong)]).toEqual([]);
  });
});
