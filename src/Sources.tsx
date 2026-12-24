import { useState, type ReactNode } from 'react';
import { DEFAULT_SOURCES, SOURCE_BOOKS, booksFor, systemOf, type SystemId } from './rules/sources';

/** Pick which source books a character may use. Books not imported yet are shown but can't be switched on. */
export function SourcePicker({ system, initial, confirmLabel, extra, onConfirm, onClose }: { system?: SystemId; initial?: string[]; confirmLabel: string; /** Another button beside the confirm button. */ extra?: ReactNode; onConfirm: (sources: string[]) => void; onClose: () => void }) {
  const [on, setOn] = useState<string[]>(initial?.length ? initial : DEFAULT_SOURCES);
  // Only the books of this character's game (a Starfinder character can't switch on Pathfinder books).
  const books = booksFor(system ?? systemOf(initial));
  const toggle = (id: string) => setOn((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));
  const loadedOn = on.filter((id) => books.find((b) => b.id === id)?.loaded);
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal source-modal" role="dialog" aria-label="Source books" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>Source books</h2>
          <button className="x" aria-label="Close" onClick={onClose}>×</button>
        </div>
        <p className="source-intro">Choose which books this character can use options from. Your GM may limit which books are allowed.</p>
        <div className="source-list">
          {books.map((b) => (
            <label key={b.id} className={`source-row ${b.loaded ? '' : 'soon'} ${on.includes(b.id) && b.loaded ? 'on' : ''}`}>
              <input type="checkbox" checked={b.loaded && on.includes(b.id)} disabled={!b.loaded} onChange={() => toggle(b.id)} />
              <span className="source-check" aria-hidden="true">{b.loaded && on.includes(b.id) ? '✓' : ''}</span>
              <span className="source-text">
                <b>{b.name}</b>{!b.loaded && <span className="flag">Not added yet</span>}
                <small>{b.blurb}</small>
              </span>
            </label>
          ))}
        </div>
        <div className="source-foot">
          {loadedOn.length === 0 && <span className="small bad">Pick at least one book.</span>}
          {extra}
          <button className="tray-go" disabled={loadedOn.length === 0} onClick={() => onConfirm(loadedOn)}>{confirmLabel}</button>
        </div>
      </div>
    </div>
  );
}

export const sourceNames = (ids?: string[]) =>
  (ids?.length ? ids : DEFAULT_SOURCES).map((id) => SOURCE_BOOKS.find((b) => b.id === id)?.name ?? id).join(', ');
