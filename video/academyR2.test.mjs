import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleAcademy, configAcademyR2, envoyerAcademy } from './academyR2.mjs';

const env = (o) => (k) => o[k] ?? '';
const complet = {
  R2_ACCOUNT_ID: 'compte',
  R2_ACCESS_KEY_ID: 'cle',
  R2_SECRET_ACCESS_KEY: 'secret',
  R2_BUCKET_PRIVE: 'westbourse-academy-private',
  R2_BUCKET: 'westbourse-media',
};

test('nomme les variables manquantes, sans aucune valeur', () => {
  const r = configAcademyR2(env({ ...complet, R2_SECRET_ACCESS_KEY: '', R2_BUCKET_PRIVE: '' }));
  assert.equal(r.config, undefined);
  assert.match(r.erreur, /R2_SECRET_ACCESS_KEY, R2_BUCKET_PRIVE/);
  assert.doesNotMatch(r.erreur, /compte|secret[^_]/);
});

test('refuse le bucket public comme bucket privé', () => {
  const r = configAcademyR2(env({ ...complet, R2_BUCKET_PRIVE: 'westbourse-media' }));
  assert.equal(r.config, undefined);
  assert.match(r.erreur, /public/);
});

test('la clé est celle que lit la route vidéo', () => {
  assert.equal(cleAcademy('academy-niveau-1-initiation/lecon-1.mp4'), 'academy-videos/academy-niveau-1-initiation/lecon-1.mp4');
});

function faux(tailleRelue) {
  const appels = [];
  const f = async (url, init) => {
    appels.push({ url, init });
    if (init.method === 'PUT') return new Response('', { status: 200 });
    return new Response(null, { status: 200, headers: { 'content-length': String(tailleRelue) } });
  };
  return { f, appels };
}

test('écrit dans le bucket privé, en cache privé, puis relit la taille', async () => {
  const { config } = configAcademyR2(env(complet));
  const { f, appels } = faux(3);
  await envoyerAcademy(config, 's/lecon-2.mp4', Buffer.from('abc'), 'video/mp4', f);
  assert.equal(appels.length, 2);
  assert.equal(appels[0].url, 'https://compte.r2.cloudflarestorage.com/westbourse-academy-private/academy-videos/s/lecon-2.mp4');
  assert.equal(appels[0].init.headers['cache-control'], 'private, max-age=3600');
  assert.equal(appels[1].init.method, 'HEAD');
});

test('lève si la taille relue diffère', async () => {
  const { config } = configAcademyR2(env(complet));
  const { f } = faux(2);
  await assert.rejects(envoyerAcademy(config, 's/lecon-2.mp4', Buffer.from('abc'), 'video/mp4', f), /3 octets envoyés, 2 relus/);
});
