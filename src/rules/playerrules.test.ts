import { describe, expect, it } from 'vitest';
import { gmPanels } from './gmscreen';
import { playerPanels } from './playerrules';

describe.each(['pf2e', 'sf2e'] as const)('the rules panel on the sheet (%s)', (system) => {
  const ids = playerPanels(system).map((p) => p.id);
  it('keeps what only the GM should know out', () => {
    const gmOnly = ['dc', 'simple', 'recall', 'levels', 'ranks', 'adjust', 'traps', 'damage', 'structures', 'force', 'materials', 'radiation', 'budget', 'creatures', 'story', 'treasure', 'income'];
    expect(ids.filter((id) => gmOnly.includes(id))).toEqual([]);
    expect(JSON.stringify(playerPanels(system))).not.toMatch(/creature's level|byLevel|"tool":"(dc|budget|creatureXp|treasure)"/);
  });
  it('has the everyday rules, each once', () => {
    expect(ids).toEqual(expect.arrayContaining(['attacks', 'dying', 'cover', 'flat', 'degrees', 'treat', 'hero', 'rest']));
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.every((id) => gmPanels(system).some((p) => p.id === id))).toBe(true);
    expect(JSON.stringify(playerPanels(system).find((p) => p.id === 'hero'))).not.toContain('to each player');
  });
});
