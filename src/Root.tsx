import { useEffect, useState } from 'react';
import { Icon } from './icons';
import { LicensesLink } from './Licenses';
import { FullscreenButton, UpdateNotice, VersionLine } from './Desktop';
import { InstallHint } from './Install';
import { AccountButton } from './Account';
import { SYSTEMS, systemFromHash, type GameSystem } from './systems';
import { setActiveSystem } from './rules/sources';
import { useWindowKeys } from './windowKeys';

/** The start screen: pick a game system, then that system's builder takes over. */
export default function Root() {
  const [system, setSystem] = useState<GameSystem | undefined>(() => systemFromHash(location.hash));
  useWindowKeys();
  useEffect(() => {
    const sync = () => setSystem(systemFromHash(location.hash));
    addEventListener('hashchange', sync);
    return () => removeEventListener('hashchange', sync);
  }, []);
  // Switch first, then try to change the address (a preview window or sandboxed frame may not allow it).
  const go = (s?: GameSystem) => {
    setSystem(s);
    try { location.hash = s ? s.id : ''; } catch { /* address can't change here */ }
    window.scrollTo(0, 0);
  };

  if (!system) setActiveSystem('pf2e'); // the start screen keeps the gold look
  if (system) return <><system.App key={system.id} onHome={() => go(undefined)} /><UpdateNotice /><FullscreenButton /></>;
  return (
    <div className="home">
      <UpdateNotice />
      <FullscreenButton />
      <div className="home-account"><AccountButton /></div>
      <header className="home-head">
        <div className="home-crest"><Icon name="emblemPf2e" size={44} /></div>
        <h1>The Adventure Begins...</h1>
        <p>Choose a system to create a character for</p>
      </header>
      <div className="systems">
        {SYSTEMS.map((s) => (
          <button key={s.id} className={`system-card sys-card-${s.id}`} onClick={() => go(s)}>
            <span className="system-icon"><Icon name={s.icon} size={72} /></span>
            <span className="system-name">{s.name}<small>{s.edition}</small></span>
            <span className="system-go">Begin</span>
          </button>
        ))}
      </div>
      <p className="home-note">More game systems may appear here later.</p>
      <InstallHint />
      <VersionLine />
      <p className="legal-line">Unofficial fan app. Uses Paizo material under the Community Use Policy and the ORC License. <LicensesLink /></p>
    </div>
  );
}

