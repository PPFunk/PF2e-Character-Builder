import { useEffect, useState } from 'react';
import { Icon } from './icons';
import { LicensesLink } from './Licenses';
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
      <VersionLine />
      <p className="legal-line">Unofficial fan app. Uses Paizo material under the Community Use Policy and the ORC License. <LicensesLink /></p>
    </div>
  );
}

type CheckResult = { status: 'off' | 'unreachable' | 'none' | 'available'; version?: string };
interface DesktopBridge { version: () => Promise<string>; pending: () => Promise<string | null>; onUpdate: (cb: (v: string) => void) => void; installUpdate: () => Promise<boolean>; checkUpdate?: () => Promise<CheckResult> }

const CHECK_TEXT: Record<CheckResult['status'], string> = {
  off: 'Updates are not set up in this copy of the app.',
  unreachable: "Couldn't reach the update page. You may be offline, or the GitHub repository is still private.",
  none: 'You have the newest version.',
  available: 'A new version is ready. Use the Update button at the top.',
};

/** In the Windows app: the version number and a button to look for updates. */
function VersionLine() {
  const desktop = (window as unknown as { desktop?: DesktopBridge }).desktop;
  const [version, setVersion] = useState('');
  const [result, setResult] = useState<CheckResult | 'busy' | null>(null);
  useEffect(() => { desktop?.version().then(setVersion); }, [desktop]);
  if (!desktop?.checkUpdate) return null;
  const check = async () => { setResult('busy'); setResult(await desktop.checkUpdate!()); };
  return (
    <p className="version-line">
      Version {version || '…'} · <button className="link" disabled={result === 'busy'} onClick={check}>{result === 'busy' ? 'Checking…' : 'Check for updates'}</button>
      {result && result !== 'busy' && <span className="version-result" role="status">{CHECK_TEXT[result.status]}</span>}
    </p>
  );
}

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
