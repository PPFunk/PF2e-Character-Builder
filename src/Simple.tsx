// The sheet's Simple tab: the few things a new player needs, in plain words. It shows the same numbers as the other tabs.
import { useState } from 'react';
import type { ReactNode } from 'react';
import { fullRest } from './engine/classtab';
import { ActionRules, actionSections, DamageNotes, HitNotes, SpellDetail } from './App';
import { ACTION_GLYPH, actionGlyph } from './ActionChoices';
import { useReadOnly } from './Common';
import { RollCheck, RollDamage } from './Dice';
import { fxClass } from './Effects';
import { Icon } from './icons';
import { dcSentence } from './engine/checkdcs';
import { hasAlchemy } from './engine/alchemy';
import { spellBonuses } from './engine/bonuses';
import { bonusContext } from './engine/character';
import type { buildSheet, Choices } from './engine/character';
import { toLines } from './engine/dice';
import { currentHp } from './engine/hp';
import { actionHint, mainStrikes, simpleSpells } from './engine/simple';
import type { SimpleSpell } from './engine/simple';
import { spellRoll } from './engine/spells';
import type { ActionDef } from './rules/pf2e-actions';
import { SKILL_HINTS } from './rules/simple';

type SheetData = NonNullable<ReturnType<typeof buildSheet>>;
type TabProps = { c: Choices; set: (patch: Partial<Choices>) => void; s: SheetData };
const fmt = (n: number) => (n >= 0 ? `+${n}` : `−${-n}`);
const REACTION = 'Reaction';

/** Shows the first few rows, with a link for the rest. */
function Few({ rows, show, noun }: { rows: ReactNode[]; show: number; noun: string }) {
  const [all, setAll] = useState(false);
  const more = rows.length - show;
  return (
    <>
      {all ? rows : rows.slice(0, show)}
      {more > 0 && <button className="link simple-more" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show ${more} more ${more === 1 ? noun : noun.replace(/y$/, 'ie').concat('s')}`}</button>}
    </>
  );
}

function Cost({ actions }: { actions: string }) {
  if (actions === REACTION || actions === 'Free Action') return <span className="simple-cost">{actions === REACTION ? 'Reaction' : 'Free'}</span>;
  return <span className="simple-cost act" title={actions}>{actionGlyph(actions)}</span>;
}

/** Something you can do: icon, name, one plain sentence and the cost. Tap it for the full rules when there are any. */
function DoRow({ icon, name, hint, actions, a, c }: { icon: string; name: string; hint: string; actions: string; a?: ActionDef; c?: Choices }) {
  const [open, setOpen] = useState(false);
  const against = a && c ? dcSentence(a, c) : '';
  const body = <><Icon name={icon} size={26} /><span><span className="simple-name">{name}</span><span className="simple-hint">{hint}{against && ` ${against}`}</span></span><Cost actions={actions} /></>;
  return (
    <div className="simple-item">
      {a ? <button className="simple-row" aria-expanded={open} onClick={() => setOpen(!open)}>{body}</button> : <div className="simple-row">{body}</div>}
      {open && a && <ActionRules a={a} c={c} />}
    </div>
  );
}

function RollRow({ icon, name, hint, bonus, parts, fx, label }: { icon: string; name: string; hint: string; bonus: number; parts: Parameters<typeof toLines>[0]; fx?: number; label: string }) {
  return (
    <div className="simple-item simple-row">
      <Icon name={icon} size={26} />
      <span><span className="simple-name">{name}</span><span className="simple-hint">{hint}</span></span>
      <RollCheck className={`pill ${fxClass(fx)}`} label={label} bonus={bonus} parts={toLines(parts)} />
    </div>
  );
}

function AttackCard({ s, x }: { s: SheetData; x: SheetData['strikes'][number] }) {
  // Starfinder area weapons don't roll to hit: everyone in the area rolls to dodge.
  const area = x.traits.some((t) => /^Area\b/.test(t));
  const tracking = Number(x.traits.find((t) => /^Tracking /.test(t))?.match(/\d+/)?.[0] ?? 0);
  const later = (p: { second: number; third: number }) => `${fmt(x.attack + p.second)} for the 2nd attack, ${fmt(x.attack + p.third)} for the 3rd`;
  const name = x.name.replace(/ \(2 hands\)$/, '');
  const damage = <RollDamage className={`simple-roll ${fxClass(x.fx?.dmg)}`} label={`${x.name}: damage`} text={x.damage} parts={x.damageParts}><span>{area ? 'Roll damage' : 'If you hit, roll damage'}</span><b>{x.damage}</b></RollDamage>;
  return (
    <div className="simple-attack">
      <div className="simple-attack-head"><Icon name={x.range ? 'target' : name === 'Fist' ? 'fist' : 'sword'} size={26} /><span>{name === 'Fist' ? 'Attack with your fists' : `Attack: ${name}`}</span><span className="simple-cost act">{ACTION_GLYPH[area ? 'Two Actions' : 'Single Action']}</span></div>
      <div className="simple-rolls">
        {area ? <div className="simple-roll"><span>Enemies in the area roll Reflex</span><b>against {s.classDC + tracking}</b></div>
          : <RollCheck className={`simple-roll main ${fxClass(x.fx?.hit)}`} label={`${x.name}: to hit`} bonus={x.attack} parts={toLines(x.attackParts)}><span>Roll to hit</span><b>d20 {fmt(x.attack)}</b></RollCheck>}
        {damage}
      </div>
      <HitNotes x={x} />
      <DamageNotes name={x.name} b={x} parts={x.damageParts} />
      <span className="simple-hint">{area ? `Anyone who rolls lower takes the full damage. ${s.classDC + tracking} or higher means half.`
        : <>Attacking again in the same turn is harder: {later(x.penalty)}{x.penalty.label ? ` (${x.penalty.label})` : ''}.{x.otherPenalties.map((p) => ` With ${p.label} (${p.when}): ${later(p)}.`).join('')}{x.range ? ` Range ${x.range.replace(/\.$/, '')}.` : ''}</>}{x.reloadHint ? ` ${x.reloadHint}` : ''}</span>
    </div>
  );
}

function SpellRow({ c, x, onUse }: { c: Choices; x: SimpleSpell; onUse?: (x: SimpleSpell) => void }) {
  const [open, setOpen] = useState(false);
  const base = spellRoll(x.spell, x.rank, x.attack, x.dc);
  const bonus = spellBonuses(bonusContext(c), x.spell, x.rank, x.fromSlot, base.damage);
  const heals = /healing/.test(bonus.damage);
  const toHit = /^[+-]\d+$/.test(base.hit);
  const save = !toHit && !heals && x.spell.defense && !/^AC$/i.test(x.spell.defense) ? x.spell.defense.replace(/^basic /i, '') : '';
  const parts = [{ label: x.spell.name, value: base.damage }, ...bonus.applied];
  const rolls = /\d+d\d+/.test(bonus.damage);
  return (
    <div className={`simple-item simple-spell ${x.use === null ? 'spent' : ''}`}>
      <div className="simple-row">
        <button className="simple-spell-text" aria-expanded={open} onClick={() => setOpen(!open)}>
          <span className="simple-name">{x.spell.name}{x.left !== undefined && <small> ×{x.left}</small>} <span className="act" title={x.spell.actions}>{actionGlyph(x.spell.actions)}</span></span>
          <span className="simple-hint">{x.spell.summary}</span>
        </button>
        {onUse && x.use !== undefined && <button className="use" disabled={!x.use} onClick={() => onUse(x)}>{x.use ? 'Cast' : 'Used'}</button>}
      </div>
      {(toHit || rolls || save) && <div className="simple-spell-rolls">
        {toHit && <RollCheck className="pill" label={`${x.spell.name}: spell attack`} bonus={Number(base.hit)} parts={toLines(x.parts)}>To hit {fmt(Number(base.hit))}</RollCheck>}
        {rolls && <RollDamage className="pill" label={`${x.spell.name}: ${heals ? 'healing' : 'damage'}`} text={bonus.damage} parts={parts} />}
        {save && <span className="simple-hint">Target rolls {save} against {x.dc}</span>}
      </div>}
      {open && <div className="feat-detail"><SpellDetail s={x.spell} /></div>}
    </div>
  );
}

const SAVES: Record<string, [string, string]> = {
  Fortitude: ['hp', 'Resist poison, sickness and cold'], Reflex: ['speed', 'Dodge explosions and traps'], Will: ['seer', 'Resist fear and mind tricks'],
};

export function SimpleTab({ c, set, s }: TabProps) {
  const ro = useReadOnly();
  const cur = currentHp(c, s.hp);
  const sections = actionSections(c, s).filter((x) => ['class', 'archetype', 'ancestry', 'feat'].includes(x.id));
  // Only what costs actions in a fight; exploration and downtime abilities stay on the Actions tab.
  const special = sections.flatMap((x) => x.rows).filter((e) => !e.dim && /Action|Reaction/.test(e.a.actions) && !e.a.traits.some((t) => /^(Exploration|Downtime)$/.test(t)))
    .filter((e) => e.key !== 'Shield Block' || s.shield);
  const mine = special.filter((e) => e.a.actions !== REACTION), reactions = special.filter((e) => e.a.actions === REACTION);
  const spells = simpleSpells(c, s);
  const spentAny = Boolean(c.used && (Object.values(c.used.slots).some(Boolean) || Object.values(c.used.ranks).some((n) => n > 0) || c.used.focus > 0 || c.used.font > 0));
  const skills = s.skills.filter((x) => x.rank > 0).sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
  const squares = Math.floor(s.speed / 5);
  const strikes = mainStrikes(s);

  return (
    <div className="simple">
      <div className="simple-mean">
        <div><b>AC {s.ac}</b>Enemies need {s.ac} or higher to hit you.</div>
        <div><b>Hit Points {cur} of {s.hp}</b>{cur === 0 ? "You're knocked out and dying. Your friends need to help you!" : `At 0 you're knocked out and start dying.${ro ? '' : ' Tap your Hit Points above when you get hurt or healed.'}`}</div>
        <div><b>Speed {s.speed} feet</b>{squares} square{squares === 1 ? '' : 's'} on the map each time you move.</div>
      </div>
      <div className="simple-cols">
        <section>
          <h2>On your turn</h2>
          <p className="simple-lead">You get 3 actions <span className="act">◆◆◆</span> each turn. Spend them on any of these, in any order.</p>
          <Few show={2} noun="weapon" rows={strikes.map((x) => <AttackCard key={x.name} s={s} x={x} />)} />
          <DoRow icon="speed" name="Move" hint={`Walk up to ${s.speed} feet.`} actions="Single Action" />
          {s.shield && <DoRow icon="shield" name="Raise your shield" hint={`Armor Class goes up by ${s.shield.ac} until your next turn.`} actions="Single Action" />}
          <Few show={5} noun="ability" rows={mine.map((e) => <DoRow key={e.key} icon="lightning" name={e.a.name} hint={actionHint(e.a)} actions={e.a.actions} a={e.a} c={c} />)} />
          {hasAlchemy(c) && <p className="simple-lead">Your bombs and elixirs are on the Alchemy tab.</p>}
          {reactions.length > 0 && <>
            <h3>When it isn't your turn</h3>
            <p className="simple-lead">You get 1 reaction each round.</p>
            <Few show={4} noun="reaction" rows={reactions.map((e) => <DoRow key={e.key} icon={e.key === 'Shield Block' ? 'heartShield' : 'axe'} name={e.a.name} actions={e.a.actions} a={e.a} c={c}
              hint={e.key === 'Shield Block' && s.shield ? `With your shield raised, take up to ${s.shield.hardness} less damage from a weapon or claw hit.` : actionHint(e.a)} />)} />
          </>}
          {spells.length > 0 && <>
            <div className="simple-spell-head"><h2>Your spells</h2>
              {!ro && <button className="reset" disabled={!spentAny} onClick={() => set(fullRest(c))} title="A full night's rest gives all your spells back">☾ Full rest</button>}</div>
            <p className="simple-lead">Casting uses actions too: count the <span className="act">◆</span> next to the name. Tap a spell to read it.</p>
            {spells.map((g) => (
              <div key={g.id}>
                <h3>{g.title} <small>{g.note}</small></h3>
                <Few show={5} noun="spell" rows={g.rows.map((x) => <SpellRow key={x.key} c={c} x={x} onUse={ro ? undefined : (y) => y.use && set({ used: y.use })} />)} />
              </div>
            ))}
          </>}
        </section>
        <section>
          <h2>When the GM asks for a roll</h2>
          <p className="simple-lead">{ro ? 'Roll a d20 and add the bonus.' : 'Tap the number. It rolls a d20 and adds your bonus.'}</p>
          <h3>Staying safe</h3>
          {s.saves.map((x) => <RollRow key={x.name} icon={SAVES[x.name]?.[0] ?? 'shield'} name={x.name} hint={SAVES[x.name]?.[1] ?? ''} label={`${x.name} save`} bonus={x.total} parts={x.parts} fx={x.fx} />)}
          <h3>Noticing things</h3>
          <RollRow icon="eye" name="Perception" hint="Spot danger, and see who goes first in a fight" label="Perception check" bonus={s.perception} parts={s.perceptionParts} fx={s.fx.perception} />
          {s.initiative !== s.perception && <RollRow icon="speed" name="Initiative" hint="When a fight starts, see who goes first" label="Initiative" bonus={s.initiative} parts={s.initiativeParts} />}
          {skills.length > 0 && <>
            <h3>What you're good at</h3>
            <Few show={3} noun="skill" rows={skills.map((x) => {
              const hint = SKILL_HINTS[x.name];
              return <RollRow key={x.name} icon={hint?.icon ?? 'book'} name={x.name} hint={hint?.text ?? `Know about ${x.name.replace(/ Lore$/, '').toLowerCase()}`} label={`${x.name} check`} bonus={x.total} parts={x.parts} fx={x.fx} />;
            })} />
          </>}
        </section>
      </div>
      <p className="simple-foot">Everything else, like feats, gear and notes, is in the other tabs.</p>
    </div>
  );
}
