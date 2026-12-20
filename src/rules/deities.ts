// Deities and cleric domains. The data comes from scripts/import_deities.py (deities-data.ts).
import { domains as DOMAINS, pfDeities, sfDeities } from './deities-data';
import type { Attribute, Skill } from './types';

export interface DeityDef {
  id: string; name: string; epithet: string; summary: string;
  areas: string; edicts: string; anathema: string;
  /** Divine attributes, as full words ("Constitution"). */
  attributes: string[];
  /** Divine font: "heal", "harm" or both. */
  font: string[];
  /** Divine skill. */
  skill: string | null;
  /** Favored weapons (Starfinder gods often have a Starfinder and a Pathfinder weapon). */
  weapons: string[];
  domains: string[]; altDomains: string[];
  /** "holy" / "unholy" that a follower can take; sanctMust = they must take it. */
  sanctification: string[]; sanctMust: boolean;
  clericSpells: string[];
  url: string; source: string;
}
export interface DomainDef { name: string; summary: string; spell: string | null; advanced: string | null; url: string }

// Starfinder data writes domains in lower case ("cities"): match the Pathfinder spelling.
const title = (x: string) => x.replace(/\b\w/g, (m) => m.toUpperCase());
// Archives of Nethys cuts summaries off mid-sentence ("…"): keep the whole sentences.
const wholeSentences = (t: string) => (/…$/.test(t) && /[.!?]\s/.test(t) ? t.slice(0, t.search(/[.!?][^.!?]*…$/) + 1) : t);
const tidy = (d: DeityDef): DeityDef => ({ ...d, summary: wholeSentences(d.summary), domains: d.domains.map(title), altDomains: d.altDomains.map(title) });
const PF = pfDeities.map(tidy), SF = sfDeities.map(tidy);
export const DEITIES: DeityDef[] = [...PF, ...SF];
export const DOMAINS_LIST: DomainDef[] = DOMAINS;
export const getDeityById = (id: string | null | undefined) => (id ? DEITIES.find((d) => d.id === id) : undefined);
export const deitiesFor = (sf: boolean) => (sf ? SF : PF);
export const getDomain = (name: string) => DOMAINS.find((d) => d.name === name);

const ATTR: Record<string, Attribute> = { Strength: 'str', Dexterity: 'dex', Constitution: 'con', Intelligence: 'int', Wisdom: 'wis', Charisma: 'cha' };
export const deityAttributes = (d: DeityDef): Attribute[] => d.attributes.map((a) => ATTR[a]).filter(Boolean);
export const deitySkill = (d: DeityDef | undefined): Skill | null => (d?.skill as Skill) ?? null;

/** Champion causes and the sanctification each needs. */
export const CAUSE_SANCTIFICATION: Record<string, 'holy' | 'unholy'> = {
  'cause-grandeur': 'holy', 'cause-justice': 'holy', 'cause-liberation': 'holy', 'cause-redemption': 'holy',
  'cause-desecration': 'unholy', 'cause-iniquity': 'unholy', 'cause-obedience': 'unholy',
};
