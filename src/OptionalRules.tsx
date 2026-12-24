// Optional rules (GM Core variant rules): the GM's switches on a campaign, the campaign a character plays in,
// and the choices the rules add to a character (rules/optional.ts, engine/optional.ts).
import { useState, type ReactNode } from 'react';
import { Popover } from './App';
import { campaignCharacters, campaignLink, getCampaign, listCampaigns, setCampaignRules, type Campaign } from './campaignStore';
import { SourcePicker } from './Sources';
import { buildSheet, type Choices } from './engine/character';
import { APEX_LEVEL, autoBonuses, extraUpgradeSlots, hasRule, skillPotency } from './engine/optional';
import { optionalRulesFor, rulesOn, toggleRule } from './rules/optional';
import { DEFAULT_SOURCES_BY_SYSTEM, isSf, systemOf, type SystemId } from './rules/sources';
import { ATTRIBUTES, ATTRIBUTE_NAMES, skillsFor } from './rules/types';

/** The list of optional rules with a switch for each. `locked` shows them without letting anyone change them. */
function RulePicker({ system, initial, intro, locked, children, onSave, onClose }: {
  system: SystemId; initial: string[]; intro: string; /** Who decides instead, and where. Shown above the list. */ locked?: { rules: string[]; why: string } | null;
  /** Shown above the list. */ children?: ReactNode; onSave: (rules: string[]) => void; onClose: () => void;
}) {
  const [mine, setMine] = useState(initial);
  const on = locked ? locked.rules : mine;
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal source-modal" role="dialog" aria-label="Optional rules" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>Optional rules</h2>
          <button className="x" aria-label="Close" onClick={onClose}>×</button>
        </div>
        <p className="source-intro">From {system === 'sf2e' ? 'Starfinder' : 'Pathfinder'} GM Core. {intro}</p>
        {children}
        {locked && <p className="rules-locked"><LockIcon /> <span>{locked.why}</span></p>}
        <div className="source-list">
          {optionalRulesFor(system).map((r) => (
            <label key={r.id} className={`source-row ${on.includes(r.id) ? 'on' : ''} ${locked ? 'locked' : ''} ${r.needs ? 'nested' : ''}`}>
              <input type="checkbox" checked={on.includes(r.id)} disabled={Boolean(locked)} onChange={() => setMine((list) => toggleRule(list, r.id))} />
              <span className="source-check" aria-hidden="true">{on.includes(r.id) ? '✓' : ''}</span>
              <span className="source-text"><b>{r.name}</b><small>{r.text}</small><small className="rule-app">In the app: {r.app}</small></span>
            </label>
          ))}
        </div>
        <div className="source-foot"><button className="tray-go" onClick={() => onSave(on)}>{locked ? 'Done' : 'Save'}</button></div>
      </div>
    </div>
  );
}

const LockIcon = () => (
  <svg className="lock-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" role="img" aria-label="Locked">
    <rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" />
  </svg>
);

/** The rules a character's campaign sets, and who can change them. Null when the character is in no campaign. */
function campaignLock(campaignId: string | null | undefined, own: string[]): { rules: string[]; why: string } | null {
  if (!campaignId) return null;
  const k = getCampaign(campaignId);
  if (!k) return { rules: own, why: "Locked: this character's campaign sets these, and only its GM can change them." };
  return { rules: k.rules ?? [], why: k.share?.role === 'player'
    ? `Locked: only ${k.share.gmName || 'the GM'}, who runs ${k.name}, can switch these on or off.`
    : `Locked: these come from your campaign ${k.name}. As its GM, change them on the campaign's page.` };
}

/** One character's optional rules. The player chooses them, unless the character plays in a campaign: then its GM does. */
export function CharacterRules({ system, rules, campaignId, onSave, onClose, onCampaign }: {
  system: SystemId; rules: string[] | undefined; campaignId: string | null; onSave: (rules: string[]) => void; onClose: () => void;
  /** For a new character: also ask which campaign it will play in. */ onCampaign?: (id: string | null) => void;
}) {
  const campaigns = onCampaign ? listCampaigns() : [];
  const locked = campaignLock(campaignId, rules ?? []);
  return (
    <RulePicker system={system} initial={rules ?? []} locked={locked} onClose={onClose} onSave={(r) => (locked ? onClose() : onSave(r))}
      intro={locked ? 'They change the builder and the character sheet.' : "They change the builder and the character sheet. In a campaign, the GM's choices apply instead."}>
      {campaigns.length > 0 && (
        <label className="rules-campaign"><span>Campaign</span>
          <select className="text" value={campaignId ?? ''} onChange={(e) => onCampaign!(e.target.value || null)}>
            <option value="">Not in a campaign</option>
            {campaigns.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
          </select>
        </label>
      )}
    </RulePicker>
  );
}

/** The step before a new character: its source books, with its optional rules behind a second button. */
export function NewCharacter({ system, onCreate, onClose }: { system: SystemId; onCreate: (start: Partial<Choices>) => void; onClose: () => void }) {
  const [rules, setRules] = useState<string[]>([]);
  const [campaignId, setCampaignId] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const link = campaignId ? campaignLink(campaignId) : { rules };
  const count = rulesOn(system, link.rules).length;
  return (
    <>
      <SourcePicker system={system} initial={DEFAULT_SOURCES_BY_SYSTEM[system]} confirmLabel="Create character" onClose={onClose}
        extra={<button className="rules-btn" onClick={() => setPicking(true)}>{campaignId && <LockIcon />} Optional rules{count > 0 && <b> · {count} on</b>}</button>}
        // With the level 0 rule, heroes start out at level 0.
        onConfirm={(sources) => onCreate({ sources, ...(campaignId || rules.length ? link : {}), ...(link.rules.includes('level-0') ? { level: 0 } : {}) })} />
      {picking && <CharacterRules system={system} rules={rules} campaignId={campaignId} onCampaign={setCampaignId} onClose={() => setPicking(false)} onSave={(r) => { setRules(r); setPicking(false); }} />}
    </>
  );
}

/** The optional rules part of a campaign's page. Players see what is on; the GM can change it. */
export function CampaignRules({ campaign, system, onSaved }: { campaign: Campaign; system: SystemId; onSaved: () => void }) {
  const [editing, setEditing] = useState(false);
  const player = campaign.share?.role === 'player';
  const on = rulesOn(system, campaign.rules);
  const mine = campaignCharacters(campaign.id);
  return (
    <section className="campaign-tool campaign-rules">
      <h2 className="hub-title"><span>Optional rules</span></h2>
      {on.length === 0 && <p className="hint">{player ? 'Your GM has no optional rules switched on.' : 'None switched on. Try free archetype, or automatic bonuses instead of +1 items.'}</p>}
      {on.length > 0 && (
        <ul className="rule-list">
          {on.map((r) => <li key={r.id}><b>{r.name}</b><span>{r.text} <a href={r.url[system]} target="_blank" rel="noreferrer">Full rule</a></span></li>)}
        </ul>
      )}
      {(on.length > 0 || !player) && (
        <p className="small">{mine.length ? `Your characters using these rules: ${mine.map((x) => x.choices.name || 'Unnamed hero').join(', ')}. ` : ''}
          To add one of your own characters, open it in the builder and choose this campaign under “Campaign”.{campaign.share ? ' Characters added to the party above follow the rules too.' : ''}</p>
      )}
      {!player && <div className="campaign-actions"><button className="primary" onClick={() => setEditing(true)}>Change optional rules</button></div>}
      {editing && <RulePicker system={system} initial={on.map((r) => r.id)} intro="They change the builder and sheet of every character in this campaign. Turning one off keeps what players picked, in case you turn it back on." onClose={() => setEditing(false)} onSave={(rules) => { setCampaignRules(campaign.id, rules); setEditing(false); onSaved(); }} />}
    </section>
  );
}

/** Window to choose which campaign a character plays in. */
export function CampaignPicker({ system, current, onPick, onClose }: { system: SystemId; current: string | null | undefined; onPick: (id: string | null) => void; onClose: () => void }) {
  const campaigns = listCampaigns();
  const row = (id: string | null, name: string, text: string) => (
    <button key={id ?? 'none'} className={`source-row ${(current ?? null) === id ? 'on' : ''}`} aria-pressed={(current ?? null) === id} onClick={() => onPick(id)}>
      <span className="source-check" aria-hidden="true">{(current ?? null) === id ? '✓' : ''}</span>
      <span className="source-text"><b>{name}</b><small>{text}</small></span>
    </button>
  );
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal source-modal" role="dialog" aria-label="Campaign" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head"><h2>Campaign</h2><button className="x" aria-label="Close" onClick={onClose}>×</button></div>
        <p className="source-intro">This character follows the optional rules of the campaign you choose. To show its sheet to the others, add it on the campaign's page.</p>
        <div className="source-list campaign-picks">
          {row(null, 'No campaign', 'You choose the optional rules yourself.')}
          {campaigns.map((k) => row(k.id, k.name, rulesOn(system, k.rules).map((r) => r.name).join(', ') || 'No optional rules'))}
          {campaigns.length === 0 && <p className="hint">You have no campaigns in this game yet. Make or join one from the Campaigns page.</p>}
        </div>
      </div>
    </div>
  );
}

/** The optional rules this character follows: one tag under its name that opens the list. */
export function RuleTags({ c }: { c: Choices }) {
  const system = systemOf(c.sources);
  const on = rulesOn(system, c.rules);
  if (!on.length) return null;
  return (
    <div className="traits rule-tags">
      <Popover label={on.length === 1 ? on[0].name : `${on.length} optional rules`} buttonClass="trait" title="Optional rules">
        {c.campaignId && <p className="small">From this character's campaign.</p>}
        {on.map((r) => <p key={r.id}><b>{r.name}.</b> {r.text} <a href={r.url[system]} target="_blank" rel="noreferrer">Full rule</a></p>)}
      </Popover>
    </div>
  );
}

type StepProps = { c: Choices; set: (p: Partial<Choices>) => void };

/** Automatic bonus progression on the Feats step: what the level gives, and the skills and attribute to choose. */
export function AutoBonusPanel({ c, set }: StepProps) {
  if (!hasRule(c, 'auto-bonus')) return null;
  const auto = autoBonuses(c);
  const sf = isSf(c.sources);
  const tiers = skillPotency(c.level);
  const picked = c.potencySkills ?? [];
  const skills = buildSheet(c)?.skills.map((s) => s.name) ?? skillsFor(sf);
  const now = [auto.attack && `+${auto.attack} to hit`, auto.dice > 1 && `${auto.dice} weapon damage dice`, auto.ac && `+${auto.ac} AC`, auto.perception && `+${auto.perception} Perception`, auto.saves && `+${auto.saves} saves`,
    sf && extraUpgradeSlots(c.level) && `${extraUpgradeSlots(c.level)} extra upgrade slot${extraUpgradeSlots(c.level) > 1 ? 's' : ''} in your armor and weapons`].filter(Boolean);
  const pick = (i: number, v: string) => set({ potencySkills: Array.from({ length: Math.max(picked.length, i + 1) }, (_, j) => (j === i ? v || null : picked[j] ?? null)) });
  return (
    <div className="level-block auto-bonus">
      <h3 className="level-title">Automatic bonuses</h3>
      <p className="small">{now.length ? `At level ${c.level}: ${now.join(', ')}. Already on your sheet.` : 'These start at level 2.'}</p>
      {tiers.map((n, i) => (
        <div key={i} className="boost-row">
          <span>+{n} to a skill</span>
          <select className="text" aria-label={`Skill with +${n}`} value={picked[i] ?? ''} onChange={(e) => pick(i, e.target.value)}>
            <option value="">Choose a skill…</option>
            {skills.map((s) => <option key={s} value={s} disabled={picked.some((x, j) => x === s && j !== i && j < tiers.length)}>{s}</option>)}
          </select>
        </div>
      ))}
      {c.level >= APEX_LEVEL && (
        <div className="boost-row">
          <span>Level {APEX_LEVEL}: +1 to an attribute (or up to +4)</span>
          <div className="picker">{ATTRIBUTES.map((a) => <button key={a} className={c.apex === a ? 'on' : ''} title={ATTRIBUTE_NAMES[a]} onClick={() => set({ apex: c.apex === a ? null : a })}>{a.toUpperCase()}</button>)}</div>
        </div>
      )}
    </div>
  );
}
