// Shared campaigns: the GM invites players with a code, everyone in the campaign can look at the characters
// the others have added (read only: only a character's own player can change it).
//
// Online it looks like this (rules in firestore.rules):
//   campaigns/<code>                      name, description, who runs it, and who has joined (members: uid → name)
//   campaigns/<code>/sheets/<uid>~<char>  one shared character: a copy of it, updated whenever its player saves
// The invite code is the shared campaign's name online, long and random, so only people given it can find it.
import { useEffect, useState } from 'react';
import { collection, deleteDoc, deleteField, doc, getDoc, getDocs, onSnapshot, setDoc, updateDoc } from 'firebase/firestore';
import { cloudSession, onSignInChange } from './cloud';
import { addJoinedCampaign, campaignLink, deleteCampaign, getCampaign, linkCharacter, refreshJoined, setShare, type Campaign } from './campaignStore';
import { getCharacter } from './roster';
import { fingerprint } from './engine/sync';
import { onLocalSave } from './storeBus';
import type { Choices } from './engine/character';
import type { SystemId } from './rules/sources';

/** The shared copy of a campaign that every member can read. */
export interface PartyInfo { code: string; name: string; description: string; system: SystemId; owner: string; ownerName: string; members: Record<string, string>; /** Optional rules that are on (missing in campaigns shared by older versions). */ rules?: string[] }
/** One character added to a campaign by its player. */
export interface PartySheet { id: string; player: string; playerName: string; charId: string; choices: Choices; updated: number }

// Letters and digits that can't be mixed up when read out loud or typed from a phone (no 0/O, 1/I/L).
const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const CODE_LENGTH = 10;
export function newCode(): string {
  const bytes = new Uint8Array(CODE_LENGTH);
  crypto.getRandomValues(bytes);
  return [...bytes].map((b) => CODE_CHARS[b % CODE_CHARS.length]).join('');
}
/** Tidy what someone typed or pasted: capitals, no spaces or dashes. */
export const cleanCode = (typed: string) => typed.toUpperCase().replace(/[^A-Z0-9]/g, '');
/** Shown in two halves so it's easier to read out: ABCDE-FGHJK. */
export const showCode = (code: string) => code.length === CODE_LENGTH ? `${code.slice(0, 5)}-${code.slice(5)}` : code;

const sheetId = (uid: string, charId: string) => `${uid}~${charId}`;

function session() {
  const s = cloudSession();
  if (!s) throw new Error('signed-out');
  return s;
}

/** Plain words for what went wrong. */
export function partyProblem(e: unknown): string {
  const code = String((e as { code?: string })?.code ?? (e as Error)?.message ?? e);
  if (code.includes('signed-out')) return 'Sign in to your account first (the cloud button at the top).';
  if (code.includes('permission-denied')) return 'You don\'t have access to that campaign any more.';
  if (code.includes('unavailable') || code.includes('network')) return 'Can\'t reach the internet right now.';
  if (code.includes('not-found')) return 'No campaign has that invite code. Check it and try again.';
  return `Something went wrong (${code}).`;
}

// ---- The GM ----

/** Make a campaign shareable: creates its shared copy and returns the invite code. */
export async function startSharing(c: Campaign, system: SystemId): Promise<string> {
  const { db, uid, name } = session();
  const code = newCode();
  await setDoc(doc(db, 'campaigns', code), { name: c.name, description: c.description, rules: c.rules ?? [], system, owner: uid, ownerName: name, members: {}, updated: Date.now() });
  setShare(c.id, { code, role: 'gm', characters: [] });
  return code;
}

/** The GM changed the name, description or optional rules: update the shared copy too. */
export async function pushCampaignInfo(c: Campaign) {
  if (c.share?.role !== 'gm' || !cloudSession()) return;
  const { db } = session();
  await updateDoc(doc(db, 'campaigns', c.share.code), { name: c.name, description: c.description, rules: c.rules ?? [], updated: Date.now() }).catch(() => { /* tried again on next edit */ });
}

/** Take a player out of the campaign, with the characters they added. */
export async function removePlayer(code: string, uid: string) {
  const { db } = session();
  const sheets = await getDocs(collection(db, 'campaigns', code, 'sheets'));
  await Promise.all(sheets.docs.filter((d) => d.data().player === uid).map((d) => deleteDoc(d.ref)));
  await updateDoc(doc(db, 'campaigns', code), { [`members.${uid}`]: deleteField() });
}

/** Stop sharing: the invite code stops working and everyone else loses the campaign. */
export async function stopSharing(c: Campaign) {
  if (c.share?.role !== 'gm') return;
  const { db } = session();
  const sheets = await getDocs(collection(db, 'campaigns', c.share.code, 'sheets'));
  await Promise.all(sheets.docs.map((d) => deleteDoc(d.ref)));
  await deleteDoc(doc(db, 'campaigns', c.share.code));
  setShare(c.id, undefined);
}

// ---- Players ----

/** Look up an invite code before joining. */
export async function findCampaign(code: string): Promise<PartyInfo> {
  const { db } = session();
  const snap = await getDoc(doc(db, 'campaigns', code));
  if (!snap.exists()) throw new Error('not-found');
  return { code, ...(snap.data() as Omit<PartyInfo, 'code'>) };
}

/** Join with an invite code. The campaign appears in this player's list (on every device they sign in on). */
export async function joinCampaign(info: PartyInfo) {
  const { db, uid, name } = session();
  if (info.owner !== uid) await updateDoc(doc(db, 'campaigns', info.code), { [`members.${uid}`]: name });
  addJoinedCampaign(info.code, info.name, info.description, info.ownerName, info.rules);
}

/** Leave a campaign someone else runs (their characters stay with them). */
export async function leaveCampaign(c: Campaign) {
  if (c.share?.role !== 'player') return;
  const code = c.share.code;
  const s = cloudSession();
  if (s) {
    for (const id of c.share.characters ?? []) await deleteDoc(doc(s.db, 'campaigns', code, 'sheets', sheetId(s.uid, id))).catch(() => {});
    await updateDoc(doc(s.db, 'campaigns', code), { [`members.${s.uid}`]: deleteField() }).catch(() => { /* already removed, or the campaign is gone */ });
  }
  deleteCampaign(c.id);
}

// ---- Characters (GM or player) ----

function sheetDoc(s: { uid: string; name: string }, charId: string, choices: Choices) {
  return { player: s.uid, playerName: s.name, charId, data: JSON.stringify(choices), updated: Date.now() };
}

/** Let the others in the campaign see one of this player's characters. It follows the campaign's optional rules from now on. */
export async function addCharacter(c: Campaign, charId: string, before: Choices) {
  if (!c.share) return;
  const s = session();
  const choices = { ...before, ...campaignLink(c.id) };
  await setDoc(doc(s.db, 'campaigns', c.share.code, 'sheets', sheetId(s.uid, charId)), sheetDoc(s, charId, choices));
  remember(s.uid, c.share.code, charId, choices);
  linkCharacter(charId, c.id);
  setShare(c.id, { ...c.share, characters: [...new Set([...(c.share.characters ?? []), charId])] });
}

/** Stop showing one of this player's characters in the campaign. */
export async function removeCharacter(c: Campaign, charId: string) {
  if (!c.share) return;
  const s = session();
  await deleteDoc(doc(s.db, 'campaigns', c.share.code, 'sheets', sheetId(s.uid, charId)));
  setShare(c.id, { ...c.share, characters: (c.share.characters ?? []).filter((x) => x !== charId) });
  if (getCharacter(charId)?.choices.campaignId === c.id) linkCharacter(charId, null);
}

// ---- Keeping shared characters up to date ----
// After any save, each character this player shows in a campaign is sent again if it changed since last sent.

const sentKey = (uid: string) => `party-sent:${uid}`;
function readSent(uid: string): Record<string, string> {
  try { return JSON.parse(localStorage.getItem(sentKey(uid)) ?? '{}'); } catch { return {}; }
}
function remember(uid: string, code: string, charId: string, choices: Choices) {
  const sent = readSent(uid);
  sent[`${code}~${charId}`] = fingerprint(JSON.stringify(choices));
  try { localStorage.setItem(sentKey(uid), JSON.stringify(sent)); } catch { /* blocked */ }
}
function readStore<T>(key: string): Record<string, T> {
  try { return JSON.parse(localStorage.getItem(key) ?? '{}'); } catch { return {}; }
}

let pushing = false;
async function pushChanged() {
  const s = cloudSession();
  if (!s || pushing) return;
  pushing = true;
  try {
    const sent = readSent(s.uid);
    for (const system of ['pf2e', 'sf2e']) {
      const campaigns = readStore<Campaign>(`${system}-campaigns`);
      const chars = readStore<{ choices: Choices }>(`${system}-characters`);
      for (const c of Object.values(campaigns)) {
        for (const charId of c.share?.characters ?? []) {
          const ch = chars[charId];
          if (!ch) continue; // deleted here (or not arrived from another device yet)
          if (sent[`${c.share!.code}~${charId}`] === fingerprint(JSON.stringify(ch.choices))) continue;
          try {
            await setDoc(doc(s.db, 'campaigns', c.share!.code, 'sheets', sheetId(s.uid, charId)), sheetDoc(s, charId, ch.choices));
            remember(s.uid, c.share!.code, charId, ch.choices);
          } catch { /* not in the campaign any more, or offline: tried again after the next save */ }
        }
      }
    }
  } finally { pushing = false; }
}

let started = false;
let timer: ReturnType<typeof setTimeout> | undefined;
/** Called once when the app opens. */
export function startParty() {
  if (started) return;
  started = true;
  onLocalSave(() => { clearTimeout(timer); timer = setTimeout(pushChanged, 1500); });
  onSignInChange(() => { clearTimeout(timer); timer = setTimeout(pushChanged, 3000); });
}

// ---- Watching a campaign ----

export interface PartyView { info?: PartyInfo; sheets: PartySheet[]; problem?: string; gone?: boolean; loading: boolean }

function toSheet(id: string, d: Record<string, unknown>): PartySheet | undefined {
  try { return { id, player: String(d.player), playerName: String(d.playerName ?? ''), charId: String(d.charId), choices: JSON.parse(String(d.data)), updated: Number(d.updated) || 0 }; } catch { return undefined; }
}

/** The shared campaign and its characters, kept up to date while the page is open. */
export function useParty(c: Campaign | undefined, signedIn: boolean): PartyView {
  const code = c?.share?.code;
  const [view, setView] = useState<PartyView>({ sheets: [], loading: true });
  useEffect(() => {
    setView({ sheets: [], loading: true });
    const s = code && signedIn ? cloudSession() : undefined;
    if (!code || !s) { setView({ sheets: [], loading: false }); return; }
    const stopInfo = onSnapshot(doc(s.db, 'campaigns', code), (snap) => {
      if (!snap.exists()) { setView((v) => ({ ...v, gone: true, loading: false })); return; }
      const info = { code, ...(snap.data() as Omit<PartyInfo, 'code'>) };
      const inIt = info.owner === s.uid || s.uid in (info.members ?? {});
      setView((v) => ({ ...v, info, gone: !inIt, loading: false }));
      if (c?.share?.role === 'player' && inIt) refreshJoined(c.id, info.name, info.description, info.ownerName, info.rules);
    }, (e) => setView((v) => ({ ...v, problem: partyProblem(e), loading: false })));
    const stopSheets = onSnapshot(collection(s.db, 'campaigns', code, 'sheets'), (snap) => {
      const sheets = snap.docs.map((d) => toSheet(d.id, d.data())).filter((x): x is PartySheet => Boolean(x));
      sheets.sort((a, b) => a.playerName.localeCompare(b.playerName) || (a.choices.name ?? '').localeCompare(b.choices.name ?? ''));
      setView((v) => ({ ...v, sheets }));
    }, () => setView((v) => ({ ...v, sheets: [] })));
    return () => { stopInfo(); stopSheets(); };
  }, [code, signedIn]);
  return view;
}

/** While a character is open: hear when the GM changes the optional rules of the campaign it plays in. */
export function useCampaignRules(campaignId: string | null | undefined, signedIn: boolean, onRules: () => void) {
  useEffect(() => {
    const c = campaignId ? getCampaign(campaignId) : undefined;
    const s = signedIn ? cloudSession() : undefined;
    if (!s || c?.share?.role !== 'player') return;
    return onSnapshot(doc(s.db, 'campaigns', c.share.code), (snap) => {
      const info = snap.data() as Omit<PartyInfo, 'code'> | undefined;
      if (!info || !(info.owner === s.uid || s.uid in (info.members ?? {}))) return;
      refreshJoined(c.id, info.name, info.description, info.ownerName, info.rules);
      onRules();
    }, () => { /* offline, or not in it any more: keep the rules as they were */ });
  }, [campaignId, signedIn]);
}

/** One shared character, kept up to date while it's open. */
export function usePartySheet(code: string | undefined, id: string, signedIn: boolean): { sheet?: PartySheet; problem?: string; loading: boolean } {
  const [v, setV] = useState<{ sheet?: PartySheet; problem?: string; loading: boolean }>({ loading: true });
  useEffect(() => {
    const s = code && signedIn ? cloudSession() : undefined;
    if (!code || !s) { setV({ loading: false, problem: signedIn ? 'This campaign isn\'t shared.' : 'Sign in to your account to see the party\'s characters.' }); return; }
    return onSnapshot(doc(s.db, 'campaigns', code, 'sheets', id), (snap) => {
      setV(snap.exists() ? { sheet: toSheet(snap.id, snap.data()), loading: false } : { loading: false, problem: 'This character isn\'t in the campaign any more.' });
    }, (e) => setV({ loading: false, problem: partyProblem(e) }));
  }, [code, id, signedIn]);
  return v;
}
