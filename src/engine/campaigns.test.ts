import { describe, expect, it } from 'vitest';
import { createCampaign, deleteCampaign, getCampaign, listCampaigns, updateCampaign } from '../campaignStore';

describe('campaigns', () => {
  it('creates, edits and deletes a campaign with a name and description', () => {
    const id = createCampaign('  Abomination Vaults ', 'Dungeon crawl under Otari.');
    expect(getCampaign(id)).toMatchObject({ name: 'Abomination Vaults', description: 'Dungeon crawl under Otari.' });
    expect(listCampaigns().map((c) => c.id)).toContain(id);
    updateCampaign(id, 'Vaults', '');
    expect(getCampaign(id)).toMatchObject({ name: 'Vaults', description: '' });
    deleteCampaign(id);
    expect(getCampaign(id)).toBeUndefined();
  });
});
