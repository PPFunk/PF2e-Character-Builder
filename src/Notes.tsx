// Character sheet tabs the player writes in: Bio (description and backstory) and Notes (named folders of notes).
import { useState } from 'react';
import type { Bio, Choices, Note, NoteFolder } from './engine/character';
import { ConfirmDialog, useReadOnly } from './Common';
import { useRemembered } from './remember';

type Set = (patch: Partial<Choices>) => void;

const newId = () => Math.random().toString(36).slice(2, 10);

// ---------- Bio ----------

const DETAILS: [keyof Bio, string, string][] = [
  ['pronouns', 'Pronouns', 'e.g. she/her'],
  ['age', 'Age', 'e.g. 27'],
  ['height', 'Height', `e.g. 5'8"`],
  ['weight', 'Weight', 'e.g. 150 lb'],
];
const LONG: [keyof Bio, string, string][] = [
  ['appearance', 'Appearance', 'What does your character look like? Hair, eyes, clothes, scars, the way they carry themselves...'],
  ['personality', 'Personality', 'How do they act? What do they love, fear, or believe in?'],
  ['backstory', 'Backstory', 'Where did they come from, and what set them on the road to adventure?'],
];

export function BioTab({ c, set }: { c: Choices; set: Set }) {
  const bio = c.bio ?? {};
  const edit = (k: keyof Bio, v: string) => set({ bio: { ...bio, [k]: v } });
  const ro = useReadOnly();
  return (
    <div className="bio">
      {!ro && <p className="hint">Everything here saves as you type.</p>}
      <div className="bio-details">
        {DETAILS.map(([k, label, ph]) => (
          <label key={k}><small>{label}</small>
            <input className="text" value={bio[k] ?? ''} placeholder={ro ? '' : ph} readOnly={ro} maxLength={60} onChange={(e) => edit(k, e.target.value)} />
          </label>
        ))}
      </div>
      {LONG.map(([k, label, ph]) => (
        <label key={k} className="bio-long"><h3>{label}</h3>
          <textarea className="text" value={bio[k] ?? ''} placeholder={ro ? 'Nothing written yet.' : ph} readOnly={ro} rows={k === 'backstory' ? 10 : 5} onChange={(e) => edit(k, e.target.value)} />
        </label>
      ))}
    </div>
  );
}

// ---------- Notes ----------

type Ask =
  | { kind: 'name-folder'; folderId?: string }
  | { kind: 'delete-folder'; folderId: string }
  | { kind: 'delete-note'; folderId: string; noteId: string };

export function NotesTab({ c, set }: { c: Choices; set: Set }) {
  const folders = c.notes ?? [];
  const [open, setOpen] = useRemembered<Record<string, boolean>>('note-folders-open', {});
  const [editing, setEditing] = useState<{ folderId: string; noteId: string } | null>(null);
  const [ask, setAsk] = useState<Ask | null>(null);
  const ro = useReadOnly();

  const save = (next: NoteFolder[]) => set({ notes: next });
  const changeFolder = (id: string, fn: (f: NoteFolder) => NoteFolder) => save(folders.map((f) => (f.id === id ? fn(f) : f)));
  const isOpen = (id: string) => open[id] ?? true;

  const addNote = (folderId: string) => {
    const note: Note = { id: newId(), title: '', text: '' };
    changeFolder(folderId, (f) => ({ ...f, notes: [note, ...f.notes] }));
    setOpen({ ...open, [folderId]: true });
    setEditing({ folderId, noteId: note.id });
  };
  const editNote = (folderId: string, noteId: string, patch: Partial<Note>) =>
    changeFolder(folderId, (f) => ({ ...f, notes: f.notes.map((n) => (n.id === noteId ? { ...n, ...patch } : n)) }));

  const askFolder = ask && ask.kind !== 'name-folder' ? folders.find((f) => f.id === ask.folderId) : undefined;
  const askNote = ask?.kind === 'delete-note' ? askFolder?.notes.find((n) => n.id === ask.noteId) : undefined;

  return (
    <div className="notes">
      <div className="notes-head">
        <p className="hint">{ro ? 'Their notes, as they last saved them.' : 'Keep session notes, NPCs, quests, loot, anything. Group them in folders you name.'}</p>
        {!ro && <button className="reset" onClick={() => setAsk({ kind: 'name-folder' })}>+ New folder</button>}
      </div>
      {folders.length === 0 && <p className="empty">{ro ? 'No notes yet.' : 'No folders yet. Tap "New folder" to make one, such as "Session notes" or "People we met".'}</p>}
      {folders.map((f) => (
        <div key={f.id} className={`note-folder ${isOpen(f.id) ? 'open' : ''}`}>
          <div className="folder-head">
            <button className="folder-toggle" aria-expanded={isOpen(f.id)} onClick={() => setOpen({ ...open, [f.id]: !isOpen(f.id) })}>
              <span className="chev">{isOpen(f.id) ? '▾' : '▸'}</span>
              <FolderIcon open={isOpen(f.id)} />
              <span className="folder-name">{f.name}</span>
              <small className="row-sub">{f.notes.length} {f.notes.length === 1 ? 'note' : 'notes'}</small>
            </button>
            {!ro && <span className="folder-tools">
              <button className="icon-btn" title="Add a note to this folder" aria-label={`Add a note to ${f.name}`} onClick={() => addNote(f.id)}>+</button>
              <button className="icon-btn" title="Rename folder" aria-label={`Rename ${f.name}`} onClick={() => setAsk({ kind: 'name-folder', folderId: f.id })}>✎</button>
              <button className="icon-btn danger" title="Delete folder" aria-label={`Delete ${f.name}`} onClick={() => setAsk({ kind: 'delete-folder', folderId: f.id })}>×</button>
            </span>}
          </div>
          {isOpen(f.id) && (
            <div className="folder-body">
              {f.notes.length === 0 && (ro ? <p className="small">Empty folder.</p> : <button className="slot" onClick={() => addNote(f.id)}><span className="slot-label">+ Add a note</span></button>)}
              {f.notes.map((n) => {
                const isEditing = editing?.folderId === f.id && editing.noteId === n.id;
                if (ro) return (
                  <div key={n.id} className="note read">
                    <strong>{n.title || 'Untitled note'}</strong>
                    {n.text && <span className="note-full">{n.text}</span>}
                  </div>
                );
                return isEditing ? (
                  <div key={n.id} className="note editing">
                    <input className="text note-title" value={n.title} placeholder="Title" autoFocus={!n.title} maxLength={80}
                      onChange={(e) => editNote(f.id, n.id, { title: e.target.value })} />
                    <textarea className="text" value={n.text} placeholder="Write your note..." rows={6}
                      onChange={(e) => editNote(f.id, n.id, { text: e.target.value })} />
                    <div className="note-foot">
                      <button className="reset danger-text" onClick={() => setAsk({ kind: 'delete-note', folderId: f.id, noteId: n.id })}>Delete note</button>
                      <button className="confirm-ok" onClick={() => setEditing(null)}>Done</button>
                    </div>
                  </div>
                ) : (
                  <button key={n.id} className="note" onClick={() => setEditing({ folderId: f.id, noteId: n.id })}>
                    <strong>{n.title || 'Untitled note'}</strong>
                    {n.text && <span className="note-preview">{n.text}</span>}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      ))}

      {ask?.kind === 'name-folder' && (
        <FolderNameDialog initial={ask.folderId ? folders.find((f) => f.id === ask.folderId)?.name ?? '' : ''} renaming={!!ask.folderId}
          onClose={() => setAsk(null)}
          onSave={(name) => {
            if (ask.folderId) changeFolder(ask.folderId, (f) => ({ ...f, name }));
            else { const id = newId(); save([...folders, { id, name, notes: [] }]); setOpen({ ...open, [id]: true }); }
            setAsk(null);
          }} />
      )}
      {ask?.kind === 'delete-folder' && askFolder && (
        <ConfirmDialog title="Delete folder?" confirmLabel="Delete" danger onClose={() => setAsk(null)}
          onConfirm={() => { save(folders.filter((f) => f.id !== askFolder.id)); setAsk(null); }}>
          "{askFolder.name}" {askFolder.notes.length ? `and its ${askFolder.notes.length} ${askFolder.notes.length === 1 ? 'note' : 'notes'} ` : ''}will be deleted. This can't be undone.
        </ConfirmDialog>
      )}
      {ask?.kind === 'delete-note' && askFolder && askNote && (
        <ConfirmDialog title="Delete note?" confirmLabel="Delete" danger onClose={() => setAsk(null)}
          onConfirm={() => { changeFolder(askFolder.id, (f) => ({ ...f, notes: f.notes.filter((n) => n.id !== askNote.id) })); setEditing(null); setAsk(null); }}>
          "{askNote.title || 'Untitled note'}" will be deleted. This can't be undone.
        </ConfirmDialog>
      )}
    </div>
  );
}

function FolderNameDialog({ initial, renaming, onSave, onClose }: { initial: string; renaming: boolean; onSave: (name: string) => void; onClose: () => void }) {
  const [name, setName] = useState(initial);
  const ok = name.trim().length > 0;
  return (
    <div className="modal-back" onClick={onClose}>
      <form className="modal confirm-modal" role="dialog" aria-label={renaming ? 'Rename folder' : 'New folder'} onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => { e.preventDefault(); if (ok) onSave(name.trim()); }}>
        <div className="modal-head"><h2>{renaming ? 'Rename folder' : 'New folder'}</h2></div>
        <div className="confirm-text">
          <input className="text folder-input" value={name} autoFocus maxLength={60} placeholder="Folder name, e.g. Session notes" onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="confirm-foot">
          <button type="button" className="confirm-cancel" onClick={onClose}>Cancel</button>
          <button type="submit" className="confirm-ok" disabled={!ok}>{renaming ? 'Save' : 'Create'}</button>
        </div>
      </form>
    </div>
  );
}

function FolderIcon({ open }: { open: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true">
      {open
        ? <path d="M3 7.5V18a1 1 0 0 0 1 1h14.5l2.5-8H7l-2.5 8M3 7.5V6a1 1 0 0 1 1-1h5l2 2h7a1 1 0 0 1 1 1v3" />
        : <path d="M3 6a1 1 0 0 1 1-1h5l2 2h9a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z" />}
    </svg>
  );
}
