import { describe, expect, it } from 'vitest';
import { heritages } from '../rules/pf2e';
import { heritageActions, heritageText } from '../rules/heritageactions';

const get = (id: string) => heritages.find((h) => h.id === id)!;

describe('actions from heritages', () => {
  it('finds an action for every heritage whose text says it gives one', () => {
    const named = heritages.flatMap((h) => {
      // A surki's evolutions come at higher levels: they stay in the text.
      const m = h.summary.split('**Evolution**')[0].match(/gain the ([A-Z][A-Za-z' ]+?) (?:reaction|action|free action|activity)\b/);
      return m ? [{ h, name: m[1] }] : [];
    });
    expect(named).toHaveLength(12);
    for (const { h, name } of named) expect(heritageActions(h).map((a) => a.name)).toEqual([name]);
  });
  it('has rules text and a link for each one', () => {
    const all = heritages.flatMap((h) => heritageActions(h).map((a) => ({ id: h.id, a })));
    expect(all).toHaveLength(19);
    for (const { a } of all) {
      expect(a.text.length).toBeGreaterThan(40);
      expect(a.url).toBeTruthy();
    }
  });
  it('takes an action out of the description when it is shown on its own', () => {
    const kobold = get('venomtail-kobold');
    expect(heritageText(kobold)).toMatch(/You gain the Tail Toxin action\.$/);
    expect(heritageActions(kobold)[0]).toMatchObject({ actions: 'Single Action', traits: ['Manipulate'] });
    expect(heritageActions(kobold)[0].text).toMatch(/^\*\*Frequency\*\* once per day/);
  });
  it('shows the trigger of a Starfinder reaction', () => {
    expect(heritageActions(get('sf-unbound-lashunta'))[0].text).toMatch(/^\*\*Trigger\*\*/);
  });
  it('gives nothing for other heritages', () => {
    expect(heritageActions(get('cavern-elf'))).toEqual([]);
    expect(heritageActions(undefined)).toEqual([]);
  });
});
