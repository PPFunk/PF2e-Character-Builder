// Campaigns for one game system, kept in the browser's storage (like saved characters).
// Storage can be blocked (a preview window, private mode); then everything still works but nothing is kept.
import { activeSystem } from './rules/sources';

export interface Campaign { id: string; name: string; description: string; created: number; updated: number }

/** Each game keeps its own list: pf2e-campaigns, sf2e-campaigns. The game on screen picks which. */
const key = () => `${activeSystem()}-campaigns`;

const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

function read(): Record<string, Campaign> {
  try {
    const raw = localStorage.getItem(key());
    return raw ? JSON.parse(raw) : {};
  } catch { return {}; }
}

function write(all: Record<string, Campaign>) {
  try { localStorage.setItem(key(), JSON.stringify(all)); } catch { /* storage blocked: keep working without saving */ }
}

// A copy in memory, so the app still works for this visit when storage is blocked.
const memory: Record<string, Record<string, Campaign>> = {};
const all = () => (memory[key()] ??= read());

/** Newest first. */
export const listCampaigns = () => Object.values(all()).sort((a, b) => b.updated - a.updated);
export const getCampaign = (id: string): Campaign | undefined => all()[id];

export function createCampaign(name: string, description: string): string {
  const id = newId();
  const now = Date.now();
  all()[id] = { id, name: name.trim(), description: description.trim(), created: now, updated: now };
  write(all());
  return id;
}

export function updateCampaign(id: string, name: string, description: string) {
  const c = all()[id];
  if (!c) return;
  all()[id] = { ...c, name: name.trim(), description: description.trim(), updated: Date.now() };
  write(all());
}

export function deleteCampaign(id: string) {
  delete all()[id];
  write(all());
}
