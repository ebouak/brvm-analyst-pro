import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aSupprimer, dateLimite, dateSupprimable } from './purgeRegles.mjs';

test('garde ce qui est lu ou sert de verrou', () => {
  for (const [b, n] of [
    ['dossiers', 'SNTS/dernier.pdf'],
    ['seance-video', 'derniere.json'],
    ['seance-video', 'chaine/2026-01-02.json'],
    ['seance-video', 'publication/2026-01-02.json'],
    ['seance-video', 'publication/2026-01-02/site.json'],
    ['seance-video', 'promo/westbourse-etudiants-gratuit-v2.mp4'],
    ['academy-videos', 'lecon/2026-01-02.mp4'],
  ]) assert.equal(dateSupprimable(b, n), null, `${b}/${n}`);
});

test('reconnaît les archives datées', () => {
  assert.equal(dateSupprimable('dossiers', 'ONTBF/2026-11-01.pdf'), '2026-11-01');
  assert.equal(dateSupprimable('seance-video', 'seance/2026-11-01.mp4'), '2026-11-01');
  assert.equal(dateSupprimable('seance-video', 'seance/2026-11-01-paysage.jpg'), '2026-11-01');
  assert.equal(dateSupprimable('brief-audio', '2026-11-01.mp3'), '2026-11-01');
});

test('ne supprime que hors de la fenêtre', () => {
  const limite = dateLimite(new Date('2026-12-05T12:00:00Z'), 8);
  assert.equal(limite, '2026-11-27');
  const videos = ['seance/2026-11-26.mp4', 'seance/2026-11-27.mp4', 'seance/2026-12-04.jpg', 'derniere.json'].map((nom) => ({ nom }));
  assert.deepEqual(aSupprimer('seance-video', videos, limite).map((o) => o.nom), ['seance/2026-11-26.mp4']);
});

test('dossiers : tous les PDF datés partent, dernier.pdf reste', () => {
  const limite = dateLimite(new Date('2026-12-05T12:00:00Z'), 8);
  const objets = ['SNTS/2026-11-26.pdf', 'SNTS/2026-12-04.pdf', 'SNTS/dernier.pdf'].map((nom) => ({ nom }));
  assert.deepEqual(aSupprimer('dossiers', objets, limite).map((o) => o.nom), ['SNTS/2026-11-26.pdf', 'SNTS/2026-12-04.pdf']);
});

test('refuse une fenêtre trop courte', () => {
  assert.throws(() => dateLimite(new Date(), 2));
  assert.throws(() => dateLimite(new Date(), 0));
});
