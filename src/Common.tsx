// Small pieces shared by every page.
import { createContext, useContext } from 'react';
import type { ReactNode } from 'react';

/** True while showing someone else's character (a campaign member's sheet): look, roll dice, but change nothing. */
export const ReadOnly = createContext(false);
export const useReadOnly = () => useContext(ReadOnly);

/** The round back arrow that sits in the top-left corner of every page. */
export function BackButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button className="back-btn" aria-label={label} title={label} onClick={onClick}>
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6" /></svg>
    </button>
  );
}

/** An "are you sure?" window drawn by the app (browser pop-ups are blocked in some viewers). */
export function ConfirmDialog({ title, children, confirmLabel, cancelLabel = 'Cancel', danger, onConfirm, onClose }: {
  title: string; children: ReactNode; confirmLabel: string; cancelLabel?: string; danger?: boolean; onConfirm: () => void; onClose: () => void;
}) {
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal confirm-modal" role="alertdialog" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head"><h2>{title}</h2></div>
        <p className="confirm-text">{children}</p>
        <div className="confirm-foot">
          <button className="confirm-cancel" onClick={onClose}>{cancelLabel}</button>
          <button className={danger ? 'confirm-delete' : 'confirm-ok'} onClick={onConfirm}>{confirmLabel}</button>
        </div>
      </div>
    </div>
  );
}
