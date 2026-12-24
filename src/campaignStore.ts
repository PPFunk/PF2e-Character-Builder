// Campaigns for one game system, kept in the browser's storage (like saved characters).
// Storage can be blocked (a preview window, private mode); then everything still works but nothing is kept.
import { activeSystem } from './rules/sources';
import { localSaved, registerCache } from './storeBus';
import type { EncounterCreature, Threat } from './engine/encounters';
import type { CreatureState } from './engine/conditions';
import { getCharacter, listCharacters, saveCharacter } from './roster';

export interface Campaign {
  id: string; name: string; description: string; created: number; updated: number; encounters?: Record<string, Encounter>; npcs?: Record<string, Npc>;
  /** Optional rules the GM switched on (rules/optional.ts). */
  rules?: string[];
  /** Shared with other players (see partyCloud.ts). Absent for a campaign only this player sees. */
  share?: CampaignShare;
}

/** How this player is in a shared campaign: `code` is the invite code (and the shared copy's name online). */
export interface CampaignShare {
  code: string;
  /** gm: this player made the campaign and invites the others. player: joined with an invite. */
  role: 'gm' | 'player';
  /** Who runs it (for players' copies). */
  gmName?: string;
  /** This player's characters that the others can see. */
  characters?: string[];
}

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
  localSaved();
}

// A copy in memory, so the app still works for this visit when storage is blocked.
const memory: Record<string, Record<string, Campaign>> = {};
registerCache(() => { for (const k of Object.keys(memory)) delete memory[k]; });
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

/** Turn sharing on or off, or change which characters are shown, for one campaign. */
export function setShare(id: string, share: CampaignShare | undefined) {
  const c = all()[id];
  if (!c) return;
  all()[id] = { ...c, share, updated: Date.now() };
  write(all());
}

/** A campaign someone else runs, joined with an invite. Kept under its invite code. */
export function addJoinedCampaign(code: string, name: string, description: string, gmName: string, rules: string[] = []) {
  const now = Date.now();
  const old = all()[code];
  all()[code] = { ...old, id: code, name, description, rules, created: old?.created ?? now, updated: now, share: { code, role: 'player', gmName, characters: old?.share?.characters ?? [] } };
  write(all());
}

const sameRules = (a: string[] = [], b: string[] = []) => a.length === b.length && a.every((x) => b.includes(x));

/** Keep a joined campaign's name, description and optional rules the same as the one its GM keeps (no write when nothing changed). */
export function refreshJoined(id: string, name: string, description: string, gmName: string, rules: string[] = []) {
  const c = all()[id];
  if (!c?.share || c.share.role !== 'player') return;
  if (c.name === name && c.description === description && c.share.gmName === gmName && sameRules(c.rules, rules)) return;
  all()[id] = { ...c, name, description, rules, share: { ...c.share, gmName }, updated: Date.now() };
  write(all());
  sendRulesToCharacters(id);
}

// ---- Optional rules ----
// A character follows the rules of the campaign it plays in (Choices.campaignId). It keeps its own copy of the list, so its
// sheet comes out right on every device and for everyone who looks at it.

/** The GM switches optional rules on or off: every one of this player's characters in the campaign follows along. */
export function setCampaignRules(id: string, rules: string[]) {
  const c = all()[id];
  if (!c) return;
  all()[id] = { ...c, rules, updated: Date.now() };
  write(all());
  sendRulesToCharacters(id);
}

/** This player's characters in a campaign: ones linked to it, and ones shared in it that were never linked anywhere. */
export function campaignCharacters(id: string) {
  const shared = all()[id]?.share?.characters ?? [];
  return listCharacters().filter((x) => x.choices.campaignId === id || (x.choices.campaignId === undefined && shared.includes(x.id)));
}

/** The campaign whose GM decides this character's optional rules, or null when its player does. */
export const campaignOf = (charId: string, c: { campaignId?: string | null }): string | null =>
  c.campaignId !== undefined ? c.campaignId : listCampaigns().find((k) => k.share?.characters?.includes(charId))?.id ?? null;

function sendRulesToCharacters(id: string) {
  const rules = all()[id]?.rules ?? [];
  for (const x of campaignCharacters(id)) {
    if (x.choices.campaignId === id && sameRules(x.choices.rules, rules)) continue;
    saveCharacter(x.id, { ...x.choices, campaignId: id, rules });
  }
}

/** What to save on a character that plays in this campaign (or in none). */
export const campaignLink = (id: string | null) => ({ campaignId: id, rules: (id && all()[id]?.rules) || [] });

/** Put a character in a campaign, or take it out (null), so it follows that campaign's optional rules. */
export function linkCharacter(charId: string, id: string | null) {
  const x = getCharacter(charId);
  if (x) saveCharacter(charId, { ...x.choices, ...campaignLink(id) });
}

export function deleteCampaign(id: string) {
  for (const x of listCharacters()) if (x.choices.campaignId === id) linkCharacter(x.id, null);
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

/** A person in the campaign. `ref` is the Archives of Nethys address of the stat block it uses (NPC Core, Monster Core, Alien Core). */
export interface Npc {
  id: string; name: string; role: string; notes: string; updated: number;
  ref?: string;
  /** NPCs without a book stat block: their own level and maximum HP. */
  level?: number; hp?: number;
  /** HP and conditions right now. */
  state?: CreatureState;
  /** Small portrait (JPEG data address), like a character's. */
  portrait?: string;
}

/** Newest first. */
export const listNpcs = (campaignId: string): Npc[] => Object.values(getCampaign(campaignId)?.npcs ?? {}).sort((a, b) => b.updated - a.updated);
export const getNpc = (campaignId: string, id: string): Npc | undefined => getCampaign(campaignId)?.npcs?.[id];

export function createNpc(campaignId: string, start: Partial<Npc> = {}): string {
  const c = all()[campaignId];
  if (!c) return '';
  const id = newId();
  c.npcs = { ...c.npcs, [id]: { id, name: '', role: '', notes: '', ...start, updated: Date.now() } };
  write(all());
  return id;
}

export function saveNpc(campaignId: string, n: Npc) {
  const c = all()[campaignId];
  if (!c) return;
  c.npcs = { ...c.npcs, [n.id]: { ...n, updated: Date.now() } };
  write(all());
}

export function deleteNpc(campaignId: string, id: string) {
  const c = all()[campaignId];
  if (!c?.npcs) return;
  const { [id]: _gone, ...rest } = c.npcs;
  c.npcs = rest;
  write(all());
}
