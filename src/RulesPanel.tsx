// The rules panel beside the character sheet: look up a condition, action or rule without leaving the page.
// It shows only what players may know. GM-only pages (DCs by level, hazards, XP, treasure...) stay in GM Tools.
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ActionRow, actionSections, togglePin, type ActionEntry, type SheetData } from './App';
import { useReadOnly } from './Common';
import { conditionRow, Panel } from './GmScreen';
import { NothingFound, Rows, Search } from './PlayerTools';
import type { Choices } from './engine/character';
import { useRemembered } from './remember';
import { Icon } from './icons';
import { panelText } from './rules/gmscreen';
import { conditionsOf } from './rules/library';
import { PLAYER_TABS, playerPanels, type PlayerTab } from './rules/playerrules';
import { isSf } from './rules/sources';

type Tab = 'conditions' | 'actions' | PlayerTab;
const TABS: { id: Tab; name: string }[] = [{ id: 'conditions', name: 'Conditions' }, { id: 'actions', name: 'Your actions' }, ...PLAYER_TABS];
type P = { c: Choices; set: (p: Partial<Choices>) => void; s: SheetData };

export function RulesButton(props: P) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const close = () => { setOpen(false); button.current?.focus(); };
  return createPortal(<>
    <button ref={button} className={`rules-fab ${open ? 'on' : ''}`} aria-label={open ? 'Close the rules' : 'Look up a rule'} title="Look up a rule" aria-expanded={open} onClick={() => setOpen(!open)}><Icon name="book" size={26} /></button>
    {open && <RulesPanel {...props} onClose={close} />}
  </>, document.body);
}

function RulesPanel({ c, set, s, onClose }: P & { onClose: () => void }) {
  const system = isSf(c.sources) ? 'sf2e' : 'pf2e';
  const ro = useReadOnly();
  const [tab, setTab] = useRemembered<Tab>('rules-tab', 'conditions');
  const [q, setQ] = useState('');
  const query = useDeferredValue(q.trim().toLowerCase());
  const [openAction, setOpenAction] = useState<string | null>(null);
  const box = useRef<HTMLElement>(null), body = useRef<HTMLDivElement>(null);
  const conditions = useMemo(() => conditionsOf(system), [system]);
  const panels = useMemo(() => playerPanels(system), [system]);
  const sections = actionSections(c, s);
  const active = conditions.filter((x) => (c.effects?.[x.name.toLowerCase()] ?? 0) > 0);

  useEffect(() => { box.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => { body.current?.scrollTo(0, 0); }, [query, tab]);

  const actions = (rows: ActionEntry[]) => (
    <div className="feat-list flat">{rows.map((e) => <ActionRow key={e.key} c={c} e={e} open={openAction === e.key} onToggle={() => setOpenAction(openAction === e.key ? null : e.key)}
      pinned={(c.pinnedActions ?? []).includes(e.key)} onPin={ro ? undefined : () => togglePin(c, set, e.key)} />)}</div>
  );
  const draw = (list: typeof panels) => <div className="gm-col">{list.map((p) => <Panel key={p.id} p={p} system={system} party={{ level: c.level, size: 4 }} />)}</div>;

  const results = () => {
    const words = query.split(/\s+/);
    const hit = (text: string) => { const t = text.toLowerCase(); return words.every((w) => t.includes(w)); };
    const conds = conditions.filter((x) => hit(x.name));
    const acts = sections.flatMap((x) => x.rows).filter((e, i, all) => hit(e.a.name) && all.findIndex((y) => y.key === e.key) === i);
    const rules = panels.filter((p) => hit(panelText(p))).sort((a, b) => Number(hit(b.title)) - Number(hit(a.title)));
    if (!conds.length && !acts.length && !rules.length) return <NothingFound onClear={() => setQ('')} />;
    return <>
      {conds.length > 0 && <><h3>Conditions</h3><Rows rows={conds.map(conditionRow)} /></>}
      {acts.length > 0 && <><h3>Your actions</h3>{actions(acts)}</>}
      {rules.length > 0 && <><h3>Rules</h3>{draw(rules)}</>}
    </>;
  };

  return (
    <aside ref={box} className="rules-drawer" aria-label="Rules" tabIndex={-1}
      onKeyDown={(e) => { if (e.key === 'Escape' && !e.defaultPrevented && !box.current?.querySelector('.trait-wrap.open')) { e.stopPropagation(); onClose(); } }}>
      <header>
        <h2>Rules</h2>
        <button className="x" aria-label="Close the rules" onClick={onClose}>×</button>
        <Search value={q} onChange={setQ} label="Search conditions, actions and rules" />
      </header>
      <nav className="gm-tabs" aria-label="Kinds of rules">
        {TABS.map((t) => <button key={t.id} aria-current={!query && tab === t.id ? 'page' : undefined} onClick={(e) => { setQ(''); setTab(t.id); e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'center' }); }}>{t.name}</button>)}
      </nav>
      <div ref={body} className="rules-body">
        {query ? results()
          : tab === 'conditions' ? <>
            {active.length > 0 && <><h3>On you now</h3><Rows rows={active.map((x) => ({ ...conditionRow(x), name: (c.effects![x.name.toLowerCase()] > 1 || /value/i.test(x.text)) ? `${x.name} ${c.effects![x.name.toLowerCase()]}` : x.name }))} /><h3>All conditions</h3></>}
            <Rows rows={conditions.map(conditionRow)} />
          </>
          : tab === 'actions' ? sections.map((x) => <section key={x.id}><h3>{x.title}</h3>{actions(x.rows)}</section>)
          : draw(panels.filter((p) => p.playerTab === tab))}
      </div>
    </aside>
  );
}
