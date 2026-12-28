// Keyboard use of pop-up windows, for every window in the app: Escape closes the one on top, Tab stays inside it.
import { useEffect } from 'react';

const FOCUSABLE = 'button:not(:disabled), a[href], input:not(:disabled):not([hidden]), select:not(:disabled), textarea:not(:disabled), summary, [tabindex="0"]';

function onKey(e: KeyboardEvent) {
  if (e.isComposing || (e.key !== 'Escape' && e.key !== 'Tab')) return;
  const back = [...document.querySelectorAll<HTMLElement>('.modal-back')].pop();
  if (!back) return;
  if (e.key === 'Escape') {
    // A small card open inside the window closes first (it listens for Escape itself).
    if (document.querySelector('.trait-wrap.open')) return;
    e.preventDefault();
    e.stopPropagation();
    back.click(); // the same as tapping beside the window
    return;
  }
  const stops = [...back.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null);
  if (!stops.length) return;
  const first = stops[0], last = stops[stops.length - 1];
  const at = document.activeElement;
  const outside = !back.contains(at);
  if (outside || at === (e.shiftKey ? first : last)) {
    e.preventDefault();
    (e.shiftKey ? last : first).focus();
  }
}

export function useWindowKeys() {
  // Heard before the page's own key handling, while the window and any card in it are still open.
  useEffect(() => {
    addEventListener('keydown', onKey, true);
    return () => removeEventListener('keydown', onKey, true);
  }, []);
}
