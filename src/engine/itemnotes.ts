// The bonuses an item gives, in a few words, for lists: "+2 item bonus to attack rolls". Read from its numbers and its text.
import type { ItemDef } from '../rules/types';
import { versionsOf } from '../rules/library';

interface Bonus { value: number; type: string; to: string; /** The whole sentence it comes from. */ from: string }
const plain = (s: string) => s.replace(/\*\*/g, '').replace(/\[\[[^\]]*\]\] ?/g, '').replace(/\s+/g, ' ').trim();
const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 2).replace(/[\s,;]+\S*$/, '')}…` : s);
/** "+1 item bonus to Stealth checks while wearing the armor" → what it is and what it applies to. */
const GIVES = /\+(\d+) (item|circumstance|status) bonus(?:es)? (?:to|on) ((?:[^.;:,()]|, (?=[^.;:()]*?\b(?:and|or)\b [^.;:()]*(?:checks|DCs?|rolls|saves|throws)))+)/g;
const CUT = /\s*(?:, )?\b(?:while|when|whenever|if|until|for (?:\d|the next|one)|and (?:you|your|the|it|a|an|add|can|increas\w+|makes?|don't|aren't|are|when|allows?|gains?)|but|or use|(?:made )?(?:with|using) it|that|against which|as long)\b.*$/;
const tidy = (to: string) => clip(to.replace(CUT, '').replace(/ (?:or|and|using)$/, '').trim(), 90);
/** "to the check" says nothing on its own, away from the sentence before it. */
const VAGUE = /^(?:(?:such|these|those|the|this|that) (?:triggering )?(?:checks?|rolls?)|checks?|)$/;

const bonusesIn = (text: string): Bonus[] => plain(text).split(/(?<=[.;]) /).flatMap((from) =>
  [...from.matchAll(GIVES)].map((m) => ({ value: Number(m[1]), type: m[2], to: tidy(m[3]), from })));

const grades = (name: string) => name.match(/\(([^)]*)\)$/)?.[1].toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 3) ?? [];
/** Bonuses the shared description gives this version. A sentence about another version ("virtuoso instruments give...") doesn't count. */
function sharedBonuses(item: ItemDef): Bonus[] {
  const own = grades(item.name);
  const others = versionsOf(item).flatMap((v) => grades(v.name)).filter((w) => !own.includes(w));
  return bonusesIn(item.text).filter((b) => !others.some((w) => new RegExp(`\\b${w}\\b`, 'i').test(b.from)));
}
const phrase = (b: Bonus) => (VAGUE.test(b.to) ? clip(b.from, 200) : `+${b.value} ${b.type} bonus to ${b.to}`);

/** This version's own rules text, without the lines about crafting and how it is worn. */
const ownText = (item: ItemDef) => plain((item.version ?? '').split('\n').filter((l) => !/^\*\*(Craft Requirements|Usage|PFS Note)\*\*/.test(l)).join(' ')).replace(/^• /, '').replace(/ • /g, ' · ');

/** "The item bonus is +2": the shared text says what it is a bonus to. */
function raisedBonus(item: ItemDef, own: string): string {
  if (bonusesIn(own).some((b) => !VAGUE.test(b.to))) return '';
  const m = own.match(/\bbonus(?:es)?(?: and penalty)? (?:is|are|increases? to) \+(\d+)|\+(\d+) item bonus(?=[,.]| and)/);
  const open = plain(item.text).match(/\b(item|circumstance|status) bonus(?:es)? (?:equal to [^.;:()]*? )?(?:to|on) ([^.;:()]+)/);
  const first = sharedBonuses(item)[0] ?? (open && { type: open[1], to: tidy(open[2]) });
  return m && first && !VAGUE.test(first.to) ? `+${m[1] ?? m[2]} ${first.type} bonus to ${first.to}` : '';
}

/**
 * The bonuses this version of an item gives, or what else sets it apart, in one line: "+2 item bonus to attack rolls",
 * "The bomb deals 1d8 fire damage...". Empty for plain gear.
 */
export function versionLine(item: ItemDef): string {
  const out: string[] = [];
  const grade = (t: string) => Number(item.traits.find((x) => x.startsWith(`${t} `))?.split(' ')[1] ?? 0);
  const attack = item.kind === 'armor' ? 0 : item.potency ?? grade('Tracking'), saves = item.resilient ?? grade('Resilient');
  if (attack) out.push(`+${attack} item bonus to attack rolls`);
  if (saves) out.push(`+${saves} item bonus to saving throws`);
  const own = ownText(item);
  if (own) {
    const raised = raisedBonus(item, own);
    if (raised) out.push(raised);
    if (!raised || /\d+d\d+|Hit Points/.test(own)) out.push(clip(own, 150));
  } else out.push(...sharedBonuses(item).slice(0, 2).map(phrase));
  return [...new Set(out)].join(' · ');
}
