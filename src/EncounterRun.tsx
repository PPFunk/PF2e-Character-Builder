// A saved encounter at the table: one card per creature with HP, damage/heal, conditions and spells to check off.
import { useState } from 'react';
import type { ReactNode } from 'react';
import { Icon } from './icons';
import { RollCheck } from './Dice';
import type { Encounter } from './campaignStore';
import { budgetFor, encounterXp, THREATS, withoutLevel } from './engine/encounters';
import { applyDamage, applyHeal, applyTemp, conditionDef, conditionPenalty, conditionsFor, freshState, maxHpWith } from './engine/conditions';
import type { CreatureState, Stat } from './engine/conditions';
import { combatants } from './engine/combatants';
import type { Combatant } from './engine/combatants';
import { toLines } from './engine/dice';
import type { SystemId } from './rules/sources';
import { CreatureSpells } from './CreatureSpells';
import { creatureSpells, spellPools } from './engine/creaturespells';

const sign = (n: number) => (n >= 0 ? `+${n}` : `${n}`);

/** A number with its condition penalty applied; shown red when lowered. With `roll` (what to call the roll), tapping it rolls. */
export function Num({ label, base, stat, on, plus = true, roll }: { label: string; base: number | null; stat: Stat; on: Record<string, number>; plus?: boolean; roll?: string }) {
  if (base === null) return null;
  const pen = conditionPenalty(stat, on);
  const v = base + pen;
  if (roll) return <RollCheck label={roll} bonus={v} className={`roll-line ${pen ? 'lowered' : ''}`} parts={pen ? toLines([{ label: 'Stat block', value: base }, { label: 'Conditions', value: pen }]) : undefined}>{label} {sign(v)}</RollCheck>;
  return <span className={pen ? 'lowered' : ''} title={pen ? `${label} ${plus ? sign(base) : base} ${pen} from conditions` : undefined}>{label} {plus ? sign(v) : v}</span>;
}

type Ask = { kind: 'hp' | 'cond'; keys: string[]; name: string; from: string };

export function EncounterRun({ enc, system, noLevel, onChange, onEdit, openStatBlock, blockText, condText }: {
  enc: Encounter; system: SystemId; /** Proficiency without level is on in this campaign. */ noLevel?: boolean; onChange: (patch: Partial<Encounter>) => void; onEdit: () => void;
  openStatBlock: (c: Combatant) => void; /** A piece of a creature's stat block, with its pop-ups and rolls. */ blockText: (c: Combatant, text: string, cost?: boolean) => ReactNode; condText: (id: string) => void;
}) {
  const [ask, setAsk] = useState<Ask | null>(null);
  const [resetting, setResetting] = useState(false);
  const [openSpells, setOpenSpells] = useState<Record<string, boolean>>({});
  const list = combatants(enc, system);
  const tracker = enc.tracker ?? {};
  const state = (key: string): CreatureState => tracker[key] ?? freshState();
  const update = (keys: string[], fn: (s: CreatureState) => CreatureState) => {
    const next = { ...tracker };
    for (const k of keys) next[k] = fn(state(k));
    onChange({ tracker: next });
  };
  const threat = enc.threat ?? 'moderate';
  const xp = encounterXp(enc.creatures ?? [], enc.partyLevel, noLevel);
  const sameName = (name: string) => list.filter((c) => c.name === name);
  const open = (kind: Ask['kind'], c: Combatant) => setAsk({ kind, keys: [c.key], name: c.name, from: c.key });

  return (
    <div className="encounter-run">
      <section className="run-head">
        <div className="run-title">
          <h1>{enc.name || 'Unnamed encounter'}</h1>
          <p className="run-sub">{enc.partySize} {enc.partySize === 1 ? 'character' : 'characters'} · Level {enc.partyLevel} · {THREATS.find((t) => t.id === threat)!.name} · {xp} / {budgetFor(threat, enc.partySize)} XP</p>
        </div>
        <button className="cog" aria-label="Edit encounter" title="Edit encounter" onClick={onEdit}><Icon name="cog" size={26} /></button>
      </section>

      {list.length === 0 && <p className="hint">No creatures yet. Tap the cogwheel to add some.</p>}
      <div className="run-grid">
        {list.map((c) => {
          const s = state(c.key);
          const nums = c.book && (noLevel ? withoutLevel(c.book) : c.book);
          const on = s.conditions;
          const max = c.hp !== undefined ? maxHpWith(c.hp, c.level, on) : undefined;
          const cur = max !== undefined ? Math.max(0, max - s.damage) : undefined;
          const spells = c.book ? creatureSpells(c.book) : [];
          const down = cur !== undefined && cur <= 0;
          const pct = max ? Math.max(0, Math.min(100, ((cur ?? 0) / max) * 100)) : 0;
          return (
            <div key={c.key} className={`run-card ${down ? 'down' : ''}`}>
              <div className="run-card-head">
                {c.book
                  ? <button className="run-name" onClick={() => openStatBlock(c)} title="Open stat block">{c.label}</button>
                  : <span className="run-name">{c.label}</span>}
                <span className="run-level">Level {c.level}</span>
                {down && <span className="run-down">Defeated</span>}
              </div>
              {nums && (
                <p className="run-stats">
                  <Num label="AC" base={nums.ac} stat="ac" on={on} plus={false} />
                  <Num label="Fort" base={nums.fort} stat="fort" on={on} roll={`${c.label}: Fortitude save`} />
                  <Num label="Ref" base={nums.ref} stat="ref" on={on} roll={`${c.label}: Reflex save`} />
                  <Num label="Will" base={nums.will} stat="will" on={on} roll={`${c.label}: Will save`} />
                  <Num label="Perc" base={nums.perception} stat="perception" on={on} roll={`${c.label}: Perception`} />
                </p>
              )}
              <button className="run-hp" onClick={() => open('hp', c)} aria-label={`Damage or heal ${c.label}`}>
                {max !== undefined ? (
                  <>
                    <span className="run-hp-text"><b>{cur}</b> / {max} HP{s.temp > 0 && <em> +{s.temp} temp</em>}</span>
                    <span className="run-hp-bar"><span style={{ width: `${pct}%` }} className={pct <= 25 ? 'low' : pct <= 50 ? 'mid' : ''} />{s.temp > 0 && <span className="temp" style={{ width: `${Math.min(100, (s.temp / max) * 100)}%` }} />}</span>
                  </>
                ) : (
                  <span className="run-hp-text">{s.damage ? <><b>{s.damage}</b> damage taken</> : 'No HP set'}{s.temp > 0 && <em> +{s.temp} temp</em>}</span>
                )}
              </button>
              <div className="run-conds">
                {Object.entries(on).filter(([, v]) => v > 0).map(([id, v]) => {
                  const d = conditionDef(id);
                  return <button key={id} className="cond-chip" onClick={() => condText(id)} title={d?.text}>{d?.name ?? id}{d?.valued ? ` ${v}` : ''}</button>;
                })}
              </div>
              {spellPools(spells).length > 0 && (
                <CreatureSpells groups={spells} open={openSpells[c.key] ?? false} onOpen={(v) => setOpenSpells({ ...openSpells, [c.key]: v })}
                  spent={s.spent ?? {}} onSpent={(spent) => update([c.key], (x) => ({ ...x, spent }))}
                  line={(text, cost) => blockText(c, text, cost)} levelOff={noLevel ? Math.max(0, c.level) : 0} />
              )}
              <div className="run-actions">
                <button onClick={() => open('hp', c)}>Damage / Heal</button>
                <button onClick={() => open('cond', c)}>Conditions</button>
              </div>
            </div>
          );
        })}
      </div>

      {enc.notes && <section><h2 className="hub-title"><span>Notes</span></h2><p className="run-notes">{enc.notes}</p></section>}
      {list.length > 0 && (
        <div className="campaign-actions encounter-foot">
          <button onClick={() => setResetting(true)}>Reset the fight</button>
        </div>
      )}

      {ask && (
        <TargetWindow ask={ask} options={sameName(ask.name)} onKeys={(keys) => setAsk({ ...ask, keys })} onClose={() => setAsk(null)}>
          {ask.kind === 'hp'
            ? <HpControls onApply={(how, n) => { update(ask.keys, (s) => (how === 'damage' ? applyDamage(s, n) : how === 'heal' ? applyHeal(s, n) : applyTemp(s, n))); setAsk(null); }} />
            : <ConditionControls system={system} on={state(ask.keys[0] ?? ask.from).conditions} condText={condText}
                onSet={(id, v) => update(ask.keys, (s) => { const conditions = { ...s.conditions }; if (v > 0) conditions[id] = v; else delete conditions[id]; return { ...s, conditions }; })} />}
        </TargetWindow>
      )}
      {resetting && (
        <div className="modal-back" onClick={() => setResetting(false)}>
          <div className="modal confirm-modal" role="alertdialog" aria-label="Reset the fight" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head"><h2>Reset the fight?</h2></div>
            <p className="confirm-text">Every creature goes back to full HP with no conditions and all of its spells.</p>
            <div className="confirm-foot">
              <button className="confirm-cancel" onClick={() => setResetting(false)}>Cancel</button>
              <button className="confirm-ok" onClick={() => { onChange({ tracker: {} }); setResetting(false); }}>Reset</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** Pop-up with a "which creature?" picker when several share a name, and the controls below it. */
function TargetWindow({ ask, options, onKeys, onClose, children }: { ask: Ask; options: Combatant[]; onKeys: (k: string[]) => void; onClose: () => void; children: ReactNode }) {
  const toggle = (k: string) => onKeys(ask.keys.includes(k) ? ask.keys.filter((x) => x !== k) : [...ask.keys, k]);
  const title = ask.kind === 'hp' ? 'Damage or heal' : 'Conditions';
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal run-modal" role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head"><h2>{title}<small>{options.length > 1 ? ask.name : options[0]?.label}</small></h2><button className="icon-btn" aria-label="Close" onClick={onClose}>×</button></div>
        {options.length > 1 && (
          <div className="run-targets">
            <small>Which {ask.name}?</small>
            <div className="run-target-list">
              {options.map((o) => <button key={o.key} className={ask.keys.includes(o.key) ? 'on' : ''} aria-pressed={ask.keys.includes(o.key)} onClick={() => toggle(o.key)}>{o.label.slice(ask.name.length).trim() || o.label}</button>)}
              <button className="all" onClick={() => onKeys(ask.keys.length === options.length ? [ask.from] : options.map((o) => o.key))}>{ask.keys.length === options.length ? 'Just one' : 'All'}</button>
            </div>
          </div>
        )}
        <div className={`run-modal-body ${ask.keys.length ? '' : 'none'}`}>{ask.keys.length ? children : <p className="hint">Pick at least one creature.</p>}</div>
      </div>
    </div>
  );
}

export function HpControls({ onApply }: { onApply: (how: 'damage' | 'heal' | 'temp', n: number) => void }) {
  const [n, setN] = useState('');
  const amount = Math.max(0, Math.floor(Number(n) || 0));
  return (
    <div className="hp-controls">
      <input className="text hp-amount" inputMode="numeric" value={n} autoFocus placeholder="Amount" aria-label="Amount"
        onChange={(e) => setN(e.target.value.replace(/[^0-9]/g, ''))} onKeyDown={(e) => { if (e.key === 'Enter' && amount) onApply('damage', amount); }} />
      <div className="hp-buttons">
        <button className="hp-dmg" disabled={!amount} onClick={() => onApply('damage', amount)}>Damage</button>
        <button className="hp-heal" disabled={!amount} onClick={() => onApply('heal', amount)}>Heal</button>
        <button className="hp-temp" disabled={!amount} onClick={() => onApply('temp', amount)}>Temp HP</button>
      </div>
    </div>
  );
}

export function ConditionControls({ system, on, onSet, condText }: { system: SystemId; on: Record<string, number>; onSet: (id: string, v: number) => void; condText: (id: string) => void }) {
  return (
    <div className="cond-grid">
      {conditionsFor(system).map((d) => {
        const v = on[d.id] ?? 0;
        return (
          <div key={d.id} className={`cond-opt ${v ? 'on' : ''}`}>
            <button className="cond-name" aria-pressed={v > 0} onClick={() => onSet(d.id, v ? 0 : 1)}>{d.name}</button>
            {d.valued && (
              <span className="stepper">
                <button aria-label={`Lower ${d.name}`} disabled={!v} onClick={() => onSet(d.id, v - 1)}>−</button>
                <b>{v}</b>
                <button aria-label={`Raise ${d.name}`} onClick={() => onSet(d.id, v + 1)}>+</button>
              </span>
            )}
            <button className="cond-info" aria-label={`What ${d.name} does`} onClick={() => condText(d.id)}>?</button>
          </div>
        );
      })}
    </div>
  );
}
