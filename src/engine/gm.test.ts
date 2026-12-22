import { describe, expect, it } from 'vitest';
import { GM_TABS, PINNED, gmPanels } from '../rules/gmscreen';
import { dcFor, fallDamage, treasureFor } from './gm';

describe('GM screen calculators', () => {
  it('finds DCs by level and spell rank', () => {
    expect(dcFor('pf2e', 'level', 0)).toBe(14);
    expect(dcFor('pf2e', 'level', 25)).toBe(50);
    expect(dcFor('sf2e', 'rank', 10)).toBe(39);
  });
  it('adds difficulty and rarity together', () => {
    expect(dcFor('pf2e', 'level', 4, 'Very hard')).toBe(24);
    expect(dcFor('pf2e', 'level', 4, 'Easy')).toBe(17);
    expect(dcFor('sf2e', 'level', 5, 'Very easy', 'Rare')).toBe(20);
    expect(dcFor('pf2e', 'rank', 1, '', 'Unique')).toBe(25);
  });
  it('works out falling damage', () => {
    expect(fallDamage(5)).toBe(0);
    expect(fallDamage(35)).toBe(17);
    expect(fallDamage(50, 20)).toBe(15);
    expect(fallDamage(9000)).toBe(750);
    expect(fallDamage(40, 0, 'high')).toBe(40);
    expect(fallDamage(50, 0, 'low')).toBe(10);
  });
  it('adds currency for bigger parties', () => {
    expect(treasureFor('pf2e', 3, 4)).toMatchObject({ total: '500 gp', currency: '120 gp', extra: '' });
    expect(treasureFor('pf2e', 3, 6)).toMatchObject({ currency: '180 gp', extra: '60 gp' });
    expect(treasureFor('sf2e', 20, 5).currency).toBe('1,750,000 credits');
  });
});

describe('GM screen panels', () => {
  for (const system of ['pf2e', 'sf2e'] as const) {
    it(`has unique, filled panels for ${system}`, () => {
      const panels = gmPanels(system);
      expect(new Set(panels.map((p) => p.id)).size).toBe(panels.length);
      for (const p of panels) {
        expect(p.parts.length, p.id).toBeGreaterThan(0);
        expect(GM_TABS.map((t) => t.id), p.id).toContain(p.tab);
        for (const part of p.parts) if ('table' in part) for (const r of part.table.rows) expect(r.length, p.id).toBe(part.table.head.length);
      }
      for (const id of PINNED) expect(panels.some((p) => p.id === id), id).toBe(true);
    });
  }
});
