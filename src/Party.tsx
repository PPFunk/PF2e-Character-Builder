// The "Players" part of a campaign page (invite code, who has joined, everyone's characters),
// the "Join with an invite" window, and the page that shows another player's sheet (look only; your own characters open in the normal editor).
import { useEffect, useState } from 'react';
import { ConfirmDialog, BackButton } from './Common';
import { Icon } from './icons';
import { AccountButton } from './Account';
import { cloudEnabled, useCloud } from './cloud';
import { getCampaign, type Campaign } from './campaignStore';
import { getCharacter, listCharacters } from './roster';
import { getAncestry, getClass, getHeritage } from './engine/character';
import { inPlay } from './engine/optional';
import type { Choices } from './engine/character';
import { SharedSheet } from './App';
import {
  addCharacter, cleanCode, CODE_LENGTH, findCampaign, joinCampaign, leaveCampaign, partyProblem, removeCharacter, removePlayer,
  showCode, startSharing, stopSharing, useParty, usePartySheet, type PartyInfo, type PartySheet,
} from './partyCloud';
import { cloudSession } from './cloud';
import type { SystemId } from './rules/sources';

const GAME_NAMES: Record<SystemId, string> = { pf2e: 'Pathfinder', sf2e: 'Starfinder' };

/** Signed in to an account (needed for anything shared). */
function useSignedIn() {
  const v = useCloud();
  return v.status !== 'signed-out' && Boolean(v.name);
}

/** This player's own saved copy of a shared character, which they can change. Undefined for everyone else's (the GM's view of a
 *  player's character included), and when the character hasn't arrived on this device yet. */
const ownCharacter = (x: PartySheet) => (x.player === cloudSession()?.uid ? getCharacter(x.charId) : undefined);

const charLine = (saved: Choices) => {
  const c = inPlay(saved);
  const what = [getHeritage(c)?.name ?? getAncestry(c)?.name, getClass(c)?.name].filter(Boolean).join(' · ') || 'Not started yet';
  return `${getClass(c) ? `Level ${c.level} · ` : ''}${what}`;
};

function CharPortrait({ c }: { c: Choices }) {
  return <span className="char-portrait">{c.portrait ? <img src={c.portrait} alt="" /> : <Icon name={getAncestry(c)?.id ?? 'portrait'} size={52} />}</span>;
}

/** Players, invite code and the party's characters, on a campaign's page. */
export function PartySection({ campaign, system, onChanged, onLeft, openSheet, openOwn }: {
  campaign: Campaign; system: SystemId; onChanged: () => void; onLeft: () => void; openSheet: (sheetId: string) => void; openOwn: (charId: string, sheet: boolean) => void;
}) {
  const signedIn = useSignedIn();
  const party = useParty(campaign, signedIn);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const [copied, setCopied] = useState(false);
  const [adding, setAdding] = useState(false);
  const [ask, setAsk] = useState<null | { kind: 'stop' } | { kind: 'leave' } | { kind: 'remove'; uid: string; name: string }>(null);
  // The GM changed the name, description or optional rules: show the page as it is now.
  const news = party.info && JSON.stringify([party.info.name, party.info.description, party.info.rules]);
  useEffect(() => { if (news && campaign.share?.role === 'player') onChanged(); }, [news]);
  if (!cloudEnabled) return null;
  const share = campaign.share;
  const gm = share?.role !== 'player';
  const me = cloudSession()?.uid;

  const run = async (f: () => Promise<unknown>) => {
    setBusy(true); setProblem('');
    try { await f(); onChanged(); } catch (e) { setProblem(partyProblem(e)); }
    setBusy(false);
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(showCode(share!.code)); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* the code is on screen to copy by hand */ }
  };

  let body;
  if (!signedIn) {
    body = (
      <div className="campaign-empty">
        <span className="campaign-icon"><Icon name="portrait" size={40} /></span>
        <div>
          <b>{share ? 'Sign in to see your party' : 'Play together'}</b>
          <p>{share ? 'This campaign is shared. Sign in to your account to see who has joined and their characters.'
            : 'Sign in to your account to invite players. Everyone who joins can add their characters and see each other\'s sheets.'}</p>
          <div className="campaign-actions"><AccountButton /></div>
        </div>
      </div>
    );
  } else if (!share) {
    body = (
      <div className="campaign-empty">
        <span className="campaign-icon"><Icon name="portrait" size={40} /></span>
        <div>
          <b>Invite your players</b>
          <p>Get an invite code to send to your group. Players join with it, add their characters, and everyone can look at each other's character sheets. Only a character's own player can change it.</p>
          <div className="campaign-actions"><button className="primary" disabled={busy} onClick={() => run(() => startSharing(campaign, system))}>{busy ? 'Setting up...' : 'Invite players'}</button></div>
        </div>
      </div>
    );
  } else if (party.gone) {
    body = (
      <div className="campaign-empty">
        <span className="campaign-icon"><Icon name="portrait" size={40} /></span>
        <div>
          <b>You're not in this campaign any more</b>
          <p>The GM removed you or ended the campaign. Your own characters are safe in your list.</p>
          <div className="campaign-actions"><button className="danger" onClick={() => run(async () => { await leaveCampaign(campaign); onLeft(); })}>Take it off my list</button></div>
        </div>
      </div>
    );
  } else {
    const info = party.info;
    const players = info ? [{ uid: info.owner, name: info.ownerName, gm: true }, ...Object.entries(info.members ?? {}).map(([uid, name]) => ({ uid, name, gm: false }))] : [];
    const mine = party.sheets.filter((x) => x.player === me);
    body = (
      <>
        {gm && (
          <div className="invite-box">
            <div>
              <small>Invite code</small>
              <b className="invite-code">{showCode(share.code)}</b>
              <p>Send this code to your players. They open {GAME_NAMES[system]}, tap <i>Join with an invite</i> and type it in. They need an account too.</p>
            </div>
            <button onClick={copy}>{copied ? 'Copied' : 'Copy code'}</button>
          </div>
        )}
        {party.loading && <p className="small">Loading the party...</p>}
        {info && (
          <div className="party-players">
            {players.map((p) => (
              <span key={p.uid} className={`player-chip ${p.gm ? 'gm' : ''}`}>
                {p.name}{p.gm && <small>GM</small>}{p.uid === me && !p.gm && <small>you</small>}
                {gm && !p.gm && <button aria-label={`Remove ${p.name}`} title={`Remove ${p.name} from the campaign`} onClick={() => setAsk({ kind: 'remove', uid: p.uid, name: p.name })}>×</button>}
              </span>
            ))}
            {players.length === 1 && gm && <span className="small">No players have joined yet.</span>}
          </div>
        )}
        <h3 className="party-sub">Characters</h3>
        <div className="char-grid party-grid">
          {party.sheets.map((x) => {
            const own = ownCharacter(x);
            // Your own changes show straight away, before the shared copy catches up.
            const c = own?.choices ?? x.choices;
            const open = () => (own ? openOwn(x.charId, true) : openSheet(x.id));
            return (
              <div key={x.id} className="char-card">
                <button className="char-main" onClick={open}>
                  <CharPortrait c={c} />
                  <span className="char-name">{c.name || 'Unnamed hero'}</span>
                  <span className="char-line">{charLine(c)}</span>
                  <span className="char-player">{x.player === me ? 'Your character' : `Played by ${x.playerName}`}</span>
                </button>
                <div className="char-actions">
                  <button onClick={open}>{own ? 'Sheet' : 'View sheet'}</button>
                  {own && <button onClick={() => openOwn(x.charId, false)}>Edit</button>}
                  {x.player === me && <button className="danger" onClick={() => run(() => removeCharacter(campaign, x.charId))}>Take out</button>}
                </div>
              </div>
            );
          })}
          <button className="char-card new" onClick={() => setAdding(true)}>
            <span className="char-portrait">+</span>
            <span className="char-name">Add my character</span>
            <span className="char-line">{mine.length ? 'Add another' : 'Let the party see your sheet'}</span>
          </button>
        </div>
        <div className="campaign-actions party-foot">
          {gm ? <button className="danger" onClick={() => setAsk({ kind: 'stop' })}>Stop sharing</button>
            : <button className="danger" onClick={() => setAsk({ kind: 'leave' })}>Leave campaign</button>}
        </div>
      </>
    );
  }

  return (
    <section className="campaign-tool party">
      <h2 className="hub-title"><span>Players</span></h2>
      {!gm && share && <p className="party-gm">Run by <b>{party.info?.ownerName ?? share.gmName ?? 'the GM'}</b>. You can look at everyone's characters; only their players can change them.</p>}
      {body}
      {(problem || party.problem) && <p className="party-problem">{problem || party.problem}</p>}
      {adding && share && (
        <AddCharacterDialog campaignId={campaign.id} shared={party.sheets} me={me} onClose={() => setAdding(false)}
          onPick={(id, choices) => { setAdding(false); run(() => addCharacter(getCampaign(campaign.id) ?? campaign, id, choices)); }} />
      )}
      {ask?.kind === 'stop' && (
        <ConfirmDialog title="Stop sharing?" confirmLabel="Stop sharing" danger onClose={() => setAsk(null)}
          onConfirm={() => { setAsk(null); run(() => stopSharing(campaign)); }}>
          The invite code will stop working and your players lose this campaign. Their characters stay with them, and your campaign stays here.
        </ConfirmDialog>
      )}
      {ask?.kind === 'leave' && (
        <ConfirmDialog title="Leave campaign?" confirmLabel="Leave" danger onClose={() => setAsk(null)}
          onConfirm={() => { setAsk(null); run(async () => { await leaveCampaign(campaign); onLeft(); }); }}>
          You'll stop seeing this campaign, and the party stops seeing your characters. You can join again with the invite code.
        </ConfirmDialog>
      )}
      {ask?.kind === 'remove' && (
        <ConfirmDialog title="Remove player?" confirmLabel="Remove" danger onClose={() => setAsk(null)}
          onConfirm={() => { const { uid } = ask; setAsk(null); run(() => removePlayer(share!.code, uid)); }}>
          Remove <b>{ask.name}</b> and their characters from this campaign? They can join again if they still have the invite code.
        </ConfirmDialog>
      )}
    </section>
  );
}

/** Name of another campaign whose rules this character follows now, if any. */
const otherCampaign = (c: Choices, here: string) => (c.campaignId && c.campaignId !== here ? getCampaign(c.campaignId)?.name : undefined);

/** Pick one of your characters (in this game) to add to the campaign. */
function AddCharacterDialog({ campaignId, shared, me, onPick, onClose }: { campaignId: string; shared: PartySheet[]; me?: string; onPick: (id: string, c: Choices) => void; onClose: () => void }) {
  const already = new Set(shared.filter((x) => x.player === me).map((x) => x.charId));
  const list = listCharacters().filter((x) => !already.has(x.id));
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal confirm-modal pick-char" role="dialog" aria-label="Add a character" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head"><h2>Add a character</h2><button className="x" aria-label="Close" onClick={onClose}>×</button></div>
        <p className="confirm-text">The party will see this character's sheet, and it updates whenever you change it. Only you can change it. It will follow this campaign's optional rules.</p>
        <div className="pick-char-list">
          {list.length === 0 && <p className="empty">{already.size ? 'All your characters are already in this campaign.' : 'You have no characters in this game yet. Make one first.'}</p>}
          {list.map((x) => (
            <button key={x.id} className="pick-char-row" onClick={() => onPick(x.id, x.choices)}>
              <CharPortrait c={x.choices} />
              <span><b>{x.choices.name || 'Unnamed hero'}</b><small>{charLine(x.choices)}{otherCampaign(x.choices, campaignId) && ` · now follows ${otherCampaign(x.choices, campaignId)}`}</small></span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/** "Join with an invite": type the code, see which campaign it is, join. */
export function JoinDialog({ system, onJoined, onClose }: { system: SystemId; onJoined: (id: string) => void; onClose: () => void }) {
  const signedIn = useSignedIn();
  const [typed, setTyped] = useState('');
  const [found, setFound] = useState<PartyInfo | null>(null);
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const code = cleanCode(typed);
  const me = cloudSession()?.uid;

  const look = async () => {
    setBusy(true); setProblem(''); setFound(null);
    try { setFound(await findCampaign(code)); } catch (e) { setProblem(partyProblem(e)); }
    setBusy(false);
  };
  const join = async () => {
    if (!found) return;
    setBusy(true); setProblem('');
    try { await joinCampaign(found); onJoined(found.code); } catch (e) { setProblem(partyProblem(e)); setBusy(false); }
  };
  const wrongGame = found && found.system !== system;
  const own = found && found.owner === me;
  const already = found && me && me in (found.members ?? {}) && getCampaign(found.code);

  return (
    <div className="modal-back" onClick={onClose}>
      <form className="modal confirm-modal campaign-form" role="dialog" aria-label="Join a campaign" onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => { e.preventDefault(); if (found && !wrongGame && !own) join(); else if (code.length === CODE_LENGTH) look(); }}>
        <div className="modal-head"><h2>Join a campaign</h2></div>
        {!signedIn ? (
          <div className="campaign-fields">
            <p>Joining needs an account, so the campaign and the party's characters can reach you. Sign in or make one (it's free), then come back here.</p>
            <div className="campaign-actions"><AccountButton /></div>
          </div>
        ) : (
          <div className="campaign-fields">
            <label><small>Invite code from your GM</small>
              <input className="text invite-input" value={typed} autoFocus maxLength={14} placeholder="ABCDE-FGHJK" autoCapitalize="characters" autoComplete="off" spellCheck={false}
                onChange={(e) => { setTyped(e.target.value); setFound(null); setProblem(''); }} />
            </label>
            {found && (
              <div className="join-found">
                <span className="campaign-icon"><Icon name="compass" size={36} /></span>
                <div>
                  <b>{found.name}</b>
                  <small>{GAME_NAMES[found.system] ?? found.system} · run by {found.ownerName}</small>
                  {found.description && <p>{found.description}</p>}
                </div>
              </div>
            )}
            {wrongGame && <p className="party-problem">This is a {GAME_NAMES[found!.system]} campaign. Go back to the start screen, open {GAME_NAMES[found!.system]}, and join from there.</p>}
            {own && <p className="party-problem">This is your own campaign. It's already in your list.</p>}
            {already && !own && <p className="small">You're already in this campaign.</p>}
            {problem && <p className="party-problem">{problem}</p>}
          </div>
        )}
        <div className="confirm-foot">
          <button type="button" className="confirm-cancel" onClick={onClose}>Cancel</button>
          {signedIn && (found && !wrongGame && !own
            ? <button type="submit" className="confirm-ok" disabled={busy}>{busy ? 'Joining...' : already ? 'Open campaign' : 'Join campaign'}</button>
            : <button type="submit" className="confirm-ok" disabled={busy || code.length !== CODE_LENGTH}>{busy ? 'Looking...' : 'Find campaign'}</button>)}
        </div>
      </form>
    </div>
  );
}

/** Another player's character, to look at only. (Your own shows here only from an older link or before it has reached this device.) */
export function PartySheetPage({ campaignId, sheetId, openOwn, onBack }: { campaignId: string; sheetId: string; openOwn: (charId: string, sheet: boolean) => void; onBack: () => void }) {
  const signedIn = useSignedIn();
  const campaign = getCampaign(campaignId);
  const { sheet, problem, loading } = usePartySheet(campaign?.share?.code, sheetId, signedIn);
  if (sheet) return <SharedSheet choices={sheet.choices} label={sheet.player === cloudSession()?.uid ? 'Your character' : `${sheet.playerName}'s character`} onEdit={ownCharacter(sheet) && (() => openOwn(sheet.charId, true))} onBack={onBack} backLabel={`Back to ${campaign?.name ?? 'the campaign'}`} />;
  return (
    <div className="hub campaign-page">
      <header className="hub-bar"><BackButton label="Back to the campaign" onClick={onBack} /></header>
      <p className="empty">{loading ? 'Loading the character...' : problem}</p>
    </div>
  );
}
