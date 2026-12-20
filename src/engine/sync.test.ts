import { describe, expect, it } from 'vitest';
import { applyRemote, emptySyncState, markSent, nameToLogin, pending, scanLocal, validName, waitingCount } from './sync';
import type { CloudItem, Stores } from './sync';

const C = 'pf2e-characters';
const hero = (name: string, updated = 1000) => ({ id: 'a', choices: { name }, updated });

/** Two devices and the cloud, passing items between them the way the app does. */
function world() {
  const cloud = new Map<string, CloudItem>();
  const device = () => ({ state: emptySyncState(), stores: { [C]: {} } as Stores });
  const send = (d: ReturnType<typeof device>, now: number) => {
    scanLocal(d.state, d.stores, now);
    const out = pending(d.state, d.stores);
    for (const item of out) cloud.set(`${item.store}~${item.id}`, item);
    markSent(d.state, out);
  };
  const receive = (d: ReturnType<typeof device>) => applyRemote(d.state, d.stores, [...cloud.values()]);
  return { cloud, device, send, receive };
}

describe('sync between devices', () => {
  it('sends a new character and another device receives it', () => {
    const w = world();
    const phone = w.device(), pc = w.device();
    phone.stores[C].a = hero('Ezren');
    w.send(phone, 2000);
    expect(w.receive(pc)).toEqual([{ store: C, id: 'a' }]);
    expect(pc.stores[C].a).toEqual(hero('Ezren'));
    // Nothing new to send from the PC afterwards.
    expect(scanLocal(pc.state, pc.stores, 3000)).toBe(false);
  });

  it('newest edit wins, and an older copy never overwrites it', () => {
    const w = world();
    const phone = w.device(), pc = w.device();
    phone.stores[C].a = hero('Ezren');
    w.send(phone, 2000);
    w.receive(pc);
    pc.stores[C].a = hero('Ezren the Wise', 3000);
    w.send(pc, 3000);
    w.receive(phone);
    expect(phone.stores[C].a).toEqual(hero('Ezren the Wise', 3000));
    // The phone receiving again changes nothing.
    expect(w.receive(phone)).toEqual([]);
  });

  it('deleting on one device deletes on the others', () => {
    const w = world();
    const phone = w.device(), pc = w.device();
    phone.stores[C].a = hero('Ezren');
    w.send(phone, 2000);
    w.receive(pc);
    delete pc.stores[C].a;
    w.send(pc, 3000);
    expect(w.cloud.get(`${C}~a`)?.deleted).toBe(true);
    expect(w.receive(phone)).toEqual([{ store: C, id: 'a' }]);
    expect(phone.stores[C].a).toBeUndefined();
  });

  it('a list the browser wiped is filled again from the cloud, not deleted everywhere', () => {
    const w = world();
    const phone = w.device();
    phone.stores[C].a = hero('Ezren');
    w.send(phone, 2000);
    delete (phone.stores as Partial<Stores>)[C];
    expect(scanLocal(phone.state, phone.stores, 3000)).toBe(false);
    expect(w.cloud.get(`${C}~a`)?.deleted).toBeUndefined();
    w.receive(phone);
    expect(phone.stores[C].a).toEqual(hero('Ezren'));
  });

  it('signing in on a device that already has characters keeps both sets', () => {
    const w = world();
    const phone = w.device(), pc = w.device();
    phone.stores[C].a = hero('Ezren');
    w.send(phone, 2000);
    pc.stores[C].b = { id: 'b', choices: { name: 'Kyra' }, updated: 1500 };
    w.receive(pc);
    w.send(pc, 2500);
    w.receive(phone);
    expect(Object.keys(phone.stores[C]).sort()).toEqual(['a', 'b']);
    expect(Object.keys(pc.stores[C]).sort()).toEqual(['a', 'b']);
  });

  it('an edit made while sending stays waiting', () => {
    const w = world();
    const phone = w.device();
    phone.stores[C].a = hero('Ezren');
    scanLocal(phone.state, phone.stores, 2000);
    const out = pending(phone.state, phone.stores);
    phone.stores[C].a = hero('Ezren!', 2001);
    scanLocal(phone.state, phone.stores, 2001);
    markSent(phone.state, out);
    expect(waitingCount(phone.state)).toBe(1);
  });

  it('a newer copy here is sent again instead of being replaced', () => {
    const w = world();
    const phone = w.device();
    phone.stores[C].a = hero('Ezren', 5000);
    scanLocal(phone.state, phone.stores, 5000);
    markSent(phone.state, pending(phone.state, phone.stores));
    expect(applyRemote(phone.state, phone.stores, [{ store: C, id: 'a', stamp: 4000, data: JSON.stringify(hero('Old')) }])).toEqual([]);
    expect(phone.stores[C].a).toEqual(hero('Ezren', 5000));
    expect(waitingCount(phone.state)).toBe(1);
  });
});

describe('player names', () => {
  it('accepts simple names and turns them into a sign-in address', () => {
    expect(validName('Will_99')).toBe(true);
    expect(validName('ab')).toBe(false);
    expect(validName('has space')).toBe(false);
    expect(nameToLogin(' Will ')).toBe('will@players.ppfunk.github.io');
  });
});
