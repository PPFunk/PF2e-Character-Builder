// Encounter builder: a campaign's list of encounters, and one encounter's XP budget.
import { useState } from 'react';
import { BackButton, ConfirmDialog } from './Common';
import { Icon } from './icons';
import { createEncounter, deleteEncounter, getCampaign, getEncounter, listEncounters, saveEncounter } from './campaignStore';
import type { Encounter } from './campaignStore';
import { budgetFor, creatureXpFor, MAX_LEVEL, MAX_PARTY, MIN_LEVEL, MIN_PARTY, THREATS } from './engine/encounters';
import type { HubInfo } from './Hub';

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

/** One encounter: party size and level, and the XP budget for each threat level. Saves as you change it. */
export function EncounterPage({ campaignId, id, info, onBack }: { campaignId: string; id: string; info: HubInfo; onBack: () => void }) {
  const [enc, setEnc] = useState(() => getEncounter(campaignId, id));
  const [deleting, setDeleting] = useState(false);
  if (!enc) return null;
  const edit = (patch: Partial<Encounter>) => { const next = { ...enc, ...patch }; setEnc(next); saveEncounter(campaignId, next); };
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
        <p className="hint encounter-hint">How much creature XP to spend for each difficulty, for {enc.partySize} {enc.partySize === 1 ? 'character' : 'characters'}.</p>
        <div className="threat-list">
          {THREATS.map((t) => (
            <div key={t.id} className={`threat-row threat-${t.id}`}>
              <span className="threat-name">{t.name}</span>
              <span className="threat-xp"><b>{t.id === 'trivial' ? `${budgetFor(t.id, enc.partySize)} or less` : budgetFor(t.id, enc.partySize)}</b> XP</span>
              <span className="threat-blurb">{t.blurb}</span>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2 className="hub-title"><span>Creature XP at level {enc.partyLevel}</span></h2>
        <p className="hint encounter-hint">What each creature costs from the budget, by its level.</p>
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
      </section>

      <section>
        <h2 className="hub-title"><span>Notes</span></h2>
        <textarea className="text" rows={4} value={enc.notes} placeholder="Creatures, terrain, tactics, treasure..." onChange={(e) => edit({ notes: e.target.value })} />
      </section>

      <div className="campaign-actions encounter-foot">
        <button className="danger" onClick={() => setDeleting(true)}>Delete encounter</button>
      </div>
      {deleting && (
        <ConfirmDialog title="Delete encounter?" confirmLabel="Delete" cancelLabel="Keep" danger onClose={() => setDeleting(false)}
          onConfirm={() => { deleteEncounter(campaignId, id); setDeleting(false); onBack(); }}>
          Delete <b>{enc.name || 'this encounter'}</b>? This can't be undone.
        </ConfirmDialog>
      )}
    </div>
  );
}
