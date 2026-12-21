import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HASH_VIDE, encoder, presigner, signerEntetes } from './sigv4.mjs';

// Exemples officiels AWS (S3, « Signature Calculations for the Authorization
// Header » et « Authenticating Requests: Using Query Parameters »).
const AK = 'AKIAIOSFODNN7EXAMPLE';
const SK = 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY';
const DATE = new Date('2013-05-24T00:00:00Z');
const HOTE = 'examplebucket.s3.amazonaws.com';

test('en-têtes : exemple GET Object d’AWS', () => {
  const e = signerEntetes({
    methode: 'GET', chemin: '/test.txt', entetes: { host: HOTE, range: 'bytes=0-9' },
    hashCorps: HASH_VIDE, cleAcces: AK, secret: SK, region: 'us-east-1', date: DATE,
  });
  assert.match(e.authorization, /SignedHeaders=host;range;x-amz-content-sha256;x-amz-date,/);
  assert.match(e.authorization, /Signature=f0e8bdb87c964420e857bd35b5d6ed310bd44f0170aba48dd91039c6036bdb41$/);
});

test('URL présignée : exemple d’AWS', () => {
  const q = presigner({ hote: HOTE, chemin: '/test.txt', cleAcces: AK, secret: SK, region: 'us-east-1', date: DATE, expireSecondes: 86400 });
  assert.match(q, /X-Amz-Signature=aeeed9bbccd4d02ee5c0109b86d86835f995330da4c265957d157751f604d404$/);
  assert.match(q, /X-Amz-Expires=86400/);
});

test('encodage des chemins', () => {
  assert.equal(encoder('seance-video/seance/2026-12-05.mp4', true), 'seance-video/seance/2026-12-05.mp4');
  assert.equal(encoder('a b(1)', true), 'a%20b%281%29');
});
