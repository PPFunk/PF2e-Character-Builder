// Actions, reactions and free actions that come from a heritage. Their rules text is never typed here: it is either an
// entry of the actions list (`listed`) or a part of the heritage's own text.
import type { Heritage } from './types';
import type { ActionDef } from './pf2e-actions';
import { actionLists } from './actions';

/** An action written out in the heritage's text, under its own bold name (Tail Toxin...). */
interface Inline { name: string; actions: string; traits: string[] }
/** Something the heritage lets you spend actions on, without a name in the book: `name` is ours, `part` finds its sentences. */
interface Unnamed extends Inline { part: RegExp }

const LISTED: Record<string, string> = {
  'ancient-blooded-dwarf': 'Call on Ancient Blood',
  'jinxed-halfling': 'Jinx',
  'sharpshooter-automaton': 'Automaton Aim',
  'sf-defiant-shirren': 'Rebellious Defiance',
  'sf-iridescent-shirren': 'Shimmering Dazzle',
  'sf-unbound-lashunta': 'Unbound Mind',
};

const INLINE: Record<string, Inline> = {
  'elfbane-hobgoblin': { name: 'Resist Elf Magic', actions: 'Reaction', traits: [] },
  'frilled-lizardfolk': { name: 'Threatening Approach', actions: 'Two Actions', traits: [] },
  'kaleidoscopic-athamaru': { name: 'Dazzle Seeker', actions: 'Reaction', traits: ['Misfortune'] },
  'pelagic-merfolk': { name: 'Shielding Wave', actions: 'Single Action', traits: ['Primal', 'Water'] },
  'slabsoul-minotaur': { name: 'Raise Slabs', actions: 'Two Actions', traits: ['Divine', 'Earth'] },
  'poisonhide-tripkee': { name: 'Toxic Skin', actions: 'Reaction', traits: ['Poison'] },
  'venomtail-kobold': { name: 'Tail Toxin', actions: 'Single Action', traits: ['Manipulate'] },
};

const UNNAMED: Record<string, Unnamed> = {
  'chameleon-gnome': { name: 'Shift Coloration', actions: 'Single Action', traits: [], part: /When you're in an area where.*$/s },
  'unseen-lizardfolk': { name: 'Shift Coloration', actions: 'Single Action', traits: [], part: /When you're in an area where.*$/s },
  'lantern-surki': { name: 'Shed Light', actions: 'Single Action', traits: ['Light', 'Magical', 'Manipulate'], part: /You can use an Interact action to shed light.*?another Interact action\./s },
  'fruit-leshy': { name: 'Healing Fruit', actions: 'Single Action', traits: ['Healing', 'Vitality'], part: /At dawn each day.*$/s },
  'sharp-eared-catfolk': { name: 'Point Out by Sound', actions: 'Free Action', traits: [], part: /As long as you're aware of a creature via sound.*$/s },
  'sf-meyel-s-chosen-pahtra': { name: 'Reroll a Failed Save', actions: 'Free Action', traits: ['Fortune'], part: /The first time each day.*$/s },
  'sf-prismeni': { name: 'Connect a Starship to the Drift', actions: '', traits: ['Concentrate'], part: /If you're Piloting a starship.*?as normal\./s },
};

/** The heritage's rules without the list of feats that need it (the page has its own). */
const ownText = (h: Heritage) => h.summary.replace(/\s*Feats that require [^.]*\.\.\..*$/s, '');
const inlineStart = (h: Heritage) => (INLINE[h.id] ? ownText(h).indexOf(`**${INLINE[h.id].name}**`) : -1);

/** The heritage's description. An action written out in it is left off, because it is shown on its own. */
export function heritageText(h: Heritage): string {
  const at = inlineStart(h);
  return (at < 0 ? ownText(h) : ownText(h).slice(0, at)).trim();
}

/** The special actions a heritage gives, written like entries of the actions list. */
export function heritageActions(h: Heritage | undefined): ActionDef[] {
  if (!h) return [];
  const from = { url: h.url ?? '', source: h.source };
  if (LISTED[h.id]) {
    const a = actionLists(h.id.startsWith('sf-')).byName.get(LISTED[h.id]);
    return a ? [a] : [];
  }
  const x = INLINE[h.id];
  if (x) return [{ ...x, ...from, text: ownText(h).slice(inlineStart(h) + x.name.length + 4).replace(/^\s*\([^)]*\)\s*/, '').replace(/;\s*(?=\*\*)/g, '\n').trim() }];
  const u = UNNAMED[h.id];
  return u ? [{ name: u.name, actions: u.actions, traits: u.traits, ...from, text: ownText(h).match(u.part)?.[0] ?? '' }] : [];
}
