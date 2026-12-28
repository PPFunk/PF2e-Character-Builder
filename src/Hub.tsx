import { LicensesLink } from './Licenses';
import { VersionLine } from './Desktop';
import { useEffect, useState } from 'react';
import { CharacterEditor } from './App';
import { getAncestry, getClass, getHeritage } from './engine/character';
import { inPlay } from './engine/optional';
import { Icon } from './icons';
import { createCharacter, deleteCharacter, getCharacter, listCharacters } from './roster';
import type { SavedCharacter } from './roster';
import { NewCharacter } from './OptionalRules';
import { BackButton, ConfirmDialog } from './Common';
import { AccountButton } from './Account';
import { CLOUD_DATA_EVENT, type CloudDataDetail } from './storeBus';
import { createCampaign, getCampaign, getEncounter, getNpc, listCampaigns } from './campaignStore';
import { NpcList, NpcPage } from './Npcs';
import { EncounterList, EncounterPage } from './Encounters';
import type { Campaign } from './campaignStore';
import { CampaignForm, CampaignPage } from './Campaigns';
import { JoinDialog, PartySheetPage } from './Party';
import { cloudEnabled } from './cloud';
import { GmScreen } from './GmScreen';
import { PlayerTools } from './PlayerTools';
import { isPlayerSection, type PlayerSection } from './playerSections';
import { setActiveSystem, type SystemId } from './rules/sources';

type Route = { page: 'hub' } | { page: 'characters' } | { page: 'campaigns' } | { page: 'gm' }
  | { page: 'player'; section?: PlayerSection; entry?: string } | { page: 'character'; id: string; sheet: boolean; /** Opened from this campaign: back goes there. */ campaign?: string } | { page: 'campaign'; id: string }
  | { page: 'encounters'; id: string } | { page: 'encounter'; id: string; encounter: string }
  | { page: 'npcs'; id: string } | { page: 'npc'; id: string; npc: string } | { page: 'party-sheet'; id: string; sheet: string };

/** What differs between the games on the hub page. */
export interface HubInfo { system: SystemId; title: string; subtitle: string }

/** Reads the address: #pf2e is the game's menu, #pf2e/characters and #pf2e/campaigns its lists, #pf2e/gm the GM tools,
 *  #pf2e/player/<section>/<entry> the player tools (#pf2e/player/classes/bard), #pf2e/c/<id> a character's builder, #pf2e/c/<id>/sheet its sheet,
 *  #pf2e/campaign/<id> a campaign, #pf2e/campaign/<id>/encounters its encounters, .../encounters/<eid> one encounter
 *  #pf2e/campaign/<id>/npcs its NPCs, .../npcs/<nid> one NPC, #pf2e/campaign/<id>/party/<sheet> another player's
 *  character in a shared campaign, #pf2e/campaign/<id>/c/<character>[/sheet] your own character opened from a campaign
 *  (#sf2e... for Starfinder). */
function routeFromHash(system: SystemId): Route {
  const m = location.hash.match(new RegExp(`^#${system}/c/([^/]+)(/sheet)?$`));
  if (m && getCharacter(m[1])) return { page: 'character', id: m[1], sheet: Boolean(m[2]) };
  const own = location.hash.match(new RegExp(`^#${system}/campaign/([^/]+)/c/([^/]+)(/sheet)?$`));
  if (own && getCampaign(own[1])) return getCharacter(own[2]) ? { page: 'character', id: own[2], sheet: Boolean(own[3]), campaign: own[1] } : { page: 'campaign', id: own[1] };
  const p = location.hash.match(new RegExp(`^#${system}/campaign/([^/]+)/party/([^/]+)$`));
  if (p && getCampaign(p[1])) return { page: 'party-sheet', id: p[1], sheet: decodeURIComponent(p[2]) };
  const n = location.hash.match(new RegExp(`^#${system}/campaign/([^/]+)/npcs(?:/([^/]+))?$`));
  if (n && getCampaign(n[1])) return n[2] && getNpc(n[1], n[2]) ? { page: 'npc', id: n[1], npc: n[2] } : { page: 'npcs', id: n[1] };
  const k = location.hash.match(new RegExp(`^#${system}/campaign/([^/]+)(/encounters(?:/([^/]+))?)?$`));
  if (k && getCampaign(k[1])) {
    if (k[3] && getEncounter(k[1], k[3])) return { page: 'encounter', id: k[1], encounter: k[3] };
    return k[2] ? { page: 'encounters', id: k[1] } : { page: 'campaign', id: k[1] };
  }
  const t = location.hash.match(new RegExp(`^#${system}/player(?:/([^/]+)(?:/([^/]+))?)?$`));
  if (t) return isPlayerSection(t[1]) ? { page: 'player', section: t[1], entry: t[2] } : { page: 'player' };
  const list = location.hash.match(new RegExp(`^#${system}/(characters|campaigns|gm)$`));
  if (list) return { page: list[1] as 'characters' | 'campaigns' | 'gm' };
  return { page: 'hub' };
}

/** Where a character's builder lives; its sheet adds /sheet. */
const characterAddress = (system: SystemId, id: string, campaign?: string) => `#${system}${campaign ? `/campaign/${campaign}` : ''}/c/${id}`;

/** One game: its menu, then the characters, campaigns and tools behind it. */
export function SystemApp({ onHome, info }: { onHome: () => void; info: HubInfo }) {
  const { system } = info;
  // Shared helpers (money, rules text, saved characters) follow the game on screen.
  setActiveSystem(system);
  const [route, setRoute] = useState<Route>(() => routeFromHash(system));
  useEffect(() => {
    const sync = () => { if (location.hash.startsWith(`#${system}`)) setRoute(routeFromHash(system)); };
    addEventListener('hashchange', sync);
    return () => removeEventListener('hashchange', sync);
  }, [system]);
  // Changes from another device (signed in to the same account): redraw the list, and the open page if it changed.
  const [openFresh, setOpenFresh] = useState(0);
  useEffect(() => {
    const arrived = (e: Event) => {
      const items = (e as CustomEvent<CloudDataDetail>).detail;
      const cur = routeFromHash(system);
      const open = cur.page === 'character' ? `${system}-characters~${cur.id}` : 'id' in cur ? `${system}-campaigns~${cur.id}` : '';
      if (!items.length || items.some((i) => `${i.store}~${i.id}` === open)) setOpenFresh((n) => n + 1);
      if (location.hash.startsWith(`#${system}`)) setRoute(cur);
    };
    addEventListener(CLOUD_DATA_EVENT, arrived);
    return () => removeEventListener(CLOUD_DATA_EVENT, arrived);
  }, [system]);
  // Switch first, then try to change the address (a preview window or sandboxed frame may not allow it).
  const go = (r: Route) => {
    setRoute(r);
    const hash = r.page === 'hub' ? `#${system}` : r.page === 'characters' || r.page === 'campaigns' || r.page === 'gm' ? `#${system}/${r.page}`
      : r.page === 'player' ? `#${system}/player${r.section ? `/${r.section}${r.entry ? `/${r.entry}` : ''}` : ''}` : r.page === 'campaign' ? `#${system}/campaign/${r.id}`
      : r.page === 'encounters' ? `#${system}/campaign/${r.id}/encounters` : r.page === 'encounter' ? `#${system}/campaign/${r.id}/encounters/${r.encounter}`
      : r.page === 'party-sheet' ? `#${system}/campaign/${r.id}/party/${encodeURIComponent(r.sheet)}`
      : r.page === 'npcs' ? `#${system}/campaign/${r.id}/npcs` : r.page === 'npc' ? `#${system}/campaign/${r.id}/npcs/${r.npc}`
      : `${characterAddress(system, r.id, r.campaign)}${r.sheet ? '/sheet' : ''}`;
    try { if (location.hash !== hash) location.hash = hash; } catch { /* address can't change here */ }
    window.scrollTo(0, 0);
  };

  if (route.page === 'character') {
    const { id, campaign } = route;
    return <CharacterEditor key={`${id}:${openFresh}`} id={id} address={characterAddress(system, id, campaign)} startOnSheet={route.sheet}
      backLabel={campaign ? `Back to ${getCampaign(campaign)?.name ?? 'the campaign'}` : 'Back to your characters'}
      onBack={() => go(campaign ? { page: 'campaign', id: campaign } : { page: 'characters' })} />;
  }
  if (route.page === 'campaign') return <CampaignPage key={`${route.id}:${openFresh}`} id={route.id} info={info} onBack={() => go({ page: 'campaigns' })} openEncounters={() => go({ page: 'encounters', id: route.id })} openNpcs={() => go({ page: 'npcs', id: route.id })} openSheet={(sheet) => go({ page: 'party-sheet', id: route.id, sheet })} openOwn={(id, sheet) => go({ page: 'character', id, sheet, campaign: route.id })} />;
  if (route.page === 'party-sheet') return <PartySheetPage key={route.sheet} campaignId={route.id} sheetId={route.sheet} openOwn={(id, sheet) => go({ page: 'character', id, sheet, campaign: route.id })} onBack={() => go({ page: 'campaign', id: route.id })} />;
  if (route.page === 'encounters') return <EncounterList key={`${route.id}:${openFresh}`} campaignId={route.id} info={info} onBack={() => go({ page: 'campaign', id: route.id })} open={(encounter) => go({ page: 'encounter', id: route.id, encounter })} />;
  if (route.page === 'npcs') return <NpcList key={`${route.id}:${openFresh}`} campaignId={route.id} info={info} onBack={() => go({ page: 'campaign', id: route.id })} open={(npc) => go({ page: 'npc', id: route.id, npc })} />;
  if (route.page === 'npc') return <NpcPage key={`${route.npc}:${openFresh}`} campaignId={route.id} id={route.npc} info={info} onBack={() => go({ page: 'npcs', id: route.id })} />;
  if (route.page === 'encounter') return <EncounterPage key={`${route.encounter}:${openFresh}`} campaignId={route.id} id={route.encounter} info={info} onBack={() => go({ page: 'encounters', id: route.id })} />;
  const home = () => go({ page: 'hub' });
  if (route.page === 'characters') return <CharactersPage info={info} onBack={home} open={(id, sheet) => go({ page: 'character', id, sheet })} />;
  if (route.page === 'campaigns') return <CampaignsPage info={info} onBack={home} openCampaign={(id) => go({ page: 'campaign', id })} />;
  if (route.page === 'gm') return <GmScreen key={system} info={info} onBack={home} openCampaigns={() => go({ page: 'campaigns' })} />;
  if (route.page === 'player') return <PlayerTools info={info} section={route.section} entry={route.entry} onBack={home} open={(section, entry) => go({ page: 'player', section, entry })} />;
  return <GameMenu info={info} onHome={onHome} open={(page) => go({ page })} />;
}

export const Pf2eApp = ({ onHome }: { onHome: () => void }) => <SystemApp onHome={onHome} info={{ system: 'pf2e', title: 'Pathfinder', subtitle: 'Second Edition' }} />;
export const Sf2eApp = ({ onHome }: { onHome: () => void }) => <SystemApp onHome={onHome} info={{ system: 'sf2e', title: 'Starfinder', subtitle: 'Second Edition' }} />;

function PageBar({ info, backLabel, onBack }: { info: HubInfo; backLabel: string; onBack: () => void }) {
  return (
    <header className="hub-bar">
      <BackButton label={backLabel} onClick={onBack} />
      <div className="brand">{info.title}<small>{info.subtitle}</small></div>
      <AccountButton />
    </header>
  );
}

const MENU = [
  { page: 'characters', name: 'Characters', icon: 'portrait', text: 'Build new heroes and open your character sheets.' },
  { page: 'campaigns', name: 'Campaigns', icon: 'compass', text: 'Run a campaign, or join one with an invite code.' },
  { page: 'player', name: 'Player Tools', icon: 'book', text: 'Look up ancestries, classes, equipment, spells and more.' },
  { page: 'gm', name: 'GM Tools', icon: 'masks', text: 'A GM screen: DCs, conditions, combat rules, XP and treasure at a glance.' },
] as const;

/** The first page of a game: four buttons to its parts. */
function GameMenu({ info, onHome, open }: { info: HubInfo; onHome: () => void; open: (page: (typeof MENU)[number]['page']) => void }) {
  return (
    <div className={`hub sys-${info.system}`}>
      <PageBar info={info} backLabel="Back to all games" onBack={onHome} />
      <nav className="game-menu" aria-label={`${info.title} menu`}>
        {MENU.map((m) => (
          <button key={m.page} className="menu-card" onClick={() => open(m.page)}>
            <span className="menu-icon"><Icon name={m.icon} size={52} /></span>
            <span className="menu-text"><span className="menu-name">{m.name}</span><span className="menu-desc">{m.text}</span></span>
          </button>
        ))}
      </nav>
      <VersionLine />
      <p className="legal-line"><LicensesLink /></p>
    </div>
  );
}

/** Runs `refresh` when characters or campaigns arrive from another device signed in to the same account. */
function useCloudRefresh(refresh: () => void) {
  useEffect(() => {
    addEventListener(CLOUD_DATA_EVENT, refresh);
    return () => removeEventListener(CLOUD_DATA_EVENT, refresh);
  });
}

function CampaignsPage({ info, onBack, openCampaign }: { info: HubInfo; onBack: () => void; openCampaign: (id: string) => void }) {
  const [campaigns, setCampaigns] = useState<Campaign[]>(listCampaigns);
  const [makingCampaign, setMakingCampaign] = useState(false);
  const [joining, setJoining] = useState(false);
  useCloudRefresh(() => setCampaigns(listCampaigns()));
  return (
    <div className={`hub sys-${info.system}`}>
      <PageBar info={info} backLabel="Back to the menu" onBack={onBack} />
      <section className="hub-section">
        <h2 className="hub-title"><span>Your campaigns</span></h2>
        {campaigns.length === 0 ? (
          <div className="campaign-empty">
            <span className="campaign-icon"><Icon name="compass" size={48} /></span>
            <div>
              <b>Start a campaign</b>
              <p>Create a campaign for your group, or join one with an invite code from your GM. Everyone in a campaign can see each other's character sheets.</p>
              <div className="campaign-actions">
                <button className="primary" onClick={() => setMakingCampaign(true)}>Create a campaign</button>
                {cloudEnabled && <button onClick={() => setJoining(true)}>Join with an invite</button>}
              </div>
            </div>
          </div>
        ) : (
          <div className="campaign-grid">
            {campaigns.map((k) => (
              <button key={k.id} className="campaign-card" onClick={() => openCampaign(k.id)}>
                <span className="campaign-card-icon"><Icon name="compass" size={30} /></span>
                <span className="campaign-card-text">
                  <span className="campaign-card-name">{k.name}{k.share && <small className="campaign-role">{k.share.role === 'gm' ? 'You run it' : `Run by ${k.share.gmName ?? 'GM'}`}</small>}</span>
                  <span className="campaign-card-desc">{k.description || 'No description yet.'}</span>
                </span>
              </button>
            ))}
            <button className="campaign-card new" onClick={() => setMakingCampaign(true)}>
              <span className="campaign-card-icon">+</span>
              <span className="campaign-card-text"><span className="campaign-card-name">New campaign</span></span>
            </button>
            {cloudEnabled && (
              <button className="campaign-card new" onClick={() => setJoining(true)}>
                <span className="campaign-card-icon"><Icon name="compass" size={26} /></span>
                <span className="campaign-card-text"><span className="campaign-card-name">Join with an invite</span></span>
              </button>
            )}
          </div>
        )}
      </section>
      {joining && <JoinDialog system={info.system} onClose={() => setJoining(false)} onJoined={(id) => { setJoining(false); openCampaign(id); }} />}
      {makingCampaign && <CampaignForm onClose={() => setMakingCampaign(false)} onSave={(name, description) => openCampaign(createCampaign(name, description))} />}
    </div>
  );
}

function CharactersPage({ info, onBack, open }: { info: HubInfo; onBack: () => void; open: (id: string, sheet: boolean) => void }) {
  const [list, setList] = useState<SavedCharacter[]>(listCharacters);
  const [picking, setPicking] = useState(false);
  const [deleting, setDeleting] = useState<SavedCharacter | null>(null);
  const refresh = () => setList(listCharacters());
  useCloudRefresh(refresh);
  return (
    <div className={`hub sys-${info.system}`}>
      <PageBar info={info} backLabel="Back to the menu" onBack={onBack} />
      <section className="hub-section">
        <h2 className="hub-title"><span>Your characters</span></h2>
        <div className="char-grid">
          <button className="char-card new" onClick={() => setPicking(true)}>
            <span className="char-portrait">+</span>
            <span className="char-name">New character</span>
            <span className="char-line">Start from scratch</span>
          </button>
          {list.map((x) => {
            const c = inPlay(x.choices);
            const what = [getHeritage(c)?.name ?? getAncestry(c)?.name, getClass(c)?.name].filter(Boolean).join(' · ') || 'Not started yet';
            return (
              <div key={x.id} className="char-card">
                <button className="char-main" onClick={() => open(x.id, Boolean(getClass(c)))}>
                  <span className="char-portrait">{c.portrait ? <img src={c.portrait} alt="" /> : <Icon name={getAncestry(c)?.id ?? 'portrait'} size={52} />}</span>
                  <span className="char-name">{c.name || 'Unnamed hero'}</span>
                  <span className="char-line">{getClass(c) ? `Level ${c.level} · ` : ''}{what}</span>
                </button>
                <div className="char-actions">
                  <button onClick={() => open(x.id, true)}>Sheet</button>
                  <button onClick={() => open(x.id, false)}>Edit</button>
                  <button className="danger" onClick={() => setDeleting(x)}>Delete</button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
      {deleting && (
        <ConfirmDialog title="Delete character?" confirmLabel="Delete" cancelLabel="Keep" danger onClose={() => setDeleting(null)}
          onConfirm={() => { deleteCharacter(deleting.id); setDeleting(null); refresh(); }}>
          Delete <b>{deleting.choices.name || 'this character'}</b>? This can't be undone.
        </ConfirmDialog>
      )}
      {picking && <NewCharacter system={info.system} onClose={() => setPicking(false)} onCreate={(start) => open(createCharacter(start), false)} />}
    </div>
  );
}
