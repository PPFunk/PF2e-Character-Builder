// Pickers for choices inside abilities and feats (dragon type, Assurance's skill, monk path...).
// Each pick is saved in Choices.picks and changes the sheet (see engine/picks.ts).
import type { Choices } from './engine/character';
import { pickKey, pickOptions, pickValue } from './engine/picks';
import type { PickDef } from './rules/picks';

type Set = (patch: Partial<Choices>) => void;

/** Remove every pick (and nested feat) that belongs to a feat slot, when the feat in it changes. */
export function clearOwner(c: Choices, owner: string): Partial<Choices> {
  const picks = Object.fromEntries(Object.entries(c.picks ?? {}).filter(([k]) => !k.startsWith(`${owner}/`) && !k.startsWith(`${owner}>`)));
  const feats = Object.fromEntries(Object.entries(c.feats).filter(([k]) => !k.startsWith(`${owner}>`)));
  return { picks, feats };
}

export function PickControls({ c, set, owner, defs, title }: { c: Choices; set: Set; owner: string; defs: PickDef[]; title?: string }) {
  const shown = defs.filter((d) => d.pick.kind !== 'feat');
  if (!shown.length) return null;
  const put = (key: string, value: string) => {
    const picks = { ...(c.picks ?? {}) };
    if (value) picks[pickKey(owner, key)] = value; else delete picks[pickKey(owner, key)];
    set({ picks });
  };
  return (
    <div className="picks">
      {title && <span className="picks-title">{title}</span>}
      {shown.map((d) => {
        const value = pickValue(c, owner, d.key) ?? '';
        const id = `pick-${owner}-${d.key}`;
        const missing = !value && !d.optional;
        if (d.pick.kind === 'lore' || d.pick.kind === 'text') {
          return (
            <label key={d.key} className={`pick-row ${missing ? 'missing' : ''}`} htmlFor={id}>
              <span>{d.label}</span>
              <input id={id} className="text" value={value} placeholder={d.pick.kind === 'lore' ? 'e.g. Sailing' : d.pick.placeholder}
                onChange={(e) => put(d.key, e.target.value)} />
            </label>
          );
        }
        const options = pickOptions(c, owner, d);
        return (
          <label key={d.key} className={`pick-row ${missing ? 'missing' : ''}`} htmlFor={id}>
            <span>{d.label}</span>
            <select id={id} className="text" value={value} onChange={(e) => put(d.key, e.target.value)}>
              <option value="">{d.optional ? 'None' : options.length ? 'Choose…' : d.pick.kind === 'deity' ? (d.pick.what === 'advanced' ? 'Pick a domain first' : 'Pick your deity first') : 'Nothing to choose yet'}</option>
              {options.map((o) => <option key={o.id} value={o.id} disabled={o.disabled && o.id !== value}>{o.name}{o.note ? ` (${o.note})` : ''}</option>)}
            </select>
          </label>
        );
      })}
    </div>
  );
}
