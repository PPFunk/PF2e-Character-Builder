import { describe, expect, it } from 'vitest';
import { splitActionChoices } from '../ActionChoices';
import { spells } from '../rules/pf2e-spells';
import { spells as sfSpells } from '../rules/sf2e-spells';
import { actions as sfActions } from '../rules/sf2e-actions';

const spell = (name: string, list = spells) => list.find((s) => s.name === name)!;

describe('action choices', () => {
  it('splits Heal into 1, 2 and 3 action choices, in order, before Heightened', () => {
    const heal = spell('Heal');
    const p = splitActionChoices(heal.text, heal.name, heal.actions);
    expect(p.choices.map((c) => c.cost)).toEqual(['Single Action', 'Two Actions', 'Three Actions']);
    expect(p.choices[0].text).toBe('The spell has a range of touch.');
    expect(p.choices[1].traits).toBe('concentrate');
    expect(p.choices[2].text).toMatch(/30-foot emanation/);
    expect(p.before).toMatch(/^You channel vital energy/);
    expect(p.after).toMatch(/^\*\*Heightened \(\+1\)\*\*/);
  });
  it('handles Starfinder bold traits', () => {
    const harm = spell('Harm', sfSpells);
    const p = splitActionChoices(harm.text, harm.name, harm.actions);
    expect(p.choices[1].traits).toBe('concentrate');
    expect(p.choices[1].text).toMatch(/^The spell has a range of 30 feet/);
  });
  it('adds a hand-written summary for spells described in one paragraph', () => {
    const fb = spell('Force Barrage');
    const p = splitActionChoices(fb.text, fb.name, fb.actions);
    expect(p.choices).toHaveLength(3);
    expect(p.note).toBeTruthy();
    expect(p.after).toMatch(/^\*\*Heightened/);
  });
  it('turns envoy Lead by Example into a 2 action choice', () => {
    const a = sfActions.find((x) => x.name === "Get 'Em")!;
    const p = splitActionChoices(a.text, a.name, a.actions);
    expect(p.choices.map((c) => c.cost)).toEqual(['Single Action', 'Two Actions']);
    expect(p.choices[1].text).toMatch(/^The effect above, and also: Strike the target/);
  });
  it('leaves single-cost spells alone', () => {
    const s = spell('Fear');
    expect(splitActionChoices(s.text, s.name, s.actions).choices).toEqual([]);
  });
});

describe('cost label', () => {
  it('reads plainly', async () => {
    const { costLabel } = await import('../ActionChoices');
    expect(costLabel('Single Action to Three Actions')).toBe('◆ to ◆◆◆ (1 to 3 actions)');
    expect(costLabel('Two Actions')).toBe('◆◆ (2 actions)');
    expect(costLabel('10 minutes')).toBe('10 minutes');
  });
});
