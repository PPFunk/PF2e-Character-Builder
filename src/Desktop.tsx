// Windows app only: the Update notice and the version line with a "Check for updates" button.
// In a browser there is no window.desktop, so both render nothing.
import { useEffect, useState } from 'react';

type CheckResult = { status: 'off' | 'unreachable' | 'none' | 'available'; version?: string };
interface DesktopBridge { version: () => Promise<string>; pending: () => Promise<string | null>; onUpdate: (cb: (v: string) => void) => void; installUpdate: () => Promise<boolean>; checkUpdate?: () => Promise<CheckResult> }

const CHECK_TEXT: Record<CheckResult['status'], string> = {
  off: 'Updates are not set up in this copy of the app.',
  unreachable: "Couldn't reach the update page. You may be offline, or the GitHub repository is still private.",
  none: 'You have the newest version.',
  available: 'A new version is ready. Use the Update button at the top.',
};

/** In the Windows app: the version number and a button to look for updates. */
export function VersionLine() {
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
export function UpdateNotice() {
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
