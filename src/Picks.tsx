// Pickers for choices inside abilities and feats (dragon type, Assurance's skill, monk path...).
// Each pick is saved in Choices.picks and changes the sheet (see engine/picks.ts).
import { useState } from 'react';
import { ACTION_GLYPH } from './ActionChoices';
import { RulesText, SpellDetail } from './App';
import { AreaMark } from './AreaShapes';
import { spellAreas } from './engine/areas';
import type { Choices } from './engine/character';
import { pickKey, pickOptions, pickValue, pruneClassPicks, spellOptions, spellTaken } from './engine/picks';
import { getSpell, RANK_LABEL } from './engine/spells';
import { weaponPickOptions } from './engine/weaponpicks';
import { Icon } from './icons';
import { aonUrl } from './rules/sources';
import { isLorePick, LORE_PICK, type PickDef } from './rules/picks';

/** A closed drop-down cuts longer options short, so lists that have them open in a window instead. */
const LONG_OPTION = 38;

type Set = (patch: Partial<Choices>) => void;

/** Remove every pick (and nested feat) that belongs to a feat slot, when the feat in it changes. */
export function clearOwner(c: Choices, owner: string): Partial<Choices> {
  const picks = Object.fromEntries(Object.entries(c.picks ?? {}).filter(([k]) => !k.startsWith(`${owner}/`) && !k.startsWith(`${owner}>`)));
  const feats = Object.fromEntries(Object.entries(c.feats).filter(([k]) => !k.startsWith(`${owner}>`)));
  return { picks, feats };
}

interface Option { id: string; name: string; note?: string; disabled?: boolean; group?: string }
/** The options of a drop-down, under headings when they have them (weapons by category). */
export function PickOptions({ options, value }: { options: Option[]; value?: string }) {
  const show = (list: Option[]) => list.map((o) => <option key={o.id} value={o.id} disabled={o.disabled && o.id !== value}>{o.name}{o.note ? ` (${o.note})` : ''}</option>);
  const groups = [...new Set(options.map((o) => o.group))];
  // One heading says nothing the label doesn't.
  return groups.filter(Boolean).length < 2 ? <>{show(options)}</> : <>{groups.map((g) => (g ? <optgroup key={g} label={g}>{show(options.filter((o) => o.group === g))}</optgroup> : show(options.filter((o) => !o.group))))}</>;
}

export function PickControls({ c, set, owner, defs, title }: { c: Choices; set: Set; owner: string; defs: PickDef[]; title?: string }) {
  const [picking, setPicking] = useState<PickDef | null>(null);
  const shown = defs.filter((d) => d.pick.kind !== 'feat');
  if (!shown.length) return null;
  const put = (key: string, value: string) => {
    const picks = { ...(c.picks ?? {}) };
    if (value) picks[pickKey(owner, key)] = value; else delete picks[pickKey(owner, key)];
    // A cantrip picked from one tradition's list doesn't fit another's.
    for (const d of defs) if (d.pick.kind === 'spell' && d.pick.traditionFrom === key) delete picks[pickKey(owner, d.key)];
    // Advanced Design swaps the list of weapons an innovation can start from.
    for (const d of defs) if (d.pick.kind === 'weapon' && d.pick.advancedDesign && d.key !== key && key.startsWith('mod-')) {
      const before = weaponPickOptions(c, owner, d.key, d.pick).find((o) => o.id === pickValue(c, owner, d.key));
      if (before && !before.stray && weaponPickOptions({ ...c, picks }, owner, d.key, d.pick).find((o) => o.id === before.id)?.stray) delete picks[pickKey(owner, d.key)];
    }
    set(owner === 'class' ? pruneClassPicks({ ...c, picks }) : { picks });
  };
  return (
    <div className="picks">
      {title && <span className="picks-title">{title}</span>}
      {shown.map((d) => {
        const value = pickValue(c, owner, d.key) ?? '';
        const id = `pick-${owner}-${d.key}`;
        const missing = !value.replace(LORE_PICK, '').trim() && !d.optional;
        if (d.pick.kind === 'lore' || d.pick.kind === 'text') {
          return (
            <label key={d.key} className={`pick-row ${missing ? 'missing' : ''}`} htmlFor={id}>
              <span>{d.label}</span>
              <input id={id} className="text" value={value} placeholder={d.pick.kind === 'lore' ? d.pick.example ?? 'e.g. Sailing' : d.pick.placeholder}
                onChange={(e) => put(d.key, e.target.value)} />
            </label>
          );
        }
        if (d.pick.kind === 'spell') {
          const spell = getSpell(value);
          const waiting = d.pick.traditionFrom && !pickValue(c, owner, d.pick.traditionFrom);
          return (
            <button key={d.key} id={id} className={`slot ${spell ? 'filled' : ''}`} disabled={Boolean(waiting)} onClick={() => setPicking(d)}>
              <span className="ring small"><Icon name={spell && spell.type !== 'Cantrip' ? 'spells' : 'sparkle'} size={18} /></span>
              <span className="slot-label"><small>{d.label}</small>{spell?.name ?? (waiting ? 'Pick a tradition first' : d.optional ? 'Choose a spell (optional)' : 'Choose a spell')}</span>
              {spell && spell.rarity !== 'common' && <span className="flag rare-flag">{spell.rarity}</span>}
              <span className="chev">›</span>
            </button>
          );
        }
        // Options with rules of their own open in a window, so they can be read before choosing.
        const options = pickOptions(c, owner, d);
        if ((d.pick.kind === 'list' || d.pick.kind === 'deity') && options.some((o) => o.text || (o.note && o.name.length + o.note.length > LONG_OPTION))) {
          const o = options.find((x) => x.id === value);
          return (
            <button key={d.key} id={id} className={`slot ${o ? 'filled' : ''}`} onClick={() => setPicking(d)}>
              <span className="ring small"><Icon name="subclass" size={18} /></span>
              <span className="slot-label"><small>{d.label}</small>{o ? <>{o.name}{o.note && <small className="row-sub"> {o.note}</small>}</> : d.optional ? 'Choose (optional)' : 'Choose one'}</span>
              <span className="chev">›</span>
            </button>
          );
        }
        // "A Lore skill you name" opens a box for the name.
        const lore = d.pick.kind === 'skill' && isLorePick(value);
        return (
          <label key={d.key} className={`pick-row ${missing ? 'missing' : ''}`} htmlFor={id}>
            <span>{d.label}</span>
            <select id={id} className="text" value={lore ? LORE_PICK : value} onChange={(e) => put(d.key, e.target.value)}>
              <option value="">{d.optional ? 'None' : options.length ? 'Choose…' : d.pick.kind === 'deity' ? (d.pick.what === 'advanced' ? 'Pick a domain first' : 'Pick your deity first') : 'Nothing to choose yet'}</option>
              <PickOptions options={options} value={value} />
            </select>
            {lore && <input className="text" autoFocus={value === LORE_PICK} aria-label="Lore name" placeholder="Name the Lore, e.g. Sailing" value={value.slice(LORE_PICK.length)}
              onChange={(e) => put(d.key, LORE_PICK + e.target.value)} />}
          </label>
        );
      })}
      {(picking?.pick.kind === 'list' || picking?.pick.kind === 'deity') && <OptionWindow c={c} owner={owner} def={picking} onClose={() => setPicking(null)} onPick={(id) => { put(picking.key, id); setPicking(null); }} />}
      {picking?.pick.kind === 'spell' && <SpellWindow c={c} owner={owner} def={picking} onClose={() => setPicking(null)} onPick={(id) => { put(picking.key, id); setPicking(null); }} />}
    </div>
  );
}

/** Options with their rules (ikons, tactics, apparitions, modifications...). */
export function OptionWindow({ c, owner, def, onPick, onClose }: { c: Choices; owner: string; def: PickDef; onPick: (id: string) => void; onClose: () => void }) {
  const value = pickValue(c, owner, def.key);
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(value ?? null);
  const list = pickOptions(c, owner, def);
  const shown = list.filter((o) => !q || `${o.name} ${o.note ?? ''}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal" role="dialog" aria-label={def.label} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>{def.label}</h2>
          <button className="x" aria-label="Close" onClick={onClose}>×</button>
        </div>
        {list.length > 8 && <div className="modal-tools"><input className="text" placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} /></div>}
        <div className="feat-list">
          {shown.length === 0 && <p className="empty">Nothing matches.</p>}
          {shown.map((o) => {
            const mine = o.id === value;
            const why = !mine && o.disabled ? 'Already chosen' : undefined;
            return (
              <div key={o.id} className={`feat ${open === o.id ? 'open' : ''} ${mine ? 'current' : ''}`}>
                <div className="spell-line">
                  <button className="feat-row" onClick={() => (o.text ? setOpen(open === o.id ? null : o.id) : !why && !mine && onPick(o.id))}>
                    <span className="feat-name">{o.name}<small className="row-sub"> {why ? `${why}. ` : ''}{o.note}</small></span>
                  </button>
                  {mine ? <button className="quick-add on" aria-label={`Remove ${o.name}`} title={`Chosen. Tap to remove ${o.name}`} onClick={() => onPick('')}>✓</button>
                    : <button className="quick-add" aria-label={`Choose ${o.name}`} title={why ?? `Choose ${o.name}`} disabled={Boolean(why)} onClick={() => onPick(o.id)}>+</button>}
                </div>
                {open === o.id && o.text && (
                  <div className="feat-detail">
                    <RulesText text={o.text} />
                    {o.url && <p className="small"><a href={aonUrl(o.url)} target="_blank" rel="noreferrer">Full rules on Archives of Nethys</a></p>}
                    <div className="feat-actions">
                      {mine ? <button onClick={() => onPick('')}>Remove this choice</button>
                        : <button className="primary" disabled={Boolean(why)} title={why} onClick={() => onPick(o.id)}>Choose {o.name}</button>}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/** The spells a feat or heritage lets you choose from, with their rules. */
function SpellWindow({ c, owner, def, onPick, onClose }: { c: Choices; owner: string; def: PickDef; onPick: (id: string) => void; onClose: () => void }) {
  const value = pickValue(c, owner, def.key);
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(value ?? null);
  const taken = spellTaken(c, owner, def);
  const list = spellOptions(c, owner, def);
  const shown = list.filter((s) => !q || `${s.name} ${s.traits.join(' ')} ${s.summary}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal" role="dialog" aria-label={def.label} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>{def.label}</h2>
          <button className="x" aria-label="Close" onClick={onClose}>×</button>
        </div>
        {list.length > 8 && <div className="modal-tools"><input className="text" placeholder="Search spells" value={q} onChange={(e) => setQ(e.target.value)} /></div>}
        <div className="feat-list">
          {shown.length === 0 && <p className="empty">{list.length ? 'No spells match.' : 'Nothing to choose from yet. This feat builds on another choice, so make that one first.'}</p>}
          {shown.map((s) => {
            const mine = s.id === value;
            const why = mine ? undefined : taken(s);
            return (
              <div key={s.id} className={`feat ${open === s.id ? 'open' : ''} ${mine ? 'current' : ''}`}>
                <div className="spell-line">
                  <button className="feat-row" onClick={() => setOpen(open === s.id ? null : s.id)}>
                    <span className="feat-lvl" title={s.type === 'Cantrip' ? 'Cantrip' : RANK_LABEL(s.rank)}>{s.type === 'Cantrip' ? 'C' : s.type === 'Focus' ? 'F' : s.rank}</span>
                    <span className="feat-name">{s.name} {s.actions && <span className="act" title={s.actions}>{ACTION_GLYPH[s.actions] ?? ''}</span>}<AreaMark areas={spellAreas(s)} /><small className="row-sub"> {why ? `${why[0].toUpperCase()}${why.slice(1)}. ` : ''}{s.summary}</small></span>
                    {s.rarity !== 'common' && <span className="flag rare-flag">{s.rarity}</span>}
                  </button>
                  {mine ? <button className="quick-add on" aria-label={`Remove ${s.name}`} title={`Chosen. Tap to remove ${s.name}`} onClick={() => onPick('')}>✓</button>
                    : <button className="quick-add" aria-label={`Choose ${s.name}`} title={why ?? `Choose ${s.name}`} disabled={Boolean(why)} onClick={() => onPick(s.id)}>+</button>}
                </div>
                {open === s.id && (
                  <div className="feat-detail">
                    <SpellDetail s={s} />
                    <div className="feat-actions">
                      {mine ? <button onClick={() => onPick('')}>Remove this spell</button>
                        : <button className="primary" disabled={Boolean(why)} title={why} onClick={() => onPick(s.id)}>Take {s.name}</button>}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
