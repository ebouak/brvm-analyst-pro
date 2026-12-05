import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cacheSecondes,
  destinationR2,
  doitCopier,
  encoderChemin,
  reecrireDerniereJson,
  typeMime,
} from './migrer-r2.mjs';

test('destinationR2 sépare strictement public et privé', () => {
  const cfg = { bucketPublic: 'westbourse-media', bucketPrive: 'westbourse-academy-private' };
  assert.deepEqual(destinationR2('seance-video', cfg), { cible: 'public', bucketR2: 'westbourse-media' });
  assert.deepEqual(destinationR2('academy-lecon0', cfg), { cible: 'public', bucketR2: 'westbourse-media' });
  assert.deepEqual(destinationR2('academy-videos', cfg), { cible: 'prive', bucketR2: 'westbourse-academy-private' });
});

test('destinationR2 refuse academy-videos sans bucket privé distinct', () => {
  assert.throws(
    () => destinationR2('academy-videos', { bucketPublic: 'westbourse-media', bucketPrive: '' }),
    /R2_BUCKET_PRIVE/,
  );
  assert.throws(
    () => destinationR2('academy-videos', { bucketPublic: 'westbourse-media', bucketPrive: 'westbourse-media' }),
    /distinct/,
  );
  assert.throws(
    () => destinationR2('dossiers', { bucketPublic: 'westbourse-media', bucketPrive: 'westbourse-academy-private' }),
    /Bucket inconnu/,
  );
});

test('doitCopier exclut les marqueurs seance-video et les placeholders', () => {
  assert.equal(doitCopier('seance-video', 'chaine/2026-12-05.json'), false);
  assert.equal(doitCopier('seance-video', 'publication/2026-12-05/telegram.json'), false);
  assert.equal(doitCopier('seance-video', 'seance/2026-12-05.mp4'), true);
  assert.equal(doitCopier('seance-video', 'derniere.json'), true);
  assert.equal(doitCopier('seance-video', 'promo/demo.mp4'), true);
  assert.equal(doitCopier('academy-lecon0', '.emptyFolderPlaceholder'), false);
  assert.equal(doitCopier('academy-videos', 'n1-lecon-1/.emptyFolderPlaceholder'), false);
  assert.equal(doitCopier('academy-videos', 'n1-lecon-1/cours.mp4'), true);
});

test('reecrireDerniereJson bascule les URLs Supabase vers media.westbourse.com', () => {
  const entree = JSON.stringify({
    seance: '2026-12-04',
    url: 'https://proj.supabase.co/storage/v1/object/public/seance-video/seance/2026-12-04.mp4',
    affiche: 'https://proj.supabase.co/storage/v1/object/public/seance-video/seance/2026-12-04.jpg',
    url_paysage: 'https://proj.supabase.co/storage/v1/object/public/seance-video/seance/2026-12-04-paysage.mp4',
    affiche_paysage: null,
    texte: 'Le BRVM Composite gagne 0,4 %.',
  });
  const sortie = JSON.parse(reecrireDerniereJson(entree, 'https://proj.supabase.co/', 'https://media.westbourse.com/'));
  assert.equal(sortie.url, 'https://media.westbourse.com/seance-video/seance/2026-12-04.mp4');
  assert.equal(sortie.affiche, 'https://media.westbourse.com/seance-video/seance/2026-12-04.jpg');
  assert.equal(sortie.url_paysage, 'https://media.westbourse.com/seance-video/seance/2026-12-04-paysage.mp4');
  assert.equal(sortie.affiche_paysage, null);
  assert.equal(sortie.texte, 'Le BRVM Composite gagne 0,4 %.');
});

test('typeMime, cacheSecondes et encoderChemin', () => {
  assert.equal(typeMime('seance/2026-12-04.mp4'), 'video/mp4');
  assert.equal(typeMime('seance/2026-12-04.jpg'), 'image/jpeg');
  assert.equal(typeMime('derniere.json'), 'application/json; charset=utf-8');
  assert.equal(typeMime('fichier.inconnu'), 'application/octet-stream');
  assert.equal(cacheSecondes('seance-video', 'derniere.json'), 300);
  assert.equal(cacheSecondes('seance-video', 'seance/2026-12-04.mp4'), 31536000);
  assert.equal(cacheSecondes('academy-videos', 'n1/cours.mp4'), 3600);
  assert.equal(encoderChemin('n1/leçon 1.mp4'), 'n1/le%C3%A7on%201.mp4');
});
