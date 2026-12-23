// Shows an attack's or ability's area (cone, burst, line, emanation) on a 5-foot grid. Point at its name with a mouse,
// or point at or tap the area where the text mentions it.
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { MouseEvent, PointerEvent, ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { areaGrid, areaLabel, markAreas, splitAreas } from './engine/areas';
import type { Area, AreaGrid } from './engine/areas';

/** How many squares wide the creature is whose abilities are shown (a dragon's emanation is bigger than yours). */
export const CasterSpace = createContext(1);

/** At most this many areas on one card; more wouldn't fit next to the text. */
const MOST = 4;

/** The edges between covered and empty squares. */
function outline(cells: [number, number][]): string {
  const on = new Set(cells.map(([x, y]) => `${x},${y}`));
  const has = (x: number, y: number) => on.has(`${x},${y}`);
  return cells.map(([x, y]) => [
    !has(x, y - 1) && `M${x} ${y}h1`, !has(x, y + 1) && `M${x} ${y + 1}h1`,
    !has(x - 1, y) && `M${x} ${y}v1`, !has(x + 1, y) && `M${x + 1} ${y}v1`,
  ].filter(Boolean).join('')).join('');
}

function Figure({ grid, caption, box }: { grid: AreaGrid; caption: string; box: number }) {
  const { cells, caster: c, point } = grid;
  const xs = cells.map(([x]) => x).concat(c ? [c.x, c.x + c.size - 1] : []);
  const ys = cells.map(([, y]) => y).concat(c ? [c.y, c.y + c.size - 1] : []);
  // One empty square all round, and never so few squares that a small area looks huge.
  const pad = (min: number, max: number) => { const extra = Math.max(2, 7 - (max - min + 1)); return [min - Math.floor(extra / 2), max + 1 + Math.ceil(extra / 2)]; };
  const [x0, x1] = pad(Math.min(...xs), Math.max(...xs));
  const [y0, y1] = pad(Math.min(...ys), Math.max(...ys));
  const w = x1 - x0, h = y1 - y0;
  const px = Math.min(box / w, box / h, 22);
  // Very large areas: a line every 4 squares, or the grid would be a grey smudge.
  const step = px < 4 ? 4 : 1;
  const lines: string[] = [];
  for (let x = Math.ceil(x0 / step) * step; x <= x1; x += step) lines.push(`M${x} ${y0}V${y1}`);
  for (let y = Math.ceil(y0 / step) * step; y <= y1; y += step) lines.push(`M${x0} ${y}H${x1}`);
  const mid = c && { x: c.x + c.size / 2, y: c.y + c.size / 2 };
  return (
    <span className="area-fig">
      <svg width={w * px} height={h * px} viewBox={`${x0} ${y0} ${w} ${h}`} aria-hidden="true">
        <path className="area-fill" d={cells.map(([x, y]) => `M${x} ${y}h1v1h-1z`).join('')} />
        <path className="area-grid" d={lines.join('')} />
        <path className="area-edge" d={outline(cells)} />
        {c && <rect className="area-space" x={c.x} y={c.y} width={c.size} height={c.size} />}
        {mid && <circle className="area-caster" cx={mid.x} cy={mid.y} r={Math.max(c.size * 0.36, 3 / px)} />}
        {point && <circle className="area-point" cx={point.x} cy={point.y} r={Math.max(0.24, 3 / px)} />}
      </svg>
      <small>{caption}{step > 1 && ' (grid lines every 20 feet)'}</small>
    </span>
  );
}

const CAPTION = { burst: 'From a corner', emanation: 'Around the creature', cone: 'Straight', line: 'Straight' };

function AreaCard({ areas }: { areas: Area[] }) {
  const size = useContext(CasterSpace);
  const shown = areas.slice(0, MOST);
  const box = shown.length > 1 ? 130 : 180;
  const has = (k: 'caster' | 'point') => shown.some((a) => (a.shape === 'burst') === (k === 'point'));
  return (
    <>
      {shown.map((a) => {
        // Wide lines are only drawn straight: the book has no diagram for them at an angle.
        const both = shown.length === 1 && (a.shape === 'cone' || (a.shape === 'line' && !a.width));
        return (
          <span key={areaLabel(a)} className="area-one">
            <b>{areaLabel(a)}</b>
            <span className="area-figs">
              <Figure grid={areaGrid(a, size)} caption={CAPTION[a.shape]} box={both ? 140 : box} />
              {both && <Figure grid={areaGrid(a, size, true)} caption="Diagonal" box={140} />}
            </span>
          </span>
        );
      })}
      <span className="area-key">
        <span>1 square = 5 feet</span>
        {has('caster') && <span><i className="key-caster" />Creature using it</span>}
        {has('point') && <span><i className="key-point" />Center corner</span>}
        {areas.length > MOST && <span>and {areas.length - MOST} more in the text</span>}
      </span>
    </>
  );
}

interface Spot { left: number; top: number; bottom: number }

/** The card, floating above its spot, or below when there is no room. It never catches the mouse. */
function Floating({ spot, areas }: { spot: Spot; areas: Area[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<{ left: number; top: number }>();
  useLayoutEffect(() => {
    const { width, height } = ref.current!.getBoundingClientRect();
    const gap = 8, w = document.documentElement.clientWidth, h = window.innerHeight;
    const above = spot.top - gap - height, below = spot.bottom + gap;
    const top = above >= gap ? above : below + height <= h - gap ? below : Math.max(gap, h - gap - height);
    setAt({ left: Math.max(gap, Math.min(spot.left - width / 2, w - gap - width)), top });
  }, [spot, areas]);
  return createPortal(
    <div ref={ref} className="area-card" role="tooltip" style={at ?? { left: 0, top: 0, visibility: 'hidden' }}><AreaCard areas={areas} /></div>,
    document.body,
  );
}

/** Opening and closing the card: after a short wait under the mouse; any press, scroll or Esc puts it away. */
function useCard() {
  /** A press on this doesn't put the card away: what was pressed decides. */
  const own = useRef<HTMLButtonElement>(null);
  const [spot, setSpot] = useState<Spot | null>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => {
    if (!spot) return;
    const close = () => setSpot(null);
    const press = (e: Event) => { if (!own.current?.contains(e.target as Node)) close(); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    document.addEventListener('pointerdown', press, true);
    document.addEventListener('scroll', close, true);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', press, true); document.removeEventListener('scroll', close, true); document.removeEventListener('keydown', esc); };
  }, [spot]);
  const hide = () => { window.clearTimeout(timer.current); setSpot(null); };
  const show = (next: Spot, wait = 0) => { window.clearTimeout(timer.current); if (wait) timer.current = window.setTimeout(() => setSpot(next), wait); else setSpot(next); };
  return { spot, own, show, hide, stopWaiting: () => window.clearTimeout(timer.current) };
}

/** Something with an area, usually its name in a list. Pointing at it with a mouse shows the area. */
export function AreaZone({ areas, className, children }: { areas: Area[]; className?: string; children: ReactNode }) {
  const { spot, show, hide, stopWaiting } = useCard();
  if (!areas.length) return <span className={className}>{children}</span>;
  const enter = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    const r = e.currentTarget.getBoundingClientRect();
    show({ left: e.clientX, top: r.top, bottom: r.bottom }, 150);
  };
  return (
    <span className={className} onPointerEnter={enter} onPointerLeave={hide} onPointerDown={stopWaiting}>
      {children}
      {spot && <Floating spot={spot} areas={areas} />}
    </span>
  );
}

/** Small sign after a name that it has an area to show. */
export function AreaMark({ areas }: { areas: Area[] }) {
  if (!areas.length) return null;
  const d = { burst: 'M8 2v12M2 8h12M4 4l8 8M12 4l-8 8', emanation: 'M8 2a6 6 0 1 0 .01 0M8 6.5a1.5 1.5 0 1 0 .01 0', cone: 'M8 14 2.5 4.5a8 8 0 0 1 11 0z', line: 'M2 10.5h12v-5H2z' }[areas[0].shape];
  return <svg className="area-mark" viewBox="0 0 16 16" role="img" aria-label={`Area: ${areas.map(areaLabel).join(', ')}`}><path d={d} /></svg>;
}

/** An area mentioned in text. Point at it or tap it. */
function AreaLink({ area, children }: { area: Area; children: ReactNode }) {
  const { spot, own, show, hide } = useCard();
  // With a mouse the card is already open when this is clicked, and stays; a second tap closes it.
  const mouse = useRef(false);
  const place = (el: Element, x?: number): Spot => {
    // Text can wrap: use the line that is pointed at.
    const r = el.getClientRects()[0] ?? el.getBoundingClientRect();
    const all = el.getBoundingClientRect();
    return { left: x ?? r.left + r.width / 2, top: all.top, bottom: all.bottom };
  };
  const click = (e: MouseEvent) => {
    e.stopPropagation();
    if (spot && !mouse.current) hide(); else show(place(e.currentTarget));
  };
  return (
    <button type="button" ref={own} className="area-link" onClick={click}
      onPointerDown={(e) => { mouse.current = e.pointerType === 'mouse'; }}
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') show(place(e.currentTarget, e.clientX), 150); }}
      onPointerLeave={(e) => { if (e.pointerType === 'mouse') hide(); }}>
      {children}{spot && <Floating spot={spot} areas={[area]} />}
    </button>
  );
}

/** Text already marked by markAreas(), with each area as something to point at. */
export const MarkedText = ({ text }: { text: string }) => <>{splitAreas(text).map((b, i) => (typeof b === 'string' ? b : <AreaLink key={i} area={b.area}>{b.label}</AreaLink>))}</>;

/** Plain text, with each area it mentions as something to point at. `field` is for a spell's Area line. */
export const AreaText = ({ text, field }: { text: string; field?: boolean }) => <MarkedText text={markAreas(text, field)} />;

/** A list of areas in words, each something to point at or tap ("Area 30-foot cone"). */
export const AreaList = ({ areas }: { areas: Area[] }) => <>{areas.map((a, i) => <span key={i}>{i > 0 && ', '}<AreaLink area={a}>{areaLabel(a)}</AreaLink></span>)}</>;
