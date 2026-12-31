// The GM screen's panels that players may see beside their character sheet. This is a list of what is let in, so a new
// panel in gmscreen.ts stays with the GM until someone adds it here. Will's rule: nothing that depends on a creature's
// level, or that only the GM should know.
import { gmPanels, type GmPanel } from './gmscreen';
import type { SystemId } from './sources';

export const PLAYER_TABS = [{ id: 'combat', name: 'Combat' }, { id: 'checks', name: 'Checks' }, { id: 'explore', name: 'Exploration' }] as const;
export type PlayerTab = (typeof PLAYER_TABS)[number]['id'];

const SHOWN: Record<PlayerTab, string[]> = {
  combat: ['attacks', 'dying', 'cover', 'detect', 'initiative', 'light', 'fall', 'air', 'size', 'zerog'],
  checks: ['degrees', 'checks', 'flat', 'treat', 'hero'],
  explore: ['rest', 'travel', 'terrain', 'food', 'living', 'weather', 'starship', 'suit', 'gravity', 'atmosphere'],
};
/** Lines written for the GM on a panel that is otherwise for everyone. */
const GM_LINES: Record<string, string[]> = { hero: ['Give'] };

export type PlayerPanel = GmPanel & { playerTab: PlayerTab };
export function playerPanels(system: SystemId): PlayerPanel[] {
  const all = gmPanels(system);
  return PLAYER_TABS.flatMap(({ id: playerTab }) => SHOWN[playerTab].flatMap((id) => {
    const p = all.find((x) => x.id === id);
    return p ? [{ ...p, playerTab, parts: p.parts.map((x) => ('facts' in x ? { facts: x.facts.filter((f) => !GM_LINES[id]?.includes(f.label)) } : x)) }] : [];
  }));
}
