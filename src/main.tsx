import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import Root from './Root';
import { startCloud } from './cloud';
import { startParty } from './partyCloud';

startCloud();
startParty();

createRoot(document.getElementById('root')!).render(<StrictMode><Root /></StrictMode>);

// On the website (not the Windows/Mac app or a downloaded file), keep a copy so it opens offline.
if (import.meta.env.PROD && (location.protocol === 'https:' || location.hostname === 'localhost') && 'serviceWorker' in navigator && !(window as unknown as { desktop?: unknown }).desktop) {
  navigator.serviceWorker.register('./sw.js').catch(() => { /* offline copy is a bonus, not needed */ });
}
