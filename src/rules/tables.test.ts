import { describe, expect, it } from 'vitest';
import { feats, spells } from './all';
import { actions as pfActions } from './pf2e-actions';
import { actions as sfActions } from './sf2e-actions';
import { layOutTables } from './tables';

const action = (list: readonly { name: string; text: string }[], name: string) => layOutTables(list.find((a) => a.name === name)!.text);

describe('tables inside rules text', () => {
  it('lays out Earn Income, one level a line, in both games', () => {
    const pf = action(pfActions, 'Earn Income');
    expect(pf).toContain('- **Level 0** DC 14. Trained 5 cp, expert 5 cp, master 5 cp, legendary 5 cp. Failed: 1 cp.');
    expect(pf).toContain('- **Level 6** DC 22. Trained 1 gp, 5 sp, expert 2 gp, master 2 gp, legendary 2 gp. Failed: 3 sp.');
    expect(pf).toContain('- **Level 20, critical success** Trained 50 gp, expert 90 gp, master 175 gp, legendary 300 gp.');
    expect(pf.match(/- \*\*Level /g)).toHaveLength(22);
    const sf = action(sfActions, 'Earn Income');
    expect(sf.match(/- \*\*Level /g)).toHaveLength(22);
    expect(sf).toContain('- **Level 19** Trained 300 credits, expert 600 credits, master 1,000 credits, legendary 1,300 credits. Failed: 60 credits.');
  });
  it('lays out the other tables', () => {
    expect(action(pfActions, 'Learn a Spell')).toContain('- **9th** 1,500 gp, typically DC 36');
    expect(action(pfActions, 'Treat Wounds')).toContain('- **Expert** DC 20: heals 2d8+10, critical 4d8+10');
    const feat = (n: string) => layOutTables(feats.find((f) => f.name === n)!.text), spell = (n: string) => layOutTables(spells.find((s) => s.name === n)!.text);
    expect(feat('Specialty Crafting')).toContain('- **Alchemy*** Alchemical items such as elixirs\n- **Artistry** Fine art, including jewelry');
    expect(feat('Virtuosic Performer')).toContain('- **Winds** Bagpipe, flute, recorder, trumpet');
    expect(feat('Hold Mark')).toContain('- **Empty Hand** Intimidation, occult tradition');
    expect(spell('Creative Splash')).toContain('- **2: Red** Failure: Enfeebled 1 for 1 round. Critical failure: Enfeebled 2 for 1 round.');
    expect(spell('Unfathomable Song').match(/- \*\*\d/g)).toHaveLength(5);
    expect(spell('Dragon Form')).toContain('- **Adamantine** Primal. Cone of bludgeoning, Reflex save. Burrow Speed');
    expect(spell('Warp World').match(/- \*\*\d/g)).toHaveLength(6);
  });
  it('leaves no heading marks or misplaced labels in spells, feats and actions', () => {
    for (const x of [...feats, ...spells, ...pfActions, ...sfActions]) expect(layOutTables(x.text), x.name).not.toMatch(/(^|\n)#/);
    for (const s of spells) for (const v of [s.defense, s.range, s.duration, s.cast]) expect(v ?? '', s.name).not.toContain('**');
  });
});
