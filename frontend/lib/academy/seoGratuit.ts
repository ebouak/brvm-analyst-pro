/**
 * JSON-LD commun des leçons GRATUITES de l'Academy (`Course` + `VideoObject`).
 *
 * But : qu'une recherche « formation gratuite BRVM » trouve ces pages, et
 * qu'un assistant IA puisse les citer comme cours gratuits, en français, pour
 * débutants, fournis par l'organisation (`#organization` du layout).
 *
 * PUR (testé). HONNÊTETÉ : rien n'est saisi deux fois. Une durée vient d'un
 * libellé affiché (`dureeIso`) ou d'un nombre de minutes lu en base
 * (`minutesIso`) ; si elle n'est pas lisible, elle est OMISE, jamais devinée.
 * Une vidéo n'est décrite que si elle est servie depuis une URL absolue et que
 * sa date de mise en ligne est connue.
 */

/** « 2 min 05 » → « PT2M5S ». Toute autre forme → null. */
export function dureeIso(libelle: string): string | null {
  const m = /^(\d{1,2})\s*min\s*(\d{1,2})$/.exec(libelle.trim());
  if (!m) return null;
  const min = Number(m[1]);
  const sec = Number(m[2]);
  if (sec > 59) return null;
  return `PT${min}M${sec}S`;
}

/** 16 → « PT16M ». Valeur absente ou non entière positive → null. */
export function minutesIso(minutes: number | null | undefined): string | null {
  if (typeof minutes !== 'number' || !Number.isInteger(minutes) || minutes <= 0) return null;
  return `PT${minutes}M`;
}

export interface VideoGratuite {
  /** URL du fichier servi ; non absolue → aucune vidéo décrite. */
  url: string;
  vignette: string;
  /** Durée ISO 8601 (déjà dérivée), ou null. */
  duree: string | null;
  /** Date de mise en ligne réelle (ISO), relevée sur le stockage. */
  miseEnLigne: string;
  transcription?: string | null;
}

export interface CoursGratuit {
  site: string;
  /** Chemin canonique de la page (commence par /). */
  chemin: string;
  nom: string;
  description: string;
  teaches?: string;
  /** Charge de travail ISO (durée de la vidéo ou de la leçon), ou null. */
  duree?: string | null;
  video?: VideoGratuite | null;
}

/** Nœud `Course` gratuit (+ `VideoObject` éventuel), à placer dans un `@graph`. */
export function noeudsCoursGratuit(c: CoursGratuit): Record<string, unknown>[] {
  const s = c.site.replace(/\/$/, '');
  const url = `${s}${c.chemin}`;
  const organisation = { '@id': `${s}/#organization` };

  const course: Record<string, unknown> = {
    '@type': 'Course',
    '@id': `${url}#cours`,
    name: c.nom,
    description: c.description,
    url,
    provider: organisation,
    inLanguage: 'fr',
    isAccessibleForFree: true,
    educationalLevel: 'Débutant',
    about: ['BRVM', 'Bourse Régionale des Valeurs Mobilières', 'marché financier de l’UMOA'],
    ...(c.teaches ? { teaches: c.teaches } : {}),
    offers: { '@type': 'Offer', price: 0, priceCurrency: 'XOF', category: 'Free', url },
    hasCourseInstance: {
      '@type': 'CourseInstance',
      courseMode: 'online',
      inLanguage: 'fr',
      ...(c.duree ? { courseWorkload: c.duree } : {}),
    },
  };
  const noeuds: Record<string, unknown>[] = [course];

  const v = c.video;
  if (v && /^https:\/\//.test(v.url) && v.miseEnLigne) {
    noeuds.push({
      '@type': 'VideoObject',
      '@id': `${url}#video`,
      name: c.nom,
      description: c.description,
      thumbnailUrl: [v.vignette],
      contentUrl: v.url,
      embedUrl: url,
      uploadDate: v.miseEnLigne,
      ...(v.duree ? { duration: v.duree } : {}),
      inLanguage: 'fr',
      isAccessibleForFree: true,
      ...(v.transcription ? { transcript: v.transcription } : {}),
      publisher: organisation,
    });
    course.video = { '@id': `${url}#video` };
  }
  return noeuds;
}

export function coursGratuitLd(c: CoursGratuit) {
  return { '@context': 'https://schema.org', '@graph': noeudsCoursGratuit(c) };
}
