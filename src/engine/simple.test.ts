import { afterEach, describe, expect, it } from 'vitest';
import { actionLists, CHAMPION_REACTIONS, CLASS_ACTIONS } from '../rules/actions';
import { ACTION_HINTS, SKILL_HINTS } from '../rules/simple';
import { ICON_ART } from '../icon-art';
import { SKILLS } from '../rules/types';
import { feats } from '../rules/all';
import { classes } from '../rules/pf2e';
import { subclassGroups } from '../rules/subclasses';
import { setActiveSystem } from '../rules/sources';
import { buildSheet, emptyChoices } from './character';
import type { Choices } from './character';
import { featAsAction } from './featactions';
import { actionHint, mainStrikes, simpleSpells } from './simple';
import { getSpell, spellSlots, spellsForSlot } from './spells';

const base = (classId: string, extra: Partial<Choices> = {}): Choices => ({
  ...emptyChoices(), ancestryId: 'human', heritageId: 'versatile-human', backgroundId: 'acolyte', classId, level: 1,
  keyAttribute: classes.find((k) => k.id === classId)!.keyAttribute[0], subclass: Object.fromEntries(subclassGroups(classId).map((g) => [g.id, g.options[0].id])), ...extra,
});
/** Fills every slot with the first spell that fits it. */
const fill = (c: Choices): Choices => {
  for (const slot of spellSlots(c)) { const f = spellsForSlot(c, slot)[0]; if (f) c = { ...c, spells: { ...c.spells, [slot.key]: f.id } }; }
  return c;
};
const groups = (c: Choices) => simpleSpells(c, buildSheet(c)!);
afterEach(() => setActiveSystem('pf2e'));

describe('Simple tab', () => {
  it('explains every skill with an icon the app has', () => {
    for (const s of SKILLS) { expect(SKILL_HINTS[s], s).toBeTruthy(); expect(ICON_ART[SKILL_HINTS[s].icon], s).toBeTruthy(); }
  });
  it('has a hand-written line for every class action that costs actions, and only for names that exist', () => {
    const both = [actionLists(false).byName, actionLists(true).byName];
    const names = [...Object.values(CLASS_ACTIONS).flat().map((x) => x.name), ...Object.values(CHAMPION_REACTIONS)];
    const later = ['Master Strike', 'Improvised Mastery', 'Silver Tongue'];
    for (const n of names) {
      const a = both.map((m) => m.get(n)).find(Boolean)!;
      if (/Action|Reaction/.test(a.actions) && !later.includes(n)) expect(ACTION_HINTS[n], n).toBeTruthy();
    }
    for (const n of Object.keys(ACTION_HINTS)) expect(both.some((m) => m.has(n)) || feats.some((f) => f.name === n), n).toBe(true);
  });
  it('sums up any other feat in a short line without rules markup', () => {
    for (const f of feats.filter((x) => x.actions)) {
      const hint = actionHint(featAsAction(f));
      expect(hint.length, f.name).toBeGreaterThan(5);
      expect(hint.length, f.name).toBeLessThan(215);
      expect(hint, f.name).not.toMatch(/\*\*|\[\[/);
    }
  });
  it('casts a prepared spell once per time it was prepared', () => {
    let c = fill(base('wizard'));
    const slots = spellSlots(c).filter((x) => x.rank === 1 && x.kind === 'slot');
    c = { ...c, spells: { ...c.spells, ...Object.fromEntries(slots.map((x) => [x.key, c.spells[slots[0].key]])) } };
    const row = () => groups(c).find((g) => g.id === 'rank-1')!.rows.find((r) => r.spell.id === c.spells[slots[0].key])!;
    expect(row().left).toBe(slots.length);
    for (let i = slots.length; i > 0; i--) { expect(row().left).toBe(i); c = { ...c, used: row().use! }; }
    expect(row().use).toBeNull();
  });
  it('shares slots between the spells a sorcerer knows', () => {
    let c = fill(base('sorcerer'));
    const total = 3;
    for (let i = 0; i < total; i++) c = { ...c, used: groups(c).find((g) => g.id === 'rank-1')!.rows[0].use! };
    expect(groups(c).find((g) => g.id === 'rank-1')!.rows.every((r) => r.use === null)).toBe(true);
    expect(groups(c).find((g) => g.id === 'cantrips')!.rows.every((r) => r.use === undefined)).toBe(true);
  });
  it("counts a cleric's divine font", () => {
    let c = fill(base('cleric', { deityId: 'sarenrae' }));
    c = { ...c, spells: { ...c.spells, font: 'Heal' } };
    const font = () => groups(c).find((g) => g.id === 'font')!;
    expect(getSpell(font().rows[0].spell.id)?.name).toBe('Heal');
    expect(font().note).toBe('4 casts left today');
    c = { ...c, used: font().rows[0].use! };
    expect(font().note).toBe('3 casts left today');
  });
  it('shows no spells for a fighter, and fists only when unarmed', () => {
    const s = buildSheet(base('fighter'))!;
    expect(simpleSpells(base('fighter'), s)).toEqual([]);
    expect(mainStrikes(s).map((x) => x.name)).toEqual(['Fist']);
  });
});
