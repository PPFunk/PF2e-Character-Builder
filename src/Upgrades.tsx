// Runes and talismans on a weapon, armor or shield: a line under the item, and the window with its slots.
import { useState } from 'react';
import { itemPrice, shopStock } from './App';
import { useReadOnly } from './Common';
import { SwipeSheet } from './Effects';
import { LibraryText } from './PlayerTools';
import type { Choices } from './engine/character';
import { purse } from './engine/equipment';
import { versionLine } from './engine/itemnotes';
import { emptySlot, fillSlot, fitsSlot, hostItem, looseFor, notNeeded, openHosts, takesUpgrades, upgradeNote, upgradeSlots, useTalisman as burnTalisman } from './engine/upgrades';
import type { SlotKind, UpgradeSlot } from './engine/upgrades';
import { Icon } from './icons';
import { coins } from './rules/equipment';
import { isSf } from './rules/sources';
import type { ItemDef } from './rules/types';

type Props = { c: Choices; set: (p: Partial<Choices>) => void };
const ICON: Record<SlotKind, string> = { potency: 'ancientRune', striking: 'crossedSwords', resilient: 'heartShield', reinforcing: 'shield', property: 'sparkle', material: 'ingot', talisman: 'pendant' };
const WHAT: Record<SlotKind, string> = { potency: 'a potency rune', striking: 'a striking rune', resilient: 'a resilient rune', reinforcing: 'a reinforcing rune', property: 'a property rune', material: 'a material', talisman: 'a talisman or spellheart' };
const holds = (x: UpgradeSlot) => x.item?.name.replace(/^(?:Weapon|Armor) Potency \((.+)\)$/, '$1 potency') ?? x.builtIn;

/** Under an item: what is etched and affixed. Tap it to change them. */
export function UpgradeLine({ c, item, onOpen }: { c: Choices; item: ItemDef; onOpen: (id: string) => void }) {
  const ro = useReadOnly();
  if (isSf(c.sources) || !takesUpgrades(item)) return null;
  const full = upgradeSlots(c, item.id).filter((x) => x.item || (holds(x) && !x.byLevel));
  if (ro && !full.length) return null;
  return (
    <button className="upgrade-line" onClick={() => onOpen(item.id)} aria-label={`Runes and talisman on ${item.name}`}>
      {full.map((x, i) => <span key={i} className="upgrade-chip"><Icon name={ICON[x.kind]} size={14} />{holds(x)}</span>)}
      {!ro && <span className="upgrade-chip add">{full.length ? 'Change' : '+ Runes and talisman'}</span>}
    </button>
  );
}

/** For a loose rune or talisman in the pack: puts it on something with an open slot. */
export function PutOn({ c, set, item }: Props & { item: ItemDef }) {
  const hosts = openHosts(c, item);
  if (notNeeded(c, item)) return <span className="row-sub">Not needed: your level gives this bonus</span>;
  if (!hosts.length) return <span className="row-sub">No open slot for this</span>;
  return (
    <label className="etch">Put on
      <select className="text" value="" aria-label={`Put ${item.name} on`} onChange={(e) => { const h = hosts.find((x) => x.host.id === e.target.value); if (h) set(fillSlot(c, h.host.id, h.slot, item)); }}>
        <option value="">Choose…</option>
        {hosts.map(({ host }) => <option key={host.id} value={host.id}>{host.name}</option>)}
      </select>
    </label>
  );
}

export function UpgradeSheet({ c, set, id, onClose }: Props & { id: string; onClose: () => void }) {
  const ro = useReadOnly();
  const [at, setAt] = useState<number | null>(null);
  const [picking, setPicking] = useState(false);
  const [buying, setBuying] = useState(false);
  const [reading, setReading] = useState<string | null>(null);
  const host = hostItem(c, id);
  if (!host) return null;
  const slots = upgradeSlots(c, id), slot = at === null ? undefined : slots[at];
  const back = () => { setAt(null); setPicking(false); setReading(null); };
  const put = (item: ItemDef, how?: 'buy' | 'found') => { set(fillSlot(c, id, slot!, item, how)); back(); };
  const list = picking || (slot && !slot.item);
  const mine = slot && list ? looseFor(c, host, slot) : [];
  const stock = slot && list ? shopStock(c).flatMap((e) => (e.versions?.map((v) => v.item!) ?? [e.item!]).map((item) => ({ item, text: e.text }))).filter(({ item }) => fitsSlot(c, host, slot, item) && !item.name.startsWith('Magic '))
    .sort((a, b) => a.item.level - b.item.level || a.item.name.localeCompare(b.item.name)) : [];
  const left = purse(c), money = coins(left);
  const Option = (item: ItemDef, text: string, how?: 'buy' | 'found') => {
    const key = `${item.id}${how ?? ''}`, poor = how === 'buy' && item.price > left;
    return (
      <div key={key} className="upgrade-option">
        <div className="slot-option">
          <Icon name={ICON[slot!.kind]} size={26} />
          <button className="slot-read" aria-expanded={reading === key} onClick={() => setReading(reading === key ? null : key)}><b>{item.name}</b><small>{[`Level ${item.level}`, how && itemPrice(item), versionLine(item)].filter(Boolean).join(' · ')}</small></button>
          <button className="use" disabled={poor} title={poor ? 'Not enough money left' : undefined} onClick={() => put(item, how)}>{how === 'buy' ? 'Buy' : how ? 'Add' : 'Put on'}</button>
        </div>
        {reading === key && <LibraryText text={[text, item.version].filter(Boolean).join('\n')} />}
      </div>
    );
  };
  return (
    <SwipeSheet className="slot-sheet upgrade-sheet" label={`Runes and talisman: ${host.name}`} onClose={onClose}>{(listRef) => (<>
      <div className="modal-head">
        <h2>{slot ? (list ? `Pick ${WHAT[slot.kind]}` : slot.item!.name) : host.name}<small>{slot ? `For your ${host.name}` : 'Runes and talisman'}</small></h2>
        <button className="icon-btn x" aria-label="Close" onClick={onClose}>×</button>
      </div>
      <div ref={listRef} className="cond-list">
        {!slot && <>
          <p className="small inv-hint">{upgradeNote(c, host)}</p>
          <div className="magic-slots upgrade-slots">{slots.map((x, i) => (
            <button key={i} className={`magic-slot ${holds(x) ? 'full' : ''} ${x.locked ? 'locked' : ''}`} disabled={Boolean(x.locked) || ((ro || x.byLevel) && !x.item)} onClick={() => setAt(i)}>
              {holds(x) ? <><Icon name={ICON[x.kind]} size={30} /><span className="slot-name">{holds(x)}</span><small>{x.label}{x.byLevel ? (x.item ? ', not needed' : ', from your level') : x.builtIn && !x.item ? ', built in' : ''}</small></>
                : <><span className="slot-plus" aria-hidden="true">{x.locked ? '' : ro ? '' : '+'}</span><span className="slot-name">{x.label}</span><small>{x.locked ?? 'Empty'}</small></>}
            </button>
          ))}</div>
          <p className="small">An item holds one talisman or spellheart at a time. A talisman burns out when you use it, a spellheart stays.</p>
        </>}
        {slot && !list && <LibraryText text={[slot.item!.text || slot.item!.summary, slot.item!.version].filter(Boolean).join('\n')} />}
        {slot && list && <>
          {mine.length > 0 && <><h4>In your pack</h4>{mine.map((i) => Option(i, i.text))}</>}
          <h4>Get a new one <small className="row-sub">you have {money}</small></h4>
          <div className="seg" role="group" aria-label="How you get it">
            <button className={buying ? '' : 'on'} aria-pressed={!buying} onClick={() => setBuying(false)}>Found or given</button>
            <button className={buying ? 'on' : ''} aria-pressed={buying} onClick={() => setBuying(true)}>Buy</button>
          </div>
          {stock.map(({ item, text }) => Option(item, text, buying ? 'buy' : 'found'))}
          {stock.length === 0 && <p className="hint">{slot.kind === 'talisman' ? "None of this character's books has one that fits." : "Runes are in the GM Core book. Switch it on under Books in the character builder to pick from them."}</p>}
        </>}
      </div>
      <div className="confirm-foot">
        {slot && <button className="confirm-cancel" onClick={back}>Back</button>}
        {slot?.item && !list && !ro && <>
          <button className="cond-remove" onClick={() => { set(emptySlot(c, id, slot)); back(); }}>Take off</button>
          {slot.item.traits.includes('Talisman') && <button className="confirm-cancel" onClick={() => { set(burnTalisman(c, id, slot.item!)); back(); }}>Use it up</button>}
          {!slot.byLevel && <button className="confirm-cancel" onClick={() => setPicking(true)}>Swap</button>}</>}
        <button className="confirm-ok" onClick={onClose}>Done</button>
      </div>
    </>)}</SwipeSheet>
  );
}
