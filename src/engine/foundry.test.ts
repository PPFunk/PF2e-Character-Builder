import { describe, expect, it } from 'vitest';
import { emptyChoices, getFeatByName, type Choices } from './character';
import { foundryBlocker, foundryCharacter, foundryFileName } from './foundry';

const cleric = (more: Partial<Choices> = {}): Choices => ({
  ...emptyChoices(), sources: ['player-core', 'player-core-2'], name: 'Kyra the Bold', level: 1,
  ancestryId: 'human', heritageId: 'versatile-human', ancestryFree: ['wis', 'str'], backgroundId: 'acolyte', backgroundBoost: 'wis', backgroundFree: 'con',
  classId: 'cleric', keyAttribute: 'wis', freeBoosts: ['wis', 'str', 'con', 'cha'], subclass: { doctrine: 'doctrine-warpriest' },
  deityId: 'sarenrae', sanctification: 'holy', ...more,
});

describe('foundry file', () => {
  it('says why a character is not ready', () => {
    expect(foundryBlocker(emptyChoices())).toMatch(/Pick an ancestry/);
    expect(foundryBlocker({ ...cleric(), sources: ['sf-player-core'] })).toMatch(/Only Pathfinder/);
    expect(foundryBlocker(cleric())).toBeNull();
  });

  it('names the basics, boosts and the answers Foundry needs', () => {
    const f = foundryCharacter(cleric(), 'abc');
    expect([f.ancestry.name, f.heritage.name, f.background.name, f.class.name, f.deity?.name]).toEqual(['Human', 'Versatile Human', 'Acolyte', 'Cleric', 'Sarenrae']);
    expect(f.boosts).toMatchObject({ ancestry: ['wis', 'str'], background: ['wis', 'con'], class: 'wis', levels: { 1: ['wis', 'str', 'con', 'cha'] } });
    expect(f.class.answers).toContainEqual({ on: ['Doctrine'], pick: ['Warpriest'], any: true });
    expect(f.common).toContainEqual({ on: ['Deity', 'Sanctification'], pick: ['holy'] });
    expect(f.skills.final.religion).toBe(1);
  });

  it('puts feats in their slot with what was picked inside them', () => {
    const c = cleric({ level: 3 });
    c.feats = { '2-skill': getFeatByName('Assurance')!.id, '3-general': getFeatByName('Toughness')!.id };
    c.picks = { '2-skill/skill': 'Religion' };
    const { feats } = foundryCharacter(c, 'abc');
    expect(feats.map((x) => [x.name, x.slot, x.level])).toEqual(expect.arrayContaining([['Assurance', 'skill-2', 2], ['Toughness', 'general-3', 3]]));
    expect(feats.find((x) => x.name === 'Assurance')!.answers).toEqual([{ on: ['Assurance'], pick: ['Religion'], any: true }]);
  });

  it('makes a safe file name', () => {
    expect(foundryFileName("Kyra 'the' Bold!")).toBe('kyra-the-bold-foundry.json');
    expect(foundryFileName('')).toBe('character-foundry.json');
  });
});
