import { describe, expect, it } from 'vitest';
import { sample } from '../../preview/class-tabs/samples';
import { actionLists, CLASS_ACTIONS, SKILL_ACTIONS } from '../rules/actions';
import { allFeatPrintings } from '../rules/all';
import { checkDc, dcSentence, dcTag, levelDc, versusDc } from './checkdcs';
import type { Choices } from './character';
import { featAsAction } from './featactions';

const byName = actionLists(false).byName;
const at = (level: number, more: Partial<Choices> = {}): Choices => ({ ...sample('inventor'), level, ...more });
const tag = (name: string, c: Choices) => { const a = byName.get(name) ?? featAsAction(allFeatPrintings.find((f) => f.name === name)!); const d = checkDc(a, c); return d && dcTag(c, d); };

describe('the DC an action rolls against', () => {
  it('is the standard DC for your level for Overdrive', () => {
    expect([1, 5, 10, 20].map((n) => tag('Overdrive', at(n)))).toEqual(['DC 15', 'DC 20', 'DC 27', 'DC 40']);
  });
  it("goes by the item's level for Craft, starting at yours", () => {
    const c = at(5);
    expect(tag('Craft', c)).toBe('DC 20 for level 5');
    expect([0, 7, 25].map((n) => levelDc(c, 'level', n))).toEqual([14, 23, 50]);
    expect(levelDc(c, 'level', 5, '', 'Rare')).toBe(25);
  });
  it('is harder or easier where the feat says so', () => {
    expect([tag('Helpful Tinkering', at(10)), tag('Trick Shot', at(10)), tag('Accompany', at(8))]).toEqual(['DC 29', 'DC 25', 'DC 29 for level 8']);
  });
  it('takes the level off with proficiency without level', () => {
    const c = at(10, { rules: ['no-level'] });
    expect(tag('Overdrive', c)).toBe('DC 17');
    expect(levelDc(c, 'rank', 3)).toBe(levelDc(c, 'level', 5));
  });
  it('opens Treat Wounds DCs with your Medicine rank', () => {
    expect(tag('Treat Wounds', at(1, { extraSkills: [] }))).toBe('DC 15');
  });
  it("names the target's DC, and never your own", () => {
    expect(['Trip', 'Demoralize', 'Hide', 'Grapple', 'Bon Mot'].map((n) => tag(n, at(3)))).toEqual(['vs Reflex DC', 'vs Will DC', 'vs Perception DC', 'vs Fortitude DC', 'vs Will DC']);
    expect(versusDc('The target must attempt a Will save against your Intimidation DC.')).toBeUndefined();
    expect(tag('Quick Alchemy', at(3))).toBeUndefined();
  });
  it('says it in a sentence for the Simple tab', () => {
    expect(dcSentence(byName.get('Overdrive')!, at(5))).toBe('Roll 20 or higher.');
    expect(dcSentence(byName.get('Craft')!, at(5))).toBe('Roll 20 or higher for an item of level 5.');
  });
  it('never gives a number that depends on what only the GM knows', () => {
    const secret = ['Exploit Vulnerability', 'Recall Knowledge', 'Identify Magic', 'Identify Alchemy', 'Earn Income', 'Trick Magic Item', 'Consult the Spirits', 'Predictable!', 'Battlefront Sabotage'];
    expect(secret.filter((n) => /\d/.test(tag(n, at(5)) ?? ''))).toEqual([]);
  });
  // Whatever new book is loaded: rules that name a level-based DC for an action must have a number.
  it('has a number for every action whose rules mention a DC for your own level', () => {
    const re = /\b(standard|standard-difficulty|easy|hard|high|moderate) DC (for|of) your level/i;
    const all = [...allFeatPrintings.filter((f) => f.actions).map(featAsAction), ...[...Object.values(CLASS_ACTIONS).flat(), ...SKILL_ACTIONS].flatMap((x) => byName.get(x.name) ?? [])];
    const missing = [...new Set(all.filter((a) => re.test(a.text) && checkDc(a, at(5))?.kind !== 'set').map((a) => a.name))];
    expect(missing).toEqual([]);
  });
});
