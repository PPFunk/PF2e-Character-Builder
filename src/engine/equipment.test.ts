import { setActiveSystem } from '../rules/sources';
import { describe, expect, it } from 'vitest';
import { buildSheet, emptyChoices } from './character';
import type { Choices } from './character';
import { CLASS_KITS, getItem, linesPrice, itemByName } from '../rules/equipment';
import { items } from '../rules/all';
import { addCoins, addLines, equipmentProblems, gainItem, loseItem, purse, setQty, totalBulk } from './equipment';

const fighter = (): Choices => ({
  ...emptyChoices(), ancestryId: 'dwarf', heritageId: 'rock-dwarf', ancestryFree: ['str'],
  backgroundId: 'warrior', backgroundBoost: 'str', backgroundFree: 'con',
  classId: 'fighter', keyAttribute: 'str', classSkillChoice: 'Athletics', freeBoosts: ['str', 'dex', 'con', 'wis'],
});

describe('equipment', () => {
  it('lists each item once per book, and still knows old printings a saved character owns', () => {
    const keys = items.map((i) => `${i.source ?? ''}|${i.kind}|${i.name}`);
    expect(keys.filter((k, n) => keys.indexOf(k) !== n)).toEqual([]);
    expect(items.find((i) => i.name === 'Bola')?.id).toBe('weapon-bola-433');
    expect(getItem('weapon-bola-331')?.name).toBe('Bola');
  });
  // Kit totals match Player Core except the rogue kit, which Archives of Nethys lists at 6 gp 2 sp; its items add up to 5 gp 7 sp.
  it('prices the class kits like Player Core', () => {
    const want: Record<string, number> = { bard: 752, cleric: 170, druid: 400, fighter: 580, ranger: 370, rogue: 570, witch: 182, wizard: 260,
      alchemist: 832, barbarian: 400, champion: 870, investigator: 920, monk: 530, oracle: 552, sorcerer: 182, swashbuckler: 870 };
    // The sorcerer kit is listed at 2 gp 4 sp 2 cp; its items add up to 1 gp 8 sp 2 cp.
    for (const [cls, kit] of Object.entries(CLASS_KITS)) if (kit.url.startsWith('/ClassKits')) expect([cls, linesPrice(kit.lines)]).toEqual([cls, want[cls]]);
  });
  it("fits this app's own starter sets, with their dearest option, in 15 gp", () => {
    for (const [cls, kit] of Object.entries(CLASS_KITS)) if (kit.url.startsWith('/Classes')) {
      const price = linesPrice(kit.lines) + Math.max(0, ...kit.options.map((o) => linesPrice(o.lines)));
      expect([cls, price > 0 && price <= 1500]).toEqual([cls, true]);
      expect([...kit.lines, ...kit.options.flatMap((o) => o.lines)].filter((l) => !items.some((i) => i.name === l.name)).map((l) => l.name)).toEqual([]);
    }
  });
  it('fits each Starfinder starter set, with its dearest option, in 150 credits', () => {
    setActiveSystem('sf2e');
    for (const [cls, kit] of Object.entries(CLASS_KITS)) if (kit.url.startsWith('http')) {
      const extra = Math.max(0, ...kit.options.map((o) => linesPrice(o.lines)));
      expect([cls, linesPrice(kit.lines) + extra <= 1500]).toEqual([cls, true]);
    }
    setActiveSystem('pf2e');
  });
  it('spends starting gold and applies armor, shield and weapons', () => {
    let c = fighter();
    expect(purse(c)).toBe(1500);
    expect(equipmentProblems(c)).toEqual(['Buy your equipment, or take your class kit.']);
    c = { ...c, ...addLines(c, [...CLASS_KITS.fighter.lines, ...CLASS_KITS.fighter.options[2].lines]) };
    expect(purse(c)).toBe(1500 - 580 - 300);
    const s = buildSheet(c)!;
    // Scale mail: +3 AC, Dex cap +2 (Dex is +1), trained; Str +4 meets its Strength 2, so speed only drops 0.
    expect(s.ac).toBe(10 + 1 + 3 + 3);
    expect(s.armorWorn?.name).toBe('Scale Mail');
    expect(s.shield?.name).toBe('Steel Shield');
    expect(s.speed).toBe(20); // dwarf 20, penalty -5 cancelled by Strength
    expect(s.strikes.map((x) => x.name)).toEqual(['Fist', 'Longsword']); // dagger stowed: longsword and shield fill both hands
    expect(s.acParts.reduce((t, x) => t + x.value, 0)).toBe(s.ac);
    expect(s.strikes[1]).toMatchObject({ attack: 4 + 5, damage: '1d8+4 slashing', map: '+4 / -1' });
    expect(totalBulk(c)).toBeCloseTo(2 + 1 + 1 + 1 + 0.2);
  });
  it('counts the bonuses of magic armor, shields and weapons, and of Starfinder armor grades', () => {
    const plainPlate = itemByName('Hide Armor'), hide = itemByName('Onslaught Hide'), sword = itemByName('Chalice of Justice');
    const wearing = (id: string) => buildSheet({ ...fighter(), inventory: { [id]: 1, [sword.id]: 1 }, armorWorn: id, wielded: { [sword.id]: 1 } })!;
    const before = wearing(plainPlate.id), after = wearing(hide.id);
    expect(after.ac).toBe(before.ac + 1);
    expect(after.saves.map((x) => x.total)).toEqual(before.saves.map((x) => x.total + 1));
    for (const x of after.saves) expect(x.parts.reduce((t, p) => t + p.value, 0)).toBe(x.total);
    const plain = buildSheet({ ...fighter(), inventory: { [itemByName('Longsword').id]: 1 } })!.strikes[1];
    expect(after.strikes[1]).toMatchObject({ name: 'Chalice of Justice', attack: plain.attack + 2, damage: '3d8+4 slashing' });
    expect(itemByName("Medusa's Scream (Greater)")).toMatchObject({ kind: 'shield', ac: 2, hardness: 15, hp: 60 });
    expect(items.filter((i) => i.base && i.source === 'player-core-2').length).toBe(17);
    // GM Core: every specific weapon, armor and shield has its numbers.
    for (const i of items.filter((x) => x.source === 'gm-core' && x.kind === 'shield' && x.name !== "Martyr's Shield")) expect(`${i.version} ${i.text}`, i.name).toContain(`Hardness ${i.hardness}, HP ${i.hp}`);
    const coat = items.find((i) => i.name === 'Advanced Defrex Hide')!;
    const op = (id: string) => buildSheet({ ...fighter(), inventory: { [id]: 1 }, armorWorn: id })!.saves[0].total;
    expect(op(coat.id)).toBe(op(items.find((i) => i.name === 'Defrex Hide')!.id) + 1);
  });
  it('flags overspending', () => {
    const c = fighter();
    const plate = itemByName('Full Plate');
    expect(equipmentProblems({ ...c, inventory: { [plate.id]: 1 } })).toEqual(['You spent more than you have. Remove something.']);
  });
  it('wields weapons in one or two hands', async () => {
    const { wield, carryShield } = await import('./equipment');
    let c = fighter();
    const bastard = itemByName('Bastard Sword');
    c = { ...c, ...addLines(c, [{ name: 'Bastard Sword', qty: 1 }, { name: 'Steel Shield', qty: 1 }]) };
    expect(buildSheet(c)!.strikes[1]).toMatchObject({ name: 'Bastard Sword', damage: '1d8+4 slashing' });
    expect(wield(c, bastard, 2)).toBeNull(); // shield is in the other hand
    c = { ...c, ...carryShield(c, null)! };
    c = { ...c, ...wield(c, bastard, 2)! };
    expect(buildSheet(c)!.strikes[1]).toMatchObject({ name: 'Bastard Sword (2 hands)', damage: '1d12+4 slashing' });
    c = { ...c, ...wield(c, bastard, 0)! };
    expect(buildSheet(c)!.strikes.map((x) => x.name)).toEqual(['Fist']);
  });
});

describe('gold and items gained in play', () => {
  const sword = itemByName('Longsword');
  const having = (c: Choices, ...steps: ((c: Choices) => Partial<Choices>)[]) => steps.reduce((x, f) => ({ ...x, ...f(x) }), c);
  const find = (c: Choices) => gainItem(c, sword);
  const lose = (c: Choices) => loseItem(c, sword);
  const buy = (c: Choices) => setQty(c, sword, (c.inventory[sword.id] ?? 0) + 1);
  const sellBack = (c: Choices) => setQty(c, sword, (c.inventory[sword.id] ?? 0) - 1);

  it('adds and takes away money', () => {
    const c = having(fighter(), (x) => addCoins(x, 1234));
    expect(purse(c)).toBe(2734);
    expect(having(c, (x) => addCoins(x, -1234)).coinsAdded).toBeUndefined();
  });
  it('charges only for bought copies', () => {
    const c = having(fighter(), find, buy);
    expect(c.inventory[sword.id]).toBe(2);
    expect(purse(c)).toBe(1500 - sword.price);
    // The bought one goes back first; the found one is worth nothing back.
    expect(purse(having(c, sellBack))).toBe(1500);
    expect(purse(having(c, sellBack, sellBack))).toBe(1500);
    // A copy bought after the found one is gone is paid for.
    expect(purse(having(c, sellBack, sellBack, buy))).toBe(1500 - sword.price);
  });
  it('never moves money when items are found or used up', () => {
    const c = having(fighter(), buy);
    expect(purse(having(c, lose))).toBe(purse(c));
    expect(having(c, lose).inventory[sword.id]).toBeUndefined();
    const undone = having(c, find, lose);
    expect([purse(undone), undone.inventory[sword.id], undone.coinsAdded]).toEqual([purse(c), 1, undefined]);
  });
  it('holds a found weapon when a hand is free, like a bought one', () => {
    expect(having(fighter(), find).wielded).toEqual({ [sword.id]: 1 });
  });
});
