import { describe, expect, it } from 'vitest';
import { actions } from '../rules/pf2e-actions';
import { BASIC, CHAMPION_REACTIONS, CLASS_ACTIONS, DOWNTIME, EXPLORATION, SKILL_ACTIONS, SPECIALTY, actionLists } from '../rules/actions';
import { actions as sfActions } from '../rules/sf2e-actions';
import { sfClasses } from '../rules/sf2e';
import { SUBCLASSES } from '../rules/subclasses';

describe('actions tab', () => {
  it('every listed action has rules text from Archives of Nethys', () => {
    const names = new Set(actions.map((a) => a.name));
    const listed = [...BASIC, ...SPECIALTY, ...EXPLORATION, ...DOWNTIME, ...SKILL_ACTIONS.map((x) => x.name), ...Object.values(CHAMPION_REACTIONS),
      ...Object.entries(CLASS_ACTIONS).filter(([id]) => !sfClasses.some((k) => k.id === id)).flatMap(([, v]) => v).map((x) => x.name)];
    expect(listed.filter((n) => !names.has(n))).toEqual([]);
  });
  it('every Starfinder class and skill action has rules text', () => {
    const names = new Set(sfActions.map((a) => a.name));
    const sf = actionLists(true);
    const listed = [...sf.specialty.filter((n) => !['Mount', 'Sustain an Effect'].includes(n)), ...sf.skill.map((x) => x.name),
      ...sfClasses.flatMap((k) => CLASS_ACTIONS[k.id] ?? []).map((x) => x.name)];
    expect(listed.filter((n) => !names.has(n))).toEqual([]);
  });
  it('every champion cause names its reaction', () => {
    for (const o of SUBCLASSES.champion[0].options) expect(CHAMPION_REACTIONS[o.id]).toBeTruthy();
  });
});
