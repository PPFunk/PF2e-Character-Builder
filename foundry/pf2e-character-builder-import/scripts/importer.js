// Builds a Foundry character from a file saved by the PF2E Character Builder app.
// Everything is created from the Pathfinder system's own compendiums, the same way as dragging it onto the sheet,
// so rules automation works as usual.
import { AnswerBook, bare, norm } from './answers.js';

export const MODULE = 'pf2e-character-builder-import';
const PACKS = {
  ancestry: ['pf2e.ancestries'], heritage: ['pf2e.heritages'], background: ['pf2e.backgrounds'], class: ['pf2e.classes'], deity: ['pf2e.deities'],
  feat: ['pf2e.feats-srd', 'pf2e.classfeatures'], spell: ['pf2e.spells-srd'], gear: ['pf2e.equipment-srd'],
};
/** Item types this add-on creates and replaces on an update. Effects and conditions on the character are kept. */
const BUILD_TYPES = ['ancestry', 'heritage', 'background', 'class', 'deity', 'feat', 'action', 'lore', 'spell', 'spellcastingEntry'];
const GEAR_TYPES = ['ammo', 'armor', 'backpack', 'book', 'consumable', 'equipment', 'shield', 'treasure', 'weapon'];

/** Reads a file's text and checks that it is one of ours. Throws an Error with a message for the player. */
export function parseCharacter(text) {
  let data;
  try { data = JSON.parse(text); } catch { throw new Error("This isn't a character file from the PF2E Character Builder."); }
  if (data?.format !== 'pf2e-character-builder') throw new Error("This isn't a character file from the PF2E Character Builder.");
  if (data.version !== 1) throw new Error('This file is from a newer version of the app. Update this add-on in Foundry first.');
  return data;
}

// ---------- Compendiums ----------

const indexes = new Map();
async function indexOf(packId) {
  if (!indexes.has(packId)) {
    const pack = game.packs.get(packId);
    indexes.set(packId, pack ? [...(await pack.getIndex({ fields: ['system.slug', 'system.traits.value', 'system.level.value'] }))] : []);
  }
  return indexes.get(packId);
}
/** Looks an item up by name. Names shared by several feats ("Counterspell (Prepared)") are told apart by their traits. */
export function bestMatch(entries, name, traits = []) {
  const n = norm(name), b = norm(bare(name));
  const exact = entries.find((e) => norm(e.name) === n);
  if (exact) return exact;
  const score = (e) => (e.system?.traits?.value ?? []).filter((t) => traits.includes(t)).length + (norm(e.name) === b ? 0.5 : 0);
  return entries.filter((e) => norm(bare(e.name)) === b).sort((x, y) => score(y) - score(x))[0] ?? null;
}
async function findSource(kind, name, traits) {
  for (const packId of PACKS[kind]) {
    const entry = bestMatch(await indexOf(packId), name, traits);
    if (!entry) continue;
    const doc = await game.packs.get(packId).getDocument(entry._id);
    const source = doc.toObject();
    delete source._id;
    delete source.folder;
    source._stats = { ...source._stats, compendiumSource: doc.uuid };
    return source;
  }
  return null;
}

// ---------- Foundry's questions ----------

/** Answers Foundry's "pick one" windows from the app's choices while `work` runs. Ones it can't answer stay open for the player. */
async function answering(actor, state, work) {
  const seen = new WeakSet();
  const onRender = (app) => {
    if (seen.has(app) || !Array.isArray(app.choices) || !app.item || !('selection' in app)) return;
    if (app.item.actor && app.item.actor.id !== actor.id) return;
    seen.add(app);
    const name = app.item.name;
    const hit = state.book.take(name, app.choices, app.allowCustom);
    if (!hit) { state.asked.push(name); return; }
    app.selection = hit;
    // Closing the window hands its selection over. Wait until Foundry has finished opening it.
    setTimeout(() => app.close({ animate: false }));
  };
  const hook = Hooks.on('renderApplicationV2', onRender);
  try { return await work(); } finally { Hooks.off('renderApplicationV2', hook); }
}

// ---------- Building the character ----------

const setBoosts = (boosts, picks) => {
  const left = [...picks];
  const slots = Object.values(boosts ?? {}).filter((s) => s.value?.length);
  // Slots with the fewest options first, so a free slot doesn't use up a boost another slot needs.
  for (const s of [...slots].sort((a, b) => a.value.length - b.value.length)) {
    const i = left.findIndex((a) => s.value.includes(a));
    s.selected = i >= 0 ? left.splice(i, 1)[0] : null;
  }
};
const escape = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const html = (s) => String(s ?? '').split(/\n{2,}/).filter((p) => p.trim()).map((p) => `<p>${escape(p.trim()).replace(/\n/g, '<br>')}</p>`).join('');
const hasFeat = (actor, name) => {
  const n = norm(bare(name));
  return actor.items.some((i) => ['feat', 'action'].includes(i.type) && norm(bare(i.name)) === n);
};

/**
 * Creates a character, or rebuilds an existing one.
 * @param data    the parsed file
 * @param options actor: the character to rebuild (none = make a new one); gear: also replace equipment and coins; progress(text)
 * @returns { actor, missing, asked, differences, settings }
 */
export async function importCharacter(data, { actor = null, gear = true, progress = () => {} } = {}) {
  const missing = [];
  const updating = Boolean(actor);
  const level = { 'system.details.level.value': data.level };
  actor ??= await getDocumentClass('Actor').create({ name: data.name, type: 'character' });
  if (!actor) throw new Error("Foundry didn't let you create a character. Ask your GM to create one for you, then pick it here.");
  if (updating) {
    const old = actor.items.filter((i) => BUILD_TYPES.includes(i.type) || (gear && GEAR_TYPES.includes(i.type))).map((i) => i.id);
    if (old.length) await actor.deleteEmbeddedDocuments('Item', old);
  }
  const state = { asked: [], book: new AnswerBook({
    granted: data.grantedFeats.flatMap((f) => f.answers), common: data.common, ranks: data.skills.final, lores: data.lores.map((l) => l.name),
    rankNow: (s) => actor.system.skills[s]?.rank ?? 0, localize: (s) => game.i18n.localize(s),
  }) };
  const levels = Object.fromEntries(Object.entries(data.boosts.levels).map(([L, list]) => [`system.build.attributes.boosts.${L}`, list]));
  await actor.update({ name: data.name, ...level, ...levels, [`flags.${MODULE}.characterId`]: data.id,
    'system.build.attributes.apex': data.boosts.apex,
    // Trained skills come back from the class, background and feats; ranks left from an earlier import would hide choices.
    ...Object.fromEntries(Object.keys(data.skills.final).map((s) => [`system.skills.${s}.rank`, 0])) });

  /** Adds one compendium item with its answers. `change` edits it first. */
  const add = async (kind, part, change = () => {}) => {
    const source = await findSource(kind, part.name, part.traits);
    if (!source) { missing.push(part.name); return false; }
    change(source);
    state.book.use(part.answers);
    await actor.createEmbeddedDocuments('Item', [source]);
    return true;
  };

  await answering(actor, state, async () => {
    progress(`Adding ${data.ancestry.name}`);
    await add('ancestry', data.ancestry, (s) => {
      if (data.boosts.ancestryAlternate) { s.system.alternateAncestryBoosts = data.boosts.ancestry; return; }
      setBoosts(s.system.boosts, data.boosts.ancestry);
      for (const f of Object.values(s.system.flaws ?? {})) if (f.value?.length) f.selected = f.value[0];
    });
    await add('heritage', data.heritage);
    progress(`Adding ${data.background.name}`);
    await add('background', data.background, (s) => setBoosts(s.system.boosts, data.boosts.background));
    // The deity goes first: clerics and champions are asked for one when there is none yet.
    if (data.deity) await add('deity', data.deity);
    progress(`Adding ${data.class.name} and its class features`);
    await add('class', data.class, (s) => { s.system.keyAbility.selected = data.boosts.class; });

    // Some feats only offer skills you're trained in, others only untrained ones: skills that feats train wait until the end.
    await actor.update(skillRanks(data.skills.base));
    for (const feat of data.feats) {
      progress(`Adding ${feat.name}`);
      await add('feat', feat, (s) => { s.system.location = feat.slot; s.system.level.taken = feat.level; });
    }
    // Feats that come with something else are there already. Add any that Foundry leaves out.
    for (const feat of data.grantedFeats) if (!hasFeat(actor, feat.name)) await add('feat', feat, (s) => { s.system.location = null; s.system.level.taken = feat.level; });
  });

  progress('Adding skills and spells');
  await actor.update(skillRanks(data.skills.final));
  const lores = data.lores.filter((l) => (actor.system.skills[loreSlug(l.name)]?.rank ?? 0) < l.rank)
    .map((l) => ({ name: l.name, type: 'lore', system: { proficient: { value: l.rank } } }));
  if (lores.length) await actor.createEmbeddedDocuments('Item', lores);
  await addCasting(actor, data, missing);
  if (gear) { progress('Adding equipment'); await addGear(actor, data, missing); }

  const formulas = [];
  for (const name of data.formulas) {
    const entry = bestMatch(await indexOf(PACKS.gear[0]), name);
    if (entry) formulas.push({ uuid: `Compendium.${PACKS.gear[0]}.Item.${entry._id}` }); else missing.push(`${name} (formula)`);
  }
  progress('Finishing');
  await finish(actor, data, formulas);
  return { actor, missing: [...new Set(missing)], asked: state.asked, differences: compare(actor, data), settings: settingsNeeded(data) };
}

const skillRanks = (ranks) => Object.fromEntries(Object.entries(ranks).map(([s, r]) => [`system.skills.${s}.rank`, r]));
const loreSlug = (name) => { const s = norm(name).replace(/ /g, '-'); return /\blore\b/.test(s) ? s : `${s}-lore`; };

async function addCasting(actor, data, missing) {
  const items = [];
  for (const [n, entry] of data.casting.entries()) {
    const entryId = foundry.utils.randomID();
    const ids = new Map();
    /** Adds a spell to this entry once per rank, and returns its id. */
    const spell = async (name, location = {}) => {
      const key = `${name}|${location.heightenedLevel ?? ''}`;
      if (ids.has(key)) return ids.get(key);
      const source = await findSource('spell', name);
      if (!source) { missing.push(name); return null; }
      source._id = foundry.utils.randomID();
      source.system.location = { value: entryId, ...location };
      items.push(source);
      ids.set(key, source._id);
      return source._id;
    };
    const slots = {};
    for (const [rank, s] of Object.entries(entry.slots)) {
      slots[`slot${rank}`] = { max: s.max, value: s.left, prepared: [] };
      for (const p of s.prepared ?? []) slots[`slot${rank}`].prepared.push({ id: p ? await spell(p.name) : null, expended: Boolean(p?.used) });
    }
    for (const s of entry.spells) {
      await spell(s.name, { ...(s.rank ? { heightenedLevel: s.rank } : {}), ...(s.perDay ? { uses: { value: s.perDay, max: s.perDay } } : {}) });
    }
    items.push({ _id: entryId, name: entry.name, type: 'spellcastingEntry', sort: n * 100, system: {
      ability: { value: entry.attribute }, tradition: { value: entry.tradition }, prepared: { value: entry.kind },
      proficiency: { slug: '', value: entry.proficiency }, showSlotlessLevels: { value: false }, slots,
    } });
  }
  if (items.length) await actor.createEmbeddedDocuments('Item', items, { keepId: true });
}

async function addGear(actor, data, missing) {
  const items = [];
  for (const g of data.items) {
    const source = await findSource('gear', g.name);
    if (!source) { missing.push(g.name); continue; }
    // Arrows and chalk come in bundles: Foundry's own quantity is one bundle.
    source.system.quantity = (source.system.quantity ?? 1) * g.quantity;
    if (source.type !== 'kit') {
      source.system.equipped = g.state === 'held' ? { carryType: 'held', handsHeld: g.hands } : { carryType: 'worn', handsHeld: 0 };
      if (['armor', 'backpack'].includes(source.type)) source.system.equipped.inSlot = source.type === 'backpack' || g.state === 'worn';
    }
    items.push(source);
  }
  if (items.length) await actor.createEmbeddedDocuments('Item', items);
  const coins = { gp: Math.floor(data.copper / 100), sp: Math.floor((data.copper % 100) / 10), cp: data.copper % 10 };
  if (data.copper > 0) await (actor.inventory.addCurrency ?? actor.inventory.addCoins).call(actor.inventory, coins);
}

async function finish(actor, data, formulas) {
  const { bio, state } = data;
  const notes = data.notes.map((n) => `<h3>${escape([n.folder, n.title].filter(Boolean).join(': '))}</h3>${html(n.text)}`).join('');
  const focus = actor.system.resources?.focus?.max ?? 0;
  const update = {
    'system.attributes.hp.value': Math.max(0, actor.system.attributes.hp.max - state.damage),
    'system.attributes.hp.temp': state.tempHp,
    'system.resources.heroPoints.value': state.heroPoints,
    'system.resources.focus.value': Math.max(0, focus - state.focusUsed),
    'system.crafting.formulas': formulas,
  };
  // Leave anything already written in Foundry alone when the app has nothing for it.
  const text = {
    'details.gender.value': bio.pronouns, 'details.age.value': bio.age, 'details.height.value': bio.height, 'details.weight.value': bio.weight,
    'details.biography.attitude': bio.personality, 'details.biography.appearance': html(bio.appearance), 'details.biography.backstory': html(bio.backstory), 'details.biography.campaignNotes': notes,
  };
  for (const [k, v] of Object.entries(text)) if (v) update[`system.${k}`] = v;
  const img = data.portrait ? await uploadPortrait(data) : null;
  if (img) { update.img = img; update['prototypeToken.texture.src'] = img; }
  await actor.update(update);
}

/** Saves the portrait in Foundry's files. Players without upload rights keep the default picture. */
async function uploadPortrait(data) {
  try {
    const [, type, body] = data.portrait.match(/^data:image\/(\w+);base64,(.+)$/) ?? [];
    if (!body) return null;
    const bytes = Uint8Array.from(atob(body), (ch) => ch.charCodeAt(0));
    // A new name each time, so browsers don't keep showing the old picture.
    const file = new File([bytes], `${data.id.replace(/[^\w-]/g, '')}-${Date.now().toString(36)}.${type === 'jpeg' ? 'jpg' : type}`, { type: `image/${type}` });
    const result = await foundry.applications.apps.FilePicker.implementation.uploadPersistent(MODULE, '', file, {}, { notify: false });
    return result?.path ?? null;
  } catch (e) { console.warn(`${MODULE} | portrait not uploaded`, e); return null; }
}

// ---------- After the import ----------

/** Numbers that differ from the app's sheet: { name, app, foundry }. */
export function compare(actor, data) {
  const e = data.expected;
  const rows = [
    ['Hit Points', e.hp, actor.system.attributes.hp?.max], ['Armor Class', e.ac, actor.system.attributes.ac?.value], ['Perception', e.perception, actor.perception?.mod],
    ['Class DC', e.classDC, actor.classDC?.dc?.value], ['Spell DC', e.spellDC, actor.system.attributes.spellDC?.value],
    ...Object.entries(e.saves).map(([s, v]) => [s[0].toUpperCase() + s.slice(1), v, actor.saves?.[s]?.mod]),
    ...Object.entries(e.skills).map(([s, v]) => { const x = actor.skills?.[s]; return [x?.label ?? s, v, x?.mod]; }),
  ];
  return rows.filter(([, app, here]) => typeof app === 'number' && typeof here === 'number' && app !== here).map(([name, app, here]) => ({ name, app, foundry: here }));
}

/** World settings the character was made with that are off here. */
function settingsNeeded(data) {
  const v = game.pf2e?.settings?.variants ?? {};
  const out = [];
  if (data.rules.includes('free-archetype') && !v.fa) out.push('Free Archetype');
  if (data.rules.includes('auto-bonus') && (!v.abp || v.abp === 'noABP')) out.push('Automatic Bonus Progression');
  if (data.rules.includes('no-level') && !(v.pwol?.enabled ?? v.pwol)) out.push('Proficiency without Level');
  return out;
}
