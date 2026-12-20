// The Account button and window: create an account with a name and password (no email), sign in,
// see whether everything is saved to the account, change the password, sign out.
import { useEffect, useState } from 'react';
import { changePassword, cloudEnabled, createAccount, signIn, signOut, syncNow, useCloud, type CloudView } from './cloud';
import { NAME_RULE } from './engine/sync';

/** A small cloud drawing; `state` adds a tick, arrows or a cross. */
function CloudIcon({ state }: { state: 'out' | 'ok' | 'busy' | 'off' }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M7 18h10.5a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.4 9.1 4.5 4.5 0 0 0 7 18z" />
      {state === 'ok' && <path d="M9.5 13.5l2 2 3.5-4" />}
      {state === 'busy' && <path d="M12 10.5v5M9.8 13.3l2.2 2.2 2.2-2.2" />}
      {state === 'off' && <path d="M10 11.5l4 4M14 11.5l-4 4" />}
    </svg>
  );
}

const iconFor = (v: CloudView) => v.status === 'signed-out' ? 'out' : v.status === 'synced' ? 'ok' : v.status === 'syncing' || v.status === 'starting' ? 'busy' : 'off';

function statusLine(v: CloudView): string {
  switch (v.status) {
    case 'starting': return 'Connecting...';
    case 'syncing': return `Saving ${v.waiting} change${v.waiting === 1 ? '' : 's'} to your account...`;
    case 'synced': return 'Everything is saved to your account.';
    case 'offline': return 'Offline. Changes are kept on this device and upload when you are back online.';
    case 'error': return v.problem ?? 'Something went wrong.';
    default: return '';
  }
}

/** The button for the top of the start screen and the game pages. Hidden when accounts aren't set up. */
export function AccountButton() {
  const v = useCloud();
  const [open, setOpen] = useState(false);
  if (!cloudEnabled) return null;
  const signedIn = v.status !== 'signed-out' && Boolean(v.name);
  return (
    <>
      <button className={`account-btn account-${v.status}`} onClick={() => setOpen(true)} title={signedIn ? statusLine(v) : 'Sign in to keep your characters on every device'}>
        <CloudIcon state={iconFor(v)} />
        <span>{signedIn ? v.name : 'Sign in'}</span>
      </button>
      {open && <AccountDialog onClose={() => setOpen(false)} />}
    </>
  );
}

function AccountDialog({ onClose }: { onClose: () => void }) {
  const v = useCloud();
  const signedIn = v.status !== 'signed-out' && Boolean(v.name);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    addEventListener('keydown', esc);
    return () => removeEventListener('keydown', esc);
  }, [onClose]);
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal account-modal" role="dialog" aria-label="Account" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>{signedIn ? 'Your account' : 'Account'}</h2>
          <button className="icon-btn" aria-label="Close" onClick={onClose}>×</button>
        </div>
        {signedIn ? <SignedIn v={v} onClose={onClose} /> : <SignInForm />}
      </div>
    </div>
  );
}

function SignInForm() {
  const [mode, setMode] = useState<'in' | 'new'>('in');
  const [name, setName] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'new' && pw !== pw2) { setProblem('The two passwords are different.'); return; }
    setBusy(true); setProblem('');
    const err = mode === 'new' ? await createAccount(name, pw) : await signIn(name, pw);
    setBusy(false);
    if (err) setProblem(err);
  };
  const switchTo = (m: 'in' | 'new') => { setMode(m); setProblem(''); };
  return (
    <form className="account-body" onSubmit={submit}>
      <div className="account-tabs" role="tablist">
        <button type="button" role="tab" aria-selected={mode === 'in'} className={mode === 'in' ? 'on' : ''} onClick={() => switchTo('in')}>Sign in</button>
        <button type="button" role="tab" aria-selected={mode === 'new'} className={mode === 'new' ? 'on' : ''} onClick={() => switchTo('new')}>Create account</button>
      </div>
      <p className="account-intro">
        {mode === 'new'
          ? 'Pick a name and a password. Sign in with them on your phone, computer or the Windows and Mac apps, and your characters and campaigns follow you.'
          : 'Sign in to bring your characters and campaigns to this device.'}
      </p>
      <label className="account-field">
        <span>Name</span>
        <input className="text" value={name} onChange={(e) => setName(e.target.value)} autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={24} required />
        {mode === 'new' && <small>{NAME_RULE}</small>}
      </label>
      <label className="account-field">
        <span>Password</span>
        <input className="text" type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete={mode === 'new' ? 'new-password' : 'current-password'} required />
        {mode === 'new' && <small>At least 6 characters.</small>}
      </label>
      {mode === 'new' && (
        <label className="account-field">
          <span>Password again</span>
          <input className="text" type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" required />
        </label>
      )}
      {mode === 'new' && <p className="account-warn">There is no email, so a forgotten password can't be sent to you. Write it down somewhere safe.</p>}
      {problem && <p className="account-problem" role="alert">{problem}</p>}
      <div className="confirm-foot">
        <button className="confirm-ok" type="submit" disabled={busy}>{busy ? 'Please wait...' : mode === 'new' ? 'Create account' : 'Sign in'}</button>
      </div>
    </form>
  );
}

function SignedIn({ v, onClose }: { v: CloudView; onClose: () => void }) {
  const [page, setPage] = useState<'main' | 'password' | 'signout'>('main');
  if (page === 'password') return <PasswordForm onDone={() => setPage('main')} />;
  if (page === 'signout') return (
    <div className="account-body">
      <p className="account-intro">Your characters and campaigns stay saved in your account either way.</p>
      <p className="account-intro">Keep a copy on this device? Choose <b>Remove from this device</b> if other people use it.</p>
      <div className="account-actions">
        <button className="confirm-cancel" onClick={() => setPage('main')}>Cancel</button>
        <button className="confirm-cancel" onClick={() => { signOut(false); onClose(); }}>Sign out, keep copy</button>
        <button className="confirm-delete" onClick={() => { signOut(true); onClose(); }}>Remove from this device</button>
      </div>
    </div>
  );
  return (
    <div className="account-body">
      <p className="account-who">Signed in as <b>{v.name}</b></p>
      <p className={`account-status account-${v.status}`}><CloudIcon state={iconFor(v)} /> {statusLine(v)}</p>
      <p className="account-intro">Characters and campaigns (with their encounters, NPCs and notes) save to your account by themselves. Sign in with the same name on another device to see them there.</p>
      <div className="account-actions">
        <button className="confirm-cancel" onClick={() => syncNow()}>Sync now</button>
        <button className="confirm-cancel" onClick={() => setPage('password')}>Change password</button>
        <button className="confirm-cancel" onClick={() => setPage('signout')}>Sign out</button>
      </div>
    </div>
  );
}

function PasswordForm({ onDone }: { onDone: () => void }) {
  const [cur, setCur] = useState('');
  const [next, setNext] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const err = await changePassword(cur, next);
    setBusy(false);
    setMsg(err ? { ok: false, text: err } : { ok: true, text: 'Password changed.' });
    if (!err) { setCur(''); setNext(''); }
  };
  return (
    <form className="account-body" onSubmit={submit}>
      <label className="account-field"><span>Current password</span><input className="text" type="password" value={cur} onChange={(e) => setCur(e.target.value)} autoComplete="current-password" required /></label>
      <label className="account-field"><span>New password</span><input className="text" type="password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" required /><small>At least 6 characters.</small></label>
      {msg && <p className={msg.ok ? 'account-ok' : 'account-problem'} role="alert">{msg.text}</p>}
      <div className="confirm-foot">
        <button type="button" className="confirm-cancel" onClick={onDone}>Back</button>
        <button className="confirm-ok" type="submit" disabled={busy}>{busy ? 'Please wait...' : 'Change password'}</button>
      </div>
    </form>
  );
}
