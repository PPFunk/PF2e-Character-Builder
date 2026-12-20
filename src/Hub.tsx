import { LicensesLink } from './Licenses';
import { FullscreenButton, VersionLine } from './Desktop';
import { useEffect, useState } from 'react';
import { CharacterEditor } from './App';
import { getAncestry, getClass, getHeritage } from './engine/character';
import { Icon } from './icons';
import { createCharacter, deleteCharacter, getCharacter, listCharacters } from './roster';
import type { SavedCharacter } from './roster';
import { SourcePicker } from './Sources';
import { BackButton, ConfirmDialog } from './Common';
import { DEFAULT_SOURCES_BY_SYSTEM, setActiveSystem, type SystemId } from './rules/sources';

type Route = { page: 'hub' } | { page: 'character'; id: string; sheet: boolean };

/** What differs between the games on the hub page. */
export interface HubInfo { system: SystemId; title: string; subtitle: string }

/** Reads the address: #pf2e is this page, #pf2e/c/<id> a character's builder, #pf2e/c/<id>/sheet its sheet (#sf2e... for Starfinder). */
function routeFromHash(system: SystemId): Route {
  const m = location.hash.match(new RegExp(`^#${system}/c/([^/]+)(/sheet)?$`));
  if (m && getCharacter(m[1])) return { page: 'character', id: m[1], sheet: Boolean(m[2]) };
  return { page: 'hub' };
}

/** One game: campaigns and characters first, then a character's builder and sheet. */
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
  // Switch first, then try to change the address (a preview window or sandboxed frame may not allow it).
  const go = (r: Route) => {
    setRoute(r);
    const hash = r.page === 'hub' ? `#${system}` : `#${system}/c/${r.id}${r.sheet ? '/sheet' : ''}`;
    try { if (location.hash !== hash) location.hash = hash; } catch { /* address can't change here */ }
    window.scrollTo(0, 0);
  };

  if (route.page === 'character') return <CharacterEditor key={route.id} id={route.id} startOnSheet={route.sheet} onBack={() => go({ page: 'hub' })} />;
  return <Hub info={info} onHome={onHome} open={(id, sheet) => go({ page: 'character', id, sheet })} />;
}

export const Pf2eApp = ({ onHome }: { onHome: () => void }) => <SystemApp onHome={onHome} info={{ system: 'pf2e', title: 'Pathfinder', subtitle: 'Second Edition' }} />;
export const Sf2eApp = ({ onHome }: { onHome: () => void }) => <SystemApp onHome={onHome} info={{ system: 'sf2e', title: 'Starfinder', subtitle: 'Second Edition' }} />;

function Hub({ info, onHome, open }: { info: HubInfo; onHome: () => void; open: (id: string, sheet: boolean) => void }) {
  const [list, setList] = useState<SavedCharacter[]>(listCharacters);
  const [picking, setPicking] = useState(false);
  const [deleting, setDeleting] = useState<SavedCharacter | null>(null);
  const refresh = () => setList(listCharacters());
  return (
    <div className={`hub sys-${info.system}`}>
      <header className="hub-bar">
        <BackButton label="Back to all games" onClick={onHome} />
        <div className="brand">{info.title}<small>{info.subtitle}</small></div>
      </header>

      <section className="hub-section">
        <h2 className="hub-title"><span>Campaigns</span></h2>
        <div className="campaign-empty">
          <span className="campaign-icon"><Icon name="compass" size={48} /></span>
          <div>
            <b>Campaigns are coming soon</b>
            <p>Create a campaign for your group, invite your players, and see each other's characters and notes in one place.</p>
            <div className="campaign-actions">
              <button disabled title="Coming soon">Create a campaign</button>
              <button disabled title="Coming soon">Join with an invite</button>
            </div>
          </div>
        </div>
      </section>

      <section className="hub-section">
        <h2 className="hub-title"><span>Your characters</span></h2>
        <div className="char-grid">
          <button className="char-card new" onClick={() => setPicking(true)}>
            <span className="char-portrait">+</span>
            <span className="char-name">New character</span>
            <span className="char-line">Start from scratch</span>
          </button>
          {list.map((x) => {
            const c = x.choices;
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
      <p className="screen-options"><FullscreenButton /></p>
      <VersionLine />
      <p className="legal-line"><LicensesLink /></p>
      {picking && <SourcePicker system={info.system} initial={DEFAULT_SOURCES_BY_SYSTEM[info.system]} confirmLabel="Create character" onClose={() => setPicking(false)} onConfirm={(sources) => open(createCharacter({ sources }), false)} />}
    </div>
  );
}
