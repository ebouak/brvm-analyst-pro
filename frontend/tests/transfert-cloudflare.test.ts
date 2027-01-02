import { describe, expect, it, vi } from 'vitest';
// @ts-expect-error script .mjs sans types
import { CLES, transferer } from '../scripts/transfert-cloudflare.mjs';

const env = { VERCEL_ENV: 'production', CF_TRANSFERT_TOKEN: 'jeton-prive', CRON_SECRET: 'valeur-a', WAHA_URL: 'valeur-b' };

describe('transfert des clés vers Cloudflare', () => {
  it('reste inerte sans jeton ou hors production', async () => {
    const appel = vi.fn();
    expect((await transferer({ ...env, CF_TRANSFERT_TOKEN: '' }, { appel })).actif).toBe(false);
    expect((await transferer({ ...env, VERCEL_ENV: 'preview' }, { appel })).actif).toBe(false);
    expect(appel).not.toHaveBeenCalled();
  });
  it("envoie les clés présentes et n'écrit aucune valeur dans le journal", async () => {
    const lignes: string[] = [];
    const appel = vi.fn(async () => new Response('valeur-a', { status: 200 }));
    const b = await transferer(env, { appel, journal: (l: string) => lignes.push(l) });
    expect(b.copiees).toEqual(['CRON_SECRET', 'WAHA_URL']);
    expect(lignes.join()).not.toMatch(/valeur|jeton-prive/);
  });
  it("s'arrête au premier refus du jeton et ne lève jamais sur une panne", async () => {
    const refus = vi.fn(async () => new Response('', { status: 403 }));
    await transferer(env, { appel: refus, journal: () => {} });
    expect(refus).toHaveBeenCalledTimes(1);
    const panne = vi.fn(async () => { throw new Error('valeur-a'); });
    expect((await transferer(env, { appel: panne, journal: () => {} })).echecs).toHaveLength(2);
  });
  it('ne contient aucune variable publique', () => {
    expect(CLES.some((c: string) => c.startsWith('NEXT_PUBLIC_'))).toBe(false);
  });
});
