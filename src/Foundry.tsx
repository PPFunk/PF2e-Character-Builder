// The "Send to Foundry VTT" window: saves a character as a file that the add-on in foundry/ turns into a Foundry character.
import { useState } from 'react';
import { foundryBlocker, foundryCharacter, foundryFileName } from './engine/foundry';
import type { SavedCharacter } from './roster';

const ADDON_LINK = 'https://raw.githubusercontent.com/PPFunk/PF2e-Character-Builder/main/foundry/pf2e-character-builder-import/module.json';

/** Copies text. Returns false where the browser doesn't allow it. */
async function copy(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
}

/** Saves a file. An app on an iPhone home screen can't download, so touch devices get the share window ("Save to Files"). */
async function save(name: string, text: string): Promise<'saved' | 'cancelled' | 'failed'> {
  const file = new File([text], name, { type: 'application/json' });
  if (/iPhone|iPad|Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1 && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return 'saved'; } catch (e) { return (e as Error).name === 'AbortError' ? 'cancelled' : 'failed'; }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return 'saved';
}

export function FoundryDialog({ character, onClose }: { character: SavedCharacter; onClose: () => void }) {
  const [note, setNote] = useState('');
  const name = character.choices.name || 'Unnamed hero';
  const blocked = foundryBlocker(character.choices);
  const text = () => JSON.stringify(foundryCharacter(character.choices, character.id));
  const onSave = async () => {
    const file = foundryFileName(character.choices.name);
    const result = await save(file, text());
    if (result !== 'cancelled') setNote(result === 'saved' ? `Saved as ${file}` : 'The file could not be saved here. Use Copy text instead.');
  };
  const onCopy = async (what: string, done: string) => setNote((await copy(what)) ? done : 'Copying is blocked here.');
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal foundry-modal" role="dialog" aria-label="Send to Foundry VTT" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head"><h2>Send to Foundry VTT</h2><button className="icon-btn" aria-label="Close" onClick={onClose}>×</button></div>
        <div className="foundry-body">
          {blocked ? <p className="warn-text">{blocked}</p> : <p>Save <b>{name}</b> as a file, then bring it into Foundry with the free add-on.</p>}
          <div className="foundry-buttons">
            <button className="confirm-ok" disabled={Boolean(blocked)} onClick={onSave}>Save file</button>
            <button className="confirm-cancel" disabled={Boolean(blocked)} onClick={() => onCopy(text(), 'Character copied. Paste it into the add-on in Foundry.')}>Copy text</button>
          </div>
          <p className="foundry-note" role="status">{note}</p>
          <h3>In Foundry</h3>
          <ol>
            <li>Open your Pathfinder world and go to the <b>Actors</b> tab.</li>
            <li>Press <b>Import from PF2E Builder</b>, pick the saved file and press <b>Import</b>.</li>
            <li>If Foundry asks about something this app doesn't track, choose what fits your character.</li>
          </ol>
          <p className="small">Changed something later? Import the file again to update the same character.</p>
          <h3>First time only: get the add-on</h3>
          <ol>
            <li>On Foundry's setup screen, open <b>Add-on Modules</b> and press <b>Install Module</b>.</li>
            <li>Paste this link into <b>Manifest URL</b> and press <b>Install</b>.
              <span className="foundry-link"><code>{ADDON_LINK}</code><button className="confirm-cancel" onClick={() => onCopy(ADDON_LINK, 'Add-on link copied.')}>Copy link</button></span>
            </li>
            <li>Open your world, go to <b>Game Settings</b>, then <b>Manage Modules</b>, and tick <b>PF2E Character Builder Import</b>.</li>
          </ol>
          <p className="small">Only the person who runs the Foundry game can add it. Players can use it after that.</p>
        </div>
      </div>
    </div>
  );
}
