// Checks the add-on's own logic. Foundry itself isn't needed: the last test uses a small stand-in for it.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AnswerBook, choiceNames } from './pf2e-character-builder-import/scripts/answers.js';
import { bestMatch, importCharacter, parseCharacter } from './pf2e-character-builder-import/scripts/importer.js';

const localize = (x) => x;
const skills = (...names) => names.map((s) => ({ label: s, value: s }));

describe('answers', () => {
  it('reads every way a choice can be written', () => {
    expect(choiceNames({ label: 'Stealth', value: 'system.skills.stealth.rank' })).toEqual(new Set(['stealth']));
    expect(choiceNames({ label: 'Enigma', value: 'Compendium.pf2e.classfeatures.Item.Enigma' })).toEqual(new Set(['enigma']));
  });
  it('uses each answer once, in order', () => {
    const book = new AnswerBook({ localize });
    book.use([{ on: ['Skilled'], pick: ['Arcana'] }, { on: ['Skilled'], pick: ['Nature'] }]);
    const list = skills('arcana', 'nature');
    expect([book.take('Skilled', list).value, book.take('Skilled (Arcana)', list).value]).toEqual(['arcana', 'nature']);
  });
  it('leaves a question open when the app has no answer', () => {
    const book = new AnswerBook({ localize });
    book.use([{ on: ['Muses'], pick: ['Enigma'] }]);
    expect(book.take('Runtsage', [{ label: 'Burn It!', value: 'a' }, { label: 'City Scavenger', value: 'b' }])).toBeNull();
  });
  it('takes a skill that is trained later even though Foundry does not list it yet', () => {
    const ranks = { arcana: 1, nature: 1, society: 1, stealth: 1, thievery: 1, survival: 1 };
    const book = new AnswerBook({ ranks, rankNow: () => 1, localize });
    book.use([{ on: ['Assurance'], pick: ['Survival'] }]);
    expect(book.take('Assurance', skills('arcana', 'nature', 'society', 'stealth', 'thievery')).value).toBe('survival');
  });
  it('types a Lore that is not on the list', () => {
    const book = new AnswerBook({ localize });
    book.use([{ on: ['Additional Lore'], pick: ['Pie Lore'] }]);
    expect(book.take('Additional Lore', [{ label: 'Abyssal Lore', value: 'abyssal-lore' }], true)).toEqual({ value: 'Pie Lore', label: 'Pie Lore', custom: true });
  });
});

describe('files and names', () => {
  it('turns away other files', () => {
    expect(() => parseCharacter('hello')).toThrow(/isn't a character file/);
    expect(() => parseCharacter('{"name":"x"}')).toThrow(/isn't a character file/);
    expect(() => parseCharacter('{"format":"pf2e-character-builder","version":2}')).toThrow(/newer version/);
  });
  it('tells feats with the same name apart by their traits', () => {
    const list = [{ name: 'Skill Mastery (Investigator)', system: { traits: { value: ['investigator'] } } }, { name: 'Skill Mastery (Rogue)', system: { traits: { value: ['rogue'] } } }];
    expect(bestMatch(list, 'Skill Mastery', ['rogue']).name).toBe('Skill Mastery (Rogue)');
    expect(bestMatch(list, 'Toughness')).toBeNull();
  });
});

describe('import', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('answers the window Foundry opens, and reports what it could not find', async () => {
    const hooks = {};
    const source = (name, type, system = {}) => ({ _id: name, name, type, system });
    const packs = {
      'pf2e.ancestries': [source('Human', 'ancestry', { boosts: { 0: { value: ['str', 'wis'] } }, flaws: {} })], 'pf2e.heritages': [source('Versatile Human', 'heritage')],
      'pf2e.backgrounds': [source('Acolyte', 'background', { boosts: {} })], 'pf2e.classes': [source('Bard', 'class', { keyAbility: {} })],
    };
    let asked;
    const actor = {
      id: 'A', items: [], system: { skills: {}, attributes: { hp: { max: 20 } } }, inventory: {},
      update: vi.fn(async () => {}),
      async createEmbeddedDocuments(_type, list) {
        this.items.push(...list);
        if (list[0].type !== 'class') return;
        // What Foundry does for a bard: opens "Select a muse" and waits until it is closed.
        await new Promise((done) => {
          const app = { item: { name: 'Muses', actor: { id: 'A' } }, choices: [{ label: 'Enigma', value: 'e' }, { label: 'Maestro', value: 'm' }], selection: null, close() { asked = this.selection; done(); } };
          hooks.renderApplicationV2(app);
        });
      },
    };
    vi.stubGlobal('Hooks', { on: (n, f) => { hooks[n] = f; return n; }, off: (n) => { delete hooks[n]; } });
    vi.stubGlobal('foundry', { utils: { randomID: () => 'id' } });
    vi.stubGlobal('getDocumentClass', () => ({ create: async () => actor }));
    vi.stubGlobal('game', { i18n: { localize }, packs: { get: (id) => packs[id] && { getIndex: async () => packs[id], getDocument: async (i) => { const d = packs[id].find((x) => x._id === i); return { uuid: i, toObject: () => structuredClone(d) }; } } } });
    const part = (name, answers = []) => ({ name, answers });
    const result = await importCharacter({
      id: 'x', name: 'Lem', level: 1, ancestry: part('Human'), heritage: part('Versatile Human'), background: part('Acolyte'), deity: null,
      class: part('Bard', [{ on: ['Muses'], pick: ['Maestro'], any: true }]),
      boosts: { ancestry: ['wis'], ancestryAlternate: false, background: [], class: 'cha', levels: { 1: ['cha'] }, apex: null },
      skills: { base: {}, final: {} }, lores: [], feats: [{ name: 'No Such Feat', level: 1, traits: [], slot: 'class-1', answers: [] }], grantedFeats: [], common: [], casting: [], items: [], copper: 0, formulas: [],
      state: { damage: 3, tempHp: 0, heroPoints: 1, focusUsed: 0 }, bio: {}, notes: [], portrait: null, rules: [], expected: { hp: 21, saves: {}, skills: {} },
    });
    expect(asked.value).toBe('m');
    expect(actor.items.map((i) => i.name)).toEqual(['Human', 'Versatile Human', 'Acolyte', 'Bard']);
    expect(actor.items[0].system.boosts[0].selected).toBe('wis');
    expect(result.missing).toEqual(['No Such Feat']);
    expect(result.differences).toEqual([{ name: 'Hit Points', app: 21, foundry: 20 }]);
    expect(actor.update).toHaveBeenLastCalledWith(expect.objectContaining({ 'system.attributes.hp.value': 17 }));
    expect(hooks).toEqual({});
  });
});
