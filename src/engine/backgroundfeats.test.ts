import { describe, expect, it } from 'vitest';
import { backgroundFeat, backgroundFeats, backgrounds } from '../rules/pf2e';
import { getGrantedFeat } from './character';

describe('background feats', () => {
  it('every background feat has rules text to show', () => {
    for (const b of backgrounds) for (const n of backgroundFeats(b, null)) {
      expect(getGrantedFeat(n, null, b.source ? [b.source] : undefined)?.text, `${b.name}: ${n}`).toBeTruthy();
    }
  });
  it('lists each possible feat until the skill is picked', () => {
    const b = backgrounds.find((x) => x.name === 'Martial Disciple')!;
    expect(backgroundFeats(b, null)).toEqual(['Cat Fall', 'Quick Jump']);
    expect(backgroundFeats(b, 'Athletics')).toEqual(['Quick Jump']);
    expect(backgroundFeat(b, null)).toBe('Cat Fall or Quick Jump');
  });
  it('finds a feat whose name carries its choice', () => {
    expect(getGrantedFeat('Assurance (Athletics)')?.name).toBe('Assurance');
  });
});
