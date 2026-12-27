// Every source book's generated content in one place, each entry tagged with its book.
import { feats as pcFeats, classFeatures as pcFeatures } from './pf2e-feats';
import { feats as pc2Feats, classFeatures as pc2Features } from './pf2e-pc2-feats';
import { spells as pcSpells } from './pf2e-spells';
import { spells as pc2Spells } from './pf2e-pc2-spells';
import { items as pcItems } from './pf2e-items';
import { items as pc2Items } from './pf2e-pc2-items';
import { feats as sfFeats, classFeatures as sfFeatures } from './sf2e-feats';
import { spells as sfSpells } from './sf2e-spells';
import { items as sfItems } from './sf2e-items';
import { archetypeFeats } from './library-data';
import { libraryGear } from './library-gear';
import type { FeatDef, ItemDef, SpellDef } from './types';

const PC2 = 'player-core-2';
const SF = 'sf-player-core';
// Feats and spells Archives of Nethys lists twice, as first printed and as reprinted: these are the old printings.
// Only the reprint is offered; the old one is still known, because a saved character may have picked it.
const OLD_PRINTINGS = new Set(['water-step-455', 'master-of-many-styles-480', 'unstoppable-juggernaut-1167', 'spell-mastery-1169', 'ultimate-flexibility-1171', 'form-lock-1753',
  'advanced-monastic-weaponry-5997', 'imprint-message-551', 'object-reading-553', 'chilling-spray-571', 'ill-omen-578']);
const current = (x: { id: string }) => !OLD_PRINTINGS.has(x.id);
/** Every feat, including old printings, for looking up a saved pick. */
export const allFeatPrintings: FeatDef[] = [...pcFeats, ...pc2Feats.map((f) => ({ ...f, source: PC2 })), ...sfFeats.map((f) => ({ ...f, source: SF })), ...archetypeFeats];
export const feats = allFeatPrintings.filter(current);
export const classFeatures = { ...pcFeatures, ...pc2Features, ...sfFeatures };
/** Every spell, including old printings, for looking up a saved pick. */
export const allSpellPrintings: SpellDef[] = [...pcSpells, ...pc2Spells.map((s) => ({ ...s, source: PC2 })), ...sfSpells.map((s) => ({ ...s, source: SF }))];
export const spells = allSpellPrintings.filter(current);
// Starfinder prices are in credits. The app counts money in copper pieces, and 1 credit is worth 1 silver
// piece (a new character has 150 credits, a Pathfinder one 15 gold), so credits are stored ×10.
const printings: ItemDef[] = [...pcItems, ...pc2Items.map((i) => ({ ...i, source: PC2 })), ...sfItems.map((i) => ({ ...i, price: i.price * 10, source: SF }))];
// Archives of Nethys lists some weapons twice, as first printed and as reprinted (Bola, Khopesh...). Offer only the newest, which has the highest number.
const printing = (i: ItemDef) => Number(i.id.match(/\d+$/)?.[0] ?? 0);
const newest = new Map<string, ItemDef>();
for (const i of printings) {
  const key = `${i.source ?? ''}|${i.kind}|${i.name}`;
  const other = newest.get(key);
  if (!other || printing(i) > printing(other)) newest.set(key, i);
}
const shopGear = [...newest.values()];
const fromLibrary = libraryGear(shopGear);
export const items: ItemDef[] = [...shopGear, ...fromLibrary];
/** Every item, including old printings: saved characters may own one. */
export const allPrintings: ItemDef[] = [...printings, ...fromLibrary];
