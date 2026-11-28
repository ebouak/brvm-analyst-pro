import { describe, expect, it } from 'vitest';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { LIENS_CAS, RESSOURCES_WESTBOURSE } from '@/components/academy/lecon/rapport-annuel/editorial';

const APP = join(__dirname, '../../app');

/** Une URL interne correspond-elle à une page de l'application (segments dynamiques compris) ? */
function routeExiste(href: string): boolean {
  let dossier = APP;
  for (const segment of href.split(/[?#]/)[0].split('/').filter(Boolean)) {
    if (existsSync(join(dossier, segment))) {
      dossier = join(dossier, segment);
      continue;
    }
    const dynamique = readdirSync(dossier).find((d) => /^\[[^\]]+\]$/.test(d));
    if (!dynamique) return false;
    dossier = join(dossier, dynamique);
  }
  return existsSync(join(dossier, 'page.tsx'));
}

describe('liens de la Leçon 1 : jamais un lien inventé', () => {
  it.each([...RESSOURCES_WESTBOURSE.map((r) => r.href), ...LIENS_CAS.map((l) => l.href)])(
    '%s mène à une page existante',
    (href) => {
      expect(routeExiste(href)).toBe(true);
    },
  );
  it('le vérificateur refuse une page inexistante', () => {
    expect(routeExiste('/page-qui-n-existe-pas')).toBe(false);
  });
});
