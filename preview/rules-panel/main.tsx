// Preview of the rules panel: a few finished characters with the panel's button on their sheet.
import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { SheetHead, SheetStep, SheetTop } from '../../src/App';
import { DiceProvider } from '../../src/Dice';
import type { Choices } from '../../src/engine/character';
import { Icon } from '../../src/icons';
import { setActiveSystem } from '../../src/rules/sources';
import { useWindowKeys } from '../../src/windowKeys';
import { className, isStarfinder, sample } from '../class-tabs/samples';
import '../../src/App.css';
import '../class-tabs/preview.css';

const IDS = ['inventor', 'champion', 'wizard', 'thaumaturge', 'soldier'];
/** Each starts with a condition or two, so "On you now" has something in it. */
const start = (id: string): Choices => { const c = sample(id); return { ...c, effects: { ...c.effects, frightened: 2, prone: 1 } }; };

function Preview() {
  const [id, setId] = useState(IDS[0]);
  const [all, setAll] = useState<Record<string, Choices>>({});
  const c = all[id] ?? start(id);
  useWindowKeys();
  setActiveSystem(isStarfinder(id) ? 'sf2e' : 'pf2e');
  const set = (patch: Partial<Choices>) => setAll((prev) => ({ ...prev, [id]: { ...(prev[id] ?? start(id)), ...patch } }));
  return (
    <DiceProvider>
      <div className="sheet-page">
        <div className="pv-bar">
          <div className="pv-head"><b>Rules panel preview</b><span className="pv-pos" /><button onClick={() => document.querySelector<HTMLElement>('.rules-fab')?.click()}>Open or close the rules</button></div>
          <nav className="pv-list" aria-label="Pick a character"><span className="pv-group">{IDS.map((x) => (
            <button key={x} className={x === id ? 'on' : ''} aria-pressed={x === id} onClick={() => setId(x)}><Icon name={x} size={18} /><span>{className(x)}<em>{isStarfinder(x) ? 'Starfinder' : 'Pathfinder'}</em></span></button>))}</span></nav>
        </div>
        <SheetTop><SheetHead c={c} set={set} /></SheetTop>
        <main className="panel"><div className="panel-inner"><SheetStep key={id} c={c} set={set} problems={[]} goTo={() => { /* no builder here */ }} /></div></main>
      </div>
    </DiceProvider>
  );
}
createRoot(document.getElementById('root')!).render(<StrictMode><Preview /></StrictMode>);
