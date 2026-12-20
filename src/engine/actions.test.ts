import { describe, expect, it } from 'vitest';
import { actions } from '../rules/pf2e-actions';
import { BASIC, CHAMPION_REACTIONS, CLASS_ACTIONS, DOWNTIME, EXPLORATION, SKILL_ACTIONS, SPECIALTY } from '../rules/actions';
import { SUBCLASSES } from '../rules/subclasses';

describe('actions tab', () => {
  it('every listed action has rules text from Archives of Nethys', () => {
    const names = new Set(actions.map((a) => a.name));
    const listed = [...BASIC, ...SPECIALTY, ...EXPLORATION, ...DOWNTIME, ...SKILL_ACTIONS.map((x) => x.name), ...Object.values(CHAMPION_REACTIONS),
      ...Object.values(CLASS_ACTIONS).flat().map((x) => x.name)];
    expect(listed.filter((n) => !names.has(n))).toEqual([]);
  });
  it('every champion cause names its reaction', () => {
    for (const o of SUBCLASSES.champion[0].options) expect(CHAMPION_REACTIONS[o.id]).toBeTruthy();
  });
});
