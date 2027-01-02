import { afterEach, describe, expect, it, vi } from 'vitest';
import { logoPourImage } from './logoImage';

const statiques = (corps: string, type: string, status = 200) => ({
  fetch: vi.fn(async () => new Response(corps, { status, headers: { 'content-type': type } })),
});

describe('logoPourImage', () => {
  afterEach(() => vi.unstubAllEnvs());

  it("garde l'adresse publique hors Cloudflare", async () => {
    vi.stubEnv('HEBERGEUR', '');
    expect(await logoPourImage('/logos/SNTS.jpg', 'https://x.fr')).toBe('https://x.fr/logos/SNTS.jpg');
  });
  it('intègre le fichier chez Cloudflare', async () => {
    vi.stubEnv('HEBERGEUR', 'cloudflare');
    const s = statiques('abc', 'image/jpeg');
    expect(await logoPourImage('/logos/SNTS.jpg', 'https://x.fr', s)).toBe('data:image/jpeg;base64,YWJj');
  });
  it('retombe sur les initiales : format illisible, fichier absent, page HTML', async () => {
    vi.stubEnv('HEBERGEUR', 'cloudflare');
    expect(await logoPourImage('/logos/A.svg', '')).toBeNull();
    expect(await logoPourImage(undefined, '')).toBeNull();
    expect(await logoPourImage('/logos/A.png', '', statiques('', 'image/png', 404))).toBeNull();
    expect(await logoPourImage('/logos/A.png', '', statiques('<html>', 'text/html'))).toBeNull();
  });
});
