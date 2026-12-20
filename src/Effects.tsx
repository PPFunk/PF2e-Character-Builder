// Effect toggles on the character sheet: Rage, panache, Hunt Prey, help from allies, cover, conditions.
// Turning one on changes the numbers everywhere on the sheet (they glow green when raised, red when lowered).
import { useState } from 'react';
import type { Choices } from './engine/character';
import { effectInfo } from './engine/character';
import { availableEffects, GROUP_NAMES, type EffectDef, type EffectGroup } from './engine/effects';
import { gainTemp } from './engine/hp';

type Set = (patch: Partial<Choices>) => void;

/** Switches an effect on (value 1) or off. Rage also gives its temporary Hit Points. */
function toggle(c: Choices, set: Set, def: EffectDef, value: number) {
  const effects = { ...(c.effects ?? {}) };
  if (value > 0) effects[def.id] = value; else delete effects[def.id];
  let patch: Partial<Choices> = { effects };
  if (def.id === 'rage' && value > 0 && !c.effects?.rage) {
    const info = effectInfo(c);
    patch = { ...patch, ...gainTemp(c, Math.max(0, info.level + info.con)) };
  }
  set(patch);
}

const label = (def: EffectDef, value: number) => (value && def.valueName ? def.valueName(value) : def.name);

function Chip({ c, set, def }: { c: Choices; set: Set; def: EffectDef }) {
  const value = c.effects?.[def.id] ?? 0;
  const on = value > 0;
  return (
    <span className={`fx-chip ${on ? 'on' : ''} fx-${def.group}`}>
      <button className="fx-name" aria-pressed={on} title={def.text} onClick={() => toggle(c, set, def, on ? 0 : 1)}>
        <span className="fx-dot" aria-hidden="true" />{label(def, value)}
      </button>
      {on && def.max && (
        <span className="fx-step">
          <button aria-label={`Lower ${def.name}`} onClick={() => toggle(c, set, def, value - 1)}>−</button>
          <button aria-label={`Raise ${def.name}`} disabled={value >= def.max} onClick={() => toggle(c, set, def, value + 1)}>+</button>
        </span>
      )}
    </span>
  );
}

/** The Effects panel at the top of the Combat tab. */
export function EffectsPanel({ c, set }: { c: Choices; set: Set }) {
  const defs = availableEffects(effectInfo(c));
  const on = defs.filter((d) => (c.effects?.[d.id] ?? 0) > 0);
  const [more, setMore] = useState(false);
  const [adding, setAdding] = useState(false);
  const groups: EffectGroup[] = ['class', 'help', 'position'];
  // Your own abilities are always shown; the rest fold away unless one of them is on.
  const shown = (g: EffectGroup) => g === 'class' || more || on.some((d) => d.group === g);
  const conditionsOn = on.filter((d) => d.group === 'condition');
  return (
    <div className="fx-panel">
      <div className="casting-head">
        <h3>Effects <small className="row-sub">Turn on what's happening now; the numbers update everywhere</small></h3>
        <button className="reset" disabled={!on.length} onClick={() => set({ effects: {} })}>Turn all off</button>
      </div>
      {groups.filter(shown).map((g) => {
        const list = defs.filter((d) => d.group === g && (g === 'class' || more || (c.effects?.[d.id] ?? 0) > 0));
        if (!list.length) return null;
        return (
          <div key={g} className="fx-group">
            <span className="fx-group-name">{GROUP_NAMES[g]}</span>
            <span className="fx-chips">{list.map((d) => <Chip key={d.id} c={c} set={set} def={d} />)}</span>
          </div>
        );
      })}
      <div className="fx-group">
        <span className="fx-group-name">{GROUP_NAMES.condition}</span>
        <span className="fx-chips">
          {conditionsOn.map((d) => <Chip key={d.id} c={c} set={set} def={d} />)}
          <button className="fx-add" onClick={() => setAdding(true)}>+ Add condition</button>
        </span>
      </div>
      <button className="link fx-more" onClick={() => setMore(!more)}>{more ? 'Show fewer' : 'More: help from allies, cover'}</button>
      {adding && <ConditionList c={c} set={set} defs={defs.filter((d) => d.group === 'condition')} onClose={() => setAdding(false)} />}
      {on.length > 0 && (
        <ul className="fx-active">
          {on.map((d) => <li key={d.id}><b>{label(d, c.effects![d.id])}:</b> {d.text}</li>)}
        </ul>
      )}
    </div>
  );
}

/** "Add condition": every condition with what it does. Set a value before adding, and change it after. */
function ConditionList({ c, set, defs, onClose }: { c: Choices; set: Set; defs: EffectDef[]; onClose: () => void }) {
  const [pending, setPending] = useState<Record<string, number>>({});
  const [query, setQuery] = useState('');
  const list = [...defs].sort((a, b) => a.name.localeCompare(b.name)).filter((d) => d.name.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal cond-list-modal" role="dialog" aria-label="Add condition" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head"><h2>Add condition</h2><button className="icon-btn" aria-label="Close" onClick={onClose}>×</button></div>
        <div className="modal-tools"><input className="text" value={query} placeholder="Search conditions" onChange={(e) => setQuery(e.target.value)} /></div>
        <div className="cond-list">
          {list.map((d) => {
            const value = c.effects?.[d.id] ?? 0;
            const on = value > 0;
            const want = pending[d.id] ?? 1;
            const shownValue = on ? value : want;
            const change = (n: number) => (on ? toggle(c, set, d, n) : setPending({ ...pending, [d.id]: n }));
            return (
              <div key={d.id} className={`cond-row ${on ? 'on' : ''}`}>
                <div className="cond-row-text">
                  <b>{d.name}{d.max ? ` ${shownValue}` : ''}</b>
                  <span>{d.text}</span>
                </div>
                <div className="cond-row-tools">
                  {d.max && (
                    <span className="stepper">
                      <button aria-label={`Lower ${d.name}`} disabled={shownValue <= 1} onClick={() => change(shownValue - 1)}>−</button>
                      <b>{shownValue}</b>
                      <button aria-label={`Raise ${d.name}`} disabled={shownValue >= d.max} onClick={() => change(shownValue + 1)}>+</button>
                    </span>
                  )}
                  {on
                    ? <button className="cond-remove" onClick={() => toggle(c, set, d, 0)}>Remove</button>
                    : <button className="cond-add" onClick={() => toggle(c, set, d, d.max ? want : 1)}>Add</button>}
                </div>
              </div>
            );
          })}
          {list.length === 0 && <p className="hint">No condition matches.</p>}
        </div>
        <div className="confirm-foot"><button className="confirm-ok" onClick={onClose}>Done</button></div>
      </div>
    </div>
  );
}

/** Small chips under the character header showing what's on, each with an × to turn it off. */
export function ActiveEffects({ c, set }: { c: Choices; set: Set }) {
  const defs = availableEffects(effectInfo(c)).filter((d) => (c.effects?.[d.id] ?? 0) > 0);
  if (!defs.length) return null;
  return (
    <div className="fx-head">
      {defs.map((d) => (
        <span key={d.id} className={`fx-tag fx-${d.group}`} title={d.text}>
          {label(d, c.effects![d.id])}
          <button aria-label={`Turn off ${d.name}`} onClick={() => toggle(c, set, d, 0)}>×</button>
        </span>
      ))}
    </div>
  );
}

/** Class name for a number moved by effects: green when raised, red when lowered. */
export const fxClass = (n: number | undefined) => (!n ? '' : n > 0 ? 'fx-up' : 'fx-down');
