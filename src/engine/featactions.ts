// Feats that are actions themselves (Sudden Charge ◆◆, Terrifying Croak ◆, Shield Block ⟲...), sorted into the
// Actions tab's groups: class feats under the class, archetype feats under the archetypes, ancestry and heritage feats under the ancestry, the rest apart.
import type { FeatDef } from '../rules/types';
import type { ActionDef } from '../rules/pf2e-actions';
import { backgroundFeat } from '../rules/pf2e';
import type { Choices } from './character';
import { backgroundSkill, featSlots, getBackground, getClass, getFeat, getFeatByName, getHeritage, grantedFeatNames } from './character';
import { getDeity } from './deity';
import { archetypeFeatsTaken, archetypeGrantedFeats } from './archetypes';

export type FeatActionGroup = 'class' | 'archetype' | 'ancestry' | 'other';
export interface FeatAction { feat: FeatDef; group: FeatActionGroup; level: number }

/** The feat's cost ("Two Actions", "Reaction"...), or '' when it is not something you spend actions on. */
export const isAction = (f: FeatDef) => Boolean(f.actions && f.actions.trim());

/** Every feat the character has (picked or granted) that is an action, reaction or free action. */
export function featActions(c: Choices): FeatAction[] {
  const out: FeatAction[] = [];
  const seen = new Set<string>();
  const add = (feat: FeatDef | undefined, group: FeatActionGroup, level: number) => {
    if (!feat || !isAction(feat) || seen.has(feat.name)) return;
    seen.add(feat.name);
    out.push({ feat, group, level });
  };
  // Archetype feats, class feats an archetype lists, and class feats taken through one (Basic Maneuver).
  const viaArchetype = new Set(archetypeFeatsTaken(c).map((x) => x.slot.key));
  const own = getClass(c)?.name ?? '';
  for (const slot of featSlots(c)) {
    const feat = getFeat(c.feats[slot.key]);
    if (!feat) continue;
    const archetype = Boolean(slot.of) || (viaArchetype.has(slot.key) && !feat.traits.includes(own));
    add(feat, archetype ? 'archetype' : slot.type === 'ancestry' ? 'ancestry' : slot.type === 'class' ? 'class' : 'other', slot.level);
  }
  const fromArchetype = new Set(archetypeGrantedFeats(c));
  const heritage = new Set(getHeritage(c)?.feats ?? []);
  const bg = getBackground(c);
  const bgFeat = bg ? backgroundFeat(bg, backgroundSkill(c)).replace("your deity's skill", getDeity(c)?.skill ?? "your deity's skill") : '';
  for (const name of grantedFeatNames(c)) {
    const group: FeatActionGroup = fromArchetype.has(name) ? 'archetype' : heritage.has(name) ? 'ancestry' : name === bgFeat ? 'other' : 'class';
    add(getFeatByName(name, c.classId, c.sources), group, 1);
  }
  return out;
}

/** A feat written out like an entry of the actions list, so the Actions and Combat tabs can show it the same way. */
export function featAsAction(f: FeatDef): ActionDef {
  const head = [
    f.frequency && `**Frequency** ${f.frequency}`,
    f.trigger && `**Trigger** ${f.trigger}`,
    f.requirements && `**Requirements** ${f.requirements}`,
  ].filter(Boolean);
  return { name: f.name, actions: f.actions, traits: f.traits, url: f.url, text: [...head, f.text].join('\n'), source: f.source };
}
