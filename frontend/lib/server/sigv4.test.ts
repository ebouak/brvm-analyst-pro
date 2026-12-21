import { describe, expect, it } from 'vitest';
import { HASH_VIDE, encoder, presigner, signerEntetes } from './sigv4';

// Exemples officiels AWS (S3, « Signature Calculations for the Authorization
// Header » et « Authenticating Requests: Using Query Parameters »).
const AK = 'AKIAIOSFODNN7EXAMPLE';
const SK = 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY';
const DATE = new Date('2013-05-24T00:00:00Z');
const HOTE = 'examplebucket.s3.amazonaws.com';

describe('sigv4', () => {
  it('en-têtes : exemple GET Object d’AWS', () => {
    const e = signerEntetes({
      methode: 'GET', chemin: '/test.txt', entetes: { host: HOTE, range: 'bytes=0-9' },
      hashCorps: HASH_VIDE, cleAcces: AK, secret: SK, region: 'us-east-1', date: DATE,
    });
    expect(e.authorization).toMatch(/SignedHeaders=host;range;x-amz-content-sha256;x-amz-date,/);
    expect(e.authorization).toMatch(/Signature=f0e8bdb87c964420e857bd35b5d6ed310bd44f0170aba48dd91039c6036bdb41$/);
  });

  it('URL présignée : exemple d’AWS', () => {
    const q = presigner({ hote: HOTE, chemin: '/test.txt', cleAcces: AK, secret: SK, region: 'us-east-1', date: DATE, expireSecondes: 86400 });
    expect(q).toMatch(/X-Amz-Signature=aeeed9bbccd4d02ee5c0109b86d86835f995330da4c265957d157751f604d404$/);
  });

  it('encodage des chemins', () => {
    expect(encoder('academy-videos/mon-cours/lecon-1.mp4', true)).toBe('academy-videos/mon-cours/lecon-1.mp4');
    expect(encoder('a b(1)', true)).toBe('a%20b%281%29');
  });
});
