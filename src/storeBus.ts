// Lets the account sync (cloud.ts) hear about saves, and tell the saved lists to read storage again
// after it brings in changes from another device. Kept tiny so the lists don't depend on the sync code.

const saveListeners = new Set<() => void>();
const caches: (() => void)[] = [];

/** Run `f` after anything is saved. Returns a function that stops it. */
export function onLocalSave(f: () => void) { saveListeners.add(f); return () => { saveListeners.delete(f); }; }
/** A saved list calls this after writing to storage. */
export const localSaved = () => saveListeners.forEach((f) => f());

/** A saved list registers how to forget its in-memory copy. */
export const registerCache = (forget: () => void) => { caches.push(forget); };
/** Storage was changed from outside (another device's changes arrived): read it again next time. */
export const forgetCaches = () => caches.forEach((f) => f());

/** Fired on window when items arrived from another device; detail lists them. */
export const CLOUD_DATA_EVENT = 'cloud-data';
export type CloudDataDetail = { store: string; id: string }[];
