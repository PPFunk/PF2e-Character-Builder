// GM Tools: a GM screen. Panels of quick rules for the game on screen, a search box over all of them plus every
// condition and action, and a "My screen" tab for the panels the GM picked. The content is in rules/gmscreen.ts.
import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { AccountButton } from './Account';
import { BackButton } from './Common';
import { DiceProvider, RollCheck } from './Dice';
import { LibraryText, NothingFound, Rows, Search, Source, actionRow, type Row } from './PlayerTools';
import type { HubInfo } from './Hub';
import { CREATURE_XP, MAX_LEVEL, MAX_PARTY, MIN_LEVEL, MIN_PARTY, THREATS, budgetFor } from './engine/encounters';
import { MAX_DC_LEVEL, MAX_SPELL_RANK, RARITIES, dcFor, difficulties, fallDamage, rarityAdjust, treasureFor, type Gravity } from './engine/gm';
import { useRemembered } from './remember';
import { actionLists } from './rules/actions';
import { gmTables, type GmTable } from './rules/gm-data';
import { GM_TABS, PINNED, gmPanels, panelText, type GmPanel, type GmPart, type GmTab } from './rules/gmscreen';
import { conditionsOf, type LibraryEntry } from './rules/library';
import { aonUrl, type SystemId } from './rules/sources';

interface Party { level: number; size: number }
type Tab = 'mine' | GmTab | 'conditions' | 'actions';
const TABS: { id: Tab; name: string }[] = [{ id: 'mine', name: 'My screen' }, ...GM_TABS, { id: 'conditions', name: 'Conditions' }, { id: 'actions', name: 'Actions' }];

const signed = (n: number) => (n < 0 ? `–${-n}` : `+${n}`);

export function GmScreen({ info, onBack, openCampaigns }: { info: HubInfo; onBack: () => void; openCampaigns: () => void }) {
  const { system } = info;
  const [tab, setTab] = useRemembered<Tab>(`gm-tab-${system}`, 'mine');
  const [pins, setPins] = useRemembered<string[]>(`gm-pins-${system}`, PINNED);
  const [party, setParty] = useRemembered<Party>(`gm-party-${system}`, { level: 1, size: 4 });
  const [q, setQ] = useState('');
  const query = useDeferredValue(q.trim().toLowerCase());
  const panels = useMemo(() => gmPanels(system), [system]);
  const conditions = useMemo(() => conditionsOf(system), [system]);
  const actions = useMemo(() => actionGroups(system), [system]);
  const draw = (list: GmPanel[]) => (
    <PanelGrid panels={list} render={(p) => (
      <Panel key={p.id} p={p} system={system} party={party} pinned={pins.includes(p.id)}
        onPin={() => setPins(pins.includes(p.id) ? pins.filter((x) => x !== p.id) : [...pins, p.id])} />
    )} />
  );
  const mine = pins.flatMap((id) => panels.find((p) => p.id === id) ?? []);
  return (
    <DiceProvider>
      <div className={`hub library gm-screen sys-${system}`}>
        <header className="hub-bar">
          <BackButton label="Back to the menu" onClick={onBack} />
          <div className="brand">{info.title}<small>GM Tools</small></div>
          <AccountButton />
        </header>
        <section>
          <h1 className="hub-title"><span>GM screen</span></h1>
          <div className="gm-top">
            <Search value={q} onChange={setQ} label="Search rules, conditions and actions" />
            <div className="gm-party">
              <Stepper label="Party level" value={party.level} min={MIN_LEVEL} max={MAX_LEVEL} onChange={(level) => setParty({ ...party, level })} />
              <Stepper label="Players" value={party.size} min={MIN_PARTY} max={MAX_PARTY} onChange={(size) => setParty({ ...party, size })} />
            </div>
          </div>
          <nav className="gm-tabs" aria-label="Parts of the GM screen">
            {TABS.map((t) => <button key={t.id} aria-current={!query && tab === t.id ? 'page' : undefined} onClick={() => { setQ(''); setTab(t.id); }}>{t.name}</button>)}
          </nav>
          {query ? <Results key={query} query={query} panels={panels} conditions={conditions} actions={actions} draw={draw} />
            : tab === 'conditions' ? <Rows rows={conditions.map(conditionRow)} />
            : tab === 'actions' ? actions.map((g) => <section key={g.title} className="gm-actions"><h2>{g.title}</h2><Rows rows={g.rows} /></section>)
            : tab === 'mine' ? <>
              <p className="gm-hint">Your quick panels. Tap ☆ on any panel to add it here, or ★ to take it off.
                {pins.join() !== PINNED.join() && <> <button className="link" onClick={() => setPins(PINNED)}>Put back the starting panels</button></>}</p>
              {mine.length ? draw(mine) : <p className="empty">Nothing here yet. Open another tab and tap ☆ on a panel.</p>}
            </>
            : draw(panels.filter((p) => p.tab === tab))}
          {!query && tab === 'rewards' && <p className="gm-hint">The encounter builder is inside each campaign. <button className="link" onClick={openCampaigns}>Go to campaigns</button></p>}
        </section>
      </div>
    </DiceProvider>
  );
}

// ---------- Search, conditions, actions ----------

export const conditionRow = (x: LibraryEntry): Row => ({
  id: x.id, name: x.name, sub: x.text.split(/(?<=[.!?])\s/)[0], body: () => <><LibraryText text={x.text} /><Source url={x.url} source={x.source} /></>,
});

function actionGroups(system: SystemId): { title: string; rows: Row[] }[] {
  const lists = actionLists(system === 'sf2e');
  const rows = (names: string[]) => [...names].sort((a, b) => a.localeCompare(b)).flatMap((n) => { const a = lists.byName.get(n); return a ? [actionRow(a)] : []; });
  return [
    { title: 'Basic actions', rows: rows(lists.basic) }, { title: 'Specialty actions', rows: rows(lists.specialty) },
    { title: 'Skill actions', rows: [...lists.skill].sort((a, b) => a.name.localeCompare(b.name)).flatMap((s) => {
      const a = lists.byName.get(s.name);
      return a ? [actionRow(a, `${s.trained ? 'Trained' : 'Untrained'} · ${s.skills.join(', ')}`)] : [];
    }) },
    { title: 'Exploration activities', rows: rows(lists.exploration) }, { title: 'Downtime activities', rows: rows(lists.downtime) },
  ];
}

/** Conditions and actions with the words in their name, then every panel that mentions them. */
function Results({ query, panels, conditions, actions, draw }: {
  query: string; panels: GmPanel[]; conditions: LibraryEntry[]; actions: { rows: Row[] }[]; draw: (list: GmPanel[]) => ReactNode;
}) {
  const words = query.split(/\s+/);
  const hit = (text: string) => { const t = text.toLowerCase(); return words.every((w) => t.includes(w)); };
  const rows = [
    ...conditions.filter((x) => hit(x.name)).map((x): Row => ({ ...conditionRow(x), right: <span className="flag">Condition</span> })),
    ...actions.flatMap((g) => g.rows).filter((r) => hit(r.name)).map((r): Row => ({ ...r, right: <span className="flag">Action</span> })),
  ];
  const found = panels.filter((p) => hit(panelText(p)));
  // Panels named after the search come before those that only mention it.
  const sorted = [...found.filter((p) => hit(p.title)), ...found.filter((p) => !hit(p.title))];
  return <>
    {rows.length > 0 && <div className="gm-found"><Rows rows={rows} /></div>}
    {sorted.length > 0 && draw(sorted)}
    {rows.length + sorted.length === 0 && <NothingFound />}
  </>;
}

// ---------- Panels ----------

const COLUMNS = ['(min-width: 1180px)', '(min-width: 740px)'];
const columnsNow = () => (matchMedia(COLUMNS[0]).matches ? 3 : matchMedia(COLUMNS[1]).matches ? 2 : 1);

/** Roughly how tall a panel is, in lines, to even out the columns. */
const height = (p: GmPanel) => 3 + p.parts.reduce((n, x) => n + ('facts' in x ? x.facts.length * 1.8 : 'table' in x ? x.table.rows.length + 1 : 'tool' in x ? 9 : 2), 0);

/** Panels in side-by-side columns. Each panel keeps its column, so opening something never makes the others jump sideways. */
function PanelGrid({ panels, render }: { panels: GmPanel[]; render: (p: GmPanel) => ReactNode }) {
  const [count, setCount] = useState(columnsNow);
  useEffect(() => {
    const lists = COLUMNS.map((c) => matchMedia(c));
    const update = () => setCount(columnsNow());
    lists.forEach((l) => l.addEventListener('change', update));
    return () => lists.forEach((l) => l.removeEventListener('change', update));
  }, []);
  const columns = Array.from({ length: count }, () => ({ height: 0, panels: [] as GmPanel[] }));
  for (const p of panels) {
    const shortest = columns.reduce((a, b) => (b.height < a.height ? b : a));
    shortest.panels.push(p);
    shortest.height += height(p);
  }
  return <div className="gm-grid" style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}>{columns.map((c, i) => <div key={i} className="gm-col">{c.panels.map(render)}</div>)}</div>;
}

export function Panel({ p, system, party, pinned, onPin }: { p: GmPanel; system: SystemId; party: Party; pinned?: boolean; /** Without it there is no star. */ onPin?: () => void }) {
  return (
    <article className="gm-panel">
      <header>
        <h2>{p.title}</h2>
        {onPin && <button className="gm-pin" aria-pressed={pinned} aria-label={pinned ? `Take ${p.title} off My screen` : `Add ${p.title} to My screen`} title={pinned ? 'Take off My screen' : 'Add to My screen'} onClick={onPin}>{pinned ? '★' : '☆'}</button>}
      </header>
      {p.parts.map((part, i) => <Part key={i} part={part} panel={p} system={system} party={party} />)}
      <p className="gm-source"><a href={aonUrl(p.url)} target="_blank" rel="noreferrer">Full rules</a></p>
    </article>
  );
}

function Part({ part, panel, system, party }: { part: GmPart; panel: GmPanel; system: SystemId; party: Party }) {
  if ('text' in part) return <p className="gm-note">{part.text}</p>;
  if ('table' in part) return <Table {...part.table} lit={part.byLevel ? String(party.level) : undefined} />;
  if ('facts' in part) return (
    <dl className="gm-facts">
      {part.facts.map((x) => (
        <div key={x.label}>
          <dt>{x.label}</dt>
          <dd>{x.dc ? <><RollCheck label={x.label} bonus={0} className="gm-roll" parts={[{ label: 'Flat check', value: `DC ${x.dc}` }]}>DC {x.dc}</RollCheck>{x.text.replace(/^DC \d+/, '')}</> : x.text}</dd>
        </div>
      ))}
    </dl>
  );
  switch (part.tool) {
    case 'dc': return <DcFinder key={party.level} system={system} level={party.level} />;
    case 'fall': return <FallTool system={system} name={panel.title} />;
    case 'budget': return <Budget size={party.size} />;
    case 'creatureXp': return <CreatureXp system={system} level={party.level} />;
    case 'treasure': return <Treasure system={system} party={party} />;
  }
}

function Table({ head, rows, lit }: Pick<GmTable, 'head' | 'rows'> & { lit?: string }) {
  // Several tables under each other (doors, then walls) repeat the heading's other columns.
  const heading = (r: string[]) => r.length > 1 && r.slice(1).join() === head.slice(1).join();
  return (
    <div className="lib-table"><table className={head.length > 5 ? 'wide' : undefined}>
      <thead><tr>{head.map((h, i) => <th key={i} scope="col">{h}</th>)}</tr></thead>
      <tbody>{rows.map((r, n) => (
        <tr key={n} className={r[0] === lit ? 'lit' : undefined}>
          {r.map((c, i) => (heading(r) ? <th key={i} scope="col">{c}</th> : <td key={i}>{c.replace(/–(?=\d)/g, '–\u2060')}</td>))}
        </tr>
      ))}</tbody>
    </table></div>
  );
}

// ---------- Tools ----------

function Stepper({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (n: number) => void }) {
  return (
    <div className="gm-stepper">
      <small>{label}</small>
      <span className="stepper">
        <button aria-label={`Lower ${label}`} disabled={value <= min} onClick={() => onChange(value - 1)}>−</button>
        <b aria-live="polite">{value}</b>
        <button aria-label={`Raise ${label}`} disabled={value >= max} onClick={() => onChange(value + 1)}>+</button>
      </span>
    </div>
  );
}

const Choice = ({ label, value, options, onChange }: { label: string; value: string; options: [value: string, label: string][]; onChange: (v: string) => void }) => (
  <label className="lib-pick"><small>{label}</small>
    <select className="text" value={value} onChange={(e) => onChange(e.target.value)}>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
  </label>
);

/** Starts at the party's level; the GM can then pick any level or spell rank. */
function DcFinder({ system, level }: { system: SystemId; level: number }) {
  const [of, setOf] = useState(`level ${level}`);
  const [difficulty, setDifficulty] = useState('');
  const [rarity, setRarity] = useState('Common');
  const [kind, n] = of.split(' ');
  return <>
    <div className="gm-answer"><small>DC</small><b aria-live="polite">{dcFor(system, kind as 'level' | 'rank', Number(n), difficulty, rarity)}</b></div>
    <div className="gm-choices">
      <Choice label="Level or spell rank" value={of} onChange={setOf} options={[
        ...Array.from({ length: MAX_DC_LEVEL + 1 }, (_, i): [string, string] => [`level ${i}`, `Level ${i}`]),
        ...Array.from({ length: MAX_SPELL_RANK }, (_, i): [string, string] => [`rank ${i + 1}`, `Spell rank ${i + 1}`]),
      ]} />
      <Choice label="Difficulty" value={difficulty} onChange={setDifficulty} options={[['', 'Normal'], ...difficulties(system).map((d): [string, string] => [d.name, `${d.name} (${signed(d.by)})`])]} />
      <Choice label="Rarity" value={rarity} onChange={setRarity} options={RARITIES.map((r) => { const by = rarityAdjust(system, r); return [r, by ? `${r} (${signed(by)})` : r]; })} />
    </div>
  </>;
}

function FallTool({ system, name }: { system: SystemId; name: string }) {
  const [feet, setFeet] = useState('30');
  const [softer, setSofter] = useState('0');
  const [gravity, setGravity] = useState<Gravity>('normal');
  const damage = fallDamage(Number(feet) || 0, Number(softer), gravity);
  return <>
    <div className="gm-answer"><small>Bludgeoning damage</small><b aria-live="polite">{damage}</b>{damage > 0 && <em>and lands prone</em>}</div>
    <div className="gm-choices">
      <label className="lib-pick"><small>Feet fallen</small><input className="text" type="number" inputMode="numeric" min={0} step={5} aria-label={`${name}: feet fallen`} value={feet} onChange={(e) => setFeet(e.target.value)} /></label>
      <Choice label="Landing" value={softer} onChange={setSofter} options={[['0', 'Hard ground'], ['20', 'Water or snow (20 ft)'], ['30', 'Dived in (30 ft)']]} />
      {system === 'sf2e' && <Choice label="Gravity" value={gravity} onChange={(g) => setGravity(g as Gravity)} options={[['normal', 'Normal'], ['high', 'High'], ['low', 'Low']]} />}
    </div>
    {softer !== '0' && <p className="gm-note">Water or snow can only soften the fall by as many feet as it is deep.</p>}
  </>;
}

function Budget({ size }: { size: number }) {
  return <>
    <Table head={['Threat', `XP for ${size} ${size === 1 ? 'player' : 'players'}`, 'Per player more or fewer']} rows={THREATS.map((t) => [t.name, `${budgetFor(t.id, size)}${t.id === 'trivial' ? ' or less' : ''}`, `±${t.perCharacter}`])} />
    <p className="gm-note">Spend the XP on creatures. See XP for creatures and hazards for what each one costs.</p>
  </>;
}

function CreatureXp({ system, level }: { system: SystemId; level: number }) {
  const roles = gmTables[system].budgetRoles.rows;
  return <>
    <Table head={['Level', 'Creature or complex hazard', 'Simple hazard', 'Role']} rows={CREATURE_XP.map((x, i) => ({ ...x, role: roles[i][2] })).filter((x) => level + x.diff >= -1).map((x) => [`${level + x.diff} (${x.diff ? signed(x.diff) : 'same'})`.replace(/^-/, '–'), `${x.xp} XP`, `${x.xp / 5} XP`, x.role])} />
    <p className="gm-note">For a level {level} party. Anything more than 4 levels lower gives no XP.</p>
  </>;
}

function Treasure({ system, party }: { system: SystemId; party: Party }) {
  const [all, setAll] = useState(false);
  const t = treasureFor(system, party.level, party.size);
  return <>
    <dl className="gm-facts">
      <div><dt>Total for 4 players</dt><dd>{t.total}</dd></div>
      <div><dt>Permanent items</dt><dd>{items(t.permanent)}</dd></div>
      <div><dt>Consumables</dt><dd>{items(t.consumables)}</dd></div>
      <div><dt>Currency</dt><dd>{t.currency}{t.extra && ` (${t.extra} of it for the extra players)`}</dd></div>
    </dl>
    <p className="gm-note">What the party should find while it is level {party.level}. <button className="link" aria-expanded={all} onClick={() => setAll(!all)}>{all ? 'Hide the other levels' : 'Show every level'}</button></p>
    {all && <Table {...gmTables[system].treasure} lit={String(party.level)} />}
  </>;
}
/** "2nd: 2, 1st: 3" as "2 of 2nd level, 3 of 1st level". */
const items = (text: string) => text.replace(/(\w+): (\d+)/g, '$2 of $1 level');
