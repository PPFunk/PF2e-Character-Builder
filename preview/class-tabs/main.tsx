// Preview of the class tabs: pick a class, get a finished character of it with its own tab open.
import { StrictMode, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { SheetHead, SheetStep, SheetTop } from '../../src/App';
import { CLASS_TABS } from '../../src/ClassTab';
import { DiceProvider } from '../../src/Dice';
import type { Choices } from '../../src/engine/character';
import { Icon } from '../../src/icons';
import { setActiveSystem } from '../../src/rules/sources';
import { CLASS_IDS, className, isStarfinder, sample } from './samples';
import '../../src/App.css';
import './preview.css';

const GROUPS = [['Pathfinder', CLASS_IDS.filter((id) => !isStarfinder(id)).sort()], ['Starfinder', CLASS_IDS.filter(isStarfinder).sort()]] as const;
const ALL = GROUPS.flatMap(([, ids]) => ids);

function Preview() {
  const [id, setId] = useState(() => (ALL.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'animist'));
  // Each character keeps what you changed while you look at the others.
  const [all, setAll] = useState<Record<string, Choices>>({});
  const bar = useRef<HTMLElement>(null);
  const c = all[id] ?? sample(id);
  setActiveSystem(isStarfinder(id) ? 'sf2e' : 'pf2e');
  const set = (patch: Partial<Choices>) => setAll((prev) => ({ ...prev, [id]: { ...(prev[id] ?? sample(id)), ...patch } }));
  const go = (next: string) => { setId(next); try { history.replaceState(null, '', `#${next}`); } catch { /* a preview window may not allow it */ } window.scrollTo(0, 0); };
  useEffect(() => { bar.current?.querySelector('.on')?.scrollIntoView({ block: 'nearest', inline: 'center' }); }, [id]);
  const at = ALL.indexOf(id), step = (n: number) => go(ALL[(at + n + ALL.length) % ALL.length]);
  return (
    <DiceProvider>
      <div className="pv-bar">
        <div className="pv-head"><b>Class tabs preview</b><span className="pv-pos">{at + 1} of {ALL.length}</span><button onClick={() => step(-1)}>‹ Previous</button><button onClick={() => step(1)}>Next ›</button></div>
        <nav ref={bar} className="pv-list" aria-label="Pick a class">{GROUPS.map(([game, ids]) => <span key={game} className="pv-group"><small>{game}</small>{ids.map((x) => (
          <button key={x} className={x === id ? 'on' : ''} aria-pressed={x === id} onClick={() => go(x)}><Icon name={x} size={18} /><span>{className(x)}<em>{CLASS_TABS[x].name}</em></span></button>))}</span>)}</nav>
      </div>
      <div className="sheet-page">
        <SheetTop><SheetHead c={c} set={set} /></SheetTop>
        <main className="panel"><div className="panel-inner">
          <SheetStep key={id} c={c} set={set} problems={[]} goTo={() => { /* no builder here */ }} startTab="Class" />
          <p className="pv-note">Alchemists already have their Alchemy tab. Bards, clerics, druids, fighters and rogues get no tab of their own: what they keep track of is already on Combat and Spells.</p>
        </div></main>
      </div>
    </DiceProvider>
  );
}
createRoot(document.getElementById('root')!).render(<StrictMode><Preview /></StrictMode>);
