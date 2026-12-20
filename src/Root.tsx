import { useEffect, useState } from 'react';
import { Icon } from './icons';
import { SYSTEMS, systemFromHash, type GameSystem } from './systems';

/** The start screen: pick a game system, then that system's builder takes over. */
export default function Root() {
  const [system, setSystem] = useState<GameSystem | undefined>(() => systemFromHash(location.hash));
  useEffect(() => {
    const sync = () => setSystem(systemFromHash(location.hash));
    addEventListener('hashchange', sync);
    return () => removeEventListener('hashchange', sync);
  }, []);
  // Switch first, then try to change the address (a preview window or sandboxed frame may not allow it).
  const go = (s?: GameSystem) => {
    setSystem(s);
    try { location.hash = s ? s.id : ''; } catch { /* address can't change here */ }
    window.scrollTo(0, 0);
  };

  if (system) return <><system.App key={system.id} onHome={() => go(undefined)} /><UpdateNotice /></>;
  return (
    <div className="home">
      <UpdateNotice />
      <header className="home-head">
        <div className="home-crest"><Icon name="emblemPf2e" size={44} /></div>
        <h1>The Adventure Begins...</h1>
        <p>Choose a system to create a character for</p>
      </header>
      <div className="systems">
        {SYSTEMS.map((s) => (
          <button key={s.id} className="system-card" onClick={() => go(s)}>
            <span className="system-icon"><Icon name={s.icon} size={72} /></span>
            <span className="system-name">{s.name}<small>{s.edition}</small></span>
            <span className="system-go">Begin</span>
          </button>
        ))}
      </div>
      <p className="home-note">More game systems will appear here as they are added.</p>
    </div>
  );
}

interface DesktopBridge { version: () => Promise<string>; pending: () => Promise<string | null>; onUpdate: (cb: (v: string) => void) => void; installUpdate: () => Promise<boolean> }

/** In the Windows app: an Update button appears when a newer version has been published. */
function UpdateNotice() {
  const desktop = (window as unknown as { desktop?: DesktopBridge }).desktop;
  const [version, setVersion] = useState<string | null>(null);
  const [state, setState] = useState<'idle' | 'busy' | 'failed'>('idle');
  useEffect(() => { desktop?.onUpdate(setVersion); desktop?.pending().then((v) => v && setVersion(v)); }, [desktop]);
  if (!desktop || !version) return null;
  const install = async () => {
    setState('busy');
    try { await desktop.installUpdate(); } catch { setState('failed'); }
  };
  return (
    <div className="update-notice" role="status">
      <span>{state === 'failed' ? "The update didn't download. Check your internet and try again." : 'A new version of the app is ready.'}</span>
      <button className="tray-go" disabled={state === 'busy'} onClick={install}>{state === 'busy' ? 'Updating…' : 'Update'}</button>
      <button className="x" aria-label="Later" title="Later" onClick={() => setVersion(null)}>×</button>
    </div>
  );
}
