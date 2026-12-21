import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { INDEXNOW_CLE, INDEXNOW_HOTE } from '../src/indexnow/cle.js';
import { lirePlan, lireStatut, selectionner, MAX_URL_PAR_ENVOI } from '../src/indexnow/selection.js';

const MAINTENANT = new Date('2026-12-07T20:00:00Z');

const PLAN = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>https://www.westbourse.com/</loc></url>
  <url><loc>https://www.westbourse.com/societes/SNTS</loc><lastmod>2026-12-07</lastmod></url>
  <url><loc>https://www.westbourse.com/brief/2026-12-05</loc><lastmod>2026-12-05T21:00:00.000Z</lastmod></url>
  <url><loc>https://www.westbourse.com/actualites/vieux</loc><lastmod>2026-11-04</lastmod></url>
  <url><loc>https://www.westbourse.com/a?x=1&amp;y=2</loc><lastmod>2026-12-06</lastmod></url>
  <url><loc>https://westbourse.com/sans-www</loc><lastmod>2026-12-07</lastmod></url>
  <url><loc>https://www.westbourse.com/futur</loc><lastmod>2027-03-01</lastmod></url>
  <url><loc>https://www.westbourse.com/illisible</loc><lastmod>pas une date</lastmod></url>
</urlset>`;

describe('clé IndexNow', () => {
  it('le fichier servi par le site contient exactement la clé du scraper', () => {
    const chemin = fileURLToPath(new URL(`../../frontend/public/${INDEXNOW_CLE}.txt`, import.meta.url));
    expect(readFileSync(chemin, 'utf8').trim()).toBe(INDEXNOW_CLE);
  });

  it('le chemin du fichier de clé est ouvert sans compte côté site', () => {
    const chemin = fileURLToPath(new URL('../../frontend/lib/auth/cheminsPublics.ts', import.meta.url));
    expect(readFileSync(chemin, 'utf8')).toContain(`'/${INDEXNOW_CLE}.txt'`);
  });
});

describe('lirePlan', () => {
  it('lit loc et lastmod, décode les entités, garde null pour une date absente ou illisible', () => {
    const e = lirePlan(PLAN);
    expect(e).toHaveLength(8);
    expect(e[0]).toEqual({ loc: 'https://www.westbourse.com/', lastmod: null });
    expect(e[4].loc).toBe('https://www.westbourse.com/a?x=1&y=2');
    expect(e[7].lastmod).toBeNull();
  });

  it('prend la date de publication d’un news-sitemap', () => {
    const e = lirePlan(
      '<urlset><url><loc>https://www.westbourse.com/actualites/x</loc><news:news><news:publication_date>2026-12-07T17:05:00Z</news:publication_date></news:news></url></urlset>',
    );
    expect(e[0].lastmod?.toISOString()).toBe('2026-12-07T17:05:00.000Z');
  });

  it('plan vide = aucune entrée', () => {
    expect(lirePlan('<urlset></urlset>')).toEqual([]);
  });
});

describe('selectionner', () => {
  it('ne garde que les pages de l’hôte modifiées dans les 48 h', () => {
    const s = selectionner(lirePlan(PLAN), { hote: INDEXNOW_HOTE, maintenant: MAINTENANT });
    expect(s.urls).toEqual([
      'https://www.westbourse.com/societes/SNTS',
      'https://www.westbourse.com/brief/2026-12-05',
      'https://www.westbourse.com/a?x=1&y=2',
    ]);
    expect(s.horsHote).toBe(1);
    expect(s.auDelaDuPlafond).toBe(0);
  });

  it('une page datée du jour J part aux passages de J et J+1, pas de J+2', () => {
    const e = lirePlan('<urlset><url><loc>https://www.westbourse.com/p</loc><lastmod>2026-12-05</lastmod></url></urlset>');
    const a = (jour: string) =>
      selectionner(e, { hote: INDEXNOW_HOTE, maintenant: new Date(`${jour}T20:00:00Z`) }).urls.length;
    expect([a('2026-12-05'), a('2026-12-06'), a('2026-12-07')]).toEqual([1, 1, 0]);
  });

  it('mode tout : toutes les pages de l’hôte, dédoublonnées, dates ignorées', () => {
    const s = selectionner(lirePlan(PLAN + PLAN), { hote: INDEXNOW_HOTE, maintenant: MAINTENANT, tout: true });
    expect(s.urls).toHaveLength(7);
    expect(s.urls).not.toContain('https://westbourse.com/sans-www');
  });

  it('signale ce qui dépasse le plafond au lieu de le taire', () => {
    const e = Array.from({ length: MAX_URL_PAR_ENVOI + 5 }, (_, i) => ({
      loc: `https://www.westbourse.com/p${i}`,
      lastmod: MAINTENANT,
    }));
    const s = selectionner(e, { hote: INDEXNOW_HOTE, maintenant: MAINTENANT });
    expect(s.urls).toHaveLength(MAX_URL_PAR_ENVOI);
    expect(s.auDelaDuPlafond).toBe(5);
  });
});

describe('lireStatut', () => {
  it('seuls 200 et 202 valent succès', () => {
    expect([200, 202, 400, 403, 422, 429, 500].map((s) => lireStatut(s).ok)).toEqual([
      true, true, false, false, false, false, false,
    ]);
  });
});
