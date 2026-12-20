// Campaigns for one game system, kept in the browser's storage (like saved characters).
// Storage can be blocked (a preview window, private mode); then everything still works but nothing is kept.
import { activeSystem } from './rules/sources';
import type { EncounterCreature, Threat } from './engine/encounters';
import type { CreatureState } from './engine/conditions';

export interface Campaign { id: string; name: string; description: string; created: number; updated: number; encounters?: Record<string, Encounter> }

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

/** A planned fight inside a campaign. */
export interface Encounter {
  id: string; name: string; partySize: number; partyLevel: number; notes: string; updated: number;
  /** Difficulty the GM is aiming for (older saves: moderate). */
  threat?: Threat;
  creatures?: EncounterCreature[];
  /** HP and conditions while running the fight, by creature ("<row id>:<number>"). */
  tracker?: Record<string, CreatureState>;
}

/** Newest first. */
export const listEncounters = (campaignId: string): Encounter[] =>
  Object.values(getCampaign(campaignId)?.encounters ?? {}).sort((a, b) => b.updated - a.updated);
export const getEncounter = (campaignId: string, id: string): Encounter | undefined => getCampaign(campaignId)?.encounters?.[id];

/** New encounter; party size and level start from the last one made in this campaign. */
export function createEncounter(campaignId: string): string {
  const c = all()[campaignId];
  if (!c) return '';
  const last = listEncounters(campaignId)[0];
  const id = newId();
  const n = Object.keys(c.encounters ?? {}).length + 1;
  c.encounters = { ...c.encounters, [id]: { id, name: `Encounter ${n}`, partySize: last?.partySize ?? 4, partyLevel: last?.partyLevel ?? 1, notes: '', threat: last?.threat ?? 'moderate', creatures: [], updated: Date.now() } };
  write(all());
  return id;
}

export function saveEncounter(campaignId: string, e: Encounter) {
  const c = all()[campaignId];
  if (!c) return;
  c.encounters = { ...c.encounters, [e.id]: { ...e, updated: Date.now() } };
  write(all());
}

export function deleteEncounter(campaignId: string, id: string) {
  const c = all()[campaignId];
  if (!c?.encounters) return;
  const { [id]: _gone, ...rest } = c.encounters;
  c.encounters = rest;
  write(all());
}
