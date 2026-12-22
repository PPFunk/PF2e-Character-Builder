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
import type { FeatDef, ItemDef, SpellDef } from './types';

const PC2 = 'player-core-2';
const SF = 'sf-player-core';
export const feats: FeatDef[] = [...pcFeats, ...pc2Feats.map((f) => ({ ...f, source: PC2 })), ...sfFeats.map((f) => ({ ...f, source: SF })), ...archetypeFeats];
export const classFeatures = { ...pcFeatures, ...pc2Features, ...sfFeatures };
export const spells: SpellDef[] = [...pcSpells, ...pc2Spells.map((s) => ({ ...s, source: PC2 })), ...sfSpells.map((s) => ({ ...s, source: SF }))];
// Starfinder prices are in credits. The app counts money in copper pieces, and 1 credit is worth 1 silver
// piece (a new character has 150 credits, a Pathfinder one 15 gold), so credits are stored ×10.
export const items: ItemDef[] = [...pcItems, ...pc2Items.map((i) => ({ ...i, source: PC2 })), ...sfItems.map((i) => ({ ...i, price: i.price * 10, source: SF }))];
