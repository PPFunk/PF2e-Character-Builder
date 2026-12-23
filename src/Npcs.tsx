// NPCs in a campaign: a list, and one NPC's page (simple view with HP and conditions; cogwheel to edit).
import { useRef, useState } from 'react';
import { BackButton, ConfirmDialog } from './Common';
import { Icon } from './icons';
import { DiceProvider } from './Dice';
import { createNpc, deleteNpc, getCampaign, getNpc, listNpcs, saveNpc } from './campaignStore';
import type { Npc } from './campaignStore';
import type { HubInfo } from './Hub';
import { CreaturePicker, NoLevelNote, StatBlock, StatBlockBody } from './Encounters';
import { withoutLevel } from './engine/encounters';
import { ConditionControls, HpControls, Num } from './EncounterRun';
import { applyDamage, applyHeal, applyTemp, conditionDef, freshState, maxHpWith } from './engine/conditions';
import type { CreatureState } from './engine/conditions';
import { CREATURE_BOOKS, creatureByUrl } from './rules/creatures';
import type { Creature } from './rules/creatures';
import { shrinkImage } from './App';

function Header({ info, back, backLabel }: { info: HubInfo; back: () => void; backLabel: string }) {
  return (
    <header className="hub-bar">
      <BackButton label={backLabel} onClick={back} />
      <div className="brand">{info.title}<small>{info.subtitle}</small></div>
    </header>
  );
}

const npcBook = (system: HubInfo['system']) => (CREATURE_BOOKS[system].includes('NPC Core') ? 'NPC Core' : undefined);

/** Every NPC in a campaign: open one, or make a new one from a book stat block or from scratch. */
export function NpcList(props: { campaignId: string; info: HubInfo; onBack: () => void; open: (id: string) => void }) {
  return <DiceProvider><NpcListContent {...props} /></DiceProvider>;
}

function NpcListContent({ campaignId, info, onBack, open }: Parameters<typeof NpcList>[0]) {
  const campaign = getCampaign(campaignId);
  const [list] = useState(() => listNpcs(campaignId));
  const [picking, setPicking] = useState(false);
  if (!campaign) return null;
  return (
    <div className={`hub npcs-page sys-${info.system}`}>
      <Header info={info} back={onBack} backLabel={`Back to ${campaign.name}`} />
      <section className="hub-section">
        <p className="encounter-crumb">{campaign.name}</p>
        <h2 className="hub-title"><span>NPCs</span></h2>
        <div className="campaign-actions npc-new">
          <button className="primary" onClick={() => setPicking(true)}>+ From {npcBook(info.system) ?? CREATURE_BOOKS[info.system][0]}</button>
          <button onClick={() => open(createNpc(campaignId, { level: 1 }))}>+ Custom NPC</button>
        </div>
        <div className="campaign-grid">
          {list.map((n) => {
            const book = creatureByUrl(info.system, n.ref);
            return (
              <button key={n.id} className="campaign-card npc-card" onClick={() => open(n.id)}>
                <span className="campaign-card-icon">{n.portrait ? <img src={n.portrait} alt="" /> : <Icon name="masks" size={28} />}</span>
                <span className="campaign-card-text">
                  <span className="campaign-card-name">{n.name || book?.name || 'Unnamed NPC'}</span>
                  <span className="campaign-card-desc">{[n.role, book && `${book.name}, level ${book.level}`].filter(Boolean).join(' · ') || (n.level !== undefined ? `Level ${n.level}` : '')}</span>
                </span>
              </button>
            );
          })}
        </div>
        {list.length === 0 && <p className="hint encounter-hint">No NPCs yet. Start from a ready-made stat block, or make your own.</p>}
      </section>
      {picking && <CreaturePicker system={info.system} title="New NPC" startBook={npcBook(info.system)} pickOne onClose={() => setPicking(false)}
        onAdd={(c) => open(createNpc(campaignId, { name: c.name, ref: c.url }))} />}
    </div>
  );
}

/** One NPC. Opens in the simple view; the cogwheel switches to editing. */
export function NpcPage(props: { campaignId: string; id: string; info: HubInfo; onBack: () => void }) {
  return <DiceProvider><NpcPageContent {...props} /></DiceProvider>;
}

function NpcPageContent({ campaignId, id, info, onBack }: Parameters<typeof NpcPage>[0]) {
  const [npc, setNpc] = useState(() => getNpc(campaignId, id));
  // A brand-new NPC (no name yet) opens in the editor.
  const [mode, setMode] = useState<'view' | 'edit'>(() => (getNpc(campaignId, id)?.name ? 'view' : 'edit'));
  const [ask, setAsk] = useState<'hp' | 'cond' | null>(null);
  const [condInfo, setCondInfo] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [viewing, setViewing] = useState<Creature | null>(null);
  const [deleting, setDeleting] = useState(false);
  const photo = useRef<HTMLInputElement>(null);
  if (!npc) return null;
  const edit = (patch: Partial<Npc>) => { const next = { ...npc, ...patch }; setNpc(next); saveNpc(campaignId, next); };
  const book = creatureByUrl(info.system, npc.ref);
  const noLevel = getCampaign(campaignId)?.rules?.includes('no-level');
  const nums = book && (noLevel ? withoutLevel(book) : book);
  const s: CreatureState = npc.state ?? freshState();
  const on = s.conditions;
  const who = npc.name || book?.name || 'NPC';
  const level = book?.level ?? npc.level ?? 0;
  const baseHp = book?.hp ?? npc.hp;
  const max = baseHp !== undefined && baseHp !== null ? maxHpWith(baseHp, level, on) : undefined;
  const cur = max !== undefined ? Math.max(0, max - s.damage) : undefined;
  const pct = max ? Math.max(0, Math.min(100, ((cur ?? 0) / max) * 100)) : 0;
  const cond = condInfo ? conditionDef(condInfo) : undefined;
  const setState = (fn: (x: CreatureState) => CreatureState) => edit({ state: fn(s) });
  const uploadPortrait = async (f: File | undefined) => { if (f) try { edit({ portrait: await shrinkImage(f) }); } catch { /* not an image */ } };

  const popups = (
    <>
      {cond && (
        <div className="modal-back pop-back" onClick={(e) => { e.stopPropagation(); setCondInfo(null); }}>
          <div className="modal confirm-modal" role="dialog" aria-label={cond.name} onClick={(e) => e.stopPropagation()}>
            <div className="modal-head"><h2>{cond.name}<small>Condition</small></h2></div>
            <p className="confirm-text">{cond.text}</p>
            <div className="confirm-foot"><button className="confirm-ok" onClick={() => setCondInfo(null)}>OK</button></div>
          </div>
        </div>
      )}
      {viewing && <StatBlock creature={viewing} system={info.system} noLevel={noLevel} onClose={() => setViewing(null)} />}
    </>
  );

  if (mode === 'view') return (
    <div className={`hub npc-page sys-${info.system}`}>
      <Header info={info} back={onBack} backLabel="Back to NPCs" />
      <section className="run-head npc-head">
        <span className="npc-portrait">{npc.portrait ? <img src={npc.portrait} alt="" /> : <Icon name="masks" size={44} />}</span>
        <div className="run-title">
          <h1>{npc.name || book?.name || 'Unnamed NPC'}</h1>
          <p className="run-sub">{[npc.role, book ? `${book.name} · Creature ${book.level}` : `Level ${level}`].filter(Boolean).join(' · ')}</p>
        </div>
        <button className="cog" aria-label="Edit NPC" title="Edit NPC" onClick={() => setMode('edit')}><Icon name="cog" size={26} /></button>
      </section>

      <div className={`run-card npc-tracker ${cur !== undefined && cur <= 0 ? 'down' : ''}`}>
        {nums && (
          <p className="run-stats">
            <Num label="AC" base={nums.ac} stat="ac" on={on} plus={false} />
            <Num label="Fort" base={nums.fort} stat="fort" on={on} roll={`${who}: Fortitude save`} />
            <Num label="Ref" base={nums.ref} stat="ref" on={on} roll={`${who}: Reflex save`} />
            <Num label="Will" base={nums.will} stat="will" on={on} roll={`${who}: Will save`} />
            <Num label="Perception" base={nums.perception} stat="perception" on={on} roll={`${who}: Perception`} />
          </p>
        )}
        <button className="run-hp" onClick={() => setAsk('hp')} aria-label="Damage or heal">
          {max !== undefined ? (
            <>
              <span className="run-hp-text"><b>{cur}</b> / {max} HP{s.temp > 0 && <em> +{s.temp} temp</em>}</span>
              <span className="run-hp-bar"><span style={{ width: `${pct}%` }} className={pct <= 25 ? 'low' : pct <= 50 ? 'mid' : ''} /></span>
            </>
          ) : <span className="run-hp-text">{s.damage ? <><b>{s.damage}</b> damage taken</> : 'No HP set (tap the cogwheel to add it)'}</span>}
        </button>
        <div className="run-conds">
          {Object.entries(on).filter(([, v]) => v > 0).map(([cid, v]) => {
            const d = conditionDef(cid);
            return <button key={cid} className="cond-chip" onClick={() => setCondInfo(cid)}>{d?.name ?? cid}{d?.valued ? ` ${v}` : ''}</button>;
          })}
        </div>
        <div className="run-actions">
          <button onClick={() => setAsk('hp')}>Damage / Heal</button>
          <button onClick={() => setAsk('cond')}>Conditions</button>
          {(s.damage > 0 || s.temp > 0 || Object.keys(on).length > 0) && <button onClick={() => edit({ state: freshState() })}>Reset</button>}
        </div>
      </div>

      {npc.notes && <section><h2 className="hub-title"><span>Notes</span></h2><p className="run-notes">{npc.notes}</p></section>}

      {book && (
        <section>
          <h2 className="hub-title"><span>Stat block</span></h2>
          <div className="npc-statblock">{noLevel && <NoLevelNote level={book.level} />}<StatBlockBody creature={book} system={info.system} name={who} on={on} noLevel={noLevel} /></div>
        </section>
      )}

      {ask && (
        <div className="modal-back" onClick={() => setAsk(null)}>
          <div className="modal run-modal" role="dialog" aria-label={ask === 'hp' ? 'Damage or heal' : 'Conditions'} onClick={(e) => e.stopPropagation()}>
            <div className="modal-head"><h2>{ask === 'hp' ? 'Damage or heal' : 'Conditions'}<small>{npc.name || book?.name}</small></h2><button className="icon-btn" aria-label="Close" onClick={() => setAsk(null)}>×</button></div>
            <div className="run-modal-body">
              {ask === 'hp'
                ? <HpControls onApply={(how, n) => { setState((x) => (how === 'damage' ? applyDamage(x, n) : how === 'heal' ? applyHeal(x, n) : applyTemp(x, n))); setAsk(null); }} />
                : <ConditionControls system={info.system} on={on} condText={setCondInfo}
                    onSet={(cid, v) => setState((x) => { const conditions = { ...x.conditions }; if (v > 0) conditions[cid] = v; else delete conditions[cid]; return { ...x, conditions }; })} />}
            </div>
          </div>
        </div>
      )}
      {popups}
    </div>
  );

  return (
    <div className={`hub npc-page sys-${info.system}`}>
      <Header info={info} back={onBack} backLabel="Back to NPCs" />
      <section className="npc-edit">
        <div className="npc-edit-top">
          <button className="npc-portrait big" title="Upload a portrait" onClick={() => photo.current?.click()}>
            {npc.portrait ? <img src={npc.portrait} alt="" /> : <><Icon name="masks" size={44} /><small>Add image</small></>}
          </button>
          <input ref={photo} type="file" accept="image/*" hidden onChange={(e) => { uploadPortrait(e.target.files?.[0]); e.target.value = ''; }} />
          <div className="npc-edit-fields">
            <label className="encounter-name"><small>Name</small>
              <input className="text" value={npc.name} maxLength={80} autoFocus={!npc.name} placeholder={book?.name ?? 'e.g. Captain Saya'} onChange={(e) => edit({ name: e.target.value })} />
            </label>
            <label className="encounter-name"><small>Role</small>
              <input className="text" value={npc.role} maxLength={80} placeholder="e.g. Harbor master, ally of the party" onChange={(e) => edit({ role: e.target.value })} />
            </label>
          </div>
        </div>
        {npc.portrait && <button className="link-btn" onClick={() => edit({ portrait: undefined })}>Remove portrait</button>}

        <h2 className="hub-title"><span>Stat block</span></h2>
        {book ? (
          <div className="npc-base">
            <button className="run-name" onClick={() => setViewing(book)}>{book.name}</button>
            <span className="run-level">{book.book} · Creature {book.level} · {book.hp} HP · AC {book.ac}</span>
            <div className="campaign-actions">
              <button onClick={() => setPicking(true)}>Change</button>
              <button onClick={() => edit({ ref: undefined, level: book.level, hp: book.hp ?? undefined })}>Use my own numbers</button>
            </div>
          </div>
        ) : (
          <div className="npc-base">
            <div className="encounter-party">
              <label className="encounter-field"><small>Level</small>
                <span className="stepper">
                  <button aria-label="Lower Level" disabled={(npc.level ?? 0) <= -1} onClick={() => edit({ level: (npc.level ?? 0) - 1 })}>−</button>
                  <b>{npc.level ?? 0}</b>
                  <button aria-label="Raise Level" disabled={(npc.level ?? 0) >= 25} onClick={() => edit({ level: (npc.level ?? 0) + 1 })}>+</button>
                </span>
              </label>
              <label className="encounter-field custom-hp"><small>HP</small>
                <input className="text" inputMode="numeric" value={npc.hp ?? ''} placeholder="–" aria-label="Maximum HP"
                  onChange={(e) => { const v = parseInt(e.target.value.replace(/[^0-9]/g, ''), 10); edit({ hp: Number.isNaN(v) ? undefined : v }); }} />
              </label>
            </div>
            <div className="campaign-actions"><button onClick={() => setPicking(true)}>Use a book stat block</button></div>
          </div>
        )}

        <h2 className="hub-title"><span>Notes</span></h2>
        <textarea className="text" rows={6} value={npc.notes} placeholder="Who they are, what they want, what the players know about them..." onChange={(e) => edit({ notes: e.target.value })} />
      </section>
      <div className="campaign-actions encounter-foot">
        <button className="danger" onClick={() => setDeleting(true)}>Delete NPC</button>
        <button className="primary" onClick={() => { setMode('view'); window.scrollTo(0, 0); }}>Save NPC</button>
      </div>
      {picking && <CreaturePicker system={info.system} title="Stat block" startBook={npcBook(info.system)} pickOne onClose={() => setPicking(false)}
        onAdd={(c) => edit({ ref: c.url, name: npc.name || c.name })} />}
      {deleting && (
        <ConfirmDialog title="Delete NPC?" confirmLabel="Delete" cancelLabel="Keep" danger onClose={() => setDeleting(false)}
          onConfirm={() => { deleteNpc(campaignId, id); setDeleting(false); onBack(); }}>
          Delete <b>{npc.name || book?.name || 'this NPC'}</b>? This can't be undone.
        </ConfirmDialog>
      )}
      {popups}
    </div>
  );
}
