import { describe, expect, it } from 'vitest';
import { creaturesFor, glossaryFor } from '../rules/creatures';
import type { SystemId } from '../rules/sources';
import { creatureSpells, setSpent, spellPools, spellsLeft, withCost, withCosts } from './creaturespells';
import { applyDamage, applyHeal, applyTemp, freshState } from './conditions';

const spells = (system: SystemId, name: string) => creatureSpells(creaturesFor(system).find((c) => c.name === name)!);
const boxes = (system: SystemId, name: string) => Object.fromEntries(spellPools(spells(system, name)).map((p) => [p.key, p.total]));

describe('creature spells', () => {
  it('gives prepared casters a box for each prepared spell', () => {
    const b = boxes('pf2e', 'Lich');
    expect(b['Arcane Prepared Spells/1st/enfeeble']).toBe(2);
    expect(b['Arcane Prepared Spells/6th/dominate']).toBe(1);
    expect(spellsLeft(spells('pf2e', 'Lich'))).toEqual({ total: 23, left: 23 });
    expect(Object.keys(b).some((k) => /Cantrips/.test(k))).toBe(false);
  });
  it('gives spontaneous casters shared slots and focus spells shared points', () => {
    expect(boxes('pf2e', 'Despot')).toEqual({
      'Divine Spontaneous Spells/1st': 4, 'Divine Spontaneous Spells/2nd': 4, 'Divine Spontaneous Spells/3rd': 3, 'Sorcerer Bloodline Spells/focus': 1,
    });
    expect(boxes('pf2e', 'Raja-Krodha')['Cleric Domain Spells/focus']).toBe(2);
    expect(boxes('pf2e', 'Changeling Exile')['Druid Order Spells/focus']).toBe(2);
  });
  it('leaves out at-will spells, constant spells and rituals', () => {
    expect(boxes('pf2e', 'Balisse')).toEqual({
      'Divine Innate Spells/4th/cleanse affliction': 1, 'Divine Innate Spells/4th/divine wrath': 1, 'Divine Innate Spells/4th/heal': 1, 'Divine Innate Spells/4th/paralyze': 1,
    });
    const keketar = spells('pf2e', 'Keketar').flatMap((g) => g.ranks).find((r) => r.rank === '5th')!.spells;
    expect(keketar.map((s) => [s.note, s.pool?.total])).toEqual([['at will', undefined], ['see reshape reality', 2], [undefined, 1]]);
  });
  it('reads ranks stuck to the heading', () => {
    expect(boxes('sf2e', 'Obrhinnshee')).toEqual({ 'Primal Spontaneous Spells/1st': 4 });
    expect(boxes('sf2e', 'Emvermod')).toEqual({ 'Primal Innate Spells/1st/motivating ringtone': 1 });
    expect(boxes('pf2e', 'Island Oni')).not.toHaveProperty('Primal Innate Spells/2nd/invisibility');
  });
  it('uses the usual slots, marked as a guess, where the book data has none', () => {
    const ranks = spells('sf2e', 'Hellknight Signifer')[0].ranks.filter((r) => r.slots);
    expect(ranks.map((r) => [r.rank, r.slots!.total, r.guessed])).toEqual([['1st', 3, true], ['2nd', 3, true], ['3rd', 2, true]]);
    expect(boxes('pf2e', 'Tempest Incarnate')['Primal Spontaneous Spells/2nd']).toBe(4);
    expect(boxes('pf2e', 'Spirit Binder')['Occult Spontaneous Spells/7th']).toBe(1);
  });
  it('keeps variants apart, and builds older dragons on younger ones', () => {
    const [innate, caster, ...rest] = spells('sf2e', 'Adult Cosmic Dragon');
    expect(innate.optional).toBeUndefined();
    expect(caster.optional).toBe(true);
    expect(rest).toEqual([]);
    expect(caster.ranks.map((r) => r.rank)).toEqual(['6th', '5th', '4th', '3rd', '2nd', '1st', 'Cantrips (6th)']);
    const all = spells('sf2e', 'Adult Cosmic Dragon');
    expect(spellsLeft(all).total).toBe(3);
    expect(spellsLeft(all, setSpent({}, caster.ranks[0].spells[0].pool!, 1))).toEqual({ total: 23, left: 22 });
    expect(spells('pf2e', 'Bosun').map((g) => g.optional)).toEqual([true]);
    expect(spells('pf2e', 'Ifrit').at(-1)).toMatchObject({ title: 'Ifrit Shuyookhs', optional: true });
  });
  it('reads every spell in both games', () => {
    for (const system of ['pf2e', 'sf2e'] as const) for (const c of creaturesFor(system)) {
      const groups = creatureSpells(c), pools = spellPools(groups);
      expect(new Set(pools.map((p) => p.key)).size, c.name).toBe(pools.length);
      expect(pools.every((p) => p.total >= 1 && p.total <= 6), c.name).toBe(true);
      for (const g of groups) {
        expect(g.ranks.length, `${c.name}: ${g.title}`).toBeGreaterThan(0);
        // Focus spells that can run out always have points.
        if (/Focus|Domain|Hex|Composition|Order|Devotion|Bloodline|School/.test(g.title) && g.ranks.some((r) => /^\d/.test(r.rank))) expect(g.focus, c.name).toBeDefined();
        for (const r of g.ranks) { expect(r.spells.length, `${c.name}: ${r.rank}`).toBeGreaterThan(0); for (const s of r.spells) expect(s.text, c.name).toMatch(/^(\{\{[^{}|]+\|[^{}]+\}\}|[^{}*()]+)$/); }
      }
      // No heading with a DC is missed.
      const headings = c.block.split('\n').filter((l) => /^\*\*[^*]*Spells[^*]*\*\*,? DC/.test(l)).length;
      if (!/## .*Dragon\n\*\*/.test(c.block)) expect(groups.filter((g) => !/Shuyookhs/.test(g.title)).length, c.name).toBe(headings);
    }
  });
  it('keeps checks through damage and healing, and can take them back', () => {
    const pool = { key: 'x', total: 2 };
    const s = { ...freshState(), spent: setSpent({}, pool, 5) };
    expect(applyTemp(applyHeal(applyDamage(s, 5), 2), 3).spent).toEqual({ x: 2 });
    expect(setSpent(s.spent, pool, 0)).toEqual({});
  });
  it('puts the casting cost after each spell', () => {
    const g = glossaryFor('pf2e');
    const line = (name: string, start: string) => withCosts(creaturesFor('pf2e').find((c) => c.name === name)!.block.split('\n').find((l) => l.startsWith(start))!, g).replace(/\{\{([^|{}]*)\|[^}]*\}\}/g, '$1').replaceAll('\u00a0', ' ');
    expect(line('Lich', '• **1st**')).toBe('• **1st** Enfeeble [[Two Actions]] (×2), Fleet Step [[Two Actions]], Sure Strike [[Single Action]]');
    expect(line('Lich', '• **Cantrips')).toContain('Shield [[Single Action]]');
    expect(withCosts('**Arcane Prepared Spells** DC 28, attack +20; **1st** alarm, heal (×2); **Constant (5th)** haste', g).replaceAll('\u00a0', ' '))
      .toBe('**Arcane Prepared Spells** DC 28, attack +20; **1st** alarm [[10 minutes]], heal [[Single Action to Three Actions]] (×2); **Constant (5th)** haste');
    // Always-on spells aren't cast, unknown names stay as they are, and spells named in other lines are left alone.
    expect(withCost('haste (constant)', g)).toBe('haste (constant)');
    expect(withCost('vibe check', g)).toBe('vibe check');
    expect(line('Lich', '**Items**')).not.toContain('[[');
  });
  it('knows the casting cost of nearly every spell creatures cast', () => {
    const unknown = (['pf2e', 'sf2e'] as const).flatMap((system) => creaturesFor(system).flatMap((c) => creatureSpells(c).flatMap((s) => s.ranks).flatMap((r) => r.spells)
      .filter((s) => !/constant/i.test(s.note ?? '') && !withCost(s.text, glossaryFor(system)).includes('[[')).map((s) => `${c.name}: ${s.text}`)));
    // One is a rule, not a spell; the other isn't on Archives of Nethys as a linked spell.
    expect(unknown).toEqual(["Soulbound Doll: One spell based on donor soul's personality trait", 'Obrhinnshee: Enhance weapon']);
  });
  it('shows the cost of every listed spell in the full stat block', () => {
    const missed: string[] = [];
    for (const system of ['pf2e', 'sf2e'] as const) for (const c of creaturesFor(system)) {
      const shown = c.block.split('\n').map((l) => withCosts(l, glossaryFor(system))).join('\n');
      for (const r of creatureSpells(c).flatMap((g) => g.ranks)) for (const s of r.spells) {
        if (r.rank.startsWith('Constant')) continue;
        const want = withCost(s.text, glossaryFor(system));
        if (want !== s.text && !shown.toLowerCase().includes(want.toLowerCase())) missed.push(`${c.name} ${r.rank}: ${want}`);
      }
    }
    expect(missed).toEqual([]);
  });
});
