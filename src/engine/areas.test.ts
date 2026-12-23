import { describe, expect, it } from 'vitest';
import { abilityAreas, areaGrid, areasIn, findAreas, markAreas, spellAreas, splitAreas, weaponAreas } from './areas';
import type { Area } from './areas';

/** Squares per row, top to bottom. */
const rows = (a: Area, size?: number, diagonal?: boolean) => {
  const n = new Map<number, number>();
  for (const [, y] of areaGrid(a, size, diagonal).cells) n.set(y, (n.get(y) ?? 0) + 1);
  return [...n].sort((p, q) => p[0] - q[0]).map(([, c]) => c);
};

describe('squares match the Areas diagram in Player Core', () => {
  it('bursts', () => {
    expect(rows({ shape: 'burst', feet: 5 })).toEqual([2, 2]);
    expect(rows({ shape: 'burst', feet: 10 })).toEqual([2, 4, 4, 2]);
    expect(rows({ shape: 'burst', feet: 15 })).toEqual([2, 4, 6, 6, 4, 2]);
    expect(rows({ shape: 'burst', feet: 20 })).toEqual([2, 6, 6, 8, 8, 6, 6, 2]);
    expect(rows({ shape: 'burst', feet: 30 })).toEqual([2, 6, 8, 10, 10, 12, 12, 10, 10, 8, 6, 2]);
  });
  it('emanations, from Medium and Large creatures', () => {
    expect(rows({ shape: 'emanation', feet: 5 })).toEqual([3, 3, 3]);
    expect(rows({ shape: 'emanation', feet: 10 })).toEqual([3, 5, 5, 5, 3]);
    expect(rows({ shape: 'emanation', feet: 5 }, 2)).toEqual([4, 4, 4, 4]);
    expect(rows({ shape: 'emanation', feet: 10 }, 2)).toEqual([4, 6, 6, 6, 6, 4]);
  });
  it('cones', () => {
    expect(rows({ shape: 'cone', feet: 15 })).toEqual([3, 3, 1]);
    expect(rows({ shape: 'cone', feet: 30 })).toEqual([2, 6, 8, 6, 4, 2]);
    expect(rows({ shape: 'cone', feet: 60 })).toEqual([2, 6, 10, 14, 16, 14, 12, 10, 8, 6, 4, 2]);
    expect(rows({ shape: 'cone', feet: 15 }, 1, true)).toEqual([1, 2, 3]);
    expect(rows({ shape: 'cone', feet: 30 }, 1, true)).toEqual([1, 3, 4, 5, 5, 6]);
    expect(rows({ shape: 'cone', feet: 60 }, 1, true)).toEqual([1, 3, 5, 7, 8, 9, 9, 10, 10, 11, 11, 12]);
  });
  it('lines', () => {
    expect(rows({ shape: 'line', feet: 30 })).toEqual([6]);
    expect(rows({ shape: 'line', feet: 60, width: 10 })).toEqual([12, 12]);
    expect(rows({ shape: 'line', feet: 30 }, 1, true)).toHaveLength(4);
    expect(rows({ shape: 'line', feet: 60 }, 1, true)).toHaveLength(8);
  });
  it('never covers the caster with a cone or line', () => {
    for (const shape of ['cone', 'line'] as const) for (const feet of [5, 10, 15, 20, 30, 60]) for (const size of [1, 2, 3, 4]) for (const d of [false, true]) {
      const { cells, caster: c } = areaGrid({ shape, feet }, size, d);
      expect(cells.some(([x, y]) => x >= c!.x && x < c!.x + size && y >= c!.y && y < c!.y + size)).toBe(false);
    }
  });
});

describe('finding areas in text', () => {
  it('reads the usual wordings', () => {
    expect(areasIn('a 15-foot cone or a 10-foot emanation, then a 15-foot cone')).toEqual([{ shape: 'cone', feet: 15 }, { shape: 'emanation', feet: 10 }]);
    expect(areasIn('a 15-foot or 30-foot emanation')).toEqual([{ shape: 'emanation', feet: 15 }, { shape: 'emanation', feet: 30 }]);
    expect(areasIn("a 60-foot line that's 10 feet wide")).toEqual([{ shape: 'line', feet: 60, width: 10 }]);
    expect(areasIn('**Smoke** ({{aura|/Traits.aspx?ID=542}}, {{fire|/x}}) 15 feet. It burns.')).toEqual([{ shape: 'emanation', feet: 15 }]);
  });
  it('leaves other distances alone', () => {
    for (const t of ['bright light in a 20-foot radius', 'Fly 30 feet in a straight line', 'add 5 feet to the length of a cone', 'a 30-foot range', 'a 10-foot reach']) expect(findAreas(t)).toEqual([]);
  });
  it("uses a spell's Area line before its text", () => {
    expect(spellAreas({ area: '20-foot burst', text: 'like a 60-foot cone' })).toEqual([{ shape: 'burst', feet: 20 }]);
    expect(spellAreas({ area: '30-foot radius, 100-foot-tall cylinder', text: '' })).toEqual([{ shape: 'burst', feet: 30 }]);
    expect(spellAreas({ text: 'a 30-foot cone\n**Heightened (3rd)** a 60-foot cone' })).toEqual([{ shape: 'cone', feet: 30 }]);
  });
  it('gives each ability on a stat block line its own areas', () => {
    const m = abilityAreas('**Smoke** (aura) 15 feet. **Breath** **Effect** a 30-foot cone **Bite** no area');
    expect([...m]).toEqual([['Smoke', [{ shape: 'emanation', feet: 15 }]], ['Breath', [{ shape: 'cone', feet: 30 }]]]);
  });
  it('marks areas and reads the marks back', () => {
    const t = "in a 60-foot line that's 10 feet wide.";
    expect(splitAreas(markAreas(t))).toEqual(['in a ', { label: '60-foot line', area: { shape: 'line', feet: 60, width: 10 } }, " that's 10 feet wide."]);
  });
  it('reads Starfinder area and automatic weapons', () => {
    expect(weaponAreas({ traits: ['Area (cone)'], range: 30 })).toEqual([{ shape: 'cone', feet: 30 }]);
    expect(weaponAreas({ traits: ['Area (burst 10 ft.)'], range: 60 })).toEqual([{ shape: 'burst', feet: 10 }]);
    expect(weaponAreas({ traits: ['Automatic'], range: 30 })).toEqual([{ shape: 'cone', feet: 15, note: 'Auto-Fire' }]);
  });
});
