// Website only: a short line on the start screen telling people how to add the app to their phone or computer.
// Hidden in the Windows/Mac app, in a downloaded copy, and once it is already installed.
import { useEffect, useState } from 'react';

type PromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

function installed() {
  return matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
}

function device(): 'ios' | 'mac-safari' | 'other' {
  const ua = navigator.userAgent;
  // iPads report themselves as a Mac, but have a touch screen.
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'ios';
  if (/Macintosh/.test(ua) && /Safari/.test(ua) && !/Chrome|Chromium|Edg|Firefox/.test(ua)) return 'mac-safari';
  return 'other';
}

export function InstallHint() {
  const [prompt, setPrompt] = useState<PromptEvent | null>(null);
  const [done, setDone] = useState(false);
  useEffect(() => {
    const keep = (e: Event) => { e.preventDefault(); setPrompt(e as PromptEvent); };
    const gone = () => setDone(true);
    addEventListener('beforeinstallprompt', keep);
    addEventListener('appinstalled', gone);
    return () => { removeEventListener('beforeinstallprompt', keep); removeEventListener('appinstalled', gone); };
  }, []);
  if ((location.protocol !== 'https:' && location.hostname !== 'localhost') || (window as unknown as { desktop?: unknown }).desktop || installed() || done) return null;
  const kind = device();
  // Chrome and Edge (Windows, Mac, Android) offer their own install button.
  if (prompt) {
    const install = async () => { await prompt.prompt(); if ((await prompt.userChoice).outcome === 'accepted') setDone(true); setPrompt(null); };
    return <p className="install-hint"><button className="link" onClick={install}>Install this app</button> to open it from your desktop or home screen, even offline.</p>;
  }
  if (kind === 'ios') return <p className="install-hint">Put it on your home screen: tap <b>Share</b> <ShareIcon />, then <b>Add to Home Screen</b>.</p>;
  if (kind === 'mac-safari') return <p className="install-hint">Put it in your Dock: in the menu bar choose <b>File</b>, then <b>Add to Dock</b>.</p>;
  return null;
}

function ShareIcon() {
  return (
    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-label="Share" style={{ verticalAlign: '-2px' }}>
      <path d="M12 3v12M8 7l4-4 4 4M5 11v9h14v-9" />
    </svg>
  );
}
