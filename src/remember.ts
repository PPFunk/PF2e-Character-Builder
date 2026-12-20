// Remembers which sections the player opened or closed, so a closed dropdown stays
// closed after switching tabs (or closing the app). Kept on this device only.
import { useState } from 'react';

const PREFIX = 'pf2e-ui:';
const memory = new Map<string, unknown>(); // used when the browser blocks saving

function load<T>(key: string, fallback: T): T {
  if (memory.has(key)) return memory.get(key) as T;
  try {
    const raw = localStorage.getItem(PREFIX + key);
    if (raw != null) return JSON.parse(raw) as T;
  } catch { /* storage blocked or bad data: use the default */ }
  return fallback;
}

function store(key: string, value: unknown) {
  memory.set(key, value);
  try { localStorage.setItem(PREFIX + key, JSON.stringify(value)); } catch { /* storage blocked: remember until the app closes */ }
}

/** Like useState, but the value survives the component closing (switching tabs). */
export function useRemembered<T>(key: string, fallback: T): [T, (next: T) => void] {
  const [value, setValue] = useState<T>(() => load(key, fallback));
  return [value, (next: T) => { store(key, next); setValue(next); }];
}
