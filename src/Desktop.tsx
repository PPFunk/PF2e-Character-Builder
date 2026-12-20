// Windows app only: the Update notice and the version line with a "Check for updates" button.
// In a browser there is no window.desktop, so both render nothing.
import { useEffect, useState } from 'react';

type CheckResult = { status: 'off' | 'unreachable' | 'none' | 'available'; version?: string };
interface DesktopBridge {
  version: () => Promise<string>; pending: () => Promise<string | null>; onUpdate: (cb: (v: string) => void) => void; installUpdate: () => Promise<boolean>; checkUpdate?: () => Promise<CheckResult>;
  isFullscreen?: () => Promise<boolean>; setFullscreen?: (on: boolean) => Promise<boolean>; onFullscreen?: (cb: (on: boolean) => void) => void;
}

/**
 * Fullscreen on and off. The Windows app remembers it between starts (and F11 works there);
 * in a browser it uses the page's own fullscreen mode.
 */
export function FullscreenButton() {
  const desktop = (window as unknown as { desktop?: DesktopBridge }).desktop;
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (desktop?.isFullscreen) {
      desktop.isFullscreen().then(setOn);
      desktop.onFullscreen?.(setOn);
      // F11 normally switches in the app itself; this catches it if the key reaches the page instead.
      const f11 = (e: KeyboardEvent) => { if (e.key === 'F11') { e.preventDefault(); desktop.isFullscreen!().then((v) => desktop.setFullscreen!(!v)); } };
      addEventListener('keydown', f11);
      return () => removeEventListener('keydown', f11);
    }
    const sync = () => setOn(Boolean(document.fullscreenElement));
    sync();
    document.addEventListener('fullscreenchange', sync);
    // Older copies of the Windows app have no F11 of their own.
    const key = (e: KeyboardEvent) => {
      if (desktop && e.key === 'F11') { e.preventDefault(); (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {}); }
    };
    addEventListener('keydown', key);
    return () => { document.removeEventListener('fullscreenchange', sync); removeEventListener('keydown', key); };
  }, [desktop]);
  const toggle = async () => {
    if (desktop?.setFullscreen) { setOn(await desktop.setFullscreen(!on)); return; }
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch { /* not allowed here (for example inside a preview frame) */ }
  };
  if (!desktop && !document.fullscreenEnabled) return null;
  return (
    <button className="fullscreen-btn" onClick={toggle} title={on ? 'Leave fullscreen (F11)' : 'Fullscreen (F11)'} aria-pressed={on}>
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {on ? <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" /> : <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />}
      </svg>
      {on ? 'Exit fullscreen' : 'Fullscreen'}
    </button>
  );
}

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
