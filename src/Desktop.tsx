// The Update notice and the version line with a "Check for updates" button.
// The Windows/Mac app provides window.desktop. The website (iPhone, iPad, Android, Mac home-screen app) uses webUpdates below,
// which compares this build's version with the version.json published next to the page.
import { useEffect, useState } from 'react';

declare const __APP_VERSION__: string;

type CheckResult = { status: 'off' | 'unreachable' | 'none' | 'available'; version?: string };
interface DesktopBridge {
  version: () => Promise<string>; pending: () => Promise<string | null>; onUpdate: (cb: (v: string) => void) => void; installUpdate: () => Promise<boolean>; checkUpdate?: () => Promise<CheckResult>;
  isFullscreen?: () => Promise<boolean>; setFullscreen?: (on: boolean) => Promise<boolean>; onFullscreen?: (cb: (on: boolean) => void) => void;
}

/**
 * Fullscreen on and off, always in the top right corner of every page (rendered once, in Root). The Windows app remembers it between starts (and F11 works there);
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
    <button className="fullscreen-btn" onClick={toggle} title={on ? 'Leave fullscreen (F11)' : 'Fullscreen (F11)'} aria-label={on ? 'Leave fullscreen' : 'Fullscreen'}>
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {on ? <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" /> : <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />}
      </svg>
    </button>
  );
}

/** Newer-than for versions like 2026.12.20.1754. */
export function isNewer(a: string, b: string) {
  const x = a.split('.').map(Number), y = b.split('.').map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0);
  return false;
}

/** Update checks for the website version. Only on a real web address (not a downloaded file, not the dev server). */
function makeWebUpdates(): DesktopBridge | undefined {
  if (!import.meta.env.PROD || !/^https?:$/.test(location.protocol) || typeof fetch !== 'function') return undefined;
  const mine = __APP_VERSION__;
  let found: string | null = null;
  const listeners: ((v: string) => void)[] = [];
  const checkUpdate = async (): Promise<CheckResult> => {
    try {
      const res = await fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) return { status: 'unreachable' };
      const { version } = await res.json() as { version?: string };
      if (version && isNewer(version, mine)) {
        if (found !== version) { found = version; listeners.forEach((cb) => cb(version)); }
        return { status: 'available', version };
      }
      return { status: 'none' };
    } catch { return { status: 'unreachable' }; }
  };
  // Look when the app opens, whenever it comes back on screen (phones keep home-screen apps paused), and every half hour.
  void checkUpdate();
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void checkUpdate(); });
  setInterval(() => void checkUpdate(), 30 * 60 * 1000);
  return {
    version: async () => mine,
    pending: async () => found,
    onUpdate: (cb) => { listeners.push(cb); },
    checkUpdate,
    installUpdate: async () => {
      // Fetch the new page past every cache, refresh the offline helper, then reload into the new version.
      await fetch('./', { cache: 'reload' }).catch(() => undefined);
      try { await (await navigator.serviceWorker?.getRegistration())?.update(); } catch { /* no offline helper here */ }
      location.reload();
      return true;
    },
  };
}
let webUpdates: DesktopBridge | undefined | null = null;
/** The Windows/Mac app's bridge, or the website's update checker, or nothing (downloaded file, dev server). */
function updater(): DesktopBridge | undefined {
  const desktop = (window as unknown as { desktop?: DesktopBridge }).desktop;
  if (desktop) return desktop;
  if (webUpdates === null) webUpdates = makeWebUpdates();
  return webUpdates;
}

const CHECK_TEXT: Record<CheckResult['status'], string> = {
  off: 'Updates are not set up in this copy of the app.',
  unreachable: "Couldn't reach the update page. You may be offline.",
  none: 'You have the newest version.',
  available: 'A new version is ready. Use the Update button at the top.',
};

/** The version number and a button to look for updates (Windows/Mac app and website). */
export function VersionLine() {
  const desktop = updater();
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

/** An Update button appears when a newer version has been published (Windows/Mac app and website). */
export function UpdateNotice() {
  const desktop = updater();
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
      <span>{state === 'failed' ? "The update didn't download. Check your internet and try again." : 'A new version is ready.'}</span>
      <button className="tray-go" disabled={state === 'busy'} onClick={install}>{state === 'busy' ? 'Updating…' : 'Update'}</button>
      <button className="x" aria-label="Later" title="Later" onClick={() => setVersion(null)}>×</button>
    </div>
  );
}
