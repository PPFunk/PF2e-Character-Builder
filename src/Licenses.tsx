// Licenses and credits: Paizo's Community Use Policy notice and the ORC License notice, with an attribution
// line for every book whose rules text is in the app. Each game system lists its own books (systems/index.ts).
import { useState } from 'react';
import { BackButton } from './Common';
import { ICON_ARTISTS } from './icon-art';
import { SYSTEMS } from './systems';

export const APP_NAME = 'PF2E Character Builder';

/** The Licenses page, as a full-screen view. */
export function Licenses({ onClose }: { onClose: () => void }) {
  return (
    <div className="licenses" role="dialog" aria-label="Licenses and credits">
      <header className="hub-bar"><BackButton label="Back" onClick={onClose} /><h1 className="hub-title">Licenses and credits</h1></header>

      <section>
        <h2>Paizo Community Use Policy</h2>
        <p>{APP_NAME} uses trademarks and/or copyrights owned by Paizo Inc., which are used under Paizo's Community Use Policy.
          We are expressly prohibited from charging you to use or access this content. {APP_NAME} is not published, endorsed, or specifically approved by Paizo Inc.
          For more information about Paizo's Community Use Policy, please visit <a href="https://paizo.com/communityuse" target="_blank" rel="noreferrer">paizo.com/communityuse</a>.
          For more information about Paizo Inc. and Paizo products, please visit <a href="https://paizo.com" target="_blank" rel="noreferrer">paizo.com</a>.</p>
        <p className="small">Pathfinder and Starfinder are registered trademarks of Paizo Inc.</p>
      </section>

      <section>
        <h2>ORC License</h2>
        <p><b>ORC Notice.</b> This product is licensed under the ORC License held in the Library of Congress at TX 9-307-067 and available online
          at various locations including <a href="https://paizo.com/orclicense" target="_blank" rel="noreferrer">paizo.com/orclicense</a>,
          {' '}<a href="https://www.azoralaw.com/orclicense" target="_blank" rel="noreferrer">azoralaw.com/orclicense</a>, and others.
          All warranties are disclaimed as set forth therein.</p>
        <p><b>Attribution.</b> This product is based on the following Licensed Material:</p>
        {SYSTEMS.map((s) => (
          <div key={s.id}>
            <h3>{s.name} {s.edition}</h3>
            <ul className="credit-list">{s.credits().map((c) => <li key={c}>{c}</li>)}</ul>
          </div>
        ))}
        <p>The optional campaign rules are based on Pathfinder GM Core © 2023 and Starfinder GM Core © 2025, Paizo Inc.</p>
        <p>If you use our Licensed Material in your own published works, please credit us as follows: {APP_NAME} © 2026.</p>
        <p><b>Reserved Material.</b> Reserved Material elements in this product include all elements designated as Reserved Material under the ORC License,
          including the app's own artwork. The icons are not part of it; they are credited below.</p>
        <p><b>Expressly Designated Licensed Material.</b> This product contains no Expressly Designated Licensed Material.</p>
      </section>

      <section>
        <h2>Icons</h2>
        <p>Icons made by {ICON_ARTISTS.slice(0, -1).join(', ')} and {ICON_ARTISTS.at(-1)}, from <a href="https://game-icons.net" target="_blank" rel="noreferrer">game-icons.net</a>,
          used under the <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noreferrer">Creative Commons Attribution 3.0 license (CC BY 3.0)</a>.
          The icons were recolored to match the app.</p>
      </section>

      <section>
        <h2>Thanks</h2>
        {SYSTEMS.filter((s) => s.dataSource).map((s) => (
          <p key={s.id}>{s.name} rules text comes from <a href={s.dataSource!.url} target="_blank" rel="noreferrer">{s.dataSource!.name}</a>, the free official rules reference.</p>
        ))}
        <p className="small">This app is a free, unofficial fan project.</p>
      </section>
    </div>
  );
}

/** A small "Licenses and credits" link that opens the page. */
export function LicensesLink() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="link licenses-link" onClick={() => { setOpen(true); window.scrollTo(0, 0); }}>Licenses and credits</button>
      {open && <Licenses onClose={() => setOpen(false)} />}
    </>
  );
}
