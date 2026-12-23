import { describe, it, expect } from 'vitest';
import { isPublicPath } from './cheminsPublics';

describe('isPublicPath', () => {
  it.each(['/', '/pricing', '/dividendes', '/heatmap', '/opengraph-image', '/twitter-image', '/apple-icon', '/societes/SNTS', '/formations/academy', '/formations/academy/lecon-0', '/formations/academy/simulateur-sgi', '/formations/academy/academy-niveau-1-initiation', '/api/rss', '/rss.xml', '/news-sitemap.xml', '/llms.txt', '/openapi.json', '/chaine', '/telegram', '/7efd7359fc1a19fb7ca85c6c6ae49ab3.txt'])('%s est publique', (p) => {
    expect(isPublicPath(p)).toBe(true);
  });
  it.each(['/screener', '/signaux', '/obligations', '/premium/paper-trading', '/liquidite', '/parametres/alertes', '/rss.xml/private', '/news-sitemap.xml/private', '/openapi.json/private', '/chaine/x', '/telegram/x'])(
    '%s exige un compte',
    (p) => {
      expect(isPublicPath(p)).toBe(false);
    },
  );

  it.each([
    '/formation-bourse-brvm',
    '/formation-bourse-brvm/sgi-brvm',
    '/lexique-bourse-brvm',
    '/investir-bourse/senegal',
  ])('ouvre sans compte les pages du plan SEO : %s', (p) => {
    expect(isPublicPath(p)).toBe(true);
  });
});
