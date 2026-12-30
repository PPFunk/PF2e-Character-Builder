// Picking a deity: a row of names, then a card with what the deity asks of followers and what it gives
// (divine skill, favored weapon, font, domains, sanctification, cleric spells). Used on the Background
// step (anyone may worship a deity) and the Subclass step (clerics and champions must).
import type { Choices } from './engine/character';
import { backgroundBoostOptions } from './engine/character';
import { deityBackground, getDeity, needsDeity, sanctificationOf } from './engine/deity';
import { CAUSE_SANCTIFICATION, deitiesFor, deityAttributes, getDomain, type DeityDef } from './rules/deities';
import { isSf } from './rules/sources';
import { ATTRIBUTE_NAMES } from './rules/types';
import { Icon } from './icons';

type Set = (p: Partial<Choices>) => void;

/** Picks that depend on the deity (domains, devotion spell) are cleared when the deity changes. */
function dropDeityPicks(c: Choices): Record<string, string> {
  return Object.fromEntries(Object.entries(c.picks ?? {}).filter(([k]) => !/\/domain$/.test(k) && k !== 'class/devotion'));
}

export function changeDeity(c: Choices, id: string | null): Partial<Choices> {
  const patch: Partial<Choices> = { deityId: id, sanctification: null, picks: dropDeityPicks(c) };
  const d = id ? deitiesFor(isSf(c.sources)).find((x) => x.id === id) : undefined;
  // A cleric's divine font must be one the new deity grants.
  if (c.spells.font && d && !d.font.includes(c.spells.font.toLowerCase())) patch.spells = { ...c.spells, font: '' };
  // Deity backgrounds: the boost has to be one of the new deity's attributes.
  const next = { ...c, ...patch };
  if (deityBackground(c) && c.backgroundBoost && !backgroundBoostOptions(next).includes(c.backgroundBoost)) patch.backgroundBoost = null;
  return patch;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function DeityCard({ c, set, d }: { c: Choices; set?: Set; d: DeityDef }) {
  const sanct = sanctificationOf(c);
  const cause = c.classId === 'champion' ? Object.entries(CAUSE_SANCTIFICATION).find(([k]) => Object.values(c.subclass).includes(k))?.[1] : undefined;
  const canPick = set && !d.sanctMust && d.sanctification.length > 0 && !cause;
  const attrs = deityAttributes(d);
  const features = [
    { icon: 'prayer', label: 'Areas of concern', value: cap(d.areas) },
    { icon: 'skill', label: 'Divine skill', value: d.skill ?? 'None' },
    { icon: 'sword', label: 'Favored weapon', value: d.weapons.join(' or ') },
    { icon: 'medic', label: 'Divine font', value: d.font.map(cap).join(' or ') },
    { icon: 'boosts', label: 'Divine attributes', value: attrs.length ? attrs.map((a) => ATTRIBUTE_NAMES[a]).join(' or ') : 'Any' },
    { icon: 'halo', label: 'Sanctification', value: !d.sanctification.length ? 'None' : `${d.sanctMust ? 'Must be' : 'Can be'} ${d.sanctification.join(' or ')}` },
  ];
  return (
    <div className="deity-card">
      <h3>{d.name} <span className="row-sub">{d.epithet}</span></h3>
      <p className="desc">{d.summary}</p>
      <div className="features">
        {features.map((f) => (
          <div key={f.label} className="feature" title={f.label}>
            <span className="ring small"><Icon name={f.icon} size={20} /></span>
            <span><small>{f.label}</small>{f.value}</span>
          </div>
        ))}
      </div>
      <p><b>Edicts:</b> {cap(d.edicts)}.</p>
      <p><b>Anathema:</b> {cap(d.anathema)}.</p>
      <p><b>Domains:</b> {d.domains.map((x) => {
        const dom = getDomain(x);
        return dom?.spell ? `${x} (${dom.spell})` : x;
      }).join(', ')}{d.altDomains.length ? `. Alternate: ${d.altDomains.join(', ')}` : ''}.</p>
      <p><b>Cleric spells:</b> {d.clericSpells.join(', ')}.</p>
      <div className="deity-sanct">
      {canPick && (
        <div className="boost-row">
          <span>Sanctification</span>
          <div className="picker">
            <button className={!c.sanctification ? 'on' : ''} onClick={() => set({ sanctification: null })}>None</button>
            {d.sanctification.map((x) => <button key={x} className={c.sanctification === x ? 'on' : ''} onClick={() => set({ sanctification: x as 'holy' | 'unholy' })}>{cap(x)}</button>)}
          </div>
        </div>
      )}
      {cause && <p className="small">Your cause makes you {cause}{d.sanctification.includes(cause) ? '' : `, but ${d.name} doesn't allow ${cause} followers`}.</p>}
      {!canPick && !cause && sanct && <p className="small">You are {sanct}: you gain the {sanct} trait.</p>}
      </div>
      <p className="small"><a href={d.url} target="_blank" rel="noreferrer">{d.name} on Archives of Nethys</a></p>
    </div>
  );
}

export function DeityPicker({ c, set }: { c: Choices; set: Set }) {
  const list = deitiesFor(isSf(c.sources));
  const d = getDeity(c);
  const needed = needsDeity(c) || deityBackground(c);
  return (
    <div className="deity-picker">
      <h3>Deity {needed ? '' : <small className="row-sub">(optional)</small>}</h3>
      <p className="hint">{needed
        ? 'Your deity sets your divine skill, favored weapon, divine font and domains.'
        : 'Anyone can worship a deity. It matters most for clerics and champions, and for feats that mention your deity.'}</p>
      <div className="picker deity-names">
        {!needed && <button className={!d ? 'on' : ''} onClick={() => set(changeDeity(c, null))}>No deity</button>}
        {list.map((x) => <button key={x.id} className={d?.id === x.id ? 'on' : ''} onClick={() => x.id !== d?.id && set(changeDeity(c, x.id))}>{x.name}</button>)}
      </div>
      {d && <DeityCard c={c} set={set} d={d} />}
    </div>
  );
}
