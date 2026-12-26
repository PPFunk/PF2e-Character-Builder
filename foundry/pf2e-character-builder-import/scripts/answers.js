// Matches the questions Foundry asks while adding items ("Select a muse") with the choices made in the app.

/** Lower case letters and digits only, so "Bull's-Eye" and "bulls eye" are the same. */
export const norm = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
/** The name without a choice added at the end: "Domain Initiate (Fire)" → "Domain Initiate". */
export const bare = (s) => String(s ?? '').replace(/(?: \([^()]*\))+$/, '');

/** Every way a choice in Foundry's window can be written: its label, its value, or what is inside the value. */
export function choiceNames(choice, localize = (x) => x) {
  const out = [localize(choice.label ?? '')];
  const v = choice.value;
  if (typeof v === 'string') {
    // An item ("Compendium.pf2e.classfeatures.Item.Enigma"), a path ("system.skills.arcana.rank") or a plain word.
    if (/^Compendium\./.test(v)) out.push(v.split('.Item.')[1]);
    else if (/^system\.skills\./.test(v)) out.push(v.split('.')[2]);
    else out.push(v);
  } else if (v && typeof v === 'object') for (const k of ['slug', 'dragonType', 'type', 'value', 'name']) if (typeof v[k] === 'string') out.push(v[k]);
  return new Set(out.map(norm).filter(Boolean));
}

/**
 * The app's answers for one import. `use` sets the ones for the item being added right now; each of those is used once,
 * in order (two skills, two lessons...).
 */
export class AnswerBook {
  /** @param options granted: answers of feats that come from something else; common: answers that fit anywhere, any number of times;
   *  ranks: final skill ranks; lores: names; rankNow(skill): the rank the Foundry character has so far */
  constructor({ granted = [], common = [], ranks = {}, lores = [], rankNow = () => 0, localize } = {}) {
    this.localize = localize;
    this.granted = granted.map(prepared);
    this.common = common.map(prepared);
    this.ranks = Object.fromEntries(Object.entries(ranks).map(([s, r]) => [norm(s), r]));
    this.lores = lores.map(norm);
    this.rankNow = rankNow;
    this.left = [];
  }

  use(answers) { this.left = answers.map(prepared); }

  /** The choice to take for a question asked by `itemName`, or null to let the player decide. */
  take(itemName, choices, allowCustom = false) {
    const asked = new Set([norm(itemName), norm(bare(itemName))]);
    const names = choices.map((c) => choiceNames(c, this.localize));
    const find = (a) => {
      for (const p of a.pick) { const i = names.findIndex((n) => n.has(norm(p))); if (i >= 0) return choices[i]; }
      return null;
    };
    const mine = (a) => a.on.some((n) => asked.has(n));
    for (const [list, fits] of [[this.left, mine], [this.left, (a) => a.any && !mine(a)], [this.granted, mine], [this.common, mine]]) {
      for (const a of list.filter(fits)) {
        const hit = find(a);
        if (!hit) continue;
        if (list !== this.common) list.splice(list.indexOf(a), 1);
        return hit;
      }
    }
    if (allowCustom) {
      const i = this.left.findIndex(mine);
      if (i >= 0) { const [a] = this.left.splice(i, 1); return { value: a.pick[0], label: a.pick[0], custom: true }; }
    }
    return this.skill(choices, names, mine);
  }

  /** Questions about skills and Lores the app has no separate answer for. */
  skill(choices, names, mine) {
    const skillOf = (n) => [...n].find((x) => x in this.ranks);
    const skills = names.map(skillOf);
    if (skills.length && skills.every(Boolean)) {
      // The skill comes from something added later, so Foundry doesn't list it yet (Assurance). Short lists are fixed ones.
      if (choices.length > 4) {
        const i = this.left.findIndex((a) => mine(a) && a.pick.some((p) => this.ranks[norm(p)] > 0));
        if (i >= 0) {
          const [a] = this.left.splice(i, 1);
          const skill = a.pick.map(norm).find((p) => this.ranks[p] > 0);
          const value = choices[0].value;
          if (typeof value === 'string') return { value: value.replace(skills[0], skill), label: a.pick[0] };
        }
      }
      // Otherwise one the character is trained in, first of all one that nothing else has trained yet.
      const trained = skills.map((s, i) => ({ s, i })).filter(({ s }) => this.ranks[s] > 0);
      const hit = trained.find(({ s }) => this.rankNow(s) < 1) ?? (choices.length <= 4 ? trained[0] : undefined);
      return hit ? choices[hit.i] : null;
    }
    const lore = names.findIndex((n) => [...n].some((x) => this.lores.includes(x)));
    return lore >= 0 ? choices[lore] : null;
  }
}
const prepared = (a) => ({ ...a, on: a.on.map(norm) });
