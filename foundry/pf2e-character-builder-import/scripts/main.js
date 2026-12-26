// Adds an "Import from PF2E Builder" button to the Actors tab.
import { MODULE, importCharacter, parseCharacter } from './importer.js';

const esc = (s) => foundry.utils.escapeHTML?.(String(s)) ?? String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const canCreate = () => game.user.can('ACTOR_CREATE');
const myCharacters = () => game.actors.filter((a) => a.type === 'character' && a.isOwner).sort((a, b) => a.name.localeCompare(b.name));

Hooks.on('renderActorDirectory', (_app, element) => {
  const root = element instanceof HTMLElement ? element : element?.[0];
  if (!root || root.querySelector(`.${MODULE}`) || !(canCreate() || myCharacters().length)) return;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = MODULE;
  button.innerHTML = '<i class="fa-solid fa-file-import" inert></i> <span>Import from PF2E Builder</span>';
  button.addEventListener('click', openImport);
  (root.querySelector('.header-actions') ?? root.querySelector('.directory-header') ?? root).append(button);
});

async function openImport() {
  const { DialogV2 } = foundry.applications.api;
  const options = [...(canCreate() ? ['<option value="">A new character</option>'] : []), ...myCharacters().map((a) => `<option value="${a.id}">${esc(a.name)} (replace)</option>`)].join('');
  const picked = await DialogV2.prompt({
    window: { title: 'Import from PF2E Character Builder', icon: 'fa-solid fa-file-import' },
    content: `
      <p>In the app, press <b>Foundry</b> on your character's card and save the file. Then pick that file here.</p>
      <div class="form-group"><label>Character file</label><input type="file" name="file" accept=".json,application/json"></div>
      <div class="form-group"><label>Or paste its text</label><textarea name="text" rows="2"></textarea></div>
      <div class="form-group"><label>Put it on</label><select name="actor">${options}</select></div>`,
    ok: { label: 'Import', callback: async (_event, button) => {
      const f = button.form.elements;
      return { text: f.file.files[0] ? await f.file.files[0].text() : f.text.value, actorId: f.actor.value };
    } },
    rejectClose: false,
  });
  if (!picked) return;
  let data;
  try {
    if (!picked.text.trim()) throw new Error('Pick the character file you saved from the app first.');
    data = parseCharacter(picked.text);
  } catch (e) { ui.notifications.error(e.message); return; }

  let actor = picked.actorId ? game.actors.get(picked.actorId) : null;
  // The same character was imported before: update it instead of making a copy.
  const before = actor ? null : myCharacters().find((a) => a.getFlag(MODULE, 'characterId') === data.id);
  if (before) {
    const what = await DialogV2.wait({
      window: { title: 'Already here' }, content: `<p><b>${esc(before.name)}</b> was imported before. Update that character, or make a second one?</p>`,
      buttons: [{ action: 'update', label: 'Update', default: true }, { action: 'new', label: 'Make a second one' }], rejectClose: false,
    });
    if (!what) return;
    if (what === 'update') actor = before;
  }
  let gear = true;
  if (actor) {
    const what = await DialogV2.wait({
      window: { title: `Update ${actor.name}` },
      content: `<p>The ancestry, class, feats, skills and spells of <b>${esc(actor.name)}</b> will be replaced with the ones from the app. What about equipment and coins?</p>`,
      buttons: [{ action: 'keep', label: "Keep what's in Foundry", default: true }, { action: 'replace', label: "Replace with the app's" }], rejectClose: false,
    });
    if (!what) return;
    gear = what === 'replace';
  }
  await run(data, actor, gear);
}

let busy = false;
async function run(data, actor, gear) {
  if (busy) { ui.notifications.warn('An import is still running.'); return; }
  busy = true;
  const note = ui.notifications.info(`Importing ${data.name}. If Foundry asks you to pick something, choose what your character has.`, { permanent: true });
  try {
    const result = await importCharacter(data, { actor, gear, progress: (text) => console.log(`${MODULE} | ${text}`) });
    result.actor.sheet.render(true);
    await report(result);
  } catch (e) {
    console.error(`${MODULE} |`, e);
    ui.notifications.error(`The import stopped: ${e.message}`, { permanent: true });
  } finally {
    busy = false;
    ui.notifications.remove?.(note);
  }
}

/** What to check by hand, if anything. */
async function report({ actor, missing, differences, settings }) {
  const list = (items) => `<ul>${items.map((i) => `<li>${i}</li>`).join('')}</ul>`;
  const parts = [];
  if (settings.length) parts.push(`<p>This character uses optional rules that are off in this world. A GM can turn them on in the Pathfinder system settings, under Variant Rules:</p>${list(settings.map(esc))}`);
  if (missing.length) parts.push(`<p>Not found in Foundry, so add these by hand:</p>${list(missing.map(esc))}`);
  if (differences.length) parts.push(`<p>These numbers differ from the app:</p>${list(differences.map((d) => `${esc(d.name)}: ${d.app} in the app, ${d.foundry} here`))}`);
  if (!parts.length) { ui.notifications.info(`${actor.name} is ready. All the numbers match the app.`); return; }
  await foundry.applications.api.DialogV2.prompt({ window: { title: `${actor.name} is imported` }, position: { width: 480 }, content: parts.join(''), ok: { label: 'OK' }, rejectClose: false });
}
