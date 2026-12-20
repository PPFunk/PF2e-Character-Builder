/**
 * Plain summaries of what each number of actions does, for spells and abilities whose rules describe the
 * choice in one paragraph (Force Barrage: "for each additional action..."). Written by hand from the
 * Archives of Nethys text; numbers are before heightening. Spells like Heal, whose rules already list each
 * choice separately, need nothing here: the importer marks those lines with [[Single Action]] and so on.
 */
export const ACTION_CHOICES: Record<string, string[]> = {
  // Pathfinder (and Starfinder, where the name and rules are the same)
  'Blazing Bolt': [
    'One ray at one creature. 2d6 fire damage on a hit.',
    'Two rays at two different creatures. 4d6 fire damage each on a hit.',
    'Three rays at three different creatures. 4d6 fire damage each on a hit.',
  ],
  Earthworks: ['A 5-foot burst of difficult terrain.', 'A 10-foot burst of difficult terrain.', 'A 15-foot burst of difficult terrain.'],
  'Force Barrage': [
    '1 shard: 1d4+1 force damage, always hits.',
    '2 shards, each 1d4+1 force damage. Aim them at the same or different creatures.',
    '3 shards, each 1d4+1 force damage. Aim them at the same or different creatures.',
  ],
  'Infuse Vitality': [
    '1 creature deals an extra 1d4 vitality damage with its Strikes.',
    '2 creatures deal an extra 1d4 vitality damage with their Strikes.',
    '3 creatures deal an extra 1d4 vitality damage with their Strikes.',
  ],
  'Rebuke Death': ['Heal 1 creature for 3d6 Hit Points.', 'Heal 2 creatures for 3d6 Hit Points each.', 'Heal 3 creatures for 3d6 Hit Points each.'],
  'Untamed Shift': ['Any one effect except Soaring Shape.', 'Any one effect, including Soaring Shape (wings with a fly Speed of 30 feet).'],
  'Aberrant Whispers': ['A 5-foot emanation.', 'A 10-foot emanation.', 'A 15-foot emanation.'],
  'Faerie Dust': ['A 5-foot burst.', 'A 10-foot burst.', 'A 15-foot burst.'],
  'Qi Blast': ['A 15-foot cone, 2d6 force damage.', 'A 30-foot cone, 3d6 force damage.', 'A 60-foot cone, 4d6 force damage.'],
  'Swamp of Sloth': ['A 5-foot burst of swamp.', 'A 10-foot burst of swamp.', 'A 15-foot burst of swamp.'],
  // Starfinder only
  'Convert Tempo': [
    'Stride once. Your vitality network regains 10 Hit Points.',
    'Stride twice. Your vitality network regains 20 Hit Points.',
    'Stride three times. Your vitality network regains 30 Hit Points.',
  ],
  'Power Slide': ['Drive as if you spent 1 action, then turn.', 'Drive as if you spent 2 actions, then turn.', 'Drive as if you spent 3 actions, then turn.'],
};
