// Every source book's generated content in one place, each entry tagged with its book.
import { feats as pcFeats, classFeatures as pcFeatures } from './pf2e-feats';
import { feats as pc2Feats, classFeatures as pc2Features } from './pf2e-pc2-feats';
import { spells as pcSpells } from './pf2e-spells';
import { spells as pc2Spells } from './pf2e-pc2-spells';
import { items as pcItems } from './pf2e-items';
import { items as pc2Items } from './pf2e-pc2-items';
import type { FeatDef, ItemDef, SpellDef } from './types';

const PC2 = 'player-core-2';
export const feats: FeatDef[] = [...pcFeats, ...pc2Feats.map((f) => ({ ...f, source: PC2 }))];
export const classFeatures = { ...pcFeatures, ...pc2Features };
export const spells: SpellDef[] = [...pcSpells, ...pc2Spells.map((s) => ({ ...s, source: PC2 }))];
export const items: ItemDef[] = [...pcItems, ...pc2Items.map((i) => ({ ...i, source: PC2 }))];
