// Every source book's generated content in one place, each entry tagged with its book.
import { feats as pcFeats, classFeatures as pcFeatures } from './pf2e-feats';
import { feats as pc2Feats, classFeatures as pc2Features } from './pf2e-pc2-feats';
import { spells as pcSpells } from './pf2e-spells';
import { spells as pc2Spells } from './pf2e-pc2-spells';
import { items as pcItems } from './pf2e-items';
import { items as pc2Items } from './pf2e-pc2-items';
import { feats as hotwFeats } from './pf2e-hotw-feats';
import { spells as hotwSpells } from './pf2e-hotw-spells';
import { items as hotwItems } from './pf2e-hotw-items';
import { BODY_ARMOR, HOTW } from './pf2e-hotw';
import { feats as tvFeats } from './pf2e-tv-feats';
import { spells as tvSpells } from './pf2e-tv-spells';
import { items as tvItems } from './pf2e-tv-items';
import { feats as woiFeats, classFeatures as woiFeatures } from './pf2e-woi-feats';
import { spells as woiSpells } from './pf2e-woi-spells';
import { items as woiItems } from './pf2e-woi-items';
import { feats as bcFeats, classFeatures as bcFeatures } from './pf2e-bc-feats';
import { spells as bcSpells } from './pf2e-bc-spells';
import { items as bcItems } from './pf2e-bc-items';
import { feats as roeFeats, classFeatures as roeFeatures } from './pf2e-roe-feats';
import { spells as roeSpells } from './pf2e-roe-spells';
import { items as roeItems } from './pf2e-roe-items';
import { feats as daFeats, classFeatures as daFeatures } from './pf2e-da-feats';
import { spells as daSpells } from './pf2e-da-spells';
import { items as daItems } from './pf2e-da-items';
import { feats as ggFeats, classFeatures as ggFeatures } from './pf2e-gg-feats';
import { spells as ggSpells } from './pf2e-gg-spells';
import { items as ggItems } from './pf2e-gg-items';
import { BATTLECRY, DARK, GUNS, INNOVATION_ARMOR, RAGE, WAR } from './pf2e-classbooks';
import { feats as sfFeats, classFeatures as sfFeatures } from './sf2e-feats';
import { spells as sfSpells } from './sf2e-spells';
import { items as sfItems } from './sf2e-items';
import { archetypeFeats } from './library-data';
import { libraryGear } from './library-gear';
import type { FeatDef, ItemDef, SpellDef } from './types';

const PC2 = 'player-core-2';
const TV = 'treasure-vault';
const SF = 'sf-player-core';
const from = <T,>(source: string, list: T[]) => list.map((x) => ({ ...x, source }));
// Feats and spells Archives of Nethys lists twice, as first printed and as reprinted: these are the old printings.
// Only the reprint is offered; the old one is still known, because a saved character may have picked it.
const OLD_PRINTINGS = new Set(['water-step-455', 'master-of-many-styles-480', 'unstoppable-juggernaut-1167', 'spell-mastery-1169', 'ultimate-flexibility-1171', 'form-lock-1753',
  'advanced-monastic-weaponry-5997', 'imprint-message-551', 'object-reading-553', 'chilling-spray-571', 'ill-omen-578']);
const current = (x: { id: string }) => !OLD_PRINTINGS.has(x.id);
/** Every feat, including old printings, for looking up a saved pick. */
export const allFeatPrintings: FeatDef[] = [...pcFeats, ...from(PC2, pc2Feats), ...from(HOTW, hotwFeats), ...from(TV, tvFeats), ...from(WAR, woiFeats), ...from(BATTLECRY, bcFeats), ...from(RAGE, roeFeats), ...from(DARK, daFeats), ...from(GUNS, ggFeats), ...from(SF, sfFeats), ...archetypeFeats];
export const feats = allFeatPrintings.filter(current);
export const classFeatures = { ...pcFeatures, ...pc2Features, ...woiFeatures, ...bcFeatures, ...roeFeatures, ...daFeatures, ...ggFeatures, ...sfFeatures };
/** Every spell, including old printings, for looking up a saved pick. */
export const allSpellPrintings: SpellDef[] = [...pcSpells, ...from(PC2, pc2Spells), ...from(HOTW, hotwSpells), ...from(TV, tvSpells), ...from(WAR, woiSpells), ...from(BATTLECRY, bcSpells), ...from(RAGE, roeSpells), ...from(DARK, daSpells), ...from(GUNS, ggSpells), ...from(SF, sfSpells)];
export const spells = allSpellPrintings.filter(current);
// Starfinder prices are in credits. The app counts money in copper pieces, and 1 credit is worth 1 silver
// piece (a new character has 150 credits, a Pathfinder one 15 gold), so credits are stored ×10.
const printings: ItemDef[] = [...pcItems, ...from(PC2, pc2Items), ...from(HOTW, hotwItems), ...from(TV, tvItems), ...from(WAR, woiItems), ...from(BATTLECRY, bcItems), ...from(RAGE, roeItems), ...from(DARK, daItems), ...from(GUNS, ggItems), ...sfItems.map((i) => ({ ...i, price: i.price * 10, source: SF }))];
// Archives of Nethys lists some weapons twice, as first printed and as reprinted (Bola, Khopesh...). Offer only the newest, which has the highest number.
const printing = (i: ItemDef) => Number(i.id.match(/\d+$/)?.[0] ?? 0);
const newest = new Map<string, ItemDef>();
for (const i of printings) {
  const key = `${i.source ?? ''}|${i.kind}|${i.name}`;
  const other = newest.get(key);
  if (!other || printing(i) > printing(other)) newest.set(key, i);
}
// Two books can print the same item, on one page (Gauntlet Bow): keep it once, for whoever has either book.
const pages = new Map<string, ItemDef>();
for (const i of newest.values()) {
  const other = pages.get(i.id);
  pages.set(i.id, other ? { ...other, also: [...(other.also ?? []), i.source!] } : i);
}
const shopGear = [...pages.values()];
const fromLibrary = libraryGear(shopGear);
export const items: ItemDef[] = [...shopGear, ...fromLibrary];
/** Every item, including old printings (saved characters may own one) and armor that is part of a character's body. */
export const allPrintings: ItemDef[] = [...printings, ...fromLibrary, ...Object.values(BODY_ARMOR), ...Object.values(INNOVATION_ARMOR)];
