import { createContext, useContext, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { rollCheck, rollCustom, rollDamage, rollTerms } from './engine/dice';
import type { BreakdownLine, DiceTerm, RollResult } from './engine/dice';
import { Icon } from './icons';

type Roller = (r: RollResult | null) => void;
const DiceCtx = createContext<Roller | null>(null);

const fmt = (n: number) => (n >= 0 ? `+${n}` : `${n}`);

type Shown = RollResult & { id: number; leaving: boolean };
type Tumble = { id: number; dice: { sides: number; value: number }[]; leaving?: boolean };

const LAND_MS = 750; // how long the dice tumble before the result shows
const STAY_MS = 4000; // how long a result stays before it fades
const FADE_MS = 450;

/** Wraps a page with things to roll (character sheet, encounters, NPCs): rolls dice on screen, stacks the results, and holds the custom dice button. */
export function DiceProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Shown[]>([]);
  const [tumble, setTumble] = useState<Tumble | null>(null);
  const [trayOpen, setTrayOpen] = useState(false);
  const timers = useRef<number[]>([]);
  const later = (fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)); };
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const dismiss = (id: number) => {
    setItems((list) => list.map((x) => (x.id === id ? { ...x, leaving: true } : x)));
    later(() => setItems((list) => list.filter((x) => x.id !== id)), FADE_MS);
  };
  const show: Roller = (r) => {
    if (!r) return;
    const id = Date.now() + Math.random();
    const dice = r.parts.flatMap((p) => p.dice.flatMap((g) => g.rolls.map((value) => ({ sides: g.sides, value })))).slice(0, 8);
    setTumble({ id, dice });
    later(() => {
      setItems((list) => [...list, { ...r, id, leaving: false }].slice(-5));
      later(() => dismiss(id), r.breakdown?.length ? STAY_MS + 3000 : STAY_MS); // a little longer to read the math
      // The dice stay where they landed for as long as the result shows, then fade.
      later(() => setTumble((t) => (t?.id === id ? { ...t, leaving: true } : t)), STAY_MS);
      later(() => setTumble((t) => (t?.id === id ? null : t)), STAY_MS + FADE_MS);
    }, LAND_MS);
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setItems([]); setTumble(null); setTrayOpen(false); } };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);
  return (
    <DiceCtx.Provider value={show}>
      {children}
      {tumble && <DiceTumble key={tumble.id} dice={tumble.dice} leaving={Boolean(tumble.leaving)} />}
      <div className="dice-stack">
        {items.map((r) => (
          <div key={r.id} className={`roll-slot ${r.leaving ? 'leaving' : ''}`}><div><RollCard r={r} onClose={() => dismiss(r.id)} /></div></div>
        ))}
        {trayOpen && <DiceTray onRoll={show} onClose={() => setTrayOpen(false)} />}
      </div>
      <button className={`dice-fab ${trayOpen ? 'on' : ''}`} aria-label="Roll custom dice" title="Roll custom dice" onClick={() => setTrayOpen((o) => !o)}>
        <Icon name="emblemPf2e" size={30} />
      </button>
    </DiceCtx.Provider>
  );
}

/** The outline of each kind of die, drawn in a 100 x 100 box. */
const SHAPES: Record<number, string> = {
  4: '50,6 96,90 4,90',
  6: '12,12 88,12 88,88 12,88',
  8: '50,4 96,50 50,96 4,50',
  10: '50,4 94,42 50,96 6,42',
  12: '50,4 95,36 78,92 22,92 5,36',
  20: '50,3 93,27 93,73 50,97 7,73 7,27',
  100: '50,4 94,42 50,96 6,42',
};

function DieShape({ sides, value, landed }: { sides: number; value: number; landed: boolean }) {
  return (
    <svg viewBox="0 0 100 100" className="die-svg" aria-hidden="true">
      <polygon points={SHAPES[sides] ?? SHAPES[6]} className="die-face" />
      {sides === 20 && <polyline points="50,22 78,66 22,66 50,22" className="die-edge" />}
      <text x="50" y={sides === 4 ? 70 : 54} className={`die-num ${landed ? 'landed' : ''} ${landed && value === sides ? 'max' : ''} ${landed && value === 1 ? 'min' : ''}`}>{value}</text>
      <text x="50" y="88" className="die-kind">{sides === 4 ? '' : `d${sides}`}</text>
    </svg>
  );
}

/** Dice tumbling across the screen, showing random faces until they land on the real roll. */
function DiceTumble({ dice, leaving }: { dice: { sides: number; value: number }[]; leaving: boolean }) {
  const [faces, setFaces] = useState(() => dice.map((d) => d.value));
  const [landed, setLanded] = useState(false);
  const [paths] = useState(() => {
    const w = window.innerWidth / 2, h = window.innerHeight / 2;
    const rand = (a: number, b: number) => a + Math.random() * (b - a);
    return dice.map((_, i) => {
      // Thrown in from a random edge of the screen...
      const side = Math.floor(Math.random() * 4);
      const start = side === 0 ? [-w - 120, rand(-h, h)] : side === 1 ? [w + 120, rand(-h, h)] : side === 2 ? [rand(-w, w), -h - 120] : [rand(-w, w), h + 120];
      // ...landing somewhere random, then floating to its place in a row in the middle.
      const land = [rand(-w + 70, w - 70), rand(-h + 90, h - 90)];
      return {
        x: (i - (dice.length - 1) / 2) * Math.min(88, (window.innerWidth - 90) / Math.max(1, dice.length)),
        y: 0,
        sx: start[0], sy: start[1], lx: land[0], ly: land[1],
        // Whole turns only, so every die comes to rest with its number upright.
        spin: (Math.random() < 0.5 ? -1 : 1) * 360 * (2 + Math.floor(Math.random() * 2)),
        bob: 2 + Math.random() * 0.8,
        // Each die lands tipped over, waits half a second, then turns upright.
        tilt: (Math.random() < 0.5 ? -1 : 1) * (25 + Math.random() * 30),
        delay: i * 40,
      };
    });
  });
  useEffect(() => {
    const t = window.setInterval(() => setFaces(dice.map((d) => 1 + Math.floor(Math.random() * d.sides))), 70);
    const stop = window.setTimeout(() => { clearInterval(t); setFaces(dice.map((d) => d.value)); setLanded(true); }, 480);
    return () => { clearInterval(t); clearTimeout(stop); };
  }, [dice]);
  return (
    <div className={`dice-tumble ${leaving ? 'leaving' : ''}`} aria-hidden="true">
      {dice.map((d, i) => (
        <div key={i} className="tumble-die" style={{ '--x': `${paths[i].x}px`, '--y': `${paths[i].y}px`, '--sx': `${paths[i].sx}px`, '--sy': `${paths[i].sy}px`, '--lx': `${paths[i].lx}px`, '--ly': `${paths[i].ly}px`, '--spin': `${paths[i].spin}deg`, '--bob': `${paths[i].bob}s`, '--tilt': `${paths[i].tilt}deg`, '--delay': `${paths[i].delay}ms` } as React.CSSProperties}>
          <div className={`float-die ${landed ? 'landed' : ''} ${landed && d.sides === 20 && d.value === 20 ? 'nat20' : ''} ${landed && d.sides === 20 && d.value === 1 ? 'nat1' : ''}`}>
            <DieShape sides={d.sides} value={faces[i]} landed={landed} />
          </div>
        </div>
      ))}
    </div>
  );
}

/** A number on the sheet that rolls when tapped. Outside a sheet it's plain text. */
export function RollCheck({ label, bonus, children, className = '', parts }: { label: string; bonus: number; children?: ReactNode; className?: string; parts?: BreakdownLine[] }) {
  const roll = useContext(DiceCtx);
  if (!roll) return <>{children ?? fmt(bonus)}</>;
  return <button className={`roll ${className}`} title={`Roll ${label}: d20 ${fmt(bonus)}`} onClick={() => roll({ ...rollCheck(label, bonus), breakdown: parts })}>{children ?? fmt(bonus)}</button>;
}

export function RollDamage({ label, text, className = '', children, title, parts }: { label: string; text: string; className?: string; children?: ReactNode; title?: string; parts?: BreakdownLine[] }) {
  const roll = useContext(DiceCtx);
  if (!roll || !/\d+d\d+/.test(text)) return <>{children ?? text}</>;
  return <button className={`roll roll-dmg ${className}`} title={title ?? `Roll ${label}`} onClick={() => { const r = rollDamage(label, text); if (r) roll({ ...r, breakdown: parts }); }}>{children ?? text}</button>;
}

/** Dice from a stat block. Dice that aren't damage ("1d4 rounds") roll without the critical hit note. */
export function RollTerms({ label, terms, damage, className = '', children, parts }: { label: string; terms: DiceTerm[]; damage: boolean; className?: string; children: ReactNode; parts?: BreakdownLine[] }) {
  const roll = useContext(DiceCtx);
  if (!roll) return <>{children}</>;
  return <button className={`roll roll-dmg ${className}`} title={`Roll ${label}`} onClick={() => roll({ ...rollTerms(label, terms, damage ? 'damage' : 'custom'), breakdown: parts })}>{children}</button>;
}

function Dice({ r }: { r: RollResult }) {
  return (
    <span className="roll-dice">
      {r.parts.map((p, i) => (
        <span key={i} className="roll-part">
          {i > 0 && p.dice.length > 0 && <span className="roll-op">+</span>}
          {p.dice.flatMap((g) => g.rolls.map((v, k) => (
            <span key={`${g.sides}-${k}`} className={`die d${g.sides} ${v === g.sides ? 'max' : ''} ${v === 1 ? 'min' : ''}`} title={`d${g.sides}`}>{v}</span>
          )))}
          {p.mod !== 0 && <span className="roll-mod">{fmt(p.mod)}</span>}
          {p.type && <span className="roll-type">{p.type}</span>}
        </span>
      ))}
    </span>
  );
}

function RollCard({ r, onClose }: { r: RollResult; onClose: () => void }) {
  const nat = r.natural === 20 ? 'Natural 20!' : r.natural === 1 ? 'Natural 1' : null;
  return (
    <div className={`roll-card ${r.natural === 20 ? 'crit' : r.natural === 1 ? 'fumble' : ''}`} role="status" aria-live="polite">
      <div className="roll-head"><b>{r.label}</b><button className="x" aria-label="Close" onClick={onClose}>×</button></div>
      <div className="roll-body">
        <span className={`roll-total ${r.natural === 20 ? 'crit' : r.natural === 1 ? 'fumble' : ''}`}>{r.total}</span>
        <Dice r={r} />
      </div>
      {r.breakdown && r.breakdown.length > 0 && (
        <div className="roll-breakdown">{r.breakdown.map((b, i) => <span key={i}><em>{b.label}</em>{b.value && <b>{b.value}</b>}</span>)}</div>
      )}
      {nat && <div className={`roll-note ${r.natural === 20 ? 'crit' : 'fumble'}`}>{nat}</div>}
      {r.kind === 'damage' && <div className="roll-note">Critical hit: double it for <b>{r.total * 2}</b></div>}
    </div>
  );
}

const SIDES = [4, 6, 8, 10, 12, 20, 100];

/** Roll any number of any die, plus a modifier. Opened by the round button in the bottom right. */
function DiceTray({ onRoll, onClose }: { onRoll: Roller; onClose: () => void }) {
  const [count, setCount] = useState(1);
  const [sides, setSides] = useState(20);
  const [mod, setMod] = useState(0);
  return (
    <div className="dice-tray" role="dialog" aria-label="Roll dice">
      <div className="roll-head"><b>Roll dice</b><button className="x" aria-label="Close" onClick={onClose}>×</button></div>
      <div className="tray-row">
        <span className="tray-label">How many</span>
        <span className="stepper">
          <button aria-label="Fewer dice" onClick={() => setCount((n) => Math.max(1, n - 1))}>−</button>
          <b>{count}</b>
          <button aria-label="More dice" onClick={() => setCount((n) => Math.min(40, n + 1))}>+</button>
        </span>
      </div>
      <div className="tray-sides">
        {SIDES.map((s) => <button key={s} className={s === sides ? 'on' : ''} onClick={() => setSides(s)}>d{s}</button>)}
      </div>
      <div className="tray-row">
        <span className="tray-label">Add or subtract</span>
        <span className="stepper">
          <button aria-label="Lower modifier" onClick={() => setMod((n) => Math.max(-50, n - 1))}>−</button>
          <b>{fmt(mod)}</b>
          <button aria-label="Raise modifier" onClick={() => setMod((n) => Math.min(50, n + 1))}>+</button>
        </span>
      </div>
      <button className="tray-go" onClick={() => onRoll(rollCustom(count, sides, mod))}>Roll {count}d{sides}{mod ? fmt(mod) : ''}</button>
    </div>
  );
}
