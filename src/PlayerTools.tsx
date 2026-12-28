// Player Tools: the core books' player content to browse, sorted like the books. Nothing here changes a character.
import { useDeferredValue, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { ACTION_GLYPH, ActionText, actionGlyph, costLabel } from './ActionChoices';
import { FeatDetail, GrantedFeatNames, RulesText, SpellDetail, TileGrid, TraitTag, VersionBody, itemPrice, itemStats } from './App';
import { AccountButton } from './Account';
import { DeityCard } from './Deity';
import { emptyChoices } from './engine/character';
import { BackButton } from './Common';
import type { HubInfo } from './Hub';
import { Icon } from './icons';
import { PLAYER_SECTIONS, type PlayerSection } from './playerSections';
import { actionLists } from './rules/actions';
import { classFeatures } from './rules/all';
import { PACK_CONTENTS, bulkText, coins } from './rules/equipment';
import { ancestryLore, skillText } from './rules/library-data';
import {
  NO_FILTERS, SECTIONS, ancestriesOf, archetypesOf, backgroundsOf, classesOf, conditionsOf, domainsOf, equipmentOf, faithsOf, featSkills, featsWithTrait, filtering, generalFeats, godsOf, heritageGroups,
  matches, nameHit, spellsOf, tagsOf, typeOfSection, type Filterable, type Filters, type ItemVersion, type LibraryItem, type LibrarySpell,
} from './rules/library';
import { backgroundFeat, backgroundFeats, heritagesFor } from './rules/pf2e';
import { SOURCE_BOOKS, aonUrl, booksFor, type SystemId } from './rules/sources';
import type { DomainDef } from './rules/deities';
import type { ActionDef } from './rules/pf2e-actions';
import { subclassGroups } from './rules/subclasses';
import { ATTRIBUTE_NAMES, RANK_NAMES, skillsFor, type Ancestry, type Background, type ClassDef, type FeatDef, type Heritage } from './rules/types';
import { AreaList, AreaMark, AreaText, AreaZone } from './AreaShapes';
import { areasIn, itemAreas, spellAreas, weaponAreas } from './engine/areas';
import type { Area } from './engine/areas';

type Open = (section?: PlayerSection, entry?: string) => void;

/** The Player Tools menu, one of its sections, or one ancestry or class. */
export function PlayerTools({ info, section, entry, onBack, open }: { info: HubInfo; section?: PlayerSection; entry?: string; onBack: () => void; open: Open }) {
  const { system } = info;
  const ancestry = section === 'ancestries' ? ancestriesOf(system).find((a) => a.id === entry) : undefined;
  const cls = section === 'classes' ? classesOf(system).find((c) => c.id === entry) : undefined;
  const back = ancestry || cls ? () => open(section) : section ? () => open() : onBack;
  const backLabel = ancestry ? 'Back to ancestries' : cls ? 'Back to classes' : section ? 'Back to Player Tools' : 'Back to the menu';
  return (
    <div className={`hub library sys-${system}`}>
      <header className="hub-bar">
        <BackButton label={backLabel} onClick={back} />
        <div className="brand">{info.title}<small>Player Tools</small></div>
        <AccountButton />
      </header>
      {!section && (
        <section>
          <h2 className="hub-title"><span>Player Tools</span></h2>
          <p className="lib-intro">Everything for players from {listNames(booksFor(system).filter((b) => b.loaded).map((b) => b.name))}, in the order of the books.</p>
          <div className="campaign-grid">
            {PLAYER_SECTIONS.map((s) => (
              <button key={s.id} className="campaign-card" onClick={() => open(s.id)}>
                <span className="campaign-card-icon"><Icon name={s.icon} size={30} /></span>
                <span className="campaign-card-text"><span className="campaign-card-name">{s.name}</span><span className="campaign-card-desc">{s.text}</span></span>
              </button>
            ))}
          </div>
        </section>
      )}
      {ancestry ? <AncestryPage key={ancestry.id} a={ancestry} system={system} />
        : cls ? <ClassPage key={cls.id} cls={cls} system={system} />
        : section && (
          <section>
            <h2 className="hub-title"><span>{PLAYER_SECTIONS.find((s) => s.id === section)!.name}</span></h2>
            {section === 'ancestries' && <TileGrid items={ancestriesOf(system)} selected={null} onPick={(id) => open('ancestries', id)} />}
            {section === 'classes' && <TileGrid items={classesOf(system)} selected={null} onPick={(id) => open('classes', id)} />}
            {section === 'heritages' && <HeritagesSection system={system} />}
            {section === 'backgrounds' && <BackgroundsSection system={system} />}
            {section === 'feats' && <FeatsSection system={system} />}
            {section === 'skills' && <SkillsSection system={system} />}
            {section === 'deities' && <DeitiesSection system={system} />}
            {section === 'conditions' && <ConditionsSection system={system} />}
            {section === 'equipment' && <EquipmentSection system={system} />}
            {section === 'spells' && <SpellsSection system={system} />}
          </section>
        )}
    </div>
  );
}

const listNames = (names: string[]) => (names.length > 2 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names.join(' and '));
const bookName = (source: string | undefined) => SOURCE_BOOKS.find((b) => b.id === (source ?? 'player-core'))?.name;

// ---------- Shared pieces ----------

/** A line that opens to show its text, like the lists in the character builder. */
export interface Row { id: string; name: string; badge?: ReactNode; badgeTitle?: string; act?: string; sub?: ReactNode; right?: ReactNode; rarity?: string; /** Shown on a grid when the row is pointed at. */ areas?: Area[]; /** Only show the sign that there is an area, not the shape itself (spells: that is on the Area line inside). */ markOnly?: boolean; body: () => ReactNode }

export function Rows({ rows }: { rows: Row[] }) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <div className="feat-list flat">
      {rows.map((r) => (
        <div key={r.id} className={`feat ${open === r.id ? 'open' : ''}`}>
          <button className="feat-row" aria-expanded={open === r.id} onClick={() => setOpen(open === r.id ? null : r.id)}>
            {r.badge !== undefined && <span className="feat-lvl" title={r.badgeTitle}>{r.badge}</span>}
            <AreaZone className="feat-name" areas={r.markOnly ? [] : r.areas ?? []}>{r.name}{r.act && <span className="act" title={r.act}>{actionGlyph(r.act)}</span>}<AreaMark areas={r.areas ?? []} />{r.sub && <small className="row-sub lib-sub">{r.sub}</small>}</AreaZone>
            {r.rarity && r.rarity !== 'common' && <span className="flag rare-flag">{r.rarity}</span>}
            {r.right}
          </button>
          {open === r.id && <div className="feat-detail">{r.body()}</div>}
        </div>
      ))}
    </div>
  );
}

/** Headings that fold their rows away. `startOpen` is how they begin; tapping a heading flips it. */
function Folds({ groups, startOpen = false }: { groups: { id: string; title: string; count?: number; content: () => ReactNode }[]; startOpen?: boolean }) {
  const [flipped, setFlipped] = useState<string[]>([]);
  return (
    <div className="lib-folds">
      {groups.map((g) => {
        const isOpen = flipped.includes(g.id) !== startOpen;
        return (
          <section key={g.id} className="lib-fold">
            <h3><button aria-expanded={isOpen} onClick={() => setFlipped(flipped.includes(g.id) ? flipped.filter((x) => x !== g.id) : [...flipped, g.id])}>
              <span className="lib-arrow" aria-hidden="true">{isOpen ? '▾' : '▸'}</span><span>{g.title}</span>{g.count !== undefined && <small>{g.count}</small>}
            </button></h3>
            {isOpen && g.content()}
          </section>
        );
      })}
    </div>
  );
}

const inline = (text: string) => text.split(/(\*\*[^*]+\*\*|\[\[[^\]]+\]\])/).map((part, i) =>
  part.startsWith('**') ? <b key={i}>{part.slice(2, -2)}</b> : part.startsWith('[[') ? <span key={i} className="act">{ACTION_GLYPH[part.slice(2, -2)] ?? part.slice(2, -2)}</span> : <AreaText key={i} text={part} />);

/** Text from library-data.ts: "## " headings, "• " bullets and "| " table rows. */
export function LibraryText({ text }: { text: string }) {
  const out: ReactNode[] = [];
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.startsWith('| ')) {
      const rows: string[][] = [];
      while (lines[i]?.startsWith('| ')) rows.push(lines[i++].slice(2).split(' | '));
      i--;
      const width = Math.max(...rows.map((r) => r.length));
      out.push(<div key={i} className="lib-table"><table><tbody>{rows.map((r, n) => <tr key={n}>{r.map((cell, k) => {
        const span = k === r.length - 1 && r.length < width ? width - k : undefined;
        return n === 0 || r.length === 1 ? <th key={k} colSpan={span}>{cell}</th> : <td key={k} colSpan={span}>{cell}</td>;
      })}</tr>)}</tbody></table></div>);
    } else if (line.startsWith('## ')) out.push(<h4 key={i}>{line.slice(3)}</h4>);
    else if (line) out.push(<p key={i} className={line.startsWith('• ') ? 'bullet' : undefined}>{inline(line)}</p>);
  }
  return <div className="lib-text">{out}</div>;
}

export const Source = ({ url, source }: { url?: string; source?: string }) => (
  <p className="small lib-source">{bookName(source)}{url && <> · <a href={aonUrl(url)} target="_blank" rel="noreferrer">Full rules on Archives of Nethys</a></>}</p>
);

const Traits = ({ traits, rarity }: { traits: string[]; rarity: string }) => (traits.length > 0 || rarity !== 'common') && (
  <div className="traits">{rarity !== 'common' && <TraitTag name={rarity} rare />}{traits.map((t) => <TraitTag key={t} name={t} />)}</div>
);

function Facts({ facts }: { facts: [icon: string, label: string, value: string][] }) {
  return (
    <div className="features">
      {facts.map(([icon, label, value]) => (
        <div key={label} className="feature"><span className="ring small"><Icon name={icon} size={20} /></span><span><small>{label}</small>{value}</span></div>
      ))}
    </div>
  );
}

const featRow = (f: FeatDef): Row => ({
  id: f.id, name: f.name, badge: f.level, badgeTitle: `Level ${f.level}`, act: f.actions, rarity: f.rarity.toLowerCase(), sub: f.prerequisites && `Needs ${f.prerequisites}`,
  areas: areasIn(f.text),
  body: () => <><FeatDetail f={f} pre={{ status: 'met', unmet: [], unknown: [] }} /><Source url={f.url} source={f.source} /></>,
});

const heritageRow = (h: Heritage, system: SystemId): Row => ({
  id: h.id, name: h.name, rarity: h.rarity,
  body: () => {
    const own = h.ancestryId === 'versatile' ? featsWithTrait(system, h.name) : [];
    const lore = ancestryLore[h.id];
    return <>
      <RulesText text={h.summary} />
      {lore && <Folds groups={[{ id: 'lore', title: `About ${h.name}`, content: () => <LibraryText text={lore.story} /> }]} />}
      {own.length > 0 && <Folds groups={[{ id: 'feats', title: `${h.name} feats`, count: own.length, content: () => <Rows rows={own.map(featRow)} /> }]} />}
      <Source source={h.source} url={lore?.url} />
    </>;
  },
});

// ---------- Ancestries, heritages, backgrounds ----------

function AncestryPage({ a, system }: { a: Ancestry; system: SystemId }) {
  const lore = ancestryLore[a.id];
  const own = [...heritagesFor(a.id)].sort((x, y) => x.name.localeCompare(y.name));
  const feats = featsWithTrait(system, a.name);
  return (
    <article>
      <div className="lib-head"><span className="campaign-icon"><Icon name={a.id} size={48} /></span><h1>{a.name}</h1></div>
      <Facts facts={[
        ['hp', 'Hit Points', a.varies?.hp ?? `${a.hp}`], ['size', 'Size', a.varies?.size ?? a.size], ['speed', 'Speed', a.varies ? a.varies.speed.charAt(0).toUpperCase() + a.varies.speed.slice(1) : [`${a.speed} feet`, ...(a.movement ?? [])].join(', ')],
        ['boosts', 'Attribute boosts', a.boosts.map((b) => (b === 'free' ? 'Free' : ATTRIBUTE_NAMES[b])).join(', ')],
        ...(a.flaws.length ? [['boosts', 'Attribute flaw', a.flaws.map((f) => ATTRIBUTE_NAMES[f]).join(', ')] as [string, string, string]] : []),
        ['senses', 'Senses', a.vision],
      ]} />
      <Folds startOpen groups={[
        { id: 'about', title: `About ${a.name}`, content: () => <LibraryText text={lore?.story ?? a.summary} /> },
        ...(lore?.special ? [{ id: 'special', title: 'Languages and abilities', content: () => <LibraryText text={lore.special} /> }] : []),
        { id: 'heritages', title: 'Heritages', count: own.length, content: () => <Rows rows={own.map((h) => heritageRow(h, system))} /> },
        { id: 'feats', title: 'Ancestry feats', count: feats.length, content: () => <Rows rows={feats.map(featRow)} /> },
      ]} />
      <Source url={lore?.url} source={a.source} />
    </article>
  );
}

function HeritagesSection({ system }: { system: SystemId }) {
  const [q, setQ] = useState('');
  const groups = heritageGroups(system)
    .map((g) => ({ ...g, list: g.list.filter((h) => matches({ name: h.name, text: h.summary, level: 0, rarity: h.rarity, traits: [], source: '', type: '' }, { ...NO_FILTERS, q })) }))
    .filter((g) => g.list.length);
  return <>
    <Search value={q} onChange={setQ} label="Search heritages" />
    {groups.length === 0 && <NothingFound />}
    <Folds key={String(Boolean(q))} startOpen={Boolean(q)} groups={groups.map((g) => ({ id: g.id, title: g.title, count: g.list.length, content: () => <Rows rows={g.list.map((h) => heritageRow(h, system))} /> }))} />
  </>;
}

function backgroundFacts(b: Background): string {
  const skill = b.skill === 'any' ? 'any skill' : Array.isArray(b.skill) ? b.skill.join(' or ') : b.skill;
  return `${b.boostChoices.length > 2 ? 'Any boost' : b.boostChoices.map((x) => x.toUpperCase()).join(' or ')} · ${skill} · ${backgroundFeat(b, null)}`;
}

function BackgroundsSection({ system }: { system: SystemId }) {
  const [q, setQ] = useState('');
  const list = backgroundsOf(system).filter((b) => matches({ name: b.name, text: `${b.summary} ${b.rules}`, level: 0, rarity: '', traits: [], source: '', type: '' }, { ...NO_FILTERS, q }));
  return <>
    <Search value={q} onChange={setQ} label="Search backgrounds, skills or feats" />
    {list.length === 0 && <NothingFound />}
    <Rows rows={list.map((b) => ({ id: b.id, name: b.name, sub: backgroundFacts(b), body: () => <><p>{b.summary}</p><p>{inline(b.rules)}</p><div className="bg-feat"><b>Skill feat</b> <GrantedFeatNames names={backgroundFeats(b, null)} sources={b.source ? [b.source] : undefined} /></div><Source source={b.source} /></> }))} />
  </>;
}

// ---------- Classes ----------

function ClassPage({ cls, system }: { cls: ClassDef; system: SystemId }) {
  const feats = featsWithTrait(system, cls.name);
  const features = [...((classFeatures as Record<string, { level: number; name: string; text: string }[]>)[cls.id] ?? [])].sort((a, b) => a.level - b.level);
  const skills = [...cls.trainedSkills.map((s) => (Array.isArray(s) ? s.join(' or ') : s)), ...(cls.subclassSkill ? [`1 from ${cls.subclassSkill}`] : [])];
  return (
    <article>
      <div className="lib-head"><span className="campaign-icon"><Icon name={cls.id} size={48} /></span><h1>{cls.name}</h1></div>
      <p className="lib-intro">{cls.intro}</p>
      <Facts facts={[
        ['hp', 'Hit Points', `${cls.hp} + CON per level`],
        ['boosts', 'Key attribute', cls.keyNote ?? cls.keyAttribute.map((a) => ATTRIBUTE_NAMES[a]).join(' or ')],
        ['senses', 'Perception', RANK_NAMES[cls.perception]],
        ['shield', 'Saving throws', `Fortitude ${RANK_NAMES[cls.fortitude].toLowerCase()}, Reflex ${RANK_NAMES[cls.reflex].toLowerCase()}, Will ${RANK_NAMES[cls.will].toLowerCase()}`],
        ['skill', 'Skills', `${skills.length ? `${skills.join(', ')}, plus ` : ''}${cls.extraSkills} + INT more`],
        ['fighter', 'Weapons', cls.weapons], ['warrior', 'Armor', cls.armor],
        ...(cls.spellcasting ? [['wizard', 'Spells', cls.spellcasting.tradition] as [string, string, string]] : []),
      ]} />
      <div className="roleplay">
        <div><span className="ring small"><Icon name="combat" size={20} /></span><h4>During combat encounters</h4><p>{cls.combat}</p></div>
        <div><span className="ring small"><Icon name="exploring" size={20} /></span><h4>While exploring</h4><p>{cls.exploring}</p></div>
        <div><span className="ring small"><Icon name="social" size={20} /></span><h4>During social encounters</h4><p>{cls.social}</p></div>
      </div>
      <Folds startOpen groups={[
        { id: 'features', title: 'Class features by level', count: features.length, content: () => <Rows rows={features.map((f, i) => ({ id: `${i}`, name: f.name, badge: f.level, badgeTitle: `Level ${f.level}`, areas: areasIn(f.text), body: () => <RulesText text={f.text} /> }))} /> },
        ...subclassGroups(cls.id).map((g) => ({
          id: g.id, title: g.label, count: g.options.length,
          content: () => <Rows rows={g.options.map((o) => ({ id: o.id, name: o.name, sub: o.summary, areas: areasIn(o.text), body: () => <><RulesText text={o.text} /><Source url={o.url} source={o.source ?? cls.source} /></> }))} />,
        })),
        { id: 'feats', title: 'Class feats', count: feats.length, content: () => <Rows rows={feats.map(featRow)} /> },
      ]} />
      <Source source={cls.source} />
    </article>
  );
}

// ---------- Skills, deities, conditions ----------

export const actionRow = (a: ActionDef, sub?: string): Row => ({
  id: a.name, name: a.name, act: a.actions, sub,
  areas: areasIn(a.text),
  body: () => <>
    <Traits traits={a.traits} rarity="common" />
    {a.actions && <p><b>Cost</b> {costLabel(a.actions)}</p>}
    <ActionText text={a.text} name={a.name} actions={a.actions} render={(t) => <RulesText text={t} />} />
    <Source url={a.url} source={a.source ?? (a.url.startsWith('http') ? 'sf-player-core' : undefined)} />
  </>,
});

function SkillsSection({ system }: { system: SystemId }) {
  const [q, setQ] = useState('');
  const { skills, actions } = useMemo(() => {
    const lists = actionLists(system === 'sf2e');
    const all = lists.skill.flatMap((s) => { const a = lists.byName.get(s.name); return a ? [{ ...s, a }] : []; }).sort((x, y) => x.name.localeCompare(y.name));
    const feats = generalFeats(system).filter((f) => f.traits.includes('Skill'));
    return {
      actions: all,
      skills: [...skillsFor(system === 'sf2e'), 'Lore' as const].sort((x, y) => x.localeCompare(y)).map((name) => ({
        name, info: skillText[system === 'sf2e' ? `sf-${name}` : name], actions: all.filter((x) => x.skills.includes(name)),
        feats: feats.filter((f) => f.prerequisites.includes(name)),
      })),
    };
  }, [system]);
  const hit = (name: string, text: string) => matches({ name, text, level: 0, rarity: '', traits: [], source: '', type: '' }, { ...NO_FILTERS, q });
  const shownSkills = skills.filter((s) => hit(s.name, s.info.text));
  const shownActions = actions.filter((x) => hit(x.name, `${x.skills.join(' ')} ${x.a.text}`));
  const actionRows = (list: typeof actions, withSkills: boolean) => list.map((x) => actionRow(x.a, [x.trained ? 'Trained' : 'Untrained', withSkills && x.skills.join(', ')].filter(Boolean).join(' · ')));
  return <>
    <Search value={q} onChange={setQ} label="Search skills and skill actions" />
    {shownSkills.length + shownActions.length === 0 && <NothingFound />}
    <Folds key={String(Boolean(q))} startOpen groups={[
      { id: 'skills', title: 'Skills', count: shownSkills.length, content: () => <Rows rows={shownSkills.map((s) => ({
        id: s.name, name: s.name, sub: s.info.attribute,
        body: () => <>
          <LibraryText text={s.info.text} />
          <Folds groups={[
            { id: 'actions', title: `${s.name} actions`, count: s.actions.length, content: () => <Rows rows={actionRows(s.actions, false)} /> },
            ...(s.feats.length ? [{ id: 'feats', title: `${s.name} feats`, count: s.feats.length, content: () => <Rows rows={s.feats.map(featRow)} /> }] : []),
          ]} />
          <Source url={s.info.url} source={system === 'sf2e' ? 'sf-player-core' : undefined} />
        </>,
      }))} /> },
      { id: 'actions', title: 'All skill actions', count: shownActions.length, content: () => <Rows rows={actionRows(shownActions, true)} /> },
    ].filter((g) => g.count)} />
  </>;
}

const NOBODY = emptyChoices(); // the deity card is shared with the builder, which shows it for a character

function DeitiesSection({ system }: { system: SystemId }) {
  const [q, setQ] = useState('');
  const [domain, setDomain] = useState('');
  const [font, setFont] = useState('');
  const [sanct, setSanct] = useState('');
  const gods = godsOf(system);
  const domains = domainsOf(system);
  const hit = (name: string, text: string) => matches({ name, text, level: 0, rarity: '', traits: [], source: '', type: '' }, { ...NO_FILTERS, q });
  const shown = gods.filter((d) => hit(d.name, [d.epithet, d.summary, d.areas, d.edicts, d.anathema, d.skill, ...d.weapons, ...d.domains, ...d.clericSpells].join(' '))
    && (!domain || d.domains.includes(domain) || d.altDomains.includes(domain)) && (!font || d.font.includes(font)) && (!sanct || d.sanctification.includes(sanct)));
  const shownDomains = domains.filter((d) => hit(d.name, d.summary) && (!domain || d.name === domain));
  // Faiths have no domains or font to filter by.
  const shownFaiths = domain || font || sanct ? [] : faithsOf(system).filter((x) => hit(x.name, x.text));
  const on = Boolean(q || domain || font || sanct);
  const clear = () => { setQ(''); setDomain(''); setFont(''); setSanct(''); };
  // A god filter (font, sanctification) says nothing about domains, so they step aside.
  const showDomains = !font && !sanct && shownDomains.length > 0;
  return <>
    <Search value={q} onChange={setQ} label="Search deities by name, domain, weapon or belief" />
    <div className="lib-filters">
      <Pick label="Domain" value={domain} options={domains.map((d) => d.name)} onChange={setDomain} />
      <Pick label="Divine font" value={font} options={[['heal', 'Heal'], ['harm', 'Harm']]} onChange={setFont} />
      <Pick label="Sanctification" value={sanct} options={[['holy', 'Holy'], ['unholy', 'Unholy']]} onChange={setSanct} />
    </div>
    <div className="lib-status"><span role="status">{shown.length} of {gods.length} deities</span><button className="reset" disabled={!on} onClick={clear}>Clear filters</button></div>
    {shown.length === 0 && shownFaiths.length === 0 && !showDomains && <NothingFound onClear={clear} />}
    <Folds startOpen groups={[
      ...(shown.length ? [{ id: 'deities', title: 'Deities', count: shown.length, content: () => <Rows rows={shown.map((d) => ({ id: d.id, name: d.name, sub: [d.epithet, d.domains.join(', ')].filter(Boolean).join(' · '), body: () => <DeityCard c={NOBODY} d={d} /> }))} /> }] : []),
      ...(shownFaiths.length ? [{ id: 'faiths', title: 'Faiths and philosophies', count: shownFaiths.length, content: () => <Rows rows={shownFaiths.map((x) => ({ id: x.id, name: x.name, body: () => <><LibraryText text={x.text} /><Source url={x.url} source={x.source} /></> }))} /> }] : []),
      ...(showDomains ? [{ id: 'domains', title: 'Domains', count: shownDomains.length, content: () => <Rows rows={shownDomains.map((d) => domainRow(d, system))} /> }] : []),
    ]} />
  </>;
}

function domainRow(d: DomainDef, system: SystemId): Row {
  const names = [d.spell, d.advanced].filter((n) => n !== null);
  return {
    id: d.name, name: d.name, sub: d.summary || 'From a book not in the app yet',
    body: () => {
      const gods = godsOf(system).filter((g) => g.domains.includes(d.name) || g.altDomains.includes(d.name));
      // Starfinder borrows the domains' spells from Pathfinder's Player Core.
      const found = names.flatMap((n) => { const s = [...spellsOf(system), ...spellsOf('pf2e')].find((x) => x.name === n); return s ? [s] : []; });
      return <>
        <p>{d.summary || "This domain is printed in another book, so its spells aren't in the app yet."}</p>
        {names.length > 0 && <p><b>Domain spells</b> {names.join(', ')}</p>}
        <p><b>Deities</b> {gods.map((g) => g.name).join(', ')}</p>
        {found.length > 0 && <Rows rows={found.map(spellRow)} />}
        {d.url && <p className="small lib-source"><a href={aonUrl(d.url)} target="_blank" rel="noreferrer">Full rules on Archives of Nethys</a></p>}
      </>;
    },
  };
}

function ConditionsSection({ system }: { system: SystemId }) {
  const [q, setQ] = useState('');
  const found = conditionsOf(system).filter((x) => matches({ ...x, type: '' }, { ...NO_FILTERS, q }));
  const list = [...found.filter((x) => nameHit(x, q)), ...found.filter((x) => !nameHit(x, q))];
  return <>
    <Search value={q} onChange={setQ} label="Search conditions" />
    {list.length === 0 && <NothingFound />}
    <Rows rows={list.map((x) => ({ id: x.id, name: x.name, sub: x.text.split(/(?<=[.!?])\s/)[0], body: () => <><LibraryText text={x.text} /><Source url={x.url} source={x.source} /></> }))} />
  </>;
}

// ---------- Search and filters ----------

export const Search = ({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) => (
  <input className="text lib-search" type="search" placeholder={label} aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} />
);
export const NothingFound = ({ onClear }: { onClear?: () => void }) => (
  <p className="empty">Nothing matches.{onClear && <> <button className="link" onClick={onClear}>Clear search and filters</button></>}</p>
);

type Option = string | [value: string, label: string];
function Pick({ label, value, options, onChange, any = 'Any' }: { label: string; value: string; options: Option[]; onChange: (v: string) => void; any?: string }) {
  return (
    <label className="lib-pick"><small>{label}</small>
      <select className="text" value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">{any}</option>
        {options.map((o) => { const [v, l] = typeof o === 'string' ? [o, o] : o; return <option key={v} value={v}>{l}</option>; })}
      </select>
    </label>
  );
}

const TRADITIONS = ['Arcane', 'Divine', 'Occult', 'Primal'];

/**
 * A long list with search and filters. Unfiltered, it is the book's table of contents: folded headings in book
 * order. With a search or filter on, the headings that have matches open up.
 */
function Catalog<T extends Filterable & { id: string; group: string }>({ system, list, groupOrder, what, typeLabel, types, levelLabel, levels, traditions, row }: {
  system: SystemId; list: T[]; groupOrder: string[]; what: string; typeLabel: string; types: string[]; levelLabel: string; levels: [number, number]; traditions?: boolean; row: (x: T, active: Filters) => Row;
}) {
  const [f, setF] = useState<Filters>(NO_FILTERS);
  const set = (p: Partial<Filters>) => setF({ ...f, ...p });
  const active = useDeferredValue(f);
  const on = filtering(active);
  const tags = useMemo(() => tagsOf(list), [list]);
  const shown = useMemo(() => list.filter((x) => matches(x, active)), [list, active]);
  const groups = useMemo(() => {
    const by = new Map<string, T[]>();
    for (const x of shown) by.set(x.group, [...(by.get(x.group) ?? []), x]);
    return groupOrder.filter((g) => by.has(g)).map((g) => {
      const xs = by.get(g)!;
      return { id: g, title: g, list: active.q ? [...xs.filter((x) => nameHit(x, active.q)), ...xs.filter((x) => !nameHit(x, active.q))] : xs };
    });
  }, [shown, groupOrder, active.q]);
  const levelOptions = Array.from({ length: levels[1] - levels[0] + 1 }, (_, i) => String(levels[0] + i));
  const books = booksFor(system).filter((b) => b.loaded);
  const rarities = useMemo(() => [...new Set(list.map((x) => x.rarity))], [list]);
  return <>
    <Search value={f.q} onChange={(q) => set({ q })} label={`Search ${what} by name, tag or text`} />
    <div className="lib-filters">
      <Pick label={typeLabel} value={f.type} options={types} onChange={(type) => set({ type })} />
      {traditions && <Pick label="Tradition" value={f.tradition} options={TRADITIONS} onChange={(tradition) => set({ tradition })} />}
      {/* Picking a minimum above the maximum (or the other way round) moves the other one along. */}
      <Pick label={`${levelLabel} from`} value={f.min} options={levelOptions} onChange={(min) => set({ min, ...(min && f.max && Number(min) > Number(f.max) && { max: min }) })} />
      <Pick label={`${levelLabel} to`} value={f.max} options={levelOptions} onChange={(max) => set({ max, ...(max && f.min && Number(max) < Number(f.min) && { min: max }) })} />
      <Pick label="Tag" any="Add a tag" value="" options={tags.filter((t) => !f.tags.includes(t))} onChange={(t) => t && set({ tags: [...f.tags, t] })} />
      {rarities.length > 1 && <Pick label="Rarity" value={f.rarity} options={['common', 'uncommon', 'rare', 'unique'].filter((r) => rarities.includes(r)).map((r): Option => [r, r.charAt(0).toUpperCase() + r.slice(1)])} onChange={(rarity) => set({ rarity })} />}
      {books.length > 1 && <Pick label="Book" value={f.book} options={books.map((b): Option => [b.id, b.name])} onChange={(book) => set({ book })} />}
    </div>
    <div className="lib-status">
      <span role="status">{shown.length} of {list.length} {what}</span>
      {f.tags.map((t) => <button key={t} className="lib-chip" aria-label={`Remove the ${t} tag`} onClick={() => set({ tags: f.tags.filter((x) => x !== t) })}>{t} ×</button>)}
      <button className="reset" disabled={!filtering(f)} onClick={() => setF(NO_FILTERS)}>Clear filters</button>
    </div>
    {shown.length === 0 && <NothingFound onClear={() => setF(NO_FILTERS)} />}
    <Folds key={String(on)} startOpen={on} groups={groups.map((g) => ({ id: g.id, title: g.title, count: g.list.length, content: () => <Rows rows={g.list.map((x) => row(x, active))} /> }))} />
  </>;
}

// ---------- Feats, equipment, spells ----------

type ArchetypeEntry = ReturnType<typeof archetypesOf>[number];
interface FeatEntry extends Filterable { id: string; group: string; feat?: FeatDef; archetype?: ArchetypeEntry }
const featEntry = (f: FeatDef): Omit<FeatEntry, 'group' | 'type'> => ({
  id: f.id, name: f.name, level: f.level, rarity: f.rarity.toLowerCase(), traits: f.traits, source: f.source ?? 'player-core', text: `${f.prerequisites} ${f.text}`, feat: f,
});

function FeatsSection({ system }: { system: SystemId }) {
  const list = useMemo((): FeatEntry[] => [
    ...generalFeats(system).map((f): FeatEntry => {
      if (!f.traits.includes('Skill')) return { ...featEntry(f), group: 'General feats', type: 'General feats' };
      // A feat that works with one of several skills is listed under the first; the search finds it by any.
      const [skill = 'Any skill'] = featSkills(f, system);
      return { ...featEntry(f), group: `Skill feats: ${skill}`, type: skill };
    }),
    ...archetypesOf(system).map((a): FeatEntry => {
      const group = a.multiclass ? 'Multiclass archetypes' : 'Archetypes';
      // Every feat also answers to its archetype's name; the first one (the dedication) to its description too.
      const parts = a.feats.map((f, i): Filterable => ({ ...featEntry(f), type: group, text: `${a.name} ${i === 0 ? `${a.text} ${a.prerequisites}` : ''} ${f.prerequisites} ${f.text}` }));
      return { id: a.id, name: a.name, level: a.level, rarity: a.rarity.toLowerCase(), traits: a.feats.flatMap((f) => f.traits), source: a.source, text: a.text, group, type: group, parts, archetype: a };
    }),
  ], [system]);
  const skills = useMemo(() => ['Any skill', ...skillsFor(system === 'sf2e')].filter((s) => list.some((x) => x.type === s)), [list, system]);
  const order = useMemo(() => ['General feats', ...skills.map((s) => `Skill feats: ${s}`), 'Archetypes', 'Multiclass archetypes'], [skills]);
  return <Catalog system={system} list={list} groupOrder={order} what="feats and archetypes" typeLabel="Type or skill" types={['General feats', 'Archetypes', 'Multiclass archetypes', ...skills]}
    levelLabel="Level" levels={[1, 20]} row={(x, active) => (x.archetype ? archetypeRow(x.archetype, filtering(active) ? x.parts!.filter((p) => matches(p, { ...active, type: '' })).map((p) => p.name) : []) : featRow(x.feat!))} />;
}

/** `found` names the feats inside that a search or filter matched. */
function archetypeRow(a: ArchetypeEntry, found: string[]): Row {
  return {
    id: a.id, name: a.name, badge: `${a.level}+`, badgeTitle: `From level ${a.level}`, rarity: a.rarity.toLowerCase(),
    sub: found.length && found.length < a.feats.length ? `Matching feats: ${found.join(', ')}` : a.prerequisites ? `Needs ${a.prerequisites}` : `${a.feats.length} feats`,
    body: () => <>
      {a.prerequisites && <p><b>Prerequisites</b> {a.prerequisites}</p>}
      <LibraryText text={a.text} />
      <Folds startOpen groups={[{ id: 'feats', title: `${a.name} feats`, count: a.feats.length, content: () => <Rows rows={a.feats.map(featRow)} /> }]} />
      <Source url={a.url} source={a.source} />
    </>,
  };
}

const EQUIPMENT_ORDER = SECTIONS.map(([s]) => s);

function EquipmentSection({ system }: { system: SystemId }) {
  const list = useMemo(() => equipmentOf(system).map((i) => ({
    ...i, group: i.section, type: typeOfSection(i.section), levels: i.versions?.map((v) => v.level),
    text: `${i.versions?.map((v) => `${v.name} ${v.text ?? ''}`).join(' ') ?? ''} ${i.text}`, entry: i,
  })), [system]);
  const types = useMemo(() => [...new Set(SECTIONS.map(([, t]) => t))].filter((t) => list.some((i) => i.type === t)), [list]);
  return <Catalog system={system} list={list} groupOrder={EQUIPMENT_ORDER} what="items" typeLabel="Type" types={types} levelLabel="Level" levels={[0, 20]} row={(x) => itemRow(x.entry)} />;
}


function itemRow(i: LibraryItem): Row {
  const levels = i.versions ? [Math.min(...i.versions.map((v) => v.level)), Math.max(...i.versions.map((v) => v.level))] : [i.level, i.level];
  const prices = i.versions?.map((v) => v.price).filter(Boolean) ?? [];
  const from = prices.length ? Math.min(...prices) : i.price;
  const stats = i.item && i.item.kind !== 'gear' ? itemStats(i.item) : '';
  return {
    id: i.id, name: i.name, badge: levels[0] === levels[1] ? levels[0] : `${levels[0]}+`, badgeTitle: levels[0] === levels[1] ? `Level ${levels[0]}` : `Levels ${levels[0]} to ${levels[1]}`,
    sub: [i.versions && `${i.versions.length} versions`, stats || i.traits.join(', ')].filter(Boolean).join(' · '), rarity: i.rarity,
    right: <span className="price">{from ? `${prices.length > 1 ? 'from ' : ''}${coins(from)}` : '—'}<small>{bulkText(i.bulk)} Bulk</small></span>,
    areas: i.item ? itemAreas(i.item) : areasIn([i.text, ...(i.versions ?? []).map((v) => v.text ?? '')].join('\n')),
    body: () => <ItemBody i={i} />,
  };
}

function ItemBody({ i }: { i: LibraryItem }) {
  const pack = PACK_CONTENTS[i.name];
  const extra = i.item?.kind === 'armor' && i.item.checkPenalty ? `Check penalty ${i.item.checkPenalty}` : '';
  const line = [i.item?.group && `${i.item.group} group`, extra, i.item?.reload && `Reload ${i.item.reload}`, i.item?.ammunition && `Uses ${i.item.ammunition}`, i.item?.kind === 'ammo' && 'Price is for 10'].filter(Boolean).join(' · ');
  return <>
    <Traits traits={i.traits} rarity={i.rarity} />
    {line && <p className="small">{line}</p>}
    {i.item && weaponAreas(i.item).length > 0 && <p><b>Area</b> <AreaList areas={weaponAreas(i.item)} /></p>}
    <LibraryText text={i.text} />
    {pack && <><b>Contains</b><ul className="pack-contents">{pack.map((p) => <li key={p.label}>{p.label}</li>)}</ul></>}
    {i.versions && <div className="lib-versions">{i.versions.map((v) => <Version key={v.name} v={v} />)}</div>}
    <Source url={i.url} source={i.source} />
  </>;
}

function Version({ v }: { v: ItemVersion }) {
  return (
    <div className="lib-version">
      <div className="lib-version-head"><b>{v.name}</b><span>Level {v.level} · {itemPrice(v)}{v.bulk ? ` · ${bulkText(v.bulk)} Bulk` : ''}</span></div>
      {v.item ? <VersionBody v={v.item} /> : v.text && <LibraryText text={v.text} />}
    </div>
  );
}

function SpellsSection({ system }: { system: SystemId }) {
  const list = useMemo(() => spellsOf(system).map((s) => ({ ...s, type: s.kind, entry: s })), [system]);
  const order = useMemo(() => [...new Set(list.map((s) => s.group))], [list]);
  return <Catalog system={system} list={list} groupOrder={order} what="spells" typeLabel="Type" types={['Cantrip', 'Spell', 'Focus spell', 'Ritual']} levelLabel="Rank" levels={[1, 10]} traditions row={(x) => spellRow(x.entry)} />;
}

function spellRow(s: LibrarySpell): Row {
  return {
    id: s.id, name: s.name, badge: s.spell?.type === 'Cantrip' ? 'C' : s.level, badgeTitle: s.spell?.type === 'Cantrip' ? 'Cantrip' : `Rank ${s.level}`, act: ACTION_GLYPH[s.actions] ? s.actions : undefined, rarity: s.rarity,
    sub: [s.traditions.join(', '), s.summary].filter(Boolean).join(' · '),
    areas: spellAreas(s.spell ?? s), markOnly: true,
    body: () => <>{s.spell ? <SpellDetail s={s.spell} /> : <><Traits traits={s.traits} rarity={s.rarity} /><LibraryText text={s.text} /></>}<Source url={s.url} source={s.source} /></>,
  };
}
