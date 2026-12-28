// A creature's spells on its encounter card, with a box to check off for every spell, slot or Focus Point it uses.
import type { ReactNode } from 'react';
import { setSpent, spellsLeft } from './engine/creaturespells';
import type { SpellGroup, SpellPool } from './engine/creaturespells';

const plain = (s: string) => s.replace(/\{\{([^|{}]*)\|[^}]*\}\}/g, '$1');

/** One box per use; checked means used. */
function Boxes({ pool, name, spent, onSpent }: { pool: SpellPool; name: string; spent: Record<string, number>; onSpent: (s: Record<string, number>) => void }) {
  const used = Math.min(pool.total, spent[pool.key] ?? 0);
  return (
    <span className="spell-boxes" role="group" aria-label={`${name}: ${pool.total - used} of ${pool.total} left`}>
      {Array.from({ length: pool.total }, (_, i) => (
        <button key={i} className={`spell-box ${i < used ? 'used' : ''}`} role="checkbox" aria-checked={i < used} aria-label={`${name}, ${i + 1} of ${pool.total} used`}
          onClick={() => onSpent(setSpent(spent, pool, i < used ? used - 1 : used + 1))}><span>{i < used ? '✓' : ''}</span></button>
      ))}
    </span>
  );
}

function Group({ g, spent, onSpent, line, levelOff }: { g: SpellGroup } & Shared) {
  const gone = (p?: SpellPool) => p !== undefined && (spent[p.key] ?? 0) >= p.total;
  const numbers = levelOff ? g.numbers.replace(/DC (\d+)/, (_, n) => `DC ${n - levelOff}`) : g.numbers;
  return (
    <div className="spell-group">
      <p className="spell-group-head"><b>{g.title}</b>{numbers && <span>{line(numbers)}</span>}</p>
      {g.focus && <p className="spell-rank"><small>Focus Points</small><Boxes pool={g.focus} name="Focus Point" spent={spent} onSpent={onSpent} /></p>}
      {g.ranks.map((r, i) => (
        <div key={`${r.rank}-${i}`} className="spell-rank">
          <small>{r.rank}</small>
          {r.slots && <Boxes pool={r.slots} name={`${r.rank}-rank slot`} spent={spent} onSpent={onSpent} />}
          <span className={`spell-names ${gone(r.slots) || (g.focus && /^\d/.test(r.rank) && gone(g.focus)) ? 'gone' : ''}`}>
            {r.spells.map((s, k) => (
              <span key={k} className={`spell-name ${gone(s.pool) ? 'gone' : ''}`}>
                {s.pool && <Boxes pool={s.pool} name={plain(s.text)} spent={spent} onSpent={onSpent} />}
                <span>{line(s.text, !r.rank.startsWith('Constant') && !/constant/i.test(s.note ?? ''))}{s.note && <em> ({s.note})</em>}</span>
              </span>
            ))}
          </span>
        </div>
      ))}
      {g.ranks.some((r) => r.guessed) && <p className="spell-guess">Archives of Nethys doesn't list {g.ranks.every((r) => r.guessed || !r.slots) ? "this creature's slots" : 'the slots for every rank'}, so {g.ranks.every((r) => r.guessed || !r.slots) ? 'these are the usual number' : 'the missing ones are a best guess'}.</p>}
    </div>
  );
}

interface Shared {
  spent: Record<string, number>; onSpent: (s: Record<string, number>) => void;
  /** Shows stat block text with its pop-ups and rolls. `cost`: it is a spell to cast, so show how many actions that takes. */
  line: (text: string, cost?: boolean) => ReactNode;
  /** Proficiency without level: what to take off the DCs. */
  levelOff: number;
}

/** A line saying how many spells are left; tap it to open the list and check them off. */
export function CreatureSpells({ groups, open, onOpen, ...rest }: { groups: SpellGroup[]; open: boolean; onOpen: (open: boolean) => void } & Shared) {
  const { left, total } = spellsLeft(groups, rest.spent);
  const main = groups.filter((g) => !g.optional), variants = groups.filter((g) => g.optional);
  return (
    <div className={`run-spells ${open ? 'open' : ''}`}>
      <button className="run-spells-head" aria-expanded={open} onClick={() => onOpen(!open)}>
        <span>Spells</span>
        {total > 0 && <span className="run-spells-left"><b>{left}</b> / {total} left</span>}
        <span className="run-spells-arrow" aria-hidden="true">{open ? '▴' : '▾'}</span>
      </button>
      {open && (
        <div className="run-spells-body">
          {main.map((g, i) => <Group key={i} g={g} {...rest} />)}
          {variants.length > 0 && (
            <details className="spell-variant" open={main.length === 0 || undefined}>
              <summary>Optional extra spells</summary>
              {variants.map((g, i) => <Group key={i} g={g} {...rest} />)}
            </details>
          )}
        </div>
      )}
    </div>
  );
}
