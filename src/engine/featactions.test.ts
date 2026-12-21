import { describe, expect, it } from 'vitest';
import { emptyChoices, getFeatByName, type Choices } from './character';
import { featActions, featAsAction } from './featactions';
import { actionGlyph } from '../ActionChoices';

const base = (extra: Partial<Choices>): Choices => ({
  ...emptyChoices(), sources: ['player-core', 'player-core-2'], ancestryId: 'tripkee', heritageId: 'riverside-tripkee', ancestryFree: ['str'],
  backgroundId: 'acolyte', backgroundBoost: 'int', backgroundFree: 'con', classId: 'fighter', keyAttribute: 'str', freeBoosts: ['str', 'dex', 'con', 'wis'],
  subclass: {}, ...extra,
});

describe('feat actions on the Actions tab', () => {
  it('puts class feats under the class and ancestry feats under the ancestry, with their cost', () => {
    const charge = getFeatByName('Sudden Charge')!;
    const croak = getFeatByName('Terrifying Croak', null, ['player-core', 'player-core-2'])!;
    const got = featActions(base({ feats: { '1-class': charge.id, '1-ancestry': croak.id } }));
    expect(got.find((x) => x.feat.name === 'Sudden Charge')).toMatchObject({ group: 'class', level: 1 });
    expect(got.find((x) => x.feat.name === 'Terrifying Croak')).toMatchObject({ group: 'ancestry' });
    expect(actionGlyph(charge.actions)).toBe('◆◆');
    expect(actionGlyph(croak.actions)).toBe('◆');
  });
  it('includes granted reactions like Shield Block, once', () => {
    const got = featActions(base({}));
    expect(got.filter((x) => x.feat.name === 'Shield Block')).toHaveLength(1);
    expect(got.find((x) => x.feat.name === 'Shield Block')!.group).toBe('class');
  });
  it('leaves out feats that are not actions', () => {
    const toughness = getFeatByName('Toughness')!;
    expect(featActions(base({ feats: { '3-general': toughness.id }, level: 3 })).some((x) => x.feat.name === 'Toughness')).toBe(false);
  });
  it('writes the trigger into the rules text', () => {
    expect(featAsAction(getFeatByName('Shield Block')!).text).toMatch(/^\*\*Trigger\*\*/);
  });
  it('shows ranges of action costs as symbols', () => {
    expect(actionGlyph('Single Action to Three Actions')).toBe('◆ to ◆◆◆');
    expect(actionGlyph('Reaction or Single Action')).toBe('⟲ or ◆');
  });
});
