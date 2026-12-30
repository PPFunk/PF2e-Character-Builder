// The Inventory tab: money and Bulk, what's worn and in hand, the magic item slots, and everything else in the pack.
import { useState } from 'react';
import type { ReactNode } from 'react';
import { AddGear, MoneySheet } from './AddGear';
import { AreaSave, DamageNotes, GearControls, PackName, SHOP_TABS } from './App';
import { ConfirmDialog, useReadOnly } from './Common';
import { RollCheck, RollDamage } from './Dice';
import { fxClass, SwipeSheet } from './Effects';
import { LibraryText } from './PlayerTools';
import { PutOn, UpgradeLine, UpgradeSheet } from './Upgrades';
import { bombAttack, bombAttackParts, itemDamageFor, itemDamageParts } from './engine/alchemy';
import { attunable, attune, attuned, attuneLimit, canAttune, placeOf, replacedBy, unattune } from './engine/attune';
import { handsUsed, wieldedWeapons } from './engine/character';
import type { buildSheet, Choices } from './engine/character';
import { toLines } from './engine/dice';
import { bulkLimits, gainItem, loseItem, owned, purse, totalBulk } from './engine/equipment';
import { versionLine } from './engine/itemnotes';
import { armorWorn, bodyArmor, etchesOnto, isHandwraps } from './engine/runes';
import { affixesOnto, looseQty } from './engine/upgrades';
import { Icon } from './icons';
import { useRemembered } from './remember';
import { bulkText, coins } from './rules/equipment';
import { itemType } from './rules/library';
import { isSf } from './rules/sources';
import type { ItemDef } from './rules/types';

type Props = { c: Choices; set: (p: Partial<Choices>) => void };
type SheetData = NonNullable<ReturnType<typeof buildSheet>>;
type Owned = { item: ItemDef; qty: number };

const PLACE_ICON: Record<string, string> = { armor: 'armorShield', cloak: 'cloak', shoes: 'boots', gloves: 'gloves', belt: 'belt', headwear: 'hood', circlet: 'crown', mask: 'mask', eyepiece: 'steamGoggles',
  backpack: 'backpack', bracers: 'bracers', armbands: 'bracers', armband: 'bracers', garment: 'garment', clothing: 'garment', collar: 'pendant' };
/** The picture on a slot: where the item is worn, or what its name says it is. */
function slotIcon(i: ItemDef): string {
  if (i.kind === 'weapon') return 'sword';
  if (i.kind === 'shield') return 'shield';
  if (/tattoo/i.test(`${i.name} ${i.traits.join(' ')}`)) return 'ancientRune';
  return PLACE_ICON[placeOf(i)] ?? (/\b(ring|band|signet)\b/i.test(i.name) ? 'ring' : /\b(pendant|amulet|necklace|brooch|medallion|talisman|periapt|scarab)\b/i.test(i.name) ? 'pendant' : 'sparkle');
}

/** One item: its name and stats, rolls for weapons and bombs, buttons to use it, and how many there are. */
function GearRow({ c, set, s, item, qty, onLose, onUpgrade, slottable, children }: Props & Owned & { s: SheetData; onUpgrade: (id: string) => void; onLose: (item: ItemDef) => void; slottable?: boolean; children?: ReactNode }) {
  const ro = useReadOnly();
  const ws = s.gearStrikes[item.id];
  const part = etchesOnto(item) ?? affixesOnto(item); // goes on another item
  const bomb = item.traits.includes('Bomb') ? itemDamageFor(c, item) : undefined;
  return (
    <div className={`row gear-row ${ws || bomb ? '' : 'no-roll'} ${ws || bomb || item.kind !== 'gear' && item.kind !== 'ammo' || slottable || part ? '' : 'plain'}`}>
      <PackName item={item} qty={ro ? qty : 1}>{(ws || bomb) && <DamageNotes name={item.name} b={(ws ?? bomb)!} parts={ws ? ws.damageParts : itemDamageParts(c, item)} />}</PackName>
      <span className="c-hit">{ws ? <><RollCheck className={fxClass(ws.fx?.hit)} label={`${item.name}: to hit`} bonus={ws.attack} parts={toLines(ws.attackParts)} /><AreaSave s={s} traits={ws.traits} /></> : bomb ? <RollCheck label={`${item.name}: to hit`} bonus={bombAttack(c, item)} parts={toLines(bombAttackParts(c, item))} /> : ''}</span>
      <span className="c-dmg">{ws ? <RollDamage className={fxClass(ws.fx?.dmg)} label={`${item.name}: damage`} text={ws.damage} parts={ws.damageParts} /> : bomb ? <RollDamage label={`${item.name}: damage`} text={bomb.damage} parts={itemDamageParts(c, item)} /> : ''}</span>
      <UpgradeLine c={c} item={item} onOpen={onUpgrade} />
      <span className="g-ctrl">{part ? !ro && <PutOn c={c} set={set} item={item} /> : c.inventory[item.id] ? <GearControls c={c} set={set} item={item} /> : null}{children}</span>
      <span className="g-bulk">{item.bulk > 0 && <span className="row-sub">{bulkText(item.bulk * qty)} Bulk</span>}
        {!ro && c.inventory[item.id] > 0 && <span className="qty">
          <button aria-label={`Use up or remove one ${item.name}`} onClick={() => onLose(item)}>−</button><b>{part ? qty : c.inventory[item.id]}</b>
          <button aria-label={`Add one more ${item.name}`} onClick={() => set(gainItem(c, item))}>+</button></span>}</span>
    </div>
  );
}

const RowHead = () => <div className="row col-head gear-head" aria-hidden="true"><span className="row-name">Item</span><span className="c-hit">To hit</span><span className="c-dmg">Damage</span></div>;
const rolls = (list: Owned[]) => list.some(({ item }) => item.kind === 'weapon' || item.traits.includes('Bomb'));

/** The window of a slot: the item in it, or the items in the pack that can go there. */
function SlotSheet({ c, set, item, onClose, onAdd, onUpgrade }: Props & { item?: ItemDef; onClose: () => void; onAdd: () => void; onUpgrade: (id: string) => void }) {
  const ro = useReadOnly();
  const [picking, setPicking] = useState(!item);
  const list = attunable(c);
  const fixed = item && item.id === bodyArmor(c)?.id; // armor that is part of the body can't come off
  const line = item && versionLine(item);
  return (
    <SwipeSheet className="slot-sheet" label={picking ? 'Pick a magic item' : item!.name} onClose={onClose}>{(listRef) => (<>
      <div className="modal-head">
        <h2>{picking ? (item ? `Swap ${item.name}` : 'Pick a magic item') : item!.name}
          <small>{picking ? 'From your pack' : `Level ${item!.level}${placeOf(item!) ? ` · worn as ${placeOf(item!)}` : ''}`}</small></h2>
        <button className="icon-btn x" aria-label="Close" onClick={onClose}>×</button>
      </div>
      <div ref={listRef} className="cond-list">
        {!picking && <>{(item!.kind !== 'gear' || isHandwraps(item!)) && <UpgradeLine c={c} item={item!} onOpen={(id) => { onClose(); onUpgrade(id); }} />}{line && !line.endsWith('…') && <p className="version-bonus">{line}</p>}<LibraryText text={[item!.text || item!.summary, item!.version].filter(Boolean).join('\n')} /></>}
        {picking && list.map((i) => {
          const off = replacedBy(c, i), patch = attune(c, i, item), text = versionLine(i);
          return (
            <div key={i.id} className="slot-option">
              <Icon name={slotIcon(i)} size={30} />
              <span><b>{i.name}</b><small>{[`Level ${i.level}`, text].filter(Boolean).join(' · ')}</small>
                {off && off.id !== item?.id && <small className="slot-swap">Takes the place of {off.name}: you can only wear one ({placeOf(i)}).</small>}</span>
              <button className="use" disabled={!patch} onClick={() => { if (patch) { set(patch); onClose(); } }}>Equip</button>
            </div>
          );
        })}
        {picking && list.length === 0 && <p className="hint">You have no other magic items that need a slot. Items that do have the Invested trait, like magic cloaks, boots and rings.</p>}
      </div>
      <div className="confirm-foot">
        {picking && <button className="confirm-cancel" onClick={onAdd}>+ Add or buy items</button>}
        {!picking && !ro && !fixed && <><button className="cond-remove" onClick={() => { set(unattune(c, item!)); onClose(); }}>Take off</button>
          <button className="confirm-cancel" onClick={() => setPicking(true)}>Swap</button></>}
        <button className="confirm-ok" onClick={onClose}>{picking ? 'Cancel' : 'Done'}</button>
      </div>
    </>)}</SwipeSheet>
  );
}

/** The magic item slots. Tap a full one to read or change it, an empty one to fill it. */
function MagicSlots({ c, set, onAdd, onUpgrade }: Props & { onAdd: () => void; onUpgrade: (id: string) => void }) {
  const ro = useReadOnly();
  const [open, setOpen] = useState<{ item?: ItemDef } | null>(null);
  const on = attuned(c), limit = attuneLimit(c);
  return (
    <>
      <h3>Magic items <small className="row-sub">{on.length} of {limit} slots used</small></h3>
      <p className="small inv-hint">These items only work while they're in a slot. The rules call it investing, or attuning.</p>
      {on.length > limit && <p className="warn-text">You're over the limit of {limit}. Take off {on.length - limit}.</p>}
      <div className="magic-slots">
        {on.map((i) => (
          <button key={i.id} className="magic-slot full" onClick={() => setOpen({ item: i })}>
            <Icon name={slotIcon(i)} size={34} /><span className="slot-name">{i.name}</span><small>{placeOf(i) || `level ${i.level}`}</small>
          </button>
        ))}
        {Array.from({ length: Math.max(0, limit - on.length) }, (_, n) => (
          <button key={`empty-${n}`} className="magic-slot" disabled={ro} aria-label="Empty magic item slot" onClick={() => setOpen({})}><span className="slot-plus" aria-hidden="true">{ro ? '' : '+'}</span><small>Empty</small></button>
        ))}
      </div>
      {open && <SlotSheet c={c} set={set} item={open.item} onUpgrade={onUpgrade} onClose={() => setOpen(null)} onAdd={() => { setOpen(null); onAdd(); }} />}
    </>
  );
}

export function InventoryTab({ c, set, s }: Props & { s: SheetData }) {
  const ro = useReadOnly();
  const [sheet, setSheet] = useState<'money' | 'items' | null>(null);
  const [losing, setLosing] = useState<ItemDef | null>(null);
  const [upgrading, setUpgrading] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [shut, setShut] = useRemembered<Record<string, boolean>>('pack-closed', {});
  const limits = bulkLimits(c), bulk = totalBulk(c), list = owned(c);
  const money = isSf(c.sources) ? 'Credits' : 'Gold';
  const held = new Set([armorWorn(c)?.id, c.shieldId, ...wieldedWeapons(c).map((x) => x.item.id)]);
  const slotted = new Set(attuned(c).filter((i) => i.kind === 'gear').map((i) => i.id));
  // Armor that is part of the body isn't bought, but it can hold runes.
  const using = [...(bodyArmor(c) ? [{ item: armorWorn(c)!, qty: 1 }] : []), ...list.filter(({ item }) => held.has(item.id))];
  // An attuned item is shown in its slot, and a rune or talisman on what it's on; only spare copies are left in the pack.
  const pack = list.filter(({ item }) => !held.has(item.id)).map((x) => (slotted.has(x.item.id) ? { ...x, qty: x.qty - 1 } : etchesOnto(x.item) || affixesOnto(x.item) ? { ...x, qty: looseQty(c, x.item) } : x)).filter((x) => x.qty > 0);
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = pack.filter(({ item }) => words.every((w) => `${item.name} ${item.traits.join(' ')}`.toLowerCase().includes(w)));
  const groups = [...SHOP_TABS, 'Other'].map((type) => ({ type, rows: shown.filter(({ item }) => itemType(item) === type) })).filter((g) => g.rows.length);
  // The last copy asks first: it takes the item off the list.
  const lose = (item: ItemDef) => (c.inventory[item.id] > 1 ? set(loseItem(c, item)) : setLosing(item));
  const row = ({ item, qty }: Owned) => {
    const slot = canAttune(item) && item.kind !== 'armor' && !attuned(c).some((i) => i.id === item.id) ? attune(c, item) : undefined;
    const off = slot && replacedBy(c, item);
    return (
      <GearRow key={item.id} c={c} set={set} s={s} item={item} qty={qty} onLose={lose} onUpgrade={setUpgrading} slottable={slot !== undefined}>
        {slot === undefined || ro ? null : <><button className="use" disabled={!slot} title={slot ? undefined : 'Every magic item slot is full'} onClick={() => { if (slot) set(slot); }}>{slot ? 'Equip' : 'Slots full'}</button>
          {off && <span className="row-sub">replaces {off.name}</span>}</>}
      </GearRow>
    );
  };
  return (
    <>
      <div className="inv-top">
        <button className="stat inv-money" disabled={ro} onClick={() => setSheet('money')}><small>{money}</small><strong className="word">{coins(purse(c))}</strong>{!ro && <em>Add or spend</em>}</button>
        <div className="stat"><small>Bulk</small><strong className="word">{bulkText(bulk)} <span className="inv-of">of {limits.max}</span></strong>
          <span className={`bulk-bar ${bulk > limits.max ? 'over' : bulk > limits.encumbered ? 'heavy' : ''}`} aria-hidden="true"><span style={{ width: `${Math.min(100, (bulk / limits.max) * 100)}%` }} /></span>
          <em>{bulk > limits.max ? 'over your maximum' : bulk > limits.encumbered ? 'encumbered' : `encumbered over ${limits.encumbered}`}</em></div>
        {!ro && <button className="use inv-add" onClick={() => setSheet('items')}>+ Add or buy items</button>}
      </div>
      {sheet === 'money' && <MoneySheet c={c} set={set} onClose={() => setSheet(null)} />}
      {sheet === 'items' && <AddGear c={c} set={set} onClose={() => setSheet(null)} />}
      {losing && <ConfirmDialog title={`Remove ${losing.name}?`} confirmLabel="Remove" danger onClose={() => setLosing(null)} onConfirm={() => { set(loseItem(c, losing)); setLosing(null); }}>
        It's your last one. You don't get any money back for it.</ConfirmDialog>}

      {upgrading && <UpgradeSheet c={c} set={set} id={upgrading} onClose={() => setUpgrading(null)} />}

      <h3>Worn and in hand <small className="row-sub">{handsUsed(c)} of 2 hands used</small></h3>
      {using.length === 0 && <p className="small">Nothing yet. Wear armor or hold a weapon from your pack below.</p>}
      <div className="rows">{rolls(using) && <RowHead />}{using.map(row)}</div>

      <MagicSlots c={c} set={set} onUpgrade={setUpgrading} onAdd={() => setSheet('items')} />

      <h3>In your pack</h3>
      {pack.length === 0 && <p className="small">Your pack is empty.</p>}
      {pack.length > 8 && <input className="text inv-search" value={q} placeholder="Search your pack" aria-label="Search your pack" onChange={(e) => setQ(e.target.value)} />}
      {pack.length > 0 && shown.length === 0 && <p className="small">Nothing in your pack matches.</p>}
      {groups.map(({ type, rows }) => {
        const closed = shut[type] && !words.length;
        return (
          <div key={type} className="pack-group">
            <button className="pack-group-head" aria-expanded={!closed} onClick={() => setShut({ ...shut, [type]: !shut[type] })}><span aria-hidden="true">{closed ? '▸' : '▾'}</span> {type} <small>{rows.length}</small></button>
            {!closed && <div className="rows">{rolls(rows) && <RowHead />}{rows.map(row)}</div>}
          </div>
        );
      })}

      <h3>What you can use</h3>
      <div className="rows">
        <div className="row col"><span className="row-name">Weapons</span><span className="row-text">{s.weapons}</span></div>
        <div className="row col"><span className="row-name">Armor</span><span className="row-text">{s.armor}</span></div>
      </div>
    </>
  );
}
