// The creatures of an encounter one by one, for running the fight.
import type { Encounter } from '../campaignStore';
import { creatureByUrl } from '../rules/creatures';
import type { Creature } from '../rules/creatures';
import type { SystemId } from '../rules/sources';

/** One creature on the table: a row of the encounter, numbered when there are several with the same name. */
export interface Combatant { key: string; label: string; name: string; level: number; book?: Creature; hp?: number }

/** Every creature in the encounter, one by one ("Goblin Warrior 1", "Goblin Warrior 2"...). */
export function combatants(enc: Encounter, system: SystemId): Combatant[] {
  const out: Combatant[] = [];
  for (const row of enc.creatures ?? []) {
    const book = creatureByUrl(system, row.ref);
    const name = book?.name ?? (row.name.trim() || 'Creature');
    for (let i = 1; i <= row.count; i++) out.push({ key: `${row.id}:${i}`, label: name, name, level: row.level, book, hp: book?.hp ?? row.hp });
  }
  // Number creatures that share a name, across rows too.
  const total: Record<string, number> = {};
  for (const c of out) total[c.name] = (total[c.name] ?? 0) + 1;
  const seen: Record<string, number> = {};
  for (const c of out) if (total[c.name] > 1) c.label = `${c.name} ${(seen[c.name] = (seen[c.name] ?? 0) + 1)}`;
  return out;
}

