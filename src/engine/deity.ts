// A character's deity and what it gives: divine skill, favored weapon, divine font, sanctification,
// cleric spells, domains, and the deity-based backgrounds and feats.
import { CAUSE_SANCTIFICATION, deitiesFor, getDeityById, getDomain, type DeityDef } from '../rules/deities';
import { isSf } from '../rules/sources';
import type { Skill } from '../rules/types';
import type { Choices } from './character';
import { featsAt, getBackground, getClass, getSubclasses, skillRanksAt } from './character';
import { apprenticeOf } from './optional';
import { activePicks } from './picks';
import { spellByName } from './spells';
import type { SpellDef } from '../rules/types';

/** The character's deity, if it belongs to the game they're in. */
export function getDeity(c: Choices): DeityDef | undefined {
  const d = getDeityById(c.deityId);
  return d && deitiesFor(isSf(c.sources)).includes(d) ? d : undefined;
}

/** Classes that must worship a deity. */
export const needsDeity = (c: Choices) => ['cleric', 'champion'].includes(apprenticeOf(c)?.id ?? c.classId ?? '') || isAvenger(c);
/** The avenger racket uses the deity's skill and favored weapon. */
export const isAvenger = (c: Choices) => c.classId === 'rogue' && c.subclass?.racket === 'racket-avenger';

/** Backgrounds built around a deity: the deity's skill and attributes. */
export const DEITY_BACKGROUNDS = ['raised-by-belief', 'sf-raised-by-belief', 'sf-disciple'];
export const deityBackground = (c: Choices) => DEITY_BACKGROUNDS.includes(c.backgroundId ?? '');

/** Skills a deity trains, with why (cleric/champion class feature, a background, Divine Bond). */
export function deitySkillGrants(c: Choices): Skill[] {
  const d = getDeity(c);
  if (!d?.skill) return [];
  const out: Skill[] = [];
  if (needsDeity(c)) out.push(d.skill as Skill);
  if (featsAt(c, c.level).some((f) => f.name === 'Divine Bond')) out.push(d.skill as Skill);
  return out;
}

/** Holy, unholy or neither. A champion's cause decides; otherwise the deity ("must") or the player ("can"). */
export function sanctificationOf(c: Choices): 'holy' | 'unholy' | null {
  const d = getDeity(c);
  const cause = getSubclasses(c).map((o) => CAUSE_SANCTIFICATION[o.id]).find(Boolean);
  if (c.classId === 'champion' && cause) return cause;
  if (!d || !d.sanctification.length) return null;
  if (d.sanctMust) return d.sanctification[0] as 'holy' | 'unholy';
  const pick = c.sanctification;
  return pick && d.sanctification.includes(pick) ? pick : null;
}

/** Is this weapon one of the deity's favored weapons? */
export function isFavoredWeapon(c: Choices, weaponName: string): boolean {
  const d = getDeity(c);
  const n = weaponName.toLowerCase().replace(/ \(.*\)$/, '');
  return Boolean(d?.weapons.some((w) => w.toLowerCase() === n || (w === 'Fist' && n === 'fist')));
}

/** Font spells the deity allows ("Heal", "Harm"). */
export const fontOptions = (c: Choices): string[] => {
  const d = getDeity(c);
  return d ? d.font.map((f) => f[0].toUpperCase() + f.slice(1)) : ['Heal', 'Harm'];
};

/** Domains a cleric can pick with Domain Initiate: the deity's domains, then its alternate domains. */
export function domainOptions(c: Choices): { id: string; name: string; note?: string }[] {
  const d = getDeity(c);
  if (!d) return [];
  return [...d.domains.map((x) => ({ x, alt: false })), ...d.altDomains.map((x) => ({ x, alt: true }))]
    .filter(({ x }) => getDomain(x))
    .map(({ x, alt }) => ({ id: x, name: x, note: `${getDomain(x)!.spell}${alt ? ', alternate domain' : ''}` }));
}


/** Options for deity pickers: domains, advanced domain spells (from domains already picked), devotion spells. */
export function deityPickOptions(c: Choices, what: 'domain' | 'advanced' | 'devotion', takenElsewhere: string[]): { id: string; name: string; note?: string; disabled?: boolean }[] {
  const d = getDeity(c);
  if (what === 'devotion') {
    const font = d?.font ?? ['heal'];
    return [
      { id: 'Lay on Hands', name: 'Lay on Hands', note: font.includes('heal') ? 'heals the living, hurts undead' : `${d?.name ?? 'your deity'} doesn't grant heal`, disabled: !font.includes('heal') },
      { id: 'Touch of the Void', name: 'Touch of the Void', note: font.includes('harm') ? 'heals undead, hurts the living' : `${d?.name ?? 'your deity'} doesn't grant harm`, disabled: !font.includes('harm') },
      { id: 'Shields of the Spirit', name: 'Shields of the Spirit', note: 'protects allies in your aura while your shield is raised' },
    ];
  }
  if (what === 'advanced') {
    const mine = domainsPicked(c);
    return mine.map((x) => ({ id: x, name: x, note: getDomain(x)?.advanced ?? undefined, disabled: takenElsewhere.includes(x) }));
  }
  if (!d) return [];
  return domainOptions(c).map((o) => ({ ...o, disabled: takenElsewhere.includes(o.id) }));
}

/** Domains picked with Domain Initiate, Deity's Domain or the cloistered doctrine. */
export const domainsPicked = (c: Choices): string[] =>
  activePicks(c).filter((p) => p.def.pick.kind === 'deity' && p.def.pick.what === 'domain').map((p) => p.value);

/** Focus spells from the deity: domain spells, advanced domain spells and the champion's devotion spell. */
export function deityFocusSpells(c: Choices): { name: string; why: string; /** Slot or feature the pick belongs to. */ owner: string }[] {
  const out: ReturnType<typeof deityFocusSpells> = [];
  for (const p of activePicks(c)) {
    if (p.def.pick.kind !== 'deity') continue;
    const dom = getDomain(p.value);
    if (p.def.pick.what === 'domain' && dom?.spell) out.push({ name: dom.spell, why: `${p.value} domain spell`, owner: p.owner });
    if (p.def.pick.what === 'advanced' && dom?.advanced) out.push({ name: dom.advanced, why: `${p.value} advanced domain spell`, owner: p.owner });
    if (p.def.pick.what === 'devotion') out.push({ name: p.value, why: 'Devotion spell', owner: p.owner });
  }
  return out;
}

/** The deity's cleric spells that exist in the app, with their spells. */
export function deityClericSpells(c: Choices): SpellDef[] {
  return (getDeity(c)?.clericSpells ?? []).map((n) => spellByName(n)).filter((s): s is SpellDef => Boolean(s));
}

/** Starfinder Deific Obedience: the deity's 1st-rank cleric spell, innate, once per day at 3rd rank (4th once legendary in Religion). */
export function deityInnateSpells(c: Choices): { spell: SpellDef; why: string; innate: boolean; perDay?: number; tradition: string; castRank?: number }[] {
  if (!featsAt(c, c.level).some((f) => f.name === 'Deific Obedience')) return [];
  const first = deityClericSpells(c).find((s) => s.rank === 1);
  if (!first) return [];
  const legendary = skillRanksAt(c, c.level).Religion >= 4;
  return [{ spell: first, why: 'Deific Obedience', innate: true, perDay: 1, tradition: 'Divine', castRank: legendary ? 4 : 3 }];
}


/** Feats that need a deity to work. */
export const DEITY_FEATS = ['Divine Bond', 'Deific Obedience', 'Deadly Simplicity', 'Domain Initiate', "Deity's Domain", 'Religious Talisman', 'Cleric Dedication', 'Champion Dedication'];

/** Feats taken that need a deity, when none is picked. */
export function deityFeatProblems(c: Choices): string[] {
  if (getDeity(c)) return [];
  const names = [...new Set(featsAt(c, c.level).map((f) => f.name).filter((n) => DEITY_FEATS.includes(n)))];
  return names.length && !needsDeity(c) ? [`${names.join(', ')} ${names.length > 1 ? 'need' : 'needs'} a deity: pick one on the Background step.`] : [];
}

/** What still needs choosing about the deity. */
export function deityProblems(c: Choices): string[] {
  const p: string[] = [];
  const d = getDeity(c);
  const cls = apprenticeOf(c) ?? getClass(c);
  if (!d && needsDeity(c)) p.push(`Pick your deity (${cls?.name ?? 'your class'} needs one).`);
  if (!d && deityBackground(c)) p.push(`Pick your deity (${getBackground(c)?.name} background).`);
  if (d && c.classId === 'champion') {
    const cause = getSubclasses(c).map((o) => CAUSE_SANCTIFICATION[o.id]).find(Boolean);
    if (cause && !d.sanctification.includes(cause)) p.push(`${d.name} doesn't allow ${cause} followers, so this cause doesn't fit. Pick another deity or cause.`);
  }
  return p;
}
