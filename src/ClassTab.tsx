// The sheet tab that belongs to one class: an animist's apparitions, an exemplar's ikons, a psychic's psyche...
// Each shows what that player changes or keeps track of at the table. What it remembers is saved in Choices.classPlay;
// effects that change numbers (Rage, panache, Aim) are the same switches as on the Combat tab.
import { useState, type FC, type ReactNode } from 'react';
import { actionGlyph } from './ActionChoices';
import { ActionRow, CastRow, ColHead, Pips, Popover, RulesText, SpellDetail, Stat, StrikeRows, togglePin, TraitTag, WeaponStats, type ActionEntry, type SheetData } from './App';
import { DcPicker } from './CheckDcs';
import { useReadOnly } from './Common';
import { toggle } from './Effects';
import { RollCheck, RollDamage } from './Dice';
import { attunedApparitions } from './engine/apparitions';
import { featsAt, freshUse, effectInfo, type Choices } from './engine/character';
import { ampText, bloodMagic, canRefocus, classNeedsRest, CURSE_CONDITION, curseParts, fullRest, refocus, setCurse, withEffect, familiarPicks, IMPLEMENT_PARTS, ikonParts, labeled, maxCurse, overdriveDamage, section, tacticsPrepared, vitality, WAY_PARTS } from './engine/classtab';
import { checkDc, levelDc } from './engine/checkdcs';
import { getDeity } from './engine/deity';
import { toLines } from './engine/dice';
import { availableEffects, rageText } from './engine/effects';
import { featAsAction } from './engine/featactions';
import { owned } from './engine/equipment';
import { heal } from './engine/hp';
import { activePicks, classPicks, listOption, pickedActions, pickKey, pickValue, pruneClassPicks } from './engine/picks';
import { resistances } from './engine/resistances';
import { curriculum, focusPool, grantedSpells, RANK_LABEL, spellByName } from './engine/spells';
import { Icon } from './icons';
import { OptionWindow, PickControls } from './Picks';
import { actionLists, CHAMPION_REACTIONS, CLASS_ACTIONS } from './rules/actions';
import { classFeatures } from './rules/all';
import { implementsOf, kineticElements } from './rules/classchoices';
import { gearItem } from './engine/runes';
import type { ActionDef } from './rules/pf2e-actions';
import { FAMILIAR_ABILITIES } from './rules/pf2e-familiar';
import type { PickOption } from './rules/picks';
import { isSf } from './rules/sources';
import { optionTexts } from './rules/subclasses';
import type { FeatDef, ItemDef } from './rules/types';

interface P { c: Choices; set: (p: Partial<Choices>) => void; s: SheetData }
const upper = (x: string) => x[0].toUpperCase() + x.slice(1);

// ---------- What the tab remembers ----------

function play({ c, set }: Pick<P, 'c' | 'set'>) {
  const all = c.classPlay ?? {};
  const get = (k: string) => all[k] ?? '';
  return {
    get, num: (k: string) => Number(get(k)) || 0, list: (k: string) => get(k).split('|').filter(Boolean),
    /** Saves values by name; an empty one is forgotten. `more` changes the rest of the character in the same step. */
    put: (patch: Record<string, string | number | string[]>, more: Partial<Choices> = {}) => set({ ...more,
      classPlay: Object.fromEntries(Object.entries({ ...all, ...patch }).map(([k, v]) => [k, Array.isArray(v) ? v.join('|') : String(v)]).filter(([, v]) => v && v !== '0')) }),
  };
}
const effectOn = (c: Choices, id: string) => (c.effects?.[id] ?? 0) > 0;
/** Switches an effect the sheet already knows (Rage, panache...). */
function flip({ c, set }: P, id: string, on: boolean) {
  const def = availableEffects(effectInfo(c)).find((d) => d.id === id);
  if (def) toggle(c, set, def, on ? 1 : 0);
}
const feature = (classId: string, name: string) => (classFeatures as Record<string, { name: string; level: number; text: string }[]>)[classId]?.find((f) => f.name.trim() === name);
const myFeats = (c: Choices, ...traits: string[]) => featsAt(c, c.level).filter((f, i, all) => traits.some((t) => f.traits.includes(t)) && all.findIndex((x) => x.name === f.name) === i);
const hasFeat = (c: Choices, name: string) => featsAt(c, c.level).some((f) => f.name === name);
const actionOf = (c: Choices, name: string) => actionLists(isSf(c.sources)).byName.get(name);

// ---------- Building blocks ----------

/** A button that changes something: not there when looking at someone else's sheet. */
function Act({ onClick, children, main, off, title }: { onClick: () => void; children: ReactNode; main?: boolean; off?: boolean; title?: string }) {
  if (useReadOnly()) return null;
  return <button className={`ct-btn ${main ? 'main' : ''}`} disabled={off} title={title} onClick={onClick}>{children}</button>;
}

/** The band at the top: what state you're in right now, and the buttons that change it. */
function State({ icon, title, on, children, buttons }: { icon: string; title: ReactNode; on?: boolean; children?: ReactNode; buttons?: ReactNode }) {
  return (
    <div className={`ct-state ${on ? 'on' : ''}`} aria-live="polite">
      <span className="ct-orb"><Icon name={icon} size={30} /></span>
      <div className="ct-state-text"><b>{title}</b>{children && <span>{children}</span>}</div>
      {buttons && <div className="ct-btns">{buttons}</div>}
    </div>
  );
}

function Card({ icon, title, cost, note, badge, on, off, action, children, more }: {
  icon: string; title: ReactNode; cost?: string; note?: ReactNode; badge?: string; on?: boolean; off?: boolean; action?: ReactNode; children?: ReactNode; /** Rules that stay folded until tapped. */ more?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <article className={`ct-card ${on ? 'on' : ''} ${off ? 'off' : ''}`}>
      <header>
        <span className="ct-icon"><Icon name={icon} size={24} /></span>
        <div className="ct-title"><b>{title}{cost && <span className="act" title={cost}> {actionGlyph(cost)}</span>}</b>{note && <small>{note}</small>}</div>
        {badge && <span className="ct-badge">{badge}</span>}
      </header>
      {children && <div className="ct-body">{children}</div>}
      {more && open && <div className="ct-body"><RulesText text={more} /></div>}
      {(more || action) && <div className="ct-foot">{more && <button className="link" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Hide rules' : 'Rules'}</button>}<span className="ct-btns">{action}</span></div>}
    </article>
  );
}
const Cards = ({ children }: { children: ReactNode }) => <div className="ct-cards">{children}</div>;
const Part = ({ name, lit, children }: { name: string; lit?: boolean; children: ReactNode }) => <div className={`ct-part ${lit ? 'lit' : ''}`}><h4>{name}</h4>{children}</div>;
const Head = ({ children, note }: { children: ReactNode; note?: ReactNode }) => <h3>{children}{note && <small className="row-sub ct-note"> {note}</small>}</h3>;

/** Something you name at the table: your prey, your mark. */
function Field({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (v: string) => void; placeholder: string }) {
  const ro = useReadOnly();
  if (ro && !value) return null;
  return <label className="ct-field"><span>{label}</span><input className="text" value={value} readOnly={ro} placeholder={placeholder} onChange={(e) => onChange(e.target.value.replace(/\|/g, '/'))} /></label>;
}

/** A short list of names you add and remove: squadmates, bonded creatures, suppressed enemies. */
function Names({ label, names, max, placeholder, onChange }: { label: string; names: string[]; max: number; placeholder: string; onChange: (names: string[]) => void }) {
  const ro = useReadOnly();
  const [text, setText] = useState('');
  const add = () => { const v = text.trim().replace(/\|/g, '/'); if (v && names.length < max) { onChange([...names, v]); setText(''); } };
  return (
    <div className="ct-names">
      <span className="ct-names-label">{label} <small className="row-sub">{names.length} of {max}</small></span>
      <div className="ct-chips">{names.map((n, i) => <span key={i} className="ct-chip">{n}{!ro && <button aria-label={`Remove ${n}`} onClick={() => onChange(names.filter((_, k) => k !== i))}>×</button>}</span>)}
        {!ro && names.length < max && <form onSubmit={(e) => { e.preventDefault(); add(); }}><input className="text" aria-label={placeholder} placeholder={placeholder} value={text} onChange={(e) => setText(e.target.value)} /><button className="ct-btn" disabled={!text.trim()}>Add</button></form>}</div>
    </div>
  );
}

const RefocusButton = ({ c, set }: Pick<P, 'c' | 'set'>) => <Act off={!canRefocus(c, focusPool(c))} title="Refocus takes 10 minutes" onClick={() => set(refocus(c, focusPool(c)))}>⧗ Refocus</Act>;

/** Focus Points, shared with the Spells tab. */
function Focus({ c, set }: Pick<P, 'c' | 'set'>) {
  const max = focusPool(c);
  if (!max) return null;
  const used = { ...freshUse(), ...c.used }, spent = Math.min(used.focus, max);
  return (
    <div className="ct-focus"><span>Focus Points</span><Pips total={max} used={spent} onTap={(i) => set({ used: { ...used, focus: max - (i + 1) } })} /><small className="row-sub">{max - spent} of {max} left</small><RefocusButton c={c} set={set} /></div>
  );
}
const focusLeft = (c: Choices) => focusPool(c) - Math.min(c.used?.focus ?? 0, focusPool(c));
const spendFocus = (c: Choices): Partial<Choices> => ({ used: { ...freshUse(), ...c.used, focus: (c.used?.focus ?? 0) + 1 } });

/** Actions and feats as on the Actions tab: tap for the rules, star to add to Combat. */
function Acts({ c, set, rows }: Pick<P, 'c' | 'set'> & { rows: (ActionEntry | undefined)[] }) {
  const ro = useReadOnly();
  const [open, setOpen] = useState<string | null>(null);
  const list = rows.filter((r): r is ActionEntry => Boolean(r)).filter((r, i, all) => all.findIndex((x) => x.key === r.key) === i);
  if (!list.length) return null;
  return <div className="feat-list flat">{list.map((e) => <ActionRow key={e.key} c={c} e={e} open={open === e.key} onToggle={() => setOpen(open === e.key ? null : e.key)}
    pinned={(c.pinnedActions ?? []).includes(e.key)} onPin={ro ? undefined : () => togglePin(c, set, e.key)} />)}</div>;
}
const actRow = (c: Choices, name: string, more: Partial<ActionEntry> = {}): ActionEntry | undefined => { const a = actionOf(c, name); return a && { key: a.name, a, ...more }; };
const featRow = (f: FeatDef, more: Partial<ActionEntry> = {}): ActionEntry => ({ key: f.name, a: featAsAction(f) as ActionDef, sub: `Feat, level ${f.level}`, ...more });

/** Spells and cantrips with their rolls, using the class's own spell numbers. */
function SpellRows({ c, s, rows }: Pick<P, 'c' | 's'> & { rows: { name: string; sub?: string; action?: ReactNode }[] }) {
  const [open, setOpen] = useState<string | null>(null);
  const st = s.spell ?? s.casting[0];
  const list = rows.map((r) => ({ ...r, spell: spellByName(r.name) })).filter((r) => r.spell);
  if (!st || !list.length) return null;
  return <><ColHead first="Spell" last />{list.map((r) => <CastRow key={r.name} c={c} id={r.name} spell={r.spell!} sub={r.sub} action={r.action} open={open} onToggle={setOpen} dc={st.dc} attack={st.attack} attackParts={st.parts} rank={Math.max(1, Math.ceil(s.level / 2))} />)}</>;
}
const SpellName = ({ name }: { name: string }) => { const x = spellByName(name); return x ? <Popover label={x.name} buttonClass="item-name" title={x.name}><SpellDetail s={x} /></Popover> : <>{name}</>; };
/** "Cantrip Sigil · 1st Mending": spells by rank, up to what you can cast. */
const SpellList = ({ spells, top }: { spells: Record<number, string | string[]>; top: number }) => <ul className="ct-spells">{Object.entries(spells).filter(([r]) => Number(r) <= top).map(([r, names]) => (
  <li key={r}><small>{Number(r) === 0 ? 'Cantrip' : RANK_LABEL(Number(r)).replace(' rank', '')}</small><div>{[names].flat().map((n) => <SpellName key={n} name={n} />)}</div></li>))}</ul>;

/** The class's own rules, folded away at the bottom. */
function HowItWorks({ c, names }: { c: Choices; names: string[] }) {
  const [open, setOpen] = useState<string | null>(null);
  const list = names.map((n) => feature(c.classId!, n)).filter((f) => f !== undefined);
  return <><Head>How it works</Head><div className="feat-list flat">{list.map((f) => (
    <div key={f.name} className={`feat ${open === f.name ? 'open' : ''}`}><button className="feat-row" aria-expanded={open === f.name} onClick={() => setOpen(open === f.name ? null : f.name)}>
      <span className="feat-name">{f.name}{f.level > 1 && <small className="row-sub">Level {f.level}{f.level > c.level ? ' · not yet' : ''}</small>}</span></button>
      {open === f.name && <div className="feat-detail"><RulesText text={f.text} /></div>}</div>))}</div></>;
}
/** A yes-or-no you can use once until you tap it back. */
const Once = ({ p, k, label, back }: { p: ReturnType<typeof play>; k: string; label: string; back: string }) => (p.get(k)
  ? <Act onClick={() => p.put({ [k]: '' })}>{back}</Act> : <Act main onClick={() => p.put({ [k]: '1' })}>{label}</Act>);
const skillRoll = (s: SheetData, name: string) => { const x = s.skills.find((y) => y.name === name); return x && <RollCheck className="pill" label={`${name} check`} bonus={x.total} parts={toLines(x.parts)} />; };
const NoPick = ({ children }: { children: ReactNode }) => <p className="hint ct-empty">{children}</p>;

// ---------- Pathfinder ----------

/** The day's apparitions. The list folds away, and each line opens that apparition's block. */
const Animist: FC<P> = (props) => {
  const { c, set, s } = props;
  const ro = useReadOnly(), p = play(props);
  const [open, setOpen] = useState<string | null>(null);
  const [changing, setChanging] = useState<string | null>(null);
  const [folded, setFolded] = useState(Boolean(p.get('day-folded')));
  const mine = attunedApparitions(c);
  const two = c.subclass?.practice === 'practice-medium' && c.level >= 9;
  const top = c.level >= 19 ? 10 : Math.ceil(c.level / 2);
  const defs = classPicks(c).filter((d) => d.key.startsWith('apparition-') && (d.level ?? 1) <= c.level);
  const primary = mine.slice(0, two ? 2 : 1), window = defs.find((d) => d.key === changing);
  // The first apparition in the list is the primary one, so changing it swaps two places.
  const promote = (id: string) => {
    const keyOf = (x: string) => defs.find((d) => pickValue(c, 'class', d.key) === x)!.key;
    const last = primary[primary.length - 1].id;
    set({ picks: { ...c.picks, [pickKey('class', keyOf(last))]: id, [pickKey('class', keyOf(id))]: last } });
  };
  const choose = (key: string, id: string) => {
    const picks = { ...c.picks };
    if (id) picks[pickKey('class', key)] = id; else delete picks[pickKey('class', key)];
    set(pruneClassPicks({ ...c, picks }));
    setOpen(id || null);
    setChanging(null);
  };
  const fold = () => { setFolded(!folded); if (!ro) p.put({ 'day-folded': folded ? '' : '1' }); };
  return (
    <>
      <section className="ct-day" aria-label="Daily preparations">
        <button className="ct-day-head on" aria-expanded={!folded} onClick={fold}>
          <span className="ct-orb"><Icon name="spiritTotem" size={30} /></span>
          <span className="ct-state-text"><b>Daily preparations</b><span>{primary.length ? `Primary: ${primary.map((a) => a.name).join(' and ')}` : 'Choose who to attune to today'}</span></span>
          <span className="chev">›</span>
        </button>
        {!folded && defs.map((d) => {
          const a = mine.find((x) => x.id === pickValue(c, 'class', d.key)), on = Boolean(a && primary.includes(a)), shown = Boolean(a && open === a.id);
          if (!a) return <button key={d.key} className="ct-day-row" disabled={ro} onClick={() => setChanging(d.key)}><span className="ct-icon"><Icon name="ghost" size={24} /></span><span className="ct-title"><b>Choose an apparition</b><small>{d.label}</small></span><span className="chev">›</span></button>;
          return (
            <div key={d.key}>
              <button className={`ct-day-row ${on ? 'on' : ''}`} aria-expanded={shown} onClick={() => setOpen(shown ? null : a.id)}>
                <span className="ct-icon"><Icon name="ghost" size={24} /></span><span className="ct-title"><b>{a.name}</b><small>{a.vessel}{on ? '' : ', while primary'}</small></span>{on && <span className="ct-badge">Primary</span>}<span className="chev">›</span>
              </button>
              {shown && <div className="ct-day-body">
                <div className="ct-body">
                  <Part name="Vessel spell" lit={on}><p><SpellName name={a.vessel} />{!on && <small className="row-sub"> only while primary</small>}</p></Part>
                  <Part name="Lore"><p>{a.lores.map((l) => <span key={l} className="ct-roll">{l} {skillRoll(s, l)}</span>)}</p></Part>
                  <Part name="Apparition spells"><SpellList spells={a.spells} top={top} /></Part>
                </div>
                <div className="ct-foot"><span className="ct-btns"><Act onClick={() => setChanging(d.key)}>Change for today</Act>{!on && <Act main onClick={() => promote(a.id)}>Make primary</Act>}</span></div>
              </div>}
            </div>
          );
        })}
      </section>
      {window && <OptionWindow c={c} owner="class" def={window} onClose={() => setChanging(null)} onPick={(id) => choose(window.key, id)} />}
      <Focus c={c} set={set} />
      {primary.length > 0 && <p className="hint ct-empty">Refocus to change which apparition is primary{hasFeat(c, 'Circle of Spirits') ? ', or use Circle of Spirits in the middle of a fight' : ''}.</p>}
      <Head>Apparition feats</Head>
      <Acts c={c} set={set} rows={myFeats(c, 'Apparition', 'Wandering').map((f) => featRow(f))} />
      <HowItWorks c={c} names={['Apparition Attunement', 'Animistic Practice', 'Third Apparition', 'Fourth Apparition', 'Supreme Incarnation']} />
    </>
  );
};

const IKON_ICON = (note = '') => (note.startsWith('body') ? 'thirdEye' : note.startsWith('worn') ? 'armorShield' : 'sword');
const Exemplar: FC<P> = (props) => {
  const { c, set } = props;
  const p = play(props);
  const ikons = pickedActions(c).filter((o) => / ikon$/.test(o.note ?? ''));
  const spark = ikons.find((o) => o.id === p.get('spark'));
  const from = ikons.find((o) => o.id === p.get('leaving'));
  const epithets = activePicks(c).filter((x) => ['root', 'dominion', 'sovereignty'].includes(x.def.key)).map((x) => ({ x, o: listOption(x.def, x.value) })).filter((x) => x.o);
  const move = (o?: PickOption) => p.put({ spark: o?.id ?? '', leaving: '' });
  return (
    <>
      <State icon="burningEye" on={Boolean(spark)} title={from ? <>Your spark leaves {from.name}</> : spark ? <>Divine spark in {spark.name}</> : 'Your spark rests in your soul'}
        buttons={<>{p.get('sparked') && <Act onClick={() => p.put({ sparked: '' })}>Next round</Act>}{spark && <Act onClick={() => move()}>Return spark</Act>}</>}>
        {from ? 'Pick the ikon it comes to rest in.' : spark ? `Its immanence is active.${p.get('sparked') ? ' You have used Spark Transcendence this round.' : ''}` : 'Shift Immanence to empower an ikon: one action, or free when you roll initiative.'}
      </State>
      <Head note={`${ikons.length} of yours`}>Ikons</Head>
      {!ikons.length && <NoPick>Pick your ikons on the Subclass step.</NoPick>}
      <Cards>{ikons.map((o) => {
        const t = ikonParts(o.text ?? ''), on = o.id === spark?.id;
        return (
          <Card key={o.id} icon={IKON_ICON(o.note)} title={o.name} note={upper(t.usage)} on={on} badge={on ? 'Spark' : undefined}
            action={on ? <Act main off={Boolean(p.get('sparked'))} title="Once each round" onClick={() => p.put({ spark: '', leaving: o.id, sparked: '1' })}>Spark Transcendence</Act>
              : o.id !== from?.id && <Act main={Boolean(from)} onClick={() => move(o)}>{from ? 'Spark lands here' : 'Shift spark here'}</Act>}>
            <Part name="Immanence" lit={on}><RulesText text={t.immanence} /></Part>
            <Part name={`Transcendence: ${t.name}`} lit={on}><RulesText text={t.transcendence} /></Part>
          </Card>
        );
      })}</Cards>
      {epithets.length > 0 && <><Head note="use one each time you Spark Transcendence">Epithets</Head>
        <Cards>{epithets.map(({ x, o }) => <Card key={o!.id} icon="laurelCrown" title={o!.name} note={x.def.label} on={Boolean(from)} more={o!.text} />)}</Cards></>}
      <Head>Exemplar actions</Head>
      <Acts c={c} set={set} rows={[actRow(c, 'Shift Immanence'), ...myFeats(c, 'Ikon', 'Transcendence').map((f) => featRow(f))]} />
      <HowItWorks c={c} names={['Divine Spark and Ikons', 'Root Epithet', 'Dominion Epithet', 'Sovereignty Epithet']} />
    </>
  );
};

const Psychic: FC<P> = (props) => {
  const { c, set, s } = props;
  const p = play(props), now = p.get('psyche'), free = now === '', out = now.startsWith('u'), left = now.slice(1);
  const mind = s.subclasses.find((o) => o.id.startsWith('conscious-mind')), deep = s.subclasses.find((o) => o.id.startsWith('subconscious-mind'));
  const psi = grantedSpells(c).filter((g) => /psi cantrip/i.test(g.why));
  const names = psi.map((g) => g.name), canAmp = focusLeft(c) > 0;
  const next = () => (now === 'u2' ? p.put({ psyche: 'u1' })
    : now === 'u1' ? p.put({ psyche: 'r2' }, withEffect(c, 'stupefied', Math.max(1, c.effects?.stupefied ?? 0)))
      : now === 'r2' ? p.put({ psyche: 'r1' }) : p.put({ psyche: '' }, (c.effects?.stupefied ?? 0) <= 1 ? withEffect(c, 'stupefied', 0) : {}));
  const acts = [...(CLASS_ACTIONS.psychic ?? []).filter((x) => x.subclass && x.subclass === deep?.id).map((x) => actRow(c, x.name, { dim: !out, sub: out ? 'You can use this now' : 'Only while your psyche is unleashed' })),
    ...myFeats(c, 'Psyche').map((f) => featRow(f, { dim: !out }))];
  const amps = myFeats(c, 'Amp');
  return (
    <>
      <State icon="psychicWaves" on={out} title={out ? `Psyche unleashed: ${left} round${left === '1' ? '' : 's'} left` : free ? 'Psyche at rest' : `Recovering: ${left} round${left === '1' ? '' : 's'} left`}
        buttons={free ? <Act main off={effectOn(c, 'stupefied')} title={effectOn(c, 'stupefied') ? "You can't while stupefied" : undefined} onClick={() => p.put({ psyche: 'u2' })}>Unleash Psyche</Act> : <Act main={out} onClick={next}>Next round</Act>}>
        {out ? `Your damaging spells deal extra damage equal to double their rank (+${2 * Math.max(1, Math.ceil(c.level / 2))} at your best rank), and your psyche actions are open.`
          : free ? 'Free action at the start of your turn in a fight, if you cast a spell on your last turn.' : 'You are stupefied 1, already counted on your sheet, and can\'t unleash again yet.'}
      </State>
      <Focus c={c} set={set} />
      <Head note="spend a Focus Point to amp one">Psi cantrips</Head>
      {!psi.length && <NoPick>Pick your conscious mind on the Subclass step.</NoPick>}
      <SpellRows c={c} s={s} rows={psi.map((g) => ({ name: g.name, sub: g.why, action: <Act off={!canAmp} title="Spend 1 Focus Point on its amp" onClick={() => set(spendFocus(c))}>Amp</Act> }))} />
      <Head>What your amps do</Head>
      <Cards>{psi.map((g) => { const t = ampText(mind?.text ?? '', names, g.name, g.spell?.text ?? ''); return (
        <Card key={g.name} icon="sparkle" title={g.name} note={g.why}>
          {t.always && <Part name="Always, for you"><RulesText text={t.always} /></Part>}
          {t.amp && <Part name="Amped" lit={canAmp}><RulesText text={t.amp.replace(/^\*\*Amp\*\*\s*/, '')} /></Part>}
        </Card>); })}</Cards>
      {amps.length > 0 && <><Head note="use one in place of a cantrip's own amp">Extra amps</Head><Acts c={c} set={set} rows={amps.map((f) => featRow(f))} /></>}
      <Head note={out ? 'open now' : 'open while your psyche is unleashed'}>Psyche actions</Head>
      <Acts c={c} set={set} rows={acts} />
      <HowItWorks c={c} names={['Unleash Psyche', 'Psi Cantrips and Amps', 'Conscious Mind', 'Subconscious Mind', 'Clarity of Focus']} />
    </>
  );
};

const TACTIC_ICON: Record<string, string> = { mobility: 'runner', offensive: 'crossedSwords', expert: 'standard', master: 'flagObjective', legendary: 'crown' };
const Commander: FC<P> = (props) => {
  const { c, s } = props;
  const p = play(props), max = tacticsPrepared(c.level), folio = pickedActions(c).filter((o) => / tactic$/.test(o.note ?? ''));
  const ready = folio.filter((o) => p.list('tactics').includes(o.id)), rest = folio.filter((o) => !ready.includes(o));
  const full = ready.length >= max, squad = p.list('squad'), size = 2 + s.attrs.int;
  const flag = feature('commander', "Commander's Banner");
  const icon = (o: PickOption) => TACTIC_ICON[(o.note ?? '').split(' ')[0]] ?? 'standard';
  const daily = (o: PickOption) => /once per day/i.test(o.text ?? '');
  return (
    <>
      <State icon="flagObjective" on={!p.get('banner')} title={p.get('banner') ? 'Banner stowed' : 'Banner flying'} buttons={<Act onClick={() => p.put({ banner: p.get('banner') ? '' : 'away' })}>{p.get('banner') ? 'Raise banner' : 'Stow banner'}</Act>}>
        {p.get('banner') ? 'Raise it to signal tactics and protect your allies from fear.' : 'You and allies within 30 feet get +1 to Will saves and DCs against fear. Your tactics reach squadmates in this aura.'}
      </State>
      <Head note={`${ready.length} of ${max}. Change them in 10 minutes of drilling`}>Prepared tactics</Head>
      {!ready.length && <NoPick>{folio.length ? `Prepare ${max} tactics from your folio below.` : 'Pick your tactics on the Subclass step.'}</NoPick>}
      <Cards>{ready.map((o) => (
        <Card key={o.id} on icon={icon(o)} title={o.name} cost={o.action!.cost} note={upper(o.note ?? '')} badge={p.get(`used-${o.id}`) ? 'Used today' : undefined}
          action={<>{daily(o) && <Once p={p} k={`used-${o.id}`} label="Use (once a day)" back="Undo use" />}<Act onClick={() => p.put({ tactics: ready.filter((x) => x !== o).map((x) => x.id) })}>Take out</Act></>}>
          <RulesText text={(o.text ?? '').replace(/\*\*Tactic Type\*\*[^\n]*\n?/, '').replace(/^\s*---\s*\n?/gm, '')} />
        </Card>))}</Cards>
      <Head note={full ? 'take one out to swap' : undefined}>Rest of your folio</Head>
      <Cards>{rest.map((o) => <Card key={o.id} icon={icon(o)} title={o.name} cost={o.action!.cost} note={upper(o.note ?? '')} more={(o.text ?? '').replace(/^\s*---\s*\n?/gm, '')} action={<Act main off={full} onClick={() => p.put({ tactics: [...ready, o].map((x) => x.id) })}>Prepare</Act>} />)}</Cards>
      <Head>Your squad</Head>
      <Names label="Squadmates" names={squad} max={size} placeholder="Ally's name" onChange={(squad) => p.put({ squad })} />
      <div className="ct-focus"><span>Drilled Reactions</span><small className="row-sub">{p.get('drilled') ? 'used this round' : 'give one squadmate an extra reaction for a tactic, once a round'}</small><Once p={p} k="drilled" label="Use" back="Next round" /></div>
      <HowItWorks c={c} names={['Tactics', ...(flag ? [flag.name] : []), 'Drilled Reactions', 'Expert Tactician', 'Master Tactician', 'Legendary Tactician']} />
    </>
  );
};

const ELEMENT_ICON: Record<string, string> = { air: 'wave', earth: 'rock', fire: 'flame', metal: 'ingot', water: 'drop', wood: 'woodland' };
const Kineticist: FC<P> = (props) => {
  const { c, set, s } = props;
  const p = play(props), on = Boolean(p.get('aura')), value = (k: string) => pickValue(c, 'class', k);
  const elements = kineticElements({ value }, c.level), single = value('gate') === 'single' ? value('element-1') : undefined;
  const impulses = myFeats(c, 'Impulse'), stance = p.get('stance');
  const junctions = activePicks(c).filter((x) => /^junction-\d/.test(x.def.key)).map((x) => listOption(x.def, x.value)).filter((o) => o !== undefined);
  const own = single && optionTexts('element')[single].text.split('Impulse Junction (Single Gate)\n')[1]?.split('\nGate Junction')[0];
  const off = () => p.put({ aura: '', stance: '' });
  return (
    <>
      <State icon="vortexElements" on={on} title={on ? 'Kinetic aura active' : 'Kinetic aura closed'} buttons={on ? <Act onClick={off}>Dismiss aura</Act> : <Act main onClick={() => p.put({ aura: '1' })}>Channel Elements</Act>}>
        {on ? `${elements.map(upper).join(', ')} swirl${elements.length === 1 ? 's' : ''} around you in a 10-foot aura. You can use impulses.${stance ? ` Stance: ${stance}.` : ''}` : 'One action. It comes with a 1-action Elemental Blast or stance impulse.'}
      </State>
      <div className="stats"><Stat label="Class DC" value={s.classDC} note="for impulses" /><Stat label="Impulse attack" value={<RollCheck label="Impulse attack" bonus={s.classDC - 10} className="roll-stat" />} />{elements.map((e) => <Stat key={e} label="Element" value={<span className="word ct-el"><Icon name={ELEMENT_ICON[e]} size={20} /> {upper(e)}</span>} />)}</div>
      <Head note={on ? undefined : 'open your aura first'}>Elemental Blast</Head>
      <StrikeRows s={s} strikes={s.strikes.filter((x) => x.name.startsWith('Elemental Blast'))} />
      <Head note="you also need a free hand">Impulses</Head>
      {!impulses.length && <NoPick>Pick your impulse feats on the Feats step.</NoPick>}
      <Cards>{impulses.map((f) => {
        const el = Object.keys(ELEMENT_ICON).filter((e) => f.traits.includes(upper(e))), over = f.traits.includes('Overflow'), st = f.traits.includes('Stance');
        return <Card key={f.id} icon={ELEMENT_ICON[el[0]] ?? 'vortexElements'} title={f.name} cost={f.actions} off={!on} on={on && st && stance === f.name} badge={over ? 'Overflow' : st ? 'Stance' : undefined}
          note={<span className="traits">{f.traits.filter((t) => !['Kineticist', 'Primal', 'Impulse'].includes(t)).map((t) => <TraitTag key={t} name={t} />)}</span>} more={featAsAction(f).text}
          action={over ? <Act off={!on} title="Overflow closes your aura" onClick={off}>Use, aura closes</Act> : st && <Act off={!on} onClick={() => p.put({ stance: stance === f.name ? '' : f.name })}>{stance === f.name ? 'Leave stance' : 'Enter stance'}</Act>} />;
      })}</Cards>
      {(own || junctions.length > 0) && <><Head>Junctions</Head><Cards>
        {own && <Card icon={ELEMENT_ICON[single!]} title={`${upper(single!)}: impulse junction`} note="Once a round, with an impulse of 2 actions or more"><RulesText text={own.replace(/^\*\*[^*]+\*\*\s*/, '')} /></Card>}
        {junctions.map((o) => <Card key={o.id} icon={ELEMENT_ICON[o.id.split('-')[0]]} title={o.name} note={o.note} on={on && /aura/.test(o.id)}><RulesText text={o.text ?? ''} /></Card>)}</Cards></>}
      <Head>Kineticist actions</Head>
      <Acts c={c} set={set} rows={(CLASS_ACTIONS.kineticist ?? []).filter((x) => x.level <= c.level).map((x) => actRow(c, x.name))} />
      <HowItWorks c={c} names={['Kinetic Aura', 'Impulses', 'Kinetic Gate', "Gate's Threshold", 'Reflow Elements']} />
    </>
  );
};

const IMPLEMENT_ICON: Record<string, string> = { amulet: 'holySymbol', bell: 'ear', chalice: 'cauldron', lantern: 'lantern', mirror: 'mirror', regalia: 'crown', tome: 'book', wand: 'staff', weapon: 'sword', shield: 'griffinShield' };
const Thaumaturge: FC<P> = (props) => {
  const { c, set, s } = props;
  const p = play(props), value = (k: string) => pickValue(c, 'class', k);
  const mine = implementsOf({ value, subclass: c.subclass ?? {} }, c.level), held = p.list('held').filter((x) => mine.includes(x));
  // The second implement becomes adept at 11th level, whichever of the first two was picked at 7th.
  const adept = [c.level >= 7 ? value('adept') : undefined, ...(c.level >= 11 ? mine.slice(0, 2) : [])], paragon = c.level >= 17 ? value('paragon') : undefined;
  const exploit = checkDc({ name: 'Exploit Vulnerability', text: '' }, c), at = p.get('targetLevel') ? Number(p.get('targetLevel')) - 1 : c.level;
  const mode = p.get('exploit'), weak = 2 + Math.floor(c.level / 2);
  return (
    <>
      <State icon="thirdEye" on={Boolean(mode)} title={mode ? <>Exploiting {p.get('target') || 'your target'}: {mode}</> : 'No vulnerability exploited'}
        buttons={mode ? <Act onClick={() => p.put({ exploit: '', target: '' })}>End</Act> : <><Act main onClick={() => p.put({ exploit: 'mortal weakness' })}>Mortal weakness</Act><Act main onClick={() => p.put({ exploit: 'personal antithesis' })}>Personal antithesis</Act></>}>
        {mode === 'mortal weakness' ? "Your Strikes against it, and others of its exact kind, trigger its highest weakness."
          : mode ? `This creature alone has weakness ${weak} to your Strikes.` : `Roll Esoteric Lore against DC ${levelDc(c, 'level', at)} for a level ${at} creature. A failure still gives you personal antithesis.`}
      </State>
      <div className="stats">{s.skills.some((x) => x.name === 'Esoteric Lore') && <Stat label="Esoteric Lore" value={skillRoll(s, 'Esoteric Lore')} note="to Exploit Vulnerability" />}<Stat label="Personal antithesis" value={weak} note="weakness" /><Stat label="Empowerment" value={held.length ? '+2' : '—'} note={held.length ? 'per weapon die' : 'hold an implement'} /><Stat label="Class DC" value={s.classDC} /></div>
      {exploit?.kind === 'pick' && <DcPicker c={c} d={exploit} value={at} onChange={(n) => p.put({ targetLevel: n + 1 })} />}
      <Field label="Target" value={p.get('target')} placeholder="Which creature?" onChange={(target) => p.put({ target })} />
      <Head note="a power counts while you hold its implement">Implements</Head>
      {!mine.length && <NoPick>Pick your first implement on the Subclass step.</NoPick>}
      <Cards>{mine.map((id) => {
        const slug = id.replace('implement-', ''), t = optionTexts('implement')[slug], on = held.includes(id);
        const has = [true, adept.includes(id), c.level >= 9, paragon === id], text = IMPLEMENT_PARTS.map((h) => section(t.text, h, IMPLEMENT_PARTS));
        return (
          <Card key={id} icon={IMPLEMENT_ICON[slug] ?? 'sparkle'} title={t.name.replace(/ Implement$/, '')} on={on} badge={on ? 'In hand' : undefined} note={has[3] ? 'Paragon' : has[1] ? 'Adept' : 'Initiate'}
            action={<Act main={!on} onClick={() => p.put({ held: on ? held.filter((x) => x !== id) : [...held, id].slice(-2) })}>{on ? 'Put away' : 'Hold'}</Act>}>
            {IMPLEMENT_PARTS.map((h, i) => (has[i] && text[i] ? <Part key={h} name={i === 2 ? 'When you Intensify Vulnerability' : h} lit={on}><RulesText text={text[i]} /></Part> : null))}
          </Card>
        );
      })}</Cards>
      <Head>Thaumaturge actions</Head>
      <Acts c={c} set={set} rows={(CLASS_ACTIONS.thaumaturge ?? []).filter((x) => x.level <= c.level && (!x.subclass || mine.includes(x.subclass))).map((x) => actRow(c, x.name))} />
      <HowItWorks c={c} names={['First Implement and Esoterica', "Implement's Empowerment", 'Second Implement', 'Implement Adept', 'Second Adept', 'Implement Paragon']} />
    </>
  );
};

const Oracle: FC<P> = (props) => {
  const { c, set, s } = props;
  const p = play(props), max = maxCurse(c.level), now = Math.min(p.num('curse'), max), mystery = s.subclasses[0];
  const curse = curseParts(mystery?.text ?? ''), cond = CURSE_CONDITION[mystery?.id ?? ''];
  const to = (n: number) => set(setCurse(c, n));
  const feats = myFeats(c, 'Cursebound');
  return (
    <>
      <State icon="burningEye" on={now > 0} title={now ? `Cursebound ${now}` : 'Your curse sleeps'} buttons={<><Act main off={now >= max} onClick={() => to(now + 1)}>Curse +1</Act><RefocusButton c={c} set={set} /></>}>
        {now >= max ? "You're at your limit: no more cursebound abilities until you Refocus." : `Each cursebound ability raises it by 1, and Refocusing lowers it by 1. Your limit is ${max}.`}{cond && now ? ` ${upper(cond)} ${now} is counted on your sheet.` : ''}
      </State>
      <div className="ct-steps" role="group" aria-label={`Cursebound ${now} of ${max}`}>{[1, 2, 3, 4].map((n) => <div key={n} className={`ct-step ${n <= now ? 'on' : ''} ${n > max ? 'off' : ''}`}><b>{n}</b><span>{n > max ? `Level ${n === 3 ? 11 : 17}` : n <= now ? 'Active' : 'Not yet'}</span></div>)}</div>
      <Head note={mystery && `${mystery.name} mystery`}>Your curse</Head>
      {!mystery && <NoPick>Pick your mystery on the Subclass step.</NoPick>}
      {mystery && <Card icon={mystery.icon} title={curse.name} on={now > 0}>
        <RulesText text={curse.about} />
        {Object.entries(curse.stages).map(([n, t]) => <Part key={n} name={`Cursebound ${n}`} lit={Number(n) <= now}><p>{t}</p></Part>)}
      </Card>}
      <Head note="each use raises your curse">Cursebound abilities</Head>
      {!feats.length && <NoPick>None yet. They come from oracle feats.</NoPick>}
      <Cards>{feats.map((f) => <Card key={f.id} icon="sparkle" title={f.name} cost={f.actions} note={f.frequency || undefined} more={featAsAction(f).text} action={<Act main off={now >= max} onClick={() => to(now + 1)}>Use, curse +1</Act>} />)}</Cards>
      <Head>Revelation spells</Head>
      <Focus c={c} set={set} />
      <SpellRows c={c} s={s} rows={grantedSpells(c).filter((g) => g.spell?.type === 'Focus').map((g) => ({ name: g.name, sub: g.why, action: <Act off={!focusLeft(c)} onClick={() => set(spendFocus(c))}>Cast</Act> }))} />
      <HowItWorks c={c} names={['Mystery', 'Major Curse', 'Extreme Curse']} />
    </>
  );
};

const Barbarian: FC<P> = (props) => {
  const { c, set, s } = props;
  const on = effectOn(c, 'rage'), inst = s.subclasses[0];
  const resist = resistances(c).filter((r) => /rag/i.test(`${r.from} ${r.when ?? ''}`));
  const stop = () => set({ ...withEffect(c, 'rage', 0), tempHp: 0 });
  return (
    <>
      <State icon="flame" on={on} title={on ? 'Raging' : 'Calm'} buttons={on ? <Act onClick={stop}>Rage ends</Act> : <Act main onClick={() => flip(props, 'rage', true)}>Rage</Act>}>
        {on ? `${rageText(effectInfo(c)).split('. ')[0]}. ${c.tempHp ? `${c.tempHp} temporary Hit Points left.` : 'Temporary Hit Points used up.'} Lasts 1 minute.` : rageText(effectInfo(c))}
      </State>
      <Head note={on ? 'Rage is counted' : 'without Rage'}>Strikes</Head>
      <StrikeRows s={s} strikes={s.strikes.filter((x) => !x.range)} />
      {inst ? <><Head>Instinct</Head><Card icon={inst.icon} title={`${inst.name} instinct`} on={on} note={inst.summary} more={inst.text}>
        {resist.length > 0 && <Part name="You resist while raging" lit={on}><p>{resist.map((r) => `${r.type} ${r.value}`).join(', ')}</p></Part>}</Card></> : <NoPick>Pick your instinct on the Subclass step.</NoPick>}
      <Head note={on ? 'open now' : 'only while raging'}>Rage abilities</Head>
      <Acts c={c} set={set} rows={[...(CLASS_ACTIONS.barbarian ?? []).map((x) => actRow(c, x.name)), ...myFeats(c, 'Rage').map((f) => featRow(f, { dim: !on }))]} />
      <HowItWorks c={c} names={['Rage', 'Instinct', 'Raging Resistance', 'Mighty Rage', 'Revitalizing Rage']} />
    </>
  );
};

const Champion: FC<P> = (props) => {
  const { c, set, s } = props;
  const p = play(props), cause = s.subclasses[0], deity = getDeity(c), react = cause && actionOf(c, CHAMPION_REACTIONS[cause.id] ?? '');
  const bless = listOption(classPicks(c).find((d) => d.key === 'blessing')!, pickValue(c, 'class', 'blessing'));
  const heads = ["Champion's Reaction", 'Relentless Reaction', 'Exalted Reaction'];
  // Weapons they own, and one that was typed in or sold since.
  const mine = owned(c).filter((x) => x.item.kind === 'weapon' || x.item.name.startsWith('Handwraps of Mighty Blows')).map((x) => x.item.name);
  const blessable = [...new Set([...mine, ...(p.get('bless-on') ? [p.get('bless-on')] : [])])];
  const RUNES = ['Fearsome', 'Ghost touch', 'Returning', 'Shifting', 'Vitalizing'];
  const ro = useReadOnly();
  return (
    <>
      <State icon="halo" on={!p.get('reacted')} title={react ? p.get('reacted') ? `${react.name} used` : `${react.name} ready` : 'No cause picked'} buttons={react && <Once p={p} k="reacted" label="Use reaction" back="My turn starts" />}>
        {react ? "It covers allies in your champion's aura, 15 feet around you." : 'Pick your cause on the Subclass step.'}
      </State>
      {react && <><Head>Champion's reaction</Head><Card icon={cause.icon} title={react.name} cost="Reaction" note={`Cause of ${cause.name.toLowerCase()}`} on={!p.get('reacted')}>
        <RulesText text={react.text} />
        {c.level >= 9 && <Part name="Relentless Reaction" lit><RulesText text={section(cause.text, heads[1], heads)} /></Part>}
        {c.level >= 11 && <Part name="Exalted Reaction" lit><RulesText text={section(cause.text, heads[2], heads)} /></Part>}</Card></>}
      {c.level >= 3 && <><Head note={bless?.id === 'armament' ? 'choose again each day' : undefined}>Blessing of the Devoted</Head>
        <Card icon="sparkle" title={bless?.name ?? 'Not picked yet'} note={bless?.note}>
          {bless?.id === 'armament' && <div className="ct-two"><label className="ct-field"><span>Weapon</span><select className="text" disabled={ro} value={p.get('bless-on')} onChange={(e) => p.put({ 'bless-on': e.target.value })}><option value="">{blessable.length ? 'Which weapon today?' : 'No weapons in your inventory'}</option>{blessable.map((n) => <option key={n}>{n}</option>)}</select></label>
            <label className="ct-field"><span>Rune</span><select className="text" disabled={ro} value={p.get('bless-rune')} onChange={(e) => p.put({ 'bless-rune': e.target.value })}><option value="">Choose…</option>{RUNES.map((r) => <option key={r}>{r}</option>)}</select></label></div>}</Card></>}
      <Head>Devotion spells</Head>
      <Focus c={c} set={set} />
      <SpellRows c={c} s={s} rows={grantedSpells(c).filter((g) => g.spell?.type === 'Focus').map((g) => ({ name: g.name, sub: g.why, action: <Act off={!focusLeft(c)} onClick={() => set(spendFocus(c))}>Cast</Act> }))} />
      <Head>What you live by</Head>
      <Cards>
        {cause && <Card icon="scales" title={`Cause of ${cause.name.toLowerCase()}`}><Part name="Do"><p>{upper(labeled(cause.text, 'Edicts') || '—')}</p></Part><Part name="Never"><p>{upper(labeled(cause.text, 'Anathema').split("\nChampion's")[0] || '—')}</p></Part></Card>}
        {deity && <Card icon="prayer" title={deity.name} note={deity.epithet}><Part name="Do"><p>{upper(deity.edicts || '—')}</p></Part><Part name="Never"><p>{upper(deity.anathema || '—')}</p></Part></Card>}
      </Cards>
      <HowItWorks c={c} names={['Cause', 'Devotion Spells', 'Blessing of the Devoted', 'Relentless Reaction', 'Exalted Reaction']} />
    </>
  );
};

const isGun = (i: ItemDef) => ['Firearm', 'Crossbow'].includes(i.group ?? '');
const Gunslinger: FC<P> = (props) => {
  const { c, set, s } = props;
  const p = play(props), way = s.subclasses[0], legend = c.level >= 13;
  const guns = Object.keys(c.inventory ?? {}).filter((id) => (c.inventory[id] ?? 0) > 0).map((id) => ({ id, item: s.gearStrikes[id] && gearItem(c, id) })).filter((x) => x.item && isGun(x.item));
  const empty = p.list('empty'), LEVEL = [1, 1, 9, 15];
  return (
    <>
      <State icon="revolver" on={guns.some((g) => !empty.includes(g.id))} title={guns.length ? guns.every((g) => empty.includes(g.id)) ? 'Everything needs a reload' : 'Loaded and ready' : 'No firearm or crossbow yet'}>
        {`Slinger's Precision: ${legend ? '+1d6 with firearms, +3 with crossbows' : '+1d4 with firearms, +2 with crossbows'}, if the weapon doesn't repeat.`}
      </State>
      <Head note="tap Fired after each shot">Guns and crossbows</Head>
      {!guns.length && <NoPick>Buy a firearm or crossbow on the Equipment step.</NoPick>}
      <Cards>{guns.map(({ id, item }) => { const x = s.gearStrikes[id], out = empty.includes(id); return (
        <Card key={id} icon={item!.group === 'Crossbow' ? 'bow' : 'revolver'} title={item!.name} on={!out} off={out} badge={out ? 'Empty' : 'Loaded'} note={x.traits.length ? <span className="traits">{x.traits.map((t) => <TraitTag key={t} name={t} />)}</span> : undefined}
          action={<Act main={out} onClick={() => p.put({ empty: out ? empty.filter((y) => y !== id) : [...empty, id] })}>{out ? 'Reload' : 'Fired'}</Act>}>
          <WeaponStats facts={x.facts} />
          <p className="ct-line"><span className="ct-roll">To hit <RollCheck className="pill" label={`${item!.name}: to hit`} bonus={x.attack} parts={toLines(x.attackParts)} /></span><span className="ct-roll">Damage <RollDamage className="ct-dice" label={`${item!.name}: damage`} text={x.damage} parts={x.damageParts} /></span></p></Card>); })}</Cards>
      <Head note={way?.name}>Reload and deeds</Head>
      {!way && <NoPick>Pick your way on the Subclass step.</NoPick>}
      <Cards>{way && WAY_PARTS.map((h, i) => { const t = section(way.text, h, WAY_PARTS), m = t.match(/^\*\*([^*]+)\*\*\s*\[([^\]]+)\]\s*([\s\S]*)$/); const late = c.level < LEVEL[i]; return t && (
        <Card key={h} icon={i ? 'target' : 'bullets'} title={m?.[1] ?? h} cost={m?.[2]} note={late ? `${h} · level ${LEVEL[i]}, not yet` : h} off={late}><RulesText text={m?.[3] ?? t} /></Card>); })}</Cards>
      <Head>Gunslinger actions</Head>
      <Acts c={c} set={set} rows={myFeats(c, 'Gunslinger').filter((f) => f.actions).map((f) => featRow(f))} />
      <HowItWorks c={c} names={["Gunslinger's Way", "Slinger's Precision", 'Advanced Deed', 'Greater Deed']} />
    </>
  );
};

const Inventor: FC<P> = (props) => {
  const { c, set, s } = props;
  const p = play(props), od = p.get('overdrive') as '' | 'critical' | 'success' | 'failure', broken = Boolean(p.get('broken')), inn = s.subclasses[0], int = s.attrs.int;
  const legendary = (s.skills.find((x) => x.name === 'Crafting')?.rank ?? 0) >= 4, dc = legendary ? 13 : 15;
  const mods = activePicks(c).filter((x) => x.owner.startsWith('sub:innovation') && /^mod-/.test(x.def.key)).map((x) => ({ x, o: listOption(x.def, x.value) })).filter((x) => x.o);
  const other = activePicks(c).filter((x) => x.owner.startsWith('sub:innovation') && !/^mod-/.test(x.def.key));
  const dice = 2 + Math.max(0, c.level - 2);
  return (
    <>
      <State icon="gears" on={Boolean(od)} title={od ? `${od === 'critical' ? 'Critical overdrive' : od === 'success' ? 'Overdrive' : 'Sputtering'}: +${overdriveDamage(int, c.level, od)}${od === 'failure' ? ' fire' : ''} damage` : 'Overdrive off'}
        buttons={od ? <Act onClick={() => p.put({ overdrive: '' })}>End</Act> : <><Act main onClick={() => p.put({ overdrive: 'critical' })}>Critical</Act><Act main onClick={() => p.put({ overdrive: 'success' })}>Success</Act><Act onClick={() => p.put({ overdrive: 'failure' })}>Failure</Act></>}>
        {od ? 'Add it to every Strike for 1 minute.' : `Roll Crafting against DC ${levelDc(c, 'level', c.level)}, then tap how it went.`}
      </State>
      <div className="stats"><Stat label="Crafting" value={skillRoll(s, 'Crafting')} note="to Overdrive" /><Stat label="Overdrive DC" value={levelDc(c, 'level', c.level)} note="standard for your level" /><Stat label="Rebuild DC" value={levelDc(c, 'level', c.level, 'Hard')} note={c.level >= 3 ? 'or Reconfigure, 1 day' : 'takes 1 day'} /><Stat label="On a success" value={`+${overdriveDamage(int, c.level, 'success')}`} note="Strike damage" /><Stat label="On a critical" value={`+${overdriveDamage(int, c.level, 'critical')}`} note="Strike damage" /><Stat label="Class DC" value={s.classDC} /></div>
      <Head note={inn ? undefined : 'not picked yet'}>Your innovation</Head>
      {inn && <Card icon={inn.icon} title={`${inn.name.replace(/ Innovation$/, '')} innovation`} on={!broken} off={broken} badge={broken ? 'Malfunction' : 'Working'} note={other.map((x) => `${x.def.label.split(':')[0]}: ${listOption(x.def, x.value)?.name ?? x.value}`).join(' · ') || inn.summary}
        action={broken ? <Act main title="Takes 10 minutes" onClick={() => p.put({ broken: '' })}>⧗ Retune</Act> : <Act onClick={() => p.put({ broken: '1' })}>Flat check failed</Act>}>
        <Part name="Unstable actions" lit={!broken}><p>{broken ? 'No unstable actions until you spend 10 minutes retuning it.' : `After each one, roll a flat check, DC ${dc}. On a failure it stops working; on a critical failure you also take ${Math.floor(c.level / 2)} fire damage.`} {!broken && <RollCheck className="pill" label={`Flat check, DC ${dc}`} bonus={0}>Roll d20</RollCheck>}</p></Part>
        <Part name="Explode" lit={!broken}><p><RollDamage className="ct-dice" label="Explode" text={`${dice}d6 fire`} /> in a 5-foot{c.level >= 15 ? ', 10-foot or 15-foot' : c.level >= 7 ? ' or 10-foot' : ''} emanation, basic Reflex DC {s.classDC}</p></Part></Card>}
      {mods.length > 0 && <><Head>Modifications</Head><Cards>{mods.map(({ x, o }) => <Card key={x.def.key} icon="crystal" title={o!.name} note={x.def.label}><RulesText text={o!.text ?? ''} /></Card>)}</Cards></>}
      <Head>Inventor actions</Head>
      <Acts c={c} set={set} rows={[...(CLASS_ACTIONS.inventor ?? []).filter((x) => !x.subclass || x.subclass === inn?.id).map((x) => actRow(c, x.name)), ...myFeats(c, 'Unstable').map((f) => featRow(f, { dim: broken }))]} />
      <HowItWorks c={c} names={['Innovation', 'Overdrive', 'Explode', 'Reconfigure', 'Breakthrough Innovation', 'Offensive Boost', 'Revolutionary Innovation']} />
    </>
  );
};

const Investigator: FC<P> = (props) => {
  const { c, set, s } = props;
  const p = play(props), roll = p.num('stratagem'), int = s.attrs.int, meth = s.subclasses[0], dice = 1 + [5, 9, 13, 17].filter((l) => l <= c.level).length;
  const plan = (n: number) => p.put({ stratagem: n }, withEffect(c, 'stratagem', n ? 1 : 0));
  // The planned Strike can use Intelligence in place of Strength or Dexterity, when that is better.
  const best = s.strikes.filter((x) => x.range || x.traits.some((t) => ['Agile', 'Finesse'].includes(t)));
  const attr = (x: (typeof best)[number]) => x.attackParts.find((y) => /Strength|Dexterity/.test(y.label))?.value ?? 0;
  return (
    <>
      <State icon="magnifier" on={roll > 0} title={roll ? `Stratagem roll: ${roll}` : 'No stratagem devised'} buttons={roll ? <Act onClick={() => plan(0)}>Done</Act> : <Act main onClick={() => plan(1 + Math.floor(Math.random() * 20))}>Devise a Stratagem</Act>}>
        {roll ? `Your first Strike against that creature uses this ${roll} instead of a new roll, and adds ${dice}d6 precision damage.` : 'One action, once a round. It rolls the d20 first, so you know before you Strike.'}
      </State>
      {roll > 0 && <><Head note="with Intelligence where it's better">Your Strike with that {roll}</Head><div className="stats">{best.map((x) => <Stat key={x.name} label={x.name} value={roll + x.attack + Math.max(0, int - attr(x))} note={roll === 20 ? 'natural 20' : roll === 1 ? 'natural 1' : 'total to hit'} />)}</div></>}
      <Head note="up to 2 at a time, +1 to checks that help solve them">Open cases</Head>
      <Cards>{[1, 2].map((n) => { const name = p.get(`case-${n}`); return (
        <Card key={n} icon="scroll" title={name || `Case ${n}`} on={Boolean(name)} badge={name ? 'Active' : undefined} action={name && <Act onClick={() => p.put({ [`case-${n}`]: '', [`ask-${n}`]: '', [`clue-${n}`]: '' })}>Close case</Act>}>
          <Field label="Name" value={name} placeholder="The Case of the…" onChange={(v) => p.put({ [`case-${n}`]: v })} />
          <Field label="Question" value={p.get(`ask-${n}`)} placeholder="Who or what did it?" onChange={(v) => p.put({ [`ask-${n}`]: v })} />
          <Field label="Clues" value={p.get(`clue-${n}`)} placeholder="What you know so far" onChange={(v) => p.put({ [`clue-${n}`]: v })} /></Card>); })}</Cards>
      <div className="ct-focus"><span>Clue In ⟲</span><small className="row-sub">{p.get('cluein') ? 'used, back in 10 minutes' : 'share your +1 with someone else'}</small><Once p={p} k="cluein" label="Use" back="⧗ Ready again" /></div>
      {meth && <><Head>Methodology</Head><Card icon={meth.icon} title={meth.name} note={meth.summary} more={meth.text} /></>}
      <Head>Investigator actions</Head>
      <Acts c={c} set={set} rows={[...(CLASS_ACTIONS.investigator ?? []).filter((x) => !x.subclass || x.subclass === meth?.id).map((x) => actRow(c, x.name)), ...myFeats(c, 'Investigator').filter((f) => f.actions).map((f) => featRow(f))]} />
      <HowItWorks c={c} names={['Devise a Stratagem', 'On the Case', 'Strategic Strike', 'Keen Recollection']} />
    </>
  );
};

const STYLE_SKILL: Record<string, [string, string][]> = {
  battledancer: [['Perform', 'Performance']], braggart: [['Demoralize', 'Intimidation']], fencer: [['Feint', 'Deception'], ['Create a Diversion', 'Deception']],
  gymnast: [['Grapple', 'Athletics'], ['Reposition', 'Athletics'], ['Shove', 'Athletics'], ['Trip', 'Athletics']], rascal: [['Dirty Trick', 'Thievery']], wit: [['Bon Mot', 'Diplomacy']] };
const Swashbuckler: FC<P> = (props) => {
  const { c, set, s } = props;
  const on = effectOn(c, 'panache'), style = s.subclasses[0], steps = [5, 9, 13, 17].filter((l) => l <= c.level).length;
  const gain = [['Tumble Through', 'Acrobatics'] as [string, string], ...(STYLE_SKILL[style?.id.replace('style-', '') ?? ''] ?? [])];
  const finishers = [actionOf(c, 'Confident Finisher'), ...myFeats(c, 'Finisher').map((f) => featAsAction(f))].filter((a) => a !== undefined);
  return (
    <>
      <State icon="star" on={on} title={on ? 'You have panache' : 'No panache'} buttons={on ? <Act onClick={() => flip(props, 'panache', false)}>Lose panache</Act> : <Act main onClick={() => flip(props, 'panache', true)}>Gain panache</Act>}>
        {on ? 'You move faster, already counted in your Speed, and can use a finisher.' : 'Pull off something daring to earn it. Finishers open once you have it.'}
      </State>
      <div className="stats"><Stat label="Precise Strike" value={`+${2 + steps}`} note="every Strike" /><Stat label="On a finisher" value={<RollDamage label="Finisher: Precise Strike" text={`${2 + steps}d6 precision`} />} note="instead" /><Stat label="Speed" value={s.speed} note="feet" /></div>
      <Head note="includes the +1 you get in a fight">Ways to gain panache</Head>
      <div className="rows">{gain.map(([a, skill]) => { const x = s.skills.find((y) => y.name === skill); return x && <div key={a} className="row"><span className="row-name">{a}<small className="row-sub"> {skill}</small></span><RollCheck className="pill" label={`${a} (${skill}), +1 for style`} bonus={x.total + 1} parts={[...toLines(x.parts), { label: 'Stylish Combatant (in a fight)', value: '+1' }]} /></div>; })}</div>
      <Head note={on ? 'each one spends your panache' : 'you need panache first'}>Finishers</Head>
      <Cards>{finishers.map((a) => <Card key={a.name} icon="fencer" title={a.name} cost={a.actions} on={on} off={!on} more={a.text} action={<Act main off={!on} onClick={() => flip(props, 'panache', false)}>Use, spend panache</Act>}>
        {c.level >= 9 && style && section(style.text, 'Exemplary Finisher', []) && <Part name={`Exemplary Finisher (${style.name})`} lit={on}><p>{section(style.text, 'Exemplary Finisher', []).replace(/\n/g, ' ')}</p></Part>}</Card>)}</Cards>
      <Head>Swashbuckler actions</Head>
      <Acts c={c} set={set} rows={[c.level >= 3 ? actRow(c, 'Opportune Riposte') : undefined, ...myFeats(c, 'Swashbuckler').filter((f) => f.actions && !f.traits.includes('Finisher')).map((f) => featRow(f))]} />
      <HowItWorks c={c} names={['Panache', 'Precise Strike', 'Stylish Combatant', 'Vivacious Speed', 'Exemplary Finisher']} />
    </>
  );
};

const Ranger: FC<P> = (props) => {
  const { c, set, s } = props;
  const p = play(props), on = effectOn(c, 'hunt-prey'), edge = s.subclasses[0], animal = grantedSpells(c).filter((g) => g.spell?.type === 'Focus');
  return (
    <>
      <State icon="target" on={on} title={on ? `Hunting ${p.get('prey') || 'your prey'}` : 'No prey'} buttons={on ? <Act onClick={() => p.put({ prey: '' }, withEffect(c, 'hunt-prey', 0))}>End hunt</Act> : <Act main onClick={() => flip(props, 'hunt-prey', true)}>Hunt Prey</Act>}>
        {on ? '+2 to Seek and Track it, and no penalty in your second range increment. The numbers on your sheet are against your prey.' : 'One action. Pick one creature you can see, hear or are tracking.'}
      </State>
      <Field label="Prey" value={p.get('prey')} placeholder="Which creature?" onChange={(prey) => p.put({ prey })} />
      <Head note={on ? 'against your prey' : 'against anyone'}>Strikes</Head>
      <StrikeRows s={s} strikes={s.strikes} />
      <Head>Hunter's edge</Head>
      {edge ? <Card icon={edge.icon} title={edge.name} note={edge.summary} on={on} more={edge.text} /> : <NoPick>Pick your hunter's edge on the Subclass step.</NoPick>}
      <div className="stats ct-gap">{['Survival'].map((k) => <Stat key={k} label="Track your prey" value={<RollCheck label="Track your prey" className="roll-stat" bonus={(s.skills.find((x) => x.name === k)?.total ?? 0) + 2} />} note="Survival, +2 included" />)}<Stat label="Seek your prey" value={<RollCheck label="Seek your prey" className="roll-stat" bonus={s.perception + 2} />} note="Perception, +2 included" /></div>
      {animal.length > 0 && <><Head>Warden spells</Head><Focus c={c} set={set} /><SpellRows c={c} s={s} rows={animal.map((g) => ({ name: g.name, sub: g.why, action: <Act off={!focusLeft(c)} onClick={() => set(spendFocus(c))}>Cast</Act> }))} /></>}
      <Head>Ranger actions</Head>
      <Acts c={c} set={set} rows={[actRow(c, 'Hunt Prey'), ...myFeats(c, 'Ranger').filter((f) => f.actions).map((f) => featRow(f))]} />
      <HowItWorks c={c} names={['Hunt Prey', "Hunter's Edge", "Nature's Edge", 'Masterful Hunter', 'Swift Prey']} />
    </>
  );
};

const Guardian: FC<P> = (props) => {
  const { c, set, s } = props;
  const p = play(props), on = Boolean(p.get('taunt')), worn = ['Medium', 'Heavy'].includes(s.armorWorn?.category ?? ''), res = 1 + Math.floor(c.level / 2);
  return (
    <>
      <State icon="armorShield" on={on} title={on ? `Taunting ${p.get('foe') || 'an enemy'}` : 'Nobody taunted'} buttons={on ? <Act onClick={() => p.put({ taunt: '', foe: '' })}>My turn starts</Act> : <Act main onClick={() => p.put({ taunt: '1' })}>Taunt</Act>}>
        {on ? 'If it attacks your allies and leaves you out, it takes −1 to attacks and DCs for that action, and is off-guard until its next turn.' : 'One action. An enemy within 30 feet, one at a time, until your next turn.'}
      </State>
      <Field label="Taunted enemy" value={p.get('foe')} placeholder="Which enemy?" onChange={(foe) => p.put({ foe })} />
      <div className="stats"><Stat label="Physical resistance" value={worn ? res : '—'} note={worn ? "from Guardian's Armor" : 'wear medium or heavy armor'} /><Stat label="Armor Class" value={s.ac} />{s.shield && <Stat label="Raise shield" value={`+${s.shield.ac}`} note={`Hardness ${s.shield.hardness}`} />}</div>
      <Head>Protecting others</Head>
      <Cards><Card icon="heartShield" title="Intercept Attack" cost="Reaction" on={!p.get('reacted')} badge={p.get('reacted') ? 'Used' : 'Ready'} action={<Once p={p} k="reacted" label="Use reaction" back="My turn starts" />}>
        <p>Reach: <b>{on ? '15 feet' : '10 feet'}</b>{on ? ' for damage from your taunted enemy, 10 feet from others.' : '.'}</p><RulesText text={actionOf(c, 'Intercept Attack')?.text ?? ''} /></Card></Cards>
      <Head>Guardian actions</Head>
      <Acts c={c} set={set} rows={[actRow(c, 'Taunt'), ...myFeats(c, 'Guardian').filter((f) => f.actions).map((f) => featRow(f))]} />
      <HowItWorks c={c} names={['Taunt', "Guardian's Techniques", "Guardian's Armor", 'Tough to Kill', 'Reaction Time']} />
    </>
  );
};

const Monk: FC<P> = (props) => {
  const { c, set, s } = props;
  const p = play(props), stances = myFeats(c, 'Stance'), now = stances.find((f) => f.name === p.get('stance'));
  const ki = grantedSpells(c).filter((g) => g.spell?.type === 'Focus');
  return (
    <>
      <State icon="lotus" on={Boolean(now)} title={now ? `In ${now.name}` : 'No stance'} buttons={now && <Act onClick={() => p.put({ stance: '' })}>Leave stance</Act>}>
        {now ? 'It lasts until the fight ends, you are knocked out, or you enter another one.' : stances.length ? 'Enter one of your stances below when a fight starts.' : 'Stances come from monk feats, such as Crane Stance.'}
      </State>
      <div className="ct-focus"><span>Flurry of Blows ◆</span><small className="row-sub">{p.get('flurry') ? 'used this turn' : 'two unarmed Strikes for one action, once a turn'}</small><Once p={p} k="flurry" label="Use" back="Next turn" /></div>
      {stances.length > 0 && <><Head note="one at a time">Stances</Head>
        <Cards>{stances.map((f) => <Card key={f.id} icon="lotus" title={f.name} cost={f.actions} on={f === now} badge={f === now ? 'Active' : undefined} action={f !== now && <Act main onClick={() => p.put({ stance: f.name })}>Enter stance</Act>}><RulesText text={featAsAction(f).text} /></Card>)}</Cards></>}
      <Head>Strikes</Head>
      <StrikeRows s={s} strikes={s.strikes} />
      {ki.length > 0 && <><Head>Qi spells</Head><Focus c={c} set={set} /><SpellRows c={c} s={s} rows={ki.map((g) => ({ name: g.name, sub: g.why, action: <Act off={!focusLeft(c)} onClick={() => set(spendFocus(c))}>Cast</Act> }))} /></>}
      <Head>Monk actions</Head>
      <Acts c={c} set={set} rows={[actRow(c, 'Flurry of Blows'), ...myFeats(c, 'Monk').filter((f) => f.actions && !f.traits.includes('Stance')).map((f) => featRow(f))]} />
      <HowItWorks c={c} names={['Flurry of Blows', 'Powerful Fist', 'Mystic Strikes', 'Path to Perfection']} />
    </>
  );
};

const Sorcerer: FC<P> = (props) => {
  const { c, set, s } = props;
  const p = play(props), line = s.subclasses[0], magic = line && bloodMagic(line.text), top = Math.ceil(c.level / 2), focus = grantedSpells(c).filter((g) => g.spell?.type === 'Focus');
  if (!line) return <NoPick>Pick your bloodline on the Subclass step.</NoPick>;
  return (
    <>
      <State icon="drop" on={Boolean(p.get('blood'))} title={p.get('blood') ? `${magic!.name} is active` : magic!.name} buttons={<Once p={p} k="blood" label="Trigger blood magic" back="Next round" />}>
        {p.get('blood') ? 'It lasts for 1 round.' : 'It triggers when you cast a bloodline spell or one of your sorcerous gifts from a slot.'}
      </State>
      <Card icon={line.icon} title={`Blood magic: ${magic!.name}`} on={Boolean(p.get('blood'))} note={`${line.name} bloodline`}><RulesText text={magic!.text} /></Card>
      <Head>Spells that trigger it</Head>
      <Focus c={c} set={set} />
      <SpellRows c={c} s={s} rows={focus.map((g) => ({ name: g.name, sub: g.why, action: <Act off={!focusLeft(c)} onClick={() => p.put({ blood: '1' }, spendFocus(c))}>Cast</Act> }))} />
      <Head>Your gifts</Head>
      <Cards><Card icon="spells" title="Sorcerous gifts" note="Always in your repertoire"><SpellList spells={Object.fromEntries(Object.entries(line.gifts ?? {}).filter(([r]) => Number(r) > 0))} top={top} /></Card>
        <Card icon="sparkle" title="Sorcerous Potency" note="Already added on the Spells tab"><p>Spells from your slots deal or heal extra equal to their rank, up to <b>+{top}</b>.</p></Card></Cards>
      <HowItWorks c={c} names={['Bloodline', 'Sorcerous Potency', 'Bloodline Paragon']} />
    </>
  );
};

const Witch: FC<P> = (props) => {
  const { c, set, s } = props;
  const ro = useReadOnly();
  const p = play(props), patron = s.subclasses[0], max = familiarPicks(c.level, hasFeat(c, 'Enhanced Familiar')), mine = p.list('familiar'), full = mine.length >= max;
  const has = (n: string) => mine.includes(n), hpMax = c.level * (has('Tough') ? 7 : 5), hp = Math.max(0, hpMax - p.num('fam-hurt'));
  const attr = s.spell ? s.attrs.int : 0, special = patron?.text.match(/\*\*(Familiar of [^*]+)\*\*\s*([^\n]+)/), hexes = grantedSpells(c).filter((g) => g.spell?.traits.includes('Hex'));
  const list = [...FAMILIAR_ABILITIES].sort((a, b) => Number(has(b.name)) - Number(has(a.name)) || Number(a.master) - Number(b.master));
  const [open, setOpen] = useState<string | null>(null);
  const save = (k: string) => s.saves.find((x) => x.name === k)?.total ?? 0;
  return (
    <>
      <State icon="paw" on={hp > 0} title={<>{p.get('fam-name') || 'Your familiar'}: {hp} of {hpMax} HP</>} buttons={<><Act off={!hp} onClick={() => p.put({ 'fam-hurt': p.num('fam-hurt') + 1 })}>−1</Act><Act off={!hp} onClick={() => p.put({ 'fam-hurt': Math.min(hpMax, p.num('fam-hurt') + 5) })}>−5</Act><Act off={hp === hpMax} onClick={() => p.put({ 'fam-hurt': Math.max(0, p.num('fam-hurt') - 5) })}>+5</Act><Act off={hp === hpMax} onClick={() => p.put({ 'fam-hurt': 0 })}>Heal all</Act></>}>
        {hp ? 'It keeps your spells and carries your patron\'s will.' : 'Down. Your patron returns it, or sends a new one, at your next daily preparations.'}
      </State>
      <Field label="Name" value={p.get('fam-name')} placeholder="Your familiar's name" onChange={(v) => p.put({ 'fam-name': v })} />
      <div className="stats"><Stat label="Armor Class" value={s.ac - (s.fx.ac ?? 0)} note="same as yours" />{['Fortitude', 'Reflex', 'Will'].map((k) => <Stat key={k} label={k} value={<RollCheck label={`Familiar: ${k}`} className="roll-stat" bonus={save(k)} />} note="same as yours" />)}<Stat label="Perception" value={<RollCheck label="Familiar: Perception" className="roll-stat" bonus={c.level + attr} />} note="also Acrobatics, Stealth" /><Stat label="Speed" value={has('Fast Movement') ? 40 : 25} note="feet" /></div>
      {special && <><Head>From your patron</Head><Card icon={patron.icon} title={special[1]} note={patron.name} on><p>{special[2]}</p></Card></>}
      <Head note={`${mine.length} of ${max}, chosen each day`}>Familiar abilities</Head>
      <div className="feat-list flat">{list.map((a) => (
        <div key={a.name} className={`feat ${open === a.name ? 'open' : ''} ${has(a.name) ? 'current' : ''}`}><div className="spell-line">
          <button className="feat-row" aria-expanded={open === a.name} onClick={() => setOpen(open === a.name ? null : a.name)}><span className="feat-name">{a.name}<small className="row-sub">{a.master ? 'Helps you' : 'For the familiar'}</small></span></button>
          {!ro && <button className={`quick-add ${has(a.name) ? 'on' : ''}`} aria-label={has(a.name) ? `Remove ${a.name}` : `Choose ${a.name}`} disabled={!has(a.name) && full} onClick={() => p.put({ familiar: has(a.name) ? mine.filter((x) => x !== a.name) : [...mine, a.name] })}>{has(a.name) ? '✓' : '+'}</button>}</div>
          {open === a.name && <div className="feat-detail"><RulesText text={a.text} /></div>}</div>)).slice(0, p.get('fam-all') ? undefined : Math.max(mine.length, 6))}</div>
      <button className="link ct-more" onClick={() => p.put({ 'fam-all': p.get('fam-all') ? '' : '1' })}>{p.get('fam-all') ? 'Show fewer' : `Show all ${list.length} abilities`}</button>
      <Head note={p.get('hexed') ? 'cast this turn' : 'one each turn'}>Hexes</Head>
      <Focus c={c} set={set} />
      <SpellRows c={c} s={s} rows={hexes.map((g) => { const free = g.spell!.type === 'Cantrip'; return { name: g.name, sub: g.why, action: <Act off={Boolean(p.get('hexed')) || (!free && !focusLeft(c))} onClick={() => p.put({ hexed: '1' }, free ? {} : spendFocus(c))}>Cast</Act> }; })} />
      {p.get('hexed') && <p className="ct-line"><Act main onClick={() => p.put({ hexed: '' })}>Next turn</Act></p>}
      <HowItWorks c={c} names={['Familiar', 'Patron', 'Hex Spells']} />
    </>
  );
};

const Wizard: FC<P> = (props) => {
  const { c, set, s } = props;
  const ro = useReadOnly();
  const p = play(props), school = s.subclasses.find((o) => o.id.startsWith('arcane-school')), thesis = s.subclasses.find((o) => o.id.startsWith('arcane-thesis'));
  const top = c.level >= 19 ? 10 : Math.ceil(c.level / 2), each = school?.id === 'arcane-school-unified-magical-theory', drained = p.list('drained'), list = curriculum(c);
  const ranks = each ? Array.from({ length: top }, (_, i) => String(i + 1)) : ['1'];
  return (
    <>
      <State icon="crystal" on={drained.length < ranks.length} title={each ? `Bonded item: ${ranks.length - drained.length} of ${ranks.length} drains left` : drained.length ? 'Bonded item drained' : 'Bonded item charged'}
        buttons={<>{!each && !drained.length && <Act main onClick={() => p.put({ drained: ['1'] })}>Drain Bonded Item</Act>}</>}>
        {each ? 'Once a day for each rank: cast a spell of that rank again that you already cast today.' : drained.length ? 'It charges again when you prepare your spells tomorrow.' : 'Free action, once a day: cast a spell again that you already cast today, without a slot.'}
      </State>
      {each && <div className="ct-steps">{ranks.map((r) => <button key={r} disabled={ro} className={`ct-step ${drained.includes(r) ? 'off' : 'on'}`} onClick={() => p.put({ drained: drained.includes(r) ? drained.filter((x) => x !== r) : [...drained, r] })}><b>{r}</b><span>{drained.includes(r) ? 'Drained' : 'Drain'}</span></button>)}</div>}
      <Field label="Bonded item" value={p.get('bond')} placeholder="A ring, a staff, an old book…" onChange={(bond) => p.put({ bond })} />
      <Head>Your studies</Head>
      {!school && <NoPick>Pick your arcane school on the Subclass step.</NoPick>}
      <Cards>
        {school && <Card icon={school.icon} title={school.name} note="Arcane school" more={school.text}>{list ? <Part name="Curriculum spells"><SpellList spells={list} top={top} /></Part> : <p>{school.summary}</p>}</Card>}
        {thesis && <Card icon={thesis.icon} title={thesis.name} note="Arcane thesis" more={thesis.text}><p>{thesis.summary}</p></Card>}
      </Cards>
      <Head>School spells</Head>
      <Focus c={c} set={set} />
      <SpellRows c={c} s={s} rows={grantedSpells(c).filter((g) => g.spell?.type === 'Focus').map((g) => ({ name: g.name, sub: g.why, action: <Act off={!focusLeft(c)} onClick={() => set(spendFocus(c))}>Cast</Act> }))} />
      <HowItWorks c={c} names={['Arcane Bond', 'Arcane School', 'Arcane Thesis']} />
    </>
  );
};

// ---------- Starfinder ----------

const Envoy: FC<P> = (props) => {
  const { c, set, s } = props;
  const p = play(props), style = s.subclasses[0], talents = 1 + [9, 15].filter((l) => l <= c.level).length;
  const names = (CLASS_ACTIONS.envoy ?? []).filter((x) => x.level <= c.level && (!x.subclass || x.subclass === style?.id)).map((x) => actionOf(c, x.name));
  const directives = [...names, ...myFeats(c, 'Directive').map((f) => featAsAction(f))].filter((a) => a !== undefined && a.traits.includes('Directive')) as ActionDef[];
  const now = directives.find((a) => a.name === p.get('directive'));
  const issue = (name: string) => p.put({ directive: name }, withEffect(c, 'get-em', name === "Get 'Em" ? 1 : 0));
  return (
    <>
      <State icon="standard" on={Boolean(now)} title={now ? now.name : 'No directive issued'} buttons={now && <Act onClick={() => issue('')}>My turn starts</Act>}>
        {now ? `Lasts until your next turn.${now.name === "Get 'Em" ? ' The +1 to attacks is counted on your sheet.' : ''}` : 'You can issue one directive each round.'}
      </State>
      <Head note="spend a second action to Lead by Example">Directives</Head>
      <Cards>{directives.map((a) => <Card key={a.name} icon="speech" title={a.name} cost={a.actions} on={a === now} off={Boolean(now) && a !== now} action={a !== now && <Act main off={Boolean(now)} onClick={() => issue(a.name)}>Issue</Act>}><RulesText text={a.text} /></Card>)}</Cards>
      {style && <><Head>Leadership style</Head><Card icon={style.icon} title={style.name} note={style.summary} more={style.text} /></>}
      {c.level >= 3 && <><Head note="skill feats you have just for today">Adaptive Talent</Head>{Array.from({ length: talents }, (_, i) => <Field key={i} label={`Skill feat ${talents > 1 ? i + 1 : ''}`} value={p.get(`talent-${i}`)} placeholder="One you meet the prerequisites for" onChange={(v) => p.put({ [`talent-${i}`]: v })} />)}</>}
      <Head>Envoy actions</Head>
      <Acts c={c} set={set} rows={[...names.filter((a) => a && !a.traits.includes('Directive')).map((a) => ({ key: a!.name, a: a! })), ...myFeats(c, 'Envoy').filter((f) => f.actions && !f.traits.includes('Directive')).map((f) => featRow(f))]} />
      <HowItWorks c={c} names={['Envoy Directives', 'Leadership Style', 'Adaptive Talent']} />
    </>
  );
};

const Mystic: FC<P> = (props) => {
  const { c, set, s } = props;
  const p = play(props), v = vitality(c.level, s.spell?.rank ?? 1), left = Math.max(0, v.max - p.num('drained')), link = s.subclasses[0];
  const [amount, setAmount] = useState(5);
  const give = Math.min(amount, left, v.transfer), full = left === v.max;
  const spend = (more: Partial<Choices> = {}) => p.put({ drained: v.max - left + give }, more);
  return (
    <>
      <State icon="heartShield" on={left > 0} title={`Vitality network: ${left} of ${v.max}`} buttons={<><Act off={full} onClick={() => p.put({ drained: Math.max(0, v.max - left - v.perTurn) })}>My turn: +{v.perTurn}</Act><RefocusButton c={c} set={set} /></>}>
        Refocusing refills it.<span className="ct-bar"><i style={{ width: `${(100 * left) / v.max}%` }} /></span>
      </State>
      <Head note={`up to ${v.transfer} at a time, within 60 feet`}>Transfer Vitality <span className="act">◆</span></Head>
      <div className="ct-focus"><span className="stepper"><button aria-label="Less" disabled={amount <= 1} onClick={() => setAmount(Math.max(1, amount - 1))}>−</button><b>{give}</b><button aria-label="More" disabled={amount >= Math.min(left, v.transfer)} onClick={() => setAmount(amount + 1)}>+</button></span><small className="row-sub">Hit Points</small>
        <Act onClick={() => setAmount(Math.min(left, v.transfer))} off={!left}>Most</Act><Act main off={!give} onClick={() => spend()}>Heal an ally</Act><Act main off={!give || !c.damage} title={c.damage ? undefined : 'You are at full Hit Points'} onClick={() => spend(heal(c, give))}>Heal me</Act></div>
      <Head>Mystic bond</Head>
      <Names label="Bonded" names={p.list('bond')} max={10} placeholder="Ally's name" onChange={(bond) => p.put({ bond })} />
      {link ? <><Head note={link.name}>Your connection</Head><Cards>
        <Card icon={link.icon} title="Harmony" note="When you Transfer Vitality" on><RulesText text={labeled(link.text, 'Harmony')} /></Card>
        {c.level >= 19 && <Card icon="sparkle" title="Perfect Harmony"><RulesText text={labeled(link.text, 'Perfect Harmony')} /></Card>}</Cards></> : <NoPick>Pick your connection on the Subclass step.</NoPick>}
      <Head>Epiphany spells</Head>
      <Focus c={c} set={set} />
      <SpellRows c={c} s={s} rows={grantedSpells(c).filter((g) => g.spell?.type === 'Focus').map((g) => ({ name: g.name, sub: g.why, action: <Act off={!focusLeft(c)} onClick={() => set(spendFocus(c))}>Cast</Act> }))} />
      <HowItWorks c={c} names={['Vitality Network', 'Mystic Bond', 'Connection', 'Group Chat', 'Transcendence']} />
    </>
  );
};

const Operative: FC<P> = (props) => {
  const { c, set, s } = props;
  const p = play(props), on = effectOn(c, 'aim'), spec = s.subclasses[0], dice = 1 + [5, 11, 17].filter((l) => l <= c.level).length, cover = c.level >= 17 ? 4 : c.level >= 11 ? 2 : 1;
  return (
    <>
      <State icon="scope" on={on} title={on ? `Aiming at ${p.get('mark') || 'your mark'}` : 'No mark'} buttons={on ? <Act onClick={() => p.put({ mark: '' }, withEffect(c, 'aim', 0))}>My turn starts</Act> : <Act main onClick={() => flip(props, 'aim', true)}>Aim</Act>}>
        {on ? `Ranged Strikes against it deal ${dice}d4 more precision damage, counted below, and its cover helps it ${cover} less.` : `One action. +${dice}d4 precision damage against one creature in your first range increment.`}
      </State>
      <Field label="Mark" value={p.get('mark')} placeholder="Which creature?" onChange={(mark) => p.put({ mark })} />
      <Head note={on ? 'against your mark' : 'without Aim'}>Ranged Strikes</Head>
      <StrikeRows s={s} strikes={s.strikes.filter((x) => x.range)} />
      <Head>Specialization</Head>
      {spec ? <Cards><Card icon={spec.icon} title={`${spec.name}: exploit`} note={spec.summary} on><RulesText text={labeled(spec.text, 'Exploit')} /></Card>
        <Card icon={spec.icon} title={`${spec.name}: enhanced exploit`} note={c.level >= 9 ? undefined : 'Level 9 · not yet'} on={c.level >= 9} off={c.level < 9}><RulesText text={labeled(spec.text, 'Enhanced Exploit')} /></Card></Cards> : <NoPick>Pick your specialization on the Subclass step.</NoPick>}
      <Head>Operative actions</Head>
      <Acts c={c} set={set} rows={[...(CLASS_ACTIONS.operative ?? []).filter((x) => !x.subclass || x.subclass === spec?.id).map((x) => actRow(c, x.name)), ...myFeats(c, 'Operative').filter((f) => f.actions).map((f) => featRow(f))]} />
      <HowItWorks c={c} names={['Sharpshooter', "Operative's Specialization", "Operative's Edge", 'Critical Aim', 'Tactical Barrage']} />
    </>
  );
};

const Solarian: FC<P> = (props) => {
  const { c, set, s } = props;
  const ro = useReadOnly();
  const p = play(props), now = effectOn(c, 'photon') ? 'photon' : p.get('attuned') === 'graviton' ? 'graviton' : '';
  const to = (x: string) => p.put({ attuned: x }, withEffect(c, 'photon', x === 'photon' ? 1 : 0));
  const attuned = myFeats(c, 'Attuned'), other = now === 'photon' ? 'Graviton-Attuned' : 'Photon-Attuned', surge = actionOf(c, 'Nimbus Surge');
  // Solar flare's damage and range follow the attunement, so only the one in use is shown.
  const strikes = s.strikes.filter((x) => /^Solar/.test(x.name) && !(now && x.name.includes(now === 'photon' ? '(graviton)' : '(photon)')));
  const card = (name: string, cost: string, text: string, traits: string[], first?: boolean) => {
    const cycle = traits.includes('Cycle'), show = now ? text.split('\n').filter((l) => !l.startsWith(`**${other}`)).join('\n') : text;
    return <Card key={name} icon={first ? 'halo' : 'planet'} title={name} cost={cost} off={!now} on={Boolean(now)} badge={cycle ? 'Cycle' : undefined}
      action={cycle && <Act off={!now} title="Cycle abilities change your attunement" onClick={() => to(now === 'photon' ? 'graviton' : 'photon')}>Use and cycle</Act>}><RulesText text={show} /></Card>;
  };
  return (
    <>
      <State icon={now === 'graviton' ? 'planet' : 'sun'} on={Boolean(now)} title={now ? `${upper(now)}-attuned` : 'Unattuned'}>
        {now === 'photon' ? `Heat, light and plasma. Your solar weapon deals +${Math.floor(c.level / 2)} fire damage, counted below.` : now ? 'Pull, weight and gravity.' : 'Your manifestations sleep. Attune with one action, or free when you roll initiative.'}
      </State>
      <div className="ct-switch" role="group" aria-label="Stellar attunement">{([['graviton', 'planet', 'Graviton'], ['', 'eyeDark', 'Unattuned'], ['photon', 'sun', 'Photon']] as const).map(([id, icon, name]) => <button key={name} disabled={ro} aria-pressed={now === id} className={`${now === id ? 'on' : ''} ${id}`} onClick={() => to(id)}><Icon name={icon} size={26} />{name}</button>)}</div>
      <Head note={now ? undefined : 'attune first'}>Solar manifestations</Head>
      <StrikeRows s={s} strikes={strikes} />
      <Head note={now ? `showing the ${now} side` : undefined}>Attuned abilities</Head>
      <Cards>{surge && card(surge.name, surge.actions, surge.text, surge.traits, true)}{attuned.map((f) => card(f.name, f.actions, featAsAction(f).text, f.traits))}</Cards>
      <Head note="10 minutes to change">Re-forge your solar weapon</Head>
      <PickControls c={c} set={set} owner="class" defs={classPicks(c).filter((d) => d.key.startsWith('solar-'))} />
      <HowItWorks c={c} names={['Stellar Attunement', 'Solar Manifestations', 'Stellar Senses', 'Stellar Partition', 'Gravitas']} />
    </>
  );
};

const Soldier: FC<P> = (props) => {
  const { c, set, s } = props;
  const p = play(props), style = s.subclasses[0], foes = p.list('suppressed'), area = s.strikes.filter((x) => x.traits.some((t) => /^(Area|Automatic)/.test(t)));
  const guns = area.length ? area : s.strikes.filter((x) => x.range);
  return (
    <>
      <State icon="bullets" on={foes.length > 0} title={foes.length ? `${foes.length} suppressed` : 'Nobody suppressed'} buttons={foes.length > 0 && <Act main onClick={() => p.put({ suppressed: '' })}>My turn starts</Act>}>
        Enemies that fail their save against your area attacks take −1 to attacks and −10 feet to Speeds until your next turn.
      </State>
      <Names label="Suppressed enemies" names={foes} max={12} placeholder="Enemy" onChange={(suppressed) => p.put({ suppressed })} />
      <div className="stats ct-gap"><Stat label="Class DC" value={s.classDC} note="Reflex against your area attacks" />{s.armorWorn && <Stat label="Armor" value={<span className="word">{s.armorWorn.name}</span>} />}</div>
      <Head note={area.length ? 'area and automatic weapons' : 'no area weapon in hand'}>Heavy weapons</Head>
      <StrikeRows s={s} strikes={guns} />
      <Head>Each time you fire</Head>
      <Cards><Card icon="target" title="1. Primary target" note="Free Strike before the area attack" on><RulesText text={feature('soldier', 'Primary Target')?.text ?? ''} /></Card>
        {style ? <Card icon={style.icon} title={`2. ${style.name}`} note="Your fighting style" on><RulesText text={style.text} /></Card> : <NoPick>Pick your fighting style on the Subclass step.</NoPick>}</Cards>
      <Head>Soldier actions</Head>
      <Acts c={c} set={set} rows={myFeats(c, 'Soldier').filter((f) => f.actions).map((f) => featRow(f))} />
      <HowItWorks c={c} names={['Suppressing Fire', 'Primary Target', 'Walking Armory', 'Fearsome Bulwark']} />
    </>
  );
};

const Witchwarper: FC<P> = (props) => {
  const { c, set, s } = props;
  const p = play(props), on = p.num('field') > 0, held = Boolean(p.get('sustained')), para = s.subclasses.find((o) => o.id.startsWith('paradox')), anchor = s.subclasses.find((o) => o.id.startsWith('anchor')), feats = myFeats(c, 'Anchoring');
  const sustain = () => p.put({ sustained: '1' });
  // It ends at the end of the next turn unless it was Sustained during that turn.
  const nextTurn = () => (p.get('fresh') ? p.put({ fresh: '' }) : held ? p.put({ sustained: '', field: p.num('field') + 1 }) : p.put({ field: 0 }));
  return (
    <>
      <State icon="portal" on={on} title={on ? 'Quantum field active' : 'No quantum field'} buttons={on ? <>{!held && <Act main onClick={sustain}>Sustain ◆</Act>}<Act onClick={nextTurn}>End my turn</Act><Act onClick={() => p.put({ field: 0, sustained: '', fresh: '' })}>Dismiss</Act></> : <Act main onClick={() => p.put({ field: 1, fresh: '1', sustained: '' })}>Warp Reality</Act>}>
        {on ? p.get('fresh') ? 'You just made it. It lasts until the end of your next turn unless you Sustain it.' : held ? 'Sustained this turn. It carries on.' : 'It ends when this turn does, unless you Sustain it or use an anchoring ability.' : 'One action, or free when you roll initiative with Quantum Pulse.'}
      </State>
      <div className="stats"><Stat label="Size" value={c.level >= 19 ? '100' : '20'} note="foot burst" /><Stat label="Range" value="100" note="feet" /><Stat label="Spell DC" value={s.spell?.dc ?? '—'} /></div>
      <Head>Inside your field</Head>
      {!para && <NoPick>Pick your paradox on the Subclass step.</NoPick>}
      <Cards>{para && <Card icon={para.icon} title={`${para.name} field`} note="Your paradox" on={on} off={!on}><RulesText text={labeled(para.text, 'Quantum Field')} /></Card>}
        {anchor && <Card icon={anchor.icon} title={anchor.name} note="Your anchor"><Part name="Always" lit><RulesText text={labeled(anchor.text, 'Anchor Benefit')} /></Part><Part name="Anchoring effect" lit={on}><RulesText text={labeled(anchor.text, 'Anchoring Effect')} /></Part></Card>}</Cards>
      <Head note="each one also Sustains your field">Anchoring abilities</Head>
      {!feats.length && <NoPick>None yet. They come from witchwarper feats.</NoPick>}
      <Cards>{feats.map((f) => <Card key={f.id} icon="planet" title={f.name} cost={f.actions} off={!on} more={featAsAction(f).text} action={<Act main off={!on} onClick={sustain}>Use and Sustain</Act>} />)}</Cards>
      <Head>Warp spells</Head>
      <Focus c={c} set={set} />
      <SpellRows c={c} s={s} rows={grantedSpells(c).filter((g) => g.spell?.type === 'Focus').map((g) => ({ name: g.name, sub: g.why, action: <Act off={!focusLeft(c)} onClick={() => set(spendFocus(c))}>Cast</Act> }))} />
      <HowItWorks c={c} names={['Quantum Field', 'Paradox', 'Anchor', 'Warped Infinities']} />
    </>
  );
};

/** What each class calls its tab, and what's in it. Alchemists have had the Alchemy tab all along. */
export const CLASS_TABS: Record<string, { name: string; Body: FC<P> }> = {
  animist: { name: 'Apparitions', Body: Animist }, barbarian: { name: 'Rage', Body: Barbarian }, champion: { name: 'Cause', Body: Champion }, commander: { name: 'Tactics', Body: Commander },
  exemplar: { name: 'Ikons', Body: Exemplar }, guardian: { name: 'Taunt', Body: Guardian }, gunslinger: { name: 'Way', Body: Gunslinger }, inventor: { name: 'Innovation', Body: Inventor },
  investigator: { name: 'Cases', Body: Investigator }, kineticist: { name: 'Elements', Body: Kineticist }, monk: { name: 'Stances', Body: Monk }, oracle: { name: 'Curse', Body: Oracle },
  psychic: { name: 'Psyche', Body: Psychic }, ranger: { name: 'Prey', Body: Ranger }, sorcerer: { name: 'Bloodline', Body: Sorcerer }, swashbuckler: { name: 'Panache', Body: Swashbuckler },
  thaumaturge: { name: 'Implements', Body: Thaumaturge }, witch: { name: 'Familiar', Body: Witch }, wizard: { name: 'Arcane Bond', Body: Wizard },
  envoy: { name: 'Directives', Body: Envoy }, mystic: { name: 'Vitality', Body: Mystic }, operative: { name: 'Aim', Body: Operative }, solarian: { name: 'Attunement', Body: Solarian },
  soldier: { name: 'Suppression', Body: Soldier }, witchwarper: { name: 'Quantum Field', Body: Witchwarper },
};

export function ClassTab(props: P) {
  const { c, set } = props, Body = CLASS_TABS[c.classId ?? '']?.Body;
  if (!Body) return null;
  return (
    <div className="class-tab">
      <Body key={c.classId} {...props} />
      <div className="ct-rest"><Act off={!classNeedsRest(c)} title="A full night's rest and daily preparations: clears what this tab counted, and refills spells and Focus Points" onClick={() => set(fullRest(c))}>☾ Full rest</Act></div>
    </div>
  );
}
