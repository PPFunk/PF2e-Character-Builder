// Keeping saved characters and campaigns the same on every device a player signs in on.
//
// Each saved thing (one character, one campaign with its encounters and NPCs) is one item. The cloud keeps
// one copy of each item with a stamp (the time it was last changed). This file works out, without touching
// the internet, which items changed on this device and which newer copies from the cloud to take in.
// Newest change wins. Deleting something leaves a small "deleted" marker so other devices delete it too.

/** The saved lists that follow a player between devices (see roster.ts and campaignStore.ts). */
export const SYNCED_STORES = ['pf2e-characters', 'pf2e-campaigns', 'sf2e-characters', 'sf2e-campaigns'];

/** What this device last knew about one item. `hash` is '' once the item is deleted. */
export interface ItemMark { hash: string; stamp: number; dirty?: boolean }
export interface SyncState { marks: Record<string, ItemMark> }
/** One item as the cloud keeps it. `data` is the item written out as text (absent once deleted). */
export interface CloudItem { store: string; id: string; stamp: number; deleted?: boolean; data?: string }
/** Every synced list on this device: store key → item id → item. */
export type Stores = Record<string, Record<string, unknown>>;

export const emptySyncState = (): SyncState => ({ marks: {} });
export const itemKey = (store: string, id: string) => `${store}~${id}`;
const splitKey = (key: string) => { const i = key.indexOf('~'); return { store: key.slice(0, i), id: key.slice(i + 1) }; };

/** A short fingerprint of some text, to notice changes without keeping a second copy of everything. */
export function fingerprint(text: string): string {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(36) + (h1 >>> 0).toString(36) + ':' + text.length.toString(36);
}

/** A stamp later than `before`, normally the current time (device clocks can disagree a little). */
const nextStamp = (now: number, before = 0) => Math.max(now, before + 1);

/**
 * Notices what changed on this device since the last look: new or edited items and deleted ones get a new
 * stamp and wait to be sent. A list missing from storage altogether (the browser cleared it) is not
 * treated as "everything deleted": its marks are dropped so the cloud copies come back instead.
 * Returns true when something now waits to be sent.
 */
export function scanLocal(state: SyncState, stores: Partial<Stores>, now: number): boolean {
  let any = false;
  const seen = new Set<string>();
  for (const store of SYNCED_STORES) {
    const items = stores[store];
    if (!items) continue;
    for (const [id, item] of Object.entries(items)) {
      const key = itemKey(store, id);
      seen.add(key);
      const hash = fingerprint(JSON.stringify(item));
      const mark = state.marks[key];
      if (mark?.hash === hash) continue;
      // First time seen: its own "last changed" time, so an old copy here doesn't beat a newer one in the cloud.
      const own = (item as { updated?: unknown })?.updated;
      const stamp = mark ? nextStamp(now, mark.stamp) : typeof own === 'number' && own > 0 ? Math.min(own, now) : now;
      state.marks[key] = { hash, stamp, dirty: true };
      any = true;
    }
  }
  for (const [key, mark] of Object.entries(state.marks)) {
    if (seen.has(key) || mark.hash === '') continue;
    const { store } = splitKey(key);
    if (!stores[store]) { delete state.marks[key]; continue; } // list wiped by the browser: take the cloud copy again
    state.marks[key] = { hash: '', stamp: nextStamp(now, mark.stamp), dirty: true };
    any = true;
  }
  return any;
}

/**
 * Takes in copies from the cloud that are newer than this device's. Changes `stores` in place and returns
 * the items that changed here. Items where this device is newer are flagged to be sent again.
 */
export function applyRemote(state: SyncState, stores: Partial<Stores>, remote: CloudItem[]): { store: string; id: string }[] {
  const changed: { store: string; id: string }[] = [];
  for (const r of remote) {
    if (!SYNCED_STORES.includes(r.store) || typeof r.stamp !== 'number') continue;
    const key = itemKey(r.store, r.id);
    const local = stores[r.store]?.[r.id];
    // An item here this device has no record of (its notes were lost): judge it by its own "last changed" time.
    if (!state.marks[key] && local !== undefined) {
      const hash = fingerprint(JSON.stringify(local));
      const own = (local as { updated?: unknown })?.updated;
      state.marks[key] = { hash, stamp: typeof own === 'number' ? own : 0, dirty: true };
      if (!r.deleted && r.data !== undefined && fingerprint(r.data) === hash) state.marks[key] = { hash, stamp: r.stamp };
    }
    const mark = state.marks[key];
    if (mark && mark.stamp > r.stamp) { mark.dirty = true; continue; } // ours is newer: send it again
    if (mark && mark.stamp === r.stamp) continue; // same version
    let item: unknown;
    if (!r.deleted) {
      try { item = JSON.parse(r.data ?? ''); } catch { continue; } // damaged copy: ignore it
    }
    const items = (stores[r.store] ??= {});
    const hash = r.deleted ? '' : fingerprint(r.data!);
    const before = r.id in items ? fingerprint(JSON.stringify(items[r.id])) : '';
    if (r.deleted) delete items[r.id];
    else items[r.id] = item;
    state.marks[key] = { hash, stamp: r.stamp };
    if (before !== hash) changed.push({ store: r.store, id: r.id });
  }
  return changed;
}

/** Items waiting to be sent, ready to write to the cloud. */
export function pending(state: SyncState, stores: Partial<Stores>): CloudItem[] {
  const out: CloudItem[] = [];
  for (const [key, mark] of Object.entries(state.marks)) {
    if (!mark.dirty) continue;
    const { store, id } = splitKey(key);
    const item = stores[store]?.[id];
    if (mark.hash === '' || item === undefined) out.push({ store, id, stamp: mark.stamp, deleted: true });
    else out.push({ store, id, stamp: mark.stamp, data: JSON.stringify(item) });
  }
  return out;
}

/** The cloud has these now. Anything edited again meanwhile has a newer stamp and stays waiting. */
export function markSent(state: SyncState, sent: CloudItem[]) {
  for (const s of sent) {
    const mark = state.marks[itemKey(s.store, s.id)];
    if (mark && mark.stamp === s.stamp) delete mark.dirty;
  }
}

/** How many items still wait to be sent. */
export const waitingCount = (state: SyncState) => Object.values(state.marks).filter((m) => m.dirty).length;

// ---- Player names. There is no email: the name stands in for one behind the scenes. ----

export const NAME_RULE = 'Use 3 to 24 letters, numbers, dots, dashes or underscores.';
export const validName = (name: string) => /^[A-Za-z0-9._-]{3,24}$/.test(name.trim());
/** The sign-in service wants an email address; each name becomes one that never receives mail. */
export const nameToLogin = (name: string) => `${name.trim().toLowerCase()}@players.ppfunk.github.io`;
