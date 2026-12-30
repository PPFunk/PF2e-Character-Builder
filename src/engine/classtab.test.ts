// The class tabs: the rules text they cut into parts, and that every class's tab has something in it.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CLASS_IDS, isStarfinder, missedFeats, sample } from '../../preview/class-tabs/samples';
import { ClassTab } from '../ClassTab';
import { DiceProvider } from '../Dice';
import { setActiveSystem } from '../rules/sources';
import { optionTexts, subclassGroups } from '../rules/subclasses';
import { buildSheet, getFeatByName } from './character';
import { ampText, bloodMagic, canRefocus, curseParts, familiarPicks, fullRest, IMPLEMENT_PARTS, ikonParts, labeled, maxCurse, overdriveDamage, refocus, section, setCurse, tacticsPrepared, vitality, WAY_PARTS } from './classtab';
import { grantedSpells } from './spells';

const options = (classId: string, i = 0) => subclassGroups(classId)[i].options;

describe('class tabs', () => {
  it.each(CLASS_IDS)('%s: the tab opens with the sample character, and nothing it needs is missing', (id) => {
    const c = sample(id);
    setActiveSystem(isStarfinder(id) ? 'sf2e' : 'pf2e');
    const html = renderToStaticMarkup(createElement(DiceProvider, null, createElement(ClassTab, { c, set: () => {}, s: buildSheet(c)! })));
    expect({ top: /ct-(state|day)/.test(html), wrong: html.match(/.{30}(undefined|NaN|ct-empty">(?!Refocus)).{60}/)?.[0], rules: html.split('How it works')[1]?.includes('feat-row'), missed: missedFeats(id) })
      .toEqual({ top: true, wrong: undefined, rules: true, missed: [] });
  });
  it('cuts every ikon into immanence and transcendence', () => {
    for (const o of Object.values(optionTexts('ikon'))) { const t = ikonParts(o.text); expect([o.name, Boolean(t.usage && t.immanence && t.transcendence), t.name.length < 45]).toEqual([o.name, true, true]); }
  });
  it('finds every curse, blood magic, implement benefit and gunslinger deed', () => {
    for (const o of options('oracle')) expect([o.name, curseParts(o.text).about.length > 20 || Object.keys(curseParts(o.text).stages).length > 0, /^Curse of/i.test(curseParts(o.text).name)]).toEqual([o.name, true, true]);
    for (const o of options('sorcerer')) expect([o.name, bloodMagic(o.text).text.length > 20]).toEqual([o.name, true]);
    for (const o of Object.values(optionTexts('implement'))) expect([o.name, IMPLEMENT_PARTS.every((h) => section(o.text, h, IMPLEMENT_PARTS))]).toEqual([o.name, true]);
    for (const o of options('gunslinger')) expect([o.name, WAY_PARTS.every((h) => section(o.text, h, WAY_PARTS))]).toEqual([o.name, true]);
  });
  it('finds the Starfinder subclass parts', () => {
    for (const o of options('mystic')) expect([o.name, labeled(o.text, 'Harmony') !== '', labeled(o.text, 'Perfect Harmony') !== '']).toEqual([o.name, true, true]);
    for (const o of options('operative')) expect([o.name, labeled(o.text, 'Exploit') !== '', labeled(o.text, 'Enhanced Exploit') !== '']).toEqual([o.name, true, true]);
    for (const o of options('witchwarper')) expect([o.name, labeled(o.text, 'Quantum Field') !== '']).toEqual([o.name, true]);
    for (const o of options('witchwarper', 1)) expect([o.name, labeled(o.text, 'Anchoring Effect') !== '']).toEqual([o.name, true]);
  });
  it('knows the amp of every psi cantrip', () => {
    const c = sample('psychic');
    for (const o of options('psychic')) {
      const psi = grantedSpells({ ...c, subclass: { ...c.subclass, 'conscious-mind': o.id } }).filter((g) => /psi cantrip/i.test(g.why));
      expect(psi.length).toBeGreaterThan(1);
      for (const g of psi) expect([o.name, g.name, ampText(o.text, psi.map((x) => x.name), g.name, g.spell?.text ?? '').amp !== '']).toEqual([o.name, g.name, true]);
    }
  });
  it('grows with level', () => {
    expect([1, 7, 15, 19].map(tacticsPrepared)).toEqual([3, 4, 5, 6]);
    expect([1, 11, 17].map(maxCurse)).toEqual([2, 3, 4]);
    expect([familiarPicks(1, false), familiarPicks(6, true)]).toEqual([3, 6]);
    expect(vitality(1, 1)).toEqual({ max: 10, transfer: 10, perTurn: 4 });
    expect([overdriveDamage(4, 1, 'success'), overdriveDamage(4, 7, 'critical')]).toEqual([2, 6]);
    expect(getFeatByName('Enhanced Familiar', 'witch')).toBeTruthy();
  });
  it('resting: Refocus lowers a curse and fills a vitality network, a full rest clears the day but keeps names', () => {
    const o = sample('oracle'), cursed = { ...o, subclass: { mystery: 'mystery-cosmos' }, ...setCurse({ ...o, subclass: { mystery: 'mystery-cosmos' } }, 2) };
    expect([cursed.classPlay?.curse, cursed.effects?.enfeebled]).toEqual(['2', 2]);
    const after = { ...cursed, ...refocus(cursed, 1) };
    expect([after.classPlay?.curse, after.effects?.enfeebled]).toEqual(['1', 1]);
    const slept = { ...cursed, ...fullRest(cursed) };
    expect([slept.classPlay, slept.effects]).toEqual([{}, {}]);
    const m = { ...sample('mystic'), classPlay: { drained: '12', bond: 'Jax' } };
    expect([canRefocus(m, 1), refocus(m, 1).classPlay, fullRest(m).classPlay]).toEqual([true, { bond: 'Jax' }, { bond: 'Jax' }]);
    const w = { ...sample('witch'), classPlay: { 'fam-name': 'Hemlock', 'fam-hurt': '5', familiar: 'Flier', hexed: '1' } };
    expect(fullRest(w).classPlay).toEqual({ 'fam-name': 'Hemlock', familiar: 'Flier' });
  });
});
