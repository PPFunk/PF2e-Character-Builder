import { describe, expect, it } from 'vitest';
import { creaturesFor } from '../rules/creatures';
import { conditionPenalty } from './conditions';
import { rollTerms } from './dice';
import { rollBits } from './statblock';
import type { Bit, CheckBit, DiceBit } from './statblock';

const checks = (bits: Bit[]) => bits.filter((b): b is CheckBit => typeof b !== 'string' && b.type === 'check');
const dice = (bits: Bit[]) => bits.filter((b): b is DiceBit => typeof b !== 'string' && b.type === 'dice');
const short = (bits: Bit[]) => checks(bits).map((b) => [b.name, b.bonus, b.stat]);

describe('rolling from stat blocks', () => {
  it('finds abilities, saves and Perception', () => {
    expect(short(rollBits('**Str** +0; **Dex** +2; **Con** -1', true))).toEqual([['Strength check', 0, 'str'], ['Dexterity check', 2, 'dex'], ['Constitution check', -1, 'con']]);
    expect(short(rollBits('**AC** 15 (13 when broken); **Fort** +3; **Ref** +6; **Will** +3; +1 status to all saves vs. magic', true)))
      .toEqual([['Fortitude save', 3, 'fort'], ['Reflex save', 6, 'ref'], ['Will save', 3, 'will']]);
    expect(short(rollBits('**Perception** +7; darkvision', true))).toEqual([['Perception', 7, 'perception']]);
  });
  it('finds skills, linked or not', () => {
    expect(short(rollBits('**Skills** {{Athletics|/Skills.aspx?ID=3}} +5, Academia Lore +14, Crafting -2, {{Stealth|/x}} +1', true)))
      .toEqual([['Athletics', 5, 'skill-str'], ['Academia Lore', 14, 'skill-mental'], ['Crafting', -2, 'skill-mental'], ['Stealth', 1, 'skill-dex']]);
  });
  it('gives each attack its second and third numbers, smaller for agile ones', () => {
    const agile = rollBits('**Melee** [[Single Action]] fist +6 ({{Agile|/Traits.aspx?ID=526}}), **Damage** 1d4–1 bludgeoning', true);
    expect(checks(agile).map((b) => b.bonus)).toEqual([6, 2, -2]);
    expect(dice(agile)[0]).toMatchObject({ name: 'fist damage', damage: true, melee: true, terms: [{ count: 1, sides: 4, mod: -1, type: 'bludgeoning' }] });
    expect(checks(rollBits('**Melee** [[Single Action]] mandibles + 12, **Damage** 1d12+5 piercing', true)).map((b) => b.bonus)).toEqual([12, 7, 2]);
    expect(checks(rollBits('**Ranged** [[Single Action]] laser pistol +6, 1d6 fire', false)).map((b) => b.bonus)).toEqual([6]);
  });
  it('adds up damage dealt together, but keeps persistent damage apart', () => {
    const d = dice(rollBits('**Melee** [[Single Action]] jaws +11, 2d6+4 piercing plus 1 fire plus 1d6 persistent bleed and Grab', false));
    expect(d.map((x) => x.text)).toEqual(['2d6+4 piercing plus 1 fire', '1d6 persistent bleed']);
    const r = rollTerms('x', d[0].terms);
    expect(r.total).toBeGreaterThanOrEqual(7);
    expect(r.total).toBeLessThanOrEqual(17);
  });
  it('reads damage types that are links', () => {
    const d = dice(rollBits('**Ranged** [[Single Action]] flamer +6, 1d6 {{fire|/traits/72-fire}} plus 1d4 {{persistent|/c}} {{fire|/t}} and {{Grab|/g}}', false));
    expect(d.map((x) => [x.text, x.terms[0].type])).toEqual([['1d6 fire', 'fire'], ['1d4 persistent fire', 'persistent fire']]);
  });
  it('counts extra damage as damage', () => {
    expect(dice(rollBits('**Pack Attack** It deals 1d4 extra damage, or 2d6 extra precision damage.', true)).map((x) => [x.text, x.damage, x.terms[0].type])).toEqual([['1d4 extra damage', true, ''], ['2d6 extra precision damage', true, 'precision']]);
  });
  it('deals at least 1 damage', () => {
    expect(rollTerms('x', [{ count: 1, sides: 4, mod: -6, type: 'slashing' }]).total).toBe(1);
  });
  it('rolls dice in abilities under the ability name', () => {
    const d = dice(rollBits("**Breath Weapon** [[Two Actions]] ({{Fire|/x}}) **Effect** It deals 6d6 fire damage (DC 21 basic {{Reflex|/y}} save). It can't use Breath Weapon again for 1d4 rounds.", true));
    expect(d.map((x) => [x.name, x.text, x.damage])).toEqual([['Breath Weapon', '6d6 fire damage', true], ['Breath Weapon', '1d4', false]]);
    expect(dice(rollBits('**Viper Venom** **Stage 1** 1d6 poison damage', true))[0].name).toBe('Viper Venom, Stage 1');
    expect(short(rollBits('**Arcane Prepared Spells** DC 30, attack +22; **2nd** x', true))).toEqual([['Spell attack', 22, 'spell']]);
  });
  it('reads every creature in the books without losing any text', () => {
    for (const system of ['pf2e', 'sf2e'] as const) for (const c of creaturesFor(system)) {
      const found: Record<string, number> = {};
      for (const line of c.block.split('\n')) {
        const bits = rollBits(line, false);
        const bare = (s: string) => s.replace(/\{\{([^|{}]*)\|[^}]*\}\}/g, '$1').replace(/[–−]/g, '-').replace(/ /g, '');
        const back = bits.map((b) => (typeof b === 'string' ? b : b.type === 'dice' ? b.text : `${b.before}${b.bonus >= 0 ? '+' : '-'}${Math.abs(b.bonus)}`)).join('');
        expect(bare(back)).toBe(bare(line));
        for (const b of checks(bits)) { expect(b.name, `${c.name}: ${line}`).not.toBe(''); found[b.stat] ??= b.bonus; }
        if (/^\*\*(Melee|Ranged)\*\*/.test(line)) expect(checks(bits), `${c.name}: ${line}`).not.toHaveLength(0);
      }
      expect({ fort: found.fort, ref: found.ref, will: found.will, perception: found.perception }, c.name).toEqual({ fort: c.fort, ref: c.ref, will: c.will, perception: c.perception });
      expect(found.str, c.name).toBeDefined();
    }
  });
  it('lowers rolls by the conditions that affect them', () => {
    expect(conditionPenalty('melee', { enfeebled: 2, frightened: 1 })).toBe(-2);
    expect(conditionPenalty('ranged', { enfeebled: 2 })).toBeCloseTo(0);
    expect(conditionPenalty('skill-dex', { clumsy: 1 })).toBe(-1);
    expect(conditionPenalty('spell', { stupefied: 2 })).toBe(-2);
    expect(conditionPenalty('str', { frightened: 1 })).toBe(-1);
  });
});
