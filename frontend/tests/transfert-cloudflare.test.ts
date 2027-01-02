import { describe, expect, it, vi } from 'vitest';
import { signerEntetes } from '@/lib/server/sigv4';
// @ts-expect-error script .mjs sans types
import { dechiffrer, nouvellePaire } from '../scripts/cles-coffre.mjs';
// @ts-expect-error script .mjs sans types
import { CLES, deposer, requeteDepot } from '../scripts/transfert-cloudflare.mjs';

const env = {
  VERCEL_ENV: 'production', CRON_SECRET: 'valeur-a', WAHA_URL: 'valeur-b',
  R2_ACCOUNT_ID: 'compte', R2_ACCESS_KEY_ID: 'acces', R2_SECRET_ACCESS_KEY: 'valeur-c', AUTRE: 'valeur-d',
};

describe('départ des clés vers Cloudflare', () => {
  it('ne fait rien hors production', async () => {
    const appel = vi.fn();
    await deposer({ ...env, VERCEL_ENV: 'preview' }, { appel });
    expect(appel).not.toHaveBeenCalled();
  });
  it('dépose un coffre illisible sans la clé privée, limité à la liste fermée', async () => {
    const paire = nouvellePaire();
    const lignes: string[] = [];
    const appel = vi.fn(async (_u: string, _o: { body: string }) => new Response('valeur-a', { status: 200 }));
    await deposer(env, { appel, publique: paire.publicKey, journal: (l: string) => lignes.push(l) });
    const corps = appel.mock.calls[0][1].body;
    expect(corps).not.toMatch(/valeur/);
    expect(Object.keys(dechiffrer(paire.privateKey, corps)).sort()).toEqual(['CRON_SECRET', 'R2_ACCESS_KEY_ID', 'R2_ACCOUNT_ID', 'R2_SECRET_ACCESS_KEY', 'WAHA_URL']);
    expect(lignes.join()).not.toMatch(/valeur/);
  });
  it('signe comme la signature R2 déjà éprouvée du site', () => {
    const date = new Date('2027-01-02T05:00:00Z');
    const { url, options } = requeteDepot(env, 'corps', date);
    const u = new URL(url);
    const attendu = signerEntetes({
      methode: 'PUT', chemin: u.pathname, entetes: { host: u.host }, hashCorps: options.headers['x-amz-content-sha256'],
      cleAcces: 'acces', secret: 'valeur-c', date,
    });
    expect(options.headers.authorization).toBe(attendu.authorization);
  });
  it('accepte la vraie clé publique et ne transporte aucune variable publique', async () => {
    const appel = vi.fn(async () => new Response('', { status: 403 }));
    expect((await deposer(env, { appel, journal: () => {} })).depose).toBe(false);
    expect(CLES.some((c: string) => c.startsWith('NEXT_PUBLIC_'))).toBe(false);
  });
});
