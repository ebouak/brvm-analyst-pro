import { afterEach, describe, expect, it, vi } from 'vitest';
import { dureeIso } from './lecon0Seo';

const SITE = 'https://www.westbourse.com';

async function charger(supabaseUrl: string) {
  vi.resetModules();
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', supabaseUrl);
  const seo = await import('./lecon0Seo');
  const { LECON0 } = await import('./lecon0');
  return { ld: seo.lecon0JsonLd(`${SITE}/`), LECON0 };
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('dureeIso', () => {
  it('dérive la durée ISO du libellé affiché', () => {
    expect(dureeIso('2 min 05')).toBe('PT2M5S');
    expect(dureeIso('4 min 15')).toBe('PT4M15S');
  });
  it('refuse toute autre forme plutôt que de deviner', () => {
    expect(dureeIso('2:05')).toBeNull();
    expect(dureeIso('2 min 75')).toBeNull();
    expect(dureeIso('')).toBeNull();
  });
});

describe('lecon0JsonLd', () => {
  it('décrit un cours gratuit, en français, pour débutants, fourni par l’organisation', async () => {
    const { ld, LECON0 } = await charger('https://exemple.supabase.co');
    const cours = ld['@graph'].find((n) => n['@type'] === 'Course')!;
    expect(cours.url).toBe(`${SITE}${LECON0.chemin}`);
    expect(cours.provider).toEqual({ '@id': `${SITE}/#organization` });
    expect(cours.isAccessibleForFree).toBe(true);
    expect(cours.inLanguage).toBe('fr');
    expect(cours.educationalLevel).toBe('Débutant');
    expect(cours.offers).toMatchObject({ price: 0, priceCurrency: 'XOF' });
    expect(String(cours.name)).toContain(LECON0.titre);
  });

  it('décrit la vidéo servie avec la durée du libellé et une date réelle', async () => {
    const { ld, LECON0 } = await charger('https://exemple.supabase.co');
    const video = ld['@graph'].find((n) => n['@type'] === 'VideoObject')!;
    expect(LECON0.duree).toBe('2 min 05');
    expect(video.duration).toBe('PT2M5S');
    expect(video.contentUrl).toBe(LECON0.video);
    expect(video.thumbnailUrl).toEqual([LECON0.vignette]);
    expect(video.uploadDate).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/);
  });

  it('la vidéo est servie par R2 (media.westbourse.com), même sans URL Supabase', async () => {
    const { ld, LECON0 } = await charger('');
    expect(LECON0.video).toBe('https://media.westbourse.com/academy-lecon0/lecon0-acteurs-umoa-16x9-v2.mp4');
    expect(ld['@graph'].some((n) => n['@type'] === 'VideoObject')).toBe(true);
  });
});
