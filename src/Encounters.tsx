// Encounter builder: a campaign's list of encounters, and one encounter's XP budget.
import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { BackButton, ConfirmDialog } from './Common';
import { Icon } from './icons';
import { createEncounter, deleteEncounter, getCampaign, getEncounter, listEncounters, saveEncounter } from './campaignStore';
import type { Encounter } from './campaignStore';
import { budgetFor, creatureXp, creatureXpFor, encounterXp, MAX_LEVEL, MAX_PARTY, MIN_LEVEL, MIN_PARTY, threatReached, THREATS } from './engine/encounters';
import type { EncounterCreature, Threat } from './engine/encounters';
import type { HubInfo } from './Hub';
import { ACTION_GLYPH } from './ActionChoices';
import { CREATURE_BOOK, creatureByUrl, searchCreatures } from './rules/creatures';
import type { Creature } from './rules/creatures';
import type { SystemId } from './rules/sources';

const partyLine = (e: Encounter) => `${e.partySize} ${e.partySize === 1 ? 'character' : 'characters'} · Level ${e.partyLevel}`;

function Header({ info, back, backLabel }: { info: HubInfo; back: () => void; backLabel: string }) {
  return (
    <header className="hub-bar">
      <BackButton label={backLabel} onClick={back} />
      <div className="brand">{info.title}<small>{info.subtitle}</small></div>
    </header>
  );
}

/** All encounters in one campaign: open one or make a new one. */
export function EncounterList({ campaignId, info, onBack, open }: { campaignId: string; info: HubInfo; onBack: () => void; open: (id: string) => void }) {
  const campaign = getCampaign(campaignId);
  const [list] = useState(() => listEncounters(campaignId));
  if (!campaign) return null;
  return (
    <div className={`hub encounters-page sys-${info.system}`}>
      <Header info={info} back={onBack} backLabel={`Back to ${campaign.name}`} />
      <section className="hub-section">
        <p className="encounter-crumb">{campaign.name}</p>
        <h2 className="hub-title"><span>Encounters</span></h2>
        <div className="campaign-grid">
          <button className="campaign-card new" onClick={() => open(createEncounter(campaignId))}>
            <span className="campaign-card-icon">+</span>
            <span className="campaign-card-text"><span className="campaign-card-name">New encounter</span></span>
          </button>
          {list.map((e) => (
            <button key={e.id} className="campaign-card" onClick={() => open(e.id)}>
              <span className="campaign-card-icon"><Icon name="sword" size={28} /></span>
              <span className="campaign-card-text">
                <span className="campaign-card-name">{e.name || 'Unnamed encounter'}</span>
                <span className="campaign-card-desc">{partyLine(e)}</span>
              </span>
            </button>
          ))}
        </div>
        {list.length === 0 && <p className="hint encounter-hint">No encounters yet. Make one to see how much XP of creatures your party can face.</p>}
      </section>
    </div>
  );
}

function Stepper({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (n: number) => void }) {
  return (
    <div className="encounter-field">
      <small>{label}</small>
      <span className="stepper">
        <button aria-label={`Lower ${label}`} disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))}>−</button>
        <b aria-live="polite">{value}</b>
        <button aria-label={`Raise ${label}`} disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))}>+</button>
      </span>
    </div>
  );
}

/** Bar that fills with the encounter's XP toward the chosen difficulty, with a tick for every difficulty on the way. */
function XpBar({ xp, threat, partySize }: { xp: number; threat: Threat; partySize: number }) {
  const target = budgetFor(threat, partySize);
  // The bar's end is the target, or the Extreme budget once the encounter goes past the target.
  const end = Math.max(target, Math.min(xp, budgetFor('extreme', partySize))) || 1;
  const reached = threatReached(xp, partySize);
  const pct = Math.min(100, (xp / end) * 100);
  const left = target - xp;
  return (
    <div className={`xp-bar-wrap reached-${reached}`}>
      <div className="xp-bar-text">
        <span><b>{xp}</b> / {target} XP</span>
        <span className="xp-bar-status">
          {xp === 0 ? 'Add creatures to fill the bar' : left > 0 ? `${left} XP to go · now ${THREATS.find((t) => t.id === reached)!.name}` : left === 0 ? 'Right on target' : `${-left} XP over · now ${THREATS.find((t) => t.id === reached)!.name}`}
        </span>
      </div>
      <div className="xp-bar" role="progressbar" aria-valuemin={0} aria-valuemax={target} aria-valuenow={xp} aria-label="Encounter XP">
        <div className="xp-bar-fill" style={{ width: `${pct}%` }} />
        {THREATS.filter((t) => t.id !== 'trivial').map((t) => {
          const at = (budgetFor(t.id, partySize) / end) * 100;
          return at <= 100 && <span key={t.id} className={`xp-tick tick-${t.id} ${t.id === threat ? 'target' : ''}`} style={{ left: `${at}%` }} title={`${t.name}: ${budgetFor(t.id, partySize)} XP`}><em>{t.name}</em></span>;
        })}
      </div>
    </div>
  );
}

const sign = (n: number | null) => (n === null ? '–' : n >= 0 ? `+${n}` : `${n}`);
const statLine = (c: Creature) => [c.hp !== null && `HP ${c.hp}`, c.ac !== null && `AC ${c.ac}`, `Perception ${sign(c.perception)}`, `Fort ${sign(c.fort)}`, `Ref ${sign(c.ref)}`, `Will ${sign(c.will)}`].filter(Boolean).join(' · ');

/** One stat block line: **bold** labels and [[Single Action]] markers become bold text and action symbols. */
function StatLine({ line }: { line: string }) {
  const parts: ReactNode[] = [];
  line.split(/(\*\*[^*]+\*\*|\[\[[^\]]+\]\])/).forEach((bit, i) => {
    if (bit.startsWith('**')) parts.push(<b key={i}>{bit.slice(2, -2)}</b>);
    else if (bit.startsWith('[[')) { const a = bit.slice(2, -2); parts.push(<span key={i} className="act" title={a}>{ACTION_GLYPH[a] ?? a}</span>); }
    else if (bit) parts.push(bit);
  });
  return <>{parts}</>;
}

/** Remembers Simple or Full between stat blocks (storage may be blocked; then it resets each visit). */
const VIEW_KEY = 'statblock-view';
const savedView = (): 'simple' | 'full' => { try { return localStorage.getItem(VIEW_KEY) === 'full' ? 'full' : 'simple'; } catch { return 'simple'; } };

/** A creature's stat block, with a switch between a simple summary and the full stat block. */
function StatBlock({ creature: c, partyLevel, onClose, onAdd }: { creature: Creature; partyLevel: number; onClose: () => void; onAdd?: () => void }) {
  const [view, setView] = useState(savedView);
  const choose = (v: 'simple' | 'full') => { setView(v); try { localStorage.setItem(VIEW_KEY, v); } catch { /* not kept */ } };
  const xp = creatureXp(c.level, partyLevel);
  return (
    <div className="modal-back statblock-back" onClick={(e) => { e.stopPropagation(); onClose(); }}>
      <div className="modal statblock" role="dialog" aria-label={`${c.name} stat block`} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>{c.name}<small>Creature {c.level}</small></h2>
          <button className="icon-btn" aria-label="Close" onClick={onClose}>×</button>
        </div>
        <div className="modal-tools statblock-tools">
          <div className="view-toggle" role="group" aria-label="Stat block view">
            <button className={view === 'simple' ? 'on' : ''} aria-pressed={view === 'simple'} onClick={() => choose('simple')}>Simple</button>
            <button className={view === 'full' ? 'on' : ''} aria-pressed={view === 'full'} onClick={() => choose('full')}>Full</button>
          </div>
          <span className="statblock-xp">{xp === undefined ? 'No XP at this party level' : `${xp} XP at party level ${partyLevel}`}</span>
        </div>
        <div className="statblock-body">
          <p className="statblock-traits">
            {c.rarity !== 'common' && <em className={`cr-rarity ${c.rarity}`}>{c.rarity}</em>}
            {[c.size, ...c.traits].filter(Boolean).map((t) => <span key={t} className="trait-chip">{t}</span>)}
          </p>
          {view === 'simple' ? (
            <>
              <div className="statblock-grid">
                {([['HP', c.hp], ['AC', c.ac], ['Perception', sign(c.perception)], ['Fort', sign(c.fort)], ['Ref', sign(c.ref)], ['Will', sign(c.will)]] as const).map(([k, v]) => (
                  <span key={k}><small>{k}</small><b>{v ?? '–'}</b></span>
                ))}
              </div>
              {c.speed && <p><b>Speed</b> {c.speed}</p>}
              {c.summary && <p className="statblock-summary">{c.summary}</p>}
              <p className="hint">Switch to Full for attacks, abilities and spells.</p>
            </>
          ) : (
            <div className="statblock-full">
              {c.block.split('\n').map((line, i) => line === '---' ? <hr key={i} />
                : line.startsWith('## ') ? <h3 key={i}>{line.slice(3)}</h3>
                : <p key={i} className={line.startsWith('• ') ? 'bullet' : undefined}><StatLine line={line} /></p>)}
            </div>
          )}
          <p className="small statblock-source"><a href={c.url} target="_blank" rel="noreferrer">See it on Archives of Nethys</a></p>
        </div>
        {onAdd && <div className="confirm-foot"><button className="confirm-ok" onClick={onAdd}>Add to encounter</button></div>}
      </div>
    </div>
  );
}

/** Window to search the bestiary (Monster Core / Alien Core) and add creatures. */
function CreaturePicker({ system, partyLevel, onAdd, onClose }: { system: SystemId; partyLevel: number; onAdd: (c: Creature) => void; onClose: () => void }) {
  const [query, setQuery] = useState('');
  const [allLevels, setAllLevels] = useState(false);
  const [added, setAdded] = useState<Record<string, number>>({});
  const [viewing, setViewing] = useState<Creature | null>(null);
  const add = (c: Creature) => { onAdd(c); setAdded((a) => ({ ...a, [c.url]: (a[c.url] ?? 0) + 1 })); };
  const results = useMemo(() => searchCreatures(system, query, allLevels ? undefined : { min: partyLevel - 4, max: partyLevel + 4 }), [system, query, allLevels, partyLevel]);
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal creature-picker" role="dialog" aria-label="Add creatures" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head"><h2>Add creatures<small>{CREATURE_BOOK[system]}</small></h2><button className="icon-btn" aria-label="Close" onClick={onClose}>×</button></div>
        <div className="modal-tools">
          <input className="text" value={query} autoFocus placeholder="Search by name or trait (goblin, undead, dragon...)" onChange={(e) => setQuery(e.target.value)} />
          <label className="check"><input type="checkbox" checked={allLevels} onChange={(e) => setAllLevels(e.target.checked)} /> Show all levels</label>
        </div>
        <p className="picker-count">{results.length} {results.length === 1 ? 'creature' : 'creatures'}{allLevels ? '' : `, levels ${Math.max(-1, partyLevel - 4)} to ${partyLevel + 4}`}</p>
        <div className="creature-results">
          {results.slice(0, 200).map((c) => {
            const xp = creatureXp(c.level, partyLevel);
            return (
              <div key={c.url} className="creature-result">
                <button className="cr-open" aria-label={`${c.name} stat block`} onClick={() => setViewing(c)}>
                <span className="cr-level"><small>Level</small>{c.level}</span>
                <span className="cr-main">
                  <span className="cr-name">{c.name}{c.rarity !== 'common' && <em className={`cr-rarity ${c.rarity}`}>{c.rarity}</em>}</span>
                  <span className="cr-traits">{[c.size, ...c.traits].filter(Boolean).join(', ')}</span>
                  <span className="cr-stats">{statLine(c)}</span>
                </span>
                <span className="cr-xp">{xp === undefined ? <small>no XP</small> : <><b>{xp}</b><small>XP</small></>}</span>
                </button>
                <button className="cr-add" aria-label={`Add ${c.name}`} title="Add to encounter" onClick={() => add(c)}>{added[c.url] ? `+${added[c.url]}` : '+'}</button>
              </div>
            );
          })}
          {results.length > 200 && <p className="hint">Showing the first 200. Type more of a name to narrow it down.</p>}
          {results.length === 0 && <p className="hint">No creatures match.</p>}
        </div>
        <p className="picker-tip">Tap a creature for its stat block, or + to add it.</p>
        <div className="confirm-foot"><button className="confirm-ok" onClick={onClose}>Done</button></div>
      </div>
      {viewing && <StatBlock creature={viewing} partyLevel={partyLevel} onClose={() => setViewing(null)} onAdd={() => { add(viewing); setViewing(null); }} />}
    </div>
  );
}

/** One encounter: party size and level, and the XP budget for each threat level. Saves as you change it. */
export function EncounterPage({ campaignId, id, info, onBack }: { campaignId: string; id: string; info: HubInfo; onBack: () => void }) {
  const [enc, setEnc] = useState(() => getEncounter(campaignId, id));
  const [deleting, setDeleting] = useState(false);
  const [picking, setPicking] = useState(false);
  const [viewing, setViewing] = useState<Creature | null>(null);
  if (!enc) return null;
  const edit = (patch: Partial<Encounter>) => { const next = { ...enc, ...patch }; setEnc(next); saveEncounter(campaignId, next); };
  const threat = enc.threat ?? 'moderate';
  const creatures = enc.creatures ?? [];
  const total = encounterXp(creatures, enc.partyLevel);
  const setCreature = (cid: string, patch: Partial<EncounterCreature>) => edit({ creatures: creatures.map((c) => (c.id === cid ? { ...c, ...patch } : c)) });
  const newCreatureId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  const addCreature = () => edit({ creatures: [...creatures, { id: newCreatureId(), name: '', level: enc.partyLevel, count: 1 }] });
  // Adding the same book creature again raises its count instead of making a second row.
  const addFromBook = (c: Creature) => setEnc((cur) => {
    if (!cur) return cur;
    const list = cur.creatures ?? [];
    const same = list.find((x) => x.ref === c.url);
    const next = { ...cur, creatures: same ? list.map((x) => (x === same ? { ...x, count: x.count + 1 } : x)) : [...list, { id: newCreatureId(), name: c.name, level: c.level, count: 1, ref: c.url }] };
    saveEncounter(campaignId, next);
    return next;
  });
  return (
    <div className={`hub encounter-page sys-${info.system}`}>
      <Header info={info} back={onBack} backLabel="Back to encounters" />

      <section className="encounter-setup">
        <label className="encounter-name"><small>Encounter name</small>
          <input className="text" value={enc.name} maxLength={80} placeholder="e.g. Goblin ambush at the bridge" onChange={(e) => edit({ name: e.target.value })} />
        </label>
        <div className="encounter-party">
          <Stepper label="Party size" value={enc.partySize} min={MIN_PARTY} max={MAX_PARTY} onChange={(partySize) => edit({ partySize })} />
          <Stepper label="Party level" value={enc.partyLevel} min={MIN_LEVEL} max={MAX_LEVEL} onChange={(partyLevel) => edit({ partyLevel })} />
        </div>
      </section>

      <section>
        <h2 className="hub-title"><span>XP budget</span></h2>
        <div className="threat-pick">
          <label className="encounter-field threat-select"><small>Difficulty</small>
            <select className="text" value={threat} onChange={(e) => edit({ threat: e.target.value as Threat })}>
              {THREATS.map((t) => <option key={t.id} value={t.id}>{t.name} ({budgetFor(t.id, enc.partySize)} XP)</option>)}
            </select>
          </label>
          <p className="threat-blurb">{THREATS.find((t) => t.id === threat)!.blurb}</p>
        </div>
        <XpBar xp={total} threat={threat} partySize={enc.partySize} />
      </section>

      <section>
        <h2 className="hub-title"><span>Creatures</span></h2>
        {creatures.length === 0 && <p className="hint encounter-hint">No creatures yet. Add some from {CREATURE_BOOK[info.system]}, or a custom one with its own level. Their XP fills the bar above.</p>}
        <div className="creature-list">
          {creatures.map((c) => {
            const xp = creatureXp(c.level, enc.partyLevel);
            const book = creatureByUrl(info.system, c.ref);
            return (
              <div key={c.id} className="creature-row">
                {book ? (
                  <span className="creature-name book">
                    <span className="cr-name">{book.name}{book.rarity !== 'common' && <em className={`cr-rarity ${book.rarity}`}>{book.rarity}</em>}</span>
                    <span className="cr-stats">Level {book.level} · {statLine(book)}</span>
                    <button className="link-btn" onClick={() => setViewing(book)}>Stat block</button>
                  </span>
                ) : (
                  <>
                    <input className="text creature-name" value={c.name} maxLength={60} placeholder="Custom creature name" aria-label="Creature name"
                      onChange={(e) => setCreature(c.id, { name: e.target.value })} />
                    <Stepper label="Level" value={c.level} min={-1} max={25} onChange={(level) => setCreature(c.id, { level })} />
                  </>
                )}
                <Stepper label="How many" value={c.count} min={1} max={20} onChange={(count) => setCreature(c.id, { count })} />
                <span className={`creature-xp-total ${xp === undefined ? 'out' : ''}`}>
                  {xp === undefined
                    ? <>{c.level > enc.partyLevel ? 'Too strong' : 'Too weak'}<small>0 XP</small></>
                    : <><b>{xp * c.count}</b> XP{c.count > 1 && <small>{xp} each</small>}</>}
                </span>
                <button className="icon-btn danger" aria-label={`Remove ${c.name || 'creature'}`} title="Remove" onClick={() => edit({ creatures: creatures.filter((x) => x.id !== c.id) })}>×</button>
              </div>
            );
          })}
        </div>
        <div className="campaign-actions">
          <button className="primary" onClick={() => setPicking(true)}>+ Add from {CREATURE_BOOK[info.system]}</button>
          <button onClick={addCreature}>+ Custom creature</button>
        </div>
      </section>

      <section>
        <details className="creature-xp-ref">
          <summary>Creature XP by level (party level {enc.partyLevel})</summary>
          <table className="creature-xp">
            <thead><tr><th>Creature level</th><th>XP each</th><th>Role</th></tr></thead>
            <tbody>
              {creatureXpFor(enc.partyLevel).map((c) => (
                <tr key={c.diff} className={c.diff === 0 ? 'same' : ''}>
                  <td>{c.level} <small>({c.diff === 0 ? 'party level' : c.diff > 0 ? `+${c.diff}` : c.diff})</small></td>
                  <td>{c.xp}</td>
                  <td>{c.role}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </section>

      <section>
        <h2 className="hub-title"><span>Notes</span></h2>
        <textarea className="text" rows={4} value={enc.notes} placeholder="Creatures, terrain, tactics, treasure..." onChange={(e) => edit({ notes: e.target.value })} />
      </section>

      <div className="campaign-actions encounter-foot">
        <button className="danger" onClick={() => setDeleting(true)}>Delete encounter</button>
      </div>
      {viewing && <StatBlock creature={viewing} partyLevel={enc.partyLevel} onClose={() => setViewing(null)} />}
      {picking && <CreaturePicker system={info.system} partyLevel={enc.partyLevel} onAdd={addFromBook} onClose={() => setPicking(false)} />}
      {deleting && (
        <ConfirmDialog title="Delete encounter?" confirmLabel="Delete" cancelLabel="Keep" danger onClose={() => setDeleting(false)}
          onConfirm={() => { deleteEncounter(campaignId, id); setDeleting(false); onBack(); }}>
          Delete <b>{enc.name || 'this encounter'}</b>? This can't be undone.
        </ConfirmDialog>
      )}
    </div>
  );
}
