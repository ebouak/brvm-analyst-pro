import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const liaison = vi.fn();
vi.mock('@opennextjs/cloudflare', () => ({
  getCloudflareContext: () => ({ env: { WORKER_SELF_REFERENCE: { fetch: liaison } } }),
}));

import { fetchInterne } from './fetchInterne';

describe('fetchInterne — le site qui appelle sa propre adresse', () => {
  const reseau = vi.fn();
  beforeEach(() => {
    liaison.mockReset().mockResolvedValue(new Response('liaison'));
    reseau.mockReset().mockResolvedValue(new Response('réseau'));
    vi.stubGlobal('fetch', reseau);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('hors Cloudflare : appel réseau ordinaire, options transmises', async () => {
    vi.stubEnv('HEBERGEUR', '');
    const r = await fetchInterne('https://www.westbourse.com/api/x', { cache: 'no-store' });
    expect(await r.text()).toBe('réseau');
    expect(reseau).toHaveBeenCalledWith('https://www.westbourse.com/api/x', { cache: 'no-store' });
    expect(liaison).not.toHaveBeenCalled();
  });

  it('chez Cloudflare : passe par la liaison du programme vers lui-même', async () => {
    vi.stubEnv('HEBERGEUR', 'cloudflare');
    const r = await fetchInterne('https://www.westbourse.com/api/x', { cache: 'no-store' });
    expect(await r.text()).toBe('liaison');
    expect(liaison.mock.calls[0][0]).toBe('https://www.westbourse.com/api/x');
    expect(reseau).not.toHaveBeenCalled();
  });
});
