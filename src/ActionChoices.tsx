import { layOutTables } from './rules/tables';
import type { ReactNode } from 'react';
import { ACTION_CHOICES } from './rules/action-choices';
import { AreaText } from './AreaShapes';

export const ACTION_GLYPH: Record<string, string> = { 'Single Action': '◆', 'Two Actions': '◆◆', 'Three Actions': '◆◆◆', Reaction: '⟲', 'Free Action': '◇' };
/** Action symbols for any cost text, including ranges and either-or costs ("Single Action to Two Actions" → "◆ to ◆◆"). */
export function actionGlyph(actions: string): string {
  if (ACTION_GLYPH[actions]) return ACTION_GLYPH[actions];
  const parts = actions.split(/ (to|or) /);
  if (parts.length > 1 && parts.every((x, i) => (i % 2 ? true : Boolean(ACTION_GLYPH[x])))) return parts.map((x, i) => (i % 2 ? ` ${x} ` : ACTION_GLYPH[x])).join('');
  return actions;
}
const COST_LABEL: Record<string, string> = { 'Single Action': '1 action', 'Two Actions': '2 actions', 'Three Actions': '3 actions', Reaction: 'Reaction', 'Free Action': 'Free action' };
/** A cost in words for tooltips and screen readers: "1 to 3 actions", "2 or 3 actions", "Reaction". */
export function costWords(actions: string): string {
  const parts = actions.split(/ (to|or) /);
  if (!parts.every((x, i) => i % 2 || COST_LABEL[x])) return actions;
  return parts.map((x, i) => (i % 2 ? ` ${x} ` : i < parts.length - 1 ? COST_LABEL[x].replace(/ actions?$/, '') : COST_LABEL[x])).join('');
}
const COSTS = ['Single Action', 'Two Actions', 'Three Actions'];

export interface ActionChoice { cost: string; traits?: string; text: string }
export interface ChoiceSplit { before: string; choices: ActionChoice[]; after: string; note?: string }

const MARKER = /^\[\[([^\]]+)\]\]\s*(.*)$/;

/**
 * Splits rules text around its "how many actions you spend" choices, so they can be shown one under the
 * other (1 action, then 2, then 3). Three kinds are found:
 * - lines the importer marked [[Single Action]], [[Two Actions]]... (Heal, Harm);
 * - Starfinder envoy "Lead by Example" lines (1 action, or 2 actions for the extra effect);
 * - hand-written summaries in rules/action-choices.ts for spells that describe the choice in a paragraph.
 */
export function splitActionChoices(text: string, name = '', actions = ''): ChoiceSplit {
  const lines = text.split('\n');
  const first = lines.findIndex((l) => MARKER.test(l));
  if (first >= 0) {
    let last = first;
    while (last + 1 < lines.length && MARKER.test(lines[last + 1])) last++;
    const choices = lines.slice(first, last + 1).map((l) => {
      const [, cost, rest] = l.match(MARKER)!;
      const t = rest.match(/^(?:\*\*)?\(([^)]+)\)(?:\*\*)?\s*(.*)$/);
      return t ? { cost, traits: t[1], text: t[2] } : { cost, text: rest };
    });
    return { before: lines.slice(0, first).join('\n'), choices, after: stripMarkers(lines.slice(last + 1).join('\n')) };
  }
  const lead = lines.findIndex((l) => /^\*\*Lead by Example\*\*\s*If you (?:used|spends?|spend) two actions,/i.test(l));
  if (lead >= 0 && actions.startsWith('Single Action')) {
    const extra = lines[lead].replace(/^\*\*Lead by Example\*\*\s*If you (?:used|spends?|spend) two actions,\s*/i, '');
    return {
      before: lines.slice(0, lead).join('\n'),
      choices: [
        { cost: 'Single Action', text: 'The effect above.' },
        { cost: 'Two Actions', traits: 'Lead by Example', text: `The effect above, and also: ${extra.charAt(0).toUpperCase()}${extra.slice(1)}` },
      ],
      after: lines.slice(lead + 1).join('\n'),
    };
  }
  const summary = / to /.test(actions) ? ACTION_CHOICES[name] : undefined;
  if (summary) {
    const h = lines.findIndex((l) => l.startsWith('**Heightened'));
    const cut = h >= 0 ? h : lines.length;
    return {
      before: lines.slice(0, cut).join('\n'),
      choices: summary.map((t, i) => ({ cost: COSTS[i], text: t })),
      after: lines.slice(cut).join('\n'),
      note: 'A quick summary of the rules above, before heightening.',
    };
  }
  return { before: text, choices: [], after: '' };
}

/** "Single Action to Three Actions" as "◆ to ◆◆◆ (1 to 3 actions)"; one cost as "◆◆ (2 actions)". */
export function costLabel(actions: string): string {
  const [a, b] = actions.split(' to ');
  if (!ACTION_GLYPH[a] || (b && !ACTION_GLYPH[b])) return actions;
  if (!b) return `${ACTION_GLYPH[a]} (${COST_LABEL[a]})`;
  return `${ACTION_GLYPH[a]} to ${ACTION_GLYPH[b]} (${COST_LABEL[a].split(' ')[0]} to ${COST_LABEL[b]})`;
}

/** Text with any leftover [[Two Actions]] markers turned into action symbols. */
export function stripMarkers(text: string): string {
  return text.replace(/\[\[([^\]]+)\]\]/g, (_, c: string) => ACTION_GLYPH[c] ?? c);
}

/** The choices, one under the other, each with its action symbols and cost. */
export function ActionChoiceList({ choices, note }: { choices: ActionChoice[]; note?: string }) {
  return (
    <div className="act-choices">
      <div className="act-choices-title">Choose how many actions to spend</div>
      {choices.map((ch, i) => (
        <div key={i} className="act-choice">
          <div className="act-choice-head">
            <span className="act-choice-glyph" aria-hidden="true">{ACTION_GLYPH[ch.cost] ?? ''}</span>
            <b>{COST_LABEL[ch.cost] ?? ch.cost}</b>
            {ch.traits && <span className="act-choice-traits">{ch.traits === 'Lead by Example' ? ch.traits : `adds the ${ch.traits} trait${ch.traits.includes(',') ? 's' : ''}`}</span>}
          </div>
          <div className="act-choice-text"><AreaText text={ch.text.replace(/\*\*/g, '')} /></div>
        </div>
      ))}
      {note && <p className="small act-choices-note">{note}</p>}
    </div>
  );
}

/** Rules text where any action choices are pulled out into the list above. `render` draws the rest as usual. */
export function ActionText({ text, name, actions, render }: { text: string; name?: string; actions?: string; render: (text: string) => ReactNode }) {
  const laidOut = layOutTables(text);
  const p = splitActionChoices(laidOut, name, actions);
  if (!p.choices.length) return <>{render(laidOut)}</>;
  return (
    <>
      {p.before && render(p.before)}
      <ActionChoiceList choices={p.choices} note={p.note} />
      {p.after && render(p.after)}
    </>
  );
}
