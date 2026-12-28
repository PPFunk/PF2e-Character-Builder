// Campaign pages: the create/edit window and a campaign's own page.
import { useState } from 'react';
import type { FormEvent } from 'react';
import { BackButton, ConfirmDialog } from './Common';
import { Icon } from './icons';
import { deleteCampaign, getCampaign, listEncounters, listNpcs, updateCampaign } from './campaignStore';
import type { HubInfo } from './Hub';
import { PartySection } from './Party';
import { CampaignRules } from './OptionalRules';
import { pushCampaignInfo, stopSharing } from './partyCloud';

/** Window to name a new campaign (or change an existing one's name and description). */
export function CampaignForm({ initial, onSave, onClose }: {
  initial?: { name: string; description: string }; onSave: (name: string, description: string) => void; onClose: () => void;
}) {
  const editing = Boolean(initial);
  const [name, setName] = useState(initial?.name ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const ok = name.trim().length > 0;
  const submit = (e: FormEvent) => { e.preventDefault(); if (ok) onSave(name, description); };
  const title = editing ? 'Edit campaign' : 'New campaign';
  return (
    <div className="modal-back" onClick={onClose}>
      <form className="modal confirm-modal campaign-form" role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <div className="modal-head"><h2>{title}</h2></div>
        <div className="campaign-fields">
          <label><small>Name</small>
            <input className="text" value={name} autoFocus maxLength={80} placeholder="e.g. Abomination Vaults" onChange={(e) => setName(e.target.value)} />
          </label>
          <label><small>Description</small>
            <textarea className="text" value={description} rows={5} maxLength={2000} placeholder="What is this campaign about? Setting, tone, starting level, house rules..." onChange={(e) => setDescription(e.target.value)} />
          </label>
        </div>
        <div className="confirm-foot">
          <button type="button" className="confirm-cancel" onClick={onClose}>Cancel</button>
          <button type="submit" className="confirm-ok" disabled={!ok}>{editing ? 'Save' : 'Create campaign'}</button>
        </div>
      </form>
    </div>
  );
}

/** One campaign: its name and description, then the tools a GM will use (encounter builder and NPCs). */
export function CampaignPage({ id, info, onBack, openEncounters, openNpcs, openSheet, openOwn }: {
  id: string; info: HubInfo; onBack: () => void; openEncounters: () => void; openNpcs: () => void; openSheet: (sheetId: string) => void; openOwn: (charId: string, sheet: boolean) => void;
}) {
  const [campaign, setCampaign] = useState(() => getCampaign(id));
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  if (!campaign) return null;
  const count = listEncounters(id).length;
  const npcCount = listNpcs(id).length;
  // Players who joined someone else's campaign see it, the party and their own characters; the GM tools stay with the GM.
  const player = campaign.share?.role === 'player';
  return (
    <div className={`hub campaign-page sys-${info.system}`}>
      <header className="hub-bar">
        <BackButton label="Back to campaigns" onClick={onBack} />
        <div className="brand">{info.title}<small>{info.subtitle}</small></div>
      </header>

      <section className="campaign-intro">
        <span className="campaign-icon"><Icon name="compass" size={48} /></span>
        <div className="campaign-intro-text">
          <h1>{campaign.name}</h1>
          {campaign.description
            ? <p className="campaign-desc">{campaign.description}</p>
            : <p className="campaign-desc empty">No description yet.</p>}
          {!player && (
            <div className="campaign-actions">
              <button onClick={() => setEditing(true)}>Edit name and description</button>
              <button className="danger" onClick={() => setDeleting(true)}>Delete campaign</button>
            </div>
          )}
        </div>
      </section>

      <PartySection campaign={campaign} system={info.system} onChanged={() => setCampaign(getCampaign(id))} onLeft={onBack} openSheet={openSheet} openOwn={openOwn} />

      <CampaignRules campaign={campaign} system={info.system} onSaved={() => { const next = getCampaign(id); setCampaign(next); if (next) pushCampaignInfo(next); }} />

      {!player && <div className="campaign-tools">
        <section className="campaign-tool">
          <h2 className="hub-title"><span>Encounter builder</span></h2>
          <div className="campaign-empty">
            <span className="campaign-icon"><Icon name="sword" size={40} /></span>
            <div>
              <b>{count === 0 ? 'No encounters yet' : `${count} ${count === 1 ? 'encounter' : 'encounters'}`}</b>
              <p>Plan fights for your party: set its size and level and see how much creature XP fits each difficulty.</p>
              <div className="campaign-actions"><button className="primary" onClick={openEncounters}>Open encounter builder</button></div>
            </div>
          </div>
        </section>
        <section className="campaign-tool">
          <h2 className="hub-title"><span>NPCs</span></h2>
          <div className="campaign-empty">
            <span className="campaign-icon"><Icon name="masks" size={40} /></span>
            <div>
              <b>{npcCount === 0 ? 'No NPCs yet' : `${npcCount} ${npcCount === 1 ? 'NPC' : 'NPCs'}`}</b>
              <p>Keep track of the people your party meets: names, portraits, stat blocks, HP and conditions, and what the players know about them.</p>
              <div className="campaign-actions"><button className="primary" onClick={openNpcs}>Open NPCs</button></div>
            </div>
          </div>
        </section>
      </div>}

      {editing && (
        <CampaignForm initial={campaign} onClose={() => setEditing(false)}
          onSave={(name, description) => { updateCampaign(id, name, description); const next = getCampaign(id); setCampaign(next); if (next) pushCampaignInfo(next); setEditing(false); }} />
      )}
      {deleting && (
        <ConfirmDialog title="Delete campaign?" confirmLabel="Delete" cancelLabel="Keep" danger onClose={() => setDeleting(false)}
          onConfirm={() => { stopSharing(campaign).catch(() => { /* offline: the shared copy is left without a GM */ }); deleteCampaign(id); setDeleting(false); onBack(); }}>
          Delete <b>{campaign.name}</b>? This can't be undone. Your characters are not affected.{campaign.share && ' Your players lose the campaign too.'}
        </ConfirmDialog>
      )}
    </div>
  );
}
