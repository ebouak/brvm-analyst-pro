import { afterEach, describe, expect, it, vi } from 'vitest';
import { coursGratuitLd, minutesIso, noeudsCoursGratuit } from './seoGratuit';

const SITE = 'https://www.westbourse.com';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('minutesIso', () => {
  it('convertit des minutes entières positives', () => {
    expect(minutesIso(16)).toBe('PT16M');
  });
  it('omet toute valeur douteuse', () => {
    expect(minutesIso(null)).toBeNull();
    expect(minutesIso(undefined)).toBeNull();
    expect(minutesIso(0)).toBeNull();
    expect(minutesIso(2.5)).toBeNull();
  });
});

describe('noeudsCoursGratuit', () => {
  it('produit un cours gratuit sans vidéo ni durée quand rien n’est connu', () => {
    const [c, ...reste] = noeudsCoursGratuit({ site: `${SITE}/`, chemin: '/x', nom: 'N', description: 'D' });
    expect(reste).toHaveLength(0);
    expect(c.url).toBe(`${SITE}/x`);
    expect(c.isAccessibleForFree).toBe(true);
    expect(c.provider).toEqual({ '@id': `${SITE}/#organization` });
    expect(c.hasCourseInstance).not.toHaveProperty('courseWorkload');
  });

  it('n’ajoute pas de vidéo servie depuis une URL relative', () => {
    const ld = coursGratuitLd({
      site: SITE, chemin: '/x', nom: 'N', description: 'D',
      video: { url: '/storage/a.mp4', vignette: 'v', duree: 'PT1M', miseEnLigne: '2026-11-24T00:00:00Z' },
    });
    expect(ld['@graph']).toHaveLength(1);
  });
});

describe('guideSgiJsonLd', () => {
  it('décrit le guide SGI avec la durée de son libellé et sa vraie date', async () => {
    vi.resetModules();
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://exemple.supabase.co');
    const { guideSgiJsonLd } = await import('./guideSgiSeo');
    const { GUIDE_SGI } = await import('./guideSgi');
    const ld = guideSgiJsonLd(SITE);
    const cours = ld['@graph'].find((n) => n['@type'] === 'Course')!;
    const video = ld['@graph'].find((n) => n['@type'] === 'VideoObject')!;
    expect(GUIDE_SGI.duree).toBe('4 min 15');
    expect(cours.url).toBe(`${SITE}${GUIDE_SGI.chemin}`);
    expect(cours.offers).toMatchObject({ price: 0, priceCurrency: 'XOF' });
    expect(video.duration).toBe('PT4M15S');
    expect(video.uploadDate).toBe('2026-11-27T12:54:45Z');
  });
});
