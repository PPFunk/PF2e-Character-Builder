// Encounter builder: a campaign's list of encounters, and one encounter's XP budget.
import { Fragment, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { BackButton, ConfirmDialog } from './Common';
import { Icon } from './icons';
import { createEncounter, deleteEncounter, getCampaign, getEncounter, listEncounters, saveEncounter } from './campaignStore';
import type { Encounter } from './campaignStore';
import { budgetFor, creatureXp, creatureXpFor, fightLevel, encounterXp, MAX_LEVEL, MAX_PARTY, MIN_LEVEL, MIN_PARTY, threatReached, THREATS, withoutLevel, xpRange } from './engine/encounters';
import type { EncounterCreature, Threat } from './engine/encounters';
import type { HubInfo } from './Hub';
import { EncounterRun } from './EncounterRun';
import { conditionDef, conditionPenalty } from './engine/conditions';
import type { Combatant } from './engine/combatants';
import type { Stat } from './engine/conditions';
import { toLines } from './engine/dice';
import { withCost, withCosts } from './engine/creaturespells';
import { isAbility, rollBits } from './engine/statblock';
import { DiceProvider, RollCheck, RollTerms } from './Dice';
import { actionGlyph, costWords } from './ActionChoices';
import { CREATURE_BOOKS, creatureByUrl, glossaryFor, searchCreatures } from './rules/creatures';
import type { Creature, GlossaryEntry } from './rules/creatures';
import { Popover } from './App';
import type { SystemId } from './rules/sources';
import { AreaMark, AreaZone, CasterSpace, MarkedText } from './AreaShapes';
import { abilityAreas, markAreas, spaceOf, spellAreas } from './engine/areas';
import type { Area } from './engine/areas';

const partyLine = (e: Encounter) => `${e.partySize} ${e.partySize === 1 ? 'character' : 'characters'} · Level ${e.partyLevel}`;

function Header({ info, back, backLabel }: { info: HubInfo; back: () => void; backLabel: string }) {
  return (
    <header className="hub-bar">
      <BackButton label={backLabel} onClick={back} />
      <div className="brand">{info.title}<small>{info.subtitle}</small></div>
    </header>
  );
}

/** All encounters in one campaign: open one or make a new one. */
export function EncounterList({ campaignId, info, onBack, open }: { campaignId: string; info: HubInfo; onBack: () => void; open: (id: string) => void }) {
  const campaign = getCampaign(campaignId);
  const [list] = useState(() => listEncounters(campaignId));
  if (!campaign) return null;
  return (
    <div className={`hub encounters-page sys-${info.system}`}>
      <Header info={info} back={onBack} backLabel={`Back to ${campaign.name}`} />
      <section className="hub-section">
        <p className="encounter-crumb">{campaign.name}</p>
        <h2 className="hub-title"><span>Encounters</span></h2>
        <div className="campaign-grid">
          <button className="campaign-card new" onClick={() => open(createEncounter(campaignId))}>
            <span className="campaign-card-icon">+</span>
            <span className="campaign-card-text"><span className="campaign-card-name">New encounter</span></span>
          </button>
          {list.map((e) => (
            <button key={e.id} className="campaign-card" onClick={() => open(e.id)}>
              <span className="campaign-card-icon"><Icon name="sword" size={28} /></span>
              <span className="campaign-card-text">
                <span className="campaign-card-name">{e.name || 'Unnamed encounter'}</span>
                <span className="campaign-card-desc">{partyLine(e)}</span>
              </span>
            </button>
          ))}
        </div>
        {list.length === 0 && <p className="hint encounter-hint">No encounters yet. Make one to see how much XP of creatures your party can face.</p>}
      </section>
    </div>
  );
}

function Stepper({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (n: number) => void }) {
  return (
    <div className="encounter-field">
      <small>{label}</small>
      <span className="stepper">
        <button aria-label={`Lower ${label}`} disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))}>−</button>
        <b aria-live="polite">{value}</b>
        <button aria-label={`Raise ${label}`} disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))}>+</button>
      </span>
    </div>
  );
}

/** Bar that fills with the encounter's XP toward the chosen difficulty, with a tick for every difficulty on the way. */
function XpBar({ xp, threat, partySize }: { xp: number; threat: Threat; partySize: number }) {
  const target = budgetFor(threat, partySize);
  // The bar's end is the target, or the Extreme budget once the encounter goes past the target.
  const end = Math.max(target, Math.min(xp, budgetFor('extreme', partySize))) || 1;
  const reached = threatReached(xp, partySize);
  const pct = Math.min(100, (xp / end) * 100);
  const left = target - xp;
  return (
    <div className={`xp-bar-wrap reached-${reached}`}>
      <div className="xp-bar-text">
        <span><b>{xp}</b> / {target} XP</span>
        <span className="xp-bar-status">
          {xp === 0 ? 'Add creatures to fill the bar' : left > 0 ? `${left} XP to go · now ${THREATS.find((t) => t.id === reached)!.name}` : left === 0 ? 'Right on target' : `${-left} XP over · now ${THREATS.find((t) => t.id === reached)!.name}`}
        </span>
      </div>
      <div className="xp-bar" role="progressbar" aria-valuemin={0} aria-valuemax={target} aria-valuenow={xp} aria-label="Encounter XP">
        <div className="xp-bar-fill" style={{ width: `${pct}%` }} />
        {THREATS.filter((t) => t.id !== 'trivial').map((t) => {
          const at = (budgetFor(t.id, partySize) / end) * 100;
          return at <= 100 && <span key={t.id} className={`xp-tick tick-${t.id} ${t.id === threat ? 'target' : ''}`} style={{ left: `${at}%` }} title={`${t.name}: ${budgetFor(t.id, partySize)} XP`}><em>{t.name}</em></span>;
        })}
      </div>
    </div>
  );
}

const sign = (n: number | null) => (n === null ? '–' : n >= 0 ? `+${n}` : `${n}`);
const statLine = (book: Creature, noLevel?: boolean) => {
  const c = noLevel ? withoutLevel(book) : book;
  return [c.hp !== null && `HP ${c.hp}`, c.ac !== null && `AC ${c.ac}`, `Perception ${sign(c.perception)}`, `Fort ${sign(c.fort)}`, `Ref ${sign(c.ref)}`, `Will ${sign(c.will)}`].filter(Boolean).join(' · ');
};

/** With proficiency without level, the full stat block keeps the book's numbers: say what to take off. */
export const NoLevelNote = ({ level }: { level: number }) => (level > 0 ? <p className="hint">Proficiency without level: the numbers you can tap to roll already have {level} taken off. Subtract {level} from its AC and DCs yourself.</p> : null);

/** The area of a linked spell or ability (traits, conditions and gear only mention areas in passing). */
const glossaryAreas = (g: GlossaryEntry) => (['spell', 'action', 'creature-ability'].includes(g.kind) ? spellAreas({ area: g.text.match(/\*\*Area\*\* ([^\n]*)/)?.[1], text: g.text }) : []);

/** Text with **bold** labels, [[Single Action]] markers, areas marked by markAreas() and, when a glossary is given, tappable {{text|address}} links. */
function Rich({ text, glossary, areas }: { text: string; glossary?: Record<string, GlossaryEntry>; /** Areas of the abilities named in bold here. */ areas?: Map<string, Area[]> }) {
  const parts: ReactNode[] = [];
  text.split(/(\{\{[^}]+\}\}\u00a0\[\[[^\]]+\]\]|\*\*(?:[^*]|\*(?!\*))+\*\*|\[\[[^\]]+\]\]|\{\{[^}]+\}\})/).forEach((bit, i) => {
    // A spell and its casting cost (withCost) stay on one line.
    if (/\}\}\u00a0\[\[/.test(bit)) parts.push(<span key={i} className="spell-cost"><Rich text={bit.replace('\u00a0', ' ')} glossary={glossary} /></span>);
    else if (bit.startsWith('**')) {
      const name = bit.slice(2, -2), own = areas?.get(name) ?? [];
      const bold = <b><Rich text={name} glossary={glossary} /></b>;
      parts.push(own.length ? <AreaZone key={i} className="area-name" areas={own}>{bold}<AreaMark areas={own} /></AreaZone> : <Fragment key={i}>{bold}</Fragment>);
    }
    else if (bit.startsWith('[[')) { const a = bit.slice(2, -2); parts.push(<ActionCost key={i} cost={a} />); }
    else if (bit.startsWith('{{')) {
      const [label, url] = bit.slice(2, -2).split('|');
      const g = glossary?.[url];
      parts.push(g ? <AreaZone key={i} areas={g.kind === 'spell' ? [] : glossaryAreas(g)}><GlossaryPop label={label} entry={g} /><AreaMark areas={glossaryAreas(g)} /></AreaZone> : label);
    } else if (bit) parts.push(<MarkedText key={i} text={bit} />);
  });
  return <>{parts}</>;
}

/** Action symbols, or the time when casting takes longer ("10 minutes"). */
function ActionCost({ cost }: { cost: string }) {
  const glyph = actionGlyph(cost), words = costWords(cost);
  return glyph === cost ? <span className="act act-time">({cost})</span> : <span className="act" role="img" aria-label={words} title={words}>{glyph}</span>;
}

const KIND_NAME: Record<string, string> = { trait: 'Trait', spell: 'Spell', equipment: 'Item', weapon: 'Weapon', armor: 'Armor', shield: 'Shield', ammunition: 'Ammunition', action: 'Action', 'creature-ability': 'Ability', condition: 'Condition', skill: 'Skill', ritual: 'Ritual', language: 'Language', disease: 'Disease', deity: 'Deity', affliction: 'Affliction' };

/** A linked word in a stat block; tap for its pop-up, like the trait pop-ups on the character sheet. */
function GlossaryPop({ label, entry, chip }: { label: string; entry: GlossaryEntry; chip?: boolean }) {
  return (
    <Popover label={label} buttonClass={chip ? 'trait-chip glink-chip' : 'glink'} title={`${entry.name}${KIND_NAME[entry.kind] ? ` · ${KIND_NAME[entry.kind]}` : ''}`}>
      {entry.actions && <span className="trait-pop-line"><b>Cast</b> {actionGlyph(entry.actions) === entry.actions ? entry.actions : <><ActionCost cost={entry.actions} /> ({costWords(entry.actions)})</>}</span>}
      {entry.text.split('\n').map((line, i) => <span key={i} className="trait-pop-line"><Rich text={markAreas(line, line.startsWith('**Area**'))} /></span>)}
      <a href={entry.url} target="_blank" rel="noreferrer">More on Archives of Nethys</a>
    </Popover>
  );
}

function TraitChips({ c, glossary }: { c: Creature; glossary: Record<string, GlossaryEntry> }) {
  return (
    <p className="statblock-traits">
      {c.rarity !== 'common' && <em className={`cr-rarity ${c.rarity}`}>{c.rarity}</em>}
      {[c.size, ...c.traits].filter(Boolean).map((t) => {
        const g = glossary[c.traitLinks?.[t] ?? ''];
        return g ? <GlossaryPop key={t} label={t} entry={g} chip /> : <span key={t} className="trait-chip">{t}</span>;
      })}
    </p>
  );
}

/** Whose stat block is open: its name on roll results, its conditions, and whether level is left out of its numbers. */
interface Roller { name: string; on: Record<string, number>; levelOff: number }
const rollerFor = (c: Creature, name = c.name, on: Record<string, number> = {}, noLevel?: boolean): Roller => ({ name, on, levelOff: noLevel ? Math.max(0, c.level) : 0 });

/** A bonus in a stat block: tap to roll it. Shows the number after conditions, red when they lower it. */
function StatRoll({ who, name, bonus, stat, before }: { who: Roller; name: string; bonus: number; stat: Stat; before?: ReactNode }) {
  const less = isAbility(stat) ? 0 : who.levelOff;
  const pen = conditionPenalty(stat, who.on);
  const parts = less || pen ? toLines([{ label: 'Stat block', value: bonus }, ...(less ? [{ label: 'Without level', value: -less }] : []), ...(pen ? [{ label: 'Conditions', value: pen }] : [])]) : undefined;
  return <RollCheck label={`${who.name}: ${name}`} bonus={bonus - less + pen} className={`roll-line ${pen ? 'lowered' : ''}`} parts={parts}>{before}{sign(bonus - less + pen)}</RollCheck>;
}

/** One stat block line, with its bonuses and dice as things to tap. */
function RollLine({ line, who, system, glossary }: { line: string; who: Roller; system: SystemId; glossary: Record<string, GlossaryEntry> }) {
  // The Starfinder data doesn't list attack traits, so agile attacks can't be told apart there.
  const areas = abilityAreas(line);
  return <>{rollBits(markAreas(line), system === 'pf2e').map((b, i) => {
    if (typeof b === 'string') return <Rich key={i} text={b} glossary={glossary} areas={areas} />;
    if (b.type === 'check') return <StatRoll key={i} who={who} name={b.name} bonus={b.bonus} stat={b.stat} before={b.before && <Rich text={b.before} />} />;
    const weak = b.melee ? who.on.enfeebled ?? 0 : 0;
    const terms = weak ? b.terms.map((t, k) => (k ? t : { ...t, mod: t.mod - weak })) : b.terms;
    return <RollTerms key={i} label={`${who.name}: ${b.name}`} terms={terms} damage={b.damage} className="roll-line" parts={weak ? toLines([{ label: 'Enfeebled', value: -weak }]) : undefined}>{b.text}</RollTerms>;
  })}</>;
}

function FullBlock({ c, system, who, glossary }: { c: Creature; system: SystemId; who: Roller; glossary: Record<string, GlossaryEntry> }) {
  const acPenalty = conditionPenalty('ac', who.on);
  return (
    <CasterSpace value={spaceOf(c.size)}><div className="statblock-full">
      {acPenalty !== 0 && c.ac !== null && <p className="hint">Red numbers already count this creature's conditions. Its AC is <b className="lowered">{c.ac - who.levelOff + acPenalty}</b> right now.</p>}
      {c.block.split('\n').map((line, i) => line === '---' ? <hr key={i} />
        : line.startsWith('## ') ? <h3 key={i}>{line.slice(3)}</h3>
        : <p key={i} className={line.startsWith('• ') ? 'bullet' : undefined}><RollLine line={withCosts(line, glossary)} who={who} system={system} glossary={glossary} /></p>)}
    </div></CasterSpace>
  );
}

/** The whole stat block on a page (NPCs): traits, every line with tap-for-info links, and the Archives of Nethys link. */
export function StatBlockBody({ creature: c, system, name, on, noLevel }: { creature: Creature; system: SystemId; name?: string; on?: Record<string, number>; noLevel?: boolean }) {
  const glossary = glossaryFor(system);
  return (
    <div className="statblock-body inline">
      <TraitChips c={c} glossary={glossary} />
      <FullBlock c={c} system={system} who={rollerFor(c, name, on, noLevel)} glossary={glossary} />
      <p className="small statblock-source"><a href={c.url} target="_blank" rel="noreferrer">See it on Archives of Nethys</a></p>
    </div>
  );
}

/** Remembers Simple or Full between stat blocks (storage may be blocked; then it resets each visit). */
const VIEW_KEY = 'statblock-view';
const savedView = (): 'simple' | 'full' => { try { return localStorage.getItem(VIEW_KEY) === 'full' ? 'full' : 'simple'; } catch { return 'simple'; } };

/** A creature's stat block, with a switch between a simple summary and the full stat block. */
export function StatBlock({ creature: c, name, on, system, partyLevel, noLevel, onClose, onAdd, addLabel = 'Add to encounter' }: {
  creature: Creature; /** This one's own name ("Goblin 2") and conditions, in a running encounter. */ name?: string; on?: Record<string, number>;
  system: SystemId; partyLevel?: number; noLevel?: boolean; onClose: () => void; onAdd?: () => void; addLabel?: string;
}) {
  const glossary = glossaryFor(system);
  const [view, setView] = useState(savedView);
  const choose = (v: 'simple' | 'full') => { setView(v); try { localStorage.setItem(VIEW_KEY, v); } catch { /* not kept */ } };
  const xp = partyLevel === undefined ? undefined : creatureXp(c.level, partyLevel, noLevel);
  const n = noLevel ? withoutLevel(c) : c;
  const who = rollerFor(c, name, on, noLevel);
  const acPenalty = conditionPenalty('ac', who.on);
  return (
    <div className="modal-back statblock-back" onClick={(e) => { e.stopPropagation(); onClose(); }}>
      <div className="modal statblock" role="dialog" aria-label={`${c.name} stat block`} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>{who.name}<small>Creature {c.level}</small></h2>
          <button className="icon-btn" aria-label="Close" onClick={onClose}>×</button>
        </div>
        <div className="modal-tools statblock-tools">
          <div className="view-toggle" role="group" aria-label="Stat block view">
            <button className={view === 'simple' ? 'on' : ''} aria-pressed={view === 'simple'} onClick={() => choose('simple')}>Simple</button>
            <button className={view === 'full' ? 'on' : ''} aria-pressed={view === 'full'} onClick={() => choose('full')}>Full</button>
          </div>
          {partyLevel !== undefined && <span className="statblock-xp">{xp === undefined ? 'No XP at this party level' : `${xp} XP at party level ${partyLevel}`}</span>}
        </div>
        <div className="statblock-body">
          <TraitChips c={c} glossary={glossary} />
          {view === 'simple' ? (
            <>
              <div className="statblock-grid">
                <span><small>HP</small><b>{c.hp ?? '–'}</b></span>
                <span><small>AC</small><b className={acPenalty ? 'lowered' : ''}>{n.ac === null ? '–' : n.ac + acPenalty}</b></span>
                {([['Perception', 'Perception', c.perception, 'perception'], ['Fort', 'Fortitude save', c.fort, 'fort'], ['Ref', 'Reflex save', c.ref, 'ref'], ['Will', 'Will save', c.will, 'will']] as const).map(([k, roll, v, stat]) => (
                  <span key={k}><small>{k}</small><b>{v === null ? '–' : <StatRoll who={who} name={roll} bonus={v} stat={stat} />}</b></span>
                ))}
              </div>
              {c.speed && <p><b>Speed</b> {c.speed}</p>}
              {c.summary && <p className="statblock-summary">{c.summary}</p>}
              <p className="hint">Switch to Full for attacks, abilities and spells.</p>
            </>
          ) : (
            <>{noLevel && <NoLevelNote level={c.level} />}<FullBlock c={c} system={system} who={who} glossary={glossary} /></>
          )}
          <p className="small statblock-source"><a href={c.url} target="_blank" rel="noreferrer">See it on Archives of Nethys</a></p>
        </div>
        {onAdd && <div className="confirm-foot"><button className="confirm-ok" onClick={onAdd}>{addLabel}</button></div>}
      </div>
    </div>
  );
}

/** Window to search the bestiary (Monster Core / Alien Core) and add creatures. */
export function CreaturePicker({ system, partyLevel, noLevel, onAdd, onClose, title = 'Add creatures', startBook, pickOne }: {
  system: SystemId; partyLevel?: number; noLevel?: boolean; onAdd: (c: Creature) => void; onClose: () => void;
  title?: string; startBook?: string; pickOne?: boolean;
}) {
  const [query, setQuery] = useState('');
  // Without a party (the NPC page) every level shows.
  const [allLevels, setAllLevels] = useState(partyLevel === undefined);
  const books = CREATURE_BOOKS[system];
  const range = xpRange(noLevel);
  const [book, setBook] = useState<string | undefined>(startBook);
  const [added, setAdded] = useState<Record<string, number>>({});
  const [viewing, setViewing] = useState<Creature | null>(null);
  const add = (c: Creature) => { onAdd(c); if (pickOne) onClose(); else setAdded((a) => ({ ...a, [c.url]: (a[c.url] ?? 0) + 1 })); };
  const results = useMemo(() => searchCreatures(system, query, allLevels || partyLevel === undefined ? undefined : { min: fightLevel(partyLevel) - range, max: fightLevel(partyLevel) + range }, book), [system, query, allLevels, partyLevel, range, book]);
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal creature-picker" role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head"><h2>{title}<small>{book ?? books.join(' + ')}</small></h2><button className="icon-btn" aria-label="Close" onClick={onClose}>×</button></div>
        <div className="modal-tools">
          <input className="text" value={query} autoFocus placeholder="Search by name or trait (goblin, undead, dragon...)" onChange={(e) => setQuery(e.target.value)} />
          {partyLevel !== undefined && <label className="check"><input type="checkbox" checked={allLevels} onChange={(e) => setAllLevels(e.target.checked)} /> Show all levels</label>}
          {books.length > 1 && (
            <div className="view-toggle book-filter" role="group" aria-label="Book">
              <button className={!book ? 'on' : ''} aria-pressed={!book} onClick={() => setBook(undefined)}>All</button>
              {books.map((b) => <button key={b} className={book === b ? 'on' : ''} aria-pressed={book === b} onClick={() => setBook(b)}>{b}</button>)}
            </div>
          )}
        </div>
        <p className="picker-count">{results.length} {results.length === 1 ? 'creature' : 'creatures'}{allLevels || partyLevel === undefined ? '' : `, levels ${Math.max(-1, fightLevel(partyLevel) - range)} to ${fightLevel(partyLevel) + range}`}</p>
        <div className="creature-results">
          {results.slice(0, 200).map((c) => {
            const xp = partyLevel === undefined ? undefined : creatureXp(c.level, partyLevel, noLevel);
            return (
              <div key={c.url} className="creature-result">
                <button className="cr-open" aria-label={`${c.name} stat block`} onClick={() => setViewing(c)}>
                <span className="cr-level"><small>Level</small>{c.level}</span>
                <span className="cr-main">
                  <span className="cr-name">{c.name}{c.rarity !== 'common' && <em className={`cr-rarity ${c.rarity}`}>{c.rarity}</em>}</span>
                  <span className="cr-traits">{[c.size, ...c.traits].filter(Boolean).join(', ')}</span>
                  <span className="cr-stats">{statLine(c, noLevel)}</span>
                </span>
                {partyLevel !== undefined && <span className="cr-xp">{xp === undefined ? <small>no XP</small> : <><b>{xp}</b><small>XP</small></>}</span>}
                </button>
                <button className="cr-add" aria-label={`${pickOne ? 'Choose' : 'Add'} ${c.name}`} title={pickOne ? 'Choose' : 'Add'} onClick={() => add(c)}>{pickOne ? '✓' : added[c.url] ? `+${added[c.url]}` : '+'}</button>
              </div>
            );
          })}
          {results.length > 200 && <p className="hint">Showing the first 200. Type more of a name to narrow it down.</p>}
          {results.length === 0 && <p className="hint">No creatures match.</p>}
        </div>
        <p className="picker-tip">Tap a creature for its stat block, or {pickOne ? '✓ to choose it' : '+ to add it'}.</p>
        {!pickOne && <div className="confirm-foot"><button className="confirm-ok" onClick={onClose}>Done</button></div>}
      </div>
      {viewing && <StatBlock creature={viewing} system={system} partyLevel={partyLevel} noLevel={noLevel} addLabel={pickOne ? 'Choose' : undefined} onClose={() => setViewing(null)} onAdd={() => { add(viewing); setViewing(null); }} />}
    </div>
  );
}

/** One encounter: party size and level, and the XP budget for each threat level. Saves as you change it. */
export function EncounterPage(props: { campaignId: string; id: string; info: HubInfo; onBack: () => void }) {
  return <DiceProvider><EncounterPageContent {...props} /></DiceProvider>;
}

function EncounterPageContent({ campaignId, id, info, onBack }: Parameters<typeof EncounterPage>[0]) {
  const [enc, setEnc] = useState(() => getEncounter(campaignId, id));
  const [deleting, setDeleting] = useState(false);
  const [picking, setPicking] = useState(false);
  const [viewing, setViewing] = useState<{ creature: Creature; name?: string; on?: Record<string, number> } | null>(null);
  // A saved encounter with creatures opens ready to run; the cogwheel switches to editing.
  const [mode, setMode] = useState<'view' | 'edit'>(() => (getEncounter(campaignId, id)?.creatures?.length ? 'view' : 'edit'));
  const [condInfo, setCondInfo] = useState<string | null>(null);
  if (!enc) return null;
  const edit = (patch: Partial<Encounter>) => { const next = { ...enc, ...patch }; setEnc(next); saveEncounter(campaignId, next); };
  const threat = enc.threat ?? 'moderate';
  const creatures = enc.creatures ?? [];
  const levelZero = enc.partyLevel < 1 || getCampaign(campaignId)?.rules?.includes('level-0');
  const noLevel = getCampaign(campaignId)?.rules?.includes('no-level');
  const total = encounterXp(creatures, enc.partyLevel, noLevel);
  const setCreature = (cid: string, patch: Partial<EncounterCreature>) => edit({ creatures: creatures.map((c) => (c.id === cid ? { ...c, ...patch } : c)) });
  const newCreatureId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  const addCreature = () => edit({ creatures: [...creatures, { id: newCreatureId(), name: '', level: enc.partyLevel, count: 1 }] });
  // Adding the same book creature again raises its count instead of making a second row.
  const addFromBook = (c: Creature) => setEnc((cur) => {
    if (!cur) return cur;
    const list = cur.creatures ?? [];
    const same = list.find((x) => x.ref === c.url);
    const next = { ...cur, creatures: same ? list.map((x) => (x === same ? { ...x, count: x.count + 1 } : x)) : [...list, { id: newCreatureId(), name: c.name, level: c.level, count: 1, ref: c.url }] };
    saveEncounter(campaignId, next);
    return next;
  });
  const openFrom = (c: Combatant) => { if (c.book) setViewing({ creature: c.book, name: c.label, on: enc.tracker?.[c.key]?.conditions }); };
  const blockText = (c: Combatant, text: string, cost?: boolean) => c.book && <RollLine line={cost ? withCost(text, glossaryFor(info.system)) : text} who={rollerFor(c.book, c.label, enc.tracker?.[c.key]?.conditions, noLevel)} system={info.system} glossary={glossaryFor(info.system)} />;
  const cond = condInfo ? conditionDef(condInfo) : undefined;
  const popups = (
    <>
      {viewing && <StatBlock {...viewing} system={info.system} partyLevel={enc.partyLevel} noLevel={noLevel} onClose={() => setViewing(null)} />}
      {cond && (
        <div className="modal-back pop-back" onClick={(e) => { e.stopPropagation(); setCondInfo(null); }}>
          <div className="modal confirm-modal" role="dialog" aria-label={cond.name} onClick={(e) => e.stopPropagation()}>
            <div className="modal-head"><h2>{cond.name}<small>Condition</small></h2></div>
            <p className="confirm-text">{cond.text}</p>
            <div className="confirm-foot"><button className="confirm-ok" onClick={() => setCondInfo(null)}>OK</button></div>
          </div>
        </div>
      )}
    </>
  );
  if (mode === 'view') return (
    <div className={`hub encounter-page sys-${info.system}`}>
      <Header info={info} back={onBack} backLabel="Back to encounters" />
      <EncounterRun enc={enc} system={info.system} noLevel={noLevel} onChange={edit} onEdit={() => setMode('edit')} openStatBlock={openFrom} blockText={blockText} condText={setCondInfo} />
      {popups}
    </div>
  );
  return (
    <div className={`hub encounter-page sys-${info.system}`}>
      <Header info={info} back={onBack} backLabel="Back to encounters" />

      <section className="encounter-setup">
        <label className="encounter-name"><small>Encounter name</small>
          <input className="text" value={enc.name} maxLength={80} placeholder="e.g. Goblin ambush at the bridge" onChange={(e) => edit({ name: e.target.value })} />
        </label>
        <div className="encounter-party">
          <Stepper label="Party size" value={enc.partySize} min={MIN_PARTY} max={MAX_PARTY} onChange={(partySize) => edit({ partySize })} />
          <Stepper label="Party level" value={enc.partyLevel} min={levelZero ? 0 : MIN_LEVEL} max={MAX_LEVEL} onChange={(partyLevel) => edit({ partyLevel })} />
        </div>
        {enc.partyLevel < 1 && <p className="hint">Fights are dangerous at level 0, so the XP below treats the party as level -1, as GM Core suggests.</p>}
      </section>

      <section>
        <h2 className="hub-title"><span>XP budget</span></h2>
        <div className="threat-pick">
          <label className="encounter-field threat-select"><small>Difficulty</small>
            <select className="text" value={threat} onChange={(e) => edit({ threat: e.target.value as Threat })}>
              {THREATS.map((t) => <option key={t.id} value={t.id}>{t.name} ({budgetFor(t.id, enc.partySize)} XP)</option>)}
            </select>
          </label>
          <p className="threat-blurb">{THREATS.find((t) => t.id === threat)!.blurb}</p>
        </div>
        <XpBar xp={total} threat={threat} partySize={enc.partySize} />
      </section>

      <section>
        <h2 className="hub-title"><span>Creatures</span></h2>
        {creatures.length === 0 && <p className="hint encounter-hint">No creatures yet. Add some from {CREATURE_BOOKS[info.system].join(' or ')}, or a custom one with its own level. Their XP fills the bar above.</p>}
        <div className="creature-list">
          {creatures.map((c) => {
            const xp = creatureXp(c.level, enc.partyLevel, noLevel);
            const book = creatureByUrl(info.system, c.ref);
            return (
              <div key={c.id} className="creature-row">
                {book ? (
                  <span className="creature-name book">
                    <span className="cr-name">{book.name}{book.rarity !== 'common' && <em className={`cr-rarity ${book.rarity}`}>{book.rarity}</em>}</span>
                    <span className="cr-stats">Level {book.level} · {statLine(book, noLevel)}</span>
                    <button className="link-btn" onClick={() => setViewing({ creature: book })}>Stat block</button>
                  </span>
                ) : (
                  <>
                    <input className="text creature-name" value={c.name} maxLength={60} placeholder="Custom creature name" aria-label="Creature name"
                      onChange={(e) => setCreature(c.id, { name: e.target.value })} />
                    <Stepper label="Level" value={c.level} min={-1} max={25} onChange={(level) => setCreature(c.id, { level })} />
                    <label className="encounter-field custom-hp"><small>HP</small>
                      <input className="text" inputMode="numeric" value={c.hp ?? ''} placeholder="–" aria-label="Maximum HP"
                        onChange={(e) => { const v = parseInt(e.target.value.replace(/[^0-9]/g, ''), 10); setCreature(c.id, { hp: Number.isNaN(v) ? undefined : v }); }} />
                    </label>
                  </>
                )}
                <Stepper label="How many" value={c.count} min={1} max={20} onChange={(count) => setCreature(c.id, { count })} />
                <span className={`creature-xp-total ${xp === undefined ? 'out' : ''}`}>
                  {xp === undefined
                    ? <>{c.level > fightLevel(enc.partyLevel) ? 'Too strong' : 'Too weak'}<small>0 XP</small></>
                    : <><b>{xp * c.count}</b> XP{c.count > 1 && <small>{xp} each</small>}</>}
                </span>
                <button className="icon-btn danger" aria-label={`Remove ${c.name || 'creature'}`} title="Remove" onClick={() => edit({ creatures: creatures.filter((x) => x.id !== c.id) })}>×</button>
              </div>
            );
          })}
        </div>
        <div className="campaign-actions">
          <button className="primary" onClick={() => setPicking(true)}>+ Add from {CREATURE_BOOKS[info.system].length > 1 ? 'the books' : CREATURE_BOOKS[info.system][0]}</button>
          <button onClick={addCreature}>+ Custom creature</button>
        </div>
      </section>

      <section>
        <details className="creature-xp-ref">
          <summary>Creature XP by level (party level {enc.partyLevel}{noLevel && ', proficiency without level'})</summary>
          <table className="creature-xp">
            <thead><tr><th>Creature level</th><th>XP each</th>{!noLevel && <th>Role</th>}</tr></thead>
            <tbody>
              {creatureXpFor(enc.partyLevel, noLevel).map((c) => (
                <tr key={c.diff} className={c.diff === 0 ? 'same' : ''}>
                  <td>{c.level} <small>({c.diff === 0 ? 'party level' : c.diff > 0 ? `+${c.diff}` : c.diff})</small></td>
                  <td>{c.xp}</td>
                  {!noLevel && <td>{c.role}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </section>

      <section>
        <h2 className="hub-title"><span>Notes</span></h2>
        <textarea className="text" rows={4} value={enc.notes} placeholder="Creatures, terrain, tactics, treasure..." onChange={(e) => edit({ notes: e.target.value })} />
      </section>

      <div className="campaign-actions encounter-foot">
        <button className="danger" onClick={() => setDeleting(true)}>Delete encounter</button>
        <button className="primary" onClick={() => { setMode('view'); window.scrollTo(0, 0); }}>Save encounter</button>
      </div>
      {popups}
      {picking && <CreaturePicker system={info.system} partyLevel={enc.partyLevel} noLevel={noLevel} onAdd={addFromBook} onClose={() => setPicking(false)} />}
      {deleting && (
        <ConfirmDialog title="Delete encounter?" confirmLabel="Delete" cancelLabel="Keep" danger onClose={() => setDeleting(false)}
          onConfirm={() => { deleteEncounter(campaignId, id); setDeleting(false); onBack(); }}>
          Delete <b>{enc.name || 'this encounter'}</b>? This can't be undone.
        </ConfirmDialog>
      )}
    </div>
  );
}
