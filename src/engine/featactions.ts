// Feats that are actions themselves (Sudden Charge ◆◆, Terrifying Croak ◆, Shield Block ⟲...), sorted into the
// Actions tab's groups: class feats under the class, ancestry and heritage feats under the ancestry, the rest apart.
import type { FeatDef } from '../rules/types';
import type { ActionDef } from '../rules/pf2e-actions';
import { backgroundFeat } from '../rules/pf2e';
import type { Choices } from './character';
import { backgroundSkill, featSlots, getBackground, getFeat, getFeatByName, getHeritage, grantedFeatNames } from './character';
import { getDeity } from './deity';

export type FeatActionGroup = 'class' | 'ancestry' | 'other';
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
  for (const slot of featSlots(c)) {
    const id = c.feats[slot.key];
    if (!id) continue;
    add(getFeat(id), slot.type === 'ancestry' ? 'ancestry' : slot.type === 'class' ? 'class' : 'other', slot.level);
  }
  const heritage = new Set(getHeritage(c)?.feats ?? []);
  const bg = getBackground(c);
  const bgFeat = bg ? backgroundFeat(bg, backgroundSkill(c)).replace("your deity's skill", getDeity(c)?.skill ?? "your deity's skill") : '';
  for (const name of grantedFeatNames(c)) {
    const group: FeatActionGroup = heritage.has(name) ? 'ancestry' : name === bgFeat ? 'other' : 'class';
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
