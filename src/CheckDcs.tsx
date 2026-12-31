// What an action rolls against, next to the action: a short tag on its line, and the full answer when it is open.
import { useState } from 'react';
import { useReadOnly } from './Common';
import type { Choices } from './engine/character';
import { checkDc, dcTag, levelDc, pickRange, type CheckDc } from './engine/checkdcs';
import { RARITIES } from './engine/gm';
import type { ActionDef } from './rules/pf2e-actions';

type Pick = Extract<CheckDc, { kind: 'pick' }>;

/** "DC 20", "vs Will DC": goes in the small line under an action's name. */
export function DcTag({ a, c }: { a: ActionDef; c: Choices }) {
  const d = checkDc(a, c);
  return d ? <span className="dc-tag">{dcTag(c, d)}</span> : null;
}

/** A DC that depends on something's level: pick the level (and rarity) and read the number. It starts at the character's level. */
export function DcPicker({ c, d, value, onChange }: { c: Choices; d: Pick; /** Where the level is kept, when it should be remembered. */ value?: number; onChange?: (n: number) => void }) {
  const [own, setOwn] = useState(d.start);
  const [rarity, setRarity] = useState('Common');
  const fixed = useReadOnly() && Boolean(onChange);
  const n = value ?? own, to = onChange ?? setOwn, [min, max] = pickRange(d.of);
  const label = `${d.what[0].toUpperCase()}${d.what.slice(1)} ${d.of}`;
  return (
    <span className="dc-pick">
      <span className="dc-answer"><small>DC</small><b aria-live="polite">{levelDc(c, d.of, n, d.difficulty, rarity)}</b></span>
      <span className="dc-field"><small>{label}</small>
        {fixed ? <b>{n}</b> : <span className="stepper">
          <button type="button" aria-label={`Lower ${label.toLowerCase()}`} disabled={n <= min} onClick={() => to(n - 1)}>−</button>
          <b>{n}</b>
          <button type="button" aria-label={`Raise ${label.toLowerCase()}`} disabled={n >= max} onClick={() => to(n + 1)}>+</button>
        </span>}
      </span>
      {d.rarity && <label className="dc-field"><small>Rarity</small>
        <select className="text" value={rarity} onChange={(e) => setRarity(e.target.value)}>{RARITIES.map((r) => <option key={r}>{r}</option>)}</select></label>}
    </span>
  );
}

/** The whole answer, at the top of an open action. */
export function DcHelp({ a, c }: { a: ActionDef; c: Choices }) {
  const d = checkDc(a, c);
  if (!d) return null;
  if (d.kind === 'pick') return (
    <div className="dc-help"><DcPicker c={c} d={d} />
      <p className="small">{d.difficulty || 'Standard'} DC for the {d.what}'s {d.of}. It starts at {d.of === 'rank' ? 'the highest rank for your level' : 'your level'}.{d.note && ` ${d.note}`}</p></div>
  );
  return (
    <p className="small dc-help">
      {d.kind === 'set' && <><b>DC {d.dc}</b> {d.why}. Your GM can change it.</>}
      {d.kind === 'ranks' && <><b>DC</b> {d.rows.map((r) => `${r.dc} (${r.rank.toLowerCase()})`).join(', ')}.{d.rows.length > 1 && ' A higher DC heals more; you choose before you roll.'}</>}
      {d.kind === 'versus' && (d.text.startsWith('DC') ? <><b>{d.text}</b></> : <><b>Rolls against</b> the target's {d.text}. Your GM has the number.</>)}
    </p>
  );
}
