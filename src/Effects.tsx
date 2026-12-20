// Effects on the character sheet: Rage, panache, Hunt Prey, help from allies, cover, conditions.
// Turning one on changes the numbers everywhere on the sheet (they glow green when raised, red when lowered).
// The panel only shows what's on right now; tap one to see what it does. "Add effect" and "Add condition"
// open lists of everything else.
import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { useReadOnly } from './Common';
import { createPortal } from 'react-dom';
import type { Choices } from './engine/character';
import { effectInfo } from './engine/character';
import { availableEffects, GROUP_NAMES, type EffectDef, type EffectGroup } from './engine/effects';
import { gainTemp } from './engine/hp';

type Set = (patch: Partial<Choices>) => void;

/** Switches an effect on (value 1) or off. Rage also gives its temporary Hit Points. */
function toggle(c: Choices, set: Set, def: EffectDef, value: number) {
  const effects = { ...(c.effects ?? {}) };
  if (value > 0) effects[def.id] = value; else delete effects[def.id];
  let patch: Partial<Choices> = { effects };
  if (def.id === 'rage' && value > 0 && !c.effects?.rage) {
    const info = effectInfo(c);
    patch = { ...patch, ...gainTemp(c, Math.max(0, info.level + info.con)) };
  }
  set(patch);
}

const label = (def: EffectDef, value: number) => (value && def.valueName ? def.valueName(value) : def.name);
const OTHER_GROUPS: EffectGroup[] = ['class', 'help', 'position'];

/** How far (in pixels) the window has to be pulled down before letting go closes it. */
const CLOSE_AT = 110;

/**
 * Lets a window be pulled down to close it: swipe down on a phone (from its top bar, or from a list that's
 * already scrolled to the top), or keep scrolling up with the mouse wheel once the list is at the top.
 * Scrolling the dimmed area around the window closes it too.
 */
function useSwipeClose(onClose: () => void) {
  const sheet = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  useEffect(() => { closeRef.current = onClose; });
  useEffect(() => {
    const el = sheet.current;
    if (!el) return;
    let closing = false;
    const pull = (px: number, animate: boolean) => {
      el.style.transition = animate ? 'transform .18s ease-out, opacity .18s ease-out' : 'none';
      el.style.transform = px > 0 ? `translateY(${px}px)` : '';
      el.style.opacity = px > 0 ? String(Math.max(0.35, 1 - px / 450)) : '';
    };
    const finish = (px: number) => {
      if (px >= CLOSE_AT) {
        closing = true;
        pull(window.innerHeight, true);
        window.setTimeout(() => closeRef.current(), 170);
      } else pull(0, true);
    };
    const atTop = () => (list.current?.scrollTop ?? 0) <= 0;

    // Touch: drag down from the top.
    let start: { y: number; ok: boolean } | null = null;
    let dragging = false, dist = 0;
    const onStart = (e: TouchEvent) => {
      if (closing || e.touches.length !== 1) { start = null; return; }
      const inList = !!list.current && list.current.contains(e.target as Node);
      start = { y: e.touches[0].clientY, ok: !inList || atTop() };
      dragging = false; dist = 0;
    };
    const onMove = (e: TouchEvent) => {
      if (!start || !start.ok) return;
      const dy = e.touches[0].clientY - start.y;
      if (!dragging && dy > 10) dragging = true;
      if (!dragging) { if (dy < -10) start = null; return; } // swiping up scrolls the list as usual
      e.preventDefault();
      dist = Math.max(0, dy - 10);
      pull(dist, false);
    };
    const onEnd = () => { if (dragging) finish(dist); start = null; dragging = false; };

    // Mouse wheel: count only once the list has sat at the top for a moment, so a fast scroll up doesn't close it.
    let topSince = atTop() ? 0 : Infinity, wheelPull = 0, idle = 0;
    const onScroll = () => { topSince = atTop() ? (topSince === Infinity ? performance.now() : topSince) : Infinity; };
    const onWheel = (e: WheelEvent) => {
      if (closing) return;
      const dy = e.deltaY * (e.deltaMode === 1 ? 16 : 1);
      if (dy >= 0 || !atTop() || performance.now() - topSince < 350) {
        if (wheelPull) { wheelPull = 0; pull(0, true); }
        return;
      }
      e.preventDefault();
      wheelPull += -dy * 0.45;
      window.clearTimeout(idle);
      if (wheelPull >= CLOSE_AT) { finish(wheelPull); return; }
      pull(wheelPull, false);
      idle = window.setTimeout(() => { wheelPull = 0; pull(0, true); }, 260);
    };
    const back = el.parentElement;
    const onBackWheel = (e: WheelEvent) => { if (e.target === back && !closing) { closing = true; closeRef.current(); } };

    const l = list.current;
    el.addEventListener('touchstart', onStart, { passive: true });
    el.addEventListener('touchmove', onMove, { passive: false });
    el.addEventListener('touchend', onEnd);
    el.addEventListener('touchcancel', onEnd);
    el.addEventListener('wheel', onWheel, { passive: false });
    l?.addEventListener('scroll', onScroll, { passive: true });
    back?.addEventListener('wheel', onBackWheel, { passive: true });
    return () => {
      window.clearTimeout(idle);
      el.removeEventListener('touchstart', onStart);
      el.removeEventListener('touchmove', onMove);
      el.removeEventListener('touchend', onEnd);
      el.removeEventListener('touchcancel', onEnd);
      el.removeEventListener('wheel', onWheel);
      l?.removeEventListener('scroll', onScroll);
      back?.removeEventListener('wheel', onBackWheel);
    };
  }, []);
  return { sheet, list };
}

/** A window that slides up from the bottom on phones and can be pulled down (or scrolled away) to close. */
function SwipeSheet({ className, label: name, onClose, children }: {
  className: string; label: string; onClose: () => void;
  /** The window's content. Put `listRef` on its scrolling list, if it has one. */
  children: (listRef: RefObject<HTMLDivElement | null>) => ReactNode;
}) {
  const { sheet, list: listRef } = useSwipeClose(onClose);
  return createPortal(
    <div className="modal-back swipe-back" onClick={onClose}>
      <div ref={sheet} className={`modal swipe-sheet ${className}`} role="dialog" aria-label={name} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-grip" aria-hidden="true" />
        {children(listRef)}
      </div>
    </div>,
    document.body,
  );
}

/** One turned-on effect: tap it to see what it does. */
function ActiveChip({ def, value, onOpen }: { def: EffectDef; value: number; onOpen: () => void }) {
  return (
    <button className={`fx-chip on fx-${def.group}`} onClick={onOpen} title="What does this do?">
      <span className="fx-name"><span className="fx-dot" aria-hidden="true" />{label(def, value)}</span>
    </button>
  );
}

/** The pop-up for one effect: what it does, its value (frightened 2), and a button to turn it off. */
function EffectPopup({ c, set, def, onClose }: { c: Choices; set: Set; def: EffectDef; onClose: () => void }) {
  const ro = useReadOnly();
  const value = c.effects?.[def.id] ?? 0;
  const on = value > 0;
  return (
    <SwipeSheet className="fx-pop-modal" label={def.name} onClose={onClose}>{() => (<>
      <div className="modal-head">
        <h2>{on ? label(def, value) : def.name}<small>{GROUP_NAMES[def.group]}</small></h2>
        <button className="icon-btn x" aria-label="Close" onClick={onClose}>×</button>
      </div>
      <div className="fx-pop-body">
        <p>{def.text}</p>
        {on && def.max && !ro && (
          <div className="fx-pop-value">
            <span>Value</span>
            <span className="stepper">
              <button aria-label={`Lower ${def.name}`} disabled={value <= 1} onClick={() => toggle(c, set, def, value - 1)}>−</button>
              <b>{value}</b>
              <button aria-label={`Raise ${def.name}`} disabled={value >= def.max} onClick={() => toggle(c, set, def, value + 1)}>+</button>
            </span>
          </div>
        )}
        {!on && <p className="hint">This is no longer active.</p>}
      </div>
      <div className="confirm-foot">
        {on && !ro && <button className="cond-remove" onClick={() => { toggle(c, set, def, 0); onClose(); }}>Turn off</button>}
        <button className="confirm-ok" onClick={onClose}>Done</button>
      </div>
    </>)}</SwipeSheet>
  );
}

/** The Effects panel at the top of the Combat tab: only what's on now, plus buttons to add more. */
export function EffectsPanel({ c, set }: { c: Choices; set: Set }) {
  const ro = useReadOnly();
  const defs = availableEffects(effectInfo(c));
  const on = defs.filter((d) => (c.effects?.[d.id] ?? 0) > 0);
  const [adding, setAdding] = useState<'effect' | 'condition' | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const openDef = defs.find((d) => d.id === open);
  // Your own abilities and help first, conditions last.
  const sorted = [...on].sort((a, b) => Number(a.group === 'condition') - Number(b.group === 'condition'));
  return (
    <div className="fx-panel">
      <div className="casting-head">
        <h3>Active effects</h3>
        {!ro && <button className="reset" disabled={!on.length} onClick={() => set({ effects: {} })}>Turn all off</button>}
      </div>
      <div className="fx-chips fx-active-chips">
        {sorted.map((d) => <ActiveChip key={d.id} def={d} value={c.effects![d.id]} onOpen={() => setOpen(d.id)} />)}
        {!on.length && <span className="fx-none">{ro ? 'Nothing active.' : "Nothing active. Add what's happening now and the numbers update everywhere."}</span>}
      </div>
      {!ro && (
        <div className="fx-adds">
          <button className="fx-add" onClick={() => setAdding('effect')}>+ Add effect</button>
          <button className="fx-add" onClick={() => setAdding('condition')}>+ Add condition</button>
        </div>
      )}
      {adding === 'effect' && <EffectList c={c} set={set} title="Add effect" grouped defs={defs.filter((d) => OTHER_GROUPS.includes(d.group))} onClose={() => setAdding(null)} />}
      {adding === 'condition' && <EffectList c={c} set={set} title="Add condition" defs={defs.filter((d) => d.group === 'condition')} onClose={() => setAdding(null)} />}
      {openDef && <EffectPopup c={c} set={set} def={openDef} onClose={() => setOpen(null)} />}
    </div>
  );
}

/**
 * "Add effect" / "Add condition": everything you can turn on, with what it does. Set a value before adding,
 * and change it after. Effects are shown under their group (your abilities, help from allies, position);
 * conditions in A to Z order.
 */
function EffectList({ c, set, defs, title, grouped, onClose }: { c: Choices; set: Set; defs: EffectDef[]; title: string; grouped?: boolean; onClose: () => void }) {
  const [pending, setPending] = useState<Record<string, number>>({});
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const list = (grouped ? defs : [...defs].sort((a, b) => a.name.localeCompare(b.name))).filter((d) => d.name.toLowerCase().includes(q));
  const row = (d: EffectDef) => {
    const value = c.effects?.[d.id] ?? 0;
    const on = value > 0;
    const want = pending[d.id] ?? 1;
    const shownValue = on ? value : want;
    const change = (n: number) => (on ? toggle(c, set, d, n) : setPending({ ...pending, [d.id]: n }));
    return (
      <div key={d.id} className={`cond-row fx-${d.group} ${on ? 'on' : ''}`}>
        <div className="cond-row-text">
          <b>{d.max ? label(d, shownValue) : d.name}</b>
          <span>{d.text}</span>
        </div>
        <div className="cond-row-tools">
          {d.max && (
            <span className="stepper">
              <button aria-label={`Lower ${d.name}`} disabled={shownValue <= 1} onClick={() => change(shownValue - 1)}>−</button>
              <b>{shownValue}</b>
              <button aria-label={`Raise ${d.name}`} disabled={shownValue >= d.max} onClick={() => change(shownValue + 1)}>+</button>
            </span>
          )}
          {on
            ? <button className="cond-remove" onClick={() => toggle(c, set, d, 0)}>Remove</button>
            : <button className="cond-add" onClick={() => toggle(c, set, d, d.max ? want : 1)}>Add</button>}
        </div>
      </div>
    );
  };
  return (
    <SwipeSheet className="cond-list-modal" label={title} onClose={onClose}>{(listRef) => (<>
      <div className="modal-head"><h2>{title}</h2><button className="icon-btn x" aria-label="Close" onClick={onClose}>×</button></div>
      <div className="modal-tools"><input className="text" value={query} placeholder={`Search ${grouped ? 'effects' : 'conditions'}`} onChange={(e) => setQuery(e.target.value)} /></div>
      <div ref={listRef} className="cond-list">
        {grouped
          ? OTHER_GROUPS.map((g) => {
            const of = list.filter((d) => d.group === g);
            return of.length ? <div key={g} className="cond-group"><span className="fx-group-name">{GROUP_NAMES[g]}</span>{of.map(row)}</div> : null;
          })
          : list.map(row)}
        {list.length === 0 && <p className="hint">{q ? 'Nothing matches.' : 'Nothing to add.'}</p>}
      </div>
      <div className="confirm-foot"><button className="confirm-ok" onClick={onClose}>Done</button></div>
    </>)}</SwipeSheet>
  );
}

/** Small chips under the character header showing what's on: tap one to see what it does, × turns it off. */
export function ActiveEffects({ c, set }: { c: Choices; set: Set }) {
  const ro = useReadOnly();
  const all = availableEffects(effectInfo(c));
  const defs = all.filter((d) => (c.effects?.[d.id] ?? 0) > 0);
  const [open, setOpen] = useState<string | null>(null);
  const openDef = all.find((d) => d.id === open);
  if (!defs.length && !openDef) return null;
  return (
    <div className="fx-head">
      {defs.map((d) => (
        <span key={d.id} className={`fx-tag fx-${d.group}`}>
          <button className="fx-tag-name" onClick={() => setOpen(d.id)}>{label(d, c.effects![d.id])}</button>
          {!ro && <button aria-label={`Turn off ${d.name}`} onClick={() => toggle(c, set, d, 0)}>×</button>}
        </span>
      ))}
      {openDef && <EffectPopup c={c} set={set} def={openDef} onClose={() => setOpen(null)} />}
    </div>
  );
}

/** Class name for a number moved by effects: green when raised, red when lowered. */
export const fxClass = (n: number | undefined) => (!n ? '' : n > 0 ? 'fx-up' : 'fx-down');
