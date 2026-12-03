/**
 * Données structurées (JSON-LD) de la Leçon 0 gratuite : `Course` + `VideoObject`.
 *
 * But : que la page réponde à « formation gratuite BRVM » dans les moteurs, et
 * qu'un assistant IA puisse la citer comme cours gratuit, en français, pour
 * débutants.
 *
 * PUR : aucune lecture de base, tout vient de `lib/academy/lecon0.ts` (testé).
 * HONNÊTETÉ : rien n'est saisi deux fois. La durée ISO est DÉRIVÉE du libellé
 * affiché (`LECON0.duree`) ; si ce libellé change de forme, la durée disparaît
 * au lieu d'être fausse. La date de mise en ligne est celle du fichier vidéo
 * servi, lue dans l'en-tête `Last-Modified` du stockage le 2026-12-03 — à
 * mettre à jour si la vidéo est re-rendue et remplacée.
 */
import { LECON0, TRANSCRIPTION } from './lecon0';

/** `Last-Modified` de lecon0-acteurs-umoa-16x9-v2.mp4 (bucket academy-lecon0), relevé le 2026-12-03. */
export const LECON0_VIDEO_MISE_EN_LIGNE = '2026-11-24T23:54:44Z';

/** « 2 min 05 » → « PT2M5S ». Toute autre forme → null (jamais une durée devinée). */
export function dureeIso(libelle: string): string | null {
  const m = /^(\d{1,2})\s*min\s*(\d{1,2})$/.exec(libelle.trim());
  if (!m) return null;
  const min = Number(m[1]);
  const sec = Number(m[2]);
  if (sec > 59) return null;
  return `PT${min}M${sec}S`;
}

export function lecon0JsonLd(site: string) {
  const s = site.replace(/\/$/, '');
  const url = `${s}${LECON0.chemin}`;
  const nom = `Leçon 0 · ${LECON0.titre}`;
  const duree = dureeIso(LECON0.duree);
  // La vidéo n'est décrite que si elle est réellement servie (URL absolue).
  const videoServie = /^https:\/\//.test(LECON0.video);

  const course: Record<string, unknown> = {
    '@type': 'Course',
    '@id': `${url}#cours`,
    name: `Formation BRVM gratuite — ${nom}`,
    description: LECON0.resume,
    url,
    provider: { '@id': `${s}/#organization` },
    inLanguage: 'fr',
    isAccessibleForFree: true,
    educationalLevel: 'Débutant',
    about: ['BRVM', 'Bourse Régionale des Valeurs Mobilières', 'marché financier de l’UMOA'],
    teaches:
      'Le rôle de chaque acteur du marché financier régional de l’UMOA : AMF-UMOA, BRVM, DC/BR, SGI, SGO, émetteurs et investisseurs.',
    offers: {
      '@type': 'Offer',
      price: 0,
      priceCurrency: 'XOF',
      category: 'Free',
      url,
    },
    hasCourseInstance: {
      '@type': 'CourseInstance',
      courseMode: 'online',
      inLanguage: 'fr',
      ...(duree ? { courseWorkload: duree } : {}),
    },
  };

  const graph: Record<string, unknown>[] = [course];

  if (videoServie) {
    graph.push({
      '@type': 'VideoObject',
      '@id': `${url}#video`,
      name: nom,
      description: LECON0.resume,
      thumbnailUrl: [LECON0.vignette],
      contentUrl: LECON0.video,
      embedUrl: url,
      uploadDate: LECON0_VIDEO_MISE_EN_LIGNE,
      ...(duree ? { duration: duree } : {}),
      inLanguage: 'fr',
      isAccessibleForFree: true,
      transcript: TRANSCRIPTION.join(' '),
      publisher: { '@id': `${s}/#organization` },
    });
    course.video = { '@id': `${url}#video` };
  }

  return { '@context': 'https://schema.org', '@graph': graph };
}
