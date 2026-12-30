// Player accounts (a name and a password, no email) and keeping saved characters and campaigns the same
// on every device the player signs in on. Uses a free Firebase project (see cloudConfig.ts).
// The deciding of what to send and what to take in lives in engine/sync.ts; this file talks to the internet.
import { useEffect, useState } from 'react';
import { initializeApp, type FirebaseApp } from 'firebase/app';
import {
  browserLocalPersistence, connectAuthEmulator, createUserWithEmailAndPassword, EmailAuthProvider, indexedDBLocalPersistence,
  inMemoryPersistence, initializeAuth, onAuthStateChanged, reauthenticateWithCredential, signInWithEmailAndPassword,
  signOut as fbSignOut, updatePassword, updateProfile, type Auth, type User,
} from 'firebase/auth';
import { collection, connectFirestoreEmulator, doc, getFirestore, onSnapshot, setDoc, type Firestore, type Unsubscribe } from 'firebase/firestore';
import { CLOUD_CONFIG } from './cloudConfig';
import { applyRemote, emptySyncState, nameToLogin, pending, markSent, scanLocal, SYNCED_STORES, validName, waitingCount, NAME_RULE } from './engine/sync';
import type { CloudItem, Stores, SyncState } from './engine/sync';
import { CLOUD_DATA_EVENT, forgetCaches, onLocalSave, type CloudDataDetail } from './storeBus';

/** For testing on this computer with the Firebase emulators (npm run dev:cloud). */
const EMULATOR = import.meta.env.VITE_FIREBASE_EMULATOR === '1';
const config = EMULATOR ? { apiKey: 'demo-key', projectId: 'demo-pf2e-builder', authDomain: 'demo-pf2e-builder.firebaseapp.com' } : CLOUD_CONFIG;

/** Accounts can be used in this copy of the app. */
export const cloudEnabled = Boolean(config);

export type SyncStatus = 'signed-out' | 'starting' | 'synced' | 'syncing' | 'offline' | 'error';
export interface CloudView { status: SyncStatus; name?: string; lastSynced?: number; waiting: number; problem?: string }

let app: FirebaseApp | undefined, auth: Auth | undefined, db: Firestore | undefined;
function connect() {
  if (app || !config) return;
  app = initializeApp(config);
  // Stay signed in between visits; fall back to this visit only where the browser allows no storage.
  auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence, inMemoryPersistence] });
  db = getFirestore(app);
  if (EMULATOR) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectFirestoreEmulator(db, '127.0.0.1', 8080);
  }
}

// ---- What the screen shows ----
let view: CloudView = { status: 'signed-out', waiting: 0 };
const watchers = new Set<(v: CloudView) => void>();
function show(next: Partial<CloudView>) { view = { ...view, ...next }; watchers.forEach((f) => f(view)); }

/** The account state, kept up to date. */
export function useCloud(): CloudView {
  const [v, setV] = useState(view);
  useEffect(() => { watchers.add(setV); return () => { watchers.delete(setV); }; }, []);
  return v;
}

// ---- This device's saved lists and sync notes ----
const stateKey = (uid: string) => `cloud-sync:${uid}`;
function readStores(): Partial<Stores> | null {
  try {
    const out: Partial<Stores> = {};
    for (const s of SYNCED_STORES) {
      const raw = localStorage.getItem(s);
      if (raw != null) out[s] = JSON.parse(raw);
    }
    return out;
  } catch { return null; } // storage blocked: nothing to keep in step
}
function writeStores(stores: Partial<Stores>, which: Set<string>) {
  for (const s of which) { try { localStorage.setItem(s, JSON.stringify(stores[s] ?? {})); } catch { /* full or blocked */ } }
  forgetCaches();
}
function readState(uid: string): SyncState {
  try { const raw = localStorage.getItem(stateKey(uid)); if (raw) return JSON.parse(raw); } catch { /* start fresh */ }
  return emptySyncState();
}
function writeState(uid: string, s: SyncState) { try { localStorage.setItem(stateKey(uid), JSON.stringify(s)); } catch { /* blocked */ } }

// ---- Keeping in step while signed in ----
let user: User | null = null;
let state: SyncState = emptySyncState();
let stopListening: Unsubscribe | undefined;
let ready = false; // the cloud's copies have been read once: only then send (so old copies here can't win)
let sending = false, again = false;
let timer: ReturnType<typeof setTimeout> | undefined;
let started = false;

/** Starts signing in again (if signed in before) and keeping things in step. Called once when the app opens. */
export function startCloud() {
  if (started || !cloudEnabled) return;
  started = true;
  connect();
  show({ status: 'starting' });
  onAuthStateChanged(auth!, (u) => {
    stopListening?.();
    stopListening = undefined;
    user = u; ready = false;
    if (!u) { show({ status: 'signed-out', name: undefined, waiting: 0, problem: undefined }); return; }
    state = readState(u.uid);
    show({ status: 'starting', name: u.displayName || u.email?.split('@')[0], problem: undefined });
    listen(u);
  });
  onLocalSave(() => { if (user) { clearTimeout(timer); timer = setTimeout(sendChanges, 1200); } });
  addEventListener('online', () => sendChanges());
  addEventListener('offline', () => { if (user) show({ status: 'offline' }); });
}

function listen(u: User) {
  stopListening = onSnapshot(collection(db!, 'users', u.uid, 'items'), { includeMetadataChanges: true }, (snap) => {
    if (user !== u) return;
    const changes = snap.docChanges().filter((c) => c.type !== 'removed' && !c.doc.metadata.hasPendingWrites).map((c) => c.doc.data() as CloudItem);
    if (changes.length) {
      const stores = readStores();
      if (!stores) return;
      // Something changed here a moment ago and not sent yet is newer than what arrives: note it first.
      if (ready) scanLocal(state, stores, Date.now());
      const arrived = applyRemote(state, stores, changes);
      if (arrived.length) {
        writeStores(stores, new Set(arrived.map((a) => a.store)));
        dispatchEvent(new CustomEvent<CloudDataDetail>(CLOUD_DATA_EVENT, { detail: arrived }));
      }
      writeState(u.uid, state);
    }
    // A first answer from this device's memory (offline) isn't the cloud's real list: wait for the real one.
    if (!ready && snap.metadata.fromCache) { show({ status: 'offline' }); return; }
    const first = !ready;
    ready = true;
    if (first || waitingCount(state)) sendChanges();
    else if (!sending) show(snap.metadata.fromCache ? { status: 'offline' } : { status: 'synced', lastSynced: Date.now(), waiting: 0 });
  }, (err) => {
    show({ status: 'error', problem: `Couldn't read your saved things (${err.code}).` });
  });
}

async function sendChanges() {
  const u = user;
  if (!u || !ready) return;
  if (sending) { again = true; return; }
  const stores = readStores();
  if (!stores) { show({ status: 'error', problem: 'This browser is blocking storage, so nothing can be kept in step here.' }); return; }
  scanLocal(state, stores, Date.now());
  writeState(u.uid, state);
  const out = pending(state, stores);
  if (!out.length) { show({ status: navigator.onLine ? 'synced' : 'offline', lastSynced: Date.now(), waiting: 0, problem: undefined }); return; }
  sending = true;
  show({ status: navigator.onLine ? 'syncing' : 'offline', waiting: out.length });
  const failed: string[] = [];
  await Promise.all(out.map(async (item) => {
    try {
      await setDoc(doc(db!, 'users', u.uid, 'items', `${item.store}~${item.id}`), item);
      markSent(state, [item]);
    } catch (e) {
      failed.push(tooBig(e) ? `${describe(item)} is too big to upload (try a smaller portrait).` : `${describe(item)} didn't upload (${(e as { code?: string }).code ?? 'unknown problem'}).`);
    }
  }));
  sending = false;
  if (user !== u) return;
  writeState(u.uid, state);
  show(failed.length ? { status: 'error', problem: failed.join(' '), waiting: waitingCount(state) }
    : { status: 'synced', lastSynced: Date.now(), waiting: waitingCount(state), problem: undefined });
  if (again) { again = false; sendChanges(); }
}

const tooBig = (e: unknown) => /exceeds|too large|maximum/i.test(String((e as Error)?.message));
function describe(item: CloudItem) {
  try {
    const x = JSON.parse(item.data ?? '{}');
    const name = x?.choices?.name || x?.name;
    return name ? `"${name}"` : item.store.endsWith('campaigns') ? 'A campaign' : 'A character';
  } catch { return 'Something'; }
}

/** Send now instead of waiting (the "Sync now" button). */
export const syncNow = () => sendChanges();

// ---- Signing in and out ----

/** Plain-words messages for what can go wrong. */
function explain(e: unknown): string {
  const code = (e as { code?: string })?.code ?? '';
  if (code.includes('email-already-in-use')) return 'That name is already taken. Pick another, or sign in if it is yours.';
  if (code.includes('invalid-credential') || code.includes('wrong-password') || code.includes('user-not-found') || code.includes('invalid-login')) return 'That name and password don\'t match.';
  if (code.includes('weak-password')) return 'The password needs at least 6 characters.';
  if (code.includes('too-many-requests')) return 'Too many tries. Wait a few minutes and try again.';
  if (code.includes('network-request-failed')) return 'Can\'t reach the internet right now.';
  if (code.includes('operation-not-allowed')) return 'Accounts aren\'t switched on yet (name and password sign-in is off in Firebase).';
  return `Something went wrong (${code || String(e)}).`;
}

export async function createAccount(name: string, password: string): Promise<string | null> {
  if (!validName(name)) return NAME_RULE;
  if (password.length < 6) return 'The password needs at least 6 characters.';
  connect();
  try {
    const cred = await createUserWithEmailAndPassword(auth!, nameToLogin(name), password);
    await updateProfile(cred.user, { displayName: name.trim() });
    show({ name: name.trim() });
    return null;
  } catch (e) { return explain(e); }
}

export async function signIn(name: string, password: string): Promise<string | null> {
  if (!validName(name)) return 'That name and password don\'t match.';
  connect();
  try { await signInWithEmailAndPassword(auth!, nameToLogin(name), password); return null; } catch (e) { return explain(e); }
}

/** Signs out. With `forget`, the characters and campaigns are also removed from this device (they stay in the account). */
export async function signOut(forget: boolean) {
  if (!auth) return;
  await sendChanges();
  await fbSignOut(auth);
  if (forget) {
    for (const s of SYNCED_STORES) { try { localStorage.removeItem(s); } catch { /* blocked */ } }
    forgetCaches();
    dispatchEvent(new CustomEvent<CloudDataDetail>(CLOUD_DATA_EVENT, { detail: [] }));
  }
}

export async function changePassword(current: string, next: string): Promise<string | null> {
  if (!auth?.currentUser?.email) return 'You are not signed in.';
  if (next.length < 6) return 'The new password needs at least 6 characters.';
  try {
    await reauthenticateWithCredential(auth.currentUser, EmailAuthProvider.credential(auth.currentUser.email, current));
    await updatePassword(auth.currentUser, next);
    return null;
  } catch (e) {
    const msg = explain(e);
    return msg.startsWith('That name and password') ? 'The current password is wrong.' : msg;
  }
}

/** The database and the signed-in player, for campaign sharing (partyCloud.ts). Undefined when signed out. */
export function cloudSession(): { db: Firestore; uid: string; name: string } | undefined {
  connect();
  const u = auth?.currentUser;
  if (!u || !db) return undefined;
  return { db, uid: u.uid, name: u.displayName || u.email?.split('@')[0] || 'A player' };
}

/** Run `f` whenever someone signs in or out (and once now). Returns a function that stops it. */
export function onSignInChange(f: () => void) {
  if (!cloudEnabled) return () => {};
  connect();
  return onAuthStateChanged(auth!, () => f());
}
