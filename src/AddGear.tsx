// The two windows opened from the Inventory tab: money, and items found in play or bought.
import { useMemo, useState } from 'react';
import { itemPrice, itemStats, SHOP_TABS, shopStock, shopTab, VersionBody } from './App';
import { SwipeSheet } from './Effects';
import { LibraryText } from './PlayerTools';
import type { Choices } from './engine/character';
import { addCoins, gainItem, loseItem, purse, setQty } from './engine/equipment';
import { versionLine } from './engine/itemnotes';
import { coins } from './rules/equipment';
import { isSf } from './rules/sources';
import type { ItemDef } from './rules/types';

type Set = (patch: Partial<Choices>) => void;

/** The coins you can type in, and what each is worth in copper. */
const PF_COINS = [{ id: 'gp', name: 'Gold', worth: 100 }, { id: 'sp', name: 'Silver', worth: 10 }, { id: 'cp', name: 'Copper', worth: 1 }];
const SF_COINS = [{ id: 'credits', name: 'Credits', worth: 10 }];
/** Rows shown before "Show more": the whole shop at once is slow on phones. */
const PAGE = 60;

function Money({ c, set }: { c: Choices; set: Set }) {
  const [typed, setTyped] = useState<Record<string, string>>({});
  const kinds = isSf(c.sources) ? SF_COINS : PF_COINS;
  const amount = kinds.reduce((t, k) => t + Number(typed[k.id] || 0) * k.worth, 0);
  const change = (cp: number) => { set(addCoins(c, cp)); setTyped({}); };
  const short = amount > purse(c);
  return (
    <form className="add-money" onSubmit={(e) => { e.preventDefault(); if (amount) change(amount); }}>
      {kinds.map((k) => (
        <label key={k.id}>{k.name}
          <input className="text" inputMode="numeric" placeholder="0" value={typed[k.id] ?? ''}
            onChange={(e) => setTyped({ ...typed, [k.id]: e.target.value.replace(/\D/g, '').slice(0, 7) })} />
        </label>
      ))}
      <button type="submit" className="use" disabled={!amount}>+ Add</button>
      <button type="button" className="use" disabled={!amount || short} title={amount && short ? "You don't have that much" : undefined} onClick={() => change(-amount)}>− Take away</button>
    </form>
  );
}

/** Money gained or spent in play. */
export function MoneySheet({ c, set, onClose }: { c: Choices; set: Set; onClose: () => void }) {
  const money = isSf(c.sources) ? 'credits' : 'gold';
  return (
    <SwipeSheet className="money-sheet" label={`Add or spend ${money}`} onClose={onClose}>{() => (<>
      <div className="modal-head">
        <h2>Add or spend {money}<small>You have {coins(purse(c))}</small></h2>
        <button className="icon-btn x" aria-label="Close" onClick={onClose}>×</button>
      </div>
      <Money c={c} set={set} />
      <div className="confirm-foot"><button className="confirm-ok" onClick={onClose}>Done</button></div>
    </>)}</SwipeSheet>
  );
}

export function AddGear({ c, set, onClose }: { c: Choices; set: Set; onClose: () => void }) {
  const [buying, setBuying] = useState(false);
  const [q, setQ] = useState('');
  const [tab, setTab] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [shown, setShown] = useState(PAGE);
  const money = isSf(c.sources) ? 'credits' : 'gold';
  const left = purse(c);
  // One row per version, lowest level first, so a Greater one can be added straight from the list.
  const stock = useMemo(() => shopStock({ sources: c.sources } as Choices)
    .flatMap((e) => (e.versions?.map((v) => v.item!) ?? [e.item!]).map((item) => ({ item, group: e.name, tab: shopTab(e), text: e.text, find: `${item.name} ${e.name} ${item.traits.join(' ')}`.toLowerCase() })))
    .sort((a, b) => a.group.localeCompare(b.group) || a.item.level - b.item.level || a.item.name.localeCompare(b.item.name)), [c.sources]);
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const starts = (i: ItemDef) => Number(words.length > 0 && i.name.toLowerCase().startsWith(words.join(' ')));
  const list = stock.filter((x) => (!tab || x.tab === tab) && words.every((w) => x.find.includes(w))).sort((a, b) => starts(b.item) - starts(a.item));
  const tabs = SHOP_TABS.filter((t) => stock.some((x) => x.tab === t));
  return (
    <SwipeSheet className="add-gear" label="Add or buy items" onClose={onClose}>{(listRef) => (<>
      <div className="modal-head">
        <h2>Add or buy items<small>You have {coins(left)}</small></h2>
        <button className="icon-btn x" aria-label="Close" onClick={onClose}>×</button>
      </div>
      <div className="modal-tools">
        <div className="seg" role="group" aria-label="How you get items">
          <button className={buying ? '' : 'on'} aria-pressed={!buying} onClick={() => setBuying(false)}>Found or given</button>
          <button className={buying ? 'on' : ''} aria-pressed={buying} onClick={() => setBuying(true)}>Buy</button>
        </div>
        <p className="hint">{buying ? `+ pays the price from your ${money}. − puts a bought item back for its price.` : `+ and − don't change your ${money}.`}</p>
        <input className="text" value={q} placeholder="Search items" aria-label="Search items" onChange={(e) => { setQ(e.target.value); setShown(PAGE); }} />
        <select className="text" aria-label="Kind of item" value={tab} onChange={(e) => { setTab(e.target.value); setShown(PAGE); }}>
          <option value="">All kinds</option>
          {tabs.map((t) => <option key={t}>{t}</option>)}
        </select>
      </div>
      <div ref={listRef} className="cond-list">
        {list.slice(0, shown).map(({ item, text }) => {
          const qty = c.inventory[item.id] ?? 0;
          const poor = buying && item.price > left;
          return (
            <div key={item.id} className="add-gear-row">
              <div className="cast-line">
                <button className="feat-row" aria-expanded={open === item.id} onClick={() => setOpen(open === item.id ? null : item.id)}>
                  <span className="feat-name">{item.name}
                    <small className="row-sub">Level {item.level}{item.kind === 'gear' ? versionLine(item) && ` · ${versionLine(item)}` : ` · ${itemStats(item)}`}</small></span>
                  <span className="price">{itemPrice(item)}</span>
                </button>
                <div className="qty">
                  {qty > 0 && <button aria-label={`Remove one ${item.name}`} onClick={() => set(buying ? setQty(c, item, qty - 1) : loseItem(c, item))}>−</button>}
                  {qty > 0 && <b>{qty}</b>}
                  <button aria-label={`${buying ? 'Buy' : 'Add'} ${item.name}`} disabled={poor} title={poor ? 'Not enough money left' : undefined}
                    onClick={() => set(buying ? setQty(c, item, qty + 1) : gainItem(c, item))}>+</button>
                </div>
              </div>
              {open === item.id && <div className="feat-detail"><VersionBody v={item} /><LibraryText text={text} /></div>}
            </div>
          );
        })}
        {list.length === 0 && <p className="hint">Nothing matches. This list has the items from this character's books. You can switch on more under Books in the character builder.</p>}
        {list.length > shown && <button className="use add-gear-more" onClick={() => setShown(shown + PAGE)}>Show more</button>}
      </div>
      <div className="confirm-foot"><button className="confirm-ok" onClick={onClose}>Done</button></div>
    </>)}</SwipeSheet>
  );
}
